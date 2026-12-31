// Confetti: a fountain of turning paper strips in festive colours, from the target's centre.
import type { FiredDef } from '../../../core/registry.js'
import { emit, type ParticleParams } from './emit.js'

export const confetti: FiredDef<ParticleParams> = {
  name: 'confetti',
  kind: 'fired',
  defaults: {
    count: 60,
    speed: [300, 700],
    angle: -90,
    spread: 70,
    gravity: 900,
    drag: 1.5,
    life: [1400, 2200],
    size: [6, 10],
    shape: 'strip',
    colors: ['#ff5e5b', '#ffb400', '#3ddc97', '#3a86ff', '#b15eff', '#ff70a6'],
    at: 'center',
  },
  args: ['count'],
  scales: ['count'],
  raw: ['speed', 'life', 'size'],
  reduced: 'reduce',
  play: emit,
}
