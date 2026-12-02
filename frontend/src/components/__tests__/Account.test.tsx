import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AccountProfile } from '../profiles/AccountProfile.tsx';
import { ChangePassword } from '../profiles/ChangePassword';
import { MyVideos, EditVideo } from '../studio/MyVideos.tsx';
import { AuthError } from '../../auth';
import { getPublicProfile } from '../../userProfile';
import { mockListScroll } from './mockListScroll';

const reachEnd = mockListScroll();

jest.mock('../../userProfile', () => ({ ...jest.requireActual('../../userProfile'), getPublicProfile: jest.fn() }));

const mockRequest = jest.fn();
const mockAuthenticated = jest.fn();
jest.mock('../../SessionContext', () => ({
  useSession: () => ({ request: mockRequest, authenticated: mockAuthenticated }),
}));
const profile = { id: 1, displayName: 'Anna', email: 'anna@example.com', description: 'Hola' };
const response = (value: unknown) => ({ json: async () => value });
beforeEach(() => {
  jest.resetAllMocks();
  mockRequest.mockResolvedValue(response(profile));
  jest.mocked(getPublicProfile).mockResolvedValue({ ...profile, avatarURL: '/assets/avatar-default.png' });
});

test('loads and saves profile and updates the shared mockAuthenticated user', async () => {
  const updated = { ...profile, displayName: 'anna_nueva', username: 'anna_nueva', age: 25 };
  mockRequest.mockResolvedValueOnce(response(profile)).mockResolvedValueOnce(response(updated));
  render(<AccountProfile />);
  const username = await screen.findByLabelText('Nombre de usuario *');
  expect(username).toHaveValue('');
  expect(screen.getByText('Edad: Sin indicar')).toBeVisible();
  fireEvent.change(username, { target: { value: 'no válido' } });
  fireEvent.submit(screen.getByRole('button', { name: 'Guardar perfil' }).closest('form')!);
  expect(mockRequest).toHaveBeenCalledTimes(1);
  fireEvent.change(username, { target: { value: updated.username } });
  fireEvent.change(screen.getByLabelText('Nombre de persona (opcional)'), { target: { value: 'Anna Pérez' } });
  fireEvent.change(screen.getByLabelText('Fecha de nacimiento (opcional)'), { target: { value: '2000-01-01' } });
  expect(screen.getByText('Correo electrónico: anna@example.com')).toBeVisible();
  expect(screen.queryByRole('textbox', { name: /correo/i })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Perfil actualizado.');
  expect(screen.getByText('Edad: 25 años')).toBeVisible();
  expect(mockAuthenticated).toHaveBeenCalledWith({ id: 1, displayName: updated.displayName, email: profile.email });
  expect(mockRequest).toHaveBeenLastCalledWith(
    '/auth/profile',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({
        username: updated.username,
        personName: 'Anna Pérez',
        birthDate: '2000-01-01',
        description: profile.description,
      }),
    })
  );
});

test('retries profile recovery and reports an invalid name without losing entered fields', async () => {
  mockRequest
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(response(profile))
    .mockRejectedValueOnce(new AuthError('USERNAME_ALREADY_REGISTERED', 409));
  render(<AccountProfile />);
  expect(await screen.findByRole('alert')).toHaveTextContent('cargar tu perfil');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  fireEvent.change(await screen.findByLabelText('Nombre de usuario *'), { target: { value: 'nombre_nuevo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar perfil' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('ya está en uso');
  expect(screen.getByLabelText('Nombre de usuario *')).toHaveValue('nombre_nuevo');
  expect(mockAuthenticated).not.toHaveBeenCalled();
});

function fillPassword(confirm = 'New-password1!') {
  fireEvent.change(screen.getByLabelText('Contraseña actual *'), { target: { value: 'Old-password1!' } });
  fireEvent.change(screen.getByLabelText('Nueva contraseña *'), { target: { value: 'New-password1!' } });
  fireEvent.change(screen.getByLabelText('Confirmar nueva contraseña *'), { target: { value: confirm } });
}

test('checks password confirmation before requesting and clears password inputs after a server rejection', async () => {
  const changed = jest.fn();
  mockRequest.mockRejectedValueOnce(new AuthError('CURRENT_PASSWORD_INVALID', 400));
  render(<ChangePassword onPasswordChanged={changed} />);
  fillPassword('Different1!');
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('no coinciden');
  expect(screen.getByLabelText('Confirmar nueva contraseña *')).toHaveFocus();
  expect(mockRequest).not.toHaveBeenCalled();
  fillPassword();
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('actual no es correcta'));
  expect(screen.getByLabelText('Contraseña actual *')).toHaveValue('');
  expect(changed).not.toHaveBeenCalled();
});

test.each(['short', 'x'.repeat(73), 'pássword1!', ' password1', 'password1 '])(
  'rejects an invalid new password before sending (%#)',
  (value) => {
    render(<ChangePassword onPasswordChanged={jest.fn()} />);
    fillPassword(value);
    const input = screen.getByLabelText('Nueva contraseña *');
    fireEvent.change(input, { target: { value } });
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(mockRequest).not.toHaveBeenCalled();
  }
);

test('password success asks the application to clear the session and blocks duplicate submissions', async () => {
  let finish!: (value: unknown) => void;
  mockRequest.mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const changed = jest.fn();
  render(<ChangePassword onPasswordChanged={changed} />);
  fillPassword();
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
  const pending = screen.getByRole('button', { name: 'Cambiando…' });
  expect(pending).toBeDisabled();
  fireEvent.submit(pending.closest('form')!);
  expect(mockRequest).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('status')).toHaveTextContent('Cambiando');
  finish(response(null));
  await waitFor(() => expect(changed).toHaveBeenCalledTimes(1));
  expect(screen.getByLabelText('Nueva contraseña *')).toHaveValue('');
});

const video = { id: 12, title: 'Mi clip', user: 'Anna', thumbnailUrl: '/media/12.webp' };
const page = { items: [video], page: 0, size: 12, hasNext: true };
test('own catalog paginates and opens playback and edit links', async () => {
  mockRequest
    .mockResolvedValueOnce(response(page))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(
      response({ ...page, items: [video, { ...video, id: 13, title: 'Segundo' }], page: 1, hasNext: true })
    )
    .mockResolvedValueOnce(
      response({ ...page, items: [{ ...video, id: 14, title: 'Último' }], page: 2, hasNext: false })
    );
  const open = jest.fn();
  render(<MyVideos onOpen={open} />);
  const edit = await screen.findByRole('link', { name: 'Editar Mi clip' });
  expect(edit).toHaveAttribute('href', '#videos/12/edit');
  fireEvent.click(edit);
  expect(open).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Ver Mi clip' }));
  expect(open).toHaveBeenCalledWith(12);
  await reachEnd();
  await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: 'Ver Mi clip' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await screen.findByRole('button', { name: 'Ver Segundo' });
  await reachEnd();
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No hay más vídeos.'));
  expect(
    screen.getAllByRole('listitem').map((item) => item.querySelector('button')?.getAttribute('aria-label'))
  ).toEqual(['Ver Mi clip', 'Ver Segundo', 'Ver Último']);
  expect(mockRequest.mock.calls.map(([path]) => path)).toEqual([0, 1, 1, 2].map((p) => `/videos/me?page=${p}&size=12`));
});

test('own catalog retries network errors and displays the empty state', async () => {
  mockRequest
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(response({ ...page, items: [], hasNext: false }));
  render(<MyVideos onOpen={jest.fn()} />);
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Todavía no has publicado ningún vídeo.')).toBeInTheDocument();
});

test('edits metadata and handles backend permission denial', async () => {
  mockRequest
    .mockResolvedValueOnce(response({ ...video, description: 'Original' }))
    .mockRejectedValueOnce(new AuthError('VIDEO_ACCESS_DENIED', 403))
    .mockResolvedValueOnce(response({ ...video, title: 'Nuevo', description: 'Original' }));
  render(<EditVideo videoId={12} />);
  fireEvent.change(await screen.findByLabelText('Título *'), { target: { value: 'Nuevo' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar vídeo' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Solo puedes editar'));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar vídeo' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Vídeo actualizado.');
  expect(mockRequest).toHaveBeenLastCalledWith(
    '/videos/12',
    expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ title: 'Nuevo', description: 'Original' }) })
  );
});

test('does not display an edit form for another owner or an unavailable video', async () => {
  mockRequest
    .mockRejectedValueOnce(new AuthError('VIDEO_ACCESS_DENIED', 403))
    .mockRejectedValueOnce(new AuthError('VIDEO_NOT_FOUND', 404));
  render(<EditVideo videoId={12} />);
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Solo puedes editar'));
  expect(screen.queryByRole('button', { name: 'Guardar vídeo' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('ya no está disponible'));
});

test('uploads a PNG as multipart and refreshes the current avatar', async () => {
  const file = new File(['image bytes'], 'avatar.png', { type: 'image/png' });
  jest
    .mocked(getPublicProfile)
    .mockResolvedValueOnce({ ...profile, avatarURL: '/assets/avatar-default.png' })
    .mockResolvedValueOnce({ ...profile, avatarURL: '/media/avatars/new.png' });
  let finish!: (value: unknown) => void;
  mockRequest.mockResolvedValueOnce(response(profile)).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  render(<AccountProfile />);

  expect(await screen.findByRole('img', { name: 'Tu avatar actual' })).toHaveAttribute(
    'src',
    expect.stringContaining('/assets/avatar-default.png')
  );
  const save = screen.getByRole('button', { name: 'Guardar avatar' });
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.change(screen.getByLabelText('Imagen del avatar'), { target: { files: [file] } });
  fireEvent.click(save);
  const pending = screen.getByRole('button', { name: 'Subiendo avatar…' });
  expect(pending).toBeDisabled();
  fireEvent.click(pending);
  expect(mockRequest).toHaveBeenCalledTimes(2);
  const [path, options] = mockRequest.mock.lastCall!;
  expect(path).toBe('/auth/profile/avatar');
  expect(options.method).toBe('PUT');
  expect(options.body.get('avatar')).toEqual(file);
  expect(options.headers).toBeUndefined();
  finish({ status: 204 });

  expect(await screen.findByText('Avatar guardado.')).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Tu avatar actual' })).toHaveAttribute(
    'src',
    expect.stringContaining('/media/avatars/new.png')
  );
});

test('keeps the existing avatar and selected JPEG when the backend rejects the file', async () => {
  const file = new File(['invalid image'], 'avatar.jpeg', { type: 'image/jpeg' });
  jest.mocked(getPublicProfile).mockResolvedValue({ ...profile, avatarURL: '/media/avatars/previous.png' });
  mockRequest.mockResolvedValueOnce(response(profile)).mockRejectedValueOnce(new AuthError('INVALID_REQUEST', 400));
  render(<AccountProfile />);

  const save = await screen.findByRole('button', { name: 'Guardar avatar' });
  await waitFor(() => expect(save).toBeEnabled());
  const input = screen.getByLabelText<HTMLInputElement>('Imagen del avatar');
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.click(save);

  expect(await screen.findByText(/Selecciona un JPEG o PNG válido/)).toBeInTheDocument();
  expect(input.files?.[0]).toBe(file);
  expect(screen.getByRole('img', { name: 'Tu avatar actual' })).toHaveAttribute(
    'src',
    expect.stringContaining('/media/avatars/previous.png')
  );
  expect(getPublicProfile).toHaveBeenCalledTimes(1);
});
