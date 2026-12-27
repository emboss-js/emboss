/**
 * Drawing which row waits for which.
 *
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Emboss } from '../src/core/index'
import { drawDependencies } from '../src/extensions/free/draw-dependencies'
import type { Row } from '../src/core/types'

const row = (id: string, dependencies: string[] = []): Row => ({
  id, type: 'task', name: id, depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 0, duration: 5, progress: 0, status: 'upcoming', dependencies,
})
let chart: Emboss
const make = (config = {}) => {
  document.body.innerHTML = '<div id="chart"></div>'
  chart = new Emboss('#chart', [row('a'), row('b', ['a']), row('c', ['b'])], { extensions: [drawDependencies], ...config })
}
const bar = (id: string) => document.querySelector(`.emboss-bar[data-id="${id}"]`)!
const fire = (el: EventTarget, type: string) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0 }))
const draw = (from: string, to: string, end = () => fire(document, 'pointerup')) => {
  fire(bar(from), 'pointerover')
  const dot = document.querySelector('.emboss-link-dot')
  if (!dot) return false
  fire(dot, 'pointerdown')
  document.elementFromPoint = () => bar(to)
  fire(document, 'pointermove')
  end()
  return true
}
const waits = (id: string) => chart.rows.find(r => r.id === id)!.dependencies
beforeEach(() => make())

describe('drawing a dependency', () => {
  it('makes the second row wait, and tells the app once', () => {
    const saved = vi.fn()
    chart.on('onRowsUpdated', saved)
    draw('a', 'c')
    expect(waits('c')).toEqual(['b', 'a'])
    expect(saved).toHaveBeenCalledTimes(1)
  })
  it('takes a line away when it is drawn again', () => {
    draw('a', 'b')
    expect(waits('b')).toEqual([])
  })
  it('does not make a circle, or link a row to itself', () => {
    draw('c', 'a')
    draw('a', 'a')
    expect(waits('a')).toEqual([])
  })
  it('stops with Escape', () => {
    draw('a', 'c', () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); fire(document, 'pointerup') })
    expect(waits('c')).toEqual(['b'])
    expect(document.querySelector('.emboss-link')).toBeNull()
  })
  it('is off when the chart is read-only', () => {
    make({ readOnly: true })
    expect(draw('a', 'c')).toBe(false)
  })
})
