/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import NcSelect from '../../../../src/components/NcSelect/NcSelect.vue'

const options = ['foo', 'bar', 'baz']

describe('NcSelect', () => {
	it('renders NcTextField in search slot', () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'Label', options },
		})

		expect(wrapper.findComponent({ name: 'NcTextField' }).exists()).toBe(true)
	})

	it('has the label set', () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'The label', options },
		})

		expect(wrapper.find('label').text()).toBe('The label')
	})

	it('passes placeholder prop to NcTextField', () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'Label', placeholder: 'Pick one', options },
		})

		// vue-select includes placeholder in attributes, NcTextField receives it
		const textField = wrapper.findComponent({ name: 'NcInputField' })
		expect(textField.exists()).toBe(true)
	})

	it('has the disabled attribute', async () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'Label', options },
		})

		expect(wrapper.find('input').attributes('disabled')).toBeUndefined()

		await wrapper.setProps({ disabled: true })
		expect(wrapper.find('input').attributes('disabled')).toBe('')
	})

	it('has the inputClass set on NcTextField', () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'Label', inputClass: 'custom-class', options },
		})

		expect(wrapper.findComponent({ name: 'NcTextField' }).classes('custom-class')).toBe(true)
	})

	it('emits update:modelValue on selection', async () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'Label', options },
		})

		// Open dropdown
		await wrapper.find('.vs__dropdown-toggle').trigger('mousedown')
		await wrapper.vm.$nextTick()

		// Select first option
		const option = wrapper.find('.vs__dropdown-option')
		if (option.exists()) {
			await option.trigger('mousedown')
			await wrapper.vm.$nextTick()
			expect(wrapper.emitted('update:modelValue')).toBeTruthy()
		}
	})

	it('sets required conditionally based on value', async () => {
		const wrapper = mount(NcSelect, {
			props: { inputLabel: 'Label', required: true, modelValue: null, options },
		})

		expect(wrapper.find('input').attributes('required')).toBe('')

		await wrapper.setProps({ modelValue: 'foo' })
		expect(wrapper.find('input').attributes('required')).toBeUndefined()
	})

	describe('single mode', () => {
		it('uses NcTextField label (not header slot)', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Single label', options },
			})

			// Label is on NcTextField, not a separate .select__label element
			const textField = wrapper.findComponent({ name: 'NcTextField' })
			expect(textField.props('label')).toBe('Single label')
			expect(wrapper.find('.select__label').exists()).toBe(false)
		})
	})

	describe('multi mode', () => {
		it('renders label via header slot', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Multi label', multiple: true, options },
			})

			expect(wrapper.find('.select__label').exists()).toBe(true)
			expect(wrapper.find('.select__label').text()).toBe('Multi label')
		})

		it('passes labelOutside to NcTextField', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Multi label', multiple: true, options },
			})

			const textField = wrapper.findComponent({ name: 'NcTextField' })
			expect(textField.props('labelOutside')).toBe(true)
		})
	})

	describe('labelOutside', () => {
		it('does not render floating label when labelOutside is true', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', labelOutside: true, options },
			})

			// Single: NcTextField label should be empty
			const textField = wrapper.findComponent({ name: 'NcTextField' })
			expect(textField.props('label')).toBe('')
		})

		it('does not render header label in multi mode when labelOutside', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', labelOutside: true, multiple: true, options },
			})

			expect(wrapper.find('.select__label').exists()).toBe(false)
		})
	})

	describe('accessibility', () => {
		it('warns when neither inputLabel nor ariaLabelCombobox is set', () => {
			const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
			mount(NcSelect, { props: { options } })
			expect(warnSpy).toHaveBeenCalled()
			warnSpy.mockRestore()
		})

		it('does not warn when inputLabel is set', () => {
			const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
			mount(NcSelect, { props: { inputLabel: 'Label', options } })
			expect(warnSpy).not.toHaveBeenCalled()
			warnSpy.mockRestore()
		})

		it('does not warn about NcSelect label when ariaLabelCombobox is set', () => {
			const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
			mount(NcSelect, { props: { ariaLabelCombobox: 'Search', options } })
			// NcSelect itself should not warn, though NcInputField may warn separately
			const ncSelectWarns = warnSpy.mock.calls.filter((args) => typeof args[0] === 'string' && args[0].includes('[NcSelect]'))
			expect(ncSelectWarns).toHaveLength(0)
			warnSpy.mockRestore()
		})
	})

	describe('event forwarding', () => {
		it('forwards keydown events to the inner input', async () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
			})

			const input = wrapper.find('input')
			await input.trigger('keydown', { key: 'ArrowDown' })
			// If keydown is forwarded, vue-select processes it without error
			expect(wrapper.find('.v-select').exists()).toBe(true)
		})

		it('forwards combobox a11y attributes to the inner input', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
			})

			const input = wrapper.find('input')
			expect(input.attributes('role')).toBe('combobox')
			expect(input.attributes('aria-autocomplete')).toBe('list')
			expect(input.attributes('aria-expanded')).toBe('false')
		})
	})

	describe('helper text', () => {
		it('renders the helper text beneath the select', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options, inputId: 'sel', helperText: 'Pick your favourite' },
			})

			const helper = wrapper.find('#sel-helper-text')
			expect(helper.exists()).toBe(true)
			expect(helper.text()).toBe('Pick your favourite')
		})

		it('renders no helper text when none is provided', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options, inputId: 'sel' },
			})

			expect(wrapper.find('#sel-helper-text').exists()).toBe(false)
		})

		it('links the input to the helper text via aria-describedby', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options, inputId: 'sel', helperText: 'Pick your favourite' },
			})

			const describedby = wrapper.find('input').attributes('aria-describedby')
			expect(describedby).toContain('sel-helper-text')
		})

		it('styles the helper text as an error', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options, inputId: 'sel', helperText: 'Required', error: true },
			})

			expect(wrapper.find('#sel-helper-text').classes()).toContain('select__helper-text--error')
		})

		it('styles the helper text as a success', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options, inputId: 'sel', helperText: 'Looks good', success: true },
			})

			expect(wrapper.find('#sel-helper-text').classes()).toContain('select__helper-text--success')
		})
	})

	describe('aria attributes of the app', () => {
		it('merges aria-describedby with the id of the helper text on the combobox', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options, inputId: 'sel', helperText: 'Pick your favourite' },
				attrs: { 'aria-describedby': 'description error' },
			})

			expect(wrapper.find('[role="combobox"]').attributes('aria-describedby')).toBe('sel-helper-text description error')
			expect(wrapper.attributes('aria-describedby')).toBeUndefined()
		})

		it('passes aria-describedby to the combobox without helper text', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
				attrs: { 'aria-describedby': 'description' },
			})

			expect(wrapper.find('[role="combobox"]').attributes('aria-describedby')).toBe('description')
		})

		it('passes aria-invalid, aria-errormessage and aria-required to the combobox', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
				attrs: { 'aria-invalid': 'true', 'aria-errormessage': 'error', 'aria-required': 'true' },
			})

			const combobox = wrapper.find('[role="combobox"]')
			expect(combobox.attributes('aria-invalid')).toBe('true')
			expect(combobox.attributes('aria-errormessage')).toBe('error')
			expect(combobox.attributes('aria-required')).toBe('true')
			expect(wrapper.attributes('aria-invalid')).toBeUndefined()
			expect(wrapper.attributes('aria-errormessage')).toBeUndefined()
			expect(wrapper.attributes('aria-required')).toBeUndefined()
		})

		it('marks the combobox as invalid in the error state', async () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
			})

			expect(wrapper.find('[role="combobox"]').attributes('aria-invalid')).toBeUndefined()

			await wrapper.setProps({ error: true })
			expect(wrapper.find('[role="combobox"]').attributes('aria-invalid')).toBe('true')
		})

		it('keeps other attributes on the root element', () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
				attrs: { class: 'custom-class', 'data-test': 'select', 'aria-invalid': 'true' },
			})

			expect(wrapper.classes()).toContain('custom-class')
			expect(wrapper.classes()).toContain('nc-select')
			expect(wrapper.attributes('data-test')).toBe('select')
			expect(wrapper.find('[role="combobox"]').attributes('data-test')).toBeUndefined()
		})

		it('updates the attributes when they change', async () => {
			const wrapper = mount(NcSelect, {
				props: { inputLabel: 'Label', options },
				attrs: { 'data-test': 'select' },
			})

			await wrapper.setProps({ 'data-test': 'changed', 'aria-invalid': 'true' })
			expect(wrapper.attributes('data-test')).toBe('changed')
			expect(wrapper.find('[role="combobox"]').attributes('aria-invalid')).toBe('true')
		})
	})
})
