import { NextResponse } from 'next/server';
import { getSession, isAdmin } from '@/lib/authHelper';
import { supabase } from '@/lib/supabase';

/**
 * Mesa de Ayuda en tiempo real — Exclusiva entre Cliente (id_rol = 2) y Administrador (id_rol = 1).
 * Todos los mensajes se persisten en Supabase `soporte_mensajes` agrupados por `id_usuario` (cliente).
 */
export async function GET(request) {
  try {
    const session = getSession(request);
    if (!session || !session.id_usuario) {
      return NextResponse.json({ success: false, error: 'Inicia sesión para usar la Mesa de Ayuda.' }, { status: 401 });
    }

    const admin = isAdmin(session);
    const client = session.id_rol === 2;
    if (!admin && !client) {
      return NextResponse.json(
        { success: false, error: 'La Mesa de Ayuda es exclusiva entre Cliente y Administrador.' },
        { status: 403 }
      );
    }

    if (!supabase) {
      return NextResponse.json({ success: false, error: 'Supabase no configurado.' }, { status: 503 });
    }

    const { searchParams } = new URL(request.url);
    const requestedClientId = Number(searchParams.get('clientId'));

    if (!admin) {
      const { data, error } = await supabase
        .from('soporte_mensajes')
        .select('*')
        .eq('id_usuario', session.id_usuario)
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) throw error;
      return NextResponse.json(
        { success: true, role: 'CLIENTE', messages: data || [] },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    // Vista de Administrador: listar conversaciones de clientes + mensajes del cliente seleccionado
    const { data: allMessages, error: msgErr } = await supabase
      .from('soporte_mensajes')
      .select('*, usuarios ( id_usuario, nombre, email )')
      .order('created_at', { ascending: true })
      .limit(300);

    if (msgErr) throw msgErr;

    const { data: clientsList } = await supabase
      .from('usuarios')
      .select('id_usuario, nombre, email')
      .eq('id_rol', 2)
      .order('nombre', { ascending: true });

    const threadMap = new Map();
    for (const c of clientsList || []) {
      threadMap.set(c.id_usuario, {
        id_usuario: c.id_usuario,
        nombre: c.nombre || c.email,
        email: c.email,
        lastMessage: '',
        lastAt: null,
        count: 0,
      });
    }

    for (const m of allMessages || []) {
      if (!m.id_usuario) continue;
      const existing = threadMap.get(m.id_usuario) || {
        id_usuario: m.id_usuario,
        nombre: m.usuarios?.nombre || m.sender_name || `Cliente #${m.id_usuario}`,
        email: m.usuarios?.email || '',
        lastMessage: '',
        lastAt: null,
        count: 0,
      };
      existing.lastMessage = m.mensaje;
      existing.lastAt = m.created_at;
      existing.count += 1;
      threadMap.set(m.id_usuario, existing);
    }

    const threads = Array.from(threadMap.values()).sort((a, b) => {
      if (a.lastAt && !b.lastAt) return -1;
      if (!a.lastAt && b.lastAt) return 1;
      if (a.lastAt && b.lastAt) return new Date(b.lastAt) - new Date(a.lastAt);
      return a.nombre.localeCompare(b.nombre);
    });

    const activeClientId =
      Number.isSafeInteger(requestedClientId) && requestedClientId > 0
        ? requestedClientId
        : threads[0]?.id_usuario || null;

    const messages = activeClientId
      ? (allMessages || []).filter((m) => Number(m.id_usuario) === Number(activeClientId))
      : [];

    return NextResponse.json(
      {
        success: true,
        role: 'ADMIN',
        activeClientId,
        threads,
        messages,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (err) {
    console.error('Support GET error:', err);
    return NextResponse.json({ success: false, error: 'Error al consultar la Mesa de Ayuda.' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = getSession(request);
    if (!session || !session.id_usuario) {
      return NextResponse.json({ success: false, error: 'Inicia sesión para enviar mensajes.' }, { status: 401 });
    }

    const admin = isAdmin(session);
    const client = session.id_rol === 2;
    if (!admin && !client) {
      return NextResponse.json(
        { success: false, error: 'Solo clientes y administradores pueden comunicarse en la Mesa de Ayuda.' },
        { status: 403 }
      );
    }

    if (!supabase) {
      return NextResponse.json({ success: false, error: 'Supabase no configurado.' }, { status: 503 });
    }

    const { message, client_id } = await request.json();
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      return NextResponse.json({ success: false, error: 'El mensaje no puede estar vacío.' }, { status: 400 });
    }

    const targetClientId = admin ? Number(client_id) : Number(session.id_usuario);
    if (!Number.isSafeInteger(targetClientId) || targetClientId <= 0) {
      return NextResponse.json({ success: false, error: 'Selecciona un cliente para responder.' }, { status: 400 });
    }

    const senderRole = admin ? 'ADMIN' : 'CLIENTE';
    const senderName = session.nombre || (admin ? 'Administrador Nexa' : 'Cliente Nexa');

    const { data: inserted, error } = await supabase
      .from('soporte_mensajes')
      .insert({
        id_usuario: targetClientId,
        sender_role: senderRole,
        sender_name: senderName,
        mensaje: cleanMsg,
        ticket_code: `NX-${targetClientId}`,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ success: true, message: inserted }, { status: 201 });
  } catch (err) {
    console.error('Support POST error:', err);
    return NextResponse.json({ success: false, error: 'No se pudo enviar el mensaje a Supabase.' }, { status: 500 });
  }
}
