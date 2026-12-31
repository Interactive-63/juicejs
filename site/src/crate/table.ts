// The table under the crate with every setting of the opened juice, and the link down to it.
import { SHARED } from './definitions'
import { settingsTable } from './markup'
import { $, STILL } from './page'
import type { Thing } from './types'

const section = $('#settings'), link = $('.every')

// Shows an opened piece's settings, or puts the table away.
export function fillTable(p: Thing | null): void {
  const html = p ? settingsTable(p.def, SHARED) : ''
  section.innerHTML = html
  section.hidden = link.hidden = !html
  if (html) $('.louder', section).hidden = !p.def.settings.some((s) => p.values[s.name] != s.default)
}

// The link goes down to the table without a step in the browser's history.
export function listenToLink(): void {
  link.addEventListener('click', (e) => {
    e.preventDefault()
    section.scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' })
    $('h2', section).focus({ preventScroll: true })
  })
}
