/**
 * SKY BUDDIES · 多语言
 * 文案源：config/locales.js；默认英文，游戏内不显示切换按钮。
 * 语言优先级：URL ?lang= → 存档 → 默认 en。
 */

import { LOCALES } from "../../config/locales.js";

const DEFAULT_LANG = "en";
let currentLang = DEFAULT_LANG;

export function normalizeLang(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.startsWith("zh")) return "zh";
  if (s.startsWith("en")) return "en";
  return DEFAULT_LANG;
}

export function initI18n(savedLang) {
  let from = "default";
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (q) { currentLang = normalizeLang(q); from = "url"; }
    else if (savedLang) { currentLang = normalizeLang(savedLang); from = "save"; }
  } catch (_) { /* noop */ }
  document.documentElement.lang = currentLang === "zh" ? "zh-CN" : "en";
  return { lang: currentLang, from };
}

export function lang() {
  return currentLang;
}

export function t(key, vars) {
  const pack = LOCALES[currentLang] || LOCALES[DEFAULT_LANG];
  let str = pack[key];
  if (str == null) str = LOCALES[DEFAULT_LANG][key];
  if (str == null) return key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      str = str.split("{" + k + "}").join(String(vars[k]));
    }
  }
  return str;
}

/** 该 key 是否真的有文案（缺失时 t() 会回吐 key，用于 BOSS 名称这类可选覆盖） */
export function has(key) {
  const pack = LOCALES[currentLang] || LOCALES[DEFAULT_LANG];
  return pack[key] != null || LOCALES[DEFAULT_LANG][key] != null;
}

export function applyI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
  root.querySelectorAll("[data-i18n-ph]").forEach((el) => {
    el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
  });
  root.querySelectorAll("[data-i18n-title]").forEach((el) => {
    const v = t(el.getAttribute("data-i18n-title"));
    el.setAttribute("title", v);
    el.setAttribute("aria-label", v);
  });
}

/** 同步 <title> 与 meta description（不产生页面上可见的中英混排） */
export function applyDocumentLang() {
  const pack = LOCALES[currentLang] || LOCALES[DEFAULT_LANG];
  const title = currentLang === "zh"
    ? "天空小队：云海巡航 — 免费 3D 卡通飞机射击小游戏"
    : "Sky Buddies: Cloud Patrol — Free 3D Cartoon Plane Shooter";
  document.title = title;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) {
    desc.setAttribute("content", currentLang === "zh"
      ? "免费 3D 卡通飞行射击小游戏：拖动小熊飞行员穿过云海，五档军衔让战机不断进化，拾取激光、追踪弹、等离子与冰晶子弹光点，挑战五艘轮换登场的海盗旗舰 BOSS。无需下载。"
      : "Free 3D cartoon plane shooter: drag a bear pilot through candy clouds, evolve your plane through five ranks, grab laser, homing, plasma and frost bullet orbs and down five rotating pirate flagships. No download.");
  }
  return pack;
}
