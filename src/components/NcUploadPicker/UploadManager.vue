<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { IUpload } from '@nextcloud/files/upload'

import { mdiAlertCircle, mdiCheckCircle, mdiChevronDown, mdiChevronUp, mdiCloseCircle, mdiFolder } from '@mdi/js'
import { getUploader, UploadStatus } from '@nextcloud/files/upload'
import { useThrottleFn } from '@vueuse/core'
import { computed, onMounted, onUnmounted, ref, shallowRef, triggerRef, watch } from 'vue'
import NcButton from '../NcButton/NcButton.vue'
import NcIconSvgWrapper from '../NcIconSvgWrapper/NcIconSvgWrapper.vue'
import NcLoadingIcon from '../NcLoadingIcon/NcLoadingIcon.vue'
import NcPopover from '../NcPopover/NcPopover.vue'
import NcProgressBar from '../NcProgressBar/NcProgressBar.vue'
import { n, t } from '../../l10n.ts'
import { logger } from '../../utils/logger.ts'
import { fileTypeIcon, isPreviewable } from './fileTypeIcon.ts'
import { uploadFiles } from './uploadFiles.ts'

interface IEntry {
	/** The upload of the row */
	upload: IUpload
	/** Effective upload status */
	status: number
	/** Whether the row summarizes a folder */
	folder: boolean
	/** Finished files of a folder */
	done: number
	/** All files of a folder */
	total: number
	/** Progress in percent */
	progress: number
}

interface IUploadRow extends IEntry {
	/** Stable key of the row */
	key: number
	/** Name of the file or folder */
	name: string
	/** The picked file of a single file row, if known */
	file?: File
	/** Whether failed uploads of the row can be retried */
	retry: boolean
}

interface IFailures {
	/** Files that were cancelled because another file of their batch failed */
	stopped: Set<IUpload>
	/** Stopped files whose folder was never created, so they cannot be uploaded there again */
	homeless: Set<IUpload>
}

const props = defineProps<{
	/** Whether the running uploads can be cancelled, they cannot once they are only assembled. */
	cancelable: boolean
	/** Source of the folder uploads are picked for, only failed uploads within it can be retried. */
	destination?: string
	/** Formatted remaining time of the current batch. */
	eta: string
	/** Whether the uploader is paused. */
	paused: boolean
	/** Whether the file picker is preparing a new batch. */
	preparing: boolean
	/** Whether the uploader has active work. */
	uploading: boolean
	/**
	 * Resolve conflicts with existing files before failed uploads are retried.
	 *
	 * @param names - The names of the files to upload
	 * @param path - The folder of the files, relative to the destination
	 * @return The names to upload the files with, by their name, or false to upload none
	 */
	resolveConflicts: (names: string[], path: string) => Promise<Record<string, string> | false>
}>()

const emit = defineEmits<{
	/** The user asked to cancel all running uploads. */
	cancel: []
}>()

const uploader = getUploader()
const open = ref(false)
const limit = ref(50)
/** The top level uploads of all tracked trees, triggered whenever the state of an upload may have changed */
const roots = shallowRef<IUpload[]>([])
const tracked = new Set<IUpload>()
/** Uploads whose rows were cleared, so they are not shown or tracked again */
const dismissed = new WeakSet<IUpload>()
const keys = new WeakMap<IUpload, number>()
let nextKey = 0
/** The new upload of a retried upload, it takes the place of the failed one */
const replacements = new WeakMap<IUpload, IUpload>()
/** Uploads started by a retry, they are shown in the row of the failed upload */
const retries = new WeakSet<IUpload>()
/** Whether a retry is being started right now */
let retrying = false
/** Failed uploads whose retry is being prepared */
const pendingRetries = new WeakSet<IUpload>()

/**
 * Split the source of an upload into its folder and its name.
 * Only slashes separate the path, a backslash can be part of a file name.
 *
 * @param source - The source of the upload
 */
function splitSource(source: string): [folder: string, name: string] {
	const path = source.replace(/\/+$/, '')
	const index = path.lastIndexOf('/')
	return [path.slice(0, index), path.slice(index + 1)]
}

/**
 * The latest attempt of an upload.
 *
 * @param upload - The upload
 */
function latest(upload: IUpload): IUpload {
	let current = upload
	while (replacements.has(current)) {
		current = replacements.get(current)!
	}
	return current
}

/**
 * Stable identity of an upload, to not re-render all rows on every update.
 *
 * @param upload - The upload
 */
function keyOf(upload: IUpload): number {
	if (!keys.has(upload)) {
		keys.set(upload, nextKey++)
	}
	return keys.get(upload)!
}

/**
 * Capture queue membership while retaining terminal results after a reset.
 */
function synchronize() {
	if (retrying) {
		// the retried upload is not known yet, it must not get a row of its own
		return
	}
	let added = false
	for (const upload of uploader.queue) {
		if (!upload.source || tracked.has(upload) || dismissed.has(upload) || retries.has(upload)) {
			continue
		}
		tracked.add(upload)
		added = true
	}
	if (added) {
		updateRoots()
	} else {
		triggerRef(roots)
	}
}

/**
 * Update the top level uploads after uploads were tracked or forgotten.
 */
function updateRoots() {
	const nested = new Set<IUpload>()
	for (const upload of tracked) {
		for (const child of upload.children ?? []) {
			nested.add(child)
		}
	}
	roots.value = [...tracked].filter((upload) => !nested.has(upload))
}

/**
 * Update the rows for changed states of known uploads.
 * Progress is reported very often, so the rows are updated at most a few times per second.
 */
const refresh = useThrottleFn(() => triggerRef(roots), 250, true)

/**
 * Status of an upload, an aborted but unfinished upload counts as cancelled.
 *
 * @param upload - The upload
 */
function statusOf(upload: IUpload): number {
	return upload.signal?.aborted && upload.status < UploadStatus.FINISHED
		? UploadStatus.CANCELLED
		: upload.status
}

/**
 * Call a function for all uploads of a tree that do not have children, so all files and empty folders.
 *
 * @param upload - The upload
 * @param callback - The function to call
 */
function forEachLeaf(upload: IUpload, callback: (leaf: IUpload) => void) {
	const children = upload.children ?? []
	if (children.length === 0) {
		callback(upload)
		return
	}
	for (const child of children) {
		forEachLeaf(child, callback)
	}
}

/**
 * Whether a folder upload failed itself and not only because one of its files failed.
 *
 * @param upload - The folder upload
 */
function failedItself(upload: IUpload): boolean {
	if (statusOf(upload) !== UploadStatus.FAILED) {
		return false
	}
	let failedLeaf = false
	forEachLeaf(upload, (leaf) => {
		failedLeaf ||= statusOf(leaf) === UploadStatus.FAILED
	})
	return !failedLeaf
}

/**
 * Collect the files a failure stopped.
 *
 * A failing file cancels all other files of its batch, they were not uploaded either and count as failed.
 * Files skipped while resolving conflicts are cancelled before the other files of their folder start, so they stay cancelled.
 *
 * @param tree - The folder upload
 * @param stopped - Whether a failure stopped the tree
 * @param failures - The collected files
 */
function collectFailures(tree: IUpload, stopped: boolean, failures: IFailures) {
	const failed = stopped || statusOf(tree) === UploadStatus.FAILED
	const children = tree.children ?? []
	// The folder exists once the uploads of its content started
	const created = failed && children.some((child) => child.startTime !== undefined)
	for (const child of children) {
		const interrupted = failed && (!created || child.startTime !== undefined)
		if ((child.children?.length ?? 0) > 0) {
			collectFailures(child, interrupted, failures)
		} else if (interrupted) {
			failures.stopped.add(child)
			if (!created) {
				failures.homeless.add(child)
			}
		}
	}
}

const failures = computed(() => {
	const result: IFailures = { stopped: new Set(), homeless: new Set() }
	for (const root of roots.value) {
		collectFailures(root, false, result)
	}
	return result
})

/**
 * Effective status of the latest attempt of a file.
 *
 * @param upload - The original upload of the file
 * @param stopped - The files a failure stopped
 */
function leafStatus(upload: IUpload, stopped: Set<IUpload>): number {
	const current = latest(upload)
	return current === upload && stopped.has(upload) && statusOf(upload) === UploadStatus.CANCELLED
		? UploadStatus.FAILED
		: statusOf(current)
}

/**
 * The latest attempts of the failed files of a tree that can be uploaded again.
 *
 * @param upload - The upload
 */
function retryableOf(upload: IUpload): IUpload[] {
	const destination = props.destination?.replace(/\/+$/, '')
	const { stopped, homeless } = failures.value
	const result: IUpload[] = []
	if (destination === undefined) {
		return result
	}
	forEachLeaf(upload, (leaf) => {
		const current = latest(leaf)
		if (leafStatus(leaf, stopped) === UploadStatus.FAILED
			&& !homeless.has(leaf)
			&& !pendingRetries.has(current)
			&& uploadFiles.has(current)
			&& `${splitSource(current.source)[0]}/`.startsWith(`${destination}/`)) {
			result.push(current)
		}
	})
	return result
}

/**
 * Summarize an upload of a tree by the states of its files, without anything only needed to show it.
 * Failures come first, then running uploads, then the least advanced one.
 * The progress is byte-weighted, or the share of finished files if the sizes are unknown.
 * A failed batch root is shown as a single entry.
 *
 * @param upload - The upload of the row
 * @param root - The root of the tree
 */
function createEntry(upload: IUpload, root: IUpload): IEntry {
	const { stopped } = failures.value
	const folder = (upload.children?.length ?? 0) > 0
	let total = 0
	let done = 0
	let totalBytes = 0
	let bytes = 0
	let failed = folder && failedItself(upload)
	let uploading = false
	let assembling = false
	let least: number = UploadStatus.CANCELLED
	forEachLeaf(upload, (leaf) => {
		const current = latest(leaf)
		const status = leafStatus(leaf, stopped)
		const size = Math.max(0, current.totalBytes)
		total++
		totalBytes += size
		bytes += status === UploadStatus.FINISHED ? size : Math.max(0, Math.min(current.totalBytes, current.uploadedBytes))
		if (status === UploadStatus.FINISHED) {
			done++
		} else if (status === UploadStatus.FAILED) {
			failed = true
		} else if (status === UploadStatus.UPLOADING) {
			uploading = true
		} else if (status === UploadStatus.ASSEMBLING) {
			assembling = true
		} else if (status < least) {
			least = status
		}
	})
	let status = least
	if (failed) {
		status = UploadStatus.FAILED
	} else if (done === total) {
		status = UploadStatus.FINISHED
	} else if (uploading) {
		status = UploadStatus.UPLOADING
	} else if (assembling) {
		status = UploadStatus.ASSEMBLING
	}
	const progress = totalBytes === 0
		? Math.floor(100 * done / total)
		: Math.max(0, Math.min(100, Math.floor(100 * bytes / totalBytes)))
	return upload === root && folder
		? { upload, status, folder: false, done: 0, total: 0, progress }
		: { upload, status, folder, done, total, progress }
}

/**
 * Create the row to show for an entry.
 *
 * @param entry - The entry of the row
 */
function createRow(entry: IEntry): IUploadRow {
	const { upload, folder } = entry
	const batchRoot = !folder && (upload.children?.length ?? 0) > 0
	return {
		...entry,
		key: keyOf(upload),
		name: splitSource(upload.source)[1] || t('Upload preparation'),
		file: folder || batchRoot ? undefined : uploadFiles.get(latest(upload)),
		retry: !batchRoot && entry.status === UploadStatus.FAILED && retryableOf(upload).length > 0,
	}
}

/**
 * The uploads that get a row for a tracked tree: one per picked file or folder.
 * The root of a batch is only shown if it failed itself.
 *
 * @param root - The root of the tree
 */
function rowUploadsOf(root: IUpload): IUpload[] {
	const children = root.children ?? []
	const result = children.length === 0
		? [root]
		: [...(failedItself(root) ? [root] : []), ...children]
	return result.filter((upload) => !dismissed.has(upload))
}

/** The states of all rows, rows are only created for the rows that are shown */
const entries = computed(() => roots.value.flatMap((root) => rowUploadsOf(root)
	.map((upload) => createEntry(upload, root))))
const visibleRows = computed(() => entries.value.slice(0, limit.value).map(createRow))

const active = computed(() => entries.value.some((entry) => entry.status < UploadStatus.FINISHED))
const failed = computed(() => entries.value.some((entry) => entry.status === UploadStatus.FAILED))
const settled = computed(() => !props.preparing && !props.uploading && !active.value)
const visible = computed(() => props.preparing || props.uploading || entries.value.length > 0)
const title = computed(() => {
	if (props.preparing && entries.value.length === 0) {
		return t('Preparing uploads')
	}
	if (active.value) {
		return n('Uploading {count} item', 'Uploading {count} items', entries.value.length, { count: entries.value.length })
	}
	return failed.value
		? t('Some uploads failed')
		: n('{count} item uploaded', '{count} items uploaded', entries.value.length, { count: entries.value.length })
})
const triggerIcon = computed(() => failed.value ? mdiAlertCircle : open.value ? mdiChevronUp : mdiChevronDown)

/**
 * Translate the transport state without treating queued files as paused.
 *
 * @param status - The current upload state
 */
function statusLabel(status: number) {
	switch (status) {
		case UploadStatus.INITIALIZED: return props.paused ? t('Paused') : t('Preparing')
		case UploadStatus.SCHEDULED: return props.paused ? t('Paused') : t('Waiting for upload')
		case UploadStatus.UPLOADING: return t('Uploading')
		case UploadStatus.ASSEMBLING: return t('Assembling')
		case UploadStatus.FINISHED: return t('Completed')
		case UploadStatus.FAILED: return t('Failed')
		case UploadStatus.CANCELLED: return t('Cancelled')
		default: return t('Preparing')
	}
}

/**
 * Release retained results when no uploads are active.
 */
function clear() {
	for (const upload of tracked) {
		dismissed.add(upload)
	}
	tracked.clear()
	updateRoots()
	limit.value = 50
	open.value = false
}

/**
 * Forget an upload and all its descendants.
 *
 * @param upload - The upload
 */
function forget(upload: IUpload) {
	tracked.delete(upload)
	dismissed.add(upload)
	for (const child of upload.children ?? []) {
		forget(child)
	}
}

/**
 * Remove all rows that did not fail, so only failures stay until the user clears them.
 */
function clearSucceeded() {
	let changed = false
	for (const { upload, status } of entries.value) {
		if (status !== UploadStatus.FAILED) {
			dismissed.add(upload)
			changed = true
		}
	}
	for (const root of roots.value) {
		if (rowUploadsOf(root).length === 0) {
			forget(root)
		}
	}
	if (changed) {
		updateRoots()
		limit.value = 50
	}
}

/**
 * Upload the failed files of a row again, to the same place as before.
 * Other files may have been created there in the meantime, so conflicts are resolved first.
 *
 * @param upload - The upload of the row
 */
async function retry(upload: IUpload) {
	const byFolder = new Map<string, IUpload[]>()
	for (const failed of retryableOf(upload)) {
		pendingRetries.add(failed)
		const [folder] = splitSource(failed.source)
		if (!byFolder.has(folder)) {
			byFolder.set(folder, [])
		}
		byFolder.get(folder)!.push(failed)
	}
	for (const [folder, failedUploads] of byFolder) {
		const destination = props.destination!.replace(/\/+$/, '')
		const names = failedUploads.map(({ source }) => splitSource(source)[1])
		let mapping: Record<string, string> | false
		try {
			mapping = await props.resolveConflicts(names, folder.slice(destination.length + 1))
		} catch (error) {
			logger.error('Could not resolve conflicts of retried uploads', { error })
			mapping = false
		} finally {
			for (const failed of failedUploads) {
				pendingRetries.delete(failed)
			}
		}
		for (const [index, failed] of failedUploads.entries()) {
			const name = mapping && mapping[names[index]!]
			if (name) {
				start(failed, folder, name)
			}
		}
	}
	synchronize()
}

/**
 * Start a new upload of the file of a failed upload, it takes the place of the failed one.
 *
 * @param failed - The failed upload
 * @param folder - The folder to upload to
 * @param name - The name to upload the file with
 */
function start(failed: IUpload, folder: string, name: string) {
	const file = uploadFiles.get(failed)!
	let started: IUpload | undefined
	const onStarted = (event: CustomEvent<IUpload>) => {
		started = event.detail
	}
	// The new upload is announced synchronously, before any request is sent
	uploader.addEventListener('uploadStarted', onStarted)
	retrying = true
	const done = uploader.upload(name, file, { root: folder })
	retrying = false
	uploader.removeEventListener('uploadStarted', onStarted)
	done.catch((error) => logger.debug('Retried upload failed', { error }))
	if (started) {
		uploadFiles.set(started, file)
		retries.add(started)
		replacements.set(failed, started)
	}
}

/** Local object URLs of the previews, by file */
const previews = new Map<File, string>()

/**
 * Get the URL of a local preview of a picked file.
 *
 * @param file - The picked file
 */
function previewOf(file: File): string {
	if (!previews.has(file)) {
		previews.set(file, URL.createObjectURL(file))
	}
	return previews.get(file)!
}

/**
 * Release the previews of files that are no longer shown.
 *
 * @param keep - The files that are still shown
 */
function releasePreviews(keep: Set<File | undefined> = new Set()) {
	for (const [file, url] of previews) {
		if (!keep.has(file)) {
			URL.revokeObjectURL(url)
			previews.delete(file)
		}
	}
}

watch(visibleRows, (shown) => releasePreviews(new Set(shown.map((row) => row.file))))

// Once all uploads of the batch are done, successful (and cancelled) uploads clear themselves.
// While the popover is open the results stay visible until it is closed.
watch([settled, open, entries], () => {
	if (settled.value && !open.value) {
		clearSucceeded()
	}
})

/** Events that change which uploads are queued */
const queueEvents = ['uploadStarted', 'finished', 'reset'] as const
/** Events that only change the state of queued uploads */
const stateEvents = ['uploadProgress', 'uploadFinished', 'paused', 'resumed'] as const
onMounted(() => {
	synchronize()
	for (const event of queueEvents) {
		uploader.addEventListener(event, synchronize)
	}
	for (const event of stateEvents) {
		uploader.addEventListener(event, refresh)
	}
})
onUnmounted(() => {
	for (const event of queueEvents) {
		uploader.removeEventListener(event, synchronize)
	}
	for (const event of stateEvents) {
		uploader.removeEventListener(event, refresh)
	}
	releasePreviews()
})
</script>

<template>
	<div v-if="visible" :class="$style.manager">
		<NcPopover
			popupRole="dialog"
			placement="bottom-end"
			@update:shown="open = $event">
			<template #trigger>
				<NcButton
					:aria-label="t('Upload manager')"
					:title="title"
					variant="tertiary">
					<template #icon>
						<NcIconSvgWrapper :path="triggerIcon" />
					</template>
				</NcButton>
			</template>

			<div
				:class="$style.popover"
				role="dialog"
				:aria-label="t('Upload manager')">
				<div :class="$style.header">
					<div :class="$style.heading">
						<div :class="$style.title">
							{{ title }}
						</div>
						<div v-if="uploading" :class="$style.eta">
							{{ paused ? t('Paused') : eta }}
						</div>
					</div>
					<NcButton v-if="uploading && cancelable" variant="tertiary" @click="emit('cancel')">
						{{ t('Cancel') }}
					</NcButton>
					<NcButton v-else-if="!uploading && !active && !preparing" variant="tertiary" @click="clear">
						{{ t('Clear all') }}
					</NcButton>
				</div>
				<ul :class="$style.list">
					<li
						v-for="row in visibleRows"
						:key="row.key"
						:class="$style.row">
						<span :class="$style.kind">
							<img
								v-if="row.file && isPreviewable(row.file)"
								:class="$style.preview"
								:src="previewOf(row.file)"
								alt=""
								decoding="async"
								loading="lazy">
							<NcIconSvgWrapper v-else :path="row.folder ? mdiFolder : fileTypeIcon(row.name, row.file?.type)" />
						</span>
						<span :class="$style.name" dir="auto" :title="row.name">{{ row.name }}</span>
						<span v-if="row.folder" :class="$style.count">
							{{ t('{done} of {total}', { done: row.done, total: row.total }) }}
						</span>
						<NcButton
							v-if="row.status === UploadStatus.FAILED && row.retry"
							:aria-label="t('Retry upload of {name}', { name: row.name })"
							size="small"
							variant="tertiary"
							@click="retry(row.upload)">
							{{ t('Retry') }}
						</NcButton>
						<span :class="$style.status" role="img" :aria-label="statusLabel(row.status)">
							<NcIconSvgWrapper v-if="row.status === UploadStatus.FINISHED" :class="$style.success" :path="mdiCheckCircle" />
							<NcIconSvgWrapper v-else-if="row.status === UploadStatus.FAILED" :class="$style.error" :path="mdiAlertCircle" />
							<NcIconSvgWrapper v-else-if="row.status === UploadStatus.CANCELLED" :path="mdiCloseCircle" />
							<NcLoadingIcon v-else-if="row.status === UploadStatus.ASSEMBLING" :size="20" />
							<NcProgressBar
								v-else
								type="circular"
								:size="20"
								:value="row.status === UploadStatus.UPLOADING ? row.progress : 0" />
						</span>
						<span v-if="row.status === UploadStatus.FAILED" :class="$style.failure">
							{{ row.retry ? t('Upload failed.') : t('Upload failed. Select this file again to retry.') }}
						</span>
					</li>
				</ul>
				<NcButton v-if="entries.length > limit" variant="tertiary" @click="limit += 50">
					{{ t('Show more') }}
				</NcButton>
			</div>
		</NcPopover>
		<span v-if="failed" role="status" :class="$style.hidden">{{ t('Some uploads failed') }}</span>
	</div>
</template>

<style module>
.manager {
	flex: 0 0 auto;
	/* Keep a gap to the picker button, also once the progress next to it is hidden */
	margin-inline-start: var(--default-grid-baseline);
}

.popover {
	box-sizing: border-box;
	width: min(360px, calc(100vw - 8 * var(--default-grid-baseline)));
	max-height: min(480px, 60vh);
	overflow: auto;
	padding: calc(2 * var(--default-grid-baseline)) calc(4 * var(--default-grid-baseline)) calc(4 * var(--default-grid-baseline));
}

/* Title with the remaining time as subline, the action button aligned with the end of the rows */
.header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: calc(2 * var(--default-grid-baseline));
	min-height: var(--default-clickable-area);
	margin-block: calc(2 * var(--default-grid-baseline));
	/* Start the title where the 20px file icons of the rows start within their clickable area */
	padding-inline-start: calc((var(--default-clickable-area) - 20px) / 2);
}

.heading {
	flex: 1 1 auto;
	min-width: 0;
}

.title {
	font-size: var(--default-font-size);
	font-weight: bold;
}

.eta {
	color: var(--color-text-maxcontrast);
	overflow-wrap: anywhere;
}

.list {
	list-style: none;
	padding: 0;
	margin: 0;
}

.row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	column-gap: calc(2 * var(--default-grid-baseline));
	min-height: var(--default-clickable-area);
}

.kind {
	display: flex;
	flex: 0 0 auto;
	align-items: center;
	justify-content: center;
	width: var(--default-clickable-area);
	height: var(--default-clickable-area);
	color: var(--color-text-maxcontrast);
}

.preview {
	width: calc(var(--default-clickable-area) - var(--default-grid-baseline));
	height: calc(var(--default-clickable-area) - var(--default-grid-baseline));
	border-radius: var(--border-radius);
	object-fit: cover;
}

.name {
	flex: 1 1 0;
	min-width: 0;
	overflow: hidden;
	white-space: nowrap;
	text-overflow: ellipsis;
}

.count {
	flex: 0 0 auto;
	color: var(--color-text-maxcontrast);
}

.status {
	display: flex;
	flex: 0 0 auto;
	align-items: center;
	justify-content: center;
	width: var(--default-clickable-area);
}

.success {
	color: var(--color-element-success);
}

.error {
	color: var(--color-element-error);
}

.failure {
	flex: 1 0 100%;
	/* The icons make the first line as high as the clickable area, so pull the message up to the name it belongs to */
	margin-block: calc(-1.5 * var(--default-grid-baseline)) calc(2 * var(--default-grid-baseline));
	/* Align the message with the name, after the icon and the gap */
	padding-inline-start: calc(var(--default-clickable-area) + 2 * var(--default-grid-baseline));
	color: var(--color-text-error);
	overflow-wrap: anywhere;
}

.hidden {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}
</style>
