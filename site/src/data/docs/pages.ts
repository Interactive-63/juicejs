// The pages of the docs in the order they are read, the parts of each, and where an id is. The menu, the search, the
// headings and every link in the words come from here.
import { QUESTIONS } from './answers'
import { FUNCTIONS, nameOf } from './facts'
import { KINDS } from './kinds'

/** One part of a page: a heading and what is under it. */
export interface Part {
  id: string
  name: string
  /** Its first paragraph, with code in backticks. */
  say?: string
  /** What the search looks through where that is not its first paragraph. */
  find?: string
}

/** One page of the docs. */
export interface DocsPage {
  id: string
  name: string
  group: string
  /** What it is about, in a sentence or two under its name. */
  lede?: string
  parts: Part[]
}

const LEARN = 'Learn it', KINDS_GROUP = 'The juices', LOOK_UP = 'Look it up'

/** The page that `/docs/` itself is. */
export const FIRST = 'docs'

/** Words as part of an id. */
export const slug = (words: string) => words.toLowerCase().replace(/[^a-z]+/g, '-')

/** Every page of the docs. */
export const DOCS: DocsPage[] = [
  {
    id: FIRST, name: 'Where to start', group: LEARN,
    lede: 'With Juice JS any element can move with one line of HTML. A button sinks when it is pressed. A list glides into its new order. You write the line and it does the rest.',
    parts: [
      { id: 'try-one', name: 'Try one', say: 'Press the button. Then change `pop` to `burst` in the code and press it again.' },
      { id: 'what-for', name: 'What do you want to do?' },
      { id: 'words-used', name: 'The words used here' },
      { id: 'these-pages', name: 'How these pages work' },
    ],
  },
  {
    id: 'basics', name: 'The basics', group: LEARN,
    lede: 'Five ideas cover everything you can write in an attribute.',
    parts: [
      { id: 'the-line', name: 'The parts of a line', find: 'When it plays. What it does. How much.' },
      { id: 'when', name: 'When it plays', say: 'Change the attribute’s name to change the moment.' },
      { id: 'how-much', name: 'How much', say: 'Settings go in brackets after the name. Leave them out and you get the defaults.' },
      { id: 'together', name: 'More than one', say: 'A space plays them together. A bar waits for the first to finish.' },
      { id: 'elsewhere', name: 'On something else', say: 'A juice plays on the element that carries it. Give it a `target` and it plays there instead.' },
      { id: 'other-attributes', name: 'Other attributes' },
    ],
  },
  {
    id: 'css-and-events', name: 'CSS and events', group: LEARN,
    lede: 'An attached juice tells your page what it is doing. Your CSS can draw it and your script can hear it.',
    parts: [
      { id: 'css', name: 'Draw it with CSS', say: 'A value arrives as a custom property and a state arrives as an attribute, so what it looks like is up to you.' },
      { id: 'events', name: 'Hear it from your script', say: 'Listen as you would for a click. Every event bubbles, so you can listen on something further out.' },
      { id: 'hide', name: 'Hide it until it arrives', say: 'An entrance plays on something that is already there, so on a slow phone it can be seen for a moment first. To hide it until then, put this in the `<head>`:' },
    ],
  },
  {
    id: 'blends', name: 'Blends', group: LEARN,
    lede: 'A blend is a few juices under one name. Use it anywhere a juice goes: `juice-click="success"`',
    parts: [
      { id: 'ten-blends', name: 'Ten to start with', say: 'Press a name to play it.' },
      { id: 'own-blend', name: 'One of your own', say: 'Name it once and use it all over the site. Change it in one place and every button follows.' },
      { id: 'interrupt', name: 'Playing it again too soon', say: 'Options go last: `define(\'order-up\', \'pop burst\', { interrupt: \'ignore\' })`' },
    ],
  },
  {
    id: 'box', name: 'Juice Box', group: LEARN,
    lede: 'For plain HTML with nothing written on it. One call and every button, panel and field on the page answers.',
    parts: [
      { id: 'box-on', name: 'Turn it on' },
      { id: 'box-changes', name: 'What it covers', find: 'Change one part or leave it out. An attribute of your own on an element always wins.' },
    ],
  },
  {
    id: 'script', name: 'From your script', group: LEARN,
    lede: 'Everything an attribute does can be done from JavaScript, for the moments that only your own code knows about.',
    parts: [
      { id: 'play', name: 'Play a juice', say: '`play` takes the same text an attribute does and tells you when it has finished.' },
      { id: 'springs', name: 'Springs', say: '`move` puts an element on a spring and `spring` does the same for any number. Send either one somewhere new halfway there and it keeps its speed.' },
      { id: 'later', name: 'Add one later' },
    ],
  },
  {
    id: 'your-own', name: 'A juice of your own', group: LEARN,
    lede: 'For something the library does not have. Register it before the page is read and it is written like any other.',
    parts: [
      { id: 'own-fired', name: 'One that is fired' },
      { id: 'own-attached', name: 'One that stays on', say: 'Return a function that stops it. What `api` moved, set or marked is undone for you. Take anything you added to `api.clock` off yourself.' },
      { id: 'own-types', name: 'In TypeScript' },
    ],
  },
  {
    id: 'site-wide', name: 'Site-wide settings', group: LEARN,
    lede: 'Set once in your own script. Every juice on the page follows.',
    parts: [
      { id: 'feel', name: 'Feel', say: 'The juices share five springs, so one change goes through everything. `response` is roughly how long it takes to get there, in milliseconds. `bounce` is how springy it is, from 0 for none to 0.9 for a lot.' },
      { id: 'sound', name: 'Turning sound on', say: 'Sound is off until you turn it on, and browsers stay silent until a visitor’s first tap, click or key. Let people choose it.' },
      { id: 'less-motion', name: 'Less motion', say: 'Some people ask their computer for less movement. Juice JS follows that by itself. To see your own page that way:' },
      { id: 'config', name: 'Configuration' },
    ],
  },
  ...KINDS.map(({ id, name, say, juices }) => ({ id, name, group: KINDS_GROUP, lede: say, parts: juices.map((juice) => ({ id: `juice-${juice}`, name: juice })) })),
  { id: 'every', name: 'Every juice', group: LOOK_UP, lede: 'All 55 by what they are for. Each name goes to its example and settings.', parts: [] },
  {
    id: 'functions', name: 'Every function', group: LOOK_UP,
    lede: 'With npm, import each one from the entry named above it. With the script tag they are on `juice`, apart from `inspect` and `report`. `tune` needs `juice.dev.js`.',
    parts: [
      { id: 'imports', name: 'What to import', say: 'Which import has which juice, for npm only. A group is a list, so it goes in with three dots: `use(...transform)`. One juice goes in by its name: `use(pop)`. The ten blends are `blends` from `@interactive-63/juicejs/feedback` and go in `define()`.' },
      ...Object.keys(FUNCTIONS).map((entry) => ({ id: entry.replace('/', '-'), name: entry })),
    ],
  },
  {
    id: 'underneath', name: 'How it works underneath', group: LOOK_UP,
    lede: 'You need none of this to use it. It is here for when you want to know what is running on your page.',
    parts: [
      { id: 'two-ways', name: 'Two ways of moving', say: 'Most fired juices are worked out once and handed to the browser as one of its own animations, through the Web Animations API on `document.timeline`. A spring is traced into a CSS `linear()` easing, so the browser plays it like any other.' },
      { id: 'touches', name: 'What it changes', say: 'Only these things on your page, and each is taken off when it is finished with.' },
      { id: 'tidying-up', name: 'Mistakes and tidying up' },
      { id: 'maths', name: 'The springs', say: 'Each one is a damped spring with a mass of 1. `response` is how long one swing would take with nothing slowing it down. The damping ratio is 1 minus `bounce`. They are written that way because both can be seen, and stiffness and damping follow from them.' },
      { id: 'sizes', name: 'What each part weighs', say: 'In KB, gzipped. The script tag’s file has all of it in {size} KB, which is less than these add up to because one file squeezes better than many.' },
      { id: 'speed', name: 'What it costs to run', say: 'Measured in Chrome on a desktop computer, and again with its processor slowed six times to stand in for a slow phone. It is the time Juice JS takes and not what the browser needs to draw the result. A frame at 60 a second has 16.7 ms.' },
      { id: 'browsers', name: 'Browsers', say: 'Chrome and Edge from 113, Firefox from 112 and Safari from 17.2, on phones as well as computers. That is when each one learnt `linear()`, the newest thing it uses. The tests run in Chromium, Firefox and WebKit.' },
    ],
  },
  { id: 'questions', name: 'Questions', group: LOOK_UP, parts: Object.keys(QUESTIONS).map((name) => ({ id: slug(name), name })) },
  { id: 'stuck', name: 'When nothing plays', group: LOOK_UP, lede: 'Check these in order.', parts: [] },
]

/** Where a page of the docs is. */
export const docsAddress = (id: string) => (id == FIRST ? '/docs/' : `/docs/${id}/`)

/** The site's other pages that words can link to, and the parts of Get started. */
const ELSEWHERE: Record<string, string> = {
  'get-started': '/get-started/',
  ...Object.fromEntries(['add-it', 'first-line', 'set-up', 'assistant', 'any-project'].map((id) => [id, `/get-started/#${id}`])),
}

// Every id a link can name, with its address. What sits inside a part is on that part's page.
const PLACES = new Map<string, string>([
  ...Object.entries(ELSEWHERE),
  ...DOCS.flatMap(({ id, parts }) => [[id, docsAddress(id)], ...parts.map((part) => [part.id, `${docsAddress(id)}#${part.id}`])] as [string, string][]),
  ['shared', `${docsAddress('basics')}#shared`],
  ...Object.values(FUNCTIONS).flat().map(({ call }) => [`function-${nameOf(call)}`, `${docsAddress('functions')}#function-${nameOf(call)}`] as [string, string]),
  ...Object.entries(QUESTIONS).flatMap(([group, list]) => list.map((_, i) => [`ask-${slug(group)}-${i}`, `${docsAddress('questions')}#ask-${slug(group)}-${i}`] as [string, string])),
])

/** The address of whatever has this id, on whichever page it is. A link to nothing is a mistake, so it stops the build. */
export function placeOf(id: string): string {
  const place = PLACES.get(id)
  if (!place) throw new Error(`Nothing in the docs has the id "${id}".`)
  return place
}
