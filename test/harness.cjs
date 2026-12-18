// Fakes Revenge and the Discord modules the plugin uses, then loads dist/ShowHiddenThings/index.js
// the same way Revenge does and checks every feature. Run with `npm test` after `npm run build`.
// Set DEBUG=1 to print each test as it runs.
const fs = require('fs')
const path = require('path')
const assert = require('assert')
const React = require('react')
const TestRenderer = require('react-test-renderer')
const spitroast = require('spitroast')

const results = []
function test(name, fn) {
	if (process.env.DEBUG) console.log('>', name)
	return Promise.resolve()
		.then(fn)
		.then(() => results.push(['PASS', name]))
		.catch(e => results.push(['FAIL', name, e && e.stack]))
}

// ---------- Fake Discord data ----------
const NOW = Date.now()
const MIN = 60 * 1000
const GUILD = '1100000000000000000'
const CHANNEL = 'c1'
const HIDDEN = 'c2'
// Snowflake for a time, so grouping by message age can be tested
const flake = ms => String((BigInt(ms - 1420070400000) << 22n))

const members = {
	timedout: { userId: 'timedout', communicationDisabledUntil: new Date(NOW + 4 * MIN + 12000).toISOString(), joinedAt: new Date(NOW - 86400000).toISOString(), roles: ['r1', 'r2'], highestRoleId: 'r2', flags: (1 << 0) | (1 << 2), nick: 'Naughty', isPending: true },
	expired: { userId: 'expired', communicationDisabledUntil: new Date(NOW - MIN).toISOString(), roles: [] },
	normal: { userId: 'normal', communicationDisabledUntil: null, roles: [] },
	later: { userId: 'later', communicationDisabledUntil: new Date(NOW + 2 * 86400000).toISOString(), roles: [] },
}
const roles = { r1: { id: 'r1', name: 'Member', position: 1 }, r2: { id: 'r2', name: 'Regular', position: 5 } }
const guild = {
	id: GUILD, name: 'Test Server', ownerId: 'owner', features: new Set(['COMMUNITY', 'INVITES_DISABLED']),
	verificationLevel: 2, explicitContentFilter: 2, mfaLevel: 1, nsfwLevel: 0, defaultMessageNotifications: 1,
	premiumTier: 2, premiumSubscriberCount: 9, vanityURLCode: 'test',
	incidentsData: { dms_disabled_until: new Date(NOW + 3600000).toISOString(), raid_detected_at: new Date(NOW - 3600000).toISOString() },
}
const channels = {
	[CHANNEL]: { id: CHANNEL, guild_id: GUILD, type: 0, name: 'general' },
	v1: { id: 'v1', guild_id: GUILD, type: 2, name: 'empty vc' },
	v2: { id: 'v2', guild_id: GUILD, type: 2, name: 'busy vc' },
	[HIDDEN]: { id: HIDDEN, guild_id: GUILD, type: 0, name: '', topic: '', lastMessageId: flake(NOW - MIN) },
}

const msgs = []
function addMsg(author, ms, extra = {}) {
	const m = { id: flake(ms), channel_id: CHANNEL, author: { id: author }, type: 0, ...extra }
	msgs.push(m)
	return m
}
const m1 = addMsg('timedout', NOW - 10 * MIN)
const m2 = addMsg('timedout', NOW - 9 * MIN) // grouped under m1
const m3 = addMsg('normal', NOW - 8 * MIN)
const m4 = addMsg('timedout', NOW - 7.5 * MIN) // new group, someone else spoke in between
const m5 = addMsg('timedout', NOW - 0.1 * MIN) // new group, over 7 minutes later
const m6 = addMsg('expired', NOW - 0.05 * MIN)

const Stores = {
	GuildMemberStore: { getMember: (g, u) => (g === GUILD ? members[u] ?? null : null), getMembers: g => (g === GUILD ? Object.values(members) : []) },
	ChannelStore: { getChannel: id => channels[id] },
	GuildStore: { getGuild: id => (id === GUILD ? guild : undefined) },
	GuildRoleStore: { getRole: (g, id) => roles[id] },
	UserStore: { getUser: id => ({ id, username: id + '_name', globalName: id === 'timedout' ? 'Timed Out Guy' : null }) },
	MessageStore: { getMessages: () => ({ toArray: () => msgs }) },
	VoiceStateStore: { getVoiceStatesForChannel: id => (id === 'v2' ? { u1: {} } : {}) },
}

// RowManager like Discord's: builds a row from a message record. The cached content array is
// frozen so the test fails if the plugin edits it instead of copying.
function RowManager() {}
RowManager.prototype.generate = function ({ message }) {
	if (message.__row) return message.__row
	return { type: 1, message: { id: message.id, authorId: message.author.id, guildId: GUILD, content: Object.freeze([{ type: 'text', content: 'hello' }]) } }
}

const VIEW_CHANNEL = 1n << 10n
const PermissionStore = {
	can: (perm, channel) => !(perm === VIEW_CHANNEL && [HIDDEN, 'v1', 'v2'].includes(channel?.id)),
	getChannelPermissions: () => 0n,
}
const Router = { transitionToGuild: (...a) => (Router.last = a) }
const MessageActions = { fetchMessages: a => (MessageActions.last = a), sendMessage: () => {} }
const botMessages = []
const publicMessages = []
const MessageUtil = {
	sendBotMessage: (ch, content) => botMessages.push({ ch, content }),
	sendMessage: (ch, msg) => publicMessages.push({ ch, msg }),
}
const ActionSheetCreators = {
	opened: [],
	hidden: 0,
	openLazy(lazy, key, props) { this.opened.push({ lazy, key, props }) },
	hideActionSheet() { this.hidden++ },
}
// Discord's long-press sheet: an ActionSheet with a quick actions group and a normal group
let LongPressModule = {
	default: props => React.createElement(realComponents.ActionSheet, null, [
		React.createElement(realComponents.ActionSheetRow.Group, { key: 'quick' }, React.createElement(realComponents.ActionSheetRow, { label: 'Reply' })),
		React.createElement(realComponents.ActionSheetRow.Group, { key: 'main' }, React.createElement(realComponents.ActionSheetRow, { label: 'Copy Text' })),
	]),
}
// Profile ⋯ menu: a wrapper View holding Discord's ContextMenu with grouped items
const ContextMenu = props => React.createElement('ContextMenu', props)
let overflowGrouped = true
const OverflowMenuModule = {
	default: props => React.createElement('View', null, React.createElement(ContextMenu, {
		items: overflowGrouped ? [[{ label: 'Copy ID', action() {} }]] : [{ label: 'Copy ID', action() {} }],
	}, () => null)),
}
let overflowLoaded = true
const MessagesWrapper = { default: props => React.createElement('Chat', props) }

const byProps = {
	'getChannelPermissions,can': PermissionStore,
	transitionToGuild: Router,
	'fetchMessages,sendMessage': MessageActions,
	sendBotMessage: MessageUtil,
	'openLazy,hideActionSheet': ActionSheetCreators,
}

// ---------- Commands, copied from Revenge's registerCommand ----------
let commands = []
function registerCommand(command) {
	command.__bunny = { shouldHide: command.shouldHide }
	spitroast.instead('execute', command, (args, orig) => {
		Promise.resolve(orig.apply(command, args)).then(ret => {
			if (ret && typeof ret === 'object') MessageUtil.sendMessage(args[1].channel.id, ret)
		})
	})
	commands.push(command)
	return () => (commands = commands.filter(c => c !== command))
}
const visibleCommands = () => commands.filter(c => c.__bunny?.shouldHide?.() !== false)

// ---------- UI ----------
const mk = name => {
	const C = props => React.createElement(name, props, props.children)
	C.displayName = name
	return C
}

// Revenge wraps components in lazy proxies with a function as the target, same as here
const lazyFactories = new WeakMap()
function proxyLazy(factory) {
	const dummy = function () {}
	const handler = {}
	for (const name of Object.getOwnPropertyNames(Reflect)) handler[name] = (_, ...args) => Reflect[name](factory(), ...args)
	handler.getOwnPropertyDescriptor = (target, p) =>
		['arguments', 'caller', 'prototype'].includes(p) ? Reflect.getOwnPropertyDescriptor(target, p) : Reflect.getOwnPropertyDescriptor(factory(), p)
	handler.ownKeys = () => [...new Set([...Reflect.ownKeys(factory()), 'arguments', 'caller', 'prototype'])]
	const proxy = new Proxy(dummy, handler)
	lazyFactories.set(proxy, factory)
	return proxy
}
const ActionSheetRow = mk('ActionSheetRow')
ActionSheetRow.Group = mk('ActionSheetRowGroup')
ActionSheetRow.Icon = mk('ActionSheetRowIcon')
const TableRow = mk('TableRow')
TableRow.Icon = mk('TableRowIcon')
const realComponents = {
	ActionSheet: mk('ActionSheet'),
	ActionSheetRow,
	TableRow,
	TableRowTrailingText: mk('TableRowTrailingText'),
	TableRadioGroup: mk('TableRadioGroup'),
	TableRadioRow: mk('TableRadioRow'),
	Text: React.forwardRef((props, ref) => React.createElement('Text', props, props.children)),
	Stack: mk('Stack'),
	TableRowGroup: mk('TableRowGroup'),
	TableSwitchRow: React.memo(mk('TableSwitchRow')), // memo object, React can't call the proxy as a function
	TableRowIcon: mk('TableRowIcon'),
}
realComponents.TableSwitchRow.displayName = 'TableSwitchRow'
realComponents.Text.displayName = 'Text'
const components = {}
for (const k in realComponents) components[k] = proxyLazy(() => realComponents[k])

// Storage that throws on null, like Revenge's
const listeners = new Set()
function useProxy() {
	const [, force] = React.useState(0)
	React.useEffect(() => {
		listeners.add(force)
		return () => listeners.delete(force)
	}, [])
}
const storage = new Proxy({}, {
	set(t, k, v) {
		if (v === null) throw new Error('storage got null for ' + String(k))
		t[k] = v
		listeners.forEach(f => f(x => x + 1))
		return true
	},
})

const toasts = []
const flux = {}
const FluxDispatcher = {
	subscribe: (t, f) => (flux[t] = flux[t] || new Set()).add(f),
	unsubscribe: (t, f) => flux[t]?.delete(f),
	dispatch: p => flux[p.type]?.forEach(f => f(p)),
}
const clipboard = { setString: v => (clipboard.value = v) }

const logs = []
const vendetta = {
	plugin: { id: 'https://396abc.github.io/ShowHiddenThings-Revenge/dist/ShowHiddenThings/', storage },
	logger: {
		log: (...a) => logs.push(['log', a.join(' ')]),
		warn: (...a) => logs.push(['warn', a.join(' ')]),
		error: (...a) => logs.push(['error', a.map(String).join(' ')]),
	},
	patcher: spitroast,
	metro: {
		findByProps: (...p) => byProps[p.join(',')],
		findByName: (name, def = true) => (name === 'RowManager' ? RowManager : name === 'MessagesWrapperConnected' && !def ? MessagesWrapper : name === 'LongPressMessageActionSheet' && !def ? LongPressModule : undefined),
		findByStoreName: name => Stores[name],
		common: { React, ReactNative: { ScrollView: mk('ScrollView'), View: mk('View'), Text: mk('Text') }, constants: { Permissions: { VIEW_CHANNEL } }, FluxDispatcher, clipboard },
	},
	commands: { registerCommand },
	storage: { useProxy },
	ui: { assets: { getAssetIDByName: () => 1 }, toasts: { showToast: (text, icon) => toasts.push(text) } },
}
const sheetsShown = []
global.bunny = {
	metro: { common: { components }, findByFilePath: (p, def) => (p === 'modules/user_profile/native/UserProfileOverflowMenu.tsx' && !def && overflowLoaded ? OverflowMenuModule : undefined) },
	utils: { lazy: { getProxyFactory: p => lazyFactories.get(p) } },
	ui: { sheets: { showSheet: (key, Comp, props) => sheetsShown.push({ key, Comp, props }) } },
}

// ---------- Load plugin exactly like Revenge's evalPlugin ----------
const js = fs.readFileSync(path.join(__dirname, '../dist/ShowHiddenThings/index.js'), 'utf8')
function load() {
	const raw = (0, eval)(`vendetta=>{return ${js}}`)(vendetta)
	const ret = typeof raw === 'function' ? raw() : raw
	return (ret && ret.default) || ret
}
let plugin = load()
plugin.onLoad()

const gen = m => new RowManager().generate({ message: m })
const firstText = row => row.message.content[0].content
const ctx = { channel: { id: CHANNEL, guild_id: GUILD }, guild: { id: GUILD } }
const run = async (name, args = []) => {
	const c = visibleCommands().find(c => c.name === name)
	assert(c, `/${name} not registered or hidden`)
	botMessages.length = 0
	c.execute(args, ctx)
	await new Promise(r => setTimeout(r, 5))
	assert.strictEqual(publicMessages.length, 0, 'something was posted publicly')
	assert.strictEqual(botMessages.length, 1)
	return botMessages[0].content
}

;(async () => {
	await test('bundle is one expression and every patch group loads', () => {
		assert(!js.startsWith('"use strict"'), 'bundle must not start with a directive')
		const failed = logs.filter(l => l[0] === 'error')
		assert.deepStrictEqual(failed, [], JSON.stringify(failed))
		for (const g of ['timeouts in chat', 'mod view', 'profile menu', 'invites paused', 'commands']) assert(logs.some(l => l[1] === `[ShowHiddenThings] ${g}: ok`), g)
		assert(!logs.some(l => l[1].includes('hidden channels')), 'hidden channels should be off by default')
	})

	await test('defaults', () => {
		assert.strictEqual(storage.showTimeouts, true)
		assert.strictEqual(storage.showInvitesPaused, true)
		assert.strictEqual(storage.showModView, true)
		assert.strictEqual(storage.displayStyle, 'inline')
		assert.strictEqual(storage.channelFilter, 0)
		assert.strictEqual(storage.timeoutFirstMessageOnly, true)
		assert.strictEqual(storage.timeoutShowEndTime, true)
		assert.strictEqual(storage.enableCommands, true)
		assert.strictEqual(storage.showHiddenChannels, false)
	})

	await test('timeout line on first message of a group, with time left and end time', () => {
		const row = gen(m1)
		assert.match(firstText(row), /^🔇 Timed out · 4m 1\ds left \(until \d{1,2}:\d\d [AP]M\)\n$/)
		assert.strictEqual(row.message.content[1].content, 'hello', 'original content kept after the line')
	})

	await test('grouped message skipped, new groups get it', () => {
		assert.strictEqual(firstText(gen(m2)), 'hello')
		assert.match(firstText(gen(m4)), /Timed out/)
		assert.match(firstText(gen(m5)), /Timed out/)
	})

	await test('expired and never timed out members untouched', () => {
		assert.strictEqual(firstText(gen(m3)), 'hello')
		assert.strictEqual(firstText(gen(m6)), 'hello')
	})

	await test('every-message mode and no end time', () => {
		storage.timeoutFirstMessageOnly = false
		storage.timeoutShowEndTime = false
		assert.match(firstText(gen(m2)), /^🔇 Timed out · 4m 1\ds left\n$/)
		storage.timeoutFirstMessageOnly = true
		storage.timeoutShowEndTime = true
	})

	await test('timeouts in chat can be switched off', () => {
		storage.showTimeouts = false
		assert.strictEqual(firstText(gen(m1)), 'hello')
		storage.showTimeouts = true
	})

	await test('non-message rows and rows without a guild are left alone', () => {
		const sep = { type: 2 }
		assert.strictEqual(gen({ ...m1, __row: sep }), sep)
		const dmRow = { type: 1, message: { id: 'x', authorId: 'timedout', guildId: null, content: [] } }
		assert.strictEqual(gen({ id: 'x', channel_id: 'dm', author: { id: 'timedout' }, __row: dmRow }).message.content.length, 0)
	})

	await test('/modview shows timeout, join, role, flags, screening', async () => {
		const out = await run('modview', [{ name: 'user', value: 'timedout' }])
		assert.match(out, /\*\*Mod view: Timed Out Guy\*\* \(@timedout_name\)/)
		assert.match(out, /Timed out:\*\* Yes, 4m 1\ds left, ends <t:\d+:f> \(<t:\d+:R>\)/)
		assert.match(out, /Joined server:\*\* <t:\d+:D>/)
		assert.match(out, /Highest role:\*\* Regular \(2 total\)/)
		assert.match(out, /Nickname:\*\* Naughty/)
		assert.match(out, /Pending membership screening:\*\* Yes/)
		assert.match(out, /Flags:\*\* Rejoined the server, Bypasses verification/)
	})

	await test('/modview on someone not timed out and on a non-member', async () => {
		assert.match(await run('modview', [{ name: 'user', value: 'normal' }]), /Timed out:\*\* No/)
		assert.match(await run('modview', [{ name: 'user', value: 'stranger' }]), /isn't a member/)
	})

	await test('/hiddeninfo shows invites paused, DMs paused, raid, safety settings', async () => {
		const out = await run('hiddeninfo')
		assert.match(out, /Invites paused:\*\* Yes, until a mod turns them back on/)
		assert.match(out, /DMs paused:\*\* Yes, until <t:\d+:f>/)
		assert.match(out, /Raid detected:\*\* <t:\d+:R>/)
		assert.match(out, /Verification level:\*\* Medium/)
		assert.match(out, /Explicit media filter:\*\* All members/)
		assert.match(out, /2FA required for mods:\*\* Yes/)
		assert.match(out, /Vanity invite:\*\* discord.gg\/test/)
		assert.match(out, /In Server Discovery:\*\* No/)
	})

	await test('/hiddeninfo uses invites_disabled_until when set', async () => {
		guild.incidentsData.invites_disabled_until = new Date(NOW + 7200000).toISOString()
		assert.match(await run('hiddeninfo'), /Invites paused:\*\* Yes, until <t:\d+:f> \(<t:\d+:R>\)/)
		delete guild.incidentsData.invites_disabled_until
	})

	await test('/timeouts lists active timeouts soonest first', async () => {
		const out = await run('timeouts')
		assert.match(out, /Timed out members \(2\)/)
		assert(out.indexOf('<@timedout>') < out.indexOf('<@later>'))
		assert(!out.includes('<@expired>'))
		assert.match(out, /<@later>: 2d left/)
	})

	await test('commands hide when disabled (Revenge shows on shouldHide() === true)', () => {
		assert.strictEqual(visibleCommands().length, 3)
		storage.enableCommands = false
		assert.strictEqual(visibleCommands().length, 0)
		storage.enableCommands = true
	})

	await test('settings page has every Vencord option, through lazy proxies', () => {
		let tr
		TestRenderer.act(() => { tr = TestRenderer.create(React.createElement(plugin.settings)) })
		const labels = () => tr.root.findAll(n => n.props && n.props.label && (n.props.onValueChange || n.props.value !== undefined)).map(n => n.props.label)
		for (const l of ['Show member timeouts', 'Show invites paused', 'Show Mod View in all servers', 'Next to the name', 'In the long-press menu', 'Only on the first message of a group', 'Show when it ends', 'Show hidden channels (experimental)', 'Enable commands'])
			assert(labels().includes(l), 'missing ' + l)
		assert(!labels().includes('All hidden channels'), 'channel filter should only show when hidden channels is on')
		const radio = () => tr.root.findAll(n => n.props && n.props.title === 'How to display the timeout duration' && n.props.onChange)[0]
		TestRenderer.act(() => radio().props.onChange('tooltip'))
		assert.strictEqual(storage.displayStyle, 'tooltip')
		assert(!labels().includes('Show when it ends'), 'line options hide in tooltip mode')
		TestRenderer.act(() => radio().props.onChange('inline'))
		const hc = tr.root.findAll(n => n.props && n.props.label === 'Show hidden channels (experimental)' && n.props.onValueChange)[0]
		TestRenderer.act(() => hc.props.onValueChange(true))
		assert(labels().includes('Only voice and stage channels with people in them'))
		const filter = tr.root.findAll(n => n.props && n.props.title === 'Which hidden channels to show' && n.props.onChange)[0]
		TestRenderer.act(() => filter.props.onChange('2'))
		assert.strictEqual(storage.channelFilter, 2, 'stored as a number')
		storage.channelFilter = 0
		storage.showHiddenChannels = false
		const text = tr.root.findAll(n => n.props && typeof n.props.children !== 'undefined').some(n => [].concat(n.props.children).join('').includes('Made by 396abc'))
		assert(text)
	})

	const sheetFor = (message, channel = channels[CHANNEL]) => {
		let tr
		TestRenderer.act(() => { tr = TestRenderer.create(LongPressModule.default({ message, channel })) })
		return tr
	}
	const rowsIn = tr => tr.root.findAll(n => n.type && n.type.displayName === 'ActionSheetRow').map(n => n.props)

	await test('long press: no Mod View row (it lives in the profile menu), nothing in inline style', () => {
		assert.deepStrictEqual(rowsIn(sheetFor(m1)).map(r => r.label), ['Reply', 'Copy Text'])
	})

	await test('tooltip style: timeout row after quick actions, tapping it opens Mod View', async () => {
		storage.displayStyle = 'tooltip'
		assert.strictEqual(firstText(gen(m1)), 'hello', 'no line in chat')
		const tr = sheetFor(m1)
		const rows = rowsIn(tr)
		assert.deepStrictEqual(rows.map(r => r.label.replace(/\d+s/, 'Xs')), ['Reply', 'Timed out · 4m Xs left', 'Copy Text'])
		assert.strictEqual(rows[1].variant, 'danger')
		assert.match(rows[1].subLabel, /^Ends \d+ \w+ \d{4}, \d{1,2}:\d\d [AP]M$/)
		assert.deepStrictEqual(rowsIn(sheetFor(m3)).map(r => r.label), ['Reply', 'Copy Text'], 'only for timed out members')
		assert.deepStrictEqual(rowsIn(sheetFor({ ...m1, channel_id: 'dm' }, { id: 'dm', type: 1 })).map(r => r.label), ['Reply', 'Copy Text'], 'not in DMs')
		sheetsShown.length = 0
		ActionSheetCreators.hidden = 0
		rows[1].onPress()
		assert.strictEqual(ActionSheetCreators.hidden, 1, 'long-press menu closed')
		await new Promise(r => setTimeout(r, 320))
		assert.deepStrictEqual(sheetsShown[0].props, { guildId: GUILD, userId: 'timedout' })
		storage.displayStyle = 'inline'
	})

	await test('Mod View sheet shows countdown, member info, server info, copies ID', () => {
		const { Comp, props } = sheetsShown[0]
		let tr
		TestRenderer.act(() => { tr = TestRenderer.create(React.createElement(Comp, props)) })
		const rows = tr.root.findAll(n => n.type && n.type.displayName === 'TableRow').map(n => n.props)
		const get = l => rows.find(r => r.label === l)
		assert.match(rows[0].label, /^Timed out · 4m 1\ds left$/)
		assert.match(get('Joined server').subLabel, /\d+ \w+ \d{4} \(1d ago\)/)
		assert.strictEqual(get('Highest role').subLabel, 'Regular (2 total)')
		assert.strictEqual(get('Flags').subLabel, 'Rejoined the server, Bypasses verification')
		assert.strictEqual(get('Invites paused').subLabel, 'Yes, until a mod turns them back on')
		assert.match(get('DMs paused').subLabel, /^Yes, until .+ \(in 1h\)$|^Yes, until .+ \(in 59m \d+s\)$/)
		get('Copy User ID').onPress()
		assert.strictEqual(clipboard.value, 'timedout')
		assert(toasts.includes('Copied user ID'))
		storage.showInvitesPaused = false
		TestRenderer.act(() => { tr.update(React.createElement(Comp, props)) })
		assert(!tr.root.findAll(n => n.type && n.type.displayName === 'TableRow').some(n => n.props.label === 'Invites paused'))
		storage.showInvitesPaused = true
		TestRenderer.act(() => tr.unmount())
	})

	await test('Mod View sheet for someone not timed out / without member info', () => {
		const { Comp } = sheetsShown[0]
		let tr
		TestRenderer.act(() => { tr = TestRenderer.create(React.createElement(Comp, { guildId: GUILD, userId: 'stranger' })) })
		const labels = tr.root.findAll(n => n.type && n.type.displayName === 'TableRow').map(n => n.props.label)
		assert.strictEqual(labels[0], 'Not timed out')
		assert(labels.includes("Discord hasn't sent this member's info yet"))
		TestRenderer.act(() => tr.unmount())
	})

	const menuItems = props => {
		const tree = OverflowMenuModule.default(props)
		let menu
		const walk = e => { if (!e || typeof e !== 'object') return; if (Array.isArray(e)) return e.forEach(walk); if (e.type === ContextMenu) menu = e; else walk(e.props && e.props.children) }
		walk(tree)
		return menu.props.items
	}

	await test('profile ⋯ menu gets Mod View in its own group, opens the sheet', async () => {
		const items = menuItems({ user: { id: 'timedout' }, guildId: GUILD })
		assert.strictEqual(items.length, 2)
		assert.strictEqual(items[0][0].label, 'Copy ID', 'original items kept')
		assert.strictEqual(items[1][0].label, 'Mod View')
		sheetsShown.length = 0
		items[1][0].action()
		await new Promise(r => setTimeout(r, 320))
		assert.deepStrictEqual(sheetsShown[0].props, { guildId: GUILD, userId: 'timedout' })
	})

	await test('profile menu: flat items, guild from channel, off in DMs and when disabled', () => {
		overflowGrouped = false
		const flat = menuItems({ userId: 'normal', channelId: CHANNEL })
		assert.deepStrictEqual(flat.map(i => i.label), ['Copy ID', 'Mod View'])
		overflowGrouped = true
		assert.strictEqual(menuItems({ user: { id: 'normal' }, channelId: 'dm' }).length, 1, 'no guild, nothing added')
		storage.showModView = false
		assert.strictEqual(menuItems({ user: { id: 'normal' }, guildId: GUILD }).length, 1)
		storage.showModView = true
	})

	await test('invites paused toast once per server', () => {
		toasts.length = 0
		FluxDispatcher.dispatch({ type: 'CHANNEL_SELECT', guildId: GUILD, channelId: CHANNEL })
		FluxDispatcher.dispatch({ type: 'CHANNEL_SELECT', guildId: GUILD, channelId: 'c3' })
		FluxDispatcher.dispatch({ type: 'CHANNEL_SELECT', guildId: 'other', channelId: 'x' })
		FluxDispatcher.dispatch({ type: 'CHANNEL_SELECT', guildId: GUILD, channelId: CHANNEL })
		assert.deepStrictEqual(toasts, ['Invites are paused in Test Server'])
	})

	await test('unload removes every patch and command', () => {
		plugin.onUnload()
		assert.strictEqual(firstText(gen(m1)), 'hello')
		assert.strictEqual(commands.length, 0)
		assert.deepStrictEqual(rowsIn(sheetFor(m1)).map(r => r.label), ['Reply', 'Copy Text'])
		assert.strictEqual(flux.CHANNEL_SELECT.size, 0)
	})

	await test('profile menu patches itself once Discord loads the profile', async () => {
		overflowLoaded = false
		logs.length = 0
		plugin = load()
		plugin.onLoad()
		assert(logs.some(l => l[1] === '[ShowHiddenThings] profile menu: ok'))
		assert.strictEqual(menuItems({ user: { id: 'normal' }, guildId: GUILD }).length, 1, 'not patched yet')
		overflowLoaded = true
		ActionSheetCreators.openLazy(Promise.resolve({ default: () => null }), 'UserProfile', {})
		await new Promise(r => setTimeout(r, 5))
		assert.strictEqual(menuItems({ user: { id: 'normal' }, guildId: GUILD }).length, 2)
		assert(logs.some(l => l[1].includes('profile menu: ok (after first profile open)')))
		plugin.onUnload()
		assert.strictEqual(menuItems({ user: { id: 'normal' }, guildId: GUILD }).length, 1, 'removed on unload')
	})

	await test('long press fallback through openLazy when the module has no name', async () => {
		const realModule = LongPressModule
		LongPressModule = undefined
		storage.displayStyle = 'tooltip'
		plugin = load()
		plugin.onLoad()
		const mod = { default: realModule.default }
		ActionSheetCreators.openLazy(Promise.resolve(mod), 'MessageLongPressActionSheet', {})
		await new Promise(r => setTimeout(r, 5))
		let tr
		TestRenderer.act(() => { tr = TestRenderer.create(mod.default({ message: m1, channel: channels[CHANNEL] })) })
		assert(rowsIn(tr).some(r => /Timed out/.test(r.label)))
		plugin.onUnload()
		LongPressModule = realModule
		storage.displayStyle = 'inline'
	})

	await test('hidden channels: visible in the list, real checks still work, opening is blocked', () => {
		storage.showHiddenChannels = true
		logs.length = 0
		plugin = load()
		plugin.onLoad()
		assert(logs.some(l => l[1] === '[ShowHiddenThings] hidden channels: ok'), JSON.stringify(logs))
		assert.strictEqual(PermissionStore.can(VIEW_CHANNEL, channels[HIDDEN]), true)
		assert.strictEqual(PermissionStore.can(1n << 11n, channels[HIDDEN]), true)
		Router.last = null
		Router.transitionToGuild(GUILD, HIDDEN)
		assert.strictEqual(Router.last, null)
		Router.transitionToGuild(GUILD, CHANNEL)
		assert.deepStrictEqual(Router.last, [GUILD, CHANNEL])
		MessageActions.last = null
		MessageActions.fetchMessages({ channelId: HIDDEN })
		assert.strictEqual(MessageActions.last, null)
		MessageActions.fetchMessages({ channelId: CHANNEL })
		assert.deepStrictEqual(MessageActions.last, { channelId: CHANNEL })
		const el = MessagesWrapper.default({ channel: channels[HIDDEN] })
		const tr = TestRenderer.create(el)
		assert(JSON.stringify(tr.toJSON()).includes('This channel is hidden'))
		assert.strictEqual(MessagesWrapper.default({ channel: channels[CHANNEL] }).type, 'Chat')
		storage.channelFilter = 1
		assert.strictEqual(PermissionStore.can(VIEW_CHANNEL, channels[HIDDEN]), false, 'text channel filtered out')
		assert.strictEqual(PermissionStore.can(VIEW_CHANNEL, channels.v1), true)
		storage.channelFilter = 2
		assert.strictEqual(PermissionStore.can(VIEW_CHANNEL, channels.v1), false, 'empty vc filtered out')
		assert.strictEqual(PermissionStore.can(VIEW_CHANNEL, channels.v2), true)
		storage.channelFilter = 0
		plugin.onUnload()
		assert.strictEqual(PermissionStore.can(VIEW_CHANNEL, channels[HIDDEN]), false)
		storage.showHiddenChannels = false
	})

	for (const [s, n, e] of results) console.log(s, n, s === 'FAIL' ? '\n' + e : '')
	const failed = results.filter(r => r[0] === 'FAIL').length
	console.log(`${results.length - failed}/${results.length} passed`)
	process.exit(failed ? 1 : 0)
})()
