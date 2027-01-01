// What every juice, setting, "when", function and value is for, in a line each. The reference page is these words
// joined to the library's own definitions, and a test fails when anything the library has is missing from here.

/** One juice, in words. `settings` covers what is its own; the shared settings are described once. */
export interface JuiceWords {
  does: string
  settings?: Record<string, string>
  keyboard?: string
  /** What it does for somebody who asks for less motion, where its definition alone does not say. */
  less?: string
  states?: Record<string, string>
  vars?: Record<string, string>
  events?: Record<string, string>
}

const ATTACK = 'ms to reach its strongest'
const AT_ONCE = 'arrives at once'
const FADES = 'fades in place'
const SVG_SHAPE = 'Plays on an SVG shape with a stroke; from an icon, `draw(target:within:path)`'
const SCREEN = 'Plays on the element marked `juice-channel="screen"`'
const SILENT = 'Silent until `config({ sound: true })` and the visitor\'s first tap, click or key'
const TEXT_ONLY = 'The element must hold only text'
const FROM_POINT = '`pointer` or `center`: where it starts'
const PARTICLES = {
  count: 'how many',
  speed: 'px a second; a range gives each its own',
  angle: 'degrees: which way; -90 is up',
  spread: 'degrees: the whole width of the cone',
  gravity: 'px a second, every second',
  drag: 'how quickly they slow',
  life: 'ms',
  size: 'px',
  shape: '`circle`, `square`, `line` or `strip`',
  colors: "`auto` takes the element's colour; otherwise a list such as `'#f26b4e,#1f6f78'`",
  at: FROM_POINT,
}

export const FIRED: Record<string, JuiceWords> = {
  // Transform.
  shift: { does: 'Moves the element and brings it back', settings: { x: "px sideways, or a length such as `'100%'`", y: 'px down, or a length', attack: ATTACK } },
  rotate: { does: 'Turns the element and brings it back', settings: { angle: 'degrees', attack: ATTACK } },
  scale: {
    does: 'Grows or shrinks the element and brings it back',
    settings: { amount: 'added to a size of 1; below 0 shrinks', x: 'the amount across, if different', y: 'the amount down, if different', attack: ATTACK },
  },
  pop: { does: 'Grows the element and springs it back', settings: { amount: 'added to a size of 1', attack: ATTACK } },
  punch: { does: 'Knocks the element and springs it back', settings: { y: 'px down', x: 'px sideways', attack: ATTACK } },
  squash: {
    does: 'Squashes the element, stretches it and lets it settle',
    settings: { amount: 'the share of its size', axis: '`y` flattens it, `x` narrows it', anchor: '`center`, `top` or `bottom`: the part that stays put' },
  },
  shake: {
    does: 'Shakes the element, dying away',
    settings: { amp: 'px', rot: 'degrees of turn with it', axis: '`x`, `y` or `both`', cycles: 'how many shakes, on one axis', freq: 'jolts a second, on both axes' },
  },
  wiggle: {
    does: 'Rocks the element from side to side',
    settings: { angle: 'degrees', cycles: 'how many times', decay: '`false` keeps it as strong to the end, for a loop' },
  },
  lift: { does: 'Raises the element a little, for a hover', settings: { y: 'px; below 0 is up', amount: 'added to a size of 1', attack: ATTACK } },

  // Appearance.
  fade: { does: 'Fades the element and brings it back. To fade it in on arrival: `fade(0, mode:from)`', settings: { to: 'the opacity it goes to', attack: ATTACK } },
  tint: {
    does: 'Colours the element and lets the colour go',
    settings: { color: 'any CSS colour', property: '`background-color`, `color`, `border-color`, `outline-color`, `fill` or `stroke`', attack: ATTACK },
  },
  flash: { does: 'Flashes the element bright', settings: { amount: 'brightness added', attack: ATTACK } },
  flicker: { does: "Flickers the element's opacity", settings: { to: 'the opacity of each dip', rate: 'dips a second, within the flash limit' } },
  blur: { does: 'Blurs the element and clears it', settings: { amount: 'px', attack: ATTACK } },
  glow: { does: "Lights the edge of the element's shape", settings: { size: 'px', color: 'any CSS colour', attack: ATTACK } },
  draw: { does: `Draws a line in from its start; with \`mode:to\`, runs it out at its end. ${SVG_SHAPE}`, less: FADES },
  reveal: { does: 'Opens the element from one side, or from its centre', less: FADES, settings: { from: '`left`, `right`, `top`, `bottom` or `center`' } },

  // Screen.
  screenShake: { does: `Shakes the page. ${SCREEN}`, settings: { amp: 'px', rot: 'degrees', freq: 'jolts a second' } },
  zoom: { does: `Punches the page in and out. ${SCREEN}`, settings: { amount: 'added to a size of 1', at: '`center` or `pointer`', attack: ATTACK } },
  screenFlash: { does: `Washes the page with a colour. ${SCREEN}`, settings: { amount: 'its opacity at its strongest', color: 'any CSS colour', attack: ATTACK } },
  vignette: { does: `Darkens the page's edges. ${SCREEN}`, settings: { amount: 'its opacity at its strongest', color: 'any CSS colour', attack: ATTACK } },

  // Time.
  freeze: { does: "Holds Juice JS's own movement still for a moment. The page's CSS animations carry on" },
  timeScale: { does: "Slows Juice JS's own movement for a while", settings: { rate: 'how fast time runs; 1 is normal' } },

  // Audio.
  sound: {
    does: `Plays a sound file. ${SILENT}`,
    settings: { src: 'a name given to `sounds()`, or a URL', volume: '0 to 1', pitch: 'the speed it plays at; a range makes each play differ', pan: '-1 is left, 1 is right' },
  },
  blip: {
    does: `Plays a short tone, with no file. ${SILENT}`,
    settings: {
      note: '`low`, `mid` or `high`',
      freq: 'Hz, in place of the note',
      slide: 'where the pitch ends: 1.5 rises, 0.6 falls',
      wave: '`sine`, `triangle`, `square` or `sawtooth`',
      volume: '0 to 1',
    },
  },

  // Haptics.
  vibrate: { does: 'Buzzes a phone. Does nothing on an iPhone', settings: { pattern: "ms, or ms on and off: `'10,40,10'`" } },

  // Particles.
  burst: { does: 'Throws dots out in every direction', settings: PARTICLES },
  confetti: { does: 'Throws a fan of paper strips up', settings: PARTICLES },
  sparks: { does: 'Throws quick streaks out', settings: PARTICLES },

  // Text.
  floatText: {
    does: 'Floats a word up and away',
    settings: { text: "the element's `juice-text` if not given, else `+1`", rise: 'px up', drift: 'px sideways', at: FROM_POINT },
  },
  countUp: {
    does: `Counts a number to its new value. ${TEXT_ONLY}`,
    less: AT_ONCE,
    settings: {
      to: "the element's `juice-to` if not given",
      from: 'the number it shows if not given',
      decimals: 'decimal places',
      locale: "the page's language if not given",
    },
  },
  scramble: { does: `Uncovers the text through changing letters. ${TEXT_ONLY}`, settings: { chars: 'the letters shown meanwhile' } },
  roll: { does: `Rolls each digit that changes. Asked again part way, it lands first and rolls on from there. ${TEXT_ONLY}`, less: AT_ONCE, settings: { to: "the new text as it should read (`'1,250'`); the element's `juice-to` if not given" } },

  // Flow.
  event: { does: 'Sends an event, which `juice-on-<name>` can hear', settings: { name: "the event's name", detail: 'from script only: what it carries' } },
  toggleClass: { does: 'Adds a class, or takes it off. With `duration`, adds it for that long', settings: { class: "the class's name" } },
  setVar: {
    does: 'Sets a CSS custom property. With `duration`, puts the old value back after it',
    settings: { name: 'with or without `--`', value: 'what to set it to' },
  },
  call: { does: 'Calls a function. From script only', settings: { fn: 'the function' } },
}

export const ATTACHED: Record<string, JuiceWords> = {
  // Motion.
  travel: {
    does: "On a list: its items glide to their new places when one is added, removed, moved or resized",
    settings: { stagger: 'ms between one item and the next', spring: 'a spring' },
    states: { entering: 'on a new item until it pops in' },
    events: { travel: 'every item has landed' },
  },
  open: {
    does: 'A panel springs open and closed. `<details>` needs nothing more; a `<dialog>` grows from the button that opened it; on anything else the value is its state, and `juice-open="false"` is closed',
    settings: { spring: 'a spring; from script only, since the value is its state' },
    events: { open: 'it has opened', close: 'it has closed' },
  },
  become: {
    does: 'A new element grows out of the old one of the same name, which has gone: a card into its page',
    settings: { name: 'the name the two share', spring: 'a spring' },
    vars: { progress: '0 to 1 as it moves' },
    events: { become: 'it has landed' },
  },
  smooth: {
    does: 'A value glides to each new one. Set `data-value` and draw with `--juice-value`; a `<progress>` or `<meter>` moves by itself',
    settings: { from: 'the attribute you set', spring: 'a spring' },
    vars: { value: 'the value now' },
  },
  follow: {
    does: 'Trails the mouse, or another element. The mouse is not trailed under reduced motion',
    settings: {
      target: 'a selector for the element; the mouse if not given',
      x: 'px to the right of it',
      y: 'px below it',
      lean: 'degrees it tips at 1,000 px a second; the `lean` role if not given',
      spring: 'a spring',
    },
    states: { idle: 'until the mouse first moves' },
  },

  // Intent.
  press: {
    does: 'Sinks when pressed and springs back when let go. A value is a blend held while it is down',
    keyboard: 'Space, Enter',
    states: { pressed: 'while it is down' },
    vars: { 'press-x': 'where it was pressed, 0 to 1 across', 'press-y': 'and 0 to 1 down' },
    events: { press: 'it went down', release: 'it was let go' },
  },
  drag: {
    does: 'Dragged by hand: it stretches at its limits, and a flick carries on to the point it was heading for',
    settings: {
      axis: '`x`, `y` or `both`',
      snap: 'the points it stops at, as `juice-snap="start, 50%, end"`: also px',
      at: 'the point it is at, as `juice-at="start"`',
      bounds: 'a selector for the ancestor that holds it in; its offset parent if not given',
      finish: 'how far towards the next point it must be heading to leave this one, 0 to 1',
      spring: 'a spring',
      coast: 'ms ahead a flick is judged; the `coast` role if not given',
      give: 'how far it stretches; the `give` role if not given',
      lean: 'degrees it tips at 1,000 px a second',
    },
    keyboard: 'Arrows, Home, End. The element must be able to take focus',
    states: { dragging: 'while it is held', point: 'the point it is heading for' },
    vars: { progress: '0 to 1 along its way' },
    events: { dragstart: 'it was picked up', snap: 'it came to rest on a point', dragend: 'it was let go' },
  },
  reorder: {
    does: 'On a list: a row is dragged to a new place while the others make room',
    settings: {
      axis: '`y` or `x`',
      handle: 'a selector for the part of a row that lifts it; the whole row if not given',
      spring: 'the spring of the rows making room',
      drop: 'the spring of the row let go',
    },
    keyboard: 'Space or Enter lifts and drops, arrows move, Escape puts it back. Each row needs `tabindex="0"`',
    states: { lifted: 'on the row in hand', entering: 'on a new row until it pops in' },
    events: {
      reorderstart: 'a row was lifted',
      reordermove: 'it passed another',
      reorder: 'it was dropped; cancel this to move the nodes yourself',
      reorderend: 'it has landed',
      travel: 'every row has landed',
    },
  },
  hold: {
    does: 'Press and hold to confirm. A value is a blend played at the end',
    settings: { duration: 'ms, as `juice-hold-duration`; 600 if not given', spring: 'the progress springing back' },
    keyboard: 'Space or Enter, held',
    states: { holding: 'while it is held' },
    vars: { progress: '0 to 1 as it fills' },
    events: { hold: 'held to the end', holdcancel: 'let go too soon' },
  },
  edge: {
    does: 'Tells CSS which side the pointer came in by and left by, so a fill can follow it',
    keyboard: 'Focus counts as in from the centre',
    states: { in: '`top`, `right`, `bottom`, `left` or `centre`, while it is in', out: 'the same, for where it left' },
    vars: { 'in-x': 'where it came in, 0 to 1 across', 'in-y': 'and 0 to 1 down', 'out-x': 'where it left, across', 'out-y': 'and down' },
  },
  near: {
    does: 'Tells CSS how close the pointer is',
    settings: { radius: 'px from the element at which it starts' },
    keyboard: 'Focus counts as on it',
    vars: { near: '0 to 1', 'near-x': '-1 to 1, left to right', 'near-y': '-1 to 1, top to bottom' },
  },
  magnetic: {
    does: 'Leans towards the pointer when it is close',
    settings: { strength: 'the share of the distance it moves', radius: 'px from the element at which it starts', max: 'px it may move' },
  },
  tilt: { does: 'Tips towards the pointer. Its parent needs a CSS `perspective`', settings: { max: 'degrees' } },
  intent: {
    does: 'For menus and tooltips: active once the pointer settles, and it stays active while the pointer heads for what it opened',
    settings: {
      delay: 'ms the pointer rests first',
      controls: 'a selector for what it opens',
      group: 'a name shared by the ones that take turns: once one is active, the next answers at once',
      grace: 'ms it waits for a pointer heading to what it opened; the `grace` role if not given',
    },
    keyboard: 'Focus makes it active at once; Escape ends it',
    states: { active: 'while it is active' },
    events: { active: 'it became active', inactive: 'it stopped' },
  },
  linger: {
    does: "A message's life, which waits while the pointer or focus is on it",
    settings: { life: 'ms' },
    keyboard: 'Focus pauses it',
    vars: { life: 'the share of its life used, 0 to 1' },
    events: { expire: 'its life is over: remove it' },
  },
  toward: {
    does: 'Tells CSS which way you went. Set `juice-toward` to each new tab, step or page',
    states: { went: '`next` or `back`' },
    vars: { toward: '1 or -1' },
    events: { toward: 'the value changed' },
  },
  quiet: {
    does: 'Judges a field once typing stops, and holds back its `invalid` blend until then',
    settings: { wait: 'ms without a key' },
    states: { typing: 'while typing', verdict: '`valid` or `invalid`' },
    events: { quiet: 'typing stopped; `detail.valid` says how it was judged' },
  },
  patience: {
    does: 'Shows a wait only when it is slow. Goes on an element you mark `aria-busy`',
    settings: { min: 'ms it shows for at least', patience: 'ms before it shows; the `patience` role if not given' },
    states: { waiting: 'while it should show' },
  },
}

/** The settings every fired juice takes. */
export const SHARED: Record<string, string> = {
  delay: 'ms before it starts',
  duration: 'ms, or a time role: `quick`, `slide`, `arrive` or `stagger`',
  repeat: 'extra plays; `Infinity` loops until the hold or the run ends',
  repeatDelay: 'ms between plays',
  intensity: 'multiplies its strength',
  chance: '0 to 1: how often it plays at all',
  cooldown: 'ms before it may play again',
  target: 'what it plays on (see Targets)',
  stagger: 'ms between one target and the next',
  ease: 'any CSS easing, `circ`, `back`, a spring role, or `spring(281, 0.66)`',
  mode: '`pulse` goes and comes back, `from` arrives, `to` goes and stays',
}

export const GROUPS: Record<string, string> = {
  transform: 'movement',
  appearance: 'colour, light and line',
  screen: 'the whole page',
  timing: 'time itself',
  audio: 'sound',
  haptics: 'vibration',
  particles: 'particles',
  text: 'words and numbers',
  flow: 'events, classes and code',
}

export const WHENS: Record<string, string> = {
  click: 'a click, or Enter or Space on a button',
  hover: 'a mouse or pen over it, or keyboard focus; held until it leaves',
  focus: 'keyboard focus; held until it goes',
  inview: 'the first time it scrolls into view',
  enter: 'every time it scrolls into view',
  leave: 'every time it scrolls out',
  load: 'the page is bound, or the element is added',
  invalid: 'a field fails its check',
  submit: 'a form is sent',
  change: 'a field changes',
  input: 'a key is typed in a field',
}

export const ATTRIBUTES: Record<string, string> = {
  channel: 'names this element answers to, for `target:channel:<name>`',
  intensity: 'multiplies every juice on this element and inside it',
  off: 'switches off every juice on this element and inside it',
  threshold: 'how much of it must be in view, 0 to 1, for `inview`, `enter` and `leave`; how much of the screen it must cover when it is taller than that',
  text: 'what `floatText` says',
  to: 'what `countUp` and `roll` go to',
}

export const TARGETS: Record<string, string> = {
  self: 'the element itself, unless the juice says otherwise',
  children: 'each element directly inside it',
  'within:<selector>': 'elements inside it',
  'closest:<selector>': 'the nearest ancestor',
  'channel:<name>': 'every element whose `juice-channel` has the name',
  '<selector>': 'any element on the page',
}

export const FEEL: Record<string, string> = {
  press: 'things under the finger',
  snap: 'a flick finishing',
  travel: 'things moving to a new place',
  open: 'panels, drawers and dialogs',
  follow: 'trailing and smoothing',
  quick: 'ms: small changes',
  slide: 'ms: content from a side',
  arrive: 'ms: text and entrances',
  stagger: 'ms: the gap between one and the next',
  coast: 'ms ahead a flick is judged',
  give: 'stretch at a limit',
  grace: 'ms a menu waits for the pointer',
  patience: 'ms before a wait shows',
  lean: 'degrees things tip at 1,000 px a second',
  volume: 'multiplies every sound',
  pitch: 'raises or lowers every sound',
  intensity: 'multiplies every amount',
}

export const CONFIG: Record<string, string> = {
  durationScale: 'multiplies every duration and delay',
  sound: '`true` turns sound on',
  haptics: '`false` turns vibration off',
  reducedMotion: "`auto` follows the visitor's setting; `on` or `off` forces it",
  reducedIntensity: 'how strong a juice is under reduced motion',
  flashLimit: 'flashes a second, across the page; 0 lifts the limit',
  maxParticles: 'particles alive at once',
  zIndex: 'where the overlay and particles sit',
  inviewThreshold: 'how much of an element must be in view, 0 to 1, or how much of the screen it must cover when it is taller than that',
  hoverOnFocus: '`false` stops keyboard focus counting as a hover',
  prefix: 'what attributes start with; set it before `bind()`',
  seed: 'a number that makes every random choice the same each time, for tests',
  clock: "`manual` moves the shared clock only through `clock.step(ms)`, for tests; the browser's own animations, delays and pauses play on",
}

export const BLENDS: Record<string, string> = {
  tap: 'a click on a button',
  success: 'something done',
  nope: 'a refusal: an invalid field',
  thud: 'a heavy landing',
  celebrate: 'a milestone',
  attention: 'draws the eye, until stopped',
  pulse: 'live or waiting, until stopped',
  enter: 'an entrance, on `inview`; from the left with `enter(y:0, x:-16)`',
  pickup: 'collecting or adding',
  dismiss: 'on its way out; remove it once the run has `finished`',
}

export const BOX: Record<string, string> = {
  button: 'buttons press, and `tap` on a click',
  details: '`<details>` springs open and closed',
  dialog: '`<dialog>` grows from the button that opened it',
  field: 'an invalid field plays `nope`',
  progress: '`<progress>` and `<meter>` glide to their `value`',
}

/** Every function and object each entry exports, with how it is called. */
export const FUNCTIONS: Record<string, Record<string, [call: string, does: string]>> = {
  '@interactive-63/juicejs': {
    use: ['use(...juices)', 'registers juices, so attributes and blends can name them'],
    define: ['define(name, blend, options?) or define(blends)', 'names a blend, or a set of them'],
    blend: ['blend(blend, options?)', 'a blend to keep: `.play(el)`, `.hold(el)`, `.release(el)`, `.stop(el?)`, `.finish(el?)`. Options: `intensity`, `cooldown`, `defaults`, and `interrupt`, what playing it again does to the last play: `settle` (the default) hurries it home underneath so nothing snaps, `restart` cuts it off, `stack` leaves it be, `ignore` keeps it and drops the new one'],
    play: ['play(blend, el?, overrides?)', 'plays a blend once and returns its run: `.finished`, `.stop()`, `.finish()`, `.pause()`, `.play()`, `.playbackRate`'],
    attach: ['attach(el, name, settings?)', 'puts an attached juice on an element; returns a function that takes it off'],
    feel: ['feel(changes?)', "changes the feel set, and returns it. A spring is `{ response, bounce }` or `'300 0.5'`"],
    config: ['config(changes?)', 'changes the configuration, and returns it'],
    targets: ['targets(resolver)', 'lets a juice play on things that are not elements'],
    time: ['time.scale(rate), time.freeze(ms), time.rate', "slows or holds Juice JS's own movement"],
    clock: ['clock.add(fn, phase?), clock.step(ms)', '`add` runs a function every frame with the ms since the last and returns a function that stops it. Phases: `read`, `update`, `write`. `step` moves a manual clock on by one frame, 50 ms at most'],
    sounds: ['sounds({ name: url })', 'names sound files'],
    preload: ['preload(...names)', 'loads sounds ahead'],
  },
  '@interactive-63/juicejs/dom': {
    bind: ['bind(root?)', "reads the page's juice attributes, now and as they change; returns a function that stops"],
    parse: ['parse(text)', 'the attribute syntax as data'],
  },
  '@interactive-63/juicejs/motion': {
    spring: ['spring(spring?, start?)', 'a number on a spring: `.to(target, { velocity?, spring? })`, `.set(value)`, `.on(fn)`, `.value`, `.velocity`, `.settled`, `.stop()`. Sending it somewhere new mid-move keeps its speed'],
    springAt: ['springAt(spring, ms, from?, to?, velocity?)', 'where a spring is at a moment'],
    settleTime: ['settleTime(spring, from?, to?, velocity?)', 'ms until a spring stops'],
    move: ['move(el, spring?)', "an element's movement on springs: `.to({ x, y, rotate, rotateX, rotateY, scale, scaleX, scaleY })`, `.set()`, `.value`, `.velocity`, `.settled`, `.stop()`. It never touches the element's own `transform`"],
    stagger: ['stagger(count, gap?, from?)', 'the delay for each of a row of things, from its `start`, `end` or `centre`'],
  },
  '@interactive-63/juicejs/intent': {
    velocity: ['velocity()', "a tracker of the hand's speed, in px a second: `.add(x, y, time)`, `.get(now?)` giving `{ x, y }`, `.reset()`. Times are an event's `timeStamp`"],
    project: ['project(position, velocity, coast?)', 'where a flick is heading'],
    resist: ['resist(past, size, give?)', 'how far to show a drag past its limit'],
  },
  '@interactive-63/juicejs/box': {
    box: ['box(changes?, root?)', 'turns Juice Box on; returns a function that turns it off'],
  },
  '@interactive-63/juicejs/dev': {
    inspect: ['inspect(root?)', 'checks every juice attribute on the page, and warns of each that will not work'],
    report: ['report(spring) or report(blend)', 'how long a spring takes, how far it goes past, and when'],
    tune: ['tune()', 'opens the tuning panel: every feel role and named blend with sliders, a play button and the result as setup code; returns a function that closes it'],
  },
}
