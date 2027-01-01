<p align="center">
  <img src="logo/juice-js-logo.svg" alt="Juice JS" width="440">
</p>

<p align="center">
  <a href="https://juice.i63.app/">Play with all 55 juices</a> ·
  <a href="https://juice.i63.app/get-started/">Get started</a> ·
  <a href="https://juice.i63.app/docs/">Docs</a> ·
  <a href="REFERENCE.md">Reference</a>
</p>

Juice JS is one small script. Add it to a web page and any element can move with one line of HTML. A button sinks when it is pressed. A list glides into its new order. You write the line and it does the rest.

```html
<button juice-press juice-click="tap">Save</button>
<ul juice-travel>...</ul>
<section juice-inview="enter">...</section>
```

- **Small.** 30 KB gzipped with everything in it and no dependencies. With npm you load only the kinds you use.
- **Nothing to style.** It moves what is already on your page and brings no CSS or markup to look after.
- **Made for hands.** Mouse, touch and keyboard all work.
- **Kind to people.** A visitor who asks their computer or phone for less motion gets less.

## Add it

### With a script tag

Download `juice.js` from [the newest release](https://github.com/Interactive-63/juicejs/releases/latest) and put it in the same folder as your page. Then add one tag before the end of the page. There is nothing to set up. If you would rather link to it, there is [a CDN address](https://juice.i63.app/docs/questions/) too.

```html
<!doctype html>
<html lang="en">
  <head>
    <title>My site</title>
  </head>
  <body>
    <button juice-press juice-click="tap">Save</button>

    <script src="juice.js"></script>
  </body>
</html>
```

While you build, use `juice.dev.js` instead. It is the same script and it says when a line will not work, in the browser’s console (press F12 to open it).

### With npm

```sh
npm install @interactive-63/juicejs
```

This is for projects with a build step, such as Vite or Next.js. Make one file that says which juices your site uses and load it once:

```js
// juice.js, loaded once. Take out what your site does not use.
import { define, use } from '@interactive-63/juicejs'
import { bind } from '@interactive-63/juicejs/dom'
import {
  appearance, audio, blends, flow, haptics,
  particles, screen, text, timing, transform,
} from '@interactive-63/juicejs/feedback'
import { press } from '@interactive-63/juicejs/intent'
import { open, travel } from '@interactive-63/juicejs/motion'

// Every fired juice. The ten blends need all but flow.
use(...transform, ...appearance, ...particles, ...text, ...screen)
use(...audio, ...haptics, ...timing, ...flow)

// Attached juices go in by name. Add the ones you want.
use(press, open, travel)

define(blends)
bind()
```

A juice does nothing until it is in `use()`. [Get started](https://juice.i63.app/get-started/#set-up) has the files for Vite, React, Next.js, Vue, SvelteKit, Astro and WordPress. TypeScript types are included.

In React write `juice-press=""` and never a bare `juice-press`, since React drops an attribute that has no value.

## How a line works

```html
<button juice-click="pop(0.3)">Like</button>
```

`juice-click` is when it plays. `pop` is what it does. `(0.3)` is how much.

There are two kinds of juice:

- **Fired** ones play when something happens and then they are over: `juice-click="pop"`. Change the attribute to change the moment: `juice-hover`, `juice-inview`, `juice-submit` and more.
- **Attached** ones stay on their element and are an attribute of their own: `juice-drag`.

A space plays fired juices together. A bar (`|`) waits for the first to finish:

```html
<button juice-click="pop burst">Together</button>
<button juice-click="shake | pop">One after the other</button>
```

A blend is a few of them under one name. Ten come with it, such as `tap`, `success` and `nope`.

## What is in it

| For | Juices |
| --- | --- |
| Panels and lists | `open` `travel` `become` `smooth` `follow` |
| Pointer, touch and typing | `press` `hold` `drag` `reorder` `magnetic` `tilt` `near` `edge` `intent` `linger` `toward` `quiet` `patience` |
| Move and bounce | `pop` `punch` `squash` `shake` `wiggle` `lift` `shift` `rotate` `scale` |
| Colour and light | `fade` `tint` `flash` `flicker` `blur` `glow` `draw` `reveal` |
| Particles | `burst` `confetti` `sparks` |
| Words and numbers | `countUp` `roll` `scramble` `floatText` |
| The whole screen | `screenShake` `zoom` `screenFlash` `vignette` |
| Sound and vibration | `sound` `blip` `vibrate` |
| Time | `freeze` `timeScale` |
| Classes and callbacks | `toggleClass` `setVar` `event` `call` |

[Every juice on the site](https://juice.i63.app/docs/every/) can be pressed, changed and copied. [REFERENCE.md](REFERENCE.md) has every setting in one file, which is also the one to give an AI assistant.

## From your script

```js
import { feel, play } from '@interactive-63/juicejs'
import { move } from '@interactive-63/juicejs/motion'

// Any juice or blend, on any element.
play('pop burst', button)

// An element on a spring. Send it somewhere new halfway there and it keeps its speed.
move(card).to({ x: 240, rotate: 4 })

// Every button on the site, a little bouncier.
feel({ press: { response: 300, bounce: 0.4 } })
```

With the script tag the same functions are on `juice`, such as `juice.play('pop burst', button)`. You can also write [a juice of your own](https://juice.i63.app/docs/your-own/).

## Good to know

- **Browsers.** Chrome and Edge from 113, Firefox from 112 and Safari from 17.2. In an older browser the page still works.
- **Sound** is off until you turn it on with `config({ sound: true })`.
- **Mistakes** in a juice never stop your own code. That line does nothing and everything else carries on.
- **Before 1.0** a name or a setting can still change from one version to the next.

## When nothing plays

[This list](https://juice.i63.app/docs/stuck/) has the usual reasons. Still stuck, or found a bug? [Ask on GitHub](https://github.com/Interactive-63/juicejs/issues) with the line you wrote and what the console says. Send a security problem through [GitHub’s private form](https://github.com/Interactive-63/juicejs/security/advisories/new) instead.

## Working on Juice JS

It needs Node 22 or later.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | The playground, at `http://localhost:5173` |
| `npm run verify` | Type check, unit tests, build and size limits |
| `npm run test:browser` | The browser tests in Chromium, Firefox and WebKit. Run `npx playwright install` once first |
| `npm run reference` | Writes `REFERENCE.md` again from the source |
| `npm run site` | The website, at `http://localhost:4363`. Run `npm install` in `site/` first |

The library is in `src/` and its tests are in `tests/`. The website is in `site/` and runs on the library's source.

Pull requests are welcome. Run `npm run verify` before you send one.

## Licence

Juice JS is made by Interactive 63. It has the [MIT licence](LICENSE), so it is free for paid work too. [The logo](logo/LICENSE) is not covered by it.
