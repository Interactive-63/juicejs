// Finding a juice: by typing, or by the layer it belongs to.
import * as J from './juice'
import { matches } from './layout'
import { arrange, go, showAll } from './opening'
import { find } from './page'
import { pieces, state } from './state'

// Shows what matches what is typed.
export function search(): void {
  state.q = find.value.trim().toLowerCase()
  arrange()
}

// Listens to the search box and the three layer words.
export function listenToSearch(): void {
  const keys = document.querySelectorAll<HTMLElement>('.key')
  showAll.textContent = `Show all ${pieces.length}`
  find.addEventListener('input', search)
  showAll.addEventListener('click', () => {
    find.value = ''
    state.layer = null
    for (const k of keys) k.setAttribute('aria-pressed', 'false')
    find.focus()
    search()
  })
  find.addEventListener('keydown', (e) => {
    if (e.key != 'Enter' || !find.value.trim()) return
    const found = pieces.filter(matches), best = found.find((p) => p.def.name.startsWith(state.q)) ?? found[0]
    if (!best) {
      J.play('nope', find)
      return
    }
    find.value = state.q = ''
    // Going to the piece that is already open lays nothing out, so the emptied search is laid out here.
    state.open == best ? arrange() : go(best.def.name)
  })
  for (const key of keys) {
    key.addEventListener('click', () => {
      state.layer = state.layer == key.dataset.layer ? null : key.dataset.layer
      for (const k of keys) k.setAttribute('aria-pressed', String(k.dataset.layer == state.layer))
      arrange()
    })
  }
}
