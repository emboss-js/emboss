# AGENTS.md — AI Agent Instructions for Emboss

Emboss is a Gantt chart library published as `@emboss-js/core`. Open-core model: free base + Organize, a paid package in its own repo.

## Architecture

- **Everything is a Row.** Tasks, phases, milestones, subtasks — all one `Row` type with a `type` field. No subclasses. See `src/core/types.ts`.
- **State is singular.** `EmbossState` in `src/core/state.ts`. Extensions mutate state through `EmbossInstance` methods (`setView`, `updateRow`, etc.), never directly.
- **Extensions are plain objects.** `EmbossExtension` interface: `name`, `type`, optional renderers, optional `init(emboss)`. No plugin framework. Registration order is priority.
- **Renderers return DOM.** `BarRenderer`, `SidebarRenderer`, `HeaderRenderer` — they take data, return elements. No virtual DOM, no diffing. `innerHTML` replacement each cycle.
- **Date math comes from Frappe Gantt.** `src/core/dates.ts` and `src/core/drag.ts` are ported from Frappe v1. Don't rewrite them.

## Two repos

- **This one is public and MIT**, published as `@emboss-js/core`. Nothing from Organize may be added here, not in code, docs, demos or commit history. `test/boundary.test.ts` checks `src/`.
- **Organize is private**, package `@emboss-js/organize`. It uses only what `src/index.ts` exports.

```
src/
├── core/           # Emboss class, types, state, dates, drag, renderers, themes
├── extensions/free # todayMarker, tooltips, dependencyArrows
└── index.ts        # Package entry
examples/starter/   # Starter adapter, ships in the npm package
web/                # getemboss.io
```

What the free part does for Organize:
- `check(licenseKey)` on an extension: on false it is left out, and the chart goes on.
- `look` (`BarLook`): colors and the phase bar. With one, core adds the class `emboss-organize` and allows dense and presentation rows.
- Without it, asking for any of that gives one console line. It never breaks the chart.

## Key Patterns

**Adding an extension:**
```ts
export const myExtension: EmbossExtension = {
  name: 'my-extension',
  type: 'free',  // or 'paid'
  bundle: 'organize',  // only if paid
  barRenderer: { task: (row, scale, state, container) => { /* return HTMLElement */ } },
  init(emboss) { /* setup, event listeners */ },
  styles: `/* injected CSS */`,
}
```

**Row height varies by type.** Phase rows use 32px in presentation mode (vs 60px for tasks). Any code positioning rows vertically must accumulate heights per-row, not multiply by a uniform `scale.rowHeight`.

**Vivid mode is a CSS class, not a theme.** `emboss-vivid` on the container, on top of grayscale or dark. It only does something with Organize.

**Rows that move along.** Dragging emits `onDragFollow(row, ids)`; an extension adds ids of rows that should move too. After a drag, `onRowsUpdated(rows)` fires once with all of them.

## Constraints

- Core + free extensions: under 3,000 lines.
- No abstraction layers, utility classes, base classes, or factories. Plain functions, plain objects.
- Do not build: swimlanes, critical path, baseline comparison, export, server-side validation, framework wrappers, undo/redo.

## Testing

```bash
npm test        # vitest
npm run build   # tsup → dist/
npm run examples # builds, then opens examples/starter/
```

Tests use happy-dom. Test files in `test/`.
