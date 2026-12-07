/**
 * SPDX-FileCopyrightText: 2025 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { computed, h, nextTick } from 'vue'
import NcActionButton from '../../../../src/components/NcActionButton/NcActionButton.vue'
import NcActionButtonGroup from '../../../../src/components/NcActionButtonGroup/NcActionButtonGroup.vue'
import NcActionCaption from '../../../../src/components/NcActionCaption/NcActionCaption.vue'
import NcActionCheckbox from '../../../../src/components/NcActionCheckbox/NcActionCheckbox.vue'
import NcActionLink from '../../../../src/components/NcActionLink/NcActionLink.vue'
import NcActionRadio from '../../../../src/components/NcActionRadio/NcActionRadio.vue'
import NcActionRouter from '../../../../src/components/NcActionRouter/NcActionRouter.vue'
import NcActions from '../../../../src/components/NcActions/NcActions.vue'
import NcActionText from '../../../../src/components/NcActionText/NcActionText.vue'
import { NC_ACTIONS_IS_SEMANTIC_MENU } from '../../../../src/components/NcActions/useNcActions.ts'

/**
 * Mimics what NcActions provides when it renders a semantic menu
 * (see NcActions.vue provide()).
 */
const semanticMenu = {
	provide: {
		[NC_ACTIONS_IS_SEMANTIC_MENU]: computed(() => true),
	},
}

const RouterLinkStub = {
	name: 'RouterLink',
	template: '<a><slot /></a>',
}

describe('NcAction* ARIA attributes', () => {
	describe('outside a semantic menu', () => {
		it('does not render role or aria-checked on NcActionCheckbox', () => {
			const wrapper = mount(NcActionCheckbox, {
				slots: { default: 'Checkbox' },
			})

			expect(wrapper.find('li.action').attributes('role')).toBeUndefined()
			expect(wrapper.find('label.action-checkbox').attributes('role')).toBeUndefined()
			expect(wrapper.find('label.action-checkbox').attributes('aria-checked')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
			expect(wrapper.html()).not.toContain('aria-checked="false"')
		})

		it('does not render role or aria-checked on NcActionRadio', () => {
			const wrapper = mount(NcActionRadio, {
				props: {
					name: 'test-radio',
					value: 'first',
					modelValue: 'first',
				},
				slots: { default: 'Radio' },
			})

			expect(wrapper.find('li.action').attributes('role')).toBeUndefined()
			expect(wrapper.find('label.action-radio').attributes('role')).toBeUndefined()
			expect(wrapper.find('label.action-radio').attributes('aria-checked')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})

		it('does not render role on NcActionButton', () => {
			const wrapper = mount(NcActionButton, {
				slots: { default: 'Button' },
			})

			expect(wrapper.find('li.action').attributes('role')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})

		it('does not render role on NcActionButtonGroup', () => {
			const wrapper = mount(NcActionButtonGroup)

			expect(wrapper.find('li.nc-button-group-base').attributes('role')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})

		it('does not render role on NcActionCaption', () => {
			const wrapper = mount(NcActionCaption, {
				props: { name: 'Caption' },
			})

			expect(wrapper.find('li.app-navigation-caption').attributes('role')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})

		it('does not render role on NcActionLink', () => {
			const wrapper = mount(NcActionLink, {
				props: { href: 'https://example.com' },
				slots: { default: 'Link' },
			})

			expect(wrapper.find('li.action').attributes('role')).toBeUndefined()
			expect(wrapper.find('a.action-link').attributes('role')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})

		it('does not render role on NcActionRouter', () => {
			const wrapper = mount(NcActionRouter, {
				props: { to: '/test' },
				slots: { default: 'Router' },
				global: {
					components: { RouterLink: RouterLinkStub },
				},
			})

			expect(wrapper.find('li.action').attributes('role')).toBeUndefined()
			expect(wrapper.find('a').attributes('role')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})

		it('does not render role on NcActionText', () => {
			const wrapper = mount(NcActionText, {
				slots: { default: 'Text' },
			})

			expect(wrapper.find('li.action').attributes('role')).toBeUndefined()
			expect(wrapper.html()).not.toContain('role="false"')
		})
	})

	describe('inside a semantic menu', () => {
		it('renders role and aria-checked on NcActionCheckbox', () => {
			const wrapper = mount(NcActionCheckbox, {
				slots: { default: 'Checkbox' },
				global: semanticMenu,
			})

			expect(wrapper.find('li.action').attributes('role')).toBe('presentation')
			expect(wrapper.find('label.action-checkbox').attributes('role')).toBe('menuitemcheckbox')
			expect(wrapper.find('label.action-checkbox').attributes('aria-checked')).toBe('false')
		})

		it('renders the checked state of NcActionCheckbox', () => {
			const wrapper = mount(NcActionCheckbox, {
				props: { modelValue: true },
				slots: { default: 'Checkbox' },
				global: semanticMenu,
			})

			expect(wrapper.find('label.action-checkbox').attributes('aria-checked')).toBe('true')
		})

		it('renders role and aria-checked on NcActionRadio', () => {
			const wrapper = mount(NcActionRadio, {
				props: {
					name: 'test-radio',
					value: 'first',
					modelValue: 'second',
				},
				slots: { default: 'Radio' },
				global: semanticMenu,
			})

			expect(wrapper.find('li.action').attributes('role')).toBe('presentation')
			expect(wrapper.find('label.action-radio').attributes('role')).toBe('menuitemradio')
			expect(wrapper.find('label.action-radio').attributes('aria-checked')).toBe('false')
		})

		it('renders the checked state of NcActionRadio', () => {
			const wrapper = mount(NcActionRadio, {
				props: {
					name: 'test-radio',
					value: 'first',
					modelValue: 'first',
				},
				slots: { default: 'Radio' },
				global: semanticMenu,
			})

			expect(wrapper.find('label.action-radio').attributes('aria-checked')).toBe('true')
		})

		it('renders role attributes for actions inside NcActions', async () => {
			const wrapper = mount(NcActions, {
				props: { forceMenu: true },
				slots: {
					default: () => h(NcActionCheckbox, null, () => 'Checkbox'),
				},
				attachTo: document.body,
			})

			await wrapper.find('.action-item__menutoggle').trigger('click')
			await nextTick()
			await new Promise((resolve) => setTimeout(resolve, 50))

			const item = document.querySelector('li.action')
			const label = document.querySelector('label.action-checkbox')
			expect(item).not.toBeNull()
			expect(label).not.toBeNull()
			expect(item?.getAttribute('role')).toBe('presentation')
			expect(label?.getAttribute('role')).toBe('menuitemcheckbox')

			wrapper.unmount()
		})
	})
})
