'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { hapticFeedback } from '@/lib/mobile';
import InteractiveMap from './InteractiveMap';
import DeliveryPublisher from './DeliveryPublisher';

function notifyLocalPwa(title, body, orderId) {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') return;
  navigator.serviceWorker.getRegistration().then((reg) => {
    reg?.active?.postMessage({
      type: 'SHOW_LOCAL_NOTIFICATION',
      title,
      body,
      url: `/tracking/${orderId}`,
      tag: `nexa-order-${orderId}`,
    });
  }).catch(() => {});
}

export default function OrderTracking({ orderId }) {
  const { user, fetchWithAuth } = useAuth();
  const { showToast } = useToast();
  const [snapshot, setSnapshot] = useState(null);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);

  // Simulador interactivo de avance (paridad con OrderTrackingDialog.kt de Android)
  const [simStep, setSimStep] = useState(0); // 0 = inicio, 1 = avenida, 2 = cerca, 3 = entregado

  const fetchTracking = useCallback(async (manual = false) => {
    if (!user) return;
    if (manual) setRefreshing(true);
    setNow(Date.now());
    try {
      const response = await fetchWithAuth(`/api/orders/${orderId}/tracking`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      const data = await response.json();
      if (!response.ok) {
        if ([401, 403, 404].includes(response.status)) setSnapshot(null);
        throw new Error(data.error || 'No se pudo consultar el pedido.');
      }
      setSnapshot({ ...data, userId: user.id_usuario });
      setError('');
      if (manual) {
        hapticFeedback(20);
        showToast('Ubicación actualizada desde Supabase', 'success');
      }
    } catch (err) {
      const msg =
        err instanceof TypeError || err.name === 'TimeoutError'
          ? 'Sin conexión. Intentando reconectar…'
          : err.message || 'No se pudo consultar el pedido.';
      setError(msg);
    } finally {
      if (manual) setRefreshing(false);
    }
  }, [orderId, user, fetchWithAuth, showToast]);

  useEffect(() => {
    if (!user) return;
    const initTimer = setTimeout(() => {
      fetchTracking(false);
    }, 0);
    const pollTimer = setInterval(() => {
      if (!document.hidden) fetchTracking(false);
    }, 10000);
    const onReconnect = () => {
      if (!document.hidden) fetchTracking(false);
    };
    window.addEventListener('online', onReconnect);
    document.addEventListener('visibilitychange', onReconnect);
    return () => {
      clearTimeout(initTimer);
      clearInterval(pollTimer);
      window.removeEventListener('online', onReconnect);
      document.removeEventListener('visibilitychange', onReconnect);
    };
  }, [user, fetchTracking]);

  if (!user) {
    return (
      <div className="container section-padding tracking-page" style={{ textAlign: 'center' }}>
        <h1 style={{ fontFamily: 'var(--font-serif)', marginBottom: '12px' }}>Seguimiento de Entrega</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '20px' }}>
          Inicia sesión con tu cuenta para consultar la ubicación y el estado de tu pedido.
        </p>
        <Link href="/auth/login" className="btn-primary">
          INICIAR SESIÓN
        </Link>
      </div>
    );
  }

  const current =
    snapshot?.userId === user.id_usuario && String(snapshot?.order?.id_pedido) === String(orderId)
      ? snapshot
      : null;

  const dbStatus = current?.order?.estado_pedido || 'En Proceso';
  const isDelivered = dbStatus.toLowerCase() === 'entregado' || simStep >= 3;
  const effectiveStatus = isDelivered ? 'Entregado' : simStep > 0 ? 'Enviado' : dbStatus;

  const progressByStep = isDelivered ? 1 : simStep === 2 ? 0.76 : simStep === 1 ? 0.42 : 0.12;
  const etaText = isDelivered
    ? '🎉 Tu paquete ha sido entregado en destino.'
    : simStep === 2
      ? '⏱️ Tiempo estimado: 3 - 5 minutos'
      : simStep === 1
        ? '⏱️ Tiempo estimado: 7 - 9 minutos'
        : '⏱️ Tiempo estimado: 10 - 15 minutos';

  const handleSimulateAdvance = () => {
    const nextStep = simStep >= 3 ? 0 : simStep + 1;
    setSimStep(nextStep);
    setNow(Date.now());
    hapticFeedback([25, 35, 25]);

    if (nextStep === 1) {
      showToast('🛵 El repartidor avanza por la avenida principal (7 - 9 min)', 'success');
    } else if (nextStep === 2) {
      showToast('📍 ¡Repartidor cerca de tu domicilio! (3 - 5 min)', 'success');
      notifyLocalPwa(
        `Pedido #${orderId} muy cerca`,
        'Tu repartidor Nexa está a menos de 4 minutos de tu domicilio.',
        orderId
      );
    } else if (nextStep === 3) {
      showToast(`🎉 ¡Pedido #${orderId} entregado con éxito!`, 'success');
      notifyLocalPwa(
        `Pedido #${orderId} Entregado`,
        '¡Tu paquete ha sido entregado con éxito por Carlos Mendoza!',
        orderId
      );
    } else {
      showToast('Simulación reiniciada al punto de salida', 'info');
    }
  };

  const stages = [
    { icon: '✅', title: '1. Pedido confirmado', badge: 'Completado', done: true },
    { icon: '✅', title: '2. Empaquetado en taller Nexa', badge: 'Completado', done: true },
    {
      icon: isDelivered ? '✅' : '🛵',
      title: '3. En camino con repartidor',
      badge: isDelivered ? 'Completado' : 'En progreso',
      done: isDelivered,
      active: !isDelivered,
    },
    {
      icon: isDelivered ? '✅' : '⚪',
      title: '4. Entrega en domicilio',
      badge: isDelivered ? 'Entregado con éxito' : 'Pendiente',
      done: isDelivered,
    },
  ];

  return (
    <div className="container section-padding tracking-page">
      <div className="tracking-top-bar">
        <div>
          <Link href="/profile" className="tracking-back-link">
            ← Volver a mis pedidos
          </Link>
          <h1 className="tracking-main-title">Seguimiento de Entrega</h1>
          <p className="tracking-order-sub">
            Pedido #{orderId} · <strong>{effectiveStatus}</strong>
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary"
          disabled={refreshing}
          onClick={() => fetchTracking(true)}
        >
          {refreshing ? 'Actualizando…' : '🔄 Actualizar ubicación'}
        </button>
      </div>

      <InteractiveMap
        location={current?.location}
        checkedAt={current?.checkedAt || now}
        error={error}
        now={now}
        progress={progressByStep}
        isDelivered={isDelivered}
        isSimulated={simStep > 0}
      />

      {/* Tarjeta de Repartidor y ETA (paridad con Android) */}
      <section className="tracking-card tracking-courier-card">
        <div className="tracking-courier-row">
          <div className="tracking-courier-avatar">🛵</div>
          <div className="tracking-courier-info">
            <span className="tracking-eyebrow">REPARTIDOR ASIGNADO</span>
            <strong>Carlos Mendoza · Nexa Express</strong>
            <p className="tracking-eta-text">{etaText}</p>
          </div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => window.dispatchEvent(new Event('nexa-open-support-chat'))}
          >
            🎧 Ayuda
          </button>
        </div>
      </section>

      {/* Línea de tiempo de 4 etapas (paridad con dialog_order_tracking.xml) */}
      <section className="tracking-card">
        <h3 className="tracking-section-heading">Estado del Envío</h3>
        <ul className="tracking-timeline">
          {stages.map((st) => (
            <li key={st.title} className={`tracking-stage ${st.done ? 'done' : st.active ? 'active' : ''}`}>
              <span className="tracking-stage-icon">{st.icon}</span>
              <span className="tracking-stage-title">{st.title}</span>
              <span className={`tracking-stage-badge ${st.done ? 'done' : st.active ? 'active' : ''}`}>
                {st.badge}
              </span>
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="tracking-simulate-btn"
          onClick={handleSimulateAdvance}
          id="btn-simulate-delivery"
        >
          {isDelivered
            ? '🔄 Reiniciar Simulación de Reparto'
            : '🛵 Simular Avance del Repartidor en Vivo'}
        </button>
      </section>

      {/* Publicador GPS real y acceso rápido al Panel de Repartidor */}
      {(user.id_rol === 1 || user.id_rol === 3) && (
        <section className="tracking-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <span className="tracking-eyebrow">CONTROL DE REPARTO SUPABASE</span>
            <strong>Gestionar estado y mover este envío en vivo</strong>
          </div>
          <Link href="/repartidor" className="btn-primary">
            🛵 ABRIR PANEL REPARTIDOR
          </Link>
        </section>
      )}
      {(user.id_rol === 1 || user.id_rol === 3) && current?.order?.estado_pedido === 'Enviado' && (
        <DeliveryPublisher key={orderId} orderId={orderId} />
      )}
    </div>
  );
}
