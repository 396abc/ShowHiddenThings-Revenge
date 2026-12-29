# Show Hidden Things for Revenge

A vibecoded plugin for [Revenge](https://github.com/revenge-mod) (Discord on Android), made by **396abc**. It's a port of three Vencord plugins that show you things Discord already sends to your phone but normally only shows to mods.

## Install

In Revenge, go to **Settings → Plugins → +** and paste:

```
https://396abc.github.io/ShowHiddenThings-Revenge/dist/ShowHiddenThings/
```

Keep the slash at the end.

## What it does

**Mod View** (ShowHiddenThings "Show Mod View in all servers")
Tap **⋯** on anyone's profile in a server and tap **Mod View**. It shows what mods see about the member: timeout with a live countdown, join date, account age, nickname, highest role, boosting, pending membership screening, unusual DM activity and member flags (rejoined, bypasses verification, AutoMod quarantine).

Below that are **Timeout / Remove Timeout, Kick and Ban**. They're greyed out with the reason when you can't use them: missing permission, their highest role is the same as or above yours, the server owner, or yourself. Each one asks for an optional audit log reason before it goes through. They send the same requests Discord's own buttons do, so Discord still checks your permissions.

**Timeouts** (ShowHiddenThings "Show member timeouts" + ShowTimeoutDuration)
Like Vencord: Discord's own timeout icon next to the name of anyone timed out, then a red `59m 05s timeout remaining` that counts down live. It's on every message group from them in the open channel, including ones sent before the timeout, and disappears when the timeout ends. The countdown uses the tag spot next to the name (where BOT and APP tags go), in Discord's own red for your theme.

Vencord's "How to display the timeout duration" option is here too:
- **In chat** (default): next to the name. You can switch it to a line above the message instead, with options for every message and the end time.
- **In the long-press menu**: mobile's version of the tooltip. Long press their message and the time left is at the top. Tap it to open Mod View.

**Invites paused** (ShowHiddenThings "Show invites paused")
A toast pops up the first time you open a server with paused invites. `/hiddeninfo` has the full server safety info.

**Hidden channels** (ShowHiddenChannels, experimental, off by default)
Shows channels you can't access and who's in hidden voice channels, with Vencord's "Which hidden channels to show" option (all, voice/stage only, voice/stage with people in them). Opening one shows a lock screen with whatever Discord still sends. Discord now hides the name and topic of most of these, same as on Vencord. Restart Discord after turning it on or off.

**Commands** (extra)
`/modview @user`, `/hiddeninfo` (full server safety settings and feature list) and `/timeouts` (every timed out member Discord has loaded). Replies are only visible to you.

## What's different from Vencord

| Vencord | Here | Why |
|---|---|---|
| Live countdown next to the timeout icon | Live countdown in the tag spot next to the name | Mobile chat is drawn natively and classic Revenge can't add native views like Revenge Next does. Messages are redrawn every second instead, the same way Revenge Next's message logger refreshes rows |
| Timeout tooltip | Row in the long-press menu | No hover on a phone |
| Discord's own Mod View item forced on | Mod View in the profile ⋯ menu, opening the plugin's own sheet | Discord mobile has no Mod View page at all (mods only get timeout/kick/ban buttons), so it's rebuilt with Discord's mobile components |
| Invites paused tooltip in the server list | Toast + /hiddeninfo | Mobile's server list has no tooltips |
| "Mod view on yourself" | Works | Same |
| Hidden channels display mode (lock icon vs muted eye icon) | Not available | The mobile channel list is drawn natively |
| Server Discovery filters | Not included | Mobile discovery works differently |

## If something breaks

Every part logs whether it loaded. With Termux on a rooted phone:

```
su -c "logcat -d" | grep ShowHiddenThings
```

You'll see `[ShowHiddenThings] timeouts in chat: ok` and so on. `timeout icon fields:` shows which field turned on Discord's timeout icon. If it says `none`, the line after it lists what the row has. If one says `failed`, that's the part Discord changed. Open an issue with that line.

## Building

You need Node.js.

```
npm install
npm run build   # makes dist/ShowHiddenThings/index.js and manifest.json
npm test        # loads the plugin in a fake Revenge and checks every feature
```

| File | What's in it |
|---|---|
| `src/index.js` | Starts and stops everything |
| `src/shared.js` | Settings, module finders, time helpers |
| `src/info.js` | Reads member and server info |
| `src/timeouts.js` | Timeout line in chat |
| `src/modView.jsx` | Mod View sheet and the long-press timeout row |
| `src/actions.js` | Timeout, kick and ban, with permission checks |
| `src/profile.jsx` | Mod View in the profile ⋯ menu |
| `src/invites.js` | Invites paused toast |
| `src/commands.js` | /modview, /hiddeninfo, /timeouts |
| `src/hiddenChannels.jsx` | Hidden channels and the lock screen |
| `src/settings.jsx` | Settings page |
| `src/components.js` | Unwraps Revenge's lazy components so the settings page doesn't crash |

## Pushing an update from your phone (Termux)

Grabs the newest `ShowHiddenThings-Revenge*.zip` from Downloads, extracts it into the repo and pushes:

```
cd ~/ShowHiddenThings-Revenge && Z="$(ls /storage/emulated/0/Download/ShowHiddenThings-Revenge*.zip | sort -V | tail -1)" && echo "Using $Z" && unzip -o "$Z" && git add -A && { git commit -m "Update" || true; } && git push
```

GitHub Pages updates about a minute later. Restart Discord and Revenge picks up the new version.

## Credits

- **ShowHiddenThings** for Vencord: Dolfies
- **ShowTimeoutDuration** for Vencord: Ven and Sqaaakoi
- **ShowHiddenChannels** for Vencord: BigDuck, AverageReactEnjoyer, D3SOX, Ven, Nuckyz, Nickyux and Rini
- **show-timeout-duration** and **message-logger** for Revenge Next by Palm, used as references for mobile chat rows and the long-press menu
- **hidden-channels** for Vendetta by cloudburst, used as a reference for hidden channels on mobile
- **Revenge**, for the mod itself

## License

GPL-3.0, same as Vencord and Revenge. See [LICENSE](LICENSE).
