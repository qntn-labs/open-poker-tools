import { describe, expect, it } from 'vitest'
import { calculateStandings } from './standings'
import type { BountyType } from './standings'

/** `outs` lists [who went out, who did it], with `b2` for b's second entry. */
function play(
  names: string,
  outs: Array<[string, string | null]>,
  bounty: { type: BountyType; cents: number } = { type: 'none', cents: 0 },
) {
  const players = names.split('').map((id) => ({ id }))
  const ids = new Set([
    ...players.map((player) => `${player.id}1`),
    ...outs.map(([entry]) => entry),
  ])
  // A player knocked out on entry n who is still in has entry n + 1.
  const entries = [...ids].map((id) => ({
    id,
    playerId: id.charAt(0),
    number: Number(id.slice(1)),
  }))
  return {
    entries,
    run: (extra: string[] = []) =>
      Object.fromEntries(
        calculateStandings({
          players,
          entries: [
            ...entries,
            ...extra.map((id) => ({
              id,
              playerId: id.charAt(0),
              number: Number(id.slice(1)),
            })),
          ],
          eliminations: outs.map(([entryId, byPlayerId]) => ({
            entryId,
            byPlayerId,
          })),
          bounty,
        }).map((standing) => [standing.playerId, standing]),
      ),
  }
}

describe('places', () => {
  it('ranks the last one out highest and names the last player the winner', () => {
    const table = play('abcd', [
      ['c1', 'a'],
      ['a1', 'b'],
      ['d1', 'b'],
    ]).run()
    expect(table.b?.place).toBe(1)
    expect(table.d?.place).toBe(2)
    expect(table.a?.place).toBe(3)
    expect(table.c?.place).toBe(4)
    expect(table.b?.knockouts).toBe(2)
  })

  it('gives no place to players still in', () => {
    const table = play('abc', [['c1', 'a']]).run()
    expect(table.a?.place).toBeNull()
    expect(table.c?.place).toBe(3)
  })

  it('moves everyone when a player buys back in', () => {
    const game = play('abcd', [
      ['c1', 'a'],
      ['d1', 'a'],
    ])
    expect(game.run().c?.place).toBe(4)
    const after = game.run(['c2'])
    expect(after.c).toMatchObject({ state: 'playing', place: null, entries: 2 })
    expect(after.d?.place).toBe(4)
  })

  it('does not call a lone buy-in the winner', () => {
    expect(play('a', []).run().a?.place).toBeNull()
  })

  it('leaves out players who never bought in', () => {
    const [absent] = calculateStandings({
      players: [{ id: 'x' }],
      entries: [],
      eliminations: [],
      bounty: { type: 'none', cents: 0 },
    })
    expect(absent).toMatchObject({ state: 'absent', place: null })
  })
})

describe('bounties', () => {
  const outs: Array<[string, string | null]> = [
    ['c1', 'a'],
    ['a1', 'b'],
  ]

  it('pays a fixed bounty per knockout and the winner their own', () => {
    const table = play('abc', outs, { type: 'fixed', cents: 1000 }).run()
    expect(table.a?.bountyCents).toBe(1000)
    expect(table.b?.bountyCents).toBe(2000)
    expect(table.c?.bountyCents).toBe(0)
  })

  it('puts half of a progressive bounty on the head of the player who won it', () => {
    const table = play('abc', outs, { type: 'progressive', cents: 1000 }).run()
    // a gets 500 and is worth 1500. b gets 750 of that, is worth 1750, wins.
    expect(table.a?.bountyCents).toBe(500)
    expect(table.b?.bountyCents).toBe(2500)
  })

  it('always pays out exactly what was put in', () => {
    const table = play(
      'abcd',
      [
        ['c1', 'a'],
        ['c2', null],
        ['a1', 'd'],
        ['d1', 'b'],
      ],
      { type: 'progressive', cents: 1255 },
    ).run()
    const total = Object.values(table).reduce((s, p) => s + p.bountyCents, 0)
    expect(total).toBe(5 * 1255)
  })
})
