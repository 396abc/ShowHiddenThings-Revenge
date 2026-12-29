// Things every other file needs: settings, module finders and small helpers.

export const storage = vendetta.plugin.storage
export const logger = vendetta.logger
export const { React, ReactNative } = vendetta.metro.common

const metro = vendetta.metro
const TAG = '[ShowHiddenThings]'

// Every option from the three Vencord plugins, plus a few for the mobile versions.
// No null values: Revenge's storage crashes on them.
export const DEFAULTS = {
	// ShowHiddenThings
	showTimeouts: true,
	showInvitesPaused: true,
	showModView: true,
	// ShowTimeoutDuration: 'inline' (next to the name) or 'tooltip' (shown when you long press)
	displayStyle: 'inline',
	// 'name': red tag next to the name like Vencord. 'line': a line above the message
	timeoutPosition: 'name',
	timeoutFirstMessageOnly: true,
	timeoutShowEndTime: true,
	// ShowHiddenChannels. Off by default, it changes how Discord checks channel access.
	showHiddenChannels: false,
	// 0 all hidden channels, 1 only voice and stage, 2 only voice and stage with people in them
	channelFilter: 0,
	// /modview, /hiddeninfo and /timeouts
	enableCommands: true,
}

// Revenge's storage crashes on null, so anything missing gets its default
export function initStorage() {
	for (const key in DEFAULTS) {
		if (storage[key] === undefined || storage[key] === null) storage[key] = DEFAULTS[key]
	}
}

// Finders. These log instead of throwing so one missing module doesn't kill the whole plugin.

export function findProps(...props) {
	try {
		return metro.findByProps(...props)
	} catch (e) {
		logger.error(`${TAG} findByProps(${props}) failed`, e)
	}
}

export function findPath(path, exportDefault = false) {
	try {
		return bunny.metro.findByFilePath(path, exportDefault)
	} catch (e) {
		logger.error(`${TAG} findByFilePath(${path}) failed`, e)
	}
}

export function findName(name, exportDefault = true) {
	try {
		return metro.findByName(name, exportDefault)
	} catch (e) {
		logger.error(`${TAG} findByName(${name}) failed`, e)
	}
}

export function findStore(name) {
	try {
		return metro.findByStoreName(name)
	} catch (e) {
		logger.error(`${TAG} findByStoreName(${name}) failed`, e)
	}
}

export const Stores = {
	get UserStore() { return findStore('UserStore') },
	get ChannelStore() { return findStore('ChannelStore') },
	get GuildStore() { return findStore('GuildStore') },
	get GuildRoleStore() { return findStore('GuildRoleStore') },
	get GuildMemberStore() { return findStore('GuildMemberStore') },
	get MessageStore() { return findStore('MessageStore') },
	get SelectedGuildStore() { return findStore('SelectedGuildStore') },
	get SelectedChannelStore() { return findStore('SelectedChannelStore') },
	get ThemeStore() { return findStore('ThemeStore') },
	get VoiceStateStore() { return findStore('VoiceStateStore') },
}

// Patch bookkeeping

const unpatches = []

export function addUnpatch(...fns) {
	for (const fn of fns) if (typeof fn === 'function') unpatches.push(fn)
}

export function unpatchAll() {
	while (unpatches.length) {
		try {
			unpatches.pop()()
		} catch (e) {
			logger.error(`${TAG} unpatch failed`, e)
		}
	}
}

// Each feature is applied on its own so one broken patch doesn't stop the rest.
// The result shows up in logcat as "[ShowHiddenThings] <name>: ok" or "failed".
export function safely(name, fn) {
	try {
		fn()
		logger.log(`${TAG} ${name}: ok`)
		return true
	} catch (e) {
		logger.error(`${TAG} ${name}: failed`, e)
		return false
	}
}

// Time helpers

const DISCORD_EPOCH = 1420070400000

export function snowflakeTime(id) {
	try {
		return Number(BigInt(id) >> BigInt(22)) + DISCORD_EPOCH
	} catch {
		return 0
	}
}

// Discord gives dates as ISO strings, Dates or moment objects depending on where they come from
export function toMs(value) {
	if (value == null || value === '') return NaN
	if (typeof value === 'number') return value
	if (typeof value.valueOf === 'function' && typeof value.valueOf() === 'number') return value.valueOf()
	return Date.parse(String(value))
}

// "2d 3h", "4m 12s". Same units Discord's own countdown uses.
export function formatDuration(ms) {
	let s = Math.max(1, Math.round(ms / 1000))
	const parts = []
	for (const [unit, size] of [['y', 31536000], ['d', 86400], ['h', 3600], ['m', 60], ['s', 1]]) {
		if (s >= size || (unit === 's' && !parts.length)) {
			parts.push(`${Math.floor(s / size)}${unit}`)
			s %= size
		}
		if (parts.length === 2) break
	}
	return parts.join(' ')
}

const pad = n => String(n).padStart(2, '0')

// Local time like "3:45 PM", with the date added if it isn't today
export function formatClock(ms, now = Date.now()) {
	const d = new Date(ms)
	const h = d.getHours()
	const time = `${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`
	if (new Date(now).toDateString() === d.toDateString()) return time
	const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
	return `${d.getDate()} ${months[d.getMonth()]}, ${time}`
}

// Same format as the Vencord and Revenge Next plugins: "59m 05s", "01h 00m 00s", "2d 03h 00m 00s".
// Leading zero units are dropped, the rest are padded to two digits.
export function formatTimeout(ms) {
	let total = Math.max(1, Math.ceil(ms / 1000))
	const units = [
		[Math.floor(total / 86400), 'd'],
		[Math.floor(total / 3600) % 24, 'h'],
		[Math.floor(total / 60) % 60, 'm'],
		[total % 60, 's'],
	]
	while (units.length > 1 && units[0][0] === 0) units.shift()
	return units.map(([v, u]) => `${String(v).padStart(2, '0')}${u}`).join(' ')
}

// Discord timestamp markdown, which bot messages render and keep counting live
export const ts = (ms, style = 'f') => `<t:${Math.floor(ms / 1000)}:${style}>`

// Returns the end of a member's timeout in ms, or 0 if they aren't timed out
export function timeoutEnd(member, now = Date.now()) {
	const until = toMs(member?.communicationDisabledUntil)
	return until > now ? until : 0
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Date formatter for the mobile UI, same styles as Discord's timestamp markdown
export function localDate(ms, style, now = Date.now()) {
	const d = new Date(ms)
	if (style === 'R') {
		const diff = ms - now
		return diff > 0 ? `in ${formatDuration(diff)}` : `${formatDuration(-diff)} ago`
	}
	const day = `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
	if (style === 'D') return day
	const h = d.getHours()
	return `${day}, ${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`
}
