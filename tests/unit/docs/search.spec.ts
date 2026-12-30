/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 * @vitest-environment node
 */

import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOCS } from '../../../docs/.vitepress/lib/components.ts'
import { componentSearchSections } from '../../../docs/.vitepress/lib/search.ts'

describe('Documentation search', () => {
	it('indexes component pages', async () => {
		const sections = await componentSearchSections(join(DOCS, 'components/NcButton.md'))
		expect(sections?.[0]).toMatchObject({ anchor: 'ncbutton', titles: ['NcButton'] })
		expect(sections).toContainEqual(expect.objectContaining({ anchor: 'props', titles: ['NcButton', 'API', 'Props'] }))
	}, 60_000)

	it('leaves other pages to VitePress', async () => {
		expect(await componentSearchSections(join(DOCS, 'components/index.md'))).toBeUndefined()
	})
})
