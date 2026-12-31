// roll: a column for each character, a changed digit rolling up for a rise and down for a fall, through a carry;
// a place gained or lost, and a sign in front that stays put; each place starting at its old width and ending at
// its new one; the smallest place first, `stagger` apart; plain text and no label once the last digit lands or
// the run is stopped; the reduced write; and nothing on an element with children.
import { afterEach, beforeEach, expect, it } from 'vitest'
import { mulberry32 } from '../../../../src/core/random.js'
import type { Handle } from '../../../../src/core/registry.js'
import { roll } from '../../../../src/feedback/juices/text/roll.js'
import { params } from '../../../../src/feedback/params.js'
import { fakeTextDocument, fakeTextElement, fakeWidth, removeTextFakes, type FakeElement } from '../../../helpers/fake-text.js'

/** One animation the juice asked for, ended by the test. */
interface Played {
  keyframes: Keyframe[]
  options: KeyframeAnimationOptions
  node: FakeElement
  land(): void
}

beforeEach(() => fakeTextDocument())
afterEach(removeTextFakes)

// Rolls an element to `to` and returns its handle with every animation it asked for.
function fire(el: Element, spec: object, { reduced = false, delay = 0, unreadable = false } = {}): { handle?: Handle; played: Played[] } {
  const rand = mulberry32(1)
  const p = params(roll, spec, { intensity: 1 }, rand, reduced)
  const played: Played[] = []
  const ctx = {
    index: 0,
    delay,
    rand,
    el,
    reduced,
    animate: (keyframes: Keyframe[], options: KeyframeAnimationOptions, node: FakeElement) => {
      if (unreadable) throw new TypeError('not a valid value for easing')
      let land!: () => void
      const finished = new Promise<void>((resolve) => (land = resolve))
      played.push({ keyframes, options, node, land })
      return { finished }
    },
  }
  return { handle: roll.play(ctx as never, p as never) as Handle | undefined, played }
}

// The columns a rolling element is in, left to right.
function columns(el: FakeElement): FakeElement[] {
  return (el.nodes[0] as FakeElement).nodes as FakeElement[]
}

// The element's characters, left to right: one that stays as itself, and one that rolls as [new character, the
// ones it passes from top to bottom]. A place one of the two texts lacks is a dash.
function pieces(el: FakeElement): (string | [string, string])[] {
  return columns(el).map((column) => {
    const [now, passed] = (column.nodes[0] as FakeElement).nodes as [string, FakeElement]
    const seen = (text: string) => text.replace('\u200b', '-')
    return passed.textContent ? [seen(now), seen(passed.textContent).trim()] : seen(now)
  })
}

// The strips that roll, the first to start first.
function rolls(played: Played[]): Played[] {
  return played.filter(({ keyframes }) => ![undefined, 'translateY(0%)'].includes(keyframes[0]!.transform as string))
}

// The distance each strip starts from, in lines: positive rolls up.
function lines(played: Played[]): number[] {
  return rolls(played).map(({ keyframes }) => Number(/translateY\((-?\d+)%\)/.exec(String(keyframes[0]!.transform))![1]) / 100)
}

// The widths the columns start from and the ones they end on, left to right, in px.
function widths(el: FakeElement, played: Played[]): { first: number[]; last: number[] } {
  const all = columns(el)
  return {
    first: all.map((column) => parseFloat(String(played.find(({ node, keyframes }) => node == column && keyframes[0]!.width)!.keyframes[0]!.width))),
    last: all.map((column) => Number(/width:([\d.]+)px/.exec(column.style.cssText)![1])),
  }
}

it('rolls up for a rise: each changing digit through every one between, stacked above it', () => {
  const el = fakeTextElement('1,284')
  const { played } = fire(el, { to: '1,290' })
  expect(pieces(el as never)).toEqual(['1', ',', '2', ['9', '8'], ['0', '4\n5\n6\n7\n8\n9']])
  expect(lines(played)).toEqual([6, 1])
  expect((el.nodes[0] as FakeElement).getAttribute('aria-hidden')).toBe('true')
  expect((columns(el)[3]!.nodes[0] as FakeElement).nodes[1]).toMatchObject({ style: { cssText: expect.stringContaining('bottom:100%') } })
})

it('writes the new text plain where the browser cannot run its ease, as one without CSS linear() cannot', () => {
  const el = fakeTextElement('1,284')
  expect(() => fire(el, { to: '1,290' }, { unreadable: true })).toThrow(TypeError)
  expect(el.textContent).toBe('1,290')
  expect(el.childElementCount).toBe(0)
  expect(el.getAttribute('aria-label')).toBeNull()
})

it('rolls down for a fall, the digits on the way stacked below', () => {
  const el = fakeTextElement('1,290')
  const { played } = fire(el, { to: '1,284' })
  expect(pieces(el as never)).toEqual(['1', ',', '2', ['8', '9'], ['4', '5\n6\n7\n8\n9\n0']])
  expect(lines(played)).toEqual([-6, -1])
  expect((columns(el)[3]!.nodes[0] as FakeElement).nodes[1]).toMatchObject({
    style: { cssText: expect.stringContaining('top:100%') },
  })
})

it('carries: 1,299 to 1,300 rolls three places up by one', () => {
  const el = fakeTextElement('1,299')
  const { played } = fire(el, { to: '1,300' })
  expect(pieces(el as never)).toEqual(['1', ',', ['3', '2'], ['0', '9'], ['0', '9']])
  expect(lines(played)).toEqual([1, 1, 1])
})

it('rolls a new place and its comma in from nothing, and a lost one away to it', () => {
  const up = fakeTextElement('999')
  expect(lines(fire(up, { to: '1,000' }).played)).toEqual([1, 1, 1, 1, 1])
  expect(pieces(up)).toEqual([['1', '-'], [',', '-'], ['0', '9'], ['0', '9'], ['0', '9']])
  const down = fakeTextElement('1,000')
  expect(lines(fire(down, { to: '999' }).played)).toEqual([-1, -1, -1, -1, -1])
  expect(pieces(down)).toEqual([['-', '1'], ['-', ','], ['9', '0'], ['9', '0'], ['9', '0']])
})

it('keeps words and signs in front where they are when the figure gains a place', () => {
  const el = fakeTextElement('$9.50')
  fire(el, { to: '$12.50' })
  expect(pieces(el)).toEqual(['$', ['1', '-'], ['2', '9\n0\n1'], '.', '5', '0'])
})

it.each([
  ['1,250', '3,847'],
  ['999', '1,000'],
  ['1,000', '999'],
  ['$71.10', '$148.75'],
])('starts as wide as the old text and ends as wide as the new, place by place: %s to %s', (old, next) => {
  const el = fakeTextElement(old)
  const { first, last } = widths(el, fire(el, { to: next }).played)
  const read = (all: number[]) => all.filter(Boolean)
  expect(read(first)).toEqual([...old].map(fakeWidth))
  expect(read(last)).toEqual([...next].map(fakeWidth))
})

it('starts the smallest place first, stagger apart, after any delay, filling backwards on its ease', () => {
  const el = fakeTextElement('1,299')
  const { played } = fire(el, { to: '1,300', stagger: 50 }, { delay: 100 })
  expect(rolls(played).map(({ options }) => options.delay)).toEqual([100, 150, 200])
  expect(played.every(({ options }) => options.fill == 'backwards')).toBe(true)
  const changed = columns(el).slice(2).reverse()
  expect(rolls(played).map(({ node }) => node)).toEqual(changed.map((column) => column.nodes[0]))
  // A place changes width in step with its own digit.
  expect(changed.map((column) => played.find(({ node }) => node == column)!.options.delay)).toEqual([100, 150, 200])
})

it('labels the element with the final text for the run, and once the last digit lands leaves plain text and no label', async () => {
  const el = fakeTextElement('1,299')
  const { handle, played } = fire(el, { to: '1,300' })
  expect(el.getAttribute('aria-label')).toBe('1,300')
  played[0]!.land()
  await Promise.resolve()
  expect(el.childElementCount).toBe(1)
  played.at(-1)!.land()
  await handle!.finished
  expect([el.nodes, el.hasAttribute('aria-label')]).toEqual([['1,300'], false])
})

it('writes the final value as plain text when stopped part way, and nothing more when the digits later end', async () => {
  const el = fakeTextElement('1,299')
  const { handle, played } = fire(el, { to: '1,300' })
  handle!.cancel()
  expect([el.nodes, el.hasAttribute('aria-label')]).toEqual([['1,300'], false])
  el.textContent = '1,301'
  played.at(-1)!.land()
  await handle!.finished
  expect(el.textContent).toBe('1,301')
})

it('asked for another part way, waits for the digits to land and rolls on from there, the newest alone', async () => {
  const el = fakeTextElement('10')
  const first = fire(el, { to: '11' })
  const second = fire(el, { to: '14' })
  const third = fire(el, { to: '12' })
  expect(pieces(el as never)).toEqual(['1', ['1', '0']])
  first.played.at(-1)!.land()
  await second.handle!.finished
  expect([second.played.length, pieces(el as never)]).toEqual([0, ['1', ['2', '1']]])
  third.played.at(-1)!.land()
  await third.handle!.finished
  expect(el.nodes).toEqual(['12'])
})

it('asked for the same text part way, changes nothing, and stopped while it waits shows its own text', async () => {
  const el = fakeTextElement('10')
  const first = fire(el, { to: '11' })
  const same = fire(el, { to: '11' })
  first.played.at(-1)!.land()
  await same.handle!.finished
  expect([same.played.length, el.nodes]).toEqual([0, ['11']])

  const running = fire(el, { to: '12' })
  const waiting = fire(el, { to: '15' })
  waiting.handle!.cancel()
  expect(el.nodes).toEqual(['15'])
  running.played.at(-1)!.land()
  await waiting.handle!.finished
  expect([waiting.played.length, el.nodes, el.hasAttribute('aria-label')]).toEqual([0, ['15'], false])
})

it('reads juice-to, writes the final value at once under reduced motion, and keeps a label of its own', () => {
  const el = fakeTextElement('1,299')
  el.setAttribute('juice-to', '1,300')
  el.setAttribute('aria-label', 'Visitors')
  const { handle, played } = fire(el, {}, { reduced: true })
  expect([handle, played.length, el.nodes, el.getAttribute('aria-label')]).toEqual([undefined, 0, ['1,300'], 'Visitors'])
})

it('does nothing without a value to roll to, or on an element with children', () => {
  const bare = fakeTextElement('12')
  expect(fire(bare, {}).handle).toBeUndefined()
  const parent = fakeTextElement('1')
  parent.append(fakeTextElement('2'))
  expect(fire(parent, { to: '34' }).handle).toBeUndefined()
  expect([bare.textContent, parent.childElementCount]).toEqual(['12', 1])
})

it("rolls up for a rise written as a German page writes it", () => {
  fakeTextDocument('de-DE')
  const el = fakeTextElement('999')
  expect(lines(fire(el, { to: '1.000' }).played)[0]).toBe(1)
})
