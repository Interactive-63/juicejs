// The blend runtime: named blends, and playing, holding, releasing and interrupting a blend on an element,
// with every handle a play starts gathered into one run.
import { config } from '../core/config.js'
import { subRandom } from '../core/random.js'
import { reduced } from '../core/reduced.js'
import {
  lookup,
  type Blend,
  type BlendOptions,
  type BlendSpec,
  type FiredDef,
  type Handle,
  type JuiceSpec,
  type Num,
  type Overrides,
  type Run,
} from '../core/registry.js'
import { resolveTargets } from '../core/targets.js'
import { hurry, track, turn } from '../core/time.js'
import { warn } from '../core/warn.js'
import { context, noop, rests, timer, wait } from './context.js'
import { flash, now } from './limiter.js'
import { params } from './params.js'
import { num } from './range.js'

interface Entry {
  el?: object
  run: Run
  /** When it started, on the document's timeline. */
  at: number
  /** The run has ended or been let go, so no interrupt policy applies to it. */
  done?: boolean
  /** Undoes the run's hold, or, for another play on top of it, sends the whole of it home. */
  release(another?: boolean): void
}

// Each defined name's blend, with the options it was defined with.
const named = new Map<string, [Blend, BlendOptions]>()
// Blends the binder has read from attribute values, so a value is read once and an interrupt policy holds across
// firings. define() empties it, so a redefined name is read again.
export const attributeBlends = new Map<string, Blend>()
// Reads blends written as text. @interactive-63/juicejs/dom fills it when it loads; until then a string is only a name.
let syntax: ((value: string) => BlendSpec) | undefined

// Calls fn on each handle, so one that throws can neither stop the rest nor reach the host page.
function each(handles: Iterable<Handle>, fn: (handle: Handle) => void): void {
  for (const handle of [...handles]) {
    try {
      fn(handle)
    } catch {}
  }
}

// A blend made from a spec, kept apart from every other blend's runs, cooldowns and holds.
function make(spec: BlendSpec, options: BlendOptions = {}): Blend {
  // Runs still playing, and ended ones that left a fill for stop() to clear.
  const runs = new Set<Entry>()
  const held = new WeakMap<object, Entry>()
  // Per element, when each juice last started, and after them when the blend did.
  const started = new WeakMap<object, number[]>()

  // Plays the blend on an element, step by step, and returns the run covering everything it starts.
  // Nothing here throws into the host page: a failure leaves the run already finished.
  function start(origin?: object, overrides: Overrides = {}, hold = false): Run {
    const live = new Set<Handle>()
    // Handles that fill forwards and so outlast their play, each with whether its juice repeats.
    const played = new Map<Handle, boolean>()
    // 1 once released, so nothing further starts; 2 once cancelled.
    let state = 0
    let paused = false
    let finishing = false
    let rate: number | undefined
    let done = noop

    // Ends the run. One that left a fill stays known, so stop() can still clear it.
    const end = () => {
      entry.done = true
      if (!played.size) runs.delete(entry)
      done()
    }

    // A wait the run controls.
    const pass = (ms: number) => wait(add(timer(ms)))

    // Forgets the run's hold on its element, if it has it.
    const letGo = () => held.get(entry.el!) == entry && held.delete(entry.el!)

    // Takes in a handle the run made: time controls it, and it follows the run's pause, rate, finish and
    // cancel, including ones given before it existed.
    const add = (handle: Handle): Handle => {
      live.add(handle)
      track(handle)
      const drop = () => live.delete(handle)
      handle.finished.then(drop, drop)
      each([handle], (h) => {
        if (rate != null) h.playbackRate = rate
        if (paused) h.pause()
        if (finishing) h.finish()
        if (state > 1) h.cancel()
      })
      return handle
    }

    const run: Run = {
      finished: new Promise<void>((resolve) => (done = resolve)),
      // Stops everything the run started and returns the element to how its author left it.
      cancel() {
        state = 2
        each([...live, ...played.keys()], (h) => h.cancel())
        played.clear()
        letGo()
        end()
      },
      stop: () => run.cancel(),
      // Jumps every running handle to its end, and anything started later with it.
      finish() {
        finishing = true
        each(live, (h) => h.finish())
      },
      // Pauses every running handle, and anything started later.
      pause() {
        paused = true
        each(live, (h) => h.pause())
      },
      // Resumes every running handle.
      play() {
        paused = false
        each(live, (h) => h.play())
      },
      get playbackRate() {
        return rate ?? 1
      },
      set playbackRate(next) {
        rate = next
        each(live, (h) => (h.playbackRate = next))
      },
    }

    const at = now()
    const entry: Entry = {
      run,
      at,
      // Undoes a hold. Nothing further starts; a repeating juice ends its iteration; anything reversible
      // turns round from where it is. Each is cleared once it is back, so no fill remains. The next play leaves
      // it to finish, and stop() still reaches it. For another play the rest runs on to its end faster, so
      // nothing snaps, and only what cannot share the element is cancelled.
      release(another) {
        state ||= 1
        letGo()
        if (another) each(live, (h) => played.has(h) || (h.solo ? h.cancel() : hurry(h)))
        else entry.done = true
        each(played.keys(), (h) => {
          const loops = played.get(h)
          if (!loops && h.reverse) turn(h)
          if (loops || h.reverse) wait(h).then(() => each([h], (back) => back.cancel()))
        })
        played.clear()
      },
    }

    try {
      const el = (entry.el = origin ?? document.documentElement)
      const o: Overrides = { ...options, ...overrides, intensity: (options.intensity ?? 1) * (overrides.intensity ?? 1) }
      const rand = subRandom()
      const isReduced = reduced()
      const times = started.get(el) ?? []

      runs.forEach((other) => (other.el as Node).isConnected === false && other.run.cancel())
      if (at - times[spec.length]! < o.cooldown!) {
        end()
        return run
      }
      const busy = [...runs].filter((other) => other.el == el && !other.done)
      if (busy[0]) {
        if (o.interrupt == 'ignore') return busy.pop()!.run
        // One from this same frame has shown nothing yet, so it goes, and a play fired many times over stays one run.
        if (o.interrupt != 'stack') {
          busy.forEach((other) => (o.interrupt == 'restart' || other.at == at ? other.run.cancel() : other.release(true)))
        }
      }
      times[spec.length] = at
      started.set(el, times)
      runs.add(entry)
      if (hold) held.set(el, entry)

      // Plays one juice on each of its targets, then each repeat, unless a check says it should not play.
      const play = async (juice: JuiceSpec, index: number) => {
        const def = lookup(juice.type) as FiredDef<any, any> | undefined
        if (!def?.play) {
          if (process.env.NODE_ENV !== 'production') warn(`No juice named "${juice.type}" is registered, so it is skipped.`)
          return
        }
        let p = params(def, juice, o, rand, isReduced)
        const t = now()
        if (rand() >= p.chance || t - times[index]! < p.cooldown || (isReduced && def.reduced == 'skip')) return
        times[index] = t
        // A repeating juice pulses on each iteration of a hold rather than piling a new peak on the last.
        const holds = hold && !p.repeat
        for (let repeat = 0; !state; p = params(def, juice, o, rand, isReduced)) {
          const found = resolveTargets(p.target, el)
          if (!found[0]) {
            if (process.env.NODE_ENV !== 'production') warn(`${juice.type} has no targets, so it is skipped.`, p.target)
            return
          }
          const base = { origin: el, count: found.length, hold: holds, reduced: isReduced, event: o.event, rand, add }
          let lit = true
          await Promise.all(
            found.map((target, i) => {
              // The limiter is asked for every flash with a start of its own: each repeat, and each target of a
              // stagger. One it refuses is not shown, and still takes its time.
              if (def.flashes && (!i || p.stagger)) lit = flash(now(), p.delay + i * p.stagger)
              if (!lit) return pass(p.duration)
              try {
                const handle = def.play(context(base, p, target, i), p)
                if (handle) {
                  add(handle)
                  if ((holds || p.mode == 'to') && !rests.has(handle)) played.set(handle, p.repeat > 0)
                  return wait(handle)
                }
              } catch (error) {
                if (process.env.NODE_ENV !== 'production') warn(`${juice.type} threw while playing, so it is skipped.`, error)
              }
            }),
          )
          // An element that has left the page is not played on again.
          if (++repeat > p.repeat || state || finishing || (el as Node).isConnected === false) return
          await pass(p.repeatDelay)
        }
      }

      // The steps in order: every juice of a step together, and a pause ending the step once all its
      // handles have finished and its own duration has passed.
      ;(async () => {
        let step: Promise<unknown>[] = []
        for (const [index, juice] of spec.entries()) {
          if (state) break
          if (juice.type == 'pause') {
            await Promise.all(step)
            step = []
            const pause = num((juice.duration as Num) ?? 0, rand) * config().durationScale
            if (pause && !state) await pass(pause)
          } else step.push(play(juice, index))
        }
        await Promise.all(step)
      })().then(end, end)
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') warn('A blend could not play.', error)
      end()
    }
    return run
  }

  return {
    spec,
    // Plays once on an element, or on the document element.
    play: (el, overrides) => start(el, overrides),
    // Plays and keeps the peak until release. An element already held keeps its hold.
    hold: (el, overrides) => held.get(el)?.run ?? start(el, overrides, true),
    // Undoes the hold on an element, if there is one.
    release: (el) => held.get(el)?.release(),
    // Cancels the runs on an element, or on every element.
    stop: (el) => runs.forEach((entry) => (el == null || entry.el == el) && entry.run.cancel()),
    // Jumps the runs on an element, or on every element, to their end.
    finish: (el) => runs.forEach((entry) => (el == null || entry.el == el) && entry.run.finish()),
  }
}

// The blend for a spec, or the one defined under a name. Other text is read as the attribute syntax once
// @interactive-63/juicejs/dom has loaded; before that it gives an empty blend and one development warning.
export function blend(spec: BlendSpec | string, options?: BlendOptions): Blend {
  if (typeof spec != 'string') return make(spec, options)
  const found = named.get(spec)?.[0]
  if (found) return found
  if (syntax) return make(syntax(spec), options)
  if (process.env.NODE_ENV !== 'production') warn(`No blend named "${spec}" is defined, so it plays nothing.`)
  return make([])
}

// Defines a named blend; a name always gives this one blend, so playing it again interrupts it. A spec given
// as a string is a defined name, whose spec is copied, or the attribute syntax. A plain object maps names to
// specs and defines each with no options. A name that is not a string, or a spec that is neither, throws.
export function define(blends: Record<string, BlendSpec | string>): void
export function define(name: string, spec: BlendSpec | string, options?: BlendOptions): void
export function define(name: string | Record<string, BlendSpec | string>, spec?: BlendSpec | string, options: BlendOptions = {}): void {
  if (Object.prototype.toString.call(name) == '[object Object]') {
    for (const key in name as object) define(key, (name as Record<string, BlendSpec>)[key]!)
    return
  }
  if (typeof name != 'string' || !(Array.isArray(spec) || typeof spec == 'string')) {
    throw new TypeError('[juicejs] define() needs a name and a spec.')
  }
  const copy = typeof spec == 'string' ? [...blend(spec).spec] : spec
  named.set(name, [make(copy, options), options])
  attributeBlends.clear()
}

// The spec and options defined under a name, if any, without a warning.
export function defined(name: string): [readonly JuiceSpec[], BlendOptions] | undefined {
  const found = named.get(name)
  return found && [found[0].spec, found[1]]
}

// Every defined name, in the order it was first defined. For @interactive-63/juicejs/dev only: no entry exports it.
export const definedNames = (): string[] => [...named.keys()]

// Hands the runtime the reader for blends written as text.
export function useSyntax(reader: (value: string) => BlendSpec): void {
  syntax = reader
}

// Plays a spec or a named blend once on an element.
export function play(spec: BlendSpec | string, el?: object, overrides?: Overrides): Run {
  return blend(spec).play(el, overrides)
}
