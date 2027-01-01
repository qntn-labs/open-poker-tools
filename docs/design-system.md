# Design system

White, black and one blue. The blinds are a timetable with real start times,
and the rest of the app is as plain as a good timetable: type, hairlines and
space instead of boxes. Tokens live in `src/styles.css`.

## Who it is for

Someone holding a drink in one hand and a phone in the other. The next action
is easy to find, reachable by thumb, and a wrong tap can be undone. The TV is
read from across a room.

## Color

| Token     | Use                                                           |
| --------- | ------------------------------------------------------------- |
| `primary` | Blue. The one next step, the current page, links, breaks      |
| `danger`  | Red, on `danger-soft`. Knocking someone out, deleting, errors |
| `rule`    | Hairlines between rows and around buttons                     |
| `outline` | The darker border of a field, so an empty one is easy to see  |
| `muted`   | Hover and avatars. `muted-foreground` is for secondary text   |

What happens now is the page inverted: `bg-foreground text-background`, as in
the current row of the timetable. Use tokens, never raw colors, so dark mode
follows. Only playing cards keep fixed colors. The TV is always dark.

## Type

One family, Archivo. `font-title` is for titles, amounts and the clock. Digits
all have the same width, so columns line up and the clock does not wobble.
Nothing is smaller than 13 px.

## Shape

- `rows`: a list, with hairlines and no box. The text of a row lines up with the
  title above it. A row that is a link gets `-mx-3 px-3`, for its hover color.
- `panel`: one thing that stands apart, such as advice or a dialog. Never inside
  another panel.
- `thumb-bar`: what the thumb needs next, above the phone's tabs.
- Corners are 10 px. No shadows.

## Components

- `Button`: one `primary` per screen. Touch targets are at least 44 px; `sm` is
  for secondary actions in a row.
- `LevelTable`: the blinds. Give it `starts`, from `startTimes` before a game and
  `nextStartTimes` while it runs.
- `ConfirmButton`: for what cannot be undone. Anything else offers undo instead.
- `TextField`, `SelectField`, `TextAreaField`: label above, hint or error below.
- `Section`, `Empty`: an empty list says what to do next.
- `useAction`: runs a server call, blocks double taps, shows the error, reloads.
- `useLive`: keeps a page that is watched up to date. Without a connection it
  keeps the last data and says so, instead of showing an error page.

## Words

Say what happens: "Undo: Bruno is out", not "Revert". Buttons are verbs. Money
and chips go through `src/lib/format.ts`.

One word for one thing: a _game_, never a tournament, outside the code. Players
_join_ it, and _buy in_ when they pay. Joining after the start is _late entry_.
_Sign up_ is only for an account.

## Layout

Phone first at 390 px, with at most five tabs at the bottom. A page is one column until
`lg`. Page grids need `grid-cols-1`: without it a long name makes the page
scroll sideways.
