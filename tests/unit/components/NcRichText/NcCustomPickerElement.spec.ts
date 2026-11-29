/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import NcCustomPickerElement from '../../../../src/components/NcRichText/NcReferencePicker/NcCustomPickerElement.vue'
import { NcCustomPickerRenderResult, registerCustomPickerElement } from '../../../../src/functions/reference/customPickerElements.ts'
import { logger } from '../../../../src/utils/logger.ts'

describe('NcCustomPickerElement.vue', () => {
	const destroy = vi.fn()

	beforeEach(() => {
		destroy.mockClear()
		window._vue_richtext_custom_picker_elements = {}
	})

	it('destroys an element with its render result', async () => {
		registerCustomPickerElement('test', (el: HTMLElement) => new NcCustomPickerRenderResult(el, { app: 1 }), destroy)
		const wrapper = mount(NcCustomPickerElement, { props: { provider: { id: 'test' } } })
		const el = wrapper.element
		await flushPromises()

		wrapper.unmount()

		expect(destroy.mock.calls).toEqual([[el, { element: el, object: { app: 1 } }]])
	})

	it('destroys an element that is rendered without a result', async () => {
		const unhandled = vi.fn()
		process.on('unhandledRejection', unhandled)
		onTestFinished(() => {
			process.off('unhandledRejection', unhandled)
		})
		registerCustomPickerElement('test', () => {}, destroy)
		const wrapper = mount(NcCustomPickerElement, { props: { provider: { id: 'test' } } })
		const el = wrapper.element
		await flushPromises()

		wrapper.unmount()

		expect(destroy.mock.calls).toEqual([[el, null]])
		expect(unhandled).toHaveBeenCalledTimes(1)
	})

	it('waits for an element that is still rendering before it destroys it', async () => {
		const { promise, resolve } = Promise.withResolvers<NcCustomPickerRenderResult>()
		registerCustomPickerElement('test', () => promise, destroy)
		const wrapper = mount(NcCustomPickerElement, { props: { provider: { id: 'test' } } })
		const el = wrapper.element

		wrapper.unmount()
		await flushPromises()
		expect(destroy).not.toHaveBeenCalled()

		resolve(new NcCustomPickerRenderResult(el as HTMLElement, { app: 1 }))
		await flushPromises()
		expect(destroy.mock.calls).toEqual([[el, { element: el, object: { app: 1 } }]])
	})

	it.each([
		['while it was rendering', async () => {}],
		['after it failed', async () => { await flushPromises() }],
	])('destroys an element that could not be rendered and was removed %s', async (_, wait) => {
		const unhandled = vi.fn()
		process.on('unhandledRejection', unhandled)
		onTestFinished(() => {
			process.off('unhandledRejection', unhandled)
		})
		registerCustomPickerElement('test', () => Promise.reject(new Error('Could not load the picker')), destroy)
		const wrapper = mount(NcCustomPickerElement, { props: { provider: { id: 'test' } } })
		const el = wrapper.element
		await wait()

		wrapper.unmount()
		await flushPromises()

		expect(destroy.mock.calls).toEqual([[el, null]])
		expect(unhandled).toHaveBeenCalledTimes(1)
	})

	it('does not destroy an element that was not rendered', () => {
		const wrapper = mount(NcCustomPickerElement, { props: { provider: { id: 'test' } } })
		registerCustomPickerElement('test', () => {}, destroy)

		wrapper.unmount()

		expect(destroy).not.toHaveBeenCalled()
	})

	it('reports an element that could not be destroyed', async () => {
		const log = vi.spyOn(logger, 'error').mockImplementation(() => {})
		onTestFinished(() => log.mockRestore())
		destroy.mockImplementationOnce(() => {
			throw new Error('Could not destroy the picker')
		})
		registerCustomPickerElement('test', (el: HTMLElement) => new NcCustomPickerRenderResult(el, {}), destroy)
		const wrapper = mount(NcCustomPickerElement, { props: { provider: { id: 'test' } } })
		await flushPromises()

		wrapper.unmount()

		expect(log).toHaveBeenCalledTimes(1)
	})
})
