// The tuning panel's setup code: feel roles and blends written out in full, blends with options, a function setting, rounding,
// the one-script and import forms, and nothing changed.
import { beforeEach, describe, expect, it } from 'vitest'
import { use } from '../../src/core/registry.js'
import { NOTHING_CHANGED, setupCode } from '../../src/dev/tune-code.js'

beforeEach(() => {
  use({ name: 'pop', kind: 'fired', defaults: { amount: 0.2 }, args: ['amount'], reduced: 'safe', play() {} })
})

describe('the setup code', () => {
  it('says so when nothing has changed', () => {
    expect(setupCode({ feel: {}, blends: [] }, false)).toBe(NOTHING_CHANGED)
  })

  it('writes a spring role in full and a number plainly, after an import line', () => {
    const code = setupCode({ feel: { press: { response: 300, bounce: 0.4 }, quick: 200 }, blends: [] }, false)
    expect(code).toBe(
      ["import { feel } from '@interactive-63/juicejs'", '', 'feel({', '  press: { response: 300, bounce: 0.4 },', '  quick: 200,', '})'].join('\n'),
    )
  })

  it('writes a blend in full through the map form of define', () => {
    const code = setupCode({ feel: {}, blends: [{ name: 'tap', spec: [{ type: 'pop', amount: 0.3 }, { type: 'shake', amp: [4, 7] }], options: {} }] }, false)
    expect(code).toBe(
      [
        "import { define } from '@interactive-63/juicejs'",
        '',
        'define({',
        '  tap: [',
        "    { type: 'pop', amount: 0.3 },",
        "    { type: 'shake', amp: [4, 7] },",
        '  ],',
        '})',
      ].join('\n'),
    )
  })

  it('writes a blend defined with options as its own define call', () => {
    const code = setupCode({ feel: {}, blends: [{ name: 'thud', spec: [{ type: 'pop' }], options: { interrupt: 'ignore', cooldown: 300 } }] }, false)
    expect(code).toContain("define('thud', [\n  { type: 'pop' },\n], { interrupt: 'ignore', cooldown: 300 })")
  })

  it('keeps blends with and without options apart, and imports both calls', () => {
    const code = setupCode(
      {
        feel: { give: 0.5 },
        blends: [
          { name: 'tap', spec: [{ type: 'pop' }], options: {} },
          { name: 'thud', spec: [{ type: 'pop' }], options: { cooldown: 300 } },
        ],
      },
      false,
    )
    expect(code.startsWith("import { define, feel } from '@interactive-63/juicejs'")).toBe(true)
    expect(code).toContain('define({\n  tap: [')
    expect(code).toContain("define('thud'")
  })

  it('writes a function setting as a comment saying what to put back', () => {
    const code = setupCode({ feel: {}, blends: [{ name: 'done', spec: [{ type: 'call', fn: () => {}, delay: 100 }], options: {} }] }, true)
    expect(code).toContain("{ type: 'call', delay: 100 /* fn: put the function back here */ },")
  })

  it('rounds each number to its control step', () => {
    const code = setupCode(
      { feel: { press: { response: 300.0004, bounce: 0.1 + 0.2 }, grace: 304 }, blends: [{ name: 'tap', spec: [{ type: 'pop', amount: 0.1 + 0.2, delay: 33.3 }], options: {} }] },
      true,
    )
    expect(code).toContain('press: { response: 300, bounce: 0.3 },')
    expect(code).toContain('grace: 300,')
    expect(code).toContain("{ type: 'pop', amount: 0.3, delay: 30 },")
  })

  it('writes Infinity, quotes and a name that is not an identifier', () => {
    const code = setupCode({ feel: {}, blends: [{ name: 'my-blend', spec: [{ type: 'pop', repeat: Infinity, ease: "it's" }], options: {} }] }, true)
    expect(code).toContain("'my-blend': [")
    expect(code).toContain("{ type: 'pop', repeat: Infinity, ease: 'it\\'s' },")
  })

  it('uses juice. calls and no import on a page with the one-script file', () => {
    const code = setupCode({ feel: { quick: 200 }, blends: [{ name: 'tap', spec: [{ type: 'pop' }], options: {} }] }, true)
    expect(code).not.toContain('import')
    expect(code).toContain('juice.feel({')
    expect(code).toContain('juice.define({')
  })
})
