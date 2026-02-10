import { useEffect, useRef } from 'preact/hooks';
import type { CastMember, BitmapCastMember } from '../types/cast.ts';
import { CastMemberType } from '../types/common.ts';
import type { Movie } from '../engine/movie.ts';

interface CastPreviewProps {
  member: CastMember | null;
  movie: Movie;
}

export function CastPreview({ member, movie }: CastPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvasRef.current || !member) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;

    if (member.type === CastMemberType.Bitmap) {
      const bm = member as BitmapCastMember;
      const imageData = movie.getBitmapImageData(bm);
      if (!imageData) {
        canvas.width = 200;
        canvas.height = 100;
        ctx.fillStyle = '#1a1a1a';
        ctx.fillRect(0, 0, 200, 100);
        ctx.fillStyle = '#888';
        ctx.font = '14px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('No image data', 100, 55);
        return;
      }

      canvas.width = imageData.width;
      canvas.height = imageData.height;
      ctx.putImageData(imageData, 0, 0);
    } else {
      canvas.width = 300;
      canvas.height = 100;
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(0, 0, 300, 100);
      ctx.fillStyle = '#888';
      ctx.font = '14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${member.name || '#' + member.index}`, 150, 40);
      ctx.fillStyle = '#555';
      ctx.font = '12px monospace';
      ctx.fillText('(not a bitmap)', 150, 65);
    }
  }, [member, movie]);

  if (!member) {
    return (
      <div class="cast-preview-empty">
        <div class="cast-preview-empty-text">Select a cast member to preview</div>
      </div>
    );
  }

  const name = member.name || `#${member.index}`;

  return (
    <div class="cast-preview">
      <div class="cast-preview-canvas-wrap">
        <canvas
          ref={canvasRef}
          class="cast-preview-canvas"
          title={`Right-click to save "${name}" as PNG`}
        />
      </div>
      <div class="cast-preview-label">{name}</div>
    </div>
  );
}
