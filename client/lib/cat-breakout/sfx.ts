/** 8비트 효과음 합성기 (소리 파일 없이 Web Audio로 만든다) */
export class RetroAudio {
  private ctx: AudioContext | null = null;
  /** 사용자가 끈 상태 */
  muted = false;
  /** 시작 화면의 자동 연주처럼 소리가 필요 없을 때 */
  silent = false;

  init() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }
  dispose() {
    void this.ctx?.close();
    this.ctx = null;
  }

  private tone(freq: number, type: OscillatorType, dur: number, vol = 0.12, slide: number | null = null, delay = 0) {
    if (this.muted || this.silent) return;
    this.init();
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  /** combo가 높을수록 음이 올라간다 */
  brick(combo: number) {
    this.tone(420 + Math.min(combo, 14) * 38, "square", 0.07, 0.1, 620 + Math.min(combo, 14) * 38);
  }
  steel() {
    this.tone(180, "square", 0.06, 0.1, 140);
  }
  paddle() {
    this.tone(300, "triangle", 0.08, 0.14, 420);
  }
  wall() {
    this.tone(240, "triangle", 0.04, 0.07);
  }
  launch() {
    this.tone(360, "square", 0.1, 0.1, 720);
  }
  item(bad: boolean) {
    if (bad) {
      this.tone(300, "sawtooth", 0.18, 0.12, 120);
    } else {
      this.tone(784, "square", 0.07, 0.1);
      this.tone(1175, "square", 0.12, 0.1, null, 0.06);
    }
  }
  boom() {
    this.tone(160, "sawtooth", 0.28, 0.16, 40);
  }
  lose() {
    this.tone(330, "sawtooth", 0.14, 0.14, 250);
    this.tone(250, "sawtooth", 0.24, 0.14, 120, 0.12);
  }
  clear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, "square", 0.14, 0.12, null, i * 0.09));
  }
  over() {
    this.tone(440, "sawtooth", 0.15, 0.14, 390);
    this.tone(390, "sawtooth", 0.15, 0.14, 330, 0.15);
    this.tone(330, "sawtooth", 0.4, 0.14, 160, 0.3);
  }
  meow() {
    this.tone(580, "triangle", 0.12, 0.13, 760);
    this.tone(760, "triangle", 0.16, 0.12, 520, 0.1);
  }
}
