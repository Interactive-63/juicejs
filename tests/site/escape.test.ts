// The Escape key: what it closes, what it leaves alone and where it puts the focus.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { followAddress, route } from '../../site/src/crate/opening'
import { search } from '../../site/src/crate/search'
import { state } from '../../site/src/crate/state'

const page = vi.hoisted(() => ({ find: { value: '' } }))
vi.mock('../../site/src/crate/page', () => ({ find: page.find, $: () => ({ addEventListener() {} }), root: { classList: { toggle() {} } } }))
vi.mock('../../site/src/crate/search', () => ({ search: vi.fn() }))
vi.mock('../../site/src/data/address', () => ({ HOME: 'home', addressOf: () => '/', namedIn: () => 'home', titleOf: () => '' }))
vi.mock('../../site/src/data/lines', () => ({}))
vi.mock('../../site/src/crate/definitions', () => ({ PIECES: [] }))
vi.mock('../../site/src/crate/demos', () => ({}))
vi.mock('../../site/src/crate/drawing', () => ({ wake() {} }))
vi.mock('../../site/src/crate/geometry', () => ({}))
vi.mock('../../site/src/crate/juice', () => ({}))
vi.mock('../../site/src/crate/knobs', () => ({ swapKnobs() {} }))
vi.mock('../../site/src/crate/layout', () => ({ frame: () => ({}), solve: () => ({}), matches: () => true, quiet: () => false }))
vi.mock('../../site/src/crate/lines', () => ({}))
vi.mock('../../site/src/crate/seats', () => ({ seatWords() {}, seatLogo() {} }))
vi.mock('../../site/src/crate/settling', () => ({ settle() {}, finish() {} }))
vi.mock('../../site/src/crate/table', () => ({ fillTable() {} }))
vi.mock('../../site/src/crate/wearing', () => ({ undress() {}, fresh() {} }))

const listeners: Record<string, (e: any) => void> = {}
const inside = {}, piece = { el: { focus: vi.fn() }, demo: { contains: (at: unknown) => at == inside } } as any
// Presses Escape, which something inside the page may already have used, with the focus somewhere.
function escape(defaultPrevented = false, activeElement: unknown = null): void {
  vi.stubGlobal('document', { activeElement })
  listeners.keydown!({ key: 'Escape', defaultPrevented })
}

describe('Escape', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('addEventListener', (type: string, fn: (e: any) => void) => (listeners[type] = fn))
    vi.stubGlobal('location', { pathname: '/', hash: '' })
    vi.stubGlobal('history', { pushState() {}, replaceState() {} })
    vi.stubGlobal('document', {})
    page.find.value = ''
    Object.assign(state, { open: piece, ready: true, knobs: [] })
    followAddress()
  })

  it('empties the box and lays nothing out before the page is laid out', () => {
    state.ready = false
    page.find.value = 'pop'
    escape()
    expect(page.find.value).toBe('')
    expect(search).not.toHaveBeenCalled()
  })

  it('leaves the piece open when something inside it used the key', () => {
    escape(true)
    expect(state.open).toBe(piece)
  })

  it('hands focus from inside the closing piece to the piece', () => {
    escape(false, inside)
    expect(state.open).toBeNull()
    expect(piece.el.focus).toHaveBeenCalled()
  })

  it('leaves focus that was elsewhere, and a close by the address, alone', () => {
    escape(false, {})
    state.open = piece
    vi.stubGlobal('document', { activeElement: inside })
    route()
    expect(state.open).toBeNull()
    expect(piece.el.focus).not.toHaveBeenCalled()
  })
})
