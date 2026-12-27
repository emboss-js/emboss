/**
 * The free pieces an adapter needs: updateRows, setRows, onRowsUpdated, readOnly,
 * a DOM element as target, and names that are never read as HTML.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, afterEach, vi } from 'vitest'
import { Emboss } from '../src/core/index'
import { tooltips } from '../src/extensions/free/tooltips'
import type { Row } from '../src/core/types'

const row = (r: Partial<Row> & { id: string }): Row => ({
  type: 'task', name: r.id, depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 0, duration: 5, progress: 0, status: 'upcoming', dependencies: [], ...r,
})
const box = () => document.body.appendChild(document.createElement('div'))
const bar = (id: string) => document.querySelector(`.emboss-bar[data-id="${id}"]`) as HTMLElement

afterEach(() => { document.body.innerHTML = ''; document.head.innerHTML = '' })

describe('updateRows', () => {
  it('changes several rows with one draw and one onRowsUpdated', () => {
    const chart = new Emboss(box(), [row({ id: 'a' }), row({ id: 'b' }), row({ id: 'c' })])
    const draws = vi.fn(), updated = vi.fn()
    chart.on('afterRender', draws)
    chart.on('onRowsUpdated', updated)
    chart.updateRows([{ id: 'a', changes: { start: 2 } }, { id: 'b', changes: { progress: 100 } }])
    expect(draws).toHaveBeenCalledTimes(1)
    expect(updated.mock.calls[0][0].map((r: Row) => r.id)).toEqual(['a', 'b'])
    expect(chart.rows[0].start).toBe(2)
    expect(chart.rows[1].status).toBe('done')
  })

  it('leaves out rows that a listener refused, and says nothing when all were refused', () => {
    const chart = new Emboss(box(), [row({ id: 'a' }), row({ id: 'b' })])
    const updated = vi.fn()
    chart.on('onRowUpdate', (r: Row) => (r.id === 'a' ? false : undefined) as any)
    chart.on('onRowsUpdated', updated)
    chart.updateRows([{ id: 'a', changes: { start: 2 } }, { id: 'b', changes: { start: 2 } }])
    expect(chart.rows.map(r => r.start)).toEqual([0, 2])
    expect(updated.mock.calls[0][0].length).toBe(1)
    chart.updateRow('a', { start: 9 })
    expect(updated).toHaveBeenCalledTimes(1)
  })
})

describe('setRows', () => {
  it('replaces the rows, moves the start date and keeps what was collapsed', () => {
    const data = () => [row({ id: 'p' }), row({ id: 'k', parentId: 'p' })]
    const chart = new Emboss(box(), data(), { startDate: new Date(2026, 0, 10) })
    chart.toggleCollapse('p')
    chart.setRows(data(), new Date(2026, 0, 1, 15))
    expect(bar('p')).toBeTruthy()
    expect(bar('k')).toBeNull()
    expect(chart.state.scale.startDate).toEqual(new Date(2026, 0, 1))
  })
})

describe('week header', () => {
  it('puts every Monday above its own day, also when the chart starts midweek', () => {
    const el = box()
    new Emboss(el, [row({ id: 'a' })], { startDate: new Date(2026, 11, 5) }) // a Saturday
    const first = el.querySelector('.emboss-header-week') as HTMLElement
    expect(first.textContent).toBe('Dec 7')
    expect(first.style.marginLeft).toBe('64px') // 2 days of 32px
  })
})

describe('names on bars', () => {
  it('shows the name in dark under the fill and in light on it, once for screen readers', () => {
    new Emboss(box(), [row({ id: 'a', duration: 10, progress: 40, status: 'active' }), row({ id: 'b', duration: 10 })])
    const [under, onFill] = ['.emboss-bar-label-under', '.emboss-bar-fill .emboss-bar-label-on-fill'].map(s => bar('a').querySelector(s)!)
    expect(under.textContent).toBe('a 40%')
    expect(onFill.textContent).toBe('a 40%')
    expect(onFill.getAttribute('aria-hidden')).toBe('true')
    expect(bar('b').querySelectorAll('.emboss-bar-label').length).toBe(1)
  })
})

describe('readOnly', () => {
  it('marks the chart and never starts a drag', () => {
    const el = box()
    const chart = new Emboss(el, [row({ id: 'a' })], { readOnly: true })
    const start = vi.fn()
    chart.on('onDragStart', start)
    bar('a').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }))
    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 90 }))
    expect(start).not.toHaveBeenCalled()
    expect(el.classList.contains('emboss-readonly')).toBe(true)
  })
})

describe('two charts on one page', () => {
  it('destroying one keeps the styles of the other', () => {
    const one = new Emboss(box(), [row({ id: 'a' })])
    new Emboss(box(), [row({ id: 'b' })])
    one.destroy()
    expect(document.head.querySelectorAll('[data-emboss]').length).toBe(1)
  })
})

describe('tooltips', () => {
  it('a milestone has a status, and progress only when the chart shows it', () => {
    const point = () => [{ ...row({ id: 'm' }), type: 'milestone' as const, duration: 0, progress: 60 }]
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>'
    const a = new Emboss('#a', point(), { extensions: [tooltips] })
    vi.useFakeTimers()
    a.emit('onHover', a.rows[0]); vi.runAllTimers()
    expect(document.querySelector('.emboss-tip')!.textContent).not.toContain('60%')
    document.querySelector('.emboss-tip')!.remove()
    const b = new Emboss('#b', point(), { extensions: [tooltips], milestones: { showProgress: true } })
    b.emit('onHover', b.rows[0]); vi.runAllTimers()
    expect(document.querySelector('.emboss-tip')!.textContent).toContain('60% of the work toward it is done')
    vi.useRealTimers()
  })

  it('shows a name with HTML in it as plain text', () => {
    vi.useFakeTimers()
    const chart = new Emboss(box(), [row({ id: 'a', name: '<img src=x onerror=alert(1)>', assignee: '<b>B' })], { extensions: [tooltips] })
    chart.emit('onHover', chart.rows[0])
    vi.advanceTimersByTime(300)
    const tip = document.querySelector('.emboss-tip')!
    expect(tip.querySelector('img, b')).toBeNull()
    expect(tip.textContent).toContain('<img src=x onerror=alert(1)>')
    vi.useRealTimers()
  })
})
