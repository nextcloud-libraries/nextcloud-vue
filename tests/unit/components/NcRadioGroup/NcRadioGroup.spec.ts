/**
 * SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import NcRadioGroup from '../../../../src/components/NcRadioGroup/NcRadioGroup.vue'
import NcRadioGroupButton from '../../../../src/components/NcRadioGroupButton/NcRadioGroupButton.vue'

/**
 * Create the radio buttons used inside a radio group
 */
function createButtons() {
	return [
		h(NcRadioGroupButton, { value: 'first', label: 'First' }),
		h(NcRadioGroupButton, { value: 'second', label: 'Second' }),
		h(NcRadioGroupButton, { value: 'third', label: 'Third' }),
	]
}

describe('NcRadioGroup', () => {
	it('uses the same name for all radio buttons of the group', () => {
		const wrapper = mount(NcRadioGroup, {
			props: {
				label: 'Test group',
			},
			slots: {
				default: () => createButtons(),
			},
		})

		const inputs = wrapper.findAll('input')
		expect(inputs).toHaveLength(3)

		const names = inputs.map((input) => input.attributes('name'))
		expect(names[0]).toBeTruthy()
		expect(new Set(names).size).toBe(1)
	})

	it('uses a different name for each radio group', () => {
		const firstGroup = mount(NcRadioGroup, {
			props: {
				label: 'First group',
			},
			slots: {
				default: () => createButtons(),
			},
		})
		const secondGroup = mount(NcRadioGroup, {
			props: {
				label: 'Second group',
			},
			slots: {
				default: () => createButtons(),
			},
		})

		const firstName = firstGroup.find('input').attributes('name')
		const secondName = secondGroup.find('input').attributes('name')

		expect(firstName).toBeTruthy()
		expect(secondName).toBeTruthy()
		expect(firstName).not.toBe(secondName)
	})

	it('uses the name prop for all radio buttons of the group', () => {
		const wrapper = mount(NcRadioGroup, {
			props: {
				label: 'Test group',
				name: 'custom-group-name',
			},
			slots: {
				default: () => createButtons(),
			},
		})

		const inputs = wrapper.findAll('input')
		expect(inputs).toHaveLength(3)

		for (const input of inputs) {
			expect(input.attributes('name')).toBe('custom-group-name')
		}
	})
})
