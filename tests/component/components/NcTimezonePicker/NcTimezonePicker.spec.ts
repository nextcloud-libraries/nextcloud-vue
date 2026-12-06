/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, test } from '@playwright/experimental-ct-vue'
import NcTimezonePicker from '../../../../src/components/NcTimezonePicker/NcTimezonePicker.vue'

test('UTC can be searched and selected using the browser timezone list', async ({ mount, page }) => {
	const selected: string[] = []
	const component = await mount(NcTimezonePicker, {
		props: { modelValue: 'Europe/London' },
		on: { 'update:modelValue': (timezone: string) => selected.push(timezone) },
	})

	await component.getByRole('combobox').fill('UTC')

	const utcOption = page.getByRole('option', { name: 'UTC', exact: true })
	await expect(utcOption).toHaveCount(1)
	await expect(utcOption).toBeVisible()
	await utcOption.click()

	await expect.poll(() => selected).toEqual(['UTC'])
})
