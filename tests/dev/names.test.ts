/// <reference types="vite/client" />
// The dev tools' lists match the library: every "when", shared setting and juice, and every setting, state, property
// and event a juice's source reads or writes. A name the source has and the list lacks fails here, and so does the
// reverse.
import { describe, expect, it } from 'vitest'
import { defs, use, type FiredDef, type JuiceDef } from '../../src/core/registry.js'
import { library } from '../../src/dev/library.js'
import { HELD, JUICES, SHARED, WHENS } from '../../src/dev/names.js'
import * as binder from '../../src/dom/bind.js'
import * as feedback from '../../src/feedback/index.js'
import { params } from '../../src/feedback/params.js'
import * as intent from '../../src/intent/index.js'
import * as motion from '../../src/motion/index.js'

const sources = import.meta.glob<string>('../../src/{intent,motion,feedback/juices}/**/*.ts', { query: '?raw', import: 'default', eager: true })
// Files of a juice that hold another file's code, by the juice.
const ALSO: Record<string, string[]> = { reorder: ['travel'], burst: ['emit'], confetti: ['emit'], sparks: ['emit'] }
// Names a file builds as it runs, which no search of its text can find.
const BUILT: Record<string, string[]> = { edge: ['in', 'out', 'in-x', 'in-y', 'out-x', 'out-y'], drag: ['dragend'] }

// The source a juice is made of.
const sourceOf = (name: string) =>
  [name, ...(ALSO[name] ?? [])]
    .flatMap((file) => Object.entries(sources).filter(([path]) => path.endsWith(`/${file}.ts`)).map(([, text]) => text))
    .join('\n')

// Every quoted name in the second argument of calls to one of the attach API's writers.
const written = (source: string, writer: string) =>
  [...source.matchAll(new RegExp(`\\.${writer}\\([^,()]+, ([^,\\n]+?)(?:,|\\)(?:\\s|$))`, 'g'))].flatMap(([, argument]) =>
    [...argument!.matchAll(/'([a-z][a-z-]*)'/g)].map(([, word]) => word!),
  )

const all: JuiceDef[] = [
  ...Object.values(motion),
  ...Object.values(intent),
  ...Object.values(feedback),
].filter((value) => (value as JuiceDef).kind) as JuiceDef[]

describe("the dev tools' names", () => {
  it('hold the whens the binder owns', () => expect(WHENS).toEqual(binder.WHENS))

  it('hold the settings every fired juice takes', () => {
    const bare: FiredDef = { name: 'bare', kind: 'fired', defaults: {}, reduced: 'safe', play: () => undefined }
    const given = Object.keys(params(bare, {}, { intensity: 1 }, () => 0, false))
    expect([...SHARED].sort()).toEqual([...new Set([...given, 'ease'])].sort())
  })

  it('hold the whens that have an end: the two the binder pairs, and every juice that holds', () => {
    expect([...HELD].sort()).toEqual(['hover', 'focus', ...all.flatMap((def) => (def.kind == 'attached' && def.when == 'hold' ? [def.name] : []))].sort())
  })

  it('know every juice the entries export, and no other', () => {
    expect(all.length).toBeGreaterThan(50)
    expect([...library.keys()].sort()).toEqual(all.map((def) => def.name).sort())
    use(...all)
    for (const [name, [def]] of library) expect(defs.get(name), name).toBe(def)
    for (const name of Object.keys(JUICES)) expect([...library.keys()], name).toContain(name)
  })
})

describe.each(all.map((def) => [def.name, def] as const))('%s', (name, def) => {
  const source = sourceOf(name)
  const names = JUICES[name] ?? {}

  it('reads only settings the lists know, and reads each one listed', () => {
    expect(source).not.toBe('')
    const read = [...source.matchAll(/\bp\.(\w+)/g)].map(([, key]) => key!)
    const listed = [...Object.keys(def.defaults), ...((def.args ?? []) as string[]), ...SHARED, ...(names.settings ?? [])]
    for (const key of read) expect(listed, key).toContain(key)
    for (const key of names.settings ?? []) {
      expect(read, key).toContain(key)
      expect(Object.keys(def.defaults), `${key} has a default, so it needs no listing`).not.toContain(key)
    }
  })

  if (def.kind == 'attached') {
    it.each([
      ['setState', 'states'],
      ['setVar', 'vars'],
      ['emit', 'events'],
    ] as const)('lists all it writes with %s', (writer, list) => {
      const found = new Set(written(source, writer))
      const listed = names[list] ?? []
      for (const word of found) expect(listed, word).toContain(word)
      for (const word of listed) expect([...found, ...(BUILT[name] ?? []), ...(source.match(/'[a-z-]+'/g) ?? []).map((quoted) => quoted.slice(1, -1))], word).toContain(word)
    })
  }
})
