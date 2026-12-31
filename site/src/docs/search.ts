// The search field: what it finds, choosing from it by key or by press, and the `/` that leads to it from anywhere.
import { plain } from './code'
import { matches, type Thing } from './finding'
import { showMenu } from './menu'
import { $, $$, NARROW } from './page'

let things: Promise<Thing[] | null> | undefined

// Everything there is to find. It is loaded once, when somebody first goes to search.
function load(): Promise<Thing[] | null> {
  things ??= fetch('/docs/search.json').then((answer) => answer.json()).catch(() => {
    things = undefined
    return null
  })
  return things
}

/** Makes the search field that is on the page work. `go` leads to what is chosen. */
export function startSearch(go: (address: string) => void): void {
  const find = $<HTMLInputElement>('#find'), found = $('#found')
  let picked = 0

  async function search(): Promise<void> {
    const asked = find.value
    const all = asked.trim() ? await load() : []
    if (find.value != asked) return
    const hits = matches(all ?? [], asked), open = !!asked.trim() && document.activeElement == find
    picked = 0
    found.hidden = !open
    find.setAttribute('aria-expanded', String(open))
    found.innerHTML =
      hits.map(({ name, kind, to }, i) => `<li role="option" id="found-${i}" aria-selected="${!i}" data-to="${plain(to)}"><b>${plain(name)}</b><small>${plain(kind)}</small></li>`).join('') ||
      `<li class="none">${all ? 'Nothing by that name' : 'The search did not load'}</li>`
    if (hits.length) find.setAttribute('aria-activedescendant', 'found-0')
    else find.removeAttribute('aria-activedescendant')
  }
  function lead(row?: HTMLElement | null): void {
    if (!row?.dataset.to) return
    find.value = ''
    find.blur()
    search()
    showMenu(false)
    go(row.dataset.to)
  }

  find.addEventListener('input', search)
  find.addEventListener('focus', () => {
    load()
    if (find.value) search()
  })
  find.addEventListener('blur', () => {
    found.hidden = true
    find.setAttribute('aria-expanded', 'false')
  })
  find.addEventListener('keydown', (event) => {
    const all = $$('[role=option]', found), step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (event.key == 'Enter') lead(all[picked])
    if (event.key == 'Escape') {
      find.value = ''
      search()
    }
    if (!step || !all.length) return
    event.preventDefault()
    picked = (picked + step + all.length) % all.length
    all.forEach((row, i) => row.setAttribute('aria-selected', String(i == picked)))
    all[picked]!.scrollIntoView({ block: 'nearest' })
    find.setAttribute('aria-activedescendant', `found-${picked}`)
  })
  // The field keeps its focus under a press, or the list would go before the press was over. Choosing waits for the end of
  // it, so that none of it falls through to the menu behind, and a finger can scroll the list.
  found.addEventListener('pointerdown', (event) => event.preventDefault())
  found.addEventListener('click', ({ target }) => lead((target as Element).closest('li')))
}

/** Has `/` lead to the search from anywhere that is not a field. */
export function listenToSlash(): void {
  addEventListener('keydown', (event) => {
    // With one of these held it is a shortcut of the browser or an extension. Shift is let through, as some keyboards need it
    if (event.key != '/' || event.ctrlKey || event.altKey || event.metaKey) return
    if ((event.target as Element).closest?.('input, textarea, [contenteditable]')) return
    event.preventDefault()
    if (NARROW.matches) showMenu(true)
    $('#find').focus()
  })
}
