import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed right-4 bottom-16 left-4 z-50 flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white shadow-lg sm:right-auto sm:bottom-4 lg:bottom-4"
    >
      <WifiOff className="h-4 w-4 shrink-0 text-emerald-400" />
      <span>Mode hors ligne — Données en cache affichées.</span>
    </div>
  );
};
