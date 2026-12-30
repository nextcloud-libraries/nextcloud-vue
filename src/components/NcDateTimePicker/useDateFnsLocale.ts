/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Locale } from 'date-fns'
import type { Ref } from 'vue'

import { getCanonicalLocale } from '@nextcloud/l10n'
import { enUS } from 'date-fns/locale/en-US'
import { ref } from 'vue'
import { logger } from '../../utils/logger.ts'
import loader from './dateFnsLocaleLoader.ts'

const FALLBACK_LOCALE = enUS
let cachedLocale: undefined | Promise<Locale> | Locale

/**
 * Reset locale cache. Only used for tests.
 *
 * @internal
 */
export function resetDateFnsLocaleCache(): void {
	cachedLocale = undefined
}

/**
 * Try to load the corresponding locale from date-fns for {@link getCanonicalLocale()}.
 * Without an exact match load the closest locale of the same language and script.
 * Fall back to {@link enUS} while loading, if no such locale exists or could not be loaded.
 */
export default function useDateFnsLocale(): { isLoading: Ref<boolean>, locale: Ref<Locale> } {
	const localeCode = getCanonicalLocale()
	if (localeCode === FALLBACK_LOCALE.code) {
		return {
			isLoading: ref(false),
			locale: ref(FALLBACK_LOCALE),
		}
	}

	if (cachedLocale === undefined) {
		cachedLocale = loadDateFnsLocale(localeCode)
	}

	if (cachedLocale instanceof Promise) {
		const isLoading = ref(true)
		const locale = ref(FALLBACK_LOCALE)
		cachedLocale
			.then((loadedLocale) => {
				cachedLocale = loadedLocale
				isLoading.value = false
				locale.value = cachedLocale
			})
		return {
			isLoading,
			locale,
		}
	}

	return {
		isLoading: ref(false),
		locale: ref(cachedLocale),
	}
}

/**
 * Given a locale code load the locale from the loader.
 *
 * @param localeCode Locale code (e.g, "nl-BE")
 */
async function loadDateFnsLocale(localeCode: string): Promise<Locale> {
	const dateFnsLocaleCode = findDateFnsLocaleCode(localeCode)
	if (dateFnsLocaleCode === undefined) {
		logger.warn('Found no locale to load.', { localeCode })
		return FALLBACK_LOCALE
	}

	if (dateFnsLocaleCode === FALLBACK_LOCALE.code) {
		return FALLBACK_LOCALE
	}

	try {
		return await loader[dateFnsLocaleCode]()
	} catch (error) {
		logger.warn('Failed to load locale.', { localeCode: dateFnsLocaleCode, error })
		return FALLBACK_LOCALE
	}
}

/**
 * Find the date-fns locale closest to the given locale code.
 * Only locales of the same language and script are considered (e.g., "zh-CN" for "zh-Hans-SG", but not "zh-TW").
 * Among those prefer the locale of the same region (e.g., "zh-TW" for "zh-Hant-TW"),
 * then the locale whose dates and times `Intl` formats most alike (e.g., "en-GB" for "en-NL").
 *
 * @param localeCode Locale code (e.g, "zh-Hans-CN")
 */
function findDateFnsLocaleCode(localeCode: string): string | undefined {
	if (localeCode in loader) {
		return localeCode
	}

	let requestedLocale: Intl.Locale
	try {
		requestedLocale = new Intl.Locale(localeCode).maximize()
	} catch {
		return undefined
	}

	const requestedFormats = getIntlFormats(localeCode)
	const candidates = [FALLBACK_LOCALE.code, ...Object.keys(loader)]
		.map((code) => ({ code, locale: new Intl.Locale(code).maximize() }))
		.filter(({ locale }) => locale.language === requestedLocale.language && locale.script === requestedLocale.script)
		.map(({ code, locale }) => ({
			code,
			isSameRegion: locale.baseName === requestedLocale.baseName,
			matchingFormats: getIntlFormats(code).filter((format, index) => format === requestedFormats[index]).length,
		}))
		// On a tie prefer the less specific locale, like "de" over "de-AT" for "de-CH"
		.sort((a, b) => Number(b.isSameRegion) - Number(a.isSameRegion)
			|| b.matchingFormats - a.matchingFormats
			|| a.code.length - b.code.length
			|| a.code.localeCompare(b.code))

	return candidates[0]?.code
}

/**
 * Format a sample date and time with the styles the picker uses by default.
 *
 * @param localeCode Locale code (e.g, "en-GB")
 */
function getIntlFormats(localeCode: string): string[] {
	const sampleDate = new Date(Date.UTC(2026, 10, 19, 13, 30))
	return [
		new Intl.DateTimeFormat(localeCode, { dateStyle: 'medium', timeZone: 'UTC' }).format(sampleDate),
		new Intl.DateTimeFormat(localeCode, { timeStyle: 'short', timeZone: 'UTC' }).format(sampleDate),
	]
}
