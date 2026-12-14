/*!
 * SPDX-FileCopyrightText: 2024 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { afterEach, describe, expect, it } from 'vitest'
import { getAvatarUrl } from '../../../src/utils/getAvatarUrl.ts'

describe('getAvatarUrl', () => {
	afterEach(() => {
		document.body.style.setProperty('--background-invert-if-dark', '')
	})

	it('should return correct relative URL for user avatar', () => {
		expect(getAvatarUrl('alice')).toBe('//index.php/avatar/alice/64?guestFallback=true')
		expect(getAvatarUrl('john', { size: 64 })).toBe('//index.php/avatar/john/64?guestFallback=true')
	})

	it('should return correct relative URL with fixed sizes', () => {
		/// @ts-expect-error testing invalid value
		expect(getAvatarUrl('alice', { size: 0 })).toBe('//index.php/avatar/alice/64?guestFallback=true')
		/// @ts-expect-error testing invalid value
		expect(getAvatarUrl('alice', { size: -1 })).toBe('//index.php/avatar/alice/64?guestFallback=true')
		expect(getAvatarUrl('john', { size: 64 })).toBe('//index.php/avatar/john/64?guestFallback=true')
		/// @ts-expect-error testing invalid value
		expect(getAvatarUrl('john', { size: 65 })).toBe('//index.php/avatar/john/512?guestFallback=true')
		expect(getAvatarUrl('john', { size: 512 })).toBe('//index.php/avatar/john/512?guestFallback=true')
	})

	it('should return correct relative URL for user avatar in dark mode', () => {
		document.body.style.setProperty('--background-invert-if-dark', 'invert(100%)')

		expect(getAvatarUrl('alice')).toBe('//index.php/avatar/alice/64/dark?guestFallback=true')
		expect(getAvatarUrl('john', { size: 512 })).toBe('//index.php/avatar/john/512/dark?guestFallback=true')
	})

	it('should append the version when one is given', () => {
		expect(getAvatarUrl('alice', { version: 7 })).toBe('//index.php/avatar/alice/64?guestFallback=true&v=7')
		expect(getAvatarUrl('alice', { version: 0 })).toBe('//index.php/avatar/alice/64?guestFallback=true&v=0')
	})

	it('should omit the version when there is none', () => {
		expect(getAvatarUrl('alice')).toBe('//index.php/avatar/alice/64?guestFallback=true')
		expect(getAvatarUrl('alice', { version: undefined })).toBe('//index.php/avatar/alice/64?guestFallback=true')
	})

	it('should return correct relative URL for user avatar in dark mode if enforced', () => {
		expect(getAvatarUrl('alice', { isDarkTheme: true })).toBe('//index.php/avatar/alice/64/dark?guestFallback=true')
		expect(getAvatarUrl('john', { isDarkTheme: true, size: 512 })).toBe('//index.php/avatar/john/512/dark?guestFallback=true')
	})

	it('should return correct relative URL for user avatar in bright mode if enforced but body is darkmode', () => {
		document.body.style.setProperty('--background-invert-if-dark', 'invert(100%)')

		expect(getAvatarUrl('alice', { isDarkTheme: false })).toBe('//index.php/avatar/alice/64?guestFallback=true')
		expect(getAvatarUrl('john', { isDarkTheme: false, size: 512 })).toBe('//index.php/avatar/john/512?guestFallback=true')
	})

	it('should return correct relative URL for user avatar in dark mode', () => {
		document.body.style.setProperty('--background-invert-if-dark', 'invert(100%)')

		expect(getAvatarUrl('alice')).toBe('//index.php/avatar/alice/64/dark?guestFallback=true')
		expect(getAvatarUrl('john', { size: 64 })).toBe('//index.php/avatar/john/64/dark?guestFallback=true')
	})

	it('should return correct relative URL for guest avatar', () => {
		expect(getAvatarUrl('alice', { isGuest: true })).toBe('//index.php/avatar/guest/alice/64?guestFallback=true')
		expect(getAvatarUrl('john', { size: 64, isGuest: true })).toBe('//index.php/avatar/guest/john/64?guestFallback=true')
	})

	it('should return correct relative URL for guest avatar in dark mode', () => {
		document.body.style.setProperty('--background-invert-if-dark', 'invert(100%)')

		expect(getAvatarUrl('alice', { isGuest: true })).toBe('//index.php/avatar/guest/alice/64/dark?guestFallback=true')
		expect(getAvatarUrl('john', { size: 64, isGuest: true })).toBe('//index.php/avatar/guest/john/64/dark?guestFallback=true')
	})
})
