// Moderation actions for the Mod View sheet: timeout, remove timeout, kick and ban.
// They use the same API requests Discord's own buttons send, under your account, so Discord still
// checks your permissions. The checks here only grey out what would fail anyway.
import { findProps, logger, Stores } from './shared'

const Permissions = () => vendetta.metro.common.constants?.Permissions ?? {}
const PermissionStore = () => findProps('getChannelPermissions', 'can')

// Discord caps timeouts at 28 days
export const TIMEOUT_PRESETS = [
	['60 seconds', 60e3],
	['5 minutes', 5 * 60e3],
	['10 minutes', 10 * 60e3],
	['1 hour', 3600e3],
	['1 day', 86400e3],
	['1 week', 7 * 86400e3],
]

const PERMISSION_NAMES = {
	MODERATE_MEMBERS: 'Timeout Members',
	KICK_MEMBERS: 'Kick Members',
	BAN_MEMBERS: 'Ban Members',
}

function topPosition(guildId, userId) {
	const member = Stores.GuildMemberStore?.getMember(guildId, userId)
	let top = 0
	for (const id of member?.roles ?? []) {
		const role = Stores.GuildRoleStore?.getRole?.(guildId, id) ?? Stores.GuildStore?.getGuild(guildId)?.roles?.[id]
		if (role && role.position > top) top = role.position
	}
	return top
}

// Returns null if you can do it, otherwise why not. Same rules Discord uses: the permission, then
// the role hierarchy, and nobody can act on the owner or themselves.
export function blockedReason(guildId, userId, permission) {
	const guild = Stores.GuildStore?.getGuild(guildId)
	const me = Stores.UserStore?.getCurrentUser?.()?.id
	if (!guild || !me) return 'Not available here'
	if (userId === me) return "You can't do this to yourself"
	if (userId === guild.ownerId) return "Nobody can moderate the server owner"
	if (me === guild.ownerId) return null

	const bit = Permissions()[permission]
	let allowed = false
	try {
		allowed = bit !== undefined && !!PermissionStore()?.can(bit, guild)
	} catch (e) {
		logger.error('[ShowHiddenThings] permission check failed', e)
	}
	if (!allowed) return `Needs the ${PERMISSION_NAMES[permission]} permission`
	if (topPosition(guildId, userId) >= topPosition(guildId, me)) return 'Their highest role is the same as or above yours'
	return null
}

function http() {
	const api = findProps('getAPIBaseURL', 'get')
	if (!api) throw new Error("Couldn't find Discord's API module")
	return api
}

// The reason shows in the audit log, like Discord's own reason box
function request(method, url, body, reason) {
	const api = http()
	const send = method === 'del' ? api.del ?? api.delete : api[method]
	const headers = reason ? { 'X-Audit-Log-Reason': encodeURIComponent(reason) } : undefined
	return send.call(api, { url, body, headers })
}

export const timeoutUser = (guildId, userId, ms, reason) =>
	request('patch', `/guilds/${guildId}/members/${userId}`, { communication_disabled_until: new Date(Date.now() + ms).toISOString() }, reason)

export const removeTimeout = (guildId, userId, reason) =>
	request('patch', `/guilds/${guildId}/members/${userId}`, { communication_disabled_until: null }, reason)

export const kickUser = (guildId, userId, reason) => request('del', `/guilds/${guildId}/members/${userId}`, undefined, reason)

export const banUser = (guildId, userId, reason) => request('put', `/guilds/${guildId}/bans/${userId}`, { delete_message_seconds: 0 }, reason)

// Asks for an optional reason, then runs the action and says how it went
export function confirmAction({ title, confirmText, run, done }) {
	const { getAssetIDByName } = vendetta.ui.assets
	const toast = (text, icon) => vendetta.ui.toasts.showToast(text, getAssetIDByName(icon))

	vendetta.ui.alerts.showInputAlert({
		title,
		placeholder: 'Reason (optional, shows in the audit log)',
		confirmText,
		confirmColor: 'red',
		cancelText: 'Cancel',
		onConfirm: async reason => {
			try {
				await run(reason.trim() || undefined)
				toast(done, 'CheckmarkLargeIcon')
			} catch (e) {
				logger.error(`[ShowHiddenThings] ${title} failed`, e)
				toast(`Failed: ${e?.body?.message ?? e?.message ?? 'unknown error'}`, 'XSmallIcon')
			}
		},
	})
}
