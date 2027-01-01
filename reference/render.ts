// Writes the reference page: the words joined to the library's own definitions, so a default, an argument or a size
// on the page is always the real one.
import { config } from '../src/core/config.js'
import { feel } from '../src/core/feel.js'
import type { AttachedDef, FiredDef, JuiceSpec } from '../src/core/registry.js'
import { report, type SpringReport } from '../src/dev/report.js'
import { JUICES, SHARED } from '../src/dev/names.js'
import * as feedback from '../src/feedback/index.js'
import * as intent from '../src/intent/index.js'
import * as motion from '../src/motion/index.js'
import * as words from './words.js'
import type { JuiceWords } from './words.js'

/** What each juice does for somebody who asks for less motion. */
export const REDUCED = {
  safe: 'in full',
  reduce: 'at a fraction of its strength',
  skip: 'not played',
  same: 'the same',
  instant: 'arrives at once',
  off: 'left off',
}

/** What one juice does for somebody who asks for less motion. */
export const less = (def: FiredDef<any> | AttachedDef<any>, own: JuiceWords): string => own.less ?? REDUCED[def.reduced]

/** The fired juices by group, as @interactive-63/juicejs/feedback exports them. */
export const groups = Object.entries(feedback).filter((entry): entry is [string, FiredDef<any>[]] => Array.isArray(entry[1]))

const attachedIn = (entry: object) => Object.values(entry).filter((value): value is AttachedDef<any> => value?.kind == 'attached')
/** The attached juices by entry. */
export const layers: [string, AttachedDef<any>[]][] = [
  ['motion', attachedIn(motion)],
  ['intent', attachedIn(intent)],
]

/** A setting's name as an attribute writes it. */
export const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)

/** A value as an attribute writes it. */
export function written(value: unknown): string {
  if (Array.isArray(value)) return typeof value[0] == 'number' && value.length == 2 ? value.join('..') : `'${value.join(',')}'`
  const text = String(value)
  return typeof value == 'string' && /[\s,|]/.test(text) && !/^[a-z]+\(.*\)$/.test(text) ? `'${text}'` : text
}

// A table, or nothing when it has no rows.
const table = (head: string[], rows: string[][]) =>
  rows.length ? [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((row) => `| ${row.join(' | ')} |`), ''] : []

// A list of names with their meanings.
const list = (entries: Record<string, string> | undefined, show: (name: string) => string) =>
  Object.entries(entries ?? {}).map(([name, does]) => `${show(name)} (${does})`)

/** The settings of a juice, its arguments first, then what else it has: each one's name, default and words. */
export function settingsOf(def: FiredDef<any> | AttachedDef<any>, own: JuiceWords): [name: string, starts: string, does: string][] {
  const args = (def.args ?? []) as string[]
  const names = [...new Set([...args, ...Object.keys(def.defaults), ...(JUICES[def.name]?.settings ?? [])])].filter((name) => !SHARED.includes(name) || own.settings?.[name])
  return names.map((name) => {
    const value = def.defaults[name]
    return [kebab(name), value == null || value === '' ? '' : written(value), own.settings?.[name] ?? '']
  })
}

// Those settings as a table.
const settings = (def: FiredDef<any> | AttachedDef<any>, own: JuiceWords) =>
  table(
    ['Setting', 'Default', ''],
    settingsOf(def, own).map(([name, starts, does]) => [`\`${name}\``, starts && `\`${starts}\``, does]),
  )

// One fired juice.
function fired(def: FiredDef<any>): string[] {
  const own = words.FIRED[def.name]!
  const shared = Object.entries(def.defaults).filter(([name]) => SHARED.includes(name))
  const starts = shared.map(([name, value]) => `\`${kebab(name)}\` ${written(value)}`)
  return [
    `#### ${def.name}`,
    '',
    `${own.does}. \`${def.name}${def.args?.length ? `(${def.args.map((name) => kebab(String(name))).join(', ')})` : ''}\`.${starts.length ? ` Starts at ${starts.join(', ')}.` : ''} Reduced motion: ${less(def, own)}.`,
    '',
    ...settings(def, own),
  ]
}

// One attached juice.
function attached(def: AttachedDef<any>): string[] {
  const own = words.ATTACHED[def.name]!
  const value = def.when || def.state || !def.args?.length ? '' : `="${def.args.map(String).join(', ')}"`
  const hands = [...list(own.vars, (name) => `\`--juice-${name}\``), ...list(own.states, (name) => `\`data-juice-${name}\``)]
  const events = list(own.events, (name) => `\`juice:${name}\``)
  return [
    `#### ${def.name}`,
    '',
    `${own.does}. \`juice-${def.name}${value}\`. Reduced motion: ${less(def, own)}.${own.keyboard ? ` Keyboard: ${own.keyboard}.` : ''}`,
    '',
    ...settings(def, own),
    ...(hands.length ? [`For CSS: ${hands.join(', ')}.`, ''] : []),
    ...(events.length ? [`Events: ${events.join(', ')}.`, ''] : []),
  ]
}

/** A blend as an attribute writes it. */
export const blend = (spec: JuiceSpec[]) =>
  spec
    .map(({ type, ...given }) =>
      type == 'pause' && !given.duration
        ? '|'
        : type + (Object.keys(given).length ? `(${Object.entries(given).map(([name, value]) => `${kebab(name)}:${written(value)}`).join(', ')})` : ''),
    )
    .join(' ')

/** A feel role's value, and for a spring what it does. */
export function role(name: string): string[] {
  const value = (feel() as unknown as Record<string, unknown>)[name]
  if (typeof value != 'object') return [`\`${value}\``, '']
  const { response, bounce, settle, overshoot, peak } = report(name) as SpringReport
  const past = overshoot ? `, ${(overshoot * 100).toFixed(1)}% past at ${peak} ms` : ', never past'
  return [`\`${response} ${bounce}\``, `stops in ${settle} ms${past}`]
}

/** What an option is set to before anybody changes it, or nothing for one that starts unset. */
export const option = (name: string): string => String((config() as unknown as Record<string, unknown>)[name] ?? '')

/** Every attribute a fired juice can go in, and what it plays on. */
export const whens: string[][] = [
  ...Object.entries(words.WHENS).map(([name, does]) => [`\`juice-${name}\``, does]),
  ['`juice-press`', 'pressed; held until it is let go. Needs `press` registered'],
  ['`juice-hold`', 'held to the end. Needs `hold` registered'],
  ['`juice-on-<event>`', 'an event called `<event>` or `juice:<event>`, such as `juice-on-cart-added`. HTML reads attributes in lower case, so the event needs a lower case name'],
  ['`juice-hover-end`, `juice-focus-end`, `juice-press-end`', 'the end of a hold'],
]

const code = (language: string, text: string) => [`\`\`\`${language}`, text.trim(), '```', '']

const SETUP = `
// juice.js, loaded once by every page
import { define, use } from '@interactive-63/juicejs'
import { bind } from '@interactive-63/juicejs/dom'
import { appearance, audio, blends, haptics, particles, screen, text, timing, transform } from '@interactive-63/juicejs/feedback'
import { press } from '@interactive-63/juicejs/intent'
import { travel } from '@interactive-63/juicejs/motion'

// The named blends use all of these.
use(...transform, ...appearance, ...particles, ...text, ...screen, ...audio, ...haptics, ...timing)
use(press, travel)
define(blends)
bind()

// While making a page: warns of any attribute that will not work.
if (import.meta.env.DEV) import('@interactive-63/juicejs/dev').then(({ inspect }) => inspect())
`

const FIRST = `
<button juice-press juice-click="tap">Save</button>
<ul juice-travel>...</ul>
<section juice-inview="enter">...</section>
`

const SCRIPT = `
<script src="juice.js"></script>
<script>
  document.querySelector('#save').onclick = (event) => juice.play('success', event.target)
</script>
`

const FROM_SCRIPT = `
import { play } from '@interactive-63/juicejs'
import { move, spring } from '@interactive-63/juicejs/motion'

play('pop(0.2) burst', button)                    // a blend, once
move(card).to({ x: 240, rotate: 4 })              // an element, on a spring

const progress = spring('follow')                 // any number, on a spring
progress.on((value) => panel.style.setProperty('--shown', value))
progress.to(1)
`

const OWN = `
use({
  name: 'nod',
  kind: 'fired',
  defaults: { angle: 6, duration: 300 },
  args: ['angle'],      // the settings an attribute gives in order: juice-click="nod(10)"
  scales: ['angle'],    // the settings that get smaller with intensity, and under reduced motion
  reduced: 'reduce',    // under reduced motion: 'safe' plays in full, 'reduce' at a fraction, 'skip' not at all
  play: (ctx, p) => ctx.animate([{}, { transform: \`rotate(\${p.angle}deg)\` }, {}]),
})

use({
  name: 'sway',
  kind: 'attached',
  layer: 'motion',
  defaults: { angle: 4 },
  args: ['angle'],
  reduced: 'off',       // under reduced motion: 'same', 'instant' or 'off'
  attach(el, p, api) {
    const mover = api.move(el)
    return api.pointer.subscribe(() => {
      const x = api.pointer.x   // Infinity once the pointer has left the window
      mover.to({ rotate: isFinite(x) ? (x / innerWidth - 0.5) * p.angle : 0 })
    })
  },
})
`

const HIDE = `
.js [juice-inview]:not([data-juice-seen]) { opacity: 0; }
`

const HIDE_ONLY_IF = `
<script>
  const page = document.documentElement
  page.classList.add('js')
  addEventListener('load', () => {
    if (!window.juice) page.classList.remove('js')
  })
</script>
`

// The whole page.
export function reference(): string {
  const index = [...layers.flatMap(([, defs]) => defs.map((def) => [def.name, words.ATTACHED[def.name]!, true] as const)), ...groups.flatMap(([, defs]) => defs.map((def) => [def.name, words.FIRED[def.name]!, false] as const))]
  return [
    '# Juice JS reference',
    '',
    'Everything the library has. Written by `npm run reference` from the source, so edit the source and not this page.',
    '',
    '## Setting up',
    '',
    'With a bundler, register the juices a site uses once:',
    '',
    ...code('js', SETUP),
    'Then write attributes:',
    '',
    ...code('html', FIRST),
    'In React write `juice-press=""` and never a bare `juice-press`, since React drops an attribute that has no value.',
    '',
    'A juice that is not registered does nothing. A blend plays the juices it has and skips the rest, with a warning while developing, so register every group your blends use.',
    '',
    'With no bundler, one script has everything registered and the page bound. Its functions are on `juice`. `juice.dev.js` is the same with the warnings and the check, and `juice.tune()` opens the tuning panel: use it while making a page, and never for visitors.',
    '',
    ...code('html', SCRIPT),
    'From script:',
    '',
    ...code('js', FROM_SCRIPT),
    'To hide something until its entrance, put this in the `<head>`. It takes the class off again if Juice JS never arrives, so nothing stays hidden:',
    '',
    ...code('html', HIDE_ONLY_IF),
    'And in the CSS:',
    '',
    ...code('css', HIDE),
    'With a bundler, put `window.juice = true` after `bind()`, so the script above can tell that it is there.',
    '',
    '## Every juice',
    '',
    'An attached juice is an attribute of its own (`juice-travel`) and stays on its element. A fired juice plays when something happens (`juice-click="pop"`) and ends.',
    '',
    ...table(['Juice', 'Kind', ''], index.map(([name, own, stays]) => [`\`${name}\``, stays ? 'attached' : 'fired', own.does])),
    '## Attached juices',
    '',
    'Every attribute may be written `juice-...` or `data-juice-...`. Settings go in the value, in order or by name: `juice-drag="x, finish:0.6"`. Keyboard, touch and reduced motion are handled.',
    '',
    ...layers.flatMap(([name, defs]) => [`### From @interactive-63/juicejs/${name}`, '', ...defs.flatMap(attached)]),
    '## Fired juices',
    '',
    `Register a group with \`use(...${groups[0]![0]})\`. Every fired juice also takes:`,
    '',
    ...table(['Setting', ''], Object.entries(words.SHARED).map(([name, does]) => [`\`${kebab(name)}\``, does])),
    ...groups.flatMap(([name, defs]) => [`### ${name}: ${words.GROUPS[name]}`, '', ...defs.flatMap(fired)]),
    '## When a fired juice plays',
    '',
    ...table(['Attribute', 'Plays on'], whens),
    'A hold plays to its strongest and stays there, then goes back.',
    '',
    '## Other attributes',
    '',
    ...table(['Attribute', ''], Object.entries(words.ATTRIBUTES).map(([name, does]) => [`\`juice-${name}\``, does])),
    '## Writing a blend',
    '',
    '- Juices with a space between them play together: `pop blip(high)`.',
    '- `|` starts the next once the last has finished: `shake | pop`. `pause(200)` waits as well.',
    '- Settings go in brackets, in order and then by name: `shake(6, 300ms)`, `pop(0.2, delay:100)`. One in order cannot follow one by name.',
    '- `4..7` is a fresh number between the two each time. `0.3s`, `300ms`, `6px` and `8deg` take their unit.',
    "- A value with a space or a comma goes in single quotes: `target:'within:.a, .b'`.",
    '- A named blend takes settings for every juice in it: `nope(intensity:2)`.',
    '',
    '### Targets',
    '',
    ...table(['`target:`', ''], Object.entries(words.TARGETS).map(([name, does]) => [`\`${name}\``, does])),
    '## Named blends',
    '',
    ...table(['Blend', 'For', 'Plays'], Object.entries(feedback.blends).map(([name, spec]) => [`\`${name}\``, words.BLENDS[name]!, `\`${blend(spec as JuiceSpec[]).replaceAll('|', '\\|')}\``])),
    '## The feel set',
    '',
    'The values every juice reads, so one change retunes a site: `feel({ open: { response: 400, bounce: 0.1 } })`. A spring is how long it takes in ms (`response`) and how much it bounces (0 for none, 0.9 for a lot; below 0 it gets there more slowly), and can be given as a role, as `"400 0.1"` or as data. A stiffness and damping ratio convert: response is 6283 / √stiffness, bounce is 1 − damping ratio.',
    '',
    ...table(['Role', 'Value', 'For', ''], Object.entries(words.FEEL).map(([name, does]) => [`\`${name}\``, role(name)[0]!, does, role(name)[1]!])),
    '## Juice Box',
    '',
    'A tuned set on plain HTML elements, with no attributes to write: `import { box } from \'@interactive-63/juicejs/box\'`, then `box()`. Register what it uses: `press`, `open`, `smooth` and the groups in `tap` and `nope`. Replace an element\'s set with `box({ button: { press: \'\' } })`, or drop it with `box({ button: false })`.',
    '',
    ...table(['Name', ''], Object.entries(words.BOX).map(([name, does]) => [`\`${name}\``, does])),
    '## Configuration',
    '',
    '`config({ sound: true })`.',
    '',
    ...table(['Setting', 'Default', ''], Object.entries(words.CONFIG).map(([name, does]) => [`\`${name}\``, option(name) && `\`${option(name)}\``, does])),
    '## A juice of your own',
    '',
    'For something the library does not have. Register it before `bind()`, and it is written like any other.',
    '',
    ...code('js', OWN),
    'A fired juice is given `ctx`: `el`, `event`, `rand()`, `animate(keyframes, options?)`, `after(fn)` for anything that must wait for its delay, and `timer(ms)`. It returns what it started. An attached juice is given `api`: `move(el)`, `spring(spring?)`, `feel(role)`, `pointer`, `clock`, `rect(el)`, `emit(el, name, detail?)`, `setVar(el, name, value)` and `setState(el, name, value?)`. It returns a function that stops it. The springs, moves, variables and states it was given through `api` are undone for it, and what it added to `clock` it takes off itself. In TypeScript, the types are `FiredDef` and `AttachedDef`, from `juicejs`.',
    '',
    '## Functions',
    '',
    ...Object.entries(words.FUNCTIONS).flatMap(([entry, functions]) => [`### ${entry}`, '', ...Object.values(functions).map(([call, does]) => `- \`${call}\`: ${does}.`), '']),
  ]
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trimEnd()
    .concat('\n')
}
