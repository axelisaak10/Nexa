import { NextResponse } from 'next/server';
import { mobileSession, mobileError } from '@/lib/mobileServer';
import { ORDER_STATUSES, validCoordinates } from '@/lib/mobile';
import { sendOrderPush } from '@/lib/pushServer';

/**
 * API del Perfil Repartidor (id_rol = 3) y Admin (id_rol = 1)
 * Conectada 100% a Supabase: lista pedidos, actualiza estado_pedido y mueve coordenadas en order_tracking.
 */
export async function GET(request) {
  try {
    const { db, session } = await mobileSession(request, 'courier');

    const { data: pedidos, error } = await db
      .from('pedidos')
      .select(`
        id_pedido,
        id_usuario,
        fecha_pedido,
        total,
        estado_pedido,
        usuarios ( nombre, email ),
        direcciones_envio ( calle_numero, colonia, ciudad, codigo_postal, telefono_contacto ),
        detalles_pedido ( cantidad, precio_unitario, productos ( nombre ) )
      `)
      .order('fecha_pedido', { ascending: false })
      .limit(50);

    if (error) throw error;

    // Consultar ubicaciones activas en order_tracking (si la tabla ya fue migrada en Supabase)
    let trackingMap = {};
    let trackingTableReady = true;
    try {
      const { data: tracks, error: trackErr } = await db
        .from('order_tracking')
        .select('id_pedido, latitude, longitude, accuracy, updated_at');
      if (trackErr) {
        trackingTableReady = false;
      } else if (Array.isArray(tracks)) {
        for (const t of tracks) {
          trackingMap[t.id_pedido] = t;
        }
      }
    } catch {
      trackingTableReady = false;
    }

    const enriched = (pedidos || []).map((p) => ({
      ...p,
      tracking: trackingMap[p.id_pedido] || null,
    }));

    return NextResponse.json(
      {
        success: true,
        courier: {
          id_usuario: session.id_usuario,
          nombre: session.nombre,
          email: session.email,
          id_rol: session.id_rol,
        },
        trackingTableReady,
        pedidos: enriched,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return mobileError(error);
  }
}

export async function PUT(request) {
  try {
    const { db } = await mobileSession(request, 'courier');
    const body = await request.json();
    const { id_pedido, estado_pedido, latitude, longitude, accuracy = 15 } = body || {};

    const orderId = Number(id_pedido);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ success: false, error: 'ID de pedido inválido.' }, { status: 400 });
    }

    const resultPayload = { success: true, id_pedido: orderId };

    // 1. Actualizar estado del pedido en Supabase (pedidos)
    if (estado_pedido !== undefined) {
      if (!ORDER_STATUSES.includes(estado_pedido)) {
        return NextResponse.json({ success: false, error: 'Estado de pedido inválido.' }, { status: 400 });
      }
      const { data: before, error: beforeErr } = await db
        .from('pedidos')
        .select('id_pedido, id_usuario, estado_pedido')
        .eq('id_pedido', orderId)
        .maybeSingle();

      if (beforeErr) throw beforeErr;
      if (!before) {
        return NextResponse.json({ success: false, error: 'Pedido no encontrado en Supabase.' }, { status: 404 });
      }

      const { data: updated, error: updErr } = await db
        .from('pedidos')
        .update({ estado_pedido })
        .eq('id_pedido', orderId)
        .select('id_pedido, id_usuario, estado_pedido, total, fecha_pedido')
        .maybeSingle();

      if (updErr) throw updErr;
      resultPayload.pedido = updated;

      if (before.estado_pedido !== estado_pedido && updated) {
        resultPayload.notifications = await sendOrderPush(db, updated).catch(() => ({ sent: 0, failed: 0 }));
      }
    }

    // 2. Actualizar coordenadas del repartidor en Supabase (order_tracking)
    if (latitude !== undefined && longitude !== undefined) {
      const lat = Number(latitude);
      const lng = Number(longitude);
      const acc = Number.isFinite(Number(accuracy)) && Number(accuracy) >= 0 ? Number(accuracy) : 15;
      if (!validCoordinates(lat, lng)) {
        return NextResponse.json({ success: false, error: 'Coordenadas GPS inválidas.' }, { status: 400 });
      }

      const nowIso = new Date().toISOString();
      const { error: trackErr } = await db
        .from('order_tracking')
        .upsert({
          id_pedido: orderId,
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          updated_at: nowIso,
        });

      if (trackErr) {
        resultPayload.trackingSaved = false;
        resultPayload.trackingWarning = 'La tabla order_tracking aún no está creada en Supabase (ejecuta migracion_supabase_nexa_completa.sql).';
      } else {
        resultPayload.trackingSaved = true;
        resultPayload.tracking = {
          id_pedido: orderId,
          latitude: lat,
          longitude: lng,
          accuracy: acc,
          updated_at: nowIso,
        };
      }
    }

    return NextResponse.json(resultPayload, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return mobileError(error);
  }
}
