/** 8비트 효과음 합성기 (외부 소리 파일 없이 Web Audio로 바로 만든다) */
export class RetroAudio {
  private ctx: AudioContext | null = null;
  muted = false;

  /** 브라우저 정책상 사용자가 누른 뒤에 불러야 소리가 나요 */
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

  private tone(freq: number, type: OscillatorType, duration: number, vol = 0.15, slideFreq: number | null = null, delay = 0) {
    if (this.muted) return;
    this.init();
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideFreq) osc.frequency.exponentialRampToValueAtTime(slideFreq, now + duration);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playJump(combo = 1) {
    const boost = Math.min(combo * 6, 180);
    this.tone(340 + boost, "square", 0.08, 0.11, 560 + boost);
    if (combo % 10 === 0) this.playMeow();
  }
  playMeow() {
    this.tone(580, "triangle", 0.12, 0.16, 760, 0);
    this.tone(760, "triangle", 0.16, 0.14, 520, 0.1);
  }
  playCoin() {
    this.tone(987.77, "square", 0.07, 0.12, null, 0);
    this.tone(1318.51, "square", 0.14, 0.12, null, 0.06);
  }
  playSpring() {
    this.tone(240, "triangle", 0.25, 0.18, 880);
  }
  playRocket() {
    this.tone(180, "sawtooth", 0.45, 0.15, 920);
  }
  playShieldSave() {
    this.tone(440, "square", 0.09, 0.15, 660, 0);
    this.tone(660, "square", 0.18, 0.15, 880, 0.08);
  }
  playFever() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.tone(n, "square", 0.12, 0.13, null, i * 0.06));
  }
  playCrack() {
    this.tone(220, "sawtooth", 0.09, 0.12, 110);
  }
  playGameOver() {
    this.tone(440, "sawtooth", 0.15, 0.15, 390, 0);
    this.tone(390, "sawtooth", 0.15, 0.15, 340, 0.15);
    this.tone(330, "sawtooth", 0.35, 0.15, 180, 0.3);
  }
}
