import type { PlaybackState } from '../engine/score.ts';

interface ControlsProps {
  state: PlaybackState;
  currentFrame: number;
  totalFrames: number;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onSeek: (frame: number) => void;
  loop: boolean;
  onToggleLoop: () => void;
}

export function Controls({
  state,
  currentFrame,
  totalFrames,
  onPlay,
  onPause,
  onStop,
  onStepForward,
  onStepBackward,
  onSeek,
  loop,
  onToggleLoop,
}: ControlsProps) {
  return (
    <div class="controls">
      <div class="controls-buttons">
        <button
          class="controls-btn"
          onClick={onStepBackward}
          title="Step backward"
          disabled={totalFrames === 0}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
          </svg>
        </button>

        {state === 'playing' ? (
          <button class="controls-btn controls-btn-primary" onClick={onPause} title="Pause">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M6 4h4v16H6zm8 0h4v16h-4z" />
            </svg>
          </button>
        ) : (
          <button
            class="controls-btn controls-btn-primary"
            onClick={onPlay}
            title="Play"
            disabled={totalFrames === 0}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </button>
        )}

        <button
          class="controls-btn"
          onClick={onStop}
          title="Stop"
          disabled={state === 'stopped'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="6" width="12" height="12" />
          </svg>
        </button>

        <button
          class="controls-btn"
          onClick={onStepForward}
          title="Step forward"
          disabled={totalFrames === 0}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
          </svg>
        </button>

        <button
          class={`controls-btn ${loop ? 'controls-btn-active' : ''}`}
          onClick={onToggleLoop}
          title={loop ? 'Loop: ON' : 'Loop: OFF'}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M17 1l4 4-4 4" />
            <path d="M3 11V9a4 4 0 0 1 4-4h14" />
            <path d="M7 23l-4-4 4-4" />
            <path d="M21 13v2a4 4 0 0 1-4 4H3" />
          </svg>
        </button>
      </div>

      <div class="controls-scrubber">
        <input
          type="range"
          min="0"
          max={Math.max(0, totalFrames - 1)}
          value={currentFrame}
          onInput={(e) => onSeek(parseInt((e.target as HTMLInputElement).value, 10))}
          disabled={totalFrames === 0}
          class="controls-slider"
        />
        <span class="controls-frame-display">
          {totalFrames > 0
            ? `${currentFrame + 1} / ${totalFrames}`
            : 'No frames'}
        </span>
      </div>
    </div>
  );
}
