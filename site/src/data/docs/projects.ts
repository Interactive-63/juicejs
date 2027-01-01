// Adding Juice JS to a project: the two ways to install it, and the files each kind of project needs.

/** One kind of project. */
export interface Project {
  /** The name of its folder. */
  root: string
  /** The file that is opened first. */
  show: string
  /** Its files in the order a tree lists them. One without code is only named, to show where the others go. */
  files: Record<string, string | null>
  /** What is worth knowing there, with code in backticks. */
  notes: string[]
}

/** How the library is added, each way: what to write and what to know. */
export const INSTALL: Record<'tag' | 'npm', [code: string, words: string]> = {
  tag: ['<script src="juice.js"></script>', 'Download `juice.js` from [the newest release on GitHub](https://github.com/Interactive-63/juicejs/releases/latest) and put it in the same folder as your page. Then add this line before the end of the page. While you build use `juice.dev.js` instead. It is the same script and it says [in the console](#stuck) when a line will not work. Pick this for a plain page, for WordPress or if you have never used npm. There is [a CDN address](#before-you-start) as well.'],
  npm: ['npm install @interactive-63/juicejs', 'Pick this for a project with a build step, such as React or Vite. Type it in a terminal opened in your project’s folder. In VS Code that is Terminal, then New Terminal. You choose which juices to load, so visitors only get the ones you use. TypeScript types are included. The set-up file is below.'],
}

// The set-up file, the same wherever there is a build.
const IMPORTS = `import { define, use } from '@interactive-63/juicejs'
import { bind } from '@interactive-63/juicejs/dom'
import {
  appearance, audio, blends, flow, haptics,
  particles, screen, text, timing, transform,
} from '@interactive-63/juicejs/feedback'
import { press } from '@interactive-63/juicejs/intent'
import { open, travel } from '@interactive-63/juicejs/motion'`
const USING = `// Every fired juice. The ten blends need all but flow.
use(...transform, ...appearance, ...particles, ...text, ...screen)
use(...audio, ...haptics, ...timing, ...flow)

// Attached juices go in by name. Add the ones you want.
use(press, open, travel)

define(blends)`
const SET_UP = `// Loaded once. Take out what your site does not use.
${IMPORTS}

${USING}
bind()`
const WARNINGS = `

// While you build, warns about any line that will not work.
if (import.meta.env.DEV) {
  import('@interactive-63/juicejs/dev').then(({ inspect }) => inspect())
}`

// What each kind of project needs: its files, in the order a tree lists them, and what to know.
export const PROJECTS: Record<string, Project> = {
  'Plain HTML': {
    root: 'my-site',
    show: 'index.html',
    files: {
      'index.html': `<!doctype html>
<html lang="en">
  <head>
    <title>My site</title>
    <link rel="stylesheet" href="style.css">
  </head>
  <body>
    <button juice-press juice-click="tap">Save</button>

    <script src="juice.js"></script>
    <script src="main.js"></script>
  </body>
</html>`,
      'juice.js': null,
      'main.js': `// Only needed for more than attributes.
// Every function is on juice.
juice.define('saved', 'pop(0.2) burst')
juice.feel({ press: { response: 300, bounce: 0.4 } })

document.querySelector('form')?.addEventListener('submit', (event) => {
  juice.play('saved', event.submitter)
})`,
      'style.css': null,
    },
    notes: ['`juice.js` has every juice in it and reads the page by itself. There is nothing to set up.', 'It works on a page you open by double-clicking the file. Only `sound` needs a server, since browsers will not load a sound for a page opened that way.', 'Put your own script after it, so `juice` is there when you call it.'],
  },
  Vite: {
    root: 'my-app',
    show: 'src/juice.js',
    files: {
      'src/juice.js': SET_UP + WARNINGS,
      'src/main.js': `import './juice.js'
import './style.css'`,
      'src/style.css': null,
      'index.html': `<!doctype html>
<html lang="en">
  <body>
    <button juice-press juice-click="tap">Save</button>
    <script type="module" src="/src/main.js"></script>
  </body>
</html>`,
    },
    notes: ['A juice does nothing until it is in `use()`. [What to import](#imports)', 'Any other bundler works the same way. `import.meta.env.DEV` is Vite’s own, so use your bundler’s flag there.'],
  },
  React: {
    root: 'my-app',
    show: 'src/App.jsx',
    files: {
      'src/App.jsx': `import { useRef } from 'react'
import { play } from '@interactive-63/juicejs'

export default function App() {
  const total = useRef(null)

  return (
    <>
      <button juice-press="" juice-click="tap">Save</button>

      <b ref={total}>3 items</b>
      <button juice-press="" onClick={() => play('pop', total.current)}>
        Add one
      </button>
    </>
  )
}`,
      'src/juice.js': SET_UP + WARNINGS,
      'src/main.jsx': `import './juice.js'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(<App />)`,
      'index.html': null,
    },
    notes: ['Write `juice-press=""` and never a bare `juice-press`. React drops an attribute that has no value.', 'State can be the value: `juice-open={String(isOpen)}`', 'Put `juice-travel=""` on a list and it follows React’s own changes, as long as each item has its `key`.', 'A re-render starts nothing again, since only an attribute that has changed is read. Strict Mode is fine too.', 'A list with `juice-reorder` needs a few lines of your own, and so does anything that animates on its way out. [How to do both](#with-your-tools)'],
  },
  'Next.js': {
    root: 'my-app',
    show: 'app/juice.js',
    files: {
      'app/juice.js': `'use client'

// Loaded once. Take out what your site does not use.
import { useEffect } from 'react'
${IMPORTS}

${USING}

export default function Juice() {
  useEffect(() => {
    // While you build, warns about any line that will not work.
    if (process.env.NODE_ENV !== 'production') {
      import('@interactive-63/juicejs/dev').then(({ inspect }) => inspect())
    }
    return bind()
  }, [])
  return null
}`,
      'app/layout.js': `import Juice from './juice'

export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Juice />
      </body>
    </html>
  )
}`,
      'app/page.js': `export default function Page() {
  return <button juice-press="" juice-click="tap">Save</button>
}`,
    },
    notes: ['Write `juice-press=""` and never a bare `juice-press`. React drops an attribute that has no value.', 'Your pages can stay server components. Only `juice.js` runs in the browser.', 'It is in the layout, so it keeps working as people move between pages.', 'It starts once the page has hydrated, so the server and the browser agree on the HTML.', 'The rest of what is said under React holds here too.'],
  },
  Vue: {
    root: 'my-app',
    show: 'src/App.vue',
    files: {
      'src/App.vue': `<script setup>
import { ref } from 'vue'

const isOpen = ref(false)
</script>

<template>
  <button juice-press juice-click="tap" @click="isOpen = !isOpen">
    More
  </button>
  <div :juice-open="isOpen">
    <p>Here is the rest.</p>
  </div>
</template>`,
      'src/juice.js': SET_UP + WARNINGS,
      'src/main.js': `import './juice.js'
import { createApp } from 'vue'
import App from './App.vue'

createApp(App).mount('#app')`,
      'index.html': null,
    },
    notes: ['Attributes go straight in the template with nothing extra.', 'Bind state to a value with a colon: `:juice-open="isOpen"`', 'Put `juice-travel` on the element that holds a `v-for` and its items glide when the list changes.'],
  },
  SvelteKit: {
    root: 'my-app',
    show: 'src/routes/+layout.svelte',
    files: {
      'src/lib/juice.js': SET_UP + WARNINGS,
      'src/routes/+layout.svelte': `<script>
  import { onMount } from 'svelte'

  let { children } = $props()

  onMount(() => {
    import('$lib/juice.js')
  })
</script>

{@render children()}`,
      'src/routes/+page.svelte': `<script>
  let isOpen = $state(false)
</script>

<button data-juice-press data-juice-click="tap"
  onclick={() => (isOpen = !isOpen)}>
  More
</button>
<div data-juice-open={isOpen}>
  <p>Here is the rest.</p>
</div>`,
    },
    notes: ['Use the `data-juice-` spelling. Svelte’s type check refuses attributes it does not know.', 'Load it from `onMount`, so it only runs in the browser.'],
  },
  Astro: {
    root: 'my-site',
    show: 'src/layouts/Layout.astro',
    files: {
      'src/juice.js': SET_UP + WARNINGS,
      'src/layouts/Layout.astro': `<!doctype html>
<html lang="en">
  <body>
    <slot />
    <script>
      import '../juice.js'
    </script>
  </body>
</html>`,
      'src/pages/index.astro': `---
import Layout from '../layouts/Layout.astro'
---

<Layout>
  <button juice-press juice-click="tap">Save</button>
</Layout>`,
    },
    notes: ['One import in the layout covers every page that uses it.', 'React, Vue and Svelte parts on the page are read too. They follow their own notes for how an attribute is written.'],
  },
  'WordPress and PHP': {
    root: 'my-theme',
    show: 'functions.php',
    files: {
      'js/juice.js': null,
      'front-page.php': `<?php get_header(); ?>

<button juice-press juice-click="tap">
  <?php echo esc_html( 'Save' ); ?>
</button>

<?php get_footer(); ?>`,
      'functions.php': `<?php
// Loads Juice JS on every page of the theme.
add_action( 'wp_enqueue_scripts', function () {
  wp_enqueue_script(
    'juice',
    get_template_directory_uri() . '/js/juice.js',
    array(),
    null,
    true
  );
} );`,
      'style.css': null,
    },
    notes: ['Laravel, Rails, Django and the rest are the same idea. Put `juice.js` where your public files live and add one script tag to the main template.', 'While you build, put `juice.dev.js` in the same folder and load that instead. It says [in the console](#stuck) when a line will not work.', 'HTML sent later by htmx, Turbo or Livewire is picked up by itself.', 'Elementor and caching plugins are fine. [What to know about each](#with-your-tools)'],
  },
}
