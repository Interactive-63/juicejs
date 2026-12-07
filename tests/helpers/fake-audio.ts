// Stand-ins for the Web Audio pieces, fetch, the visitor's gesture and the document's listeners the audio juices
// use, so their rules run in Node: contexts whose state the test sets, recording every node made, the values
// set on it and its starts. Real sound is covered by the browser suite.

export interface FakeParam {
  value: number
  /** Every scheduled change: its kind, value and time in seconds. */
  events: [kind: string, value: number, time: number][]
  setValueAtTime(value: number, time: number): FakeParam
  linearRampToValueAtTime(value: number, time: number): FakeParam
  exponentialRampToValueAtTime(value: number, time: number): FakeParam
}

export interface FakeNode {
  kind: 'gain' | 'oscillator' | 'source' | 'panner' | 'destination'
  /** The nodes this one feeds. */
  outputs: FakeNode[]
  gain: FakeParam
  frequency: FakeParam
  playbackRate: FakeParam
  pan: FakeParam
  type?: string
  buffer?: unknown
  /** The times it was started at, in seconds. */
  starts: number[]
  /** The times it was told to stop at, in seconds. */
  stops: number[]
  onended: (() => void) | null
  connect(node: FakeNode): FakeNode
  start(time?: number): void
  stop(time?: number): void
}

export interface FakeContext {
  state: 'running' | 'suspended'
  currentTime: number
  destination: FakeNode
  resume(): Promise<void>
}

export interface FakeAudio {
  readonly contexts: FakeContext[]
  /** Every node made, in order, the master gain first. */
  readonly nodes: FakeNode[]
  /** What navigator.userActivation.hasBeenActive reports; undefined removes the API. */
  activated: boolean | undefined
  /** The state each new context starts in. Suspended ones run only when run() is called. */
  startState: 'running' | 'suspended'
  /** Files that fail to load, by URL. */
  failing: Set<string>
  /** Files held back until released, by URL. */
  held: Set<string>
  /** The listeners on the document, by event type. */
  readonly listeners: Map<string, EventListener>
  /** Starts every context waiting to resume, then lets promise callbacks run. */
  run(): Promise<void>
  /** Lets a held file arrive, then lets promise callbacks run. */
  release(url: string): Promise<void>
  /** The started nodes of a kind. */
  started(kind: FakeNode['kind']): FakeNode[]
}

// Lets every pending promise callback run.
function settle(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0))
}

// An audio parameter that records what is scheduled on it.
function param(value: number): FakeParam {
  const p: FakeParam = {
    value,
    events: [],
    setValueAtTime: (v, t) => (p.events.push(['set', v, t]), p),
    linearRampToValueAtTime: (v, t) => (p.events.push(['linear', v, t]), p),
    exponentialRampToValueAtTime: (v, t) => (p.events.push(['exponential', v, t]), p),
  }
  return p
}

// Installs AudioContext, OfflineAudioContext, fetch, navigator and the document's listeners. Call after
// fakeAnimations(), whose document it adds to.
export function fakeAudio(): FakeAudio {
  const contexts: FakeContext[] = []
  const nodes: FakeNode[] = []
  const waiting: (() => void)[] = []
  const arrivals = new Map<string, () => void>()
  const listeners = new Map<string, EventListener>()

  // A node of the given kind, recorded.
  const node = (kind: FakeNode['kind']): FakeNode => {
    const n: FakeNode = {
      kind,
      outputs: [],
      gain: param(1),
      frequency: param(440),
      playbackRate: param(1),
      pan: param(0),
      starts: [],
      stops: [],
      onended: null,
      connect: (to) => (n.outputs.push(to), to),
      start: (time = 0) => void n.starts.push(time),
      stop: (time = 0) => void n.stops.push(time),
    }
    if (kind != 'destination') nodes.push(n)
    return n
  }

  const audio: FakeAudio = {
    contexts,
    nodes,
    activated: true,
    startState: 'running',
    failing: new Set(),
    held: new Set(),
    listeners,
    async run() {
      for (const context of contexts) context.state = 'running'
      for (const wake of waiting.splice(0)) wake()
      await settle()
    },
    async release(url) {
      arrivals.get(url)?.()
      await settle()
    },
    started: (kind) => nodes.filter((n) => n.kind == kind && n.starts.length),
  }

  // A constructor function, so the code under test can call it with new.
  const AudioContext = function () {
    const context = {
      state: audio.startState,
      currentTime: 0,
      destination: node('destination'),
      resume: () =>
        context.state == 'running' ? Promise.resolve() : new Promise<void>((resolve) => waiting.push(resolve)),
      createGain: () => node('gain'),
      createOscillator: () => node('oscillator'),
      createBufferSource: () => node('source'),
      createStereoPanner: () => node('panner'),
    }
    contexts.push(context)
    return context
  }
  const OfflineAudioContext = function () {
    return { decodeAudioData: (data: { url: string }) => Promise.resolve({ decoded: data.url }) }
  }
  // Answers with the URL as its bytes, failing or held back as the test says.
  const fetch = (url: string) => {
    if (audio.failing.has(url)) return Promise.reject(new TypeError(`Failed to fetch ${url}`))
    const response = { arrayBuffer: () => Promise.resolve({ url }) }
    return audio.held.has(url) ? new Promise((resolve) => arrivals.set(url, () => resolve(response))) : Promise.resolve(response)
  }
  const navigator = {
    get userActivation() {
      return audio.activated == null ? undefined : { hasBeenActive: audio.activated }
    },
  }
  Object.assign(globalThis, { AudioContext, OfflineAudioContext, fetch })
  Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true, writable: true })
  Object.assign((globalThis as unknown as { document: object }).document, {
    addEventListener: (type: string, listener: EventListener) => listeners.set(type, listener),
    removeEventListener: (type: string) => listeners.delete(type),
  })
  return audio
}

// Removes the stand-ins so a later test file starts from plain Node.
export function removeAudioFakes(): void {
  for (const name of ['AudioContext', 'OfflineAudioContext', 'fetch', 'navigator']) {
    delete (globalThis as Record<string, unknown>)[name]
  }
}
