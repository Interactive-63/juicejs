// How each juice shows itself on its opened piece. demos.ts makes these and the rest of the page calls in here. hands.ts
// holds the ones that stay on their element and bar.ts the ones shown on a real thing. The juice being shown is always
// really played, and whatever sets it up moves on Juice JS's own springs and clock.
import { createBar } from './bar'
import { DRAW_WORD } from './draw-word'
import { createHands } from './hands'
import * as J from './juice'
import { MOUSE } from './page'
import * as Replay from './replay'
import type { Kit, Thing } from './types'

// Makes every demonstration, from what the crate lets them do to it.
export function createDemonstrations(kit: Kit) {
  const { crate } = kit

  /* ---------- What each starts with ---------- */

  const PLUM = '#2B0F2A', ORANGE = '#FF9E2C'

  // The library's own amounts suit a button. An opened piece is about ten times that, so each starts louder, and
  // its line and settings say by how much. Pixels shrink with the piece on a phone.
  const loud = () => ({ ...amounts(), ...bar.loud((n) => Math.round(n * kit.size())) })
  // What each opened piece starts at, for the size it is.
  function amounts() {
    const px = (n) => Math.round(n * kit.size())
    const between = (name, low, high) => `${name}:${px(low)}..${px(high)}`
    // How high a thing flies goes by its speed squared, so speeds and lives shrink by the root.
    const eased = (name) => (low, high) => `${name}:${[low, high].map((n) => Math.round(n * Math.sqrt(kit.size()))).join('..')}`
    const speed = eased('speed')
    const life = eased('life')
    return {
      confetti: { set: { count: 140, spread: 125, gravity: 520, delay: 340 }, fixed: [speed(500, 1200), between('size', 16, 30), life(1300, 1900)] },
      sparks: { set: { count: 120 }, fixed: [speed(700, 1500), between('size', 90, 220), 'life:480..900', `colors:'${PLUM}'`] },
      squash: { set: { amount: 0.32, anchor: 'bottom', duration: 640 } },
      shift: { set: { x: px(130), attack: 200, duration: 700 } },
      flash: { set: { amount: 1, attack: 60, duration: 860 } },
      flicker: { set: { to: 0.06, duration: 2400 } },
      draw: { set: { duration: 2200 } },
      screenShake: { set: { amp: px(20), rot: 1, duration: 520 } },
      zoom: { set: { amount: 0.14, attack: 140, duration: 640 } },
      vignette: { set: { amount: 0.9, color: PLUM, attack: 200, duration: 1400 } },
      blip: { set: { duration: 160 } },
      sound: { fixed: ['plop'] },
      vibrate: { set: { pattern: 400 } },
      event: { fixed: ['splash'] },
      drag: { fixed: ['give:1.1'] },
      near: { set: { radius: px(130) } },
      press: { fixed: ['scale(-0.12)'] },
      tilt: { set: { max: 20 } },
      follow: { set: { x: Math.max(22, px(38)), y: Math.max(6, px(10)) } },
      intent: { set: { delay: 120 } },
      patience: { set: { min: 900 } },
      become: { fixed: ['lime'] },
    }
  }

  /* ---------- Things to do later ---------- */

  // Waits count on Juice JS's clock, so a juice that slows or holds time slows them too. They all go together when
  // a demonstration is stopped, and what was waiting is never reached.
  const waits = new Set<() => void>()
  let turn = 0
  // Calls something later, unless the demonstration is stopped first.
  function cue(ms, fn) {
    let left = ms
    const off = J.clock.add((dt) => {
      if ((left -= dt) > 0) return
      off()
      waits.delete(off)
      fn()
    })
    waits.add(off)
  }
  // The same as a promise.
  const wait = (ms) => new Promise((done) => cue(ms, done))

  // Later whatever happens to the demonstration, for putting things away.
  function after(ms, fn) {
    let left = ms
    const off = J.clock.add((dt) => {
      if ((left -= dt) > 0) return
      off()
      fn()
    })
  }

  // Runs a script of steps, dropping whichever one was running.
  function script(steps) {
    halt()
    const mine = turn
    steps(() => mine == turn)
  }
  // Stops the script that is running, with everything it had waiting.
  function halt() {
    turn++
    waits.forEach((off) => off())
    waits.clear()
  }

  /* ---------- Parts the demonstrations share ---------- */

  // A mark with no size, for a juice to play from: on the word, or anywhere on the piece.
  function mark(parent, x, y, className = '') {
    const el = document.createElement('i')
    el.className = `spot ${className}`
    el.style.left = `${x}px`
    el.style.top = `${y}px`
    parent.append(el)
    return el
  }

  // Gives elements the line the visitor sees as an attribute, for the page itself to pick up as it would anywhere, and
  // keeps to it while the line is changed or typed in. Returns the way to take it off.
  function wearing(name, els) {
    const off = J.clock.add(() => {
      const line = kit.line()
      for (const el of els) if (el.getAttribute(name) != line) el.setAttribute(name, line)
    }, 'write')
    return () => {
      off()
      els.forEach((el) => el.removeAttribute(name))
    }
  }

  // Several plays as one.
  const together = (runs) => ({ finished: Promise.all(runs.map((r) => r.finished)), stop: () => runs.forEach((r) => r.stop()) })
  // Keeps a play with its piece until it is over.
  function keep(p, run) {
    p.runs ??= new Set()
    p.runs.add(run)
    run.finished.then(() => p.runs.delete(run))
    return (p.run = run)
  }
  // Ends what a piece is playing without a jump. One that cannot be hurried is stopped, or left to its own end.
  const finish = (p) => of(p).ends || p.runs?.forEach((run) => (of(p).cuts || run.holds ? run.stop() : Replay.hurry(run)))
  // Clears what a play run backwards leaves: the browser keeps its first frame on, as it would before a delay.
  const rewound = (el) => el.getAnimations().forEach((a) => a.playbackRate < 0 && a.cancel())
  // Brings something on to a piece.
  const enter = (el) => J.play('fade(0, mode:from, duration:240)', el)
  // Takes it off again.
  const leave = (el) => J.play('fade(0, mode:to, duration:140)', el).finished.then(() => el.remove())

  // How long a word takes to go flat, and to come up again, ms.
  const TURN = 140, TURNED = 260
  // Changes a piece's word by turning it over: flat, then up again as the other. No text gives it back its name.
  function turnOver(p, text, then) {
    const mine = (p.turning = (p.turning ?? 0) + 1)
    p.word.to({ scaleY: 0 }, { spring: { response: 150, bounce: 0 } })
    after(TURN, () => {
      if (p.turning != mine) return
      kit.say(p, text)
      p.word.to({ scaleX: 1, scaleY: 1 }, { spring: { response: 400, bounce: 0.45 } })
      after(TURNED, () => p.turning == mine && then?.())
    })
  }

  // A line as the juices it plays.
  const read = (line) => (typeof line == 'string' ? J.parse(line) : line)

  // Throws particles from many places at once, each outwards. The count is shared between the places, and only the
  // ones inside the line's own cone take part, so its angle and spread still show.
  function thrown(p, line, places, cone) {
    const juice = read(line).find((j) => j.type == p.def.name)
    if (!juice) return J.play(line, p.el)
    const { count, angle, spread } = { ...p.values, ...juice }
    const off = (a) => Math.abs(((a - angle + 540) % 360) - 180)
    const used = places.filter((place) => off(place.angle) <= spread / 2 + 1)
    const from = used.length ? used : [places.reduce((a, b) => (off(b.angle) < off(a.angle) ? b : a))]
    // A few more places than dots would throw one too many each.
    const few = from.filter((_, i) => i % Math.ceil(from.length / Math.max(1, count)) == 0)
    const runs = few.map((place) => {
      const el = mark(place.parent, place.x, place.y, place.className)
      const run = J.play([{ ...juice, count: Math.max(1, Math.round(count / few.length)), angle: place.angle, spread: Math.min(cone, spread || cone), at: 'center' }], el)
      run.finished.then(() => el.remove())
      return run
    })
    return together(runs)
  }

  // How long before the throw the word drops, and squashes, and the least time it stays squashed, ms.
  const READY = 340, CROUCH = 110, KICK = 90
  // The word drops to the bottom of the piece, squashes, and throws the line's paper up into the room it left. It
  // gets ready in the time the paper's own delay gives it. With none, the throw is what knocks it down.
  function launch(p, line) {
    const { fit, word, shape } = p
    const throws = read(line).find((j) => j.type == 'confetti')?.delay ?? 0
    script(() => {
      p.el.classList.add('acting')
      const el = mark(p.big, 0, -fit.h * 0.5)
      const thrown = (j) => ['confetti', 'burst', 'sparks'].includes(j.type)
      const all = read(line), rest = all.filter((j) => !thrown(j))
      // The paper is let fall when the piece closes. Held or slowed time is given back at once.
      J.play(all.filter(thrown), el).finished.then(() => el.remove())
      if (rest.length) keep(p, Replay.play(rest, p.el)).holds = true
      cue(throws - READY, () => word.to({ y: shape.h * 0.19 }, { spring: { response: 300, bounce: 0 } }))
      cue(throws - CROUCH, () => word.to({ scaleX: 1.16, scaleY: 0.5 }, { spring: { response: 150, bounce: 0 } }))
      cue(Math.max(KICK, throws), () => word.to({ scaleX: 1, scaleY: 1 }, { spring: { response: 420, bounce: 0.55 } }))
      cue(throws + 2160, () => {
        word.to({ y: 0 }, { spring: { response: 520, bounce: 0.25 } })
        p.el.classList.remove('acting')
      })
    })
  }

  // Marks the place a piece had before it moved, as a dotted line round it that the piece itself hides until then.
  const ghostly = {
    dress(p) {
      p.ghost = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      p.ghost.setAttribute('class', 'ghost')
      p.ghost.innerHTML = '<path/>'
      crate.append(p.ghost)
    },
    fitted({ ghost, shape: { l, t, w, h, path } }) {
      ghost?.firstChild.setAttribute('d', path)
      // A little smaller than the piece, which hides it until it moves.
      if (ghost) ghost.style.transform = `translate(${l + w * 0.01}px,${t + h * 0.01}px) scale(.98)`
    },
    undress(p) {
      p.ghost.remove()
      p.ghost = null
    },
  }

  let framing = null
  // Puts a frame round the whole page while a juice that plays on all of it does.
  function framed(run) {
    const { classList } = crate.closest('.site')
    classList.add('framed')
    const mine = (framing = {})
    run.finished.then(() => framing == mine && classList.remove('framed'))
    return run
  }

  // How many rings are on show at once, how fast an older one is hurried off and how much wider than tall a ring ends.
  const RINGS = 4, RUSH = 5, WIDE = 1.7
  // Each tint keeps the piece's name readable: its ink is white on the intent pieces and dark on the rest.
  const TINTS = { motion: '#FFFAEC', intent: '#9E2A0B', feedback: ORANGE }

  // Rings of colour leave a sound's source behind the scene, and a wave of it goes on through the crate. `reach` is as
  // far up as a ring may go, px.
  function rings(p, from, reach) {
    const shown = (p.ringing ??= new Set())
    const more = Math.max(1, Math.min(3, RINGS - shown.size))
    const older = [...shown].slice(0, Math.max(0, shown.size + more - RINGS))
    older.forEach((run) => (run.playbackRate = RUSH))
    for (let i = 0; i < more; i++) {
      const el = document.createElement('i')
      el.className = 'ringlet'
      el.style.cssText = `left:${from.x}px;top:${from.y}px;width:${2 * reach * WIDE}px;height:${2 * reach}px;margin:${-reach}px ${-reach * WIDE}px`
      p.skin.append(el)
      const run = J.play(`scale(-0.6, mode:from, duration:800, delay:${i * 140}, ease:circ) fade(0, mode:to, duration:800, delay:${i * 140}, ease:ease-in)`, el)
      shown.add(run)
      run.finished.then(() => (shown.delete(run), el.remove()))
    }
    kit.outwards(p, 0.55, 170, (t) => Replay.play(`tint(${TINTS[t.def.layer]}, attack:90, duration:420)`, t.skin))
  }

  /* ---------- The demonstrations ---------- */

  // Each may `dress` a piece as it opens, `play` its line, and `undress` it. A piece with no `play` just has its
  // line played on it, or on the part named by `on`. One that `waits` keeps the line's delay to itself; the rest are
  // held back whole until it is over.
  const demos = {
    confetti: { stacks: true, waits: true, play: launch },

    sparks: {
      stacks: true,
      play(p, line) {
        const { w, h } = p.fit
        const places = Array.from({ length: 18 }, (_, i) => {
          const angle = i * 20 - 180, a = (angle * Math.PI) / 180
          return { parent: p.big, angle, x: Math.cos(a) * w * 0.5, y: Math.sin(a) * h * 0.42 }
        })
        return thrown(p, line, places, 40)
      },
    },

    zoom: {
      note: 'Press it: the whole page zooms',
      play: (p, line, event) => framed(Replay.play(line, p.el, { event })),
    },

    squash: {
      over: true,
      // A pin in the part that stays put.
      html: '<i class="pin"></i>',
      // How many times its resting width it reaches, so it rests narrow enough to have that room.
      spread: 1.32,
      fitted({ demo, say, shape: { y, t, h }, values: { anchor } }) {
        const at = { top: t, bottom: t + h }[anchor] ?? t + h / 2
        if (demo) demo.firstChild.style.top = `${at - y + say.room / 2}px`
      },
    },
    // Where it was stays marked, so how far it goes can be seen.
    shift: ghostly,

    // Its dips are sudden by design, and it is never sped up: it keeps to three a second.
    flicker: { dark: true, cuts: true, on: (p) => p.big },
    flash: { on: (p) => p.skin },

    draw: {
      // The solid word gives way to its outline, which one pen draws from the first letter to the last. Pressed again,
      // the line runs out the same way, and the one after that draws it afresh.
      dress(p) {
        p.pen = pen(p.big, p.fit.size)
        p.note = 'Press it to draw it'
      },
      fitted: (p) => p.pen?.fit(p.fit.size),
      // The line says which way it goes.
      next(p, line) {
        const plain = line.replace(/,? *mode:\w+/, '').replace(/^draw(?!\()/, 'draw()')
        return kit.reline(p.pen.drawn() ? plain.replace(')', plain.includes('()') ? 'mode:to)' : ', mode:to)') : plain.replace('()', ''))
      },
      play(p, line) {
        const out = read(line).some((j) => j.type == 'draw' && j.mode == 'to'), { duration } = p.values
        p.big.classList.add('penned')
        p.note = out ? 'Press it to draw it again' : 'Press it and the line runs out'
        kit.wake()
        return out ? p.pen.away(duration) : p.pen.draw(duration)
      },
      undress(p) {
        p.pen?.remove()
        p.pen = null
        p.big.classList.remove('penned')
      },
    },

    // It shuts the way it opens, and then opens. Pressed part way, it goes back from there.
    reveal: {
      play(p, line) {
        const el = p.bar?.thing ?? p.el
        const open = () => {
          const run = J.play(line, el), mine = (p.swing = { run })
          run.finished.then(() => p.swing == mine && (p.swing = null))
        }
        if (p.swing?.shutting) return
        const back = p.swing?.run
        if (back) back.playbackRate = -3
        const { from } = read(line).find((j) => j.type == 'reveal') ?? {}
        const run = back ?? J.play([{ type: 'reveal', mode: 'to', from: from ?? p.values.from, duration: 420 }], el)
        const mine = (p.swing = { run, shutting: true })
        run.finished.then(() => {
          if (p.swing == mine) open()
          run.stop()
          rewound(el)
        })
      },
      // Whichever way it is going, it ends open.
      undress(p) {
        const last = p.swing, el = p.bar?.thing ?? p.el
        p.swing = null
        if (!last) return
        // One that was already going back to be shut is turned round again.
        last.run.playbackRate = last.shutting && last.run.playbackRate > 0 ? -3 : 3
        last.run.finished.then(() => {
          last.run.stop()
          rewound(el)
        })
      },
    },

    screenShake: {
      note: 'Press it: the whole page shakes',
      play(p, line) {
        kit.outwards(p, 0, 0, (t) => kit.rattle(t, 26 * p.values.amp))
        return framed(Replay.play(line, p.el))
      },
    },

    /* ---------- Juices that stay on and answer the hand ---------- */

    drag: {
      ...ghostly,
      tries: 'drag it',
      wear: (p, values) => J.attach(p.el, 'drag', { bounds: '.stage', give: 1.1, ...values }),
    },

    linger: {
      room: 128,
      small: 0.72,
      html: '<div class="slip-room"></div>',
      note: 'Press it for a message',
      // Sends a message with a life of its own. One that is still up waits behind it, and one behind that goes.
      send(p) {
        const room = p.demo.firstChild
        p.behind?.leave()
        const covers = p.slip?.el.isConnected
        p.behind = p.slip
        p.slip?.back()
        const slip = Object.assign(document.createElement('div'), { className: 'slip', innerHTML: `<span class="drain"></span><b>Order up: ${['one mango lassi', 'one lime fizz', 'two ruby crush'][(p.sent = (p.sent ?? -1) + 1) % 3]}</b>` })
        slip.tabIndex = 0
        // A click would leave the focus on it, and it waits for as long as it has that.
        slip.addEventListener('mousedown', (e) => e.preventDefault())
        room.append(slip)
        if (!covers) J.play('pop(0.2) fade(0, mode:from, duration:160)', slip)
        const life = p.values.life
        const off = J.attach(slip, 'linger', { life })
        let gone = false
        const mine = {}
        const move = J.move(slip, { response: 380, bounce: 0.3 })
        // Over another it has to be solid at once, or the words of both would show, so it rises and grows with no fade.
        if (covers) {
          move.set({ y: slip.offsetHeight * 0.1, scale: 0.86 })
          move.to({ y: 0, scale: 1 })
        }
        const away = () => {
          if (gone) return
          gone = true
          // Its life is left as it is until it has gone, or it would fill up again on the way.
          const done = () => (off(), slip.remove())
          // One behind a newer one slips back in under it, as fading would show its words through.
          if (!slip.classList.contains('behind') || !slip.nextElementSibling) return J.play('dismiss', slip).finished.then(done)
          move.to({ y: 0, scale: 0.8 }, { spring: { response: 260, bounce: 0 } })
          after(360, done)
        }
        // Behind the newer one it is further up and a little smaller, and its life goes on.
        const back = () => {
          slip.classList.add('behind')
          move.to({ y: -slip.offsetHeight * 0.34, scale: 0.92 })
        }
        p.slip = Object.assign(mine, { el: slip, off, leave: away, back })
        // One that is on its way out has nothing more to say.
        const say = (text) => p.slip == mine && ((p.note = text), kit.wake())
        say('It drains away')
        slip.addEventListener('pointerenter', () => gone || say('It waits while you are on it'))
        slip.addEventListener('pointerleave', () => gone || say('Off it, and it drains again'))
        slip.addEventListener('juice:expire', () => {
          if (!gone) say('Gone. Press it for another')
          away()
        })
      },
      press(p) {
        this.send(p)
      },
      undress(p) {
        p.slip?.off()
        p.behind?.off()
        p.slip = p.behind = null
        p.sent = null
      },
    },

    quiet: {
      room: 104,
      html: '<label class="field"><span class="away">Email</span><input type="email" autocomplete="off" spellcheck="false" placeholder="you@example.com" juice-quiet="600" juice-invalid="nope"></label>',
      tries: 'type an email',
      dress(p) {
        const field = p.demo.querySelector('input')
        const say = (text) => ((p.note = text), kit.wake())
        // The page asks for a check at every letter, as many forms do. The juice holds the complaint back.
        field.addEventListener('input', () => {
          say('Typing: not a word from it')
          field.checkValidity()
        })
        field.addEventListener('juice:quiet', () => {
          if (!field.value) return say('Type an email')
          say(field.validity.valid ? 'That one is right' : 'You stopped. It needs an @')
          field.checkValidity()
        })
      },
      // Pressed anywhere else on the piece, it is ready to type in.
      press: (p) => p.demo.querySelector('input').focus({ preventScroll: true }),
      change: (p) => p.demo.querySelector('input').setAttribute('juice-quiet', p.values.wait),
    },
  }

  const hands = createHands(kit, { script, wait, after, cue, enter, leave, turnOver, wearing, of: (p) => of(p) })
  Object.assign(demos, hands.demos)
  const bar = createBar(kit, { was: { ...demos }, wait, after, cue, thrown, rings, keep, wearing })
  Object.assign(demos, bar.demos)

  // The word "draw" as a line, in the size its solid word has.
  function pen(parent, size) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'pen')
    svg.innerHTML = `<g>${DRAW_WORD.paths.map((d) => `<path d="${d}"/>`).join('')}</g>`
    parent.append(svg)
    const lines = [...svg.querySelectorAll('path')], group = svg.firstElementChild
    const lengths = lines.map((line) => line.getTotalLength()), all = lengths.reduce((a, b) => a + b, 0)
    // From the middle of the solid word's line down to its baseline, at 100 px.
    const BASELINE = 29.7
    const fit = (to) => {
      group.setAttribute('transform', `scale(${to / 100}) translate(${-DRAW_WORD.wide / 2} ${BASELINE})`)
      svg.style.strokeWidth = String(Math.max(3.6, 260 / to))
    }
    fit(size)
    // Each contour is blank, being drawn, or whole.
    const marks = lines.map((line) => ({ line, is: 'blank', run: null }))
    const blank = (m) => {
      m.is = 'blank'
      m.line.style.visibility = 'hidden'
    }
    marks.forEach(blank)
    // How long a whole contour takes to run out, the gap before the next one does, and how fast one that is part drawn
    // goes back along itself.
    const OUT = 260, GAP = 55, BACK = 6
    let clearing = null, turn = 0, drawn = false
    // Takes the line off the page: whole contours run out at their ends, one after another if they are given a time to
    // do it in, and the rest go back the way they came.
    function clear(ms = 0) {
      let before = 0
      const gone = marks.filter((m) => m.is != 'blank').map((m, i) => {
        const long = lengths[marks.indexOf(m)], time = ms ? { duration: (ms * long) / all, delay: (ms * before) / all, ease: 'linear' } : { duration: OUT * 2, delay: i * GAP, ease: 'ease-in' }
        before += long
        if (m.is == 'whole') m.run = J.play([{ type: 'draw', mode: 'to', ...time }], m.line)
        else m.run.playbackRate = -BACK
        const { run } = m
        return run.finished.then(() => {
          blank(m)
          run.stop()
          rewound(m.line)
        })
      })
      return (clearing = Promise.all(gone).then(() => (clearing = null)))
    }
    // Each contour is one play of the juice, starting where the last one ends.
    function write(ms) {
      let before = 0
      return Promise.all(marks.map((m, i) => {
        const run = (m.run = J.play([{ type: 'draw', duration: (ms * lengths[i]) / all, delay: (ms * before) / all, ease: 'linear' }], m.line))
        m.is = 'drawn part way'
        m.line.style.visibility = ''
        before += lengths[i]
        return run.finished.then(() => m.run == run && (m.is = 'whole'))
      }))
    }
    return {
      fit,
      // Whether there is a line to run out, drawn or on its way to being.
      drawn: () => drawn,
      draw(ms) {
        const mine = ++turn
        drawn = true
        return {
          finished: (clearing ?? clear()).then(() => mine == turn && write(ms)),
          stop: () => turn++,
        }
      },
      away(ms) {
        turn++
        drawn = false
        return { finished: clearing ?? clear(ms), stop() {} }
      },
      remove() {
        turn++
        leave(svg)
      },
    }
  }

  /* ---------- What the rest of the page calls ---------- */

  // The demonstration of a piece.
  const of = (p) => demos[p?.def.name] ?? {}

  // Plays a piece's line as its demonstration. The event is the visitor's press, for a juice that starts at the
  // pointer.
  function perform(p: Thing, line, event?: Event) {
    const demo = of(p)
    halt()
    p.el.classList.remove('acting')
    p.turning = (p.turning ?? 0) + 1
    p.word.to({ scaleX: 1, scaleY: 1 })
    if (demo.cuts) p.run?.stop()
    const start = (what) => {
      const run = demo.play ? demo.play(p, what, event) : Replay.play(what, demo.on?.(p) ?? p.el, { event })
      if (run) keep(p, run)
    }
    const juices = read(line), delays = juices.map((j) => j.delay ?? 0)
    const held = demo.waits ? 0 : delays.length ? Math.min(...delays) : p.values.delay ?? 0
    if (held > 0) cue(held, () => start(juices.length ? juices.map((j) => ({ ...j, delay: (j.delay ?? 0) - held })) : line))
    else start(line)
  }

  return {
    loud,
    cue,
    halt,
    pen,
    keep,
    finish,
    turnOver,
    enter,
    leave,
    of,
    // Sets a piece up as it opens.
    dress(p) {
      const demo = of(p)
      p.el.classList.toggle('dark', !!demo.dark)
      p.standing = demo.tries ? hands.invite(demo) : null
      p.note = demo.note ?? p.standing
      p.room = Math.round((demo.room ?? 0) * (kit.size() < 0.5 ? demo.small ?? 1 : 1))
      if (demo.html) {
        p.demo = Object.assign(document.createElement('div'), { className: `demo of-${p.def.name}${demo.over ? ' over' : ''}`, innerHTML: demo.html })
        p.el.after(p.demo)
      }
      demo.dress?.(p)
    },
    // The visitor pressed it. One that answers a hand near it has nothing to do for a press.
    pressed(p: Thing, line: string, event?: MouseEvent) {
      const demo = of(p)
      if (demo.press) demo.press(p)
      else if (demo.act) demo.act(p)
      else if (p.def.kind == 'fired' && !demo.busy?.(p)) perform(p, demo.next ? demo.next(p, line) : line, event)
    },
    perform,
    // Puts an opened piece's juice on it, or on the part of it that shows it. Returns the way to take it off.
    wear: (p, values) => (of(p).wear ?? (() => J.attach(p.el, p.def.name, values)))(p, values),
    undress(p) {
      halt()
      p.word.to({ x: 0, y: 0, scaleX: 1, scaleY: 1 }, { spring: { response: 320, bounce: 0.2 } })
      finish(p)
      p.run = null
      p.el.classList.remove('dark', 'acting')
      of(p).undress?.(p)
      hands.clear(p)
      p.note = null
      p.room = 0
    },
  }
}
