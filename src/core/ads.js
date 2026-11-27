/**
 * SKY BUDDIES · 广告桥接
 * 优先用公共 SDK（window.GameSDK.ads）；否则按配置 mock 降级。
 */

import { ADS_CONFIG } from "../../config/ads.config.js";
import { t } from "./i18n.js";

const SDK = () => (typeof window !== "undefined" ? window.GameSDK : null);

export function adsAvailable() {
  const sdk = SDK();
  return !!(sdk && sdk.ads && typeof sdk.ads.showRewarded === "function" && ADS_CONFIG.enabled);
}

export async function showInterstitial(placement = "gameOver") {
  const sdk = SDK();
  if (sdk && sdk.ads && ADS_CONFIG.enabled) {
    try { return await sdk.ads.showInterstitial(placement); }
    catch (e) { return { shown: false, reason: String(e && e.message || e) }; }
  }
  if (!ADS_CONFIG.enabled || !ADS_CONFIG.placements[placement]?.enabled) {
    return { shown: false, reason: "disabled" };
  }
  return mockShow(ADS_CONFIG.global.simulateMs);
}

export async function showRewarded(placement = "revive") {
  const sdk = SDK();
  if (sdk && sdk.ads && ADS_CONFIG.enabled) {
    try { return await sdk.ads.showRewarded(placement); }
    catch (e) { return { completed: false, shown: false, reason: String(e && e.message || e) }; }
  }
  const p = ADS_CONFIG.placements[placement];
  if (!ADS_CONFIG.enabled || !p?.enabled) return { completed: false, shown: false, reason: "disabled" };
  const r = await mockShow(ADS_CONFIG.global.simulateMs);
  return { completed: r.shown, shown: r.shown };
}

function mockShow(ms) {
  return new Promise((resolve) => {
    const overlay = document.getElementById("overlay-ad");
    const text = document.getElementById("ad-text");
    if (!overlay) {
      setTimeout(() => resolve({ shown: true }), ms);
      return;
    }
    overlay.classList.remove("hidden");
    requestAnimationFrame(() => overlay.classList.add("show"));
    if (text) text.textContent = t("ad_text");
    setTimeout(() => {
      overlay.classList.remove("show");
      setTimeout(() => overlay.classList.add("hidden"), 350);
      resolve({ shown: true });
    }, ms);
  });
}
