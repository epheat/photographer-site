/** Sounds made from noise, without any files. */
export class Sound {
  private context: AudioContext | undefined;
  private noise!: AudioBuffer;
  private water!: GainNode;
  private wind!: GainNode;
  private engines!: GainNode;

  /** Browsers only allow sound after a click. */
  start() {
    if (this.context) {
      this.context.resume();
      return;
    }
    try {
      const context = new AudioContext();
      this.noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        samples[i] = Math.random() * 2 - 1;
      }
      this.context = context;
      this.water = this.loop("bandpass", 900, 0.5);
      this.wind = this.loop("lowpass", 260, 0.7);
      this.engines = this.loop("lowpass", 105, 1.2);
    } catch {
      // the game is fine without sound
    }
  }

  private loop(type: BiquadFilterType, frequency: number, q: number): GainNode {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
    return gain;
  }

  private burst(frequency: number, seconds: number, volume: number, delay = 0, type: BiquadFilterType = "bandpass") {
    const { context } = this;
    if (!context) {
      return;
    }
    const at = context.currentTime + delay;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(filter).connect(gain).connect(context.destination);
    source.start(at, Math.random() * 2, seconds);
  }

  surroundings(toWater: number, height: number, engines: number) {
    if (this.context) {
      const now = this.context.currentTime;
      this.water.gain.setTargetAtTime(0.3 / (1 + Math.pow(toWater / 9, 2)), now, 0.3);
      this.wind.gain.setTargetAtTime(0.05 + Math.min(1, height / 60) * 0.12, now, 0.8);
      this.engines.gain.setTargetAtTime(engines * 0.55, now, 0.5);
    }
  }

  /** The mirror goes up and the shutter opens. */
  open() {
    this.burst(1700, 0.05, 0.7);
    this.burst(420, 0.07, 0.8, 0.012);
  }

  close() {
    this.burst(2300, 0.045, 0.6);
    this.burst(600, 0.09, 0.6, 0.03);
  }

  click() {
    this.burst(3200, 0.02, 0.25);
  }

  step(quiet: boolean) {
    this.burst(500 + Math.random() * 300, 0.09, quiet ? 0.04 : 0.12, 0, "lowpass");
  }

  land(speed: number) {
    this.burst(220, 0.16, Math.min(0.5, speed * 0.06), 0, "lowpass");
  }

  /** The freewheel of the bike. */
  tick() {
    this.burst(4200, 0.012, 0.05);
  }

  creak(volume: number) {
    for (let i = 0; i < 9; i++) {
      this.burst(300 + Math.random() * 500, 0.09, 0.5 * volume, i * 0.28 * (1 - i * 0.035));
    }
  }

  thud(volume: number) {
    this.burst(110, 1.1, 2.2 * volume, 0, "lowpass");
    this.burst(900, 0.5, 0.5 * volume);
  }

  pause() {
    this.context?.suspend();
  }

  destroy() {
    this.context?.close();
    this.context = undefined;
  }
}
