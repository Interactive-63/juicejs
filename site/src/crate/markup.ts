// What is written both in the page as it is sent and by script: the inside of a piece, and the table of a juice's settings.
import type { Juice, Row } from '../data/juices'

/** The parts of a piece: its colour and the juice that fills it, its word, and the small words under that. */
export const innards = (word = '') =>
  `<span class="skin"><span class="juice"></span></span><span class="seat"><span class="big"><span class="ink">${word}</span></span></span><span class="small"></span>`

// Words with what is in backticks marked as code.
const marked = (words: string) => words.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replace(/`([^`]+)`/g, '<code>$1</code>')
// A row of the table. A setting with no default says so.
const row = ([name, starts, does]: Row) => `<tr><th scope="row"><code>${name}</code></th><td>${starts ? `<code>${marked(starts)}</code>` : '<i>not set</i>'}</td><td>${marked(does)}</td></tr>`

/** Every setting of a juice with its default, or nothing for one with none. A fired one has those that all of them take after its own. */
export function settingsTable({ name, kind, every, starts }: Juice, shared: Row[]): string {
  const own = every.map(row).join('')
  const rest = kind == 'fired' ? shared.filter(([setting]) => !every.some(([mine]) => mine == setting)).map(([setting, usual, does]) => row([setting, starts[setting] ?? usual, does])).join('') : ''
  if (!own && !rest) return ''
  const group = own && rest ? '<tr class="group"><th colspan="3" scope="rowgroup">Every effect takes these too</th></tr>' : ''
  return `<h2 tabindex="-1">Settings for ${name}</h2>
<p class="louder" hidden>The defaults are made for a normal button. The piece above is much bigger, so some of its settings start higher.</p>
<table><thead><tr><th scope="col">Setting</th><th scope="col">Default</th><th scope="col">What it does</th></tr></thead>${own && `<tbody>${own}</tbody>`}${rest && `<tbody>${group}${rest}</tbody>`}</table>`
}
