import { BinaryReader } from './binary-reader.ts';
import { InkType } from '../types/common.ts';
import type { Score, Frame, SpriteData, FrameMainChannels } from '../types/score.ts';

/**
 * Director 4/5 score channel sizes.
 * The VWSC score data uses delta-compressed frames with these channel sizes:
 *   Main channels: 20 bytes (tempo, palette, transition, sounds, script)
 *   Sprite channels: 20 bytes each
 *
 * Frame buffer layout:
 *   [0..19]                    = main channels
 *   [20..39]                   = sprite channel 0
 *   [40..59]                   = sprite channel 1
 *   ... up to 48 sprite channels max
 */
const D4_MAIN_CHANNEL_SIZE = 20;
const D4_SPRITE_CHANNEL_SIZE = 20;
const D4_MAX_SPRITES = 48;
const D4_FRAME_DATA_SIZE = D4_MAIN_CHANNEL_SIZE + (D4_MAX_SPRITES * D4_SPRITE_CHANNEL_SIZE);

export function parseScore(reader: BinaryReader, chunkOffset: number, chunkSize: number): Score {
  reader.seek(chunkOffset);

  const score: Score = {
    frames: [],
    channelCount: D4_MAX_SPRITES,
  };

  if (chunkSize < 4) return score;

  // Score header
  const totalLength = reader.readUint32();
  void totalLength;

  // Header size (seek target for frame data)
  const headerSize = reader.readUint32();

  // Seek to where frame data begins (headerSize is absolute within the score stream)
  // The "stream" starts at chunkOffset, so frame data is at chunkOffset + headerSize
  reader.seek(chunkOffset + headerSize);

  // Frame data follows - stored as delta-compressed frames
  // Each frame: uint16 frameSize, then series of channel deltas
  const frameBuffer = new Uint8Array(D4_FRAME_DATA_SIZE);
  const endOffset = chunkOffset + chunkSize;

  while (reader.tell() < endOffset && reader.remaining() >= 2) {
    const frameSize = reader.readUint16();
    if (frameSize === 0) break;

    const frameEnd = reader.tell() + frameSize - 2;

    // Apply delta changes to frame buffer
    while (reader.tell() < frameEnd && reader.remaining() >= 4) {
      const channelSize = reader.readUint16();
      const channelOffset = reader.readUint16();

      if (channelSize === 0) break;

      // Read delta data into frame buffer
      for (let i = 0; i < channelSize && reader.remaining() > 0; i++) {
        const byteOffset = channelOffset + i;
        if (byteOffset < D4_FRAME_DATA_SIZE) {
          frameBuffer[byteOffset] = reader.readUint8();
        } else {
          reader.skip(1); // skip overflow
        }
      }
    }

    reader.seek(frameEnd);

    // Parse frame buffer into structured data
    const frame = parseFrameBuffer(frameBuffer, score.frames.length);
    score.frames.push(frame);
  }

  return score;
}

function parseFrameBuffer(buffer: Uint8Array, frameIndex: number): Frame {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);

  // Parse main channels from first 20 bytes
  const mainChannels = parseMainChannels(view);

  // Parse sprite channels starting at offset 20
  const sprites: SpriteData[] = [];

  for (let i = 0; i < D4_MAX_SPRITES; i++) {
    const offset = D4_MAIN_CHANNEL_SIZE + (i * D4_SPRITE_CHANNEL_SIZE);
    if (offset + D4_SPRITE_CHANNEL_SIZE > buffer.length) break;
    const sprite = parseSpriteChannel(view, offset);
    sprites.push(sprite);
  }

  return {
    index: frameIndex,
    mainChannels,
    sprites,
  };
}

/**
 * D4 main channels (20 bytes):
 *   byte 0:     tempo mode/value
 *   byte 1:     flags
 *   bytes 2-3:  transitionId (int16 BE)
 *   bytes 4-5:  sound1 castId (int16 BE)
 *   bytes 6-7:  sound2 castId (int16 BE)
 *   bytes 8-9:  scriptId (int16 BE)
 *   bytes 10-11: paletteId (int16 BE)
 *   bytes 12-19: other flags/reserved
 */
function parseMainChannels(view: DataView): FrameMainChannels {
  return {
    tempo: view.getUint8(0),
    transitionId: safeGetInt16(view, 2),
    sound1Id: safeGetInt16(view, 4),
    sound2Id: safeGetInt16(view, 6),
    scriptId: safeGetInt16(view, 8),
    paletteId: safeGetInt16(view, 10),
  };
}

/**
 * D4 Sprite channel (20 bytes):
 * Based on ScummVM Director engine (frame.cpp readSpriteDataD4):
 *   byte  0:    scriptId (uint8)
 *   byte  1:    spriteType (uint8)
 *   byte  2:    foreColor (uint8)
 *   byte  3:    backColor (uint8)
 *   byte  4:    thickness (uint8)
 *   byte  5:    ink data (uint8) - lower 6 bits = ink, bit6 = trails, bit7 = moveable
 *   bytes 6-7:  castId (uint16 BE) - references CAS* slot number
 *   bytes 8-9:  startPoint.y / locV (uint16 BE) - vertical position
 *   bytes 10-11: startPoint.x / locH (uint16 BE) - horizontal position
 *   bytes 12-13: height (uint16 BE)
 *   bytes 14-15: width (uint16 BE)
 *   bytes 16-17: scriptId2 (uint16 BE) - secondary script reference
 *   byte  18:   colorCode (uint8)
 *   byte  19:   blendAmount (uint8)
 */
function parseSpriteChannel(view: DataView, offset: number): SpriteData {
  const scriptIdByte = safeGetUint8(view, offset);
  const spriteTypeByte = safeGetUint8(view, offset + 1);
  const foreColor = safeGetUint8(view, offset + 2);
  const backColor = safeGetUint8(view, offset + 3);
  // byte 4: thickness (skip)
  const inkByte = safeGetUint8(view, offset + 5);
  const castId = safeGetUint16(view, offset + 6);
  const locV = safeGetInt16(view, offset + 8);   // Y position
  const locH = safeGetInt16(view, offset + 10);  // X position
  const height = safeGetInt16(view, offset + 12);
  const width = safeGetInt16(view, offset + 14);
  const scriptId2 = safeGetUint16(view, offset + 16);
  // byte 18: colorCode
  const blendAmount = safeGetUint8(view, offset + 19);

  // The actual sprite is "active" when castId > 0
  const spriteType = castId > 0 ? 1 : 0;

  // Ink mode from the ink byte
  const ink = (inkByte & 0x3F) as InkType;
  const trails = (inkByte & 0x40) !== 0;
  const moveable = (inkByte & 0x80) !== 0;

  // Use scriptIdByte or scriptId2 (whichever is non-zero)
  const scriptId = scriptId2 > 0 ? scriptId2 : scriptIdByte;

  return {
    scriptId,
    spriteType,
    foreColor,
    backColor,
    castId,
    ink,
    locH,
    locV,
    width,
    height,
    blend: blendAmount === 0 ? 100 : blendAmount,
    trails,
    moveable,
    editable: false,
    puppet: false,
  };
}

function safeGetInt16(view: DataView, offset: number): number {
  if (offset + 2 > view.byteLength) return 0;
  return view.getInt16(offset, false); // big-endian
}

function safeGetUint16(view: DataView, offset: number): number {
  if (offset + 2 > view.byteLength) return 0;
  return view.getUint16(offset, false); // big-endian
}

function safeGetUint8(view: DataView, offset: number): number {
  if (offset >= view.byteLength) return 0;
  return view.getUint8(offset);
}
