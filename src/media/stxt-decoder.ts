import { BinaryReader } from '../parser/binary-reader.ts';
import type { TextFormattingRun } from '../types/cast.ts';

export interface StyledText {
  text: string;
  runs: TextFormattingRun[];
}

export function decodeSTXT(data: Uint8Array, littleEndian: boolean): StyledText {
  const reader = new BinaryReader(data.buffer as ArrayBuffer, littleEndian, data.byteOffset);

  const result: StyledText = {
    text: '',
    runs: [],
  };

  if (data.length < 8) return result;

  const headerLength = reader.readUint32();
  void headerLength;
  const textLength = reader.readUint32();

  if (textLength > 0 && textLength <= data.length - 8) {
    result.text = reader.readMacRomanString(textLength);
  }

  // After text: formatting runs
  if (reader.remaining() >= 4) {
    const runCount = reader.readUint16();

    for (let i = 0; i < runCount && reader.remaining() >= 16; i++) {
      const offset = reader.readUint32();
      const height = reader.readUint16();
      void height;
      const ascent = reader.readUint16();
      void ascent;
      const fontId = reader.readUint16();
      const fontStyle = reader.readUint16();
      const fontSize = reader.readUint16();
      reader.skip(2); // padding
      const r = reader.readUint16();
      const g = reader.readUint16();
      const b = reader.readUint16();

      result.runs.push({
        offset,
        fontId,
        fontSize,
        fontStyle,
        color: {
          r: Math.round(r / 257),
          g: Math.round(g / 257),
          b: Math.round(b / 257),
        },
      });
    }
  }

  return result;
}

export function styledTextToHTML(styled: StyledText): string {
  if (styled.runs.length === 0) {
    return escapeHTML(styled.text);
  }

  let html = '';
  const text = styled.text;

  for (let i = 0; i < styled.runs.length; i++) {
    const run = styled.runs[i];
    const nextOffset = i + 1 < styled.runs.length
      ? styled.runs[i + 1].offset
      : text.length;

    const chunk = text.substring(run.offset, nextOffset);
    const style = buildCSS(run);

    html += `<span style="${style}">${escapeHTML(chunk)}</span>`;
  }

  return html;
}

function buildCSS(run: TextFormattingRun): string {
  const parts: string[] = [];

  parts.push(`font-size: ${run.fontSize}px`);
  parts.push(`color: rgb(${run.color.r}, ${run.color.g}, ${run.color.b})`);

  // Font style flags
  if (run.fontStyle & 0x01) parts.push('font-weight: bold');
  if (run.fontStyle & 0x02) parts.push('font-style: italic');
  if (run.fontStyle & 0x04) parts.push('text-decoration: underline');

  return parts.join('; ');
}

function escapeHTML(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\r/g, '<br>');
}
