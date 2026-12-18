// Bundles src/ into dist/ShowHiddenThings/index.js and writes the manifest Revenge reads.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'

const out = 'dist/ShowHiddenThings'
mkdirSync(out, { recursive: true })

const result = await build({
	entryPoints: ['src/index.js'],
	bundle: true,
	write: false,
	format: 'iife',
	globalName: '__plugin',
	// Older syntax so Discord's JS engine (Hermes) can eval it
	target: 'es2016',
	jsx: 'transform',
	jsxFactory: 'React.createElement',
	jsxFragment: 'React.Fragment',
	legalComments: 'none',
})

// Revenge runs plugins as `vendetta => { return <code> }`, so the bundle has to be a
// single expression. Strip the `var __plugin =` esbuild adds.
let code = result.outputFiles[0].text.trim()
code = code.replace(/^var __plugin = /, '').replace(/;$/, '')
writeFileSync(`${out}/index.js`, code)

const manifest = {
	name: 'Show Hidden Things',
	description:
		'A vibecoded plugin for Revenge, made by 396abc, adapting ShowHiddenThings, ShowTimeoutDuration and ShowHiddenChannels from Vencord. ' +
		'See who is timed out and how long they have left, mod view info with /modview, paused invites and server safety settings with /hiddeninfo, ' +
		'all timeouts with /timeouts, and hidden channels. ' +
		'Original plugins by Dolfies, Ven, Sqaaakoi, BigDuck, AverageReactEnjoyer, D3SOX, Nuckyz, Nickyux and Rini (Vencord). ' +
		"Mobile references: Palm's show-timeout-duration (Revenge Next) and cloudburst's hidden-channels (Vendetta).",
	authors: [{ name: '396abc' }],
	main: 'index.js',
	// Revenge only re-downloads the plugin when this changes
	hash: createHash('sha256').update(code).digest('hex'),
	vendetta: { icon: 'ClockWarningIcon' },
}
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest, null, 2) + '\n')

console.log(`built ${out} (${code.length} bytes)`)
