import { formatMoney, ordinal, plural } from '#/lib/format'
import { isSignUpOpen } from '#/lib/tournaments/permissions'

/** Discord's limit for a message. */
const MAX_LENGTH = 2000
const SHOWN_PLACES = 10

/** Names are typed by people: keep them from turning into formatting. */
const plain = (text: string) => text.replace(/[\\`*_~|<>[\]()#@:-]/g, '\\$&')

export type Announcement = {
  name: string
  url: string
  startsAt: Date
  place: string | null
  buyInCents: number
  currency: string
}

// Discord shows this in each reader's own time zone.
const moment = (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:F>`

const whenAndWhere = (game: Pick<Announcement, 'startsAt' | 'place'>) =>
  `${moment(game.startsAt)}${game.place ? ` at ${plain(game.place)}` : ''}`

export function newGameMessage(
  game: Announcement & { signUpOpensAt: Date | null },
) {
  return [
    `**New game: ${plain(game.name)}**`,
    whenAndWhere(game),
    game.buyInCents > 0
      ? `Buy-in ${formatMoney(game.buyInCents, game.currency)}`
      : 'Free to play',
    isSignUpOpen(game)
      ? `Join: ${game.url}`
      : `Sign-up opens ${moment(game.signUpOpensAt ?? game.startsAt)}: ${game.url}`,
  ].join('\n')
}

export function signUpOpenMessage(game: Announcement) {
  return [
    `**Sign-up is open: ${plain(game.name)}**`,
    whenAndWhere(game),
    `Join: ${game.url}`,
  ].join('\n')
}

const CHANGES = {
  moved: 'New time or place',
  canceled: 'Canceled',
  restored: 'Back on',
}
export type Change = keyof typeof CHANGES

export function changeMessage(change: Change, game: Announcement) {
  return [
    `**${CHANGES[change]}: ${plain(game.name)}**`,
    whenAndWhere(game),
    game.url,
  ].join('\n')
}

export function resultsMessage(
  game: Pick<Announcement, 'name' | 'url' | 'currency'>,
  results: Array<{ place: number; name: string; wonCents: number }>,
) {
  const shown = results
    .toSorted((a, b) => a.place - b.place)
    .slice(0, SHOWN_PLACES)
    .map(
      ({ place, name, wonCents }) =>
        `${ordinal(place)} ${plain(name)}${wonCents > 0 ? `, ${formatMoney(wonCents, game.currency)}` : ''}`,
    )
  const more = results.length - shown.length
  return [
    `**Results of ${plain(game.name)}**`,
    ...shown,
    ...(more > 0 ? [`and ${plural(more, 'more player')}`] : []),
    game.url,
  ].join('\n')
}

export async function postToDiscord(webhookUrl: string, content: string) {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    // Nobody can be pinged through the name of a tournament.
    body: JSON.stringify({
      content: content.slice(0, MAX_LENGTH),
      allowed_mentions: { parse: [] },
    }),
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  })
  // The address holds a secret, so it stays out of the error.
  if (!response.ok) throw new Error(`Discord answered ${response.status}`)
}
