'use client';

function randomChallenge(size = 32) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return bytes;
}

function bufferToBase64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBuffer(str) {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export const BIOMETRIC_STORAGE_KEY = 'nexa-biometric-cred';

export function getStoredBiometricCredential() {
  try {
    const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function isPlatformBiometricSupported() {
  if (typeof window === 'undefined' || !window.isSecureContext || !window.PublicKeyCredential) {
    return false;
  }
  try {
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export async function enrollDeviceBiometric(user, fetchWithAuth) {
  const supported = await isPlatformBiometricSupported();
  if (!supported) {
    throw new Error('Face ID / Touch ID o huella biométrica no está disponible en este navegador.');
  }

  const userIdBytes = new TextEncoder().encode(String(user.id_usuario));
  const credential = await navigator.credentials.create({
    publicKey: {
      challenge: randomChallenge(),
      rp: {
        name: 'Nexa App',
        id: window.location.hostname,
      },
      user: {
        id: userIdBytes,
        name: user.email || `user-${user.id_usuario}`,
        displayName: user.nombre || 'Cliente Nexa',
      },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'preferred',
      },
      timeout: 60000,
    },
  });

  if (!credential) {
    throw new Error('No se completó el registro biométrico.');
  }

  const credentialId = bufferToBase64Url(credential.rawId);
  const res = await fetchWithAuth('/api/auth/biometric', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'register', credentialId }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'No se pudo vincular la biometría en el servidor.');
  }

  localStorage.setItem(
    BIOMETRIC_STORAGE_KEY,
    JSON.stringify({
      credentialId,
      enrollmentToken: data.enrollmentToken,
      email: user.email,
      nombre: user.nombre,
    })
  );

  return data;
}

export async function verifyDeviceBiometricLogin() {
  const stored = getStoredBiometricCredential();
  if (!stored || !stored.credentialId || !stored.enrollmentToken) {
    throw new Error('Inicia sesión una vez y activa Face ID / Huella desde Mi Perfil → Funciones del teléfono.');
  }

  const supported = await isPlatformBiometricSupported();
  if (!supported) {
    throw new Error('La autenticación biométrica no está disponible en este dispositivo.');
  }

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: randomChallenge(),
      allowCredentials: [
        {
          id: base64UrlToBuffer(stored.credentialId),
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  if (!assertion) {
    throw new Error('Verificación biométrica cancelada.');
  }

  const res = await fetch('/api/auth/biometric', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'authenticate',
      credentialId: stored.credentialId,
      enrollmentToken: stored.enrollmentToken,
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.error || 'No se pudo autenticar con biometría.');
  }
  return data;
}
