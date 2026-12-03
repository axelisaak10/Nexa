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

// POST /api/watch/favorites → alterna el favorito directamente en Supabase `favoritos`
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

    const { data: existing } = await supabase
      .from('favoritos')
      .select('id_favorito')
      .eq('id_usuario', userId)
      .eq('id_producto', productId)
      .maybeSingle();

    let added = false;
    if (existing) {
      await supabase.from('favoritos').delete().eq('id_favorito', existing.id_favorito);
      added = false;
    } else {
      const { error } = await supabase
        .from('favoritos')
        .insert([{ id_usuario: userId, id_producto: productId }]);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      added = true;
    }

    const { count } = await supabase
      .from('favoritos')
      .select('*', { count: 'exact', head: true })
      .eq('id_usuario', userId);

    return NextResponse.json({ success: true, added, count: count || 0, persisted: true });
  } catch (e) {
    return NextResponse.json({ error: e.message || 'Server error' }, { status: 500 });
  }
}

// GET /api/watch/favorites?token=xxx → lee `favoritos` reales desde Supabase
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get('token');
    if (!token) return NextResponse.json({ error: 'token required' }, { status: 400 });
    if (!supabase) return NextResponse.json({ favorites: [] });

    const userId = await resolveUserIdFromToken(token);
    if (!userId) return NextResponse.json({ favorites: [] });

    const { data, error } = await supabase
      .from('favoritos')
      .select('id_favorito, id_producto, fecha_agregado, productos(*)')
      .eq('id_usuario', userId);

    if (error || !data) return NextResponse.json({ favorites: [] });

    const favorites = data
      .filter(r => r.productos)
      .map(r => ({ ...r.productos, id_producto: r.id_producto }));

    return NextResponse.json({ favorites });
  } catch {
    return NextResponse.json({ favorites: [] });
  }
}
