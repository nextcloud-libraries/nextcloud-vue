/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { expect, test } from 'vitest'
import NcPasswordField from '../../../../src/components/NcPasswordField/index.ts'
import source from '../../../../src/components/NcPasswordField/NcPasswordField.vue?raw'

test('the visibility toggle sits inward of the input end edge', () => {
	const wrapper = mount(NcPasswordField, {
		props: {
			label: 'Password',
			modelValue: '',
		},
	})

	const field = wrapper.get('.password-field')
	const button = wrapper.get('.input-field__trailing-button')

	expect(field.classes()).toContain('input-field--trailing-icon')
	expect(field.classes()).toContain('password-field')
	expect(button.classes()).toContain('input-field__trailing-button')
	expect(source).toContain('inset-inline-end: var(--default-clickable-area)')
	expect(source).toContain('--input-padding-end: calc(2 * var(--default-clickable-area) - var(--default-grid-baseline))')
})
