<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<NcActions ariaLabel="Actions" forceMenu>
		<NcActionInput
			v-model="value"
			type="multiselect"
			ariaLabelCombobox="Choose a category"
			:options="['Work', 'Personal', 'Travel']"
			v-bind="selectProps" />
	</NcActions>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import NcActionInput from '../../../../src/components/NcActionInput/NcActionInput.vue'
import NcActions from '../../../../src/components/NcActions/NcActions.vue'

defineProps<{
	selectProps?: { appendToBody: boolean }
}>()

const value = ref('')
</script>
