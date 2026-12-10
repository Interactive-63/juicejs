// The named blends, as plain data: define(blends) makes each playable by name. A juice a blend names that is not
// registered is skipped, so `tap` without the audio group is just the pop.

/** One juice of a blend: its type and its settings. */
type Juice = { type: string; [setting: string]: unknown }

export const blends: Record<string, Juice[]> = {
  // A click on a button.
  tap: [
    { type: 'pop', amount: 0.06 },
    { type: 'blip', note: 'high', volume: 0.1 },
  ],
  // A completed action.
  success: [
    { type: 'pop', amount: 0.1 },
    { type: 'burst', count: 10 },
    { type: 'blip', note: 'mid', slide: 1.5 },
    { type: 'vibrate', pattern: 10 },
  ],
  // An invalid field, a refused action.
  nope: [
    { type: 'shake', amp: 6 },
    { type: 'blip', note: 'low', wave: 'square', volume: 0.12 },
    { type: 'vibrate', pattern: '10,40,10' },
  ],
  // A heavy landing.
  thud: [
    { type: 'punch', y: 8 },
    { type: 'screenShake', amp: 4, duration: 180 },
    { type: 'freeze', duration: 40 },
    { type: 'blip', note: 'low', slide: 0.6 },
    { type: 'vibrate', pattern: 20 },
  ],
  // A milestone.
  celebrate: [
    { type: 'pop', amount: 0.15 },
    { type: 'confetti' },
    { type: 'blip', note: 'high', slide: 1.5, duration: 160 },
  ],
  // Draws the eye, on load or in a hold.
  attention: [{ type: 'wiggle', decay: false, repeat: Infinity, repeatDelay: 2500 }],
  // A live or waiting state.
  pulse: [{ type: 'scale', amount: 0.04, duration: 1200, attack: 600, ease: 'ease-in-out', repeat: Infinity }],
  // An entrance on inview; enter(y:0, x:-16) slides in from the left.
  enter: [
    { type: 'fade', to: 0, mode: 'from', duration: 'arrive', ease: 'circ' },
    { type: 'shift', y: 16, mode: 'from', duration: 'arrive', ease: 'circ' },
  ],
  // Collecting or adding something.
  pickup: [{ type: 'pop' }, { type: 'sparks' }, { type: 'floatText' }],
  // Removing an item: the host removes the node once the run has finished.
  dismiss: [
    { type: 'squash', amount: 0.1 },
    { type: 'pause', duration: 0 },
    { type: 'fade', to: 0, mode: 'to', duration: 160 },
  ],
}
