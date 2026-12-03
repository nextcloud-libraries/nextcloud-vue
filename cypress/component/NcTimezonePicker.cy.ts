/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from 'cypress/vue2'
import NcTimezonePicker from '../../src/components/NcTimezonePicker/NcTimezonePicker.vue'

describe('NcTimezonePicker', () => {
	it('UTC can be searched and selected using the browser timezone list', () => {
		mount(NcTimezonePicker, {
			propsData: { modelValue: 'Europe/London' },
			listeners: { 'update:modelValue': cy.spy().as('selected') },
		})

		cy.get('input[type="search"]').type('UTC')

		cy.get('[role="option"]')
			.should('have.length', 1)
			.and('have.text', 'UTC')
			.and('be.visible')
			.click()

		cy.get('@selected').should('have.been.calledOnceWithExactly', 'UTC')
	})
})
