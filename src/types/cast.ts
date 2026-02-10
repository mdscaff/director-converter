import type { CastMemberType, Point, Rect, ScriptType } from './common.ts';

export interface CastMemberBase {
  index: number;
  resourceIndex: number;
  type: CastMemberType;
  name: string;
  scriptText: string;
  mediaResourceIndex: number;
}

export interface BitmapCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Bitmap;
  initialRect: Rect;
  regPoint: Point;
  bitsPerPixel: number;
  palette: number;
  pitch: number;
  imageData: ImageData | null;
}

export interface TextCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Text;
  initialRect: Rect;
  alignment: number;
  text: string;
  formattingRuns: TextFormattingRun[];
}

export interface TextFormattingRun {
  offset: number;
  fontId: number;
  fontSize: number;
  fontStyle: number;
  color: { r: number; g: number; b: number };
}

export interface SoundCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Sound;
  sampleRate: number;
  bitDepth: number;
  channels: number;
  audioBuffer: AudioBuffer | null;
}

export interface ShapeCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Shape;
  shapeType: number;
  initialRect: Rect;
  foreColor: number;
  backColor: number;
  lineSize: number;
  pattern: number;
  filled: boolean;
}

export interface ScriptCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Script;
  scriptType: ScriptType;
}

export interface ButtonCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Button;
  buttonType: number;
  text: string;
}

export interface TransitionCastMember extends CastMemberBase {
  type: typeof import('./common.ts').CastMemberType.Transition;
  transitionType: number;
  duration: number;
  chunkSize: number;
}

export interface GenericCastMember extends CastMemberBase {}

export type CastMember =
  | BitmapCastMember
  | TextCastMember
  | SoundCastMember
  | ShapeCastMember
  | ScriptCastMember
  | ButtonCastMember
  | TransitionCastMember
  | GenericCastMember;
