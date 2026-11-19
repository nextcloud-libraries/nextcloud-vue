/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { babelParse, parse } from '@vue/compiler-sfc'
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Root of the repository */
export const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../..')

/** Directory of the documentation sources */
export const DOCS = join(ROOT, 'docs')

export interface ComponentInfo {
	/** Name of the component as exported by the library */
	name: string
	/** Absolute path of the SFC */
	file: string
}

/**
 * Get the re-exports of a module, like `export { default as NcButton } from './NcButton/index.ts'`
 *
 * @param file - Path of the module
 * @return The source of each re-export by its local and exported name
 */
function reExports(file: string): { local: string, exported: string, source: string }[] {
	const ast = babelParse(readFileSync(file, 'utf8'), { sourceType: 'module', plugins: ['typescript'] })
	return ast.program.body.flatMap((statement) => {
		if (statement.type !== 'ExportNamedDeclaration' || !statement.source) {
			return []
		}
		return statement.specifiers
			.filter((specifier) => specifier.type === 'ExportSpecifier')
			.map((specifier) => ({
				local: specifier.local.name,
				exported: specifier.exported.type === 'Identifier' ? specifier.exported.name : specifier.exported.value,
				source: statement.source!.value,
			}))
	})
}

/**
 * List all public components, which are all default exports of the entry points re-exported by `src/components/index.ts`.
 * Aliases of components (like deprecated names) are skipped.
 */
export function listComponents(): ComponentInfo[] {
	const index = join(ROOT, 'src/components/index.ts')
	const components: ComponentInfo[] = []
	for (const { local, exported: name, source } of reExports(index)) {
		if (local !== 'default') {
			continue
		}
		const entry = ['', '.ts', '.js']
			.map((extension) => resolve(dirname(index), source.replace(/\.[jt]s$/, '') + extension))
			.find((file) => /\.[jt]s$/.test(file) && existsSync(file))
		if (!entry) {
			continue
		}
		// The entry point re-exports the component, e.g. `export { default } from './NcButton.vue'`
		const target = reExports(entry).find(({ exported }) => exported === 'default')?.source ?? `./${name}.vue`
		const file = resolve(dirname(entry), target)
		if (file.endsWith('.vue') && existsSync(file)) {
			components.push({ name, file })
		}
	}
	// Skip aliases of components (like deprecated names), which export the same component under another name
	return components
		.filter(({ name, file }) => basename(file, '.vue') === name || !components.some((other) => other.file === file && basename(file, '.vue') === other.name))
		.sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Read the content of the custom `<docs>` block of a SFC.
 *
 * @param file - Path of the SFC
 */
export function readDocsBlock(file: string): string {
	const { descriptor } = parse(readFileSync(file, 'utf8'), { filename: file, ignoreEmpty: false })
	return descriptor.customBlocks.find((block) => block.type === 'docs')?.content.trim() ?? ''
}

/**
 * Rewrite links of the old documentation (vue-styleguidist) to the new routes.
 * E.g. `[NcActions](#NcActions)` or `[Fields](#/Components/NcFields?id=ncinputfield)`.
 *
 * @param markdown - The markdown to rewrite
 * @param names - Names of all public components
 */
export function rewriteLegacyLinks(markdown: string, names: Set<string>): string {
	const findComponent = (name: string) => {
		const candidates = [name, `Nc${name}`]
		return candidates.find((candidate) => names.has(candidate))
			?? [...names].find((candidate) => candidates.some((c) => c.toLowerCase() === candidate.toLowerCase()))
	}

	return markdown.replace(/\]\(#(\/Components\/)?([\w-]+)(?:\?id=([\w-]+))?\)/g, (match, _prefix, target, id) => {
		const fromId = id ? findComponent(id.replace(/-\d+$/, '')) : undefined
		const component = fromId ?? findComponent(target)
		if (!component) {
			return match
		}
		return `](/components/${component})`
	})
}
