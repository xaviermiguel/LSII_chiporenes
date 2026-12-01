import { useState } from 'react';
import type { VideoSummary } from '../types/Video';
import { getEnv } from '../utils/Env';

function thumbnailSource(path: VideoSummary['thumbnailUrl']) {
  if (!path?.trim()) return undefined;
  try {
    return new URL(path, new URL(`${getEnv().MEDIA_BASE_URL}/`, window.location.href)).href;
  } catch {
    return undefined;
  }
}

function Thumbnail({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className="thumbnail-fallback">Miniatura no disponible</span>;
  return <img src={src} width={640} height={360} alt="" loading="lazy" onError={() => setFailed(true)} />;
}

type VideoCardProps = {
  video: VideoSummary;
  variant: 'catalog' | 'owned' | 'profile';
  onOpen: (id: number) => void;
};

export function VideoCard({ video, variant, onOpen }: VideoCardProps) {
  const src = thumbnailSource(video.thumbnailUrl);
  return (
    <button
      type="button"
      className="video-card"
      aria-label={variant === 'owned' ? `Ver ${video.title}` : video.title}
      onClick={() => onOpen(video.id)}
    >
      <span className="video-card-media">
        <Thumbnail key={src} src={src} />
        {variant === 'catalog' && (
          <span className="video-card-play" aria-hidden="true">
            ▶
          </span>
        )}
      </span>
      <span className="video-card-body">
        <span className="video-card-title" title={video.title}>
          {video.title}
        </span>
        {variant === 'catalog' && <span className="video-card-author">{video.user}</span>}
      </span>
    </button>
  );
}
