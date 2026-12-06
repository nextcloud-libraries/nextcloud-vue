/**
 * SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import NcRichContenteditable from '../../../../src/components/NcRichContenteditable/NcRichContenteditable.vue'

// FIXME: find a way to use Tribute in JSDOM or test with e2e
vi.mock('tributejs/dist/tribute.esm.js', () => {
	const Tribute = vi.fn(class {
		attach = vi.fn()
		detach = vi.fn()
	})

	return { default: Tribute }
})

function mountNcRichContenteditable({ props, attrs }: any = {}) {
	let currentValue = props?.modelVvalue ?? ''

	const wrapper = mount(NcRichContenteditable, {
		props: {
			modelValue: currentValue,
			...props,
		},
		attrs: {
			'update:modelValue': ($event) => {
				currentValue = $event
				wrapper.setProps({ modelValue: $event })
			},
			...attrs,
		},
		attachTo: document.body,
	})

	const getCurrentValue = () => currentValue

	const contentEditable = () => wrapper.find('[contenteditable="plaintext-only"')

	const inputValue = async (newValue) => {
		contentEditable().element.innerHTML += newValue
		await contentEditable().trigger('input')
	}

	return {
		wrapper,
		contentEditable,
		getCurrentValue,
		inputValue,
	}
}

describe('NcRichContenteditable', () => {
	it('should update modelValue during input', async () => {
		const { inputValue, wrapper } = mountNcRichContenteditable()
		const TEST_TEXT = 'Test Text'
		await inputValue('Test Text')
		expect(wrapper.emitted('update:modelValue')).toBeDefined()
		expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toBe(TEST_TEXT)
	})

	it('should not emit "submit" during input', async () => {
		const { inputValue, wrapper } = mountNcRichContenteditable()
		await inputValue('Test Text')
		expect(wrapper.emitted('submit')).not.toBeDefined()
	})

	it('should emit "paste" on past', async () => {
		const { contentEditable, wrapper } = mountNcRichContenteditable()
		await contentEditable().trigger('paste', { clipboardData: { getData: () => 'PASTED_TEXT', files: [], items: {} } })
		expect(wrapper.emitted('paste')).toBeDefined()
		expect(wrapper.emitted('paste')).toHaveLength(1)
	})

	it('should not let the autocompletion handle pasted input', async () => {
		const { contentEditable, wrapper } = mountNcRichContenteditable()
		// Registered after the component's own listeners, like Tribute.js does on attach
		const lateListener = vi.fn()
		contentEditable().element.addEventListener('input', lateListener)

		contentEditable().element.innerHTML = '/path/to/file'
		contentEditable().element.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste', bubbles: true }))
		expect(lateListener).not.toHaveBeenCalled()
		expect(wrapper.emitted('update:modelValue')).toBeDefined()

		contentEditable().element.dispatchEvent(new InputEvent('input', { inputType: 'insertText', bubbles: true }))
		expect(lateListener).toHaveBeenCalledOnce()
	})

	it('should emit "submit" on Enter', async () => {
		const { contentEditable, inputValue, wrapper } = mountNcRichContenteditable()

		await inputValue('Test Text')

		await contentEditable().trigger('keydown', { key: 'Enter' }) // Enter

		expect(wrapper.emitted('submit')).toBeDefined()
		expect(wrapper.emitted('submit')).toHaveLength(1)
	})

	it('should not emit "submit" on Enter during composition session', async () => {
		const { contentEditable, inputValue, wrapper } = mountNcRichContenteditable()

		await contentEditable().trigger('compositionstart')
		await inputValue('猫')
		await contentEditable().trigger('keydown', { key: 'Enter', isComposing: true }) // Enter
		await contentEditable().trigger('compositionend')
		await inputValue(' - means "Cat"')
		await contentEditable().trigger('keydown', { key: 'Enter' }) // Enter

		expect(wrapper.emitted('submit')).toBeDefined()
		expect(wrapper.emitted('submit')).toHaveLength(1)
	})

	it('should not emit "submit" on Enter confirming IME composition after compositionend (Safari)', async () => {
		const { contentEditable, inputValue, wrapper } = mountNcRichContenteditable()

		await contentEditable().trigger('compositionstart')
		await inputValue('你')
		await contentEditable().trigger('compositionend')
		await contentEditable().trigger('keydown', { key: 'Enter', keyCode: 229 }) // Enter confirming IME candidate
		await contentEditable().trigger('keydown', { key: 'Enter', keyCode: 13 }) // Enter

		expect(wrapper.emitted('submit')).toBeDefined()
		expect(wrapper.emitted('submit')).toHaveLength(1)
	})

	it('should emit "submit" on Enter when compositionend is missing', async () => {
		const { contentEditable, inputValue, wrapper } = mountNcRichContenteditable()

		await contentEditable().trigger('compositionstart')
		await inputValue('`')
		await contentEditable().trigger('keydown', { key: 'Enter', keyCode: 13 }) // Enter

		expect(wrapper.emitted('submit')).toBeDefined()
		expect(wrapper.emitted('submit')).toHaveLength(1)
	})

	it('should emit "submit" on Enter committing a dead key (Safari)', async () => {
		const { contentEditable, inputValue, wrapper } = mountNcRichContenteditable()

		await contentEditable().trigger('compositionstart')
		await inputValue('`')
		await contentEditable().trigger('compositionend')
		await contentEditable().trigger('keydown', { key: '`\r', code: 'Enter' }) // Enter, test-utils overrides code with keyCode

		expect(wrapper.emitted('submit')).toBeDefined()
		expect(wrapper.emitted('submit')).toHaveLength(1)
	})

	it('should proxy component events listeners to native event handlers', async () => {
		const handlers = {
			onFocus: vi.fn(),
			onPaste: vi.fn(),
			onBlur: vi.fn(),
		}
		const { contentEditable } = mountNcRichContenteditable({
			attrs: handlers,
		})

		await contentEditable().trigger('focus')
		await contentEditable().trigger('paste', { clipboardData: { getData: () => 'PASTED_TEXT', files: [], items: {} } })
		await contentEditable().trigger('blur')

		expect(handlers.onFocus).toHaveBeenCalledTimes(1)
		expect(handlers.onPaste).toHaveBeenCalledTimes(1)
		expect(handlers.onBlur).toHaveBeenCalledTimes(1)
	})

	it('should has accessible placeholder from placeholder prop', async () => {
		const PLACEHOLDER = 'TEST_PLACEHOLDER'
		const { contentEditable } = mountNcRichContenteditable({
			props: {
				placeholder: PLACEHOLDER,
			},
		})
		expect(contentEditable().attributes('aria-placeholder')).toBe(PLACEHOLDER)
	})
})
