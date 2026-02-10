import type { ParsedMovie } from '../parser/rifx-parser.ts';
import type { CastMember } from '../types/cast.ts';
import type { BitmapCastMember, TextCastMember, SoundCastMember, ShapeCastMember } from '../types/cast.ts';
import type { ResourceEntry, KeyEntry, MovieConfig } from '../types/common.ts';
import { CastMemberType } from '../types/common.ts';
import type { Score } from '../types/score.ts';
import { BinaryReader } from '../parser/binary-reader.ts';
import { decodeBITD } from '../media/bitd-decoder.ts';
import { decodeSTXT, styledTextToHTML } from '../media/stxt-decoder.ts';
import { decodeSndS, createAudioBuffer } from '../media/sound-decoder.ts';
import { getDefaultPalette, paletteIndexToRGBA } from '../media/palette.ts';
import { AudioManager } from './audio-manager.ts';

export class Movie {
  readonly config: MovieConfig;
  readonly castMembers: CastMember[];
  readonly score: Score;
  readonly resources: ResourceEntry[];
  readonly keyMap: KeyEntry[];
  readonly endian: 'big' | 'little';
  private buffer: ArrayBuffer;
  readonly audioManager: AudioManager;

  // Decoded media cache
  private decodedBitmaps: Map<number, ImageData | null> = new Map();
  private decodedText: Map<number, string> = new Map();
  private decodedAudio: Map<number, AudioBuffer | null> = new Map();

  constructor(parsed: ParsedMovie, buffer: ArrayBuffer) {
    this.config = parsed.config;
    this.castMembers = parsed.castMembers;
    this.score = parsed.score;
    this.resources = parsed.resources;
    this.keyMap = parsed.keyMap;
    this.endian = parsed.endian;
    this.buffer = buffer;
    this.audioManager = new AudioManager();

    this.decodeAllMedia();
  }

  get stageWidth(): number {
    return this.config.stageRect.right - this.config.stageRect.left;
  }

  get stageHeight(): number {
    return this.config.stageRect.bottom - this.config.stageRect.top;
  }

  get bgColorCSS(): string {
    const palette = getDefaultPalette(this.config.defaultPalette);
    const [r, g, b] = paletteIndexToRGBA(palette, this.config.bgColor);
    return `rgb(${r}, ${g}, ${b})`;
  }

  getCastMember(castId: number): CastMember | undefined {
    return this.castMembers.find(m => m.index === castId);
  }

  getCastMemberByResourceIndex(resIndex: number): CastMember | undefined {
    return this.castMembers.find(m => m.resourceIndex === resIndex);
  }

  getBitmapImageData(castMember: BitmapCastMember): ImageData | null {
    return this.decodedBitmaps.get(castMember.resourceIndex) ?? null;
  }

  getTextHTML(castMember: TextCastMember): string {
    return this.decodedText.get(castMember.resourceIndex) ?? castMember.text;
  }

  getAudioBuffer(castMember: SoundCastMember): AudioBuffer | null {
    return this.decodedAudio.get(castMember.resourceIndex) ?? null;
  }

  private decodeAllMedia(): void {
    const reader = new BinaryReader(this.buffer, this.endian === 'little');

    for (const member of this.castMembers) {
      if (member.mediaResourceIndex < 0) continue;

      const mediaRes = this.resources.find(r => r.index === member.mediaResourceIndex);
      if (!mediaRes) continue;

      try {
        if (member.type === CastMemberType.Bitmap) {
          this.decodeBitmap(reader, mediaRes, member as BitmapCastMember);
        } else if (member.type === CastMemberType.Text || member.type === CastMemberType.Button) {
          this.decodeText(reader, mediaRes, member);
        } else if (member.type === CastMemberType.Sound) {
          this.decodeSound(reader, mediaRes, member as SoundCastMember);
        }
      } catch (e) {
        console.warn(`Failed to decode media for cast member ${member.index} (${member.name || 'unnamed'}):`, e);
      }
    }
  }

  private decodeBitmap(reader: BinaryReader, resource: ResourceEntry, member: BitmapCastMember): void {
    reader.seek(resource.offset);
    const tag = reader.readFourCC();
    const size = reader.readUint32();

    if (tag !== 'BITD') return;

    const data = reader.readBytes(size);
    const width = member.initialRect.right - member.initialRect.left;
    const height = member.initialRect.bottom - member.initialRect.top;

    if (width <= 0 || height <= 0) return;

    const imageData = decodeBITD(data, {
      width,
      height,
      bitsPerPixel: member.bitsPerPixel,
      pitch: member.pitch,
      paletteId: member.palette || this.config.defaultPalette,
    });

    member.imageData = imageData;
    this.decodedBitmaps.set(member.resourceIndex, imageData);
  }

  private decodeText(reader: BinaryReader, resource: ResourceEntry, member: CastMember): void {
    reader.seek(resource.offset);
    const tag = reader.readFourCC();
    const size = reader.readUint32();

    if (tag !== 'STXT' && tag !== 'TEXT') return;

    const data = reader.readBytes(size);

    if (tag === 'STXT') {
      const styled = decodeSTXT(data, this.endian === 'little');
      const html = styledTextToHTML(styled);
      this.decodedText.set(member.resourceIndex, html);

      if (member.type === CastMemberType.Text) {
        (member as TextCastMember).text = styled.text;
        (member as TextCastMember).formattingRuns = styled.runs;
      } else if (member.type === CastMemberType.Button) {
        (member as import('../types/cast.ts').ButtonCastMember).text = styled.text;
      }
    } else {
      const text = new TextDecoder().decode(data);
      this.decodedText.set(member.resourceIndex, text);
    }
  }

  private decodeSound(reader: BinaryReader, resource: ResourceEntry, member: SoundCastMember): void {
    reader.seek(resource.offset);
    const tag = reader.readFourCC();
    const size = reader.readUint32();

    if (tag !== 'sndS' && tag !== 'snd ') return;

    const data = reader.readBytes(size);
    const sound = decodeSndS(data, this.endian === 'little');

    if (sound) {
      const audioBuffer = createAudioBuffer(sound, this.audioManager.getContext());
      member.audioBuffer = audioBuffer;
      this.decodedAudio.set(member.resourceIndex, audioBuffer);
    }
  }

  getShapeColors(shape: ShapeCastMember): { foreColor: string; backColor: string } {
    const palette = getDefaultPalette(this.config.defaultPalette);
    const [fr, fg, fb] = paletteIndexToRGBA(palette, shape.foreColor);
    const [br, bg, bb] = paletteIndexToRGBA(palette, shape.backColor);
    return {
      foreColor: `rgb(${fr}, ${fg}, ${fb})`,
      backColor: `rgb(${br}, ${bg}, ${bb})`,
    };
  }
}
