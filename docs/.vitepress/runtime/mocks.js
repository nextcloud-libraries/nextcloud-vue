/*!
 * SPDX-FileCopyrightText: 2019 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import axios from '@nextcloud/axios'
import { mockWebDav } from './webdav.mock.js'

const USER_GROUPS = [
	{ id: 'admin', displayname: 'The administrators' },
	{ id: 'accounting', displayname: 'Accounting team' },
	{ id: 'developer', displayname: 'Engineering team' },
	{ id: 'support', displayname: 'Support crew' },
	{ id: 'users', displayname: 'users' },
]

/** Icons of the server, all icons are served as single icon files by `lib/icons.ts` */
const ICONS_STATE = {
	iconUrl: '/core/img/icons/{name}.svg',
	spriteUrl: '/core/img/icons.svg',
	spriteIcons: [],
}

/**
 * Mock a resolved link reference
 *
 * @param {string} reference - The link
 */
function mockReference(reference) {
	return {
		richObjectType: 'open-graph',
		openGraphObject: {
			id: reference,
			name: 'Name for the resolved reference',
			description: 'Description for the resolved reference',
			thumb: '/favicon-touch.png',
			link: reference,
		},
		accessible: true,
	}
}

/**
 * Get the mocked OCS data of a request, as there is no Nextcloud server behind the documentation
 *
 * @param {string} url The URL of the request
 * @param {object} config The Axios request config
 * @return {object|null} The data of the OCS response, or null if the request is not mocked
 */
function mockData(url, config) {
	let data = null

	// Mock resolved link references for NcRichText, of a single link or of all links of a text
	const resolveReference = url.match(/references\/resolve(Public)?\?/)
	if (resolveReference) {
		const reference = new URL(url).searchParams.get('reference')
		data = { references: { [reference]: mockReference(reference) } }
	}
	const extractReferences = url.match(/references\/extract(Public)?(\?|$)/)
	if (extractReferences) {
		const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data
		const links = (payload?.text ?? '').match(/https?:\/\/[^\s<>"')\]]+/g) ?? []
		data = { references: Object.fromEntries(links.slice(0, payload?.limit ?? links.length).map((link) => [link, mockReference(link)])) }
	}

	// Mock requesting groups
	const requestGroups = url.match(/cloud\/groups\/details\?search=([^&]*)&limit=\d+$/)
	if (requestGroups) {
		data = { groups: USER_GROUPS.filter((e) => !requestGroups[1] || e.displayname.startsWith(requestGroups[1]) || e.id.startsWith(requestGroups[1])) }
	}

	const requestPasswordPolicy = url.match(/apps\/password_policy\/api\/v1\/validate/)
	if (requestPasswordPolicy) {
		const payload = typeof config.data === 'string' ? JSON.parse(config.data) : config.data

		if (payload.password.length < 12) {
			data = {
				passed: false,
				reason: 'Password needs to be at least 12 characters long',
			}
		} else {
			data = {
				passed: true,
			}
		}
	}

	return data
}

// Answer the mocked requests without sending them, so the mocks work with any server,
// like the dev server which answers unknown requests with its HTML page instead of an error.
axios.interceptors.request.use((config) => {
	const data = mockData(new URL(axios.getUri(config), window.location.href).href, config)
	if (data) {
		config.adapter = async () => ({ data: { ocs: { data } }, status: 200, statusText: 'OK', headers: {}, config, request: {} })
	}
	return config
})

// Fake the WebDAV endpoints used for uploading files
mockWebDav()

window.NextcloudVueDocs = {
	tags: '<?xml version="1.0"?><d:multistatus xmlns:d="DAV:" xmlns:s="http://sabredav.org/ns" xmlns:oc="http://owncloud.org/ns" xmlns:nc="http://nextcloud.org/ns"><d:response><d:href>/remote.php/dav/systemtags/</d:href><d:propstat><d:prop><oc:id/><oc:display-name/><oc:user-visible/><oc:user-assignable/><oc:can-assign/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/7</d:href><d:propstat><d:prop><oc:id>7</oc:id><oc:display-name>tag1</oc:display-name><oc:user-visible>true</oc:user-visible><oc:user-assignable>true</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/2</d:href><d:propstat><d:prop><oc:id>2</oc:id><oc:display-name>tag2</oc:display-name><oc:user-visible>false</oc:user-visible><oc:user-assignable>true</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/3</d:href><d:propstat><d:prop><oc:id>3</oc:id><oc:display-name>tag3</oc:display-name><oc:user-visible>true</oc:user-visible><oc:user-assignable>true</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/4</d:href><d:propstat><d:prop><oc:id>4</oc:id><oc:display-name>important</oc:display-name><oc:user-visible>true</oc:user-visible><oc:user-assignable>true</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/1</d:href><d:propstat><d:prop><oc:id>1</oc:id><oc:display-name>secret</oc:display-name><oc:user-visible>true</oc:user-visible><oc:user-assignable>false</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/5</d:href><d:propstat><d:prop><oc:id>5</oc:id><oc:display-name>test</oc:display-name><oc:user-visible>true</oc:user-visible><oc:user-assignable>false</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response><d:response><d:href>/remote.php/dav/systemtags/6</d:href><d:propstat><d:prop><oc:id>6</oc:id><oc:display-name>test2</oc:display-name><oc:user-visible>false</oc:user-visible><oc:user-assignable>false</oc:user-assignable><oc:can-assign>true</oc:can-assign></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat></d:response></d:multistatus>',
}

/**
 * Add the elements the server would render to the body, unless they already exist (like within the REPL).
 */
export function addServerElements() {
	// Add #skip-actions container
	if (!document.getElementById('skip-actions')) {
		document.body.insertAdjacentHTML('afterbegin', '<div id="skip-actions"></div>')
	}

	// Add some initial state
	if (!document.getElementById('initial-state-container')) {
		document.body.insertAdjacentHTML('beforeend', serverElementsHtml())
	}
}

/**
 * HTML of the initial state the server would render
 */
export function serverElementsHtml() {
	const toInitialStateValue = (value) => btoa(JSON.stringify(value))
	return `
		<div id="initial-state-container" style="display: none;">
			<input type="hidden" id="initial-state-core-active-app" value="${toInitialStateValue('nextcloud-vue')}" />
			<input type="hidden" id="initial-state-core-apps" value="${toInitialStateValue([{ id: 'nextcloud-vue', name: 'Nextcloud Vue' }])}" />
			<input type="hidden" id="initial-state-core-icons" value="${toInitialStateValue(ICONS_STATE)}" />
		</div>`
}

addServerElements()
