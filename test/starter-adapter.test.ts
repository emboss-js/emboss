/**
 * The starter adapter in examples/starter: app data in, changes out, no key needed.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, afterEach, vi } from 'vitest'
// @ts-ignore: a plain JavaScript file, meant to be copied into an app
import { createTimeline } from '../examples/starter/starter-adapter.js'

const items = () => [
  { id: 1, name: 'First', start: '2027-01-04', end: '2027-01-08', progress: 60 },
  { id: 2, name: 'Second', start: '2027-01-11', end: '2027-01-15', dependsOn: [1] },
]
const make = (options = {}, list: any[] = items()) =>
  createTimeline(document.body.appendChild(document.createElement('div')), list, options)
const settle = () => new Promise(r => setTimeout(r))
const move = (t: any, id: string, days: number) =>
  t.chart.updateRow(id, { start: t.chart.rows.find((r: any) => r.id === id).start + days })

afterEach(() => { document.body.innerHTML = ''; document.head.innerHTML = '' })

describe('data in', () => {
  it('turns dates into days, counting both the first and the last day', () => {
    const { chart } = make()
    expect(chart.rows.map((r: any) => [r.id, r.start, r.duration, r.status])).toEqual([
      ['1', 7, 5, 'active'], ['2', 14, 5, 'upcoming'],
    ])
    expect(chart.rows[1].dependencies).toEqual(['1'])
    expect(chart.rows.every((r: any) => r.type === 'task' && r.depth === 0)).toBe(true)
  })

  it('gives an item with one date one day, and leaves out an item without dates', () => {
    const t = make({}, [{ id: 'a', name: 'Due only', end: '2027-01-08' }, { id: 'b', name: 'No dates' }])
    expect(t.chart.rows.map((r: any) => [r.id, r.duration])).toEqual([['a', 1]])
    expect(t.items().length).toBe(1)
  })

  it('is not off by a day across a clock change', () => {
    const t = make({}, [{ id: 'a', name: 'Spring', start: '2027-03-01', end: '2027-04-10' }])
    expect(t.chart.rows[0].duration).toBe(41)
  })

  it('works with an empty list', () => {
    expect(make({}, []).items()).toEqual([])
  })

  it('never asks for a license', () => {
    const warn = vi.spyOn(console, 'warn')
    make()
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('changes out', () => {
  it('saves a move with only the fields that changed', async () => {
    const onSave = vi.fn()
    const t = make({ onSave })
    move(t, '1', 2)
    await settle()
    expect(onSave).toHaveBeenCalledTimes(1)
    const [item, changes] = onSave.mock.calls[0]
    expect(changes).toEqual({ start: '2027-01-06', end: '2027-01-10' })
    expect(item).toEqual({ ...items()[0], ...changes })
    expect(t.item(1).start).toBe('2027-01-06')
  })

  it('saves a drawn link with your own ids, and takes it back when saving fails', async () => {
    const onSave = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('offline'))
    const t = make({ onSave, canLink: true }, items().map(({ dependsOn, ...item }) => item))
    t.chart.updateRow('2', { dependencies: ['1'] })
    await settle()
    expect(onSave.mock.calls[0][1]).toEqual({ dependsOn: [1] })
    t.chart.updateRow('2', { dependencies: [] })
    await settle()
    expect(t.chart.rows[1].dependencies).toEqual(['1'])
  })

  it('saves a longer bar as a new end, and progress as progress', async () => {
    const onSave = vi.fn()
    const t = make({ onSave })
    t.chart.updateRow('1', { duration: 6 })
    t.chart.updateRow('1', { progress: 0 })
    await settle()
    expect(onSave.mock.calls.map(c => c[1])).toEqual([{ end: '2027-01-09' }, { progress: 0 }])
    expect(t.chart.rows[0].status).toBe('upcoming')
  })

  it('does not save when nothing changed', async () => {
    const onSave = vi.fn()
    const t = make({ onSave })
    move(t, '1', 0)
    await settle()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('puts the item back when saving fails, without saving again', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('offline'))
    const onError = vi.fn()
    const t = make({ onSave, onError })
    move(t, '1', 2)
    await settle()
    expect(t.item(1).start).toBe('2027-01-04')
    expect(t.chart.rows[0].start).toBe(7)
    expect(onError.mock.calls[0][0].message).toBe('offline')
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('a failed save does not undo a later change', async () => {
    let fail: (e: Error) => void = () => {}
    const onSave = vi.fn().mockReturnValueOnce(new Promise((_, no) => { fail = no })).mockResolvedValue(null)
    const t = make({ onSave })
    move(t, '1', 2)
    move(t, '1', 3)
    fail(new Error('offline'))
    await settle()
    expect(t.item(1).start).toBe('2027-01-09')
  })
})

describe('the rest', () => {
  it('opens an item on click', () => {
    const onOpen = vi.fn()
    make({ onOpen })
    ;(document.querySelector('.emboss-bar[data-id="2"]') as HTMLElement).click()
    expect(onOpen.mock.calls[0][0].name).toBe('Second')
  })

  it('setItems shows fresh data and starts a week before the first item', () => {
    const t = make()
    t.setItems([{ id: 9, name: 'New', start: '2026-12-01', end: '2026-12-02' }])
    expect(t.chart.rows.map((r: any) => [r.id, r.start])).toEqual([['9', 7]])
    expect(t.item(1)).toBeUndefined()
  })
})
