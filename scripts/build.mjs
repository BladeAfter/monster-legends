import './media.mjs'
import { build } from 'esbuild'
import { cp, mkdir, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
await rm('dist', { recursive: true, force: true })
await mkdir('dist/public', { recursive: true })
const common = {
  bundle: true, format: 'esm', target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
}
await Promise.all([
  cp('public/art', 'dist/public/art', { recursive: true }),
  cp('public/mythic-cache.js','dist/public/mythic-cache.js'),
 cp('app/index.html', 'dist/public/index.html'),
  build({ ...common, entryPoints:{game:'app/main.tsx'},outdir:'dist/public',splitting:true,chunkNames:'chunks/[name]-[hash]',
    jsx: 'automatic', minify: true, external: ['/art/*'] }),
  build({ ...common, entryPoints: ['server/worker.ts'], outfile: 'dist/worker.mjs',
    platform: 'neutral' }),
])
