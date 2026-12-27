/**
 * What the free part does for Organize, which is a separate package: it lets an extension
 * refuse, and it never depends on one.
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import * as published from '../src/index'
import { Emboss } from '../src/core/index'
import type { BarLook, EmbossExtension, Row } from '../src/core/types'

const row = (r: Partial<Row> = {}): Row => ({
  id: 'a', type: 'task', name: 'A', depth: 0, parentId: null, collapsed: false, hidden: false,
  start: 0, duration: 10, progress: 50, status: 'active', dependencies: [], ...r,
})
const look: BarLook = { colors: () => ['#ff0000', '#00ff00'], textOn: () => '#ffffff', phaseBar: () => document.createElement('div') }
const paid = (more: Partial<EmbossExtension> = {}): EmbossExtension => ({ name: 'x', type: 'paid', look, ...more })

let info: ReturnType<typeof vi.spyOn>
beforeEach(() => { document.body.innerHTML = '<div id="chart"></div>'; info = vi.spyOn(console, 'info').mockImplementation(() => {}) })
afterEach(() => info.mockRestore())

describe('an extension that checks its key', () => {
  it('gets the key of the chart, and is left out when it refuses', () => {
    const check = vi.fn((key?: string) => key === 'good')
    const init = vi.fn()
    new Emboss('#chart', [row()], { licenseKey: 'bad', extensions: [paid({ check, init })] })
    expect(check).toHaveBeenCalledWith('bad')
    expect(init).not.toHaveBeenCalled()
    expect(document.querySelectorAll('.emboss-bar').length).toBe(1)
    new Emboss('#chart', [row()], { licenseKey: 'good', extensions: [paid({ check, init })] })
    expect(init).toHaveBeenCalledOnce()
  })
})

describe('without Organize', () => {
  it('a plain chart says nothing', () => {
    new Emboss('#chart', [row()])
    expect(info).not.toHaveBeenCalled()
  })

  it('dense rows, phases and vivid colors: one line, and the chart still works', () => {
    document.querySelector('#chart')!.classList.add('emboss-vivid')
    const chart = new Emboss('#chart', [row(), row({ id: 'p', type: 'phase' })], { density: 'dense' })
    chart.setDensity('presentation')
    expect(chart.state.density).toBe('working')
    expect(document.querySelectorAll('.emboss-bar').length).toBe(2)
    expect(info).toHaveBeenCalledOnce()
  })
})

it('with it, density can be set at the start and later', () => {
  const chart = new Emboss('#chart', [row()], { density: 'dense', extensions: [paid()] })
  expect(chart.state.density).toBe('dense')
  chart.setDensity('presentation')
  expect(chart.state.density).toBe('presentation')
})

it('the package has nothing that makes or checks keys', () => {
  expect(Object.keys(published).filter(name => /key|license/i.test(name))).toEqual([])
})
