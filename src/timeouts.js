// Timeouts in chat. Covers two Vencord plugins:
// - ShowHiddenThings "showTimeouts": Discord only marks timed out members for people who can moderate them.
// - ShowTimeoutDuration: how long the timeout has left.
//
// Mobile chat is drawn natively from rows that JS builds in RowManager.generate
// (modules/messages/native/renderer/RowGenerator.tsx). Classic Revenge can't add native views like
// Revenge Next's version does, so a line is added at the top of the message content instead.
import { addUnpatch, findName, formatClock, formatDuration, snowflakeTime, storage, Stores, timeoutEnd } from './shared'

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

export function timeoutLine(end, now = Date.now()) {
	let line = `🔇 Timed out · ${formatDuration(end - now)} left`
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
