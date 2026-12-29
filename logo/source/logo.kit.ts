/**
 * The Juice JS logo and its badge in SVG Tweener. The timeline opens with the entrance, then holds one short
 * stretch for each letter: sprung tall, at rest, pressed flat. Nothing plays those stretches by
 * themselves. A Juice JS spring moves the playhead through one, so a press can be held or let go at
 * any point. Markers name where each letter is at rest and where it is flat.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DrawingSpec, TrackSpec } from 'svg-tweener-kit';

const HERE = dirname(fileURLToPath(import.meta.url));

type Shapes = Record<string, string>;
/** What poses.py wrote: every layer at rest, and with each letter tall and flat. */
const { tall: TALL, rest, poses, badge } = JSON.parse(readFileSync(join(HERE, 'poses.json'), 'utf8')) as {
  tall: number;
  rest: Shapes;
  poses: Record<string, { moves: string[]; flat: Shapes; tall: Shapes }>;
  badge: { rest: string; flat: string; tall: string };
};
const LAYERS = Object.keys(rest);
const LETTERS = Object.keys(poses);

/** The entrance: each letter shoots up this long after the one before it. */
const STAGGER = 55;
const SHOOT = 200;
const SETTLE = 190;
const ENTERED = (LETTERS.length - 1) * STAGGER + SHOOT + SETTLE;
/** The dot is thrown up by its letter, hangs, and lands the moment the last letter has settled. */
const DOT_UP = 270;
const DOT_DOWN = 230;
const DOT_LEAVES = ENTERED - DOT_DOWN - DOT_UP;
const DOT_THROW = -190;
const DOT_INSIDE = 230;

/** A letter's stretch of the timeline: into the tall pose, then through rest to flat, then back. */
const TO_TALL = 100;
const FROM_REST = 250;
const BACK = 190;
const REST_AT = TO_TALL + Math.round(-TALL * FROM_REST);
const FLAT_AT = REST_AT + FROM_REST;
const STRETCH = FLAT_AT + BACK;
const starts = (letter: string): number => ENTERED + LETTERS.indexOf(letter) * STRETCH;

/** The spring gives the timing, so the shapes in a stretch follow the playhead evenly. */
const EVEN = { type: 'linear' } as const;
/** Every shape has the same curves in the same order, so they are matched as they are drawn. */
const shape = (d: string) => ({ d, align: { shift: 0, reverse: false } });

/** One layer's shapes: only in the stretches of the letters that move it. */
function shapes(el: string): TrackSpec {
  const at = new Map<number, string>([[0, rest[el]!]]);
  for (const letter of LETTERS) {
    const { moves, flat, tall } = poses[letter]!;
    if (!moves.includes(el)) continue;
    const start = starts(letter);
    at.set(start, rest[el]!).set(start + TO_TALL, tall[el]!).set(start + FLAT_AT, flat[el]!).set(start + STRETCH, rest[el]!);
    // The dot is thrown further than its letter stretches, so its rest is a keyframe of its own.
    if (el === 'dot' && letter === 'i') at.set(start + REST_AT, rest[el]!);
  }
  const frames = [...at].sort(([a], [b]) => a - b);
  return { el, prop: 'morph', frames: frames.map(([time, d], i) => ({ time, value: shape(d), ...(i < frames.length - 1 && { easing: EVEN }) })) };
}

/** A letter shoots up thin from the line it stands on, goes past its height once and settles. */
function shootUp(letter: string, i: number): TrackSpec {
  const from = i * STAGGER;
  return {
    el: letter,
    prop: 'scale',
    frames: [
      { time: from, value: { x: 0.7, y: 0 }, easing: 'cubic-out' },
      { time: from + SHOOT, value: { x: 0.93, y: 1.16 }, easing: 'sine-in-out' },
      { time: from + SHOOT + SETTLE, value: { x: 1, y: 1 } },
    ],
  };
}

export const drawings: DrawingSpec[] = [
  {
    id: 'juice-js-logo',
    artwork: { file: join(HERE, 'word.svg') },
    elements: Object.fromEntries(LETTERS.map((l) => [l, { origin: { x: 45, y: 100 } }])),
    tracks: [
      ...LAYERS.map(shapes),
      ...LETTERS.map(shootUp),
      {
        el: 'dot',
        prop: 'translate',
        frames: [
          { time: DOT_LEAVES, value: { x: -20, y: DOT_INSIDE }, easing: 'cubic-out' },
          { time: DOT_LEAVES + DOT_UP, value: { x: 14, y: DOT_THROW }, easing: 'quad-in' },
          { time: ENTERED, value: { x: 0, y: 0 } },
        ],
      },
      {
        el: 'dot',
        prop: 'scale',
        frames: [
          { time: DOT_LEAVES, value: { x: 0, y: 0 }, easing: 'cubic-out' },
          { time: DOT_LEAVES + DOT_UP, value: { x: 1, y: 1 } },
        ],
      },
    ],
    markers: [
      { name: 'in', time: ENTERED },
      ...LETTERS.flatMap((l) => [
        { name: l, time: starts(l) + REST_AT },
        { name: `${l} flat`, time: starts(l) + FLAT_AT },
      ]),
    ],
    scene: { duration: ENTERED + LETTERS.length * STRETCH, trigger: { type: 'none' } },
    export: { codeType: 'css-js', sceneName: 'juice-js-logo', accessibleTitle: 'Juice JS' },
    // The letters are not there until the entrance brings them in.
    acceptChecks: ['rest-still'],
    // The stretches are poses for a spring to move through, so all the letters keep to one playhead.
    ignoredMotionChecks: ['lockstep'],
  },
  {
    // The badge is one stretch and nothing else: its J moves inside the droplet, which holds still.
    id: 'juice-js-badge',
    artwork: { file: join(HERE, 'badge.svg') },
    tracks: [
      {
        el: 'J',
        prop: 'morph',
        frames: [
          { time: 0, value: shape(badge.rest), easing: EVEN },
          { time: TO_TALL, value: shape(badge.tall), easing: EVEN },
          { time: FLAT_AT, value: shape(badge.flat), easing: EVEN },
          { time: STRETCH, value: shape(badge.rest) },
        ],
      },
    ],
    markers: [
      { name: 'in', time: 0 },
      { name: 'J', time: REST_AT },
      { name: 'J flat', time: FLAT_AT },
    ],
    scene: { duration: STRETCH, trigger: { type: 'none' } },
    export: { codeType: 'css-js', sceneName: 'juice-js-badge', accessibleTitle: 'Juice JS' },
  },
];
