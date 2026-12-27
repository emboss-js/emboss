/**
 * What a row may leave out.
 *
 * @vitest-environment happy-dom
 */
import { describe, it, expect } from 'vitest'
import { Emboss } from '../src/core/index'

describe('rows', () => {
  const make = () => {
    document.body.innerHTML = '<div id="chart"></div>'
    return new Emboss('#chart', [{ id: 'a', name: 'Research', duration: 5, progress: 40 }, { id: 'm', name: 'Launch', type: 'milestone', start: 5 }])
  }
  it('need only an id and a name', () => {
    const { rows } = make()
    expect(rows[0]).toMatchObject({ type: 'task', start: 0, duration: 5, status: 'active', dependencies: [], parentId: null, depth: 0 })
    expect(rows[1]).toMatchObject({ duration: 0, status: 'upcoming' })
    expect(document.querySelectorAll('.emboss-bar').length).toBeGreaterThan(0)
  })
  it('are filled in too when they come later, and stay the same objects', () => {
    const chart = make()
    const mine = [{ id: 'x', name: 'New' }]
    chart.setRows(mine)
    chart.addRow({ id: 'y', name: 'Newer', parentId: 'x' })
    expect(chart.rows[0]).toBe(mine[0])
    expect(chart.rows.map(r => [r.duration, r.depth])).toEqual([[1, 0], [1, 1]])
  })
})
