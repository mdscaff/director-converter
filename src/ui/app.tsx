import { useState, useCallback, useRef } from 'preact/hooks';
import { FileLoader } from './file-loader.tsx';
import { StageView } from './stage-view.tsx';
import { CastPreview } from './cast-preview.tsx';
import { Controls } from './controls.tsx';
import { CastBrowser } from './cast-browser.tsx';
import { Inspector } from './inspector.tsx';
import { ScoreView } from './score-view.tsx';
import { parseDirectorFile } from '../parser/rifx-parser.ts';
import { Movie } from '../engine/movie.ts';
import { Stage } from '../engine/stage.ts';
import { ScoreEngine, type PlaybackState } from '../engine/score.ts';
import type { CastMember } from '../types/cast.ts';

export function App() {
  const [movie, setMovie] = useState<Movie | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [playbackState, setPlaybackState] = useState<PlaybackState>('stopped');
  const [currentFrame, setCurrentFrame] = useState(0);
  const [totalFrames, setTotalFrames] = useState(0);
  const [selectedCastIndex, setSelectedCastIndex] = useState(-1);
  const [loop, setLoop] = useState(true);
  const scoreEngineRef = useRef<ScoreEngine | null>(null);

  const onFileLoaded = useCallback((buffer: ArrayBuffer, name: string) => {
    setError('');
    setFileName(name);

    try {
      const parsed = parseDirectorFile(buffer);

      console.log('Parsed Director file:', {
        endian: parsed.endian,
        codec: parsed.codec,
        resources: parsed.resources.length,
        castMembers: parsed.castMembers.length,
        frames: parsed.score.frames.length,
        config: parsed.config,
      });

      const movieObj = new Movie(parsed, buffer);
      const stageObj = new Stage(movieObj.stageWidth, movieObj.stageHeight);

      const engine = new ScoreEngine(movieObj, stageObj, {
        onFrameChange: (frame, total) => {
          setCurrentFrame(frame);
          setTotalFrames(total);
        },
        onStateChange: (state) => {
          setPlaybackState(state);
        },
      });

      engine.setLoop(loop);

      // Stop previous engine
      scoreEngineRef.current?.stop();
      scoreEngineRef.current = engine;

      setMovie(movieObj);
      setStage(stageObj);
      setTotalFrames(movieObj.score.frames.length);
      setCurrentFrame(0);
      setPlaybackState('stopped');
      setSelectedCastIndex(-1);

      // Render first frame
      engine.renderFrame();
    } catch (e) {
      console.error('Failed to parse Director file:', e);
      setError(e instanceof Error ? e.message : 'Failed to parse file');
      setMovie(null);
      setStage(null);
    }
  }, [loop]);

  const onPlay = useCallback(() => {
    scoreEngineRef.current?.play();
  }, []);

  const onPause = useCallback(() => {
    scoreEngineRef.current?.pause();
  }, []);

  const onStop = useCallback(() => {
    scoreEngineRef.current?.stop();
  }, []);

  const onStepForward = useCallback(() => {
    scoreEngineRef.current?.stepForward();
  }, []);

  const onStepBackward = useCallback(() => {
    scoreEngineRef.current?.stepBackward();
  }, []);

  const onSeek = useCallback((frame: number) => {
    scoreEngineRef.current?.goToFrame(frame);
  }, []);

  const onToggleLoop = useCallback(() => {
    setLoop(prev => {
      const newVal = !prev;
      scoreEngineRef.current?.setLoop(newVal);
      return newVal;
    });
  }, []);

  const selectedMember: CastMember | null = movie?.castMembers.find(
    m => m.index === selectedCastIndex
  ) ?? null;

  return (
    <div class="app">
      <header class="app-header">
        <div class="app-title">
          <span class="app-logo">Director Converter</span>
          {fileName && <span class="app-filename">{fileName}</span>}
          <label class="header-open-btn">
            Open
            <input
              type="file"
              accept=".dir,.dxr,.cst"
              onChange={(e) => {
                const file = (e.target as HTMLInputElement).files?.[0];
                if (file) {
                  file.arrayBuffer().then(buf => onFileLoaded(buf, file.name));
                }
                (e.target as HTMLInputElement).value = '';
              }}
              style="display:none"
            />
          </label>
        </div>
        {movie && (
          <div class="app-info">
            {movie.stageWidth}x{movie.stageHeight} | {movie.castMembers.length} cast | {movie.score.frames.length} frames
          </div>
        )}
      </header>

      {error && (
        <div class="app-error">
          Error: {error}
        </div>
      )}

      {!movie ? (
        <div class="app-welcome">
          <FileLoader onFileLoaded={onFileLoaded} />
        </div>
      ) : (
        <div class="app-content">
          <div class="app-main">
            <div class="app-stage-container">
              {selectedMember ? (
                <CastPreview member={selectedMember} movie={movie} />
              ) : (
                <StageView stage={stage} />
              )}
            </div>

            <Controls
              state={playbackState}
              currentFrame={currentFrame}
              totalFrames={totalFrames}
              onPlay={onPlay}
              onPause={onPause}
              onStop={onStop}
              onStepForward={onStepForward}
              onStepBackward={onStepBackward}
              onSeek={onSeek}
              loop={loop}
              onToggleLoop={onToggleLoop}
            />

            <ScoreView
              score={movie.score}
              currentFrame={currentFrame}
              onSeek={onSeek}
            />
          </div>

          <div class="app-sidebar-right">
            <CastBrowser
              movie={movie}
              selectedIndex={selectedCastIndex}
              onSelect={setSelectedCastIndex}
            />
            <Inspector member={selectedMember} />
          </div>

        </div>
      )}
    </div>
  );
}
