import { useEffect, useRef } from 'preact/hooks';
import type { Stage } from '../engine/stage.ts';

interface StageViewProps {
  stage: Stage | null;
}

export function StageView({ stage }: StageViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!stage || !containerRef.current) return;

    // Clear previous canvas
    containerRef.current.innerHTML = '';

    // Style and append the stage canvas
    stage.canvas.style.imageRendering = 'pixelated';
    stage.canvas.style.maxWidth = '100%';
    stage.canvas.style.maxHeight = '100%';
    stage.canvas.style.objectFit = 'contain';

    containerRef.current.appendChild(stage.canvas);
  }, [stage]);

  if (!stage) {
    return (
      <div class="stage-placeholder">
        <div class="stage-placeholder-text">No movie loaded</div>
      </div>
    );
  }

  return (
    <div class="stage-view" ref={containerRef} />
  );
}
