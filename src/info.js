// Reads the member and server info that Discord sends to everyone but only shows to mods.
// Used by the Mod View sheet and the slash commands, which format dates differently, so every
// date is passed through `date(ms, style)`. Styles: 'D' date, 'f' date + time, 'R' relative.
import { formatDuration, formatTimeout, snowflakeTime, Stores, timeoutEnd, toMs } from './shared'

// Guild member flags (https://discord.com/developers/docs/resources/guild#guild-member-object-guild-member-flags)
const MEMBER_FLAGS = [
	[1 << 0, 'Rejoined the server'],
	[1 << 1, 'Completed onboarding'],
	[1 << 2, 'Bypasses verification'],
	[1 << 3, 'Started onboarding'],
	[1 << 4, 'Guest (temporary voice invite)'],
	[1 << 7, 'Quarantined by AutoMod (username or bio)'],
	[1 << 10, 'Quarantined by AutoMod (server tag)'],
]

const VERIFICATION = ['None', 'Low', 'Medium', 'High', 'Highest']
const CONTENT_FILTER = ['Off', 'Members without roles', 'All members']
const NSFW_LEVEL = ['Default', 'Explicit', 'Safe', 'Age restricted']
const NOTIFICATIONS = ['All messages', 'Only mentions']

const yesNo = v => (v ? 'Yes' : 'No')

export function hasFeature(guild, name) {
	const f = guild?.features
	if (!f) return false
	return typeof f.has === 'function' ? f.has(name) : Array.from(f).includes(name)
}

// Discord has used both casings for this
function incident(guild, snake) {
	const data = guild?.incidentsData ?? guild?.incidents_data
	if (!data) return NaN
	const camel = snake.replace(/_(\w)/g, (_, c) => c.toUpperCase())
	return toMs(data[snake] ?? data[camel])
}

function getRole(guildId, roleId) {
	if (!roleId) return undefined
	return Stores.GuildRoleStore?.getRole?.(guildId, roleId) ?? Stores.GuildStore?.getGuild(guildId)?.roles?.[roleId]
}

// Same as Vencord's getHighestRole fix: use highestRoleId straight from the member
function highestRole(guildId, member) {
	if (member.highestRoleId) return getRole(guildId, member.highestRoleId)
	let best
	for (const id of member.roles ?? []) {
		const role = getRole(guildId, id)
		if (role && (!best || role.position > best.position)) best = role
	}
	return best
}

const clean = rows => rows.filter(r => r && r[1] !== undefined && r[1] !== null && r[1] !== '')

export function displayName(userId) {
	const user = Stores.UserStore?.getUser(userId)
	return { name: user?.globalName || user?.username || userId, username: user?.username }
}

// Rows of [label, value] for the member, or null if Discord hasn't sent their member info
export function memberInfo(guildId, userId, date, now = Date.now()) {
	const member = Stores.GuildMemberStore?.getMember(guildId, userId)
	if (!member) return null

	const created = snowflakeTime(userId)
	const joined = toMs(member.joinedAt)
	const boosting = toMs(member.premiumSince)
	const dmFlagged = toMs(member.unusualDMActivityUntil ?? member.unusual_dm_activity_until)
	const role = highestRole(guildId, member)
	const roleCount = member.roles?.length ?? 0
	const flags = MEMBER_FLAGS.filter(([bit]) => (member.flags ?? 0) & bit).map(([, label]) => label)

	return clean([
		['User ID', userId],
		['Account created', `${date(created, 'D')} (${date(created, 'R')})`],
		['Joined server', joined ? `${date(joined, 'D')} (${date(joined, 'R')})` : 'Unknown'],
		['Nickname', member.nick],
		['Highest role', role ? `${role.name} (${roleCount} total)` : `None (${roleCount} total)`],
		['Boosting since', boosting ? date(boosting, 'D') : null],
		['Pending membership screening', member.isPending ? 'Yes' : null],
		['Flagged for unusual DM activity', dmFlagged > now ? `Until ${date(dmFlagged, 'f')}` : null],
		['Flags', flags.length ? flags.join(', ') : null],
	])
}

export function invitesPausedUntil(guild, now = Date.now()) {
	const until = incident(guild, 'invites_disabled_until')
	if (until > now) return until
	return hasFeature(guild, 'INVITES_DISABLED') ? Infinity : 0
}

export function serverInfo(guildId, date, now = Date.now()) {
	const guild = Stores.GuildStore?.getGuild(guildId)
	if (!guild) return null

	const invites = invitesPausedUntil(guild, now)
	const dmsUntil = incident(guild, 'dms_disabled_until')
	const raid = incident(guild, 'raid_detected_at')
	const dmSpam = incident(guild, 'dm_spam_detected_at')

	return clean([
		['Server ID', guild.id],
		['Created', date(snowflakeTime(guild.id), 'D')],
		['Invites paused', invites === Infinity ? 'Yes, until a mod turns them back on' : invites ? `Yes, until ${date(invites, 'f')} (${date(invites, 'R')})` : 'No'],
		['DMs paused', dmsUntil > now ? `Yes, until ${date(dmsUntil, 'f')} (${date(dmsUntil, 'R')})` : 'No'],
		['Raid detected', raid ? date(raid, 'R') : null],
		['DM spam detected', dmSpam ? date(dmSpam, 'R') : null],
		['Verification level', VERIFICATION[guild.verificationLevel]],
		['Explicit media filter', CONTENT_FILTER[guild.explicitContentFilter]],
		['2FA required for mods', guild.mfaLevel == null ? null : yesNo(guild.mfaLevel)],
		['NSFW level', NSFW_LEVEL[guild.nsfwLevel]],
		['Default notifications', NOTIFICATIONS[guild.defaultMessageNotifications]],
		['Community', yesNo(hasFeature(guild, 'COMMUNITY'))],
		['In Server Discovery', yesNo(hasFeature(guild, 'DISCOVERABLE'))],
		['Vanity invite', guild.vanityURLCode ? `discord.gg/${guild.vanityURLCode}` : null],
		['Boost level', guild.premiumTier == null ? null : `${guild.premiumTier} (${guild.premiumSubscriberCount ?? '?'} boosts)`],
		['Features', guild.features ? Array.from(guild.features).sort().join(', ').toLowerCase() || null : null],
	])
}

export function timedOutMembers(guildId, now = Date.now()) {
	const members = Stores.GuildMemberStore?.getMembers?.(guildId) ?? []
	return members
		.map(m => ({ id: m.userId, end: timeoutEnd(m, now) }))
		.filter(m => m.end)
		.sort((a, b) => a.end - b.end)
}

// { end, text: "04m 12s timeout remaining" } or null
export function timeLeft(guildId, userId, now = Date.now()) {
	const end = timeoutEnd(Stores.GuildMemberStore?.getMember(guildId, userId), now)
	return end ? { end, text: `${formatTimeout(end - now)} timeout remaining` } : null
}
