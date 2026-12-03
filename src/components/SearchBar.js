'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import QrScannerModal from './QrScannerModal';
import { pairingToken, hapticFeedback } from '@/lib/mobile';

function SearchBarContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentSearch = searchParams.get('search') || '';
  const [query, setQuery] = useState(currentSearch);
  const [showQrScanner, setShowQrScanner] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      setQuery(currentSearch);
    });
  }, [currentSearch]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim() === currentSearch.trim() && pathname === '/shop') return;

    const params = new URLSearchParams(searchParams.toString());
    if (query.trim()) {
      params.set('search', query.trim());
    } else {
      params.delete('search');
    }

    const newQueryString = params.toString();
    const newUrl = `/shop${newQueryString ? `?${newQueryString}` : ''}`;
    router.push(newUrl);
  };

  const handleQrScanned = (raw) => {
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
    setQuery(raw);
    router.push(`/shop?search=${encodeURIComponent(raw)}`);
  };

  return (
    <div className="search-bar-wrapper">
      <form className="search-bar" onSubmit={handleSubmit} id="search-form" role="search">
        <svg className="search-bar-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          className="search-bar-input"
          placeholder="Buscar objetos, materiales o escanear QR..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar productos"
          id="search-input"
        />
        {query && (
          <button
            type="button"
            className="search-bar-clear"
            onClick={() => {
              setQuery('');
              router.push('/shop');
            }}
            aria-label="Borrar búsqueda"
          >
            ✕
          </button>
        )}
        <button
          type="button"
          className="search-bar-qr-btn"
          onClick={() => {
            hapticFeedback(15);
            setShowQrScanner(true);
          }}
          aria-label="Escanear código QR con cámara"
          title="Escanear QR / Producto con cámara"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 7V5a2 2 0 0 1 2-2h2" />
            <path d="M17 3h2a2 2 0 0 1 2 2v2" />
            <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
            <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
            <rect x="7" y="7" width="4" height="4" />
            <rect x="13" y="7" width="4" height="4" />
            <rect x="7" y="13" width="4" height="4" />
            <path d="M13 13h4v4h-4z" />
          </svg>
        </button>
      </form>

      <QrScannerModal
        isOpen={showQrScanner}
        onClose={() => setShowQrScanner(false)}
        onScanSuccess={handleQrScanned}
      />
    </div>
  );
}

export default function SearchBar() {
  return (
    <Suspense fallback={
      <div className="search-bar-wrapper">
        <div className="search-bar" style={{ opacity: 0.6 }}>
          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: '#8B8178' }}>Cargando búsqueda...</span>
        </div>
      </div>
    }>
      <SearchBarContent />
    </Suspense>
  );
}
