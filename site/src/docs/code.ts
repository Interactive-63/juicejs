// Code as the docs show it: its colours, the two ways it is written and the bar over an example. The build and the
// browser both use this, so what is sent and what is redrawn are the same.

/** How a reader is adding the library: with the script tag or with npm. */
export type Way = 'tag' | 'npm'

/** The parts an example's code comes in, with what each is called. */
export const LANGUAGES = { html: 'HTML', css: 'CSS', js: 'JS' }
export type Language = keyof typeof LANGUAGES

/** Text with nothing in it that HTML would read as its own. */
export const plain = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

const CALLS = 'use|define|bind|play|blend|feel|config|move|spring|springAt|settleTime|stagger|box|inspect|attach|preload|sounds'
// Remarks, then what belongs to Juice JS, then the words of the language itself.
const PARTS = new RegExp(
  [
    /(?<quiet>&lt;!--.*?--&gt;|\/\*.*?\*\/|(?<![:\w])\/\/[^\n]*)/,
    /(?<ours>:?(?:data-)?juice-[\w-]+(?:=(?:&quot;.*?&quot;|\{[^}]*\}))?|--juice-[\w-]+|'(?:@interactive-63\/juicejs|\.{0,2}\/?[$\w/]*juice)(?:\/\w+)?(?:\.js)?'|(?<![\w$./-])juice(?:\.dev)?\.js|(?<![\w$./-])juice(?:\.\w+)?(?=[(\s])|(?<![\w$.-])(?:CALLS)(?=\())/,
    /(?<word>&lt;\/?[\w-]+|(?<=[\w"'\s;/])&gt;|(?<![\w$.-])(?:const|let|import|from|export|default|function|return|async|await|new|if)(?![\w-]))/,
  ].map((part) => part.source.replace('CALLS', CALLS)).join('|'),
  'gs',
)

/** Code as coloured HTML: what belongs to Juice JS is orange, the page's own words are pale and remarks are quiet. */
export const colour = (code: string) => plain(code).replace(PARTS, (all, ...rest) => {
  const { quiet, ours } = rest.at(-1) as Record<string, string>
  return `<span class="${quiet ? 'quiet' : ours ? 'ours' : 'word'}">${all}</span>`
})

/** Script as it is written with the script tag: no imports, and what they named is on `juice`. */
export function forTag(code: string): string {
  const names = [...code.matchAll(/^import \{ ([^}]+) \} from '@interactive-63\/juicejs[^\n]*$/gm)].flatMap(([, list]) => list!.split(', '))
  const rest = code.replace(/^import [^\n]*'@interactive-63\/juicejs[^\n]*\n+/gm, '')
  return names.length ? rest.replace(new RegExp(`(?<![\\w$.'-])(${names.join('|')})(?=\\()`, 'g'), 'juice.$1') : rest
}

/** The two buttons that choose how script is written. */
export const wayPicker = () => `<div class="spelling" role="radiogroup" aria-label="Written for"><button role="radio" aria-checked="true" data-way="tag">Script tag</button><button role="radio" aria-checked="false" tabindex="-1" data-way="npm">npm</button></div>`

/** The bar over an example: a tab for each part it has, with the one that is open, and its buttons. */
export function barOf(has: Language[], open: Language, again: boolean): string {
  const tabs = has.map((each) => `<button role="radio" aria-checked="${each == open}"${each == open ? '' : ' tabindex="-1"'} data-language="${each}">${LANGUAGES[each]}</button>`)
  return `<div class="tabs" role="radiogroup" aria-label="Which part">${tabs.join('')}</div><span class="tools">${has.includes('js') ? wayPicker() : ''}<button class="tool" data-undo hidden>Undo</button>${again ? '<button class="tool" data-again>Play again</button>' : ''}<button class="tool" data-copy>Copy</button></span>`
}

/** A file or a folder in a project's tree. */
export interface Row {
  /** What the row says: the last part of its path. */
  part: string
  depth: number
  path: string
  isFile: boolean
  /** Whether it has code to open. */
  opens: boolean
}

/** A project's files as the rows of a tree, each folder once and before what is in it. */
export function treeOf(files: { path: string; opens: boolean }[]): Row[] {
  const rows: Row[] = [], seen = new Set<string>()
  for (const { path, opens } of files) {
    const parts = path.split('/')
    parts.forEach((part, depth) => {
      const at = parts.slice(0, depth + 1).join('/'), isFile = depth == parts.length - 1
      if (seen.has(at)) return
      seen.add(at)
      rows.push({ part, depth, path: at, isFile, opens: isFile && opens })
    })
  }
  return rows
}

/** What is inside a row of the tree. */
export const rowOf = ({ part, isFile, opens }: Row) => (opens ? `<button aria-pressed="false">${plain(part)}</button>` : `<span class="${isFile ? 'given' : 'folder'}">${plain(part)}${isFile ? '' : '/'}</span>`)
