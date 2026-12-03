'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { hapticFeedback } from '@/lib/mobile';

export default function SupportChatWidget() {
  const { user, fetchWithAuth } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [threads, setThreads] = useState([]);
  const [activeClientId, setActiveClientId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const bottomRef = useRef(null);

  const isAdmin = Boolean(user && user.id_rol === 1);
  const isClient = Boolean(user && user.id_rol === 2);
  const isAllowed = isAdmin || isClient;

  useEffect(() => {
    const onOpen = () => setIsOpen(true);
    window.addEventListener('nexa-open-support-chat', onOpen);
    return () => window.removeEventListener('nexa-open-support-chat', onOpen);
  }, []);

  const fetchConversation = useCallback(
    async (clientIdOverride = null) => {
      if (!isAllowed) return;
      try {
        const targetId = clientIdOverride ?? activeClientId;
        const query = isAdmin && targetId ? `?clientId=${targetId}` : '';
        const res = await fetchWithAuth(`/api/support${query}`, { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && data.success) {
          setErrorMsg('');
          if (isAdmin) {
            setThreads(data.threads || []);
            if (!targetId && data.activeClientId) {
              setActiveClientId(data.activeClientId);
            }
          }
          setMessages(data.messages || []);
        } else if (data.error) {
          setErrorMsg(data.error);
        }
      } catch {
        setErrorMsg('Sin conexión con Supabase.');
      }
    },
    [isAllowed, isAdmin, activeClientId, fetchWithAuth]
  );

  // Polling en tiempo real cada 2.5 segundos mientras el chat está abierto
  useEffect(() => {
    if (!isOpen || !isAllowed) return;
    const initTimer = setTimeout(() => fetchConversation(), 0);
    const interval = setInterval(() => {
      if (!document.hidden) fetchConversation();
    }, 2500);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, [isOpen, isAllowed, fetchConversation]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isOpen]);

  const sendMessage = async (textToSend) => {
    const clean = String(textToSend || '').trim();
    if (!clean || sending || !isAllowed) return;
    if (isAdmin && !activeClientId) {
      setErrorMsg('Selecciona un cliente para responder.');
      return;
    }

    setSending(true);
    setErrorMsg('');
    hapticFeedback(20);

    try {
      const res = await fetchWithAuth('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          client_id: isAdmin ? activeClientId : user.id_usuario,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.message) {
        setMessages((prev) => [...prev, data.message]);
        hapticFeedback([15, 25, 15]);
        if (isAdmin) fetchConversation(activeClientId);
      } else {
        setErrorMsg(data.error || 'No se pudo enviar el mensaje.');
      }
    } catch {
      setErrorMsg('Error de red al enviar el mensaje.');
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        className="support-fab"
        onClick={() => setIsOpen(true)}
        aria-label="Abrir Mesa de Ayuda Nexa"
        title="Mesa de Ayuda Nexa"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </button>
    );
  }

  return (
    <div className="support-drawer-overlay" onClick={() => setIsOpen(false)}>
      <section
        className="support-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label="Mesa de Ayuda Nexa"
      >
        <div className="support-drawer-header">
          <div>
            <strong>Mesa de Ayuda Nexa</strong>
            <p>
              {isAdmin
                ? 'Canal Directo Admin ↔ Clientes · En vivo'
                : isClient
                  ? 'Chat directo con Administrador · En vivo'
                  : 'Soporte exclusivo Cliente ↔ Admin'}
            </p>
          </div>
          <button type="button" className="qr-modal-close" onClick={() => setIsOpen(false)} aria-label="Cerrar chat">
            ✕
          </button>
        </div>

        {!user ? (
          <div className="support-guard-box">
            <p>Inicia sesión con tu cuenta de <strong>Cliente</strong> o <strong>Administrador</strong> para chatear en tiempo real.</p>
            <Link href="/auth/login" className="btn-primary" onClick={() => setIsOpen(false)}>
              INICIAR SESIÓN
            </Link>
          </div>
        ) : !isAllowed ? (
          <div className="support-guard-box">
            <p>La Mesa de Ayuda es un canal exclusivo entre <strong>Clientes</strong> y <strong>Administradores</strong>.</p>
            <button type="button" className="btn-secondary" onClick={() => setIsOpen(false)}>
              Cerrar
            </button>
          </div>
        ) : (
          <>
            {isAdmin && (
              <div className="support-threads-bar" aria-label="Conversaciones de clientes">
                {threads.length === 0 ? (
                  <span className="mobile-help">Sin clientes registrados aún.</span>
                ) : (
                  threads.map((t) => (
                    <button
                      key={t.id_usuario}
                      type="button"
                      className={`support-thread-pill ${Number(activeClientId) === Number(t.id_usuario) ? 'active' : ''}`}
                      onClick={() => {
                        setActiveClientId(t.id_usuario);
                        fetchConversation(t.id_usuario);
                      }}
                    >
                      <span>{t.nombre.split(' ')[0]}</span>
                      {t.count > 0 && <em>{t.count}</em>}
                    </button>
                  ))
                )}
              </div>
            )}

            <div className="support-messages">
              {errorMsg && <div className="tracking-error-note">{errorMsg}</div>}
              {messages.length === 0 ? (
                <div className="support-empty">
                  {isAdmin
                    ? 'Aún no hay mensajes en esta conversación. Escribe para iniciar el contacto con el cliente.'
                    : 'Escribe tu duda. Un Administrador de Nexa te responderá en tiempo real aquí mismo.'}
                </div>
              ) : (
                messages.map((m) => {
                  const isMine = isAdmin ? m.sender_role === 'ADMIN' : m.sender_role === 'CLIENTE';
                  const timeStr = m.created_at
                    ? new Date(m.created_at).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
                    : '';
                  return (
                    <div key={m.id_soporte} className={`support-bubble-row ${isMine ? 'sent' : 'received'}`}>
                      <div className={`support-bubble ${isMine ? 'sent' : 'received'}`}>
                        <span className="support-sender">
                          {isMine ? 'Tú' : m.sender_role === 'ADMIN' ? `Admin · ${m.sender_name}` : m.sender_name}
                          {timeStr ? ` · ${timeStr}` : ''}
                        </span>
                        <p>{m.mensaje}</p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            {isClient && (
              <div className="support-chips">
                <button type="button" onClick={() => sendMessage('Hola, necesito ayuda con el estado de mi pedido.')}>
                  Estado de pedido
                </button>
                <button type="button" onClick={() => sendMessage('¿Me pueden ayudar con mi factura CFDI?')}>
                  Factura CFDI
                </button>
                <button type="button" onClick={() => sendMessage('Tengo una consulta sobre un producto del catálogo.')}>
                  Consulta producto
                </button>
              </div>
            )}

            <form
              className="support-input-bar"
              onSubmit={(e) => {
                e.preventDefault();
                const msg = input;
                setInput('');
                sendMessage(msg);
              }}
            >
              <input
                type="text"
                className="support-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isAdmin ? 'Responder al cliente en vivo…' : 'Escribe tu mensaje al Administrador…'}
              />
              <button type="submit" className="support-send-btn" disabled={sending || !input.trim()}>
                {sending ? '…' : 'Enviar'}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
