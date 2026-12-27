/**
 * @emboss-js/core — extensions/free/draw-dependencies.ts
 *
 * Point at a bar and a dot shows at its end. Drag the dot to another bar, and that one waits for
 * the first. Drawing a line that is already there takes it away. Rows can't wait for each other in
 * a circle. The change goes through updateRow, so onRowUpdate can refuse it and onRowsUpdated saves it.
 */

import type { EmbossExtension, Row } from '../../core/types'

const SVG_NS = 'http://www.w3.org/2000/svg'
const BARS = '.emboss-bar[data-id]:not(.emboss-bar-phase, .emboss-bar-fixed, .emboss-bar-ghost)'

/** Does `row` wait for `id`, directly or through others? */
function waitsFor(rows: Row[], row: Row, id: string, seen = new Set<string>()): boolean {
  if (seen.has(row.id)) return false
  seen.add(row.id)
  return row.dependencies.some(d => {
    const before = rows.find(r => r.id === d)
    return d === id || (!!before && waitsFor(rows, before, id, seen))
  })
}

export const drawDependencies: EmbossExtension = {
  name: 'draw-dependencies',
  type: 'free',

  init(emboss) {
    const container = (emboss as any).container as HTMLElement
    const dot = document.createElement('button')
    dot.type = 'button'
    dot.tabIndex = -1
    dot.className = 'emboss-link-dot'
    dot.setAttribute('aria-hidden', 'true')

    let from: Row | null = null
    let svg: SVGSVGElement | null = null
    let target: HTMLElement | null = null
    let start = [0, 0]

    const rowOf = (bar: HTMLElement | null) => emboss.state.rows.find(r => r.id === bar?.dataset.id)
    const place = (x: number, y: number) => {
      const body = container.querySelector('.emboss-body')!
      const box = body.getBoundingClientRect()
      return [x - box.left + body.scrollLeft, y - box.top + body.scrollTop]
    }

    function onOver(e: Event) {
      if (from || container.classList.contains('emboss-readonly') || emboss.state.density === 'presentation') return
      const bar = (e.target as HTMLElement).closest<HTMLElement>(BARS)
      if (bar && dot.parentElement !== bar && !rowOf(bar)?.undated) bar.append(dot)
    }

    function onDown(e: PointerEvent) {
      const row = rowOf(dot.closest<HTMLElement>(BARS))
      if (e.button !== 0 || !row) return
      e.preventDefault()
      from = row
      const box = dot.getBoundingClientRect()
      start = place(box.left + box.width / 2, box.top + box.height / 2)
      svg = document.createElementNS(SVG_NS, 'svg')
      svg.classList.add('emboss-link')
      svg.append(document.createElementNS(SVG_NS, 'path'))
      container.querySelector('.emboss-body')!.append(svg)
      container.classList.add('emboss-linking')
      document.addEventListener('pointermove', onMove)
      document.addEventListener('pointerup', onUp)
      document.addEventListener('pointercancel', stop)
      document.addEventListener('keydown', onKey)
    }

    function onMove(e: PointerEvent) {
      const [x, y] = place(e.clientX, e.clientY)
      svg!.firstElementChild!.setAttribute('d', `M ${start[0]} ${start[1]} L ${x} ${y}`)
      const bar = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(BARS) ?? null
      const row = container.contains(bar) ? rowOf(bar) : undefined
      const ok = !!row && row !== from && !row.undated && !waitsFor(emboss.state.rows, from!, row.id)
      target?.classList.remove('emboss-link-target')
      target = ok ? bar : null
      target?.classList.add('emboss-link-target')
      container.classList.toggle('emboss-link-no', !!row && row !== from && !ok)
    }

    function onUp() {
      const row = rowOf(target), first = from!
      stop()
      if (!row) return
      const known = row.dependencies.includes(first.id)
      emboss.updateRow(row.id, { dependencies: known ? row.dependencies.filter(d => d !== first.id) : [...row.dependencies, first.id] })
    }

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') stop()
    }

    function stop() {
      from = null
      target?.classList.remove('emboss-link-target')
      target = null
      svg?.remove()
      dot.remove()
      container.classList.remove('emboss-linking', 'emboss-link-no')
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', stop)
      document.removeEventListener('keydown', onKey)
    }

    dot.addEventListener('pointerdown', onDown)
    dot.addEventListener('click', e => e.stopPropagation())
    container.addEventListener('pointerover', onOver)
    emboss.on('onDestroy', () => { stop(); container.removeEventListener('pointerover', onOver) })
  },

  styles: `
    .emboss-link-dot {
      position: absolute; right: 7px; bottom: -8px; width: 13px; height: 13px; padding: 0; z-index: 6; touch-action: none;
      border: 2px solid var(--emboss-surface); border-radius: 50%; background: var(--emboss-ink-2); cursor: crosshair; opacity: 0;
    }
    .emboss-link-dot::before { content: ''; position: absolute; inset: -2px -7px -7px; border-radius: 50%; } .emboss-milestone > .emboss-link-dot { right: calc(50% - 6px); bottom: -17px; }
    .emboss-bar:hover > .emboss-link-dot, .emboss-linking .emboss-link-dot { opacity: 1; }
    svg.emboss-link { position: absolute; top: 0; left: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; z-index: 7; }
    svg.emboss-link path { stroke: var(--emboss-ink-2); stroke-width: 2px; stroke-dasharray: 5 4; fill: none; }
    .emboss-linking, .emboss-linking * { cursor: crosshair !important; }
    .emboss-link-no, .emboss-link-no * { cursor: not-allowed !important; }
    .emboss-bar.emboss-link-target { outline: 2px solid var(--emboss-ink-2); outline-offset: 2px; }
  `,
}
