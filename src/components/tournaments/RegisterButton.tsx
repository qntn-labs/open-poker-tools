'use client';

import { Button } from '@/components/ui/button';
import axios, { AxiosError, HttpStatusCode } from 'axios';
import { useState } from 'react';
import { toast } from 'sonner';
import { Icons } from '@/components/Icons';

interface RegisterButtonProps {
  tournamentId: number;
}

export default function RegisterButton({ tournamentId }: RegisterButtonProps) {
  const [registering, setRegistering] = useState<boolean>(false);

  return (
    <Button variant='default' onClick={registerPlayer}>
      {registering && <Icons.spinner />} Register
    </Button>
  );

  async function registerPlayer() {
    setRegistering(true);
    try {
      const { data, status } = await axios.post(
        `/api/tournament/${tournamentId}/register`,
        { tournamentId }
      );
      if (status === HttpStatusCode.Ok) {
        toast.success('You have been registered into the tournament');
      }
    } catch (e) {
      if (!(e instanceof AxiosError)) {
        console.error(e);
        toast.error(
          'Could not register into the tournament, please try again later'
        );
        return;
      }
    } finally {
      setRegistering(false);
    }
  }
}
