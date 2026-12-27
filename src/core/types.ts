/**
 * @emboss-js/core — types.ts
 * CONTRACT: Sections 1 (Row), 2 (State/Scale), 3 (Renderers), 4 (Events), 5 (Extensions)
 *
 * This is THE source of truth for all types. Every other file imports from here.
 * If you're tempted to define a type elsewhere, don't — put it here.
 */

// ─── THE ONE RULE: Everything Is a Row ───────────────────────────────────────
// Spec Section 1. A phase is a row. A task is a row. A milestone is a row.
// The renderer receives an ordered array of these and produces pixels.

// The names Emboss knows. An app can add its own (see LevelsConfig.looks).
export type RowType = 'task' | 'phase' | 'milestone' | 'subtask' | 'project' | (string & {})

export interface Row {
  id: string
  type: RowType
  name: string
  depth: number           // 0 = top-level, 1 = nested under phase, 2 = subtask
  parentId: string | null // phase ID for tasks, task ID for subtasks
  collapsed: boolean      // only meaningful for rows with children
  hidden: boolean         // true when parent is collapsed — renderer skips

  // Timeline positioning
  start: number           // day offset from project start (0-indexed)
  duration: number        // in days (0 for milestones)
  progress: number        // 0–100
  status: 'done' | 'active' | 'upcoming'
  dependencies: string[]  // IDs of rows this depends on

  // Extension data — added by extensions, consumed by renderers
  assignee?: string
  assigneeColor?: string
  phaseColor?: string
  phaseName?: string
  isCritical?: boolean
  children?: string[]     // IDs of child rows (for collapse logic)
  assigneeImage?: string  // picture URL; without it the initials show
  color?: string          // the color a person picked; rows below inherit it
  outcome?: string        // what a milestone leads to; draws the diamond at its end
  outcomeReached?: boolean // fills the diamond
  childCount?: number     // how many rows are under this one, when the app doesn't send them
  undated?: boolean       // no dates yet: in the list, without a bar
  height?: number         // px; set by extensions whose rows are not all the same height
}

// ─── STATE ───────────────────────────────────────────────────────────────────
// Spec Section 2. One object. One source of truth.

/** What you have to give: everything else is filled in. */
export type RowInput = Pick<Row, 'id' | 'name'> & Partial<Row>

export interface EmbossState {
  rows: Row[]
  visibleRows: Row[]      // what is on screen, top to bottom, after extensions had their turn
  listTitle?: string      // heading above the list
  dayWidth?: number       // px per day; replaces the width that comes with the view
  locale?: string         // language of month and day names; English without it
  view: 'day' | 'week' | 'month' | 'quarter'
  density: 'working' | 'presentation' | 'dense'
  theme: 'grayscale' | 'dark' | string
  collapsed: Record<string, boolean>
  selected: string | null
  hoveredRow: string | null
  moveDependencies: boolean
  dependencyLines: 'hover' | 'always'
  settings: {
    markWeekends: boolean
    excludeWeekends: boolean
    holidays: Record<string, string>  // name by day, '2027-01-01': 'New Year'
    ignoredDays: string[]  // ISO date strings
  }
  scale: Scale
}

export interface Scale {
  dayWidth: number
  rowHeight: number
  barHeight: number
  barRadius: number
  totalDays: number
  startDate: Date
  labelSize: number
}

// ─── RENDERERS ───────────────────────────────────────────────────────────────
// Spec Section 3. Three slots per row. Core provides defaults.

// `rail` is true when the list is folded to a narrow strip
export type SidebarRenderer = (row: Row, state: EmbossState, rail?: boolean) => HTMLElement | null
export type BarRenderer = (row: Row, scale: Scale, state: EmbossState, container?: HTMLElement) => SVGElement | HTMLElement
export type HeaderRenderer = (scale: Scale, state: EmbossState) => HTMLElement

// ─── EVENTS ──────────────────────────────────────────────────────────────────
// Spec Section 4. The ONLY way user actions affect state.

export interface RowUpdate {
  start?: number
  duration?: number
  progress?: number
}

export interface EmbossEvents {
  onDragStart(row: Row, type: 'move' | 'resize-left' | 'resize-right' | 'progress'): void | false
  onDragMove(row: Row, delta: { days: number; progress?: number }): void
  onDragEnd(row: Row, update: RowUpdate): void | false
  /** A bar is about to move. Add the ids of other rows that should move along. */
  onDragFollow(row: Row, ids: Set<string>): void

  onClick(row: Row, event: MouseEvent): void
  onHover(row: Row | null): void
  onCollapse(row: Row, collapsed: boolean): void
  onViewChange(view: string): void
  onDensityChange(density: string): void
  onThemeChange(theme: string): void

  onRowUpdate(row: Row, changes: Partial<Row>): void | false
  /** After changes were applied: every row that changed, in one call. The place to save. */
  onRowsUpdated(rows: Row[]): void
  onRowReorder(rowId: string, newIndex: number): void
  onRowReparent(row: Row, oldParent: Row | null, newParent: Row | null, newType: string): void | false

  onBeforeRender(rows: Row[], state: EmbossState): Row[]
}

// ─── LEVELS ──────────────────────────────────────────────────────────────────
// Settings for the `levels` extension (Organize). All optional.

/** span: only shows how long something runs. bar: has its own dates and progress. item: a to-do. */
export type LevelLook = 'span' | 'bar' | 'item'

export interface LevelInfo {
  look: LevelLook
  children: Row[]         // rows directly under this one
  total: number           // how many there are (children, or row.childCount)
  done: number
  opens: boolean          // false when the children are only counted
}

export interface LevelsConfig {
  /** Subtasks as rows (default), or only as a count on the to-do. */
  subtasks?: 'rows' | 'count'
  /** Which look a row type gets. Add your own types here, for example { sprint: 'bar' }. */
  looks?: Record<string, LevelLook>
  /** One per row type, and `outcome`. Return an element, or null for no icon. */
  icons?: Record<string, (row: Row, info: LevelInfo) => Element | null>
  /** Heading above the list. Default: "Project". */
  title?: string
  /** The small text next to a name, or an element of your own. Default: "6 milestones", "2 of 3", "3 subtasks". */
  meta?: (row: Row, info: LevelInfo) => string | Element | null
  /** Text of the outcome row. Default: "Outcome: ...". */
  outcomeLabel?: (outcome: string) => string
  /** What the diamond means, for its tooltip and for screen readers. Default: "Outcome reached", "Outcome not reached yet". */
  outcomeState?: (reached: boolean) => string
  /** Where a milestone's percentage stands: on the bar, in small gray text beside it (default in the calm look), or nowhere. */
  percent?: 'bar' | 'beside' | 'none'
  /** Makes the diamond a button with the row's id in `data-outcome`, so the app can say more. It never moves or opens the bar. */
  outcomeButton?: boolean
  /** Default: "Jan 8". */
  formatDate?: (date: Date) => string
  /** Default: "Nov 2 to Jan 8". */
  formatRange?: (from: Date, to: Date) => string
  /** Let people drag rows up and down in the list, or move them with Alt + arrow keys. A function decides per row. */
  sortable?: boolean | ((row: Row) => boolean)
  /**
   * What a row becomes inside `parent` (null: the top of the list), or false when it can't go there.
   * With it a to-do can become a subtask, and a subtask a to-do. Default: a row keeps its type and
   * goes only where the parent is of the same type as now.
   */
  placeable?: (row: Row, parent: Row | null) => string | false
  /** How to move a row, for the grip's tooltip and for screen readers. */
  moveHelp?: string
  /** Said to screen readers after a move. */
  moved?: (row: Row, parent: Row | null) => string
  /** An element of your own at the end of a row in the list, for example a link that opens the item. */
  action?: (row: Row, info: LevelInfo) => Element | null
}

// ─── BRAND ───────────────────────────────────────────────────────────────────
// Settings for the `brand` extension (Organize). All optional.

export interface BrandConfig {
  /** Your color: #rgb, #rrggbb, rgb() or hsl(). Everything else is worked out from it. */
  color?: string
  /** calm (default): color only for what is happening now. glossy: glass and gradients. flat: one solid color. minimal: thin bars, names beside them. */
  look?: 'glossy' | 'flat' | 'minimal' | 'calm'
  /** Default: soft for flat, round for the others. */
  corners?: 'round' | 'soft' | 'square'
  /** family (default, except calm): every phase gets its own color that goes with yours. one: your color everywhere. */
  colors?: 'family' | 'one'
}

/** Settings for the `links` extension (Organize). `phase` takes the color of the row the line starts at. `soft`: blurred lines in the background, on in the calm look. */
export interface LinksConfig { shape?: 'curve' | 'angle' | 'straight'; end?: 'arrow' | 'open' | 'dot' | 'none'; color?: 'phase' | 'quiet'; soft?: boolean }

// ─── LOOK ────────────────────────────────────────────────────────────────────
// How bars look with Organize. An extension brings it; the core only calls it.

export interface BarLook {
  /** The two colors of a bar's gradient, or null to keep it gray. */
  colors(row: Row, state: EmbossState): [string, string] | null
  /** The text color that reads best on these colors. */
  textOn(...colors: string[]): string
  /** The bar of a row of type 'phase'. */
  phaseBar(row: Row, scale: Scale, state: EmbossState, vivid: boolean): HTMLElement
}

// ─── EXTENSIONS ──────────────────────────────────────────────────────────────
// Spec Section 5. Plain objects. No plugin framework.

export interface EmbossExtension {
  name: string
  type: 'free' | 'paid'
  bundle?: string
  /** Called first, with the chart's `licenseKey`. On false the extension is left out. */
  check?(licenseKey?: string): boolean

  sidebarRenderer?: Record<string, SidebarRenderer>
  barRenderer?: Record<string, BarRenderer>
  headerRenderer?: HeaderRenderer
  look?: BarLook

  handlers?: Partial<EmbossEvents>
  enrichRows?: (rows: Row[], state: EmbossState) => Row[]
  styles?: string
  init?: (emboss: EmbossInstance) => void
}

// ─── INSTANCE ────────────────────────────────────────────────────────────────
// The public API surface of an Emboss chart.

export interface EmbossInstance {
  state: EmbossState
  readonly rows: Row[]
  setView(view: EmbossState['view']): void
  setDensity(density: EmbossState['density']): void
  setTheme(theme: string): void
  setDayWidth(px: number | null): void
  setDependencyLines(when: EmbossState['dependencyLines']): void
  fit(minDayWidth?: number): void
  toggleCollapse(rowId: string): void
  setCollapsed(rowIds: string[], collapsed: boolean): void
  updateRow(rowId: string, changes: Partial<Row>): void
  updateRows(updates: { id: string; changes: Partial<Row> }[]): void
  setRows(rows: Row[], startDate?: Date): void
  scrollToDate(date: Date): void
  addRow(row: Row, afterId?: string): void
  removeRow(rowId: string): void
  moveRow(rowId: string, parentId: string | null, beforeId?: string | null, type?: string): boolean
  use(extension: EmbossExtension): void
  remove(name: string): void
  on(event: string, handler: (...args: any[]) => void): void
  emit(event: string, ...args: any[]): void | false
  sidebarRendererFor(type: string): SidebarRenderer | undefined
  render(): void
  destroy(): void
}
