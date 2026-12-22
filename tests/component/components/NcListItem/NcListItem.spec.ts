/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, test } from '@playwright/experimental-ct-vue'
import NcListItem from './NcListItem.story.vue'

test('closing the actions menu with Escape returns the focus to the actions button', async ({ mount, page }) => {
	await mount(NcListItem)
	await page.getByRole('link', { name: 'Team offsite' }).focus()
	await page.keyboard.press('Tab')

	const actions = page.getByRole('button', { name: 'Actions for Team offsite' })
	await expect(actions).toBeFocused()
	await page.keyboard.press('Enter')
	await expect(page.getByRole('menu')).toBeVisible()
	await page.keyboard.press('Escape')

	await expect(page.getByRole('menu')).toBeHidden()
	await expect(actions).toBeFocused()
})

test('the actions hide once the focus leaves the item after the menu closed', async ({ mount, page }) => {
	await mount(NcListItem)
	await page.getByRole('link', { name: 'Team offsite' }).focus()
	await page.keyboard.press('Tab')
	await page.keyboard.press('Enter')
	await expect(page.getByRole('menu')).toBeVisible()
	await page.keyboard.press('Escape')

	const actions = page.getByRole('button', { name: 'Actions for Team offsite' })
	await expect(actions).toBeFocused()
	await page.getByRole('button', { name: 'Outside' }).focus()
	await expect(actions).toBeHidden()
})

test('a click outside the item closes the menu and hides the actions', async ({ mount, page }) => {
	await mount(NcListItem)
	await page.getByRole('link', { name: 'Team offsite' }).hover()
	await page.getByRole('button', { name: 'Actions for Team offsite' }).click()
	await expect(page.getByRole('menu')).toBeVisible()

	await page.getByRole('button', { name: 'Outside' }).click()
	await expect(page.getByRole('menu')).toBeHidden()
	await expect(page.getByRole('button', { name: 'Actions for Team offsite' })).toBeHidden()
})
