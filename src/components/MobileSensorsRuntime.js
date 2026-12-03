'use client';

import { useEffect } from 'react';
import { createShakeDetector, hapticFeedback } from '@/lib/mobile';
import { useToast } from '@/context/ToastContext';

/**
 * Ejecuta sensores móviles de forma global en toda la Web/PWA:
 * - Shake global (acelerómetro) -> Abre oferta exclusiva (NEXA15) con vibración háptica.
 * - Modo Confort / Luz Ambiental -> Ajusta tema visual nocturno cuando está activo.
 */
export default function MobileSensorsRuntime() {
  const { showToast } = useToast();

  useEffect(() => {
    const applyComfortTheme = () => {
      try {
        const mode = localStorage.getItem('nexa-comfort-theme') || 'light';
        if (mode === 'night') {
          document.documentElement.setAttribute('data-comfort', 'night');
        } else if (mode === 'auto') {
          const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
          if (prefersDark) document.documentElement.setAttribute('data-comfort', 'night');
          else document.documentElement.removeAttribute('data-comfort');
        } else {
          document.documentElement.removeAttribute('data-comfort');
        }
      } catch {}
    };

    applyComfortTheme();

    let ambientSensor = null;
    const setupAmbientLight = () => {
      try {
        if (localStorage.getItem('nexa-ambient-sensor') === 'true' && 'AmbientLightSensor' in window) {
          ambientSensor = new window.AmbientLightSensor();
          ambientSensor.addEventListener('reading', () => {
            if (ambientSensor.illuminance < 25) {
              document.documentElement.setAttribute('data-comfort', 'night');
            } else {
              document.documentElement.removeAttribute('data-comfort');
            }
          });
          ambientSensor.start();
        }
      } catch {
        // Algunos navegadores bloquean AmbientLightSensor sin flag experimental
      }
    };
    setupAmbientLight();

    let cleanupMotion = () => {};
    const setupGlobalMotion = () => {
      cleanupMotion();
      try {
        const enabled = localStorage.getItem('nexa-motion') === 'true';
        if (!enabled || !window.DeviceMotionEvent) return;
        // En iOS, solo funciona tras haber concedido permiso en un toque de usuario
        const detect = createShakeDetector();
        const onMotion = (event) => {
          if (document.hidden) return;
          const acc = event.accelerationIncludingGravity || event.acceleration;
          if (detect(acc, Date.now())) {
            hapticFeedback([30, 40, 30]);
            showToast('🎁 ¡Oferta desbloqueada al agitar tu dispositivo! Código: NEXA15', 'success');
            window.dispatchEvent(new Event('nexa-show-promotions'));
          }
        };
        window.addEventListener('devicemotion', onMotion);
        cleanupMotion = () => window.removeEventListener('devicemotion', onMotion);
      } catch {}
    };

    setupGlobalMotion();

    const onSettingsChanged = () => {
      applyComfortTheme();
      setupGlobalMotion();
    };

    window.addEventListener('nexa-sensors-updated', onSettingsChanged);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', applyComfortTheme);

    return () => {
      cleanupMotion();
      ambientSensor?.stop?.();
      window.removeEventListener('nexa-sensors-updated', onSettingsChanged);
      mq?.removeEventListener?.('change', applyComfortTheme);
    };
  }, [showToast]);

  return null;
}
