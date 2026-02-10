import { BinaryReader } from './binary-reader.ts';
import { CastMemberType, type Rect, type Point, ScriptType } from '../types/common.ts';
import type {
  CastMember,
  BitmapCastMember,
  TextCastMember,
  SoundCastMember,
  ShapeCastMember,
  ScriptCastMember,
  ButtonCastMember,
  TransitionCastMember,
  GenericCastMember,
} from '../types/cast.ts';

/**
 * Parse a CASt chunk for Director 4/5 files.
 *
 * D4/D5 CASt binary format:
 *   uint16  specificDataLen  (includes the memberType byte)
 *   uint32  commonInfoLen
 *   uint8   memberType       (1=Bitmap, 2=FilmLoop, 3=Field, 4=Palette,
 *                             6=Sound, 7=Button, 8=Shape, 11=Script,
 *                             12=Text, 14=Transition)
 *   [specificDataLen - 1 bytes of type-specific properties]
 *   [commonInfoLen bytes of common info: name, script text, etc.]
 */
export function parseCastMember(
  reader: BinaryReader,
  chunkOffset: number,
  chunkSize: number,
  resourceIndex: number,
  castIndex: number,
): CastMember {
  reader.seek(chunkOffset);

  if (chunkSize < 7) {
    return makeGeneric(castIndex, resourceIndex);
  }

  // D4/D5 CASt header
  const specificDataLen = reader.readUint16();
  const commonInfoLen = reader.readUint32();
  const memberType = reader.readUint8() as CastMemberType;

  const typeSpecificStart = reader.tell();
  const typeSpecificLen = specificDataLen - 1; // -1 for the memberType byte

  // Read type-specific properties
  let member: CastMember;

  switch (memberType) {
    case CastMemberType.Bitmap:
      member = parseBitmapMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    case CastMemberType.Text:
      member = parseTextMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    case CastMemberType.Sound:
      member = parseSoundMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    case CastMemberType.Shape:
      member = parseShapeMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    case CastMemberType.Script:
      member = parseScriptMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    case CastMemberType.Button:
      member = parseButtonMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    case CastMemberType.Transition:
      member = parseTransitionMember(reader, typeSpecificLen, castIndex, resourceIndex);
      break;
    default:
      member = makeGeneric(castIndex, resourceIndex, memberType);
      break;
  }

  // Seek past the type-specific data to the common info section
  reader.seek(typeSpecificStart + typeSpecificLen);

  // Read common member info (name, script text, etc.)
  if (commonInfoLen > 0) {
    readCommonInfo(reader, commonInfoLen, member);
  }

  return member;
}

/**
 * D4/D5 Bitmap type-specific data layout (after the memberType byte):
 *   byte  0:     u8 padding/flags (usually 0x00)
 *   bytes 1-2:   u16 pitchRaw (pitch = val & 0x0FFF; bit15 = compressed flag)
 *   bytes 3-10:  initialRect (4 × int16 BE: top, left, bottom, right)
 *   bytes 11-18: boundingRect (4 × int16 BE: top, left, bottom, right)
 *   bytes 19-22: regPoint (2 × int16 BE: y, x)
 *   bytes 23-24: u16 bitsPerPixel
 *   bytes 25-26: s16 palette
 */
function parseBitmapMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): BitmapCastMember {
  const member: BitmapCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Bitmap,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    initialRect: { top: 0, left: 0, bottom: 0, right: 0 },
    regPoint: { x: 0, y: 0 },
    bitsPerPixel: 8,
    palette: 0,
    pitch: 0,
    imageData: null,
  };

  if (dataLength < 3) return member;

  const startPos = reader.tell();

  // Skip padding byte
  reader.skip(1);

  // Pitch (with compression flags in upper bits)
  const pitchRaw = reader.readUint16();
  member.pitch = pitchRaw & 0x0FFF;

  // Initial rect (top, left, bottom, right)
  if (dataLength >= 11) {
    member.initialRect = readRect(reader);
  }

  // Bounding rect (skip - we don't need it currently)
  if (dataLength >= 19) {
    reader.skip(8); // skip bounding rect (4 × int16)
  }

  // Registration point
  if (dataLength >= 23) {
    member.regPoint = readPoint(reader);
  }

  // Bits per pixel
  if (dataLength >= 25) {
    member.bitsPerPixel = reader.readUint16();
    if (member.bitsPerPixel === 0) member.bitsPerPixel = 1;
  }

  // Palette
  if (dataLength >= 27) {
    member.palette = reader.readInt16();
  }

  // If pitch is 0, calculate from width and bpp
  if (member.pitch === 0) {
    const width = member.initialRect.right - member.initialRect.left;
    const rawPitch = Math.ceil((width * member.bitsPerPixel) / 8);
    member.pitch = rawPitch + (rawPitch % 2); // Pad to even
  }

  reader.seek(startPos + dataLength);
  return member;
}

function parseTextMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): TextCastMember {
  const member: TextCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Text,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    initialRect: { top: 0, left: 0, bottom: 0, right: 0 },
    alignment: 0,
    text: '',
    formattingRuns: [],
  };

  const startPos = reader.tell();

  if (dataLength >= 1) reader.skip(1); // padding
  if (dataLength >= 3) reader.skip(2); // flags/border
  if (dataLength >= 11) member.initialRect = readRect(reader);
  if (dataLength >= 13) member.alignment = reader.readInt16();

  reader.seek(startPos + dataLength);
  return member;
}

function parseSoundMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): SoundCastMember {
  const member: SoundCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Sound,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    sampleRate: 22050,
    bitDepth: 8,
    channels: 1,
    audioBuffer: null,
  };

  const startPos = reader.tell();
  // Sound properties are minimal in D4
  reader.seek(startPos + dataLength);
  return member;
}

function parseShapeMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): ShapeCastMember {
  const member: ShapeCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Shape,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    shapeType: 1,
    initialRect: { top: 0, left: 0, bottom: 0, right: 0 },
    foreColor: 0,
    backColor: 255,
    lineSize: 1,
    pattern: 0,
    filled: true,
  };

  const startPos = reader.tell();

  if (dataLength >= 1) reader.skip(1); // padding
  if (dataLength >= 3) member.shapeType = reader.readUint16();
  if (dataLength >= 11) member.initialRect = readRect(reader);
  if (dataLength >= 13) member.pattern = reader.readUint16();
  if (dataLength >= 14) member.foreColor = reader.readUint8();
  if (dataLength >= 15) member.backColor = reader.readUint8();
  if (dataLength >= 16) member.filled = reader.readUint8() !== 0;
  if (dataLength >= 17) member.lineSize = reader.readUint8();

  reader.seek(startPos + dataLength);
  return member;
}

function parseScriptMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): ScriptCastMember {
  const member: ScriptCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Script,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    scriptType: ScriptType.Score,
  };

  const startPos = reader.tell();

  if (dataLength >= 3) {
    reader.skip(1); // padding
    member.scriptType = reader.readUint16() as ScriptType;
  }

  reader.seek(startPos + dataLength);
  return member;
}

function parseButtonMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): ButtonCastMember {
  const member: ButtonCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Button,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    buttonType: 1,
    text: '',
  };

  const startPos = reader.tell();

  if (dataLength >= 3) {
    reader.skip(1); // padding
    member.buttonType = reader.readUint16();
  }

  reader.seek(startPos + dataLength);
  return member;
}

function parseTransitionMember(
  reader: BinaryReader,
  dataLength: number,
  castIndex: number,
  resourceIndex: number,
): TransitionCastMember {
  const member: TransitionCastMember = {
    index: castIndex,
    resourceIndex,
    type: CastMemberType.Transition,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
    transitionType: 0,
    duration: 250,
    chunkSize: 1,
  };

  const startPos = reader.tell();

  if (dataLength >= 3) {
    reader.skip(1); // padding
    member.chunkSize = reader.readUint16();
  }
  if (dataLength >= 5) member.transitionType = reader.readUint16();
  if (dataLength >= 9) member.duration = reader.readUint32();

  reader.seek(startPos + dataLength);
  return member;
}

function makeGeneric(castIndex: number, resourceIndex: number, type: CastMemberType = CastMemberType.Null): GenericCastMember {
  return {
    index: castIndex,
    resourceIndex,
    type,
    name: '',
    scriptText: '',
    mediaResourceIndex: -1,
  };
}

/**
 * D4/D5 Common Info section format:
 *   bytes 0-19:  Fixed 20-byte header (first uint32 = 0x14 = offset to variable section)
 *   byte  20-21: uint16 numEntries (number of variable-length data items)
 *   bytes 22+:   (numEntries + 1) × uint32 offsets forming an offset table
 *   After offsets: data items, each spanning from offset[i] to offset[i+1]
 *
 *   Item 0 = script text
 *   Item 1 = name
 *   Items 2+ = other properties
 */
function readCommonInfo(reader: BinaryReader, available: number, member: CastMember): void {
  if (available < 22) return; // Need at least header + numEntries

  const infoStart = reader.tell();

  try {
    // Skip the 20-byte fixed header
    reader.skip(20);

    // Number of variable-length data items
    const itemCount = reader.readUint16();
    if (itemCount === 0 || itemCount > 30) return;

    // Read offset table: (itemCount + 1) uint32 values
    const offsets: number[] = [];
    for (let i = 0; i <= itemCount; i++) {
      offsets.push(reader.readUint32());
    }

    const dataStart = reader.tell();

    // Item 0: script text (pascal string: first byte = length, then chars).
    // The length byte is only 8-bit (max 255); for longer scripts the chunk size is authoritative.
    if (itemCount >= 1 && offsets[1] > offsets[0]) {
      reader.seek(dataStart + offsets[0]);
      const chunkLen = offsets[1] - offsets[0];
      if (chunkLen > 1 && chunkLen < 100000) {
        reader.readUint8(); // skip pascal length byte (insufficient for scripts > 255 chars)
        const actualLen = chunkLen - 1; // rest of chunk is script text
        if (actualLen > 0) {
          member.scriptText = reader.readMacRomanString(actualLen);
        }
      }
    }

    // Item 1: name (pascal string: first byte = length, then chars)
    if (itemCount >= 2 && offsets[2] > offsets[1]) {
      reader.seek(dataStart + offsets[1]);
      const len = offsets[2] - offsets[1];
      if (len > 1 && len < 1000) {
        const strLen = reader.readUint8();
        const actualLen = Math.min(strLen, len - 1);
        if (actualLen > 0) {
          member.name = reader.readMacRomanString(actualLen);
        }
      }
    }
  } catch {
    // Common info parsing is best-effort
    reader.seek(infoStart + available);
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

function readPoint(reader: BinaryReader): Point {
  return {
    y: reader.readInt16(),
    x: reader.readInt16(),
  };
}
