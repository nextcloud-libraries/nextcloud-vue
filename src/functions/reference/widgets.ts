/**
 * SPDX-FileCopyrightText: 2023 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { logger } from '../../utils/logger.ts'

/** Reference interface (copied from OpenAPI core) */
export interface ReferenceWidgetObject {
	richObjectType: string
	richObject: {
		[key: string]: Record<string, unknown> | null
	}
	openGraphObject: {
		id: string
		name: string
		description: string | null
		thumb: string | null
		link: string
	}
	accessible: boolean
}

export interface ReferenceWidgetRenderProperties extends ReferenceWidgetObject {
	interactive: boolean
}

type ReferenceWidgetRenderCallback = (el: HTMLElement, properties: ReferenceWidgetRenderProperties) => void
type ReferenceWidgetDestroyCallback = (el: HTMLElement) => void

/**
 * Whether a widget has an interactive view, either always or for the place a
 * given widget is rendered in. The element is the widget's root, which is in
 * the document, or null before the widget is mounted.
 */
export type ReferenceWidgetInteractiveView = boolean | ((el: HTMLElement | null) => boolean)

export interface ReferenceWidgetProps {
	id: string
	hasInteractiveView: ReferenceWidgetInteractiveView
	fullWidth: boolean
	isResizable: boolean
	callback: ReferenceWidgetRenderCallback
	onDestroy: ReferenceWidgetDestroyCallback
}

window._vue_richtext_widgets ??= {}
window._registerWidget ??= (id: string, callback: ReferenceWidgetRenderCallback, onDestroy: ReferenceWidgetDestroyCallback, props: Partial<ReferenceWidgetProps>) => {
	registerWidget(id, callback, onDestroy, props)
}

/**
 * Register a new reference widget
 *
 * @param id - Id tof the widget
 * @param callback - Render callback, returns a promise that settles once the widget is rendered if it is rendered asynchronously
 * @param onDestroy - Cleanup callback
 * @param props - Widget props (all optional)
 * @param props.hasInteractiveView - Whether the widget exposes an interactive view (default: true).
 *        A callback is asked for every widget, so that a widget that cannot be interactive
 *        everywhere - inside itself, or on a page that already shows it - can say so.
 * @param props.fullWidth - Whether the widget renders at full container width (default: false)
 * @param props.isResizable - Whether the user can drag-resize the widget height (default: false).
 *   The root element of the widget then grows and shrinks with the resized height. Its `min-height` is the smallest height
 *   the user can resize it to, its own `height` and `max-height` only apply until the user resizes it.
 */
export function registerWidget(
	id: string,
	callback: ReferenceWidgetRenderCallback,
	onDestroy: ReferenceWidgetDestroyCallback = () => {},
	props?: Partial<ReferenceWidgetProps>,
) {
	const propsWithDefaults = {
		hasInteractiveView: true,
		fullWidth: false,
		isResizable: false,
		...props,
	}

	if (window._vue_richtext_widgets[id]) {
		logger.error(`[ReferencePicker]: Widget for id ${id} already registered`)
		return
	}

	window._vue_richtext_widgets[id] = {
		id,
		callback,
		onDestroy,
		...propsWithDefaults,
	}
}

/**
 * Render a reference widget to a given HTML element.
 *
 * @param el - The element to render widget to
 * @param options - render options
 * @return The result of the render callback, a promise if the widget is rendered asynchronously
 */
export function renderWidget(el: HTMLElement, options: ReferenceWidgetRenderProperties): unknown {
	const { richObjectType, richObject, accessible, interactive } = options
	if (richObjectType === 'open-graph') {
		return
	}

	if (!window._vue_richtext_widgets[richObjectType]) {
		logger.error('Widget for rich object type ' + richObjectType + ' not registered')
		return
	}

	return window._vue_richtext_widgets[richObjectType].callback(el, { richObjectType, richObject, accessible, interactive })
}

/**
 * Call the cleanup callback of the reference widget for given object type.
 *
 * @param richObjectType - The object type
 * @param el - The element
 */
export function destroyWidget(richObjectType: string, el: HTMLElement) {
	if (richObjectType === 'open-graph') {
		return
	}

	if (!window._vue_richtext_widgets[richObjectType]) {
		return
	}

	window._vue_richtext_widgets[richObjectType].onDestroy(el)
}

/**
 * Check if a widget with the give id is registered.
 *
 * @param id - Id of the widget
 */
export function isWidgetRegistered(id: string): boolean {
	return !!window._vue_richtext_widgets[id]
}

/**
 * Check if the given widget has an interactive view.
 *
 * @param id - Id of the widget
 * @param el - Root element of the widget, for a widget that decides per element
 */
export function hasInteractiveView(id: string, el: HTMLElement | null = null): boolean {
	const value = window._vue_richtext_widgets[id]?.hasInteractiveView

	return typeof value === 'function' ? !!value(el) : !!value
}

/**
 * Check if the widget supports full width.
 *
 * @param id - Id of the widget
 */
export function hasFullWidth(id: string): boolean {
	return !!window._vue_richtext_widgets[id]?.fullWidth
}

/**
 * Check if the widget is resizable.
 *
 * @param id - Id of the widget
 */
export function isResizable(id: string): boolean {
	return !!window._vue_richtext_widgets[id]?.isResizable
}
