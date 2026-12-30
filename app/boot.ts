type App = {
  onEvent?: (name: string, fn: () => void) => void
  offEvent?: (name: string, fn: () => void) => void
  ready: () => void
  expand: () => void
  isVersionAtLeast: (s: string) => boolean
  requestFullscreen: () => void
  initData: string
}
let init: Promise<Record<string, string>> | undefined
export function headers() {
  if (!init)
    init = (async (): Promise<Record<string, string>> => {
      const get = () => (window as Window & { Telegram?: { WebApp: App } }).Telegram?.WebApp
      if (!get()?.initData && !location.hash.includes('tgWebAppData=')) return {}
      if (!get())
        await new Promise<void>((ok, fail) => {
          const s = document.createElement('script')
          s.onload = () => ok()
          s.onerror = () => fail(Error('Reabra pelo Telegram.'))
          s.src = 'https://telegram.org/js/telegram-web-app.js'
          document.head.appendChild(s)
        })
      const w = get()
      if (!w?.initData) throw Error('Reabra pelo Telegram.')
      w.ready()
      w.expand()
      try {
        if (w.isVersionAtLeast('8.0')) w.requestFullscreen()
      } catch {}
      return { 'x-telegram-init-data': w.initData }
    })().catch((err) => {
      init = undefined
      throw err
    })
  return init
}

export function telegramPresence(suspend: (v: boolean) => void) {
  const app = (window as Window & { Telegram?: { WebApp: App } }).Telegram?.WebApp
  const on = () => suspend(false),
    off = () => suspend(true)
  app?.onEvent?.('activated', on)
  app?.onEvent?.('deactivated', off)
  return () => {
    app?.offEvent?.('activated', on)
    app?.offEvent?.('deactivated', off)
  }
}
