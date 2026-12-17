/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { IUpload } from '@nextcloud/files/upload'

import { mdiFile, mdiFileImage, mdiFileMusic, mdiFilePdfBox, mdiFileTable, mdiZipBox } from '@mdi/js'
import { describe, expect, it } from 'vitest'
import { fileTypeIcon, isPreviewable } from '../../../../src/components/NcUploadPicker/fileTypeIcon.ts'
import { registerBatch, uploadFiles } from '../../../../src/components/NcUploadPicker/uploadFiles.ts'

/**
 * Create an upload as the uploader creates it for a batch.
 *
 * @param source - Source of the upload
 * @param children - The uploads in a folder
 */
function upload(source: string, children: IUpload[] = []): IUpload {
	return { source, children } as unknown as IUpload
}

/**
 * Create a picked file, optionally within a picked directory.
 *
 * @param name - Name of the file
 * @param relativePath - Path within the picked directory
 */
function picked(name: string, relativePath = ''): File {
	const file = new File(['content'], name)
	Object.defineProperty(file, 'webkitRelativePath', { value: relativePath })
	return file
}

describe('NcUploadPicker: picked files of uploads', () => {
	it('maps the uploads of a batch to the picked files', () => {
		const top = picked('top.txt')
		const nested = picked('nested.txt', 'folder/sub/nested.txt')
		const topUpload = upload('https://cloud/dav/files/user/dest/top.txt')
		const nestedUpload = upload('https://cloud/dav/files/user/dest/folder/sub/nested.txt')
		const root = upload('https://cloud/dav/files/user/dest/', [
			topUpload,
			upload('https://cloud/dav/files/user/dest/folder', [
				upload('https://cloud/dav/files/user/dest/folder/sub', [nestedUpload]),
			]),
		])

		registerBatch(root, [top, nested])

		expect(uploadFiles.get(topUpload)).toBe(top)
		expect(uploadFiles.get(nestedUpload)).toBe(nested)
	})

	it('ignores uploads that are not part of the picked files', () => {
		const other = upload('https://cloud/dav/files/user/dest/other.txt')
		const outside = upload('https://cloud/dav/files/user/elsewhere/top.txt')

		registerBatch(upload('https://cloud/dav/files/user/dest', [other, outside]), [picked('top.txt')])

		expect(uploadFiles.has(other)).toBe(false)
		expect(uploadFiles.has(outside)).toBe(false)
	})

	it('registers folders with very many files', () => {
		const files = Array.from({ length: 300_000 }, (_, index) => picked(`${index}.txt`, `folder/${index}.txt`))
		const uploads = files.map((file) => upload(`https://cloud/dav/files/user/dest/${file.webkitRelativePath}`))
		const root = upload('https://cloud/dav/files/user/dest/', [upload('https://cloud/dav/files/user/dest/folder', uploads)])

		expect(registerBatch(root, files)).toBe(true)
		expect(uploadFiles.get(uploads.at(-1)!)).toBe(files.at(-1))
	})

	it('only registers a batch that contains all picked files', () => {
		const top = upload('https://cloud/dav/files/user/dest/top.txt')
		const root = upload('https://cloud/dav/files/user/dest/', [top])

		expect(registerBatch(root, [picked('top.txt'), picked('missing.txt')])).toBe(false)
		expect(uploadFiles.has(top)).toBe(false)
		expect(registerBatch(root, [picked('top.txt')])).toBe(true)
		expect(uploadFiles.has(top)).toBe(true)
	})
})

describe('NcUploadPicker: file type icons', () => {
	it.each([
		['photo.JPG', '', mdiFileImage],
		['unknown', 'image/heic', mdiFileImage],
		['song', 'audio/mpeg', mdiFileMusic],
		['report.pdf', 'application/pdf', mdiFilePdfBox],
		['table.ods', '', mdiFileTable],
		['archive.tar.gz', '', mdiZipBox],
		['README', '', mdiFile],
	])('uses the right icon for %s (%s)', (name, mime, icon) => {
		expect(fileTypeIcon(name, mime)).toBe(icon)
	})

	it('only previews small images every browser can show', () => {
		expect(isPreviewable(new File(['x'], 'a.png', { type: 'image/png' }))).toBe(true)
		expect(isPreviewable(new File(['x'], 'a.heic', { type: 'image/heic' }))).toBe(false)
		expect(isPreviewable(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBe(false)
		const large = new File(['x'], 'large.png', { type: 'image/png' })
		Object.defineProperty(large, 'size', { value: 50 * 1024 * 1024 })
		expect(isPreviewable(large)).toBe(false)
	})
})
