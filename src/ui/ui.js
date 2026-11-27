/**
 * SKY BUDDIES · 界面控制
 * ------------------------------------------------------------------
 * 屏幕切换、加载动画、HUD、引导卡片、波次横幅、结算、设置与分享入口。
 * 玩法状态只从这里读取，不反向修改引擎内部数据。
 */

import { Save } from "../core/save.js";
import { t, lang, has as hasText } from "../core/i18n.js";
import { EVOLUTION, MODS } from "../../config/levels.js";

const $ = (id) => document.getElementById(id);

const TUTORIAL_TOTAL = 4;

export function createUI(opts = {}) {
  const audio = opts.audio || null;
  const share = opts.share || null;
  const actions = opts.actions || {};
  let game = null;

  const el = {
    loading: $("loading"),
    loadingFill: $("loading-fill"),
    loadingPct: $("loading-pct"),
    loadingTitle: $("loading-title"),
    loadingSub: $("loading-sub"),
    loadingPlane: $("loading-plane"),
    loaderPuffs: $("loader-puffs"),
    loadingSite: $("loading-site"),
    loadingHealth: $("loading-health"),

    menu: $("screen-menu"),
    hud: $("hud"),
    results: $("screen-results"),
    pause: $("overlay-pause"),
    settings: $("overlay-settings"),
    how: $("overlay-how"),
    shareOverlay: $("overlay-share"),
    tutorial: $("tutorial-layer"),
    markers: $("markers"),
    vignette: $("danger-vignette"),
    banner: $("banner"),
    bannerKicker: $("banner-kicker"),
    bannerText: $("banner-text"),
    toast: $("toast"),
    rotate: $("rotate-hint"),

    menuBest: $("menu-best"),
    menuBestWave: $("menu-best-wave"),
    btnPlay: $("btn-play"),
    btnHow: $("btn-how"),
    btnSettings: $("btn-settings"),
    btnShare: $("btn-share"),
    btnSoundMenu: $("btn-sound-menu"),
    btnSoundHud: $("btn-sound-hud"),

    hudScore: $("hud-score"),
    hudBest: $("hud-best"),
    hudWave: $("hud-wave"),
    hudPowerPips: $("hud-power-pips"),
    hudShield: $("hud-shield"),
    hudShieldVal: $("hud-shield-val"),
    hudHint: $("hud-hint"),
    btnPause: $("btn-pause"),
    bossBar: $("boss-bar"),
    bossName: $("boss-name"),
    bossTag: $("boss-tag"),
    bossTier: $("boss-tier"),
    bossFill: $("boss-hp-fill"),
    hudEvo: $("hud-evo"),
    evoName: $("evo-name"),
    evoFill: $("evo-fill"),
    evoPips: $("evo-pips"),
    hudMod: $("hud-mod"),
    hudModName: $("hud-mod-name"),
    hudModVal: $("hud-mod-val"),

    resTitle: $("res-title"),
    resScore: $("res-score"),
    resBest: $("res-best"),
    resWave: $("res-wave"),
    resKills: $("res-kills"),
    resRank: $("res-rank"),
    resNewBest: $("res-newbest"),
    resTip: $("res-tip"),
    btnRevive: $("btn-res-revive"),
    btnRetry: $("btn-res-retry"),
    btnResShare: $("btn-res-share"),
    btnResHome: $("btn-res-home"),

    btnResume: $("btn-resume"),
    btnPauseRestart: $("btn-pause-restart"),
    btnPauseSettings: $("btn-pause-settings"),
    btnPauseHome: $("btn-pause-home"),

    btnSettingsX: $("btn-settings-x"),
    btnSettingsClose: $("btn-settings-close"),
    setMaster: $("set-master"),
    setMusic: $("set-music"),
    setSfx: $("set-sfx"),
    setMasterVal: $("set-master-val"),
    setMusicVal: $("set-music-val"),
    setSfxVal: $("set-sfx-val"),
    segQuality: $("seg-quality"),
    btnMotion: $("btn-motion"),
    btnTutorial: $("btn-tutorial"),
    btnReset: $("btn-reset"),
    settingsToast: $("settings-toast"),

    btnHowX: $("btn-how-x"),
    btnHowClose: $("btn-how-close"),

    btnRotateClose: $("btn-rotate-close"),

    tutStep: $("tut-step"),
    tutDots: $("tut-dots"),
    tutTitle: $("tut-title"),
    tutBody: $("tut-body"),
    btnTutSkip: $("btn-tut-skip"),
    btnTutNext: $("btn-tut-next")
  };

  let markerPool = [];
  let bannerTimer = null;
  let toastTimer = null;
  let hintTimer = null;
  let lastScore = 0;
  let currentResult = null;
  let resetArmed = false;
  let resetTimer = null;
  let pausedByUser = false;

  /* ------------------------------ loading ------------------------------ */

  function setProgress(p) {
    const v = Math.min(1, Math.max(0, Number(p) || 0));
    const pct = Math.round(v * 100);
    if (el.loadingFill) el.loadingFill.style.width = pct + "%";
    if (el.loadingPct) el.loadingPct.textContent = t("loading_pct", { n: pct });
    if (el.loadingPlane) el.loadingPlane.style.setProperty("--p", String(v));
    if (el.loaderPuffs) {
      const puffs = el.loaderPuffs.children;
      const on = Math.round(v * puffs.length);
      for (let i = 0; i < puffs.length; i++) puffs[i].classList.toggle("on", i < on);
    }
    if (el.loadingTitle && v >= 0.995) el.loadingTitle.textContent = t("loading_ready");
  }

  function setLoadingStep(key) {
    if (el.loadingSub && key) el.loadingSub.textContent = t(key);
  }

  function finishLoading() {
    if (!el.loading) return;
    setProgress(1);
    el.loading.classList.add("is-out");
    setTimeout(() => el.loading.classList.add("hidden"), 640);
  }

  /* ------------------------------ screens ------------------------------ */

  function showMenu() {
    hideAllOverlays();
    if (el.results) el.results.classList.add("hidden");
    if (el.hud) el.hud.classList.add("hidden");
    if (el.tutorial) el.tutorial.classList.add("hidden");
    if (el.markers) el.markers.innerHTML = "";
    markerPool = [];
    if (el.vignette) el.vignette.classList.remove("on");
    const menu = el.menu;
    if (menu) {
      menu.classList.remove("hidden");
      menu.classList.remove("is-in");
      void menu.offsetWidth;
      requestAnimationFrame(() => menu.classList.add("is-in"));
    }
    if (el.banner) el.banner.classList.add("hidden");
    refreshStats();
  }

  function showGame() {
    if (el.menu) el.menu.classList.add("hidden");
    if (el.results) el.results.classList.add("hidden");
    hideAllOverlays();
    if (el.hud) el.hud.classList.remove("hidden");
    if (el.bossBar) { el.bossBar.classList.add("hidden"); el.bossBar.classList.remove("rage"); }
    lastScore = 0;
    setScore(0);
    setShield(0);
    setPower(1);
    setEvo({ stage: 0, key: EVOLUTION.stages[0].key, ratio: 0, pips: 1 });
    setMod(null);
    hint(true, 4.5);
  }

  function hideAllOverlays() {
    for (const n of [el.pause, el.settings, el.how, el.shareOverlay]) {
      if (n) n.classList.add("hidden");
    }
    pausedByUser = false;
  }

  function anyOverlayOpen() {
    return [el.pause, el.settings, el.how, el.shareOverlay].some((n) => n && !n.classList.contains("hidden"));
  }

  /* ------------------------------ stats / hud ------------------------------ */

  function refreshStats() {
    const best = Save.getBest();
    if (el.menuBest) el.menuBest.textContent = fmt(best.score || 0);
    if (el.menuBestWave) el.menuBestWave.textContent = best.wave ? String(best.wave) : "—";
    if (el.hudBest) el.hudBest.textContent = fmt(best.score || 0);
  }

  function fmt(n) {
    return Number(n || 0).toLocaleString(lang() === "zh" ? "zh-CN" : "en-US");
  }

  function setScore(score) {
    if (!el.hudScore) return;
    const v = Math.max(0, Math.round(Number(score) || 0));
    el.hudScore.textContent = fmt(v);
    if (v !== lastScore) {
      el.hudScore.classList.remove("bump");
      void el.hudScore.offsetWidth;
      el.hudScore.classList.add("bump");
      lastScore = v;
    }
    const best = Save.getBest();
    if (v > (best.score || 0) && el.hudBest) el.hudBest.textContent = fmt(v);
  }

  function setBest(score) {
    if (el.hudBest) el.hudBest.textContent = fmt(score);
  }

  function setWave(n) {
    if (el.hudWave) el.hudWave.textContent = String(n || 1);
  }

  function setPower(level) {
    if (!el.hudPowerPips) return;
    const lv = Math.max(1, Math.min(3, Number(level) || 1));
    const pips = el.hudPowerPips.children;
    for (let i = 0; i < pips.length; i++) pips[i].classList.toggle("on", i < lv);
  }

  function setShield(seconds) {
    if (!el.hudShield) return;
    const s = Math.max(0, Number(seconds) || 0);
    if (s > 0.05) {
      el.hudShield.classList.remove("hidden");
      if (el.hudShieldVal) el.hudShieldVal.textContent = String(Math.ceil(s));
    } else {
      el.hudShield.classList.add("hidden");
    }
  }

  /** 引擎里的颜色是 0xrrggbb 整数，CSS 需要 #rrggbb */
  function hex(n, fallback = "#ffffff") {
    if (typeof n !== "number" || !isFinite(n)) return fallback;
    return "#" + (0x1000000 + (n & 0xffffff)).toString(16).slice(1);
  }

  function rgba(n, a, fallback = "rgba(255,255,255,0.35)") {
    if (typeof n !== "number" || !isFinite(n)) return fallback;
    const s = (0x1000000 + (n & 0xffffff)).toString(16).slice(1);
    return `rgba(${parseInt(s.slice(0, 2), 16)}, ${parseInt(s.slice(2, 4), 16)}, ${parseInt(s.slice(4, 6), 16)}, ${a})`;
  }

  /* ------------------------------ 进化 / 弹型 HUD ------------------------------ */

  let lastEvoStage = -1;

  function setEvo(data) {
    if (!el.hudEvo || !data) return;
    const stages = EVOLUTION.stages;
    const i = Math.max(0, Math.min(stages.length - 1, Number(data.stage) || 0));
    const st = stages[i];
    const c = hex(st.aura);
    el.hudEvo.style.setProperty("--evo", c);
    el.hudEvo.style.setProperty("--evo-soft", rgba(st.aura, 0.34));
    if (el.evoName) el.evoName.textContent = t("evo_" + st.key);
    const ratio = data.maxed ? 1 : Math.max(0, Math.min(1, Number(data.ratio) || 0));
    if (el.evoFill) el.evoFill.style.width = (ratio * 100).toFixed(1) + "%";
    if (el.evoPips) {
      const pips = el.evoPips.children;
      for (let k = 0; k < pips.length; k++) pips[k].classList.toggle("on", k <= i);
    }
    if (i !== lastEvoStage && lastEvoStage >= 0) {
      el.hudEvo.classList.remove("bump");
      void el.hudEvo.offsetWidth;
      el.hudEvo.classList.add("bump");
    }
    lastEvoStage = i;
  }

  let lastModKind = null;

  function setMod(data) {
    if (!el.hudMod) return;
    const kind = data && data.kind ? data.kind : null;
    const secs = data ? Math.max(0, Number(data.seconds) || 0) : 0;
    if (!kind || secs <= 0) {
      el.hudMod.classList.add("hidden");
      lastModKind = null;
      return;
    }
    const m = MODS[kind] || {};
    if (kind !== lastModKind) {
      lastModKind = kind;
      el.hudMod.style.setProperty("--mod", hex(m.color));
      el.hudMod.style.setProperty("--mod-soft", rgba(m.color, 0.34));
      if (el.hudModName) el.hudModName.textContent = t("mod_" + kind);
      el.hudMod.classList.remove("hidden");
      el.hudMod.style.animation = "none";
      void el.hudMod.offsetWidth;
      el.hudMod.style.animation = "";
    } else {
      el.hudMod.classList.remove("hidden");
    }
    if (el.hudModVal) el.hudModVal.textContent = String(Math.ceil(secs));
  }

  function bossAccent(node, colorNum) {
    node.style.setProperty("--boss", hex(colorNum, "#ff755f"));
    node.style.setProperty("--boss-soft", rgba(colorNum, 0.34, "rgba(255,117,95,0.34)"));
  }

  /** BOSS 名称/称号优先取 locales，缺失时回落到 levels.js 里的英文定义 */
  function bossText(prefix, key, fallback) {
    if (!key) return fallback || "";
    const k = prefix + key;
    return hasText(k) ? t(k) : (fallback || "");
  }

  function showBoss(data) {
    if (!el.bossBar) return;
    const d = data || {};
    bossAccent(el.bossBar, d.bar);
    if (el.bossName) el.bossName.textContent = bossText("boss_", d.key, d.name) || t("boss_name");
    if (el.bossTag) el.bossTag.textContent = bossText("boss_tag_", d.key, d.tag) || t("hud_boss");
    if (el.bossTier) {
      const tier = Math.max(1, Number(d.tier) || 1);
      el.bossTier.textContent = tier > 1 ? roman(tier) : "";
      el.bossTier.classList.toggle("hidden", tier <= 1);
    }
    el.bossBar.classList.remove("rage");
    el.bossBar.classList.remove("hidden");
    if (el.bossFill) el.bossFill.style.width = "100%";
  }

  const ROMAN = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  function roman(n) {
    let v = Math.max(1, Math.min(39, Math.round(n)));
    let out = "";
    for (const [val, sym] of ROMAN) {
      while (v >= val) { out += sym; v -= val; }
    }
    return out;
  }

  function setBossHp(data) {
    if (!el.bossBar) return;
    if (!data) { hideBoss(); return; }
    el.bossBar.classList.remove("hidden");
    if (el.bossFill) {
      const pct = data.maxHp > 0 ? Math.max(0, Math.min(1, data.hp / data.maxHp)) : 0;
      el.bossFill.style.width = (pct * 100).toFixed(1) + "%";
      el.bossBar.classList.toggle("rage", pct <= 0.34);
    }
  }

  function hideBoss() {
    if (el.bossBar) {
      el.bossBar.classList.add("hidden");
      el.bossBar.classList.remove("rage");
    }
  }

  function hint(show, seconds = 0) {
    if (!el.hudHint) return;
    clearTimeout(hintTimer);
    el.hudHint.classList.toggle("show", !!show);
    if (show && seconds > 0) {
      hintTimer = setTimeout(() => el.hudHint.classList.remove("show"), seconds * 1000);
    }
  }

  /* ------------------------------ markers ------------------------------ */

  function ensureMarkers(n) {
    if (!el.markers) return;
    while (markerPool.length < n) {
      const m = document.createElement("div");
      m.className = "marker";
      m.innerHTML = '<span class="marker-ring"></span><span class="marker-ring2"></span><span class="marker-core"></span><span class="marker-bang">!</span>';
      el.markers.appendChild(m);
      markerPool.push(m);
    }
  }

  function renderMarkers(list) {
    if (!el.markers) return;
    const arr = Array.isArray(list) ? list.slice(0, 10) : [];
    ensureMarkers(Math.max(arr.length, 1));
    for (let i = 0; i < markerPool.length; i++) {
      const node = markerPool[i];
      const m = arr[i];
      if (!m) {
        node.classList.remove("show");
        continue;
      }
      node.className = "marker marker--" + (m.kind || "target") + (m.visible === false ? "" : " show");
      node.style.transform = `translate(${Math.round(m.x)}px, ${Math.round(m.y)}px)`;
    }
    const danger = arr.some((m) => m.kind === "danger" && m.visible !== false);
    if (el.vignette) el.vignette.classList.toggle("on", danger);
  }

  function clearMarkers() {
    renderMarkers([]);
    if (el.vignette) el.vignette.classList.remove("on");
  }

  /* ------------------------------ banner ------------------------------ */

  function showBanner(data) {
    if (!el.banner || !data) return;
    clearTimeout(bannerTimer);
    const type = data.type || "wave";
    el.banner.className = "banner banner--" + type;
    if (el.bannerKicker) {
      el.bannerKicker.textContent = type === "warn" ? t("brand_sub") : t("brand_name");
    }
    const vars = Object.assign({}, data.vars || {});
    if (data.key === "evo_up" && vars.name) vars.name = t("evo_" + vars.name);
    if (vars.key && String(data.key).startsWith("boss_")) {
      vars.name = bossText("boss_", vars.key, vars.name) || vars.name;
    }
    if (el.bannerText) el.bannerText.textContent = t(data.key, vars);
    el.banner.classList.remove("hidden");
    void el.banner.offsetWidth;
    el.banner.classList.add("show");
    const hold = type === "warn" ? 2400 : (type === "evo" ? 2100 : 1800);
    bannerTimer = setTimeout(() => {
      el.banner.classList.remove("show");
      setTimeout(() => el.banner.classList.add("hidden"), 320);
    }, hold);
  }

  /* ------------------------------ tutorial ------------------------------ */

  function showTutorial(step) {
    if (!el.tutorial) return;
    const s = Math.max(0, Math.min(TUTORIAL_TOTAL - 1, Number(step) || 0));
    const touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    el.tutorial.classList.remove("hidden");
    el.tutorial.dataset.step = String(s);
    if (el.tutStep) el.tutStep.textContent = t("tutorial_step", { n: s + 1, total: TUTORIAL_TOTAL });
    if (el.tutTitle) {
      el.tutTitle.textContent = s === 0 && touch ? t("tutorial_title_1_touch") : t("tutorial_title_" + (s + 1));
    }
    if (el.tutBody) {
      el.tutBody.textContent = s === 0 && touch ? t("tutorial_body_1_touch") : t("tutorial_body_" + (s + 1));
    }
    if (el.tutDots) {
      [...el.tutDots.children].forEach((d, i) => d.classList.toggle("on", i <= s));
    }
    if (el.btnTutNext) el.btnTutNext.textContent = s === TUTORIAL_TOTAL - 1 ? t("tutorial_ready") : t("tutorial_next");
    if (el.btnTutSkip) el.btnTutSkip.textContent = t("tutorial_skip");
    hint(false);
  }

  function finishTutorial() {
    if (el.tutorial) el.tutorial.classList.add("hidden");
    clearMarkers();
    hint(true, 5);
  }

  /* ------------------------------ results ------------------------------ */

  function showResults(data) {
    currentResult = data || {};
    if (el.hud) el.hud.classList.add("hidden");
    if (el.tutorial) el.tutorial.classList.add("hidden");
    clearMarkers();
    if (el.bossBar) el.bossBar.classList.add("hidden");

    const best = Save.getBest();
    const newBest = !!data.isNewBest;
    if (el.resTitle) el.resTitle.textContent = t("results_lost");
    if (el.resScore) el.resScore.textContent = fmt(data.score);
    if (el.resBest) el.resBest.textContent = fmt(best.score);
    if (el.resWave) el.resWave.textContent = String(data.wave || 1);
    if (el.resKills) el.resKills.textContent = String(data.kills || 0);
    const evoIdx = Math.max(0, Math.min(EVOLUTION.stages.length - 1, Number(data.evo) || 0));
    if (el.resRank) {
      const st = EVOLUTION.stages[evoIdx];
      el.resRank.textContent = t("evo_" + st.key);
      el.resRank.style.color = hex(st.aura);
    }
    if (el.resNewBest) el.resNewBest.classList.toggle("hidden", !newBest);
    if (el.resTip) el.resTip.textContent = t("results_tip");
    if (el.btnRevive) el.btnRevive.classList.toggle("hidden", !data.canRevive || !data.adsEnabled);
    if (el.results) {
      el.results.classList.remove("hidden");
      const card = el.results.querySelector(".results-card");
      if (card) {
        card.style.animation = "none";
        void card.offsetWidth;
        card.style.animation = "";
      }
    }
  }

  function hideResults() {
    if (el.results) el.results.classList.add("hidden");
    if (el.hud) el.hud.classList.remove("hidden");
  }

  /* ------------------------------ pause ------------------------------ */

  function openPause() {
    if (!el.pause) return;
    hideAllOverlays();
    el.pause.classList.remove("hidden");
    pausedByUser = true;
    if (game) game.pause();
  }

  function closePause() {
    if (!el.pause) return;
    el.pause.classList.add("hidden");
    pausedByUser = false;
    if (game) game.resume();
  }

  /* ------------------------------ settings ------------------------------ */

  function readSettings() {
    const s = Save.getSettings();
    return {
      master: s.master == null ? 80 : s.master,
      music: s.music == null ? 55 : s.music,
      sfx: s.sfx == null ? 78 : s.sfx,
      quality: s.quality || "auto",
      motion: s.motion !== false
    };
  }

  function applySettings() {
    const s = readSettings();
    if (el.setMaster) el.setMaster.value = String(s.master);
    if (el.setMusic) el.setMusic.value = String(s.music);
    if (el.setSfx) el.setSfx.value = String(s.sfx);
    if (el.setMasterVal) el.setMasterVal.textContent = String(s.master);
    if (el.setMusicVal) el.setMusicVal.textContent = String(s.music);
    if (el.setSfxVal) el.setSfxVal.textContent = String(s.sfx);
    if (audio) {
      audio.setMaster(s.master / 100);
      audio.setMusic(s.music / 100);
      audio.setSfx(s.sfx / 100);
    }
    document.body.classList.toggle("sound-off", s.master <= 0);
    if (el.segQuality) {
      [...el.segQuality.querySelectorAll("[data-quality]")].forEach((b) => {
        b.classList.toggle("on", b.dataset.quality === s.quality);
      });
    }
    if (el.btnMotion) {
      el.btnMotion.classList.toggle("on", s.motion);
      el.btnMotion.classList.toggle("off", !s.motion);
      el.btnMotion.setAttribute("aria-checked", s.motion ? "true" : "false");
      const label = el.btnMotion.querySelector("[data-i18n]");
      if (label) label.textContent = t(s.motion ? "settings_on" : "settings_off");
    }
    document.documentElement.classList.toggle("reduce-motion", !s.motion);
    if (opts.onQuality) opts.onQuality(s.quality);
  }

  function savePatch(patch, rerender = true) {
    Save.setSettings(patch);
    if (rerender) applySettings();
  }

  function openSettings() {
    if (!el.settings) return;
    applySettings();
    el.settings.classList.remove("hidden");
    if (el.settingsToast) el.settingsToast.classList.add("hidden");
  }

  function closeSettings() {
    if (el.settings) el.settings.classList.add("hidden");
  }

  function settingsToast(msg) {
    if (!el.settingsToast) return;
    el.settingsToast.textContent = msg;
    el.settingsToast.classList.remove("hidden");
    clearTimeout(el.settingsToast._t);
    el.settingsToast._t = setTimeout(() => el.settingsToast.classList.add("hidden"), 1800);
  }

  /* ------------------------------ share ------------------------------ */

  function openShare(context) {
    if (!share || !el.shareOverlay) return;
    const ctx = context || defaultShareContext();
    el.shareOverlay.classList.remove("hidden");
    share.open(ctx);
    if (el.shareHint) el.shareHint.textContent = t("share_card_hint");
  }

  function closeShare() {
    if (el.shareOverlay) el.shareOverlay.classList.add("hidden");
    if (share) share.close();
  }

  function defaultShareContext() {
    const best = Save.getBest();
    return { score: best.score || 0, wave: best.wave || 1, best: best.score || 0, isBest: true };
  }

  function resultShareContext() {
    const d = currentResult || {};
    const best = Save.getBest();
    return {
      score: Math.round(d.score || 0),
      wave: d.wave || 1,
      best: best.score || 0,
      isBest: !!d.isNewBest
    };
  }

  /* ------------------------------ toast / rotate ------------------------------ */

  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    requestAnimationFrame(() => el.toast.classList.add("show"));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.remove("show");
      setTimeout(() => el.toast.classList.add("hidden"), 240);
    }, 2200);
  }

  function maybeRotateHint() {
    if (!el.rotate) return;
    const touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const landscape = window.innerWidth > window.innerHeight * 1.25;
    if (!touch || !landscape) return;
    if (sessionStorage.getItem("sky-buddies:rotate-seen")) return;
    el.rotate.classList.remove("hidden");
    try { sessionStorage.setItem("sky-buddies:rotate-seen", "1"); } catch (_) { /* noop */ }
  }

  /* ------------------------------ sound ------------------------------ */

  function toggleSound() {
    const s = readSettings();
    const next = s.master > 0 ? 0 : 80;
    savePatch({ master: next });
    if (audio && next > 0) audio.play("click", { volume: 0.5 });
    if (el.setMaster) el.setMaster.value = String(next);
    if (el.setMasterVal) el.setMasterVal.textContent = String(next);
    if (audio) audio.setMaster(next / 100);
    document.body.classList.toggle("sound-off", next <= 0);
  }

  /* ------------------------------ wire ------------------------------ */

  function bind() {
    el.btnPlay && el.btnPlay.addEventListener("click", () => { click(); actions.play && actions.play(); });
    el.btnHow && el.btnHow.addEventListener("click", () => { open(); el.how && el.how.classList.remove("hidden"); });
    el.btnSettings && el.btnSettings.addEventListener("click", () => { open(); openSettings(); });
    el.btnShare && el.btnShare.addEventListener("click", () => { open(); openShare(defaultShareContext()); });

    el.btnPause && el.btnPause.addEventListener("click", () => { click(); openPause(); });
    el.btnResume && el.btnResume.addEventListener("click", () => { click(); closePause(); });
    el.btnPauseRestart && el.btnPauseRestart.addEventListener("click", () => { click(); actions.restart && actions.restart(); });
    el.btnPauseSettings && el.btnPauseSettings.addEventListener("click", () => { open(); openSettings(); });
    el.btnPauseHome && el.btnPauseHome.addEventListener("click", () => { click(); actions.home && actions.home(); });

    el.btnRetry && el.btnRetry.addEventListener("click", () => { click(); actions.restart && actions.restart(); });
    el.btnResHome && el.btnResHome.addEventListener("click", () => { click(); actions.home && actions.home(); });
    el.btnResShare && el.btnResShare.addEventListener("click", () => { open(); openShare(resultShareContext()); });
    el.btnRevive && el.btnRevive.addEventListener("click", () => { click(); actions.revive && actions.revive(); });

    el.btnSettingsX && el.btnSettingsX.addEventListener("click", () => { back(); closeSettings(); });
    el.btnSettingsClose && el.btnSettingsClose.addEventListener("click", () => { back(); closeSettings(); });
    el.btnHowX && el.btnHowX.addEventListener("click", () => { back(); el.how && el.how.classList.add("hidden"); });
    el.btnHowClose && el.btnHowClose.addEventListener("click", () => { back(); el.how && el.how.classList.add("hidden"); });

    if (el.shareOverlay) {
      el.shareOverlay.addEventListener("click", (e) => { if (e.target === el.shareOverlay) closeShare(); });
    }
    const btnShareClose = $("share-close");
    if (btnShareClose) btnShareClose.addEventListener("click", () => { back(); closeShare(); });

    el.btnSoundMenu && el.btnSoundMenu.addEventListener("click", toggleSound);
    el.btnSoundHud && el.btnSoundHud.addEventListener("click", toggleSound);

    el.btnTutSkip && el.btnTutSkip.addEventListener("click", () => { click(); game && game.skipTutorial(); });
    el.btnTutNext && el.btnTutNext.addEventListener("click", () => { click(); game && game.nextTutorial(); });

    el.btnRotateClose && el.btnRotateClose.addEventListener("click", () => el.rotate && el.rotate.classList.add("hidden"));

    if (el.setMaster) {
      el.setMaster.addEventListener("input", () => {
        const v = Number(el.setMaster.value);
        if (el.setMasterVal) el.setMasterVal.textContent = String(v);
        if (audio) audio.setMaster(v / 100);
        document.body.classList.toggle("sound-off", v <= 0);
        savePatch({ master: v }, false);
      });
    }
    if (el.setMusic) {
      el.setMusic.addEventListener("input", () => {
        const v = Number(el.setMusic.value);
        if (el.setMusicVal) el.setMusicVal.textContent = String(v);
        if (audio) audio.setMusic(v / 100);
        savePatch({ music: v }, false);
      });
    }
    if (el.setSfx) {
      el.setSfx.addEventListener("input", () => {
        const v = Number(el.setSfx.value);
        if (el.setSfxVal) el.setSfxVal.textContent = String(v);
        if (audio) audio.setSfx(v / 100);
        savePatch({ sfx: v }, false);
      });
      el.setSfx.addEventListener("change", () => { if (audio) audio.play("click", { volume: 0.5 }); });
    }

    if (el.segQuality) {
      el.segQuality.addEventListener("click", (e) => {
        const b = e.target.closest("[data-quality]");
        if (!b) return;
        click();
        savePatch({ quality: b.dataset.quality });
      });
    }
    if (el.btnMotion) {
      el.btnMotion.addEventListener("click", () => {
        const s = readSettings();
        savePatch({ motion: !s.motion });
        if (audio) audio.play("click", { volume: 0.45 });
      });
    }
    if (el.btnTutorial) {
      el.btnTutorial.addEventListener("click", () => {
        click();
        closeSettings();
        closePause();
        Save.resetTutorial();
        actions.replayTutorial && actions.replayTutorial();
      });
    }
    if (el.btnReset) {
      el.btnReset.addEventListener("click", () => {
        if (!resetArmed) {
          click();
          resetArmed = true;
          el.btnReset.textContent = t("settings_reset_confirm");
          clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            resetArmed = false;
            el.btnReset.textContent = t("settings_reset");
          }, 2600);
          return;
        }
        clearTimeout(resetTimer);
        resetArmed = false;
        el.btnReset.textContent = t("settings_reset");
        Save.clearProgress();
        refreshStats();
        settingsToast(t("settings_reset_done"));
        actions.resetProgress && actions.resetProgress();
        if (audio) audio.play("back", { volume: 0.5 });
      });
    }

    // Desktop key handling: Esc closes the top layer or pauses the flight.
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (el.shareOverlay && !el.shareOverlay.classList.contains("hidden")) { back(); closeShare(); return; }
      if (el.settings && !el.settings.classList.contains("hidden")) { back(); closeSettings(); return; }
      if (el.how && !el.how.classList.contains("hidden")) { back(); el.how.classList.add("hidden"); return; }
      if (el.pause && !el.pause.classList.contains("hidden")) { closePause(); return; }
      if (el.results && !el.results.classList.contains("hidden")) return;
      if (game && game.state && game.state() !== "idle" && game.state() !== "menu" && game.state() !== "gameover") {
        openPause();
      }
    });

    // UI sounds on pointer-friendly devices only.
    window.addEventListener("pointerover", (e) => {
      if (!audio) return;
      if (!window.matchMedia || !window.matchMedia("(hover: hover)").matches) return;
      const b = e.target.closest && e.target.closest("button");
      if (b && !b.disabled) audio.play("hover", { volume: 0.16, throttle: 120 });
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden && game && game.state && game.state() !== "menu" && game.state() !== "idle" && game.state() !== "gameover") {
        if (!anyOverlayOpen()) openPause();
      }
    });
  }

  function click() {
    audio && audio.play("click", { volume: 0.5 });
  }
  function open() {
    audio && audio.play("open", { volume: 0.45 });
  }
  function back() {
    audio && audio.play("back", { volume: 0.45 });
  }

  bind();

  return {
    el,
    setProgress,
    setLoadingStep,
    finishLoading,
    showMenu,
    showGame,
    showResults,
    hideResults,
    showBanner,
    showTutorial,
    finishTutorial,
    setScore,
    setBest,
    setWave,
    setPower,
    setShield,
    setEvo,
    setMod,
    showBoss,
    setBossHp,
    hideBoss,
    hint,
    renderMarkers,
    clearMarkers,
    openPause,
    closePause,
    openSettings,
    closeSettings,
    openShare,
    closeShare,
    toast,
    refreshStats,
    applySettings,
    maybeRotateHint,
    toggleSound,
    isOverlayOpen: anyOverlayOpen,
    get pausedByUser() { return pausedByUser; },
    currentResult: () => currentResult,
    resultShareContext,
    defaultShareContext,
    bindGame(g) { game = g; },
    setResult(data) { currentResult = data; },
    showCurrentResults() { if (currentResult) showResults(currentResult); }
  };
}
