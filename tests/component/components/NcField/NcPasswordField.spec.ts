/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, test } from '@playwright/experimental-ct-vue'
import NcPasswordField from './NcPassword.story.vue'

test('Leaves room for a password manager icon at the input end', async ({ mount, page }) => {
	await mount(NcPasswordField)

	const input = page.getByRole('textbox', { name: 'Password' })
	const inputBox = (await input.boundingBox())!
	const buttonBox = (await page.getByRole('button', { name: 'Show password' }).boundingBox())!
	const paddingEnd = await input.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd))

	const inputEnd = inputBox.x + inputBox.width
	const buttonEnd = buttonBox.x + buttonBox.width
	// The toggle sits one clickable area inward ...
	expect(inputEnd - buttonEnd).toBeGreaterThanOrEqual(buttonBox.width)
	// ... and the typed text stops before it
	expect(paddingEnd).toBeGreaterThanOrEqual(inputEnd - buttonBox.x - 1)
})
