// quiet: judges a field once the visitor stops typing. While they type the field is marked typing, and the binder
// holds back an invalid "when" on it; at the pause, on blur, on Enter in a one-line field or on a press anywhere
// else, the field is judged from its own validity and the page hears juice:quiet. It delays an invalid blend and
// never causes one.
import type { AttachedDef } from '../core/registry.js'

// How long the visitor must stop typing before the field is judged, in ms.
export const QUIET_WAIT = 600

export const quiet: AttachedDef<{ wait: number }> = {
  name: 'quiet',
  kind: 'attached',
  layer: 'intent',
  defaults: { wait: QUIET_WAIT },
  args: ['wait'],
  reduced: 'same',

  attach(el, p, api) {
    const field = el as HTMLInputElement
    let left = 0
    let frame: (() => void) | undefined

    // Typing has stopped: the field is judged without firing invalid, and the page hears whether it is valid. A
    // field with no validity gets no verdict.
    function judge(): void {
      if (!frame) return
      frame()
      frame = undefined
      document.removeEventListener('pointerdown', press, true)
      api.setState(el, 'typing', false)
      const valid = field.validity?.valid
      if (valid != null) {
        const verdict = valid ? 'valid' : 'invalid'
        api.setState(el, 'verdict', verdict)
      }
      api.emit(el, 'quiet', { valid })
    }

    // Each input marks typing and starts the wait again. Heard before the host's own listeners, so a host checking
    // the field as it changes finds it marked.
    function input(): void {
      left = p.wait
      if (frame) return
      api.setState(el, 'typing')
      frame = api.clock.add((dt) => (left -= dt) <= 0 && judge())
      document.addEventListener('pointerdown', press, true)
    }

    // A press anywhere else ends typing: a clicked submit button does not take focus in every engine.
    const press = (event: Event) => !el.contains(event.target as Node | null) && judge()
    // Enter in a one-line field is a submit, so the field is judged first.
    const key = (event: KeyboardEvent) => event.key == 'Enter' && field.tagName == 'INPUT' && judge()
    // A form's reset clears the verdict.
    const reset = () => api.setState(el, 'verdict', false)

    const form = field.form
    el.addEventListener('input', input, true)
    el.addEventListener('blur', judge)
    el.addEventListener('keydown', key as EventListener)
    form?.addEventListener('reset', reset)

    return () => {
      frame?.()
      el.removeEventListener('input', input, true)
      el.removeEventListener('blur', judge)
      el.removeEventListener('keydown', key as EventListener)
      document.removeEventListener('pointerdown', press, true)
      form?.removeEventListener('reset', reset)
    }
  },
}
