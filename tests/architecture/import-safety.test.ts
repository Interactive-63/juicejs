// The library can be imported where there is no page, as in server rendering: no module touches the
// window, the document or matchMedia until one of its functions is called.
import { expect, it } from 'vitest'

it('runs in an environment without a page', () => {
  expect(typeof (globalThis as Record<string, unknown>).window).toBe('undefined')
  expect(typeof (globalThis as Record<string, unknown>).document).toBe('undefined')
  expect(typeof (globalThis as Record<string, unknown>).requestAnimationFrame).toBe('undefined')
})

it('imports juicejs, juicejs/motion, juicejs/feedback, juicejs/dom, juicejs/intent, juicejs/box and juicejs/dev without throwing', async () => {
  const core = await import('../../src/index.js')
  const motion = await import('../../src/motion/index.js')
  const feedback = await import('../../src/feedback/index.js')
  const dom = await import('../../src/dom/index.js')
  const intent = await import('../../src/intent/index.js')
  const box = await import('../../src/box/index.js')
  const dev = await import('../../src/dev/index.js')
  expect(typeof dev.inspect).toBe('function')
  expect(typeof dev.tune).toBe('function')
  expect(typeof box.box).toBe('function')
  expect(feedback.flow.map((juice) => juice.name)).toEqual(['event', 'toggleClass', 'setVar', 'call'])
  expect(Object.keys(feedback.blends)).toHaveLength(10)
  expect(intent.drag.kind).toBe('attached')
  expect(typeof intent.project).toBe('function')
  expect(typeof core.feel).toBe('function')
  expect(typeof core.play).toBe('function')
  expect(typeof motion.move).toBe('function')
  expect(feedback.transform).toHaveLength(9)
  expect([feedback.audio, feedback.haptics, feedback.particles, feedback.text].map((group) => group.length)).toEqual([2, 1, 3, 4])
  expect(typeof core.sounds).toBe('function')
  expect(typeof core.preload).toBe('function')
  expect(typeof dom.bind).toBe('function')
  expect(typeof core.attach).toBe('function')
})
