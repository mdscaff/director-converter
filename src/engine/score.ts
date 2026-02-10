import { CastMemberType } from '../types/common.ts';
import type { Frame, SpriteData } from '../types/score.ts';
import type { BitmapCastMember, ShapeCastMember, TextCastMember } from '../types/cast.ts';
import { Movie } from './movie.ts';
import { Stage } from './stage.ts';

export type PlaybackState = 'stopped' | 'playing' | 'paused';

export interface ScoreEngineCallbacks {
  onFrameChange?: (frame: number, total: number) => void;
  onStateChange?: (state: PlaybackState) => void;
}

export class ScoreEngine {
  private movie: Movie;
  private stage: Stage;
  private currentFrame: number = 0;
  private state: PlaybackState = 'stopped';
  private animFrameId: number = 0;
  private lastFrameTime: number = 0;
  private callbacks: ScoreEngineCallbacks;
  private loop: boolean = true;

  constructor(movie: Movie, stage: Stage, callbacks: ScoreEngineCallbacks = {}) {
    this.movie = movie;
    this.stage = stage;
    this.callbacks = callbacks;
  }

  get playing(): boolean {
    return this.state === 'playing';
  }

  get frameIndex(): number {
    return this.currentFrame;
  }

  get frameCount(): number {
    return this.movie.score.frames.length;
  }

  get playbackState(): PlaybackState {
    return this.state;
  }

  setLoop(loop: boolean): void {
    this.loop = loop;
  }

  play(): void {
    if (this.state === 'playing') return;
    this.state = 'playing';
    this.callbacks.onStateChange?.('playing');
    this.movie.audioManager.resume();
    this.lastFrameTime = performance.now();
    this.tick();
  }

  pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.callbacks.onStateChange?.('paused');
    cancelAnimationFrame(this.animFrameId);
  }

  stop(): void {
    this.state = 'stopped';
    this.callbacks.onStateChange?.('stopped');
    cancelAnimationFrame(this.animFrameId);
    this.currentFrame = 0;
    this.renderFrame();
  }

  stepForward(): void {
    if (this.state === 'playing') this.pause();
    this.currentFrame = Math.min(this.currentFrame + 1, this.frameCount - 1);
    this.renderFrame();
  }

  stepBackward(): void {
    if (this.state === 'playing') this.pause();
    this.currentFrame = Math.max(this.currentFrame - 1, 0);
    this.renderFrame();
  }

  goToFrame(n: number): void {
    this.currentFrame = Math.max(0, Math.min(n, this.frameCount - 1));
    this.renderFrame();
  }

  renderFrame(): void {
    if (this.frameCount === 0) {
      this.stage.clear(this.movie.bgColorCSS);
      this.callbacks.onFrameChange?.(0, 0);
      return;
    }

    const frame = this.movie.score.frames[this.currentFrame];
    if (!frame) return;

    this.stage.clear(this.movie.bgColorCSS);
    this.renderSprites(frame);
    this.callbacks.onFrameChange?.(this.currentFrame, this.frameCount);
  }

  private tick = (): void => {
    if (this.state !== 'playing') return;

    const now = performance.now();
    const tempo = this.getTempoForFrame();
    const frameDuration = 1000 / tempo;

    if (now - this.lastFrameTime >= frameDuration) {
      this.lastFrameTime = now;
      this.renderFrame();
      this.advanceFrame();
    }

    this.animFrameId = requestAnimationFrame(this.tick);
  };

  private advanceFrame(): void {
    this.currentFrame++;
    if (this.currentFrame >= this.frameCount) {
      if (this.loop) {
        this.currentFrame = 0;
      } else {
        this.currentFrame = this.frameCount - 1;
        this.pause();
      }
    }
  }

  private getTempoForFrame(): number {
    const frame = this.movie.score.frames[this.currentFrame];
    if (!frame) return this.movie.config.tempo || 15;

    const tempo = frame.mainChannels.tempo;
    if (tempo <= 0) return this.movie.config.tempo || 15;
    if (tempo <= 120) return tempo;
    // Other tempo modes (wait for click, wait for sound, delay)
    // For now, just use default
    return this.movie.config.tempo || 15;
  }

  private renderSprites(frame: Frame): void {
    // Render sprites in order (channel 0 = back, higher = front)
    for (const sprite of frame.sprites) {
      if (sprite.castId <= 0 || sprite.spriteType === 0) continue;
      this.renderSprite(sprite);
    }
  }

  private renderSprite(sprite: SpriteData): void {
    const castMember = this.movie.getCastMember(sprite.castId);
    if (!castMember) return;

    switch (castMember.type) {
      case CastMemberType.Bitmap: {
        const bm = castMember as BitmapCastMember;
        const imageData = this.movie.getBitmapImageData(bm);
        if (imageData) {
          // Account for registration point
          const x = sprite.locH - bm.regPoint.x;
          const y = sprite.locV - bm.regPoint.y;
          const w = sprite.width > 0 ? sprite.width : imageData.width;
          const h = sprite.height > 0 ? sprite.height : imageData.height;
          this.stage.drawSprite(imageData, x, y, w, h, sprite.ink, sprite.blend);
        }
        break;
      }

      case CastMemberType.Shape: {
        const shape = castMember as ShapeCastMember;
        const colors = this.movie.getShapeColors(shape);
        const w = sprite.width > 0 ? sprite.width :
          (shape.initialRect.right - shape.initialRect.left);
        const h = sprite.height > 0 ? sprite.height :
          (shape.initialRect.bottom - shape.initialRect.top);
        this.stage.drawShape(
          shape.shapeType,
          sprite.locH, sprite.locV,
          w, h,
          colors.foreColor, colors.backColor,
          shape.lineSize, shape.filled,
        );
        break;
      }

      case CastMemberType.Text:
      case CastMemberType.Button: {
        const tm = castMember as TextCastMember;
        const html = this.movie.getTextHTML(tm);
        const w = sprite.width > 0 ? sprite.width :
          (tm.initialRect.right - tm.initialRect.left);
        const h = sprite.height > 0 ? sprite.height :
          (tm.initialRect.bottom - tm.initialRect.top);
        this.stage.drawText(html, sprite.locH, sprite.locV, w, h);
        break;
      }
    }
  }
}
