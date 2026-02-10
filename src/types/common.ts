export type Endian = 'big' | 'little';

export interface Rect {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface ResourceEntry {
  index: number;
  tag: string;
  size: number;
  offset: number;
  flags: number;
}

export interface KeyEntry {
  childIndex: number;
  parentIndex: number;
  childTag: string;
}

export interface MovieConfig {
  directorVersion: number;
  stageRect: Rect;
  bgColor: number;
  defaultPalette: number;
  tempo: number;
  stageColor: number;
}

export const CastMemberType = {
  Null: 0,
  Bitmap: 1,
  FilmLoop: 2,
  Text: 3,
  Palette: 4,
  Picture: 5,
  Sound: 6,
  Button: 7,
  Shape: 8,
  Movie: 9,
  DigitalVideo: 10,
  Script: 11,
  RTE: 12,
  Transition: 14,
} as const;
export type CastMemberType = (typeof CastMemberType)[keyof typeof CastMemberType];

export const InkType = {
  Copy: 0,
  Transparent: 1,
  Reverse: 2,
  Ghost: 3,
  NotCopy: 4,
  NotTransparent: 5,
  NotReverse: 6,
  NotGhost: 7,
  Matte: 8,
  Mask: 9,
  Blend: 32,
  AddPin: 33,
  Add: 34,
  SubtractPin: 35,
  BackgroundTransparent: 36,
  Lightest: 37,
  Subtract: 38,
  Darkest: 39,
} as const;
export type InkType = (typeof InkType)[keyof typeof InkType];

export const ScriptType = {
  Score: 1,
  Cast: 2,
  Movie: 3,
  Behavior: 4,
  Parent: 7,
} as const;
export type ScriptType = (typeof ScriptType)[keyof typeof ScriptType];

// Helper to get the label for CastMemberType values
const CAST_MEMBER_TYPE_NAMES: Record<number, string> = {};
for (const [key, val] of Object.entries(CastMemberType)) {
  CAST_MEMBER_TYPE_NAMES[val as number] = key;
}
export function castMemberTypeName(type: CastMemberType): string {
  return CAST_MEMBER_TYPE_NAMES[type] ?? 'Unknown';
}
