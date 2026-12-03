import { NextResponse } from 'next/server';
import { getSession } from '@/lib/authHelper';
import { sign, verify } from '@/lib/jwt';
import { supabase } from '@/lib/supabase';

/**
 * Endpoint para vincular y autenticar Face ID / Touch ID / Huella (WebAuthn Passkey)
 * contra cuentas reales verificadas en Supabase (cero sesiones demo).
 */
export async function POST(request) {
  try {
    const body = await request.json();
    const { action, credentialId, enrollmentToken } = body || {};

    if (action === 'register') {
      const session = await getSession(request);
      if (!session || !session.id_usuario) {
        return NextResponse.json({ success: false, error: 'Inicia sesión primero para vincular Face ID / Huella.' }, { status: 401 });
      }
      if (!credentialId || typeof credentialId !== 'string') {
        return NextResponse.json({ success: false, error: 'Credencial biométrica inválida.' }, { status: 400 });
      }

      const signedEnrollment = sign({
        purpose: 'biometric_passkey',
        id_usuario: session.id_usuario,
        credentialId,
      });

      return NextResponse.json({
        success: true,
        enrollmentToken: signedEnrollment,
        user: {
          id_usuario: session.id_usuario,
          nombre: session.nombre,
          email: session.email,
        },
      });
    }

    if (action === 'authenticate') {
      if (!credentialId || !enrollmentToken) {
        return NextResponse.json({ success: false, error: 'No hay Face ID / Huella vinculada en este dispositivo.' }, { status: 400 });
      }

      const decoded = verify(enrollmentToken);
      if (!decoded || decoded.purpose !== 'biometric_passkey' || decoded.credentialId !== credentialId) {
        return NextResponse.json({ success: false, error: 'La vinculación biométrica expiró. Inicia sesión con tu contraseña para renovarla.' }, { status: 401 });
      }

      if (!supabase) {
        return NextResponse.json({ success: false, error: 'Servicio Supabase no disponible.' }, { status: 503 });
      }

      const { data: usuario, error } = await supabase
        .from('usuarios')
        .select('id_usuario, nombre, email, id_rol, is_enabled, pin_hash')
        .eq('id_usuario', decoded.id_usuario)
        .maybeSingle();

      if (error || !usuario) {
        return NextResponse.json({ success: false, error: 'Usuario no encontrado en Supabase.' }, { status: 404 });
      }

      if (usuario.is_enabled === false) {
        return NextResponse.json({ success: false, suspended: true, error: 'Tu cuenta se encuentra suspendida.' }, { status: 403 });
      }

      await supabase
        .from('usuarios')
        .update({ last_login: new Date().toISOString() })
        .eq('id_usuario', usuario.id_usuario);

      const userPayload = {
        id_usuario: usuario.id_usuario,
        nombre: usuario.nombre,
        email: usuario.email,
        id_rol: usuario.id_rol || 2,
        is_enabled: usuario.is_enabled !== false,
      };

      const sessionToken = sign(userPayload);
      return NextResponse.json({
        success: true,
        user: userPayload,
        token: sessionToken,
        has_pin: Boolean(usuario.pin_hash),
      });
    }

    return NextResponse.json({ success: false, error: 'Acción inválida.' }, { status: 400 });
  } catch (err) {
    console.error('Biometric API error:', err);
    return NextResponse.json({ success: false, error: 'Error al procesar autenticación biométrica.' }, { status: 500 });
  }
}
