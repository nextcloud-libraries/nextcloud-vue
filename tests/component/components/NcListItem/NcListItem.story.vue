<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<ul>
		<NcListItem name="Team offsite" href="#" actionsAriaLabel="Actions for Team offsite">
			<template #actions>
				<NcActionButton>Edit</NcActionButton>
				<NcActionButton>Delete</NcActionButton>
			</template>
		</NcListItem>
	</ul>
	<button type="button">
		Outside
	</button>
</template>

<script setup lang="ts">
import NcActionButton from '../../../../src/components/NcActionButton/NcActionButton.vue'
import NcListItem from '../../../../src/components/NcListItem/NcListItem.vue'
</script>
