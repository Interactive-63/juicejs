// The ten kinds of juice, each a page of the docs.

/** One kind of juice. */
export interface Kind {
  id: string
  name: string
  /** The entry its juices are imported from. */
  from: string
  /** The names the library gives the sets that are registered together. Without one, each juice is registered by name. */
  groups?: string[]
  juices: string[]
  say: string
}

export const KINDS: Kind[] = [
  { id: 'panels-and-lists', name: 'Panels and lists', from: '@interactive-63/juicejs/motion', juices: ['open', 'travel', 'become', 'smooth', 'follow'], say: 'For things that open up or change places. They stay on their element and each one is an attribute of its own.' },
  { id: 'pointer-and-typing', name: 'Pointer, touch and typing', from: '@interactive-63/juicejs/intent', juices: ['press', 'hold', 'drag', 'reorder', 'magnetic', 'tilt', 'near', 'edge', 'intent', 'linger', 'toward', 'quiet', 'patience'], say: 'For what a hand is doing. They stay on their element and each one is an attribute of its own.' },
  { id: 'move-and-bounce', name: 'Move and bounce', groups: ['transform'], from: '@interactive-63/juicejs/feedback', juices: ['pop', 'punch', 'squash', 'shake', 'wiggle', 'lift', 'shift', 'rotate', 'scale'], say: 'The ones you will use most. They move an element and always leave it where it was.' },
  { id: 'colour-and-light', name: 'Colour and light', groups: ['appearance'], from: '@interactive-63/juicejs/feedback', juices: ['fade', 'tint', 'flash', 'flicker', 'blur', 'glow', 'draw', 'reveal'], say: 'For marking something without moving it. Most of them play in full even for people who ask for less motion.' },
  { id: 'particles', name: 'Particles', groups: ['particles'], from: '@interactive-63/juicejs/feedback', juices: ['burst', 'confetti', 'sparks'], say: 'Thrown from where you pressed. They are drawn over the page and never change its layout.' },
  { id: 'words-and-numbers', name: 'Words and numbers', groups: ['text'], from: '@interactive-63/juicejs/feedback', juices: ['countUp', 'roll', 'scramble', 'floatText'], say: 'For text that changes. The first three need an element that holds only text.' },
  { id: 'whole-screen', name: 'The whole screen', groups: ['screen'], from: '@interactive-63/juicejs/feedback', juices: ['screenShake', 'zoom', 'screenFlash', 'vignette'], say: 'For the big moments. Put `juice-channel="screen"` on the element that holds your page and these play on it.' },
  { id: 'sound-and-vibration', name: 'Sound and vibration', groups: ['audio', 'haptics'], from: '@interactive-63/juicejs/feedback', juices: ['sound', 'blip', 'vibrate'], say: 'Sound is off until you turn it on with `config({ sound: true })`. These examples have done that already. Felt nothing from `vibrate`? Turn up touch haptics in your phone’s settings.' },
  { id: 'time', name: 'Time', groups: ['timing'], from: '@interactive-63/juicejs/feedback', juices: ['freeze', 'timeScale'], say: 'For making a hit feel heavier. They slow or hold everything Juice JS is moving, so play them beside something else.' },
  { id: 'classes-and-callbacks', name: 'Classes and callbacks', groups: ['flow'], from: '@interactive-63/juicejs/feedback', juices: ['toggleClass', 'setVar', 'event', 'call'], say: 'For handing over to your own code partway through a line.' },
]
