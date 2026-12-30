/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(import.meta.dirname, '../..')
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf-8'))

/**
 * Source modules that assign to `window` at the top level.
 * Bundlers drop them when their exports are unused, unless the build chunk containing them is listed in `sideEffects`.
 */
function findGlobalSideEffects(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true, recursive: true })
		.filter((entry) => entry.isFile() && /\.(ts|js|vue)$/.test(entry.name))
		.map((entry) => join(entry.parentPath, entry.name))
		.filter((file) => /^window\.\w+ *(\?\?=|=)/m.test(readFileSync(file, 'utf-8')))
		.map((file) => relative(root, file))
		.sort()
}

describe('package.json sideEffects', () => {
	it('keeps CSS', () => {
		expect(packageJson.sideEffects).toContain('**/*.css')
	})

	it('lists every module that sets a global', () => {
		// Adding a module here? Add the dist chunk containing it to "sideEffects" in package.json.
		expect(findGlobalSideEffects(join(root, 'src'))).toEqual([
			'src/functions/reference/customPickerElements.ts',
			'src/functions/reference/providerHelper.ts',
			'src/functions/reference/widgets.ts',
			'src/utils/createElementId.ts',
		])
		expect(packageJson.sideEffects).toEqual(expect.arrayContaining([
			'./dist/chunks/createElementId.mjs',
			'./dist/chunks/customPickerElements.mjs',
			'./dist/chunks/referencePickerModal.mjs',
			'./dist/chunks/widgets.mjs',
		]))
	})
})
