import './media.mjs'
import { build } from 'esbuild'
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { client, common } from './client.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
async function publishAssets() {
  await rm('dist/public', { recursive: true, force: true })
  await mkdir('dist/public/chunks', { recursive: true })
  const files = await client(root)
  await Promise.all([
    cp('public/art', 'dist/public/art', { recursive: true }),
    cp('public/mythic-cache.js', 'dist/public/mythic-cache.js'),
    ...Array.from(files, ([path, bytes]) => writeFile('dist/public' + path, bytes)),
  ])
}

await Promise.all([
  process.argv.includes('--server-only') ? undefined : publishAssets(),
  build({ ...common, entryPoints: ['server/worker.ts'], outfile: 'dist/worker.mjs', platform: 'neutral' }),
])
