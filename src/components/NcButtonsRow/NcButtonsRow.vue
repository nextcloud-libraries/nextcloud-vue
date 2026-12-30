<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { Slot } from 'vue'

defineSlots<{
	/**
	 * Grouped content
	 */
	default?: Slot
}>()
</script>

<template>
	<div :class="$style.ncButtonsRow">
		<slot />
	</div>
</template>

<style lang="scss" module>
.ncButtonsRow {
	display: flex;
	flex-direction: row;
	gap: var(--default-grid-baseline);
	margin-top: var(--default-grid-baseline);
	justify-content: flex-start;
	flex-wrap: wrap;
}
</style>

<docs>
### General

A simple container to group buttons (or other components) in a row.

```vue
<template>
	<NcTextField label="First Name" />
	<NcTextField label="Last Name" />

	<NcButtonsRow>
		<NcButton
			text="Save"
			variant="primary" />
		<NcButton
			text="Cancel"
			variant="secondary" />
		<NcButton
			text="Reset"
			variant="secondary" />
	</NcButtonsRow>
</template>
```
</docs>
