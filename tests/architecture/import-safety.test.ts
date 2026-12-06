// The library can be imported where there is no page, as in server rendering: no module touches the
// window, the document or matchMedia until one of its functions is called.
import { expect, it } from 'vitest'

it('runs in an environment without a page', () => {
  expect(typeof (globalThis as Record<string, unknown>).window).toBe('undefined')
  expect(typeof (globalThis as Record<string, unknown>).document).toBe('undefined')
  expect(typeof (globalThis as Record<string, unknown>).requestAnimationFrame).toBe('undefined')
})

it('imports juicejs, juicejs/motion and juicejs/feedback without throwing', async () => {
  const core = await import('../../src/index.js')
  const motion = await import('../../src/motion/index.js')
  const feedback = await import('../../src/feedback/index.js')
  expect(typeof core.feel).toBe('function')
  expect(typeof core.play).toBe('function')
  expect(typeof motion.move).toBe('function')
  expect(feedback.transform).toHaveLength(9)
})
