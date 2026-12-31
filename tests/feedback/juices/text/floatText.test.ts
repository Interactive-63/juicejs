// floatText: nothing is left on the page when the browser refuses the animation, and nothing plays from a target
// that has left the page.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { floatText } from '../../../../src/feedback/juices/text/floatText.js'
import { fakeTextDocument, removeTextFakes } from '../../../helpers/fake-text.js'
import { keyframesOf } from '../../../helpers/juice.js'

let added: unknown[]

beforeEach(() => {
  fakeTextDocument()
  added = []
  Object.assign(document, { body: { append: (node: unknown) => added.push(node) } })
  Object.assign(globalThis, { getComputedStyle: () => ({ font: '', color: '' }) })
})
afterEach(removeTextFakes)

// A target on or off the page.
const target = (isConnected: boolean) => ({
  isConnected,
  getAttribute: () => null,
  getBoundingClientRect: () => ({ x: 0, y: 0, width: 10, height: 10 }),
})

it('adds nothing to the page when the browser refuses the animation', () => {
  const ctx = {
    el: target(true),
    animate: () => {
      throw new TypeError('not a valid value for easing')
    },
  }
  expect(() => floatText.play(ctx as never, { rise: 40, drift: 0, at: 'center' } as never)).toThrow('not a valid value for easing')
  expect(added).toEqual([])
})

it('from a target no longer on the page, floats from the pointer and not from a box it no longer has', () => {
  const el = target(false)
  expect(keyframesOf(floatText, {}, { el }).frames).toEqual([])
  expect(added).toEqual([])
  const event = { type: 'pointerdown', clientX: 40, clientY: 50 }
  const animate = () => ({ finished: new Promise(() => {}) })
  floatText.play({ el, event, animate } as never, { rise: 40, drift: 0, at: 'pointer' } as never)
  expect(added).toHaveLength(1)
})
