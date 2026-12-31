// How each juice that stays on its element shows itself on its opened piece: the ones that answer a hand, and the ones
// that need a small scene of their own. demonstrations.ts holds the juices that play once and calls in here.
import * as Art from './art'
import * as Crate from './geometry'
import * as J from './juice'
import { MOUSE, STILL } from './page'
import * as Replay from './replay'
import type { Demonstration, Fruit, Kit } from './types'

// Makes the demonstrations that answer a hand, from what demonstrations.ts shares with them.
export function createHands(kit: Kit, { script, wait, after, cue, enter, leave, turnOver, wearing, of }) {
  // Changes the note under the word.
  const say = (p, text) => {
    if (p.note == text) return
    p.note = text
    kit.wake()
  }
  // Puts something on the piece itself, under its word and cut to its shape, until it closes.
  function put(p, className, html = '') {
    const el = p.skin.appendChild(Object.assign(document.createElement('i'), { className, innerHTML: html }))
    ;(p.parts ??= []).push(el)
    enter(el)
    return el
  }
  // Says what an element's own values are while there is something to say, and what to do the rest of the time.
  function report(p, read) {
    p.reports?.()
    p.reports = J.clock.add(() => say(p, read() ?? p.standing ?? p.note), 'write')
  }
  // What the visitor can do, in the words of a demonstration's `tries`.
  function invite({ tries, mouse, mute }) {
    if (mute) return 'Left off, as you asked for less motion'
    if (mouse && !MOUSE) return 'It needs a mouse'
    return tries[0].toUpperCase() + tries.slice(1)
  }

  /* ---------- The ones a mouse only has to come near ---------- */

  const near: Demonstration = {
    tries: 'move towards the word',
    mouse: true,
    room: 58,
    html: '<div class="closeness"><small>Far</small><i></i><small>Near</small></div>',
    // The word is what it is near to. The colour covers the whole piece, and a bar says how much of it there is.
    dress(p) {
      p.sense = put(p, 'sense')
      // The reach it opens with, which the word is sized and placed for.
      p.opens = +p.values.radius
    },
    wear: (p, values) => {
      const off = J.attach(p.sense, 'near', values)
      report(p, () => {
        const now = +p.sense.style.getPropertyValue('--juice-near') || 0
        p.demo?.style.setProperty('--now', String(now))
        return now ? `--juice-near: ${now.toFixed(2)}` : null
      })
      return off
    },
    fitted(p) {
      const { x, y, w, h } = p.fit
      Object.assign(p.sense.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` })
      p.sense.style.setProperty('--reach', `${p.values.radius}px`)
      p.sense.classList.toggle('cramped', !(near.spare(p, +p.values.radius) >= 1))
      near.settle(p)
    },
    // How many times over the word could grow and still have the outline of this reach whole inside the piece.
    spare(p, reach, down = 0) {
      const { shape, fit: { x, y, w, h } } = p, cx = shape.l + x, cy = shape.t + y + down
      return Math.min(...shape.lines.map(({ a, b, d }) => (d - OUTLINE_CLEAR - a * cx - b * cy - reach * Math.hypot(a, b)) / ((Math.abs(a) * w + Math.abs(b) * h) / 2)))
    },
    // Puts the word and what is under it in the middle of the piece, and keeps the word small enough for its outline.
    settle(p) {
      const { shape, fit } = p, under = Math.max(p.opens, UNDER_WORD)
      const down = shape.y - (under - p.opens) / 2 - (shape.t + fit.y), low = (near.low ?? 0) + down / shape.h
      const most = Math.floor(fit.size * near.spare(p, p.opens, down))
      p.gap = shape.w < NARROW ? NARROW_NOTE_UP : 0
      // The bar is placed from the middle of the piece, so it is moved down with the word.
      if (p.demo) p.demo.style.marginTop = `${(low * shape.h).toFixed(1)}px`
      if (Math.abs(down) < 1 && (p.most == most || !(most > LEAST_WORD))) return
      near.low = low
      if (most > LEAST_WORD) p.most = most
      kit.wake()
    },
  }

  // What the outline of a reach is kept clear of the piece's edge by, px.
  const OUTLINE_CLEAR = 8
  // How far under its word the note and the bar of `near` end, and how far its note moves up on a narrow piece, px.
  const UNDER_WORD = 92, NARROW_NOTE_UP = -6
  // The word is never made smaller than this to fit its outline, as a font size in px.
  const LEAST_WORD = 60

  const ARROW = '<svg viewBox="0 0 48 48"><path d="M6 24H40M26 9L41 24L26 39" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  const edge = {
    tries: 'go in and out by any side',
    mouse: true,
    // Where it came in is marked by an arrow, which the page's styles place by what the juice tells them.
    dress: (p) => put(p, 'came', ARROW),
    wear(p) {
      const off = J.attach(p.el, 'edge')
      report(p, () => {
        const into = p.el.getAttribute('data-juice-in')
        return into ? `data-juice-in="${into}"` : null
      })
      return off
    },
  }

  const tilt = {
    tries: 'move round it',
    mouse: true,
    // Its place shows underneath, so the side that lifts can be seen to.
    dress: (p) => kit.shade(p, true),
    undress: (p) => kit.shade(p, false),
  }

  // Droplets in a line: the first trails the mouse, and each of the rest trails the one before it.
  const TAIL = 7
  // How far above the word the middle of the first one waits, px, and how far left of the middle as a share of the piece.
  const WAITS_ABOVE = 96, WAITS_LEFT = 0.3
  const follow = {
    // The word sits low, so the line of them has clear room above it.
    low: 0.08,
    tries: 'move about',
    mouse: true,
    ready: (p) => MOUSE && !p.tail && follow.grow(p),
    // They wait near the word, so the line does not fly in from a corner.
    grow(p) {
      const { shape, fit } = p
      const x = shape.x - shape.w * WAITS_LEFT, y = shape.t + fit.y - fit.h / 2 - WAITS_ABOVE
      p.tail = Array.from({ length: TAIL }, (_, i) => {
        const el = Object.assign(document.createElement('span'), { className: `trail trail-${i}` })
        Object.assign(el.style, { left: `${x}px`, top: `${y}px` })
        return el
      })
      kit.crate.append(...p.tail)
      kit.wear(p)
    },
    wear(p, values) {
      if (!p.tail) return null
      const offs = p.tail.map((el, i) => J.attach(el, 'follow', i ? { ...values, target: `.trail-${i - 1}` } : values))
      return () => offs.reverse().forEach((off) => off())
    },
    undress(p) {
      p.tail?.forEach(leave)
      p.tail = null
    },
  }

  /* ---------- The ones a hand presses ---------- */

  const press = {
    tries: 'press it, or hold it down',
    // The visitor's own press is the demonstration, and the line says how it sinks.
    press() {},
    wear: (p) => wearing('juice-press', [p.el]),
  }

  /* ---------- Scenes ---------- */

  // How thick the gold edge of a card and its page looks, px.
  const EDGE_WIDTH = 3
  const FRUIT: Fruit[] = [['Lime', Art.LIME], ['Orange', Art.MANGO], ['Ruby', Art.RUBY]]
  const become = {
    tries: 'press a card',
    room: 200,
    html: FRUIT.map(([name, colours], i) => {
      const id = name.toLowerCase(), fruit = `<i juice-become="${id}-fruit">${Art.slice(colours)}</i>`, title = `<b juice-become="${id}-name">${name}</b>`
      return `<button class="card" style="grid-column:${i + 1}" juice-become="${id}">${fruit}${title}</button>
        <button class="page" juice-become="${id}" hidden>${fruit}<span>${title}<small juice-become="${id}-more">The card and the page\nshare one name</small></span></button>`
    }).join(''),
    dress(p) {
      p.cards = [...p.demo.querySelectorAll('.card')]
      p.pages = [...p.demo.querySelectorAll('.page')]
      p.grown = null
      p.top = 0
      p.edges = new MutationObserver((changes) => changes.forEach(({ target }) => become.edge(target)))
      for (const el of [...p.cards, ...p.pages]) p.edges.observe(el, { attributeFilter: ['style'] })
      p.cards.forEach((card, i) => card.addEventListener('click', () => become.grow(p, i)))
      p.pages.forEach((page) => page.addEventListener('click', () => become.grow(p, null)))
    },
    // As big as the lower half of the piece has room for, whatever shape it has been squeezed into.
    fitted(p) {
      const { shape, fit } = p, room = Math.round(shape.h * (kit.size() < 0.5 ? 0.4 : 0.46))
      if (room != p.room) {
        p.room = room
        kit.wake()
      }
      const tall = room - 16, y = shape.t + fit.y + fit.h / 2 + 52 + room / 2
      p.demo.style.setProperty('--tall', `${tall}px`)
      p.demo.style.setProperty('--wide', `${Math.min(tall * 2.9, Crate.across(shape, y, tall, 14)).toFixed(1)}px`)
    },
    // Opens one card's page, or with none shuts the one that is open.
    grow(p, i) {
      const was = p.grown, keys = p.demo.contains(document.activeElement)
      if (was != null) {
        p.pages[was].hidden = true
        p.cards[was].hidden = false
      }
      if (i != null) {
        p.pages[i].hidden = false
        p.cards[i].hidden = true
        // What only the page says comes in once the name is out of its way.
        J.play('fade(0, mode:from, duration:220, delay:170)', p.pages[i].querySelector('small'))
        kit.reline(FRUIT[i][0].toLowerCase())
      }
      p.grown = i
      // Whichever has just set off, growing or shrinking, stays above all that set off before it.
      if (was != null) p.cards[was].style.zIndex = ++p.top
      if (i != null) p.pages[i].style.zIndex = ++p.top
      if (keys) (i == null ? p.cards[was] : p.pages[i]).focus({ preventScroll: true })
      say(p, i == null ? 'Press a card' : 'Press the page, and it goes back')
    },
    // It grows by being scaled, so its edge is drawn thinner or thicker by as much to look the same all the way.
    edge(el) {
      const [across = 1, down = across] = el.style.scale.split(' ').filter(Boolean).map(Number)
      for (const [name, scale] of [['--edge-x', across], ['--edge-y', down]]) {
        const width = `${(EDGE_WIDTH / scale).toFixed(2)}px`
        if (el.style.getPropertyValue(name) != width) el.style.setProperty(name, width)
      }
    },
    // Pressed anywhere else, it shuts, or opens the next.
    press(p) {
      if (p.grown == null) p.next = ((p.next ?? -1) + 1) % FRUIT.length
      become.grow(p, p.grown == null ? p.next : null)
    },
    wear: () => null,
    undress(p) {
      p.edges.disconnect()
      p.cards = p.pages = p.next = p.edges = null
    },
  }

  const MENU = [['Juices', 'Orange', 'Carrot', 'Beetroot'], ['Smoothies', 'Mango', 'Berry', 'Banana'], ['Shakes', 'Malt', 'Vanilla', 'Cocoa']]
  const intent = {
    note: MOUSE ? 'Rest on one to open its list' : null,
    room: 250,
    small: 0.66,
    tries: 'rest on one to open its list',
    mouse: true,
    html: `<svg class="cut"><path/></svg><div class="menu">${MENU.map(([name], i) => `<span class="item" id="drinks-${i}">${name}</span>`).join('')}</div>${MENU.map(([, ...drinks], i) => `<div class="shelfful" id="drinks-list-${i}">${drinks.map((drink) => `<span>${drink}</span>`).join('')}</div>`).join('')}`,
    dress(p) {
      p.items = [...p.demo.querySelectorAll('.item')]
      p.lists = [...p.demo.querySelectorAll('.shelfful')]
      const cut = p.demo.querySelector('.cut path')
      let pointer = null
      const open = () => p.items.findIndex((item) => item.hasAttribute('data-juice-active'))
      // What to do next, going by which list is open and where the pointer is.
      const tell = () => {
        const i = open(), list = p.lists[i]?.getBoundingClientRect()
        if (!list || !pointer) return say(p, p.standing)
        const { clientX: x, clientY: y } = pointer, home = p.demo.getBoundingClientRect(), on = p.items[i].getBoundingClientRect()
        if (x >= on.left && x <= on.right && y >= on.top && y <= on.bottom) say(p, 'Now cut across to the list')
        else say(p, x < list.left && x > home.left && y > home.top - 30 && y < home.bottom + 30 ? 'Stay in the wedge and it stays open' : p.standing)
      }
      // The way to the open list from the pointer, where crossing the other items changes nothing.
      const aim = (e) => {
        pointer = e
        const i = open(), box = p.lists[i]?.getBoundingClientRect()
        const home = p.demo.getBoundingClientRect(), { clientX: x, clientY: y } = e
        const outside = box && x < box.left && x > home.left && y > home.top - 30 && y < home.bottom + 30
        tell()
        cut.setAttribute('d', outside ? `M${x - home.left} ${y - home.top}L${box.left - home.left + 6} ${box.top - home.top}V${box.bottom - home.top}Z` : '')
      }
      document.addEventListener('pointermove', aim)
      p.items.forEach((item, i) => {
        // A list opens and shuts after a rest, with the pointer maybe still, so the words follow it then too.
        item.addEventListener('juice:active', () => {
          p.lists[i].classList.add('here')
          tell()
        })
        item.addEventListener('juice:inactive', () => {
          p.lists[i].classList.remove('here')
          cut.setAttribute('d', '')
          tell()
        })
      })
      p.undo = [() => document.removeEventListener('pointermove', aim)]
    },
    wear(p, values) {
      const offs = p.items.map((item, i) => J.attach(item, 'intent', { ...values, controls: `#drinks-list-${i}`, group: 'drinks' }))
      // Taken off, nothing says it is no longer active, so its list is put away here.
      return () => {
        offs.forEach((off) => off())
        p.lists.forEach((list) => list.classList.remove('here'))
      }
    },
    undress(p) {
      p.undo.forEach((off) => off())
    },
  }

  const patience = {
    note: 'Press it to load them both',
    room: 178,
    small: 0.7,
    // Two loads: one over before a wait would show, and one slow enough for it to. Each takes turns through kinds of
    // its own, so the two never show the same one, however often they are loaded again.
    loads: [['Water', 120, ['Still', 'Fizzy']], ['Smoothie', 900, ['Mango', 'Berry']]] as [name: string, ms: number, kinds: string[]][],
    html: '<!-- the cups -->',
    dress(p) {
      p.cups = patience.loads.map(([name, ms, kinds]) => {
        const cup = Object.assign(document.createElement('div'), { className: 'cup', innerHTML: `<div class="order"><b>${kinds[0]}</b><em><i></i><i></i><i></i></em></div><small>${name} takes ${ms / 1000} s</small>` })
        p.demo.append(cup)
        return { order: cup.firstChild, ms, kinds }
      })
      p.turn = 0
      p.demo.style.setProperty('pointer-events', 'none')
    },
    wear(p, values) {
      const offs = p.cups.map(({ order }) => J.attach(order, 'patience', values))
      return () => offs.forEach((off) => off())
    },
    // Both load again at once. One still loading starts over, with its wait still up if it was showing.
    act: (p) => script(async () => {
      const turn = ++p.turn
      say(p, 'Both load at once')
      for (const { order, ms, kinds } of p.cups) {
        order.setAttribute('aria-busy', 'true')
        cue(ms, () => {
          order.setAttribute('aria-busy', 'false')
          order.firstChild.textContent = kinds[turn % kinds.length]
        })
      }
      await wait(Math.max(900, 150 + +p.values.min) + 350)
      // Shorter where the piece is too narrow for all of it on one line.
      say(p, `${p.shape.w < NARROW ? '' : 'Both done. '}Only the slow one showed a wait`)
    }),
    undress(p) {
      p.cups = null
    },
  }

  // A piece narrower than this is a narrow one, px.
  const NARROW = 440

  const STEPS = ['Peel', 'Squeeze', 'Sip']
  const toward = {
    tries: 'pick a step',
    room: 92,
    // The word slides in under the edge of the piece.
    clips: true,
    html: `<div class="steps"><button class="way back" aria-label="Back">${ARROW}</button>${STEPS.map((_, i) => `<button class="step">${i + 1}</button>`).join('')}<button class="way" aria-label="On">${ARROW}</button></div>`,
    dress(p) {
      const row = p.demo.firstChild
      p.steps = [...p.demo.querySelectorAll('.step')]
      p.steps.forEach((step, i) => step.addEventListener('click', () => toward.go(p, i + 1)))
      p.ways = [...p.demo.querySelectorAll('.way')]
      p.ways.forEach((way, i) => way.addEventListener('click', () => toward.go(p, Math.min(STEPS.length, Math.max(1, (p.step ?? 0) + (i ? 1 : -1))))))
      p.step = null
      // Each place is written at once as well, as a press can come after this frame's writing is done and the word would
      // show in the middle first.
      const slide = () => {
        const way = +p.el.style.getPropertyValue('--juice-toward'), far = way * p.shape.w * 0.95
        // The arrow for the way it went lights up.
        Replay.play('pop(0.3)', p.ways[way > 0 ? 1 : 0])
        p.ways.forEach((el, i) => el.classList.toggle('went', i == (way > 0 ? 1 : 0)))
        toward.away(p, -far)
        kit.say(p, STEPS[p.step - 1])
        p.word.set({ x: far })
        p.big.style.translate = `${far}px`
        p.word.to({ x: 0 }, { spring: { response: 420, bounce: 0.2 } })
        say(p, way > 0 ? 'Going on, it comes from the right' : 'Going back, it comes from the left')
      }
      p.el.addEventListener('juice:toward', slide)
      p.undo = [() => p.el.removeEventListener('juice:toward', slide)]
    },
    // The last word slides off the other side.
    away(p, x) {
      const old = p.big.cloneNode(true)
      old.classList.add('going')
      old.style.translate = old.style.scale = old.style.rotate = ''
      p.seat.append(old)
      const move = J.move(old), { scaleX, scaleY } = p.word.value
      move.set({ x: p.word.value.x, scaleX, scaleY })
      old.style.translate = `${p.word.value.x}px`
      move.to({ x }, { spring: { response: 420, bounce: 0 } })
      after(700, () => (move.stop(), old.remove()))
    },
    go(p, step) {
      if (step == p.step) return
      // The first place came from nowhere, so there is no way it went.
      if (!p.step) turnOver(p, STEPS[step - 1])
      p.step = step
      p.steps.forEach((el, i) => el.setAttribute('aria-current', i + 1 == step ? 'step' : 'false'))
      kit.reline(String(step))
      p.el.setAttribute('juice-toward', step)
    },
    // Every step is as big as the longest one can be.
    fitted(p) {
      p.most = kit.sizeFor(p, STEPS[1])
    },
    // Pressed anywhere else, it goes on to the next, and back to the first from the last.
    press: (p) => toward.go(p, p.step ? (p.step % STEPS.length) + 1 : 1),
    wear: (p) => null,
    undress(p) {
      p.undo.forEach((off) => off())
      p.seat.querySelectorAll('.going').forEach((el) => el.remove())
      p.el.removeAttribute('juice-toward')
      kit.say(p, null)
    },
  }

  // Juice JS leaves these off with motion turned down, so there is nothing to show and they say why.
  if (STILL) for (const demo of [tilt, follow]) Object.assign(demo, { mute: true, ready: null })

  return {
    invite,
    demos: { near, edge, tilt, follow, press, become, intent, patience, toward },
    // Takes away what a piece was given.
    clear(p) {
      p.reports?.()
      p.reports = null
      p.parts?.forEach(leave)
      p.parts = null
      p.tall = p.most = p.standing = null
      p.gap = 0
    },
  }
}
