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
export function addTimeoutLine(args, row, now = Date.now()) {
	// 'tooltip' style shows it in the long-press menu instead (modView.jsx)
	if (!storage.showTimeouts || storage.displayStyle !== 'inline') return row
	if (row?.type !== MESSAGE_ROW_TYPE || !row.message) return row

	const record = args?.[0]?.message
	const guildId = row.message.guildId ?? Stores.ChannelStore?.getChannel(record?.channel_id)?.guild_id
	const authorId = row.message.authorId ?? record?.author?.id
	if (!guildId || !authorId) return row

	const end = timeoutEnd(Stores.GuildMemberStore?.getMember(guildId, authorId), now)
	if (!end) return row

	// Next to the name, unless that spot is taken (bots and apps already have a tag there)
	if (storage.timeoutPosition !== 'line' && !row.message.tagText) {
		const colors = timeoutColors()
		return Object.assign({}, row, {
			message: Object.assign({}, row.message, {
				tagText: timeoutText(end, now),
				tagTextColor: colors.text,
				tagBackgroundColor: colors.background,
				tagVerified: false,
				tagType: undefined,
			}),
		})
	}

	if (storage.timeoutFirstMessageOnly && record && !startsGroup(record)) return row

	const content = Array.isArray(row.message.content) ? row.message.content : []
	return Object.assign({}, row, {
		message: Object.assign({}, row.message, {
			content: [{ type: 'text', content: `${timeoutLine(end, now)}\n` }, ...content],
		}),
	})
}

export function patchTimeouts() {
	const RowManager = findName('RowManager')
	if (!RowManager?.prototype?.generate) throw new Error('RowManager.generate not found')

	addUnpatch(vendetta.patcher.after('generate', RowManager.prototype, (args, row) => addTimeoutLine(args, row)))
}
