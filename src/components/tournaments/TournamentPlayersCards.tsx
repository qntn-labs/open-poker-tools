import { and, eq, sql } from 'drizzle-orm';
import { ShieldCheck } from 'lucide-react';

import TournamentRegisterButton from '@/components/tournaments/RegisterButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { db } from '@/db';
import {
  playersTable,
  tournamentPlayersTable,
  tournamentRankingsTable,
  usersTable,
} from '@/db/schema';
import { getUser } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { TournamentInfo, TournamentPlayer } from '@/types';
import AddPlayerButton from '@components/tournaments/AddPlayerButton';

import PlayerCardButtons from './PlayerCardButtons';

export default async function TournamentPlayersCards({
  tournament,
}: {
  tournament: TournamentInfo;
}) {
  const players = await fetchTournamentPlayers();

  if (!players)
    return <section className='text-lg'>No players registered</section>;

  const user = await getUser();
  const isMod = players.find((p) => p.id === user?.playerId)?.mod ?? false;

  return (
    <>
      <div className='flex justify-center items-center'>
        <h1 className='text-xl'>Players</h1>
      </div>
      <div className='flex gap-2'>
        {isMod && <AddPlayerButton tournamentId={tournament.id} />}
        {user &&
          !players.some((p) => p.id === user.playerId) &&
          (!tournament.waitlist && players.length >= tournament.maxPlayers ? (
            <Button variant='default' disabled>
              Register
            </Button>
          ) : (
            <TournamentRegisterButton tournamentId={tournament.id} />
          ))}
      </div>
      <div className='grid gap-2 grid-cols:2 md:grid-cols-3 lg:grid-cols-4 my-4'>
        {players.length === 0 && (
          <section className='text-lg flex items-center justify-center col-span-2 md:col-span-3 lg:col-span-4'>
            No players registered
          </section>
        )}
        {players.map((player, i) => (
          <Card
            key={player.id}
            className={cn({
              'bg-secondary': i >= tournament.maxPlayers,
            })}>
            <CardHeader>
              <CardTitle className='flex flex-row items-center gap-2'>
                {player.name}
                {player.mod && (
                  <ShieldCheck aria-label='Moderator' size={16} color='green' />
                )}
                {i >= tournament.maxPlayers && (
                  <sup className='text-sm text-secondary-foreground'>
                    waitlist ({i - tournament.maxPlayers + 1}/
                    {players.length - tournament.maxPlayers})
                  </sup>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className='flex gap-2 justify-end'>
              <PlayerCardButtons
                tournamentId={tournament.id}
                player={player}
                isMod={isMod}
                // Can unregister if the player is not the last mod
                // And the current user is moderator or the player is the current user
                // Moderators can't unregister other moderators
                canUnregister={
                  !isLastMod(player) &&
                  (player.id === user?.playerId || (isMod && !player.mod))
                }
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );

  function isLastMod(player: TournamentPlayer) {
    if (!players) return false;
    return players.filter((p) => p.mod).length === 1 && player.mod;
  }

  async function fetchTournamentPlayers(): Promise<TournamentPlayer[] | null> {
    try {
      const players = await db
        .select({
          id: tournamentPlayersTable.playerId,
          name: playersTable.nickname,
          mod: tournamentPlayersTable.isModerator,
          checkedIn: sql<boolean>`CAST(CASE WHEN ${tournamentRankingsTable.playerId} IS NOT NULL THEN 1 ELSE 0 END AS BOOLEAN)`,
          position: tournamentRankingsTable.position,
          prize: tournamentRankingsTable.prize,
          bounty: tournamentRankingsTable.bounty,
          koCount: tournamentRankingsTable.koCount,
        })
        .from(tournamentPlayersTable)
        .innerJoin(
          playersTable,
          eq(tournamentPlayersTable.playerId, playersTable.id)
        )
        .leftJoin(
          usersTable,
          eq(tournamentPlayersTable.playerId, usersTable.playerId)
        )
        .leftJoin(
          tournamentRankingsTable,
          and(
            eq(
              tournamentPlayersTable.playerId,
              tournamentRankingsTable.playerId
            ),
            eq(
              tournamentPlayersTable.tournamentId,
              tournamentRankingsTable.tournamentId
            )
          )
        )
        .where(eq(tournamentPlayersTable.tournamentId, tournament.id))
        .orderBy(tournamentPlayersTable.createdAt);
      return players as TournamentPlayer[];
    } catch (e) {
      console.error(e);
      return null;
    }
  }
}
