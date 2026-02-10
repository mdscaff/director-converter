import { useEffect, useRef, useCallback } from 'preact/hooks';
import type { CastMember } from '../types/cast.ts';
import type { BitmapCastMember, SoundCastMember } from '../types/cast.ts';
import { CastMemberType } from '../types/common.ts';
import type { Movie } from '../engine/movie.ts';

interface CastBrowserProps {
  movie: Movie | null;
  selectedIndex: number;
  onSelect: (index: number) => void;
}

const TYPE_LABELS: Record<number, string> = {
  [CastMemberType.Null]: 'Empty',
  [CastMemberType.Bitmap]: 'Bitmap',
  [CastMemberType.FilmLoop]: 'Film Loop',
  [CastMemberType.Text]: 'Text',
  [CastMemberType.Palette]: 'Palette',
  [CastMemberType.Picture]: 'Picture',
  [CastMemberType.Sound]: 'Sound',
  [CastMemberType.Button]: 'Button',
  [CastMemberType.Shape]: 'Shape',
  [CastMemberType.Movie]: 'Movie',
  [CastMemberType.DigitalVideo]: 'Video',
  [CastMemberType.Script]: 'Script',
  [CastMemberType.RTE]: 'RTE',
  [CastMemberType.Transition]: 'Transition',
};

const TYPE_ICONS: Record<number, string> = {
  [CastMemberType.Bitmap]: '\u{1F5BC}',
  [CastMemberType.Text]: '\u{1F4DD}',
  [CastMemberType.Sound]: '\u{1F50A}',
  [CastMemberType.Button]: '\u{1F518}',
  [CastMemberType.Shape]: '\u25A1',
  [CastMemberType.Script]: '\u{1F4DC}',
  [CastMemberType.Transition]: '\u2728',
};

export function CastBrowser({ movie, selectedIndex, onSelect }: CastBrowserProps) {
  if (!movie) return <div class="cast-browser-empty">No movie loaded</div>;

  const members = movie.castMembers.filter(m => m.type !== CastMemberType.Null);

  return (
    <div class="cast-browser">
      <div class="cast-browser-header">
        Cast ({members.length})
      </div>
      <div class="cast-browser-list">
        {members.map(member => (
          <CastMemberItem
            key={member.index}
            member={member}
            movie={movie}
            selected={member.index === selectedIndex}
            onSelect={onSelect}
          />
        ))}
      </div>
    </div>
  );
}

interface CastMemberItemProps {
  member: CastMember;
  movie: Movie;
  selected: boolean;
  onSelect: (index: number) => void;
}

function CastMemberItem({ member, movie, selected, onSelect }: CastMemberItemProps) {
  const onClick = useCallback(() => {
    onSelect(member.index);
  }, [member.index, onSelect]);

  return (
    <div
      class={`cast-item ${selected ? 'cast-item-selected' : ''}`}
      onClick={onClick}
    >
      <CastThumbnail member={member} movie={movie} />
      <div class="cast-item-info">
        <div class="cast-item-name">{member.name || `#${member.index}`}</div>
        <div class="cast-item-type">{TYPE_LABELS[member.type] ?? 'Unknown'}</div>
      </div>
    </div>
  );
}

interface CastThumbnailProps {
  member: CastMember;
  movie: Movie;
}

function CastThumbnail({ member, movie }: CastThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (member.type !== CastMemberType.Bitmap || !canvasRef.current) return;

    const bm = member as BitmapCastMember;
    const imageData = movie.getBitmapImageData(bm);
    if (!imageData) return;

    const canvas = canvasRef.current;
    const thumbSize = 48;
    canvas.width = thumbSize;
    canvas.height = thumbSize;
    const ctx = canvas.getContext('2d')!;

    // Scale to fit
    const scale = Math.min(thumbSize / imageData.width, thumbSize / imageData.height);
    const w = Math.round(imageData.width * scale);
    const h = Math.round(imageData.height * scale);
    const x = Math.round((thumbSize - w) / 2);
    const y = Math.round((thumbSize - h) / 2);

    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, thumbSize, thumbSize);

    const tmp = new OffscreenCanvas(imageData.width, imageData.height);
    const tmpCtx = tmp.getContext('2d')!;
    tmpCtx.putImageData(imageData, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, x, y, w, h);
  }, [member, movie]);

  if (member.type === CastMemberType.Bitmap) {
    return <canvas ref={canvasRef} class="cast-thumb-canvas" width="48" height="48" />;
  }

  if (member.type === CastMemberType.Sound) {
    const sm = member as SoundCastMember;
    return (
      <div
        class="cast-thumb-icon cast-thumb-sound"
        onClick={(e) => {
          e.stopPropagation();
          if (sm.audioBuffer) {
            movie.audioManager.play(99, sm.audioBuffer);
          }
        }}
        title="Click to preview"
      >
        {TYPE_ICONS[member.type] ?? '?'}
      </div>
    );
  }

  return (
    <div class="cast-thumb-icon">
      {TYPE_ICONS[member.type] ?? '?'}
    </div>
  );
}
