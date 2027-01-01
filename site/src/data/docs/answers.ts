// The words of the docs that are lists: what a reader wants to do and which juice does it, the questions people ask, and
// what the library does underneath. Code is in backticks, and a link's address is the id of what it leads to.

/** A name or a question, and what there is to say about it. */
export type Pair = [name: string, words: string]

export const JOBS: [job: string, use: string, to: string][] = [
  ['Make a button feel pressed', '`juice-press`', 'juice-press'],
  ['Answer a click', '`juice-click="tap"`', 'blends'],
  ['Answer a hover', '`juice-hover="lift"`', 'juice-lift'],
  ['Bring something in as it scrolls into view', '`juice-inview="enter"`', 'when'],
  ['Open an accordion, a panel or a dialog', '`juice-open`', 'juice-open'],
  ['Move a list smoothly when it changes', '`juice-travel`', 'juice-travel'],
  ['Drag things into order', '`juice-reorder`', 'juice-reorder'],
  ['Make a slider, a toggle or a swipe', '`juice-drag`', 'juice-drag'],
  ['Hold a button to confirm', '`juice-hold`', 'juice-hold'],
  ['Grow a card into its page', '`juice-become`', 'juice-become'],
  ['Glide a progress bar', '`juice-smooth`', 'juice-smooth'],
  ['Pull, tip or light something near the mouse', '`juice-magnetic` `juice-tilt` `juice-near`', 'juice-magnetic'],
  ['Fill a button from the side the mouse came in', '`juice-edge`', 'juice-edge'],
  ['Keep a menu open while the mouse heads for it', '`juice-intent`', 'juice-intent'],
  ['Show a message that leaves by itself', '`juice-linger`', 'juice-linger'],
  ['Slide steps or tabs the right way', '`juice-toward`', 'juice-toward'],
  ['Check a field once typing stops', '`juice-quiet`', 'juice-quiet'],
  ['Show a spinner only when the wait is long', '`juice-patience`', 'juice-patience'],
  ['Make all of it quicker or bouncier', '`feel()`', 'feel'],
  ['Count a number up', '`countUp` `roll`', 'juice-countUp'],
  ['Celebrate', '`celebrate` `burst` `confetti`', 'particles'],
  ['Refuse something', '`nope` `shake`', 'blends'],
  ['Make a sound', '`blip` `sound`', 'sound-and-vibration'],
  ['Draw a tick or an icon', '`draw`', 'juice-draw'],
]

export const GLOSSARY: Pair[] = [
  ['Juice', 'One ready-made effect with a name, such as `pop`. There are 55'],
  ['Fired juice', 'Plays when something happens and then it is over. It goes in the value: `juice-click="pop"`'],
  ['Attached juice', 'Stays on its element. It is an attribute of its own: `juice-drag`'],
  ['Blend', 'A few fired juices under one name, such as `success`'],
  ['Feel', 'The springs and timings every juice reads, so one change goes through them all'],
  ['Juice Box', 'A ready-made set for plain HTML elements with nothing written on them'],
]

export const NOTES: Record<string, string> = {
  'in full': 'Plays in full',
  'the same': 'Works the same',
  'arrives at once': 'Gets there at once with no movement',
  'at a fraction of its strength': 'Plays at a quarter of its strength',
  'fades in place': 'Fades in place',
  'not played': 'Is not played',
  'left off': 'Is left off',
}

// What a fired juice of a reader's own says about itself and is handed, and an attached one.
export const FIRED: Pair[] = [
  ['`defaults`', 'Its settings and what each one starts at. `duration` is in ms'],
  ['`args`', 'The settings that can be written without their name, in order'],
  ['`scales`', 'The settings that `intensity` multiplies, and that shrink for less motion'],
  ['`reduced`', 'For less motion: `safe` plays in full, `reduce` plays smaller and `skip` leaves it out'],
  ['`flashes`', '`true` if it flashes, so it counts towards the limit of three a second'],
  ['`play(ctx, p)`', 'Starts it. `p` holds the settings for this play'],
]
export const ATTACHED: Pair[] = [
  ['`layer`', '`motion` if it is about how something moves, `intent` if it is about what a hand is doing'],
  ['`defaults`, `args`', 'As above'],
  ['`reduced`', 'For less motion: `same` changes nothing, `instant` gets there at once and `off` leaves it out'],
  ['`attach(el, p, api)`', 'Starts it on an element. Return a function that stops it'],
]
export const CTX: Pair[] = [
  ['`ctx.el`', 'The element it is playing on'],
  ['`ctx.event`', 'What set it off, such as the click'],
  ['`ctx.animate(keyframes, options?)`', 'Plays keyframes with the settings already applied. Return what it gives you'],
  ['`ctx.after(fn)`', 'Calls something once its `delay` has passed'],
  ['`ctx.timer(ms)`', 'A wait that stops when the juice is stopped'],
  ['`ctx.rand()`', 'A random number from 0 to 1'],
]
export const API: Pair[] = [
  ['`api.move(el)`', 'Moves an element on springs, as `move` does'],
  ['`api.spring(spring?)`', 'Any number on a spring'],
  ['`api.pointer`', 'Where the pointer is: `x`, `y` and `subscribe(fn)`'],
  ['`api.clock`', 'Something to do every frame: `add(fn)`'],
  ['`api.rect(el)`', 'Where an element rests, without its movement'],
  ['`api.feel(role)`', 'One of the shared springs or timings'],
  ['`api.setVar(el, name, value)`', 'Sets `--juice-<name>` for the CSS'],
  ['`api.setState(el, name, value?)`', 'Sets `data-juice-<name>`'],
  ['`api.emit(el, name, detail?)`', 'Sends the event `juice:<name>`'],
]

export const TOUCHES: Pair[] = [
  ['A fired juice', 'An animation on top of the element’s own `transform`. Nothing is left behind unless you asked for `mode:to`'],
  ['An attached juice', '`translate`, `rotate` and `scale` in the element’s own `style`. Each one is taken off when it comes to rest'],
  ['Values for your CSS', '`--juice-` properties and `data-juice-` attributes, and only the ones listed on each juice'],
  ['Particles and screen colours', 'One layer over the page that ignores the pointer and is hidden from screen readers'],
  ['`open`', '`height` and `overflow` while it moves, and `hidden` once it is closed'],
  ['`countUp`, `roll` and `scramble`', 'The text inside the element, which is plain text again at the end'],
  ['`drag` and `reorder`', '`touch-action`, so a finger can drag. `reorder` also puts the rows in their new order'],
]

// Gzipped sizes in KB, measured by `npm run size`. Measure them again when a part grows.
export const SIZES: [part: string, kb: string, use: string][] = [
  ['The core, the parts that move things and the part that reads your page', '10.5', 'Always'],
  ['`transform`', '1.3', 'Move and bounce'],
  ['`appearance`', '1.0', 'Colour and light'],
  ['`particles`', '1.8', 'Particles'],
  ['`text`', '2.1', 'Words and numbers'],
  ['`screen`', '0.9', 'The whole screen'],
  ['`audio` and `haptics`', '1.4', 'Sound and vibration'],
  ['`timing`', '0.5', 'Time'],
  ['`flow`', '0.8', 'Classes and callbacks'],
  ['Panels and lists', '4.7', 'All five. One alone is less'],
  ['Pointer, touch and typing', '9.6', 'All thirteen. One alone is less'],
  ['The ten blends', '0.4', 'The names only'],
  ['Juice Box', '0.7', 'Only if you call `box()`'],
]

// Middle of nine readings and of 120 frames, with juice.js at 0.2.1.
export const SPEED: Pair[] = [
  ['Reading a page with 1,000 buttons that each carry three juices', '4 ms, or 40 ms slowed'],
  ['One frame of 100 things on springs at once', '0.3 ms, or 2.2 ms slowed'],
]

export const QUESTIONS: Record<string, Pair[]> = {
  'Before you start': [
    ['Do I need to know JavaScript?', 'No. Most of it is one line of HTML. You need a little script when something of your own sets it off, such as a button that opens a panel. The plain HTML files on [Get started](#set-up) make a whole working page you can copy.'],
    ['Is it free?', 'Yes, for paid work too. It has the MIT licence.'],
    ['How is it different from GSAP, Motion or anime.js?', 'Those are for writing animations of your own: what changes, from where and for how long. Juice JS gives you finished ones by name. You say what should happen and it brings the timing, the keyboard, the touch and the version for people who want less motion.'],
    ['When should I use something else?', 'For a colour that changes on hover plain CSS is enough. For a long sequence on a timeline, a drawing that changes shape or anything in 3D you want a tool made for that.'],
    ['Can I use it beside another one?', 'Yes. Let each one move its own elements, since two libraries moving one element will fight.'],
    ['Which browsers does it work in?', 'Chrome and Edge from 113, Firefox from 112 and Safari from 17.2, on phones as well as computers. It is tested in the engines behind all three. In an older browser the page still works. Bouncy juices such as `pop` do nothing there. `roll` changes its number with no animation.'],
    ['How big is it?', '{size} KB gzipped with everything in it. With npm your bundler leaves out the kinds you do not import, which is called tree shaking. [See every part](#sizes)'],
    ['Is it ready to use?', 'It is at version {version} and it is tested in all three browser engines. Before 1.0 a name or a setting can still change from one version to the next.'],
    ['Will an update break my site?', 'Only one you ask for. A `juice.js` on your own site changes when you swap the file and not before. npm keeps you on {minor} until you ask for the version after it. Read [what changed](https://github.com/Interactive-63/juicejs/releases) before you move.'],
    ['Can I load it from a CDN?', 'Yes. jsDelivr has the file that is in the npm package: `<script src="https://cdn.jsdelivr.net/npm/@interactive-63/juicejs@{version}/dist/juice.js"></script>`. Keep the version in the address and it only changes when you change it. The files you import with npm need a bundler and will not run in a browser as they are.'],
    ['How do I report a bug or a security problem?', '[Open an issue](https://github.com/Interactive-63/juicejs/issues) for a bug, with the line you wrote and what the console says. Send a security problem through [GitHub’s private form](https://github.com/Interactive-63/juicejs/security/advisories/new) so that it can be fixed before everybody can read about it.'],
  ],
  'Using it': [
    ['Can one element have several?', 'Yes. `juice-press juice-hover="lift" juice-click="burst"` all work together. The exception is `drag`, `hold` and `become`, where an element can have one of the three.'],
    ['How do I make it bouncier or calmer?', 'For one line, give it a spring: `pop(ease:spring(600, 0.2))`. The first number is roughly how long it takes and the second is how much it bounces. For the whole site, change the springs once with `feel()`. [Feel](#feel)'],
    ['How do I play things in order?', 'Put a bar between them: `shake | pop`. It waits for the first to finish. `pause(300)` waits for longer. [More than one](#together)'],
    ['How do I bring a row in one at a time?', 'Put it on the parent: `juice-inview="enter(target:children, stagger:90)"`. Each child starts 90 ms after the one before.'],
    ['Why does it only play once as I scroll?', '`juice-inview` plays the first time only. `juice-enter` plays every time.'],
    ['How do I stop one that goes on forever?', 'On `juice-hover` it stops when the pointer leaves. On anything else start it from your script and keep what `play` gives you: `const run = play(\'pulse\', dot)` and later `run.stop()`.'],
    ['How do I run my own code when one finishes?', '`await play(\'pop\', button).finished`. An attached juice sends an event instead. [Every event](#events)'],
    ['How do I animate something before it is removed?', 'Play it first and take the element away once it has finished: `await play(\'dismiss\', card).finished` and then `card.remove()`. An element that has already gone has nothing left to play on.'],
    ['Does it hold up my clicks or forms?', 'No. Your own code runs at once, as if the juice were not there. If you want it to wait, wait for `.finished`.'],
    ['Can I change a line while the page is open?', 'Yes. Set the attribute to something else and it is read again. Take it off and the juice goes.'],
    ['What if a line is wrong on the live site?', 'That line does nothing and everything else carries on. A mistake in a juice never stops your own code. `juice.js` says nothing about it, so use `juice.dev.js` while you build. [Mistakes and tidying up](#tidying-up)'],
    ['How do I turn it off for one part of the page?', 'Put `juice-off` on the element around it.'],
    ['Does it work on SVG?', 'Yes. Give a shape `transform-box: fill-box` in your CSS and it turns and grows about its own middle. `draw` is made for lines.'],
    ['What happens if I press again before it ends?', 'The last play hurries home underneath the new one, so nothing jumps. [You can change that](#interrupt)'],
  ],
  'With your tools': [
    ['Does it work with React, Vue, Svelte and the rest?', 'Yes. [Get started](#set-up) has the files for eight kinds of project.'],
    ['How do I use `reorder` in React?', 'Let your state do the moving. Otherwise the page has the new order while your state has the old one. Listen for `juice:reorder` on the list, call `event.preventDefault()` and move the item in your state from `event.detail.from` to `event.detail.to`. The rows still glide into place.'],
    ['How does something leave in React?', 'Play its exit before you change the state: `await play(\'dismiss\', ref.current).finished` and then `setOpen(false)`. React takes an element away at once, so a juice cannot play after that.'],
    ['Does it work with Elementor?', 'Yes. In Elementor Pro look for Attributes in the settings of a section or a widget. The older editor takes it as `juice-click|tap` and the newer one has a box for the name and one for the value. It goes on the box around a widget and that whole box moves. To move only a button, write the button in an HTML widget.'],
    ['Does it work with caching plugins?', 'Yes. A `juice.js` that arrives late still reads the page. Some plugins hold scripts back until a visitor first moves or taps, as WP Rocket can. Nothing plays before that, and what is already on the screen makes its entrance late. Leave `juice.js` out of the delay if that matters.'],
    ['Does it work with Tailwind?', 'Yes. One thing to watch: Tailwind 4 places things with `translate`, `rotate` and `scale`, and an attached juice moves its element with those too. If an element has a class like `-translate-x-1/2`, put `juice-press` on an element inside it.'],
    ['Does it have TypeScript types?', 'Yes, they come with it. JSX takes the attributes as they are because they have a hyphen in them. For a juice of your own the types are `FiredDef` and `AttachedDef`.'],
    ['Can it be imported on a server?', 'Yes. It does nothing until `bind()` runs in the browser. Run that after the page has hydrated, as the Next.js files do, and the HTML still matches.'],
    ['Does it cope with re-renders and pages that change without loading?', 'Yes. What is added is picked up and what is taken away is let go. An attribute that has not changed is left alone. [Mistakes and tidying up](#tidying-up)'],
    ['Will it work with a strict Content Security Policy?', 'Yes. It never uses `eval`, never adds a `<style>` and never writes HTML from text. If you use `sound`, allow your files in `connect-src`.'],
    ['Does it work inside a web component?', 'Yes. Call `bind()` on an element inside the shadow root, since the page’s own reading stops at its edge.'],
    ['How do I test a page that uses it?', 'Nothing waits for a juice, so most tests need no change. To take the movement out, call `config({ reducedMotion: \'on\' })` before they run. To step the springs yourself, call `config({ clock: \'manual\' })` and then `clock.step(16)` for each frame. No step counts for more than 50 ms. Attached juices go by that clock, and so do `burst`, `confetti`, `sparks`, `countUp`, `scramble`, `freeze` and `timeScale`. The other fired juices, and every delay and pause, are the browser’s own animations. A manual clock does not hold those, so they play on without a step. `freeze` and `timeScale` still reach them. Take one to its end with `run.finish()`.'],
    ['Can an AI assistant write it for me?', 'Yes. [Get started](#assistant) has the words to give it.'],
  ],
  'For your visitors': [
    ['What about people who get sick or dizzy from movement?', 'They have a setting for it on their computer or phone and Juice JS follows it. The big movements are left out, the small ones shrink and `pulse` and `attention` stop looping. You can give them a switch on your own page as well. [See what changes](#less-motion)'],
    ['Can a visitor stop something that loops?', 'Only if you give them a way to. The accessibility rules (WCAG 2.2.2) ask for one when something moves by itself for more than five seconds beside other things. A button that calls `run.stop()` is enough.'],
    ['Does it work with a keyboard?', 'Yes. A press, a drag, a hold and a reorder all have keys and each juice lists its own. Use a real `<button>` so that it can be reached.'],
    ['What does a screen reader hear?', 'The same page. Particles are hidden from it. Text that rolls or scrambles is read as what it ends on.'],
    ['Can it flash too much?', 'No more than three times a second across the whole page, however many you write. The accessibility rules (WCAG 2.3.1) let more through when a flash is small or faint, but Juice JS counts every one. Each `flash`, each `screenFlash` and each dip of a `flicker` counts as one. Only `flashLimit` in your own settings can change it.'],
    ['Will it slow my page down?', 'Not that anyone would notice. Moving 100 things at once takes 0.3 ms of a 16.7 ms frame on a desktop computer. With nothing moving it runs no frames at all. [What it costs to run](#speed)'],
    ['Does it send anything anywhere?', 'No. The only thing it ever loads is a sound file you have named.'],
    ['What if the script does not load?', 'The page is all there and works as plain HTML.'],
  ],
}

// What to check when a line does nothing, the likeliest first.
export const STUCK: Pair[] = [
  ['Look in the console', 'It is where a browser writes down what went wrong. Press F12 and pick Console. On a Mac press Command, Option and J in Chrome. While you build, use `juice.dev.js` in place of `juice.js`. With npm, call `inspect()` from `@interactive-63/juicejs/dev`. Either one names the line that will not work and says how to fix it.'],
  ['Was it registered?', 'With npm a juice does nothing until it is in `use()`, and a blend leaves out any that are missing. [What to import](#imports). The script tag has them all.'],
  ['Was the page read?', 'With npm, call `bind()` once, after `use()`. The script tag does it for you.'],
  ['Does your computer ask for less motion?', 'Then some juices play smaller and some not at all. Check that setting first.'],
  ['Is something else moving it?', 'Another script or a CSS rule may have hold of the same element. Take that off and try again.'],
  ['No sound?', 'Sound is off until `config({ sound: true })`, and silent until the first tap, click or key.'],
  ['Felt nothing from `vibrate`?', 'Turn up touch haptics in your phone’s settings.'],
  ['Is it `countUp`, `roll` or `scramble`?', 'The element has to hold only text, with no other element inside it.'],
  ['Is it `tilt`?', 'Its parent needs a CSS `perspective`.'],
  ['Are two of them fighting?', '`drag`, `hold` and `become` all report through `--juice-progress`. Put only one of the three on an element.'],
]
