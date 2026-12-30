/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { expect, test } from '@playwright/experimental-ct-vue'
import NcAppSidebarStory from './NcAppSidebar.story.vue'

test.use({ viewport: { width: 390, height: 844 } })

test('sidebar stays inside the content area on small screens', async ({ mount, page }) => {
	await page.addStyleTag({ content: 'body { margin: 0; --body-container-margin: 8px } .content { position: relative; margin: var(--body-container-margin) }' })
	await mount(NcAppSidebarStory, { props: { compact: false, subname: false, nameEditable: false, header: false, secondaryActions: false } })

	const content = (await page.locator('.content').boundingBox())!
	const sidebar = page.locator('aside.app-sidebar')
	await expect.poll(async () => (await sidebar.boundingBox())!.x + (await sidebar.boundingBox())!.width).toBe(content.x + content.width)
	expect((await sidebar.boundingBox())!.x).toBeGreaterThanOrEqual(content.x)
})

test.describe('Small mobile breakpoint', () => {
	test.use({ viewport: { width: 511, height: 800 } })

	test('sidebar is absolutely positioned below 512px', async ({ mount, page }) => {
		await mount(NcAppSidebarStory, { props: { compact: false, subname: false, nameEditable: false, header: false, secondaryActions: false } })

		const position = await page.locator('aside.app-sidebar').evaluate((el) => getComputedStyle(el).position)
		expect(position).toBe('absolute')
	})
})

test.describe('Not small mobile at 512px', () => {
	test.use({ viewport: { width: 512, height: 800 } })

	test('sidebar is not absolutely positioned at 512px', async ({ mount, page }) => {
		await mount(NcAppSidebarStory, { props: { compact: false, subname: false, nameEditable: false, header: false, secondaryActions: false } })

		const position = await page.locator('aside.app-sidebar').evaluate((el) => getComputedStyle(el).position)
		expect(position).not.toBe('absolute')
	})
})
