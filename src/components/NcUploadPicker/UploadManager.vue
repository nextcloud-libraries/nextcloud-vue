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

interface ILeaf {
	/** The latest attempt of the upload */
	upload: IUpload
	/** Effective upload status */
	status: number
	/** Whether the upload can be started again */
	retryable: boolean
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
		uploads.value = [...tracked]
	}
	triggerRef(uploads)
}

/**
 * Update the rows for changed states of known uploads.
 * Progress is reported very often, so the rows are updated at most a few times per second.
 */
const refresh = useThrottleFn(() => triggerRef(uploads), 250, true)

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
 * Get all uploads of a tree that do not have children, so all files and empty folders.
 *
 * @param upload - The upload
 */
function originalLeavesOf(upload: IUpload): IUpload[] {
	const children = upload.children ?? []
	return children.length > 0 ? children.flatMap(originalLeavesOf) : [upload]
}

/**
 * Whether a folder upload failed itself and not only because one of its files failed.
 *
 * @param upload - The folder upload
 */
function failedItself(upload: IUpload): boolean {
	return statusOf(upload) === UploadStatus.FAILED
		&& !originalLeavesOf(upload).some((leaf) => statusOf(leaf) === UploadStatus.FAILED)
}

/**
 * Get the state of a single upload of a tree.
 *
 * @param upload - The upload
 * @param stopped - Whether a failure stopped the upload if it was cancelled
 * @param folderExists - Whether the folder of the upload exists, so it can be retried there
 */
function leafOf(upload: IUpload, stopped = false, folderExists = true): ILeaf {
	const current = latest(upload)
	const status = current === upload && stopped && statusOf(upload) === UploadStatus.CANCELLED
		? UploadStatus.FAILED
		: statusOf(current)
	const [folder] = splitSource(current.source)
	const destination = props.destination?.replace(/\/+$/, '')
	return {
		upload: current,
		status,
		retryable: folderExists
			&& status === UploadStatus.FAILED
			&& uploadFiles.has(current)
			&& destination !== undefined
			&& `${folder}/`.startsWith(`${destination}/`),
	}
}

/**
 * Collect the states of all files of a tree.
 *
 * A failing file cancels all other files of its batch, they were not uploaded either and count as failed.
 * Files skipped while resolving conflicts are cancelled before the other files of their folder start, so they stay cancelled.
 *
 * @param tree - The folder upload
 * @param stopped - Whether a failure stopped the tree
 * @param result - The states by upload
 */
function collectLeaves(tree: IUpload, stopped: boolean, result: Map<IUpload, ILeaf>) {
	const failed = stopped || statusOf(tree) === UploadStatus.FAILED
	const children = tree.children ?? []
	// The folder exists once the uploads of its content started
	const created = children.some((child) => child.startTime !== undefined)
	for (const child of children) {
		const interrupted = failed && (!created || child.startTime !== undefined)
		if ((child.children?.length ?? 0) > 0) {
			collectLeaves(child, interrupted, result)
		} else {
			result.set(child, leafOf(child, interrupted, created))
		}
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

const roots = computed(() => uploads.value.filter((upload) => !nested.value.has(upload)))
/** The states of all files of all tracked trees */
const leaves = computed(() => {
	const result = new Map<IUpload, ILeaf>()
	for (const root of roots.value) {
		collectLeaves(root, false, result)
	}
	return result
})

/**
 * Get the states of all files and empty folders of a tree, using their latest attempts.
 *
 * @param upload - The upload
 */
function leavesOf(upload: IUpload): ILeaf[] {
	return originalLeavesOf(upload).map((leaf) => leaves.value.get(leaf) ?? leafOf(leaf))
}

/**
 * The failed uploads of a tree that can be uploaded again.
 *
 * @param upload - The upload
 */
function retryableOf(upload: IUpload): IUpload[] {
	return leavesOf(upload)
		.filter((leaf) => leaf.retryable && !pendingRetries.has(leaf.upload))
		.map((leaf) => leaf.upload)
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
	// Not spread into Math.min, large folders exceed the maximum number of arguments
	return statuses.reduce((least, status) => status < UploadStatus.FINISHED && status < least ? status : least, UploadStatus.CANCELLED)
}

/**
 * Byte-weighted progress in percent, or the share of finished entries if the sizes are unknown.
 *
 * @param leaves - The file uploads
 */
function progressOf(leaves: ILeaf[]): number {
	const total = leaves.reduce((sum, { upload }) => sum + Math.max(0, upload.totalBytes), 0)
	if (total === 0) {
		const done = leaves.filter(({ status }) => status === UploadStatus.FINISHED).length
		return leaves.length > 0 ? Math.floor(100 * done / leaves.length) : 0
	}
	const bytes = leaves.reduce((sum, { upload, status }) => sum + (status === UploadStatus.FINISHED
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
	const statuses = leaves.map(({ status }) => status)
	if (folder && failedItself(upload)) {
		// the folder itself could not be prepared
		statuses.push(UploadStatus.FAILED)
	}
	return {
		key: keyOf(upload),
		name: splitSource(upload.source)[1] || t('Upload preparation'),
		folder,
		file: folder ? undefined : uploadFiles.get(leaves[0]!.upload),
		retry: retryableOf(upload).length > 0,
		status: combineStatus(statuses),
		progress: progressOf(leaves),
		done: statuses.filter((status) => status === UploadStatus.FINISHED).length,
		total: leaves.length,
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
 * Other files may have been created there in the meantime, so conflicts are resolved first.
 *
 * @param upload - The upload of the row
 */
async function retry(upload: IUpload) {
	const byFolder = new Map<string, IUpload[]>()
	for (const failed of retryableOf(upload)) {
		pendingRetries.add(failed)
		const [folder] = splitSource(failed.source)
		byFolder.set(folder, [...(byFolder.get(folder) ?? []), failed])
	}
	for (const [folder, failedUploads] of byFolder) {
		const destination = props.destination!.replace(/\/+$/, '')
		const names = failedUploads.map(({ source }) => splitSource(source)[1])
		let mapping: Record<string, string> | false
		try {
			mapping = await props.resolveConflicts(names, folder.slice(destination.length + 1))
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

const visibleRows = computed(() => rows.value.slice(0, limit.value))
watch(visibleRows, (shown) => releasePreviews(new Set(shown.map((row) => row.file))))

// Once all uploads of the batch are done, successful (and cancelled) uploads clear themselves.
// While the popover is open the results stay visible until it is closed.
watch([settled, open, rows], () => {
	if (settled.value && !open.value) {
		clearSucceeded()
	}
})

/** Events that change which uploads are queued */
const queueEvents = ['uploadStarted', 'uploadFinished', 'finished', 'reset'] as const
/** Events that only change the state of queued uploads */
const stateEvents = ['uploadProgress', 'paused', 'resumed'] as const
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
