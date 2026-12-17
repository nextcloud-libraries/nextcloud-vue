<!--
  - SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<docs>
A util component to render a VNode or an array of VNodes from the prop or the default slot.

### Render the given or generated VNodes

```vue
<template>
	<NcVNodes :vnodes="renderDiv()" />
</template>

<script>
import { h } from 'vue'

export default {
	methods: {
		renderDiv() {
			return h('div', 'This div was created programmatically as a VNode')
		},
	}
}
</script>
```

### Render content in a conditional wrapper

```vue
<template>
	<div>
		<p>
			<NcCheckboxRadioSwitch v-model="shouldRenderNcNoteCard">Render text inside "NcNoteCard"</NcCheckboxRadioSwitch>
		</p>
		<component :is="shouldRenderNcNoteCard ? 'NcNoteCard' : 'NcVNodes'">
			<p>This content is rendered {{ shouldRenderNcNoteCard ? 'with' : 'without' }} a "NcNoteCard" wrapper</p>
		</component>
	</div>
</template>

<script>
export default {
	data() {
		return {
			shouldRenderNcNoteCard: true,
		}
	},
}
</script>
```
</docs>

<script lang="ts">
import type { PropType, Slot, SlotsType, VNode } from 'vue'

import { defineComponent } from 'vue'

/**
 * Single root lets the parent scope id reach the element, like RouterLink custom
 *
 * @param vnodes - The vnodes to render
 */
function preferSingleVNode(vnodes: VNode[]) {
	return vnodes.length === 1 ? vnodes[0] : vnodes
}

export default defineComponent({
	name: 'NcVNodes',

	props: {
		/**
		 * The vnodes to render
		 */
		vnodes: {
			type: [Array, Object] as PropType<VNode | VNode[]>,
			default: undefined,
		},
	},

	slots: Object as SlotsType<{
		/**
		 * The content to render if no vnodes are given
		 */
		default?: Slot
	}>,

	setup(props, { slots }) {
		return () => {
			const vnodes = props.vnodes || slots.default?.({})
			return Array.isArray(vnodes) ? preferSingleVNode(vnodes) : vnodes
		}
	},
})
</script>
