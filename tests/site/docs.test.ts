// The docs: nothing the library has is missing from them, every id has one place, and the search puts names first.
import { describe, expect, it } from 'vitest'
import { groups, layers, reference } from '../../reference/render.js'
import { blends } from '../../src/feedback/index.js'
import { FACTS, SHARED } from '../../site/src/data/docs/facts'
import { CHANGES } from '../../site/src/data/docs/changes'
import { KINDS } from '../../site/src/data/docs/kinds'
import { NOTES } from '../../site/src/data/docs/answers'
import { optionsOf } from '../../site/src/data/docs/options'
import { DOCS, placeOf } from '../../site/src/data/docs/pages'
import { PROJECTS } from '../../site/src/data/docs/projects'
import { matches } from '../../site/src/docs/finding'

const names = [...layers, ...groups].flatMap(([, defs]) => defs.map((def) => def.name)).sort()

describe('the juices', () => {
  it('are each on one page, with a demonstration', () => {
    expect(KINDS.flatMap((kind) => kind.juices).sort()).toEqual(names)
    expect(Object.keys(CHANGES).sort()).toEqual(names)
  })

  it('are registered by the groups their page names', () => {
    const inGroups = Object.fromEntries(groups.map(([group, defs]) => [group, defs.map((def) => def.name)]))
    for (const { groups: named, juices } of KINDS) if (named) expect(named.flatMap((group) => inGroups[group]!).sort()).toEqual([...juices].sort())
  })

  it('have words for what they do with less motion', () => {
    for (const { less } of Object.values(FACTS)) expect(NOTES).toHaveProperty([less])
  })

  it('fill in every line of a demonstration', () => {
    for (const shown of Object.values(CHANGES)) for (const { html = '', css = '', js = '' } of optionsOf(shown)) expect(html + css + js).not.toContain('@@')
  })

  it('stay put for less motion where their own CSS slides something', () => {
    const sliding = Object.entries(CHANGES).flatMap(([name, shown]) => optionsOf(shown).map(({ css = '' }) => [name, css] as const)).filter(([, css]) => /@keyframes[^@]*translate:|transition:[^;]*translate/.test(css))
    expect(new Set(sliding.map(([name]) => name))).toEqual(new Set(['edge', 'toward']))
    for (const [name, css] of sliding) expect(css, name).toContain('prefers-reduced-motion: reduce')
  })
})

describe('the set-up files', () => {
  const setUps = Object.entries(PROJECTS).flatMap(([name, { files }]) => Object.values(files).filter((code) => code?.includes('define(blends)')).map((code) => [name, code!] as const))

  it('register everything the named blends play, in the docs and in the reference', () => {
    const played = new Set(Object.values(blends).flatMap((spec) => (spec as { type: string }[]).map(({ type }) => type)))
    const needed = groups.filter(([, defs]) => defs.some((def) => played.has(def.name))).map(([group]) => group)
    const inReference = reference().split('```js')[1]!.split('```')[0]!
    for (const [name, code] of [...setUps, ['the reference', inReference] as const]) for (const group of needed) expect(code, name).toContain(`...${group}`)
  })

  it('all turn the warnings on while building', () => {
    expect(setUps.length).toBeGreaterThan(5)
    for (const [name, code] of setUps) expect(code, name).toContain('inspect()')
  })
})

describe('the settings every fired juice has', () => {
  it('send a reader to a heading the docs have', () => {
    expect(SHARED.flat().join()).not.toContain('see Targets')
  })
})

describe('placeOf', () => {
  it('has one place for each page and part', () => {
    const ids = DOCS.flatMap((page) => [page.id, ...page.parts.map((part) => part.id)])
    expect(ids.filter((id, i) => ids.indexOf(id) != i)).toEqual([])
  })

  it('leads to a page, and to a part of one', () => {
    expect(placeOf('docs')).toBe('/docs/')
    expect(placeOf('basics')).toBe('/docs/basics/')
    expect(placeOf('juice-pop')).toBe('/docs/move-and-bounce/#juice-pop')
    expect(placeOf('set-up')).toBe('/get-started/#set-up')
  })

  it('refuses an id that nothing has', () => {
    expect(() => placeOf('nothing')).toThrow('nothing')
  })
})

describe('matches', () => {
  const thing = (name: string, words = '') => ({ name, words, kind: '', to: '' })

  it('puts a name that starts with the words first, then one that holds them, then a sentence', () => {
    const found = matches([thing('glow', 'like a pop'), thing('hiccup pop'), thing('pop')], 'POP')
    expect(found.map(({ name }) => name)).toEqual(['pop', 'hiccup pop', 'glow'])
  })

  it('finds nothing for no words or for words nothing has', () => {
    expect(matches([thing('pop')], '  ')).toEqual([])
    expect(matches([thing('pop')], 'zebra')).toEqual([])
  })
})
