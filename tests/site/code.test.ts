// Code as the docs show it: the script tag's form of a script, its colours, and a project's files as a tree.
import { describe, expect, it } from 'vitest'
import { colour, forTag, treeOf } from '../../site/src/docs/code'

describe('forTag', () => {
  it('takes the imports off and calls each function on juice', () => {
    expect(forTag("import { play } from '@interactive-63/juicejs'\n\nplay('pop', button)")).toBe("juice.play('pop', button)")
  })

  it('takes names from every import', () => {
    const code = "import { feel, play } from '@interactive-63/juicejs'\nimport { move } from '@interactive-63/juicejs/motion'\n\nfeel({})\nplay('pop', a)\nmove(a).to({ x: 1 })"
    expect(forTag(code)).toBe("juice.feel({})\njuice.play('pop', a)\njuice.move(a).to({ x: 1 })")
  })

  it('leaves a name alone where it is not a call to the library', () => {
    const code = "import { play } from '@interactive-63/juicejs'\n\nrun.play()\nconst play_later = 'play()'\nreplay()\nplay('pop', a)"
    expect(forTag(code)).toBe("run.play()\nconst play_later = 'play()'\nreplay()\njuice.play('pop', a)")
  })

  it('leaves script that imports nothing as it is', () => {
    expect(forTag("list.append(list.firstElementChild)")).toBe("list.append(list.firstElementChild)")
  })
})

describe('colour', () => {
  it('never lets code become part of the page', () => {
    const html = colour('</code><img src=x onerror="alert(1)"><!-- <b> -->')
    expect(html.replace(/<span class="(quiet|ours|word)">|<\/span>/g, '')).not.toMatch(/[<>]/)
  })

  it('changes nothing but the colours', () => {
    const code = `<button juice-click="pop">Save</button>\n// play('pop')\nimport { play } from '@interactive-63/juicejs'`
    const read = colour(code).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    expect(read).toBe(code)
  })

  it('marks what belongs to Juice JS', () => {
    expect(colour('<ul juice-travel>')).toContain('<span class="ours">juice-travel</span>')
  })
})

describe('treeOf', () => {
  it('lists a folder once, before the files in it', () => {
    const rows = treeOf([{ path: 'src/juice.js', opens: true }, { path: 'src/style.css', opens: false }, { path: 'index.html', opens: true }])
    expect(rows.map(({ path, depth, isFile, opens }) => [path, depth, isFile, opens])).toEqual([
      ['src', 0, false, false],
      ['src/juice.js', 1, true, true],
      ['src/style.css', 1, true, false],
      ['index.html', 0, true, true],
    ])
  })
})
