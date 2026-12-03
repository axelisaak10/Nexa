import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  '';

const supabase = supabaseUrl && supabaseKey
  ? createClient(supabaseUrl, supabaseKey)
  : null;

async function resolveUserIdFromToken(token) {
  if (!supabase || !token) return null;
  const { data, error } = await supabase
    .from('qr_sessions')
    .select('user_id')
    .eq('token', token)
    .single();
  if (error || !data?.user_id) return null;
  const parsed = parseInt(data.user_id, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

// POST /api/watch/cart → persiste el producto en Supabase `carrito_items`
export async function POST(request) {
  try {
    const body = await request.json();
    const { token, product, userId: explicitUserId } = body;
    if (!product || (!token && !explicitUserId)) {
      return NextResponse.json({ error: 'token/userId and product required' }, { status: 400 });
    }
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase not configured' }, { status: 500 });
    }

    const userId = explicitUserId ? parseInt(explicitUserId, 10) : await resolveUserIdFromToken(token);
    if (!userId) {
      return NextResponse.json({ error: 'No user_id linked to this watch token' }, { status: 404 });
    }

    const productId = parseInt(product.id_producto, 10);
    const delta = parseInt(product.cantidad || 1, 10);
    const nowIso = new Date().toISOString();

    const { data: existing } = await supabase
      .from('carrito_items')
      .select('id_carrito, cantidad')
      .eq('id_usuario', userId)
      .eq('id_producto', productId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from('carrito_items')
        .update({ cantidad: (existing.cantidad || 1) + delta, fecha_agregado: nowIso })
        .eq('id_carrito', existing.id_carrito);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    } else {
      const { error } = await supabase
        .from('carrito_items')
        .insert([{ id_usuario: userId, id_producto: productId, cantidad: delta, fecha_agregado: nowIso }]);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { count } = await supabase
      .from('carrito_items')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', userId);

    return NextResponse.json({ success: true, itemCount: count || 1, persisted: true });
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Server error' }, { status: 500 });
  }
}

// GET /api/watch/cart?token=xxx&since=timestamp → lee `carrito_items` reales desde Supabase
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');
    const since = parseInt(searchParams.get('since') || '0', 10);

    if (!token) return NextResponse.json({ error: 'token required' }, { status: 400 });
    if (!supabase) return NextResponse.json({ items: [], lastUpdated: 0 });

    const userId = await resolveUserIdFromToken(token);
    if (!userId) return NextResponse.json({ items: [], lastUpdated: 0 });

    const { data, error } = await supabase
      .from('carrito_items')
      .select('id_carrito, id_producto, cantidad, fecha_agregado, productos(id_producto, nombre, precio, url_imagen, badge)')
      .eq('id_usuario', userId);

    if (error || !data) return NextResponse.json({ items: [], lastUpdated: 0 });

    let maxTs = since;
    const items = [];
    for (const row of data) {
      const ts = row.fecha_agregado ? new Date(row.fecha_agregado).getTime() : Date.now();
      if (ts > maxTs) maxTs = ts;
      if (ts > since && row.productos) {
        items.push({
          ...row.productos,
          id_producto: row.id_producto,
          cantidad: row.cantidad || 1,
          addedAt: ts,
        });
      }
    }

    return NextResponse.json({ items, lastUpdated: maxTs });
  } catch {
    return NextResponse.json({ items: [], lastUpdated: 0 });
  }
}

// DELETE /api/watch/cart?token=xxx → limpia `carrito_items` del usuario en Supabase
export async function DELETE(request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get('token');
  const userId = await resolveUserIdFromToken(token);
  if (supabase && userId) {
    await supabase.from('carrito_items').delete().eq('id_usuario', userId);
  }
  return NextResponse.json({ success: true });
}
