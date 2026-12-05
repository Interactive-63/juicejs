// Seeded random numbers: one root generator, and sub-generators drawn from it so runs do not disturb each other.
import { config } from './config.js'

const UINT32_RANGE = 2 ** 32

let root: (() => number) | undefined
let rootSeed: number | undefined

// A small, fast generator of numbers from 0 up to 1. The same seed always gives the same sequence.
export function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE
  }
}

// The root generator. It is seeded on first use from the configured seed, or by chance without one,
// and seeded again whenever the configured seed changes.
function rootRandom(): () => number {
  const { seed } = config()
  if (!root || seed !== rootSeed) {
    rootSeed = seed
    root = mulberry32(seed ?? Math.random() * UINT32_RANGE)
  }
  return root
}

// A generator with its own sub-seed from the root, so how many numbers one run draws never changes another's.
export function subRandom(): () => number {
  return mulberry32(rootRandom()() * UINT32_RANGE)
}
