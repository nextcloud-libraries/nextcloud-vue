/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NcAppSidebar from '../../../../src/components/NcAppSidebar/NcAppSidebar.vue'
import { CONTENT_SELECTOR_KEY } from '../../../../src/components/NcContent/constants.ts'
import { logger } from '../../../../src/utils/logger.ts'

/**
 * Add an element the toggle button can be rendered into.
 *
 * @param id - id of the element
 */
function container(id: string): HTMLElement {
	const el = document.createElement('div')
	el.id = id
	document.body.appendChild(el)
	return el
}

/**
 * Mount a closed sidebar, which is when the toggle button is rendered.
 *
 * @param props - props to pass to the sidebar
 * @param provide - values to provide to it
 */
function mountClosed(props: Record<string, unknown> = {}, provide: Record<symbol, unknown> = {}) {
	return mount(NcAppSidebar, {
		props: { name: 'Sidebar', open: false, ...props },
		global: { provide },
		attachTo: document.body,
	})
}

describe('NcAppSidebar toggle button', () => {
	afterEach(() => {
		document.body.replaceChildren()
		vi.restoreAllMocks()
	})

	it('renders the toggle into the content element of NcContent', () => {
		const content = container('content-vue')

		mountClosed({}, { [CONTENT_SELECTOR_KEY]: '#content-vue' })

		expect(content.querySelector('.app-sidebar__toggle')).not.toBeNull()
	})

	it('renders the toggle into the element given by toggle-container', () => {
		const host = container('widget-host')

		mountClosed({ toggleContainer: host })

		expect(host.querySelector('.app-sidebar__toggle')).not.toBeNull()
	})

	it('accepts a selector as toggle-container', () => {
		const host = container('widget-host')

		mountClosed({ toggleContainer: '#widget-host' })

		expect(host.querySelector('.app-sidebar__toggle')).not.toBeNull()
	})

	it('prefers toggle-container over the content element', () => {
		const content = container('content-vue')
		const host = container('widget-host')

		mountClosed({ toggleContainer: host }, { [CONTENT_SELECTOR_KEY]: '#content-vue' })

		expect(host.querySelector('.app-sidebar__toggle')).not.toBeNull()
		expect(content.querySelector('.app-sidebar__toggle')).toBeNull()
	})

	it('warns when there is nowhere to render the toggle', () => {
		const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})

		mountClosed()

		expect(document.querySelector('.app-sidebar__toggle')).toBeNull()
		expect(warn).toHaveBeenCalledTimes(1)
	})

	it('does not warn when the toggle is turned off', () => {
		const warn = vi.spyOn(logger, 'warn').mockImplementation(() => {})

		mountClosed({ noToggle: true })

		expect(warn).not.toHaveBeenCalled()
	})
})
