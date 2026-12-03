'use client';

import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { hapticFeedback } from '@/lib/mobile';

export default function QrScannerModal({ isOpen, onClose, onScanSuccess, title = 'Escanear Código QR', subtitle = 'Apunta la cámara al código QR del producto o del Smartwatch Nexa.' }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const handledRef = useRef(false);

  const [status, setStatus] = useState('starting'); // starting | active | denied | unsupported | error
  const [errorMsg, setErrorMsg] = useState('');
  const [facingMode, setFacingMode] = useState('environment');
  const [manualValue, setManualValue] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    handledRef.current = false;
    let cancelled = false;

    const stopStream = () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };

    const emitResult = (value) => {
      if (handledRef.current || !value) return;
      handledRef.current = true;
      hapticFeedback([25, 30, 25]);
      stopStream();
      onScanSuccess?.(String(value).trim());
      onClose?.();
    };

    const startCamera = async () => {
      setStatus('starting');
      setErrorMsg('');

      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus('unsupported');
        setErrorMsg('La cámara requiere conexión HTTPS segura y un navegador móvil compatible (Safari en iOS / Chrome en Android).');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          video.setAttribute('playsinline', 'true'); // Obligatorio para iPhone Safari
          await video.play();
        }

        setStatus('active');

        const nativeDetector =
          typeof window !== 'undefined' && 'BarcodeDetector' in window
            ? new window.BarcodeDetector({ formats: ['qr_code', 'ean_13', 'code_128', 'ean_8'] })
            : null;

        let lastScanAt = 0;

        const scanFrame = async (ts) => {
          if (cancelled || handledRef.current) return;
          const v = videoRef.current;
          const canvas = canvasRef.current;

          if (v && canvas && v.readyState >= 2 && ts - lastScanAt > 180) {
            lastScanAt = ts;
            try {
              if (nativeDetector) {
                const codes = await nativeDetector.detect(v);
                if (codes && codes.length > 0 && codes[0].rawValue) {
                  emitResult(codes[0].rawValue);
                  return;
                }
              }

              const width = v.videoWidth || 640;
              const height = v.videoHeight || 480;
              if (width > 0 && height > 0) {
                const scale = Math.min(1, 560 / Math.max(width, height));
                canvas.width = Math.floor(width * scale);
                canvas.height = Math.floor(height * scale);
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
                  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                  const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: 'dontInvert',
                  });
                  if (decoded && decoded.data) {
                    emitResult(decoded.data);
                    return;
                  }
                }
              }
            } catch {
              // Ignorar frames transitorios
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (cancelled) return;
        if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
          setStatus('denied');
          setErrorMsg('Permiso de cámara denegado. En iPhone: ve a Ajustes → Safari → Cámara o toca el ícono "aA" en la barra de dirección para permitirla.');
        } else {
          setStatus('error');
          setErrorMsg('No se pudo iniciar la cámara en este dispositivo. Puedes escribir o pegar el código manualmente.');
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [isOpen, facingMode, onClose, onScanSuccess]);

  const handlePhotoFallback = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bitmap, 0, 0);
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const decoded = jsQR(imgData.data, imgData.width, imgData.height);
      if (decoded?.data) {
        hapticFeedback(25);
        onScanSuccess?.(decoded.data.trim());
        onClose?.();
      } else {
        setErrorMsg('No se detectó un código QR claro en la foto. Intenta acercar más la cámara o escribe el código.');
      }
    } catch {
      setErrorMsg('No se pudo procesar la imagen seleccionada.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="qr-modal-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={title}>
      <div className="qr-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="qr-modal-header">
          <div>
            <span className="qr-modal-tag">CÁMARA EN VIVO · QR & BARRAS</span>
            <h3>{title}</h3>
          </div>
          <button type="button" className="qr-modal-close" onClick={onClose} aria-label="Cerrar escáner">
            ✕
          </button>
        </div>

        <p className="qr-modal-sub">{subtitle}</p>

        <div className="qr-viewport">
          <video ref={videoRef} playsInline muted autoPlay className="qr-video" />
          <canvas ref={canvasRef} style={{ display: 'none' }} />
          {status === 'active' && (
            <div className="qr-reticle" aria-hidden="true">
              <span className="qr-corner tl" />
              <span className="qr-corner tr" />
              <span className="qr-corner bl" />
              <span className="qr-corner br" />
            </div>
          )}
          {status === 'starting' && (
            <div className="qr-status-overlay">
              <div className="watch-pairing-spinner" />
              <p>Solicitando permiso de cámara…</p>
            </div>
          )}
          {(status === 'denied' || status === 'unsupported' || status === 'error') && (
            <div className="qr-status-overlay error">
              <p>{errorMsg}</p>
            </div>
          )}
        </div>

        <div className="qr-toolbar">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          >
            🔄 Cambiar cámara
          </button>
          <label className="btn-secondary qr-photo-btn">
            📷 Leer desde foto
            <input type="file" accept="image/*" capture="environment" onChange={handlePhotoFallback} style={{ display: 'none' }} />
          </label>
        </div>

        <form
          className="qr-manual-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualValue.trim()) return;
            onScanSuccess?.(manualValue.trim());
            setManualValue('');
            onClose?.();
          }}
        >
          <input
            type="text"
            className="auth-input"
            placeholder="O escribe el código manualmente (ej. AB3D7E2F o PRODUCT-1)"
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            style={{ marginBottom: 0 }}
          />
          <button type="submit" className="btn-primary">
            USAR
          </button>
        </form>
      </div>
    </div>
  );
}
