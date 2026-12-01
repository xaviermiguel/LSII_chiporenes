import { fireEvent, render, screen, within } from '@testing-library/react';
import { authenticatedRequest } from '../../auth';
import { VideoAnalytics } from '../studio/VideoAnalytics';

jest.mock('../../auth', () => ({ authenticatedRequest: jest.fn() }));
jest.mock('../../utils/Env', () => ({ getEnv: () => ({ MEDIA_BASE_URL: '/media' }) }));

test('compares both totals on one scale and updates both bars when the period changes', async () => {
  const result = (views: number, comments: number) =>
    ({
      json: async () => ({ views, comments, videos: [{ id: 1, title: 'Vídeo', thumbnailUrl: '', views, comments }] }),
    }) as Response;
  jest.mocked(authenticatedRequest).mockResolvedValueOnce(result(12, 3)).mockResolvedValueOnce(result(0, 0));
  render(<VideoAnalytics />);

  const chart = () => screen.findByRole('region', { name: 'Actividad del periodo' });
  const rows = within(await chart()).getAllByRole('listitem');
  expect(rows[0]).toHaveTextContent('Reproducciones12');
  expect(rows[1]).toHaveTextContent('Comentarios3');
  expect(rows[0].querySelector('.activity-views')).toHaveStyle({ width: '100%' });
  expect(rows[1].querySelector('.activity-comments')).toHaveStyle({ width: '25%' });

  fireEvent.click(screen.getByRole('button', { name: 'Últimas 24 horas' }));
  const filtered = await chart();
  expect(authenticatedRequest).toHaveBeenLastCalledWith('/videos/me/analytics?period=DAY', expect.anything());
  expect(within(filtered).getAllByText('0')).toHaveLength(2);
  expect(filtered.querySelector('.activity-views')).toHaveStyle({ width: '0%' });
  expect(filtered.querySelector('.activity-comments')).toHaveStyle({ width: '0%' });
});
