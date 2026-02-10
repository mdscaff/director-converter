const MAC_ROMAN_MAP: Record<number, number> = {
  0x80: 0x00C4, 0x81: 0x00C5, 0x82: 0x00C7, 0x83: 0x00C9,
  0x84: 0x00D1, 0x85: 0x00D6, 0x86: 0x00DC, 0x87: 0x00E1,
  0x88: 0x00E0, 0x89: 0x00E2, 0x8A: 0x00E4, 0x8B: 0x00E3,
  0x8C: 0x00E5, 0x8D: 0x00E7, 0x8E: 0x00E9, 0x8F: 0x00E8,
  0x90: 0x00EA, 0x91: 0x00EB, 0x92: 0x00ED, 0x93: 0x00EC,
  0x94: 0x00EE, 0x95: 0x00EF, 0x96: 0x00F1, 0x97: 0x00F3,
  0x98: 0x00F2, 0x99: 0x00F4, 0x9A: 0x00F6, 0x9B: 0x00F5,
  0x9C: 0x00FA, 0x9D: 0x00F9, 0x9E: 0x00FB, 0x9F: 0x00FC,
  0xA0: 0x2020, 0xA1: 0x00B0, 0xA2: 0x00A2, 0xA3: 0x00A3,
  0xA4: 0x00A7, 0xA5: 0x2022, 0xA6: 0x00B6, 0xA7: 0x00DF,
  0xA8: 0x00AE, 0xA9: 0x00A9, 0xAA: 0x2122, 0xAB: 0x00B4,
  0xAC: 0x00A8, 0xAD: 0x2260, 0xAE: 0x00C6, 0xAF: 0x00D8,
  0xB0: 0x221E, 0xB1: 0x00B1, 0xB2: 0x2264, 0xB3: 0x2265,
  0xB4: 0x00A5, 0xB5: 0x00B5, 0xB6: 0x2202, 0xB7: 0x2211,
  0xB8: 0x220F, 0xB9: 0x03C0, 0xBA: 0x222B, 0xBB: 0x00AA,
  0xBC: 0x00BA, 0xBD: 0x2126, 0xBE: 0x00E6, 0xBF: 0x00F8,
  0xC0: 0x00BF, 0xC1: 0x00A1, 0xC2: 0x00AC, 0xC3: 0x221A,
  0xC4: 0x0192, 0xC5: 0x2248, 0xC6: 0x2206, 0xC7: 0x00AB,
  0xC8: 0x00BB, 0xC9: 0x2026, 0xCA: 0x00A0, 0xCB: 0x00C0,
  0xCC: 0x00C3, 0xCD: 0x00D5, 0xCE: 0x0152, 0xCF: 0x0153,
  0xD0: 0x2013, 0xD1: 0x2014, 0xD2: 0x201C, 0xD3: 0x201D,
  0xD4: 0x2018, 0xD5: 0x2019, 0xD6: 0x00F7, 0xD7: 0x25CA,
  0xD8: 0x00FF, 0xD9: 0x0178, 0xDA: 0x2044, 0xDB: 0x20AC,
  0xDC: 0x2039, 0xDD: 0x203A, 0xDE: 0xFB01, 0xDF: 0xFB02,
  0xE0: 0x2021, 0xE1: 0x00B7, 0xE2: 0x201A, 0xE3: 0x201E,
  0xE4: 0x2030, 0xE5: 0x00C2, 0xE6: 0x00CA, 0xE7: 0x00C1,
  0xE8: 0x00CB, 0xE9: 0x00C8, 0xEA: 0x00CD, 0xEB: 0x00CE,
  0xEC: 0x00CF, 0xED: 0x00CC, 0xEE: 0x00D3, 0xEF: 0x00D4,
  0xF0: 0xF8FF, 0xF1: 0x00D2, 0xF2: 0x00DA, 0xF3: 0x00DB,
  0xF4: 0x00D9, 0xF5: 0x0131, 0xF6: 0x02C6, 0xF7: 0x02DC,
  0xF8: 0x00AF, 0xF9: 0x02D8, 0xFA: 0x02D9, 0xFB: 0x02DA,
  0xFC: 0x00B8, 0xFD: 0x02DD, 0xFE: 0x02DB, 0xFF: 0x02C7,
};

export class BinaryReader {
  private view: DataView;
  private pos: number;
  private _littleEndian: boolean;
  readonly buffer: ArrayBuffer;

  constructor(buffer: ArrayBuffer, littleEndian = false, offset = 0) {
    this.buffer = buffer;
    this.view = new DataView(buffer);
    this.pos = offset;
    this._littleEndian = littleEndian;
  }

  get littleEndian(): boolean {
    return this._littleEndian;
  }

  set littleEndian(val: boolean) {
    this._littleEndian = val;
  }

  readUint8(): number {
    const v = this.view.getUint8(this.pos);
    this.pos += 1;
    return v;
  }

  readInt8(): number {
    const v = this.view.getInt8(this.pos);
    this.pos += 1;
    return v;
  }

  readUint16(): number {
    const v = this.view.getUint16(this.pos, this._littleEndian);
    this.pos += 2;
    return v;
  }

  readInt16(): number {
    const v = this.view.getInt16(this.pos, this._littleEndian);
    this.pos += 2;
    return v;
  }

  readUint32(): number {
    const v = this.view.getUint32(this.pos, this._littleEndian);
    this.pos += 4;
    return v;
  }

  readInt32(): number {
    const v = this.view.getInt32(this.pos, this._littleEndian);
    this.pos += 4;
    return v;
  }

  readFloat32(): number {
    const v = this.view.getFloat32(this.pos, this._littleEndian);
    this.pos += 4;
    return v;
  }

  readFloat64(): number {
    const v = this.view.getFloat64(this.pos, this._littleEndian);
    this.pos += 8;
    return v;
  }

  readFourCC(): string {
    const a = this.view.getUint8(this.pos);
    const b = this.view.getUint8(this.pos + 1);
    const c = this.view.getUint8(this.pos + 2);
    const d = this.view.getUint8(this.pos + 3);
    this.pos += 4;
    return String.fromCharCode(a, b, c, d);
  }

  readPascalString(): string {
    const len = this.readUint8();
    return this.readMacRomanString(len);
  }

  readFixedString(len: number): string {
    const bytes = new Uint8Array(this.buffer, this.pos, len);
    this.pos += len;
    let result = '';
    for (let i = 0; i < len; i++) {
      const byte = bytes[i];
      if (byte === 0) break;
      result += String.fromCharCode(byte);
    }
    return result;
  }

  readMacRomanString(len: number): string {
    const bytes = new Uint8Array(this.buffer, this.pos, len);
    this.pos += len;
    let result = '';
    for (let i = 0; i < len; i++) {
      const byte = bytes[i];
      if (byte < 0x80) {
        result += String.fromCharCode(byte);
      } else {
        result += String.fromCharCode(MAC_ROMAN_MAP[byte] ?? byte);
      }
    }
    return result;
  }

  readBytes(len: number): Uint8Array {
    const bytes = new Uint8Array(this.buffer, this.pos, len);
    this.pos += len;
    return new Uint8Array(bytes);
  }

  seek(offset: number): void {
    this.pos = offset;
  }

  skip(bytes: number): void {
    this.pos += bytes;
  }

  tell(): number {
    return this.pos;
  }

  remaining(): number {
    return this.buffer.byteLength - this.pos;
  }

  get length(): number {
    return this.buffer.byteLength;
  }

  slice(offset: number, length: number): BinaryReader {
    return new BinaryReader(
      this.buffer.slice(offset, offset + length),
      this._littleEndian
    );
  }

  subReader(offset: number, length: number): BinaryReader {
    const reader = new BinaryReader(this.buffer, this._littleEndian, offset);
    reader.view = new DataView(this.buffer, 0, Math.min(offset + length, this.buffer.byteLength));
    return reader;
  }
}
