// Examples: the code on the left is what runs on the right, and a reader can change it.
import type { Sample } from '../data/docs/examples'
import { play } from '../crate/juice'
import { barOf, colour, forTag, LANGUAGES, type Language } from './code'
import { choose } from './controls'
import { $, $$, after } from './page'
import { runner, SHORTEST } from './runner'
import { seamed } from './seam'
import { markWay, onWay, written } from './way'

const PARTS = Object.keys(LANGUAGES) as Language[]
// How long after the last key the code runs, ms.
const RUN_AFTER = 260
// How far outside the window an example starts and stops, so only the ones near the reader are running.
const NEAR = '700px 0px'

// The pieces of code an example can show, read from the page. One that shares a part with the first only names it.
function optionsIn(at: HTMLElement): Sample[] {
  const options: Sample[] = []
  for (const each of $$(':scope > .options > div', at)) {
    const { open, tall, again, same } = each.dataset
    const option: Sample = { open: (open as Language) ?? 'html', tall: Number(tall) || SHORTEST, again: again != null }
    for (const part of (same?.split(' ') ?? []) as Language[]) option[part] = options[0]?.[part]
    for (const pre of $$('pre', each)) option[pre.dataset.part as Language] = pre.textContent
    options.push(option)
  }
  return options
}

// Makes one example work.
function start(at: HTMLElement, signal: AbortSignal): void {
  const options = optionsIn(at), pills = at.previousElementSibling
  const bar = $('.bar', at), sheet = $('.sheet', at), shown = $('pre code', at), field = $<HTMLTextAreaElement>('textarea', at), holder = $('.holder', at), live = $('.live', at), wrong = $('.wrong', at)
  const player = runner(holder, (words) => (wrong.textContent = words))
  let option: Sample, code: Sample, language: Language, timer = 0, changed: Partial<Record<Language, boolean>> = {}
  const fresh = (): Sample => ({ ...option, js: option.js && written(option.js) })

  function paint(): void {
    shown.innerHTML = `${colour(field.value)}\n`
    $('[data-undo]', bar).hidden = !Object.values(changed).some(Boolean)
  }
  // Marks the lines that a new choice changed, and lets the marks go.
  function mark(before: string): void {
    const had = new Set(before.split('\n'))
    field.value.split('\n').forEach((line, row) => {
      if (had.has(line) || !line.trim()) return
      const strip = document.createElement('i')
      strip.className = 'strip'
      strip.style.setProperty('--row', String(row))
      sheet.prepend(strip)
      play('fade(0, 1100, mode:to, ease:ease-in)', strip).finished.then(() => strip.remove())
    })
  }
  function look(to: Language): void {
    language = to
    field.value = code[to]!
    for (const tab of $$('[data-language]', bar)) choose(tab, tab.dataset.language == to)
    const picker = $('.spelling', bar)
    if (picker) picker.hidden = to != 'js' || option.js == forTag(option.js!)
    paint()
  }
  function run(plays = false): void {
    wrong.textContent = ''
    player.run({ html: code.html ?? '', css: code.css ?? '', js: code.js ?? '', play: plays })
  }
  function open(to: Sample, picked = false): void {
    const before = picked ? code[to.open!] ?? '' : ''
    option = to
    code = fresh()
    changed = {}
    bar.innerHTML = barOf(PARTS.filter((part) => code[part]), to.open!, !!to.again)
    markWay(bar)
    look(to.open!)
    // Room for the result from the start, so the page does not move under a reader as it arrives
    holder.style.setProperty('--tall', `${to.tall}px`)
    if (!picked) return
    mark(before)
    run(at.dataset.plays != null)
  }

  if (pills?.matches('.seg')) pills.addEventListener('picked', ({ target }) => open(options[Number((target as HTMLElement).dataset.at)]!, true))
  bar.addEventListener('picked', ({ target }) => {
    const { language: to } = (target as HTMLElement).dataset
    if (to) look(to as Language)
  })
  bar.addEventListener('click', ({ target }) => {
    if ((target as Element).closest('[data-again]')) run()
    if (!(target as Element).closest('[data-undo]')) return
    code = fresh()
    changed = {}
    look(language)
    run()
    field.focus()
  })
  field.addEventListener('input', () => {
    code[language] = field.value
    changed[language] = field.value != fresh()[language]
    paint()
    clearTimeout(timer)
    timer = after(RUN_AFTER, run)
  })
  onWay(() => {
    if (!code.js || changed.js) return
    code.js = written(option.js!)
    if (language == 'js') look('js')
  }, { signal })
  open(options[0]!)
  seamed(at, $('.code', at), live, { signal, cut: true })
  const near = new IntersectionObserver((entries) => {
    if (!entries.at(-1)!.isIntersecting) player.stop()
    else if (!player.live) run()
  }, { rootMargin: NEAR })
  near.observe(live)
  signal.addEventListener('abort', () => {
    clearTimeout(timer)
    near.disconnect()
    player.stop()
  })
}

/** Makes every example on the page work, until it is left. */
export function startExamples(signal: AbortSignal): void {
  for (const at of $$('.example')) start(at, signal)
}
