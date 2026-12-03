'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { ORDER_STATUSES, hapticFeedback } from '@/lib/mobile';
import InteractiveMap from '@/components/InteractiveMap';

const ROUTE_START = { lat: 19.432608, lng: -99.133209 };
const ROUTE_DEST = { lat: 19.427025, lng: -99.167665 };
const STEP_DELTA = 0.0022;

export default function RepartidorPage() {
  const { user, fetchWithAuth } = useAuth();
  const { showToast } = useToast();

  const [orders, setOrders] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [trackingTableReady, setTrackingTableReady] = useState(true);
  const [gpsSharing, setGpsSharing] = useState(false);
  const [lastUpdatedMs, setLastUpdatedMs] = useState(0);
  const watchIdRef = useRef(null);

  const isAuthorized = Boolean(user && (user.id_rol === 1 || user.id_rol === 3));

  const fetchOrders = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetchWithAuth('/api/courier/orders', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(data.pedidos || []);
        setTrackingTableReady(data.trackingTableReady !== false);
        setSelectedId((prev) => prev || data.pedidos?.[0]?.id_pedido || null);
      } else {
        showToast(data.error || 'No se pudieron cargar los pedidos de Supabase.', 'error');
      }
    } catch {
      showToast('Error de red al consultar Supabase.', 'error');
    } finally {
      setLoading(false);
      setLastUpdatedMs(new Date().getTime());
    }
  }, [isAuthorized, fetchWithAuth, showToast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 0);
    return () => {
      clearTimeout(timer);
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [fetchOrders]);

  const selectedOrder = orders.find((o) => o.id_pedido === selectedId) || orders[0] || null;

  const updateOrderInSupabase = async (payload, successMsg) => {
    if (!selectedOrder) return;
    setSaving(true);
    try {
      const res = await fetchWithAuth('/api/courier/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_pedido: selectedOrder.id_pedido, ...payload }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'No se pudo actualizar en Supabase.');
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id_pedido === selectedOrder.id_pedido
            ? {
                ...o,
                estado_pedido: data.pedido?.estado_pedido || payload.estado_pedido || o.estado_pedido,
                tracking: data.tracking || (payload.latitude !== undefined ? {
                  id_pedido: selectedOrder.id_pedido,
                  latitude: payload.latitude,
                  longitude: payload.longitude,
                  accuracy: payload.accuracy || 15,
                  updated_at: new Date().toISOString(),
                } : o.tracking),
              }
            : o
        )
      );
      setLastUpdatedMs(new Date().getTime());
      hapticFeedback([20, 30, 20]);

      if (data.trackingWarning) {
        setTrackingTableReady(false);
        showToast(data.trackingWarning, 'info');
      } else if (successMsg) {
        showToast(successMsg, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = (newStatus) => {
    const extra =
      newStatus === 'Enviado' && !selectedOrder?.tracking
        ? { latitude: ROUTE_START.lat, longitude: ROUTE_START.lng, accuracy: 15 }
        : newStatus === 'Entregado'
          ? { latitude: ROUTE_DEST.lat, longitude: ROUTE_DEST.lng, accuracy: 10 }
          : {};
    updateOrderInSupabase({ estado_pedido: newStatus, ...extra }, `Pedido #${selectedOrder.id_pedido} actualizado a "${newStatus}" en Supabase.`);
  };

  const handleMoveStep = (dLat, dLng, label) => {
    if (!selectedOrder) return;
    const baseLat = selectedOrder.tracking?.latitude ?? ROUTE_START.lat;
    const baseLng = selectedOrder.tracking?.longitude ?? ROUTE_START.lng;
    const nextLat = Number((baseLat + dLat).toFixed(6));
    const nextLng = Number((baseLng + dLng).toFixed(6));
    updateOrderInSupabase(
      {
        estado_pedido: selectedOrder.estado_pedido === 'Entregado' ? 'Entregado' : 'Enviado',
        latitude: nextLat,
        longitude: nextLng,
        accuracy: 12,
      },
      `🛵 Repartidor movido (${label}) y guardado en Supabase.`
    );
  };

  const handleAdvanceTowardsClient = () => {
    if (!selectedOrder) return;
    const curLat = selectedOrder.tracking?.latitude ?? ROUTE_START.lat;
    const curLng = selectedOrder.tracking?.longitude ?? ROUTE_START.lng;
    const nextLat = Number((curLat + (ROUTE_DEST.lat - curLat) * 0.35).toFixed(6));
    const nextLng = Number((curLng + (ROUTE_DEST.lng - curLng) * 0.35).toFixed(6));
    updateOrderInSupabase(
      {
        estado_pedido: 'Enviado',
        latitude: nextLat,
        longitude: nextLng,
        accuracy: 12,
      },
      '🛵 Avance guardado en Supabase (visible para el cliente).'
    );
  };

  const toggleRealGps = () => {
    if (gpsSharing) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setGpsSharing(false);
      showToast('GPS en vivo detenido.', 'info');
      return;
    }

    if (!window.isSecureContext || !navigator.geolocation) {
      showToast('El GPS real requiere HTTPS y navegador móvil.', 'error');
      return;
    }

    setGpsSharing(true);
    showToast('📍 Compartiendo ubicación GPS real del teléfono hacia Supabase…', 'success');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        updateOrderInSupabase(
          {
            estado_pedido: 'Enviado',
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: Math.round(pos.coords.accuracy || 15),
          },
          null
        );
      },
      (err) => {
        setGpsSharing(false);
        showToast(err.code === 1 ? 'Permiso de GPS denegado.' : 'No se pudo leer el GPS.', 'error');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  };

  if (!user) {
    return (
      <div className="container section-padding" style={{ textAlign: 'center', maxWidth: 520 }}>
        <span className="tracking-eyebrow">PERFIL REPARTIDOR NEXA</span>
        <h1 style={{ fontFamily: 'var(--font-serif)', margin: '8px 0 12px' }}>Acceso de Repartidor</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
          Inicia sesión con tu cuenta de <strong>Repartidor</strong> o <strong>Administrador</strong> de Supabase para gestionar estados y mover entregas en vivo.
        </p>
        <Link href="/auth/login" className="btn-primary">
          INICIAR SESIÓN
        </Link>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="container section-padding" style={{ textAlign: 'center', maxWidth: 540 }}>
        <span className="tracking-eyebrow">ACCESO RESTRINGIDO</span>
        <h1 style={{ fontFamily: 'var(--font-serif)', margin: '8px 0 12px' }}>Solo Repartidores y Administradores</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 20 }}>
          Tu cuenta actual tiene rol de Cliente. Inicia sesión con la cuenta de Repartidor (`repartidor@nexa.com`) o Administrador para controlar envíos.
        </p>
        <Link href="/profile" className="btn-primary">
          IR A MI PERFIL
        </Link>
      </div>
    );
  }

  const computeProgress = (order) => {
    if (!order) return 0;
    if (order.estado_pedido === 'Entregado') return 1;
    if (!order.tracking) return 0.1;
    const dLat = ROUTE_DEST.lat - ROUTE_START.lat || 0.0001;
    const dLng = ROUTE_DEST.lng - ROUTE_START.lng || 0.0001;
    const p = ((order.tracking.latitude - ROUTE_START.lat) / dLat + (order.tracking.longitude - ROUTE_START.lng) / dLng) / 2;
    return Math.min(1, Math.max(0.08, p));
  };

  return (
    <div className="container section-padding courier-page" id="courier-dashboard">
      <div className="tracking-top-bar">
        <div>
          <span className="tracking-eyebrow">PERFIL REPARTIDOR · SUPABASE LIVE</span>
          <h1 className="tracking-main-title">Panel de Repartidor 🛵</h1>
          <p className="tracking-order-sub">
            Conectado como <strong>{user.nombre}</strong> ({user.id_rol === 3 ? 'Repartidor' : 'Administrador'})
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={fetchOrders} disabled={loading}>
          🔄 Recargar pedidos
        </button>
      </div>

      {!trackingTableReady && (
        <div className="tracking-error-note">
          ⚠️ La tabla <code>order_tracking</code> aún no existe en tu Supabase. Los cambios de <strong>estado del pedido</strong> sí se guardan en <code>pedidos</code>; ejecuta <code>migracion_supabase_nexa_completa.sql</code> en el SQL Editor de Supabase para guardar también las coordenadas GPS.
        </div>
      )}

      {loading ? (
        <div className="tracking-card">Cargando pedidos desde Supabase…</div>
      ) : orders.length === 0 ? (
        <div className="tracking-card" style={{ textAlign: 'center', padding: 36 }}>
          <h3 style={{ fontFamily: 'var(--font-serif)', marginBottom: 8 }}>No hay pedidos registrados en Supabase</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
            Realiza un pedido desde la tienda para gestionarlo aquí en tiempo real.
          </p>
          <Link href="/shop" className="btn-primary">
            IR A LA TIENDA
          </Link>
        </div>
      ) : (
        <div className="courier-grid">
          {/* Lista de pedidos desde Supabase */}
          <aside className="courier-orders-list">
            <h3 className="tracking-section-heading" style={{ marginBottom: 12 }}>
              Pedidos en Supabase ({orders.length})
            </h3>
            {orders.map((ord) => {
              const active = selectedOrder?.id_pedido === ord.id_pedido;
              return (
                <button
                  key={ord.id_pedido}
                  type="button"
                  className={`courier-order-item ${active ? 'active' : ''}`}
                  onClick={() => setSelectedId(ord.id_pedido)}
                >
                  <div className="courier-order-row">
                    <strong>Pedido #{ord.id_pedido}</strong>
                    <span className={`courier-status-pill ${ord.estado_pedido?.toLowerCase().replace(/\s+/g, '-')}`}>
                      {ord.estado_pedido}
                    </span>
                  </div>
                  <p className="courier-order-client">
                    👤 {ord.usuarios?.nombre || 'Cliente'} · ${Number(ord.total || 0).toFixed(2)}
                  </p>
                  {ord.direcciones_envio?.calle_numero && (
                    <p className="courier-order-addr">
                      📍 {ord.direcciones_envio.calle_numero}, {ord.direcciones_envio.ciudad}
                    </p>
                  )}
                </button>
              );
            })}
          </aside>

          {/* Panel de control del pedido seleccionado */}
          {selectedOrder && (
            <div className="courier-control-panel">
              <section className="tracking-card">
                <div className="tracking-map-header">
                  <div>
                    <span className="tracking-eyebrow">CONTROL EN VIVO · PEDIDO #{selectedOrder.id_pedido}</span>
                    <h3>Cambiar Estado del Pedido</h3>
                  </div>
                  <Link href={`/tracking/${selectedOrder.id_pedido}`} className="order-track-btn">
                    👁️ Ver vista del cliente
                  </Link>
                </div>

                <div className="courier-status-grid">
                  {ORDER_STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={saving}
                      className={`courier-status-btn ${selectedOrder.estado_pedido === st ? 'active' : ''}`}
                      onClick={() => handleStatusChange(st)}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </section>

              <section className="tracking-card">
                <span className="tracking-eyebrow">MOVIMIENTO DEL REPARTIDOR (SUPABASE)</span>
                <h3 className="tracking-section-heading" style={{ marginBottom: 12 }}>
                  Mover Ubicación GPS en Tiempo Real
                </h3>

                <div className="courier-move-actions">
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={saving}
                    onClick={handleAdvanceTowardsClient}
                  >
                    🛵 Avanzar hacia el cliente (+35%)
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={toggleRealGps}
                  >
                    {gpsSharing ? '⏹️ Detener mi GPS real' : '📍 Usar mi GPS real del teléfono'}
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    disabled={saving}
                    onClick={() => handleStatusChange('Entregado')}
                  >
                    ✅ Marcar Entregado
                  </button>
                </div>

                <div className="courier-dpad" aria-label="Mover repartidor en el mapa">
                  <button type="button" disabled={saving} onClick={() => handleMoveStep(STEP_DELTA, 0, 'Norte')}>⬆️ Norte</button>
                  <div className="courier-dpad-mid">
                    <button type="button" disabled={saving} onClick={() => handleMoveStep(0, -STEP_DELTA, 'Oeste')}>⬅️ Oeste</button>
                    <button type="button" disabled={saving} onClick={() => handleMoveStep(0, STEP_DELTA, 'Este')}>➡️ Este</button>
                  </div>
                  <button type="button" disabled={saving} onClick={() => handleMoveStep(-STEP_DELTA, 0, 'Sur')}>⬇️ Sur</button>
                </div>
              </section>

              <InteractiveMap
                title={`Vista en Vivo · Pedido #${selectedOrder.id_pedido}`}
                location={selectedOrder.tracking}
                checkedAt={lastUpdatedMs}
                now={lastUpdatedMs}
                progress={computeProgress(selectedOrder)}
                isDelivered={selectedOrder.estado_pedido === 'Entregado'}
                isSimulated={false}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
