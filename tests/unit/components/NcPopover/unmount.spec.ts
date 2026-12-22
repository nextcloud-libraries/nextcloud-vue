/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest'
import NcPopover from '../../../../src/components/NcPopover/NcPopover.vue'

describe('NcPopover unmount', () => {
	beforeAll(() => {
		window.OC.debug = false
	})

	afterEach(() => {
		vi.restoreAllMocks()
	})

	test('does not read the layout when unmounting a hover popover', () => {
		const wrapper = mount(NcPopover, {
			props: {
				popoverTriggers: ['hover'],
				triggers: ['hover', 'focus', 'click'],
			},
			slots: {
				default: 'Popover content',
				trigger: '<button>Trigger</button>',
			},
			attachTo: document.body,
		})

		const getBoundingClientRect = vi.spyOn(Element.prototype, 'getBoundingClientRect')
		wrapper.unmount()

		expect(getBoundingClientRect).not.toHaveBeenCalled()
	})
})
