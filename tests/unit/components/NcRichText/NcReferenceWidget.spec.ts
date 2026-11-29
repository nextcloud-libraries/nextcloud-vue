/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Wrapper } from '@vue/test-utils'
import type Vue from 'vue'

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { mount } from '@vue/test-utils'
import { setImmediate } from 'node:timers'
import NcReferenceWidget from '../../../../src/components/NcRichText/NcReferenceWidget.vue'
import { registerWidget } from '../../../../src/functions/reference/widgets.ts'
import { logger } from '../../../../src/utils/logger.ts'

const reference = {
	richObjectType: 'test_widget',
	richObject: {},
	openGraphObject: { id: '1', name: 'Name', description: null, thumb: null, link: 'https://cloud.test/1' },
	accessible: true,
}

/**
 * Wait until all pending promises are settled, also with fake timers
 */
async function flushPromises() {
	await new Promise((resolve) => setImmediate(resolve))
}

describe('NcReferenceWidget.vue', () => {
	const originalIntersectionObserver = window.IntersectionObserver
	const render = jest.fn<(...args: unknown[]) => unknown>()
	const destroy = jest.fn<(el: HTMLElement) => void>()
	let intersect: (isIntersecting: boolean) => Promise<void>

	beforeEach(() => {
		window.IntersectionObserver = class {
			constructor(callback: (entries: object[]) => void) {
				intersect = async (isIntersecting) => {
					callback([{ isIntersecting, time: 0 }])
					await flushPromises()
				}
			}

			observe() {}
			disconnect() {}
		} as unknown as typeof IntersectionObserver
		window._vue_richtext_widgets = {}
		registerWidget('test_widget', render, destroy)
	})

	afterEach(() => {
		window.IntersectionObserver = originalIntersectionObserver
		jest.useRealTimers()
		jest.restoreAllMocks()
		render.mockReset()
		destroy.mockReset()
	})

	it('destroys the element the widget was rendered into', async () => {
		const wrapper = mount(NcReferenceWidget, { propsData: { reference } })
		await flushPromises()
		await intersect(true)

		wrapper.destroy()

		expect(render).toHaveBeenCalledTimes(1)
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
	})

	it('destroys the preview when it renders the interactive view', async () => {
		const wrapper = mount(NcReferenceWidget, { propsData: { reference, interactiveOptIn: true } })
		await flushPromises()
		await intersect(true)

		await wrapper.find('button').trigger('click')
		await flushPromises()

		expect(render.mock.calls.map(([, options]) => (options as { interactive: boolean }).interactive)).toEqual([false, true])
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
		expect(destroy.mock.invocationCallOrder[0]).toBeLessThan(render.mock.invocationCallOrder[1]!)
	})

	it.each([
		['synchronously', undefined],
		['asynchronously', Promise.resolve()],
	])('destroys a widget that is rendered %s right when it is removed', async (_, rendering) => {
		render.mockReturnValueOnce(rendering)
		const wrapper = mount(NcReferenceWidget, { propsData: { reference } })
		await flushPromises()
		await intersect(true)

		wrapper.destroy()

		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
	})

	it.each([
		['unmounted', (wrapper: Wrapper<Vue>) => wrapper.destroy()],
		['replaced by the interactive view', (wrapper: Wrapper<Vue>) => wrapper.find('button').trigger('click')],
	])('destroys a widget that is %s while it is rendering once it is rendered', async (_, remove) => {
		const { promise, resolve } = Promise.withResolvers<void>()
		render.mockReturnValueOnce(promise)
		const wrapper = mount(NcReferenceWidget, { propsData: { reference, interactiveOptIn: true } })
		await flushPromises()
		await intersect(true)

		await remove(wrapper)
		await flushPromises()
		expect(destroy).not.toHaveBeenCalled()

		resolve()
		await flushPromises()
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
	})

	it('destroys and reports a widget that could not be rendered', async () => {
		const { promise, reject } = Promise.withResolvers<void>()
		const reported = jest.fn()
		// Jest fails a test with an unhandled rejection, so handle the one the browser reports
		jest.spyOn(promise, 'finally').mockImplementation((onFinally) => Promise.prototype.finally.call(promise, onFinally).catch(reported))
		render.mockReturnValueOnce(promise)
		const wrapper = mount(NcReferenceWidget, { propsData: { reference } })
		await flushPromises()
		await intersect(true)

		wrapper.destroy()
		reject(new Error('Could not load the widget'))
		await flushPromises()

		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
		expect(reported).toHaveBeenCalledTimes(1)
	})

	it('renders the interactive view of a widget whose preview can not be destroyed', async () => {
		const log = jest.spyOn(logger, 'error').mockImplementation(() => {})
		destroy.mockImplementationOnce(() => {
			throw new Error('Could not destroy the widget')
		})
		const wrapper = mount(NcReferenceWidget, { propsData: { reference, interactiveOptIn: true } })
		await flushPromises()
		await intersect(true)

		await wrapper.find('button').trigger('click')
		await flushPromises()

		expect(render).toHaveBeenCalledTimes(2)
		expect(log).toHaveBeenCalledTimes(1)
	})

	it('renders a widget again that was destroyed while it was out of the viewport', async () => {
		jest.useFakeTimers()
		mount(NcReferenceWidget, { propsData: { reference } })
		await flushPromises()
		await intersect(true)

		await intersect(false)
		await jest.advanceTimersByTimeAsync(3 * 60 * 1000)
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])

		await intersect(true)
		expect(render).toHaveBeenCalledTimes(2)
	})

	it.each([true, false])('only offers the interactive view of a reference the viewer can access: %s', (accessible) => {
		const wrapper = mount(NcReferenceWidget, { propsData: { reference: { ...reference, accessible }, interactiveOptIn: true } })

		expect(wrapper.find('.toggle-interactive--button').exists()).toBe(accessible)
		expect(wrapper.classes('toggle-interactive')).toBe(accessible)
	})
})
