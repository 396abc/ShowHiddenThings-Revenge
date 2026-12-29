// Settings page. Every option from the three Vencord plugins, built with Discord's own mobile
// components through Revenge (the same ones Revenge's own settings pages use).
import { getComponents } from './components'
import { React, ReactNative, storage } from './shared'

const { ScrollView } = ReactNative
const { useProxy } = vendetta.storage
const { getAssetIDByName } = vendetta.ui.assets

// Skip the icon if Discord renamed or removed the asset
function Icon({ name }) {
	const { TableRowIcon } = getComponents()
	const id = getAssetIDByName(name)
	return id && TableRowIcon ? <TableRowIcon source={id} /> : null
}

function Switch({ setting, label, subLabel, icon }) {
	const { TableSwitchRow } = getComponents()
	return (
		<TableSwitchRow
			label={label}
			subLabel={subLabel}
			icon={icon ? <Icon name={icon} /> : undefined}
			value={!!storage[setting]}
			onValueChange={v => (storage[setting] = v)}
		/>
	)
}

// Radio rows only take string values, so numbers are converted back when saved
function Choice({ setting, title, options, numeric }) {
	const { TableRadioGroup, TableRadioRow } = getComponents()
	return (
		<TableRadioGroup
			title={title}
			defaultValue={String(storage[setting])}
			onChange={v => (storage[setting] = numeric ? Number(v) : v)}
		>
			{options.map(([value, label, subLabel]) => (
				<TableRadioRow key={value} label={label} subLabel={subLabel} value={String(value)} />
			))}
		</TableRadioGroup>
	)
}

export default function Settings() {
	useProxy(storage)
	const { Stack, TableRowGroup, Text } = getComponents()

	return (
		<ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 64 }}>
			<Stack spacing={24}>
				<TableRowGroup title="Show Hidden Things">
					<Switch
						setting="showTimeouts"
						icon="ClockWarningIcon"
						label="Show member timeouts"
						subLabel="Shows Discord's timeout icon and how long is left on their messages, even if you can't moderate them"
					/>
					<Switch
						setting="showInvitesPaused"
						icon="LinkIcon"
						label="Show invites paused"
						subLabel="Pops up when you open a server with paused invites (full server info is in /hiddeninfo)"
					/>
					<Switch
						setting="showModView"
						icon="ShieldIcon"
						label="Show Mod View in all servers"
						subLabel="Adds Mod View to the ⋯ menu on profiles: member info plus timeout, kick and ban (greyed out without permission)"
					/>
				</TableRowGroup>

				{storage.showTimeouts && (
					<Choice
						setting="displayStyle"
						title="How to display the timeout duration"
						options={[
							['inline', 'In chat', 'Shown on their messages, like next to the timeout icon on desktop'],
							['tooltip', 'In the long-press menu', "Mobile's version of the tooltip. Long press their message to see it"],
						]}
					/>
				)}

				{storage.showTimeouts && storage.displayStyle === 'inline' && (
					<Choice
						setting="timeoutPosition"
						title="Where to show it"
						options={[
							['name', 'Next to the name', 'Red "59m 05s timeout remaining" where BOT tags go, like Vencord'],
							['line', 'Above the message', 'A line at the top of their message'],
						]}
					/>
				)}

				{storage.showTimeouts && storage.displayStyle === 'inline' && storage.timeoutPosition === 'line' && (
					<TableRowGroup title="Line above the message">
						<Switch
							setting="timeoutFirstMessageOnly"
							icon="ChatIcon"
							label="Only on the first message of a group"
							subLabel="Only where the name shows. Off puts it on every message"
						/>
						<Switch
							setting="timeoutShowEndTime"
							icon="ClockIcon"
							label="Show when it ends"
							subLabel="Adds the end time, e.g. (until 3:45 PM)"
						/>
					</TableRowGroup>
				)}

				<TableRowGroup title="Show Hidden Channels">
					<Switch
						setting="showHiddenChannels"
						icon="LockIcon"
						label="Show hidden channels (experimental)"
						subLabel="Shows channels you can't access. Discord hides most of their names now. Restart Discord after changing"
					/>
				</TableRowGroup>

				{storage.showHiddenChannels && (
					<Choice
						setting="channelFilter"
						numeric
						title="Which hidden channels to show"
						options={[
							[0, 'All hidden channels'],
							[1, 'Only voice and stage channels'],
							[2, 'Only voice and stage channels with people in them'],
						]}
					/>
				)}

				<TableRowGroup title="Commands">
					<Switch
						setting="enableCommands"
						icon="SlashBoxIcon"
						label="Enable commands"
						subLabel="/modview, /hiddeninfo and /timeouts. Replies are only visible to you"
					/>
				</TableRowGroup>

				<Text variant="text-xs/medium" color="text-muted" style={{ textAlign: 'center' }}>
					Made by 396abc. Ported from Vencord's ShowHiddenThings (Dolfies), ShowTimeoutDuration (Ven, Sqaaakoi) and
					ShowHiddenChannels (BigDuck, AverageReactEnjoyer, D3SOX, Ven, Nuckyz, Nickyux, Rini).
				</Text>
			</Stack>
		</ScrollView>
	)
}
