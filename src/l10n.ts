/*!
 * SPDX-FileCopyrightText: 2020 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { loadGettext } from '@nextcloud/l10n/gettext'
import { loaders } from './l10n/index.mjs'

const gt = await loadGettext(loaders)

export const n = gt.ngettext.bind(gt)
export const t = gt.gettext.bind(gt)
