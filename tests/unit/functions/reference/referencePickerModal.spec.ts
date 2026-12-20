/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NcCustomPickerRenderResult, registerCustomPickerElement } from '../../../../src/functions/reference/customPickerElements.ts'
import { getLinkWithPicker, getReferenceWithPicker } from '../../../../src/functions/reference/referencePickerModal.ts'

// The picker tells the server which provider was used when a link is submitted or picked
vi.mock('@nextcloud/axios', () => ({
	default: {
		put: vi.fn().mockResolvedValue({}),
	},
}))

const PROVIDER_ID = 'test-custom-picker'

// What the custom picker element was rendered with, newest last
const renderCalls: { el: HTMLElement, options: object }[] = []

/**
 * Wait until the picker has rendered the custom picker element and listens to it
 */
async function renderedElement(): Promise<HTMLElement> {
	await vi.waitFor(() => expect(renderCalls).toHaveLength(1))
	// The picker attaches its listeners one promise tick after the render callback returned
	await Promise.resolve()
	return renderCalls[0]!.el
}

describe('reference picker modal', () => {
	beforeAll(() => {
		window._vue_richtext_reference_providers.push({
			id: PROVIDER_ID,
			title: 'Test picker',
			icon_url: '',
			order: 1,
		})
		registerCustomPickerElement(PROVIDER_ID, (el, options) => {
			renderCalls.push({ el, options })
			return new NcCustomPickerRenderResult(el, {})
		})
	})

	beforeEach(() => {
		renderCalls.length = 0
	})

	it('getLinkWithPicker hands the context text to the custom picker element', async () => {
		const link = getLinkWithPicker(PROVIDER_ID, false, 'Send the press kit')
		const el = await renderedElement()

		expect(renderCalls[0]!.options).toEqual({
			providerId: PROVIDER_ID,
			accessible: false,
			contextText: 'Send the press kit',
		})

		el.dispatchEvent(new CustomEvent('submit', { detail: 'https://example.org/card/1' }))
		await expect(link).resolves.toBe('https://example.org/card/1')
	})

	it('getReferenceWithPicker hands the context text to the custom picker element', async () => {
		const reference = getReferenceWithPicker(PROVIDER_ID, false, 'Send the press kit')
		const el = await renderedElement()

		expect(renderCalls[0]!.options).toMatchObject({ contextText: 'Send the press kit' })

		el.dispatchEvent(new CustomEvent('pick', { detail: { link: 'https://example.org/card/1', title: 'Send the press kit' } }))
		await expect(reference).resolves.toEqual({ link: 'https://example.org/card/1', title: 'Send the press kit' })
	})

	it('leaves the context text unset for callers that give none', async () => {
		const link = getLinkWithPicker(PROVIDER_ID)
		const el = await renderedElement()

		expect(renderCalls[0]!.options).toEqual({
			providerId: PROVIDER_ID,
			accessible: false,
			contextText: undefined,
		})

		el.dispatchEvent(new CustomEvent('cancel'))
		await expect(link).rejects.toThrow('User cancellation')
	})
})
