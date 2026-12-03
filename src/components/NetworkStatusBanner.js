'use client';

import { useEffect, useState } from 'react';

export default function NetworkStatusBanner() {
  const [status, setStatus] = useState('online'); // online | offline | reconnected

  useEffect(() => {
    let timer;
    const onOffline = () => {
      clearTimeout(timer);
      setStatus('offline');
    };
    const onOnline = () => {
      setStatus('reconnected');
      timer = setTimeout(() => setStatus('online'), 3500);
    };

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      Promise.resolve().then(() => setStatus('offline'));
    }

    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (status === 'online') return null;

  return (
    <div
      className={`network-status-banner ${status}`}
      role="status"
      aria-live="polite"
      id="network-status-banner"
    >
      {status === 'offline'
        ? '📡 Sin conexión — Modo Offline activo. Los recursos en caché siguen disponibles.'
        : '✅ Conexión restablecida — Sincronizando datos con Supabase.'}
    </div>
  );
}
