/**
 * SKY BUDDIES · 本地存档
 * localStorage 键统一带 sky-buddies: 前缀；隐私模式降级为内存存档。
 */

const PREFIX = "sky-buddies:";
const KEY_BEST = PREFIX + "best";
const KEY_STATS = PREFIX + "stats";
const KEY_SETTINGS = PREFIX + "settings";
const KEY_TUTORIAL = PREFIX + "tutorial-seen";
const KEY_LANG = PREFIX + "lang";
const KEY_NAME = PREFIX + "pilot-name";

const mem = new Map();

function readRaw(key) {
  try { return localStorage.getItem(key); } catch (_) { return mem.get(key) ?? null; }
}
function writeRaw(key, val) {
  try { localStorage.setItem(key, val); } catch (_) { mem.set(key, val); }
}
function readJSON(key, fallback) {
  const raw = readRaw(key);
  if (!raw) return fallback;
  try { return JSON.parse(raw); } catch (_) { return fallback; }
}

export const Save = {
  getBest() {
    const v = readJSON(KEY_BEST, { score: 0, wave: 0, date: "" });
    return v && typeof v.score === "number" ? v : { score: 0, wave: 0, date: "" };
  },
  setBest(score, wave) {
    const prev = this.getBest();
    const best = {
      score: Math.max(prev.score || 0, score || 0),
      wave: Math.max(prev.wave || 0, wave || 0),
      date: new Date().toISOString().slice(0, 10)
    };
    writeRaw(KEY_BEST, JSON.stringify(best));
    return best;
  },

  getStats() {
    return readJSON(KEY_STATS, { runs: 0, kills: 0, bosses: 0, bestWave: 0, powerMax: 1, shares: 0 });
  },
  addRun({ kills = 0, wave = 0, bosses = 0, power = 1 } = {}) {
    const s = this.getStats();
    s.runs += 1;
    s.kills += kills;
    s.bosses += bosses;
    s.bestWave = Math.max(s.bestWave || 0, wave);
    s.powerMax = Math.max(s.powerMax || 1, power);
    writeRaw(KEY_STATS, JSON.stringify(s));
    return s;
  },
  addShare(platform) {
    const s = this.getStats();
    s.shares = (s.shares || 0) + 1;
    s.lastShare = String(platform || "link");
    writeRaw(KEY_STATS, JSON.stringify(s));
    return s;
  },

  getSettings() {
    return readJSON(KEY_SETTINGS, {
      master: 80, sfx: 78, music: 55,
      quality: "auto", motion: true
    });
  },
  setSettings(patch) {
    const s = Object.assign(this.getSettings(), patch);
    writeRaw(KEY_SETTINGS, JSON.stringify(s));
    return s;
  },

  isTutorialSeen() { return readRaw(KEY_TUTORIAL) === "1"; },
  markTutorialSeen() { writeRaw(KEY_TUTORIAL, "1"); },
  resetTutorial() {
    try { localStorage.removeItem(KEY_TUTORIAL); } catch (_) { mem.delete(KEY_TUTORIAL); }
  },

  getLang() { return readRaw(KEY_LANG); },
  setLang(l) { writeRaw(KEY_LANG, l); },

  getName() {
    return String(readRaw(KEY_NAME) || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 24);
  },
  setName(name) {
    const clean = String(name || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 24);
    if (clean) writeRaw(KEY_NAME, clean);
    else {
      try { localStorage.removeItem(KEY_NAME); } catch (_) { mem.delete(KEY_NAME); }
    }
    return clean;
  },

  clearProgress() {
    [KEY_BEST, KEY_STATS, KEY_TUTORIAL].forEach((k) => {
      try { localStorage.removeItem(k); } catch (_) { mem.delete(k); }
    });
  }
};
