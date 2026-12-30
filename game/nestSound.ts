import { quality, curtain, audioVolume } from './quality'
import { url, offlineMusic } from './media'
import { prefs } from './care'
export class NestSound {
  ctx?: AudioContext
  effects?: AudioBuffer
  enabled = true
  stopped = false
  sync = () => {
    if (!this.ctx || this.stopped) return
    if (curtain() || !this.enabled) void this.ctx.suspend().catch(() => {})
    else void this.ctx.resume().catch(() => {})
  }
  start() {
    if (!window.AudioContext || this.stopped || !this.enabled) return
    if (this.ctx) {
      this.sync()
      return
    }
    const ctx = (this.ctx = new AudioContext())
    document.addEventListener('visibilitychange', this.sync)
    window.addEventListener('origins:visibility', this.sync)
    this.sync()
    const decode = (k: string) =>
      fetch(url(k + '.mp3'))
        .then((r) => r.arrayBuffer())
        .then((d) => ctx.decodeAudioData(d))
    if (quality.data > 0 && prefs.fx && [2, 4, 6].some(audioVolume))
      decode('nest')
        .then((b) => (this.effects = b))
        .catch(() => {})
    if (prefs.music && audioVolume(1) && (quality.data >= 2 || offlineMusic()))
      decode('dawn')
        .then((buffer) => {
          if (this.stopped || !prefs.music) return
          const node = ctx.createBufferSource(),
            gain = ctx.createGain()
          node.buffer = buffer
          node.loop = true
          gain.gain.value = 0.23 * audioVolume(1)
          node.connect(gain).connect(ctx.destination)
          node.start()
        })
        .catch(() => {})
  }
  play(n: number, rate = 1) {
    const ctx = this.ctx
    const level = audioVolume(n >= 4 ? 2 : n === 0 ? 4 : 6)
    if (
      !level ||
      curtain() ||
      !prefs.fx ||
      !this.enabled ||
      !ctx ||
      !this.effects ||
      this.stopped ||
      document.hidden
    )
      return
    const source = ctx.createBufferSource(),
      vol = ctx.createGain()
    source.buffer = this.effects
    source.playbackRate.value = rate
    vol.gain.setValueAtTime(level * (n === 0 ? 0.23 : 0.55), ctx.currentTime)
    vol.gain.linearRampToValueAtTime(0.001, ctx.currentTime + 1.42 / rate)
    source.connect(vol).connect(ctx.destination)
    source.start(0, n * 1.5, 1.45)
  }
  call(i: number) {
    this.play(
      [4, 5, 5, 5, 4, 4, 5, 5, 4, 6, 6, 5, 5, 6, 4, 5, 6, 4, 5, 5, 6, 6, 4, 5][i],
      [
        1.04, 1.38, 1.7, 0.84, 1.72, 0.87, 1.08, 0.72, 0.68, 0.93, 1.34, 1.23, 0.56, 0.84, 0.73, 1.11, 1.6,
        1.44, 1.53, 0.69, 1.21, 0.77, 1.63, 0.48,
      ][i],
    )
  }
  dispose() {
    document.removeEventListener('visibilitychange', this.sync)
    window.removeEventListener('origins:visibility', this.sync)
    this.stopped = true
    void this.ctx?.close().catch(() => {})
  }
}
