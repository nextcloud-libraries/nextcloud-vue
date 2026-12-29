/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import NcVNodes from '../../../../src/components/NcVNodes/NcVNodes.vue'
import ItemList from './ItemList.vue'

describe('NcVNodes.vue', () => {
	it('renders several root nodes', () => {
		const wrapper = mount(NcVNodes, { slots: { default: '<b>1</b><i>2</i>' } })
		expect(wrapper.html()).toBe('<b>1</b>\n<i>2</i>')
	})

	// Single root from #9169: parent attrs and scope id reach the element
	it('passes attrs to a single root node', () => {
		const wrapper = mount(NcVNodes, {
			attrs: { class: 'passed', 'data-test': 'x' },
			slots: { default: '<span>1</span>' },
		})
		expect(wrapper.html()).toBe('<span class="passed" data-test="x">1</span>')
	})

	it('renders nothing without vnodes and slot', () => {
		const wrapper = mount(NcVNodes)
		expect(wrapper.text()).toBe('')
	})

	it('updates when the number of root nodes changes', async () => {
		const count = ref(1)
		const wrapper = mount(defineComponent({
			setup: () => () => h('div', [h(NcVNodes, null, {
				default: () => Array.from({ length: count.value }, (_, i) => h('b', i)),
			})]),
		}))
		for (const next of [2, 1, 0, 3]) {
			count.value = next
			await nextTick()
			expect(wrapper.findAll('b')).toHaveLength(next)
		}
	})

	it('keeps updating when several instances share one vnodes array', async () => {
		const counter = ref(0)
		const Counter = defineComponent({ setup: () => () => h('em', counter.value) })
		const vnodes = [h(Counter), h('i')]
		const showFirst = ref(true)
		const wrapper = mount(defineComponent({
			setup: () => () => h('div', [
				showFirst.value ? h(NcVNodes, { vnodes }) : null,
				h(NcVNodes, { vnodes }),
			]),
		}))

		showFirst.value = false
		await nextTick()
		counter.value = 1
		await nextTick()

		expect(wrapper.get('em').text()).toBe('1')
	})

	// Regression: https://github.com/nextcloud-libraries/nextcloud-vue/issues/9320
	describe('updates the default slot content when the parent re-renders', () => {
		it.each([
			['direct slot', false],
			['forwarded slot', true],
		])('%s', async (_, forwarded) => {
			const wrapper = mount(ItemList, {
				props: { forwarded, items: [{ id: 1, count: 0 }] },
			})
			expect(wrapper.get('.counter').text()).toBe('0')

			await wrapper.setProps({ items: [{ id: 1, count: 1 }] })

			expect(wrapper.get('.counter').text()).toBe('1')
		})
	})
})
