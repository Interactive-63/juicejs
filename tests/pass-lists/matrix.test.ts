/// <reference types="vite/client" />
// The pass-list table is complete and honest: a row for every registered juice and none for anything else, no
// empty cell, every named test present in the file it names, and every juice declaring how it behaves under
// reduced motion. Each gap is listed as a to-do, which reports it without failing.
import { beforeEach, describe, expect, it } from 'vitest'
import { fresh } from '../helpers/fresh.js'
import { checks, COLUMNS, MATRIX, type Named } from './matrix.js'

const FIRED_COUNT = 37
const ATTACHED_COUNT = 18
const MOTION_CLASSES = ['safe', 'reduce', 'skip']
const REDUCED_CLASSES = ['same', 'instant', 'off']

// Every test file's text, by its path under tests/, with escaped quotes read as written.
const sources = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../**/*.ts', { query: '?raw', import: 'default', eager: true })).map(([path, text]) => [
    path.slice('../'.length),
    text.replace(/\\(['"])/g, '$1'),
  ]),
)

let lib: Awaited<ReturnType<typeof fresh>>

beforeEach(async () => {
  lib = await fresh()
  // Loaded after the fresh modules, so everything registers in the register the test reads.
  const feedback = await import('../../src/feedback/index.js')
  const motion = await import('../../src/motion/index.js')
  const intent = await import('../../src/intent/index.js')
  const { appearance, audio, flow, haptics, particles, screen, text, timing, transform } = feedback
  lib.use(...appearance, ...audio, ...flow, ...haptics, ...particles, ...screen, ...text, ...timing, ...transform)
  lib.use(...([...Object.values(motion), ...Object.values(intent)].filter((value) => (value as { kind?: string })?.kind == 'attached') as never[]))
})

describe('the pass-list table', () => {
  it('has a row for every registered juice, 37 fired and 18 attached, and no other', () => {
    const fired = [...lib.defs.values()].filter((def) => def.kind == 'fired')
    const attached = [...lib.defs.values()].filter((def) => def.kind == 'attached')
    expect([fired.length, attached.length]).toEqual([FIRED_COUNT, ATTACHED_COUNT])
    expect(MATRIX.map((row) => row.juice).sort()).toEqual([...lib.defs.keys()].sort())
    for (const row of MATRIX) {
      const def = lib.defs.get(row.juice)!
      expect(row.layer, row.juice).toBe(def.kind == 'fired' ? 'feedback' : def.layer)
    }
  })

  it('fills every cell of every row', () => {
    for (const row of MATRIX) {
      expect(row.cells, row.juice).toHaveLength(COLUMNS[row.layer].length)
      for (const [i, cell] of row.cells.entries()) {
        const list = checks(cell)
        expect(list.length, `${row.juice}: ${COLUMNS[row.layer][i]}`).toBeGreaterThan(0)
        for (const check of list) {
          const filled = typeof check == 'string' ? check == 'table' || /^(n\/a|gap): \S/.test(check) : check.spec && check.title
          expect(filled, `${row.juice}: ${COLUMNS[row.layer][i]}`).toBeTruthy()
        }
      }
    }
  })

  it('names only tests that exist in the files it names', () => {
    const named = MATRIX.flatMap((row) => row.cells.flatMap(checks)).filter((check): check is Named => typeof check == 'object')
    for (const { spec, title } of named) {
      expect(sources[spec], `${spec} exists`).toBeDefined()
      expect(sources[spec]!.includes(`'${title}'`) || sources[spec]!.includes(`"${title}"`), `${spec}: ${title}`).toBe(true)
    }
  })

  it('has every fired juice declare its motion class and every attached juice its reduced motion', () => {
    for (const def of lib.defs.values()) {
      if (def.kind == 'fired') expect(MOTION_CLASSES, def.name).toContain(def.reduced)
      else expect(REDUCED_CLASSES, def.name).toContain(def.reduced)
    }
  })
})

// Outside a describe, which may not be empty: most of the time there is no gap to list.
for (const row of MATRIX) {
  for (const [i, cell] of row.cells.entries()) {
    for (const check of checks(cell)) {
      if (typeof check == 'string' && check.startsWith('gap')) it.todo(`${row.juice}, ${COLUMNS[row.layer][i]}: ${check}`)
    }
  }
}
