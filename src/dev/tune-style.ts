// The tuning panel's one stylesheet, written into its shadow root: an orange tray of spring pads, tumblers and droplet
// buttons built from the brand's tokens. It loads no fonts: Gabarito and Shrikhand when the page has them, the system's
// sans otherwise.

const LASSI = '#FFECBE'
const LASSI_HOVER = '#FFE2A3'
const LASSI_PALE = '#FFD98A'
const LASSI_DEEP = '#DB9A26'
const ORANGE = '#FF9E2C'
const ORANGE_HOVER = '#FFB357'
const ORANGE_PRESS = '#EB8413'
const BURNT = '#C93A14'
const BURNT_JUICE = '#9E2A0B'
const PLUM = '#2B0F2A'
const PLUM_MUTED = '#6A3B3A'
const PLUM_FAINT = 'rgba(43, 15, 42, 0.13)'
const YOGHURT = '#FFFAEC'
const YOGHURT_PRESS = '#FFF0CC'

const DROP = '999px 999px 999px 14px'
const DROP_HOVER = '999px 999px 14px 999px'
const CARD = '2.4rem 3rem 2.6rem 2.1rem'
const FIELD = '1.4rem 1.6rem 1.3rem 1.5rem'
const BOUNCE = 'cubic-bezier(.34, 1.8, .5, 1)'
const RISE = 'cubic-bezier(.22, 1.35, .4, 1)'
// The wave that tops the juice rising inside a droplet button.
const WAVE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 14' preserveAspectRatio='none'%3E%3Cpath d='M0 7 Q15 0 30 7 T60 7 V14 H0Z'/%3E%3C/svg%3E")`
const BODY_FONT = 'Gabarito, system-ui, sans-serif'
const DISPLAY_FONT = 'Shrikhand, Gabarito, system-ui, sans-serif'
// The tray's width on a wide screen, and the screen width under which it spans the screen.
const TRAY_WIDTH_PX = 430
const NARROW_PX = 480
const THUMB_PX = 22
const TRACK_PX = 10

export const STYLE = `
:host {
  all: initial;
  position: fixed;
  right: 16px;
  bottom: 16px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  width: min(${TRAY_WIDTH_PX}px, calc(100vw - 32px));
  max-height: calc(100vh - 32px);
  --max: calc(100vh - 32px);
  font: 400 15px/1.45 ${BODY_FONT};
  color: ${PLUM};
}
@media (max-width: ${NARROW_PX}px) {
  :host { left: 8px; right: 8px; bottom: 8px; width: auto; max-height: 75vh; --max: 75vh; }
}
:host([data-collapsed]) { left: auto; right: 16px; bottom: 16px; width: auto; max-height: none; }
:host([data-still]) *, :host([data-still]) *::before, :host([data-still]) *::after { transition: none !important; }
*, *::before, *::after { box-sizing: border-box; min-width: 0; }
[hidden] { display: none !important; }
:focus-visible { outline: 3px solid ${PLUM}; outline-offset: 4px; }

.panel { display: flex; flex-direction: column; max-height: var(--max); min-height: 0; overflow: hidden; background: ${ORANGE}; border-radius: ${CARD}; }
.bar { display: flex; align-items: center; gap: 8px; padding: 14px 14px 8px 22px; }
.title { flex: 1; margin: 0; font: 400 28px/1.05 ${DISPLAY_FONT}; }
kbd { font: 600 13px/1 ${BODY_FONT}; color: ${PLUM_MUTED}; background: ${LASSI_PALE}; border-radius: 8px; padding: 5px 7px; }
.body { flex: 1 1 auto; min-height: 0; overflow-y: auto; display: grid; align-content: start; gap: 12px; padding: 4px 16px 16px; }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 12px 16px; background: ${ORANGE_PRESS}; }
.status { flex-basis: 100%; margin: 0; }
.status:empty { display: none; }
.code { flex-basis: 100%; width: 100%; height: 9em; max-height: 180px; margin: 0; padding: 12px 14px; resize: vertical; font: 14px/1.5 ui-monospace, Consolas, monospace; color: ${YOGHURT}; background: ${PLUM}; border: 0; border-radius: 18px; }
.sec { margin: 8px 4px 0; font: 800 16px/1.2 ${BODY_FONT}; }

.btn { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 10px 20px; border: 0; border-radius: ${DROP}; font: 600 16px/1 ${BODY_FONT}; color: ${YOGHURT}; background: ${BURNT}; cursor: pointer; overflow: hidden; isolation: isolate; transition: transform .56s ${BOUNCE}, border-radius .34s ${BOUNCE}; -webkit-tap-highlight-color: transparent; }
.btn .rise { position: absolute; left: -5%; right: -5%; top: 0; height: 120%; z-index: -1; background: ${BURNT_JUICE}; transform: translateY(105%); transition: transform .52s ${RISE}; -webkit-mask: ${WAVE} 0 0 / 50% 14px repeat-x, linear-gradient(#000 0 0) 0 100% / 100% calc(100% - 13px) no-repeat; mask: ${WAVE} 0 0 / 50% 14px repeat-x, linear-gradient(#000 0 0) 0 100% / 100% calc(100% - 13px) no-repeat; }
.btn:hover { transform: translateY(-4px); border-radius: ${DROP_HOVER}; }
.btn:hover .rise { transform: translateY(-12%); }
.btn.o { background: ${ORANGE}; color: ${PLUM}; }
.btn.o .rise { background: ${ORANGE_PRESS}; }
.btn.y { background: ${YOGHURT}; color: ${PLUM}; }
.btn.y .rise { background: ${LASSI_PALE}; }
.btn.sm { min-height: 40px; padding: 8px 16px; font-size: 15px; }
.btn.icon { width: 44px; padding: 0; }
.btn[aria-pressed='true'] { background: ${PLUM}; color: ${YOGHURT}; }
.btn[aria-pressed='true'] .rise { background: ${PLUM_MUTED}; }
.btn svg { width: 18px; height: 18px; flex: none; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }

.axis { display: flex; justify-content: space-between; margin: 0; font-size: 13px; }
.pads { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; }
.padw { display: grid; gap: 4px; align-content: start; }
.pad { all: unset; box-sizing: border-box; position: relative; display: block; width: 100%; aspect-ratio: 1; border-radius: 18px; background: ${YOGHURT} linear-gradient(${PLUM_FAINT}, ${PLUM_FAINT}) 50% 0 / 2px 100% no-repeat; cursor: crosshair; }
.pad::after { content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 2px; background: ${PLUM_FAINT}; }
.pad:focus-visible { outline: 3px solid ${PLUM}; outline-offset: 4px; }
.drop { position: absolute; left: 0; top: 0; z-index: 1; width: 20px; height: 20px; border-radius: ${DROP}; background: ${BURNT}; pointer-events: none; }
.name { font-weight: 800; }
.reads { font-size: 12px; line-height: 1.3; }
.boxes { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; font-size: 13px; }
.boxes input { width: 4.6em; }
.rep { margin: 0; font-size: 13px; line-height: 1.3; }

.tums { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.tum { position: relative; display: grid; justify-items: center; align-content: start; gap: 4px; text-align: center; font-size: 14px; }
.tum .glass { position: relative; width: 46px; height: 92px; overflow: hidden; border-radius: 10px 10px 22px 22px; background: ${YOGHURT}; }
.tum .lvl { position: absolute; left: 0; right: 0; bottom: 0; height: var(--p, 0%); background: ${BURNT}; transition: height .52s ${RISE}; }
.tum input[type='range'] { position: absolute; left: 50%; top: 0; width: 46px; height: 92px; margin-left: -23px; opacity: 0; writing-mode: vertical-lr; direction: rtl; cursor: ns-resize; }
.tum:has(input[type='range']:focus-visible) .glass { outline: 3px solid ${PLUM}; outline-offset: 4px; }
.tum input[type='number'] { width: 100%; max-width: 5.4em; }

input[type='number'], input[type='text'], select { font: 600 15px/1 ${BODY_FONT}; color: ${PLUM}; background: ${YOGHURT}; border: 2px solid ${LASSI_DEEP}; border-radius: ${FIELD}; padding: 5px 10px; }
input[type='number']:hover, input[type='text']:hover, select:hover { border-color: ${ORANGE}; }
input[type='number'] { text-align: right; }
input[type='checkbox'] { accent-color: ${BURNT}; width: 18px; height: 18px; margin: 0; }
input[type='range'] { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 30px; margin: 0; background: transparent; cursor: pointer; --p: 50%; }
input[type='range']::-webkit-slider-runnable-track { height: ${TRACK_PX}px; border-radius: 999px; background: linear-gradient(${ORANGE}, ${ORANGE}) 0 / var(--p) 100% no-repeat, ${LASSI_PALE}; }
input[type='range']::-moz-range-track { height: ${TRACK_PX}px; border-radius: 999px; background: ${LASSI_PALE}; }
input[type='range']::-moz-range-progress { height: ${TRACK_PX}px; border-radius: 999px; background: ${ORANGE}; }
input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: ${THUMB_PX}px; height: ${THUMB_PX}px; margin-top: -6px; border: 0; border-radius: ${DROP}; background: ${BURNT}; transition: border-radius .34s ${BOUNCE}; }
input[type='range']::-moz-range-thumb { width: ${THUMB_PX}px; height: ${THUMB_PX}px; border: 0; border-radius: ${DROP}; background: ${BURNT}; }
input[type='range']:hover::-webkit-slider-thumb { border-radius: ${DROP_HOVER}; }
input[type='range']:disabled { opacity: .5; cursor: default; }

.card { display: grid; gap: 10px; padding: 12px; background: ${YOGHURT}; border-radius: 22px 26px 20px 24px; }
.card-head { display: flex; align-items: center; gap: 10px; }
.sample { display: grid; flex: 1; place-items: center; height: 64px; border-radius: 14px; background: ${LASSI_HOVER}; font-weight: 800; }
.entry { display: grid; gap: 4px; padding-top: 8px; border-top: 2px solid ${LASSI_HOVER}; }
.entry-name { font-weight: 800; }
.group-label { margin-top: 4px; font-size: 13px; font-weight: 800; color: ${PLUM_MUTED}; }
.setting { display: grid; grid-template-columns: 6.5em 1fr; gap: 4px 8px; align-items: center; font-size: 14px; }
.setting > span { overflow-wrap: anywhere; font-weight: 600; }
.field { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.field input[type='range'] { flex: 1 1 80px; min-width: 60px; }
.field input[type='number'] { width: 5.4em; }
.field input[type='text'] { flex: 1 1 8em; }
.step { margin-top: 8px; padding-top: 8px; border-top: 2px dashed ${LASSI_DEEP}; font-size: 13px; color: ${PLUM_MUTED}; }
.note { margin: 4px 0; font-size: 14px; }
.more summary { min-height: 32px; cursor: pointer; font-weight: 800; }
`
