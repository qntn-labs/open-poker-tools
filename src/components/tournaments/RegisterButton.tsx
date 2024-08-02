'use client';

import { Button } from '@/components/ui/button';
import axios, { AxiosError, HttpStatusCode } from 'axios';
import { useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/Icons';
import { useRouter } from 'next/navigation';

interface TournamentRegisterButtonProps {
  tournamentId: number;
}

export default function TournamentRegisterButton({
  tournamentId,
}: TournamentRegisterButtonProps) {
  const [registering, setRegistering] = useState<boolean>(false);
  const router = useRouter();

  return (
    <Button variant='default' onClick={registerPlayer}>
      {registering && <Icons.spinner />}&nbsp;Register
    </Button>
  );

  async function registerPlayer() {
    setRegistering(true);
    try {
      const { data, status } = await axios.post(
        `/api/tournament/${tournamentId}/register`
      );
      if (status !== HttpStatusCode.Ok) {
        toast.error(
          'Could not register into the tournament, please try again later'
        );
      }
      toast.success('You have been registered into the tournament');
      router.refresh();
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
