// The juice bar: the real things that show a juice on its opened piece, such as a basket, an order or a card. Each
// scene here takes the place of a plainer demonstration in demonstrations.ts or hands.ts, under the piece's word. The
// juice always plays for real, on the thing it is for.
import * as Art from './art'
import * as Crate from './geometry'
import * as J from './juice'
import { MOUSE, STILL } from './page'
import * as Replay from './replay'
import type { Demonstration, Fruit, Kit } from './types'

// Makes the scenes, from what demonstrations.ts shares with them. `was` holds the plainer ones.
export function createBar(kit: Kit, { was, wait, after, cue, thrown, rings, keep, wearing }) {
  const { LIME, MANGO, RUBY } = Art

  const $ = (q, from) => from.querySelector(q)
  // A line as the juices it plays.
  const read = (line) => (typeof line == 'string' ? J.parse(line) : line)
  // Changes the note under the word.
  const say = (p, text) => {
    if (p.note == text) return
    p.note = text
    kit.wake()
  }
  // A point on an element, as shares of its box.
  const on = (el, u = 0.5, v = 0.5) => {
    const { x, y, w, h } = kit.placeIn(el)
    return { x: x + w * u, y: y + h * v }
  }

  /* ---------- A scene and its size ---------- */

  // How big the word over a scene is, as a share of its piece's height, and the share left clear above and below. The
  // note under the word takes the rest, px.
  const TITLE = 0.17, CLEAR = 0.075, NOTE = 62
  // Whether the piece is as small as a phone makes it.
  const phone = () => kit.size() < 0.5
  // Sizes a scene to the room under its piece's word. It is drawn in ems: ten for the whole height, `tall` for what
  // is in it and `wide` across.
  function stand(p, wide, tall) {
    const { shape, fit } = p
    const room = Math.max(90, Math.round(shape.h * (1 - TITLE * 0.8 - CLEAR) - NOTE))
    p.most = shape.h * TITLE
    if (Math.abs(room - p.room) > 1) {
      p.room = room
      kit.wake()
    }
    const y = shape.t + fit.y + fit.h / 2 + 52 + room / 2, pad = phone() ? 11 : 22
    // The piece narrows towards its foot, so the taller a scene is the less width it has: the biggest that fits both is
    // found by halving.
    const most = (room - 20) / 10, fits = (em) => Crate.across(shape, y, em * tall, pad) >= em * wide
    let em = most, low = 4, high = most
    if (!fits(most)) {
      for (let i = 0; i < 12; i++) fits((low + high) / 2) ? (low = (low + high) / 2) : (high = (low + high) / 2)
      em = low
    }
    p.demo.style.setProperty('--em', `${Math.max(4, em).toFixed(2)}px`)
  }

  // A demonstration on a real thing: its `html`, how many ems `wide` and `tall` it is, and `on`, the part its juice plays on.
  // What it has to remember while it is open is kept in `p.bar`.
  const scene = ({ wide, tall = 10, html, thing, dress, undress, fitted, ...rest }: Demonstration): Demonstration => ({
    room: 200,
    // Pressing the thing presses the piece it is on, unless the thing has parts of its own to press.
    html: `<div class="scene" style="--wide:${wide}">${html}</div>`,
    on: (p) => p.bar.thing,
    dress(p) {
      p.demo.classList.toggle('through', !rest.parts)
      p.bar = { thing: thing && $(thing, p.demo) }
      dress?.(p, p.bar)
    },
    undress(p) {
      undress?.(p, p.bar)
      p.bar.stops?.forEach((stop) => stop())
      p.bar = null
    },
    fitted(p) {
      stand(p, wide, tall)
      fitted?.(p, p.bar)
    },
    ...rest,
  })
  // Keeps a way to stop something with the scene, for when it closes.
  const until = (p, stop) => (p.bar.stops ??= []).push(stop)
  // Swells a thing and lets it go, for the hand that touched it.
  const swell = (el, amount = 0.14) => J.play(`pop(${amount})`, el)

  /* ---------- The basket and its total ---------- */

  // A basket and how many are in it.
  const basket = (count) => `<div class="holds">${Art.basket}<b class="count">${count}</b></div>`
  // One more in the basket.
  const more = (p) => ($('.count', p.demo).textContent = p.bar.held = (p.bar.held ?? +$('.count', p.demo).textContent) + 1)

  const pop = scene({
    wide: 12,
    html: basket(2),
    thing: '.count',
    note: 'Press it to add one',
    play(p, line) {
      more(p)
      return Replay.play(line, p.bar.thing)
    },
  })

  // How long the fruit takes to fall into the basket, ms.
  const FALL = 210
  const punch = scene({
    wide: 12,
    html: basket(2),
    thing: '.basket',
    note: 'Press it to drop one in',
    // The knock is the fruit landing.
    play(p, line) {
      const fruit = document.createElement('i')
      fruit.className = 'falling'
      fruit.innerHTML = Art.slice([LIME, MANGO, RUBY][(p.bar.next = ((p.bar.next ?? -1) + 1) % 3)])
      const fruits = $('.fruits', p.demo)
      fruits.after(fruit)
      const high = fruits.offsetHeight * 1.5, drop = J.move(fruit)
      drop.set({ y: -high })
      drop.to({ y: fruits.offsetHeight * 0.5 }, { spring: { response: FALL * 1.6, bounce: 0 } })
      // Each one lands, however fast they are dropped in, unless the piece has closed by then.
      const { bar } = p
      after(FALL, () => {
        if (p.bar != bar) return
        more(p)
        keep(p, Replay.play(line, bar.thing))
      })
      after(FALL * 4, () => (drop.stop(), fruit.remove()))
    },
  })

  // A figure that goes on to the next at each press, from whatever it shows then. `following` gives the one after.
  const counting = (name, following, rest) => ({
    next(p, line) {
      const { bar } = p, to = String(read(line).find((j) => j.type == name)?.to)
      // One that has not been played yet, such as the visitor's own, is played as it is.
      if (to != bar.played && to != bar.thing.textContent) return line
      return kit.reline(line.replace(to, () => following(p, to)))
    },
    ...rest,
  })
  const SCORES = ['0', '55', '12', '99']
  // What each drink in the basket costs, over and over. They are chosen so most of the digits turn at every press.
  const PRICES = [12.5, 8.95, 11.45, 9.35]
  // What so many drinks come to.
  const totalOf = (count) => {
    let sum = 0
    for (let i = 0; i < count; i++) sum += PRICES[i % PRICES.length]
    return `$${sum.toFixed(2)}`
  }
  // Keeps the number a line ends at, for the next play to start from.
  const ends = (p, line) => (p.bar.played = String(read(line).find((j) => j.type == p.def.name)?.to))

  const roll = scene({
    // Room for a total in the hundreds.
    wide: 24.5,
    html: `${basket(1)}<div class="bill"><small>Total</small><b class="sum">${totalOf(1)}</b></div>`,
    thing: '.sum',
    note: 'Press it to add one',
    ...counting('roll', (p) => totalOf(+$('.count', p.demo).textContent + 1), {
      play(p, line) {
        const { bar } = p
        ends(p, line)
        more(p)
        // A roll still running is hurried home, and the library then rolls on once to the newest total.
        bar.thing.getAnimations({ subtree: true }).forEach(Replay.hurry)
        keep(p, J.play(line, bar.thing)).holds = true
      },
    }),
  })

  const countUp = scene({
    wide: 21,
    html: `<div class="bill board"><small>Litres squeezed today</small><b class="sum">${SCORES[0]}</b><small class="old">None yet</small></div>`,
    thing: '.sum',
    note: 'Press it for the next number',
    ...counting('countUp', (p, to) => SCORES[(SCORES.indexOf(to) + 1) % SCORES.length], {
      play(p, line) {
        const { bar } = p, old = bar.thing.textContent
        // Stopped part way it keeps the number it shows, and the next count goes on from there.
        p.run?.stop()
        ends(p, line)
        $('.old', p.demo).textContent = `It was ${old}`
        keep(p, J.play(line, bar.thing)).holds = true
      },
    }),
  })

  // Where a new "+1" may start, in steps to the side of its own place, in the order they are tried. A step is this many
  // of its ems, as are the width and height one takes up.
  const SLOTS = [0, -1, 1, -2, 2, -3, -4, -5], STEP = 1.25, WIDE = 1.15, TALL = 0.75
  // How much faster one goes home once its place is needed.
  const OUT_OF_THE_WAY = 5
  // Finds room for the next "+1" beside the ones still close, and with none left hurries off the ones in the clearest
  // place. A pointer's place is also kept low enough for the rise to stop short of the note.
  function room(p, from, line, event) {
    const em = parseFloat(getComputedStyle(from).fontSize), box = p.demo.getBoundingClientRect(), piece = p.skin.getBoundingClientRect()
    const { at, rise } = { ...p.values, ...read(line).find((j) => j.type == 'floatText') }
    const pointed = at == 'pointer' && !!event?.detail, own = from.getBoundingClientRect()
    const x = pointed ? event.clientX : own.x
    const y = pointed ? Math.min(box.bottom, Math.max(event.clientY, box.top + +rise + em / 2)) : own.y
    const taken = [...document.querySelectorAll('.juice-float')].map((el) => ({ el, r: el.getBoundingClientRect() }))
    const low = piece.left + piece.width * 0.08, high = piece.right - piece.width * 0.08
    // How near one is to a place, where less than 1 is touching.
    const near = ({ r }, sx) => Math.max(Math.abs(r.x + r.width / 2 - sx) / (WIDE * em), Math.abs(r.y + r.height / 2 - y) / (TALL * em))
    const spots = SLOTS.map((slot) => x + slot * STEP * em).filter((sx, i) => !i || (sx >= low && sx <= high)).map((sx) => {
      sx = Math.min(high, Math.max(low, sx))
      return { x: sx, gap: Math.min(...taken.map((t) => near(t, sx))) }
    })
    const spot = spots.find((s) => s.gap >= 1) ?? spots.reduce((a, b) => (b.gap > a.gap ? b : a))
    for (const t of taken) if (near(t, spot.x) < 1) t.el.getAnimations({ subtree: true }).forEach((run) => (run.playbackRate = OUT_OF_THE_WAY))
    // The count may be part way through its swell, which scales any shift made inside it.
    const grown = from.parentElement.getBoundingClientRect().width / from.parentElement.offsetWidth
    if (!pointed) from.style.translate = `${(spot.x - x) / grown}px`
    return pointed ? { type: 'pointerdown', clientX: spot.x, clientY: y } : event
  }

  const floatText = scene({
    wide: 12,
    html: basket(2),
    note: 'Press it to add one',
    stacks: true,
    // From the pointer when the line asks for it, otherwise from the number it adds to.
    play(p, line, event) {
      more(p)
      swell($('.count', p.demo))
      const from = $('.count', p.demo).appendChild(Object.assign(document.createElement('i'), { className: 'from' }))
      const run = J.play(line, from, { event: room(p, from, line, event) })
      run.finished.then(() => from.remove())
      return run
    },
  })

  /* ---------- The order and its rows ---------- */

  const DRINKS: Fruit[] = [['Mango lassi', MANGO], ['Lime fizz', LIME], ['Ruby crush', RUBY], ['Coconut cooler', ['#6A3B3A', '#FFECBE']]]
  // What is in one row of the order.
  const row = ([name, fruit], i) => `<i>${Art.slice(fruit)}</i><b>${name}</b><small>x${(i % 2) + 1}</small>`
  // The row itself.
  const rowOf = (drink, i) => Object.assign(document.createElement('li'), { innerHTML: row(drink, i) })

  // The row that comes in or changes place travels over the rest.
  const over = (list, row) => [row, ...list.children].forEach((li) => (li.style.zIndex = li == row ? 1 : ''))

  const travel = scene({
    wide: 17,
    html: `<ul class="rows">${DRINKS.slice(0, 3).map((d, i) => `<li>${row(d, i)}</li>`).join('')}</ul>`,
    thing: '.rows',
    note: 'Press it to add a drink',
    wear: (p, values) => J.attach(p.bar.thing, 'travel', values),
    // One change to the order at each press: a drink added, one moved up and one taken off.
    act(p) {
      const { bar } = p, list = bar.thing, step = (bar.step = ((bar.step ?? -1) + 1) % 3)
      if (step == 0) {
        const fresh = rowOf(bar.spare ?? DRINKS[3], 1)
        over(list, fresh)
        list.prepend(fresh)
        say(p, 'One came in. Press again')
      } else if (step == 1) {
        over(list, list.lastElementChild)
        list.prepend(list.lastElementChild)
        say(p, 'The last went to the top')
      } else {
        const gone = list.children[1], name = $('b', gone).textContent
        bar.spare = DRINKS.find(([drink]) => drink == name)
        gone.remove()
        say(p, 'One came off')
      }
    },
  })

  const reorder = scene({
    wide: 17,
    parts: true,
    html: `<ul class="rows held">${DRINKS.map((d, i) => `<li tabindex="0">${row(d, i)}</li>`).join('')}</ul>`,
    thing: '.rows',
    tries: MOUSE ? 'drag a drink' : 'hold a drink, then drag it',
    dress(p, bar) {
      bar.order = [...bar.thing.children]
      // Let go of, a row stays over the rest until it has landed.
      bar.thing.addEventListener('juice:reorderstart', (e) => over(bar.thing, e.target))
      bar.thing.classList.toggle('across', p.values.axis == 'x')
    },
    wear: (p, values) => J.attach(p.bar.thing, 'reorder', values),
    // Pressed anywhere else on the piece, the order goes back as it was.
    press(p) {
      const { thing, order } = p.bar
      if (order.every((li, i) => thing.children[i] == li)) return
      thing.append(...order)
      say(p, 'Back in order')
    },
    // The rows turn to run the other way, and each goes there from where it was.
    change(p) {
      const { thing, order } = p.bar, across = p.values.axis == 'x'
      if (thing.classList.contains('across') == across) return
      const box = (li) => li.getBoundingClientRect(), before = order.map(box)
      thing.classList.toggle('across', across)
      order.forEach((li, i) => {
        const now = box(li), move = J.move(li, { response: 480, bounce: 0.25 })
        move.set({ x: before[i].left + before[i].width / 2 - now.left - now.width / 2, y: before[i].top + before[i].height / 2 - now.top - now.height / 2 })
        move.to({ x: 0, y: 0 })
      })
    },
  })

  // The sign on the door, which turns over with its class.
  const toggleClass = scene({
    wide: 15,
    html: '<div class="door"><svg class="cord" viewBox="0 0 100 30"><path d="M12 30L50 4L88 30" fill="none" stroke="#2B0F2A" stroke-width="3" stroke-linejoin="round"/></svg><div class="sign"><b>Closed</b><b>Open</b></div></div>',
    thing: '.sign',
    cuts: true,
    dress: (p) => (p.note = 'class="sign"'),
    play(p, line) {
      const run = J.play(line, p.bar.thing), tell = () => say(p, `class="${p.bar.thing.className}"`)
      tell()
      // One with a duration comes off by itself.
      run.finished.then(tell)
      return run
    },
  })

  /* ---------- The counter ---------- */

  // How long a refusal stays up, ms.
  const REFUSED = 1700
  // Turns the order down, and says why.
  const refuse = (p, text) => {
    const { bar } = p
    bar.off?.()
    p.demo.firstChild.classList.add('refused')
    say(p, text)
    const until = (bar.off = J.clock.add((dt) => {
      if ((bar.left -= dt) > 0) return
      until()
      if (kit.isOpen(p)) p.demo.firstChild.classList.remove('refused')
    }))
    bar.left = REFUSED
  }

  const shake = scene({
    wide: 18,
    html: '<div class="entry"><small>Voucher code</small><b>MANG0</b></div>',
    thing: '.entry',
    note: 'Press it to try a wrong code',
    play(p, line) {
      refuse(p, 'No such voucher')
      return Replay.play(line, p.bar.thing)
    },
  })

  const wiggle = scene({
    wide: 17,
    html: `<div class="fruit-card">${Art.slice(['#C93A14', '#F28CA0'])}<b>Dragonfruit</b><span class="tag">Sold out</span></div>`,
    thing: '.tag',
    note: 'Press it to ask for one',
    play(p, line) {
      refuse(p, 'None left today')
      return Replay.play(line, p.bar.thing)
    },
  })

  // The levels a press anywhere but on the bar goes round.
  const LEVELS = [0.84, 0.3, 0.62]
  const smooth = scene({
    wide: 21,
    parts: true,
    html: '<div class="blending"><small>Blending</small><div class="track"><progress max="1" value="0.2" data-value="0.2" aria-label="Blending"></progress><i class="to"></i></div></div>',
    thing: 'progress',
    tries: 'press along the bar',
    dress(p, bar) {
      bar.track = $('.track', p.demo)
      // The mark goes to each new value at once, and the bar glides there after it.
      bar.set = (value) => {
        bar.thing.dataset.value = value.toFixed(2)
        bar.track.style.setProperty('--at', bar.thing.dataset.value)
      }
      bar.set(0.2)
      bar.track.addEventListener('pointerdown', (e) => {
        const { left, width } = bar.track.getBoundingClientRect()
        bar.set(Math.min(1, Math.max(0, (e.clientX - left) / width)))
      })
    },
    wear(p, values) {
      const off = J.attach(p.bar.thing, 'smooth', values), { thing } = p.bar
      const told = J.clock.add(() => {
        const moving = Math.abs(thing.value - thing.dataset.value) > 0.005
        if (moving) say(p, `value: ${thing.value.toFixed(2)}`)
        else if (p.standing) say(p, p.standing)
      }, 'write')
      return () => (off(), told())
    },
    press: (p) => p.bar.set(LEVELS[(p.bar.at = ((p.bar.at ?? -1) + 1) % LEVELS.length)]),
  })

  // How long it is held for, and how long the basket stays empty, ms.
  const HOLDING = 1100, EMPTY = 1500
  const hold = scene({
    wide: 21,
    parts: true,
    html: `${basket(3)}<button class="hold-it"><i></i><span>Hold to empty it</span></button>`,
    thing: '.hold-it',
    tries: 'hold the button down',
    dress(p, bar) {
      const fruits = $('.fruits', p.demo), count = $('.count', p.demo)
      bar.thing.setAttribute('juice-hold-duration', HOLDING)
      until(p, wearing('juice-hold', [bar.thing]))
      bar.thing.addEventListener('pointerdown', () => say(p, 'Keep holding'))
      bar.thing.addEventListener('juice:holdcancel', () => say(p, 'Let go too soon, and it drains'))
      bar.thing.addEventListener('juice:hold', () => {
        say(p, 'Held long enough, so it is emptied')
        const lift = J.move(fruits, { response: 300, bounce: 0 })
        lift.to({ y: fruits.offsetHeight * 0.9 })
        count.textContent = 0
        after(EMPTY, () => {
          lift.to({ y: 0 }, { spring: { response: 460, bounce: 0.4 } })
          count.textContent = 3
        })
      })
    },
    wear: () => null,
  })

  // How many places round the button the dots leave from.
  const PLACES = 24
  const burst = scene({
    wide: 9,
    html: `<div class="like">${Art.slice(LIME)}</div>`,
    thing: '.like',
    note: 'Press it to like it',
    stacks: true,
    play(p, line) {
      const { thing } = p.bar, r = thing.offsetWidth / 2
      say(p, `${(p.bar.likes = (p.bar.likes ?? 128) + 1)} likes`)
      swell(thing)
      const places = Array.from({ length: PLACES }, (_, i) => {
        const angle = (i * 360) / PLACES - 180, a = (angle * Math.PI) / 180
        return { parent: thing, className: 'red', angle, x: r + Math.cos(a) * r * 0.9, y: r + Math.sin(a) * r * 0.9 }
      })
      return thrown(p, line, places, 30)
    },
  })

  const glow = scene({ wide: 18.5, dark: true, html: '<div class="big-button">Squeeze</div>', thing: '.big-button' })
  const scale = scene({ wide: 21, html: `<div class="big-button strong">${Art.slice(LIME)}Add to order</div>`, thing: '.big-button' })

  const NUMBER = 41
  const call = scene({
    wide: 28,
    html: `<pre class="code-card">const fn = () => {\n  sign.textContent = ++number\n  play('pop', sign)\n}</pre><div class="bill now"><small>Now serving</small><b class="sum">${NUMBER}</b></div>`,
    thing: '.sum',
    note: 'Press it to call the next number',
    // The function on show is the one that is called.
    play: (p) => J.play([{ type: 'call', fn: () => {
      const { bar } = p
      bar.thing.textContent = bar.number = (bar.number ?? NUMBER) + 1
      swell(bar.thing, 0.3)
    } }], p.bar.thing),
  })

  const event = scene({
    wide: 27.5,
    html: `<div class="hears" juice-on-splash="wiggle(16, cycles:3, duration:800, target:within:.bell)"><div class="big-button strong">Order up</div><div class="hearing">${Art.bell}<small>juice-on-splash="wiggle"</small></div></div>`,
    thing: '.big-button',
    note: 'Press it and the bell hears it',
    play(p, line) {
      swell(p.bar.thing, 0.08)
      return J.play(line, p.bar.thing)
    },
  })

  const setVar = scene({
    wide: 13,
    html: `<div class="fills">${Art.glass()}<div class="marks"><small>1</small><small>0</small></div></div>`,
    thing: '.glass',
    cuts: true,
    // The note is the property's own value, whoever sets it.
    dress(p, bar) {
      until(p, J.clock.add(() => say(p, `--fill: ${bar.thing.style.getPropertyValue('--fill') || 0}`), 'write'))
      p.note = '--fill: 0'
    },
    play: (p, line) => J.play(line, p.bar.thing),
  })

  /* ---------- Cards ---------- */

  // A picture of a drink with its name under it.
  const picture = (name, fruit) => `<div class="picture">${Art.glass(fruit)}<b>${name}</b></div>`

  const lift = scene({
    wide: 23,
    parts: true,
    html: `<div class="shelf">${DRINKS.slice(0, 3).map(([name, fruit]) => `<div class="picture">${Art.slice(fruit)}<b>${name}</b></div>`).join('')}</div>`,
    note: MOUSE ? 'Rest on a drink and it stays up' : 'Press a drink',
    // Each has the line itself, so the mouse holds it up for as long as it rests there.
    dress(p, bar) {
      bar.cards = [...p.demo.querySelectorAll('.picture')]
      bar.cards.forEach((card) => card.addEventListener('click', () => {
        bar.last = bar.cards.indexOf(card)
        if (!MOUSE) Replay.play(kit.line(), card)
      }))
      if (MOUSE) until(p, wearing('juice-hover', bar.cards))
    },
    // Pressed anywhere else, each goes up in its turn.
    play(p, line) {
      const { bar } = p
      return Replay.play(line, bar.cards[(bar.last = ((bar.last ?? -1) + 1) % bar.cards.length)])
    },
  })

  const fade = scene({ wide: 12, html: picture('Mango lassi', MANGO), thing: '.picture' })

  // How far through the blur's clearing the card must be gone, before the rows behind it can be read, and the longest
  // it takes to leave, ms.
  const READABLE = 0.55, LEAVING = 180
  const blur = scene({
    wide: 18,
    html: `<ul class="rows">${DRINKS.map((d, i) => `<li>${row(d, i)}</li>`).join('')}</ul><div class="over-it"><b>Order sent</b><small>Two minutes</small></div>`,
    thing: '.rows',
    note: 'Press it to send the order',
    play(p, line) {
      const { bar } = p, box = $('.over-it', p.demo)
      bar.box ??= J.move(box, { response: 320, bounce: 0.35 })
      // One still up grows again from the size it has.
      if (!box.classList.contains('up')) bar.box.set({ scale: 0.7 })
      box.classList.add('up')
      bar.box.to({ scale: 1 }, { spring: { response: 320, bounce: 0.35 } })
      bar.shown = (bar.shown ?? 0) + 1
      const mine = bar.shown
      const { attack, duration } = { ...p.values, ...read(line).find((j) => j.type == 'blur') }
      const gone = +attack + Math.max(0, duration - attack) * READABLE, leaving = Math.min(LEAVING, gone / 2)
      after(gone - leaving, () => mine == bar.shown && bar.box.to({ scale: 0 }, { spring: { response: leaving, bounce: 0 } }))
      after(gone, () => mine == bar.shown && box.classList.remove('up'))
      return Replay.play(line, bar.thing)
    },
  })

  // The picture opens over a card that says what is coming, and shuts before it opens again.
  const reveal = {
    ...was.reveal,
    ...scene({
      wide: 13,
      html: `<div class="special"><b>Today\u2019s special</b>${picture('Ruby crush', RUBY)}</div>`,
      thing: '.picture',
      note: 'Press it to shut it and open it again',
      undress: (p) => was.reveal.undress(p),
    }),
  }

  const rotate = scene({ wide: 10, html: Art.glass(LIME), thing: '.glass', note: 'Press it to tip the glass' })
  const tint = scene({
    wide: 22.5,
    html: `<div class="notice">${Art.slice(RUBY)}<div><b>Order 42 is ready</b><small>Ruby crush, no ice</small></div></div>`,
    thing: '.notice',
  })
  tint.colours = ['#C9D96B', '#FF9E2C', '#C93A14', '#2B0F2A']

  // Ten letters at most: the sign is as wide as the widest ten the scramble can put there.
  const MENU = ['Mango lassi', 'Lime fizz', 'Ruby crush', 'Melon mint']
  const scramble = scene({
    wide: 23,
    html: `<div class="chalk"><small>Today\u2019s special</small><b>${MENU[0]}</b></div>`,
    thing: '.chalk b',
    note: 'Press it for the next special',
    cuts: true,
    ends: true,
    // The new name is under the noise from its first frame, so the change does not show.
    play(p, line) {
      const { bar } = p
      bar.thing.textContent = MENU[(bar.at = ((bar.at ?? 0) + 1) % MENU.length)]
      return J.play(line, bar.thing)
    },
  })

  /* ---------- Side by side ---------- */

  // How long one hop takes, ms. The page's own animation is set to the same.
  const HOP = 760
  // How high the fruit goes, as the page's own animation has it, em.
  const HIGH = 3.2
  // Two fruits hopping in step: one moved by Juice JS, which these juices hold or slow, and one by the page's CSS.
  function hop(p) {
    const { bar } = p, own = bar.thing, other = $('.css', p.demo)
    bar.em = parseFloat(p.demo.style.getPropertyValue('--em'))
    if (!bar.hop) until(p, () => bar.hop.stop())
    bar.hop?.stop()
    const half = { duration: HOP, attack: HOP / 2, ease: 'ease-in', repeat: Infinity }
    bar.hop = J.play([STILL ? { type: 'fade', to: 0.35, ...half } : { type: 'shift', x: 0, y: -HIGH * bar.em, ...half }], own)
    other.classList.remove('go')
    void other.offsetWidth
    other.classList.add('go')
    // The two start on the same frame, whichever the browser got ready first.
    cue(0, () => {
      for (const el of [own, other]) el.getAnimations().forEach((a) => (a.startTime = document.timeline.currentTime))
    })
  }
  // Two things crossing side by side, one of them with the juice on it.
  const lanes = (note) => scene({
    wide: 19.5,
    html: `<div class="lanes"><div><span class="hop">${Art.slice(LIME)}</span><small>Juice JS</small></div><div><span class="hop css">${Art.slice(RUBY)}</span><small>CSS</small></div></div>`,
    thing: '.hop',
    note: STILL ? 'Less motion is on, so they fade' : note,
    // Begun together, so they are in step until one is held. Begun again if the scene changes size.
    fitted(p, bar) {
      if (bar.em && Math.abs(parseFloat(p.demo.style.getPropertyValue('--em')) / bar.em - 1) > 0.05) hop(p)
    },
    ready: (p) => hop(p),
    // It holds or slows everything of Juice JS's, so what it is played on makes no difference.
    play: (p, line) => J.play(line, p.el),
  })
  const freeze = lanes('Press it: only one stops')
  const timeScale = lanes('Press it: only one slows down')

  // The rings a noise makes start from the speaker.
  const noise = (p, line) => {
    const { bar } = p, cone = kit.placeIn(bar.cone), { l, t } = p.shape
    J.config({ sound: true })
    // They reach no higher than the top of the scene, which keeps them clear of the word and the note.
    const y = cone.y + cone.h / 2
    rings(p, { x: cone.x + cone.w / 2 - l, y: y - t }, y - kit.placeIn(p.demo).y)
    Replay.play('pop(0.3) shake(amp:3, axis:both, duration:260)', bar.cone)
    return J.play(line, p.el)
  }
  const sound = scene({
    wide: 10,
    html: Art.speaker,
    thing: '.speaker',
    note: 'Press it with the sound up',
    dress(p, bar) {
      bar.cone = $('.cone', p.demo)
      J.preload('plop')
    },
    play: noise,
    undress: () => J.config({ sound: false }),
  })
  const blip = scene({
    wide: 23,
    html: `${Art.speaker}<svg class="scope" viewBox="-6 -4 312 108"><path class="faint"/><path class="line"/></svg>`,
    thing: '.speaker',
    note: 'Press it with the sound up',
    dress(p, bar) {
      bar.cone = $('.cone', p.demo)
      bar.waves = [...p.demo.querySelectorAll('.scope path')]
      blip.change(p)
    },
    // The wave on show is the tone the settings make.
    change: (p) => p.bar?.waves?.forEach((path) => path.setAttribute('d', Art.wave(p.values))),
    play(p, line) {
      J.play('draw(duration:420, ease:linear)', p.bar.waves[1])
      return noise(p, line)
    },
    undress: () => J.config({ sound: false }),
  })

  // What a phone said when it was asked to buzz, in the words of the note.
  const NONE = 'This browser cannot buzz', ASKED = 'It buzzed, if your phone lets it'
  // A phone's browser stops a page that is shown inside another one from buzzing it.
  const BLOCKED = self == top ? 'Your browser said no to that' : 'Blocked inside another page'
  const vibrate = scene({
    wide: 14,
    html: `<div class="buzzer">${Art.phone}</div>`,
    thing: '.handset',
    note: STILL ? 'Less motion is on, so nothing buzzes' : 'Press it and an Android phone buzzes',
    play(p, line) {
      const { bar } = p, ms = +p.values.pattern, buzzer = $('.buzzer', p.demo)
      buzzer.classList.add('buzzing')
      cue(ms, () => buzzer.classList.remove('buzzing'))
      if (ms) Replay.play(`shake(amp:14, rot:5, axis:both, freq:45, duration:${ms + 60})`, bar.thing)
      // The browser answers yes or no, which the juice has no use for and the visitor does.
      const ask = navigator.vibrate
      let answer
      if (ask) navigator.vibrate = (pattern) => (answer = ask.call(navigator, pattern))
      const run = J.play(line, p.el)
      if (ask) delete navigator.vibrate
      if (!MOUSE && !STILL) say(p, !ask ? NONE : answer === false ? BLOCKED : ASKED)
      return run
    },
  })

  /* ---------- The whole page ---------- */

  const screenFlash = scene({
    wide: 22,
    html: `<div class="notice">${Art.slice(LIME)}<div><b>Paying</b><small>Order 42, $12.50</small></div></div>`,
    note: 'Press it: the whole page flashes',
    play(p, line) {
      const { bar } = p, said = $('.notice b', p.demo)
      said.textContent = (bar.paid = !bar.paid) ? 'Paid. On its way' : 'Paying'
      return Replay.play(line, p.el)
    },
  })
  const vignette = scene({
    wide: 13,
    html: picture('Open late', RUBY),
    note: 'Press it: the edges go dark',
    play: (p, line) => Replay.play(line, p.el),
  })

  /* ---------- The ones that answer a hand ---------- */

  const magnetic = scene({
    wide: 23,
    parts: true,
    html: `<div class="pulls">${[LIME, MANGO, RUBY].map((fruit) => `<span>${Art.slice(fruit)}</span>`).join('')}</div>`,
    tries: 'come at them from any side',
    mouse: true,
    wear(p, values) {
      const offs = [...p.demo.querySelectorAll('.pulls span')].map((el) => J.attach(el, 'magnetic', values))
      return () => offs.forEach((off) => off())
    },
  })
  if (STILL) Object.assign(magnetic, { mute: true })

  const open = scene({
    wide: 21,
    parts: true,
    html: `<div class="answers"><button class="ask" aria-expanded="false"><b>What is in a mango lassi?</b><i></i></button><div class="panel" juice-open="false"><p>${Art.slice(MANGO)}<span>Mango, yoghurt and milk.<br>A pinch of cardamom.</span></p></div></div>`,
    note: 'Press it to open the answer',
    dress(p, bar) {
      bar.panel = $('.panel', p.demo)
      bar.ask = $('.ask', p.demo)
      bar.ask.addEventListener('click', () => open.press(p))
      kit.reline('false')
    },
    // Pressed part way, it turns round at the speed it had.
    press(p) {
      const { panel, ask } = p.bar, on = panel.getAttribute('juice-open') == 'false'
      panel.setAttribute('juice-open', on)
      ask.setAttribute('aria-expanded', on)
      kit.reline(String(on))
      say(p, on ? 'Press it to shut it' : 'Press it to open the answer')
    },
    wear: () => null,
  })

  /* ---------- What each starts with ---------- */

  // The amounts that suit a thing on a piece, where the piece itself needs louder ones. `px` shrinks with a phone.
  const loud = (px) => ({
    pop: { set: { amount: 0.3 } },
    punch: { set: { y: px(46), attack: 60 } },
    roll: { fixed: [`'${totalOf(2)}'`, 'stagger:120'] },
    countUp: { set: { duration: 1500 }, fixed: [SCORES[1]] },
    floatText: { set: { rise: px(150), duration: 1300, at: 'center' }, fixed: ["'+1'"] },
    toggleClass: { fixed: ['is-open'] },
    setVar: { fixed: ['fill', '1', 'duration:1900'] },
    freeze: { set: { duration: 1400 } },
    timeScale: { set: { rate: 0.15, duration: 3200 } },
    shake: { set: { amp: px(34), cycles: 4, duration: 560 } },
    wiggle: { set: { angle: 16, cycles: 4, duration: 1100 } },
    scale: { set: { amount: 0.24, attack: 180, duration: 620 } },
    rotate: { set: { angle: 40, attack: 320, duration: 1100 } },
    lift: { set: { y: px(-30), amount: 0.06, attack: 200, duration: 700 } },
    fade: { set: { to: 0.06, attack: 240, duration: 1000 } },
    tint: { set: { color: '#C9D96B', attack: 80, duration: 1300 } },
    blur: { set: { amount: px(16), attack: 160, duration: 1700 } },
    glow: { set: { size: px(52), color: '#FF9E2C', attack: 200, duration: 1300 } },
    reveal: { set: { from: 'center', duration: 900 } },
    scramble: { set: { duration: 1200 } },
    screenFlash: { set: { amount: 0.62, attack: 60, duration: 620 } },
    burst: { set: { count: 60, gravity: 500 }, fixed: [`speed:${px(320)}..${px(760)}`, `size:${px(14)}..${px(32)}`, 'life:700..1200', "colors:'#C93A14'"] },
    hold: { fixed: [`burst(36, speed:${px(260)}..${px(720)}, size:${px(12)}..${px(26)}, colors:'#FF9E2C,#C9D96B,#FFFAEC', at:center)`] },
    travel: { set: { stagger: 40 } },
    reorder: {},
    magnetic: { set: { strength: 0.36, radius: px(90), max: px(60) } },
  })

  return {
    loud,
    demos: {
      pop, punch, roll, countUp, floatText, travel, reorder, toggleClass, shake, wiggle, smooth, hold, burst, glow, scale, call, event, setVar, lift, fade, blur,
      reveal, rotate, tint, scramble, freeze, timeScale, sound, blip, vibrate, screenFlash, vignette, magnetic, open,
    },
  }
}
