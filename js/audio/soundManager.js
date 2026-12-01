// Tone.js 教室環境與互動音效管理模組
// 包含：台灣高中上下課西敏寺鐘聲、大觸屏點擊、投影片翻頁、電子講桌按鍵、門窗開闔、吊扇冷氣環境風聲、人物對話與測驗回饋音效

class SoundManager {
  constructor() {
    this.initialized = false;
    this.muted = false;
    this.ambientPausedForVideo = false;
    this.fanLevel = 0; // 0: 關, 1: 微風, 2: 強風
    this.acOn = true;

    this.synths = {};
    this.ambientNoise = null;
    this.ambientFilter = null;
    this.ambientGain = null;
  }

  async init() {
    if (this.initialized) return true;
    const Tone = window.Tone;
    if (!Tone) return false;

    try {
      await Tone.start();

      // 主音量限制器，確保聲音溫和不刺耳
      this.limiter = new Tone.Limiter(-3).toDestination();

      // 1. 校園鐘聲合成器（溫暖鐘琴音色）
      this.synths.chime = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle8' },
        envelope: { attack: 0.02, decay: 1.4, sustain: 0.15, release: 2.2 },
        volume: -10
      }).connect(this.limiter);

      // 2. UI / 大觸屏清脆點擊與翻頁音
      this.synths.ui = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.005, decay: 0.12, sustain: 0.0, release: 0.1 },
        volume: -14
      }).connect(this.limiter);

      // 3. 人物對話語氣提示音
      this.synths.voice = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.01, decay: 0.14, sustain: 0.05, release: 0.18 },
        volume: -13
      }).connect(this.limiter);

      // 4. 機械開關 / 門把 / 抽屜低頻敲擊音
      this.synths.mech = new Tone.MembraneSynth({
        pitchDecay: 0.03,
        octaves: 2.5,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.08 },
        volume: -15
      }).connect(this.limiter);

      // 5. 紙張翻閱 / 窗簾拉動摩擦音
      this.pageFilter = new Tone.Filter(1600, 'bandpass').connect(this.limiter);
      this.synths.swish = new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.02, decay: 0.16, sustain: 0, release: 0.08 },
        volume: -20
      }).connect(this.pageFilter);

      // 6. 吊扇與冷氣極輕柔背景氣流聲
      this.ambientGain = new Tone.Gain(0).connect(this.limiter);
      this.ambientFilter = new Tone.Filter(280, 'lowpass').connect(this.ambientGain);
      this.ambientNoise = new Tone.Noise('brown').connect(this.ambientFilter);
      this.ambientNoise.start();

      this.initialized = true;
      this.updateAmbientSound();
      return true;
    } catch (err) {
      console.warn('音訊初始化略過：', err);
      return false;
    }
  }

  async ensureReady() {
    if (this.muted) return false;
    if (!this.initialized) {
      await this.init();
    } else if (window.Tone && window.Tone.context.state !== 'running') {
      try {
        await window.Tone.context.resume();
      } catch (_) {}
    }
    return this.initialized && !this.muted;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (window.Tone && window.Tone.Destination) {
      window.Tone.Destination.mute = this.muted;
    }
    this.updateAmbientSound();
    return this.muted;
  }

  setVideoPlaying(isPlaying) {
    this.ambientPausedForVideo = isPlaying;
    this.updateAmbientSound();
  }

  setEnvironmentState({ fanLevel, acOn }) {
    if (typeof fanLevel === 'number') this.fanLevel = fanLevel;
    if (typeof acOn === 'boolean') this.acOn = acOn;
    this.updateAmbientSound();
  }

  updateAmbientSound() {
    if (!this.initialized || !this.ambientGain || !this.ambientFilter) return;
    if (this.muted || this.ambientPausedForVideo) {
      this.ambientGain.gain.rampTo(0, 0.3);
      return;
    }
    let level = 0;
    let freq = 240;
    if (this.acOn) {
      level += 0.012;
      freq = 260;
    }
    if (this.fanLevel === 1) {
      level += 0.016;
      freq = 320;
    } else if (this.fanLevel === 2) {
      level += 0.03;
      freq = 420;
    }
    this.ambientFilter.frequency.rampTo(freq, 0.4);
    this.ambientGain.gain.rampTo(level, 0.4);
  }

  // 大觸屏點擊 / 一般按鈕
  async playClick() {
    if (!(await this.ensureReady())) return;
    const now = window.Tone.now();
    this.synths.ui.triggerAttackRelease('C6', '32n', now);
  }

  // 投影片切換音效
  async playSlideChange(direction = 1) {
    if (!(await this.ensureReady())) return;
    const now = window.Tone.now();
    if (direction >= 0) {
      this.synths.ui.triggerAttackRelease('E5', '32n', now);
      this.synths.ui.triggerAttackRelease('A5', '32n', now + 0.055);
    } else {
      this.synths.ui.triggerAttackRelease('A5', '32n', now);
      this.synths.ui.triggerAttackRelease('E5', '32n', now + 0.055);
    }
  }

  // 機械開關（電燈、冷氣、吊扇、抽屜、門窗）
  async playSwitch(on = true) {
    if (!(await this.ensureReady())) return;
    const now = window.Tone.now();
    this.synths.mech.triggerAttackRelease(on ? 'G3' : 'D3', '32n', now);
  }

  // 翻書 / 拉窗簾 / 擦黑板摩擦音
  async playSwish() {
    if (!(await this.ensureReady())) return;
    this.synths.swish.triggerAttackRelease('16n');
  }

  // 台灣高中經典上下課鐘聲（西敏寺鐘聲前奏）
  async playSchoolBell() {
    if (!(await this.ensureReady())) return;
    const now = window.Tone.now();
    const notes = [
      ['E4', 0.0, 0.45],
      ['G#4', 0.48, 0.45],
      ['F#4', 0.96, 0.45],
      ['B3', 1.44, 0.9],
      ['E4', 2.5, 0.45],
      ['F#4', 2.98, 0.45],
      ['G#4', 3.46, 0.45],
      ['E4', 3.94, 1.1]
    ];
    notes.forEach(([note, offset, dur]) => {
      this.synths.chime.triggerAttackRelease(note, dur, now + offset);
    });
  }

  // 人物互動語氣音效
  async playCharacterGreeting(role = 'student') {
    if (!(await this.ensureReady())) return;
    const now = window.Tone.now();
    if (role === 'teacher') {
      this.synths.voice.triggerAttackRelease('F4', '16n', now);
      this.synths.voice.triggerAttackRelease('A4', '16n', now + 0.09);
      this.synths.voice.triggerAttackRelease('C5', '8n', now + 0.18);
    } else if (role === 'sleepy') {
      this.synths.voice.triggerAttackRelease('D4', '16n', now);
      this.synths.voice.triggerAttackRelease('D5', '16n', now + 0.08);
    } else {
      this.synths.voice.triggerAttackRelease('G4', '16n', now);
      this.synths.voice.triggerAttackRelease('B4', '16n', now + 0.08);
      this.synths.voice.triggerAttackRelease('D5', '16n', now + 0.16);
    }
  }

  // 隨堂測驗答對 / 答錯音效
  async playQuizResult(correct = true) {
    if (!(await this.ensureReady())) return;
    const now = window.Tone.now();
    if (correct) {
      ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => {
        this.synths.chime.triggerAttackRelease(n, '8n', now + i * 0.08);
      });
    } else {
      this.synths.voice.triggerAttackRelease('E4', '8n', now);
      this.synths.voice.triggerAttackRelease('C#4', '4n', now + 0.15);
    }
  }
}

export const soundManager = new SoundManager();
