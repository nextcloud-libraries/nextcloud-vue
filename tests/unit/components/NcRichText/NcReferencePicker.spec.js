/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import NcReferencePicker from '../../../../src/components/NcRichText/NcReferencePicker/NcReferencePicker.vue'
import { NcCustomPickerRenderResult, registerCustomPickerElement } from '../../../../src/functions/reference/customPickerElements.ts'

enableAutoUnmount(afterEach)

const provider = { id: 'test', title: 'Test' }

/**
 * Create the element of a picker with a button and a search field
 */
function createElement() {
	const element = document.createElement('div')
	element.innerHTML = '<button class="help">Help</button><input class="search">'
	return element
}

/**
 * Append the element of a picker to the element it is rendered into
 *
 * @param {HTMLElement} el The element to render into
 */
function renderElement(el) {
	const element = createElement()
	el.append(element)
	return new NcCustomPickerRenderResult(element, {})
}

/**
 * Mount the picker dialog next to a close button
 *
 * @param {object} props The props of the picker
 */
function mountPicker(props = {}) {
	return mount({
		components: { NcReferencePicker },
		setup: () => ({ props }),
		template: '<button class="close">Close</button><NcReferencePicker ref="picker" v-bind="props" />',
	}, { attachTo: document.body })
}

describe('NcReferencePicker', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		window._vue_richtext_custom_picker_elements = {}
		// jsdom has no layout, which tabbable takes for hidden elements
		vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}])
	})

	afterEach(() => {
		vi.useRealTimers()
		vi.restoreAllMocks()
	})

	it('focuses the first focusable element of a custom picker element it opens with', async () => {
		registerCustomPickerElement('test', renderElement)
		mountPicker({ initialProvider: provider })

		await vi.advanceTimersByTimeAsync(300)

		expect(document.activeElement.className).toBe('help')
	})

	it('focuses a custom picker element the user selected', async () => {
		registerCustomPickerElement('test', renderElement)
		const wrapper = mountPicker()
		await flushPromises()

		wrapper.vm.$refs.picker.onProviderSelected(provider)
		await flushPromises()

		expect(document.activeElement.className).toBe('help')
	})

	it('focuses a custom picker element that replaces the element it is rendered into', async () => {
		registerCustomPickerElement('test', (el) => {
			const element = createElement()
			el.replaceWith(element)
			return new NcCustomPickerRenderResult(element, {})
		})
		mountPicker({ initialProvider: provider })

		await vi.advanceTimersByTimeAsync(300)

		expect(document.activeElement.className).toBe('help')
	})

	it('keeps the focus where a custom picker element put it', async () => {
		registerCustomPickerElement('test', (el) => {
			const result = renderElement(el)
			el.querySelector('.search').focus()
			return result
		})
		mountPicker({ initialProvider: provider })

		await vi.advanceTimersByTimeAsync(300)

		expect(document.activeElement.className).toBe('search')
	})

	it('focuses a custom picker element once it is rendered', async () => {
		const { promise, resolve } = Promise.withResolvers()
		registerCustomPickerElement('test', (el) => promise.then(() => renderElement(el)))
		mountPicker({ initialProvider: provider })
		await vi.advanceTimersByTimeAsync(300)
		// A focus trap around the picker
		document.querySelector('.close').focus()

		resolve()
		await flushPromises()

		expect(document.activeElement.className).toBe('help')
	})

	it('focuses a custom picker element whose root is not an element', async () => {
		registerCustomPickerElement('test', (el) => {
			renderElement(el)
			return new NcCustomPickerRenderResult(el.appendChild(document.createTextNode('')), {})
		})
		mountPicker({ initialProvider: provider })

		await vi.advanceTimersByTimeAsync(300)

		expect(document.activeElement.className).toBe('help')
	})

	it('reports a custom picker element that could not be rendered once', async () => {
		const unhandled = vi.fn()
		process.on('unhandledRejection', unhandled)
		onTestFinished(() => {
			process.off('unhandledRejection', unhandled)
		})
		registerCustomPickerElement('test', () => Promise.reject(new Error('Could not load the picker')))
		mountPicker({ initialProvider: provider })

		await vi.advanceTimersByTimeAsync(300)
		vi.useRealTimers()
		await flushPromises()

		expect(unhandled).toHaveBeenCalledTimes(1)
	})
})
