# Design system

The look comes from the hand-drawn court cards in `public/cards`: ink outlines,
flat colors, slightly uneven shapes. Tokens live in `src/styles.css`.

## Who it is for

Someone holding a drink in one hand and a phone in the other. The next action
is the biggest thing on the screen, reachable by thumb, and a wrong tap can be
undone. The TV is read from across a room.

## Color

| Token     | Use                                                       |
| --------- | --------------------------------------------------------- |
| `primary` | Blue. The one next step, the current page, links          |
| `live`    | Yellow. Only what is happening now: a running game, break |
| `danger`  | Red. Knocking someone out, deleting, errors               |
| `outline` | Ink. The border of anything you can touch or read as one  |
| `rule`    | Quiet lines inside a card or between sections             |

Use tokens, never raw colors, so dark mode follows. The TV is always dark.

## Type

One family, Recursive. `font-hand` (its casual cut) is for titles, amounts and
the clock. Everything else uses the plain cut. Numbers that change get
`tabular-nums`.

## Shape

`drawn` gives the 2px ink outline with uneven corners. Put it on buttons,
fields and lists, not on a box inside such a box. Lists are one `drawn` box
with `divide-y divide-rule` rows. No drop shadows, except on what floats over
the page.

## Components

- `Button`: one `primary` per screen. Touch targets are at least 44 px; `sm` is
  for secondary actions in a row.
- `ConfirmButton`: for what cannot be undone. Anything else offers undo instead.
- `TextField`, `SelectField`, `TextAreaField`: label above, hint or error below.
- `Section`, `Empty`: an empty list says what to do next.
- `useAction`: runs a server call, blocks double taps, shows the error, reloads.

## Words

Say what happens: "Undo the last player out", not "Revert". Buttons are verbs.
Money and chips go through `src/lib/format.ts`.

## Layout

Phone first at 390 px, with tabs at the bottom. A page is one column until
`lg`. Page grids need `grid-cols-1`: without it a long name makes the page
scroll sideways.
