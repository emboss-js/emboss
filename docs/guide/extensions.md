# Extensions

## Using extensions

```js
import { Emboss, todayMarker, tooltips, dependencyArrows, drawDependencies } from '@emboss-js/core'

const chart = new Emboss('#gantt', rows, {
  extensions: [todayMarker, tooltips, dependencyArrows, drawDependencies],
})
```

The order matters: when two extensions draw the same kind of row, the later one wins.

These four are free and need no key. The paid ones are in Organize. Without a key they are left out: the chart goes on with the free part, and the browser's console says so in one line.

## Today marker

A line at today, with the word "Today" in the header where there is room.

`today` in the chart's settings sets the day it stands on, for people in another time zone than the browser. `words: { today: 'Heute' }` changes the word.

## Tooltips

A small card next to the pointer with the name, status, dates, progress and, if the row has one, the person. It stays inside the window. On a touch screen it doesn't show, because there is no pointer to follow.

## Dependency arrows

A line from the end of the row that comes first to the start of the row that waits for it. You see it while you point at a bar. To keep the lines on screen:

```js
new Emboss('#gantt', rows, { extensions: [dependencyArrows], dependencyLines: 'always' })
```

| The waiting row | Line |
|---|---|
| Is under way | Solid |
| Has not started | Dotted |
| Is done, and so is the one before it | Thin |

## Draw dependencies

`drawDependencies` puts a dot at the end of the bar you point at. Drag it to another bar, and that one waits for the first. Draw the same line again to take it away. Rows can't wait for each other in a circle.

Use it together with `dependencyArrows`, and save in `onRowsUpdated`.

## Writing your own

An extension is a plain object. This one marks bars that are behind:

```js
const behind = {
  name: 'behind',
  type: 'free',
  init(chart) {
    chart.on('afterRender', (container, scale) => {
      const today = (Date.now() - scale.startDate) / 86400000
      for (const row of chart.rows) {
        const late = row.start + row.duration < today && row.progress < 100
        container.querySelector(`.emboss-bar[data-id="${CSS.escape(row.id)}"]`)?.classList.toggle('behind', late)
      }
    })
  },
  styles: '.behind { outline: 2px solid #b91c1c; }',
}

new Emboss('#gantt', rows, { extensions: [behind] })
```

To draw a kind of row yourself, return an element:

```js
const myBars = {
  name: 'my-bars',
  type: 'free',
  barRenderer: {
    task(row, scale) {
      const el = document.createElement('div')
      el.className = 'my-bar'
      el.style.width = `${row.duration * scale.dayWidth}px`
      el.textContent = row.name
      return el
    },
  },
}
```

See [Extension type](reference.md#extension-type) for everything an extension can bring.
