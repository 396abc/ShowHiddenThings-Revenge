// Invites paused, from ShowHiddenThings "showInvitesPaused".
// Desktop shows it as a tooltip in the server list. Mobile's server list has no tooltips, so this
// shows a toast the first time you open a server with paused invites. It's also in Mod View.
import { invitesPausedUntil } from './info'
import { addUnpatch, localDate, storage, Stores } from './shared'

const { getAssetIDByName } = vendetta.ui.assets

export function invitesPausedText(guild, now = Date.now()) {
	const until = invitesPausedUntil(guild, now)
	if (!until) return null
	return until === Infinity
		? `Invites are paused in ${guild.name}`
		: `Invites are paused in ${guild.name} until ${localDate(until, 'f', now)}`
}

export function patchInvitesPaused() {
	const { FluxDispatcher } = vendetta.metro.common
	if (!FluxDispatcher?.subscribe) throw new Error('FluxDispatcher not found')

	const shown = new Set()
	let lastGuild

	const onSelect = ({ guildId }) => {
		if (!storage.showInvitesPaused || !guildId || guildId === lastGuild) return
		lastGuild = guildId
		if (shown.has(guildId)) return

		const text = invitesPausedText(Stores.GuildStore?.getGuild(guildId))
		if (!text) return
		shown.add(guildId)
		vendetta.ui.toasts.showToast(text, getAssetIDByName('LinkIcon'))
	}

	FluxDispatcher.subscribe('CHANNEL_SELECT', onSelect)
	addUnpatch(() => FluxDispatcher.unsubscribe('CHANNEL_SELECT', onSelect))
}
