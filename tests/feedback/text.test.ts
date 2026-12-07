// The text juices' shared reading: an input attribute in either form with the short one winning, the number in
// some text, and a label for the run that takes off only what it added.
import { expect, it } from 'vitest'
import { config } from '../../src/core/config.js'
import { attr, label, numberIn } from '../../src/feedback/text.js'
import { fakeTextElement } from '../helpers/fake-text.js'

it('reads juice-to, then data-juice-to, the short form winning, through the configured prefix', () => {
  const el = fakeTextElement()
  expect(attr(el, 'to')).toBeNull()
  el.setAttribute('data-juice-to', '5')
  expect(attr(el, 'to')).toBe('5')
  el.setAttribute('juice-to', '6')
  expect(attr(el, 'to')).toBe('6')
  config({ prefix: 'fx' })
  el.setAttribute('data-fx-to', '7')
  expect(attr(el, 'to')).toBe('7')
  config({ prefix: 'juice' })
})

it('reads the number in some text, keeping digits, points and minus signs', () => {
  expect(numberIn('1,250')).toBe(1250)
  expect(numberIn('-$3.50 off')).toBe(-3.5)
  expect(numberIn('Score')).toBeNaN()
  expect(numberIn(null)).toBeNaN()
})

it('labels an element for a run only when it has no label, and takes off only its own', () => {
  const bare = fakeTextElement('1')
  const undo = label(bare, '2')
  expect(bare.getAttribute('aria-label')).toBe('2')
  undo()
  expect(bare.hasAttribute('aria-label')).toBe(false)
  const own = fakeTextElement('1')
  own.setAttribute('aria-label', 'Count')
  label(own, '2')()
  expect(own.getAttribute('aria-label')).toBe('Count')
})
