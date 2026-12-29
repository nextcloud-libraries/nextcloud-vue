<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import NcVNodes from '../../../../src/components/NcVNodes/NcVNodes.vue'
</script>

<template>
	<!-- Like NcAppNavigationItem and NcListItem when not rendered as a router-link: a slot of the parent is forwarded into NcVNodes -->
	<NcVNodes>
		<span class="counter"><slot name="counter" /></span>
	</NcVNodes>
</template>
