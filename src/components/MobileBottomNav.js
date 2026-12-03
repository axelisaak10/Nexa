'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { pairingToken, hapticFeedback } from '@/lib/mobile';
import { useToast } from '@/context/ToastContext';
import QrScannerModal from './QrScannerModal';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { totalItems, toggleDrawer } = useCart();
  const { showToast } = useToast();
  const [showQr, setShowQr] = useState(false);

  const handleScan = (raw) => {
    const watchToken = pairingToken(raw, window.location.origin);
    if (watchToken) {
      router.push(`/auth/watch?token=${encodeURIComponent(watchToken)}`);
      return;
    }
    const prodMatch = raw.match(/^(?:PRODUCT-)?(\d+)$/i);
    if (prodMatch) {
      router.push(`/product/${prodMatch[1]}`);
      return;
    }
    try {
      const url = new URL(raw, window.location.origin);
      if (url.origin === window.location.origin && url.pathname.startsWith('/product/')) {
        router.push(url.pathname);
        return;
      }
    } catch {}
    showToast(`Código leído: ${raw}`, 'success');
    router.push(`/shop?search=${encodeURIComponent(raw)}`);
  };

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Navegación móvil">
        <Link
          href="/shop"
          className={`mobile-nav-item ${pathname === '/' || pathname === '/shop' ? 'active' : ''}`}
          onClick={() => hapticFeedback(15)}
        >
          <span className="mobile-nav-icon">🏠</span>
          <span>Tienda</span>
        </Link>

        <button
          type="button"
          className="mobile-nav-item"
          onClick={() => {
            hapticFeedback(15);
            setShowQr(true);
          }}
        >
          <span className="mobile-nav-icon">📷</span>
          <span>Escanear</span>
        </button>

        <button
          type="button"
          className="mobile-nav-item"
          onClick={() => {
            hapticFeedback(15);
            toggleDrawer();
          }}
        >
          <span className="mobile-nav-icon" style={{ position: 'relative' }}>
            🛍️
            {totalItems > 0 && <em className="mobile-nav-badge">{totalItems}</em>}
          </span>
          <span>Carrito</span>
        </button>

        <button
          type="button"
          className="mobile-nav-item"
          onClick={() => {
            hapticFeedback(15);
            window.dispatchEvent(new Event('nexa-open-support-chat'));
          }}
        >
          <span className="mobile-nav-icon">🎧</span>
          <span>Soporte</span>
        </button>

        <Link
          href="/profile"
          className={`mobile-nav-item ${pathname === '/profile' ? 'active' : ''}`}
          onClick={() => hapticFeedback(15)}
        >
          <span className="mobile-nav-icon">👤</span>
          <span>Perfil</span>
        </Link>
      </nav>

      <QrScannerModal
        isOpen={showQr}
        onClose={() => setShowQr(false)}
        title="Escáner Nexa (QR / Productos)"
        subtitle="Escanea un código de producto para abrir su ficha, o el QR del Smartwatch para vincularlo."
        onScanSuccess={handleScan}
      />
    </>
  );
}
