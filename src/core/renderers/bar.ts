/**
 * @emboss-js/core — renderers/bar.ts
 * CONTRACT: Section 3.2 (BarRenderer), Section 9.1 (glass bar), 9.2 (labels), 9.5 (drag handles)
 *
 * Renders the glass track/fill/marker bar for type 'task' and 'subtask'.
 * Colors and the thin phase bar come from Organize, as a BarLook. Without it: plain gray bars.
 * A milestone without a duration is a plain diamond. Organize's milestones extension draws
 * the finished one: glass, a fill that shows progress, and colors.
 */

import type { Row, Scale, EmbossState, BarLook } from '../types'

/** Core sets this class on the container when an Organize extension is in use, which takes a valid key. */
export const ORGANIZE_CLASS = 'emboss-organize'

/** Vivid colors are part of Organize: the class alone is not enough. */
export function isVividOn(container?: HTMLElement): boolean {
  return !!container && container.classList.contains('emboss-vivid') && container.classList.contains(ORGANIZE_CLASS)
}

export function renderBar(row: Row, scale: Scale, state: EmbossState, container?: HTMLElement, look?: BarLook | null): HTMLElement {
  if (row.type === 'phase' && look) return look.phaseBar(row, scale, state, isVividOn(container))
  if (row.type === 'milestone' && !row.duration) return renderDiamond(row, scale)
  return renderTaskBar(row, scale, state, container, look)
}

function renderDiamond(row: Row, scale: Scale): HTMLElement {
  const size = scale.barHeight
  const bar = document.createElement('div')
  bar.className = 'emboss-bar emboss-bar-point'
  bar.dataset.id = row.id
  bar.dataset.status = row.status
  bar.dataset.type = row.type
  // Centered on its day with a margin, so dragging can set `left` like on any other bar
  bar.style.cssText = `left:${row.start * scale.dayWidth}px;margin-left:${-size / 2}px;width:${size}px;height:${size}px;`

  const diamond = document.createElement('div')
  diamond.className = 'emboss-bar-diamond'
  bar.appendChild(diamond)

  const label = document.createElement('div')
  label.className = 'emboss-bar-label emboss-bar-label-outside'
  label.style.cssText = `font-size:${scale.labelSize}px;height:${size}px;line-height:${size}px;`
  label.textContent = row.name
  bar.appendChild(label)
  return bar
}

// Measured once per text and size: charts draw the same names over and over
const widths = new Map<string, number>()
let pen: CanvasRenderingContext2D | null | undefined
let family = 'sans-serif'

/** Once before the bars are drawn: asking the browser per bar would be slow. */
export function readFont(container: HTMLElement): void {
  family = getComputedStyle(container).fontFamily || 'sans-serif'
}

function textWidth(text: string, size: number): number {
  const font = `600 ${size}px ${family}`
  const key = font + text
  let width = widths.get(key)
  if (width === undefined) {
    if (pen === undefined) pen = document.createElement('canvas').getContext?.('2d') ?? null
    if (pen) pen.font = font
    width = pen ? pen.measureText(text).width : text.length * size * 0.56
    if (widths.size > 5000) widths.clear()
    widths.set(key, width)
  }
  return width
}

function renderTaskBar(row: Row, scale: Scale, state: EmbossState, container?: HTMLElement, look?: BarLook | null): HTMLElement {
  const isVivid = isVividOn(container)
  const isDense = state.density === 'dense'
  const isPres = state.density === 'presentation'
  const left = row.start * scale.dayWidth
  // Minimum bar width — density-aware
  const minWidth = isDense
    ? (scale.dayWidth <= 5 ? 6 : scale.dayWidth <= 10 ? 8 : scale.barHeight)
    : scale.barHeight
  const width = Math.max(row.duration * scale.dayWidth, minWidth)
  const barTop = Math.round((scale.rowHeight - scale.barHeight) / 2)
  const r = scale.barRadius

  const bar = document.createElement('div')
  bar.className = 'emboss-bar'
  bar.dataset.id = row.id
  bar.dataset.status = row.status
  bar.dataset.type = row.type
  bar.style.cssText = `left:${left}px;width:${width}px;top:${barTop}px;height:${scale.barHeight}px;border-radius:${r}px;`

  // Track — pill-shaped container behind fill
  const track = document.createElement('div')
  track.className = 'emboss-bar-track'
  bar.appendChild(track)

  // Fill
  const progress = Math.max(0, Math.min(100, row.progress))
  const isUpcoming0 = row.status === 'upcoming' && progress === 0
  const fillWidth = isUpcoming0
    ? width // upcoming 0%: fill covers full width at reduced opacity
    : Math.max(progress > 0 ? 14 : 0, width * progress / 100)

  // Fill radius: left-rounded only when partial, full at 100%
  const fillRadius = progress >= 100 || isUpcoming0
    ? `${r}px`
    : `${r}px 0 0 ${r}px`

  const fill = document.createElement('div')
  fill.className = 'emboss-bar-fill'
  fill.style.cssText = `width:${fillWidth}px;border-radius:${fillRadius};`

  // Phase-colored fill gradients in vivid mode
  const pc = isVivid && look ? look.colors(row, state) : null
  if (pc) {
    bar.style.setProperty('--emboss-c1', pc[0])
    fill.style.backgroundImage = `linear-gradient(90deg, ${pc[0]}, ${pc[1]})`
    if (row.type === 'subtask') fill.style.opacity = '0.7'
  }

  // The gradient spans the whole bar and stays put; progress uncovers it
  if (isVivid && fillWidth > 0) fill.style.backgroundSize = `${(width / fillWidth) * 100}% 100%`

  bar.appendChild(fill)

  // Progress marker dot (hidden at 0% and 100%; hidden in dense — minibar replaces it)
  if (!isDense && progress > 0 && progress < 100) {
    const marker = document.createElement('div')
    marker.className = 'emboss-bar-marker'
    marker.style.left = `${fillWidth - 6}px`
    bar.appendChild(marker)
  }

  // Label — child of bar (not fill) to avoid clipping
  const label = document.createElement('div')
  label.className = 'emboss-bar-label'
  label.style.cssText = `font-size:${scale.labelSize}px;height:${scale.barHeight}px;line-height:${scale.barHeight}px;`

  // A name goes inside only when all of it can be read there; otherwise next to the bar
  const fits = (text: string) =>
    scale.barHeight >= scale.labelSize + 3 && textWidth(text, scale.labelSize) + 22 <= width

  if (isDense) {
    const hasSidebar = container?.classList.contains('emboss-has-sidebar') ?? false
    if (hasSidebar) {
      // Sidebar active: inside label on wide bars, hidden on narrow (sidebar identifies)
      if (width > 50) {
        label.textContent = row.name
        label.classList.add('emboss-bar-label-inside')
      } else {
        label.style.display = 'none'
      }
    } else {
      // No sidebar: no labels, hover shows floating name tag
      label.style.display = 'none'
      bar.addEventListener('mouseenter', () => {
        const tag = document.createElement('div')
        tag.className = 'emboss-dense-tag'
        tag.textContent = row.name
        tag.style.left = `${left}px`
        tag.style.top = `${barTop - 18}px`
        ;(bar as any)._denseTag = tag
        bar.parentElement?.appendChild(tag)
      })
      bar.addEventListener('mouseleave', () => {
        ;(bar as any)._denseTag?.remove()
        ;(bar as any)._denseTag = null
      })
    }
  } else if (isPres) {
    // Presentation: bolder, · separator
    const progressText = progress > 0 && progress < 100 ? ` \u00b7 ${progress}%` : ''
    label.textContent = row.name + progressText
    if (fits(label.textContent)) {
      label.classList.add('emboss-bar-label-inside')
      label.style.fontWeight = '600'
    } else {
      label.classList.add('emboss-bar-label-outside')
    }
  } else {
    const progressText = progress > 0 && progress < 100 ? ` ${progress}%` : ''
    label.textContent = row.name + progressText
    label.classList.add(fits(label.textContent) ? 'emboss-bar-label-inside' : 'emboss-bar-label-outside')
  }
  // On a thin bar the name is taller than the bar
  if (label.classList.contains('emboss-bar-label-outside') && scale.barHeight < scale.labelSize + 6) {
    const h = Math.ceil(scale.labelSize * 1.5)
    label.style.height = label.style.lineHeight = `${h}px`
    label.style.top = `${(scale.barHeight - h) / 2}px`
  }
  bar.appendChild(label)

  // The dot would sit on the letters: it waits until someone points at the bar
  if (label.classList.contains('emboss-bar-label-inside')
    && fillWidth - 6 < 12 + textWidth(label.textContent ?? '', scale.labelSize)) {
    bar.querySelector('.emboss-bar-marker')?.classList.add('emboss-bar-marker-quiet')
  }

  // Dark text on the unfinished part, light text on the finished part: the name
  // lies under the fill, and a copy inside the fill is cut off where the fill ends.
  if (label.classList.contains('emboss-bar-label-inside') && row.status === 'active' && fillWidth > 0) {
    label.classList.add('emboss-bar-label-under')
    const copy = label.cloneNode(true) as HTMLElement
    copy.className = 'emboss-bar-label emboss-bar-label-on-fill'
    copy.setAttribute('aria-hidden', 'true')
    copy.style.width = `${width - 20}px`
    if (pc) {
      const text = copy.style.color = look!.textOn(...pc)
      // White on a gradient that ends light gets a dark edge around the letters
      copy.style.textShadow = text === '#ffffff' && pc[0] !== pc[1] ? '0 0 3px rgba(0,0,0,.9), 0 0 1px rgba(0,0,0,.9)' : 'none'
    }
    fill.appendChild(copy)
  }

  // Minibar progress indicator (dense only, partial progress, skip at quarterly scale)
  if (isDense && progress > 0 && progress < 100 && scale.dayWidth >= 8) {
    const minibar = document.createElement('div')
    minibar.className = 'emboss-minibar'
    minibar.style.width = `${width * progress / 100}px`
    if (pc) minibar.style.background = pc[0]
    bar.appendChild(minibar)
  }

  // Drag handles (hidden in presentation and dense density)
  if (state.density === 'working') {
    const handleL = document.createElement('div')
    handleL.className = 'emboss-bar-handle emboss-bar-handle-left'
    bar.appendChild(handleL)

    const handleR = document.createElement('div')
    handleR.className = 'emboss-bar-handle emboss-bar-handle-right'
    bar.appendChild(handleR)
  }

  return bar
}

export const BAR_STYLES = `
.emboss-bar {
  position: absolute;
  cursor: pointer;
  user-select: none;
  outline: none;
}
.emboss-bar:focus {
  outline: none;
}

/* Milestone without a duration */
.emboss-bar-diamond {
  position: absolute;
  inset: 20%;
  box-sizing: border-box;
  transform: rotate(45deg);
  border: 2px solid var(--emboss-ink-4);
  border-radius: 2px;
  background: var(--emboss-surface);
}
.emboss-bar-point[data-status="done"] .emboss-bar-diamond { background: var(--emboss-ink-4); }

/* Track — pill-shaped container behind fill, inherits bar's border-radius */
.emboss-bar-track {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background-color: var(--emboss-track, #e8ecf1);
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.06);
}
.emboss-dark .emboss-bar-track {
  box-shadow: none;
}

.emboss-bar-fill {
  position: absolute;
  top: 0;
  left: 0;
  height: 100%;
  z-index: 1;
  overflow: hidden;
}

/* Glass highlight (::before) — top 2px, inset 4px, height 40% */
.emboss-bar-fill::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 4px;
  right: 4px;
  height: 40%;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255,255,255,0.5) 0%, rgba(255,255,255,0.12) 50%, transparent 100%);
  pointer-events: none;
}

/* Shadow (::after) — bottom 0, height 35%, gradient to rgba(0,0,0,0.1) */
.emboss-bar-fill::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  height: 35%;
  border-radius: inherit;
  background: linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.1) 100%);
  pointer-events: none;
}

/* Status-driven fill gradients — via CSS custom properties for theme swaps */
.emboss-bar[data-status="active"] .emboss-bar-fill {
  background-image: var(--emboss-fill-active);
}
.emboss-bar[data-status="done"] .emboss-bar-fill {
  background-image: var(--emboss-fill-done);
}
.emboss-bar[data-status="upcoming"] .emboss-bar-fill {
  background-image: var(--emboss-fill-upcoming);
}

/* Opacity states — theme-responsive via CSS variables */
.emboss-bar[data-status="done"] > .emboss-bar-track,
.emboss-bar[data-status="done"] > .emboss-bar-fill {
  opacity: var(--emboss-opacity-done, 0.45);
  transition: opacity 0.15s;
}
.emboss-bar[data-status="done"]:hover > .emboss-bar-track,
.emboss-bar[data-status="done"]:hover > .emboss-bar-fill {
  opacity: 0.65;
}
.emboss-bar[data-status="upcoming"] .emboss-bar-fill {
  opacity: var(--emboss-opacity-upcoming, 0.2);
}
/* Not started is an outline, finished is a quiet full bar. So the two can be told apart. */
.emboss-bar[data-status="upcoming"] > .emboss-bar-track {
  background: transparent; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--emboss-c1, var(--emboss-ink-3)) 70%, var(--emboss-ink-3));
}

/* Progress marker dot — 12px outer, 6px inner, z-index 2 so labels render above */
.emboss-bar-marker {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  transform: translateY(-50%);
  z-index: 2;
  cursor: ew-resize;
  transition: transform 0.15s;
}

/* Marker inner status-colored dot */
.emboss-bar-marker::before {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  transform: translate(-50%, -50%);
}
.emboss-bar[data-status="active"] .emboss-bar-marker::before {
  background: var(--emboss-ink-3);
}
.emboss-bar[data-status="done"] .emboss-bar-marker::before {
  background: var(--emboss-ink-4);
}
.emboss-bar[data-status="upcoming"] .emboss-bar-marker::before {
  background: var(--emboss-ink-4);
}

/* On top of the name: only while pointing at the bar */
.emboss-bar-marker-quiet { opacity: 0; }
.emboss-bar:hover .emboss-bar-marker-quiet { opacity: 1; }

/* Marker hover scale */
.emboss-bar:hover .emboss-bar-marker {
  transform: translateY(-50%) scale(1.15);
}

/* Labels — z-index 4 above fill and marker */
.emboss-bar-label {
  position: absolute;
  top: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  pointer-events: none;
  z-index: 4;
}

/* Inside label — the theme's own text color, readable on pale and faded bars */
.emboss-bar-label-inside {
  left: 10px;
  right: 10px;
  color: var(--emboss-ink);
  font-weight: 500;
}
.emboss-dark .emboss-bar-label-inside { color: #fff; }
.emboss-bar-label-under { z-index: 0; }

/* The copy on the strong part of the bar */
.emboss-bar-label-on-fill {
  left: 10px;
  color: #fff;
  font-weight: 500;
  text-shadow: 0 1px 2px rgba(0,0,0,.2);
}
.emboss-dark .emboss-bar-label-on-fill { text-shadow: 0 1px 2px rgba(0,0,0,.4); }

/* Outside label — positioned right of bar, same vertical center */
.emboss-bar-label-outside {
  left: calc(100% + 6px);
  color: var(--emboss-ink-3);
  max-width: 200px;
}
.emboss-dense .emboss-bar-label-outside { max-width: 160px; }

/* Drag handles */
.emboss-bar-handle {
  position: absolute;
  top: 50%;
  width: 3px;
  height: 55%;
  background: rgba(255,255,255,0.4);
  border-radius: 2px;
  transform: translateY(-50%);
  opacity: 0;
  transition: opacity 0.15s;
  z-index: 5;
  cursor: ew-resize;
}
/* Easier to hit than the 3px you see: reaches to the end of the bar */
.emboss-bar-handle::after {
  content: '';
  position: absolute;
  inset: -40% -2px;
}
.emboss-bar-handle-left::after { left: -4px; }
.emboss-bar-handle-right::after { right: -4px; }
.emboss-bar:hover .emboss-bar-handle {
  opacity: 0.7;
}
.emboss-bar-handle-left {
  left: 4px;
}
.emboss-bar-handle-right {
  right: 4px;
}

/* Read only — nothing to grab */
.emboss-readonly .emboss-bar-handle { display: none; }
.emboss-readonly .emboss-bar-marker { cursor: inherit; }

/* ─── Minibar (dense mode progress indicator) ─────────────────────────── */

.emboss-minibar {
  position: absolute;
  bottom: -5px;
  left: 0;
  height: 3px;
  border-radius: 1.5px;
  background: var(--emboss-ink-3);
  opacity: 0.6;
}

/* ─── Dense mode overrides ────────────────────────────────────────────── */

/* Strip glass highlight — bars become flat */
.emboss-dense .emboss-bar-fill::before { display: none !important; }
/* Thinner bottom shadow */
.emboss-dense .emboss-bar-fill::after { height: 20%; }
/* Grab entire bar body */
.emboss-dense .emboss-bar { cursor: grab; }
.emboss-dense .emboss-bar:active { cursor: grabbing; }
/* Subtle hover — opacity bump, NOT scaleY transform */
.emboss-dense .emboss-bar:hover { opacity: 0.9; transform: none !important; }
/* Hide progress marker dots — minibar replaces them */
.emboss-dense .emboss-bar-marker { display: none !important; }
/* Hide drag handles */
.emboss-dense .emboss-bar-handle { display: none; }
/* Hide phase bars — sidebar shows grouping */
.emboss-dense .emboss-bar-phase { display: none !important; }
/* With sidebar: kill outside labels — only inside or hidden */
.emboss-dense.emboss-has-sidebar .emboss-bar-label-outside { display: none !important; }
/* Dense hover name tag (no-sidebar mode) */
.emboss-dense-tag {
  position: absolute;
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--emboss-surface);
  border: 1px solid var(--emboss-border);
  box-shadow: 0 2px 6px rgba(0,0,0,0.08);
  font-size: 10px;
  font-weight: 500;
  color: var(--emboss-ink-2);
  white-space: nowrap;
  pointer-events: none;
  z-index: 30;
}

/* ─── Presentation mode overrides ─────────────────────────────────────── */

/* No drag, no interaction chrome */
.emboss-presentation .emboss-bar { cursor: default; }
.emboss-presentation .emboss-bar:hover { transform: none; }
.emboss-presentation .emboss-bar-marker { cursor: default; }
/* Enhanced glass highlight */
.emboss-presentation .emboss-bar-fill::before {
  background: linear-gradient(180deg, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.15) 60%, transparent 100%);
}
/* Deeper shadow */
.emboss-presentation .emboss-bar-fill::after {
  height: 38%;
  background: linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.15) 100%);
}
/* Larger progress dot */
.emboss-presentation .emboss-bar-marker { width: 14px; height: 14px; }
.emboss-presentation .emboss-bar-marker::before { width: 8px; height: 8px; }
/* Bolder inside labels */
.emboss-presentation .emboss-bar-label-on-fill {
  text-shadow: 0 1px 3px rgba(0,0,0,0.25);
}
/* Phase bar slightly more visible in presentation */
.emboss-presentation .emboss-bar-phase { opacity: 0.3; }

/* Phase bar — grayscale default; vivid overrides set inline */
.emboss-bar-phase {
  pointer-events: none;
  background: var(--emboss-ink-4);
  opacity: 0.25;
}

/* Phase label — below the thin bar, left-aligned */
.emboss-bar-label-phase {
  top: 100%;
  left: 0;
  margin-top: 2px;
  color: var(--emboss-ink-3);
  font-weight: 600;
  font-size: 10px;
  letter-spacing: 0.3px;
  text-transform: uppercase;
}
`;
