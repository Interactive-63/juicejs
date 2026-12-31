// The files of each kind of project: the tree on the left opens each one on the right. What is in them is in the page,
// as text, where a page without scripts shows it.
import { move, play } from '../crate/juice'
import { colour, rowOf, treeOf } from './code'
import { $, $$ } from './page'
import { seamed } from './seam'

/** Makes Get started's project files work, until the page is left. */
export function startFiles(signal: AbortSignal): void {
  const explorer = $('.explorer'), tree = $('#tree'), marker = move($('.tree-box .marker'), 'snap'), code = $('#file-code code')
  // A file two kinds share keeps its row, so it glides to its new place in the tree
  const rows = new Map($$('li', tree).map((row) => [row.textContent!, row]))
  let project = $('[data-project]')

  function openFile(path: string, still = false): void {
    $('#file-name').textContent = path
    code.innerHTML = colour($(`[data-file="${CSS.escape(path)}"] pre`, project).textContent!)
    code.parentElement!.scrollTo(0, 0)
    for (const row of rows.values()) $('button', row)?.setAttribute('aria-pressed', String(row.dataset.path == path))
    const y = $(`[data-path="${CSS.escape(path)}"]`, tree).offsetTop
    if (still) return void marker.set({ y })
    marker.to({ y })
    play('enter(y:10, duration:260)', code)
  }
  function openProject(name: string): void {
    project = $(`[data-project="${CSS.escape(name)}"]`)
    $('#root-name').textContent = `${project.dataset.root}/`
    const listed = treeOf($$('[data-file]', project).map((file) => ({ path: file.dataset.file!, opens: !!$('pre', file) })))
    const keyOf = ({ part, isFile }: (typeof listed)[number]) => (isFile ? part : `${part}/`), wanted = new Set(listed.map(keyOf))
    for (const [key, row] of rows) if (!wanted.has(key)) row.remove(), rows.delete(key)
    for (const each of listed) {
      const row = rows.get(keyOf(each)) ?? document.createElement('li')
      rows.set(keyOf(each), row)
      row.dataset.path = each.path
      row.style.setProperty('--depth', String(each.depth))
      row.innerHTML = rowOf(each)
      tree.append(row)
    }
    $('#notes-name').textContent = `Worth knowing in ${name}`
    $('#notes').innerHTML = $('.notes', project).innerHTML
    openFile(project.dataset.show!)
  }

  $('#kinds').addEventListener('picked', ({ target }) => openProject((target as HTMLElement).textContent!))
  tree.addEventListener('click', ({ target }) => {
    const row = (target as Element).closest('button')?.parentElement
    if (row) openFile(row.dataset.path!)
  })
  openFile(project.dataset.show!, true)
  seamed(explorer, $('.files', explorer), $('.file', explorer), { signal })
  // The rows are not as tall on every screen
  const resized = new ResizeObserver(() => {
    const row = $('[aria-pressed=true]', tree)?.parentElement
    if (row?.offsetHeight) marker.set({ y: row.offsetTop })
  })
  resized.observe(tree)
  signal.addEventListener('abort', () => resized.disconnect())
}
