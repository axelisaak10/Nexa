'use client';

import { useEffect, useState } from 'react';
import { isIosDevice, isStandalonePwa } from '@/lib/mobile';

export default function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    let active = true;
    const standaloneNow = isStandalonePwa();
    const iosNow = isIosDevice();
    Promise.resolve().then(() => {
      if (!active) return;
      setStandalone(standaloneNow);
      setIsIos(iosNow);
      if (sessionStorage.getItem('nexa-pwa-banner-dismissed') === 'true') {
        setDismissed(true);
      }
    });

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const onOpenGuide = () => {
      setDismissed(false);
      setShowGuide(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('nexa-open-pwa-install', onOpenGuide);
    return () => {
      active = false;
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('nexa-open-pwa-install', onOpenGuide);
    };
  }, []);

  const handleInstallAndroid = async () => {
    if (!deferredPrompt) {
      setShowGuide(true);
      return;
    }
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    setShowGuide(false);
    sessionStorage.setItem('nexa-pwa-banner-dismissed', 'true');
  };

  const showFloatingBanner = !standalone && !dismissed && (isIos || Boolean(deferredPrompt));

  return (
    <>
      {showFloatingBanner && (
        <div className="pwa-install-banner" role="region" aria-label="Instalar aplicación Nexa">
          <div className="pwa-install-banner-info">
            <span className="pwa-install-icon" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="2" width="14" height="20" rx="2" />
                <line x1="12" y1="18" x2="12.01" y2="18" />
              </svg>
            </span>
            <div>
              <strong>Instala Nexa en tu {isIos ? 'iPhone' : 'teléfono'}</strong>
              <p>Úsala como app a pantalla completa con sensores y alertas.</p>
            </div>
          </div>
          <div className="pwa-install-banner-actions">
            <button
              type="button"
              className="pwa-install-cta"
              onClick={isIos ? () => setShowGuide(true) : handleInstallAndroid}
            >
              {isIos ? 'VER PASOS' : 'INSTALAR'}
            </button>
            <button type="button" className="pwa-install-close" onClick={handleDismiss} aria-label="Cerrar aviso">
              ✕
            </button>
          </div>
        </div>
      )}

      {showGuide && (
        <div className="pwa-ios-modal-overlay" onClick={() => setShowGuide(false)}>
          <div className="pwa-ios-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Cómo instalar Nexa en iPhone">
            <button type="button" className="pwa-ios-modal-close" onClick={() => setShowGuide(false)} aria-label="Cerrar guía">
              ✕
            </button>
            <div className="pwa-ios-badge">INSTALACIÓN PWA · IPHONE / IOS</div>
            <h3>Instala Nexa en tu iPhone</h3>
            <p className="pwa-ios-sub">
              Abre <strong>nexa-nine-navy.vercel.app</strong> en <strong>Safari</strong> y sigue estos 4 pasos para instalarla como aplicación nativa a pantalla completa y activar notificaciones Push:
            </p>
            <ol className="pwa-ios-steps">
              <li>
                <span className="step-pill">1</span>
                <span>Toca el botón <strong>Compartir</strong> (cuadrado con flecha hacia arriba <strong>⬆️</strong>) o el menú <strong>⋯</strong> en la barra inferior de Safari.</span>
              </li>
              <li>
                <span className="step-pill">2</span>
                <span>Desliza hacia abajo en el menú y elige <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong> (<strong>➕</strong>).</span>
              </li>
              <li>
                <span className="step-pill">3</span>
                <span>Verifica el nombre <strong>Nexa</strong> (con &ldquo;Abrir como app web&rdquo; activado) y toca <strong>&ldquo;Agregar&rdquo;</strong> arriba a la derecha.</span>
              </li>
              <li>
                <span className="step-pill">4</span>
                <span>Abre el ícono <strong>Nexa</strong> desde tu pantalla de inicio y entra a <strong>Perfil</strong> para autorizar cámara, GPS, movimiento, Face ID y alertas.</span>
              </li>
            </ol>
            {deferredPrompt && (
              <button type="button" className="btn-secondary" style={{ width: '100%', marginBottom: 10 }} onClick={handleInstallAndroid}>
                Instalar directamente en este navegador
              </button>
            )}
            <button type="button" className="auth-btn" onClick={() => setShowGuide(false)}>
              ENTENDIDO
            </button>
          </div>
        </div>
      )}
    </>
  );
}
