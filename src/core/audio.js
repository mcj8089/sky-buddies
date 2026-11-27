/**
 * SKY BUDDIES · 音频
 * 开屏期 fetch + decode 全部 WAV；单文件构建时由 window.__EMBEDDED_AUDIO__
 * 提供 data URI，file:// 双击也能播。三总线：master → sfx / music。
 */

const AUDIO_BASE = "assets/audio/";

class Bus {
  constructor(ctx) {
    this.ctx = ctx;
    this.node = ctx.createGain();
    this.node.connect(ctx.destination);
    this._v = 1;
  }
  get volume() { return this._v; }
  set volume(v) {
    this._v = Math.max(0, Math.min(1, v));
    const now = this.ctx.currentTime;
    this.node.gain.cancelScheduledValues(now);
    this.node.gain.setTargetAtTime(this._v, now, 0.04);
  }
}

export class AudioMgr {
  constructor(manifest) {
    this.manifest = manifest || {};
    this.buffers = new Map();
    this.ctx = null;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.musicKey = null;
    this.musicNodes = [];
    this._unlocked = false;
    this._lastPlay = {};
  }

  async init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = new Bus(this.ctx);
    this.sfxBus = new Bus(this.ctx);
    this.musicBus = new Bus(this.ctx);
    this.sfxBus.node.connect(this.master.node);
    this.musicBus.node.connect(this.master.node);
  }

  sourceFor(key) {
    const embedded = typeof window !== "undefined" && window.__EMBEDDED_AUDIO__;
    if (embedded && embedded[key]) return embedded[key];
    return AUDIO_BASE + (this.manifest[key] || key + ".wav");
  }

  async preload(onProgress) {
    if (!this.ctx) await this.init();
    if (!this.ctx) return;
    const keys = Object.keys(this.manifest);
    let done = 0;
    await Promise.all(keys.map(async (key) => {
      try {
        const res = await fetch(this.sourceFor(key));
        const ab = await res.arrayBuffer();
        this.buffers.set(key, await this.ctx.decodeAudioData(ab));
      } catch (e) {
        console.warn("[audio] decode failed:", key, e);
      }
      done += 1;
      if (onProgress) onProgress(done / keys.length);
    }));
  }

  unlock() {
    if (!this.ctx || this._unlocked) return;
    this._unlocked = true;
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  play(key, { volume = 1, rate = 1, throttle = 0 } = {}) {
    const buf = this.buffers.get(key);
    if (!buf || !this.ctx) return;
    if (throttle > 0) {
      const now = performance.now();
      if (now - (this._lastPlay[key] || 0) < throttle) return;
      this._lastPlay[key] = now;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(this.sfxBus.node);
    src.start();
    src.onended = () => { try { src.disconnect(); g.disconnect(); } catch (_) { /* noop */ } };
  }

  playMusic(key, { fade = 0.9, volume = 1 } = {}) {
    if (!this.ctx) return;
    if (this.musicKey === key) return;
    this.musicKey = key;
    const now = this.ctx.currentTime;
    for (const old of this.musicNodes) {
      try {
        old.gain.gain.cancelScheduledValues(now);
        old.gain.gain.setTargetAtTime(0, now, fade / 3);
        old.src.stop(now + fade + 0.1);
      } catch (_) { /* noop */ }
    }
    this.musicNodes = [];
    const buf = this.buffers.get(key);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    src.connect(g);
    g.connect(this.musicBus.node);
    src.start();
    g.gain.setTargetAtTime(volume, now, fade / 2.4);
    this.musicNodes.push({ src, gain: g });
  }

  stopMusic(fade = 0.6) {
    if (!this.ctx) return;
    this.musicKey = null;
    const now = this.ctx.currentTime;
    for (const n of this.musicNodes) {
      try {
        n.gain.gain.setTargetAtTime(0, now, fade / 3);
        n.src.stop(now + fade + 0.1);
      } catch (_) { /* noop */ }
    }
    this.musicNodes = [];
  }

  setMaster(v) { if (this.master) this.master.volume = v; }
  setSfx(v) { if (this.sfxBus) this.sfxBus.volume = v; }
  setMusic(v) { if (this.musicBus) this.musicBus.volume = v; }

  duck(on) {
    if (!this.master) return;
    if (on) {
      this._backup = this.master.volume;
      this.master.volume = 0;
    } else {
      this.master.volume = this._backup ?? 0.8;
    }
  }
}
