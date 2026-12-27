# Reference

## Emboss class

```ts
new Emboss(target: string | HTMLElement, rows: RowInput[], config?: EmbossConfig)
```

`target` is a CSS selector or an element.

| Method | What it does |
|---|---|
| `setView(view)` | `'day'`, `'week'`, `'month'` or `'quarter'` |
| `setDensity(density)` | `'working'`. `'dense'` and `'presentation'` come with Organize |
| `setTheme(theme)` | `'grayscale'`, `'dark'`, or a name of your own: the chart gets the class `emboss-` plus that name |
| `setDayWidth(px)` | How wide a day is. `null` goes back to the view's own width |
| `fit(minDayWidth?)` | Makes everything fit on screen, with days at least 4 px wide, or the number you give |
| `scrollToDate(date)` | Brings a day into view |
| `setDependencyLines(when)` | `'hover'` or `'always'` |
| `updateRow(id, changes)` | Changes one row |
| `updateRows([{ id, changes }])` | Changes several rows and draws once |
| `setRows(rows, startDate?)` | Replaces all rows. What was closed stays closed |
| `addRow(row, afterId?)` | Adds a row after another one, or at the end |
| `removeRow(id)` | Takes a row away |
| `moveRow(id, parentId, beforeId?, type?)` | Moves a row with everything under it. `false` when that is not possible |
| `toggleCollapse(id)` | Opens or closes a row |
| `setCollapsed(ids, collapsed)` | Opens or closes several rows |
| `on(event, handler)` | Listens to an [event](#event-list) |
| `emit(event, ...args)` | Sends an event. `false` when a listener refused |
| `use(extension)` | Adds an extension later |
| `remove(name)` | Takes away what an extension draws and its styles. What it does in `init` stays |
| `sidebarRendererFor(type)` | For extensions: what draws this kind of row in the list |
| `render()` | Draws again |
| `destroy()` | Takes the chart off the page |

`chart.rows` are the rows as they are now, and `chart.state` is everything else.

## Settings

The third argument of `new Emboss()`. All optional.

| Setting | Default | What it does |
|---|---|---|
| `view` | `'week'` | The view to start with |
| `startDate` | today | Day 0 of the project |
| `extensions` | `[]` | See [Extensions](extensions.md) |
| `theme` | `'grayscale'` | The theme to start with |
| `density` | `'working'` | See [Views and density](how-it-works.md#views-and-density) |
| `readOnly` | `false` | Show only: bars can be clicked, not dragged |
| `moveDependencies` | `false` | Moving a row also moves the rows that wait for it |
| `dependencyLines` | `'hover'` | `'always'` keeps the lines on screen |
| `dayWidth` | from the view | How wide a day is, in px |
| `today` | today in the browser | The day "today" is for the person |
| `locale` | English | Language of month and day names, like `'de'` |
| `words` | | `{ today, list }`: the words the chart writes itself |
| `markWeekends` | `false` | Shades Saturdays and Sundays |
| `holidays` | | Days to shade: `['2027-01-01']`, or with names: `{ '2027-01-01': 'New Year' }` |
| `licenseKey` | | For Organize. The free part never reads it |

`sidebar`, `milestones`, `levels`, `brand`, `links` and `focus` are settings for extensions in Organize.

## Row type

| Field | Type | What it is |
|---|---|---|
| `id` | string | Has to be unique |
| `name` | string | Always shown as plain text |
| `type` | string | `'task'`, `'phase'`, `'milestone'`, `'subtask'`, `'project'`, or one of your own |
| `start` | number | Days from the start of the project, beginning at 0 |
| `duration` | number | In days. 0 for a milestone |
| `progress` | number | 0 to 100 |
| `status` | string | `'done'`, `'active'` or `'upcoming'` |
| `dependencies` | string[] | Ids of rows that come first |
| `parentId` | string or null | The row this one is in |
| `depth` | number | How deep it is: 0 at the top |
| `collapsed` | boolean | For extensions that start rows closed. In the free part, use `setCollapsed()` |
| `hidden` | boolean | Set by the chart: a row above it is closed |
| `assignee` | string | The person, shown in the tooltip |
| `undated` | boolean | No dates yet, so no bar |

The rest is for extensions, which may use and fill in: `assigneeColor`, `assigneeImage`, `phaseColor`, `phaseName`, `color`, `children`, `childCount`, `outcome`, `outcomeReached`, `isCritical` and `height`.

## Event list

| Event | You get | Can be refused |
|---|---|---|
| `onRowsUpdated` | `rows`: every row that changed. The place to save | |
| `onRowUpdate` | `row, changes`, before a change | Yes |
| `onClick` | `row, event` | |
| `onHover` | `row`, or `null` when the pointer leaves | |
| `onDragStart` | `row, type`: `'move'`, `'resize-left'`, `'resize-right'` or `'progress'` | Yes |
| `onDragMove` | `row, { days, progress }` | |
| `onDragFollow` | `row, ids`: add ids of rows that should move along | |
| `onDragEnd` | `row, { start, duration, progress }`, only what changed | Yes |
| `onCollapse` | `row, collapsed` | |
| `onRowReparent` | `row, oldParent, newParent, newType`, before a row moves under another | Yes |
| `onRowReorder` | `rowId, newIndex` | |
| `onViewChange` | `view` | |
| `onDensityChange` | `density` | |
| `onThemeChange` | `theme` | |
| `onBeforeRender` | `rows, state`. To change rows for display, use `enrichRows` in an extension | |
| `afterRender` | `container, scale, state`, after the chart was drawn | |

## Scale type

`chart.state.scale`: the sizes in use now.

| Field | What it is |
|---|---|
| `dayWidth` | px per day |
| `rowHeight` | px per row |
| `barHeight` | px |
| `barRadius` | Half of `barHeight` |
| `labelSize` | Text size on bars, in px |
| `totalDays` | How many days the chart covers |
| `startDate` | Day 0 |

## Extension type

| Field | What it is |
|---|---|
| `name` | Has to be unique |
| `type` | `'free'` or `'paid'` |
| `bundle` | The name of the package it is sold in, if any |
| `check(licenseKey)` | Called first. On `false` the extension is left out |
| `barRenderer` | One function per row type: `(row, scale, state, container) => element` |
| `sidebarRenderer` | One function per row type: `(row, state, rail) => element or null` |
| `headerRenderer` | `(scale, state) => element` |
| `look` | How bars get their colors |
| `handlers` | Events to listen to: `{ onClick(row) {} }` |
| `enrichRows` | `(rows, state) => rows`, before every drawing |
| `styles` | CSS, added to the page |
| `init(chart)` | Runs once |

For TypeScript, the package exports `EmbossExtension`, `Row`, `RowInput`, `EmbossConfig` and the other types.

## CSS properties

| Property | Light | Dark |
|---|---|---|
| `--emboss-bg` | `#fff` | `#1a1815` |
| `--emboss-surface` | `var(--emboss-bg)` | `var(--emboss-bg)` |
| `--emboss-surface-2` | `var(--emboss-bg)` | `var(--emboss-bg)` |
| `--emboss-border` | `color-mix(in srgb, var(--emboss-ink) 10%, var(--emboss-bg))` | `color-mix(in srgb, var(--emboss-ink) 10%, var(--emboss-bg))` |
| `--emboss-ink` | `#1e1c19` | `#f0ebe4` |
| `--emboss-ink-2` | `#2e2b26` | `#e3ddd4` |
| `--emboss-ink-3` | `#70675e` | `#b5aca0` |
| `--emboss-ink-4` | `#857b70` | `#8f8679` |
| `--emboss-ink-5` | `#cdc6bb` | `#4a443c` |
| `--emboss-track` | `color-mix(in srgb, #9a7440 17%, var(--emboss-bg))` | `color-mix(in srgb, var(--emboss-ink-3) 13%, var(--emboss-bg))` |
| `--emboss-light` | `#fff` | `rgba(255, 255, 255, 0.09)` |
| `--emboss-shade` | `rgba(30, 28, 25, 0.2)` | `rgba(0, 0, 0, 0.6)` |
| `--emboss-fill-active` | `linear-gradient(#574f45, #574f45)` | `linear-gradient(#cdc6bb, #cdc6bb)` |
| `--emboss-today` | `#ef4444` | `#f87171` |
| `--emboss-grid-opacity` | `0.06` | `0.04` |

`--emboss-bg` is the paper. Change only that, and the header, the lines and the bars follow. `--emboss-light` and `--emboss-shade` are the edges that make a bar look raised or pressed. `--emboss-fill-active` is the progress line.

The same in both:

| Property | Value | What it is |
|---|---|---|
| `--emboss-fill-done` | `none` | Finished work |
| `--emboss-fill-upcoming` | `none` | Not started |
| `--emboss-opacity-done` | `1` | |
| `--emboss-opacity-upcoming` | `0.2` | Only used with Organize |
| `--emboss-font` | the system's font | Not set by the themes |

Set them on the chart's own element. Organize has its own colors.

The sizes (`--emboss-row-h`, `--emboss-bar-h`, `--emboss-bar-r`, `--emboss-day-w`, `--emboss-track-radius`, `--emboss-sidebar-w`, `--emboss-label-size`) follow the view and density.
