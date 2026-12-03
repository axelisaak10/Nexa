'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';

const menuSections = [
  {
    title: 'Categorías',
    items: [
      { name: 'Todas las Novedades', href: '/shop' },
      { name: 'Cerámica Artesanal', href: '/shop?category=1' },
      { name: 'Textiles Orgánicos', href: '/shop?category=2' },
      { name: 'Iluminación Escultórica', href: '/shop?category=3' },
      { name: 'Muebles de Diseño', href: '/shop?category=4' },
      { name: 'Objetos y Accesorios', href: '/shop?category=5' },
    ],
  },
  {
    title: 'Sobre Nexa',
    items: [
      { name: 'Studio 3D', href: '/studio' },
      { name: 'Nuestra Historia', href: '/about' },
      { name: 'Atención y Contacto', href: '/contact' },
    ],
  },
];

export default function Sidebar({ isOpen, onClose }) {
  const [expandedSections, setExpandedSections] = useState({ Categorías: true });
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const inactivityTimerRef = useRef(null);
  const touchStartXRef = useRef(null);
  const prevPathRef = useRef(pathname);
  const isAdmin = user && user.id_rol === 1;
  const isCourierOrAdmin = user && (user.id_rol === 1 || user.id_rol === 3);

  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
    if (!isOpen) return;
    inactivityTimerRef.current = setTimeout(() => {
      onClose();
    }, 5000);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      return;
    }
    resetInactivityTimer();
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, resetInactivityTimer]);

  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (isOpen) onClose();
    }
  }, [pathname, isOpen, onClose]);

  const toggleSection = (title) => {
    resetInactivityTimer();
    setExpandedSections((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const getInitial = (name) => (name ? name.trim().charAt(0).toUpperCase() : 'U');

  const handleTouchStart = (e) => {
    resetInactivityTimer();
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches?.[0]?.clientX ?? null;
    if (startX !== null && endX !== null && startX - endX > 60) {
      onClose();
    }
    touchStartXRef.current = null;
  };

  return (
    <>
      <div
        className={`sidebar-overlay ${isOpen ? 'open' : ''}`}
        onClick={onClose}
        id="sidebar-overlay"
        aria-hidden={!isOpen}
      />
      <nav
        className={`sidebar sidebar-light ${isOpen ? 'open' : ''}`}
        id="sidebar-nav"
        aria-label="Navegación principal"
        onMouseMove={resetInactivityTimer}
        onMouseLeave={() => {
          if (isOpen) {
            if (inactivityTimerRef.current) clearTimeout(inactivityTimerRef.current);
            inactivityTimerRef.current = setTimeout(onClose, 1800);
          }
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onScroll={resetInactivityTimer}
        onClick={resetInactivityTimer}
      >
        <div className="sidebar-header">
          <div className="sidebar-header-left">
            <span className="sidebar-logo-text">NEXA</span>
            <span className="sidebar-header-label">MENÚ</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Cerrar navegación"
            id="sidebar-close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="sidebar-scroll-body">
          {user ? (
            <Link href="/profile" onClick={onClose} className="sidebar-user-card">
              <div className="sidebar-user-avatar">{getInitial(user.nombre)}</div>
              <div className="sidebar-user-info">
                <span className="sidebar-user-name">{user.nombre || 'Usuario Nexa'}</span>
                <span className="sidebar-user-email">{user.email}</span>
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="sidebar-user-link">
                <path d="M9 18l6-6-6-6" />
              </svg>
            </Link>
          ) : (
            <div className="sidebar-auth-banner">
              <p>Inicia sesión para guardar favoritos, pedidos y sensores.</p>
              <Link href="/auth/login" className="sidebar-login-btn" onClick={onClose}>
                INICIAR SESIÓN
              </Link>
            </div>
          )}

          {/* Accesos rápidos ordenados */}
          <div className="sidebar-quick-group">
            <Link href="/" className={`sidebar-quick-link ${pathname === '/' ? 'active' : ''}`} onClick={onClose}>
              <span>Inicio</span>
              <span className="arrow">→</span>
            </Link>
            <Link href="/shop" className={`sidebar-quick-link ${pathname === '/shop' ? 'active' : ''}`} onClick={onClose}>
              <span>Catálogo Completo</span>
              <span className="arrow">→</span>
            </Link>
            <Link href="/favorites" className={`sidebar-quick-link ${pathname === '/favorites' ? 'active' : ''}`} onClick={onClose}>
              <span>Mis Favoritos</span>
              <span className="arrow">→</span>
            </Link>
            {isCourierOrAdmin && (
              <Link href="/repartidor" className={`sidebar-quick-link accent ${pathname === '/repartidor' ? 'active' : ''}`} onClick={onClose}>
                <span>Panel de Repartidor</span>
                <span className="arrow">→</span>
              </Link>
            )}
            {isAdmin && (
              <Link href="/dashboard" className={`sidebar-quick-link accent ${pathname === '/dashboard' ? 'active' : ''}`} onClick={onClose}>
                <span>Panel de Administración</span>
                <span className="arrow">→</span>
              </Link>
            )}
            <button
              type="button"
              className="sidebar-quick-link"
              style={{ background: 'none', border: 'none', width: '100%', textAlign: 'left', cursor: 'pointer' }}
              onClick={() => {
                onClose();
                window.dispatchEvent(new Event('nexa-open-pwa-install'));
              }}
            >
              <span>Instalar App en iPhone / Móvil</span>
              <span className="arrow">↓</span>
            </button>
          </div>

          <ul className="sidebar-nav-list">
            {menuSections.map((section) => (
              <li key={section.title} className="sidebar-section">
                <button
                  type="button"
                  className="sidebar-section-title"
                  onClick={() => toggleSection(section.title)}
                  aria-expanded={!!expandedSections[section.title]}
                >
                  <span>{section.title}</span>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className={`sidebar-chevron ${expandedSections[section.title] ? 'expanded' : ''}`}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>
                {expandedSections[section.title] && (
                  <ul className="sidebar-subitems">
                    {section.items.map((item) => (
                      <li key={item.name}>
                        <Link href={item.href} className="sidebar-subitem-link" onClick={onClose}>
                          <span>{item.name}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="sidebar-footer-container">
          {user && (
            <button
              type="button"
              onClick={() => {
                onClose();
                logout();
              }}
              className="sidebar-logout-btn"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>Cerrar Sesión</span>
            </button>
          )}
          <div className="sidebar-brand-minimal">
            <span>NEXA</span>
            <small>Objetos &amp; Espacios Curados</small>
          </div>
        </div>
      </nav>
    </>
  );
}
