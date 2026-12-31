// The crate's own handling of the keys, a hover and a press, with the page and the parts round each stood in for.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { arrange, go } from '../../site/src/crate/opening'
import { listenToSearch } from '../../site/src/crate/search'
import { state } from '../../site/src/crate/state'
import { taste } from '../../site/src/crate/taste'

const page = vi.hoisted(() => {
  const listeners: Record<string, (e: any) => void> = {}
  return { listeners, find: { value: '', focus() {}, addEventListener: (type: string, fn: (e: any) => void) => (listeners[type] = fn) } }
})
vi.mock('../../site/src/crate/page', () => ({ find: page.find }))
vi.mock('../../site/src/crate/opening', () => ({ arrange: vi.fn(), go: vi.fn(), showAll: { addEventListener() {} } }))
vi.mock('../../site/src/crate/layout', () => ({ matches: () => true }))
vi.mock('../../site/src/crate/juice', () => ({ play: () => ({ finished: new Promise(() => {}), stop() {} }) }))
vi.mock('../../site/src/crate/demos', () => ({
  demos: {
    // Turns the word over at once.
    turnOver(p: any, text: string, then: () => void) {
      p.showing = text
      then()
    },
  },
}))
vi.mock('../../site/src/crate/lines', () => ({ lineOf: () => '', starting: () => ({}) }))
vi.mock('../../site/src/crate/replay', () => ({ play: vi.fn() }))
vi.mock('../../site/src/crate/shoves', () => ({}))

// Presses Enter in the search box with a text in it.
function enter(text: string): void {
  page.find.value = text
  page.listeners.keydown!({ key: 'Enter' })
}

describe('search', () => {
  const piece = { def: { name: 'pop' } } as any

  beforeEach(async () => {
    const { pieces } = await import('../../site/src/crate/state')
    vi.stubGlobal('document', { querySelectorAll: () => [] })
    pieces.splice(0, pieces.length, piece)
    state.open = null
    vi.clearAllMocks()
    listenToSearch()
  })

  it('opens nothing on Enter in an empty box', () => {
    enter('  ')
    expect(go).not.toHaveBeenCalled()
  })

  it('lays the page out again on Enter for the piece already open', () => {
    state.open = piece
    state.q = 'pop'
    enter('pop')
    expect(arrange).toHaveBeenCalled()
    expect(state.q).toBe('')
  })
})

describe('taste', () => {
  it('puts the name back when a piece showing a number is opened part way', () => {
    const p = { def: { name: 'countUp' }, turning: 0, word: { to() {} } } as any
    taste(p)
    expect(p.showing).toBe('0')
    p.tasting()
    expect(p.showing).toBeNull()
  })
})
