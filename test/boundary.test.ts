/**
 * This repo is public and MIT. Organize lives in its own private repo: none of it may end up here.
 */

import { it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'

it('there is no paid code in src/', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => /\.(ts|css)$/.test(f) && !f.startsWith('frappe-source'))
  expect(files.length).toBeGreaterThan(10)
  expect(files.filter(f => /paid|organize|vivid|license/i.test(f))).toEqual([])
  for (const f of files) expect(readFileSync(`src/${f}`, 'utf8'), f).not.toMatch(/from '@emboss-js\/organize/)
})
