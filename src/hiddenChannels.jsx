// Hidden channels, from Vencord's ShowHiddenChannels. The mobile approach follows cloudburst's
// hidden-channels plugin for Vendetta.
//
// Discord now hides the name and topic of most channels you can't see, so these mostly show up as
// "No Access". You can still see that they exist and who's in hidden voice channels.
// Off by default: it makes Discord think you can view every channel, then blocks the actions
// that would actually try to open one.
import { getComponents } from './components'
import { addUnpatch, findName, findProps, localDate, React, ReactNative, snowflakeTime, storage, Stores } from './shared'

const SKIPPED_TYPES = [1, 3, 4] // DMs, group DMs, categories

let PermissionStore
let VIEW_CHANNEL

const VOICE_TYPES = [2, 13] // voice, stage

// The "Which hidden channels to show" option
export function passesFilter(channel) {
	if (!channel || SKIPPED_TYPES.includes(channel.type)) return false
	const filter = Number(storage.channelFilter)
	if (!filter) return true
	if (!VOICE_TYPES.includes(channel.type)) return false
	if (filter === 1) return true
	const states = Stores.VoiceStateStore?.getVoiceStatesForChannel?.(channel.id)
	return !!states && Object.keys(states).length > 0
}

// Asks the real permission, without our patch saying yes
export function isHidden(channel) {
	if (typeof channel === 'string') channel = Stores.ChannelStore?.getChannel(channel)
	if (!channel || SKIPPED_TYPES.includes(channel.type)) return false
	channel.__shtRealCheck = true
	try {
		return !PermissionStore.can(VIEW_CHANNEL, channel)
	} finally {
		delete channel.__shtRealCheck
	}
}

function Row({ label, value }) {
	const { Text } = getComponents()
	return (
		<Text variant="text-md/normal" color="text-muted" style={{ marginBottom: 10 }}>
			<Text variant="text-md/semibold" color="text-normal">{label}: </Text>
			{value}
		</Text>
	)
}

const date = ms => (ms ? localDate(ms, 'f') : 'Unknown')

// Shown instead of the chat when you open a hidden channel
export function HiddenChannelScreen({ channel }) {
	const { Text } = getComponents()
	const { View } = ReactNative
	return (
		<View style={{ flex: 1, padding: 24, justifyContent: 'center' }}>
			<Text variant="heading-xl/bold" style={{ marginBottom: 20 }}>
				🔒 This channel is hidden
			</Text>
			<Row label="Name" value={channel.name || 'Hidden by Discord'} />
			<Row label="Topic" value={channel.topic || 'No topic, or hidden by Discord'} />
			<Row label="Created" value={date(snowflakeTime(channel.id))} />
			<Row label="Last message" value={channel.lastMessageId ? date(snowflakeTime(channel.lastMessageId)) : 'None'} />
			<Row label="Last pin" value={channel.lastPinTimestamp ? date(Date.parse(channel.lastPinTimestamp)) : 'None'} />
		</View>
	)
}

export function patchHiddenChannels() {
	PermissionStore = findProps('getChannelPermissions', 'can')
	VIEW_CHANNEL = vendetta.metro.common.constants?.Permissions?.VIEW_CHANNEL
	if (!PermissionStore) throw new Error('PermissionStore not found')
	if (VIEW_CHANNEL === undefined) throw new Error('Permissions.VIEW_CHANNEL not found')

	const { after, instead } = vendetta.patcher

	addUnpatch(
		after('can', PermissionStore, ([permission, channel], allowed) =>
			!allowed && permission === VIEW_CHANNEL && !channel?.__shtRealCheck && passesFilter(channel) ? true : allowed,
		),
	)

	// Don't jump into a hidden channel or ask the API for its messages, it'd just fail
	const router = findProps('transitionToGuild')
	if (router) {
		addUnpatch(
			instead('transitionToGuild', router, (args, orig) => (isHidden(args[1]) ? undefined : orig(...args))),
		)
	}

	const messageActions = findProps('fetchMessages', 'sendMessage')
	if (messageActions) {
		addUnpatch(
			instead('fetchMessages', messageActions, (args, orig) =>
				isHidden(args[0]?.channelId ?? args[0]) ? undefined : orig(...args),
			),
		)
	}

	// The lock screen needs Discord's chat wrapper. If it was renamed the rest still works,
	// the chat just stays empty.
	const wrapper = findName('MessagesWrapperConnected', false)
	if (wrapper?.default) {
		addUnpatch(
			instead('default', wrapper, (args, orig) => {
				const channel = args[0]?.channel
				return channel && isHidden(channel) ? <HiddenChannelScreen channel={channel} /> : orig(...args)
			}),
		)
	}
}
