'use client';

import axios from 'axios';
import { useState } from 'react';
import Modal from 'react-modal';

import { Button } from '@/components/ui/button';
import { DynamicCombobox } from '@/components/ui/combobox';

interface AddPlayerButtonProps {
  tournamentId: number;
}

export default function AddPlayerButton({
  tournamentId,
}: AddPlayerButtonProps) {
  Modal.setAppElement('#modal-container');
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <Button variant='default' onClick={() => setIsModalOpen(!isModalOpen)}>
        Add player
      </Button>
      <Modal
        isOpen={isModalOpen}
        onRequestClose={() => setIsModalOpen(false)}
        overlayClassName='fixed flex justify-center items-center top-0 left-0 w-full h-full bg-black bg-opacity-50 z-50'
        className='w-96 h-48 flex flex-col text-center bg-white px-4 py-4 gap-4 rounded-sm'>
        <AddPlayerModal tournamentId={tournamentId} />
      </Modal>
    </>
  );
}

interface AddPlayerModalProps {
  tournamentId: number;
}

function AddPlayerModal({ tournamentId }: AddPlayerModalProps) {
  const [playerId, setPlayerId] = useState<number | null>(null);
  return (
    <div className='h-full flex flex-col flex-grow'>
      <h2 className='text-lg'>Select a player to add</h2>
      <DynamicCombobox
        className='flex-grow'
        fetchItems={(query) => fetchPlayers(query)}
        placeholder='Select player'
        onSelect={(value) => setPlayerId(value ? parseInt(value) : null)}
        value={playerId?.toString()}
        emptyLabel='No player found'
        searchPlaceholder='Search players...'
      />
      <div className='flex items-end justify-end'>
        <Button
          disabled={!playerId}
          onClick={() => {
            axios.post(`/api/tournament/${tournamentId}/register`, {
              playerId,
            });
          }}>
          Add player
        </Button>
      </div>
    </div>
  );

  async function fetchPlayers(query: string) {
    const { data } = await axios.get<
      {
        id: number;
        nickname: string;
      }[]
    >(
      `/api/players?objectType=tournament&operator=notIn&limit=10&objectId=${tournamentId}&query=${query}`
    );
    return data.map((player) => ({
      value: player.id.toString(),
      label: player.nickname,
    }));
  }
}
