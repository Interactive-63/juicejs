// Targets: what a juice plays on, found afresh at every play from its target setting and the object the
// blend was played on. Adapters register resolvers for anything outside the DOM.
import { config } from './config.js'
import type { Target, TargetResolver } from './registry.js'

const PREFIXED = /^(closest|within|channel):(.*)/

const resolvers: TargetResolver[] = []

// Registers a resolver. The newest is asked first, and the first to answer with an array wins.
export function targets(resolver: TargetResolver): void {
  resolvers.unshift(resolver)
}

// The objects a target names for an origin. Without a resolver's answer, 'self' and objects resolve for
// any origin, and the DOM forms only for an element. An invalid selector, like anything else unresolvable,
// gives no targets.
export function resolveTargets(target: Target, origin: object): object[] {
  for (const resolver of resolvers) {
    const found = resolver(target, origin)
    if (found) return found
  }
  if (target == 'self') return [origin]
  if (typeof target != 'string') return Array.isArray(target) ? target : [target]
  const el = origin as Element
  if (el.nodeType != 1) return []
  try {
    const [, kind, rest] = PREFIXED.exec(target) ?? []
    const prefix = config().prefix
    return [
      ...(target == 'children'
        ? el.children
        : kind == 'closest'
          ? [el.closest(rest!)]
          : kind == 'within'
            ? el.querySelectorAll(rest!)
            : document.querySelectorAll(
                kind ? `[${prefix}-channel~="${rest}"],[data-${prefix}-channel~="${rest}"]` : target,
              )),
    ].filter(Boolean) as object[]
  } catch {
    return []
  }
}
