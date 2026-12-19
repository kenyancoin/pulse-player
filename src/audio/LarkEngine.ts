import type { LarkPresetName, MediaKind, ReverbPreset } from '@/types/media';

export const LARK_EQ_BANDS = [
  { index: 0, freq: 60, label: '60Hz', type: 'lowshelf' as BiquadFilterType },
  { index: 1, freq: 230, label: '230Hz', type: 'peaking' as BiquadFilterType },
  { index: 2, freq: 910, label: '910Hz', type: 'peaking' as BiquadFilterType },
  { index: 3, freq: 3600, label: '3.6kHz', type: 'peaking' as BiquadFilterType },
  { index: 4, freq: 14000, label: '14kHz', type: 'highshelf' as BiquadFilterType },
];

export const LARK_PRESETS: Record<LarkPresetName, { label: string; gains: number[] }> = {
  normal: { label: 'Normal', gains: [3, 0, 0, 0, 3] },
  classical: { label: 'Classical', gains: [5, 3, -2, 4, 4] },
  dance: { label: 'Dance', gains: [6, 0, 2, 4, 1] },
  flat: { label: 'Flat', gains: [0, 0, 0, 0, 0] },
  folk: { label: 'Folk', gains: [3, 0, 0, 2, -1] },
  heavyMetal: { label: 'Heavy Metal', gains: [4, 1, 9, 3, 0] },
  hipHop: { label: 'Hip-Hop', gains: [5, 3, 0, 1, 3] },
  jazz: { label: 'Jazz', gains: [4, 2, -2, 2, 5] },
  pop: { label: 'Pop', gains: [-1, 2, 5, 1, -2] },
  rock: { label: 'Rock', gains: [5, 3, -1, 3, 5] },
};

class LarkMediaEngine {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private activeKind: MediaKind = 'audio';
  private connectedEls = new WeakSet<HTMLMediaElement>();

  private eq: BiquadFilterNode[] = [];
  private bassBoost: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private panner: StereoPannerNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;

  private onTime?: (time: number, duration: number) => void;
  private onEnded?: () => void;

  subscribe(cbs: { onTime: (t: number, d: number) => void; onEnded: () => void }) {
    this.onTime = cbs.onTime;
    this.onEnded = cbs.onEnded;
  }

  private ensureGraph(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    }

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    this.ctx = ctx;

    // 5-Band Lark EQ
    this.eq = LARK_EQ_BANDS.map((b) => {
      const f = ctx.createBiquadFilter();
      f.type = b.type;
      f.frequency.value = b.freq;
      f.Q.value = 1.1;
      return f;
    });
    for (let i = 0; i < this.eq.length - 1; i++) {
      this.eq[i].connect(this.eq[i + 1]);
    }

    // Bass Boost shelf
    this.bassBoost = ctx.createBiquadFilter();
    this.bassBoost.type = 'lowshelf';
    this.bassBoost.frequency.value = 85;
    this.bassBoost.gain.value = 0;

    // Reverb (Dry/Wet Convolver)
    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 1;
    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 0;
    this.convolver = ctx.createConvolver();

    // Virtualizer / Limiter / Analyser / Master
    this.panner = ctx.createStereoPanner();
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -2;
    this.limiter.ratio.value = 12;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.82;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.9;

    // Wire chain
    this.eq[this.eq.length - 1].connect(this.bassBoost);
    this.bassBoost.connect(this.dryGain);
    this.bassBoost.connect(this.convolver);
    this.convolver.connect(this.wetGain);

    this.dryGain.connect(this.panner);
    this.wetGain.connect(this.panner);
    this.panner.connect(this.limiter);
    this.limiter.connect(this.analyser);
    this.analyser.connect(this.masterGain);
    this.masterGain.connect(ctx.destination);

    // Internal audio element
    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.connectMediaElement(this.audioEl, 'audio');

    return ctx;
  }

  private connectMediaElement(el: HTMLMediaElement, kind: MediaKind) {
    if (!this.ctx || this.connectedEls.has(el)) return;
    this.connectedEls.add(el);
    const src = this.ctx.createMediaElementSource(el);
    src.connect(this.eq[0]);

    el.addEventListener('timeupdate', () => {
      if (this.activeKind !== kind) return;
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      this.onTime?.(el.currentTime, dur);
    });
    el.addEventListener('ended', () => {
      if (this.activeKind !== kind) return;
      this.onEnded?.();
    });
  }

  attachVideoElement(videoEl: HTMLVideoElement | null) {
    if (!videoEl || this.videoEl === videoEl) return;
    this.videoEl = videoEl;
    if (this.ctx) this.connectMediaElement(videoEl, 'video');
  }

  private getActiveElement(): HTMLMediaElement | null {
    return this.activeKind === 'video' ? this.videoEl : this.audioEl;
  }

  async loadAndPlay(url: string, kind: MediaKind, speed = 1) {
    const ctx = this.ensureGraph();
    if (this.videoEl) this.connectMediaElement(this.videoEl, 'video');

    // Stop the inactive deck
    if (kind === 'audio' && this.videoEl) {
      this.videoEl.pause();
    } else if (kind === 'video' && this.audioEl) {
      this.audioEl.pause();
    }

    this.activeKind = kind;
    const el = this.getActiveElement();
    if (!el) return;

    if (ctx.state === 'suspended') await ctx.resume();
    el.src = url;
    el.playbackRate = speed;
    await el.play();
  }

  async play() {
    const ctx = this.ensureGraph();
    if (ctx.state === 'suspended') await ctx.resume();
    const el = this.getActiveElement();
    if (el?.src) await el.play();
  }

  pause() {
    this.audioEl?.pause();
    this.videoEl?.pause();
  }

  seek(sec: number) {
    const el = this.getActiveElement();
    if (el && Number.isFinite(el.duration)) el.currentTime = Math.max(0, Math.min(sec, el.duration));
  }

  setSpeed(rate: number) {
    if (this.audioEl) this.audioEl.playbackRate = rate;
    if (this.videoEl) this.videoEl.playbackRate = rate;
  }

  setVolume(vol: number, boostPercent = 0) {
    if (!this.ctx || !this.masterGain) return;
    const gain = vol * (1 + (boostPercent / 100) * 0.65);
    this.masterGain.gain.setTargetAtTime(gain, this.ctx.currentTime, 0.02);
  }

  setEqBand(index: number, db: number) {
    if (!this.ctx || !this.eq[index]) return;
    this.eq[index].gain.setTargetAtTime(db, this.ctx.currentTime, 0.03);
  }

  setBassBoost(percent: number) {
    if (!this.ctx || !this.bassBoost) return;
    this.bassBoost.gain.setTargetAtTime((percent / 100) * 12, this.ctx.currentTime, 0.03);
  }

  setReverb(preset: ReverbPreset) {
    if (!this.ctx || !this.convolver || !this.wetGain || !this.dryGain) return;
    if (preset === 'none') {
      this.wetGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      this.dryGain.gain.setTargetAtTime(1, this.ctx.currentTime, 0.04);
      return;
    }

    const dur = preset === 'smallRoom' ? 0.6 : preset === 'mediumHall' ? 1.5 : 2.6;
    const decay = preset === 'smallRoom' ? 3.2 : preset === 'mediumHall' ? 2.4 : 1.8;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    this.convolver.buffer = buf;
    this.wetGain.gain.setTargetAtTime(preset === 'smallRoom' ? 0.25 : preset === 'mediumHall' ? 0.38 : 0.5, this.ctx.currentTime, 0.04);
    this.dryGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.04);
  }

  async togglePictureInPicture() {
    if (!this.videoEl || this.activeKind !== 'video') return;
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
    } else if (document.pictureInPictureEnabled) {
      await this.videoEl.requestPictureInPicture();
    }
  }

  getFreqData(arr: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser) return false;
    this.analyser.getByteFrequencyData(arr);
    return true;
  }
}

export const larkEngine = new LarkMediaEngine();