'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  pairingToken,
  createShakeDetector,
  hapticFeedback,
  isIosDevice,
  isStandalonePwa,
} from '@/lib/mobile';
import {
  enrollDeviceBiometric,
  getStoredBiometricCredential,
  isPlatformBiometricSupported,
  BIOMETRIC_STORAGE_KEY,
} from '@/lib/webauthn';
import QrScannerModal from './QrScannerModal';

function formatPermLabel(state) {
  if (state === 'granted') return 'Concedido';
  if (state === 'denied') return 'Bloqueado';
  if (state === 'prompt') return 'Pendiente';
  if (state === 'unsupported') return 'No disp.';
  return 'Por solicitar';
}

export default function MobileDeviceSettings() {
  const { user, fetchWithAuth } = useAuth();
  const [haptics, setHaptics] = useState(false);
  const [motion, setMotion] = useState(false);
  const [comfortMode, setComfortMode] = useState('light');
  const [scanningNfc, setScanningNfc] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [pairing, setPairing] = useState(false);
  const [biometricLinked, setBiometricLinked] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);

  const [perms, setPerms] = useState({
    camera: 'prompt',
    geolocation: 'prompt',
    notifications: 'prompt',
    motion: 'prompt',
  });

  const stopScan = useRef(() => {});

  const refreshPermissionStates = useCallback(async () => {
    const next = {
      camera: 'prompt',
      geolocation: 'prompt',
      notifications:
        typeof Notification !== 'undefined'
          ? Notification.permission === 'default'
            ? 'prompt'
            : Notification.permission
          : 'unsupported',
      motion:
        typeof window !== 'undefined' && 'DeviceMotionEvent' in window
          ? localStorage.getItem('nexa-motion') === 'true'
            ? 'granted'
            : 'prompt'
          : 'unsupported',
    };

    if (navigator.permissions?.query) {
      for (const [key, permName] of [
        ['camera', 'camera'],
        ['geolocation', 'geolocation'],
      ]) {
        try {
          const result = await navigator.permissions.query({ name: permName });
          next[key] = result.state;
        } catch {
          // Safari iOS no expone Permissions API para cámara/geolocalización hasta solicitarlas
        }
      }
    }
    setPerms(next);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setIsIos(isIosDevice());
      setStandalone(isStandalonePwa());
      try {
        setHaptics(localStorage.getItem('nexa-haptics') === 'true');
        setMotion(localStorage.getItem('nexa-motion') === 'true');
        setComfortMode(localStorage.getItem('nexa-comfort-theme') || 'light');
        setBiometricLinked(Boolean(getStoredBiometricCredential()));
      } catch {}
      refreshPermissionStates();
    });
    isPlatformBiometricSupported().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    return () => {
      active = false;
      stopScan.current();
    };
  }, [refreshPermissionStates]);

  // Shake detection local backup when toggled here directly
  useEffect(() => {
    if (!motion) return;
    const detect = createShakeDetector();
    function onMotion(event) {
      if (document.hidden) return;
      if (detect(event.accelerationIncludingGravity || event.acceleration, Date.now())) {
        window.dispatchEvent(new Event('nexa-show-promotions'));
      }
    }
    window.addEventListener('devicemotion', onMotion);
    return () => window.removeEventListener('devicemotion', onMotion);
  }, [motion]);

  function toggleHaptics() {
    try {
      const hasVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
      if (!hasVibrate && !isIos) {
        setMessage('La vibración no está disponible en este dispositivo.');
        return;
      }
      const next = !haptics;
      localStorage.setItem('nexa-haptics', String(next));
      setHaptics(next);
      if (next) hapticFeedback([25, 30, 25]);
      setMessage(
        next
          ? isIos
            ? 'Respuesta háptica Taptic activada para botones y acciones.'
            : 'Vibración háptica activada.'
          : 'Vibración háptica desactivada.'
      );
    } catch {
      setMessage('No se pudo guardar esta preferencia.');
    }
  }

  async function toggleMotion() {
    if (motion) {
      setMotion(false);
      localStorage.setItem('nexa-motion', 'false');
      window.dispatchEvent(new Event('nexa-sensors-updated'));
      refreshPermissionStates();
      return;
    }
    try {
      if (!window.isSecureContext || !window.DeviceMotionEvent) {
        throw new Error('El sensor de movimiento no está disponible aquí. Usa el botón Ver promociones.');
      }
      if (typeof DeviceMotionEvent.requestPermission === 'function') {
        const res = await DeviceMotionEvent.requestPermission();
        if (res !== 'granted') {
          setPerms((p) => ({ ...p, motion: 'denied' }));
          throw new Error('Permiso de movimiento denegado en iPhone. Puedes reactivarlo en Ajustes de Safari.');
        }
      }
      localStorage.setItem('nexa-motion', 'true');
      setMotion(true);
      setPerms((p) => ({ ...p, motion: 'granted' }));
      window.dispatchEvent(new Event('nexa-sensors-updated'));
      hapticFeedback(25);
      setMessage('¡Acelerómetro activo! Agita tu teléfono en cualquier página para desbloquear ofertas.');
    } catch (error) {
      setMessage(error.message);
    }
  }

  function cycleComfortMode() {
    const next = comfortMode === 'auto' ? 'night' : comfortMode === 'night' ? 'light' : 'auto';
    setComfortMode(next);
    try {
      localStorage.setItem('nexa-comfort-theme', next);
      if (next === 'auto' && 'AmbientLightSensor' in window) {
        localStorage.setItem('nexa-ambient-sensor', 'true');
      } else {
        localStorage.setItem('nexa-ambient-sensor', 'false');
      }
    } catch {}
    window.dispatchEvent(new Event('nexa-sensors-updated'));
    hapticFeedback(20);
    setMessage(
      next === 'night'
        ? 'Modo Confort Nocturno activado manualmente.'
        : next === 'light'
          ? 'Tema Claro editorial activado.'
          : 'Modo Adaptativo activado según luz ambiental / sistema.'
    );
  }

  async function requestCameraPermissionAndScan() {
    setShowQrModal(true);
    refreshPermissionStates();
  }

  async function requestGpsPermission() {
    if (!window.isSecureContext || !navigator.geolocation) {
      setMessage('La geolocalización requiere HTTPS.');
      return;
    }
    setMessage('Solicitando permiso de ubicación GPS…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPerms((p) => ({ ...p, geolocation: 'granted' }));
        hapticFeedback(25);
        setMessage(
          `GPS autorizado (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}). Precisión: ${Math.round(pos.coords.accuracy)} m.`
        );
      },
      (err) => {
        if (err.code === 1) setPerms((p) => ({ ...p, geolocation: 'denied' }));
        setMessage('No se concedió permiso de ubicación. Actívalo en Ajustes → Privacidad / Safari.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleBiometricToggle() {
    if (!user) {
      setMessage('Inicia sesión primero para vincular Face ID / Huella.');
      return;
    }
    if (biometricLinked) {
      localStorage.removeItem(BIOMETRIC_STORAGE_KEY);
      setBiometricLinked(false);
      setMessage('Acceso con Face ID / Huella desvinculado de este dispositivo.');
      return;
    }
    try {
      setMessage('Solicitando verificación biométrica (Face ID / Touch ID / Huella)…');
      await enrollDeviceBiometric(user, fetchWithAuth);
      setBiometricLinked(true);
      hapticFeedback([25, 40, 25]);
      setMessage('¡Face ID / Huella vinculado! Ya puedes iniciar sesión con biometría desde Entrar.');
    } catch (err) {
      setMessage(err.message || 'No se pudo activar la biometría.');
    }
  }

  async function scanNfc() {
    if (!window.isSecureContext || !('NDEFReader' in window)) {
      setMessage(
        isIos
          ? 'Apple Safari no expone Web NFC al navegador; usa el botón "📷 Escanear QR con Cámara" o escribe el código de 8 letras de tu reloj.'
          : 'NFC no está disponible aquí. Usa el botón "📷 Escanear QR con Cámara" o escribe el código manualmente.'
      );
      return;
    }
    stopScan.current();
    const controller = new AbortController();
    const reader = new window.NDEFReader();
    let timeout;
    const stop = () => {
      controller.abort();
      clearTimeout(timeout);
      document.removeEventListener('visibilitychange', onHide);
      setScanningNfc(false);
    };
    function onHide() {
      if (document.hidden) stop();
    }
    stopScan.current = stop;
    setScanningNfc(true);
    setMessage('Acerca una etiqueta NFC de vinculación de Nexa.');
    reader.onreading = (event) => {
      for (const record of event.message.records) {
        if (!['text', 'url'].includes(record.recordType)) continue;
        try {
          const value = new TextDecoder(record.encoding || 'utf-8').decode(record.data);
          const token = pairingToken(value, window.location.origin);
          if (token) {
            setCode(token);
            setMessage('Código leído. Confirma la vinculación con tu cuenta.');
            stop();
            return;
          }
        } catch {
          /* Ignore unsupported encodings */
        }
      }
      setMessage('La etiqueta no contiene un código Nexa válido. Intenta otra o escribe el código.');
    };
    reader.onreadingerror = () => setMessage('No se pudo leer la etiqueta. Acércala otra vez.');
    document.addEventListener('visibilitychange', onHide);
    try {
      await reader.scan({ signal: controller.signal });
      if (controller.signal.aborted) return;
      timeout = setTimeout(() => {
        stop();
        setMessage('Lectura finalizada. Puedes intentarlo otra vez.');
      }, 30000);
    } catch (error) {
      stop();
      if (error.name !== 'AbortError') {
        setMessage('No se pudo activar NFC. Revisa el permiso o usa el escáner QR.');
      }
    }
  }

  async function pairToken(tokenValue) {
    const token = pairingToken(tokenValue, window.location.origin);
    if (!token) {
      setMessage('Introduce un código Nexa válido de 8 caracteres.');
      return;
    }
    stopScan.current();
    setPairing(true);
    try {
      const response = await fetchWithAuth('/api/devices/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      setCode('');
      localStorage.setItem('nexa-watch-token', token);
      setMessage('⌚ Dispositivo vinculado a tu cuenta Supabase.');
      hapticFeedback([25, 35, 25]);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setPairing(false);
    }
  }

  async function pair(event) {
    event.preventDefault();
    await pairToken(code);
  }

  return (
    <section className="mobile-feature" id="mobile-sensors-hub">
      <div className="sensors-hub-header">
        <div>
          <h3>Funciones del teléfono, sensores y permisos</h3>
          <p className="mobile-help" style={{ marginTop: 4 }}>
            Activa los permisos móviles para tener la misma experiencia de la app nativa en tu iPhone o Android.
          </p>
        </div>
        {!standalone && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() => window.dispatchEvent(new Event('nexa-open-pwa-install'))}
          >
            {isIos ? '📲 Instalar PWA en iPhone' : '📲 Instalar App'}
          </button>
        )}
      </div>

      {/* Panel de Estado de Permisos */}
      <div className="sensor-perms-grid">
        <div className="sensor-perm-card">
          <span className="sensor-perm-title">📷 Cámara (QR)</span>
          <span className={`sensor-perm-badge ${perms.camera}`}>{formatPermLabel(perms.camera)}</span>
        </div>
        <div className="sensor-perm-card">
          <span className="sensor-perm-title">📍 Ubicación GPS</span>
          <span className={`sensor-perm-badge ${perms.geolocation}`}>{formatPermLabel(perms.geolocation)}</span>
        </div>
        <div className="sensor-perm-card">
          <span className="sensor-perm-title">📳 Acelerómetro</span>
          <span className={`sensor-perm-badge ${perms.motion}`}>{formatPermLabel(perms.motion)}</span>
        </div>
        <div className="sensor-perm-card">
          <span className="sensor-perm-title">🔔 Alertas Push</span>
          <span className={`sensor-perm-badge ${perms.notifications}`}>{formatPermLabel(perms.notifications)}</span>
        </div>
      </div>

      <div className="mobile-actions">
        <button type="button" className="btn-secondary" aria-pressed={haptics} onClick={toggleHaptics}>
          {haptics ? 'Desactivar vibración' : 'Activar vibración'}
        </button>
        <button type="button" className="btn-secondary" aria-pressed={motion} onClick={toggleMotion}>
          {motion ? 'Desactivar movimiento' : 'Activar promociones al agitar'}
        </button>
        <button type="button" className="btn-secondary" onClick={requestCameraPermissionAndScan}>
          📷 Escanear QR con cámara
        </button>
        <button type="button" className="btn-secondary" onClick={requestGpsPermission}>
          📍 Autorizar GPS
        </button>
        <button type="button" className="btn-secondary" onClick={cycleComfortMode}>
          🌙 Luz / Confort: {comfortMode === 'night' ? 'Nocturno' : comfortMode === 'light' ? 'Claro' : 'Automático'}
        </button>
        {biometricSupported && (
          <button type="button" className="btn-secondary" aria-pressed={biometricLinked} onClick={handleBiometricToggle}>
            {biometricLinked ? '🔐 Face ID / Huella activo (Desvincular)' : '🔐 Activar Face ID / Huella'}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={() => window.dispatchEvent(new Event('nexa-show-promotions'))}>
          Ver promociones
        </button>
      </div>

      <h4>Vincular Smartwatch o dispositivo IoT</h4>
      <p>Escanea el código QR de tu reloj con la cámara, lee una etiqueta NFC o escribe el código de 8 letras. La vinculación se guardará en tu cuenta Supabase.</p>

      <div className="mobile-actions">
        <button type="button" className="btn-secondary" disabled={pairing} onClick={requestCameraPermissionAndScan}>
          📷 Escanear QR del reloj
        </button>
        <button type="button" className="btn-secondary" disabled={pairing} onClick={scanningNfc ? () => stopScan.current() : scanNfc}>
          {scanningNfc ? 'Cancelar lectura' : 'Leer etiqueta NFC'}
        </button>
      </div>

      <form onSubmit={pair}>
        <label htmlFor="pairing-code">Código o enlace de vinculación</label>
        <input
          id="pairing-code"
          className="auth-input"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          maxLength={2048}
          placeholder="Ej. AB3D7E2F"
          required
          autoComplete="off"
        />
        <button className="btn-secondary" disabled={pairing || !code}>
          {pairing ? 'Vinculando…' : 'Confirmar vinculación'}
        </button>
      </form>
      <p className="mobile-help">
        {isIos
          ? 'En iPhone: usa "Escanear QR con cámara" (Safari requiere permiso de cámara) o ingresa el código de 8 letras.'
          : 'NFC y cámara QR vinculan tu Smartwatch con Supabase. Para pagar usa Checkout / PayPal.'}
      </p>
      <p role="status">{message}</p>

      <QrScannerModal
        isOpen={showQrModal}
        onClose={() => {
          setShowQrModal(false);
          refreshPermissionStates();
        }}
        title="Escanear QR del Smartwatch"
        subtitle="Apunta al código QR que muestra tu reloj Nexa Wear."
        onScanSuccess={(rawValue) => {
          const parsed = pairingToken(rawValue, window.location.origin);
          if (parsed) {
            setCode(parsed);
            pairToken(parsed);
          } else {
            setCode(rawValue);
            setMessage('Código leído. Verifica si es un token válido de 8 letras o un enlace Nexa.');
          }
        }}
      />
    </section>
  );
}
