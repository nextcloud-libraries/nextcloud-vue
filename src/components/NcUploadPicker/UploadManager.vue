<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<script setup lang="ts">
import type { IUpload } from '@nextcloud/files/upload'

import { mdiAlertCircle, mdiCheckCircle, mdiChevronDown, mdiChevronUp, mdiCloseCircle, mdiFolder } from '@mdi/js'
import { getUploader, UploadStatus } from '@nextcloud/files/upload'
import { basename } from '@nextcloud/paths'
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

interface IUploadRow {
	/** Stable key of the row */
	key: number
	/** Name of the file or folder */
	name: string
	/** Whether the row summarizes a folder */
	folder: boolean
	/** The picked file of a single file row, if known */
	file?: File
	/** Whether failed uploads of the row can be retried */
	retry: boolean
	/** Effective upload status */
	status: number
	/** Progress in percent */
	progress: number
	/** Finished files of a folder */
	done: number
	/** All files of a folder */
	total: number
}

const props = defineProps<{
	/** Formatted remaining time of the current batch. */
	eta: string
	/** Whether the uploader is paused. */
	paused: boolean
	/** Whether the file picker is preparing a new batch. */
	preparing: boolean
	/** Whether the uploader has active work. */
	uploading: boolean
}>()

const emit = defineEmits<{
	/** The user asked to cancel all running uploads. */
	cancel: []
}>()

const uploader = getUploader()
const open = ref(false)
const limit = ref(50)
const uploads = shallowRef<IUpload[]>([])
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
		uploads.value = [...tracked]
	}
	triggerRef(uploads)
}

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
 * Get the latest attempts of all uploads of a tree that do not have children, so all files and empty folders.
 *
 * @param upload - The upload
 */
function leavesOf(upload: IUpload): IUpload[] {
	const children = upload.children ?? []
	return children.length > 0 ? children.flatMap(leavesOf) : [latest(upload)]
}

/**
 * The failed uploads of a tree that can be uploaded again, because their file is known.
 *
 * @param upload - The upload
 */
function retryableOf(upload: IUpload): IUpload[] {
	return leavesOf(upload).filter((leaf) => statusOf(leaf) === UploadStatus.FAILED && uploadFiles.has(leaf))
}

/**
 * Combine the status of many uploads: failures first, then running uploads, then the least advanced one.
 *
 * @param statuses - The status of all leaves
 */
function combineStatus(statuses: number[]): number {
	if (statuses.includes(UploadStatus.FAILED)) {
		return UploadStatus.FAILED
	}
	if (statuses.every((status) => status === UploadStatus.FINISHED)) {
		return UploadStatus.FINISHED
	}
	if (statuses.includes(UploadStatus.UPLOADING)) {
		return UploadStatus.UPLOADING
	}
	if (statuses.includes(UploadStatus.ASSEMBLING)) {
		return UploadStatus.ASSEMBLING
	}
	const unfinished = statuses.filter((status) => status < UploadStatus.FINISHED)
	return unfinished.length > 0 ? Math.min(...unfinished) : UploadStatus.CANCELLED
}

/**
 * Byte-weighted progress in percent, or the share of finished entries if the sizes are unknown.
 *
 * @param leaves - The file uploads
 */
function progressOf(leaves: IUpload[]): number {
	const total = leaves.reduce((sum, upload) => sum + Math.max(0, upload.totalBytes), 0)
	if (total === 0) {
		const done = leaves.filter((upload) => statusOf(upload) === UploadStatus.FINISHED).length
		return leaves.length > 0 ? Math.floor(100 * done / leaves.length) : 0
	}
	const bytes = leaves.reduce((sum, upload) => sum + (statusOf(upload) === UploadStatus.FINISHED
		? Math.max(0, upload.totalBytes)
		: Math.max(0, Math.min(upload.totalBytes, upload.uploadedBytes))), 0)
	return Math.max(0, Math.min(100, Math.floor(100 * bytes / total)))
}

/**
 * Create the row for a single upload, folders are summarized by their files.
 *
 * @param upload - The upload
 */
function createRow(upload: IUpload): IUploadRow {
	const leaves = leavesOf(upload)
	const folder = (upload.children?.length ?? 0) > 0
	const statuses = leaves.map(statusOf)
	if (folder && statusOf(upload) === UploadStatus.FAILED) {
		// the folder itself could not be prepared
		statuses.push(UploadStatus.FAILED)
	}
	return {
		key: keyOf(upload),
		name: basename(upload.source) || t('Upload preparation'),
		folder,
		file: folder ? undefined : uploadFiles.get(leaves[0]!),
		retry: retryableOf(upload).length > 0,
		status: combineStatus(statuses),
		progress: progressOf(leaves),
		done: statuses.filter((status) => status === UploadStatus.FINISHED).length,
		total: leaves.length,
	}
}

/**
 * All uploads that are part of a tracked tree, so not top level entries.
 */
const nested = computed(() => {
	const set = new Set<IUpload>()
	for (const upload of uploads.value) {
		for (const child of upload.children ?? []) {
			set.add(child)
		}
	}
	return set
})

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
		: [...(statusOf(root) === UploadStatus.FAILED ? [root] : []), ...children]
	return result.filter((upload) => !dismissed.has(upload))
}

/**
 * Create the row for an upload of a tree, a failed batch root is shown as a single entry.
 *
 * @param upload - The upload of the row
 * @param root - The root of the tree
 */
function createTreeRow(upload: IUpload, root: IUpload): IUploadRow {
	const row = createRow(upload)
	return upload === root && (root.children?.length ?? 0) > 0
		? { ...row, folder: false, total: 0, retry: false }
		: row
}

const roots = computed(() => uploads.value.filter((upload) => !nested.value.has(upload)))
const entries = computed(() => roots.value.flatMap((root) => rowUploadsOf(root)
	.map((upload) => ({ upload, row: createTreeRow(upload, root) }))))
const rows = computed<IUploadRow[]>(() => entries.value.map(({ row }) => row))

const active = computed(() => rows.value.some((row) => row.status < UploadStatus.FINISHED))
const failed = computed(() => rows.value.some((row) => row.status === UploadStatus.FAILED))
const settled = computed(() => !props.preparing && !props.uploading && !active.value)
const visible = computed(() => props.preparing || props.uploading || rows.value.length > 0)
const title = computed(() => {
	if (props.preparing && rows.value.length === 0) {
		return t('Preparing uploads')
	}
	if (active.value) {
		return n('Uploading {count} item', 'Uploading {count} items', rows.value.length, { count: rows.value.length })
	}
	return failed.value
		? t('Some uploads failed')
		: n('{count} item uploaded', '{count} items uploaded', rows.value.length, { count: rows.value.length })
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
	uploads.value = []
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
	for (const { upload, row } of entries.value) {
		if (row.status !== UploadStatus.FAILED) {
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
		uploads.value = [...tracked]
		limit.value = 50
	}
}

/**
 * Upload the failed files of a row again, to the same place as before.
 *
 * @param upload - The upload of the row
 */
function retry(upload: IUpload) {
	for (const failed of retryableOf(upload)) {
		const file = uploadFiles.get(failed)!
		const source = failed.source
		let started: IUpload | undefined
		const onStarted = (event: CustomEvent<IUpload>) => {
			started = event.detail
		}
		// The new upload is announced synchronously, before any request is sent
		uploader.addEventListener('uploadStarted', onStarted)
		retrying = true
		const done = uploader.upload(basename(source), file, { root: source.slice(0, source.lastIndexOf('/')) })
		retrying = false
		uploader.removeEventListener('uploadStarted', onStarted)
		done.catch((error) => logger.debug('Retried upload failed', { error }))
		if (started) {
			uploadFiles.set(started, file)
			retries.add(started)
			replacements.set(failed, started)
		}
	}
	synchronize()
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

const visibleRows = computed(() => rows.value.slice(0, limit.value))
watch(visibleRows, (shown) => releasePreviews(new Set(shown.map((row) => row.file))))

// Once all uploads of the batch are done, successful (and cancelled) uploads clear themselves.
// While the popover is open the results stay visible until it is closed.
watch([settled, open, rows], () => {
	if (settled.value && !open.value) {
		clearSucceeded()
	}
})

const events = ['uploadStarted', 'uploadProgress', 'uploadFinished', 'finished', 'reset', 'paused', 'resumed'] as const
onMounted(() => {
	synchronize()
	for (const event of events) {
		uploader.addEventListener(event, synchronize)
	}
})
onUnmounted(() => {
	for (const event of events) {
		uploader.removeEventListener(event, synchronize)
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
					<NcButton v-if="uploading" variant="tertiary" @click="emit('cancel')">
						{{ t('Cancel') }}
					</NcButton>
					<NcButton v-else-if="!active && !preparing" variant="tertiary" @click="clear">
						{{ t('Clear all') }}
					</NcButton>
				</div>
				<ul :class="$style.list">
					<li
						v-for="({ upload, row }) in entries.slice(0, limit)"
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
							@click="retry(upload)">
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
				<NcButton v-if="rows.length > limit" variant="tertiary" @click="limit += 50">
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
