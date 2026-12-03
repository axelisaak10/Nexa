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
          <span className="mobile-nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5z" />
              <path d="M9 21V12h6v9" />
            </svg>
          </span>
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
          <span className="mobile-nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7V5a1 1 0 0 1 1-1h2" />
              <path d="M17 4h2a1 1 0 0 1 1 1v2" />
              <path d="M20 17v2a1 1 0 0 1-1 1h-2" />
              <path d="M7 20H5a1 1 0 0 1-1-1v-2" />
              <rect x="8" y="8" width="8" height="8" rx="1" />
            </svg>
          </span>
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
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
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
          <span className="mobile-nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </span>
          <span>Ayuda</span>
        </button>

        <Link
          href="/profile"
          className={`mobile-nav-item ${pathname === '/profile' ? 'active' : ''}`}
          onClick={() => hapticFeedback(15)}
        >
          <span className="mobile-nav-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </span>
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
