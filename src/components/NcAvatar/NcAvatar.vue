<!--
  - SPDX-FileCopyrightText: 2018 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<docs>

### Basic user avatar

```vue
	<NcAvatar user="willywonka" display-name="Willy Wonka" />
```

### Avatar with image

```vue
	<NcAvatar url="favicon-touch.png" />
```

### Avatar with material design icon

```
<template>
	<NcAvatar>
		<template #icon>
			<IconAccountMultipleOutline :size="20" />
		</template>
	</NcAvatar>
</template>
<script>
import IconAccountMultipleOutline from 'vue-material-design-icons/AccountMultipleOutline.vue'

export default {
	components: {
		IconAccountMultipleOutline,
	},
}
</script>
```

### Avatar with preloaded status
```
<template>
	<div>
		<NcAvatar user="janedoe"
			display-name="Jane Doe"
			:preloaded-user-status="status.online">
		</NcAvatar>
		<NcAvatar user="janedoe"
			display-name="Jane Doe"
			:preloaded-user-status="status.away">
		</NcAvatar>
		<NcAvatar user="janedoe"
			display-name="Jane Doe"
			:preloaded-user-status="status.dnd">
		</NcAvatar>
		<NcAvatar user="janedoe"
			display-name="Jane Doe"
			:preloaded-user-status="status.custom">
		</NcAvatar>
	</div>
</template>

<script>
export default {
	data() {
		return {
			status: {
				online: {
					icon: '',
					status: 'online',
					message: 'Available',
				},
				away: {
					icon: '',
					status: 'away',
					message: 'Away',
				},
				dnd: {
					icon: '',
					status: 'dnd',
					message: 'Busy',
				},
				custom: {
					icon: '📆',
					status: 'online',
					message: 'In a meeting',
				}
			},
		}
	},
}
</script>
```

### Avatar for non-users

```vue
	<NcAvatar display-name="Robbie Hyeon-Jeong" :is-no-user="true" />
```

### Avatar on complex background

```
<template>
	<div class="avatar-background">
		<NcAvatar class="avatar" :is-no-user="true" display-name="Cecilia Rohese" />
	</div>
</template>
<style scoped>
.avatar-background {
	width: 80px;
	height: 60px;
	background: linear-gradient(to bottom, #0057b8 0%, #0057b8 49.99%, #ffd700 50%, #ffd700 100%);
}

.avatar {
	margin: 15px 25px;
}
</style>
```

### Avatar size

```vue
<template>
	<div>
		<div v-for="size in [15, 24, 34, 44, 180]">
			<span>
				{{ size }}px
			</span>
			<NcAvatar user="alice-smith"
				display-name="Alice Smith"
				:size="size"
				:preloaded-user-status="status.online" />
			<NcAvatar user="bob-doe"
				display-name="Bob Doe"
				:size="size"
				:preloaded-user-status="status.meeting" />
		</div>
		<div>
			<div>
				Custom: {{ customSize }}px
			</div>
			<NcAvatar user="alice-smith"
				display-name="Alice Smith"
				:size="customSize"
				:preloaded-user-status="status.online" />
			<NcAvatar user="bob-doe"
				display-name="Bob Doe"
				:size="customSize"
				:preloaded-user-status="status.meeting" />
		</div>
		<div>
			<input type="range" v-model="customSize" :min="15" :max="180" step="1" />
		</div>
	</div>
</template>

<script>
import AccountMultiple from 'vue-material-design-icons/AccountMultiple.vue'

export default {
	components: {
		AccountMultiple,
	},

	data() {
		return {
			customSize: 20,
			status: {
				online: {
					icon: '',
					status: 'online',
					message: 'Available',
				},
				meeting: {
					icon: '📆',
					status: 'online',
					message: 'In a meeting',
				},
			},
		}
	},
}
</script>
```

</docs>

<template>
	<span
		v-click-outside="closeMenu"
		:title="tooltip"
		:class="{
			'avatardiv--unknown': userDoesNotExist,
			'avatardiv--with-menu': hasMenu,
			'avatardiv--with-legacy-menu': hasMenu && isLegacy35,
			'avatardiv--with-menu-loading': contactsMenuLoading,
		}"
		:style="avatarStyle"
		class="avatardiv popovermenu-wrapper">
		<!-- @slot Icon slot -->
		<slot name="icon">
			<!-- Avatar icon or image -->
			<span v-if="iconClass" :class="iconClass" class="avatar-class-icon" />
			<img
				v-else-if="isAvatarLoaded && !userDoesNotExist"
				:src="avatarUrlLoaded"
				:srcset="avatarSrcSetLoaded"
				alt="">
		</slot>

		<!-- Legacy contacts menu (Nextcloud 32–34) -->
		<template v-if="isLegacy35 && hasMenu">
			<!-- We show a button if the menu is not loaded yet. -->
			<NcButton
				v-if="menu.length === 0"
				:aria-label="avatarAriaLabel"
				class="action-item action-item__menutoggle"
				variant="tertiary-no-background"
				@click="toggleMenu">
				<template #icon>
					<NcLoadingIcon v-if="contactsMenuLoading" />
					<IconDotsHorizontal v-else :size="20" />
				</template>
			</NcButton>
			<NcActions
				v-else
				:aria-label="avatarAriaLabel"
				:container="menuContainer"
				force-menu
				manual-open
				:open.sync="contactsMenuOpenState"
				variant="tertiary-no-background"
				@click="toggleMenu">
				<component
					:is="item.ncActionComponent"
					v-for="(item, key) in menu"
					:key="key"
					v-bind="item.ncActionComponentProps"
					v-on="item.ncActionComponentHandlers">
					<template v-if="item.iconSvg" #icon>
						<NcIconSvgWrapper :svg="item.iconSvg" />
					</template>
					{{ item.text }}
				</component>
				<template v-if="contactsMenuLoading" #icon>
					<NcLoadingIcon />
				</template>
			</NcActions>
		</template>

		<!-- Profile hover card (Nextcloud 35+) -->
		<NcPopover
			v-else-if="hasMenu"
			:shown.sync="contactsMenuOpenState"
			class="avatar-profile-popover"
			:container="menuContainer"
			:delay="{ show: 400, hide: 0 }"
			:popper-triggers="['hover']"
			:triggers="['hover', 'focus', 'click']"
			no-focus-trap
			popup-role="dialog">
			<template #trigger="{ attrs }">
				<span
					class="avatar-profile-popover__trigger"
					v-bind="attrs"
					role="button"
					tabindex="0"
					:aria-label="avatarAriaLabel" />
			</template>
			<NcProfileHoverCard
				:user="user"
				:display-name="hoverCardDisplayName"
				:open="contactsMenuOpenState"
				:actions="hoverCardActions"
				:actions-loading="contactsMenuLoading"
				:preloaded-user-status="hoverCardPreloadedUserStatus" />
		</NcPopover>

		<!-- Avatar status -->
		<span v-if="showUserStatusIconOnAvatar" class="avatardiv__user-status avatardiv__user-status--icon">
			{{ userStatus.icon }}
		</span>
		<NcUserStatusIcon
			v-else-if="canDisplayUserStatus"
			class="avatardiv__user-status"
			:status="userStatus.status"
			:aria-hidden="String(hasMenu)" />

		<!-- Show the letter if no avatar nor icon class -->
		<span
			v-if="showInitials"
			:style="initialsWrapperStyle"
			class="avatardiv__initials-wrapper">
			<span :style="initialsStyle" class="avatardiv__initials">
				{{ initials }}
			</span>
		</span>
	</span>
</template>

<script>
import { getCurrentUser } from '@nextcloud/auth'
import axios from '@nextcloud/axios'
import { getBuilder } from '@nextcloud/browser-storage'
import { subscribe, unsubscribe } from '@nextcloud/event-bus'
import { generateUrl } from '@nextcloud/router'
import { vOnClickOutside as ClickOutside } from '@vueuse/components'
import debounce from 'debounce'
import { defineAsyncComponent } from 'vue'
import IconDotsHorizontal from 'vue-material-design-icons/DotsHorizontal.vue'
import { getRoute } from '../../components/NcRichText/autolink.js'
import { useIsDarkTheme } from '../../composables/useIsDarkTheme/index.ts'
import { getEnabledContactsMenuActions } from '../../functions/contactsMenu/index.ts'
import usernameToColor from '../../functions/usernameToColor/index.js'
import { t } from '../../l10n.js'
import { userStatus } from '../../mixins/index.js'
import { getAvatarUrl } from '../../utils/getAvatarUrl.ts'
import { isLegacy35 } from '../../utils/legacy.ts'
import { logger } from '../../utils/logger.ts'
import { getUserStatusText } from '../../utils/UserStatus.ts'
import NcActionButton from '../NcActionButton/index.js'
import NcActionLink from '../NcActionLink/index.js'
import NcActionRouter from '../NcActionRouter/index.js'
import NcActions from '../NcActions/index.js'
import NcActionText from '../NcActionText/index.js'
import NcButton from '../NcButton/index.js'
import NcIconSvgWrapper from '../NcIconSvgWrapper/index.js'
import NcLoadingIcon from '../NcLoadingIcon/index.js'
import NcPopover from '../NcPopover/index.js'
import NcUserStatusIcon from '../NcUserStatusIcon/index.js'

const browserStorage = getBuilder('nextcloud').persist().build()

/**
 * How far to stretch the 64px avatar before switching to the 512px one.
 *
 * Only those two sizes exist: AvatarController clamps everything else. Without
 * a tolerance, any display above 1x jumps straight to the 512px file, which is
 * a few hundred KB for an uploaded photo.
 */
const SMALL_VARIANT_UPSCALE = 1.5

/**
 * Round a density to keep 4.3636... out of the markup.
 *
 * @param {number} value the density
 * @return {number} the rounded density
 */
function density(value) {
	return Number(value.toFixed(3))
}

/**
 * @param {string} userId The id of the user
 */
function getUserHasAvatar(userId) {
	const flag = browserStorage.getItem('user-has-avatar.' + userId)
	if (typeof flag === 'string') {
		return Boolean(flag)
	}
	return null
}

/**
 * @param {string} userId The id of the user
 * @param {boolean} flag Has the user an avatar
 */
function setUserHasAvatar(userId, flag) {
	if (userId) {
		browserStorage.setItem('user-has-avatar.' + userId, flag)
	}
}

export default {
	name: 'NcAvatar',

	directives: {
		ClickOutside,
	},

	components: {
		IconDotsHorizontal,
		NcActions,
		NcButton,
		NcIconSvgWrapper,
		NcLoadingIcon,
		NcPopover,
		NcProfileHoverCard: defineAsyncComponent(() => import('../NcProfileHoverCard/NcProfileHoverCard.vue')),
		NcUserStatusIcon,
	},

	mixins: [userStatus],
	props: {
		/**
		 * Set a custom url to the avatar image
		 * either the url, user or displayName property must be defined
		 */
		url: {
			type: String,
			default: undefined,
		},

		/**
		 * Set a css icon-class for an icon to be used instead of the avatar.
		 */
		iconClass: {
			type: String,
			default: undefined,
		},

		/**
		 * Set the user id to fetch the avatar
		 * either the url, user or displayName property must be defined
		 */
		user: {
			type: String,
			default: undefined,
		},

		/**
		 * Do not show the user status on the avatar.
		 */
		hideStatus: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether or not to display the user-status.
		 *
		 * @deprecated - Use `hideStatus` instead. Will be removed with v9.
		 */
		showUserStatus: {
			type: Boolean,
			// eslint-disable-next-line vue/no-boolean-default
			default: true,
		},

		/**
		 * Show the verbose user status (e.g. "online" / "away") instead of just the status icon.
		 */
		verboseStatus: {
			type: Boolean,
			default: false,
		},

		/**
		 * Whether or not to the status-icon should be used instead of online/away
		 *
		 * @deprecated - Use `verboseStatus` instead. Will be removed with v9.
		 */
		showUserStatusCompact: {
			type: Boolean,
			// eslint-disable-next-line vue/no-boolean-default
			default: true,
		},

		/**
		 * When the user status was preloaded via another source it can be handed in with this property to save the request.
		 * If this property is not set the status will be fetched automatically.
		 * If a preloaded no-status is available provide this object with properties "status", "icon" and "message" set to null.
		 */
		preloadedUserStatus: {
			type: Object,
			default: undefined,
		},

		/**
		 * Is the user a guest user (then we have to user a different endpoint)
		 */
		isGuest: {
			type: Boolean,
			default: false,
		},

		/**
		 * Set a display name that will be rendered as a tooltip
		 * either the url, user or displayName property must be defined
		 * specify just the displayname to generate a placeholder avatar without
		 * trying to fetch the avatar based on the user id
		 */
		displayName: {
			type: String,
			default: undefined,
		},

		/**
		 * Set a size in px for the rendered avatar
		 */
		size: {
			type: Number,
			default: 32,
		},

		/**
		 * Do not automatically generate a placeholder avatars if there is no real avatar is available.
		 */
		noPlaceholder: {
			type: Boolean,
			default: false,
		},

		/**
		 * Placeholder avatars will be automatically generated when this is set to true.
		 *
		 * @deprecated - Use `noPlaceholder` instead. Will be removed in v9.
		 */
		allowPlaceholder: {
			type: Boolean,
			// eslint-disable-next-line vue/no-boolean-default
			default: true,
		},

		/**
		 * Disable the tooltip
		 */
		disableTooltip: {
			type: Boolean,
			default: false,
		},

		/**
		 * Disable the menu
		 */
		disableMenu: {
			type: Boolean,
			default: false,
		},

		/**
		 * Declares a custom tooltip when not null
		 * Fallback will be the displayName
		 *
		 * requires disableTooltip not to be set to true
		 */
		tooltipMessage: {
			type: String,
			default: null,
		},

		/**
		 * Declares username is not a user's name, when true.
		 * Prevents loading user's avatar from server and forces generating colored initials,
		 * i.e. if the user is a group
		 */
		isNoUser: {
			type: Boolean,
			default: false,
		},

		/**
		 * Selector for the popover menu container
		 */
		menuContainer: {
			type: [Boolean, String, Object, Element],
			default: 'body',
		},
	},

	setup() {
		const isDarkTheme = useIsDarkTheme()

		return {
			isDarkTheme,
			isLegacy35,
		}
	},

	data() {
		return {
			avatarUrlLoaded: null,
			avatarSrcSetLoaded: null,
			userDoesNotExist: false,
			isAvatarLoaded: false,
			isMenuLoaded: false,
			contactsMenuLoading: false,
			contactsMenuData: {},
			contactsMenuActions: [],
			contactsMenuOpenState: false,
		}
	},

	computed: {
		avatarAriaLabel() {
			// aria-label is only allowed on interactive elements
			if (!this.hasMenu) {
				return
			}
			if (this.canDisplayUserStatus || this.showUserStatusIconOnAvatar) {
				return t('Avatar of {displayName}, {status}', { displayName: this.displayName ?? this.user, status: getUserStatusText(this.userStatus.status) })
			}
			return t('Avatar of {displayName}', { displayName: this.displayName ?? this.user })
		},

		canDisplayUserStatus() {
			return !this.hideStatus
				&& this.showUserStatus
				&& this.hasStatus
				&& ['online', 'away', 'busy', 'dnd'].includes(this.userStatus.status)
		},

		showUserStatusIconOnAvatar() {
			return !this.hideStatus
				&& this.showUserStatus
				&& !this.verboseStatus
				&& this.showUserStatusCompact
				&& this.hasStatus
				&& this.userStatus.status !== 'dnd'
				&& this.userStatus.icon
		},

		/**
		 * The user identifier, either the display name if set or the user property
		 * If both properties are not set an empty string is returned
		 */
		userIdentifier() {
			if (this.isDisplayNameDefined) {
				return this.displayName
			}
			if (this.isUserDefined) {
				return this.user
			}
			return ''
		},

		isUserDefined() {
			return typeof this.user !== 'undefined'
		},

		isDisplayNameDefined() {
			return typeof this.displayName !== 'undefined'
		},

		isUrlDefined() {
			return typeof this.url !== 'undefined'
		},

		hasMenu() {
			if (this.disableMenu) {
				return false
			}
			if (this.isLegacy35) {
				// Legacy contacts menu: hide for current user / invalid avatars.
				if (this.isMenuLoaded) {
					return this.menu.length > 0
				}
				return !(this.user === getCurrentUser()?.uid || this.userDoesNotExist || this.url)
			}
			// Profile hover card for any real user avatar, including the current user.
			return Boolean(this.user) && !this.isNoUser && !this.url && !this.userDoesNotExist
		},

		/**
		 * True if initials should be shown as the user icon fallback
		 */
		showInitials() {
			return !this.noPlaceholder && this.allowPlaceholder && this.userDoesNotExist && !(this.iconClass || this.$scopedSlots.icon)
		},

		avatarStyle() {
			return {
				'--avatar-size': this.size + 'px',
				lineHeight: this.showInitials ? (this.size + 'px') : 0,
				fontSize: Math.round(this.size * 0.45) + 'px',
			}
		},

		initialsWrapperStyle() {
			const { r, g, b } = usernameToColor(this.userIdentifier)
			return {
				backgroundColor: `rgba(${r}, ${g}, ${b}, 0.1)`,
			}
		},

		initialsStyle() {
			const { r, g, b } = usernameToColor(this.userIdentifier)
			return {
				color: `rgb(${r}, ${g}, ${b})`,
			}
		},

		tooltip() {
			if (this.disableTooltip) {
				return false
			}
			if (this.tooltipMessage) {
				return this.tooltipMessage
			}

			return this.displayName
		},

		/**
		 * Get the (max. two) initials of the user as uppcase string
		 */
		initials() {
			let initials = '?'
			if (this.showInitials) {
				const user = this.userIdentifier.trim()
				if (user === '') {
					return initials
				}

				/**
				 * Filtered user name, without special characters so only letters and numbers are allowed (prevent e.g. '(' as an initial)
				 * \p{L}: Letters of all languages
				 * \p{N}: Numbers of all languages
				 * \s: White space for breaking the string
				 *
				 * @type {string}
				 */
				const filteredChars = user.match(/[\p{L}\p{N}\s]/gu)
				if (!filteredChars) {
					return initials
				}

				const filtered = filteredChars.join('').trim()
				const idx = filtered.lastIndexOf(' ')
				initials = String.fromCodePoint(filtered.codePointAt(0))
				if (idx !== -1) {
					initials = initials.concat(String.fromCodePoint(filtered.codePointAt(idx + 1)))
				}
			}
			return initials.toLocaleUpperCase()
		},

		/**
		 * Contacts menu actions for the hover card.
		 * `null` until actions are loaded so the card can fall back to profile API actions.
		 *
		 * @return {Array|null}
		 */
		hoverCardActions() {
			if (this.isLegacy35 || !this.isMenuLoaded) {
				return null
			}
			return this.menu.length > 0 ? this.menu : null
		},

		/**
		 * Best available display name for the hover card (prop or contacts menu).
		 *
		 * @return {string|undefined}
		 */
		hoverCardDisplayName() {
			return this.displayName || this.contactsMenuData?.fullName || undefined
		},

		/**
		 * Status already known by this avatar so the hover card does not fetch it again.
		 * Omitted while status is still the empty default (fetch in progress).
		 *
		 * @return {object|undefined}
		 */
		hoverCardPreloadedUserStatus() {
			if (this.preloadedUserStatus) {
				return this.userStatus
			}
			if (this.userStatus.status || this.userStatus.icon || this.userStatus.message) {
				return this.userStatus
			}
			return undefined
		},

		menu() {
			if (this.isLegacy35) {
				return this.legacyMenu
			}

			const actions = this.contactsMenuActions.map((item) => {
				const route = getRoute(this.$router, item.hyperlink)
				return {
					id: item.id,
					appId: item.appId,
					text: item.title,
					href: route ? undefined : item.hyperlink,
					to: route || undefined,
					icon: item.icon,
				}
			})

			for (const action of getEnabledContactsMenuActions(this.contactsMenuData)) {
				try {
					actions.push({
						id: action.id,
						text: action.displayName(this.contactsMenuData),
						iconSvg: action.iconSvg(this.contactsMenuData),
						onClick: () => action.callback(this.contactsMenuData),
					})
				} catch (error) {
					logger.error(`Failed to render ContactsMenu action ${action.id}`, {
						error,
						action,
					})
				}
			}

			return actions
		},

		/**
		 * Legacy NcActions menu entries for Nextcloud 32–34.
		 *
		 * @return {Array}
		 */
		legacyMenu() {
			const actions = this.contactsMenuActions.map((item) => {
				const route = getRoute(this.$router, item.hyperlink)
				return {
					ncActionComponent: route ? NcActionRouter : NcActionLink,
					ncActionComponentProps: route
						? {
								to: route,
								icon: item.icon,
							}
						: {
								href: item.hyperlink,
								icon: item.icon,
							},
					text: item.title,
				}
			})

			for (const action of getEnabledContactsMenuActions(this.contactsMenuData)) {
				try {
					actions.push({
						ncActionComponent: NcActionButton,
						ncActionComponentProps: {},
						ncActionComponentHandlers: {
							click: () => action.callback(this.contactsMenuData),
						},
						text: action.displayName(this.contactsMenuData),
						iconSvg: action.iconSvg(this.contactsMenuData),
					})
				} catch (error) {
					logger.error(`Failed to render ContactsMenu action ${action.id}`, {
						error,
						action,
					})
				}
			}

			/**
			 * @param {string} html The HTML to escape
			 */
			function escape(html) {
				const text = document.createTextNode(html)
				const p = document.createElement('p')
				p.appendChild(text)
				return p.innerHTML
			}

			if (!this.hideStatus && this.showUserStatus && (this.userStatus.icon || this.userStatus.message)) {
				// NcAction's URL icons are inverted in dark mode, so we need to pass SVG image in the icon slot
				const emojiIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">
					<text x="50%" y="50%" text-anchor="middle" style="dominant-baseline: central; font-size: 85%">${escape(this.userStatus.icon)}</text>
				</svg>`
				return [{
					ncActionComponent: NcActionText,
					ncActionComponentProps: {},
					iconSvg: this.userStatus.icon ? emojiIcon : undefined,
					text: `${this.userStatus.message}`,
				}].concat(actions)
			}

			return actions
		},
	},

	watch: {
		url() {
			this.userDoesNotExist = false
			this.loadAvatarUrl()
		},

		user() {
			this.userDoesNotExist = false
			this.isMenuLoaded = false
			this.loadAvatarUrl()
		},

		preloadedUserStatus(status) {
			if (status) {
				this.setUserStatus(status)
			}
		},

		contactsMenuOpenState(shown) {
			// Hover card opens on hover/focus; debounce the contacts menu fetch.
			// Legacy NcActions loads on click via toggleMenu.
			if (this.isLegacy35) {
				return
			}
			if (shown) {
				this.debouncedFetchContactsMenu()
			} else {
				this.debouncedFetchContactsMenu.clear()
			}
		},
	},

	created() {
		this.debouncedFetchContactsMenu = debounce(this.fetchContactsMenu, 300)
	},

	mounted() {
		this.loadAvatarUrl()
		subscribe('settings:avatar:updated', this.loadAvatarUrl)
		subscribe('settings:display-name:updated', this.loadAvatarUrl)
		if (!this.hideStatus && this.showUserStatus && this.user && !this.isNoUser) {
			if (!this.preloadedUserStatus) {
				this.fetchUserStatus(this.user)
			} else {
				this.setUserStatus(this.preloadedUserStatus)
			}
			subscribe('user_status:status.updated', this.handleUserStatusUpdated)
		} else if (!this.hideStatus && this.preloadedUserStatus) {
			// Always set preloaded status if provided
			this.setUserStatus(this.preloadedUserStatus)
		}
	},

	beforeDestroy() {
		this.debouncedFetchContactsMenu.clear()
		unsubscribe('settings:avatar:updated', this.loadAvatarUrl)
		unsubscribe('settings:display-name:updated', this.loadAvatarUrl)
		unsubscribe('user_status:status.updated', this.handleUserStatusUpdated)
	},

	methods: {
		t,
		handleUserStatusUpdated(state) {
			if (this.user === state.userId) {
				this.userStatus = {
					status: state.status,
					icon: state.icon,
					message: state.message,
				}
				this.hasStatus = state.status !== null
			}
		},

		/**
		 * Toggle the legacy popover menu on click or enter
		 *
		 * @param {KeyboardEvent|MouseEvent} event the UI event
		 */
		async toggleMenu(event) {
			if (event.type === 'keydown' && event.key !== 'Enter') {
				return
			}
			if (!this.contactsMenuOpenState) {
				await this.fetchContactsMenu()
			}
			this.contactsMenuOpenState = !this.contactsMenuOpenState
		},

		closeMenu() {
			// Only used by the legacy NcActions path (click-outside).
			if (!this.isLegacy35) {
				return
			}
			this.contactsMenuOpenState = false
		},

		async fetchContactsMenu() {
			this.contactsMenuLoading = true
			try {
				const user = encodeURIComponent(this.user)
				const { data } = await axios.post(generateUrl('contactsmenu/findOne'), `shareType=0&shareWith=${user}`)
				this.contactsMenuData = data
				this.contactsMenuActions = data.topAction ? [data.topAction].concat(data.actions) : data.actions
			} catch {
				this.contactsMenuData = {}
				this.contactsMenuActions = []
				if (this.isLegacy35) {
					this.contactsMenuOpenState = false
				}
			}
			this.contactsMenuLoading = false
			this.isMenuLoaded = true
		},

		/**
		 * Handle avatar loading if user or url defined
		 */
		loadAvatarUrl() {
			this.isAvatarLoaded = false

			/** Only run avatar image loading if either user or url property is defined */
			if (!this.isUrlDefined && (!this.isUserDefined || this.isNoUser || this.iconClass || this.$scopedSlots.icon)) {
				this.isAvatarLoaded = true
				this.userDoesNotExist = true
				return
			}

			// Directly use the url if defined
			if (this.isUrlDefined) {
				this.updateImageIfValid(this.url)
				return
			}

			if (this.size <= 64) {
				const avatarUrl = this.avatarUrlGenerator(this.user, 64)
				// Browsers pick the lowest density at or above their own.
				const srcset = [
					`${avatarUrl} ${density((64 * SMALL_VARIANT_UPSCALE) / this.size)}x`,
					`${this.avatarUrlGenerator(this.user, 512)} ${density(512 / this.size)}x`,
				].join(', ')

				this.updateImageIfValid(avatarUrl, srcset)
			} else {
				const avatarUrl = this.avatarUrlGenerator(this.user, 512)
				this.updateImageIfValid(avatarUrl)
			}
		},

		/**
		 * Generate an avatar url from the server's avatar endpoint
		 *
		 * @param {string} user the user id
		 * @param {number} size the desired size
		 * @return {string}
		 */
		avatarUrlGenerator(user, size) {
			let avatarUrl = getAvatarUrl(user, {
				size,
				isDarkTheme: this.isDarkTheme,
				isGuest: this.isGuest,
			})

			if (user === getCurrentUser()?.uid && typeof window.oc_userconfig !== 'undefined') {
				avatarUrl += '?v=' + window.oc_userconfig.avatar.version
			}

			return avatarUrl
		},

		/**
		 * Check if the provided url is valid and update Avatar if so
		 *
		 * @param {string} url the avatar url
		 * @param {Array} srcset the avatar srcset
		 */
		updateImageIfValid(url, srcset = null) {
			// skip loading
			const userHasAvatar = getUserHasAvatar(this.user)
			if (this.isUserDefined && typeof userHasAvatar === 'boolean') {
				this.isAvatarLoaded = true
				this.avatarUrlLoaded = url
				if (srcset) {
					this.avatarSrcSetLoaded = srcset
				}
				if (userHasAvatar === false) {
					this.userDoesNotExist = true
				}
				return
			}

			const img = new Image()
			img.onload = () => {
				this.avatarUrlLoaded = url
				if (srcset) {
					this.avatarSrcSetLoaded = srcset
				}
				this.isAvatarLoaded = true
				// re-get to avoid concurrent access
				setUserHasAvatar(this.user, true)
			}
			img.onerror = (error) => {
				logger.debug('Invalid avatar url', { error, url })
				// Avatar is invalid, reset
				this.avatarUrlLoaded = null
				this.avatarSrcSetLoaded = null

				this.userDoesNotExist = true
				this.isAvatarLoaded = false
				setUserHasAvatar(this.user, false)
			}

			if (srcset) {
				img.srcset = srcset
			}
			img.src = url
		},
	},
}
</script>

<style scoped lang="scss">
.avatardiv {
	position: relative;
	display: inline-block;
	width: var(--avatar-size);
	height: var(--avatar-size);

	&--unknown {
		position: relative;
		background-color: var(--color-main-background);
		white-space: normal;
	}

	&:not(&--unknown) {
		// White/black background for avatars with transparency
		background-color: var(--color-main-background) !important;
		box-shadow: 0 0 5px rgba(0, 0, 0, 0.05) inset;
	}

	&--with-menu {
		cursor: pointer;
		position: relative;
	}

	&--with-legacy-menu {
		.action-item {
			position: absolute;
			top: 0;
			inset-inline-start: 0;
		}
		:deep(.action-item__menutoggle) {
			cursor: pointer;
			opacity: 0;
		}
		&:focus-within,
		&:hover,
		&.avatardiv--with-menu-loading {
			:deep(.action-item__menutoggle) {
				opacity: 1;
			}
			img {
				opacity: 0.3;
			}
		}
		:deep(.action-item__menutoggle),
		img {
			transition: opacity var(--animation-quick);
		}
		:deep() {
			.button-vue,
			.button-vue__icon {
				height: var(--avatar-size);
				min-height: var(--avatar-size);
				width: var(--avatar-size) !important;
				min-width: var(--avatar-size);
			}
		}
		& > :deep(.button-vue),
		& > :deep(.action-item .button-vue) {
			--button-radius: calc(var(--avatar-size) / 2);
		}
	}

	.avatar-profile-popover {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		z-index: 1;

		&__trigger {
			display: block;
			width: 100%;
			height: 100%;
			border-radius: inherit;
			outline: none;
		}
	}

	.avatardiv__initials-wrapper {
		display: block;
		height: var(--avatar-size);
		width: var(--avatar-size);
		background-color: var(--color-main-background);
		border-radius: calc(var(--avatar-size) / 2);

		.avatardiv__initials {
			position: absolute;
			top: 0;
			left: 0;
			display: block;
			width: 100%;
			text-align: center;
			font-weight: var(--font-weight-default, normal);
		}
	}

	img {
		// Cover entire area
		width: 100%;
		height: 100%;
		// Keep ratio
		object-fit: cover;
	}

	.material-design-icon {
		width: var(--avatar-size);
		height: var(--avatar-size);
	}

	.avatardiv__user-status {
		// Size of the status icon to make it:
		// - 💫 Orbital: the status icon's center is positioned on the avatar circle
		// - ⏹️ Best-fit: the status icon is as large as possible without exceeding the avatar box
		// See PR for math explanation: PR #6004
		--avatar-status-size-orbital: calc(var(--avatar-size) * (1 - 1 / sqrt(2)));
		// Limit the status icon size to minimum font size to keep it readable
		// Ideally avatars with a smaller should not be used with the status icon at all
		--avatar-status-size-min: var(--font-size-small);
		--avatar-status-size: max(var(--avatar-status-size-orbital), var(--avatar-status-size-min));
		box-sizing: border-box;
		position: absolute;
		inset-inline-end: 0;
		inset-block-end: 0;
		height: var(--avatar-status-size);
		width: var(--avatar-status-size);
		line-height: 1;
		font-size: calc(var(--avatar-status-size) / 1.2);
		background-color: var(--color-main-background);
		background-repeat: no-repeat;
		background-size: var(--avatar-status-size);
		background-position: center;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;

		.acli:hover & {
			border-color: var(--color-background-hover);
			background-color: var(--color-background-hover);
		}
		.acli.active & {
			border-color: var(--color-primary-element-light);
			background-color: var(--color-primary-element-light);
		}

		&--icon {
			border: none;
			background-color: transparent;
		}
	}

	.popovermenu-wrapper {
		position: relative;
		display: inline-block;
	}
}

.avatar-class-icon {
	display: block;
	border-radius: calc(var(--avatar-size) / 2);
	background-color: var(--color-background-darker);
	height: 100%;
}

</style>
