/**
 * Names on bars and in the heading are shown whole.
 *
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { Emboss } from '../src/core/index'
import type { Row } from '../src/core/types'

const row = (r: Partial<Row>): Row => ({
  id: 'a', type: 'task', name: 'Accessibility check', depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 0, duration: 4, progress: 50, status: 'active', dependencies: [], ...r,
})
const months = () => [...document.querySelectorAll('.emboss-header-month')].map(m => m.textContent)
beforeEach(() => { document.body.innerHTML = '<div id="chart"></div>' })

describe('names on bars', () => {
  it('stand next to a bar they do not fit in, whole', () => {
    new Emboss('#chart', [row({})])
    expect(document.querySelector('.emboss-bar-label-outside')!.textContent).toBe('Accessibility check 50%')
  })
  it('stand in a bar with room for them', () => {
    new Emboss('#chart', [row({ duration: 30 })])
    expect(document.querySelector('.emboss-bar-label-inside')!.textContent).toBe('Accessibility check 50%')
  })
  it('are not covered by the progress dot', () => {
    const quiet = () => !!document.querySelector('.emboss-bar-marker-quiet')
    const chart = new Emboss('#chart', [row({ duration: 30, progress: 10 })])
    expect(quiet()).toBe(true)
    chart.updateRow('a', { progress: 90 })
    expect(quiet()).toBe(false)
  })
})

describe('month names', () => {
  const show = (day: number) => new Emboss('#chart', [row({ duration: 60 })], { view: 'month', startDate: new Date(2026, 10, day) })
  it('carry the year in the first month', () => {
    show(2)
    expect(months().slice(0, 3)).toEqual(['Nov 2026', 'Dec', 'Jan 2027'])
  })
  it('leave the year to the next month when the first is only a few days', () => {
    show(27)
    expect(months().slice(0, 3)).toEqual(['Nov', 'Dec 2026', 'Jan 2027'])
  })
})
