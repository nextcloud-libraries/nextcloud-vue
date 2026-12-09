<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import NcVNodes from '../../../../src/components/NcVNodes/NcVNodes.vue'
import ForwardedSlot from './ForwardedSlot.vue'

defineProps<{
	items: { id: number, count: number }[]
	forwarded?: boolean
}>()
</script>

<template>
	<div>
		<template v-if="forwarded">
			<ForwardedSlot v-for="item in items" :key="item.id">
				<template #counter>
					{{ item.count }}
				</template>
			</ForwardedSlot>
		</template>
		<template v-else>
			<NcVNodes v-for="item in items" :key="item.id">
				<span class="counter">{{ item.count }}</span>
			</NcVNodes>
		</template>
	</div>
</template>
