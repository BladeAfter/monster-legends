// The preview and the deployable site compile the same entry points.
import { context, build } from 'esbuild'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { resolve, relative, sep } from 'node:path'

export const common = {
  bundle: true,
  format: 'esm',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
}

export async function client(root, live = false) {
  const outdir = resolve(root, 'dist/public')
  const config = {
    ...common,
    absWorkingDir: root,
    entryPoints: { game: 'app/main.tsx' },
    outdir,
    write: false,
    splitting: true,
    chunkNames: 'chunks/[name]-[hash]',
    jsx: 'automatic',
    minify: true,
    external: ['/art/*'],
  }
  const htmlPath = resolve(root, 'app/index.html')
  let current, previous
  async function install(result) {
    if (result.errors.length) return
    const html = await readFile(htmlPath, 'utf8')
    const hash = createHash('sha256').update(html)
    const files = new Map()
    for (const file of result.outputFiles) {
      const key = relative(outdir, file.path).split(sep).join('/')
      hash.update(key).update(file.contents)
      files.set('/' + key, file.contents)
    }
    const version = hash.digest('hex').slice(0, 16)
    if (current?.version === version) return
    let page = html.replace(/\/game\.(js|css)"/g, '/game.$1?v=' + version + '"')
    if (live)
      page = page.replace(
        '</body>',
        `<script>
      // Check only after an editor update or while the preview is visible.
      async function checkBuild() {
        if(document.hidden) return
        try {
          const r=await fetch('/',{method:'HEAD',cache:'no-store'})
          const next=r.headers.get('X-Preview-Build')
          if(r.ok && next && next !== '${version}') location.reload()
        } catch {}
      }
      document.addEventListener('visibilitychange',checkBuild)
      setInterval(checkBuild,7000)
    </script></body>`,
      )
    files.set('/index.html', Buffer.from(page))
    previous = current
    current = { version, files }
  }
  if (!live) {
    await install(await build(config))
    return current.files
  }
  const ctx = await context({
    ...config,
    plugins: [
      {
        name: 'refresh-preview',
        setup(b) {
          b.onLoad({ filter: /[\\/]app[\\/]main\.tsx$/ }, async ({ path }) => ({
            contents: await readFile(path, 'utf8'),
            loader: 'tsx',
            watchFiles: [htmlPath],
          }))
          b.onEnd(install)
        },
      },
    ],
  })
  try {
    await ctx.rebuild()
    await ctx.watch()
  } catch (error) {
    await ctx.dispose()
    throw error
  }
  return {
    get version() {
      return current.version
    },
    // An in-flight page can finish loading its chunks across a rebuild.
    asset(path, version) {
      if (previous && previous.version === version) return previous.files.get(path)
      return current.files.get(path) ?? previous?.files.get(path)
    },
    close: () => ctx.dispose(),
  }
}
