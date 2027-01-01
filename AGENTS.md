# Open Poker Tools

TanStack Start app on Bun, PostgreSQL and Drizzle. See README.md for commands.

## Where code goes

- `src/lib/<domain>/*.ts`: pure rules, no database. Unit tested.
- `src/lib/<domain>/*.server.ts`: services, called as `(db, viewer, …)`. They
  check permissions themselves. Tested against a real database.
- `src/lib/<domain>/*.functions.ts`: thin server functions: middleware, Zod
  validator, one service call.
- `src/components/<domain>`: UI. Never imports `#/db`, `#/env` or `*.server`
  values (lint enforces it).
- `src/routes`: only register loader, head and component.

## Rules that are easy to break

- Every change to a tournament locks its row first (`lockVisible`,
  `lockManaged`, `lockManagedPlayer`), so two phones cannot interleave.
- A private tournament answers "not found", never "forbidden".
- Places, bounties and the time left are computed, never stored while a game
  runs. `results` is written on finish and removed on reopen.
- Money is integer cents. Payouts always add up to the prize pool.
- Throw `AppError` for something the person can fix. Any other error is logged
  and replaced by a general message (`src/start.ts`).
- Notifications go out after the change is saved, through `inBackground`. They
  never fail or delay a request, and private games never reach Discord.
- `src/db/schema/auth.ts` is maintained by hand. Do not run the Better Auth
  generator over it.
- `sileo` stays on 0.1.5: version 0.1.6 was published without the provenance of
  earlier releases.

## Before you finish

Run `bun run check` and the tests for what you changed. For UI, look at it at
390 px wide, in light and dark. Read `docs/design-system.md` first.
