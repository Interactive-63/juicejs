// Turns a juice's ease into a CSS easing: the two named curves, springs baked to linear(), and any other
// CSS easing as written.
import { feel } from '../core/feel.js'
import { resolveSpring } from '../core/spring-input.js'
import { bakeSpring } from './bake/spring.js'

const CURVES: Record<string, string> = {
  circ: 'cubic-bezier(0,.55,.45,1)',
  back: 'cubic-bezier(.34,1.56,.64,1)',
}
const SPRING_CALL = /^spring\((.*)\)$/

// The CSS easing for an ease, and the spring's settle time in ms when the ease is a spring. A feel role is
// read at this moment, so a tuning change reaches the next play.
export function ease(name?: string): [easing: string | undefined, settle?: number] {
  const call = SPRING_CALL.exec(name!)
  if (call || typeof (feel() as unknown as Record<string, unknown>)[name!] == 'object') {
    const { easing, duration } = bakeSpring(resolveSpring(call ? call[1]!.replace(',', ' ') : name))
    return [easing, duration]
  }
  return [CURVES[name!] ?? name]
}
