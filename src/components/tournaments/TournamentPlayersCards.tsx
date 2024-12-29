'use client';

import axios, { AxiosError, HttpStatusCode } from 'axios';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Icons } from '@/components/Icons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  InvitedPlayer,
  TournamentInfo,
  TournamentPlayer,
  TournamentVisibility,
} from '@/types';
import { useSession } from '@components/SessionContext';
import InvitePlayerButton from '@components/tournaments/InvitePlayerButton';
import PlayerCardButtons from '@components/tournaments/PlayerCardButtons';
import { Skeleton } from '@components/ui/skeleton';
import { useQuery } from '@tanstack/react-query';

import InvitedPlayerCardButtons from './InvitedPlayerCardButtons';

export default function TournamentPlayersCards({
  tournament,
}: {
  tournament: TournamentInfo;
}) {
  const {
    data: players,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['tournament', tournament.id, 'players'],
    queryFn: () => {
      if (!tournament?.id) return null;
      return fetchTournamentPlayers();
    },
    refetchInterval: 30_000, // Update every 30 seconds
  });

  const {
    data: invitedPlayers,
    isPending: isInvitedPlayersPending,
    isError: isInvitedPlayersError,
    refetch: refetchInvitedPlayers,
  } = useQuery({
    queryKey: ['tournament', tournament.id, 'invited'],
    queryFn: () => {
      if (!tournament?.id) return null;
      return fetchInvitedPlayers();
    },
    refetchInterval: 30_000, // Update every 30 seconds
    enabled: tournament.visibility === TournamentVisibility.Private,
  });

  const { user } = useSession();

  const isMod = players?.find((p) => p.id === user?.id)?.mod ?? false;

  return (
    <section>
      <div className='flex gap-2'>
        {isMod && <InvitePlayerButton tournamentId={tournament.id} />}
        {user &&
          players &&
          !players.some((p) => p.id === user.id) &&
          tournament.visibility !== TournamentVisibility.Private &&
          (!tournament.waitlist && players.length >= tournament.maxPlayers ? (
            <Button variant='default' disabled>
              Register
            </Button>
          ) : (
            <TournamentRegisterButton tournamentId={tournament.id} />
          ))}
      </div>
      <Card className='mt-4'>
        <CardHeader>
          <CardTitle>Registered players</CardTitle>
        </CardHeader>
        <CardContent>
          {isPending && <LoadingPlayers />}
          {isError && (
            <div className='text-lg flex items-center justify-center col-span-2 md:col-span-3 lg:col-span-4'>
              Error loading players
            </div>
          )}
          {players?.length === 0 && (
            <div className='text-lg flex items-center justify-center col-span-2 md:col-span-3 lg:col-span-4'>
              No players registered
            </div>
          )}
          <div className='grid gap-2 grid-cols:2 md:grid-cols-3 lg:grid-cols-4'>
            {players?.map((player, i) => (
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
                      <ShieldCheck
                        aria-label='Moderator'
                        size={16}
                        color='green'
                      />
                    )}
                    {tournament.maxPlayers > 0 &&
                      i >= tournament.maxPlayers && (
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
                    refetch={refetch}
                  />
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
      {tournament.visibility === TournamentVisibility.Private && (
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>Invited Players</CardTitle>
          </CardHeader>
          <CardContent>
            {isInvitedPlayersPending && <LoadingPlayers count={2} />}
            {isInvitedPlayersError && (
              <div className='text-lg flex items-center justify-center col-span-2 md:col-span-3 lg:col-span-4'>
                Error loading invited players
              </div>
            )}
            <div className='grid gap-2 grid-cols:2 md:grid-cols-3 lg:grid-cols-4'>
              {invitedPlayers?.length === 0 && (
                <div className='text-lg flex items-center justify-center col-span-2 md:col-span-3 lg:col-span-4'>
                  No players invited
                </div>
              )}
              {invitedPlayers &&
                invitedPlayers.map((player, i) => (
                  <Card
                    key={player.id}
                    className={cn({
                      'bg-secondary':
                        tournament.maxPlayers > 0 && i >= tournament.maxPlayers,
                    })}>
                    <CardHeader>
                      <CardTitle className='flex flex-row items-center gap-2'>
                        {player.name}
                      </CardTitle>
                    </CardHeader>
                    {player.id === user?.id && (
                      <CardContent className='flex gap-2 justify-end'>
                        <InvitedPlayerCardButtons
                          tournamentId={tournament.id}
                          playerId={player.id}
                          refetch={() => {
                            refetch();
                            refetchInvitedPlayers();
                          }}
                        />
                      </CardContent>
                    )}
                  </Card>
                ))}
            </div>
          </CardContent>
        </Card>
      )}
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

  async function fetchInvitedPlayers(): Promise<InvitedPlayer[] | null> {
    try {
      const { data } = await axios.get(
        `/api/tournament/${tournament.id}/players?invited`
      );
      return data;
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 404) return [];
      console.error(e);
      return null;
    }
  }

  interface TournamentRegisterButtonProps {
    tournamentId: number;
  }

  function TournamentRegisterButton({
    tournamentId,
  }: TournamentRegisterButtonProps) {
    const [registering, setRegistering] = useState<boolean>(false);

    return (
      <Button variant='default' onClick={registerPlayer}>
        {registering && <Icons.spinner />}&nbsp;Register
      </Button>
    );

    async function registerPlayer() {
      setRegistering(true);
      try {
        const { status } = await axios.post(
          `/api/tournament/${tournamentId}/register`
        );
        if (status !== HttpStatusCode.Ok) {
          toast.error(
            'Could not register into the tournament, please try again later'
          );
        }
        toast.success('You have been registered into the tournament');
        refetch();
      } catch (e) {
        if (e instanceof AxiosError) {
          console.error(e);
          toast.error(
            'Could not register into the tournament, please try again later'
          );
          return;
        }
        console.error(e);
        toast.error('An unexpected error occurred, please try again later');
      } finally {
        setRegistering(false);
      }
    }
  }
}

function LoadingPlayers({ count = 5 }) {
  return (
    <div className='mt-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4'>
      {[...Array(count)].map((_, i) => (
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
  );
}
