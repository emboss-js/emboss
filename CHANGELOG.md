# Changelog

## 0.3.0

There is no 0.2.0. This version has everything since 0.1.1.

### If you use 0.1.x

- **Organize is a separate package now.** This one is only the free part, and all of it is MIT. `@emboss-js/core/extensions/organize`, `.../columns` and `.../organize/vivid.css` moved to `@emboss-js/organize`, which you receive after buying.
- **`setLicense` and `generateKey` are gone.** The license key goes in the chart's settings: `licenseKey`.
- **Vivid colors, phase bars, and dense and presentation rows come with Organize.** Without it the chart still works: phases and subtasks are plain gray bars, and the console shows one line about it.
- **A new look: embossed paper.** Finished work is pressed into the page, work under way is raised with its progress as a line along the bottom, and what has not started is an outline. The page is white, without lines between the rows, and dependency lines are thinner with round corners. For another paper, set `--emboss-bg`; the rest follows.
- **Set colors on the chart's own element**, for example `#gantt { --emboss-bg: #f5f2ec }`. On `:root` they no longer reach the chart.
- **Vivid colors changed.** Each bar blends into the next color on the wheel, for example blue into turquoise.

### New

- **Your language:** `locale` for month and day names, `words` for the few words the chart writes itself, and `today` for the person's own day.
- **Dependency lines that stay:** `dependencyLines: 'always'`, or `chart.setDependencyLines('always')`. A line that starts at a milestone leaves from the bottom or top of its diamond, so it doesn't cross the name.
- **Not started looks different from finished:** an outline instead of a pale bar.
- **Names are never cut off inside a bar.** A name that doesn't fit stands next to it. A progress dot that would cover the name waits until you point at the bar.
- **Less to type:** a row needs only `id` and `name`. Everything else is filled in.
- **Draw dependencies:** the new extension `drawDependencies` puts a dot at the end of a bar. Drag it to another bar to link them; do it again to undo. In the starter adapter: `canLink: true`.
- **Days off:** `holidays: ['2027-01-01']`, or with names, shades those days. `markWeekends: true` does the same for weekends.
- Dates in tooltips follow `locale` too.
- Month names fit their column, and the year is shown in the first one with room for it.
- "Today" also shows in dense rows.
- **Starter adapter:** one file that shows your own items and tells you what to save, with a working example and a how-to. See `examples/starter`.
- **Milestone diamonds:** a milestone without a duration is a plain diamond.
- **Dragging by touch:** press and hold a bar, then drag.
- `updateRows()` changes several rows and draws once. `setRows()` replaces all rows.
- `onRowsUpdated` sends every row that changed in one call. It is the place to save.
- `readOnly: true` shows a chart nobody can change.
- `scrollToDate()`, `setDayWidth()` and `fit()` choose what is on screen.
- `setCollapsed()` opens or closes several rows at once, and `moveRow()` moves a row with everything under it.
- Rows can have different heights.
- **Docs in the package:** guides and a full reference, in `docs/guide`.

### Fixed

- Contrast: gray labels, weekend dates, finished milestones, icons and labels on dark bars are easier to read. The gray theme's `--emboss-ink-3` and `--emboss-ink-4` are slightly darker.
- Week labels in the header show the right week.
- Tooltips show names as plain text.
- The list and the chart scroll together.

### Credit

- `LICENSE` and the README name Frappe Gantt, which the date math and dragging come from.

## 0.1.1 (2026-02-26)

The first public version with the Organize bundle.
