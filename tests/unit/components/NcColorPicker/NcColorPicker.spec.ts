/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import NcColorPicker from '../../../../src/components/NcColorPicker/NcColorPicker.vue'

describe('NcColorPicker', () => {
	it('picks the same contrast color for short and full hex colors', async () => {
		const wrapper = mount(NcColorPicker, {
			attachTo: document.body,
			props: {
				open: true,
				modelValue: undefined,
				palette: ['#fff', '#ffffff', '#000', '#000000'],
			},
			slots: { default: '<button>Pick</button>' },
		})

		await vi.waitFor(() => {
			expect(document.body.querySelectorAll('.color-picker__simple-color-circle')).toHaveLength(4)
		})

		const colors = [...document.body.querySelectorAll<HTMLElement>('.color-picker__simple-color-circle')]
			.map((circle) => circle.style.color)

		// Dark check mark on white, light check mark on black
		expect(colors).toEqual([
			'rgb(0, 0, 0)',
			'rgb(0, 0, 0)',
			'rgb(255, 255, 255)',
			'rgb(255, 255, 255)',
		])

		wrapper.unmount()
	})
})
