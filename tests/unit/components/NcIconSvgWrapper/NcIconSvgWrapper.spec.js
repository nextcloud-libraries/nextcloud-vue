/*!
 * SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { shallowMount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import NcIconSvgWrapper from '../../../../src/components/NcIconSvgWrapper/index.js'

// @mdi/check.svg
const SVG_ICON = '<svg xmlns="http://www.w3.org/2000/svg" id="mdi-check" viewBox="0 0 24 24"><path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z" /></svg>'

/**
 * @param {NcIconSvgWrapper.props} props - NcIconSvgWrapper.props
 */
function mountNcIconSvgWrapper(props) {
	return shallowMount(NcIconSvgWrapper, { props })
}

describe('NcIconSvgWrapper', () => {
	it('should render SVG from svg prop in a span', () => {
		const wrapper = mountNcIconSvgWrapper({ svg: SVG_ICON })
		const svg = wrapper.find('svg')
		expect(svg.exists()).toBeTruthy()
		expect(svg.html()).toMatchInlineSnapshot(`
			"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
			  <path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z"></path>
			</svg>"
		`)
	})

	it('should render SVG in a span with aria-hidden when no name is provided', () => {
		const wrapper = mountNcIconSvgWrapper({ svg: SVG_ICON })
		expect(wrapper.find('span').attributes('aria-hidden')).toBe('true')
		expect(wrapper.find('span').attributes('aria-label')).not.toBeDefined()
	})

	it('should render SVG in a span with aria-label when name is provided', () => {
		const wrapper = mountNcIconSvgWrapper({ svg: SVG_ICON, name: 'Check' })
		expect(wrapper.find('span').attributes('aria-hidden')).not.toBeDefined()
		expect(wrapper.find('span').attributes('aria-label')).toBe('Check')
	})

	it('should remove ID from rendered SVG', () => {
		const wrapper = mountNcIconSvgWrapper({ svg: SVG_ICON })
		const svg = wrapper.get('svg')
		expect(svg.attributes('id')).not.toBeDefined()
	})

	it('should sanitize SVG', () => {
		const svgWithXSS = `<svg xmlns="http://www.w3.org/2000/svg" id="mdi-check" viewBox="0 0 24 24">
            <path d="M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z" />
            <script type="text/javascript">
                alert("This is an example of a stored XSS attack in an SVG image")
            </script>
        </svg>`
		const wrapper = mountNcIconSvgWrapper({ svg: svgWithXSS })
		const svg = wrapper.get('svg')
		expect(svg.find('script').exists()).toBeFalsy()
	})

	it('should pass the size to the styles', async () => {
		const wrapper = mountNcIconSvgWrapper({ svg: SVG_ICON })
		const getSize = () => wrapper.element.style.getPropertyValue('--icon-svg-wrapper-size')
		expect(getSize()).toBe('20px')

		await wrapper.setProps({ size: 32 })
		expect(getSize()).toBe('32px')

		await wrapper.setProps({ size: 'auto' })
		expect(getSize()).toBe('auto')
	})
})
