// Timeouts in chat. Covers two Vencord plugins:
// - ShowHiddenThings "showTimeouts": Discord only marks timed out members for people who can moderate them.
// - ShowTimeoutDuration: how long the timeout has left.
//
// Mobile chat is drawn natively from rows that JS builds in RowManager.generate
// (modules/messages/native/renderer/RowGenerator.tsx). Classic Revenge can't add native views like
// Revenge Next's version does. Instead it uses the tag next to the name (where BOT and APP tags go),
// in red like Vencord: "59m 05s timeout remaining". The text is worked out when Discord builds the row.
import { addUnpatch, findName, formatClock, formatTimeout, logger, ReactNative, snowflakeTime, storage, Stores, timeoutEnd } from './shared'

// Discord's own "critical" red for the current theme, as the color number native wants
const FALLBACK_RED = '#f23f43'
let colorCache
export function timeoutColors() {
	const theme = Stores.ThemeStore?.theme
	if (colorCache?.theme === theme) return colorCache
	let hex = FALLBACK_RED
	try {
		const semantic = vendetta.ui.semanticColors ?? {}
		const token = semantic.TEXT_FEEDBACK_CRITICAL ?? semantic.TEXT_DANGER
		hex = (token && bunny.ui?.color?.resolveSemanticColor?.(token)) || FALLBACK_RED
	} catch (e) {
		logger.error('[ShowHiddenThings] theme color lookup failed', e)
	}
	const rgb = hex.replace('#', '').slice(0, 6)
	const [r, g, b] = [0, 2, 4].map(i => parseInt(rgb.slice(i, i + 2), 16))
	colorCache = {
		theme,
		text: ReactNative.processColor(`#${rgb}`),
		// Faint version of the same red behind it, like Discord's badges
		background: ReactNative.processColor(`rgba(${r}, ${g}, ${b}, 0.12)`),
	}
	return colorCache
}

const MESSAGE_ROW_TYPE = 1
// Discord stops grouping messages from the same person after 7 minutes
const GROUP_WINDOW = 7 * 60 * 1000
const REPLY_TYPE = 19

function messageList(channelId) {
	const messages = Stores.MessageStore?.getMessages?.(channelId)
	if (!messages) return []
	if (typeof messages.toArray === 'function') return messages.toArray()
	return messages._array ?? []
}

// Whether this message shows the author's name, i.e. it isn't grouped under the one before it.
// If anything about this goes wrong, assume it does so the line still shows.
export function startsGroup(message) {
	try {
		if (message.type === REPLY_TYPE || message.messageReference) return true
		const list = messageList(message.channel_id)
		const i = list.findIndex(m => m.id === message.id)
		if (i <= 0) return true
		const prev = list[i - 1]
		if (prev.author?.id !== message.author?.id) return true
		return snowflakeTime(message.id) - snowflakeTime(prev.id) > GROUP_WINDOW
	} catch {
		return true
	}
}

export function timeoutText(end, now = Date.now()) {
	return `${formatTimeout(end - now)} timeout remaining`
}

// Only used for the "above the message" position
export function timeoutLine(end, now = Date.now()) {
	let line = timeoutText(end, now)
	if (storage.timeoutShowEndTime) line += ` (until ${formatClock(end, now)})`
	return line
}

// Returns a new row with the line added, or the same row if nothing needs changing.
// Discord caches rows and their content, so they're copied, not edited.
// Discord's row change types. Rows marked UPDATE are bound again by native.
const UPDATE_CHANGE_TYPE = 2
// How far back in the open channel the live countdown keeps messages up to date
const LIVE_MESSAGES = 50

// Messages to mark changed the next time Discord builds their row
const changed = new Set()
// Messages currently showing a countdown, so it can be removed once the timeout ends
const showing = new Map()

let iconKeysLogged = false

// Discord's own timeout icon next to the name. Native shows it from a flag on the row that's only
// set for people who can moderate the member. The flag's exact name isn't public, so any true/false
// field about communication being disabled gets set. Logged once so it can be checked in logcat.
function showTimeoutIcon(message) {
	const keys = Object.keys(message).filter(k => /communication_?disabled/i.test(k) && typeof message[k] === 'boolean')
	if (!iconKeysLogged) {
		iconKeysLogged = true
		logger.log(`[ShowHiddenThings] timeout icon fields: ${keys.join(', ') || `none, row has: ${Object.keys(message).join(', ')}`}`)
	}
	if (!keys.length) return message
	const out = Object.assign({}, message)
	for (const k of keys) out[k] = true
	return out
}

// Whether the countdown goes on this message: next to the name only shows on the first message of a
// group, the line can go on every message
function wantsCountdown(record) {
	if (storage.timeoutPosition === 'line' && !storage.timeoutFirstMessageOnly) return true
	return !record || startsGroup(record)
}

// Returns a new row with the timeout shown, or the same row if nothing needs changing.
// Discord caches rows and their content, so they're copied, not edited.
export function addTimeoutLine(args, row, now = Date.now()) {
	if (row?.type !== MESSAGE_ROW_TYPE || !row.message) return row

	const id = row.message.id
	if (changed.delete(id)) row = Object.assign({}, row, { changeType: UPDATE_CHANGE_TYPE })
	if (!storage.showTimeouts) return row

	const record = args?.[0]?.message
	const guildId = row.message.guildId ?? Stores.ChannelStore?.getChannel(record?.channel_id)?.guild_id
	const authorId = row.message.authorId ?? record?.author?.id
	if (!guildId || !authorId) return row

	const end = timeoutEnd(Stores.GuildMemberStore?.getMember(guildId, authorId), now)
	if (!end) {
		showing.delete(id)
		return row
	}

	let message = showTimeoutIcon(row.message)
	showing.delete(id)

	// 'tooltip' style shows the duration in the long-press menu instead (modView.jsx)
	if (storage.displayStyle === 'inline' && wantsCountdown(record)) {
		showing.set(id, { channelId: record?.channel_id ?? row.message.channelId, guildId })

		// Next to the name, unless that spot is taken (bots and apps already have a tag there)
		if (storage.timeoutPosition !== 'line' && !message.tagText) {
			const colors = timeoutColors()
			message = Object.assign({}, message, {
				tagText: timeoutText(end, now),
				tagTextColor: colors.text,
				tagBackgroundColor: colors.background,
				tagVerified: false,
				tagType: undefined,
			})
		} else {
			const content = Array.isArray(message.content) ? message.content : []
			message = Object.assign({}, message, {
				content: [{ type: 'text', content: `${timeoutLine(end, now)}\n` }, ...content],
			})
		}
	}

	return message === row.message ? row : Object.assign({}, row, { message })
}

// Makes Discord build a message's row again, the same way Revenge Next's message logger does
function rerender(channelId, messageId, guildId) {
	changed.add(messageId)
	vendetta.metro.common.FluxDispatcher.dispatch({ type: 'MESSAGE_UPDATE', guildId, message: { id: messageId, channel_id: channelId } })
}

// Every second, redraws the timed out members' messages in the open channel so the countdown moves,
// adds it to messages sent before the timeout, and removes it once the timeout ends
export function tick(now = Date.now()) {
	if (!storage.showTimeouts) return
	const channelId = Stores.SelectedChannelStore?.getChannelId?.()
	const guildId = channelId && Stores.ChannelStore?.getChannel(channelId)?.guild_id
	if (!guildId) return

	const list = messageList(channelId).slice(-LIVE_MESSAGES)
	for (const record of list) {
		const timedOut = timeoutEnd(Stores.GuildMemberStore?.getMember(guildId, record.author?.id), now) > 0
		if ((timedOut && storage.displayStyle === 'inline' && wantsCountdown(record)) || showing.has(record.id)) {
			rerender(channelId, record.id, guildId)
		}
	}
}

export function patchTimeouts() {
	const RowManager = findName('RowManager')
	if (!RowManager?.prototype?.generate) throw new Error('RowManager.generate not found')

	addUnpatch(vendetta.patcher.after('generate', RowManager.prototype, (args, row) => addTimeoutLine(args, row)))

	const timer = setInterval(() => {
		try {
			tick()
		} catch (e) {
			logger.error('[ShowHiddenThings] countdown update failed', e)
		}
	}, 1000)
	addUnpatch(() => {
		clearInterval(timer)
		changed.clear()
		showing.clear()
	})
}
