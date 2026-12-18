// Show Hidden Things for Revenge, by 396abc.
// Based on Vencord's ShowHiddenThings (Dolfies), ShowTimeoutDuration (Ven, Sqaaakoi) and
// ShowHiddenChannels (BigDuck, AverageReactEnjoyer, D3SOX, Ven, Nuckyz, Nickyux, Rini).
// Mobile references: Palm's show-timeout-duration and message-logger for Revenge Next,
// and cloudburst's hidden-channels for Vendetta.
// Licensed under GPL-3.0, like Vencord.
import { registerCommands } from './commands'
import { patchHiddenChannels } from './hiddenChannels'
import { patchInvitesPaused } from './invites'
import { patchModView } from './modView'
import { patchProfile } from './profile'
import Settings from './settings'
import { initStorage, logger, safely, storage, unpatchAll } from './shared'
import { patchTimeouts } from './timeouts'

export default {
	onLoad() {
		initStorage()

		// Settings are read live, so these load even when switched off and just do nothing.
		// Hidden channels is the exception: it only loads when on, since it changes permission checks.
		safely('timeouts in chat', patchTimeouts)
		safely('mod view', patchModView)
		safely('profile menu', patchProfile)
		safely('invites paused', patchInvitesPaused)
		safely('commands', registerCommands)
		if (storage.showHiddenChannels) safely('hidden channels', patchHiddenChannels)

		logger.log('[ShowHiddenThings] loaded')
	},
	onUnload() {
		unpatchAll()
	},
	settings: Settings,
}
