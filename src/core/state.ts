/**
 * @emboss-js/core — state.ts
 * CONTRACT: Section 2 (State), Section 2 scale table
 *
 * Creates initial state, recalculates scale on view/density change,
 * handles all state mutations. Extensions never mutate state directly.
 */

import type { EmbossState, Scale, Row, RowInput } from './types'

// Scale values: view × density → pixel values
// From Spec Section 2 table
const SCALES: Record<string, Record<string, Omit<Scale, 'totalDays' | 'startDate'>>> = {
  working: {
    day:     { dayWidth: 44, rowHeight: 44, barHeight: 26, barRadius: 13, labelSize: 11.5 },
    week:    { dayWidth: 32, rowHeight: 44, barHeight: 26, barRadius: 13, labelSize: 11.5 },
    month:   { dayWidth: 12, rowHeight: 40, barHeight: 22, barRadius: 11, labelSize: 11.5 },
    quarter: { dayWidth: 7,  rowHeight: 40, barHeight: 22, barRadius: 11, labelSize: 11.5 },
  },
  presentation: {
    day:     { dayWidth: 48, rowHeight: 60, barHeight: 34, barRadius: 17, labelSize: 13 },
    week:    { dayWidth: 36, rowHeight: 60, barHeight: 34, barRadius: 17, labelSize: 13 },
    month:   { dayWidth: 14, rowHeight: 56, barHeight: 30, barRadius: 15, labelSize: 12.5 },
    quarter: { dayWidth: 8,  rowHeight: 56, barHeight: 30, barRadius: 15, labelSize: 12.5 },
  },
  dense: {
    day:     { dayWidth: 44, rowHeight: 30, barHeight: 18, barRadius: 9, labelSize: 10 },
    week:    { dayWidth: 32, rowHeight: 30, barHeight: 18, barRadius: 9, labelSize: 10 },
    month:   { dayWidth: 10, rowHeight: 28, barHeight: 16, barRadius: 8, labelSize: 9.5 },
    quarter: { dayWidth: 5,  rowHeight: 28, barHeight: 16, barRadius: 8, labelSize: 9.5 },
  },
}

// Minimum visible days per view — ensures the header shows meaningful time spans
const MIN_DAYS: Record<string, number> = {
  day: 30,
  week: 42,
  month: 90,
  quarter: 180,
}

const AFTER_PX = 110

/** The day width at which everything fits into `width` px. */
export function fitDayWidth(width: number, view: string, rows: Row[]): number {
  const days = rows.reduce((m, r) => Math.max(m, r.start + r.duration), 1)
  const px = Math.min((width - AFTER_PX) / days, width / (days + 14), width / (MIN_DAYS[view] ?? 30))
  return Math.floor(px * 100) / 100
}

/** Row height in px. Phases are shorter in presentation mode; extensions can set their own. */
export function rowHeight(row: Row, state: EmbossState): number {
  if (row.height) return row.height
  return row.type === 'phase' && state.density === 'presentation' ? 32 : state.scale.rowHeight
}

export function calcScale(view: string, density: string, rows: Row[], startDate: Date, dayWidth?: number): Scale {
  const base = { ...(SCALES[density]?.[view] ?? SCALES.working.week) }
  const maxEnd = rows.reduce((m, r) => Math.max(m, r.start + r.duration), 0)
  const minDays = MIN_DAYS[view] ?? 30
  if (dayWidth) base.dayWidth = dayWidth
  // Two weeks after the last bar, or more when days are narrow: a date stands there
  const after = Math.max(14, Math.floor(AFTER_PX / base.dayWidth))
  return { ...base, totalDays: Math.max(maxEnd + after, minDays), startDate }
}

/** Fill in what a row leaves out. The same objects are kept, so an app can go on using its own. */
export function completeRows(rows: RowInput[]): Row[] {
  for (const r of rows) {
    const { parentId = null, progress = 0, type = 'task' } = r
    const defaults: Omit<Row, 'id' | 'name'> = {
      type, parentId, progress, start: 0, duration: type === 'milestone' ? 0 : 1, depth: parentId === null ? 0 : 1,
      status: progress >= 100 ? 'done' : progress > 0 ? 'active' : 'upcoming', dependencies: [], collapsed: false, hidden: false,
    }
    for (const [key, value] of Object.entries(defaults)) if ((r as any)[key] === undefined) (r as any)[key] = value
  }
  return rows as Row[]
}

export function createState(rows: Row[], startDate: Date): EmbossState {
  return {
    rows,
    visibleRows: [],
    view: 'week',
    density: 'working',
    theme: 'grayscale',
    collapsed: {},
    selected: null,
    hoveredRow: null,
    moveDependencies: false,
    dependencyLines: 'hover',
    settings: {
      markWeekends: false,
      excludeWeekends: false,
      holidays: {},
      ignoredDays: [],
    },
    scale: calcScale('week', 'working', rows, startDate),
  }
}

export function recalcHidden(state: EmbossState): void {
  const { rows, collapsed } = state
  const byId = new Map(rows.map(r => [r.id, r]))
  for (const row of rows) {
    if (!row.parentId) { row.hidden = false; continue }
    // Walk up parent chain — if any ancestor is collapsed, this row is hidden
    let pid: string | null = row.parentId
    let hide = false
    while (pid) {
      if (collapsed[pid]) { hide = true; break }
      pid = byId.get(pid)?.parentId ?? null
    }
    row.hidden = hide
  }
}
