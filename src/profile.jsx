// Mod View in the user profile's ⋯ menu.
// Discord mobile has no Mod View page, so this opens the plugin's own sheet (modView.jsx).
// modules/user_profile/native/UserProfileOverflowMenu.tsx exports the menu as its default.
// It renders Discord's ContextMenu, which takes its rows as an `items` array (or array of groups).
import { openModView } from './modView'
import { addUnpatch, findPath, findProps, logger, React, storage, Stores } from './shared'

const { getAssetIDByName } = vendetta.ui.assets
const PATH = 'modules/user_profile/native/UserProfileOverflowMenu.tsx'

const isElement = v => v && typeof v === 'object' && '$$typeof' in v && v.props

// Returns a copy of the tree with the item added to the first ContextMenu found,
// or undefined if there isn't one. The path down is cloned since elements can be frozen.
export function addMenuItem(element, item) {
	if (Array.isArray(element)) {
		for (let i = 0; i < element.length; i++) {
			const found = addMenuItem(element[i], item)
			if (found) return Object.assign([...element], { [i]: found })
		}
		return
	}
	if (!isElement(element)) return

	const { items, children } = element.props
	if (Array.isArray(items)) {
		// Grouped menus are arrays of arrays, so it gets its own group at the end
		const next = Array.isArray(items[0]) ? [...items, [item]] : [...items, item]
		return React.cloneElement(element, { items: next })
	}
	const found = addMenuItem(children, item)
	if (found) return React.cloneElement(element, undefined, ...[].concat(found))
}

// The menu's props aren't known for sure, so look in the likely places
export function profileIds(props = {}) {
	const userId = props.user?.id ?? props.userId ?? props.targetUser?.id
	const channelGuild = Stores.ChannelStore?.getChannel(props.channelId ?? props.channel?.id)?.guild_id
	const guildId = props.guildId ?? props.guild?.id ?? channelGuild ?? Stores.SelectedGuildStore?.getGuildId?.()
	return { userId, guildId }
}

function patchMenu(module) {
	addUnpatch(
		vendetta.patcher.after('default', module, (args, tree) => {
			if (!storage.showModView) return tree
			const { userId, guildId } = profileIds(args[0])
			if (!userId || !guildId) return tree

			const item = {
				label: 'Mod View',
				iconSource: getAssetIDByName('ShieldIcon'),
				// Let the menu close first
				action: () => setTimeout(() => openModView(guildId, userId), 300),
			}
			return addMenuItem(tree, item) ?? tree
		}),
	)
}

function tryPatch() {
	const module = findPath(PATH, false)
	if (typeof module?.default !== 'function') return false
	patchMenu(module)
	return true
}

export function patchProfile() {
	if (tryPatch()) return

	// Discord only loads the profile's files the first time a profile opens, so wait for that
	const sheets = findProps('openLazy', 'hideActionSheet')
	if (!sheets) throw new Error('UserProfileOverflowMenu and openLazy not found')
	let done = false
	const unpatch = vendetta.patcher.before('openLazy', sheets, ([lazy]) => {
		if (done || !lazy?.then) return
		lazy.then(() => {
			if (!done && tryPatch()) {
				done = true
				logger.log('[ShowHiddenThings] profile menu: ok (after first profile open)')
			}
		})
	})
	addUnpatch(unpatch)
}
