/** Recording that repeats, with its own volume and pitch */
export class Voice {
  private readonly source: AudioBufferSourceNode;
  private readonly gain: GainNode;
  private readonly context: BaseAudioContext;

  /**
   * @param context - audio engine
   * @param buffer - recording
   * @param output - where it is heard. It starts silent
   */
  constructor(
    context: BaseAudioContext,
    buffer: AudioBuffer,
    output: AudioNode,
  ) {
    this.context = context;
    this.source = new AudioBufferSourceNode(context, { buffer, loop: true });
    this.gain = new GainNode(context, { gain: 0 });
    this.source.connect(this.gain).connect(output);
    // Voices of the same recording would add up if they started together
    this.source.start(0, Math.random() * buffer.duration);
  }

  /**
   * @param volume - 1 = as recorded
   * @param pitch - 1 = as recorded
   * @param follow - time it takes (s)
   */
  set(volume: number, pitch: number, follow: number): void {
    const { currentTime } = this.context;
    this.gain.gain.setTargetAtTime(volume, currentTime, follow);
    this.source.playbackRate.setTargetAtTime(pitch, currentTime, follow);
  }

  stop(): void {
    this.source.stop();
    this.source.disconnect();
    this.gain.disconnect();
  }
}
