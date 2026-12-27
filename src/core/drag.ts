/**
 * @emboss-js/core — drag.ts
 * CONTRACT: Section 4 (drag events), Section 8 (Frappe mapping — KEEP drag handling)
 *
 * Pointer lifecycle for bar dragging: mouse, pen and touch.
 * Emits events through the Emboss instance, never mutates state directly.
 *
 * Mouse and pen: the drag starts after 3px, so a plain click stays a click.
 * Touch: press and hold a bar, then drag. A quick swipe still scrolls the chart,
 * so nobody moves a date by accident while looking around. Escape cancels.
 *
 * Four drag types: move (whole bar), resize-left, resize-right, progress.
 * Ghost bar shown at new position during drag.
 *
 * moveDependencies: when enabled and drag type is 'move', all transitive
 * dependents move together with the dragged bar (ported from Frappe Gantt).
 * Extensions can add more rows that move along: see onDragFollow.
 */

import type { Row, EmbossState, RowUpdate } from './types'
import { xToDay } from './dates'

type DragType = 'move' | 'resize-left' | 'resize-right' | 'progress'

interface DragCallbacks {
  emit(event: string, ...args: any[]): void | false
  updateRows(updates: { id: string; changes: Partial<Row> }[]): void
  getState(): EmbossState
  isReadOnly(): boolean
}

const HOLD_MS = 300       // how long a finger presses before the bar comes along
const HOLD_SLOP = 8       // px a finger may wobble during that time
const MOUSE_SLOP = 3      // px before a press becomes a drag
const TOUCH_EDGE = 16     // px at each end of a bar that a finger can grab to stretch it

interface Follower {
  row: Row
  originalStart: number
  barEl: HTMLElement | null // null when the row is inside a closed one
  ghost: HTMLElement | null
}

interface Press {
  row: Row
  type: DragType
  barEl: HTMLElement
  pointerId: number
  x: number
  y: number
  timer: ReturnType<typeof setTimeout> | null // touch only: waiting for the hold
}

export function initDrag(barsEl: HTMLElement, callbacks: DragCallbacks): () => void {
  let press: Press | null = null
  let activeDrag: {
    row: Row
    type: DragType
    startX: number
    originalStart: number
    originalDuration: number
    originalProgress: number
    ghost: HTMLElement
    barEl: HTMLElement
    followers: Follower[]
  } | null = null

  function dragType(e: PointerEvent, barEl: HTMLElement): DragType {
    const target = e.target as HTMLElement
    if (target.classList.contains('emboss-bar-handle-left')) return 'resize-left'
    if (target.classList.contains('emboss-bar-handle-right')) return 'resize-right'
    if (target.classList.contains('emboss-bar-marker')) return 'progress'
    // The handles are 3px wide, too thin for a finger
    if (e.pointerType === 'touch' && barEl.querySelector('.emboss-bar-handle')) {
      const box = barEl.getBoundingClientRect()
      if (box.width >= TOUCH_EDGE * 3) {
        if (e.clientX - box.left < TOUCH_EDGE) return 'resize-left'
        if (box.right - e.clientX < TOUCH_EDGE) return 'resize-right'
      }
    }
    return 'move'
  }

  function onPointerDown(e: PointerEvent) {
    if (press || activeDrag || e.button !== 0 || e.isPrimary === false) return
    if (callbacks.isReadOnly()) return
    // No dragging in presentation mode
    if (callbacks.getState().density === 'presentation') return

    // Walk up to find .emboss-bar[data-id]
    if ((e.target as HTMLElement).closest('button')) return
    const barEl = (e.target as HTMLElement).closest('.emboss-bar[data-id]') as HTMLElement | null
    // Bars that only show a span: the thin phase bar and project bars
    if (!barEl || barEl.matches('.emboss-bar-phase, .emboss-bar-fixed')) return
    const row = callbacks.getState().rows.find(r => r.id === barEl.dataset.id)
    if (!row) return

    press = { row, type: dragType(e, barEl), barEl, pointerId: e.pointerId, x: e.clientX, y: e.clientY, timer: null }
    if (e.pointerType === 'touch') press.timer = setTimeout(begin, HOLD_MS)

    document.addEventListener('pointermove', onPointerMove)
    document.addEventListener('pointerup', onPointerUp)
    document.addEventListener('pointercancel', cancel)
    document.addEventListener('keydown', onKeyDown)
  }

  function begin() {
    if (!press) return
    const { row, type, barEl, x } = press
    press.timer = null

    // Let extensions cancel
    if (callbacks.emit('onDragStart', row, type) === false) { cancel(); return }

    const makeGhost = (el: HTMLElement) => {
      const ghost = el.cloneNode(true) as HTMLElement
      ghost.classList.add('emboss-bar-ghost')
      el.style.opacity = '0.35'
      el.parentElement!.appendChild(ghost)
      return ghost
    }

    activeDrag = {
      row,
      type,
      startX: x,
      originalStart: row.start,
      originalDuration: row.duration,
      originalProgress: row.progress,
      ghost: makeGhost(barEl),
      barEl,
      followers: type === 'move' ? getFollowers(row).map(r => {
        const el = barsEl.querySelector(`.emboss-bar[data-id="${CSS.escape(r.id)}"]`) as HTMLElement | null
        return { row: r, originalStart: r.start, barEl: el, ghost: el && makeGhost(el) }
      }) : [],
    }
  }

  /**
   * Rows that move along: what extensions add, and with moveDependencies everything
   * that depends on a moved row, however far down the line (from Frappe Gantt).
   */
  function getFollowers(row: Row): Row[] {
    const { rows, moveDependencies } = callbacks.getState()
    const seen = new Set([row.id])
    const queue = [row]
    while (queue.length) {
      const moved = queue.shift()!
      const next = new Set<string>()
      callbacks.emit('onDragFollow', moved, next)
      for (const r of rows) {
        if (seen.has(r.id)) continue
        if (!next.has(r.id) && !(moveDependencies && r.dependencies.includes(moved.id))) continue
        if (barsEl.querySelector(`.emboss-bar[data-id="${CSS.escape(r.id)}"]`)?.matches('.emboss-bar-phase, .emboss-bar-fixed')) continue
        seen.add(r.id)
        queue.push(r)
      }
    }
    // A row without dates has nothing to move, and its placeholder start must not hold the others back
    return rows.filter(r => r !== row && seen.has(r.id) && !r.undated)
  }

  /** Days moved. Nothing goes past the left edge, and rows that move together keep their distance. */
  function dayDeltaFor(dx: number): number {
    const { type, originalStart, originalDuration, followers } = activeDrag!
    let days = xToDay(dx, callbacks.getState().scale.dayWidth)
    if (type === 'move') {
      const first = Math.min(originalStart, ...followers.map(f => f.originalStart))
      days = Math.max(days, -Math.max(0, first))
    } else if (type === 'resize-left') {
      days = Math.min(Math.max(days, -Math.max(0, originalStart)), originalDuration - 1)
    } else if (type === 'resize-right') {
      days = Math.max(days, 1 - originalDuration)
    }
    return days
  }

  function progressFor(dx: number): number {
    const { originalDuration, originalProgress } = activeDrag!
    const barWidth = originalDuration * callbacks.getState().scale.dayWidth
    return Math.max(0, Math.min(100, Math.round((dx / barWidth) * 100 + originalProgress)))
  }

  function onPointerMove(e: PointerEvent) {
    if (!press || e.pointerId !== press.pointerId) return
    if (!activeDrag) {
      const far = Math.max(Math.abs(e.clientX - press.x), Math.abs(e.clientY - press.y))
      if (press.timer) { // finger down, still waiting: a real move means scrolling
        if (far > HOLD_SLOP) cancel()
        return
      }
      if (far < MOUSE_SLOP) return
      begin()
      if (!activeDrag) return
    }

    const { row, type, startX, ghost, originalStart, originalDuration, followers } = activeDrag
    const dayWidth = callbacks.getState().scale.dayWidth
    const dx = e.clientX - startX

    if (type === 'progress') {
      const barWidth = originalDuration * dayWidth
      const newProgress = progressFor(dx)
      // Move marker in ghost
      const marker = ghost.querySelector('.emboss-bar-marker') as HTMLElement | null
      const fill = ghost.querySelector('.emboss-bar-fill') as HTMLElement | null
      const fillWidth = Math.max(14, barWidth * newProgress / 100)
      if (fill) fill.style.width = `${fillWidth}px`
      if (fill?.style.backgroundSize) fill.style.backgroundSize = `${(barWidth / fillWidth) * 100}% 100%`
      if (marker) marker.style.left = `${fillWidth - 6}px`
      callbacks.emit('onDragMove', row, { days: 0, progress: newProgress })
      return
    }

    const days = dayDeltaFor(dx)
    if (type !== 'resize-right') ghost.style.left = `${(originalStart + days) * dayWidth}px`
    if (type === 'resize-right') ghost.style.width = `${(originalDuration + days) * dayWidth}px`
    if (type === 'resize-left') ghost.style.width = `${(originalDuration - days) * dayWidth}px`
    for (const f of followers) {
      if (f.ghost) f.ghost.style.left = `${(f.originalStart + days) * dayWidth}px`
    }
    callbacks.emit('onDragMove', row, { days })
  }

  function onPointerUp(e: PointerEvent) {
    if (!press || e.pointerId !== press.pointerId) return
    if (!activeDrag) { cancel(); return }

    const { row, type, startX, originalStart, originalDuration, originalProgress, followers } = activeDrag
    const dx = e.clientX - startX
    const days = type === 'progress' ? 0 : dayDeltaFor(dx)

    // Compute update. A drag back to where it began changes nothing.
    const update: RowUpdate = {}
    if (type === 'progress') {
      const progress = progressFor(dx)
      if (progress !== originalProgress) update.progress = progress
    } else if (days !== 0) {
      if (type !== 'resize-right') update.start = originalStart + days
      if (type === 'resize-right') update.duration = originalDuration + days
      if (type === 'resize-left') update.duration = originalDuration - days
    }

    cancel()
    // The browser sends a click after this; it belongs to the drag, not to the bar
    const eatClick = (click: Event) => { click.stopPropagation(); click.preventDefault() }
    barsEl.addEventListener('click', eatClick, true)
    setTimeout(() => barsEl.removeEventListener('click', eatClick, true))

    // Let extensions veto
    const vetoed = callbacks.emit('onDragEnd', row, update)
    if (vetoed === false || Object.keys(update).length === 0) return
    callbacks.updateRows([
      { id: row.id, changes: update },
      ...followers.map(f => ({ id: f.row.id, changes: { start: f.originalStart + days } })),
    ])
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape' && activeDrag) cancel()
  }

  /** Put everything back as it was drawn. Also the clean-up after a drag that counted. */
  function cancel() {
    if (press?.timer) clearTimeout(press.timer)
    press = null
    if (activeDrag) {
      for (const { ghost, barEl } of [activeDrag, ...activeDrag.followers]) {
        ghost?.remove()
        if (barEl) barEl.style.opacity = ''
      }
    }
    activeDrag = null
    document.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerup', onPointerUp)
    document.removeEventListener('pointercancel', cancel)
    document.removeEventListener('keydown', onKeyDown)
  }

  // While a finger drags a bar, the page must not scroll or open its long-press menu
  function onTouchMove(e: TouchEvent) {
    if (activeDrag && e.cancelable) e.preventDefault()
  }
  function onContextMenu(e: Event) {
    if (activeDrag || press?.timer) e.preventDefault()
  }

  barsEl.addEventListener('pointerdown', onPointerDown)
  barsEl.addEventListener('touchmove', onTouchMove, { passive: false })
  barsEl.addEventListener('contextmenu', onContextMenu)

  return () => {
    cancel()
    barsEl.removeEventListener('pointerdown', onPointerDown)
    barsEl.removeEventListener('touchmove', onTouchMove)
    barsEl.removeEventListener('contextmenu', onContextMenu)
  }
}

export const DRAG_STYLES = `
.emboss-bar {
  touch-action: manipulation;
  -webkit-touch-callout: none;
}
.emboss-bar-ghost {
  opacity: 0.7;
  pointer-events: none;
  z-index: 100;
}
`;
