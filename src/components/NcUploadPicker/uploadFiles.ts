/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { IUpload } from '@nextcloud/files/upload'

/**
 * The picked file of an upload.
 * The uploader does not expose the file it uploads, but it is needed to show a preview and to retry a failed upload.
 */
export const uploadFiles = new WeakMap<IUpload, File>()

/**
 * Remember the picked files of a batch upload.
 *
 * The uploader creates the whole upload tree before it announces the batch,
 * at that point the source of every upload is still the destination joined with the relative path of its file.
 * Uploads renamed later while resolving conflicts keep their identity, so the mapping stays valid.
 *
 * @param root - The root upload of the batch
 * @param files - The picked files of the batch
 */
export function registerBatch(root: IUpload, files: File[]): void {
	const byPath = new Map(files.map((file) => [file.webkitRelativePath || file.name, file]))
	const base = root.source.replace(/\/+$/, '')
	const pending = [...(root.children ?? [])]
	while (pending.length > 0) {
		const upload = pending.pop()!
		const children = upload.children ?? []
		if (children.length > 0) {
			pending.push(...children)
			continue
		}
		if (!upload.source.startsWith(`${base}/`)) {
			continue
		}
		const file = byPath.get(upload.source.slice(base.length + 1))
		if (file) {
			uploadFiles.set(upload, file)
		}
	}
}
