// No attached juice takes the name of a "when" the binder owns, unless it is itself a "when" (press, hold),
// so an attribute never means two things.
import { expect, it } from 'vitest'
import type { AttachedDef } from '../../src/core/registry.js'
import { WHENS } from '../../src/dom/bind.js'

const layers = import.meta.glob<Record<string, unknown>>(['../../src/motion/**/*.ts', '../../src/intent/**/*.ts'], { eager: true })

it('no attached juice shares a name with a "when" or the on- form', () => {
  const attached = Object.values(layers)
    .flatMap((exports) => Object.values(exports))
    .filter((value): value is AttachedDef => (value as AttachedDef | undefined)?.kind == 'attached')
  const offenders = attached
    .filter((def) => !def.when && (WHENS.includes(def.name) || def.name.startsWith('on-')))
    .map((def) => def.name)
  expect(WHENS).toContain('hover')
  expect(offenders).toEqual([])
})
