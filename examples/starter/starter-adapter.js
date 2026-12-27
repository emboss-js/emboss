/**
 * Emboss starter adapter
 *
 * Shows your app's own items on an Emboss timeline and tells you what to save.
 * It uses only the free (MIT) part of Emboss and needs no license key.
 * Flat and gray on purpose: copy this file into your app and build on it.
 * The places to start are marked EXTEND. README.md in this folder explains them.
 *
 * MIT licensed, like the rest of the free part.
 */

import { Emboss, todayMarker, tooltips, dependencyArrows, drawDependencies } from '@emboss-js/core'

/**
 * @typedef {Object} Item             One thing on the timeline, in your app's words.
 * @property {string|number} id
 * @property {string} name
 * @property {string} start           First day, 'YYYY-MM-DD'
 * @property {string} end             Last day, 'YYYY-MM-DD' (this day is included)
 * @property {number} [progress]      0 to 100
 * @property {(string|number)[]} [dependsOn]  Ids of items that come first
 */

/**
 * @typedef {Object} Options
 * @property {(item: Item, changes: Partial<Item>) => any} [onSave]
 *           Called after someone moves, stretches or changes the progress of an item.
 *           Return a promise if saving takes time. If it fails, the item goes back.
 * @property {(error: Error, item: Item) => void} [onError]  Saving failed; the item is back where it was.
 * @property {(item: Item) => void} [onOpen]    Someone clicked an item.
 * @property {boolean} [readOnly]               Show only, nothing can be moved.
 * @property {boolean} [moveDependents]         Moving an item also moves what depends on it.
 * @property {boolean} [canLink]                Draw which item waits for which, from a dot on the bar.
 * @property {import('@emboss-js/core').EmbossConfig} [chart]  Anything else to pass to Emboss.
 */

const DAY = 86_400_000
const ROOM_BEFORE = 7 // empty days before the first item, so it can still be moved earlier

/** '2026-01-05' → that day at midnight, wherever the reader is. Null if it is not a date. */
function toDate(text) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(text ?? '')
  return parts ? new Date(+parts[1], parts[2] - 1, +parts[3]) : null
}

function toText(date) {
  const two = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

function daysBetween(from, to) {
  return Math.round((to - from) / DAY)
}

function plusDays(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

/**
 * @param {string|HTMLElement} target  Where the chart goes
 * @param {Item[]} items
 * @param {Options} [options]
 */
export function createTimeline(target, items, options = {}) {
  const { onSave, onError, onOpen, readOnly = false, moveDependents = false, canLink = false } = options

  /** Items as the app knows them, by row id. This is what "saved" means. */
  let known = new Map()
  let firstDay
  let puttingBack = false

  // ─── Your data → Emboss rows ──────────────────────────────────────────────
  // EXTEND: read more fields here (a color, a person, a type) and use them in
  // an extension. The app's own item is always one step away: timeline.item(id).

  function toRow(item) {
    const start = toDate(item.start) ?? toDate(item.end)
    const end = toDate(item.end) ?? start
    const progress = Math.min(100, Math.max(0, Math.round(item.progress ?? 0)))
    return {
      id: String(item.id),
      type: 'task',
      name: item.name,
      start: daysBetween(firstDay, start),
      duration: Math.max(1, daysBetween(start, end) + 1), // both days count
      progress,
      status: progress >= 100 ? 'done' : progress > 0 ? 'active' : 'upcoming',
      dependencies: (item.dependsOn ?? []).map(String),
      depth: 0,
      parentId: null,
      collapsed: false,
      hidden: false,
    }
  }

  /** Items without any date cannot be drawn. They are left out, never given a made-up date. */
  function load(list) {
    const dated = list.filter(item => toDate(item.start) ?? toDate(item.end))
    known = new Map(dated.map(item => [String(item.id), { ...item }]))
    const starts = dated.map(item => toDate(item.start) ?? toDate(item.end))
    const earliest = starts.length ? starts.reduce((a, b) => (a < b ? a : b)) : new Date()
    firstDay = plusDays(earliest, -ROOM_BEFORE)
    return dated.map(toRow)
  }

  // ─── Emboss rows → your data ──────────────────────────────────────────────

  function changesIn(row, before) {
    const now = {
      start: toText(plusDays(firstDay, row.start)),
      end: toText(plusDays(firstDay, row.start + row.duration - 1)),
      progress: row.progress,
    }
    const was = toRow(before)
    const changes = {}
    if (row.start !== was.start) changes.start = now.start
    if (row.start + row.duration !== was.start + was.duration) changes.end = now.end
    if (row.progress !== was.progress) changes.progress = now.progress
    if (row.dependencies.join() !== was.dependencies.join()) {
      changes.dependsOn = row.dependencies.map(id => known.get(id)?.id ?? id) // your own ids, numbers stay numbers
    }
    return changes
  }

  // ─── Saving ───────────────────────────────────────────────────────────────
  // EXTEND: this sends one item at a time. To send them together, collect
  // `rows` here and make one request.

  async function save(row) {
    const before = known.get(row.id)
    if (!before) return
    const changes = changesIn(row, before)
    if (!Object.keys(changes).length) return
    const after = { ...before, ...changes }
    known.set(row.id, after)
    try {
      await onSave?.({ ...after }, changes)
    } catch (error) {
      putBack(row.id, before, changes)
      onError?.(error, { ...known.get(row.id) })
    }
  }

  /** Undo only what failed, and only if nobody changed it again in the meantime. */
  function putBack(id, before, changes) {
    const current = known.get(id)
    if (!current) return
    const restored = { ...current }
    for (const key of Object.keys(changes)) {
      if (current[key] === changes[key]) restored[key] = before[key]
    }
    known.set(id, restored)
    const { start, duration, progress, status, dependencies } = toRow(restored)
    puttingBack = true
    chart.updateRows([{ id, changes: { start, duration, progress, status, dependencies } }])
    puttingBack = false
  }

  // ─── The chart ────────────────────────────────────────────────────────────

  const rows = load(items)
  const chart = new Emboss(target, rows, {
    view: 'week',
    ...options.chart,
    startDate: firstDay,
    readOnly,
    moveDependencies: moveDependents,
    // EXTEND: add your own extensions through options.chart.extensions.
    extensions: [todayMarker, tooltips, dependencyArrows, ...(canLink ? [drawDependencies] : []), ...(options.chart?.extensions ?? [])],
  })

  chart.on('onRowUpdate', (row, changes) => {
    if (changes.progress === 0) changes.status = 'upcoming' // back to not started
  })
  chart.on('onRowsUpdated', changed => {
    if (!puttingBack) changed.forEach(save)
  })
  chart.on('onClick', row => {
    if (known.has(row.id)) onOpen?.({ ...known.get(row.id) })
  })

  chart.scrollToDate(new Date())

  return {
    /** The Emboss chart itself, for everything this adapter doesn't cover. */
    chart,
    /** Show fresh data from your app. */
    setItems(list) {
      const fresh = load(list)
      chart.setRows(fresh, firstDay)
    },
    /** One item as it is now, or undefined. */
    item: id => (known.has(String(id)) ? { ...known.get(String(id)) } : undefined),
    /** All items as they are now. */
    items: () => [...known.values()].map(item => ({ ...item })),
    destroy: () => chart.destroy(),
  }
}
