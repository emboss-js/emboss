# Emboss

**Project plans people want to read, for your app.** A timeline (Gantt chart) with a free, open source core.

[![npm version](https://img.shields.io/npm/v/@emboss-js/core)](https://www.npmjs.com/package/@emboss-js/core)
[![license](https://img.shields.io/npm/l/@emboss-js/core)](https://github.com/emboss-js/emboss/blob/main/LICENSE)

![A timeline of an event: finished work is pressed into the paper, work under way is raised, and what comes later is an outline](https://raw.githubusercontent.com/emboss-js/emboss/main/assets/screenshots/hero.webp)

[Website](https://getemboss.io) · [Docs](https://getemboss.io/docs) · [Starter example](https://github.com/emboss-js/emboss/tree/main/examples/starter) · [What's new](https://github.com/emboss-js/emboss/blob/main/CHANGELOG.md)

## Install

```bash
npm install @emboss-js/core
```

Works with any framework, or none. It has no dependencies.

## Quick start

```js
import { Emboss } from '@emboss-js/core'
import '@emboss-js/core/themes/grayscale.css'

const chart = new Emboss('#gantt', [
  { id: '1', name: 'Research', start: 0, duration: 5, progress: 100 },
  { id: '2', name: 'Design', start: 5, duration: 8, progress: 60, dependencies: ['1'] },
  { id: '3', name: 'Development', start: 13, duration: 15, dependencies: ['2'] },
  { id: '4', type: 'milestone', name: 'Launch', start: 28, dependencies: ['3'] },
], { startDate: new Date(2027, 2, 1) })

chart.on('onRowsUpdated', rows => {
  // every row someone changed, in one call: the place to save
})
```

Give the `#gantt` element a height. `start` counts days from `startDate`.

![Four rows: Research is done, Design is at 60 percent, Development and Launch come later](https://raw.githubusercontent.com/emboss-js/emboss/main/assets/screenshots/quick-start.webp)

## Your own data, with real dates

The starter adapter is one small file to copy into your app. You give it items with a start and an end date, and it tells you what to save.

```bash
cp node_modules/@emboss-js/core/examples/starter/starter-adapter.js src/
```

[The how-to](https://github.com/emboss-js/emboss/tree/main/examples/starter) shows how to use it and where to add your own fields.

## What you get for free

- **Drag** to move, stretch or change progress, with a mouse or a finger
- **Day, week, month and quarter** views, or fit the whole project on screen
- **Dependencies**: lines between tasks, which people can draw themselves
- **Milestones**, today, tooltips, weekends and days off
- **Light and dark**, with CSS variables for your own look
- **Your language** for months, days and the few words the chart writes
- **Read-only** charts, and an extension system for everything else

![The same timeline in the dark theme](https://raw.githubusercontent.com/emboss-js/emboss/main/assets/screenshots/dark-mode.webp)

## Organize, the paid extensions

![A plan with a list on the side, in the Calm look: only the work under way is in strong color](https://raw.githubusercontent.com/emboss-js/emboss/main/assets/screenshots/organize.webp)

A list next to the timeline, your brand color, soft lines, focus on one milestone, and pages for print and sharing. It is a separate package that works on top of this one. [See Organize](https://getemboss.io/pricing).

## Docs

[Getting started](https://github.com/emboss-js/emboss/blob/main/docs/guide/getting-started.md) · [How it works](https://github.com/emboss-js/emboss/blob/main/docs/guide/how-it-works.md) · [Extensions](https://github.com/emboss-js/emboss/blob/main/docs/guide/extensions.md) · [Reference](https://github.com/emboss-js/emboss/blob/main/docs/guide/reference.md)

They also come with the package, in `docs/guide`.

## License

Everything in this repository and in `@emboss-js/core` is [MIT](https://github.com/emboss-js/emboss/blob/main/LICENSE). Organize has its own, commercial license.

The date math and dragging are ported from [Frappe Gantt](https://github.com/frappe/gantt) (MIT, © Frappe Technologies Pvt. Ltd.).
