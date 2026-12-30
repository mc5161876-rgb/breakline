// Makes solo-game/, a copy of Breakline that plays in one browser tab with no server: practice, bots and the God Bot.
// Any website that can hold plain files can serve it. Playing with friends still needs server.js.
// node build-solo.js
import { build } from 'esbuild'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { bundleClient } from './bundle-client.js'
import { gameLibraries } from './server.js'

const out = 'solo-game'
await rm(out, { recursive: true, force: true })
await mkdir(`${out}/utils`, { recursive: true })
for (const [path, file] of gameLibraries()) await cp(file, out + path)
await writeFile(`${out}/GLTFLoader.js`, (await readFile(`${out}/GLTFLoader.js`, 'utf8')).replaceAll("'../utils/", "'./utils/"))
await writeFile(`${out}/client.js`, await bundleClient())
const node = new URL('solo/node.js', import.meta.url).pathname, ws = new URL('solo/ws.js', import.meta.url).pathname
await build({ entryPoints: ['solo/rules.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: `${out}/rules.js`, alias: { ws, 'node:crypto': node, 'node:zlib': node, 'node:worker_threads': node, 'node:timers/promises': node } })
// The texture worker is a module of its own.
await build({ entryPoints: ['public/kit-surface.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: `${out}/kit-surface.js` })
for (const name of await readdir('public')) if (!/\.js$|^index\.html$|^listen/.test(name)) await cp(`public/${name}`, `${out}/${name}`)
await cp('solo/page.js', `${out}/page.js`)
await cp('public/build.js', `${out}/build.js`)
await cp('notices', `${out}/notices`, { recursive: true })
const html = (await readFile('public/index.html', 'utf8'))
  .replace(/<a id="(?:review|hear-steps)"[^>]*>[^<]*<\/a>/g, '')
  .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  .replace('>Private match<', '>Solo play<')
  .replace(/<html\b/, '<html data-solo')
  .replace('<head>', '<head>\n    <script src="./page.js"></script>')
await writeFile(`${out}/index.html`, html)
