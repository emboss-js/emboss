/**
 * @emboss-js/core — extensions/free/dependency-arrows.ts
 * CONTRACT: Section 7 (dependency arrows)
 *
 * An SVG behind the bars, one line per dependency: from the end of the row that comes first to the
 * start of the row that waits for it, with right angles, rounded corners and an arrowhead. From a
 * diamond the line goes straight up or down, so it doesn't cross the name. Hidden rows have no lines.
 *
 * `dependencyLines` in the chart's config, or chart.setDependencyLines():
 * - 'hover' (default): a bar's lines show while the pointer is on it.
 * - 'always': the lines stay, and the ones of the bar under the pointer get stronger.
 *
 * The line says where the two rows stand:
 * - both done: thin and faint
 * - the waiting row has not started: dotted (dashed next to Organize)
 * - anything else, so work is under way: solid
 * The arrowhead is a path of its own, so the dashes don't break it up. Lines that always show are
 * drawn stronger than lines that show on hover, so they can be read in the light and the dark look.
 */

import type { EmbossExtension, Row, Scale, EmbossState } from '../../core/types'
import { rowHeight } from '../../core/state'

const SVG_NS = 'http://www.w3.org/2000/svg'

function lineState(source: Row, target: Row): 'done' | 'upcoming' | 'active' {
  if (source.status === 'done' && target.status === 'done') return 'done'
  return target.status === 'upcoming' ? 'upcoming' : 'active'
}

export const dependencyArrows: EmbossExtension = {
  name: 'dependency-arrows',
  type: 'free',

  init(emboss) {
    let svg: SVGSVGElement | null = null

    emboss.on('afterRender', (container: HTMLElement, scale: Scale, state: EmbossState) => {
      const body = container.querySelector('.emboss-body') as HTMLElement | null
      if (!body) return

      const visibleRows = state.visibleRows
      const rowIndex = new Map<string, number>()
      const middle: number[] = [] // rows can differ in height
      let height = 0
      visibleRows.forEach((r, i) => {
        const h = rowHeight(r, state)
        rowIndex.set(r.id, i)
        middle.push(height + h / 2)
        height += h
      })

      // Create or reuse SVG
      if (!svg) {
        svg = document.createElementNS(SVG_NS, 'svg')
        svg.classList.add('emboss-dep')
        svg.setAttribute('aria-hidden', 'true')
      }
      svg.setAttribute('width', String(scale.totalDays * scale.dayWidth))
      svg.setAttribute('height', String(height))
      svg.classList.toggle('emboss-dep-always', state.dependencyLines === 'always')
      svg.innerHTML = ''

      for (const target of visibleRows) {
        if (!target.dependencies || target.dependencies.length === 0 || target.undated) continue
        const tIdx = rowIndex.get(target.id)!

        for (const depId of target.dependencies) {
          const sIdx = rowIndex.get(depId)
          if (sIdx === undefined || visibleRows[sIdx].undated) continue
          const source = visibleRows[sIdx], side = tIdx > sIdx ? 1 : -1, diamond = source.type === 'milestone' && !source.duration
          const line = document.createElementNS(SVG_NS, 'g')
          const paths = endToStart(
            Math.max(source.start * scale.dayWidth + (diamond ? 0 : 12), (source.start + source.duration) * scale.dayWidth), middle[sIdx] + (diamond ? 13 * side : 0),
            target.start * scale.dayWidth, middle[tIdx],
            middle[tIdx] - side * rowHeight(target, state) / 2,
            diamond ? 0 : source.outcome && state.collapsed[source.id] ? 30 : 12, container.classList.contains('emboss-organize') ? 4 : 10, // past the diamond at its end
          )
          for (const d of paths) {
            const path = document.createElementNS(SVG_NS, 'path')
            path.setAttribute('d', d)
            line.appendChild(path)
          }
          line.dataset.f = source.id
          line.dataset.t = target.id
          line.dataset.state = lineState(source, target)
          svg.appendChild(line)
        }
      }

      // Ensure SVG is in the DOM
      if (!svg.parentElement || svg.parentElement !== body) {
        body.appendChild(svg)
      }
      highlight(svg, state.hoveredRow)
    })

    // Update highlights on hover without full re-render
    emboss.on('onHover', (_row: Row | null) => {
      if (svg) highlight(svg, emboss.state.hoveredRow)
    })
  },

  styles: `
    svg.emboss-dep { position: absolute; top: 0; left: 0; pointer-events: none; z-index: 0; overflow: visible; }
    svg.emboss-dep g { opacity: 0; transition: opacity 0.2s; }
    svg.emboss-dep path {
      fill: none; stroke: var(--emboss-ink-3); stroke-width: 1.5px; stroke-linecap: round; stroke-linejoin: round;
      transition: stroke 0.15s;
    }
    svg.emboss-dep g[data-state=upcoming] path:first-child { stroke-dasharray: 5 3; stroke-linecap: butt; }
    svg.emboss-dep g[data-state=upcoming] path { stroke: var(--emboss-ink-4); }
    svg.emboss-dep g[data-state=done] path { stroke: var(--emboss-ink-5); stroke-width: 1.2px; }
    .emboss:not(.emboss-organize) svg.emboss-dep path { stroke-width: 1.2px; }
    .emboss:not(.emboss-organize) svg.emboss-dep g[data-state=upcoming] path:first-child { stroke-width: 1.5px; stroke-dasharray: 0.5 4; stroke-linecap: round; }
    svg.emboss-dep g.emboss-dep-on { opacity: 0.65; }
    svg.emboss-dep g.emboss-dep-on[data-state=upcoming] { opacity: 0.5; }
    svg.emboss-dep g.emboss-dep-on[data-state=done] { opacity: 0.4; }
    svg.emboss-dep-always g[data-state] { opacity: 1; }
    svg.emboss-dep-always g[data-state=done] path { stroke: var(--emboss-ink-4); }
    svg.emboss-dep-always g[data-state=upcoming] path { stroke: var(--emboss-ink-3); }
    svg.emboss-dep-always g.emboss-dep-on[data-state] { opacity: 1; }
    svg.emboss-dep-always.emboss-dep g.emboss-dep-on[data-state] path { stroke: var(--emboss-ink); stroke-width: 2.25px; }
  `,
}

/** Marks the lines from and to the bar under the pointer. */
function highlight(svg: SVGSVGElement, hoveredRow: string | null): void {
  for (const line of svg.querySelectorAll('g')) {
    line.classList.toggle('emboss-dep-on', !!hoveredRow && (line.dataset.f === hoveredRow || line.dataset.t === hoveredRow))
  }
}

/** From the end of one bar to the start of another: the line and its arrowhead. All corners are right angles. `out`: how far it runs before it may turn; with 0 it turns at once. */
export function endToStart(sx: number, sy: number, tx: number, ty: number, edge: number, out: number, corner = 4): [string, string] {
  const tip = tx - 2
  const points: [number, number][] = [[sx, sy]]
  const turn = tip - 12
  if (turn >= sx + out) points.push([out ? turn : sx, sy], [out ? turn : sx, ty])
  // It starts before the other one ends: go around, along the line between the two rows
  else points.push([sx + out, sy], [sx + out, edge], [turn, edge], [turn, ty])
  points.push([tip, ty])

  let d = `M ${sx} ${sy}`
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i]
    const next = points[i + 1]
    if (!next) { d += ` L ${x} ${y}`; break }
    const [px, py] = points[i - 1]
    const r = Math.min(corner, (Math.abs(x - px) + Math.abs(y - py)) / 2, (Math.abs(next[0] - x) + Math.abs(next[1] - y)) / 2)
    d += ` L ${x - Math.sign(x - px) * r} ${y - Math.sign(y - py) * r} Q ${x} ${y} ${x + Math.sign(next[0] - x) * r} ${y + Math.sign(next[1] - y) * r}`
  }
  return [d, `M ${tip - 5} ${ty - 4} L ${tip} ${ty} L ${tip - 5} ${ty + 4}`]
}
