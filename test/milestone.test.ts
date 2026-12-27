/**
 * Milestones: a plain diamond.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { Emboss } from '../src/core/index'
import type { Row } from '../src/core/types'

const milestone = (r: Partial<Row> = {}): Row => ({
  id: 'm', type: 'milestone', name: 'Launch', depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 10, duration: 0, progress: 0, status: 'upcoming', dependencies: [], ...r,
})
const el = () => document.querySelector('[data-id="m"]') as HTMLElement

function drag(chart: Emboss) {
  const day = chart.state.scale.dayWidth
  const at = (type: string, x: number, target: EventTarget) =>
    target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 5, button: 0 }), { pointerId: 1, pointerType: 'mouse', isPrimary: true }))
  at('pointerdown', 100, el())
  at('pointermove', 100 + day * 3, document)
  at('pointerup', 100 + day * 3, document)
}

beforeEach(() => { document.body.innerHTML = '<div id="chart"></div>' })

describe('milestones', () => {
  it('are a plain diamond and nothing is logged', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    new Emboss('#chart', [milestone()])
    expect(el().querySelector('.emboss-bar-diamond')).not.toBeNull()
    expect(el().textContent).toBe('Launch')
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('stay a bar when they have a duration', () => {
    new Emboss('#chart', [milestone({ duration: 5 })])
    expect(el().querySelector('.emboss-bar-diamond')).toBeNull()
    expect(el().querySelector('.emboss-bar-fill')).not.toBeNull()
  })

  it('can be dragged', () => {
    const free = new Emboss('#chart', [milestone()])
    drag(free)
    expect(free.rows[0].start).toBe(13)
  })
})
