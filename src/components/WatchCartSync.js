'use client';

import { useEffect, useRef } from 'react';
import { useCart } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';

/**
 * Sincroniza en segundo plano los cambios hechos desde el Smartwatch o la app móvil
 * contra Supabase sin duplicar productos existentes en el carrito local.
 */
export default function WatchCartSync() {
  const { refreshCart } = useCart();
  const { refreshFavorites } = useFavorites();
  const { user } = useAuth();
  const { showToast } = useToast();
  const lastSyncRef = useRef(Date.now());
  const lastFavCountRef = useRef(null);

  useEffect(() => {
    lastSyncRef.current = Date.now();

    const syncAll = async () => {
      const token = localStorage.getItem('nexa-watch-token');
      if (!token && !user) return;

      try {
        if (token) {
          const [cartRes, favRes] = await Promise.all([
            fetch(`/api/watch/cart?token=${token}&since=${lastSyncRef.current}`),
            fetch(`/api/watch/favorites?token=${token}`)
          ]);

          if (cartRes.ok) {
            const cartData = await cartRes.json();
            if (cartData.items && cartData.items.length > 0 && cartData.lastUpdated > lastSyncRef.current) {
              lastSyncRef.current = cartData.lastUpdated;
              await refreshCart();
              showToast('⌚ Carrito actualizado desde tu Smartwatch', 'success');
            }
          }

          if (favRes.ok) {
            const favData = await favRes.json();
            if (Array.isArray(favData.items)) {
              if (lastFavCountRef.current !== null && favData.items.length !== lastFavCountRef.current) {
                await refreshFavorites();
              }
              lastFavCountRef.current = favData.items.length;
            }
          }
        } else if (user) {
          await Promise.all([refreshCart(), refreshFavorites()]);
        }
      } catch {
        // Silencioso en caso de pérdida temporal de red
      }
    };

    const interval = setInterval(syncAll, 5000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && user) {
        refreshCart();
        refreshFavorites();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, refreshCart, refreshFavorites, showToast]);

  return null;
}
