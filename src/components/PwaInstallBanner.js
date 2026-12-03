'use client';

import { useEffect, useState } from 'react';
import { isIosDevice, isStandalonePwa } from '@/lib/mobile';

export default function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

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
      if (iosNow) setShowIosGuide(true);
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
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosGuide(false);
    sessionStorage.setItem('nexa-pwa-banner-dismissed', 'true');
  };

  if (standalone) return null;
  if (dismissed && !showIosGuide) return null;
  if (!isIos && !deferredPrompt && !showIosGuide) return null;

  return (
    <>
      <div className="pwa-install-banner" role="region" aria-label="Instalar aplicación Nexa">
        <div className="pwa-install-banner-info">
          <span className="pwa-install-icon">📲</span>
          <div>
            <strong>Instala Nexa App en tu {isIos ? 'iPhone' : 'teléfono'}</strong>
            <p>Pantalla completa, acceso rápido, sensores y notificaciones como la app móvil.</p>
          </div>
        </div>
        <div className="pwa-install-banner-actions">
          {isIos ? (
            <button type="button" className="pwa-install-cta" onClick={() => setShowIosGuide(true)}>
              CÓMO INSTALAR EN IPHONE
            </button>
          ) : (
            <button type="button" className="pwa-install-cta" onClick={handleInstallAndroid}>
              INSTALAR APP
            </button>
          )}
          <button type="button" className="pwa-install-close" onClick={handleDismiss} aria-label="Cerrar aviso">
            ✕
          </button>
        </div>
      </div>

      {showIosGuide && (
        <div className="pwa-ios-modal-overlay" onClick={() => setShowIosGuide(false)}>
          <div className="pwa-ios-modal-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="pwa-ios-modal-close" onClick={() => setShowIosGuide(false)} aria-label="Cerrar guía">
              ✕
            </button>
            <div className="pwa-ios-badge">IPHONE / IOS PWA</div>
            <h3>Instalar Nexa en tu iPhone</h3>
            <p className="pwa-ios-sub">
              En iOS (iPhone / iPad), instalar Nexa en la pantalla de inicio activa el modo <strong>App Nativa a Pantalla Completa</strong> y desbloquea las <strong>Notificaciones Push</strong>.
            </p>
            <ol className="pwa-ios-steps">
              <li>
                <span className="step-pill">1</span>
                <span>En <strong>Safari</strong>, toca el icono <strong>Compartir</strong> (cuadrado con flecha hacia arriba <strong>⬆️</strong>) en la barra inferior.</span>
              </li>
              <li>
                <span className="step-pill">2</span>
                <span>Desliza hacia abajo y selecciona <strong>&ldquo;Agregar a pantalla de inicio&rdquo;</strong> (➕).</span>
              </li>
              <li>
                <span className="step-pill">3</span>
                <span>Toca <strong>&ldquo;Agregar&rdquo;</strong> arriba a la derecha y abre el icono <strong>Nexa</strong> desde tu inicio.</span>
              </li>
            </ol>
            <button type="button" className="auth-btn" onClick={() => setShowIosGuide(false)}>
              ENTENDIDO
            </button>
          </div>
        </div>
      )}
    </>
  );
}
