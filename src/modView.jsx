// Mod View, the mobile version of ShowHiddenThings "showModView", plus the "tooltip" style of
// ShowTimeoutDuration.
//
// On desktop, Vencord forces Discord's own "Mod View" item to show in the member context menu.
// Discord mobile has no Mod View page, so this is a sheet with the same info, built from Discord's
// own mobile components. It opens from the profile ⋯ menu (profile.jsx). The message long-press menu
// only gets the "tooltip" timeout row, which opens it too.
import { getComponents } from './components'
import { displayName, memberInfo, serverInfo, timeLeft } from './info'
import { addUnpatch, findName, findProps, localDate, logger, React, ReactNative, storage, Stores } from './shared'

const { getAssetIDByName } = vendetta.ui.assets
const SHEET_KEY = 'ShowHiddenThingsModView'

// The long-press menu's key when it's opened with openLazy, in case it can't be found by name
const LONG_PRESS_KEYS = /^(MessageLongPressActionSheet|LongPressMessageActionSheet)$/

function Icon({ name }) {
	const { TableRow } = getComponents()
	const id = getAssetIDByName(name)
	return id && TableRow?.Icon ? <TableRow.Icon source={id} /> : null
}

// Re-renders every second so the countdown moves, like Discord's own timeout countdown
function useTicker() {
	const [now, setNow] = React.useState(Date.now())
	React.useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 1000)
		return () => clearInterval(id)
	}, [])
	return now
}

function InfoGroup({ title, rows }) {
	const { TableRowGroup, TableRow } = getComponents()
	if (!rows?.length) return null
	return (
		<TableRowGroup title={title}>
			{rows.map(([label, value]) => (
				<TableRow key={label} label={label} subLabel={String(value)} />
			))}
		</TableRowGroup>
	)
}

const SERVER_ROWS = ['Invites paused', 'DMs paused', 'Raid detected', 'DM spam detected', 'Verification level', 'Explicit media filter']

export function ModViewSheet({ guildId, userId }) {
	const { ActionSheet, Stack, Text, TableRowGroup, TableRow } = getComponents()
	const { ScrollView, View } = ReactNative
	const now = useTicker()

	const { name, username } = displayName(userId)
	const member = memberInfo(guildId, userId, localDate, now)
	const left = timeLeft(guildId, userId, now)
	const server = storage.showInvitesPaused ? (serverInfo(guildId, localDate, now) ?? []).filter(r => SERVER_ROWS.includes(r[0])) : []
	const clipboard = vendetta.metro.common.clipboard

	return (
		<ActionSheet>
			<ScrollView style={{ maxHeight: 560 }}>
				<View style={{ paddingVertical: 16 }}>
					<Text variant="heading-lg/bold">Mod View</Text>
					<Text variant="text-md/medium" color="text-muted">
						{name}
						{username && username !== name ? ` (@${username})` : ''}
					</Text>
				</View>
				<Stack spacing={16}>
					<TableRowGroup title="Timeout">
						<TableRow
							label={left ? `Timed out · ${left.text}` : 'Not timed out'}
							subLabel={left ? `Ends ${localDate(left.end, 'f', now)}` : undefined}
							icon={<Icon name={left ? 'ClockWarningIcon' : 'ClockIcon'} />}
						/>
					</TableRowGroup>
					{member ? (
						<InfoGroup title="Member" rows={member} />
					) : (
						<TableRowGroup title="Member">
							<TableRow label="Discord hasn't sent this member's info yet" subLabel="Open their profile once and try again" />
						</TableRowGroup>
					)}
					<InfoGroup title="Server" rows={server} />
					<TableRowGroup>
						<TableRow
							label="Copy User ID"
							icon={<Icon name="CopyIcon" />}
							onPress={() => {
								clipboard?.setString(userId)
								vendetta.ui.toasts.showToast('Copied user ID', getAssetIDByName('CopyIcon'))
							}}
						/>
					</TableRowGroup>
				</Stack>
				<View style={{ height: 24 }} />
			</ScrollView>
		</ActionSheet>
	)
}

export function openModView(guildId, userId) {
	bunny.ui.sheets.showSheet(SHEET_KEY, ModViewSheet, { guildId, userId })
}

// The timeout row added to the message long-press menu in "tooltip" style. Tapping it opens Mod View.
export function LongPressRows({ guildId, userId, onClose }) {
	const { ActionSheetRow } = getComponents()
	const left = timeLeft(guildId, userId)
	const tooltip = storage.showTimeouts && storage.displayStyle === 'tooltip' && left
	if (!tooltip) return null

	// Close the long-press menu first, then open ours once it has animated away
	const open = () => {
		onClose()
		setTimeout(() => openModView(guildId, userId), 300)
	}

	return (
		<ActionSheetRow.Group>
			<ActionSheetRow
				label={`Timed out · ${left.text}`}
				subLabel={`Ends ${localDate(left.end, 'f')}`}
				variant="danger"
				icon={<Icon name="ClockWarningIcon" />}
				onPress={open}
			/>
		</ActionSheetRow.Group>
	)
}

// Whether this element is where the sheet's groups live: the ActionSheet itself, or failing that,
// whatever holds the first ActionSheetRow.Group
function isGroupParent(element, ActionSheet, Group) {
	if (ActionSheet && element.type === ActionSheet) return true
	return !!Group && [element.props?.children].flat().some(c => c?.type === Group)
}

// Returns a copy of the tree with `extra` added to the groups. React elements can be frozen,
// so the path down to the groups is cloned instead of edited. Returns undefined if not found.
function insertGroup(element, extra, ActionSheet, Group) {
	if (!element || typeof element !== 'object') return
	if (Array.isArray(element)) {
		for (let i = 0; i < element.length; i++) {
			const found = insertGroup(element[i], extra, ActionSheet, Group)
			if (found) return Object.assign([...element], { [i]: found })
		}
		return
	}
	if (!element.props) return

	const children = element.props.children
	if (isGroupParent(element, ActionSheet, Group)) {
		const list = [children].flat().filter(Boolean)
		// After the first group (usually the quick actions), so it's near the top like on desktop
		list.splice(Math.min(1, list.length), 0, extra)
		return React.cloneElement(element, undefined, ...list)
	}
	const found = insertGroup(children, extra, ActionSheet, Group)
	if (found) return Array.isArray(children) ? React.cloneElement(element, undefined, ...found) : React.cloneElement(element, undefined, found)
}

export function addRows(tree, { message, channel }) {
	const guildId = channel?.guild_id ?? Stores.ChannelStore?.getChannel(message?.channel_id)?.guild_id
	const userId = message?.author?.id
	if (!guildId || !userId) return tree

	const { ActionSheet, ActionSheetRow } = getComponents()
	const sheets = findProps('openLazy', 'hideActionSheet')
	const rows = <LongPressRows key="sht-rows" guildId={guildId} userId={userId} onClose={() => sheets?.hideActionSheet?.()} />
	return insertGroup(tree, rows, ActionSheet, ActionSheetRow?.Group) ?? tree
}

function patchSheetModule(module) {
	addUnpatch(
		vendetta.patcher.after('default', module, (args, tree) => {
			try {
				return addRows(tree, args[0] ?? {})
			} catch (e) {
				logger.error('[ShowHiddenThings] failed to add long-press rows', e)
				return tree
			}
		}),
	)
}

export function patchModView() {
	// modules/messages/native/long_press/LongPressMessageActionSheet.tsx
	const module = findName('LongPressMessageActionSheet', false)
	if (module?.default) {
		patchSheetModule(module)
		return
	}

	// Older builds: catch the sheet when it's opened, and patch it the first time it loads
	const sheets = findProps('openLazy', 'hideActionSheet')
	if (!sheets) throw new Error('LongPressMessageActionSheet and openLazy not found')
	const patched = new WeakSet()
	addUnpatch(
		vendetta.patcher.before('openLazy', sheets, ([lazy, key]) => {
			if (!LONG_PRESS_KEYS.test(String(key)) || !lazy?.then) return
			lazy.then(mod => {
				if (mod?.default && !patched.has(mod)) {
					patched.add(mod)
					patchSheetModule(mod)
				}
			})
		}),
	)
}
