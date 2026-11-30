import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useSession } from '../../SessionContext.tsx';
import { AuthError } from '../../auth.ts';
import { AccountAvatar } from './AccountAvatar.tsx';

type Profile = { id: number; displayName: string; email: string; description: string; createdAt: string };
const profileFields = ['displayName', 'email', 'description'] as const;
const labels = {
  displayName: 'Nombre de usuario',
  email: 'Email',
  description: 'Descripción',
};

export function AccountProfile() {
  const { request, authenticated } = useSession();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const alert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError('');
    void request('/auth/profile', { signal: controller.signal })
      .then((response) => response.json())
      .then((value: Profile) => {
        if (!controller.signal.aborted) setProfile(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError('No se ha podido cargar tu perfil.');
      });
    return () => controller.abort();
  }, [request, retry]);

  useEffect(() => {
    if (error) alert.current?.focus();
  }, [error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const body = Object.fromEntries(profileFields.map((key) => [key, String(data.get(key) || '')]));
    setError('');
    setNotice('');
    lock.current = true;
    setPending(true);
    try {
      const response = await request('/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const updated: Profile = await response.json();
      if (!mounted.current) return;
      setProfile(updated);
      authenticated(updated);
      setNotice('Perfil actualizado.');
    } catch (cause) {
      setError(
        cause instanceof AuthError
          ? cause.message
          : 'No se ha podido guardar. Comprueba tu conexión e inténtalo de nuevo.'
      );
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  if (loadError)
    return (
      <section>
        <h1>Mi cuenta</h1>
        <p role="alert" className="status-message status-error">
          {loadError}
        </p>
        <button className="button" onClick={() => setRetry((value) => value + 1)}>
          Reintentar
        </button>
      </section>
    );
  if (!profile) return <p role="status">Cargando perfil…</p>;
  return (
    <section className="account-page" aria-labelledby="account-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Tu espacio</p>
          <h1 id="account-title">Mi cuenta</h1>
        </div>
        <nav className="account-links" aria-label="Contenido de mi cuenta">
          <a className="button button-secondary" href="#my-videos">
            Mis vídeos
          </a>
          <a className="button button-secondary" href="#analytics">
            Estadísticas
          </a>
        </nav>
      </div>
      <p>Actualiza tus datos y la seguridad de tu cuenta. Los campos con * son obligatorios.</p>
      <nav className="account-links" aria-label="Enlaces de Mi cuenta">
        <a href={`#users/${profile.id}`}>Ver mi perfil público</a>
        <a href="#profile/password">Cambiar contraseña</a>
      </nav>
      {notice && (
        <p className="status-message" role="status">
          {notice}
        </p>
      )}
      <p ref={alert} role="alert" tabIndex={-1} className={error ? 'status-message status-error' : 'visually-hidden'}>
        {error}
      </p>
      <div className="account-grid">
        <AccountAvatar key={profile.id} userId={profile.id} />
        <form className="account-panel" onSubmit={submit} aria-busy={pending}>
          <h2>Información personal</h2>
          <p>
            Fecha de alta:{' '}
            <time dateTime={profile.createdAt}>
              {new Date(profile.createdAt).toLocaleDateString('es-ES', { dateStyle: 'long' })}
            </time>
          </p>
          <fieldset disabled={pending}>
            <legend className="visually-hidden">Datos del perfil</legend>
            {profileFields.map((field) => (
              <div className="form-field" key={field}>
                <label htmlFor={`profile-${field}`}>
                  {labels[field]}
                  {field !== 'description' ? ' *' : ''}
                </label>
                {field === 'description' ? (
                  <textarea
                    id={`profile-${field}`}
                    name={field}
                    rows={5}
                    maxLength={2000}
                    value={profile[field]}
                    onChange={(event) => setProfile({ ...profile, [field]: event.target.value })}
                  />
                ) : (
                  <input
                    id={`profile-${field}`}
                    name={field}
                    type={field === 'email' ? 'email' : 'text'}
                    required
                    maxLength={field === 'email' ? 254 : undefined}
                    autoComplete={field === 'email' ? 'email' : 'nickname'}
                    value={profile[field]}
                    onChange={(event) => setProfile({ ...profile, [field]: event.target.value })}
                  />
                )}
              </div>
            ))}
            <p className="muted-text">Nombre: hasta 30 caracteres. Descripción: hasta 2000.</p>
            <button className="button" type="submit">
              {pending ? 'Guardando…' : 'Guardar perfil'}
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
