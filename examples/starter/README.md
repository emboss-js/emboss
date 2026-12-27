# Starter adapter

`starter-adapter.js` puts your app's own items on an Emboss timeline and tells you what to save. It uses only the free (MIT) part of Emboss. No license key.

It is plain on purpose. Copy it into your app and add what you need.

## See it work

In the Emboss repo:

```bash
npm install
npm run examples
```

This opens the example page. Drag a bar, reload, and it is still where you left it. The page saves in your browser; your app would save to a server.

## Use it

Copy `starter-adapter.js` into your app, then:

```js
import { createTimeline } from './starter-adapter.js'
import '@emboss-js/core/themes/grayscale.css'

const timeline = createTimeline('#timeline', items, {
  onSave: async (item, changes) => {
    const answer = await fetch(`/api/items/${item.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(changes),
    })
    if (!answer.ok) throw new Error('Not saved')
  },
  onError: (error, item) => alert(`Could not save “${item.name}”.`),
  onOpen: item => location.assign(`/items/${item.id}`),
})
```

An item looks like this:

| Field | What it is |
|---|---|
| `id` | Number or text |
| `name` | Shown on the bar, always as plain text |
| `start` | First day, `'2027-01-04'` |
| `end` | Last day, `'2027-01-08'`. This day counts too |
| `progress` | 0 to 100. Leave it out for 0 |
| `dependsOn` | Ids of the items that come first |

An item with only one date gets one day. An item with no dates is left out, because any place on the timeline would be a guess.

What you can pass and call:

| | |
|---|---|
| `onSave(item, changes)` | Someone moved, stretched or changed the progress. `changes` holds only what is different. Throw an error (or return a promise that fails) and the item goes back |
| `onError(error, item)` | Saving failed |
| `onOpen(item)` | Someone clicked an item |
| `readOnly: true` | Show only |
| `canLink: true` | Draw which item waits for which: drag the dot at the end of a bar to another bar. `onSave` gets the new `dependsOn` |
| `moveDependents: true` | Moving an item also moves what depends on it. `onSave` is called for each one |
| `chart: { ... }` | Anything else for Emboss: `view`, `theme`, `extensions` |
| `timeline.setItems(items)` | Show fresh data |
| `timeline.item(id)`, `timeline.items()` | The items as they are now |
| `timeline.chart` | The Emboss chart, for everything else |
| `timeline.destroy()` | Take it off the page |

## Places to extend

These are marked `EXTEND` in the file.

**Your fields.** `toRow()` turns an item into an Emboss row. Read more of your own fields there. If your field names are different, this is the only place to change them, plus `changesIn()` for the way back.

**Saving.** `save()` sends one item at a time. To send all changes of one drag together, collect them in the `onRowsUpdated` listener and make one request.

**Looks.** Bars take their colors from CSS variables, so a small extension can color them:

```js
const myColors = {
  name: 'my-colors',
  type: 'free',
  init(chart) {
    chart.on('afterRender', container => {
      for (const row of chart.rows) {
        const bar = container.querySelector(`.emboss-bar[data-id="${CSS.escape(row.id)}"]`)
        bar?.style.setProperty('--emboss-fill-active', colorOf(row.id)) // your function
      }
    })
  },
}

createTimeline('#timeline', items, { chart: { extensions: [myColors] } })
```

For a whole new kind of bar, give the extension a `barRenderer`. See `EmbossExtension` in `src/core/types.ts`.

**A list next to it.** Every row is `timeline.chart.state.scale.rowHeight` pixels high. Draw your own list with rows of that height and it lines up.

## Free or paid

You are free to build your own levels, colors, list or anything else on top of the free part. That is what it is for.

If you would rather not, the paid Organize bundle is the ready-made version: a list on the side, levels that open and close, colors, columns and editing in place. See [getemboss.io/pricing](https://getemboss.io/pricing).

## Good to know

- Bars are dragged with a mouse, or with a finger: press and hold, then drag. A keyboard cannot move them yet, so keep another way to change dates, such as the form your app already has.
- Moving a bar further left than the start of the chart stops at the edge. `setItems()` makes room again: it starts one week before the first item.
