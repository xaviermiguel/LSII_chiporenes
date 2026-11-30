import { fireEvent, render, screen } from '@testing-library/react';
import { VideoCard } from '../VideoCard';
import { videoListFixture } from '../../fixtures/videos';

jest.mock('../../utils/Env', () => ({
  getEnv: () => ({ MEDIA_BASE_URL: 'http://media.example/media' }),
}));

const video = videoListFixture.items[0];

test.each([undefined, null, '   ', 'https://['])(
  'shows the fallback for a missing or invalid URL (%#)',
  (thumbnailUrl) => {
    const open = jest.fn();
    render(<VideoCard video={{ ...video, thumbnailUrl }} variant="catalog" onOpen={open} />);
    expect(screen.getByText('Miniatura no disponible')).toBeVisible();
    expect(screen.queryByAltText('')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: video.title, exact: true }));
    expect(open).toHaveBeenCalledWith(video.id);
  }
);

test('recovers when a failed thumbnail is replaced for the same video', () => {
  const open = jest.fn();
  const { rerender } = render(<VideoCard video={video} variant="owned" onOpen={open} />);
  fireEvent.error(screen.getByAltText(''));
  expect(screen.getByText('Miniatura no disponible')).toBeVisible();
  rerender(<VideoCard video={{ ...video, thumbnailUrl: 'replacement.webp' }} variant="owned" onOpen={open} />);
  expect(screen.getByAltText('')).toHaveAttribute('src', 'http://media.example/media/replacement.webp');
  expect(screen.queryByText('Miniatura no disponible')).toBeNull();
});
