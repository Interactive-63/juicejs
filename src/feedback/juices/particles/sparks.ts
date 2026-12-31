// Sparks: quick streaks flung out from the pointer in every direction, gone in a blink.
import type { FiredDef } from '../../../core/registry.js'
import { emit, type ParticleParams } from './emit.js'

export const sparks: FiredDef<ParticleParams> = {
  name: 'sparks',
  kind: 'fired',
  defaults: {
    count: 10,
    speed: [300, 600],
    angle: 0,
    spread: 360,
    gravity: 0,
    drag: 6,
    life: [180, 320],
    size: [6, 14],
    shape: 'line',
    colors: 'auto',
    at: 'pointer',
  },
  args: ['count'],
  scales: ['count'],
  raw: ['speed', 'life', 'size'],
  reduced: 'reduce',
  play: emit,
}
