# Open Poker Tools

Run a poker tournament from your phone: registration, buy-ins, a clock for the
TV, knockouts, bounties and payouts. Plus an equity calculator.

## Features

- **Tournaments**: for anyone with the link, or private, with a waiting list,
  late registration, re-entries, rebuys, an add-on, fixed or progressive
  bounties, and guests who have no account.
- **Clock**: runs on the server, so every phone and TV shows the same time. Open
  `/tv` on any screen and type the tournament's code. No account needed.
- **Payouts**: follow the number of entries, or your own percentages. The last
  players can make a deal, and split the prizes by chips or evenly.
- **Clubs** with members, roles, an invite link, seasons and rankings; saved places and saved blind structures.
- **Cash games** in a club: buy-ins, cash-outs, and who pays whom at the end.
- **Results**: your own games, wins and money over time, and a page for each
  player in a club.
- **Seating**: draws seats, and says when to balance or break a table.
- **Notifications** on phones, by email and in
  Discord: new games, reminders, changes and sign-ups.
- **Hand tracker**: record a hand with its bets and side pots, replay it, share it.
- **Equity calculator**: up to eight hands, exact when every hand is known.

## Run it

You need [Bun](https://bun.sh), Node 24 and Docker.

```sh
bun install
cp .env.example .env    # then set BETTER_AUTH_SECRET
bun run db:up           # PostgreSQL on port 5434
bun run db:migrate
bun run dev             # http://localhost:3000
```

Emails are printed in the terminal until `EMAIL_DELIVERY` is `resend`.

Push notifications need a key pair: `bunx web-push generate-vapid-keys`, then set
`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Without them the setting is hidden.
Discord needs no setup here: organizers paste a webhook in their club.

Make yourself an admin with
`update "user" set role = 'admin' where username = '…'`. Admins see every
tournament, and manage accounts at `/admin/users`.

## Check it

| Command               | What it does                                          |
| --------------------- | ----------------------------------------------------- |
| `bun run check`       | Format, lint, types and unused code                   |
| `bun run test:unit`   | Rules: clock, payouts, standings, hand evaluation     |
| `bun run test`        | The same, plus the services against a real PostgreSQL |
| `bun run test:e2e`    | A full game in a browser, after `bun run build`       |
| `bun run db:generate` | A migration, after a change to `src/db/schema`        |

## Deploy it

`.railway/railway.ts` describes the app and its database on
[Railway](https://railway.com). Run `railway link`, then `bun run railway:plan`
and `bun run railway:apply`, and set the preserved variables in the dashboard.
Migrations run before each release. A release takes traffic only once
`/api/health` answers.

Any host that runs Node 24 works too: `bun run build`,
`node scripts/migrate.mjs`, `node .output/server/index.mjs`. Sign-in limits
count per `x-real-ip` header, so the proxy in front must set it.

## Built with

TanStack Start, React, Tailwind CSS, Drizzle, PostgreSQL and Better Auth.

## License

[MIT](LICENSE)
