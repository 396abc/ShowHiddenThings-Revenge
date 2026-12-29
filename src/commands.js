// Slash commands, as an extra on top of the Mod View sheet:
// /modview, /hiddeninfo and /timeouts.
// Replies are local Clyde messages only you can see. Nothing is posted to the channel.
import { displayName, memberInfo, serverInfo, timedOutMembers, timeLeft } from './info'
import { addUnpatch, findProps, formatTimeout, storage, Stores, ts } from './shared'

const OPTION_USER = 6

function reply(channelId, content) {
	const messageUtil = findProps('sendBotMessage')
	if (!messageUtil) throw new Error('sendBotMessage not found')
	messageUtil.sendBotMessage(channelId, content)
}

// Discord timestamp markdown counts down live in messages
const date = (ms, style) => ts(ms, style)
const quote = rows => rows.map(([label, value]) => `> **${label}:** ${value}`)

export function modView(guildId, userId, now = Date.now()) {
	const { name, username } = displayName(userId)
	const rows = memberInfo(guildId, userId, date, now)
	if (!rows) return `**${name}** isn't a member of this server, or Discord hasn't sent their member info yet. Open their profile once and try again.`

	const left = timeLeft(guildId, userId, now)
	const timeout = left ? `${left.text}, ends ${ts(left.end, 'f')} (${ts(left.end, 'R')})` : 'No'
	rows.splice(rows.findIndex(r => r[0] === 'Joined server') + 1, 0, ['Timed out', timeout])

	return [`**Mod view: ${name}**${username && username !== name ? ` (@${username})` : ''}`, ...quote(rows)].join('\n')
}

export function hiddenInfo(guildId, now = Date.now()) {
	const guild = Stores.GuildStore?.getGuild(guildId)
	const rows = serverInfo(guildId, date, now)
	if (!guild || !rows) return 'Run this in a server.'
	if (guild.ownerId) rows.splice(2, 0, ['Owner', `<@${guild.ownerId}>`])
	return [`**Hidden server info: ${guild.name}**`, ...quote(rows)].join('\n')
}

export function timeoutList(guildId, now = Date.now()) {
	const list = timedOutMembers(guildId, now)
	if (!list.length) return 'Nobody here is timed out (out of the members Discord has loaded for you).'
	return [
		`**Timed out members (${list.length})**`,
		...list.map(m => `> <@${m.id}>: ${formatTimeout(m.end - now)} timeout remaining, ends ${ts(m.end, 'R')}`),
		'-# Only members Discord has loaded for you are listed.',
	].join('\n')
}

const guildOf = ctx => ctx.guild?.id ?? ctx.channel?.guild_id

// execute never returns anything, because Revenge posts a returned object to the channel as a real message
export function registerCommands() {
	const register = vendetta.commands.registerCommand
	// Despite the name, Revenge shows the command when shouldHide returns true (see its /eval command)
	const shown = () => !!storage.enableCommands
	const inServer = (ctx, fn) => {
		reply(ctx.channel.id, guildOf(ctx) ? fn(guildOf(ctx)) : 'Run this in a server.')
	}

	addUnpatch(
		register({
			name: 'modview',
			description: "Show a member's mod view info (timeout, join date, flags)",
			options: [{ name: 'user', description: 'The member to look at', type: OPTION_USER, required: true }],
			shouldHide: shown,
			execute(args, ctx) {
				const userId = args.find(a => a.name === 'user')?.value
				inServer(ctx, g => modView(g, userId))
			},
		}),
		register({
			name: 'hiddeninfo',
			description: 'Show hidden server info (invites paused, safety settings)',
			options: [],
			shouldHide: shown,
			execute(_, ctx) {
				inServer(ctx, hiddenInfo)
			},
		}),
		register({
			name: 'timeouts',
			description: 'List timed out members in this server',
			options: [],
			shouldHide: shown,
			execute(_, ctx) {
				inServer(ctx, timeoutList)
			},
		}),
	)
}
