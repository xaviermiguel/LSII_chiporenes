import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AuthError, isValidNewPassword, passwordRequirements } from '../../auth';
import { useSession } from '../../SessionContext';

const fields = ['currentPassword', 'newPassword', 'confirmPassword'] as const;
type Field = (typeof fields)[number];
const labels: Record<Field, string> = {
  currentPassword: 'Contraseña actual',
  newPassword: 'Nueva contraseña',
  confirmPassword: 'Confirmar nueva contraseña',
};

export function ChangePassword({ onPasswordChanged }: { onPasswordChanged: () => void }) {
  const { request } = useSession();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; field?: Field }>();
  const form = useRef<HTMLFormElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => {
    const element = form.current;
    const clear = () => element?.reset();
    window.addEventListener('pagehide', clear);
    return () => {
      window.removeEventListener('pagehide', clear);
      clear();
      inFlight.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!error) return;
    const input = error.field && form.current?.elements.namedItem(error.field);
    if (input instanceof HTMLInputElement) input.focus();
    else alert.current?.focus();
  }, [error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const element = event.currentTarget;
    const data = new FormData(element);
    for (const field of fields) {
      if (!String(data.get(field) ?? '').trim()) {
        setError({ field, message: 'Este campo es obligatorio.' });
        return;
      }
    }
    if (!isValidNewPassword(String(data.get('newPassword')))) {
      setError({ field: 'newPassword', message: passwordRequirements });
      return;
    }
    if (data.get('newPassword') !== data.get('confirmPassword')) {
      setError({ field: 'confirmPassword', message: 'Las contraseñas no coinciden.' });
      return;
    }

    const controller = new AbortController();
    inFlight.current = controller;
    setPending(true);
    setError(undefined);
    try {
      await request('/auth/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(data)),
        signal: controller.signal,
      });
      if (!controller.signal.aborted) onPasswordChanged();
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError({
          field:
            cause instanceof AuthError && cause.code === 'CURRENT_PASSWORD_INVALID' ? 'currentPassword' : undefined,
          message:
            cause instanceof AuthError ? cause.message : 'No se pudo confirmar el cambio. Comprueba tu conexión.',
        });
      }
    } finally {
      element.reset();
      inFlight.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <section className="auth-panel" aria-labelledby="change-password-title">
      <h1 id="change-password-title">Cambiar contraseña</h1>
      <p>Después del cambio tendrás que iniciar sesión de nuevo en este navegador.</p>
      <form ref={form} onSubmit={submit} noValidate aria-busy={pending}>
        <fieldset disabled={pending}>
          <legend className="visually-hidden">Seguridad de la cuenta</legend>
          {fields.map((field) => (
            <div className="form-field" key={field}>
              <label htmlFor={field}>{labels[field]} *</label>
              <input
                id={field}
                name={field}
                type="password"
                required
                autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'}
                aria-invalid={error?.field === field}
                aria-describedby={
                  error?.field === field ? 'password-error' : field === 'newPassword' ? 'password-help' : undefined
                }
                onChange={() => {
                  if (error) setError(undefined);
                }}
              />
              {field === 'newPassword' && (
                <small id="password-help" className="muted-text">
                  {passwordRequirements}
                </small>
              )}
            </div>
          ))}
          {error && (
            <p ref={alert} id="password-error" role="alert" tabIndex={-1} className="status-message status-error">
              {error.message}
            </p>
          )}
          <button className="button" type="submit">
            {pending ? 'Cambiando…' : 'Cambiar contraseña'}
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => {
              window.location.hash = '#profile';
            }}
          >
            Cancelar
          </button>
        </fieldset>
      </form>
      {pending && <p role="status">Cambiando la contraseña…</p>}
    </section>
  );
}
