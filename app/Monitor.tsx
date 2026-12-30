'use client'
import { tr } from '../game/i18n'
import { useState, useEffect } from 'react'
import { names, quality, stats, curtain } from '../game/quality'
export const weight = (v: number) =>
  v >= 1000000 ? (v / 1000000).toFixed(2) + ' MB' : Math.ceil(v / 1000) + ' kB'
export function Monitor() {
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => {
      if (!curtain()) tick(performance.now())
    }, 950)
    return () => clearInterval(t)
  }, [])
  return (
    <output className="meter">
      {tr(stats.scene || 'Motor')} · {tr(names[quality.base])} · {quality.fps} {tr('máx.')}
      <br />
      {stats.fps.toFixed(1)} {tr('FPS · média')} {stats.average.toFixed(1)}
      <br />
      CPU {stats.ms.toFixed(2)} ms · {tr(stats.rtt ? Math.round(stats.rtt) + ' ms de rede' : 'sem amostra')}
      <br />
      {stats.draws} {tr('desenhos ·')} {stats.objects} {tr('sprites ·')} {stats.particles} {tr('partículas')}
      <br />
      {tr('Imagens ≈')} {weight(stats.decoded)} {tr('· Rede')} {weight(stats.bytes)}
    </output>
  )
}
