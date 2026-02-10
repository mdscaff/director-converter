import { BinaryReader } from './binary-reader.ts';
import type { MovieConfig, Rect } from '../types/common.ts';

export function parseConfig(reader: BinaryReader, chunkOffset: number, chunkSize: number, tag: string): MovieConfig {
  reader.seek(chunkOffset);

  const config: MovieConfig = {
    directorVersion: 0,
    stageRect: { top: 0, left: 0, bottom: 480, right: 640 },
    bgColor: 255,
    defaultPalette: -1, // Default to Mac System palette
    tempo: 15,
    stageColor: 0xFFFF,
  };

  if (tag === 'VWCF') {
    parseVWCF(reader, chunkSize, config);
  } else if (tag === 'DRCF') {
    parseDRCF(reader, chunkSize, config);
  }

  return config;
}

/**
 * VWCF config chunk layout (Director 3/4):
 *
 * Based on ScummVM Director engine (cast.cpp loadConfig):
 *   offset 0:  uint16  len (total config length)
 *   offset 2:  uint16  fileVersion
 *   offset 4:  rect    stageRect (4 × int16: top, left, bottom, right)
 *   offset 12: uint16  castArrayStart
 *   offset 14: uint16  castArrayEnd
 *   offset 16: uint8   readRate (tempo in fps)
 *   offset 17: uint8   lightswitch
 *   offset 18: int16   unk1
 *   offset 20: uint16  commentFont
 *   offset 22: uint16  commentSize
 *   offset 24: uint16  commentStyle
 *   offset 26: uint16  stageColor (palette index for stage background)
 *   offset 28: uint16  bitDepth
 *   offset 30: uint8   field17
 *   offset 31: uint8   field18
 *   offset 32: uint16  field_32
 *   offset 34: int32   field_34
 *   offset 36: uint16  version (again)
 *   offset 38: uint16  field_38
 *   [D4+ extended fields follow from offset 40...]
 *   offset 68: int16   defaultPalette (D4)
 */
function parseVWCF(reader: BinaryReader, size: number, config: MovieConfig): void {
  if (size < 4) return;

  const len = reader.readUint16();       // offset 0
  void len;
  config.directorVersion = reader.readUint16(); // offset 2

  if (size >= 12) {
    config.stageRect = readRect(reader); // offset 4-11
  }

  if (size >= 14) reader.skip(2);        // offset 12: castArrayStart
  if (size >= 16) reader.skip(2);        // offset 14: castArrayEnd

  if (size >= 17) {
    config.tempo = reader.readUint8();   // offset 16: readRate
    if (config.tempo === 0) config.tempo = 15;
  }
  if (size >= 18) reader.skip(1);        // offset 17: lightswitch
  if (size >= 20) reader.skip(2);        // offset 18: unk1
  if (size >= 22) reader.skip(2);        // offset 20: commentFont
  if (size >= 24) reader.skip(2);        // offset 22: commentSize
  if (size >= 26) reader.skip(2);        // offset 24: commentStyle

  if (size >= 28) {
    config.stageColor = reader.readUint16(); // offset 26: stageColor
    config.bgColor = config.stageColor;
  }

  if (size >= 30) reader.skip(2);        // offset 28: bitDepth
  if (size >= 32) reader.skip(2);        // offset 30-31: field17, field18
  if (size >= 34) reader.skip(2);        // offset 32: field_32
  if (size >= 38) reader.skip(4);        // offset 34: field_34 (int32)
  if (size >= 40) reader.skip(2);        // offset 36: version again
  if (size >= 42) reader.skip(2);        // offset 38: field_38

  // D4+ extended fields (version >= 0x45d)
  if (size >= 46) reader.skip(4);        // offset 40: field_40 (int32? or int16 + int16)
  if (size >= 48) reader.skip(2);        // offset 44-45
  if (size >= 50) reader.skip(2);        // offset 46-47
  if (size >= 52) reader.skip(2);        // offset 48-49: frameRate
  if (size >= 54) reader.skip(2);        // offset 50-51: platformID
  if (size >= 56) reader.skip(2);        // offset 52-53: protection
  if (size >= 60) reader.skip(4);        // offset 54-57: field29
  if (size >= 64) reader.skip(4);        // offset 58-61: checksum

  // D4-specific palette fields
  if (size >= 66) reader.skip(2);        // offset 62-63: field30
  if (size >= 68) reader.skip(2);        // offset 64-65: (padding/other)
  if (size >= 70) {
    config.defaultPalette = reader.readInt16(); // offset 68: defaultPalette
  }
}

function parseDRCF(reader: BinaryReader, size: number, config: MovieConfig): void {
  // DRCF is used in Director 5+
  if (size < 2) return;

  const len = reader.readUint16();
  void len;

  if (size >= 4) config.directorVersion = reader.readUint16();
  if (size >= 12) config.stageRect = readRect(reader);

  // Skip to min cast member
  if (size >= 14) reader.skip(2);
  // Max cast member
  if (size >= 16) reader.skip(2);
  // Tempo
  if (size >= 17) {
    config.tempo = reader.readUint8();
    if (config.tempo === 0) config.tempo = 15;
  }
  // BG lighting
  if (size >= 18) reader.skip(1);
  // Field 1
  if (size >= 20) reader.skip(2);
  // Comment font
  if (size >= 22) reader.skip(2);
  // Comment size
  if (size >= 24) reader.skip(2);
  // Comment style
  if (size >= 26) reader.skip(2);
  // Stage color index
  if (size >= 28) {
    config.stageColor = reader.readUint16();
    config.bgColor = config.stageColor;
  }
  // Default palette
  if (size >= 30) {
    config.defaultPalette = reader.readInt16();
  }
}

function readRect(reader: BinaryReader): Rect {
  return {
    top: reader.readInt16(),
    left: reader.readInt16(),
    bottom: reader.readInt16(),
    right: reader.readInt16(),
  };
}
