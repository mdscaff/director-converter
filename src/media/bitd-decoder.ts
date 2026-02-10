import { getDefaultPalette, paletteIndexToRGBA, type PaletteData } from './palette.ts';

export interface BitmapDecodeParams {
  width: number;
  height: number;
  bitsPerPixel: number;
  pitch: number;
  paletteId: number;
}

export function decodeBITD(
  data: Uint8Array,
  params: BitmapDecodeParams,
): ImageData | null {
  const { width, height, bitsPerPixel, pitch, paletteId } = params;

  if (width <= 0 || height <= 0) return null;

  const palette = getDefaultPalette(paletteId);
  const expectedRaw = pitch * height;

  let pixelData: Uint8Array;

  if (data.length >= expectedRaw && bitsPerPixel <= 8) {
    // Uncompressed
    pixelData = data;
  } else {
    // RLE compressed (PackBits-style)
    pixelData = decompressRLE(data, expectedRaw);
  }

  // Convert to RGBA ImageData
  const imageData = new ImageData(width, height);
  const rgba = imageData.data;

  switch (bitsPerPixel) {
    case 1:
      decode1Bit(pixelData, rgba, width, height, pitch, palette);
      break;
    case 2:
      decode2Bit(pixelData, rgba, width, height, pitch, palette);
      break;
    case 4:
      decode4Bit(pixelData, rgba, width, height, pitch, palette);
      break;
    case 8:
      decode8Bit(pixelData, rgba, width, height, pitch, palette);
      break;
    case 16:
      decode16Bit(pixelData, rgba, width, height, pitch);
      break;
    case 32:
      decode32Bit(pixelData, rgba, width, height, pitch);
      break;
    default:
      decode8Bit(pixelData, rgba, width, height, pitch, palette);
      break;
  }

  return imageData;
}

function decompressRLE(data: Uint8Array, expectedSize: number): Uint8Array {
  const output = new Uint8Array(expectedSize);
  let srcPos = 0;
  let dstPos = 0;

  while (srcPos < data.length && dstPos < expectedSize) {
    const control = data[srcPos] > 127 ? data[srcPos] - 256 : data[srcPos];
    srcPos++;

    if (control >= 0) {
      // Literal run: copy next (control + 1) bytes
      const count = control + 1;
      for (let i = 0; i < count && srcPos < data.length && dstPos < expectedSize; i++) {
        output[dstPos++] = data[srcPos++];
      }
    } else if (control !== -128) {
      // Repeat run: repeat next byte (-control + 1) times
      const count = -control + 1;
      const value = srcPos < data.length ? data[srcPos++] : 0;
      for (let i = 0; i < count && dstPos < expectedSize; i++) {
        output[dstPos++] = value;
      }
    }
    // control === -128 is NOP
  }

  return output;
}

function decode1Bit(
  src: Uint8Array, rgba: Uint8ClampedArray,
  width: number, height: number, pitch: number, palette: PaletteData,
): void {
  for (let y = 0; y < height; y++) {
    const rowOffset = y * pitch;
    for (let x = 0; x < width; x++) {
      const byteIndex = rowOffset + Math.floor(x / 8);
      const bitIndex = 7 - (x % 8);
      const colorIndex = (src[byteIndex] >> bitIndex) & 1;
      // In 1-bit, 0 = white (index 0), 1 = black (index 255)
      const [r, g, b, a] = paletteIndexToRGBA(palette, colorIndex === 0 ? 0 : 255);
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a;
    }
  }
}

function decode2Bit(
  src: Uint8Array, rgba: Uint8ClampedArray,
  width: number, height: number, pitch: number, palette: PaletteData,
): void {
  for (let y = 0; y < height; y++) {
    const rowOffset = y * pitch;
    for (let x = 0; x < width; x++) {
      const byteIndex = rowOffset + Math.floor(x / 4);
      const shift = 6 - (x % 4) * 2;
      const colorIndex = (src[byteIndex] >> shift) & 0x03;
      // Map 2-bit to palette: 0->0, 1->85, 2->170, 3->255
      const palIndex = colorIndex * 85;
      const [r, g, b, a] = paletteIndexToRGBA(palette, palIndex);
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a;
    }
  }
}

function decode4Bit(
  src: Uint8Array, rgba: Uint8ClampedArray,
  width: number, height: number, pitch: number, palette: PaletteData,
): void {
  for (let y = 0; y < height; y++) {
    const rowOffset = y * pitch;
    for (let x = 0; x < width; x++) {
      const byteIndex = rowOffset + Math.floor(x / 2);
      const colorIndex = (x % 2 === 0)
        ? (src[byteIndex] >> 4) & 0x0F
        : src[byteIndex] & 0x0F;
      // Map 4-bit to palette: multiply by 17 to get 0-255
      const palIndex = colorIndex * 17;
      const [r, g, b, a] = paletteIndexToRGBA(palette, palIndex);
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a;
    }
  }
}

function decode8Bit(
  src: Uint8Array, rgba: Uint8ClampedArray,
  width: number, height: number, pitch: number, palette: PaletteData,
): void {
  for (let y = 0; y < height; y++) {
    const rowOffset = y * pitch;
    for (let x = 0; x < width; x++) {
      const colorIndex = src[rowOffset + x] ?? 0;
      const [r, g, b, a] = paletteIndexToRGBA(palette, colorIndex);
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a;
    }
  }
}

function decode16Bit(
  src: Uint8Array, rgba: Uint8ClampedArray,
  width: number, height: number, pitch: number,
): void {
  // 16-bit: 1-5-5-5 format (1 unused, 5R, 5G, 5B), big-endian
  for (let y = 0; y < height; y++) {
    const rowOffset = y * pitch;
    for (let x = 0; x < width; x++) {
      const byteOffset = rowOffset + x * 2;
      const pixel = (src[byteOffset] << 8) | src[byteOffset + 1];
      const r = ((pixel >> 10) & 0x1F) * 255 / 31;
      const g = ((pixel >> 5) & 0x1F) * 255 / 31;
      const b = (pixel & 0x1F) * 255 / 31;
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = 255;
    }
  }
}

function decode32Bit(
  src: Uint8Array, rgba: Uint8ClampedArray,
  width: number, height: number, pitch: number,
): void {
  // 32-bit: ARGB format, big-endian
  for (let y = 0; y < height; y++) {
    const rowOffset = y * pitch;
    for (let x = 0; x < width; x++) {
      const byteOffset = rowOffset + x * 4;
      const a = src[byteOffset];
      const r = src[byteOffset + 1];
      const g = src[byteOffset + 2];
      const b = src[byteOffset + 3];
      const dst = (y * width + x) * 4;
      rgba[dst] = r;
      rgba[dst + 1] = g;
      rgba[dst + 2] = b;
      rgba[dst + 3] = a === 0 ? 255 : a; // Some files use 0 for opaque
    }
  }
}
