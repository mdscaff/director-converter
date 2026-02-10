export class AudioManager {
  private ctx: AudioContext | null = null;
  private activeSources: Map<number, AudioBufferSourceNode> = new Map();

  getContext(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
    }
    return this.ctx;
  }

  play(channelId: number, buffer: AudioBuffer): void {
    this.stop(channelId);

    const ctx = this.getContext();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = () => {
      this.activeSources.delete(channelId);
    };
    source.start();
    this.activeSources.set(channelId, source);
  }

  stop(channelId: number): void {
    const source = this.activeSources.get(channelId);
    if (source) {
      try { source.stop(); } catch { /* already stopped */ }
      this.activeSources.delete(channelId);
    }
  }

  stopAll(): void {
    for (const [id] of this.activeSources) {
      this.stop(id);
    }
  }

  isPlaying(channelId: number): boolean {
    return this.activeSources.has(channelId);
  }

  async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }
}
