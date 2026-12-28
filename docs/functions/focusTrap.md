<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

# focusTrap

```js static
import { getTrapStack } from '@nextcloud/vue/functions/focusTrap'
```

## Definitions

```ts static
/**
 * Get the focus trap stack that all components on the page share, also those of other apps.
 * While a focus trap with this stack is active, the trap that was active before it, like the one of an open modal, is paused.
 *
 * @return {FocusTrap[]}
 */
declare function getTrapStack(): FocusTrap[]
```

## Usage

Components like `NcModal` and `NcPopover` manage their focus trap themselves.
If you create your own trap with [focus-trap](https://github.com/focus-trap/focus-trap), pass the shared stack as `trapStack`.
Without it, your trap and the trap of an open modal both try to keep the focus.

```js static
import { createFocusTrap } from 'focus-trap'
import { getTrapStack } from '@nextcloud/vue/functions/focusTrap'

const focusTrap = createFocusTrap(element, {
	trapStack: getTrapStack(),
})
focusTrap.activate()
```
