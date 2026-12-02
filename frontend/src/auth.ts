import { getEnv } from './utils/Env';

export type AuthUser = { id: number; displayName: string; email: string };
export type Credentials = { email: string; password: string; displayName?: string; confirmPassword?: string };

export const passwordRequirements =
  'Usa entre 8 y 72 caracteres ASCII imprimibles, sin espacios al principio ni al final.';

export function isValidNewPassword(password: string) {
  return /^[\x20-\x7e]{8,72}$/.test(password) && password === password.trim();
}

const messages: Record<string, string> = {
  EMAIL_ALREADY_REGISTERED: 'El email ya está registrado.',
  INVALID_CREDENTIALS: 'Email o contraseña incorrectos.',
  INVALID_EMAIL: 'Introduce un email válido de hasta 254 caracteres.',
  INVALID_DISPLAY_NAME: 'El nombre debe tener entre 1 y 30 caracteres.',
  INVALID_PASSWORD:
    'La contraseña debe tener entre 8 y 72 caracteres ASCII imprimibles, sin espacios al principio ni al final.',
  PASSWORD_MISMATCH: 'Las contraseñas no coinciden.',
  INVALID_REQUEST: 'Revisa los campos obligatorios y su formato.',
  INVALID_CSRF_TOKEN: 'La sesión de seguridad ha caducado. Vuelve a enviar el formulario.',
  INVALID_DESCRIPTION: 'La descripción admite hasta 2000 caracteres.',
  INVALID_USERNAME: 'Usa de 3 a 30 letras ASCII, números o guiones bajos.',
  USERNAME_ALREADY_REGISTERED: 'Ese nombre de usuario ya está en uso.',
  INVALID_PERSON_NAME: 'El nombre admite hasta 100 caracteres.',
  INVALID_BIRTH_DATE: 'Introduce una fecha de nacimiento válida que no sea futura.',
  CURRENT_PASSWORD_INVALID: 'La contraseña actual no es correcta.',
  ACCESS_DENIED: 'No tienes permiso para realizar esta operación.',
};

export class AuthError extends Error {
  constructor(
    public code: string,
    public status: number,
    public detail?: string
  ) {
    super(messages[code] || 'No se ha podido completar la solicitud. Inténtalo de nuevo.');
  }
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${getEnv().API_BASE_URL}/auth/${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new AuthError(body.code || 'UNKNOWN', response.status);
  }
  return response.status === 204 ? null : response.json();
}

export async function currentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  try {
    return await request('me', { signal });
  } catch (error) {
    if (error instanceof AuthError && error.status === 401) return null;
    throw error;
  }
}

export async function authenticate(mode: 'login' | 'register', credentials: Credentials): Promise<AuthUser> {
  // Obtain a fresh token for each mutation: Spring rotates it after signing in/out.
  const csrf = await request('csrf');
  return request(mode, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [csrf.headerName]: csrf.token },
    body: JSON.stringify(credentials),
  });
}

export async function signOut(): Promise<void> {
  const csrf = await request('csrf');
  await request('logout', { method: 'POST', headers: { [csrf.headerName]: csrf.token } });
}

// Relative API paths only: never send cookies or CSRF tokens to a caller supplied origin.
export async function authenticatedRequest(path: string, init: RequestInit = {}): Promise<Response> {
  if (!/^\/[a-zA-Z0-9]/.test(path) || path.includes('..') || path.includes('\\') || /[#]/.test(path)) {
    throw new Error('Expected a relative API path');
  }
  const headers = new Headers(init.headers);
  const method = (init.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrf = await request('csrf', { signal: init.signal });
    headers.set(csrf.headerName, csrf.token);
  }
  const response = await fetch(`${getEnv().API_BASE_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    // CSRF rejection may also mean the underlying session expired.
    if (
      response.status === 403 &&
      body.code === 'INVALID_CSRF_TOKEN' &&
      !(await currentUser(init.signal || undefined))
    ) {
      throw new AuthError('AUTHENTICATION_REQUIRED', 401);
    }
    throw new AuthError(
      body.code || 'UNKNOWN',
      response.status,
      typeof body.message === 'string' ? body.message : undefined
    );
  }
  return response;
}
