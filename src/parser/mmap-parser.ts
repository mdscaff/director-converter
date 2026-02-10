import { BinaryReader } from './binary-reader.ts';
import type { ResourceEntry } from '../types/common.ts';

export function parseMmap(reader: BinaryReader, chunkOffset: number, _chunkSize: number): ResourceEntry[] {
  reader.seek(chunkOffset);

  const headerSize = reader.readUint16();
  const entrySize = reader.readUint16();
  const totalCount = reader.readInt32();
  const usedCount = reader.readInt32();
  reader.skip(4); // junkHead
  reader.skip(4); // unknown
  reader.skip(4); // freeCount

  void headerSize;
  void usedCount;

  const entries: ResourceEntry[] = [];

  for (let i = 0; i < totalCount; i++) {
    const entryStart = reader.tell();
    const tag = reader.readFourCC();
    const size = reader.readUint32();
    const offset = reader.readUint32();
    const flags = reader.readUint16();
    // Skip remaining bytes in entry
    reader.seek(entryStart + entrySize);

    if (tag === 'free' || tag === 'junk') continue;

    entries.push({ index: i, tag, size, offset, flags });
  }

  return entries;
}
