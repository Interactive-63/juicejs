// Burst: a ring of small dots in the target's own colour, from the pointer.
import type { FiredDef } from '../../../core/registry.js'
import { emit, type ParticleParams } from './emit.js'

export const burst: FiredDef<ParticleParams> = {
  name: 'burst',
  kind: 'fired',
  defaults: {
    count: 14,
    speed: [120, 320],
    angle: -90,
    spread: 360,
    gravity: 600,
    drag: 2,
    life: [400, 700],
    size: [3, 6],
    shape: 'circle',
    colors: 'auto',
    at: 'pointer',
  },
  args: ['count'],
  scales: ['count'],
  raw: ['speed', 'life', 'size'],
  reduced: 'reduce',
  play: emit,
}
