import { describe, it, expect } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const dir = join(__dirname, '../docs/guide')
const files = readdirSync(dir).filter(f => f.endsWith('.md'))
const read = (f: string) => readFileSync(join(dir, f), 'utf8')
const reference = read('reference.md')
const source = (f: string) => readFileSync(join(__dirname, '../src/core', f), 'utf8')

/** The names at the first level of an interface. */
function namesIn(code: string, name: string): string[] {
  const body = code.split(`export interface ${name} {`)[1].split('\n}')[0]
  return [...body.matchAll(/^  (?:readonly )?(\w+)\??[(:]/gm)].map(m => m[1])
}

describe('docs/guide', () => {
  const types = source('types.ts')
  const missing = (names: string[]) => names.filter(n => !new RegExp('`' + n + '\\b').test(reference))

  it.each(['Row', 'EmbossEvents', 'Scale', 'EmbossExtension'])('names every part of %s', name => {
    const names = namesIn(types, name)
    expect(names.length).toBeGreaterThan(5)
    expect(missing(names)).toEqual([])
  })

  it('names every method and setting', () => {
    expect(missing(namesIn(types, 'EmbossInstance').filter(n => n !== 'state' && n !== 'rows'))).toEqual([])
    const settings = namesIn(source('index.ts'), 'EmbossConfig')
    expect(settings).toContain('readOnly')
    expect(missing(settings)).toEqual([])
  })

  it('has the colors the themes have', () => {
    for (const [theme, column] of [['grayscale', 1], ['dark', 2]] as const) {
      for (const [, name, value] of new Map([...source(`themes/${theme}.css`).matchAll(/^  (--emboss-[\w-]+): (.+);/gm)].map(m => [m[1], m] as const)).values()) {
        const row = reference.split('\n').find(l => l.startsWith(`| \`${name}\``))
        if (row) expect(row.split(' | ')[column], name).toContain('`' + value + '`')
        else expect(reference).toContain(name)
      }
    }
  })

  it('has links and pictures that lead somewhere', () => {
    const slug = (h: string) => h.toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-')
    for (const file of files) {
      for (const [, to] of read(file).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
        const [path, anchor] = to.split('#')
        const target = path || file
        expect(existsSync(join(dirname(join(dir, file)), target)), `${file}: ${to}`).toBe(true)
        if (anchor) expect([...read(target).matchAll(/^#+ (.+)$/gm)].map(m => slug(m[1])), `${file}: ${to}`).toContain(anchor)
      }
    }
  })
})
