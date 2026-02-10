import { useRef, useEffect, useCallback } from 'preact/hooks';
import type { Score } from '../types/score.ts';

interface ScoreViewProps {
  score: Score | null;
  currentFrame: number;
  onSeek: (frame: number) => void;
}

export function ScoreView({ score, currentFrame, onSeek }: ScoreViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const draw = useCallback(() => {
    if (!canvasRef.current || !score || score.frames.length === 0) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d')!;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * devicePixelRatio;
    canvas.height = rect.height * devicePixelRatio;
    ctx.scale(devicePixelRatio, devicePixelRatio);

    const w = rect.width;
    const h = rect.height;
    const frameCount = score.frames.length;
    const frameWidth = Math.max(2, Math.min(12, w / frameCount));
    const channelHeight = 8;
    const maxChannels = Math.min(24, score.channelCount);
    const headerHeight = 20;

    // Background
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, w, h);

    // Frame numbers
    ctx.fillStyle = '#666';
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    const step = Math.max(1, Math.floor(40 / frameWidth));
    for (let i = 0; i < frameCount; i += step) {
      const x = i * frameWidth;
      if (x < w) {
        ctx.fillText(String(i + 1), x + frameWidth / 2, 12);
      }
    }

    // Channel rows
    for (let ch = 0; ch < maxChannels; ch++) {
      const y = headerHeight + ch * (channelHeight + 1);

      // Channel label
      ctx.fillStyle = '#444';
      ctx.fillRect(0, y, w, channelHeight);

      // Frame bars
      for (let f = 0; f < frameCount; f++) {
        const frame = score.frames[f];
        if (!frame || ch >= frame.sprites.length) continue;

        const sprite = frame.sprites[ch];
        if (sprite.castId > 0) {
          const x = f * frameWidth;
          // Hue based on cast member ID
          const hue = (sprite.castId * 37) % 360;
          ctx.fillStyle = `hsl(${hue}, 60%, 50%)`;
          ctx.fillRect(x, y, frameWidth - 1, channelHeight);
        }
      }
    }

    // Playback head
    const headX = currentFrame * frameWidth;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(headX, 0, frameWidth, h);
    ctx.fillStyle = '#fff';
    ctx.fillRect(headX, 0, 2, h);
  }, [score, currentFrame]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  const onClick = useCallback((e: MouseEvent) => {
    if (!canvasRef.current || !score || score.frames.length === 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const frameWidth = Math.max(2, Math.min(12, rect.width / score.frames.length));
    const frame = Math.floor(x / frameWidth);
    if (frame >= 0 && frame < score.frames.length) {
      onSeek(frame);
    }
  }, [score, onSeek]);

  return (
    <div class="score-view">
      <div class="score-view-header">Score Timeline</div>
      <canvas
        ref={canvasRef}
        class="score-view-canvas"
        onClick={onClick}
      />
    </div>
  );
}
