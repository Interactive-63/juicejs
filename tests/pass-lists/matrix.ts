// The three pass lists as a table: one row per registered juice, one column per item of its layer's list. Each
// cell says how the item is checked: by the pass-list table for every juice, by an existing test named by file and
// title, as not applying (with the reason), or as a gap nothing checks yet. A cell may hold several of these.

/** A test named by its file under tests/ and its title as written. */
export interface Named {
  spec: string
  title: string
}

/** 'table': tests/browser/pass-lists.spec.ts checks it for every juice of the layer. */
export type Check = 'table' | `n/a: ${string}` | `gap: ${string}` | Named
export type Cell = Check | Check[]

export type Layer = 'feedback' | 'motion' | 'intent'

export interface Row {
  juice: string
  layer: Layer
  cells: Cell[]
}

// The agreed items of each layer's pass list, in order.
export const COLUMNS: Record<Layer, string[]> = {
  feedback: [
    'leaves nothing behind: the element as the author styled it',
    "plays on top of the author's own transform",
    'never throws into the page; a missing juice is skipped and the rest play',
    'declares its reduced motion class; sound and colour still play',
    'flashes capped at three a second',
    'sound off until turned on, and nothing before the first gesture',
    'fifty firings fast do not pile up',
    'anything added is hidden from readers and cannot be clicked',
    'tested in Chromium, Firefox and WebKit',
  ],
  motion: [
    'always interruptible: retargets from where it is at the speed it had',
    'the same motion at 60 and 120 frames a second, no jump when a background tab returns',
    'the same values and clock give the same frames',
    'comes to a real rest on target, and an idle page runs nothing',
    'writes only translate, rotate and scale, and leaves nothing behind when removed',
    'measures the page once per move, never every frame',
    'survives the element being resized, scrolled or removed mid-move',
    'under reduced motion arrives without the travel and ends in the right state',
    'tested in Chromium, Firefox and WebKit',
  ],
  intent: [
    'works by mouse, touch, pen and keyboard',
    'survives interruption: a second finger, a cancelled touch, the element removed',
    "a sideways drag never hijacks the page's scroll",
    'a drag never fires the click underneath',
    'respects disabled elements and right-to-left pages',
    'under reduced motion the decision still happens and only the movement shortens',
    'tested in Chromium, Firefox and WebKit',
  ],
}

// A test in a file under tests/.
const t = (spec: string, title: string): Named => ({ spec, title })
const feedbackSpec = (title: string) => t('browser/feedback.spec.ts', title)
const lookSpec = (title: string) => t('browser/appearance-screen-time.spec.ts', title)
const moreSpec = (title: string) => t('browser/audio-particles-text.spec.ts', title)
const motionSpec = (title: string) => t('browser/motion-juices.spec.ts', title)
const intentSpec = (title: string) => t('browser/intent.spec.ts', title)
const secondSpec = (title: string) => t('browser/intent-second.spec.ts', title)
const reorderSpec = (title: string) => t('browser/reorder.spec.ts', title)
const springTest = (title: string) => t('motion/spring.test.ts', title)

// The table's own checks of the hand: a dispatched pen, and a dispatched touch, compared with the same mouse.
export const PEN = t('browser/pass-lists.spec.ts', 'every Intent juice a pen can reach answers a pen as it answers a mouse')
export const TOUCH = t('browser/pass-lists.spec.ts', 'press and quiet answer a touch as they answer a mouse')
const NEAR_FOCUS = t('browser/pass-lists.spec.ts', 'near is 1 while its element has keyboard focus')

const NO_DRAG = 'n/a: no drag'
const NO_DIRECTION = 'n/a: right to left: no direction of its own'
const POINTER_ONLY = "n/a: right to left: follows the pointer, not the text's direction"

// Feedback: what every fired juice shares, with the items that apply to only some of them filled per juice.
const SOUND_OFF = [
  moreSpec('with sound off nothing is made or started, even after a click'),
  moreSpec("with sound on, nothing is made before the first gesture where the engine can tell, and a click's own blip and sound start"),
]
const FLASH_CAP = [lookSpec('ten flashes in a second: three play'), t('feedback/limiter.test.ts', 'drops the fourth flash in a second, and lets one through once the first leaves the window')]

// A fired juice's row: the table for every shared item, with the per-juice items given.
function fired(juice: string, { left = 'table' as Cell, flashes = 'n/a: does not flash' as Cell, sound = 'n/a: makes no sound' as Cell } = {}): Row {
  return { juice, layer: 'feedback', cells: [left, 'table', 'table', 'table', flashes, sound, 'table', 'table', 'table'] }
}

const FIRED: Row[] = [
  ...['shift', 'rotate', 'scale'].map((juice) =>
    fired(juice, { left: ['table', feedbackSpec('each of the nine plays to its end and leaves the authored box, no animations and no inline style')] }),
  ),
  ...['pop', 'punch', 'squash', 'shake', 'wiggle', 'lift'].map((juice) => fired(juice)),
  fired('fade'),
  fired('tint'),
  fired('flash', { flashes: FLASH_CAP }),
  fired('flicker', { flashes: [lookSpec('flicker dips at its rate held to the flash limit, and its dips count against three flashes a second'), ...FLASH_CAP] }),
  fired('blur'),
  fired('glow'),
  fired('draw', { left: ['table', lookSpec('each appearance juice plays, and at its end leaves the element as authored with nothing on it')] }),
  fired('reveal'),
  fired('screenShake', { left: ['table', lookSpec('screen shake moves the screen and leaves it as authored, while a fixed element outside it stays put')] }),
  fired('zoom'),
  fired('screenFlash', {
    left: ['table', lookSpec('screen flash and vignette play on one overlay on the body, once a firing, hidden, unclickable, and leave nothing')],
    flashes: FLASH_CAP,
  }),
  fired('vignette', { left: ['table', lookSpec('screen flash and vignette play on one overlay on the body, once a firing, hidden, unclickable, and leave nothing')] }),
  fired('freeze'),
  fired('timeScale'),
  fired('sound', { sound: SOUND_OFF }),
  fired('blip', { sound: SOUND_OFF }),
  fired('vibrate'),
  fired('burst'),
  fired('confetti'),
  fired('sparks'),
  fired('floatText'),
  fired('countUp', { left: 'n/a: leaves the new number' }),
  fired('scramble'),
  fired('roll', { left: 'n/a: leaves the new number' }),
  fired('event'),
  fired('toggleClass', {
    left: ['n/a: at a duration of 0 the class stays, as asked', t('feedback/juices/flow/toggleClass.test.ts', 'adds the class for its duration, and a cancel removes it early')],
  }),
  fired('setVar', {
    left: ['n/a: at a duration of 0 the value stays, as asked', t('feedback/juices/flow/setVar.test.ts', 'puts back the earlier inline value when its duration ends, and when cancelled')],
  }),
  fired('call'),
]

// Motion: the spring every Motion juice moves on carries the frame-rate, determinism and rest items.
const FRAME_RATES = [
  springTest('gives the same values at the same times at 60 and 120 frames a second'),
  t('browser/motion.spec.ts', 'the first frame after a click advances by 0, and the next by more than 0 and at most 50 ms'),
]
const SAME_FRAMES = springTest('gives the same values at the same times at 60 and 120 frames a second')
const AT_REST = [
  springTest('lands exactly on the target with velocity 0, and leaves the clock'),
  t('browser/motion.spec.ts', 'after a move settles on the real clock, the clock is not running'),
]
const LEFT_CLEAN = ['table', motionSpec('detached mid-move, nothing is left on any element')] as Check[]
const REDUCED_MOTION = ['table', motionSpec('every juice lands at once and still tells the page; follow on the mouse does not attach')] as Check[]

// A Motion juice's row, with the items that differ per juice given in order.
function motion(juice: string, interrupt: Cell, rest: Cell, measures: Cell, survives: Cell): Row {
  return { juice, layer: 'motion', cells: [interrupt, FRAME_RATES, SAME_FRAMES, rest, LEFT_CLEAN, measures, survives, REDUCED_MOTION, 'table'] }
}

const MOTION: Row[] = [
  motion(
    'travel',
    motionSpec('a change mid-move draws every row where it was and carries on'),
    [motionSpec('after an add at the top, a removal, a reversal and a child growing, each child starts where it was drawn and lands at 0'), ...AT_REST],
    motionSpec('a change measures once: each child and the container are read one time'),
    ['table', motionSpec("a change in the container's width is a new layout and moves nothing"), t('motion/travel.test.ts', "adds the container's scroll, so scrolling it changes nothing")],
  ),
  motion(
    'open',
    motionSpec('a change mid-move turns round with no jump and no new attach'),
    [motionSpec('closes to hidden and opens again, with no height or overflow left at rest and an event at each end'), ...AT_REST],
    motionSpec('it measures as a move starts and in none of the frames after, and a scroll part way changes nothing'),
    ['table', motionSpec('content that grows while opening lands at its new height'), motionSpec('it measures as a move starts and in none of the frames after, and a scroll part way changes nothing')],
  ),
  motion(
    'become',
    motionSpec("back again, the card starts on the page's box; swapped mid-move, from where the page is drawn"),
    [motionSpec("a card handed to a page: the page starts on the card's box and lands on its own"), ...AT_REST],
    motionSpec('a swap measures each named element as it is named and as it shows, and the frames after it measure nothing'),
    ['table', motionSpec('scrolled and resized part way, it carries on from where it was drawn and lands on its own box')],
  ),
  motion(
    'smooth',
    motionSpec('a <progress> and --juice-value follow data-value with no jump, turning round mid-move'),
    AT_REST,
    'n/a: measures nothing',
    ['table', 'n/a: resized or scrolled: follows a number, not a place'],
  ),
  motion(
    'follow',
    springTest('keeps the velocity it has when no velocity is given'),
    AT_REST,
    motionSpec('a scroll measures its target once and the frames after it measure nothing; resized part way, it lands on the new place'),
    ['table', motionSpec('a scroll measures its target once and the frames after it measure nothing; resized part way, it lands on the new place')],
  ),
]

// Intent: per juice, every item in order.
const SECOND_REDUCED = secondSpec("under reduced motion each still decides, and hold's progress returns at once")
const NO_HAND = 'n/a: disabled: answers the page or time, not the hand'

const INTENT: Row[] = [
  {
    juice: 'press',
    layer: 'intent',
    cells: [
      [
        intentSpec('answers on press-down from the point pressed, before the click, and lets go on release'),
        intentSpec('Space and Enter press at the centre and release on key up'),
        PEN, TOUCH,
      ],
      ['table', intentSpec('sliding off lets go with no click, and sliding back on presses again'), intentSpec('a disabled, aria-disabled or inert element does nothing, and a second pointer is ignored')],
      NO_DRAG,
      NO_DRAG,
      ['table', intentSpec('a disabled, aria-disabled or inert element does nothing, and a second pointer is ignored'), NO_DIRECTION],
      'table',
      'table',
    ],
  },
  {
    juice: 'drag',
    layer: 'intent',
    cells: [
      [
        intentSpec('a press that moves less than the slop is a click; past it along the axis it is a drag'),
        intentSpec('a second pointer is ignored, and pointercancel lands on the point nearest where it was'),
        intentSpec('arrows step between points, Home and End jump, and right to left turns the arrows round'),
        PEN,
      ],
      [
        'table',
        intentSpec('a second pointer is ignored, and pointercancel lands on the point nearest where it was'),
        intentSpec('a catch in flight holds it under the pointer, fires no snap for that flight, and cancels the click'),
        intentSpec('an element removed mid-drag throws nothing'),
      ],
      intentSpec('a first move across the axis hands the gesture back and nothing moves'),
      intentSpec('the click after a drag is cancelled once, and the next click works'),
      ['table', intentSpec('arrows step between points, Home and End jump, and right to left turns the arrows round')],
      ['table', intentSpec('under reduced motion it still decides, and lands at once')],
      'table',
    ],
  },
  {
    juice: 'reorder',
    layer: 'intent',
    cells: [
      [
        reorderSpec('a mouse lifts past the slop; the others make room, and the drop moves the node with no click'),
        reorderSpec('a touch lifts after the delay held still; moved first it lifts nothing; on a handle it lifts at once'),
        reorderSpec('Space lifts, arrows move it both ways, Space drops it and it keeps focus; the four events say where'),
        PEN,
      ],
      [
        'table',
        reorderSpec('a second pointer is ignored; pointercancel and lost capture put it back'),
        reorderSpec('the lifted row removed mid-drag ends it without error'),
        reorderSpec('a row added while one is lifted puts it back, and rows added and removed travel'),
      ],
      reorderSpec('a touch lifts after the delay held still; moved first it lifts nothing; on a handle it lifts at once'),
      reorderSpec('a mouse lifts past the slop; the others make room, and the drop moves the node with no click'),
      ['table', reorderSpec('a disabled list and a disabled row do not lift, by pointer or by keys'), reorderSpec('along x on a right to left page the left arrow moves a row on')],
      ['table', reorderSpec('under reduced motion every decision and event happens, and rows jump')],
      'table',
    ],
  },
  {
    juice: 'hold',
    layer: 'intent',
    cells: [
      [
        secondSpec('a pointer held still completes it after its duration; the blend plays once and no click follows'),
        secondSpec('Space and Enter held complete it, and never click it'),
        secondSpec('the context menu of a long touch is held off while held'),
        PEN,
      ],
      ['table', secondSpec('leaving, moving past the slop, letting go early and pointercancel cancel it, and the progress springs back'), secondSpec('a disabled button does nothing; removed mid-hold it ends without error')],
      NO_DRAG,
      NO_DRAG,
      ['table', secondSpec('a disabled button does nothing; removed mid-hold it ends without error'), NO_DIRECTION],
      ['table', SECOND_REDUCED],
      'table',
    ],
  },
  {
    juice: 'edge',
    layer: 'intent',
    cells: [
      [
        intentSpec('edge names the side a fast entry crossed, and the side it left by'),
        intentSpec('edge counts keyboard focus as in from the centre, and ignores a touch pointer'),
        PEN,
      ],
      'table',
      NO_DRAG,
      NO_DRAG,
      ['table', 'n/a: right to left: names the side the pointer crossed'],
      'table',
      'table',
    ],
  },
  {
    juice: 'near',
    layer: 'intent',
    cells: [
      [intentSpec('near is 1 inside, 0.5 halfway across its radius, and 0 beyond it'), 'n/a: touch: hover only', NEAR_FOCUS, PEN],
      'table',
      NO_DRAG,
      NO_DRAG,
      ['table', POINTER_ONLY],
      'table',
      'table',
    ],
  },
  {
    juice: 'magnetic',
    layer: 'intent',
    cells: [
      [intentSpec('near measures the resting box while magnetic moves the element, and magnetic is held to its cap'), 'n/a: touch and keyboard: hover only', PEN],
      'table',
      NO_DRAG,
      NO_DRAG,
      ['table', POINTER_ONLY],
      ['table', intentSpec('under reduced motion magnetic and tilt do not attach')],
      'table',
    ],
  },
  {
    juice: 'tilt',
    layer: 'intent',
    cells: [
      [intentSpec('tilt turns the near side towards the viewer with one axis-angle rotate'), 'n/a: touch and keyboard: hover only', PEN],
      'table',
      NO_DRAG,
      NO_DRAG,
      ['table', POINTER_ONLY],
      ['table', intentSpec('under reduced motion magnetic and tilt do not attach')],
      'table',
    ],
  },
  {
    juice: 'intent',
    layer: 'intent',
    cells: [
      [
        secondSpec('waits its delay, and a group stays warm for a while after'),
        secondSpec('keyboard focus is active at once, focus in its controls keeps it, and Escape ends it; touch does nothing'),
        PEN,
      ],
      ['table', secondSpec('a disabled row does nothing, and detach takes a row out of its group')],
      NO_DRAG,
      NO_DRAG,
      ['table', secondSpec('right to left the submenu is on the left, and the diagonal still keeps the first row')],
      ['table', SECOND_REDUCED],
      'table',
    ],
  },
  {
    juice: 'linger',
    layer: 'intent',
    cells: [
      [
        secondSpec('pauses on hover and carries on with at least half its life'),
        secondSpec('pauses while focus is inside and while the page is hidden'),
        'n/a: touch: no hover to pause on',
        PEN,
      ],
      'table',
      NO_DRAG,
      NO_DRAG,
      [NO_HAND, NO_DIRECTION],
      ['table', SECOND_REDUCED],
      'table',
    ],
  },
  {
    juice: 'toward',
    layer: 'intent',
    cells: [
      "n/a: answers the author's value, not the hand",
      'table',
      NO_DRAG,
      NO_DRAG,
      [NO_HAND, 'n/a: right to left: compares values'],
      ['table', SECOND_REDUCED],
      'table',
    ],
  },
  {
    juice: 'quiet',
    layer: 'intent',
    cells: [
      [
        secondSpec('judges the field after the wait, at once on blur and on Enter, from its own validity'),
        secondSpec('a press anywhere else ends typing at once'),
        PEN, TOUCH,
      ],
      ['table', secondSpec('an invalid from the host while typing is held back to the pause, and dropped if the field became valid')],
      NO_DRAG,
      NO_DRAG,
      ['table', NO_DIRECTION],
      ['table', SECOND_REDUCED],
      'table',
    ],
  },
  {
    juice: 'patience',
    layer: 'intent',
    cells: ['n/a: answers aria-busy, not the hand', ['table', secondSpec('busy when attached counts from then')], NO_DRAG, NO_DRAG, [NO_HAND, NO_DIRECTION], ['table', SECOND_REDUCED], 'table'],
  },
]

export const MATRIX: Row[] = [...FIRED, ...MOTION, ...INTENT]

// The Intent juices the table cannot ask for no response on a disabled element: they answer the page or time.
export const ANSWERS_THE_PAGE = INTENT.filter((row) => [row.cells[4]].flat().includes(NO_HAND)).map((row) => row.juice)

// Every check in a cell, as a list.
export const checks = (cell: Cell): Check[] => [cell].flat()
