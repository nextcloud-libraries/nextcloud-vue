/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { DOMWrapper, VueWrapper } from '@vue/test-utils'

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { nextTick } from 'vue'
import NcReferenceWidget from '../../../../src/components/NcRichText/NcReferenceWidget.vue'
import { registerWidget } from '../../../../src/functions/reference/widgets.ts'
import { logger } from '../../../../src/utils/logger.ts'

const reference = {
	richObjectType: 'test_widget',
	richObject: {},
	openGraphObject: { id: '1', name: 'Name', description: null, thumb: null, link: 'https://cloud.test/1' },
	accessible: true,
}

describe('NcReferenceWidget.vue', () => {
	const render = vi.fn()
	const destroy = vi.fn()
	let intersect: (isIntersecting: boolean) => Promise<void>

	beforeEach(() => {
		vi.stubGlobal('IntersectionObserver', class {
			constructor(callback: (entries: object[]) => void) {
				intersect = async (isIntersecting) => {
					callback([{ isIntersecting, time: 0 }])
					await flushPromises()
				}
			}

			observe() {}
			disconnect() {}
		})
		window._vue_richtext_widgets = {}
		registerWidget('test_widget', render, destroy)
	})

	afterEach(() => {
		vi.unstubAllGlobals()
		vi.restoreAllMocks()
		vi.clearAllMocks()
	})

	it('destroys the element the widget was rendered into', async () => {
		const wrapper = mount(NcReferenceWidget, { props: { reference } })
		await flushPromises()
		await intersect(true)

		wrapper.unmount()

		expect(render).toHaveBeenCalledTimes(1)
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
	})

	it('destroys the preview when it renders the interactive view', async () => {
		const wrapper = mount(NcReferenceWidget, { props: { reference, interactiveOptIn: true } })
		await flushPromises()
		await intersect(true)

		await wrapper.find('button').trigger('click')
		await flushPromises()

		expect(render.mock.calls.map(([, { interactive }]) => interactive)).toEqual([false, true])
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
		expect(destroy.mock.invocationCallOrder[0]).toBeLessThan(render.mock.invocationCallOrder[1]!)
	})

	it.each([
		['synchronously', undefined],
		['asynchronously', Promise.resolve()],
	])('destroys a widget that is rendered %s while it is still in the document', async (_, rendering) => {
		render.mockReturnValueOnce(rendering)
		const connected = vi.fn()
		destroy.mockImplementationOnce((el: HTMLElement) => connected(el.isConnected))
		const wrapper = mount(NcReferenceWidget, { props: { reference }, attachTo: document.body })
		await flushPromises()
		await intersect(true)

		wrapper.unmount()

		expect(connected.mock.calls).toEqual([[true]])
	})

	it.each([
		['unmounted', (wrapper: VueWrapper) => wrapper.unmount()],
		['replaced by the interactive view', (wrapper: VueWrapper) => wrapper.find('button').trigger('click')],
	])('destroys a widget that is %s while it is rendering once it is rendered', async (_, remove) => {
		const { promise, resolve } = Promise.withResolvers<void>()
		render.mockReturnValueOnce(promise)
		const wrapper = mount(NcReferenceWidget, { props: { reference, interactiveOptIn: true } })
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
		const unhandled = vi.fn()
		process.on('unhandledRejection', unhandled)
		onTestFinished(() => {
			process.off('unhandledRejection', unhandled)
		})
		const { promise, reject } = Promise.withResolvers<void>()
		render.mockReturnValueOnce(promise)
		const wrapper = mount(NcReferenceWidget, { props: { reference } })
		await flushPromises()
		await intersect(true)

		wrapper.unmount()
		reject(new Error('Could not load the widget'))
		await flushPromises()

		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])
		expect(unhandled).toHaveBeenCalledTimes(1)
	})

	it('renders the interactive view of a widget whose preview can not be destroyed', async () => {
		const log = vi.spyOn(logger, 'error').mockImplementation(() => {})
		destroy.mockImplementationOnce(() => {
			throw new Error('Could not destroy the widget')
		})
		const wrapper = mount(NcReferenceWidget, { props: { reference, interactiveOptIn: true } })
		await flushPromises()
		await intersect(true)

		await wrapper.find('button').trigger('click')
		await flushPromises()

		expect(render).toHaveBeenCalledTimes(2)
		expect(log).toHaveBeenCalledTimes(1)
	})

	it('keeps a widget that was back in the viewport in the meantime', async () => {
		vi.useFakeTimers()
		onTestFinished(() => {
			vi.useRealTimers()
		})
		mount(NcReferenceWidget, { props: { reference } })
		await flushPromises()
		await intersect(true)

		await intersect(false)
		await vi.advanceTimersByTimeAsync(2 * 60 * 1000)
		await intersect(true)
		await intersect(false)
		await vi.advanceTimersByTimeAsync(2 * 60 * 1000)

		expect(render).toHaveBeenCalledTimes(1)
		expect(destroy).not.toHaveBeenCalled()
	})

	it.each([
		['offers', 'interactive-here', true],
		['does not offer', 'no-interactive-here', false],
	])('%s the interactive view a widget says it has for the place it is rendered in', async (_, className, offered) => {
		const interactiveView = vi.fn((el: HTMLElement | null) => !el?.closest('.no-interactive-here'))
		window._vue_richtext_widgets = {}
		registerWidget('test_widget', render, destroy, { hasInteractiveView: interactiveView })
		const host = document.createElement('div')
		host.className = className
		document.body.appendChild(host)
		onTestFinished(() => host.remove())

		const wrapper = mount(NcReferenceWidget, { props: { reference, interactiveOptIn: true }, attachTo: host })
		await flushPromises()
		await intersect(true)

		expect(interactiveView).toHaveBeenCalledWith(wrapper.element)
		expect(wrapper.find('button').exists()).toBe(offered)
	})

	it('renders a widget again that was destroyed while it was out of the viewport', async () => {
		vi.useFakeTimers()
		onTestFinished(() => {
			vi.useRealTimers()
		})
		mount(NcReferenceWidget, { props: { reference } })
		await flushPromises()
		await intersect(true)

		await intersect(false)
		await vi.advanceTimersByTimeAsync(3 * 60 * 1000)
		expect(destroy.mock.calls).toEqual([[render.mock.calls[0]![0]]])

		await intersect(true)
		expect(render).toHaveBeenCalledTimes(2)
	})

	it.each([true, false])('only offers the interactive view of a reference the viewer can access: %s', (accessible) => {
		const wrapper = mount(NcReferenceWidget, { props: { reference: { ...reference, accessible }, interactiveOptIn: true } })

		expect(wrapper.find('.toggle-interactive--button').exists()).toBe(accessible)
		expect(wrapper.classes('toggle-interactive')).toBe(accessible)
	})

	describe('resizing', () => {
		const resizable = { ...reference, richObjectType: 'test_resizable' }

		beforeEach(() => {
			registerWidget('test_resizable', render, destroy, { isResizable: true })
			// Not implemented by jsdom
			HTMLElement.prototype.setPointerCapture = vi.fn()
		})

		/**
		 * Mount a resizable widget that is 400px high before any resize
		 */
		function mountResizable() {
			const wrapper = mount(NcReferenceWidget, { props: { reference: resizable }, attachTo: document.body })
			onTestFinished(() => wrapper.unmount())
			vi.spyOn(wrapper.find('.widget-custom').element, 'getBoundingClientRect')
				.mockReturnValue({ height: 400 } as DOMRect)
			return {
				handle: wrapper.find('.widget-custom__resize-handle'),
				widget: wrapper.find('.widget-custom').element as HTMLElement,
			}
		}

		/**
		 * Dispatch a pointer event, as a mouse event since jsdom has no PointerEvent
		 *
		 * @param wrapper - the event target
		 * @param type - the event type
		 * @param clientY - the vertical pointer position
		 * @param pointerId - the pointer id
		 */
		async function pointer(wrapper: DOMWrapper<Element>, type: string, clientY = 0, pointerId = 1) {
			const event = new MouseEvent(type, { clientY, bubbles: true, cancelable: true })
			Object.defineProperty(event, 'pointerId', { value: pointerId })
			wrapper.element.dispatchEvent(event)
			await nextTick()
		}

		it('marks the widget as resizable', () => {
			const { widget } = mountResizable()
			expect(widget.classList).toContain('widget-custom--resizable')
		})

		it('steps from the current height with the keyboard', async () => {
			const { handle, widget } = mountResizable()
			expect(widget.classList).not.toContain('widget-custom--resized')

			await handle.trigger('keydown', { key: 'ArrowDown' })
			expect(widget.style.height).toBe('410px')
			expect(widget.classList).toContain('widget-custom--resized')

			await handle.trigger('keydown', { key: 'ArrowUp' })
			await handle.trigger('keydown', { key: 'ArrowUp' })
			expect(widget.style.height).toBe('390px')
		})

		it('does not resize below the min-height of the widget', async () => {
			registerWidget('test_min_height', (el: HTMLElement) => {
				const root = document.createElement('div')
				root.style.minHeight = '300px'
				el.appendChild(root)
			}, destroy, { isResizable: true })
			const wrapper = mount(NcReferenceWidget, { props: { reference: { ...reference, richObjectType: 'test_min_height' } }, attachTo: document.body })
			onTestFinished(() => wrapper.unmount())
			await flushPromises()
			await intersect(true)
			vi.spyOn(wrapper.find('.widget-custom').element, 'getBoundingClientRect')
				.mockReturnValue({ height: 400 } as DOMRect)
			vi.spyOn(wrapper.find('.widget-custom__content').element, 'getBoundingClientRect')
				.mockReturnValue({ height: 396 } as DOMRect)
			const handle = wrapper.find('.widget-custom__resize-handle')

			for (let i = 0; i < 20; i++) {
				await handle.trigger('keydown', { key: 'ArrowUp' })
			}
			expect((wrapper.find('.widget-custom').element as HTMLElement).style.height).toBe('304px')
			expect(handle.attributes('aria-valuemin')).toBe('304')
		})

		it('captures the pointer and resizes until it is released', async () => {
			const { handle, widget } = mountResizable()

			await pointer(handle, 'pointerdown', 500, 7)
			expect(handle.element.setPointerCapture).toHaveBeenCalledWith(7)

			await pointer(handle, 'pointermove', 350)
			expect(widget.style.height).toBe('250px')

			await pointer(handle, 'pointerup')
			await pointer(handle, 'pointermove', 450)
			expect(widget.style.height).toBe('250px')
		})

		it('stops resizing when the pointer capture is lost', async () => {
			const { handle, widget } = mountResizable()

			await pointer(handle, 'pointerdown', 500)
			await pointer(handle, 'pointermove', 600)
			expect(widget.style.height).toBe('500px')

			await pointer(handle, 'lostpointercapture')
			await pointer(handle, 'pointermove', 700)
			expect(widget.style.height).toBe('500px')
		})
	})
})
