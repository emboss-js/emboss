# Getting started

## Start with your own data

The starter adapter is one small file that puts your app's items on a timeline and tells you what to save. It uses only the free part of Emboss. You don't need a license key.

![Six items of an event plan on a timeline, with a red line for today](images/starter.webp)

### 1. Install Emboss and copy the file

```bash
npm install @emboss-js/core
cp node_modules/@emboss-js/core/examples/starter/starter-adapter.js src/
```

### 2. Show your items

```js
import { createTimeline } from './starter-adapter.js'
import '@emboss-js/core/themes/grayscale.css'

const timeline = createTimeline('#gantt', [
  { id: 1, name: 'Invite the speakers', start: '2027-01-04', end: '2027-01-08', progress: 60 },
  { id: 2, name: 'Open the sign-up page', start: '2027-01-11', end: '2027-01-15', dependsOn: [1] },
], {
  onSave: (item, changes) => fetch(`/api/items/${item.id}`, {
    method: 'PATCH',
    body: JSON.stringify(changes),
  }),
})
```

Dates are plain text, first day to last day. When someone drags a bar, `onSave` gets the item and only the fields that changed. If `onSave` throws an error, the bar goes back.

### 3. Make it yours

The file is yours to change. [The how-to](https://github.com/emboss-js/emboss/tree/main/examples/starter) shows where to add your own fields, colors or list.

## Installation

```bash
npm install @emboss-js/core
```

`yarn add` and `pnpm add` work too. This is the free part: the chart, the themes and the free extensions, MIT licensed. Organize, the paid extensions, is a package of its own that you add next to it. See [getemboss.io/pricing](https://getemboss.io/pricing).

## Quick start

Without the adapter, you give the chart its rows yourself:

```js
import { Emboss } from '@emboss-js/core'
import '@emboss-js/core/themes/grayscale.css'

const chart = new Emboss('#gantt', [
  { id: '1', name: 'Research', start: 0, duration: 5, progress: 100 },
  { id: '2', name: 'Design', start: 5, duration: 8, progress: 60, dependencies: ['1'] },
  { id: '3', name: 'Development', start: 13, duration: 15, dependencies: ['2'] },
  { id: '4', type: 'milestone', name: 'Launch', start: 28, dependencies: ['3'] },
], { view: 'week', startDate: new Date(2027, 0, 4) })
```

`start` counts days from `startDate`, beginning at 0. Give the element a height, so the chart knows how much room it has.

Add the free extensions for more:

```js
import { Emboss, todayMarker, tooltips, dependencyArrows } from '@emboss-js/core'

const chart = new Emboss('#gantt', rows, {
  extensions: [todayMarker, tooltips, dependencyArrows],
})
```

## Saving changes

`onRowsUpdated` is the place to save. It gets every row that changed, in one call, also when one drag moved several rows.

```js
chart.on('onRowsUpdated', rows => {
  for (const row of rows) save(row.id, row.start, row.duration, row.progress)
})
```

A chart nobody can change: `readOnly: true`.
