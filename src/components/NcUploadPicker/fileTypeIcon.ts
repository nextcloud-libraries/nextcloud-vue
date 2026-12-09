/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import {
	mdiFile,
	mdiFileCode,
	mdiFileDocument,
	mdiFileImage,
	mdiFileMusic,
	mdiFilePdfBox,
	mdiFilePresentationBox,
	mdiFileTable,
	mdiFileVideo,
	mdiZipBox,
} from '@mdi/js'

/** Icons for file extensions whose MIME type does not tell the kind of file */
const EXTENSION_ICONS: Record<string, string> = {
	pdf: mdiFilePdfBox,
	doc: mdiFileDocument,
	docx: mdiFileDocument,
	odt: mdiFileDocument,
	rtf: mdiFileDocument,
	txt: mdiFileDocument,
	md: mdiFileDocument,
	xls: mdiFileTable,
	xlsx: mdiFileTable,
	ods: mdiFileTable,
	csv: mdiFileTable,
	ppt: mdiFilePresentationBox,
	pptx: mdiFilePresentationBox,
	odp: mdiFilePresentationBox,
	zip: mdiZipBox,
	tar: mdiZipBox,
	gz: mdiZipBox,
	tgz: mdiZipBox,
	bz2: mdiZipBox,
	xz: mdiZipBox,
	'7z': mdiZipBox,
	rar: mdiZipBox,
	js: mdiFileCode,
	ts: mdiFileCode,
	json: mdiFileCode,
	html: mdiFileCode,
	css: mdiFileCode,
	php: mdiFileCode,
	py: mdiFileCode,
	sh: mdiFileCode,
	xml: mdiFileCode,
	jpg: mdiFileImage,
	jpeg: mdiFileImage,
	png: mdiFileImage,
	gif: mdiFileImage,
	webp: mdiFileImage,
	heic: mdiFileImage,
	svg: mdiFileImage,
	mp4: mdiFileVideo,
	mov: mdiFileVideo,
	mkv: mdiFileVideo,
	webm: mdiFileVideo,
	mp3: mdiFileMusic,
	flac: mdiFileMusic,
	ogg: mdiFileMusic,
	wav: mdiFileMusic,
	m4a: mdiFileMusic,
}

/** Image types every browser can show, larger files are not decoded only for a preview */
const PREVIEW_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp']
const PREVIEW_MAX_SIZE = 20 * 1024 * 1024

/**
 * Get an icon for the kind of a file.
 *
 * @param name - The file name
 * @param mime - The MIME type of the file, if known
 */
export function fileTypeIcon(name: string, mime = ''): string {
	if (mime.startsWith('image/')) {
		return mdiFileImage
	}
	if (mime.startsWith('video/')) {
		return mdiFileVideo
	}
	if (mime.startsWith('audio/')) {
		return mdiFileMusic
	}
	const extension = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : ''
	return EXTENSION_ICONS[extension] ?? mdiFile
}

/**
 * Whether a local preview of the file can be shown.
 *
 * @param file - The picked file
 */
export function isPreviewable(file: File): boolean {
	return PREVIEW_TYPES.includes(file.type) && file.size <= PREVIEW_MAX_SIZE
}
