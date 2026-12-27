/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { IUpload } from '@nextcloud/files/upload'
import type { VueWrapper } from '@vue/test-utils'

import { mdiFilePdfBox } from '@mdi/js'
import { UploadStatus } from '@nextcloud/files/upload'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import UploadManager from '../../../../src/components/NcUploadPicker/UploadManager.vue'
import { uploadFiles } from '../../../../src/components/NcUploadPicker/uploadFiles.ts'

class FakeUploader extends EventTarget {
	queue: IUpload[] = []
	status: number = 0
}

let uploader: FakeUploader
vi.mock('@nextcloud/files/upload', async (original) => ({
	...await original<object>(),
	getUploader: () => uploader,
}))

// The popover content is only rendered while open, so always render trigger and content
const NcPopover = defineComponent({
	name: 'NcPopover',
	emits: ['update:shown'],
	setup: (_, { slots }) => () => h('div', [slots.trigger?.({}), slots.default?.({})]),
})

enableAutoUnmount(afterEach)
beforeEach(() => {
	uploader = new FakeUploader()
})

/**
 * Create a file upload.
 *
 * @param source - Source of the upload
 * @param status - Status of the upload
 * @param bytes - Already uploaded bytes
 */
function file(source: string, status: number = UploadStatus.SCHEDULED, bytes = 0): IUpload {
	return { source, status, uploadedBytes: bytes, totalBytes: 100, children: [], signal: new AbortController().signal } as IUpload
}

/**
 * Create a file upload that was started.
 *
 * @param source - Source of the upload
 * @param status - Status of the upload
 * @param bytes - Already uploaded bytes
 */
function started(source: string, status: number, bytes = 0): IUpload {
	return { ...file(source, status, bytes), startTime: 1 } as IUpload
}

/**
 * Keep all names when resolving conflicts.
 *
 * @param names - The names of the files to upload
 */
async function keepNames(names: string[]) {
	return Object.fromEntries(names.map((name) => [name, name]))
}

/**
 * Create a folder upload.
 *
 * @param source - Source of the upload
 * @param children - The uploads in the folder
 * @param status - Status of the folder itself
 */
function folder(source: string, children: IUpload[], status: number = UploadStatus.SCHEDULED): IUpload {
	return { ...file(source, status), children } as IUpload
}

/**
 * Get all uploads of a tree, the way the uploader does for its queue.
 *
 * @param upload - The upload
 */
function descendants(upload: IUpload): IUpload[] {
	return upload.children.flatMap((child) => [child, ...descendants(child)])
}

/**
 * Create the queue of one batch upload: all descendants followed by the root.
 *
 * @param children - The picked files and folders
 * @param status - Status of the root
 */
function batch(children: IUpload[], status: number = UploadStatus.SCHEDULED): IUpload[] {
	const root = folder('/', children, status)
	return [...descendants(root), root]
}

/**
 * Mount the manager with an always open popover.
 *
 * @param props - Props to override
 */
function mountManager(props: Record<string, unknown> = {}) {
	return mount(UploadManager, {
		props: {
			cancelable: true,
			destination: '/dest',
			eta: 'in 20 seconds',
			paused: false,
			preparing: false,
			resolveConflicts: keepNames,
			uploading: false,
			...props,
		},
		global: { stubs: { NcPopover } },
	})
}

/**
 * Get the status labels of all rows.
 *
 * @param wrapper - The mounted manager
 */
function statuses(wrapper: VueWrapper) {
	return wrapper.findAll('li [role="img"][aria-label]').map((status) => status.attributes('aria-label'))
}

/**
 * Find a button by its text.
 *
 * @param wrapper - The mounted manager
 * @param text - The text of the button
 */
function button(wrapper: VueWrapper, text: string) {
	return wrapper.findAll('button').find((candidate) => candidate.text() === text)
}

/**
 * Get the title of the popover.
 *
 * @param wrapper - The mounted manager
 */
function title(wrapper: VueWrapper) {
	return wrapper.get('[role="dialog"] > :first-child > :first-child > :first-child').text()
}

/**
 * Open or close the popover.
 *
 * @param wrapper - The mounted manager
 * @param shown - Whether the popover is shown
 */
async function toggle(wrapper: VueWrapper, shown: boolean) {
	wrapper.findComponent({ name: 'NcPopover' }).vm.$emit('update:shown', shown)
	await nextTick()
}

/**
 * Simulate an uploader event.
 *
 * @param event - Name of the event
 */
async function emit(event: string) {
	uploader.dispatchEvent(new CustomEvent(event))
	await nextTick()
}

describe('UploadManager', () => {
	it('shows immediate preparation feedback without a queue', async () => {
		const wrapper = mountManager({ preparing: true })
		expect(wrapper.get('button[aria-label="Upload manager"]').isVisible()).toBe(true)
		expect(title(wrapper)).toBe('Preparing uploads')
	})

	it('is hidden without uploads', async () => {
		const wrapper = mountManager()
		expect(wrapper.find('button').exists()).toBe(false)
	})

	it('shows one row per picked file and never the root of the batch', async () => {
		const first = file('/one', UploadStatus.FINISHED, 100)
		const second = file('/two', UploadStatus.UPLOADING, 100)
		uploader.queue = batch([first, second])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		expect(wrapper.findAll('li')).toHaveLength(2)
		expect(title(wrapper)).toBe('Uploading 2 items')
		expect(statuses(wrapper)).toEqual(['Completed', 'Uploading'])
	})

	it('shows one row for a folder with the number of finished files', async () => {
		const nested = folder('/folder/sub', [file('/folder/sub/c', UploadStatus.FINISHED, 100)])
		const directory = folder('/folder', [
			file('/folder/a', UploadStatus.FINISHED, 100),
			file('/folder/b', UploadStatus.UPLOADING, 50),
			nested,
		], UploadStatus.FINISHED)
		uploader.queue = batch([directory, file('/single', UploadStatus.SCHEDULED)])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		const rows = wrapper.findAll('li')
		expect(rows).toHaveLength(2)
		expect(rows[0]!.text()).toContain('folder')
		expect(rows[0]!.text()).toContain('2 of 3')
		expect(statuses(wrapper)).toEqual(['Uploading', 'Waiting for upload'])
		expect(title(wrapper)).toBe('Uploading 2 items')
	})

	it('updates states and distinguishes waiting from an actually paused queue', async () => {
		const upload = file('/one')
		uploader.queue = [upload]
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		expect(statuses(wrapper)).toEqual(['Waiting for upload'])
		await wrapper.setProps({ paused: true })
		expect(statuses(wrapper)).toEqual(['Paused'])
		await wrapper.setProps({ paused: false })
		Object.assign(upload, { status: UploadStatus.UPLOADING, uploadedBytes: 30 })
		await emit('uploadProgress')
		expect(statuses(wrapper)).toEqual(['Uploading'])
		Object.assign(upload, { status: UploadStatus.ASSEMBLING, uploadedBytes: 100 })
		await emit('uploadProgress')
		// progress is reported very often, so it is shown with a delay
		await expect.poll(() => statuses(wrapper)).toEqual(['Assembling'])
		Object.assign(upload, { status: UploadStatus.FINISHED })
		await emit('uploadFinished')
		await expect.poll(() => statuses(wrapper)).toEqual(['Completed'])
	})

	it('keeps only failed results after the batch finished and the queue was reset', async () => {
		uploader.queue = batch([file('/good', UploadStatus.FINISHED, 100), file('/bad', UploadStatus.FAILED)])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		expect(statuses(wrapper)).toEqual(['Completed', 'Failed'])
		await wrapper.setProps({ uploading: false })
		uploader.queue = []
		await emit('reset')
		expect(wrapper.text()).not.toContain('good')
		expect(wrapper.text()).toContain('bad')
		expect(title(wrapper)).toBe('Some uploads failed')
		expect(wrapper.get('[role="status"]').text()).toBe('Some uploads failed')
		expect(wrapper.text()).toContain('Select this file again to retry.')
		expect(statuses(wrapper)).toEqual(['Failed'])
	})

	it('clears successful uploads once the whole batch finished', async () => {
		const first = file('/one', UploadStatus.FINISHED, 100)
		const second = file('/two', UploadStatus.UPLOADING, 50)
		uploader.queue = batch([first, second])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		// a finished file stays while the rest of the batch is still running
		expect(statuses(wrapper)).toEqual(['Completed', 'Uploading'])
		Object.assign(second, { status: UploadStatus.FINISHED, uploadedBytes: 100 })
		await emit('uploadFinished')
		await wrapper.setProps({ uploading: false })
		expect(wrapper.find('button').exists()).toBe(false)
		// still queued uploads are not tracked again
		await emit('uploadProgress')
		expect(wrapper.find('button').exists()).toBe(false)
	})

	it('keeps a folder with a failed file and clears its successful siblings', async () => {
		const directory = folder('/folder', [
			file('/folder/a', UploadStatus.FINISHED, 100),
			file('/folder/b', UploadStatus.FAILED),
		], UploadStatus.FINISHED)
		uploader.queue = batch([directory, file('/single', UploadStatus.FINISHED, 100)])
		const wrapper = mountManager()
		await nextTick()
		const rows = wrapper.findAll('li')
		expect(rows).toHaveLength(1)
		expect(rows[0]!.text()).toContain('folder')
		expect(rows[0]!.text()).toContain('1 of 2')
		expect(statuses(wrapper)).toEqual(['Failed'])
		expect(wrapper.get('button[aria-label="Upload manager"]').isVisible()).toBe(true)
	})

	it('keeps the results while the popover is open', async () => {
		const upload = file('/one', UploadStatus.UPLOADING, 50)
		uploader.queue = batch([upload])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		await toggle(wrapper, true)
		Object.assign(upload, { status: UploadStatus.FINISHED, uploadedBytes: 100 })
		await emit('uploadFinished')
		await wrapper.setProps({ uploading: false })
		expect(statuses(wrapper)).toEqual(['Completed'])
		expect(title(wrapper)).toBe('1 item uploaded')
		await toggle(wrapper, false)
		expect(wrapper.find('button').exists()).toBe(false)
	})

	it('tracks a fresh attempt for the same path separately', async () => {
		uploader.queue = [file('/bad', UploadStatus.FAILED)]
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		uploader.queue = [file('/bad', UploadStatus.FINISHED, 100)]
		await emit('uploadStarted')
		expect(statuses(wrapper)).toEqual(['Failed', 'Completed'])
	})

	it('shows a folder that could not be prepared as failed', async () => {
		uploader.queue = batch([folder('/folder', [file('/folder/one')], UploadStatus.FAILED)])
		const wrapper = mountManager()
		await nextTick()
		expect(wrapper.findAll('li')).toHaveLength(1)
		expect(statuses(wrapper)).toEqual(['Failed'])
		expect(wrapper.get('li').text()).toContain('0 of 1')
		expect(title(wrapper)).toBe('Some uploads failed')
	})

	it('shows a failed batch root as an additional row', async () => {
		uploader.queue = batch([file('/one', UploadStatus.FINISHED, 100)], UploadStatus.FAILED)
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		// the failure is listed first, so it is not hidden behind many successful files
		expect(statuses(wrapper)).toEqual(['Failed', 'Completed'])
		expect(wrapper.findAll('li')[0]!.text()).toContain('Upload preparation')
	})

	it('shows cancelled transfers until the batch is done, then clears them', async () => {
		const controller = new AbortController()
		const other = file('/other', UploadStatus.UPLOADING, 10)
		uploader.queue = [{ ...file('/cancel'), signal: controller.signal } as IUpload, other]
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		controller.abort()
		await emit('uploadProgress')
		expect(statuses(wrapper)).toEqual(['Cancelled', 'Uploading'])
		Object.assign(other, { status: UploadStatus.FINISHED, uploadedBytes: 100 })
		await wrapper.setProps({ uploading: false })
		uploader.queue = []
		await emit('reset')
		expect(wrapper.find('button').exists()).toBe(false)
	})

	it('limits rendered rows for 500 files and can show more', async () => {
		uploader.queue = batch(Array.from({ length: 500 }, (_, index) => file(`/file-${index}`)))
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		expect(wrapper.findAll('li')).toHaveLength(50)
		expect(title(wrapper)).toBe('Uploading 500 items')
		await button(wrapper, 'Show more')!.trigger('click')
		expect(wrapper.findAll('li')).toHaveLength(100)
	})

	it('includes files still preparing with unknown byte counts', async () => {
		uploader.queue = [{ ...file('/preparing', UploadStatus.INITIALIZED), totalBytes: -1 } as IUpload]
		const wrapper = mountManager()
		await nextTick()
		expect(statuses(wrapper)).toEqual(['Preparing'])
		expect(wrapper.text()).not.toContain('NaN')
	})

	it('cancels all uploads while uploading', async () => {
		uploader.queue = batch([file('/one', UploadStatus.UPLOADING, 10)])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		expect(wrapper.text()).toContain('in 20 seconds')
		expect(button(wrapper, 'Clear all')).toBeUndefined()
		await button(wrapper, 'Cancel')!.trigger('click')
		expect(wrapper.emitted('cancel')).toHaveLength(1)
	})

	it('cannot cancel uploads that are only assembled', async () => {
		uploader.queue = batch([file('/one', UploadStatus.ASSEMBLING, 100)])
		const wrapper = mountManager({ uploading: true, cancelable: false })
		await nextTick()
		expect(button(wrapper, 'Cancel')).toBeUndefined()
		expect(button(wrapper, 'Clear all')).toBeUndefined()
	})

	it('combines the states of very large folders', async () => {
		const files = Array.from({ length: 200_000 }, (_, index) => file(`/dest/folder/${index}`))
		uploader.queue = batch([folder('/dest/folder', files)])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		expect(statuses(wrapper)).toEqual(['Waiting for upload'])
	})

	it('shows that uploads are paused instead of the remaining time', async () => {
		uploader.queue = batch([file('/one')])
		const wrapper = mountManager({ uploading: true, paused: true })
		await nextTick()
		expect(wrapper.text()).not.toContain('in 20 seconds')
		expect(title(wrapper)).toBe('Uploading 1 item')
	})

	it('handles empty files and clears retained terminal results', async () => {
		uploader.queue = batch([{ ...file('/empty', UploadStatus.FINISHED), totalBytes: 0 } as IUpload])
		const wrapper = mountManager({ uploading: true })
		await nextTick()
		await toggle(wrapper, true)
		await wrapper.setProps({ uploading: false })
		expect(title(wrapper)).toBe('1 item uploaded')
		expect(button(wrapper, 'Cancel')).toBeUndefined()
		await button(wrapper, 'Clear all')!.trigger('click')
		expect(wrapper.findAll('li')).toHaveLength(0)
		expect(wrapper.find('button').exists()).toBe(false)
	})

	it('describes the popover for assistive technology', async () => {
		uploader.queue = [file('/one')]
		const wrapper = mountManager()
		await nextTick()
		expect(wrapper.get('[role="dialog"]').attributes('aria-label')).toBe('Upload manager')
		// a library component must not change the heading outline of the page
		expect(wrapper.find('h1, h2, h3, h4, h5, h6').exists()).toBe(false)
		expect(wrapper.get('button[aria-label="Upload manager"]').isVisible()).toBe(true)
	})

	it('cleans up every registered event listener', async () => {
		const add = vi.spyOn(uploader, 'addEventListener')
		const remove = vi.spyOn(uploader, 'removeEventListener')
		const wrapper = mountManager()
		await nextTick()
		wrapper.unmount()
		for (const [event, listener] of add.mock.calls) {
			expect(remove).toHaveBeenCalledWith(event, listener)
		}
	})

	it('shows file type icons and local previews of picked images', async () => {
		const createObjectURL = vi.fn(() => 'blob:preview')
		const revokeObjectURL = vi.fn()
		vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }))
		const photo = file('/dest/photo.jpg')
		uploadFiles.set(photo, new File(['image'], 'photo.jpg', { type: 'image/jpeg' }))
		uploader.queue = batch([photo, file('/dest/report.pdf')])
		const wrapper = mountManager({ uploading: true })
		await nextTick()

		const rows = wrapper.findAll('li')
		expect(rows[0]!.get('img').attributes('src')).toBe('blob:preview')
		expect(rows[1]!.find('img').exists()).toBe(false)
		expect(rows[1]!.get('path').attributes('d')).toBe(mdiFilePdfBox)

		wrapper.unmount()
		expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview')
		vi.unstubAllGlobals()
	})

	it('retries a failed upload of a picked file in the same row', async () => {
		const failed = file('/dest/sub/photo.jpg', UploadStatus.FAILED)
		const picked = new File(['image'], 'photo.jpg')
		uploadFiles.set(failed, picked)
		uploader.queue = [failed]
		const retried = file('/dest/sub/photo.jpg', UploadStatus.UPLOADING, 10)
		const upload = vi.fn(() => {
			uploader.queue.push(retried)
			uploader.dispatchEvent(new CustomEvent('uploadStarted', { detail: retried }))
			return new Promise<IUpload>(() => {})
		})
		Object.assign(uploader, { upload })
		const wrapper = mountManager()
		await nextTick()
		expect(wrapper.text()).toContain('Upload failed.')
		expect(wrapper.text()).not.toContain('Select this file again')

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(upload).toHaveBeenCalledWith('photo.jpg', picked, { root: '/dest/sub' })
		expect(statuses(wrapper)).toEqual(['Uploading'])
		expect(wrapper.text()).not.toContain('Upload failed')
		expect(button(wrapper, 'Retry')).toBeUndefined()
	})

	it('retries only the failed files of a folder whose files are known', async () => {
		const known = started('/dest/folder/a.txt', UploadStatus.FAILED)
		uploadFiles.set(known, new File(['a'], 'a.txt'))
		const unknown = started('/dest/folder/b.txt', UploadStatus.FAILED)
		const upload = vi.fn(() => new Promise<IUpload>(() => {}))
		Object.assign(uploader, { upload })
		uploader.queue = batch([folder('/dest/folder', [known, unknown, file('/dest/folder/c.txt', UploadStatus.FINISHED, 100)])], UploadStatus.FAILED)
		const wrapper = mountManager()
		await nextTick()

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(upload).toHaveBeenCalledOnce()
		expect(upload).toHaveBeenCalledWith('a.txt', expect.any(File), { root: '/dest/folder' })
	})

	it('also retries the files a failure in their folder cancelled, but not the skipped ones', async () => {
		const failed = started('/dest/folder/a.txt', UploadStatus.FAILED)
		const stopped = started('/dest/folder/b.txt', UploadStatus.CANCELLED)
		// conflict resolution cancels skipped files before any file of the folder starts
		const skipped = file('/dest/folder/c.txt', UploadStatus.CANCELLED)
		for (const upload of [failed, stopped, skipped]) {
			uploadFiles.set(upload, new File(['content'], upload.source))
		}
		const directory = { ...folder('/dest/folder', [failed, stopped, skipped], UploadStatus.FAILED), startTime: 1 } as IUpload
		const upload = vi.fn((name: string) => {
			const retried = file(`/dest/folder/${name}`, UploadStatus.FINISHED, 100)
			uploader.queue.push(retried)
			uploader.dispatchEvent(new CustomEvent('uploadStarted', { detail: retried }))
			return new Promise<IUpload>(() => {})
		})
		Object.assign(uploader, { upload })
		uploader.queue = batch([directory], UploadStatus.FAILED)
		const wrapper = mountManager()
		await nextTick()
		expect(wrapper.findAll('li')).toHaveLength(1)
		expect(wrapper.get('li').text()).toContain('0 of 3')
		await toggle(wrapper, true)

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(upload.mock.calls.map(([name]) => name)).toEqual(['a.txt', 'b.txt'])
		expect(wrapper.get('li').text()).toContain('2 of 3')
		expect(statuses(wrapper)).toEqual(['Cancelled'])
	})

	it('shows the files a failure in another file cancelled as failed', async () => {
		uploader.queue = batch([
			started('/dest/one', UploadStatus.FAILED),
			started('/dest/two', UploadStatus.CANCELLED),
		], UploadStatus.FAILED)
		const wrapper = mountManager()
		await nextTick()
		// the batch failed because of its file, so it has no row of its own
		expect(wrapper.findAll('li').map((row) => row.get('[title]').text())).toEqual(['one', 'two'])
		expect(statuses(wrapper)).toEqual(['Failed', 'Failed'])
	})

	it('resolves conflicts before retrying', async () => {
		const failed = file('/dest/sub/a.txt', UploadStatus.FAILED)
		uploadFiles.set(failed, new File(['a'], 'a.txt'))
		const upload = vi.fn(() => new Promise<IUpload>(() => {}))
		Object.assign(uploader, { upload })
		const resolveConflicts = vi.fn(async () => ({ 'a.txt': 'a (1).txt' }))
		uploader.queue = [failed]
		const wrapper = mountManager({ resolveConflicts })
		await nextTick()

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(resolveConflicts).toHaveBeenCalledWith(['a.txt'], 'sub')
		expect(upload).toHaveBeenCalledWith('a (1).txt', expect.any(File), { root: '/dest/sub' })
	})

	it('resolves conflicts once for all retried files of a folder', async () => {
		const first = started('/dest/folder/a.txt', UploadStatus.FAILED)
		const second = started('/dest/folder/b.txt', UploadStatus.FAILED)
		uploadFiles.set(first, new File(['a'], 'a.txt'))
		uploadFiles.set(second, new File(['b'], 'b.txt'))
		Object.assign(uploader, { upload: vi.fn(() => new Promise<IUpload>(() => {})) })
		const resolveConflicts = vi.fn(keepNames)
		uploader.queue = batch([folder('/dest/folder', [first, second])], UploadStatus.FAILED)
		const wrapper = mountManager({ resolveConflicts })
		await nextTick()

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(resolveConflicts).toHaveBeenCalledOnce()
		expect(resolveConflicts).toHaveBeenCalledWith(expect.arrayContaining(['a.txt', 'b.txt']), 'folder')
	})

	it('does not retry if resolving conflicts was aborted', async () => {
		const failed = file('/dest/a.txt', UploadStatus.FAILED)
		uploadFiles.set(failed, new File(['a'], 'a.txt'))
		const upload = vi.fn(() => new Promise<IUpload>(() => {}))
		Object.assign(uploader, { upload })
		uploader.queue = [failed]
		const wrapper = mountManager({ resolveConflicts: async () => false })
		await nextTick()

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(upload).not.toHaveBeenCalled()
		expect(button(wrapper, 'Retry')).toBeDefined()
	})

	it('does not retry if resolving conflicts failed', async () => {
		const failed = file('/dest/a.txt', UploadStatus.FAILED)
		uploadFiles.set(failed, new File(['a'], 'a.txt'))
		const upload = vi.fn(() => new Promise<IUpload>(() => {}))
		Object.assign(uploader, { upload })
		uploader.queue = [failed]
		const wrapper = mountManager({ resolveConflicts: async () => {
			throw new Error('No connection')
		} })
		await nextTick()

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(upload).not.toHaveBeenCalled()
		expect(button(wrapper, 'Retry')).toBeDefined()
	})

	it('offers no retry outside the destination, where conflicts cannot be resolved', async () => {
		const failed = file('/elsewhere/a.txt', UploadStatus.FAILED)
		uploadFiles.set(failed, new File(['a'], 'a.txt'))
		uploader.queue = [failed]
		const wrapper = mountManager()
		await nextTick()
		expect(button(wrapper, 'Retry')).toBeUndefined()
	})

	it('keeps backslashes in file names', async () => {
		const failed = file('/dest/a\\b.txt', UploadStatus.FAILED)
		uploadFiles.set(failed, new File(['a'], 'a\\b.txt'))
		const upload = vi.fn(() => new Promise<IUpload>(() => {}))
		Object.assign(uploader, { upload })
		uploader.queue = [failed]
		const wrapper = mountManager()
		await nextTick()
		expect(wrapper.get('li').text()).toContain('a\\b.txt')

		await button(wrapper, 'Retry')!.trigger('click')
		await flushPromises()

		expect(upload).toHaveBeenCalledWith('a\\b.txt', expect.any(File), { root: '/dest' })
	})

	it('offers no retry if the file of a failed upload is unknown', async () => {
		uploader.queue = [file('/dest/other.txt', UploadStatus.FAILED)]
		const wrapper = mountManager()
		await nextTick()
		expect(button(wrapper, 'Retry')).toBeUndefined()
		expect(wrapper.text()).toContain('Upload failed. Select this file again to retry.')
	})
})
