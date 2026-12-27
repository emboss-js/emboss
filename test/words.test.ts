/**
 * Language and "today": what an app can set in the free part.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Emboss, type EmbossConfig } from '../src/core/index'
import { todayMarker } from '../src/extensions/free/today-marker'
import { HEADER_STYLES } from '../src/core/renderers/header'
import type { Row } from '../src/core/types'

const row: Row = {
  id: 'a', type: 'task', name: 'a', depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 0, duration: 5, progress: 0, status: 'upcoming', dependencies: [],
}
const make = (config: EmbossConfig) => new Emboss(document.body.appendChild(document.createElement('div')), [{ ...row }], {
  startDate: new Date(2026, 11, 1), view: 'month', dayWidth: 10, extensions: [todayMarker], ...config,
})
const months = () => [...document.querySelectorAll('.emboss-header-month')].map(e => e.textContent)
const todayX = () => parseFloat((document.querySelector('.emboss-today-col') as HTMLElement).style.left) + 20

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; document.head.innerHTML = '' })

describe('today', () => {
  it('stands on the same day in the morning and in the evening', () => {
    for (const hour of [0, 11, 13, 23]) {
      vi.setSystemTime(new Date(2026, 11, 24, hour, 30))
      const c = make({})
      expect(todayX()).toBe(230)
      c.destroy()
    }
  })
  it('is the day the app says', () => {
    vi.setSystemTime(new Date(2026, 11, 24, 12))
    make({ today: new Date(2026, 11, 25) })
    expect(todayX()).toBe(240)
  })
})

describe('language', () => {
  it('is English without a setting', () => {
    make({})
    expect(months().slice(0, 2)).toEqual(['Dec 2026', 'Jan 2027'])
  })
  it('names months and today in the language of the app', () => {
    vi.setSystemTime(new Date(2026, 11, 24, 12))
    make({ locale: 'es', words: { today: 'Hoy' } })
    expect(months().slice(0, 2)).toEqual(['dic 2026', 'ene 2027'])
    expect(document.querySelector('.emboss-today-label')!.textContent).toBe('Hoy')
  })
})

describe('the month in the header', () => {
  it('stays in view while its days scroll past, in every view', () => {
    for (const view of ['day', 'week', 'month', 'quarter'] as const) {
      const c = make({ view })
      expect(document.querySelector('.emboss-header-month .emboss-header-stays')!.textContent).toContain('Dec')
      c.destroy()
    }
    expect(HEADER_STYLES).toMatch(/emboss-header-stays \{ position: sticky/)
  })
})

describe('days off', () => {
  const shaded = () => [...document.querySelectorAll<HTMLElement>('.emboss-grid-weekend')].map(e => parseFloat(e.style.left) / 10)
  it('are shaded on their own day', () => {
    make({ holidays: ['2026-12-25'] })
    expect(shaded()).toEqual([24])
  })
  it('go together with weekends', () => {
    make({ holidays: { '2026-12-25': 'Christmas Day' }, markWeekends: true })
    expect(shaded().slice(0, 9)).toEqual([4, 5, 11, 12, 18, 19, 24, 25, 26])
  })
  it('show their name on the date', () => {
    make({ holidays: { '2026-12-25': 'Christmas Day' }, view: 'day' })
    expect(document.querySelector<HTMLElement>('.emboss-header-day[title]')!.textContent).toBe('25')
  })
})
