// The crate's list of juices: all of them, each with its words, and sliders that can show what they start at.
import { describe, expect, it } from 'vitest'
import { groups, layers } from '../../reference/render.js'
import { settingsTable } from '../../site/src/crate/markup'
import { juices, rangeOf, shared } from '../../site/src/data/juices'
import { WORDS } from '../../site/src/data/words'

describe('juices', () => {
  it('has every juice in the library once, and words for no other', () => {
    const names = [...layers, ...groups].flatMap(([, defs]) => defs.map((def) => def.name)).sort()
    expect(juices.map((juice) => juice.name).sort()).toEqual(names)
    expect(Object.keys(WORDS).sort()).toEqual(names)
  })

  it('starts every slider at a value on it, and every choice at one of its choices', () => {
    for (const { name, settings } of juices) {
      for (const { name: setting, default: value, range, choices } of settings) {
        if (range) expect(Number(value) >= range[0] && Number(value) <= range[1], `${name}.${setting}`).toBe(true)
        if (choices) expect(choices, `${name}.${setting}`).toContain(value)
      }
    }
  })
})

describe('rangeOf', () => {
  it('reads what a setting counts from its words', () => {
    expect(rangeOf(0.5, 'how strong, 0 to 1', 'amount', 'glow')).toEqual([0, 1, 0.01])
    expect(rangeOf(200, 'ms to its strongest', 'attack', 'glow')).toEqual([0, 800, 10])
    expect(rangeOf(45, 'degrees it is thrown at', 'angle', 'burst')).toEqual([-180, 180, 5])
    expect(rangeOf(8, 'px down', 'y', 'shift')).toEqual([-60, 60, 1])
  })

  it('keeps to the ends chosen for a juice', () => {
    expect(rangeOf(8, 'degrees', 'angle', 'rotate')).toEqual([-90, 90, 5])
  })
})

describe('settingsTable', () => {
  const named = (name: string) => juices.find((juice) => juice.name == name)!
  // The rows of a juice's table as text, by the name of the setting.
  const rowsOf = (name: string) => new Map([...settingsTable(named(name), shared).matchAll(/<tr><th scope="row"><code>(.+?)<\/code><\/th><td>(.*?)<\/td><td>(.*?)<\/td>/g)].map(([, setting, starts, does]) => [setting!, { starts, does }]))

  it('lists every setting once, those the crate leaves out included', () => {
    for (const { name, settings } of juices) {
      const listed = [...settingsTable(named(name), shared).matchAll(/scope="row"><code>(.+?)</g)].map((match) => match[1])
      expect(new Set(listed).size, name).toBe(listed.length)
      for (const setting of settings) expect(listed, `${name}.${setting.name}`).toContain(setting.name)
    }
    expect([...rowsOf('burst').keys()]).toEqual(expect.arrayContaining(['drag', 'at', 'colors', 'chance']))
  })

  it("gives a shared setting this juice's own default where it has one", () => {
    expect(rowsOf('pop').get('ease')!.starts).toBe('<code>spring(281, 0.66)</code>')
    expect(rowsOf('pop').get('delay')!.starts).toBe('<code>0</code>')
    expect(rowsOf('pop').get('duration')!.starts).toBe('<i>not set</i>')
  })

  it('has no shared settings for a juice that stays on its element, and no table for one with none', () => {
    expect(rowsOf('near').has('chance')).toBe(false)
    expect(settingsTable(named('edge'), shared)).toBe('')
  })
})
