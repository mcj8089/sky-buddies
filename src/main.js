/**
 * SKY BUDDIES · CLOUD PATROL
 * ------------------------------------------------------------------
 * 启动顺序：语言 → 域名锁 → 3D 舞台 → 音频/贴图预载 → 菜单 → 飞行。
 * 所有资源本地化，单文件构建时由 data URI 接管。
 */

import { GAME_CONFIG } from "../config/game.config.js";
import { DOMAIN_CONFIG } from "../config/domains.config.js";
import { ADS_CONFIG } from "../config/ads.config.js";
import { createStage } from "./art/scene.js";
import { createEffects } from "./art/effects.js";
import { createGame } from "./game/engine.js";
import { AudioMgr } from "./core/audio.js";
import { Save } from "./core/save.js";
import { initI18n, t, applyI18n, applyDocumentLang, lang } from "./core/i18n.js";
import { guardDomain } from "./core/domain.js";
import { imgSrc, loadImage } from "./core/assets.js";
import { showRewarded } from "./core/ads.js";
import { ShareStudio } from "./ui/share.js";
import { createUI } from "./ui/ui.js";

const AUDIO_MANIFEST = {
  menu_theme: "menu_theme.mp3",
  sky_patrol: "sky_patrol.mp3",
  boss_theme: "boss_theme.mp3",
  shoot: "shoot.wav",
  hit: "hit.wav",
  enemyBoom: "enemy_boom.wav",
  playerBoom: "player_boom.wav",
  bossBoom: "boss_boom.wav",
  explosion: "enemy_boom.wav",
  powerup: "powerup.wav",
  shield: "shield_up.wav",
  shieldBreak: "shield_break.wav",
  warn: "warn.wav",
  wave: "wave_start.wav",
  bossAlarm: "boss_alarm.wav",
  victory: "victory.wav",
  gameover: "game_over.wav",
  high: "new_high.wav",
  click: "ui_click.wav",
  hover: "ui_hover.wav",
  back: "ui_back.wav",
  open: "ui_open.wav",
  share: "share_pop.wav",
  splash: "wind_ambient.wav"
};

const params = new URLSearchParams(location.search);
const FAST = params.get("fast") === "1";

/* ---------------------------------------------------------------- 启动 */
const i18nInfo = initI18n(Save.getLang());
if (i18nInfo.from === "url") Save.setLang(i18nInfo.lang);
applyI18n();
applyDocumentLang();

const sdk = window.GameSDK;
if (sdk) {
  try {
    sdk.init({ domain: DOMAIN_CONFIG, ads: ADS_CONFIG });
    sdk.trackLoad({ lang: lang(), ref: params.get("ref") || "direct" });
  } catch (e) {
    console.warn("[sdk] init failed", e);
  }
}
guardDomain();

assignArtSources();

const settings = Save.getSettings();
const stage = createStage(document.getElementById("stage"), { quality: settings.quality || "auto" });
stage.setMode("menu");
const fx = createEffects(stage);
const audio = new AudioMgr(AUDIO_MANIFEST);

let ui = null;
let game = null;
let running = false;
let lastVisibilityPause = 0;

const share = new ShareStudio({
  t,
  save: Save,
  audio,
  onToast: (msg) => ui && ui.toast(msg),
  onClose: () => {},
  elements: {
    overlay: document.getElementById("overlay-share"),
    closeBtn: document.getElementById("share-close"),
    nameInput: document.getElementById("share-name"),
    platforms: document.getElementById("share-platforms"),
    copyBtn: document.getElementById("share-copy"),
    downloadBtn: document.getElementById("share-download"),
    nativeBtn: document.getElementById("share-native"),
    cardCanvas: document.getElementById("share-card-canvas"),
    copyField: document.getElementById("share-copy-field"),
    subtitle: document.getElementById("share-sub"),
    hint: document.getElementById("share-hint")
  }
});

const actions = {
  play: () => startFlight({ tutorial: !Save.isTutorialSeen() }),
  restart: () => startFlight({ tutorial: false }),
  replayTutorial: () => startFlight({ tutorial: true, force: true }),
  home: () => goHome(),
  revive: () => tryRevive(),
  resetProgress: () => { ui && ui.refreshStats(); }
};

ui = createUI({
  audio,
  share,
  actions,
  onQuality: (q) => {
    stage.setQuality(q);
    stage.resize();
  }
});

game = createGame(stage, fx, {
  audio,
  bgm: GAME_CONFIG.audio.bgm,
  callbacks: {
    onScore: (score) => ui.setScore(score),
    onWave: (n) => ui.setWave(n),
    onBanner: (data) => ui.showBanner(data),
    onPowerup: (data) => {
      ui.setPower(data.level);
      if (data.kind === "shield") ui.toast(t("powerup_get", { name: t("powerup_shield") }));
      else if (data.mod) ui.toast(t("powerup_get", { name: t("mod_" + data.kind) }));
      else if (data.maxed) ui.toast(t("powerup_max"));
      else if (data.level > 1) ui.toast(t("powerup_get", { name: t("powerup_spread") }));
    },
    onShield: ({ seconds }) => ui.setShield(seconds),
    onMod: (data) => ui.setMod(data),
    onEvo: (data) => ui.setEvo(data),
    onBoss: (data) => ui.showBoss(data),
    onBossHp: (data) => ui.setBossHp(data),
    onBossEnd: () => ui.hideBoss(),
    onDying: () => { ui.hint(false); ui.clearMarkers(); },
    onTutorial: (data) => {
      if (data && data.done) {
        Save.markTutorialSeen();
        ui.finishTutorial();
        if (audio) audio.playMusic(GAME_CONFIG.audio.bgm.patrol, { fade: 1.1 });
        sdk && sdk.trackCustom && sdk.trackCustom("tutorial_done", { lang: lang() });
      } else if (data) {
        ui.showTutorial(data.step);
        sdk && sdk.trackCustom && sdk.trackCustom("tutorial_step", { step: data.step });
      }
    },
    onGameOver: (payload) => handleGameOver(payload)
  }
});

ui.bindGame(game);
ui.applySettings();
ui.refreshStats();
ui.maybeRotateHint();

const debug = {
  game, stage, ui, share, audio, save: Save,
  startFlight, goHome, handleGameOver,
  snapshot: () => game.snapshot()
};
if (params.get("debug") === "1" || params.get("fast") === "1") window.SkyBuddies = debug;

/* ---------------------------------------------------------------- 资源 */
function assignArtSources() {
  const seen = new Set();
  document.querySelectorAll("img[data-art]").forEach((img) => {
    const name = img.getAttribute("data-art");
    const fallback = img.getAttribute("src");
    const src = imgSrc(name, fallback);
    if (img.src !== src) img.src = src;
    seen.add(src);
  });
  return [...seen];
}

async function bootAssets() {
  const artSources = assignArtSources();
  let audioFrac = 0;
  let imgFrac = 0;
  let fontFrac = 0;
  const paint = () => {
    ui.setProgress(audioFrac * 0.56 + imgFrac * 0.26 + fontFrac * 0.18);
  };
  paint();
  ui.setLoadingStep("loading_sub");

  const audioJob = (async () => {
    await audio.init();
    ui.applySettings();
    await audio.preload((p) => {
      audioFrac = p;
      paint();
    });
    audioFrac = 1;
    paint();
  })().catch((e) => {
    console.warn("[boot] audio", e);
    audioFrac = 1;
    paint();
  });

  const imageJob = (async () => {
    if (!artSources.length) { imgFrac = 1; paint(); return; }
    let done = 0;
    await Promise.all(artSources.map((src) => loadImage(src).catch(() => null).then(() => {
      done += 1;
      imgFrac = done / artSources.length;
      paint();
    })));
  })().catch(() => { imgFrac = 1; paint(); });

  const fontJob = (async () => {
    if (document.fonts && document.fonts.load) {
      try { await document.fonts.load('400 24px "Bungee"'); } catch (_) { /* noop */ }
      fontFrac = 0.6;
      try { await Promise.race([document.fonts.ready, wait(1400)]); } catch (_) { /* noop */ }
    }
    fontFrac = 1;
    paint();
  })().catch(() => { fontFrac = 1; paint(); });

  await Promise.all([audioJob, imageJob, fontJob, wait(FAST ? 120 : 2300)]);
  ui.setProgress(1);
  await wait(FAST ? 60 : 380);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ---------------------------------------------------------------- 流程 */
function startFlight({ tutorial = false, force = false } = {}) {
  audio.unlock();
  if (audio && !document.body.classList.contains("sound-off")) {
    audio.play("click", { volume: 0.4 });
  }
  ui.closePause();
  ui.showGame();
  stage.setMode("play");
  running = true;
  game.resume();
  const withTutorial = tutorial && (force || !Save.isTutorialSeen());
  if (withTutorial) ui.showTutorial(0);
  else ui.finishTutorial();
  game.startRun({ tutorial: withTutorial });
  sdk && sdk.trackStart({ tutorial: withTutorial, lang: lang() });
}

function goHome() {
  audio.unlock();
  running = false;
  game.resume();
  game.stopRun();
  stage.setMode("menu");
  game.startMenuScene();
  ui.showMenu();
  ui.clearMarkers();
  if (audio) audio.playMusic(GAME_CONFIG.audio.bgm.menu, { fade: 0.8 });
  sdk && sdk.trackCustom && sdk.trackCustom("home", { lang: lang() });
}

function handleGameOver(payload) {
  const before = Save.getBest();
  const isNewBest = (payload.score || 0) > (before.score || 0);
  Save.setBest(payload.score, payload.wave);
  Save.addRun({
    kills: payload.kills,
    wave: payload.wave,
    bosses: payload.bosses,
    power: payload.power
  });
  const best = Save.getBest();

  const data = {
    score: payload.score,
    wave: payload.wave,
    kills: payload.kills,
    bosses: payload.bosses,
    power: payload.power,
    evo: payload.evo,
    canRevive: !!payload.canRevive,
    adsEnabled: false,
    isNewBest,
    best: best.score
  };
  ui.setResult(data);
  ui.showResults(data);
  ui.setBest(best.score);
  running = false;

  if (audio) {
    audio.stopMusic(0.9);
    audio.play(isNewBest ? "high" : "gameover", { volume: 0.7 });
  }
  sdk && sdk.trackFail && sdk.trackFail({
    score: payload.score,
    wave: payload.wave,
    kills: payload.kills,
    lang: lang()
  });
}

async function tryRevive() {
  const res = await showRewarded("revive");
  const granted = res === true || (res && (res.completed || res.shown));
  if (!granted) return;
  if (game.revive()) {
    ui.hideResults();
    ui.setPower(1);
    running = true;
    sdk && sdk.trackRevive && sdk.trackRevive({ score: game.snapshot().score });
  }
}

/* ---------------------------------------------------------------- 音频解锁 */
function unlockAudio() {
  audio.unlock();
  if (running) return;
  window.removeEventListener("pointerdown", unlockAudio);
  window.removeEventListener("keydown", unlockAudio);
  window.removeEventListener("touchstart", unlockAudio);
}
window.addEventListener("pointerdown", unlockAudio, { passive: true });
window.addEventListener("keydown", unlockAudio);
window.addEventListener("touchstart", unlockAudio, { passive: true });

/* ---------------------------------------------------------------- 尺寸 */
function onResize() {
  stage.resize();
}
window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", () => setTimeout(onResize, 220));
if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);

/* ---------------------------------------------------------------- 主循环 */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;

  stage.update(dt);
  if (game) game.update(dt);
  fx.update(dt);

  const state = game.state();
  const inFlight = state !== "menu" && state !== "idle" && state !== "gameover";
  if (inFlight && !document.hidden && !ui.isOverlayOpen()) {
    ui.renderMarkers(game.getMarkers());
  } else {
    ui.clearMarkers();
  }

  stage.render();
  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------------- 进入 */
(async function boot() {
  requestAnimationFrame(frame);
  await bootAssets();
  ui.showMenu();
  audio.unlock();
  if (audio) audio.playMusic(GAME_CONFIG.audio.bgm.menu, { fade: 1.4 });
  ui.finishLoading();
  if (sdk) sdk.trackLoad({ stage: "ready", lang: lang() });
  document.body.classList.add("booted");
})();
