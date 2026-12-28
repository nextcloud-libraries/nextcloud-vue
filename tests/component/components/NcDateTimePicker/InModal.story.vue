<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import { ref } from 'vue'
import NcDateTimePicker from '../../../../src/components/NcDateTimePicker/NcDateTimePicker.vue'
import NcModal from '../../../../src/components/NcModal/NcModal.vue'

const { type = 'date', typeable = false } = defineProps<{
	type?: 'date' | 'time'
	/** Whether a date can be typed into the input, instead of only picked in the menu */
	typeable?: boolean
}>()

const show = ref(true)
const date = ref(new Date(2026, 11, 22))
/**
 * With a function as format, no date can be typed and Enter opens the menu.
 *
 * @param value The picked date
 */
const format = (value: Date) => value.toDateString()
</script>

<template>
	<NcModal v-model:show="show" name="My modal">
		<button>Before</button>
		<NcDateTimePicker
			v-model="date"
			:type
			appendToBody
			:format="typeable ? 'yyyy-MM-dd' : format"
			ariaLabel="Date" />
		<button>After</button>
	</NcModal>
</template>
