import { BinaryReader } from './binary-reader.ts';
import { parseMmap } from './mmap-parser.ts';
import { parseKeyTable } from './key-parser.ts';
import { parseConfig } from './config-parser.ts';
import { parseCastMember } from './cast-parser.ts';
import { parseScore } from './score-parser.ts';
import type { ResourceEntry, KeyEntry, MovieConfig } from '../types/common.ts';
import type { CastMember } from '../types/cast.ts';
import type { Score } from '../types/score.ts';

export interface ParsedMovie {
  endian: 'big' | 'little';
  codec: string;
  resources: ResourceEntry[];
  keyMap: KeyEntry[];
  config: MovieConfig;
  castMembers: CastMember[];
  score: Score;
}

export function parseDirectorFile(buffer: ArrayBuffer): ParsedMovie {
  const reader = new BinaryReader(buffer);

  // 1. Read magic to determine endianness
  const magic = reader.readFourCC();
  let littleEndian: boolean;
  if (magic === 'RIFX') {
    littleEndian = false;
  } else if (magic === 'XFIR') {
    littleEndian = true;
  } else {
    throw new Error(`Not a Director file: invalid magic "${magic}"`);
  }
  reader.littleEndian = littleEndian;

  // 2. Read container length and codec
  reader.readUint32(); // container length
  const codec = reader.readFourCC();
  if (codec !== 'MV93' && codec !== 'MC95' && codec !== 'MV95') {
    console.warn(`Unexpected codec: "${codec}", attempting to parse anyway`);
  }

  // 3. Read imap chunk
  const imapTag = reader.readFourCC();
  const imapSize = reader.readUint32();
  if (imapTag !== 'imap') {
    throw new Error(`Expected imap chunk, got "${imapTag}"`);
  }

  // imap contains one uint32: offset to mmap
  const imapStart = reader.tell();
  reader.skip(4); // skip count
  const mmapOffset = reader.readUint32();
  reader.seek(imapStart + imapSize);

  // 4. Seek to mmap and parse resource table
  reader.seek(mmapOffset);
  const mmapTag = reader.readFourCC();
  const mmapSize = reader.readUint32();
  if (mmapTag !== 'mmap') {
    throw new Error(`Expected mmap chunk at offset ${mmapOffset}, got "${mmapTag}"`);
  }

  const resources = parseMmap(reader, reader.tell(), mmapSize);

  // 5. Find and parse KEY* chunk
  let keyMap: KeyEntry[] = [];
  const keyResource = resources.find(r => r.tag === 'KEY*');
  if (keyResource) {
    reader.seek(keyResource.offset);
    const keyTag = reader.readFourCC();
    const keySize = reader.readUint32();
    if (keyTag === 'KEY*') {
      keyMap = parseKeyTable(reader, reader.tell(), keySize);
    }
  }

  // 6. Find and parse config chunk (VWCF or DRCF)
  let config: MovieConfig = {
    directorVersion: 0,
    stageRect: { top: 0, left: 0, bottom: 480, right: 640 },
    bgColor: 255,
    defaultPalette: 0,
    tempo: 15,
    stageColor: 0xFFFF,
  };

  for (const tag of ['DRCF', 'VWCF']) {
    const cfgResource = resources.find(r => r.tag === tag);
    if (cfgResource) {
      reader.seek(cfgResource.offset);
      const cfgTag = reader.readFourCC();
      const cfgSize = reader.readUint32();
      if (cfgTag === tag) {
        config = parseConfig(reader, reader.tell(), cfgSize, tag);
      }
      break;
    }
  }

  // 7. Parse CAS* (cast ordering table) to get slot-to-resource mapping
  const casStarResource = resources.find(r => r.tag === 'CAS*');
  const castSlotMap = new Map<number, number>(); // slot number -> resource index
  if (casStarResource) {
    reader.seek(casStarResource.offset);
    const casTag = reader.readFourCC();
    const casSize = reader.readUint32();
    if (casTag === 'CAS*') {
      const numSlots = Math.floor(casSize / 4);
      for (let i = 0; i < numSlots; i++) {
        const resIndex = reader.readUint32();
        if (resIndex > 0) {
          castSlotMap.set(i + 1, resIndex); // slots are 1-based
        }
      }
    }
  }

  // 8. Parse all CASt members
  const castResources = resources.filter(r => r.tag === 'CASt');
  const castMembers: CastMember[] = [];

  for (const castRes of castResources) {
    reader.seek(castRes.offset);
    const castTag = reader.readFourCC();
    const castSize = reader.readUint32();

    if (castTag === 'CASt') {
      // Find the CAS* slot number for this resource index
      let slotNumber = 0;
      for (const [slot, resIdx] of castSlotMap) {
        if (resIdx === castRes.index) {
          slotNumber = slot;
          break;
        }
      }

      const member = parseCastMember(reader, reader.tell(), castSize, castRes.index, slotNumber);

      // Resolve media resources via KEY* table
      // A CASt member can own multiple media resources (BITD, STXT, sndS, THUM, etc.)
      // We want the primary media resource (BITD for bitmaps, STXT for text, sndS for sounds)
      for (const keyEntry of keyMap) {
        if (keyEntry.parentIndex === castRes.index) {
          const mediaTag = keyEntry.childTag;
          // Assign the first relevant media resource
          if (
            mediaTag === 'BITD' ||
            mediaTag === 'STXT' ||
            mediaTag === 'TEXT' ||
            mediaTag === 'sndS' ||
            mediaTag === 'snd '
          ) {
            member.mediaResourceIndex = keyEntry.childIndex;
            break; // Take the first matching media resource
          }
        }
      }

      castMembers.push(member);
    }
  }

  // 9. Parse score
  let score: Score = { frames: [], channelCount: 48 };
  const scoreResource = resources.find(r => r.tag === 'VWSC');
  if (scoreResource) {
    reader.seek(scoreResource.offset);
    const scoreTag = reader.readFourCC();
    const scoreSize = reader.readUint32();
    if (scoreTag === 'VWSC') {
      score = parseScore(reader, reader.tell(), scoreSize);
    }
  }

  return {
    endian: littleEndian ? 'little' : 'big',
    codec,
    resources,
    keyMap,
    config,
    castMembers,
    score,
  };
}
