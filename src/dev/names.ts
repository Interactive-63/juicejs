// What an author may write, or read back, that the juices' own definitions do not say. The checker and the
// reference both read it from here.

/** What one juice takes and hands out beyond its definition. */
export interface Names {
  /** Settings it reads that have no default. */
  settings?: string[]
  /** States it writes, each a `data-juice-<name>` attribute. */
  states?: string[]
  /** Custom properties it writes, each `--juice-<name>`. */
  vars?: string[]
  /** Events it emits, each `juice:<name>`. */
  events?: string[]
}

/** The "whens" the binder owns. */
export const WHENS = ['click', 'hover', 'focus', 'inview', 'enter', 'leave', 'load', 'invalid', 'submit', 'change', 'input']
/** The "whens" that hold, so `juice-<when>-end` has a moment to play at. */
export const HELD = ['hover', 'focus', 'press']
/** The attributes that are neither a "when" nor a juice. */
export const ATTRIBUTES = ['channel', 'intensity', 'off', 'threshold', 'text', 'to']
/** The states the binder writes. */
export const STATES = ['seen']
/** The settings every fired juice takes. */
export const SHARED = ['delay', 'duration', 'repeat', 'repeatDelay', 'intensity', 'chance', 'cooldown', 'target', 'stagger', 'ease', 'mode']

export const JUICES: Record<string, Names> = {
  // Fired.
  blip: { settings: ['freq'] },
  call: { settings: ['fn'] },
  countUp: { settings: ['to', 'from', 'locale'] },
  event: { settings: ['detail'] },
  floatText: { settings: ['text'] },
  roll: { settings: ['to'] },
  setVar: { settings: ['value'] },
  // Motion.
  travel: { states: ['entering'], events: ['travel'] },
  open: { events: ['open', 'close'] },
  become: { vars: ['progress'], events: ['become'] },
  smooth: { vars: ['value'] },
  follow: { settings: ['lean'], states: ['idle'] },
  // Intent.
  press: { states: ['pressed'], vars: ['press-x', 'press-y'], events: ['press', 'release'] },
  drag: {
    settings: ['coast', 'give', 'lean', 'snap', 'at'],
    states: ['dragging', 'point'],
    vars: ['progress'],
    events: ['dragstart', 'snap', 'dragend'],
  },
  reorder: { states: ['lifted', 'entering'], events: ['reorderstart', 'reordermove', 'reorder', 'reorderend', 'travel'] },
  hold: { settings: ['duration'], states: ['holding'], vars: ['progress'], events: ['hold', 'holdcancel'] },
  edge: { states: ['in', 'out'], vars: ['in-x', 'in-y', 'out-x', 'out-y'] },
  near: { vars: ['near', 'near-x', 'near-y'] },
  intent: { settings: ['grace'], states: ['active'], events: ['active', 'inactive'] },
  linger: { vars: ['life'], events: ['expire'] },
  toward: { states: ['went'], vars: ['toward'], events: ['toward'] },
  quiet: { states: ['typing', 'verdict'], events: ['quiet'] },
  patience: { settings: ['patience'], states: ['waiting'] },
}
