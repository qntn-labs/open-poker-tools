'use client';

import axios from 'axios';
import { ShieldCheck } from 'lucide-react';

import TournamentRegisterButton from '@/components/tournaments/RegisterButton';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { TournamentInfo, TournamentPlayer } from '@/types';
import { useSession } from '@components/SessionContext';
import AddPlayerButton from '@components/tournaments/AddPlayerButton';
import PlayerCardButtons from '@components/tournaments/PlayerCardButtons';
import { Skeleton } from '@components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';

export default function TournamentPlayersCards({
  tournament,
}: {
  tournament: TournamentInfo;
}) {
  const {
    data: players,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['tournament', tournament.id],
    queryFn: () => {
      if (!tournament?.id) return null;
      return fetchTournamentPlayers();
    },
    refetchInterval: 30_000, // Update every 30 seconds
  });

  const { user } = useSession();

  if (isPending)
    return (
      <section>
        <div className='flex justify-center items-center'>
          <h1 className='text-xl'>Players</h1>
        </div>
        <div className='mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className='border rounded-lg p-4 flex flex-col items-start space-y-4'>
              <div className='flex justify-between w-full h-16'>
                <Skeleton className='h-6 w-24' /> {/* Player name */}
                <Skeleton className='h-4 w-20' /> {/* Waitlist status */}
              </div>
            </div>
          ))}
        </div>
      </section>
    );

  if (isError || !players)
    return <section className='text-lg'>Error loading players</section>;

  const isMod = players.find((p) => p.id === user?.id)?.mod ?? false;

  return (
    <section>
      <div className='flex justify-center items-center'>
        <h1 className='text-xl'>Players</h1>
      </div>
      <div className='flex gap-2'>
        {isMod && <AddPlayerButton tournamentId={tournament.id} />}
        {user &&
          !players.some((p) => p.id === user.id) &&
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
          <div className='text-lg flex items-center justify-center col-span-2 md:col-span-3 lg:col-span-4'>
            No players registered
          </div>
        )}
        {players.map((player, i) => (
          <Card
            key={player.id}
            className={cn({
              'bg-secondary':
                tournament.maxPlayers > 0 && i >= tournament.maxPlayers,
            })}>
            <CardHeader>
              <CardTitle className='flex flex-row items-center gap-2'>
                {player.name}
                {player.mod && (
                  <ShieldCheck aria-label='Moderator' size={16} color='green' />
                )}
                {tournament.maxPlayers > 0 && i >= tournament.maxPlayers && (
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
                  (player.id === user?.id || (isMod && !player.mod))
                }
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );

  function isLastMod(player: TournamentPlayer) {
    if (!players) return false;
    return players.filter((p) => p.mod).length === 1 && player.mod;
  }

  async function fetchTournamentPlayers(): Promise<TournamentPlayer[] | null> {
    try {
      const { data } = await axios.get(
        `/api/tournament/${tournament.id}/players`
      );
      return data;
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 404) return [];
      console.error(e);
      return null;
    }
  }
}
