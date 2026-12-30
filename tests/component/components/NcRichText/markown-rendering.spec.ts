/*!
 * SPDX-FileCopyrightText: Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Markdown guide: https://www.markdownguide.org/basic-syntax/
// Reference tests: https://github.com/nextcloud-deps/CDMarkdownKit/tree/master/CDMarkdownKitTests

import { expect, test } from '@playwright/experimental-ct-vue'
import NcRichText from '../../../../src/components/NcRichText/NcRichText.vue'
import NcUserBubble from '../../../../src/components/NcUserBubble/NcUserBubble.vue'

test.describe('XML-like text (escaped and unescaped)', () => {
	const TEST = '<span>text</span> &lt;span&gt;text&lt;/span&gt;'
	test('renders normal text as passed', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: TEST,
			},
		})
		await expect(component.getByText(TEST)).toBeVisible()
	})
	test('renders with Markdown, escaping XML', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: TEST,
				useMarkdown: true,
			},
		})
		await expect(component.getByRole('paragraph')).toContainText('<span>text</span> <span>text</span>')
	})
	test('renders with Markdown, escaping XML in code', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```\n' + TEST + '\n```',
				useMarkdown: true,
			},
		})
		await expect(component.getByRole('code')).toContainText('<span>text</span> <span>text</span>\n')
	})
	test('renders with Flavored Markdown, escaping XML', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: TEST,
				useExtendedMarkdown: true,
			},
		})
		await expect(component.getByRole('paragraph')).toContainText('<span>text</span> <span>text</span>')
	})
	test('renders with Flavored Markdown, escaping XML in code', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```\n' + TEST + '\n```',
				useExtendedMarkdown: true,
			},
		})
		await expect(component.getByRole('code')).toContainText('<span>text</span> <span>text</span>\n')
	})
})

test.describe('dividers', () => {
	test('dividers with asterisks', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'First\n\n***\n\nsecond',
				useMarkdown: true,
			},
		})

		expect(await component.locator('hr').all()).toHaveLength(1)
	})

	test('dividers with dashes', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'First\n\n---\n\nsecond',
				useMarkdown: true,
			},
		})

		expect(await component.locator('hr').all()).toHaveLength(1)
	})

	test('dividers with underlines', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'First\n\n___\n\nsecond',
				useMarkdown: true,
			},
		})

		expect(await component.locator('hr').all()).toHaveLength(1)
	})
})

test.describe('headings', () => {
	test('heading (with hash (#) syntax divided with space from text)', async ({ mount }) => {
		const testCases = [
			{ tag: 'h1', input: '# heading 1', output: 'heading 1' },
			{ tag: 'h2', input: '## heading 2', output: 'heading 2' },
			{ tag: 'h3', input: '### heading 3', output: 'heading 3' },
			{ tag: 'h4', input: '#### heading 4', output: 'heading 4' },
			{ tag: 'h5', input: '##### heading 5', output: 'heading 5' },
			{ tag: 'h6', input: '###### heading 6', output: 'heading 6' },
		]

		const component = await mount(NcRichText, {
			props: {
				text: testCases.map((i) => i.input).join('\n'),
				useMarkdown: true,
			},
		})

		await expect(component.getByText('heading 1')).toHaveJSProperty('tagName', 'H4')
		await expect(component.getByText('heading 2')).toHaveJSProperty('tagName', 'H5')
		await expect(component.getByText('heading 3')).toHaveJSProperty('tagName', 'H6')
		await expect(component.getByText('heading 4')).toHaveJSProperty('tagName', 'H6')
		await expect(component.getByText('heading 5')).toHaveJSProperty('tagName', 'H6')
		await expect(component.getByText('heading 6')).toHaveJSProperty('tagName', 'H6')
	})

	test('ignore heading (with hash (#) syntax padded to the text)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '#heading',
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('heading', { level: 1 })).toHaveCount(0)
		await expect(component.getByText('#heading')).toBeVisible()
	})

	test('render heading 1 (with equal (=) syntax on the next line)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'heading 1\n==',
				useMarkdown: true,
			},
		})

		await expect(component.getByText('heading 1')).toHaveJSProperty('tagName', 'H4')
	})

	test('render heading 2 (with dash (-) syntax on the next line)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'heading 2\n--',
				useMarkdown: true,
			},
		})

		await expect(component.getByText('heading 2')).toHaveJSProperty('tagName', 'H5')
	})
})

test.describe('bold text', () => {
	test('bold text (single with asterisk syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '**bold asterisk**',
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('strong')).toHaveText('bold asterisk')
	})

	test('bold text (single with underscore syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '__bold underscore__',
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('strong')).toHaveText('bold underscore')
	})

	test('bold text (several in line with different syntax)', async ({ mount }) => {
		const outputs = ['bold underscore', 'bold asterisk']
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text __bold underscore__ normal text **bold asterisk** normal text',
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('strong')).toHaveCount(2)
		expect(await component.getByRole('strong').allInnerTexts()).toEqual(outputs)
	})

	test('bold text (between normal texts with asterisk syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'text**bold**text',
				useMarkdown: true,
			},
		})

		await expect(component).toHaveText('textboldtext')
		await expect(component.getByRole('strong')).toHaveText('bold')
	})

	test('ignored bold text (between normal texts with underscore syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'text__bold__text',
				useMarkdown: true,
			},
		})

		await expect(component).toHaveText('text__bold__text')
		await expect(component.getByRole('strong')).toHaveCount(0)
	})

	test('normal text (between bold texts with asterisk syntax)', async ({ mount }) => {
		const outputs = ['bold asterisk', 'bold asterisk']
		const component = await mount(NcRichText, {
			props: {
				text: '**bold asterisk**normal text**bold asterisk**',
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('strong')).toHaveCount(2)
		expect(await component.getByRole('strong').allInnerTexts()).toEqual(outputs)
	})
})

test.describe('italic text', () => {
	test('italic text (single with asterisk syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '*italic asterisk*',
				useMarkdown: true,
			},
		})

		await expect(component.locator('em')).toHaveText('italic asterisk')
	})

	test('italic text (single with underscore syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '_italic underscore_',
				useMarkdown: true,
			},
		})

		await expect(component.locator('em')).toHaveText('italic underscore')
	})

	test('italic text (several in line with different syntax)', async ({ mount }) => {
		const outputs = ['italic underscore', 'italic asterisk']
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text _italic underscore_ normal text *italic asterisk* normal text',
				useMarkdown: true,
			},
		})

		expect(await component.locator('em').count()).toBe(2)
		expect(await component.locator('em').allInnerTexts()).toEqual(outputs)
	})

	test('italic text (between normal texts with asterisk syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'text*italic*text',
				useMarkdown: true,
			},
		})

		await expect(component.locator('em')).toHaveText('italic')
	})

	test('ignored italic text (between normal texts with underscore syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'text_italic_text',
				useMarkdown: true,
			},
		})

		await expect(component.getByText('text_italic_text')).toBeVisible()
		await expect(component.locator('em')).toHaveCount(0)
	})

	test('normal text (between italic texts with asterisk syntax)', async ({ mount }) => {
		const outputs = ['italic asterisk', 'italic asterisk']
		const component = await mount(NcRichText, {
			props: {
				text: '*italic asterisk*normal text*italic asterisk*',
				useMarkdown: true,
			},
		})

		expect(await component.locator('em').count()).toBe(2)
		expect(await component.locator('em').allInnerTexts()).toEqual(outputs)
	})
})

test.describe('strikethrough text', () => {
	test('strikethrough text (with single tilda syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '~strikethrough single~',
				useExtendedMarkdown: true,
			},
		})

		await expect(component.locator('del')).toHaveText('strikethrough single')
	})

	test('strikethrough text (with double tilda syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '~~strikethrough double~~',
				useExtendedMarkdown: true,
			},
		})

		await expect(component.locator('del')).toHaveText('strikethrough double')
	})

	test('strikethrough text (several in line with different syntax)', async ({ mount }) => {
		const outputs = ['strikethrough single', 'strikethrough double']
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text ~strikethrough single~ normal text ~~strikethrough double~~ normal text',
				useExtendedMarkdown: true,
			},
		})

		await expect(component.locator('del')).toHaveCount(2)
		expect(await component.locator('del').allInnerTexts()).toEqual(outputs)
	})

	test('strikethrough text (between normal texts with different syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'text~strikethrough~text~~strikethrough~~text',
				useExtendedMarkdown: true,
			},
		})

		await expect(component.locator('del')).toHaveCount(2)
		expect(await component.locator('del').allInnerTexts()).toEqual(['strikethrough', 'strikethrough'])
	})
})

test.describe('inline code', () => {
	test('inline code (single with backticks syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text `inline code` normal text',
				useMarkdown: true,
			},
		})

		await expect(component.locator('code')).toHaveText('inline code')
	})

	test('inline code (single with double backticks syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text ``inline code`` normal text',
				useMarkdown: true,
			},
		})

		await expect(component.locator('code')).toHaveText('inline code')
	})

	test('inline code (single with triple backticks syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text ```inline code``` normal text',
				useMarkdown: true,
			},
		})

		await expect(component.locator('code')).toHaveText('inline code')
	})

	test('inline code (several in line )', async ({ mount }) => {
		const outputs = ['inline code 1', 'inline code 2']
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text `inline code 1`normal text ``inline code 2`` normal text',
				useMarkdown: true,
			},
		})

		expect(await component.locator('code').count()).toBe(2)
		expect(await component.locator('code').allInnerTexts()).toEqual(outputs)
	})

	test('inline code (between normal texts)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'text`inline code`text',
				useMarkdown: true,
			},
		})

		await expect(component.locator('code')).toHaveText('inline code')
	})

	test('inline code (with ignored bold, italic, XML-like syntax))', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '`inline code **bold text** _italic text_ <span>text&lt;/span&gt;`',
				useMarkdown: true,
			},
		})

		await expect(component.locator('code')).toHaveText('inline code **bold text** _italic text_ <span>text</span>')
	})
})

test.describe('links', () => {
	const TestRouteComponent = {
		template: '<div />',
	}

	const testLink = (key: string, { text, href = text, name = text }) => {
		test(key, async ({ mount }) => {
			const component = await mount(NcRichText, {
				props: {
					text,
					useExtendedMarkdown: true,
				},
				hooksConfig: {
					routes: [{ path: '/world', component: TestRouteComponent }],
				},
			})
			await expect(component.getByRole('link', { name }))
				.toHaveAttribute('href', href)
		})
	}
	testLink('autolink', { text: 'https://autolink.me', name: 'autolink.me' })
	testLink('insecure autolink', { text: 'http://autolink.me' })
	testLink('relative link', { text: '[hello](/world)', href: '/world', name: 'hello' })
	testLink('absolute link', { text: '[hello](https://nextcloud.com)', href: 'https://nextcloud.com', name: 'hello' })
	testLink('tel link', { text: '[hello](tel:+49123456789)', href: 'tel:+49123456789', name: 'hello' })
	testLink('mailto link', { text: '[hello](mailto:+49123456789)', href: 'mailto:+49123456789', name: 'hello' })

	const testNoLink = (key: string, { text, name = text }) => {
		test(key, async ({ mount }) => {
			const component = await mount(NcRichText, {
				props: {
					text,
					useExtendedMarkdown: true,
				},
				hooksConfig: {
					routes: [{ path: '/world', component: TestRouteComponent }],
				},
			})
			await expect(component).toContainText(name)
			await expect(component.getByText(name)).not.toHaveRole('link')
		})
	}
	testNoLink('no link to unknown protocols', { text: '[hello](other:proto)', name: 'hello' })
	testNoLink('no link to unresolved relative link (by router)', { text: '[hello](world)', name: 'hello' })
	testNoLink('no link to relative parameters', { text: '[hello](?parameters=1)', name: 'hello' })
	testNoLink('no link to relative anchor', { text: '[hello](#anchor)', name: 'hello' })
})

test.describe('multiline code', () => {
	test('multiline code (with triple backticks syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```\nmultiline code\n```',
				useMarkdown: true,
			},
		})

		await expect(component.locator('pre')).toHaveText('multiline code\n')
	})

	test('multiline code (ignored info)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```vue\nmultiline code\n```',
				useMarkdown: true,
			},
		})

		await expect(component.locator('pre')).toHaveText('multiline code\n')
	})

	test('empty multiline code', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '``````',
				useMarkdown: true,
			},
		})

		await expect(component.locator('pre')).toBeEmpty()
	})

	test('empty multiline code (with new line)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```\n```',
				useMarkdown: true,
			},
		})

		await expect(component.locator('pre')).toBeEmpty()
	})

	test('multiline code (with several lines)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```\nline 1\nline 2\nline 3\n```',
				useMarkdown: true,
			},
		})

		await expect(component.locator('pre')).toHaveText('line 1\nline 2\nline 3\n')
		await expect(component.locator('code')).toHaveText('line 1\nline 2\nline 3\n')
	})

	test('multiline code (with ignored bold, italic, inline code, XML-like syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '```\n**bold text**\n_italic text_\n`inline code`\n<span>text&lt;/span&gt;\n```',
				useMarkdown: true,
			},
		})

		await expect(component.locator('pre')).toHaveText('**bold text**\n_italic text_\n`inline code`\n<span>text</span>\n')
	})
})

test.describe('blockquote', () => {
	test('blockquote (with greater then (>) syntax - normal)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '> blockquote',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote')).toHaveText('\nblockquote\n')
	})

	test('blockquote (with greater then (&gt;) syntax - escaped)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '&gt; blockquote',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote')).toHaveText('\nblockquote\n')
	})

	test('blockquote (with bold, italic text, inline code)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '> blockquote **bold text** _italic text_ `inline code`',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote')).toHaveText('\nblockquote bold text italic text inline code\n')
		await expect(component.locator('strong')).toHaveText('bold text')
		await expect(component.locator('em')).toHaveText('italic text')
		await expect(component.locator('code')).toHaveText('inline code')
	})

	test('blockquote (with several lines)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '> line 1\nline 2\n line 3',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote')).toHaveText('\nline 1\nline 2\nline 3\n')
	})

	test('blockquote (divided from normal text)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'normal text\n> line 1\nline 2\n\nnormal text',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote')).toHaveText('\nline 1\nline 2\n')
	})

	test('blockquote (with several paragraphs)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '> line 1\n>\n> line 3',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote')).toHaveText('\nline 1\nline 3\n')
	})

	test('blockquote (with nested blockquote)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '> blockquote\n>\n>> nested blockquote',
				useMarkdown: true,
			},
		})

		await expect(component.locator('blockquote blockquote')).toHaveText('nested blockquote')
	})
})

test.describe('lists', () => {
	test('ordered list (with number + `.` syntax divided with space from text)', async ({ mount }) => {
		const testCases = [
			{ input: '1. item 1', output: 'item 1' },
			{ input: '2. item 2', output: 'item 2' },
			{ input: '3. item 3', output: 'item 3' },
		]

		const component = await mount(NcRichText, {
			props: {
				text: testCases.map((i) => i.input).join('\n'),
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('list')).toBeVisible()
		await expect(component.locator('ol')).toHaveCount(1)
		await expect(component.getByRole('listitem')).toHaveText(testCases.map(({ output }) => output))
	})

	test('unordered list (with unite syntax divided with space from text)', async ({ mount }) => {
		const testCases = [
			{ input: '* item 1', output: 'item 1' },
			{ input: '* item 2', output: 'item 2' },
			{ input: '* item 3', output: 'item 3' },
		]

		const component = await mount(NcRichText, {
			props: {
				text: testCases.map((i) => i.input).join('\n'),
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('list')).toBeVisible()
		await expect(component.locator('ul')).toHaveCount(1)
		await expect(component.getByRole('listitem')).toHaveText(testCases.map(({ output }) => output))
	})

	test('unordered lists (with different syntax divided with space from text)', async ({ mount }) => {
		const testCases = [
			{ input: '* item 1', output: 'item 1' },
			{ input: '+ item 2', output: 'item 2' },
			{ input: '- item 3', output: 'item 3' },
		]

		const component = await mount(NcRichText, {
			props: {
				text: testCases.map((i) => i.input).join('\n'),
				useMarkdown: true,
			},
		})

		await expect(component.getByRole('list')).toHaveCount(testCases.length)
		await expect(component.getByRole('listitem')).toHaveText(testCases.map(({ output }) => output))
	})
})

test.describe('task lists', () => {
	test('task list (with `- [ ]` and `- [x]` syntax divided with space from text)', async ({ mount }) => {
		const testCases = [
			{ input: '- [ ] item 1', output: 'item 1', checked: false },
			{ input: '- [x] item 2', output: 'item 2', checked: true },
			{ input: '- [ ] item 3', output: 'item 3', checked: false },
		]

		const component = await mount(NcRichText, {
			props: {
				text: testCases.map((i) => i.input).join('\n'),
				useExtendedMarkdown: true,
			},
		})

		await expect(component.getByRole('list')).toBeVisible()
		await expect(component.locator('ul')).toHaveCount(1)
		await expect(component.getByRole('listitem')).toHaveCount(testCases.length)

		for (const [index, testcase] of testCases.entries()) {
			await expect(component.getByRole('listitem').nth(index)).toHaveText(testcase.output)
			await expect(component.getByRole('listitem').nth(index).getByRole('checkbox')).toBeChecked({ checked: testcase.checked })
		}
	})
})

test.describe('tables', () => {
	test('table (with `-- | --` syntax)', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: 'Table | Column A | Column B\n-- | -- | --\nRow 1 | Value A1 | Value B1\nRow 2 | Value A2 | Value B2',
				useExtendedMarkdown: true,
			},
		})

		await expect(component.getByRole('table')).toBeVisible()
		await expect(component.locator('thead')).toHaveCount(1)
		await expect(component.locator('tbody')).toHaveCount(1)

		await expect(component.locator('th')).toHaveCount(3)
		await expect(component.locator('tr')).toHaveCount(3)
		await expect(component.locator('td')).toHaveCount(6)
	})
})

test.describe('mixed direction markdown', () => {
	const TEST = [
		'English first line',
		'',
		'وهذا سطر عربي يجب أن يكون من اليمين إلى اليسار.',
		'',
		'# عنوان عربي',
		'',
		'- English item',
		'- عنصر عربي في القائمة',
		'',
		'> اقتباس عربي يجب أن يبدأ من اليمين.',
		'',
		'```js',
		'const x = "code stays LTR"',
		'```',
	].join('\n')

	test('each block picks its own direction', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: TEST,
				useExtendedMarkdown: true,
			},
		})

		const arabicParagraph = component.getByText('وهذا سطر عربي')
		await expect(arabicParagraph).toHaveCSS('unicode-bidi', 'plaintext')

		const arabicHeading = component.getByRole('heading', { name: 'عنوان عربي' })
		await expect(arabicHeading).toHaveCSS('unicode-bidi', 'plaintext')

		const list = component.locator('ul')
		await expect(list).toHaveAttribute('dir', 'auto')
		await expect(list).toHaveCSS('direction', 'ltr')

		const arabicItem = component.locator('li', { hasText: 'عنصر عربي' })
		await expect(arabicItem).not.toHaveAttribute('dir', 'auto')
		await expect(arabicItem).toHaveCSS('direction', 'ltr')
		await expect(arabicItem).toHaveCSS('unicode-bidi', 'normal')

		const arabicQuote = component.locator('blockquote')
		await expect(arabicQuote).toHaveAttribute('dir', 'auto')
		await expect(arabicQuote).toHaveCSS('direction', 'rtl')

		await expect(component.locator('pre')).toHaveCSS('direction', 'ltr')
	})

	test('nested lists inherit the top list direction', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '- عنصر عربي أول\n  - English nested item\n  - عنصر متداخل',
				useExtendedMarkdown: true,
			},
		})

		const topList = component.locator('ul').first()
		await expect(topList).toHaveAttribute('dir', 'auto')
		await expect(topList).toHaveCSS('direction', 'rtl')

		const nestedList = component.locator('li > ul')
		await expect(nestedList).not.toHaveAttribute('dir', 'auto')
		await expect(nestedList).toHaveCSS('direction', 'rtl')
		await expect(nestedList.locator('li').first()).toHaveCSS('direction', 'rtl')
	})

	test('placeholders do not define the list direction', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '- {user-1} كتب هذا العنصر العربي أولًا\n\nSeparator paragraph\n\n- {name} كتب هذا العنصر العربي أيضًا',
				arguments: {
					'user-1': {
						component: NcUserBubble,
						props: { displayName: 'Test01', user: 'Test01' },
					},
					name: 'John',
				},
				useExtendedMarkdown: true,
			},
		})

		// Both placeholders are English, but the Arabic content after
		// them decides the direction of each list
		const lists = component.locator('ul')
		await expect(lists).toHaveCount(2)
		await expect(lists.nth(0)).toHaveCSS('direction', 'rtl')
		await expect(lists.nth(1)).toHaveCSS('direction', 'rtl')

		// The string placeholder resolves its own direction instead
		await expect(component.locator('span[dir="auto"]', { hasText: 'John' })).toHaveCSS('direction', 'ltr')
	})

	test('a list inside a blockquote defines the quote direction', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '> - عنصر عربي داخل الاقتباس\n> - English quoted item',
				useExtendedMarkdown: true,
			},
		})

		// Only the outermost element resolves the direction: the quote
		// follows the Arabic list content, the list itself inherits
		const quote = component.locator('blockquote')
		await expect(quote).toHaveAttribute('dir', 'auto')
		await expect(quote).toHaveCSS('direction', 'rtl')

		const list = component.locator('blockquote > ul')
		await expect(list).not.toHaveAttribute('dir', 'auto')
		await expect(list).toHaveCSS('direction', 'rtl')
		await expect(list.locator('li').first()).toHaveCSS('direction', 'rtl')
	})

	test('a blockquote inside a list inherits the list direction', async ({ mount }) => {
		const component = await mount(NcRichText, {
			props: {
				text: '- English item\n- Second item\n  > اقتباس عربي متداخل داخل القائمة',
				useExtendedMarkdown: true,
			},
		})

		const list = component.locator('ul')
		await expect(list).toHaveAttribute('dir', 'auto')
		await expect(list).toHaveCSS('direction', 'ltr')

		const quote = component.locator('blockquote')
		await expect(quote).not.toHaveAttribute('dir', 'auto')
		await expect(quote).toHaveCSS('direction', 'ltr')
	})
})
