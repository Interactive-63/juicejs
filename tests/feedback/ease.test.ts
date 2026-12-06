// Each form of ease: the two named curves, CSS easings passed through, a spring written out, and a spring
// feel role read when it plays.
import { beforeEach, expect, it } from 'vitest'
import { bakeSpring } from '../../src/feedback/bake/spring.js'
import { fresh } from '../helpers/fresh.js'

let lib: Awaited<ReturnType<typeof fresh>>

beforeEach(async () => {
  lib = await fresh()
})

it('maps circ and back to their curves', () => {
  expect(lib.ease('circ')).toEqual(['cubic-bezier(0,.55,.45,1)'])
  expect(lib.ease('back')).toEqual(['cubic-bezier(.34,1.56,.64,1)'])
})

it('passes any other CSS easing through, and no ease as none', () => {
  for (const easing of ['linear', 'ease-out', 'cubic-bezier(.2,0,0,1)', 'steps(4)', 'linear(0, 1)']) {
    expect(lib.ease(easing)).toEqual([easing])
  }
  expect(lib.ease(undefined)).toEqual([undefined])
})

it('bakes spring(response, bounce) and gives its settle time', () => {
  const baked = bakeSpring({ response: 281, bounce: 0.66 })
  expect(lib.ease('spring(281, 0.66)')).toEqual([baked.easing, baked.duration])
  expect(lib.ease('spring(281,0.66)')).toEqual([baked.easing, baked.duration])
})

it('bakes a spring feel role as it stands when played', () => {
  const before = lib.ease('snap')
  expect(before[0]).toBe(bakeSpring(lib.feel().snap).easing)
  lib.feel({ snap: { response: 200, bounce: 0 } })
  const after = lib.ease('snap')
  expect(after).toEqual([bakeSpring({ response: 200, bounce: 0 }).easing, bakeSpring({ response: 200, bounce: 0 }).duration])
  for (const role of ['press', 'travel', 'open', 'follow']) expect(lib.ease(role)[1]).toBeGreaterThan(0)
})

it('treats a timing role as a plain easing name, not a spring', () => {
  expect(lib.ease('quick')).toEqual(['quick'])
})
