/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { FocusTrap } from 'focus-trap'

import { createFocusTrap } from 'focus-trap'
import { afterEach, describe, expect, it } from 'vitest'
import { createTrapStackController, getTrapStack } from '../../../src/utils/focusTrap.ts'

/**
 * Activate a focus trap on the global stack, like a modal or a popover does.
 */
function openTrap(): FocusTrap {
	const container = document.createElement('div')
	document.body.append(container)

	return createFocusTrap(container, {
		trapStack: getTrapStack(),
		fallbackFocus: container,
	}).activate()
}

describe('createTrapStackController', () => {
	afterEach(() => {
		for (const trap of [...getTrapStack()]) {
			trap.deactivate()
		}
		document.body.replaceChildren()
	})

	it('resumes the focus trap of a modal once a second modal, opened while it was paused, is closed', () => {
		const modal = openTrap()
		const controller = createTrapStackController()
		controller.pause()
		const secondModal = openTrap()

		controller.unpause()
		expect(modal.paused).toBe(true)
		expect(secondModal.paused).toBe(false)

		secondModal.deactivate()
		expect(modal.paused).toBe(false)
	})

	it('resumes the focus trap of a modal if a popover above it was closed while both were paused', () => {
		const modal = openTrap()
		const popover = openTrap()
		const controller = createTrapStackController()
		controller.pause()

		popover.deactivate()
		expect(modal.paused).toBe(true)

		controller.unpause()
		expect(modal.paused).toBe(false)
	})
})
