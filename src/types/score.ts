import type { InkType } from './common.ts';

export interface SpriteData {
  scriptId: number;
  spriteType: number;
  foreColor: number;
  backColor: number;
  castId: number;
  ink: InkType;
  locH: number;
  locV: number;
  width: number;
  height: number;
  blend: number;
  trails: boolean;
  moveable: boolean;
  editable: boolean;
  puppet: boolean;
}

export interface FrameMainChannels {
  tempo: number;
  transitionId: number;
  sound1Id: number;
  sound2Id: number;
  paletteId: number;
  scriptId: number;
}

export interface Frame {
  index: number;
  mainChannels: FrameMainChannels;
  sprites: SpriteData[];
}

export interface Score {
  frames: Frame[];
  channelCount: number;
}

export interface ChannelState {
  visible: boolean;
  castMemberId: number;
  spriteType: number;
  ink: InkType;
  locH: number;
  locV: number;
  width: number;
  height: number;
  foreColor: number;
  backColor: number;
  blend: number;
  scriptId: number;
  trails: boolean;
  puppet: boolean;
  renderedImage: ImageBitmap | null;
  dirty: boolean;
}
