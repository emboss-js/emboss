# How it works

## The row model

Everything in Emboss is a row. Phases, tasks, milestones and subtasks have the same shape, with a `type` that says which is which.

A row needs an `id` and a `name`. What you leave out is filled in. The usual fields:

```js
{
  id: '1',
  type: 'task',       // 'task' | 'phase' | 'milestone' | 'subtask'
  name: 'Research',
  start: 0,           // days from the start of the project
  duration: 5,        // in days; 0 for a milestone
  progress: 100,      // 0 to 100
  status: 'done',     // 'done' | 'active' | 'upcoming'
  parentId: null,     // the row this one is in
  dependencies: [],   // ids of rows that come first
}
```

Rows are a flat list, in the order you see them. `parentId` says what belongs where. The free part draws bars and diamonds; a list next to them comes from an extension.

See [Row type](reference.md#row-type) for every field.

## State and changes

The chart keeps everything in one object, `chart.state`. Read from it whenever you like. To change something, call a method:

```js
chart.setView('month')
chart.setTheme('dark')
chart.updateRow('task-1', { progress: 80, name: 'New name' })
chart.toggleCollapse('phase-1')
```

`updateRows()` changes several rows and draws once. `setRows()` replaces all of them, for example after your app loaded fresh data.

See [Emboss class](reference.md#emboss-class) for every method.

## Views and density

```js
chart.setView('day')   // day | week | month | quarter
chart.fit()            // make the whole project fit on screen
chart.setDayWidth(20)  // or choose how wide a day is, in px
```

Density is the space between rows. `working` is free. `dense` and `presentation` come with Organize.

| | Day | Week | Month | Quarter |
|---|---|---|---|---|
| Width of a day | 44 | 32 | 12 | 7 |
| Height of a row | 44 | 44 | 40 | 40 |
| Height of a bar | 26 | 26 | 22 | 22 |

In px, for `working`. The current numbers are in `chart.state.scale`.

## Themes

```js
import '@emboss-js/core/themes/grayscale.css'
import '@emboss-js/core/themes/dark.css'

chart.setTheme('dark')
```

Load `grayscale.css` always; `dark.css` changes only what is different.

The chart looks like embossed paper. Finished work is pressed into the page, work under way is raised with its progress as a line along the bottom, and what has not started is an outline.

Every color and size is a CSS variable that starts with `--emboss-`. Set the ones you want on the chart's own element. `--emboss-bg` is the paper, and the rest follows it:

```css
#gantt {
  --emboss-bg: #f5f2ec;
  --emboss-fill-active: linear-gradient(90deg, #0f766e, #0e7490);
  --emboss-today: #b91c1c;
}
```

See [CSS properties](reference.md#css-properties) for the full list.

## Events

```js
chart.on('onClick', row => openItem(row.id))

chart.on('onRowUpdate', (row, changes) => {
  if (row.name === 'Launch') return false   // refuse the change
})
```

Return `false` from an event that can be refused, and nothing changes. See [Event list](reference.md#event-list).

## Your language

```js
new Emboss('#gantt', rows, {
  locale: 'de',
  words: { today: 'Heute' },
  holidays: { '2027-01-01': 'Neujahr' },
  markWeekends: true,
})
```

`locale` sets month and day names. `words` replaces the few words the chart writes itself.
