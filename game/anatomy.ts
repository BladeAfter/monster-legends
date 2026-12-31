import { bambooLegs } from './bamboo.ts'
import { stage } from './lore.ts'
export type Limb = [number, number, number, number, number, number, number, number?]
export type Joint = [number, number]
export type Skeleton = {
  legs: Limb[]
  head: [number, number, number, number, number, number, number, number]
  tail?: Joint
  wing?: Joint
}
// Coordinates as percentages of the uncropped species texture. Each form
// has its own eye centre and its own visible contacts, ordered back to front.
// A three-quarter pose can hide the far rear leg behind the haunch.
export const landmarks = [
  [[71, 35, 79, 24, 70, 15], [], [], []], // Bamboo
  [
    [64, 31, 82, 28, 85, 24],
    [20, 49, 73],
    [23, 47, 66, 88],
    [20, 46, 58, 91],
  ], // Pyro
  [
    [70, 40, 84, 31, 86, 30],
    [30, 60, 77],
    [26, 61, 81],
    [33, 63, 87],
  ], // Aquaris
  [
    [54, 38, 78, 34, 76, 42],
    [15, 38, 55, 77],
    [14, 42, 53, 72],
    [14, 31, 52, 76],
  ], // Rockhorn
  [
    [75, 32, 85, 23, 87, 31],
    [28, 51, 64, 77],
    [19, 51, 77],
    [26, 47, 70, 89],
  ], // Voltix
  [
    [75, 48, 86, 32, 88, 25],
    [43, 64, 80],
    [23, 54, 80, 89],
    [48, 69, 78, 90],
  ], // Frostpaw
  [
    [64, 34, 81, 23, 78, 25],
    [54, 75],
    [65, 88],
    [65, 83],
  ], // Solaris
  [
    [73, 43, 87, 44, 77, 41],
    [39, 65, 85],
    [24, 47, 63, 89],
    [25, 43, 55, 89],
  ], // Nyx
  [
    [72, 39, 85, 44, 87, 43],
    [31, 61, 81],
    [25, 50, 61, 85],
    [23, 49, 65, 82],
  ], // Bronzélio
  [
    [72, 36, 83, 24, 85, 24],
    [42, 66, 83],
    [40, 56, 68, 90],
    [38, 60, 76, 92],
  ], // Cosmora
  [
    [70, 35, 85, 23, 83, 23],
    [42, 66, 82],
    [31, 54, 78, 90],
    [38, 57, 75, 90],
  ], // Aérion
  [
    [72, 46, 82, 35, 89, 24],
    [24, 50, 63, 79],
    [16, 46, 71, 89],
    [20, 47, 64, 86],
  ], // Braseiro
  [
    [57, 41, 63, 32, 60, 41],
    [17, 38, 56, 68],
    [16, 35, 49, 66],
    [18, 38, 59],
  ], // Magmoth
  [[64, 34, 71, 26, 73, 30], [], [], []], // Abysscale
  [
    [75, 44, 85, 29, 89, 35],
    [12, 34, 44, 75],
    [14, 43, 54, 82],
    [15, 41, 51, 86],
  ], // Thornback
  [
    [74, 32, 83, 29, 87, 21],
    [19, 46, 60, 78],
    [22, 44, 66, 85],
    [19, 45, 65, 88],
  ], // Stormfang
  [
    [72, 53, 86, 35, 86, 33],
    [49, 68, 84],
    [39, 58, 78, 91],
    [60, 72, 83, 95],
  ], // Moonveil
  [
    [70, 37, 81, 25, 84, 23],
    [14, 39, 51, 70],
    [8, 48, 72, 86],
    [30, 53, 76, 88],
  ], // Crystalis
  [[64, 55, 72, 48, 68, 52], [], [], []], // Ironclaw
  [[60, 21, 77, 22, 79, 23], [], [], []], // Sandwyrm
  [
    [68, 33, 80, 29, 84, 23],
    [14, 41, 62, 77],
    [17, 51, 75, 87],
    [17, 41, 63, 85],
  ], // Soulhorn
  [[52, 46, 56, 38, 60, 35], [], [], []], // Nebulon
  [
    [70, 35, 81, 34, 79, 32],
    [23, 46, 59, 75],
    [23, 42, 64, 81],
    [24, 47, 69, 85],
  ], // Venomcrest
  [
    [70, 40, 82, 32, 86, 23],
    [40, 65, 83],
    [31, 57, 74, 91],
    [39, 54, 73, 90],
  ], // Chronovar
]

// Root of each wing fan, from cub to adult. The two dragons carry
// their wings high, the phoenix and moth open from the shoulders.
const fans: Record<number, Joint[]> = {
  6: [
    [57, 65],
    [66, 51],
    [63, 47],
  ],
  7: [
    [45, 62],
    [47, 53],
    [52, 49],
  ],
  9: [
    [47, 63],
    [54, 46],
    [58, 45],
  ],
  10: [
    [48, 61],
    [55, 48],
    [53, 47],
  ],
  16: [
    [55, 63],
    [58, 48],
    [60, 49],
  ],
  23: [
    [49, 61],
    [54, 44],
    [53, 44],
  ],
}
const tails: Record<number, Joint> = {
  1: [34, 68],
  2: [40, 53],
  4: [32, 59],
  5: [49, 56],
  8: [27, 59],
  11: [28, 64],
  13: [42, 75],
  15: [34, 61],
  18: [29, 55],
  19: [41, 79],
  20: [34, 58],
  22: [33, 64],
}
export function skeleton(id: number, l: number): Skeleton {
  const age = stage(l),
    row = landmarks[id],
    eye = row[0][age * 2],
    height = row[0][age * 2 + 1]
  const feet = row[age + 1]
  const legs =
    id === 0
      ? bambooLegs(age)
      : feet.map((x, k): Limb => {
          const index = feet.length === 2 ? k + 2 : feet.length === 3 && k > 0 ? k + 1 : k
          const span = Math.min(14, (x - (feet[k - 1] ?? -24)) / 2, ((feet[k + 1] ?? 124) - x) / 2)
          const shoulder = id === 17 || id === 20 ? 61 : id === 14 || id === 8 ? 75 : id === 2 ? 64 : 68
          return [index, x, shoulder, x, 100, Math.max(x - span, 0), Math.min(x + span, 100), span * 2]
        })
  const neck = eye - (age ? 15 : 19),
    base = height + (age ? 14 : 19)
  // Neck pivot, eye, rear and lower extents of the head blend.
  return {
    legs,
    head: [neck, base, eye, height, Math.max(0, neck - 14), height, eye, Math.min(85, base + 17)],
    tail: tails[id],
    wing: fans[id]?.[age],
  }
}
