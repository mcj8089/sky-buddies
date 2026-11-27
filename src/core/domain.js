/**
 * SKY BUDDIES · 域名锁（核心兜底实现）
 * 授权 localhost / 127.0.0.1 / pipygames.com；其他域名 3 秒后跳转。
 */

import { DOMAIN_CONFIG } from "../../config/domains.config.js";
import { t } from "./i18n.js";

function hostAllowed(host, allowed) {
  const h = String(host || "").toLowerCase().split(":")[0];
  return allowed.some((a) => h === a || h.endsWith("." + a));
}

export function guardDomain() {
  const cfg = DOMAIN_CONFIG;
  if (!cfg.enabled) return true;
  if (location.protocol === "file:" && cfg.allowFileProtocol) return true;
  if (hostAllowed(location.hostname, cfg.allowedHosts)) return true;
  showDomainLock(cfg);
  return false;
}

function showDomainLock(cfg) {
  const overlay = document.getElementById("overlay-domain");
  if (!overlay) {
    setTimeout(() => { try { location.replace(cfg.redirectUrl); } catch (_) { /* noop */ } }, cfg.redirectDelayMs);
    return;
  }
  overlay.classList.remove("hidden");
  requestAnimationFrame(() => overlay.classList.add("show"));

  const body = document.getElementById("domain-body");
  const hostEl = document.getElementById("domain-host");
  const goBtn = document.getElementById("domain-go");
  if (hostEl) hostEl.textContent = location.host;

  let sec = Math.ceil(cfg.redirectDelayMs / 1000);
  const tick = () => {
    if (body) body.textContent = t("domain_body", { sec });
    if (sec <= 0) {
      try { location.replace(cfg.redirectUrl); } catch (_) { /* noop */ }
      return;
    }
    sec -= 1;
    setTimeout(tick, 1000);
  };
  tick();

  if (goBtn) goBtn.addEventListener("click", () => {
    try { location.replace(cfg.redirectUrl); } catch (_) { /* noop */ }
  });
}
