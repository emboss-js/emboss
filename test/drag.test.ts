/**
 * Dragging with a mouse and with a finger, and what moves along.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { Emboss, type EmbossConfig } from '../src/core/index'
import type { Row } from '../src/core/types'

const row = (r: Partial<Row> & { id: string }): Row => ({
  type: 'task', name: r.id, depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 5, duration: 5, progress: 0, status: 'upcoming', dependencies: [], ...r,
})
const DAY = 32 // week view
const make = (rows: Row[], config: EmbossConfig = {}) =>
  new Emboss(document.body.appendChild(document.createElement('div')), rows, config)
const bar = (id: string) => document.querySelector(`.emboss-bar[data-id="${id}"]:not(.emboss-bar-ghost)`) as HTMLElement
const fire = (el: EventTarget, type: string, x = 0, y = 0, more: PointerEventInit = {}) =>
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: y, ...more }))
const drag = (el: Element, days: number) => {
  fire(el, 'pointerdown')
  fire(document, 'pointermove', days * DAY)
  fire(document, 'pointerup', days * DAY)
}
const starts = (c: Emboss) => c.rows.map(r => r.start)

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; document.head.innerHTML = '' })

describe('mouse', () => {
  it('moves a bar, and stretches it on both ends', () => {
    const c = make([row({ id: 'a' })])
    drag(bar('a'), 2)
    expect([c.rows[0].start, c.rows[0].duration]).toEqual([7, 5])
    drag(bar('a').querySelector('.emboss-bar-handle-right')!, 3)
    expect([c.rows[0].start, c.rows[0].duration]).toEqual([7, 8])
    drag(bar('a').querySelector('.emboss-bar-handle-left')!, 1)
    expect([c.rows[0].start, c.rows[0].duration]).toEqual([8, 7])
  })

  it('never shrinks a bar below one day or past the left edge', () => {
    const c = make([row({ id: 'a' })])
    drag(bar('a').querySelector('.emboss-bar-handle-left')!, 50)
    expect([c.rows[0].start, c.rows[0].duration]).toEqual([9, 1])
    drag(bar('a').querySelector('.emboss-bar-handle-right')!, -50)
    expect(c.rows[0].duration).toBe(1)
    drag(bar('a'), -50)
    expect(c.rows[0].start).toBe(0)
  })

  it('a click is not a drag: no drag events, and onClick still fires', () => {
    const c = make([row({ id: 'a' })])
    const start = vi.fn(), end = vi.fn(), click = vi.fn()
    c.on('onDragStart', start); c.on('onDragEnd', end); c.on('onClick', click)
    fire(bar('a'), 'pointerdown', 10)
    fire(document, 'pointermove', 11)
    fire(document, 'pointerup', 11)
    bar('a').click()
    expect(start).not.toHaveBeenCalled()
    expect(end).not.toHaveBeenCalled()
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('the click right after a drag does not open the bar', () => {
    const c = make([row({ id: 'a' })])
    const click = vi.fn()
    c.on('onClick', click)
    c.on('onDragEnd', () => false as any)
    drag(bar('a'), 2)
    bar('a').click()
    expect(click).not.toHaveBeenCalled()
    vi.runAllTimers()
    bar('a').click()
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('Escape puts the bar back', () => {
    const c = make([row({ id: 'a' })])
    fire(bar('a'), 'pointerdown')
    fire(document, 'pointermove', 3 * DAY)
    expect(document.querySelectorAll('.emboss-bar-ghost').length).toBe(1)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    fire(document, 'pointerup', 3 * DAY)
    expect(document.querySelectorAll('.emboss-bar-ghost').length).toBe(0)
    expect(c.rows[0].start).toBe(5)
  })
})

describe('touch', () => {
  const touch = { pointerType: 'touch' }

  it('press and hold, then drag', () => {
    const c = make([row({ id: 'a' })])
    fire(bar('a'), 'pointerdown', 0, 0, touch)
    vi.advanceTimersByTime(350)
    const move = new Event('touchmove', { bubbles: true, cancelable: true })
    bar('a').dispatchEvent(move)
    expect(move.defaultPrevented).toBe(true) // the page does not scroll along
    fire(document, 'pointermove', 2 * DAY, 0, touch)
    fire(document, 'pointerup', 2 * DAY, 0, touch)
    expect(c.rows[0].start).toBe(7)
  })

  it('a quick swipe scrolls and changes nothing', () => {
    const c = make([row({ id: 'a' })])
    const start = vi.fn()
    c.on('onDragStart', start)
    fire(bar('a'), 'pointerdown', 0, 0, touch)
    const move = new Event('touchmove', { bubbles: true, cancelable: true })
    bar('a').dispatchEvent(move)
    fire(document, 'pointermove', 40, 0, touch)
    vi.advanceTimersByTime(1000)
    fire(document, 'pointerup', 90, 0, touch)
    expect(move.defaultPrevented).toBe(false)
    expect(start).not.toHaveBeenCalled()
    expect(c.rows[0].start).toBe(5)
  })

  it('grabs the end of a bar with a wider edge than the thin handle', () => {
    const c = make([row({ id: 'a' })])
    bar('a').getBoundingClientRect = () => ({ left: 0, right: 160, width: 160 }) as DOMRect
    const types: string[] = []
    c.on('onDragStart', (_: Row, type: string) => { types.push(type); return false as any })
    for (const x of [4, 80, 156]) {
      fire(bar('a'), 'pointerdown', x, 0, touch)
      vi.advanceTimersByTime(350)
    }
    expect(types).toEqual(['resize-left', 'move', 'resize-right'])
  })
})

describe('what moves along', () => {
  const chain = () => [row({ id: 'a' }), row({ id: 'b', start: 11, dependencies: ['a'] }), row({ id: 'c', start: 17, dependencies: ['b'] }), row({ id: 'x' })]

  it('only the bar itself by default', () => {
    const c = make(chain())
    drag(bar('a'), 2)
    expect(starts(c)).toEqual([7, 11, 17, 5])
  })

  it('with moveDependencies, everything that depends on it, saved in one go', () => {
    const c = make(chain(), { moveDependencies: true })
    const saved = vi.fn()
    c.on('onRowsUpdated', saved)
    drag(bar('a'), 2)
    expect(starts(c)).toEqual([7, 13, 19, 5])
    expect(saved).toHaveBeenCalledTimes(1)
    expect(saved.mock.calls[0][0].length).toBe(3)
  })

  it('also a dependent that is out of sight in a closed row', () => {
    const c = make([row({ id: 'a' }), row({ id: 'p' }), row({ id: 'k', parentId: 'p', start: 11, dependencies: ['a'] })], { moveDependencies: true })
    c.toggleCollapse('p')
    drag(bar('a'), 2)
    expect(starts(c)).toEqual([7, 5, 13])
  })

  it('rows that move together keep their distance at the left edge', () => {
    const c = make([row({ id: 'a' }), row({ id: 'b', start: 2, dependencies: ['a'] })], { moveDependencies: true })
    drag(bar('a'), -4)
    expect(starts(c)).toEqual([3, 0])
  })

  it('an extension can add rows with onDragFollow', () => {
    const c = make([row({ id: 'a' }), row({ id: 'x' })])
    c.on('onDragFollow', (r: Row, ids: Set<string>) => { if (r.id === 'a') ids.add('x') })
    drag(bar('a'), 1)
    expect(starts(c)).toEqual([6, 6])
  })
})
