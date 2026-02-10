import { BinaryReader } from './binary-reader.ts';
import type { KeyEntry } from '../types/common.ts';

export function parseKeyTable(reader: BinaryReader, chunkOffset: number, _chunkSize: number): KeyEntry[] {
  reader.seek(chunkOffset);

  const headerSize = reader.readUint16();
  const entrySize = reader.readUint16();
  const totalCount = reader.readUint32();
  const usedCount = reader.readUint32();

  void headerSize;
  void totalCount;

  const entries: KeyEntry[] = [];

  for (let i = 0; i < usedCount; i++) {
    const entryStart = reader.tell();
    const childIndex = reader.readInt32();
    const parentIndex = reader.readInt32();
    const childTag = reader.readFourCC();
    reader.seek(entryStart + entrySize);

    entries.push({ childIndex, parentIndex, childTag });
  }

  return entries;
}
