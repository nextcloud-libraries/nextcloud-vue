<!--
  - SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<NcModal
		v-if="show"
		:size="modalSize"
		class="reference-picker-modal"
		@close="onCancel">
		<div
			ref="modal_content"
			class="reference-picker-modal--content">
			<NcButton
				v-if="showBackButton"
				:aria-label="backButtonTitle"
				:title="backButtonTitle"
				class="back-button"
				@click="onBackClicked">
				<template #icon>
					<ArrowLeftIcon />
				</template>
			</NcButton>
			<NcButton
				class="close-button"
				:aria-label="closeButtonLabel"
				:title="closeButtonTitle"
				variant="tertiary"
				@click="onCancel">
				<template #icon>
					<CloseIcon />
				</template>
			</NcButton>
			<h2 v-if="showModalName">
				{{ modalName }}
			</h2>
			<NcReferencePicker
				ref="referencePicker"
				:initialProvider="initialProvider"
				:focusOnCreate="focusOnCreate"
				:contextText="contextText"
				@providerSelected="onProviderSelect"
				@submit="onSubmit"
				@pick="onPick"
				@cancel="onCancel" />
		</div>
	</NcModal>
</template>

<script>
import { emit } from '@nextcloud/event-bus'
import ArrowLeftIcon from 'vue-material-design-icons/ArrowLeft.vue'
import CloseIcon from 'vue-material-design-icons/Close.vue'
import NcReferencePicker from './NcReferencePicker.vue'
import { getCustomPickerElementSize, isCustomPickerElementRegistered } from '../../../functions/reference/customPickerElements.ts'
import { t } from '../../../l10n.ts'
import NcButton from '../../NcButton/index.ts'
import NcModal from '../../NcModal/index.js'

export default {
	name: 'NcReferencePickerModal',
	components: {
		NcReferencePicker,
		NcModal,
		NcButton,
		ArrowLeftIcon,
		CloseIcon,
	},

	props: {
		/**
		 * Provider to select on creation
		 * Show the provider list if no initial one is provided
		 */
		initialProvider: {
			type: Object,
			default: () => null,
		},

		/**
		 * Focus on the input item on create
		 */
		focusOnCreate: {
			type: Boolean,
			default: true,
		},

		/**
		 * If true, add the modal content to the Viewer trap elements via the event-bus
		 */
		isInsideViewer: {
			type: Boolean,
			default: false,
		},

		/**
		 * Text the picker was opened for, for example what the user wrote in front of the "/".
		 * Custom picker elements receive it and can start from it.
		 */
		contextText: {
			type: String,
			default: undefined,
		},
	},

	emits: [
		'cancel',
		'submit',
		'pick',
	],

	data() {
		return {
			show: true,
			selectedProvider: this.initialProvider,
			backButtonTitle: t('Back to provider selection'),
			closeButtonTitle: t('Close'),
			closeButtonLabel: t('Close Smart Picker'),
		}
	},

	computed: {
		isProviderSelected() {
			return this.selectedProvider !== null
		},

		showBackButton() {
			return this.initialProvider === null && this.isProviderSelected
		},

		modalSize() {
			return this.isProviderSelected && isCustomPickerElementRegistered(this.selectedProvider.id)
				? (getCustomPickerElementSize(this.selectedProvider.id) ?? 'large')
				: 'normal'
		},

		showModalName() {
			return !this.isProviderSelected || !isCustomPickerElementRegistered(this.selectedProvider.id)
		},

		modalName() {
			return this.isProviderSelected
				? this.selectedProvider.title
				: t('Smart Picker')
		},
	},

	mounted() {
		if (this.isInsideViewer) {
			const elem = this.$refs.modal_content
			emit('viewer:trapElements:changed', elem)
		}
	},

	methods: {
		onCancel() {
			this.show = false
			this.$emit('cancel')
		},

		onSubmit(value) {
			this.show = false
			this.$emit('submit', value)
		},

		onPick(value) {
			this.show = false
			this.$emit('pick', value)
		},

		onProviderSelect(provider) {
			this.selectedProvider = provider
			// provider was deselected and we started with an inital one: just close the modal
			if (provider === null && this.initialProvider !== null && this.show) {
				this.onCancel()
			}
		},

		onBackClicked() {
			this.$refs.referencePicker.deselectProvider()
		},
	},
}
</script>

<style lang="scss" scoped>
// this is to avoid scroll on the container and leave it to the result block
.reference-picker-modal :deep(.modal-container) {
	display: flex !important;
}

.reference-picker-modal--content {
	width: 100%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	overflow-y: auto;

	.close-button,
	.back-button {
		position: absolute;
		top: 4px;
	}
	.back-button {
		inset-inline-start: 4px;
	}
	.close-button {
		inset-inline-end: 4px;
	}

	> h2 {
		display: flex;
		margin: 12px 0 20px 0;
		.icon {
			margin-inline-end: 8px;
		}
	}
}
</style>
