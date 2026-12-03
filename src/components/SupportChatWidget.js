'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { hapticFeedback } from '@/lib/mobile';

export default function SupportChatWidget() {
  const { user, fetchWithAuth } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [role, setRole] = useState('CLIENTE');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const onOpen = () => setIsOpen(true);
    window.addEventListener('nexa-open-support-chat', onOpen);
    return () => window.removeEventListener('nexa-open-support-chat', onOpen);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/support')
      .then((r) => r.json())
      .then((data) => {
        if (active && data.success && Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isOpen]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, typing, isOpen]);

  const sendMessage = async (textToSend) => {
    const clean = String(textToSend || '').trim();
    if (!clean || sending) return;
    setSending(true);
    if (role === 'CLIENTE') setTyping(true);
    hapticFeedback(20);

    try {
      const senderName =
        role === 'SOPORTE'
          ? 'Laura G. · Soporte Nexa'
          : user?.nombre || 'Cliente Nexa';

      const res = await fetchWithAuth('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender_role: role,
          sender_name: senderName,
          message: clean,
          auto_reply: role === 'CLIENTE',
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.created)) {
        const userMsg = data.created[0];
        const replyMsg = data.created[1];
        if (userMsg) setMessages((prev) => [...prev, userMsg]);
        if (replyMsg) {
          setTimeout(() => {
            setTyping(false);
            setMessages((prev) => [...prev, replyMsg]);
            hapticFeedback([20, 30, 20]);
          }, 700);
        } else {
          setTyping(false);
        }
      } else {
        setTyping(false);
      }
    } catch {
      setTyping(false);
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
        🎧
      </button>
    );
  }

  return (
    <div className="support-drawer-overlay" onClick={() => setIsOpen(false)}>
      <section
        className="support-drawer"
        onClick={(e) => e.stopPropagation()}
        aria-label="Mesa de Ayuda y Soporte Nexa"
      >
        <div className="support-drawer-header">
          <div>
            <strong>Mesa de Ayuda Nexa</strong>
            <p>{typing ? '✍️ Laura (Soporte) está escribiendo…' : 'Ticket #NX-8842 · Sincronizado con Supabase'}</p>
          </div>
          <button type="button" className="qr-modal-close" onClick={() => setIsOpen(false)} aria-label="Cerrar chat">
            ✕
          </button>
        </div>

        <div className="support-role-bar">
          <span>Perfil activo:</span>
          <div className="support-role-tabs">
            <button
              type="button"
              className={role === 'CLIENTE' ? 'active' : ''}
              onClick={() => setRole('CLIENTE')}
            >
              👤 {user?.nombre?.split(' ')[0] || 'Cliente'}
            </button>
            <button
              type="button"
              className={role === 'SOPORTE' ? 'active' : ''}
              onClick={() => setRole('SOPORTE')}
            >
              🎧 Laura (Soporte)
            </button>
          </div>
        </div>

        <div className="support-messages">
          {messages.length === 0 && (
            <div className="support-empty">
              Escribe tu consulta o selecciona una pregunta rápida. El historial se sincroniza entre Web y Android.
            </div>
          )}
          {messages.map((m, idx) => {
            const isSent = m.sender_role === role;
            return (
              <div key={m.id_soporte || idx} className={`support-bubble-row ${isSent ? 'sent' : 'received'}`}>
                <div className={`support-bubble ${isSent ? 'sent' : 'received'}`}>
                  <span className="support-sender">
                    {isSent ? `Tú · ${m.sender_name}` : `${m.sender_role} · ${m.sender_name}`}
                  </span>
                  <p>{m.mensaje}</p>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        <div className="support-chips">
          <button type="button" onClick={() => sendMessage('Hola, ¿podrían apoyarme con el seguimiento en tiempo real de mi pedido?')}>
            📍 Rastrear pedido
          </button>
          <button type="button" onClick={() => sendMessage('¿Cómo puedo hacer válida la garantía de mi producto Nexa?')}>
            🛡️ Garantía
          </button>
          <button type="button" onClick={() => sendMessage('Requiero solicitar mi factura CFDI del último pedido realizado.')}>
            📄 Factura CFDI
          </button>
        </div>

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
            placeholder={role === 'CLIENTE' ? 'Escribe tu duda como Cliente…' : 'Responde como Soporte…'}
          />
          <button type="submit" className="support-send-btn" disabled={sending || !input.trim()}>
            Enviar
          </button>
        </form>
      </section>
    </div>
  );
}
