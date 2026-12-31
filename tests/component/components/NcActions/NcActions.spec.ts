/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, test } from '@playwright/experimental-ct-vue'
import NcActions from './NcActions.story.vue'
import NcActionsWithSelect from './NcActionsWithSelect.story.vue'

test('menu uses the container radius and its items the element radius', async ({ mount, page }) => {
	await mount(NcActions)
	await page.getByRole('button', { name: 'Actions' }).click()

	const menu = page.getByRole('menu')
	await expect(menu).toBeVisible()
	await expect(page.locator('.action-item__popper .v-popper__wrapper')).toHaveCSS('border-radius', '12px')
	await expect(page.locator('.action-item__popper .v-popper__inner')).toHaveCSS('border-radius', '12px')

	const item = menu.locator('li.action').filter({ hasText: 'Edit' })
	await item.hover()
	await expect(item).toHaveCSS('border-radius', '8px')
})

for (const appendToBody of [undefined, true]) {
	test(`select options escape the actions menu (appendToBody: ${appendToBody ?? 'default'})`, async ({ mount, page }) => {
		const selectProps = appendToBody === undefined ? undefined : { appendToBody }
		await mount(NcActionsWithSelect, { props: { selectProps } })
		const trigger = page.getByRole('button', { name: 'Actions' })
		await trigger.click()
		await page.getByRole('combobox', { name: 'Choose a category' }).click()

		const menuContent = page.locator('.action-item__popper .v-popper__inner')
		const option = page.getByRole('option', { name: 'Travel' })
		await expect(option).toBeVisible()
		await expect.poll(async () => {
			const menuBounds = (await menuContent.boundingBox())!
			const optionBounds = (await option.boundingBox())!
			if (optionBounds.y <= menuBounds.y + menuBounds.height) {
				return false
			}
			return option.evaluate((element) => {
				const { x, y, width, height } = element.getBoundingClientRect()
				return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
			})
		}).toBe(true)
		await option.click()
		await expect(trigger).toHaveAttribute('aria-expanded', 'true')
		await expect(page.getByText('Travel', { exact: true })).toBeVisible()

		await page.getByRole('combobox', { name: 'Choose a category' }).click()
		const dropdown = page.locator('.vs__dropdown-menu')
		await expect(dropdown).toBeVisible()
		await page.locator('body').click({ position: { x: 500, y: 500 } })
		await expect(trigger).toHaveAttribute('aria-expanded', 'false')
		await expect(dropdown).toHaveCount(0)
	})
}

test('select keeps its inline dropdown when explicitly requested', async ({ mount, page }) => {
	await mount(NcActionsWithSelect, { props: { selectProps: { appendToBody: false } } })
	await page.getByRole('button', { name: 'Actions' }).click()
	await page.getByRole('combobox', { name: 'Choose a category' }).click()
	const menuContent = page.locator('.action-item__popper .v-popper__inner')
	await expect(menuContent.getByRole('listbox')).toBeVisible()
})

test('Escape closes the actions menu and unmount removes its open dropdown', async ({ mount, page }) => {
	const component = await mount(NcActionsWithSelect)
	const trigger = page.getByRole('button', { name: 'Actions' })
	const combobox = page.getByRole('combobox', { name: 'Choose a category' })
	const dropdown = page.locator('.vs__dropdown-menu')

	await trigger.click()
	await combobox.click()
	await expect(dropdown).toBeVisible()
	await combobox.press('Escape')
	await expect(dropdown).toHaveCount(0)
	await expect(trigger).toHaveAttribute('aria-expanded', 'false')

	await trigger.click()
	await combobox.click()
	await expect(dropdown).toBeVisible()
	await component.unmount()
	await expect(dropdown).toHaveCount(0)
})
