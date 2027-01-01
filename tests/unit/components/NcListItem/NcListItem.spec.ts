/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import NcListItem from '../../../../src/components/NcListItem/NcListItem.vue'

describe('NcListItem.vue', () => {
	it('lays out the name in its own direction', () => {
		const wrapper = mount(NcListItem, { props: { name: '2026 projects!' } })

		expect(wrapper.find('.list-item-content__name [dir="auto"]').text()).toBe('2026 projects!')
	})

	it('leaves the layout of the row and of its slots to the direction of the page', async () => {
		const wrapper = mount(NcListItem, {
			props: { name: '2026 projects!' },
			slots: { name: '<b>Projects</b>', subname: '<i>Shared with alice</i>' },
		})
		await nextTick()

		expect(wrapper.find('.list-item-content__name').html()).toContain('<b>Projects</b>')
		expect(wrapper.find('.list-item-content__subname').html()).toContain('<i>Shared with alice</i>')
		expect(wrapper.find('[dir]').exists()).toBe(false)
	})

	it('hides the actions after the focus moved to another element', async () => {
		const outside = document.createElement('button')
		document.body.appendChild(outside)
		const wrapper = mount(NcListItem, {
			attachTo: document.body,
			props: { name: 'Team offsite', href: '#' },
			slots: { actions: '<button type="button">Edit</button>' },
		})
		await nextTick()

		;(wrapper.find('.list-item__anchor').element as HTMLElement).focus()
		await nextTick()
		expect(wrapper.find('.list-item-content__actions').exists()).toBe(true)

		outside.focus()
		await nextTick()
		expect(wrapper.find('.list-item-content__actions').exists()).toBe(true)

		await new Promise((resolve) => setTimeout(resolve, 0))
		await nextTick()
		expect(wrapper.find('.list-item-content__actions').exists()).toBe(false)

		wrapper.unmount()
		outside.remove()
	})
})
