<!--
  - SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { ComponentPublicInstance, Slot } from 'vue'
import type { VueClassType } from '../../utils/VueTypes.ts'

import { provide, useTemplateRef } from 'vue'
import { NC_FORM_BOX_CONTEXT_KEY, useNcFormBox } from '../../components/NcFormBox/useNcFormBox.ts'
import { createElementId } from '../../utils/createElementId.ts'
import { isLegacy, isLegacy36 } from '../../utils/legacy.ts'

defineOptions({ inheritAttrs: false })

const {
	tag,
	label = undefined,
	description = undefined,
	invertedAccent = false,
	variant = 'secondary',
	class: rootClasses = undefined,
	itemClasses = undefined,
} = defineProps<{
	/** Interactive item element's tag */
	tag: string
	/** Main Label */
	label?: string
	/** Optional description below the label, also used for the aria-describedby */
	description?: string
	/** Accent on the description instead of the label */
	invertedAccent?: boolean
	/** Visual variant, use `error` for destructive actions. With `error`, `invertedAccent` has no visual effect */
	variant?: 'secondary' | 'error'
	/** Root element classes */
	class?: VueClassType
	/** Interactive item classes */
	itemClasses?: VueClassType
}>()

defineEmits<{
	/** Click on the item */
	click: [event: MouseEvent]
}>()

const slots = defineSlots<{
	/** Item's label custom content */
	default?: Slot<{
		/** IDRef of the description element if present */
		descriptionId?: string
	}>
	/** Custom description content */
	description?: Slot<{
		/** IDRef of the description element if present */
		descriptionId?: string
	}>
	/** Icon content */
	icon?: Slot
}>()

const { formBoxItemClass } = useNcFormBox()
// Buttons inside a row are not rows of the box
provide(NC_FORM_BOX_CONTEXT_KEY, { isInFormBox: false, formBoxItemClass: undefined })

defineExpose({
	focus,
})

const elementRef = useTemplateRef<HTMLElement | ComponentPublicInstance>('element')

const descriptionId = createElementId()
const hasDescription = () => !!description || !!slots.description

/**
 * Focus the interactive element
 *
 * @param options - Focus options
 * @public
 */
function focus(options?: FocusOptions) {
	// The tag can be a component, e.g. RouterLink
	const element = elementRef.value instanceof HTMLElement ? elementRef.value : elementRef.value?.$el
	element?.focus(options)
}
</script>

<template>
	<div
		:class="[
			rootClasses,
			$style.formBoxItem,
			formBoxItemClass,
			{
				[$style.formBoxItem_inverted]: invertedAccent && hasDescription(),
				[$style.formBoxItem_legacy]: isLegacy,
				[$style.formBoxItem_legacy36]: isLegacy36,
				[$style.formBoxItem_error]: variant === 'error',
			},
		]">
		<span :class="$style.formBoxItem__content">
			<component
				:is="tag"
				ref="element"
				:class="[$style.formBoxItem__element, itemClasses]"
				v-bind="$attrs"
				:aria-describedby="[$attrs['aria-describedby'], hasDescription() && tag !== 'label' && descriptionId].filter(Boolean).join(' ') || undefined"
				@click="$emit('click', $event)">
				<slot :descriptionId>
					{{ label || '⚠️ Label is missing' }}
				</slot>
			</component>
			<span v-if="hasDescription()" :id="descriptionId" :class="$style.formBoxItem__description">
				<slot name="description">
					{{ description }}
				</slot>
			</span>
		</span>
		<span :class="$style.formBoxItem__icon">
			<slot name="icon" :descriptionId>
				⚠️ Icon is missing
			</slot>
		</span>
	</div>
</template>

<style lang="scss" module>
.formBoxItem {
	--nc-form-box-item-border-width: 1px;
	--nc-form-box-item-min-height: 40px; // Special size defined by the design
	// TODO: add to theming with animation initiative
	--nc-form-box-item-active-scale: 0.985;
	--form-element-label-offset: calc(var(--border-radius-element) + var(--default-grid-baseline));
	--form-element-label-padding: calc(var(--form-element-label-offset) - var(--nc-form-box-item-border-width));
	--color-primary-element-extra-light: var(--color-primary-element-light);
	--color-primary-element-extra-light-hover: var(--color-primary-element-light-hover);
	position: relative;
	display: flex;
	align-items: center;
	gap: calc(2 * var(--default-grid-baseline));
	min-height: var(--nc-form-box-item-min-height);
	padding-inline: var(--form-element-label-padding);
	border: 1px solid var(--color-primary-element-extra-light-hover);
	border-bottom-width: 2px;
	border-radius: var(--border-radius-element);
	background-color: var(--color-primary-element-extra-light);
	color: var(--color-main-text);
	font-weight: var(--font-weight-element, normal);
	will-change: transform;
	transition-property: color, border-color, background-color, transform;
	transition-duration: var(--animation-quick);
	transition-timing-function: linear;
	-webkit-user-select: none;
	user-select: none;
	cursor: pointer;

	* {
		cursor: inherit;
	}

	&:has(:disabled) {
		cursor: default;
		opacity: 0.5;
	}

	&:hover:not(:has(:disabled)) {
		color: var(--color-primary-element-light-text);
		background-color: var(--color-primary-element-extra-light-hover);
	}

	&:active:not(:disabled) {
		transform: scale(var(--nc-form-box-item-active-scale));
	}

	&:has(:focus-visible) {
		outline: 2px solid var(--color-main-text);
		box-shadow: 0 0 0 4px var(--color-main-background);
	}

	&__description {
		font-weight: var(--font-weight-default, normal);
	}

	&.formBoxItem_legacy {
		--nc-form-box-item-border-width: 0px;
		border: none;
	}

	// Before Nextcloud 36 the theming light colors are darker
	&.formBoxItem_legacy36 {
		--color-primary-element-extra-light: hsl(from var(--color-primary-element-light) h s calc(l * 1.045));
		--color-primary-element-extra-light-hover: hsl(from var(--color-primary-element-light-hover) h s calc(l * 1.045));
	}

	&.formBoxItem_inverted {
		.formBoxItem__element {
			color: var(--color-text-maxcontrast);
		}

		.formBoxItem__description {
			color: inherit;
		}
	}

	&.formBoxItem_error {
		border-color: var(--color-error-hover);
		background-color: var(--color-error);
		color: var(--color-error-text);

		&:hover:not(:has(:disabled)) {
			color: var(--color-error-text);
			background-color: var(--color-error-hover);
		}

		.formBoxItem__element,
		.formBoxItem__description {
			color: inherit;
		}

		// Before Nextcloud 32 the error text color is a red meant for normal backgrounds
		&.formBoxItem_legacy {
			--color-error-text: white;
		}
	}
}

.formBoxItem__content {
	flex: 1;
	display: flex;
	flex-direction: column;
	padding-block: calc(2 * var(--default-grid-baseline));
	overflow-wrap: anywhere;
}

// A trick for accessibility:
// make entire component clickable while internally splitting the interactive item and the description
.formBoxItem__element::after {
	content: '';
	position: absolute;
	inset: 0;
}

.formBoxItem__description {
	color: var(--color-text-maxcontrast);
}

.formBoxItem__icon {
	display: flex;
	align-items: center;
	justify-content: flex-end;
}
</style>

<docs>
An internal component
</docs>
