/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { beforeEach, describe, expect, it } from 'vitest'
import { getTrapStack } from '../../../../src/functions/focusTrap/index.ts'

describe('getTrapStack', () => {
	beforeEach(() => {
		delete window._nc_focus_trap
	})

	it('returns the stack that another app created on the page', () => {
		const stackOfAnotherApp = window._nc_focus_trap = []

		expect(getTrapStack()).toBe(stackOfAnotherApp)
	})

	it('creates the stack of the page if there is none and returns it from then on', () => {
		const stack = getTrapStack()

		expect(stack).toEqual([])
		expect(window._nc_focus_trap).toBe(stack)
		expect(getTrapStack()).toBe(stack)
	})
})
