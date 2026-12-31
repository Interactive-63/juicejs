// Call: runs the author's own function as a step of a blend, and waits for whatever it starts. JS only, and the
// one fired juice whose spec cannot be saved as data.
import type { FiredDef, Handle, PlayContext } from '../../../core/registry.js'
import { warn } from '../../../core/warn.js'

interface CallParams {
  /** Given the play's context. A handle or a promise it returns is waited for. */
  fn?: (ctx: PlayContext) => unknown
}

// The answer to a handle control that cannot reach a promise.
const ignore = () => {}

export const call: FiredDef<CallParams> = {
  name: 'call',
  kind: 'fired',
  defaults: {},
  reduced: 'safe',
  // Calls fn at once, or after its delay. A handle it returns is the juice's handle; a promise is waited for, and a
  // rejection is reported, never raised. An attribute cannot hold a function, so from one it does nothing.
  play(ctx, p) {
    if (typeof p.fn != 'function') {
      if (process.env.NODE_ENV !== 'production') warn('call needs a function, which only script can give, so it does nothing.')
      return
    }
    const fn = p.fn
    // Runs the function and hands back what to wait for, if anything.
    const start = (): Handle | void => {
      const out = fn(ctx) as Partial<Handle & PromiseLike<unknown>> | null | undefined
      if (typeof out?.cancel == 'function' && out.finished) return out as Handle
      if (typeof out?.then == 'function') {
        return {
          finished: Promise.resolve(out).then(ignore, (error) => {
            if (process.env.NODE_ENV !== 'production') warn("call's promise was rejected.", error)
          }),
          cancel: ignore,
          finish: ignore,
          pause: ignore,
          play: ignore,
          playbackRate: 1,
        }
      }
    }
    return ctx.delay ? ctx.after(start) : start()
  },
}
