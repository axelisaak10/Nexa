'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import PinPad from '@/components/PinPad';
import LocationAddress from '@/components/LocationAddress';
import PushPreferences from '@/components/PushPreferences';
import MobileDeviceSettings from '@/components/MobileDeviceSettings';

export default function ProfilePage() {
  const { user, fetchWithAuth, logout } = useAuth();
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('cuenta'); // cuenta | pedidos | sensores
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinError, setPinError] = useState('');

  const [profileForm, setProfileForm] = useState({
    nombre: user?.nombre || '',
    email: user?.email || '',
    calle_numero: '',
    colonia: '',
    ciudad: '',
    codigo_postal: '',
    telefono_contacto: '',
  });

  const fetchUserOrders = useCallback(async (userId) => {
    setLoadingOrders(true);
    try {
      const res = await fetchWithAuth(`/api/orders?userId=${userId}`);
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || data.pedidos || []);
      }
    } catch (e) {
      console.error('Error loading user orders:', e);
    }
    setLoadingOrders(false);
  }, [fetchWithAuth]);

  const fetchUserAddress = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/api/address');
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.direccion) {
          const d = data.direccion;
          setProfileForm((prev) => ({
            ...prev,
            calle_numero: d.calle_numero || '',
            colonia: d.colonia || '',
            ciudad: d.ciudad || '',
            codigo_postal: d.codigo_postal || '',
            telefono_contacto: d.telefono_contacto || '',
          }));
        }
      }
    } catch (e) {
      console.error('Error loading user address:', e);
    }
  }, [fetchWithAuth]);

  useEffect(() => {
    if (user) {
      Promise.resolve().then(() => {
        setProfileForm((prev) => ({
          ...prev,
          nombre: user.nombre || '',
          email: user.email || '',
        }));
        fetchUserOrders(user.id_usuario);
        fetchUserAddress();
      });
    }
  }, [user, fetchUserOrders, fetchUserAddress]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    try {
      const resProfile = await fetchWithAuth('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: profileForm.nombre, email: profileForm.email }),
      });

      const resAddr = await fetchWithAuth('/api/address', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calle_numero: profileForm.calle_numero,
          colonia: profileForm.colonia,
          ciudad: profileForm.ciudad,
          codigo_postal: profileForm.codigo_postal,
          telefono_contacto: profileForm.telefono_contacto,
        }),
      });

      const dataProf = await resProfile.json();
      const dataAddr = await resAddr.json();

      if (dataProf.success || dataAddr.success) {
        showToast('Información de perfil y dirección actualizada.', 'success');
        setIsEditing(false);
      } else {
        showToast('Ocurrió un error al guardar los cambios.', 'error');
      }
    } catch {
      showToast('Error de red al actualizar perfil.', 'error');
    }
  };

  const handlePinSave = async (newPin) => {
    setPinLoading(true);
    setPinError('');
    try {
      const res = await fetchWithAuth('/api/auth/pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_usuario: user.id_usuario, pin: newPin }),
      });
      const data = await res.json();
      if (data.success) {
        showToast('Nuevo PIN de 4 dígitos configurado.', 'success');
        setShowPinModal(false);
      } else {
        setPinError(data.error || 'Error al guardar el PIN.');
      }
    } catch {
      setPinError('Error de conexión.');
    }
    setPinLoading(false);
  };

  if (!user) {
    return (
      <div className="container section-padding text-center" style={{ maxWidth: 480 }}>
        <span className="tracking-eyebrow">MI CUENTA NEXA</span>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', margin: '8px 0 12px' }}>Acceso Requerido</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
          Inicia sesión para consultar tus datos, historial de pedidos, soporte en vivo y sensores móviles.
        </p>
        <Link href="/auth/login" className="btn-primary">
          INICIAR SESIÓN
        </Link>
      </div>
    );
  }

  const isAdmin = user.id_rol === 1;
  const isCourier = user.id_rol === 3;
  const roleLabel = isAdmin ? 'Administrador' : isCourier ? 'Repartidor' : 'Cliente';
  const initial = (profileForm.nombre || user.nombre || 'U').trim().charAt(0).toUpperCase();
  const fullAddress = [profileForm.calle_numero, profileForm.colonia, profileForm.ciudad, profileForm.codigo_postal]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="container section-padding profile-shell" id="profile-page">
      {/* Cabecera Minimalista de Perfil */}
      <section className="profile-hero-card">
        <div className="profile-hero-identity">
          <div className="profile-hero-avatar">{initial}</div>
          <div>
            <div className="profile-hero-name-row">
              <h1>{profileForm.nombre || user.nombre}</h1>
              <span className={`profile-role-pill ${isAdmin ? 'admin' : isCourier ? 'courier' : 'client'}`}>
                {roleLabel}
              </span>
            </div>
            <p className="profile-hero-email">{profileForm.email || user.email} · ID #{user.id_usuario}</p>
          </div>
        </div>

        <div className="profile-hero-actions">
          <button type="button" onClick={() => setShowPinModal(true)} className="btn-secondary">
            Configurar PIN
          </button>
          {(isAdmin || isCourier) && (
            <Link href="/repartidor" className="btn-secondary">
              Panel Repartidor
            </Link>
          )}
          {isAdmin && (
            <Link href="/dashboard" className="btn-primary" style={{ padding: '10px 16px', fontSize: '0.72rem' }}>
              Panel Admin
            </Link>
          )}
          {(isAdmin || user.id_rol === 2) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => window.dispatchEvent(new Event('nexa-open-support-chat'))}
            >
              Mesa de Ayuda
            </button>
          )}
          <button type="button" className="btn-secondary" style={{ color: '#B71C1C', borderColor: '#F2D2CE' }} onClick={logout}>
            Salir
          </button>
        </div>
      </section>

      {/* Pestañas Ordenadas */}
      <nav className="profile-tabs" aria-label="Secciones de perfil">
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'cuenta' ? 'active' : ''}`}
          onClick={() => setActiveTab('cuenta')}
        >
          Datos y Dirección
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'pedidos' ? 'active' : ''}`}
          onClick={() => setActiveTab('pedidos')}
        >
          Mis Pedidos ({orders.length})
        </button>
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'sensores' ? 'active' : ''}`}
          onClick={() => setActiveTab('sensores')}
        >
          Sensores y Alertas
        </button>
      </nav>

      {/* TAB 1: Datos Personales y Dirección */}
      {activeTab === 'cuenta' && (
        <section className="profile-panel-card">
          <div className="profile-panel-header">
            <div>
              <span className="tracking-eyebrow">INFORMACIÓN DE CUENTA</span>
              <h2>Datos Personales y Envío</h2>
            </div>
            {!isEditing && (
              <button type="button" onClick={() => setIsEditing(true)} className="btn-secondary">
                Editar datos
              </button>
            )}
          </div>

          {isEditing ? (
            <form onSubmit={handleProfileSubmit} className="profile-edit-form">
              <LocationAddress
                onApply={(address) =>
                  setProfileForm((prev) => ({
                    ...prev,
                    ...Object.fromEntries(Object.entries(address).filter(([, value]) => value)),
                  }))
                }
              />
              <div className="profile-form-grid">
                <div>
                  <label className="auth-label">Nombre Completo</label>
                  <input
                    type="text"
                    className="auth-input"
                    value={profileForm.nombre}
                    onChange={(e) => setProfileForm({ ...profileForm, nombre: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="auth-label">Correo Electrónico</label>
                  <input
                    type="email"
                    className="auth-input"
                    value={profileForm.email}
                    onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="auth-label">Calle y Número</label>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="Av. Principal #123"
                    value={profileForm.calle_numero}
                    onChange={(e) => setProfileForm({ ...profileForm, calle_numero: e.target.value })}
                  />
                </div>
                <div>
                  <label className="auth-label">Colonia</label>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="Col. Centro"
                    value={profileForm.colonia}
                    onChange={(e) => setProfileForm({ ...profileForm, colonia: e.target.value })}
                  />
                </div>
                <div>
                  <label className="auth-label">Ciudad / Estado</label>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="CDMX"
                    value={profileForm.ciudad}
                    onChange={(e) => setProfileForm({ ...profileForm, ciudad: e.target.value })}
                  />
                </div>
                <div>
                  <label className="auth-label">Código Postal</label>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="01000"
                    value={profileForm.codigo_postal}
                    onChange={(e) => setProfileForm({ ...profileForm, codigo_postal: e.target.value })}
                  />
                </div>
                <div>
                  <label className="auth-label">Teléfono de Contacto</label>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="5512345678"
                    value={profileForm.telefono_contacto}
                    onChange={(e) => setProfileForm({ ...profileForm, telefono_contacto: e.target.value })}
                  />
                </div>
              </div>

              <div className="profile-form-actions">
                <button type="submit" className="btn-primary">
                  GUARDAR CAMBIOS
                </button>
                <button type="button" onClick={() => setIsEditing(false)} className="btn-secondary">
                  Cancelar
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-info-grid">
              <div className="profile-info-item">
                <span>Nombre</span>
                <strong>{profileForm.nombre}</strong>
              </div>
              <div className="profile-info-item">
                <span>Correo electrónico</span>
                <strong>{profileForm.email}</strong>
              </div>
              <div className="profile-info-item">
                <span>Dirección predeterminada</span>
                <strong>{fullAddress || 'Sin dirección guardada aún'}</strong>
              </div>
              <div className="profile-info-item">
                <span>Teléfono</span>
                <strong>{profileForm.telefono_contacto || 'No registrado'}</strong>
              </div>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: Historial de Pedidos */}
      {activeTab === 'pedidos' && (
        <section className="profile-panel-card">
          <div className="profile-panel-header">
            <div>
              <span className="tracking-eyebrow">HISTORIAL EN SUPABASE</span>
              <h2>Mis Pedidos ({orders.length})</h2>
            </div>
            <Link href="/shop" className="btn-secondary">
              Explorar tienda
            </Link>
          </div>

          {loadingOrders ? (
            <p className="mobile-help">Cargando tus pedidos…</p>
          ) : orders.length === 0 ? (
            <div className="profile-empty-box">
              <p>Aún no has realizado pedidos en Nexa.</p>
              <Link href="/shop" className="btn-primary">
                EXPLORAR CATÁLOGO
              </Link>
            </div>
          ) : (
            <div className="profile-orders-stack">
              {orders.map((pedido) => (
                <article key={pedido.id_pedido} className="profile-order-card">
                  <div className="profile-order-top">
                    <div>
                      <strong>PEDIDO #{pedido.id_pedido}</strong>
                      <span className="profile-order-date">
                        {new Date(pedido.fecha_pedido).toLocaleDateString('es-MX', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <span
                      className={`courier-status-pill ${String(pedido.estado_pedido || '')
                        .toLowerCase()
                        .replace(/\s+/g, '-')}`}
                    >
                      {pedido.estado_pedido}
                    </span>
                  </div>

                  <div className="profile-order-items">
                    {pedido.detalles_pedido?.map((det, idx) => (
                      <div key={idx} className="profile-order-line">
                        <span>
                          {det.cantidad}× {det.productos?.nombre || 'Producto'}
                        </span>
                        <span>${Number(det.precio_unitario || 0).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>

                  <div className="profile-order-bottom">
                    <Link href={`/tracking/${pedido.id_pedido}`} className="order-track-btn">
                      Rastrear Envío en Vivo
                    </Link>
                    <strong>Total: ${Number(pedido.total || 0).toFixed(2)}</strong>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Sensores, Permisos y Notificaciones */}
      {activeTab === 'sensores' && (
        <div className="profile-sensors-stack">
          <MobileDeviceSettings />
          <PushPreferences />
        </div>
      )}

      {/* Modal PIN de 4 dígitos */}
      {showPinModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(4px)',
            zIndex: 3000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: '#FFFFFF',
              border: '1px solid #EAE4DC',
              borderRadius: '16px',
              padding: '28px',
              maxWidth: '380px',
              width: '100%',
              position: 'relative',
              color: '#1A1A1A',
            }}
          >
            <button
              type="button"
              onClick={() => setShowPinModal(false)}
              style={{
                position: 'absolute',
                top: '14px',
                right: '16px',
                background: 'none',
                border: 'none',
                color: '#6B6B6B',
                fontSize: '1.2rem',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>
            <PinPad
              mode="create"
              title="Configura tu PIN de 4 dígitos"
              subtitle="Lo usarás para autenticación rápida y en el Smartwatch"
              error={pinError}
              loading={pinLoading}
              onComplete={handlePinSave}
            />
          </div>
        </div>
      )}
    </div>
  );
}
