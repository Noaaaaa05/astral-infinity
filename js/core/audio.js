// =============================================================
// サウンド：Web Audio API による完全プロシージャル生成
//  - 効果音（斬撃・魔法・爆発・会心・レベルアップ・ガチャ等）
//  - BGM（シーン別のテンポ・音階・コード進行で自動演奏）
//  外部音源ファイル不要。iOS では最初のタップで AudioContext を解錠。
// =============================================================
import { makeRng } from './rng.js';

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const SCALES = {
  minor: [0, 2, 3, 5, 7, 8, 10],
  harm: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phryg: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
};

// BGM テーマ定義（ワールドを追加する際はここに追加）
export const BGM_THEMES = {
  home: { bpm: 76, root: 50, scale: 'dorian', prog: [0, 5, 3, 4], pad: 0.5, arp: 'slow', bass: 'long', drums: 'none', lead: 0.25, seed: 11 },
  forest: { bpm: 128, root: 57, scale: 'minor', prog: [0, 5, 2, 6], pad: 0.32, arp: 'fast', bass: 'drive', drums: 'beat', lead: 0.35, seed: 21 },
  forestNight: { bpm: 118, root: 55, scale: 'dorian', prog: [0, 3, 5, 4], pad: 0.4, arp: 'fast', bass: 'drive', drums: 'half', lead: 0.3, seed: 33 },
  gold: { bpm: 136, root: 60, scale: 'lydian', prog: [0, 4, 5, 3], pad: 0.3, arp: 'fast', bass: 'drive', drums: 'beat', lead: 0.35, seed: 41 },
  boss: { bpm: 150, root: 52, scale: 'harm', prog: [0, 0, 5, 4], pad: 0.35, arp: 'fast', bass: 'heavy', drums: 'heavy', lead: 0.4, seed: 51 },
  gacha: { bpm: 84, root: 62, scale: 'lydian', prog: [0, 4, 1, 4], pad: 0.5, arp: 'sparkle', bass: 'long', drums: 'none', lead: 0.0, seed: 61 },
  result: { bpm: 96, root: 60, scale: 'major', prog: [0, 3, 4, 0], pad: 0.45, arp: 'slow', bass: 'long', drums: 'soft', lead: 0.3, seed: 71 },
  // 巨大ボス（神域討伐）：ボスの属性・個性ごとの戦闘曲（手続き生成。音源ファイルは使わない）
  giantFire: { bpm: 158, root: 50, scale: 'phryg', prog: [0, 1, 0, 6], pad: 0.32, arp: 'fast', bass: 'heavy', drums: 'heavy', lead: 0.42, seed: 101 },
  giantIce: { bpm: 142, root: 54, scale: 'harm', prog: [0, 5, 3, 4], pad: 0.42, arp: 'sparkle', bass: 'heavy', drums: 'heavy', lead: 0.36, seed: 102 },
  giantLight: { bpm: 148, root: 57, scale: 'harm', prog: [0, 3, 4, 4], pad: 0.4, arp: 'fast', bass: 'drive', drums: 'heavy', lead: 0.4, seed: 103 },
  giantDeep: { bpm: 132, root: 45, scale: 'phryg', prog: [0, 0, 1, 6], pad: 0.5, arp: 'slow', bass: 'heavy', drums: 'half', lead: 0.3, seed: 104 },
  giantWind: { bpm: 162, root: 52, scale: 'dorian', prog: [0, 6, 5, 4], pad: 0.3, arp: 'fast', bass: 'drive', drums: 'heavy', lead: 0.4, seed: 105 },
  giantThunder: { bpm: 140, root: 43, scale: 'minor', prog: [0, 0, 5, 6], pad: 0.36, arp: 'fast', bass: 'heavy', drums: 'heavy', lead: 0.34, seed: 106 },
  giantDark: { bpm: 136, root: 47, scale: 'harm', prog: [0, 1, 5, 4], pad: 0.48, arp: 'slow', bass: 'heavy', drums: 'heavy', lead: 0.38, seed: 107 },
  giantTime: { bpm: 152, root: 55, scale: 'lydian', prog: [0, 1, 6, 4], pad: 0.4, arp: 'sparkle', bass: 'drive', drums: 'heavy', lead: 0.36, seed: 108 },
  giantAstral: { bpm: 156, root: 59, scale: 'harm', prog: [0, 5, 6, 4], pad: 0.38, arp: 'sparkle', bass: 'heavy', drums: 'heavy', lead: 0.42, seed: 109 },
  giantVoid: { bpm: 128, root: 42, scale: 'phryg', prog: [0, 1, 0, 1], pad: 0.55, arp: 'slow', bass: 'heavy', drums: 'half', lead: 0.3, seed: 110 },
  giantCosmos: { bpm: 164, root: 49, scale: 'harm', prog: [0, 3, 1, 4], pad: 0.42, arp: 'fast', bass: 'heavy', drums: 'heavy', lead: 0.45, seed: 111 },
  giantSky: { bpm: 146, root: 60, scale: 'major', prog: [0, 5, 3, 4], pad: 0.45, arp: 'sparkle', bass: 'drive', drums: 'heavy', lead: 0.4, seed: 112 },
};

class AudioSystem {
  constructor() {
    this.ctx = null;
    this.master = null; this.bgmGain = null; this.seGain = null;
    this.bgmVol = 0.55; this.seVol = 0.8;
    this.enabled = true;
    this.noise = null;
    this.last = {};
    this.theme = null; this.themeId = null;
    this.timer = null; this.nextTime = 0; this.step = 0;
    this.activeVoices = 0;
  }

  /** ユーザー操作内で呼ぶ（iOS の自動再生制限対策） */
  unlock() {
    try {
      if (!this.ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) { this.enabled = false; return; }
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.9;
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 6;
        this.master.connect(comp); comp.connect(this.ctx.destination);
        this.bgmGain = this.ctx.createGain(); this.bgmGain.connect(this.master);
        this.seGain = this.ctx.createGain(); this.seGain.connect(this.master);
        this.applyVolumes();
        const len = this.ctx.sampleRate;
        this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        // 無音を一瞬鳴らして解錠
        const o = this.ctx.createOscillator(); const g = this.ctx.createGain(); g.gain.value = 0;
        o.connect(g); g.connect(this.master); o.start(); o.stop(this.ctx.currentTime + 0.01);
        if (this.themeId) this.playBgm(this.themeId, true);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.enabled = false; }
  }

  setVolumes(bgm, se) { this.bgmVol = bgm; this.seVol = se; this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    this.bgmGain.gain.value = this.bgmVol * 0.35;
    this.seGain.gain.value = this.seVol * 0.6;
  }
  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  // ------------------------------------------------------------
  // 効果音
  // ------------------------------------------------------------
  _ok(name, gap) {
    if (!this.ctx || !this.enabled || this.seVol <= 0) return false;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < gap) return false;
    if (this.activeVoices > 28) return false;
    this.last[name] = now;
    return true;
  }
  _voice(dur) { this.activeVoices++; setTimeout(() => { this.activeVoices--; }, dur * 1000 + 50); }

  _tone(type, f0, f1, dur, vol, dest, t0 = 0, attack = 0.005) {
    const c = this.ctx, t = c.currentTime + t0;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || this.seGain);
    o.start(t); o.stop(t + dur + 0.02);
  }
  _noise(dur, vol, ftype, f0, f1, q = 1, t0 = 0, dest) {
    const c = this.ctx, t = c.currentTime + t0;
    const s = c.createBufferSource(); s.buffer = this.noise;
    s.playbackRate.value = 1;
    const f = c.createBiquadFilter(); f.type = ftype; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || this.seGain);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  sfx(name, p = 0) {
    if (!this.ctx) return;
    switch (name) {
      case 'click': if (!this._ok(name, 0.03)) return; this._tone('triangle', 880, 1320, 0.06, 0.25); break;
      case 'back': if (!this._ok(name, 0.03)) return; this._tone('triangle', 660, 440, 0.07, 0.22); break;
      case 'slash': if (!this._ok(name, 0.05)) return; this._noise(0.12, 0.35, 'bandpass', 3200, 900, 1.2); break;
      case 'shoot': if (!this._ok(name, 0.05)) return; this._tone('sine', 900, 500, 0.08, 0.12); break;
      case 'arrow': if (!this._ok(name, 0.06)) return; this._noise(0.08, 0.2, 'highpass', 5000, 2000, 0.8); break;
      case 'magic': if (!this._ok(name, 0.06)) return; this._tone('sine', 520, 1040, 0.15, 0.14); this._tone('triangle', 780, 1560, 0.12, 0.08, null, 0.02); break;
      case 'hit': if (!this._ok(name, 0.045)) return; this._noise(0.06, 0.22, 'lowpass', 1800, 400, 0.7); break;
      case 'crit': if (!this._ok(name, 0.06)) return; this._tone('square', 1400, 700, 0.07, 0.12); this._noise(0.08, 0.25, 'highpass', 3000, 1500); break;
      case 'supercrit': if (!this._ok(name, 0.08)) return; this._tone('sawtooth', 1800, 600, 0.15, 0.14); this._noise(0.15, 0.3, 'bandpass', 2500, 600, 2); break;
      case 'godcrit': if (!this._ok(name, 0.2)) return;
        [0, 4, 7, 12, 16].forEach((n, i) => this._tone('triangle', mtof(84 + n), 0, 0.9, 0.12, null, i * 0.03));
        this._noise(0.6, 0.35, 'bandpass', 6000, 800, 1.5); break;
      case 'kill': if (!this._ok(name, 0.04)) return; this._tone('square', 300, 120, 0.06, 0.06); break;
      case 'explode': if (!this._ok(name, 0.07)) return; this._noise(0.45, 0.5, 'lowpass', 900, 80, 0.8); this._tone('sine', 120, 40, 0.35, 0.35); break;
      case 'thunder': if (!this._ok(name, 0.08)) return; this._noise(0.35, 0.45, 'bandpass', 2400, 300, 0.6); this._tone('sawtooth', 220, 55, 0.25, 0.12); break;
      case 'ice': if (!this._ok(name, 0.07)) return; this._tone('sine', 2200, 3300, 0.12, 0.1); this._noise(0.12, 0.15, 'highpass', 6000, 9000); break;
      case 'fire': if (!this._ok(name, 0.08)) return; this._noise(0.3, 0.28, 'lowpass', 1600, 300, 0.5); break;
      case 'dark': if (!this._ok(name, 0.08)) return; this._tone('sawtooth', 180, 90, 0.25, 0.1); this._tone('sine', 90, 60, 0.3, 0.2); break;
      case 'gem': {
        if (!this._ok(name, 0.025)) return;
        const n = 76 + (p % 12);
        this._tone('sine', mtof(n), mtof(n + 12), 0.07, 0.08); break;
      }
      case 'coin': if (!this._ok(name, 0.05)) return; this._tone('square', 1318, 0, 0.05, 0.06); this._tone('square', 1760, 0, 0.1, 0.06, null, 0.05); break;
      case 'diamond': if (!this._ok(name, 0.08)) return; [0, 7, 12, 19].forEach((n, i) => this._tone('triangle', mtof(88 + n), 0, 0.25, 0.08, null, i * 0.04)); break;
      case 'heal': if (!this._ok(name, 0.2)) return; [0, 4, 7].forEach((n, i) => this._tone('sine', mtof(72 + n), 0, 0.4, 0.12, null, i * 0.06)); break;
      case 'hurt': if (!this._ok(name, 0.12)) return; this._tone('sawtooth', 220, 90, 0.18, 0.2); this._noise(0.12, 0.25, 'lowpass', 1200, 200); break;
      case 'dash': if (!this._ok(name, 0.08)) return; this._noise(0.22, 0.3, 'bandpass', 800, 3000, 1.5); break;
      case 'levelup': if (!this._ok(name, 0.3)) return; [0, 4, 7, 12, 16, 19].forEach((n, i) => this._tone('triangle', mtof(72 + n), 0, 0.35, 0.13, null, i * 0.055)); break;
      case 'select': if (!this._ok(name, 0.1)) return; [0, 7, 12].forEach((n, i) => this._tone('sine', mtof(79 + n), 0, 0.25, 0.14, null, i * 0.04)); break;
      case 'chest': if (!this._ok(name, 0.3)) return; [0, 3, 7, 10, 12, 15, 19, 24].forEach((n, i) => this._tone('triangle', mtof(70 + n), 0, 0.3, 0.1, null, i * 0.06)); break;
      case 'evolve': if (!this._ok(name, 0.5)) return;
        [0, 4, 7, 11, 14, 19, 23, 26].forEach((n, i) => this._tone('sawtooth', mtof(60 + n), 0, 0.5, 0.06, null, i * 0.07));
        this._noise(1.2, 0.25, 'bandpass', 500, 8000, 2); break;
      case 'ult': if (!this._ok(name, 0.4)) return;
        this._tone('sawtooth', 110, 880, 0.6, 0.16); this._noise(0.8, 0.35, 'bandpass', 300, 6000, 1.5);
        this._tone('sine', 55, 30, 1.0, 0.4, null, 0.55); break;
      case 'warning': if (!this._ok(name, 0.5)) return;
        for (let i = 0; i < 3; i++) { this._tone('square', 440, 440, 0.22, 0.1, null, i * 0.5); this._tone('square', 330, 330, 0.22, 0.1, null, i * 0.5 + 0.25); } break;
      case 'roar': if (!this._ok(name, 0.8)) return; // 巨大ボスの咆哮（出現・形態変化）
        this._noise(1.1, 0.5, 'lowpass', 700, 120, 0.9); this._tone('sawtooth', 140, 55, 1.0, 0.18); this._tone('square', 95, 48, 0.9, 0.08, null, 0.05); break;
      case 'quake': if (!this._ok(name, 0.25)) return; this._noise(0.6, 0.45, 'lowpass', 300, 40, 0.7); this._tone('sine', 60, 30, 0.5, 0.35); break;
      case 'giantWarn': if (!this._ok(name, 1)) return; // 巨大ボスの WARNING（低い警報を 2 回）
        for (let i = 0; i < 2; i++) { this._tone('sawtooth', 220, 180, 0.5, 0.12, null, i * 0.8); this._tone('square', 110, 90, 0.5, 0.08, null, i * 0.8 + 0.02); this._noise(0.4, 0.15, 'lowpass', 600, 100, 0.8); } break;
      case 'bossDown': if (!this._ok(name, 0.5)) return;
        this._noise(1.6, 0.55, 'lowpass', 1200, 50, 0.6); this._tone('sine', 80, 25, 1.4, 0.45);
        [0, 4, 7, 12].forEach((n, i) => this._tone('triangle', mtof(67 + n), 0, 0.8, 0.1, null, 0.6 + i * 0.1)); break;
      case 'clear': if (!this._ok(name, 1)) return;
        [[0, 0], [4, 0.12], [7, 0.24], [12, 0.36], [7, 0.6], [12, 0.72], [16, 0.84], [19, 1.0]].forEach(([n, t]) => this._tone('triangle', mtof(67 + n), 0, 0.5, 0.13, null, t)); break;
      case 'fail': if (!this._ok(name, 1)) return; [[0, 0], [-3, 0.25], [-7, 0.5], [-12, 0.8]].forEach(([n, t]) => this._tone('triangle', mtof(64 + n), 0, 0.6, 0.12, null, t)); break;
      case 'gachaCharge': if (!this._ok(name, 0.3)) return; this._tone('sawtooth', 110, 1760, 1.6, 0.07); this._noise(1.6, 0.15, 'bandpass', 400, 7000, 3); break;
      case 'gachaBurst': {
        if (!this._ok(name, 0.15)) return;
        const tier = p | 0;
        const base = 64 + tier * 2;
        const chord = tier >= 7 ? [0, 4, 7, 11, 14, 18, 21, 24] : tier >= 4 ? [0, 4, 7, 11, 14, 19] : tier >= 2 ? [0, 4, 7, 12] : [0, 7];
        chord.forEach((n, i) => this._tone(tier >= 5 ? 'sawtooth' : 'triangle', mtof(base + n), 0, 0.9 + tier * 0.1, 0.07, null, i * 0.035));
        this._noise(0.5 + tier * 0.1, 0.18 + tier * 0.03, 'highpass', 2000, 9000);
        if (tier >= 4) this._tone('sine', 65, 30, 1.2, 0.35);
        break;
      }
      case 'cardFlip': if (!this._ok(name, 0.04)) return; this._noise(0.07, 0.2, 'highpass', 3000, 6000); break;
      case 'unlock': if (!this._ok(name, 0.5)) return; [0, 7, 12, 16, 19, 24].forEach((n, i) => this._tone('triangle', mtof(72 + n), 0, 0.6, 0.1, null, i * 0.08)); break;
      case 'error': if (!this._ok(name, 0.2)) return; this._tone('square', 200, 150, 0.15, 0.1); this._tone('square', 150, 120, 0.15, 0.1, null, 0.12); break;
      case 'buy': if (!this._ok(name, 0.1)) return; [0, 12].forEach((n, i) => this._tone('square', mtof(84 + n), 0, 0.1, 0.06, null, i * 0.07)); break;
      case 'timestop': if (!this._ok(name, 0.5)) return; this._tone('sine', 1200, 60, 1.2, 0.2); this._noise(0.8, 0.2, 'lowpass', 4000, 100); break;
      default: break;
    }
  }

  // ------------------------------------------------------------
  // BGM シーケンサ
  // ------------------------------------------------------------
  playBgm(id, force) {
    if (this.themeId === id && !force && this.timer) return;
    this.themeId = id;
    this.theme = BGM_THEMES[id] || BGM_THEMES.home;
    if (!this.ctx) return;
    this.stopBgm(true);
    this.step = 0;
    this.nextTime = this.ctx.currentTime + 0.1;
    this.melody = this._makeMelody(this.theme);
    this.timer = setInterval(() => this._schedule(), 60);
  }
  stopBgm(keepId) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (!keepId) this.themeId = null;
  }

  _makeMelody(th) {
    const r = makeRng(th.seed);
    const notes = [];
    for (let i = 0; i < 32; i++) {
      // 8分音符×32 = 4小節のモチーフ
      if (r() < 0.32) notes.push(null);
      else notes.push(r.pick([0, 1, 2, 2, 3, 4, 4, 5, 6, 7]));
    }
    return notes;
  }

  _schedule() {
    if (!this.ctx || !this.theme) return;
    const th = this.theme;
    const s16 = 60 / th.bpm / 4;
    while (this.nextTime < this.ctx.currentTime + 0.25) {
      this._playStep(this.step, this.nextTime, s16);
      this.nextTime += s16;
      this.step++;
    }
  }

  _note(type, freq, t, dur, vol, cutoff) {
    const c = this.ctx;
    const o = c.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (cutoff) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
      o.connect(f); f.connect(g);
    } else o.connect(g);
    g.connect(this.bgmGain);
    o.start(t); o.stop(t + dur + 0.05);
  }
  _drum(kind, t, vol) {
    const c = this.ctx;
    if (kind === 'kick') {
      const o = c.createOscillator(); const g = c.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g); g.connect(this.bgmGain); o.start(t); o.stop(t + 0.25);
    } else {
      const s = c.createBufferSource(); s.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = kind === 'hat' ? 'highpass' : 'bandpass';
      f.frequency.value = kind === 'hat' ? 7000 : 1800;
      const g = c.createGain();
      const d = kind === 'hat' ? 0.04 : 0.14;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      s.connect(f); f.connect(g); g.connect(this.bgmGain);
      s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
    }
  }

  _playStep(step, t, s16) {
    const th = this.theme;
    const sc = SCALES[th.scale] || SCALES.minor;
    const bar = Math.floor(step / 16) % th.prog.length;
    const inBar = step % 16;
    const deg = th.prog[bar];
    const tone = (d, oct = 0) => {
      const idx = deg + d;
      const o = Math.floor(idx / sc.length);
      return th.root + sc[((idx % sc.length) + sc.length) % sc.length] + 12 * (o + oct);
    };
    // パッド（小節頭）
    if (inBar === 0 && th.pad > 0) {
      const dur = s16 * 16 * 1.02;
      [0, 2, 4].forEach((d) => {
        const f = mtof(tone(d));
        this._note('sawtooth', f, t, dur, 0.035 * th.pad * 2, 900);
        this._note('sawtooth', f * 1.006, t, dur, 0.03 * th.pad * 2, 700);
      });
    }
    // ベース
    if (th.bass === 'long' && inBar % 8 === 0) this._note('triangle', mtof(tone(0, -2)), t, s16 * 8, 0.18);
    if (th.bass === 'drive' && inBar % 2 === 0) this._note('sawtooth', mtof(tone(inBar % 8 === 6 ? 4 : 0, -2)), t, s16 * 1.6, 0.11, 500);
    if (th.bass === 'heavy' && inBar % 2 === 0) { this._note('sawtooth', mtof(tone(0, -2)), t, s16 * 1.5, 0.14, 380); this._note('square', mtof(tone(0, -3)), t, s16 * 1.2, 0.06, 300); }
    // アルペジオ
    const arpSeq = [0, 2, 4, 7, 4, 2, 4, 7];
    if (th.arp === 'fast') this._note('square', mtof(tone(arpSeq[inBar % 8], 1)), t, s16 * 0.9, 0.025, 2400);
    if (th.arp === 'slow' && inBar % 2 === 0) this._note('triangle', mtof(tone(arpSeq[(inBar / 2) % 8], 1)), t, s16 * 3, 0.05);
    if (th.arp === 'sparkle' && inBar % 2 === 0) this._note('sine', mtof(tone(arpSeq[(inBar / 2) % 8], 2)), t, s16 * 4, 0.05);
    // メロディ
    if (th.lead > 0 && inBar % 2 === 0) {
      const mi = (Math.floor(step / 2)) % this.melody.length;
      const n = this.melody[mi];
      if (n !== null && n !== undefined) this._note('triangle', mtof(tone(n, 1)), t, s16 * 1.8, 0.06 * th.lead * 2.2);
    }
    // ドラム
    if (th.drums === 'beat') {
      if (inBar % 4 === 0) this._drum('kick', t, 0.5);
      if (inBar % 8 === 4) this._drum('snare', t, 0.2);
      if (inBar % 2 === 1) this._drum('hat', t, 0.06);
    } else if (th.drums === 'heavy') {
      if (inBar % 4 === 0 || inBar === 10) this._drum('kick', t, 0.6);
      if (inBar % 8 === 4) this._drum('snare', t, 0.28);
      this._drum('hat', t, inBar % 2 ? 0.05 : 0.03);
    } else if (th.drums === 'half') {
      if (inBar === 0) this._drum('kick', t, 0.45);
      if (inBar === 8) this._drum('snare', t, 0.18);
      if (inBar % 4 === 2) this._drum('hat', t, 0.05);
    } else if (th.drums === 'soft') {
      if (inBar % 8 === 0) this._drum('kick', t, 0.3);
      if (inBar % 4 === 2) this._drum('hat', t, 0.04);
    }
  }
}

export const audio = new AudioSystem();
