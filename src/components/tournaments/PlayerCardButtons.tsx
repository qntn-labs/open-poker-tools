'use client';

import axios, { HttpStatusCode } from 'axios';
import { DoorOpen, UserCheck, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { TournamentPlayer } from '@/types';
import { Icons } from '@components/Icons';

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

  return (
    <TooltipProvider>
      <div className='flex gap-2'>
        {isMod && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant='default'
                  disabled={checkedIn || checkingIn || leaving}
                  onClick={() => checkIn(player.id)}>
                  {checkingIn ? <Icons.spinner /> : <UserCheck />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Check-in</p>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant='outline'
                  disabled={!checkedIn || leaving || checkingIn}
                  onClick={() => leave(player.id)}>
                  {leaving ? <Icons.spinner /> : <DoorOpen />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Leave</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
        {canUnregister && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant='destructive'
                onClick={() => unRegister(player.id)}>
                {unRegistering ? <Icons.spinner /> : <X />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Unregister</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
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
