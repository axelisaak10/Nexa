import { NextResponse } from 'next/server';
import { getSession } from '@/lib/authHelper';
import { supabase } from '@/lib/supabase';

function generateAutoReplyText(text = '') {
  const lower = text.toLowerCase();
  if (lower.includes('pedido') || lower.includes('rastrear') || lower.includes('envío') || lower.includes('envio')) {
    return '¡Con gusto! Puedes consultar el mapa GPS en vivo desde Mi Perfil → Historial de Pedidos → Ver seguimiento. Si tu pedido está "Enviado", verás la ubicación actualizada cada 10s.';
  }
  if (lower.includes('garantía') || lower.includes('garantia') || lower.includes('devolución')) {
    return 'Todas las piezas Nexa cuentan con garantía artesanal de 2 años contra defectos estructurales. Compártenos tu número de pedido para abrir tu folio prioritario.';
  }
  if (lower.includes('factura') || lower.includes('cfdi') || lower.includes('cobro')) {
    return 'Para emitir tu factura CFDI, indícanos tu RFC, Régimen Fiscal, Uso de CFDI y el ID de tu pedido. Te la enviaremos a tu correo registrado.';
  }
  return 'Gracias por escribir a la Mesa de Ayuda Nexa. Un especialista ha recibido tu mensaje sincronizado en Supabase y dará seguimiento inmediato.';
}

export async function GET() {
  if (!supabase) {
    return NextResponse.json({ success: true, messages: [] });
  }
  try {
    const { data, error } = await supabase
      .from('soporte_mensajes')
      .select('*')
      .order('created_at', { ascending: true })
      .limit(50);

    if (error) {
      return NextResponse.json({ success: true, messages: [] });
    }
    return NextResponse.json({ success: true, messages: data || [] });
  } catch {
    return NextResponse.json({ success: true, messages: [] });
  }
}

export async function POST(request) {
  try {
    const session = await getSession(request);
    const { sender_role, sender_name, message, auto_reply } = await request.json();
    const cleanMsg = String(message || '').trim();
    if (!cleanMsg) {
      return NextResponse.json({ success: false, error: 'El mensaje no puede estar vacío.' }, { status: 400 });
    }

    const role = sender_role === 'SOPORTE' ? 'SOPORTE' : 'CLIENTE';
    const name = String(sender_name || session?.nombre || 'Cliente Nexa').trim();
    const nowIso = new Date().toISOString();

    const created = [];

    if (supabase) {
      const { data: inserted, error } = await supabase
        .from('soporte_mensajes')
        .insert({
          id_usuario: session?.id_usuario || null,
          sender_role: role,
          sender_name: name,
          mensaje: cleanMsg,
          ticket_code: 'NX-8842',
          created_at: nowIso,
        })
        .select()
        .maybeSingle();

      if (!error && inserted) {
        created.push(inserted);
      } else {
        created.push({
          id_soporte: Date.now(),
          sender_role: role,
          sender_name: name,
          mensaje: cleanMsg,
          created_at: nowIso,
        });
      }

      if (auto_reply && role === 'CLIENTE') {
        const replyText = generateAutoReplyText(cleanMsg);
        const replyIso = new Date(Date.now() + 500).toISOString();
        const { data: replyInserted } = await supabase
          .from('soporte_mensajes')
          .insert({
            id_usuario: session?.id_usuario || null,
            sender_role: 'SOPORTE',
            sender_name: 'Laura G. · Soporte Nexa',
            mensaje: replyText,
            ticket_code: 'NX-8842',
            created_at: replyIso,
          })
          .select()
          .maybeSingle();

        created.push(replyInserted || {
          id_soporte: Date.now() + 1,
          sender_role: 'SOPORTE',
          sender_name: 'Laura G. · Soporte Nexa',
          mensaje: replyText,
          created_at: replyIso,
        });
      }
    }

    return NextResponse.json({ success: true, created });
  } catch (err) {
    console.error('Support API error:', err);
    return NextResponse.json({ success: false, error: 'Error al enviar mensaje.' }, { status: 500 });
  }
}
