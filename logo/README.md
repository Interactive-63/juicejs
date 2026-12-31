# The Juice JS logo

"Juice JS" in fat soft letters pressed together until they dent each other. It is drawn for the name, so there is no font to install.

| File | What it is |
| --- | --- |
| `juice-js-logo.svg`, `juice-js-badge.svg` | The still logo, and the "J" in its droplet for small places such as a browser tab |
| `juice-js-link-preview.png` | The logo on cream, 1200 by 630, which a chat app or a social network shows beside a link to the site |
| `juice-js-logo.tweener`, `juice-js-badge.tweener` | The animated versions, to open in SVG Tweener |
| `juice-js-logo.html`, `juice-js-badge.html` | Their exports, to put in a page |
| `squish.js` | The juice that presses a letter, and `enter()`, which plays the entrance |
| `source/` | The scripts that draw it |

## Licence

The logo and badge are not covered by the MIT licence that Juice JS has. Everything in this folder is copyright 2026 Interactive 63, all rights reserved.

## Colours

Burnt red `#C93A14` on cream `#FFECBE`, or cream `#FFFAEC` on burnt red for dark places. In the badge the droplet is red and the "J" is cream.

## Putting it in a page

Load Juice JS as one script, put the export inside the element, and load `squish.js` before the page's juices are bound:

```html
<a href="/" juice-press juice-squish aria-label="Juice JS">
  <!-- the contents of juice-js-logo.html -->
</a>
```

The badge takes a looser spring: `juice-squish="540, 0.55"`. Call `enter(element)` once the page has loaded to play the entrance. Under reduced motion the logo stays still.

## How the motion works

The timeline in SVG Tweener holds the entrance, then one short stretch for each letter: sprung tall, at rest, pressed flat. Nothing plays those stretches by themselves. `squish.js` moves the playhead through one on a Juice JS spring, so a press can be held, cut short or moved to another letter without a jump.

## Drawing it again

Needs Python with NumPy and SciPy, and SVG Tweener's kit.

1. `python source/packed.py` draws the lettering and fits it with curves (`packed.json`).
2. `python source/poses.py` works out every pressed shape (`poses.json`) and writes the still files.
3. In SVG Tweener, `npm run kit -- build <this folder>/source/logo.kit.ts --out <a folder>` writes the `.tweener` files and their exports. Copy them here.

A `.tweener` changed by hand in the editor is not carried back to `source/`, so step 3 would undo the change.
