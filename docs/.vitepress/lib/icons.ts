/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { Plugin } from 'vite'

import { createReadStream } from 'node:fs'
import { copyFile, cp, mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)

/** Directory of the `@nextcloud/icons` package, the icon set the Nextcloud server ships */
const ICONS_PACKAGE = dirname(require.resolve('@nextcloud/icons/package.json'))

/**
 * Path of the single icon files, like on the Nextcloud server.
 * Must match the `core/icons` initial state of `runtime/mocks.js`.
 */
const ICONS_PATH = '/core/img/icons/'

/** Path of the icon tags used by the icon search of the NcIcon documentation */
const ICONS_METADATA_PATH = '/core/img/icons-metadata.json'

/**
 * Serve the icons of `@nextcloud/icons` in the dev server
 */
export function iconsPlugin(): Plugin {
	return {
		name: 'nextcloud-vue-docs:icons',

		configureServer(server) {
			server.middlewares.use(ICONS_METADATA_PATH, (req, res) => {
				res.setHeader('Content-Type', 'application/json')
				createReadStream(join(ICONS_PACKAGE, 'metadata.json')).pipe(res)
			})
			server.middlewares.use(ICONS_PATH, (req, res, next) => {
				const name = (req.url ?? '').split('?')[0]!.slice(1)
				if (!/^[a-z0-9_]+\.svg$/.test(name)) {
					return next()
				}
				const stream = createReadStream(join(ICONS_PACKAGE, 'icons', name))
				stream.on('error', () => next())
				stream.on('open', () => {
					res.setHeader('Content-Type', 'image/svg+xml')
					stream.pipe(res)
				})
			})
		},
	}
}

/**
 * Copy the icons of `@nextcloud/icons` to the built documentation
 *
 * @param outDir - The output directory of the documentation
 */
export async function copyIcons(outDir: string) {
	await cp(join(ICONS_PACKAGE, 'icons'), join(outDir, ICONS_PATH), { recursive: true })
	await mkdir(dirname(join(outDir, ICONS_METADATA_PATH)), { recursive: true })
	await copyFile(join(ICONS_PACKAGE, 'metadata.json'), join(outDir, ICONS_METADATA_PATH))
}
