/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { setLocale } from '@nextcloud/l10n'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import useDateFnsLocale, { resetDateFnsLocaleCache } from '../../../../src/components/NcDateTimePicker/useDateFnsLocale.ts'

describe('useDateFnsLocale', () => {
	beforeEach(() => {
		resetDateFnsLocaleCache()
	})

	it.for([
		// Existing date-fns locale
		['de', 'de'],
		['de_AT', 'de-AT'],
		['pt_BR', 'pt-BR'],
		['en_GB', 'en-GB'],
		['en_US', 'en-US'],
		// Same language, script and region
		['de_DE', 'de'],
		['fa', 'fa-IR'],
		['zh_Hans_CN', 'zh-CN'],
		['zh_Hant_TW', 'zh-TW'],
		['zh_Hant_HK', 'zh-HK'],
		['sr_Latn_RS', 'sr-Latn'],
		['sr_Cyrl_RS', 'sr'],
		// Same language and script with the closest formatting
		['zh_Hans_SG', 'zh-CN'],
		['en_NL', 'en-GB'],
		['en_DE', 'en-GB'],
		['en_150', 'en-GB'],
		['en_PH', 'en-US'],
		['de_CH', 'de'],
		['pt_PT', 'pt'],
		// No date-fns locale for the language
		['fil', 'en-US'],
	])('loads the date-fns locale %s -> %s', async ([localeCode, dateFnsLocaleCode]) => {
		setLocale(localeCode)
		const { isLoading, locale } = useDateFnsLocale()
		await vi.waitUntil(() => !isLoading.value)
		expect(locale.value.code).toBe(dateFnsLocaleCode)
	})
})
