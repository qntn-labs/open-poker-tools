'use client';

import axios from 'axios';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';

import {
  Tooltip,
  TooltipProvider,
  TooltipTrigger,
  TooltipContent,
} from '@components/ui/tooltip';
import { Icons } from '../Icons';

interface InvitedPlayerCardButtonsProps {
  playerId: number;
  tournamentId: number;
  refetch: () => void;
}

export default function InvitedPlayerCardButtons({
  playerId,
  tournamentId,
  refetch,
}: InvitedPlayerCardButtonsProps) {
  const [registering, setRegistering] = useState<boolean>(false);
  const [declining, setDeclining] = useState<boolean>(false);

  return (
    <TooltipProvider>
      <div className='flex gap-2'>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='destructive'
              disabled={declining || registering}
              onClick={() => {
                toast.error('You declined the invitation');
                refetch();
              }}>
              {declining ? (
                <Icons.spinner aria-label='Declining invite' />
              ) : (
                <X aria-label='Decline' />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Decline invite</p>
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant='default'
              disabled={registering || declining}
              onClick={() => {
                register().then(refetch);
              }}>
              {registering ? (
                <Icons.spinner aria-label='Accepting invite' />
              ) : (
                <Check aria-label='Accept' />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>
            <p>Accept invite</p>
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );

  async function register() {
    setRegistering(true);
    try {
      await axios.post(`/api/tournament/${tournamentId}/register`);
    } catch (e) {
      console.error(e);
      toast.error('Could not check-in, please try again later');
    } finally {
      setRegistering(false);
    }
  }
}
