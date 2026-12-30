import { size, type Piece, type Building, type Pos } from './island.ts'
// One projection, shared by the terrain, water, selection and pointer coordinates.
export const terrain = { x: 768, y: 354, scale: 2.96, width: 1536, height: 1024 }
export const ground = (x: number, y: number) => ({
  x: 768 + (x - terrain.x) * terrain.scale,
  y: 451 + (y - terrain.y) * terrain.scale,
})
export const mid = ground(terrain.width / 2, terrain.height / 2)
export const wideZoom = (w: number, h: number) =>
  Math.min((0.89 * w) / terrain.width, (0.89 * h) / terrain.height) / terrain.scale
export const widthOf = (b: Piece) =>
  size[b.kind] *
  (b.kind < 3 ? 40 : b.kind === 3 ? 33 : b.kind === 10 ? 42 : b.kind === 9 ? 21 : b.kind >= 8 ? 36 : 35)
export const anchor = (b: Piece) => (b.kind < 3 ? 0.551 : b.kind >= 11 ? 0.87 : b.kind >= 8 ? 0.8 : 0.76)
// Relative to the base width. The upgrade preview uses exactly the same sockets.
export function additions(b: Building) {
  if (b.kind === 4)
    return [
      { k: 'spire2', x: -0.35, y: 0.105, w: 0.24 },
      { k: 'spire2', x: 0.35, y: 0.11, w: 0.24 },
      { k: 'cradle', x: 0, y: 0.19, w: 0.4 },
    ].slice(0, Math.max(0, b.level - 1))
  const farm = b.kind === 3
  if (b.kind > 3 || b.level < 2) return []
  return [
    {
      k: farm ? 'e0' : 'spire' + b.element,
      x: farm ? 0.34 : 0.205,
      y: farm ? -0.07 : -0.087,
      w: farm ? 0.51 : 0.245,
    },
    { k: farm ? 'b8' : 'e5', x: -0.31, y: farm ? 0.145 : -0.043, w: farm ? 0.32 : 0.138 },
    {
      k: farm ? 'e8' : 'spire' + b.element,
      x: farm ? -0.35 : -0.19,
      y: farm ? -0.032 : -0.095,
      w: farm ? 0.18 : 0.212,
    },
    { k: farm ? 'e2' : 'e8', x: farm ? 0.35 : 0.336, y: farm ? 0.09 : 0.012, w: farm ? 0.37 : 0.071 },
  ].slice(0, b.level - 1)
}
export function markerVisible(rendered: boolean, base: Pos, w: number, h: number, width: number) {
  return rendered && width >= 36 && base.x >= 0 && base.x <= w && base.y > 0 && base.y < h
}
