// What the search can find: every juice, page, part, job, blend, function, option, attribute, setting and question.
import type { Thing } from '../../docs/finding'
import { JOBS, QUESTIONS } from './answers'
import { CONFIG, FACTS, FUNCTIONS, nameOf, NAMED, OTHER, SHARED, WHENS, type Cells } from './facts'
import { bare } from './marked'
import { DOCS, placeOf, slug } from './pages'

// Rows of a table as things to find. A row that names several goes by the first of them.
const rows = (table: Cells[], kind: string, to: string): Thing[] => table.map((row) => ({ name: bare(row[0]!.split(',')[0]!), kind, words: bare(row.at(-1)!), to: placeOf(to) }))

/** All of it, in the order that breaks a tie. */
export const THINGS: Thing[] = [
  ...Object.values(FACTS).map(({ name, say, settings }) => ({ name, kind: 'Juice', words: `${bare(say)} ${settings.map(([setting]) => bare(setting!)).join(' ')}`, to: placeOf(`juice-${name}`) })),
  ...DOCS.map(({ id, name, group, lede }) => ({ name, kind: group, words: bare(lede ?? ''), to: placeOf(id) })),
  ...DOCS.flatMap((page) => page.parts.filter(({ id }) => !id.startsWith('juice-')).map(({ id, name, say, find }) => ({ name, kind: page.name, words: bare(say ?? find ?? ''), to: placeOf(id) }))),
  ...JOBS.map(([name, use, to]) => ({ name, kind: 'How to', words: bare(use), to: placeOf(to) })),
  ...NAMED.map(({ name, use }) => ({ name, kind: 'Blend', words: bare(use), to: placeOf('ten-blends') })),
  ...Object.values(FUNCTIONS).flat().map(({ call, does }) => ({ name: nameOf(call), kind: 'Function', words: bare(does), to: placeOf(`function-${nameOf(call)}`) })),
  ...rows(CONFIG, 'Configuration', 'config'),
  ...rows(WHENS, 'Attribute', 'when'),
  ...rows(OTHER, 'Attribute', 'other-attributes'),
  ...rows(SHARED, 'Setting', 'shared'),
  ...Object.entries(QUESTIONS).flatMap(([group, list]) => list.map(([name, words], i) => ({ name, kind: 'Question', words: bare(words), to: placeOf(`ask-${slug(group)}-${i}`) }))),
]
