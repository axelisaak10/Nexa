import { NextResponse } from 'next/server';
import { getSession, isAdmin } from '@/lib/authHelper';
import { supabase } from '@/lib/supabase';
import { getMetricas } from '@/lib/mockData';

export async function GET(request) {
  try {
    const session = getSession(request);
    if (!isAdmin(session)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (supabase) {
      const { data, error } = await supabase
        .from('metricas_diarias')
        .select('*')
        .order('fecha', { ascending: true })
        .limit(30);

      if (!error && Array.isArray(data) && data.length > 0) {
        return NextResponse.json({ success: true, metrics: data, source: 'supabase' });
      }
    }

    const metrics = await getMetricas();
    return NextResponse.json({ success: true, metrics, source: 'fallback' });
  } catch (error) {
    console.error('Metrics API GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch dashboard metrics' }, { status: 500 });
  }
}

export async function POST(request) {
  return upsertMetric(request);
}

export async function PUT(request) {
  return upsertMetric(request);
}

async function upsertMetric(request) {
  try {
    const session = getSession(request);
    if (!isAdmin(session)) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    if (!supabase) {
      return NextResponse.json({ success: false, error: 'Supabase no configurado.' }, { status: 503 });
    }

    const { fecha, total_ventas_dia, pedidos_nuevos, visitas_totales } = await request.json();
    if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(String(fecha))) {
      return NextResponse.json({ success: false, error: 'Fecha inválida (usa formato AAAA-MM-DD).' }, { status: 400 });
    }

    const payload = {
      fecha: String(fecha),
      total_ventas_dia: Math.max(0, Number(total_ventas_dia) || 0),
      pedidos_nuevos: Math.max(0, Math.round(Number(pedidos_nuevos) || 0)),
      visitas_totales: Math.max(0, Math.round(Number(visitas_totales) || 0)),
    };

    const { data, error } = await supabase
      .from('metricas_diarias')
      .upsert(payload, { onConflict: 'fecha' })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        {
          success: false,
          error: 'No se pudo guardar en metricas_diarias. Verifica la política RLS en Supabase.',
          detail: error.message,
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ success: true, metric: data });
  } catch (error) {
    console.error('Metrics API upsert error:', error);
    return NextResponse.json({ success: false, error: 'Error al guardar métrica.' }, { status: 500 });
  }
}
