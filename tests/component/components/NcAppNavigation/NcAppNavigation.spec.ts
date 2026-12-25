/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, test } from '@playwright/experimental-ct-vue'
import NcAppNavigation from '../../../../src/components/NcAppNavigation/NcAppNavigation.vue'

test.describe('Small mobile breakpoint', () => {
	test.use({ viewport: { width: 511, height: 800 } })

	test('navigation is above the sidebar toggle below 512px', async ({ mount, page }) => {
		await mount(NcAppNavigation, { props: { ariaLabel: 'In-app navigation' }, slots: { list: 'Item' } })

		const zIndex = await page.locator('.app-navigation').evaluate((el) => getComputedStyle(el).zIndex)
		expect(zIndex).toBe('1400')
	})
})

test.describe('Not small mobile at 512px', () => {
	test.use({ viewport: { width: 512, height: 800 } })

	test('navigation keeps the default z-index at 512px', async ({ mount, page }) => {
		await mount(NcAppNavigation, { props: { ariaLabel: 'In-app navigation' }, slots: { list: 'Item' } })

		const zIndex = await page.locator('.app-navigation').evaluate((el) => getComputedStyle(el).zIndex)
		expect(zIndex).not.toBe('1400')
	})
})
