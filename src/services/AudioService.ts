import type { Alignment } from '../game/data/types';

export type SoundName =
  | 'ui'
  | 'select'
  | 'pickup'
  | 'drop'
  | 'combine'
  | 'fail'
  | 'discover'
  | 'achievement'
  | 'banish'
  | `summon-${Alignment}`;

/**
 * Procedural sound design with the Web Audio API: no audio files, so nothing
 * to download and nothing that can go missing offline.
 */
export class AudioService {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private send: GainNode | null = null;
  private ambience: { stop: () => void } | null = null;
  private enabled = true;
  private volume = 0.6;
  private wantAmbience = false;
  private lastPlayed = new Map<SoundName, number>();

  configure(opts: { enabled: boolean; volume: number; ambience: boolean }) {
    this.enabled = opts.enabled;
    this.volume = opts.volume;
    this.wantAmbience = opts.ambience && opts.enabled;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.enabled ? this.volume * 0.55 : 0, this.ctx.currentTime, 0.05);
    this.syncAmbience();
  }

  /** Browsers only allow audio after a user gesture; call from one. */
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.enabled ? this.volume * 0.55 : 0;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      // A soft echo send gives everything a cavernous tail.
      const send = ctx.createGain();
      send.gain.value = 0.32;
      const delay = ctx.createDelay(1);
      delay.delayTime.value = 0.27;
      const fb = ctx.createGain();
      fb.gain.value = 0.38;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2400;
      send.connect(delay).connect(lp).connect(fb).connect(delay);
      lp.connect(master);
      this.ctx = ctx;
      this.master = master;
      this.send = send;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.syncAmbience();
  }

  play(name: SoundName) {
    if (!this.enabled || !this.ctx || this.volume <= 0) return;
    const now = performance.now();
    if (now - (this.lastPlayed.get(name) ?? 0) < 40) return; // avoid stacking identical sounds
    this.lastPlayed.set(name, now);
    const t = this.ctx.currentTime + 0.005;
    switch (name) {
      case 'ui':
        this.tone(1320, t, 0.05, 0.06, 'sine');
        break;
      case 'select':
        this.tone(880, t, 0.09, 0.09, 'sine');
        this.tone(1320, t + 0.03, 0.08, 0.04, 'sine');
        break;
      case 'pickup':
        this.noise(t, 0.12, 0.05, 1800, 'bandpass');
        break;
      case 'drop':
        this.tone(180, t, 0.12, 0.12, 'sine', 90);
        break;
      case 'banish':
        this.noise(t, 0.35, 0.08, 900, 'lowpass');
        this.tone(330, t, 0.3, 0.05, 'triangle', 110);
        break;
      case 'combine':
        this.tone(660, t, 0.25, 0.1, 'triangle', undefined, true);
        this.tone(990, t + 0.06, 0.3, 0.07, 'sine', undefined, true);
        break;
      case 'fail':
        this.tone(110, t, 0.22, 0.12, 'sawtooth', 80, false, 500);
        this.tone(117, t, 0.22, 0.1, 'sawtooth', 84, false, 500);
        break;
      case 'discover':
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => this.tone(f, t + i * 0.07, 0.6, 0.08, 'sine', undefined, true));
        this.tone(2093, t + 0.35, 0.8, 0.025, 'sine', undefined, true);
        break;
      case 'achievement':
        [784, 987.8, 1174.7].forEach((f, i) => this.tone(f, t + i * 0.12, 0.9, 0.07, 'triangle', undefined, true));
        break;
      case 'summon-benevolent':
        this.pad([261.6, 329.6, 392, 493.9, 659.3], t, 2.4, 0.05);
        [1046.5, 1318.5, 1568, 2093].forEach((f, i) => this.tone(f, t + 0.5 + i * 0.12, 1.2, 0.03, 'sine', undefined, true));
        break;
      case 'summon-neutral':
        this.pad([220, 293.7, 329.6, 440], t, 2.4, 0.05);
        this.tone(880, t + 0.6, 1.4, 0.03, 'sine', undefined, true);
        break;
      case 'summon-malevolent':
        this.pad([65.4, 77.8, 92.5, 130.8, 185], t, 2.6, 0.06, 'sawtooth', 700);
        this.noise(t, 1.6, 0.07, 300, 'lowpass');
        this.tone(55, t, 2.2, 0.12, 'sine');
        break;
    }
  }

  private tone(
    freq: number,
    t: number,
    dur: number,
    gain: number,
    type: OscillatorType,
    endFreq?: number,
    echo = false,
    lowpass?: number,
  ) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.02, dur / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node: AudioNode = osc.connect(g);
    if (lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node = node.connect(f);
    }
    node.connect(this.master!);
    if (echo) node.connect(this.send!);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private pad(freqs: number[], t: number, dur: number, gain: number, type: OscillatorType = 'sine', lowpass = 3000) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lowpass;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(f);
    f.connect(this.master!);
    f.connect(this.send!);
    for (const fr of freqs) {
      for (const detune of [-6, 6]) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = fr;
        o.detune.value = detune;
        o.connect(g);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
    }
  }

  private noise(t: number, dur: number, gain: number, freq: number, type: BiquadFilterType) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t);
  }

  private syncAmbience() {
    if (!this.ctx || !this.master) return;
    if (this.wantAmbience && !this.ambience) {
      const ctx = this.ctx;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 3);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 420;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.07;
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain).connect(f.frequency);
      const oscs = [55, 82.4, 110.3].map((fr, i) => {
        const o = ctx.createOscillator();
        o.type = i === 2 ? 'triangle' : 'sawtooth';
        o.frequency.value = fr;
        o.detune.value = i * 4 - 4;
        o.connect(f);
        o.start();
        return o;
      });
      lfo.start();
      f.connect(g).connect(this.master);
      this.ambience = {
        stop: () => {
          const now = ctx.currentTime;
          g.gain.cancelScheduledValues(now);
          g.gain.setTargetAtTime(0.0001, now, 0.4);
          for (const o of [...oscs, lfo]) o.stop(now + 2);
        },
      };
    } else if (!this.wantAmbience && this.ambience) {
      this.ambience.stop();
      this.ambience = null;
    }
  }
}

export const audio = new AudioService();
