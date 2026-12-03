'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import QrScannerModal from './QrScannerModal';
import { pairingToken, hapticFeedback } from '@/lib/mobile';
import { useToast } from '@/context/ToastContext';

function SearchBarContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const currentSearch = searchParams.get('search') || '';
  const [query, setQuery] = useState(currentSearch);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    Promise.resolve().then(() => {
      setQuery(currentSearch);
    });
  }, [currentSearch]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
    };
  }, []);

  const executeSearch = (rawTerm) => {
    const trimmed = String(rawTerm || '').trim();
    const params = new URLSearchParams(searchParams.toString());
    if (trimmed) {
      params.set('search', trimmed);
    } else {
      params.delete('search');
    }
    const newQueryString = params.toString();
    router.push(`/shop${newQueryString ? `?${newQueryString}` : ''}`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim() === currentSearch.trim() && pathname === '/shop') return;
    executeSearch(query);
  };

  const handleVoiceSearch = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
      setIsListening(false);
      return;
    }

    const SpeechRecognitionAPI =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    if (!SpeechRecognitionAPI) {
      showToast('La búsqueda por voz no es compatible con este navegador.', 'error');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = 'es-MX';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      recognitionRef.current = recognition;

      let latestTranscript = '';

      recognition.onstart = () => {
        setIsListening(true);
        hapticFeedback(20);
        showToast('🎙️ Escuchando… di lo que deseas buscar', 'info');
      };

      recognition.onresult = (event) => {
        let combined = '';
        let isFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
          if (event.results[i].isFinal) isFinal = true;
        }
        latestTranscript = combined.trim();
        setQuery(latestTranscript);

        if (isFinal && latestTranscript) {
          hapticFeedback([20, 25, 20]);
          executeSearch(latestTranscript);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          showToast('Permiso de micrófono denegado. Actívalo en los ajustes del navegador.', 'error');
        } else if (event.error === 'no-speech') {
          showToast('No se detectó voz. Intenta hablar más cerca del micrófono.', 'info');
        } else {
          showToast('No se pudo completar la búsqueda por voz.', 'error');
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        if (latestTranscript) {
          executeSearch(latestTranscript);
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
      showToast('No se pudo iniciar el micrófono.', 'error');
    }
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
    executeSearch(raw);
  };

  return (
    <div className="search-bar-wrapper">
      <form className={`search-bar ${isListening ? 'listening' : ''}`} onSubmit={handleSubmit} id="search-form" role="search">
        <svg className="search-bar-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          type="text"
          className="search-bar-input"
          placeholder={isListening ? '🎙️ Escuchando tu voz…' : 'Buscar objetos, hablar o escanear QR...'}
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
          className={`search-bar-mic-btn ${isListening ? 'active' : ''}`}
          onClick={handleVoiceSearch}
          aria-label={isListening ? 'Detener búsqueda por voz' : 'Buscar por voz con micrófono'}
          title={isListening ? 'Detener micrófono' : 'Buscar por voz'}
          id="voice-search-btn"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" y1="19" x2="12" y2="23" />
            <line x1="8" y1="23" x2="16" y2="23" />
          </svg>
        </button>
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
