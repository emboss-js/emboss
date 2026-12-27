/**
 * @emboss-js/core — index.ts (core)
 * CONTRACT: Section 2 (state mutations), Section 5 (extension registration), Section 10 Phase 2
 *
 * The Emboss class. Creates state, registers extensions, runs render cycle.
 * Phase 2: container DOM, renderers, drag + hover wiring.
 */

import type {
  Row, RowInput, EmbossState, EmbossExtension, EmbossInstance,
  SidebarRenderer, BarRenderer, HeaderRenderer, BarLook, LevelsConfig, BrandConfig, LinksConfig,
} from './types'
import { daysBetween, startOfDay } from './dates'
import { createState, completeRows, calcScale, recalcHidden, rowHeight, fitDayWidth } from './state'
import { renderBar, readFont, BAR_STYLES, ORGANIZE_CLASS } from './renderers/bar'
import { renderHeader, HEADER_STYLES } from './renderers/header'
import { renderGrid, GRID_STYLES } from './renderers/grid'
import { initDrag, DRAG_STYLES } from './drag'

export interface EmbossConfig {
  extensions?: EmbossExtension[]
  theme?: string
  density?: EmbossState['density']
  view?: EmbossState['view']
  startDate?: Date
  /** Show only: bars can be clicked but not dragged. */
  readOnly?: boolean
  /** For Organize, the paid extensions. The free part never reads it. */
  licenseKey?: string
  moveDependencies?: boolean
  /** Lines between rows that depend on each other: only while pointing at a bar (default), or always. */
  dependencyLines?: 'hover' | 'always'
  /** The day "today" is for the person. Default: today where the browser is. */
  today?: Date
  /** Language of month and day names, for example "de" or "pt-BR". Default: English. */
  locale?: string
  /** Shade Saturdays and Sundays. */
  markWeekends?: boolean
  /** Days off to shade: ['2027-01-01'], or with names to show: { '2027-01-01': 'New Year' }. */
  holidays?: string[] | Record<string, string>
  /** The few words the chart writes itself. */
  words?: { today?: string; list?: string }
  /** px per day, instead of the width that comes with the view. */
  dayWidth?: number
  sidebar?: { columns?: string[]; title?: string }
  /**
   * Settings for the `milestones` extension (Organize). A diamond is empty until it is reached,
   * then solid. With showProgress it fills up with the work toward it.
   */
  milestones?: { showProgress?: boolean }
  /** Settings for the `brand` extension (Organize): your color and a look. */
  brand?: BrandConfig
  links?: LinksConfig
  /** Which rows the `focus` extension (Organize) reacts to. Default: ['milestone']. */
  focus?: { types?: string[] }
  /** Settings for the `levels` extension (Organize). */
  levels?: LevelsConfig
}

const CORE_STYLES = `
.emboss {
  position: relative;
  overflow: hidden;
  height: 100%;
  background: var(--emboss-bg);
  color: var(--emboss-ink);
  font-family: var(--emboss-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
  font-size: var(--emboss-label-size);
  line-height: 1.4;
  -webkit-font-smoothing: antialiased;
}
.emboss-body {
  position: relative;
  overflow: auto;
}
.emboss-spacer {
  pointer-events: none;
}
.emboss-bars {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
}
@media (prefers-reduced-motion: reduce) {
  .emboss *, .emboss *::before, .emboss *::after, .emboss-tip {
    animation: none !important;
    transition: none !important;
  }
}
`

export class Emboss implements EmbossInstance {
  state: EmbossState
  readonly options: EmbossConfig
  get rows(): Row[] { return this.state.rows }
  private container: HTMLElement
  private extensions: EmbossExtension[] = []
  private listeners: Record<string, ((...args: any[]) => any)[]> = {}

  // Merged renderer maps — built from extensions in registration order
  private sidebarRenderers: Record<string, SidebarRenderer> = {}
  private barRenderers: Record<string, BarRenderer> = {}
  private headerRenderer: HeaderRenderer | null = null
  private look: BarLook | null = null
  private mentioned = false

  // DOM skeleton — created once, re-used on subsequent renders
  private headerEl: HTMLElement | null = null
  private bodyEl: HTMLElement | null = null
  private gridEl: HTMLElement | null = null
  private barsEl: HTMLElement | null = null
  private spacerEl: HTMLElement | null = null
  private dragCleanup: (() => void) | null = null
  // This chart's own <style> tags, so destroying one chart leaves others alone
  private styleEls: HTMLStyleElement[] = []

  constructor(target: string | HTMLElement, rows: RowInput[], config: EmbossConfig = {}) {
    const el = typeof target === 'string' ? document.querySelector(target) : target
    if (!el) throw new Error(`Emboss: no element found for "${target}"`)
    this.container = el as HTMLElement
    this.options = config

    // Project start: config.startDate or today
    const startDate = config.startDate ? new Date(config.startDate) : new Date()
    startDate.setHours(0, 0, 0, 0)
    this.state = createState(completeRows(rows), startDate)

    if (config.view) this.state.view = config.view
    if (config.theme) this.state.theme = config.theme
    if (config.moveDependencies) this.state.moveDependencies = true
    if (config.dependencyLines) this.state.dependencyLines = config.dependencyLines

    if (config.dayWidth) this.state.dayWidth = config.dayWidth
    if (config.locale) this.state.locale = config.locale
    if (config.markWeekends) this.state.settings.markWeekends = true
    const off = config.holidays
    if (off) this.state.settings.holidays = Array.isArray(off) ? Object.fromEntries(off.map(day => [day, ''])) : off

    // Recalculate scale with final view/density
    this.rescale()

    // Inject core styles
    this.injectStyles('core', CORE_STYLES + BAR_STYLES + HEADER_STYLES + GRID_STYLES + DRAG_STYLES)

    // Register extensions in order — later overrides earlier
    if (config.extensions) {
      for (const ext of config.extensions) this.use(ext)
    }

    // After the extensions: dense and presentation come with Organize
    if (config.density && this.allowsDensity(config.density)) {
      this.state.density = config.density
      this.rescale()
    }

    this.render()
  }

  private injectStyles(name: string, css: string): void {
    const style = document.createElement('style')
    style.textContent = css
    style.dataset.emboss = name
    document.head.appendChild(style)
    this.styleEls.push(style)
  }

  use(ext: EmbossExtension): void {
    // An extension may refuse, for example without a license key. The chart goes on without it.
    if (ext.check && !ext.check(this.options.licenseKey)) return

    this.extensions.push(ext)

    // Merge renderers
    if (ext.sidebarRenderer) Object.assign(this.sidebarRenderers, ext.sidebarRenderer)
    if (ext.barRenderer) Object.assign(this.barRenderers, ext.barRenderer)
    if (ext.headerRenderer) this.headerRenderer = ext.headerRenderer
    if (ext.look) this.look = ext.look

    // Inject styles
    if (ext.styles) {
      const style = document.createElement('style')
      style.textContent = ext.styles
      style.dataset.embossExt = ext.name
      document.head.appendChild(style)
      this.styleEls.push(style)
    }

    // Init
    if (ext.init) ext.init(this)
  }

  remove(name: string): void {
    const idx = this.extensions.findIndex(e => e.name === name)
    if (idx === -1) return

    this.extensions.splice(idx, 1)

    // Remove injected styles
    this.styleEls.find(el => el.dataset.embossExt === name && el.isConnected)?.remove()

    // Rebuild renderer maps from remaining extensions
    this.sidebarRenderers = {}
    this.barRenderers = {}
    this.headerRenderer = null
    this.look = null
    for (const ext of this.extensions) {
      if (ext.sidebarRenderer) Object.assign(this.sidebarRenderers, ext.sidebarRenderer)
      if (ext.barRenderer) Object.assign(this.barRenderers, ext.barRenderer)
      if (ext.headerRenderer) this.headerRenderer = ext.headerRenderer
      if (ext.look) this.look = ext.look
    }

    this.render()
  }

  // ─── State mutations (Section 2) ───────────────────────────────────────────

  setView(view: EmbossState['view']): void {
    this.state.view = view
    this.rescale()
    this.emit('onViewChange', view)
    this.render()
  }

  setDensity(density: EmbossState['density']): void {
    if (!this.allowsDensity(density)) return
    this.state.density = density
    this.rescale()
    this.emit('onDensityChange', density)
    this.render()
  }

  setTheme(theme: string): void {
    this.state.theme = theme
    // Remove base theme classes but preserve vivid overlay
    this.container.classList.remove('emboss-grayscale', 'emboss-dark')
    this.container.classList.add(`emboss-${theme}`)
    this.emit('onThemeChange', theme)
    this.render()
  }

  /** Lines between rows that depend on each other: always, or only for the bar under the pointer. */
  setDependencyLines(when: EmbossState['dependencyLines']): void {
    this.state.dependencyLines = when
    this.render()
  }

  /** Set how wide a day is, for example to fit a whole project on screen. null goes back to the view's own width. */
  setDayWidth(px: number | null): void {
    this.state.dayWidth = px ?? undefined
    this.rescale()
    this.render()
  }

  /** Make everything fit next to the list, with days at least `minDayWidth` px wide. Call it again when the size changes. */
  fit(minDayWidth = 4): void {
    if (!this.bodyEl?.clientWidth) return
    this.setDayWidth(Math.max(minDayWidth, fitDayWidth(this.bodyEl.clientWidth, this.state.view, this.state.rows)))
  }

  toggleCollapse(rowId: string): void {
    this.setCollapsed([rowId], !this.state.collapsed[rowId])
  }

  /** Open or close several rows and draw once. */
  setCollapsed(rowIds: string[], collapsed: boolean): void {
    const changed = rowIds.filter(id => !!this.state.collapsed[id] !== collapsed)
    for (const id of changed) this.state.collapsed[id] = collapsed
    recalcHidden(this.state)
    for (const id of changed) {
      const row = this.state.rows.find(r => r.id === id)
      if (row) this.emit('onCollapse', row, collapsed)
    }
    this.render()
  }

  updateRow(rowId: string, changes: Partial<Row>): void {
    this.updateRows([{ id: rowId, changes }])
  }

  /** Change several rows and draw once. Ends with one onRowsUpdated for all of them. */
  updateRows(updates: { id: string; changes: Partial<Row> }[]): void {
    const updated: Row[] = []
    for (const { id, changes } of updates) {
      const row = this.state.rows.find(r => r.id === id)
      if (!row) continue
      // Let extensions reject the update
      if (this.emit('onRowUpdate', row, changes) === false) continue
      // Auto-derive status when progress changes
      if (changes.progress !== undefined && !changes.status) {
        if (changes.progress >= 100) changes.status = 'done'
        else if (changes.progress > 0 && row.status !== 'active') changes.status = 'active'
      }
      Object.assign(row, changes)
      updated.push(row)
    }
    if (!updated.length) return
    this.rescale()
    this.render()
    this.emit('onRowsUpdated', updated)
  }

  /** Replace all rows, for example after the app loaded fresh data. What was collapsed stays collapsed. */
  setRows(input: RowInput[], startDate?: Date): void {
    const rows = completeRows(input)
    if (startDate) {
      this.state.scale.startDate = new Date(startDate)
      this.state.scale.startDate.setHours(0, 0, 0, 0)
    }
    this.state.rows = rows
    this.emit('onRowsSet', rows)
    recalcHidden(this.state)
    this.rescale()
    this.render()
  }

  /** Scroll the timeline so this day is in view, a third of the way in. */
  scrollToDate(date: Date): void {
    if (!this.bodyEl) return
    const { startDate, dayWidth } = this.state.scale
    this.bodyEl.scrollLeft = daysBetween(startDate, startOfDay(date)) * dayWidth - this.bodyEl.clientWidth / 3
  }

  private rescale(): void {
    const { view, density, rows, scale, dayWidth } = this.state
    this.state.scale = calcScale(view, density, rows, scale.startDate, dayWidth)
  }

  addRow(input: RowInput, afterId?: string): void {
    const [row] = completeRows([input])
    if (afterId) {
      const idx = this.state.rows.findIndex(r => r.id === afterId)
      if (idx >= 0) this.state.rows.splice(idx + 1, 0, row)
      else this.state.rows.push(row)
    } else {
      this.state.rows.push(row)
    }
    recalcHidden(this.state)
    this.rescale()
    this.render()
  }

  removeRow(rowId: string): void {
    this.state.rows = this.state.rows.filter(r => r.id !== rowId)
    for (const row of this.state.rows) {
      if (row.children) row.children = row.children.filter(id => id !== rowId)
    }
    recalcHidden(this.state)
    this.rescale()
    this.render()
  }

  /**
   * Put a row, with everything under it, in another place in the list: under
   * `parentId` (null for the top), before `beforeId` or else at the end.
   * With `type` it also becomes another kind of row, for example a to-do that turns into a subtask.
   * Returns false when that is not possible or a listener refused.
   */
  moveRow(rowId: string, parentId: string | null, beforeId: string | null = null, type?: string): boolean {
    const { rows } = this.state
    const row = rows.find(r => r.id === rowId)
    const parent = parentId === null ? null : rows.find(r => r.id === parentId)
    if (!row || parent === undefined || rowId === beforeId) return false

    // A row and everything under it, however deep
    const under = (id: string) => {
      const ids = new Set([id])
      for (let size = 0; size !== ids.size;) {
        size = ids.size
        for (const r of rows) if (r.parentId && ids.has(r.parentId)) ids.add(r.id)
      }
      return ids
    }
    const moving = under(rowId)
    if (parentId && moving.has(parentId)) return false

    const oldParent = rows.find(r => r.id === row.parentId) ?? null
    if (parent !== oldParent && this.emit('onRowReparent', row, oldParent, parent, type ?? row.type) === false) return false

    const group = rows.filter(r => moving.has(r.id))
    const rest = rows.filter(r => !moving.has(r.id))
    let at = beforeId ? rest.findIndex(r => r.id === beforeId) : -1
    if (at < 0 && parent) {
      const family = under(parent.id)
      at = rest.reduce((last, r, i) => (family.has(r.id) ? i : last), 0) + 1
    }
    if (at < 0) at = rest.length
    rest.splice(at, 0, ...group)

    const deeper = (parent ? parent.depth + 1 : 0) - row.depth
    for (const r of group) r.depth += deeper
    row.parentId = parentId
    if (type) row.type = type
    if (oldParent?.children) oldParent.children = oldParent.children.filter(id => id !== rowId)
    if (parent) parent.children = rest.filter(r => r.parentId === parent.id).map(r => r.id)

    this.state.rows = rest
    recalcHidden(this.state)
    this.render()
    this.emit('onRowReorder', rowId, at)
    return true
  }

  /** The renderer that draws this row type in the list; a later extension wins. */
  sidebarRendererFor(type: string): SidebarRenderer | undefined {
    return this.sidebarRenderers[type] ?? this.sidebarRenderers['*']
  }

  // ─── Event system ──────────────────────────────────────────────────────────

  on(event: string, handler: (...args: any[]) => void): void {
    if (!this.listeners[event]) this.listeners[event] = []
    this.listeners[event].push(handler)
  }

  emit(event: string, ...args: any[]): void | false {
    // Fire extension handlers first
    for (const ext of this.extensions) {
      const h = ext.handlers?.[event as keyof typeof ext.handlers] as any
      if (h && h(...args) === false) return false
    }
    // Fire registered listeners
    for (const fn of this.listeners[event] ?? []) {
      if (fn(...args) === false) return false
    }
  }

  // ─── Render cycle ──────────────────────────────────────────────────────────

  render(): void {
    // 1. Let extensions enrich rows
    let rows = this.state.rows
    for (const ext of this.extensions) {
      if (ext.enrichRows) rows = ext.enrichRows(rows, this.state)
    }

    // 2. Let extensions transform before render
    this.emit('onBeforeRender', rows, this.state)

    // 3. Ensure DOM skeleton exists
    if (!this.headerEl) this.createSkeleton()

    // 4. Filter visible rows
    const visibleRows = this.state.visibleRows = rows.filter(r => !r.hidden)
    const { scale } = this.state
    const isPres = this.state.density === 'presentation'
    const rowHeightFor = (r: Row) => rowHeight(r, this.state)
    const totalWidth = scale.totalDays * scale.dayWidth
    const totalHeight = visibleRows.reduce((sum, r) => sum + rowHeightFor(r), 0)

    // 5. Update container attributes
    this.container.dataset.density = this.state.density
    this.container.classList.toggle('emboss-dense', this.state.density === 'dense')
    this.container.classList.toggle('emboss-presentation', this.state.density === 'presentation')
    if (!this.container.classList.contains(`emboss-${this.state.theme}`)) {
      this.container.classList.remove('emboss-grayscale', 'emboss-dark')
      this.container.classList.add(`emboss-${this.state.theme}`)
    }

    this.container.classList.toggle('emboss-readonly', !!this.options.readOnly)
    this.container.classList.toggle(ORGANIZE_CLASS, this.hasOrganize(rows))

    // 6. Render header
    const headerContent = this.headerRenderer
      ? this.headerRenderer(scale, this.state)
      : renderHeader(scale, this.state)
    this.headerEl!.innerHTML = ''
    this.headerEl!.appendChild(headerContent)
    // Set header scroll content width so it can sync with body
    headerContent.style.minWidth = `${totalWidth}px`

    // 7. Render grid
    const rowHeights = visibleRows.map(r => rowHeightFor(r))
    const gridContent = renderGrid(scale, this.state, visibleRows.length, rowHeights)
    this.gridEl!.innerHTML = ''
    this.gridEl!.appendChild(gridContent)

    // 8. Render bars using DocumentFragment for batched DOM writes
    readFont(this.container)
    const fragment = document.createDocumentFragment()
    let yOffset = 0
    visibleRows.forEach((row) => {
      // Check for extension bar renderer override
      const extRenderer = this.barRenderers[row.type] ?? this.barRenderers['*']
      const barEl = extRenderer
        ? extRenderer(row, scale, this.state, this.container)
        : renderBar(row, scale, this.state, this.container, this.look)

      // Position vertically using accumulated offset
      const rh = rowHeightFor(row)
      if (row.height) {
        // A row that sets its own height also sizes its own bar
        const barH = parseFloat((barEl as HTMLElement).style.height) || scale.barHeight
        ;(barEl as HTMLElement).style.top = `${yOffset + Math.round((rh - barH) / 2)}px`
      } else if (barEl.classList.contains('emboss-bar-phase')) {
        const phaseH = isPres ? 7 : 5
        ;(barEl as HTMLElement).style.top = `${yOffset + Math.round((rh - phaseH) / 2)}px`
      } else {
        const barH = parseFloat((barEl as HTMLElement).style.height) || scale.barHeight
        const innerTop = Math.round((rh - barH) / 2)
        ;(barEl as HTMLElement).style.top = `${yOffset + innerTop}px`
      }
      yOffset += rh

      fragment.appendChild(barEl)
    })
    this.barsEl!.innerHTML = ''
    this.barsEl!.appendChild(fragment)

    // 9. Set content dimensions via spacer (in-flow element for scroll sizing)
    // Grid and bars are position:absolute — they don't contribute to scroll dimensions.
    // The spacer is in normal flow and defines the scrollable area.
    this.spacerEl!.style.width = `${totalWidth}px`
    this.spacerEl!.style.height = `${totalHeight}px`
    this.barsEl!.style.width = `${totalWidth}px`
    this.barsEl!.style.height = `${totalHeight}px`
    this.gridEl!.style.width = `${totalWidth}px`
    this.gridEl!.style.height = `${totalHeight}px`

    // 10. Emit afterRender for extensions
    this.emit('afterRender', this.container, scale, this.state)
  }

  /**
   * Is the Organize look (vivid colors, phase bars) here? An Organize extension
   * brings it. A chart that asks for the look without one gets a console line; a
   * purely free chart never logs anything.
   */
  private hasOrganize(rows: Row[]): boolean {
    const usesIt = this.container.classList.contains('emboss-vivid')
      || rows.some(r => r.type === 'phase' || r.type === 'subtask')
    if (usesIt && !this.look) this.mentionOrganize('Phases, subtasks and vivid colors')
    return !!this.look
  }

  private allowsDensity(density: EmbossState['density']): boolean {
    if (density === 'working' || this.look) return true
    this.mentionOrganize('Dense and presentation rows')
    return false
  }

  /** One line per chart, and the chart goes on. */
  private mentionOrganize(what: string): void {
    if (this.mentioned) return
    this.mentioned = true
    console.info(`[Emboss] ${what} are part of Organize, the paid extensions: https://getemboss.io/pricing. The chart works without them.`)
  }

  private createSkeleton(): void {
    this.container.classList.add('emboss')

    this.headerEl = document.createElement('div')
    this.headerEl.className = 'emboss-header'

    this.bodyEl = document.createElement('div')
    this.bodyEl.className = 'emboss-body'

    this.gridEl = document.createElement('div')
    this.gridEl.className = 'emboss-grid'

    this.barsEl = document.createElement('div')
    this.barsEl.className = 'emboss-bars'

    // Spacer: in-flow element that defines scrollable area.
    // Grid and bars are absolute-positioned and don't contribute to scroll dimensions.
    this.spacerEl = document.createElement('div')
    this.spacerEl.className = 'emboss-spacer'

    this.bodyEl.appendChild(this.spacerEl)
    this.bodyEl.appendChild(this.gridEl)
    this.bodyEl.appendChild(this.barsEl)

    this.container.innerHTML = ''
    this.container.appendChild(this.headerEl)
    this.container.appendChild(this.bodyEl)

    // Scroll sync: header follows body horizontal scroll
    this.bodyEl.addEventListener('scroll', () => {
      this.headerEl!.scrollLeft = this.bodyEl!.scrollLeft
    })

    // Init drag handling
    this.dragCleanup = initDrag(this.barsEl, {
      emit: (event: string, ...args: any[]) => this.emit(event, ...args),
      updateRows: updates => this.updateRows(updates),
      getState: () => this.state,
      isReadOnly: () => !!this.options.readOnly,
    })

    // Hover delegation
    this.barsEl.addEventListener('mouseover', (e: MouseEvent) => {
      const barEl = (e.target as HTMLElement).closest('.emboss-bar[data-id]') as HTMLElement | null
      if (barEl) {
        const rowId = barEl.dataset.id!
        const row = this.state.rows.find(r => r.id === rowId) ?? null
        if (row && this.state.hoveredRow !== row.id) {
          this.state.hoveredRow = row.id
          this.emit('onHover', row)
        }
      }
    })
    this.barsEl.addEventListener('mouseout', (e: MouseEvent) => {
      const barEl = (e.target as HTMLElement).closest('.emboss-bar[data-id]') as HTMLElement | null
      const related = (e as MouseEvent).relatedTarget as HTMLElement | null
      const stillInBar = related?.closest('.emboss-bar[data-id]')
      if (barEl && !stillInBar) {
        this.state.hoveredRow = null
        this.emit('onHover', null)
      }
    })

    // Click delegation
    this.barsEl.addEventListener('click', (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('button')) return // has its own meaning
      const barEl = (e.target as HTMLElement).closest('.emboss-bar[data-id]') as HTMLElement | null
      if (barEl) {
        const rowId = barEl.dataset.id!
        const row = this.state.rows.find(r => r.id === rowId)
        if (row) {
          this.state.selected = row.id
          this.emit('onClick', row, e)
        }
      }
    })
  }

  destroy(): void {
    this.emit('onDestroy')
    // Clean up drag
    if (this.dragCleanup) this.dragCleanup()
    // Remove injected styles
    this.styleEls.forEach(el => el.remove())
    this.styleEls = []
    this.container.innerHTML = ''
    this.container.classList.remove('emboss', 'emboss-readonly', ORGANIZE_CLASS)
    this.headerEl = null
    this.bodyEl = null
    this.gridEl = null
    this.barsEl = null
    this.spacerEl = null
    this.listeners = {}
  }
}
