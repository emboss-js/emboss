// @vitest-environment happy-dom
import { describe, it, expect } from 'vitest'
import { Emboss, dependencyArrows } from '../src/index'

const line = (order: 'below' | 'above', start: number) => {
  document.body.innerHTML = '<div id="chart"></div>'
  const rows = [
    { id: 'm', type: 'milestone', name: 'Direction agreed', start: 10 },
    { id: 't', name: 'Wireframes', start, duration: 5, dependencies: ['m'] },
  ]
  const chart = new Emboss('#chart', order === 'below' ? rows : rows.reverse(), { extensions: [dependencyArrows], startDate: new Date(2027, 0, 1) })
  const d = document.querySelector('svg.emboss-dep g path')!.getAttribute('d')!
  return { points: d.match(/-?[\d.]+ -?[\d.]+/g)!.map(p => p.split(' ').map(Number)), x: 10 * chart.state.scale.dayWidth }
}

describe('a line from a milestone', () => {
  it.each([['below', 20], ['above', 20], ['below', 10], ['above', 10]] as const)('leaves the diamond %s it, to a task on day %i', (order, start) => {
    const { points, x } = line(order, start)
    // The name stands to the right of the diamond, in the milestone's own row
    const [first, second] = points
    expect(first[0]).toBe(x)
    expect(second[0]).toBe(x)
    if (order === 'below') expect(points.every(p => p[1] >= first[1])).toBe(true)
    else expect(points.every(p => p[1] <= first[1])).toBe(true)
    expect(points.flat().some(Number.isNaN)).toBe(false)
  })
})
