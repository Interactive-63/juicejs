/// <reference types="vite/client" />
// Dependency direction is law: each layer may import only the layers beneath it, and nothing imports dev but the
// one-script build for pages still being made.
import { describe, expect, it } from 'vitest'

const SOURCE_ROOT = '../../src/'

// What each folder under src may import, beyond itself. Feedback reaches into Motion for the spring maths only;
// the binder uses the blend runtime and attach(), never a juice.
const ALLOWED: Record<string, string[]> = {
  core: [],
  motion: ['core'],
  intent: ['core', 'motion'],
  feedback: ['core', 'motion/solve.ts'],
  dom: ['core', 'feedback/blend.ts', 'motion/attach.ts'],
  box: ['core'],
}

const sources = import.meta.glob<string>('../../src/**/*.ts', { query: '?raw', import: 'default', eager: true })
const MOTION_JUICES = ['motion/become.ts', 'motion/follow.ts', 'motion/open.ts', 'motion/smooth.ts', 'motion/travel.ts']

// Every relative import in a file (static, type-only, re-export or dynamic), resolved to a path under src.
function importsOf(path: string, source: string): string[] {
  const specifiers = [...source.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map((match) => match[1]!)
  const folder = path.slice(SOURCE_ROOT.length).split('/').slice(0, -1)
  return specifiers.map((specifier) => {
    const parts = [...folder]
    for (const piece of specifier.split('/')) {
      if (piece == '..') parts.pop()
      else if (piece != '.') parts.push(piece)
    }
    return parts.join('/').replace(/\.js$/, '.ts')
  })
}

// Whether an import from one folder to a path is allowed.
function allowed(from: string, target: string): boolean {
  const layer = target.split('/')[0]!
  if (layer == from) return true
  return (ALLOWED[from] ?? []).some((rule) => target == rule || layer == rule)
}

describe('import directions in src', () => {
  const files = Object.entries(sources).map(([path, source]) => ({
    file: path.slice(SOURCE_ROOT.length),
    imports: importsOf(path, source as string),
  }))

  it('finds the source files and their imports', () => {
    expect(files.length).toBeGreaterThan(0)
    expect(files.some((entry) => entry.imports.length > 0)).toBe(true)
  })

  for (const layer of Object.keys(ALLOWED)) {
    it(`${layer} imports only ${ALLOWED[layer]!.join(' and ') || 'itself'}`, () => {
      const offenders = files
        .filter((entry) => entry.file.startsWith(`${layer}/`))
        .flatMap((entry) => entry.imports.filter((target) => !allowed(layer, target)).map((target) => `${entry.file} -> ${target}`))
      expect(offenders).toEqual([])
    })
  }

  it('nothing imports dev, except the development one-script build', () => {
    const offenders = files
      .filter((entry) => !entry.file.startsWith('dev/') && entry.file != 'entries/script-dev.ts')
      .flatMap((entry) => entry.imports.filter((target) => target.startsWith('dev/')).map((target) => `${entry.file} -> ${target}`))
    expect(offenders).toEqual([])
  })

  it("a fired juice imports no other juice and none of the runtime's own files, only core and the shared helpers", () => {
    // The Feedback helpers a juice may use; the runtime's own files (blend, context, params, ease) stay out.
    const helpers = [
      'feedback/pulse.ts',
      'feedback/limiter.ts',
      'feedback/range.ts',
      'feedback/overlay.ts',
      'feedback/realtime.ts',
      'feedback/point.ts',
      'feedback/audio.ts',
      'feedback/text.ts',
    ]
    // The one shared module inside a group the catalogue names: the particle juices' emitter.
    const EMITTER = 'feedback/juices/particles/emit.ts'
    const emitting = ['burst', 'confetti', 'sparks'].map((name) => `feedback/juices/particles/${name}.ts`)
    const juices = files.filter((entry) => entry.file.startsWith('feedback/juices/') && !entry.file.endsWith('/index.ts'))
    expect(juices.map((entry) => entry.file)).toEqual(
      expect.arrayContaining([
        'feedback/juices/appearance/draw.ts',
        'feedback/juices/screen/zoom.ts',
        'feedback/juices/time/freeze.ts',
        'feedback/juices/audio/sound.ts',
        'feedback/juices/haptics/vibrate.ts',
        EMITTER,
        ...emitting,
        'feedback/juices/text/roll.ts',
        'feedback/juices/flow/event.ts',
        'feedback/juices/flow/toggleClass.ts',
        'feedback/juices/flow/setVar.ts',
        'feedback/juices/flow/call.ts',
      ]),
    )
    const offenders = juices.flatMap((entry) =>
      entry.imports
        .filter((target) => !(target.startsWith('core/') || helpers.includes(target) || target.startsWith('feedback/bake/')))
        .filter((target) => !(target == EMITTER && emitting.includes(entry.file)))
        .map((target) => `${entry.file} -> ${target}`),
    )
    expect(offenders).toEqual([])
    for (const file of emitting) expect(files.find((entry) => entry.file == file)?.imports).toContain(EMITTER)
  })

  it('an Intent juice imports no other juice, except the links the contracts name', () => {
    const helpers = ['intent/shared.ts', 'intent/snap.ts', 'intent/velocity.ts']
    // Each juice built on another: magnetic and tilt on near, reorder on drag and travel.
    const links: Record<string, string[]> = {
      'intent/magnetic.ts': ['intent/near.ts'],
      'intent/tilt.ts': ['intent/near.ts'],
      'intent/reorder.ts': ['intent/drag.ts', 'motion/travel.ts'],
    }
    const juices = files.filter((entry) => entry.file.startsWith('intent/') && entry.file != 'intent/index.ts' && !helpers.includes(entry.file))
    expect(juices.map((entry) => entry.file)).toEqual(expect.arrayContaining(['intent/drag.ts', 'intent/reorder.ts', 'intent/hold.ts']))
    const offenders = juices.flatMap((entry) =>
      entry.imports
        .filter((target) => (target.startsWith('intent/') && !helpers.includes(target)) || MOTION_JUICES.includes(target))
        .filter((target) => !links[entry.file]?.includes(target))
        .map((target) => `${entry.file} -> ${target}`),
    )
    expect(offenders).toEqual([])
    expect(files.find((entry) => entry.file == 'intent/reorder.ts')?.imports).toEqual(expect.arrayContaining(links['intent/reorder.ts']!))
  })

  it('a Motion juice imports no other juice', () => {
    const juices = MOTION_JUICES
    expect(files.map((entry) => entry.file)).toEqual(expect.arrayContaining(juices))
    const offenders = files
      .filter((entry) => juices.includes(entry.file))
      .flatMap((entry) => entry.imports.filter((target) => juices.includes(target)).map((target) => `${entry.file} -> ${target}`))
    expect(offenders).toEqual([])
  })

  it('the named blends are plain data and import nothing', () => {
    const blends = files.find((entry) => entry.file == 'feedback/blends.ts')
    expect(blends?.imports).toEqual([])
  })

  it('reads a known import the way the rules expect', () => {
    const writer = files.find((entry) => entry.file == 'motion/writer.ts')
    expect(writer?.imports).toContain('core/clock.ts')
    expect(writer?.imports).toContain('motion/spring.ts')
  })
})
