'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const queryClient = new QueryClient();

import Modal from 'react-modal';

export default function Providers({ children }: { children: React.ReactNode }) {
  Modal.setAppElement('#modal-container');
  return (
    <QueryClientProvider client={queryClient}>
      <div id='modal-container'></div>
      {children}
    </QueryClientProvider>
  );
}
