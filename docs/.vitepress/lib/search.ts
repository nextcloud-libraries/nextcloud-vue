/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { basename, join } from 'node:path'
import { createMarkdownRenderer } from 'vitepress'
import { DOCS, listComponents } from './components.ts'
import { renderComponentPage } from './pages.ts'

interface SearchSection {
	anchor: string
	titles: string[]
	text: string
}

/**
 * Get the sections of a component page for the search index.
 *
 * VitePress reads the pages to index from disk, but the component pages are dynamic routes without a file.
 *
 * @param path - Absolute path of the page
 * @return The sections, or undefined to use the default of VitePress if this is not a component page
 */
export async function componentSearchSections(path: string): Promise<SearchSection[] | undefined> {
	const components = listComponents()
	const component = components.find(({ name }) => name === basename(path, '.md'))
	if (!component || path !== join(DOCS, 'components', `${component.name}.md`)) {
		return
	}

	const content = await renderComponentPage(component, new Set(components.map(({ name }) => name)))
	const md = await createMarkdownRenderer(DOCS)
	const tokens = md.parse(content, {})

	const sections: SearchSection[] = []
	let parents: { level: number, title: string }[] = []
	tokens.forEach((token, index) => {
		if (token.type === 'heading_open') {
			const level = Number(token.tag.slice(1))
			// Without the permalink. The search renders titles as HTML.
			const title = md.utils.escapeHtml(tokens[index + 1]!.children!
				.filter(({ type }) => type === 'text' || type === 'code_inline')
				.map(({ content }) => content)
				.join('')
				.trim())
			parents = [...parents.filter((parent) => parent.level < level), { level, title }]
			sections.push({ anchor: token.attrGet('id') ?? '', titles: parents.map(({ title }) => title), text: '' })
		} else if (token.type === 'fence' || (token.type === 'inline' && tokens[index - 1]?.type !== 'heading_open')) {
			sections.at(-1)!.text += `${token.content}\n`
		}
	})
	return sections
}
