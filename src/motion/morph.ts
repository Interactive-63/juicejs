// The geometry behind become, which open shares for a dialog: the channels that draw an element's resting box over
// another box, the box a set of channels draws it at, and the channels a named element inside a moving one writes
// to keep its own shape. Boxes are screen boxes; an origin is the transform origin in px from the resting box's top left.

/** A box on screen, as getBoundingClientRect gives it. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** The channels become writes: x and y in px, then scaleX and scaleY. */
export type Morph = [x: number, y: number, scaleX: number, scaleY: number]

/** A transform origin, in px from the top left of the resting box. */
export type Origin = [x: number, y: number]

// An element's transform origin, in px from its top left.
export function originOf(el: Element): Origin {
  const [x = 0, y = 0] = getComputedStyle(el).transformOrigin.split(' ').map(parseFloat)
  return [x, y]
}

// The channels that draw `rest` at `box`, scaling about the origin. A side with no length keeps its scale at 1.
export function morph(rest: Box, box: Box, [ox, oy]: Origin): Morph {
  const sx = rest.width ? box.width / rest.width : 1
  const sy = rest.height ? box.height / rest.height : 1
  return [box.left - rest.left - ox * (1 - sx), box.top - rest.top - oy * (1 - sy), sx, sy]
}

// The box the channels draw `rest` at.
export function drawn(rest: Box, [ox, oy]: Origin, [x, y, sx, sy]: Morph): Box {
  return { left: rest.left + x + ox * (1 - sx), top: rest.top + y + oy * (1 - sy), width: rest.width * sx, height: rest.height * sy }
}

// How fast the drawn box's sides move (left, top, width and height, px a second) for the channels' speeds.
export function boxSpeed(rest: Box, [ox, oy]: Origin, [x, y, sx, sy]: Morph): Box {
  return { left: x - ox * sx, top: y - oy * sy, width: rest.width * sx, height: rest.height * sy }
}

// The channels' speeds that move the drawn box's sides at `speed`: the size's speed over the resting size, and
// the origin's speed as it is.
export function morphSpeed(rest: Box, [ox, oy]: Origin, speed: Box): Morph {
  const sx = rest.width ? speed.width / rest.width : 0
  const sy = rest.height ? speed.height / rest.height : 0
  return [speed.left + ox * sx, speed.top + oy * sy, sx, sy]
}

// Undoes a parent drawn from `parentRest` at `parentBox` on a box inside it: where that box has to sit before
// the parent's drawing for the two together to land on it.
function unparent(box: Box, parentRest: Box, parentBox: Box): Box {
  const kx = parentBox.width / parentRest.width || 1
  const ky = parentBox.height / parentRest.height || 1
  return {
    left: parentRest.left + (box.left - parentBox.left) / kx,
    top: parentRest.top + (box.top - parentBox.top) / ky,
    width: box.width / kx,
    height: box.height / ky,
  }
}

// The channels for an element inside a parent drawn from `parentRest` at `parentBox`, so that the parent's
// drawing and its own together draw it at `box` and it keeps its own proportions.
export function nested(rest: Box, box: Box, origin: Origin, parentRest: Box, parentBox: Box): Morph {
  return morph(rest, unparent(box, parentRest, parentBox), origin)
}

// Where an element inside a moving parent wants to be drawn when it has no move of its own: at its own size,
// with its origin carried to where the parent's drawing puts it.
export function carried(rest: Box, [ox, oy]: Origin, parentRest: Box, parentBox: Box): Box {
  const kx = parentBox.width / parentRest.width || 1
  const ky = parentBox.height / parentRest.height || 1
  return {
    left: parentBox.left + (rest.left + ox - parentRest.left) * kx - ox,
    top: parentBox.top + (rest.top + oy - parentRest.top) * ky - oy,
    width: rest.width,
    height: rest.height,
  }
}
