# Juice JS reference

Everything the library has. Written by `npm run reference` from the source, so edit the source and not this page.

## Setting up

With a bundler, register the juices a site uses once:

```js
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
```

Then write attributes:

```html
<button juice-press juice-click="tap">Save</button>
<ul juice-travel>...</ul>
<section juice-inview="enter">...</section>
```

In React write `juice-press=""` and never a bare `juice-press`, since React drops an attribute that has no value.

A juice that is not registered does nothing. A blend plays the juices it has and skips the rest, with a warning while developing, so register every group your blends use.

With no bundler, one script has everything registered and the page bound. Its functions are on `juice`. `juice.dev.js` is the same with the warnings and the check, and `juice.tune()` opens the tuning panel: use it while making a page, and never for visitors.

```html
<script src="juice.js"></script>
<script>
  document.querySelector('#save').onclick = (event) => juice.play('success', event.target)
</script>
```

From script:

```js
import { play } from '@interactive-63/juicejs'
import { move, spring } from '@interactive-63/juicejs/motion'

play('pop(0.2) burst', button)                    // a blend, once
move(card).to({ x: 240, rotate: 4 })              // an element, on a spring

const progress = spring('follow')                 // any number, on a spring
progress.on((value) => panel.style.setProperty('--shown', value))
progress.to(1)
```

To hide something until its entrance, put this in the `<head>`. It takes the class off again if Juice JS never arrives, so nothing stays hidden:

```html
<script>
  const page = document.documentElement
  page.classList.add('js')
  addEventListener('load', () => {
    if (!window.juice) page.classList.remove('js')
  })
</script>
```

And in the CSS:

```css
.js [juice-inview]:not([data-juice-seen]) { opacity: 0; }
```

With a bundler, put `window.juice = true` after `bind()`, so the script above can tell that it is there.

## Every juice

An attached juice is an attribute of its own (`juice-travel`) and stays on its element. A fired juice plays when something happens (`juice-click="pop"`) and ends.

| Juice | Kind |  |
| --- | --- | --- |
| `become` | attached | A new element grows out of the old one of the same name, which has gone: a card into its page |
| `follow` | attached | Trails the mouse, or another element. The mouse is not trailed under reduced motion |
| `open` | attached | A panel springs open and closed. `<details>` needs nothing more; a `<dialog>` grows from the button that opened it; on anything else the value is its state, and `juice-open="false"` is closed |
| `smooth` | attached | A value glides to each new one. Set `data-value` and draw with `--juice-value`; a `<progress>` or `<meter>` moves by itself |
| `travel` | attached | On a list: its items glide to their new places when one is added, removed, moved or resized |
| `drag` | attached | Dragged by hand: it stretches at its limits, and a flick carries on to the point it was heading for |
| `edge` | attached | Tells CSS which side the pointer came in by and left by, so a fill can follow it |
| `hold` | attached | Press and hold to confirm. A value is a blend played at the end |
| `intent` | attached | For menus and tooltips: active once the pointer settles, and it stays active while the pointer heads for what it opened |
| `linger` | attached | A message's life, which waits while the pointer or focus is on it |
| `magnetic` | attached | Leans towards the pointer when it is close |
| `near` | attached | Tells CSS how close the pointer is |
| `patience` | attached | Shows a wait only when it is slow. Goes on an element you mark `aria-busy` |
| `press` | attached | Sinks when pressed and springs back when let go. A value is a blend held while it is down |
| `quiet` | attached | Judges a field once typing stops, and holds back its `invalid` blend until then |
| `reorder` | attached | On a list: a row is dragged to a new place while the others make room |
| `tilt` | attached | Tips towards the pointer. Its parent needs a CSS `perspective` |
| `toward` | attached | Tells CSS which way you went. Set `juice-toward` to each new tab, step or page |
| `fade` | fired | Fades the element and brings it back. To fade it in on arrival: `fade(0, mode:from)` |
| `tint` | fired | Colours the element and lets the colour go |
| `flash` | fired | Flashes the element bright |
| `flicker` | fired | Flickers the element's opacity |
| `blur` | fired | Blurs the element and clears it |
| `glow` | fired | Lights the edge of the element's shape |
| `draw` | fired | Draws a line in from its start; with `mode:to`, runs it out at its end. Plays on an SVG shape with a stroke; from an icon, `draw(target:within:path)` |
| `reveal` | fired | Opens the element from one side, or from its centre |
| `sound` | fired | Plays a sound file. Silent until `config({ sound: true })` and the visitor's first tap, click or key |
| `blip` | fired | Plays a short tone, with no file. Silent until `config({ sound: true })` and the visitor's first tap, click or key |
| `event` | fired | Sends an event, which `juice-on-<name>` can hear |
| `toggleClass` | fired | Adds a class, or takes it off. With `duration`, adds it for that long |
| `setVar` | fired | Sets a CSS custom property. With `duration`, puts the old value back after it |
| `call` | fired | Calls a function. From script only |
| `vibrate` | fired | Buzzes a phone. Does nothing on an iPhone |
| `burst` | fired | Throws dots out in every direction |
| `confetti` | fired | Throws a fan of paper strips up |
| `sparks` | fired | Throws quick streaks out |
| `screenShake` | fired | Shakes the page. Plays on the element marked `juice-channel="screen"` |
| `zoom` | fired | Punches the page in and out. Plays on the element marked `juice-channel="screen"` |
| `screenFlash` | fired | Washes the page with a colour. Plays on the element marked `juice-channel="screen"` |
| `vignette` | fired | Darkens the page's edges. Plays on the element marked `juice-channel="screen"` |
| `floatText` | fired | Floats a word up and away |
| `countUp` | fired | Counts a number to its new value. The element must hold only text |
| `scramble` | fired | Uncovers the text through changing letters. The element must hold only text |
| `roll` | fired | Rolls each digit that changes. Asked again part way, it lands first and rolls on from there. The element must hold only text |
| `freeze` | fired | Holds Juice JS's own movement still for a moment. The page's CSS animations carry on |
| `timeScale` | fired | Slows Juice JS's own movement for a while |
| `shift` | fired | Moves the element and brings it back |
| `rotate` | fired | Turns the element and brings it back |
| `scale` | fired | Grows or shrinks the element and brings it back |
| `pop` | fired | Grows the element and springs it back |
| `punch` | fired | Knocks the element and springs it back |
| `squash` | fired | Squashes the element, stretches it and lets it settle |
| `shake` | fired | Shakes the element, dying away |
| `wiggle` | fired | Rocks the element from side to side |
| `lift` | fired | Raises the element a little, for a hover |

## Attached juices

Every attribute may be written `juice-...` or `data-juice-...`. Settings go in the value, in order or by name: `juice-drag="x, finish:0.6"`. Keyboard, touch and reduced motion are handled.

### From @interactive-63/juicejs/motion

#### become

A new element grows out of the old one of the same name, which has gone: a card into its page. `juice-become="name"`. Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `name` |  | the name the two share |
| `spring` | `open` | a spring |

For CSS: `--juice-progress` (0 to 1 as it moves).

Events: `juice:become` (it has landed).

#### follow

Trails the mouse, or another element. The mouse is not trailed under reduced motion. `juice-follow="target"`. Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `target` |  | a selector for the element; the mouse if not given |
| `x` | `0` | px to the right of it |
| `y` | `0` | px below it |
| `spring` | `follow` | a spring |
| `lean` |  | degrees it tips at 1,000 px a second; the `lean` role if not given |

For CSS: `data-juice-idle` (until the mouse first moves).

#### open

A panel springs open and closed. `<details>` needs nothing more; a `<dialog>` grows from the button that opened it; on anything else the value is its state, and `juice-open="false"` is closed. `juice-open`. Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `spring` | `open` | a spring; from script only, since the value is its state |

Events: `juice:open` (it has opened), `juice:close` (it has closed).

#### smooth

A value glides to each new one. Set `data-value` and draw with `--juice-value`; a `<progress>` or `<meter>` moves by itself. `juice-smooth="from"`. Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `from` | `data-value` | the attribute you set |
| `spring` | `follow` | a spring |

For CSS: `--juice-value` (the value now).

#### travel

On a list: its items glide to their new places when one is added, removed, moved or resized. `juice-travel="stagger"`. Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `stagger` | `0` | ms between one item and the next |
| `spring` | `travel` | a spring |

For CSS: `data-juice-entering` (on a new item until it pops in).

Events: `juice:travel` (every item has landed).

### From @interactive-63/juicejs/intent

#### drag

Dragged by hand: it stretches at its limits, and a flick carries on to the point it was heading for. `juice-drag="axis"`. Reduced motion: arrives at once. Keyboard: Arrows, Home, End. The element must be able to take focus.

| Setting | Default |  |
| --- | --- | --- |
| `axis` | `both` | `x`, `y` or `both` |
| `bounds` |  | a selector for the ancestor that holds it in; its offset parent if not given |
| `spring` | `snap` | a spring |
| `finish` | `0.5` | how far towards the next point it must be heading to leave this one, 0 to 1 |
| `coast` |  | ms ahead a flick is judged; the `coast` role if not given |
| `give` |  | how far it stretches; the `give` role if not given |
| `lean` |  | degrees it tips at 1,000 px a second |
| `snap` |  | the points it stops at, as `juice-snap="start, 50%, end"`: also px |
| `at` |  | the point it is at, as `juice-at="start"` |

For CSS: `--juice-progress` (0 to 1 along its way), `data-juice-dragging` (while it is held), `data-juice-point` (the point it is heading for).

Events: `juice:dragstart` (it was picked up), `juice:snap` (it came to rest on a point), `juice:dragend` (it was let go).

#### edge

Tells CSS which side the pointer came in by and left by, so a fill can follow it. `juice-edge`. Reduced motion: the same. Keyboard: Focus counts as in from the centre.

For CSS: `--juice-in-x` (where it came in, 0 to 1 across), `--juice-in-y` (and 0 to 1 down), `--juice-out-x` (where it left, across), `--juice-out-y` (and down), `data-juice-in` (`top`, `right`, `bottom`, `left` or `centre`, while it is in), `data-juice-out` (the same, for where it left).

#### hold

Press and hold to confirm. A value is a blend played at the end. `juice-hold`. Reduced motion: the same. Keyboard: Space or Enter, held.

| Setting | Default |  |
| --- | --- | --- |
| `spring` | `press` | the progress springing back |
| `duration` |  | ms, as `juice-hold-duration`; 600 if not given |

For CSS: `--juice-progress` (0 to 1 as it fills), `data-juice-holding` (while it is held).

Events: `juice:hold` (held to the end), `juice:holdcancel` (let go too soon).

#### intent

For menus and tooltips: active once the pointer settles, and it stays active while the pointer heads for what it opened. `juice-intent="delay"`. Reduced motion: the same. Keyboard: Focus makes it active at once; Escape ends it.

| Setting | Default |  |
| --- | --- | --- |
| `delay` | `0` | ms the pointer rests first |
| `controls` |  | a selector for what it opens |
| `group` |  | a name shared by the ones that take turns: once one is active, the next answers at once |
| `grace` |  | ms it waits for a pointer heading to what it opened; the `grace` role if not given |

For CSS: `data-juice-active` (while it is active).

Events: `juice:active` (it became active), `juice:inactive` (it stopped).

#### linger

A message's life, which waits while the pointer or focus is on it. `juice-linger="life"`. Reduced motion: the same. Keyboard: Focus pauses it.

| Setting | Default |  |
| --- | --- | --- |
| `life` | `4000` | ms |

For CSS: `--juice-life` (the share of its life used, 0 to 1).

Events: `juice:expire` (its life is over: remove it).

#### magnetic

Leans towards the pointer when it is close. `juice-magnetic="strength, radius, max"`. Reduced motion: left off.

| Setting | Default |  |
| --- | --- | --- |
| `strength` | `0.05` | the share of the distance it moves |
| `radius` | `80` | px from the element at which it starts |
| `max` | `24` | px it may move |

#### near

Tells CSS how close the pointer is. `juice-near="radius"`. Reduced motion: the same. Keyboard: Focus counts as on it.

| Setting | Default |  |
| --- | --- | --- |
| `radius` | `80` | px from the element at which it starts |

For CSS: `--juice-near` (0 to 1), `--juice-near-x` (-1 to 1, left to right), `--juice-near-y` (-1 to 1, top to bottom).

#### patience

Shows a wait only when it is slow. Goes on an element you mark `aria-busy`. `juice-patience="min"`. Reduced motion: the same.

| Setting | Default |  |
| --- | --- | --- |
| `min` | `300` | ms it shows for at least |
| `patience` |  | ms before it shows; the `patience` role if not given |

For CSS: `data-juice-waiting` (while it should show).

#### press

Sinks when pressed and springs back when let go. A value is a blend held while it is down. `juice-press`. Reduced motion: arrives at once. Keyboard: Space, Enter.

For CSS: `--juice-press-x` (where it was pressed, 0 to 1 across), `--juice-press-y` (and 0 to 1 down), `data-juice-pressed` (while it is down).

Events: `juice:press` (it went down), `juice:release` (it was let go).

#### quiet

Judges a field once typing stops, and holds back its `invalid` blend until then. `juice-quiet="wait"`. Reduced motion: the same.

| Setting | Default |  |
| --- | --- | --- |
| `wait` | `600` | ms without a key |

For CSS: `data-juice-typing` (while typing), `data-juice-verdict` (`valid` or `invalid`).

Events: `juice:quiet` (typing stopped; `detail.valid` says how it was judged).

#### reorder

On a list: a row is dragged to a new place while the others make room. `juice-reorder="axis"`. Reduced motion: arrives at once. Keyboard: Space or Enter lifts and drops, arrows move, Escape puts it back. Each row needs `tabindex="0"`.

| Setting | Default |  |
| --- | --- | --- |
| `axis` | `y` | `y` or `x` |
| `handle` |  | a selector for the part of a row that lifts it; the whole row if not given |
| `spring` | `travel` | the spring of the rows making room |
| `drop` | `snap` | the spring of the row let go |

For CSS: `data-juice-lifted` (on the row in hand), `data-juice-entering` (on a new row until it pops in).

Events: `juice:reorderstart` (a row was lifted), `juice:reordermove` (it passed another), `juice:reorder` (it was dropped; cancel this to move the nodes yourself), `juice:reorderend` (it has landed), `juice:travel` (every row has landed).

#### tilt

Tips towards the pointer. Its parent needs a CSS `perspective`. `juice-tilt="max"`. Reduced motion: left off.

| Setting | Default |  |
| --- | --- | --- |
| `max` | `8` | degrees |

#### toward

Tells CSS which way you went. Set `juice-toward` to each new tab, step or page. `juice-toward`. Reduced motion: the same.

For CSS: `--juice-toward` (1 or -1), `data-juice-went` (`next` or `back`).

Events: `juice:toward` (the value changed).

## Fired juices

Register a group with `use(...appearance)`. Every fired juice also takes:

| Setting |  |
| --- | --- |
| `delay` | ms before it starts |
| `duration` | ms, or a time role: `quick`, `slide`, `arrive` or `stagger` |
| `repeat` | extra plays; `Infinity` loops until the hold or the run ends |
| `repeat-delay` | ms between plays |
| `intensity` | multiplies its strength |
| `chance` | 0 to 1: how often it plays at all |
| `cooldown` | ms before it may play again |
| `target` | what it plays on (see Targets) |
| `stagger` | ms between one target and the next |
| `ease` | any CSS easing, `circ`, `back`, a spring role, or `spring(281, 0.66)` |
| `mode` | `pulse` goes and comes back, `from` arrives, `to` goes and stays |

### appearance: colour, light and line

#### fade

Fades the element and brings it back. To fade it in on arrival: `fade(0, mode:from)`. `fade(to, duration)`. Starts at `duration` 200, `ease` ease-out. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `to` | `0.4` | the opacity it goes to |
| `attack` | `80` | ms to reach its strongest |

#### tint

Colours the element and lets the colour go. `tint(color, property)`. Starts at `duration` 300. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `color` | `#fff` | any CSS colour |
| `property` | `background-color` | `background-color`, `color`, `border-color`, `outline-color`, `fill` or `stroke` |
| `attack` | `40` | ms to reach its strongest |

#### flash

Flashes the element bright. `flash(amount)`. Starts at `duration` 220. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.8` | brightness added |
| `attack` | `30` | ms to reach its strongest |

#### flicker

Flickers the element's opacity. `flicker(to, duration)`. Starts at `duration` 600. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `to` | `0.3` | the opacity of each dip |
| `rate` | `3` | dips a second, within the flash limit |

#### blur

Blurs the element and clears it. `blur(amount, duration)`. Starts at `duration` 250. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `4` | px |
| `attack` | `80` | ms to reach its strongest |

#### glow

Lights the edge of the element's shape. `glow(size, color)`. Starts at `duration` 400. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `size` | `16` | px |
| `color` | `currentColor` | any CSS colour |
| `attack` | `80` | ms to reach its strongest |

#### draw

Draws a line in from its start; with `mode:to`, runs it out at its end. Plays on an SVG shape with a stroke; from an icon, `draw(target:within:path)`. `draw(duration)`. Starts at `duration` 360, `ease` circ, `mode` from. Reduced motion: fades in place.

#### reveal

Opens the element from one side, or from its centre. `reveal(from, duration)`. Starts at `duration` 500, `ease` circ, `mode` from. Reduced motion: fades in place.

| Setting | Default |  |
| --- | --- | --- |
| `from` | `left` | `left`, `right`, `top`, `bottom` or `center` |

### audio: sound

#### sound

Plays a sound file. Silent until `config({ sound: true })` and the visitor's first tap, click or key. `sound(src, volume)`. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `src` |  | a name given to `sounds()`, or a URL |
| `volume` | `0.8` | 0 to 1 |
| `pitch` | `0.96..1.04` | the speed it plays at; a range makes each play differ |
| `pan` | `0` | -1 is left, 1 is right |

#### blip

Plays a short tone, with no file. Silent until `config({ sound: true })` and the visitor's first tap, click or key. `blip(note, duration)`. Starts at `duration` 80. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `note` | `mid` | `low`, `mid` or `high` |
| `slide` | `1` | where the pitch ends: 1.5 rises, 0.6 falls |
| `wave` | `triangle` | `sine`, `triangle`, `square` or `sawtooth` |
| `volume` | `0.2` | 0 to 1 |
| `freq` |  | Hz, in place of the note |

### flow: events, classes and code

#### event

Sends an event, which `juice-on-<name>` can hear. `event(name)`. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `name` |  | the event's name |
| `detail` |  | from script only: what it carries |

#### toggleClass

Adds a class, or takes it off. With `duration`, adds it for that long. `toggleClass(class, duration)`. Starts at `duration` 0. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `class` |  | the class's name |

#### setVar

Sets a CSS custom property. With `duration`, puts the old value back after it. `setVar(name, value)`. Starts at `duration` 0. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `name` |  | with or without `--` |
| `value` |  | what to set it to |

#### call

Calls a function. From script only. `call`. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `fn` |  | the function |

### haptics: vibration

#### vibrate

Buzzes a phone. Does nothing on an iPhone. `vibrate(pattern)`. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `pattern` | `10` | ms, or ms on and off: `'10,40,10'` |

### particles: particles

#### burst

Throws dots out in every direction. `burst(count)`. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `count` | `14` | how many |
| `speed` | `120..320` | px a second; a range gives each its own |
| `angle` | `-90` | degrees: which way; -90 is up |
| `spread` | `360` | degrees: the whole width of the cone |
| `gravity` | `600` | px a second, every second |
| `drag` | `2` | how quickly they slow |
| `life` | `400..700` | ms |
| `size` | `3..6` | px |
| `shape` | `circle` | `circle`, `square`, `line` or `strip` |
| `colors` | `auto` | `auto` takes the element's colour; otherwise a list such as `'#f26b4e,#1f6f78'` |
| `at` | `pointer` | `pointer` or `center`: where it starts |

#### confetti

Throws a fan of paper strips up. `confetti(count)`. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `count` | `60` | how many |
| `speed` | `300..700` | px a second; a range gives each its own |
| `angle` | `-90` | degrees: which way; -90 is up |
| `spread` | `70` | degrees: the whole width of the cone |
| `gravity` | `900` | px a second, every second |
| `drag` | `1.5` | how quickly they slow |
| `life` | `1400..2200` | ms |
| `size` | `6..10` | px |
| `shape` | `strip` | `circle`, `square`, `line` or `strip` |
| `colors` | `'#ff5e5b,#ffb400,#3ddc97,#3a86ff,#b15eff,#ff70a6'` | `auto` takes the element's colour; otherwise a list such as `'#f26b4e,#1f6f78'` |
| `at` | `center` | `pointer` or `center`: where it starts |

#### sparks

Throws quick streaks out. `sparks(count)`. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `count` | `10` | how many |
| `speed` | `300..600` | px a second; a range gives each its own |
| `angle` | `0` | degrees: which way; -90 is up |
| `spread` | `360` | degrees: the whole width of the cone |
| `gravity` | `0` | px a second, every second |
| `drag` | `6` | how quickly they slow |
| `life` | `180..320` | ms |
| `size` | `6..14` | px |
| `shape` | `line` | `circle`, `square`, `line` or `strip` |
| `colors` | `auto` | `auto` takes the element's colour; otherwise a list such as `'#f26b4e,#1f6f78'` |
| `at` | `pointer` | `pointer` or `center`: where it starts |

### screen: the whole page

#### screenShake

Shakes the page. Plays on the element marked `juice-channel="screen"`. `screenShake(amp, duration)`. Starts at `duration` 220, `target` channel:screen. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `amp` | `5` | px |
| `rot` | `0` | degrees |
| `freq` | `30` | jolts a second |

#### zoom

Punches the page in and out. Plays on the element marked `juice-channel="screen"`. `zoom(amount, duration)`. Starts at `duration` 260, `ease` ease-out, `target` channel:screen. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.04` | added to a size of 1 |
| `at` | `center` | `center` or `pointer` |
| `attack` | `60` | ms to reach its strongest |

#### screenFlash

Washes the page with a colour. Plays on the element marked `juice-channel="screen"`. `screenFlash(amount, color)`. Starts at `duration` 180, `target` channel:screen. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.35` | its opacity at its strongest |
| `color` | `#fff` | any CSS colour |
| `attack` | `20` | ms to reach its strongest |

#### vignette

Darkens the page's edges. Plays on the element marked `juice-channel="screen"`. `vignette(amount, color)`. Starts at `duration` 500, `target` channel:screen. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.5` | its opacity at its strongest |
| `color` | `#000` | any CSS colour |
| `attack` | `80` | ms to reach its strongest |

### text: words and numbers

#### floatText

Floats a word up and away. `floatText(text)`. Starts at `duration` 800. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `text` |  | the element's `juice-text` if not given, else `+1` |
| `rise` | `40` | px up |
| `drift` | `-10..10` | px sideways |
| `at` | `pointer` | `pointer` or `center`: where it starts |

#### countUp

Counts a number to its new value. The element must hold only text. `countUp(to, duration)`. Starts at `duration` 800. Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `to` |  | the element's `juice-to` if not given |
| `decimals` | `0` | decimal places |
| `from` |  | the number it shows if not given |
| `locale` |  | the page's language if not given |

#### scramble

Uncovers the text through changing letters. The element must hold only text. `scramble(duration)`. Starts at `duration` 600. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `chars` | `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` | the letters shown meanwhile |

#### roll

Rolls each digit that changes. Asked again part way, it lands first and rolls on from there. The element must hold only text. `roll(to)`. Starts at `stagger` 40, `ease` spring(482, 0.18). Reduced motion: arrives at once.

| Setting | Default |  |
| --- | --- | --- |
| `to` |  | the new text as it should read (`'1,250'`); the element's `juice-to` if not given |

### timing: time itself

#### freeze

Holds Juice JS's own movement still for a moment. The page's CSS animations carry on. `freeze(duration)`. Starts at `duration` 60. Reduced motion: in full.

#### timeScale

Slows Juice JS's own movement for a while. `timeScale(rate, duration)`. Starts at `duration` 400. Reduced motion: in full.

| Setting | Default |  |
| --- | --- | --- |
| `rate` | `0.3` | how fast time runs; 1 is normal |

### transform: movement

#### shift

Moves the element and brings it back. `shift(x, y, duration)`. Starts at `duration` 300, `ease` ease-out. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `x` | `0` | px sideways, or a length such as `'100%'` |
| `y` | `0` | px down, or a length |
| `attack` | `80` | ms to reach its strongest |

#### rotate

Turns the element and brings it back. `rotate(angle, duration)`. Starts at `duration` 300, `ease` ease-out. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `angle` | `8` | degrees |
| `attack` | `80` | ms to reach its strongest |

#### scale

Grows or shrinks the element and brings it back. `scale(amount, duration)`. Starts at `duration` 300, `ease` ease-out. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.1` | added to a size of 1; below 0 shrinks |
| `x` |  | the amount across, if different |
| `y` |  | the amount down, if different |
| `attack` | `80` | ms to reach its strongest |

#### pop

Grows the element and springs it back. `pop(amount)`. Starts at `ease` spring(281, 0.66). Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.12` | added to a size of 1 |
| `attack` | `60` | ms to reach its strongest |

#### punch

Knocks the element and springs it back. `punch(y, x)`. Starts at `ease` spring(257, 0.63). Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `y` | `6` | px down |
| `x` | `0` | px sideways |
| `attack` | `50` | ms to reach its strongest |

#### squash

Squashes the element, stretches it and lets it settle. `squash(amount, duration)`. Starts at `duration` 320. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `amount` | `0.15` | the share of its size |
| `axis` | `y` | `y` flattens it, `x` narrows it |
| `anchor` | `center` | `center`, `top` or `bottom`: the part that stays put |

#### shake

Shakes the element, dying away. `shake(amp, duration)`. Starts at `duration` 300. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `amp` | `6` | px |
| `rot` | `0` | degrees of turn with it |
| `axis` | `x` | `x`, `y` or `both` |
| `cycles` | `3` | how many shakes, on one axis |
| `freq` | `30` | jolts a second, on both axes |

#### wiggle

Rocks the element from side to side. `wiggle(angle, duration)`. Starts at `duration` 400. Reduced motion: not played.

| Setting | Default |  |
| --- | --- | --- |
| `angle` | `4` | degrees |
| `cycles` | `2` | how many times |
| `decay` | `true` | `false` keeps it as strong to the end, for a loop |

#### lift

Raises the element a little, for a hover. `lift(y, amount)`. Starts at `duration` 200, `ease` ease-out. Reduced motion: at a fraction of its strength.

| Setting | Default |  |
| --- | --- | --- |
| `y` | `-2` | px; below 0 is up |
| `amount` | `0.02` | added to a size of 1 |
| `attack` | `80` | ms to reach its strongest |

## When a fired juice plays

| Attribute | Plays on |
| --- | --- |
| `juice-click` | a click, or Enter or Space on a button |
| `juice-hover` | a mouse or pen over it, or keyboard focus; held until it leaves |
| `juice-focus` | keyboard focus; held until it goes |
| `juice-inview` | the first time it scrolls into view |
| `juice-enter` | every time it scrolls into view |
| `juice-leave` | every time it scrolls out |
| `juice-load` | the page is bound, or the element is added |
| `juice-invalid` | a field fails its check |
| `juice-submit` | a form is sent |
| `juice-change` | a field changes |
| `juice-input` | a key is typed in a field |
| `juice-press` | pressed; held until it is let go. Needs `press` registered |
| `juice-hold` | held to the end. Needs `hold` registered |
| `juice-on-<event>` | an event called `<event>` or `juice:<event>`, such as `juice-on-cart-added`. HTML reads attributes in lower case, so the event needs a lower case name |
| `juice-hover-end`, `juice-focus-end`, `juice-press-end` | the end of a hold |

A hold plays to its strongest and stays there, then goes back.

## Other attributes

| Attribute |  |
| --- | --- |
| `juice-channel` | names this element answers to, for `target:channel:<name>` |
| `juice-intensity` | multiplies every juice on this element and inside it |
| `juice-off` | switches off every juice on this element and inside it |
| `juice-threshold` | how much of it must be in view, 0 to 1, for `inview`, `enter` and `leave`; how much of the screen it must cover when it is taller than that |
| `juice-text` | what `floatText` says |
| `juice-to` | what `countUp` and `roll` go to |

## Writing a blend

- Juices with a space between them play together: `pop blip(high)`.
- `|` starts the next once the last has finished: `shake | pop`. `pause(200)` waits as well.
- Settings go in brackets, in order and then by name: `shake(6, 300ms)`, `pop(0.2, delay:100)`. One in order cannot follow one by name.
- `4..7` is a fresh number between the two each time. `0.3s`, `300ms`, `6px` and `8deg` take their unit.
- A value with a space or a comma goes in single quotes: `target:'within:.a, .b'`.
- A named blend takes settings for every juice in it: `nope(intensity:2)`.

### Targets

| `target:` |  |
| --- | --- |
| `self` | the element itself, unless the juice says otherwise |
| `children` | each element directly inside it |
| `within:<selector>` | elements inside it |
| `closest:<selector>` | the nearest ancestor |
| `channel:<name>` | every element whose `juice-channel` has the name |
| `<selector>` | any element on the page |

## Named blends

| Blend | For | Plays |
| --- | --- | --- |
| `tap` | a click on a button | `pop(amount:0.06) blip(note:high, volume:0.1)` |
| `success` | something done | `pop(amount:0.1) burst(count:10) blip(note:mid, slide:1.5) vibrate(pattern:10)` |
| `nope` | a refusal: an invalid field | `shake(amp:6) blip(note:low, wave:square, volume:0.12) vibrate(pattern:'10,40,10')` |
| `thud` | a heavy landing | `punch(y:8) screenShake(amp:4, duration:180) freeze(duration:40) blip(note:low, slide:0.6) vibrate(pattern:20)` |
| `celebrate` | a milestone | `pop(amount:0.15) confetti blip(note:high, slide:1.5, duration:160)` |
| `attention` | draws the eye, until stopped | `wiggle(decay:false, repeat:Infinity, repeat-delay:2500)` |
| `pulse` | live or waiting, until stopped | `scale(amount:0.04, duration:1200, attack:600, ease:ease-in-out, repeat:Infinity)` |
| `enter` | an entrance, on `inview`; from the left with `enter(y:0, x:-16)` | `fade(to:0, mode:from, duration:arrive, ease:circ) shift(y:16, mode:from, duration:arrive, ease:circ)` |
| `pickup` | collecting or adding | `pop sparks floatText` |
| `dismiss` | on its way out; remove it once the run has `finished` | `squash(amount:0.1) \| fade(to:0, mode:to, duration:160)` |

## The feel set

The values every juice reads, so one change retunes a site: `feel({ open: { response: 400, bounce: 0.1 } })`. A spring is how long it takes in ms (`response`) and how much it bounces (0 for none, 0.9 for a lot; below 0 it gets there more slowly), and can be given as a role, as `"400 0.1"` or as data. A stiffness and damping ratio convert: response is 6283 / √stiffness, bounce is 1 − damping ratio.

| Role | Value | For |  |
| --- | --- | --- | --- |
| `press` | `331 0.36` | things under the finger | stops in 544 ms, 7.3% past at 215 ms |
| `snap` | `376 0.22` | a flick finishing | stops in 496 ms, 2.0% past at 300 ms |
| `travel` | `341 0.36` | things moving to a new place | stops in 561 ms, 7.3% past at 222 ms |
| `open` | `468 0.18` | panels, drawers and dialogs | stops in 644 ms, 1.1% past at 409 ms |
| `follow` | `574 0` | trailing and smoothing | stops in 845 ms, never past |
| `quick` | `240` | ms: small changes |  |
| `slide` | `320` | ms: content from a side |  |
| `arrive` | `720` | ms: text and entrances |  |
| `stagger` | `90` | ms: the gap between one and the next |  |
| `coast` | `220` | ms ahead a flick is judged |  |
| `give` | `0.73` | stretch at a limit |  |
| `grace` | `300` | ms a menu waits for the pointer |  |
| `patience` | `150` | ms before a wait shows |  |
| `lean` | `5` | degrees things tip at 1,000 px a second |  |
| `volume` | `1` | multiplies every sound |  |
| `pitch` | `1` | raises or lowers every sound |  |
| `intensity` | `1` | multiplies every amount |  |

## Juice Box

A tuned set on plain HTML elements, with no attributes to write: `import { box } from '@interactive-63/juicejs/box'`, then `box()`. Register what it uses: `press`, `open`, `smooth` and the groups in `tap` and `nope`. Replace an element's set with `box({ button: { press: '' } })`, or drop it with `box({ button: false })`.

| Name |  |
| --- | --- |
| `button` | buttons press, and `tap` on a click |
| `details` | `<details>` springs open and closed |
| `dialog` | `<dialog>` grows from the button that opened it |
| `field` | an invalid field plays `nope` |
| `progress` | `<progress>` and `<meter>` glide to their `value` |

## Configuration

`config({ sound: true })`.

| Setting | Default |  |
| --- | --- | --- |
| `durationScale` | `1` | multiplies every duration and delay |
| `sound` | `false` | `true` turns sound on |
| `haptics` | `true` | `false` turns vibration off |
| `reducedMotion` | `auto` | `auto` follows the visitor's setting; `on` or `off` forces it |
| `reducedIntensity` | `0.25` | how strong a juice is under reduced motion |
| `flashLimit` | `3` | flashes a second, across the page; 0 lifts the limit |
| `maxParticles` | `400` | particles alive at once |
| `zIndex` | `2147483000` | where the overlay and particles sit |
| `inviewThreshold` | `0.25` | how much of an element must be in view, 0 to 1, or how much of the screen it must cover when it is taller than that |
| `hoverOnFocus` | `true` | `false` stops keyboard focus counting as a hover |
| `prefix` | `juice` | what attributes start with; set it before `bind()` |
| `seed` |  | a number that makes every random choice the same each time, for tests |
| `clock` | `auto` | `manual` moves the shared clock only through `clock.step(ms)`, for tests; the browser's own animations, delays and pauses play on |

## A juice of your own

For something the library does not have. Register it before `bind()`, and it is written like any other.

```js
use({
  name: 'nod',
  kind: 'fired',
  defaults: { angle: 6, duration: 300 },
  args: ['angle'],      // the settings an attribute gives in order: juice-click="nod(10)"
  scales: ['angle'],    // the settings that get smaller with intensity, and under reduced motion
  reduced: 'reduce',    // under reduced motion: 'safe' plays in full, 'reduce' at a fraction, 'skip' not at all
  play: (ctx, p) => ctx.animate([{}, { transform: `rotate(${p.angle}deg)` }, {}]),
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
```

A fired juice is given `ctx`: `el`, `event`, `rand()`, `animate(keyframes, options?)`, `after(fn)` for anything that must wait for its delay, and `timer(ms)`. It returns what it started. An attached juice is given `api`: `move(el)`, `spring(spring?)`, `feel(role)`, `pointer`, `clock`, `rect(el)`, `emit(el, name, detail?)`, `setVar(el, name, value)` and `setState(el, name, value?)`. It returns a function that stops it. The springs, moves, variables and states it was given through `api` are undone for it, and what it added to `clock` it takes off itself. In TypeScript, the types are `FiredDef` and `AttachedDef`, from `juicejs`.

## Functions

### @interactive-63/juicejs

- `use(...juices)`: registers juices, so attributes and blends can name them.
- `define(name, blend, options?) or define(blends)`: names a blend, or a set of them.
- `blend(blend, options?)`: a blend to keep: `.play(el)`, `.hold(el)`, `.release(el)`, `.stop(el?)`, `.finish(el?)`. Options: `intensity`, `cooldown`, `defaults`, and `interrupt`, what playing it again does to the last play: `settle` (the default) hurries it home underneath so nothing snaps, `restart` cuts it off, `stack` leaves it be, `ignore` keeps it and drops the new one.
- `play(blend, el?, overrides?)`: plays a blend once and returns its run: `.finished`, `.stop()`, `.finish()`, `.pause()`, `.play()`, `.playbackRate`.
- `attach(el, name, settings?)`: puts an attached juice on an element; returns a function that takes it off.
- `feel(changes?)`: changes the feel set, and returns it. A spring is `{ response, bounce }` or `'300 0.5'`.
- `config(changes?)`: changes the configuration, and returns it.
- `targets(resolver)`: lets a juice play on things that are not elements.
- `time.scale(rate), time.freeze(ms), time.rate`: slows or holds Juice JS's own movement.
- `clock.add(fn, phase?), clock.step(ms)`: `add` runs a function every frame with the ms since the last and returns a function that stops it. Phases: `read`, `update`, `write`. `step` moves a manual clock on by one frame, 50 ms at most.
- `sounds({ name: url })`: names sound files.
- `preload(...names)`: loads sounds ahead.

### @interactive-63/juicejs/dom

- `bind(root?)`: reads the page's juice attributes, now and as they change; returns a function that stops.
- `parse(text)`: the attribute syntax as data.

### @interactive-63/juicejs/motion

- `spring(spring?, start?)`: a number on a spring: `.to(target, { velocity?, spring? })`, `.set(value)`, `.on(fn)`, `.value`, `.velocity`, `.settled`, `.stop()`. Sending it somewhere new mid-move keeps its speed.
- `springAt(spring, ms, from?, to?, velocity?)`: where a spring is at a moment.
- `settleTime(spring, from?, to?, velocity?)`: ms until a spring stops.
- `move(el, spring?)`: an element's movement on springs: `.to({ x, y, rotate, rotateX, rotateY, scale, scaleX, scaleY })`, `.set()`, `.value`, `.velocity`, `.settled`, `.stop()`. It never touches the element's own `transform`.
- `stagger(count, gap?, from?)`: the delay for each of a row of things, from its `start`, `end` or `centre`.

### @interactive-63/juicejs/intent

- `velocity()`: a tracker of the hand's speed, in px a second: `.add(x, y, time)`, `.get(now?)` giving `{ x, y }`, `.reset()`. Times are an event's `timeStamp`.
- `project(position, velocity, coast?)`: where a flick is heading.
- `resist(past, size, give?)`: how far to show a drag past its limit.

### @interactive-63/juicejs/box

- `box(changes?, root?)`: turns Juice Box on; returns a function that turns it off.

### @interactive-63/juicejs/dev

- `inspect(root?)`: checks every juice attribute on the page, and warns of each that will not work.
- `report(spring) or report(blend)`: how long a spring takes, how far it goes past, and when.
- `tune()`: opens the tuning panel: every feel role and named blend with sliders, a play button and the result as setup code; returns a function that closes it.
