'use client';

import { Button } from '@/components/ui/button';
import { TournamentPlayer } from '@/types';
import axios, { HttpStatusCode } from 'axios';
import { UserCheck, DoorOpen, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@components/Icons';
import { useRouter } from 'next/navigation';

interface PlayerCardButtonsProps {
  player: TournamentPlayer;
  tournamentId: number;
  isMod: boolean;
  canUnregister: boolean;
  refetch: () => void;
}

export default function PlayerCardButtons({
  player,
  tournamentId,
  isMod,
  canUnregister,
  refetch,
}: PlayerCardButtonsProps) {
  const [checkedIn, setCheckedIn] = useState<boolean>(player.checkedIn);
  const [checkingIn, setCheckingIn] = useState<boolean>(false);
  const [leaving, setLeaving] = useState<boolean>(false);
  const [unRegistering, setUnRegistering] = useState<boolean>(false);

  const router = useRouter();

  return (
    <div className='flex gap-2'>
      {isMod && (
        <>
          <Button
            variant='default'
            title='Check-in'
            disabled={checkedIn || checkingIn || leaving}
            onClick={() => checkIn(player.id)}>
            {checkingIn ? <Icons.spinner /> : <UserCheck />}
          </Button>
          <Button
            variant='outline'
            title='Leave'
            disabled={!checkedIn || leaving || checkingIn}
            onClick={() => leave(player.id)}>
            {leaving ? <Icons.spinner /> : <DoorOpen />}
          </Button>
        </>
      )}
      {canUnregister && (
        <Button
          variant='destructive'
          title='Unregister'
          onClick={() => unRegister(player.id)}>
          {unRegistering ? <Icons.spinner /> : <X />}
        </Button>
      )}
    </div>
  );

  async function checkIn(playerId: number) {
    setCheckingIn(true);
    try {
      const { status } = await axios.post(
        `/api/tournament/${tournamentId}/checkin`,
        { playerId }
      );
      if (status === HttpStatusCode.Created) {
        setCheckedIn(true);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setCheckingIn(false);
    }
  }

  async function leave(playerId: number) {
    setLeaving(true);
    try {
      const { status, data } = await axios.post(
        `/api/tournament/${tournamentId}/leave`,
        { playerId }
      );
      if (status === HttpStatusCode.Ok) {
        setCheckedIn(false);
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to leave tournament');
    } finally {
      setLeaving(false);
    }
  }

  async function unRegister(playerId: number) {
    setUnRegistering(true);
    try {
      const { status } = await axios.post(
        `/api/tournament/${tournamentId}/unregister`,
        { playerId }
      );
      if (status === HttpStatusCode.Ok) {
        toast.success('Player unregistered');
        refetch();
      }
    } catch (e) {
      console.error(e);
      toast.error('Failed to unregister, please try again later');
    } finally {
      setUnRegistering(false);
    }
  }
}
