import { BinaryReader } from '../parser/binary-reader.ts';

export interface DecodedSound {
  sampleRate: number;
  channels: number;
  bitDepth: number;
  samples: Float32Array;
}

export function decodeSndS(data: Uint8Array, littleEndian: boolean): DecodedSound | null {
  if (data.length < 4) return null;

  const reader = new BinaryReader(data.buffer as ArrayBuffer, littleEndian, data.byteOffset);

  // Try to detect if this is a Mac snd resource or raw PCM
  // Mac snd resources start with format type (1 or 2)
  const firstWord = reader.readUint16();
  reader.seek(data.byteOffset);

  if (firstWord === 1 || firstWord === 2) {
    return decodeMacSnd(reader, data.length);
  }

  // Assume raw 8-bit unsigned mono PCM at 22050 Hz
  return decodeRawPCM(data, 22050, 1, 8);
}

function decodeMacSnd(reader: BinaryReader, _dataLength: number): DecodedSound | null {
  const format = reader.readUint16();

  if (format === 1) {
    // Format 1: number of data types, then commands
    const numDataTypes = reader.readUint16();
    for (let i = 0; i < numDataTypes; i++) {
      reader.skip(2); // data type
      reader.skip(4); // init options
    }
  } else if (format === 2) {
    // Format 2: reference count
    reader.skip(2);
  }

  // Number of commands
  const numCommands = reader.readUint16();

  let sampleOffset = 0;
  for (let i = 0; i < numCommands; i++) {
    const cmd = reader.readUint16();
    const param1 = reader.readUint16();
    void param1;
    const param2 = reader.readUint32();

    // bufferCmd (0x8051) or soundCmd (0x8050)
    if (cmd === 0x8051 || cmd === 0x8050) {
      sampleOffset = param2;
    }
  }

  if (sampleOffset === 0) {
    // Try treating rest as raw PCM
    const remaining = reader.remaining();
    if (remaining > 0) {
      const rawData = reader.readBytes(remaining);
      return decodeRawPCM(rawData, 22050, 1, 8);
    }
    return null;
  }

  // Seek to sound data header
  reader.seek(reader.tell() - numCommands * 8 - 2 + sampleOffset);

  if (reader.remaining() < 22) {
    return null;
  }

  // Sound header
  const dataPointer = reader.readUint32();
  void dataPointer;
  const length = reader.readUint32();
  const sampleRate = reader.readUint32() >> 16; // Fixed-point 16.16
  const loopStart = reader.readUint32();
  void loopStart;
  const loopEnd = reader.readUint32();
  void loopEnd;
  const encoding = reader.readUint8();
  const baseFreq = reader.readUint8();
  void baseFreq;

  let channels = 1;
  let bitDepth = 8;
  let numFrames = length;

  if (encoding === 0xFF || encoding === 0xFE) {
    // Extended or compressed sound header
    numFrames = reader.readUint32();
    reader.skip(22); // AIFFSampleRate (10 bytes) + markerChunk + instrumentChunks...
    if (reader.remaining() >= 4) {
      bitDepth = reader.readUint16();
      channels = reader.readUint16();
    }
  }

  // Read sample data
  const sampleBytes = numFrames * channels * (bitDepth / 8);
  if (reader.remaining() < sampleBytes) {
    return null;
  }

  const rawData = reader.readBytes(sampleBytes);
  return decodeRawPCM(rawData, sampleRate, channels, bitDepth);
}

function decodeRawPCM(data: Uint8Array, sampleRate: number, channels: number, bitDepth: number): DecodedSound {
  const samplesPerChannel = Math.floor(data.length / (channels * (bitDepth / 8)));
  const samples = new Float32Array(samplesPerChannel * channels);

  if (bitDepth === 8) {
    // 8-bit unsigned PCM
    for (let i = 0; i < samples.length && i < data.length; i++) {
      samples[i] = (data[i] - 128) / 128;
    }
  } else if (bitDepth === 16) {
    // 16-bit signed PCM, big-endian
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    for (let i = 0; i < samples.length; i++) {
      const offset = i * 2;
      if (offset + 2 <= data.byteLength) {
        const sample = view.getInt16(offset, false); // big-endian
        samples[i] = sample / 32768;
      }
    }
  }

  return { sampleRate, channels, bitDepth, samples };
}

export function createAudioBuffer(
  sound: DecodedSound,
  audioContext: AudioContext,
): AudioBuffer {
  const samplesPerChannel = Math.floor(sound.samples.length / sound.channels);
  const audioBuffer = audioContext.createBuffer(
    sound.channels,
    samplesPerChannel,
    sound.sampleRate,
  );

  if (sound.channels === 1) {
    audioBuffer.copyToChannel(new Float32Array(sound.samples), 0);
  } else {
    // Deinterleave stereo
    const left = new Float32Array(samplesPerChannel);
    const right = new Float32Array(samplesPerChannel);
    for (let i = 0; i < samplesPerChannel; i++) {
      left[i] = sound.samples[i * 2];
      right[i] = sound.samples[i * 2 + 1];
    }
    audioBuffer.copyToChannel(left, 0);
    audioBuffer.copyToChannel(right, 1);
  }

  return audioBuffer;
}
