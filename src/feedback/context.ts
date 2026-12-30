// What a fired juice is given for each target: its place among them, the run's random numbers, and
// animate, timer and after, each wired to the run that played it and to the time controller.
import type { Handle, PlayContext } from '../core/registry.js'
import { warn } from '../core/warn.js'
import { ease } from './ease.js'
import type { Params } from './params.js'

/** What every target of one juice's play shares. */
export interface Base {
  origin: object
  count: number
  hold: boolean
  reduced: boolean
  event?: Event
  rand(): number
  /** Takes in a handle the run made. */
  add(handle: Handle): Handle
}

// Animations whose last keyframe is rest. They have no peak to keep, so a hold leaves them to finish and a
// release has nothing to undo.
export const rests = new WeakSet<object>()

// The answer to an ending that needs none.
export function noop(): void {}

// Settles when a handle ends, whether it finished or was cancelled. Never rejects.
export function wait(handle: Handle): Promise<unknown> {
  return handle.finished.then(noop, noop)
}

// A played animation with no target: a wait that obeys rate, pause and cancel, and has finished. Another play
// drops it, so nothing still to come lands late.
export function timer(ms: number): Animation {
  const animation = new Animation(new KeyframeEffect(null, null, ms))
  animation.play()
  return Object.assign(animation, { solo: true })
}

// The context for one target of a juice's play.
export function context(base: Base, p: Params, el: object, index: number): PlayContext<any> {
  const ctx: PlayContext<any> = {
    ...base,
    el,
    index,
    delay: p.delay + index * p.stagger,

    // Animates the target, or a node the juice made, on the juice's timing, adding transforms and filters to
    // the element's own. Eases on keyframes resolve like the juice's own, and keyframes that carry eases run
    // on a linear whole. Ending at rest, it never fills forwards. A target that cannot animate gives nothing.
    animate(keyframes, options, node) {
      const target = (node ?? el) as Element
      if (!target.animate) return undefined as unknown as Animation
      const rest = !Object.keys({ ...keyframes.at(-1) }).length
      const timing: KeyframeAnimationOptions = {
        duration: p.duration,
        delay: ctx.delay,
        easing: keyframes.some((frame) => frame.easing) ? 'linear' : p.ease,
        fill: (base.hold || p.mode == 'to') && !rest ? 'forwards' : p.mode == 'from' ? 'backwards' : 'none',
        composite: keyframes.some((frame) => frame.transform || frame.filter) ? 'add' : 'replace',
        ...options,
      }
      timing.easing = ease(timing.easing)[0]
      const frames = keyframes.map((frame) => (frame.easing ? { ...frame, easing: ease(frame.easing)[0] } : frame))
      const animation = base.add(target.animate(frames, timing)) as Animation
      if (rest) rests.add(animation)
      return animation
    },

    // A wait the run controls. Cancelling it calls `end` there and then: the browser reports a cancel late, after
    // the play that caused it has begun.
    timer(ms, end = noop) {
      const animation = timer(ms)
      const once = () => {
        end()
        end = noop
      }
      animation.cancel = () => {
        once()
        Animation.prototype.cancel.call(animation)
      }
      animation.finished.then(once, once)
      return base.add(animation)
    },

    // Calls fn once the delay has passed. One handle covers the wait and whatever fn starts.
    after(fn) {
      let current = ctx.timer(ctx.delay)
      return {
        finished: current.finished.then(() => {
          try {
            const handle = fn()
            if (handle) return wait((current = base.add(handle)))
          } catch (error) {
            if (process.env.NODE_ENV !== 'production') warn('A juice threw after its delay, so the rest of it is skipped.', error)
          }
        }, noop),
        cancel: () => current.cancel(),
        finish: () => current.finish(),
        pause: () => current.pause(),
        play: () => current.play(),
        get playbackRate() {
          return current.playbackRate
        },
        set playbackRate(rate) {
          current.playbackRate = rate
        },
      }
    },
  }
  return ctx
}
