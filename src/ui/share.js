/**
 * SKY BUDDIES · 分享工作室
 * ------------------------------------------------------------------
 * 九个平台的分享入口 + 手机原生分享 + 1200×630 战报卡片（含二维码）。
 * 抖音 / Instagram / YouTube 没有网页分享接口：自动保存卡片并复制文案。
 */

import { GAME_CONFIG } from "../../config/game.config.js";
import { imgSrc } from "../core/assets.js";

const SHARE_BASE = GAME_CONFIG.meta.shareBase;
const DISPLAY = '"Bungee", "Arial Black", "Segoe UI", sans-serif';
const BODY = '"Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

const PLATFORMS = [
  { id: "facebook", label: "Facebook", brand: "#1877F2", icon: "facebook" },
  { id: "x", label: "X", brand: "#111417", icon: "x" },
  { id: "reddit", label: "Reddit", brand: "#FF4500", icon: "reddit" },
  { id: "whatsapp", label: "WhatsApp", brand: "#25D366", icon: "whatsapp" },
  { id: "telegram", label: "Telegram", brand: "#2AABEE", icon: "telegram" },
  { id: "linkedin", label: "LinkedIn", brand: "#0A66C2", icon: "linkedin" },
  { id: "youtube", label: "YouTube", brand: "#FF0033", icon: "youtube", manual: "https://www.youtube.com/upload" },
  { id: "tiktok", label: "TikTok", brand: "#101114", icon: "tiktok", manual: "https://www.tiktok.com/upload" },
  { id: "instagram", label: "Instagram", brand: "linear-gradient(145deg,#FEDA75,#D62976 45%,#962FBF 72%,#4F5BD5)", icon: "instagram", manual: "https://www.instagram.com/" }
];

const ICONS = {
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.6 21v-7.1h2.6l.4-3h-3V9c0-.9.3-1.5 1.6-1.5h1.5V4.8c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H8v3h2.6V21h3Z"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h3.7l4.2 5.7L16.7 4H20l-6.3 7.4L20.5 20H16.8l-4.6-6.2L7.1 20H4l6.8-8L4 4Z"/></svg>',
  reddit: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.4 11.2a2 2 0 0 0-3.4-1.4 9.6 9.6 0 0 0-4.6-1.5l.8-3.7 2.6.6a1.5 1.5 0 1 0 .3-1.4l-3.2-.8a.6.6 0 0 0-.7.5l-1 4.8a9.7 9.7 0 0 0-4.8 1.5 2 2 0 1 0-2.6 3 3.7 3.7 0 0 0-.1.8c0 3 3.5 5.4 7.8 5.4s7.8-2.4 7.8-5.4a3.7 3.7 0 0 0-.1-.8 2 2 0 0 0 1.2-1.6ZM8.2 12.9a1.4 1.4 0 1 1 1.4 1.4 1.4 1.4 0 0 1-1.4-1.4Zm7.6 3.6a5.2 5.2 0 0 1-3.8 1.2 5.2 5.2 0 0 1-3.8-1.2.5.5 0 0 1 .7-.7 4.3 4.3 0 0 0 3.1.9 4.3 4.3 0 0 0 3.1-.9.5.5 0 1 1 .7.7Zm-.5-2.2a1.4 1.4 0 1 1 1.4-1.4 1.4 1.4 0 0 1-1.4 1.4Z"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a8.9 8.9 0 0 0-7.6 13.5L3 21l4.7-1.3A8.9 8.9 0 1 0 12 3Zm0 16.2a7.3 7.3 0 0 1-3.7-1l-.3-.2-2.8.8.8-2.7-.2-.3A7.3 7.3 0 1 1 12 19.2Zm4.1-5.4c-.2-.1-1.3-.6-1.5-.7s-.4-.1-.5.1l-.7.9c-.1.2-.3.2-.5.1a6 6 0 0 1-1.8-1.1 6.6 6.6 0 0 1-1.2-1.5c-.1-.2 0-.4.1-.5l.4-.5.2-.4a.4.4 0 0 0 0-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.4a.9.9 0 0 0-.6.3 2.6 2.6 0 0 0-.8 1.9 4.5 4.5 0 0 0 1 2.4 10.2 10.2 0 0 0 3.9 3.4 13 13 0 0 0 1.3.5 3.1 3.1 0 0 0 1.4.1 2.3 2.3 0 0 0 1.5-1.1 1.9 1.9 0 0 0 .1-1.1c-.1-.1-.3-.2-.5-.3Z"/></svg>',
  telegram: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m20.8 4.5-2.9 14.2c-.2 1-.8 1.2-1.6.8l-4.4-3.2-2.1 2c-.2.3-.4.4-.9.4l.3-4.6 8.4-7.6c.4-.3-.1-.5-.5-.2L7.2 12.4 2.9 11c-1-.3-1-1 .2-1.4l16-6.2c.8-.3 1.5.2 1.7 1.1Z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.4 8.6H3.2V21h3.2V8.6ZM4.8 3a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8ZM21 13.7c0-3.2-1.7-4.7-4-4.7a3.6 3.6 0 0 0-3.2 1.8V8.6H9.4V21h3.2v-6.5c0-1.7.6-2.7 2-2.7s1.9 1 1.9 2.7V21H21v-7.3Z"/></svg>',
  youtube: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.4 7.2a2.5 2.5 0 0 0-1.7-1.8C18.1 5 12 5 12 5s-6.1 0-7.7.4a2.5 2.5 0 0 0-1.7 1.8A26 26 0 0 0 2.2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.7 1.8c1.6.4 7.7.4 7.7.4s6.1 0 7.7-.4a2.5 2.5 0 0 0 1.7-1.8 26 26 0 0 0 .4-4.8 26 26 0 0 0-.4-4.8ZM10.2 15.2V8.8L15.6 12l-5.4 3.2Z"/></svg>',
  tiktok: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.6 3c.4 2.3 1.8 4 4 4.3v3a7.1 7.1 0 0 1-4-1.3v6.4a6.3 6.3 0 1 1-6.3-6.3c.4 0 .7 0 1.1.1v3.1a3.2 3.2 0 1 0 2.2 3V3h3Z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.7"/><circle cx="17.1" cy="6.9" r="0.6" fill="currentColor" stroke="none"/></svg>'
};

const enc = encodeURIComponent;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fmt(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function platformColor(p) {
  return p.brand.startsWith("linear-gradient") ? p.brand : p.brand;
}

function drawCloud(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(1, h / w);
  const r = w * 0.5;
  const g = ctx.createRadialGradient(0, -r * 0.15, r * 0.1, 0, 0, r);
  g.addColorStop(0, "rgba(255,255,255,0.98)");
  g.addColorStop(0.5, "rgba(255,253,246,0.86)");
  g.addColorStop(1, "rgba(255,250,240,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy, s] of [[-r * 0.6, -r * 0.15, 0.56], [r * 0.56, -r * 0.22, 0.62], [0, -r * 0.34, 0.54]]) {
    ctx.beginPath();
    ctx.arc(ox, oy, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export class ShareStudio {
  constructor(opts) {
    this.t = opts.t;
    this.save = opts.save;
    this.audio = opts.audio;
    this.onToast = opts.onToast || (() => {});
    this.onClose = opts.onClose || (() => {});
    this.el = opts.elements || {};
    this.context = {};
    this.isOpen = false;
    this.images = {};
    this._loadImages();
    this._buildPlatforms();
    this._bind();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (this.isOpen) this.drawCard(); }).catch(() => {});
    }
  }

  _loadImages() {
    const load = (name, path) => {
      const img = new Image();
      img.onload = () => { this.images[name] = img; if (this.isOpen) this.drawCard(); };
      img.onerror = () => {};
      img.src = imgSrc(name, path);
    };
    load("keyart", "assets/images/keyart.webp");
    load("emblem", "assets/images/sprites/emblem.webp");
    load("player", "assets/images/sprites/player.webp");
  }

  _buildPlatforms() {
    const root = this.el.platforms;
    if (!root || root.querySelector(".share-grid")) return;
    const label = document.createElement("span");
    label.className = "share-label";
    label.textContent = this.t("share_to");
    const grid = document.createElement("div");
    grid.className = "share-grid";
    for (const p of PLATFORMS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "share-btn";
      btn.setAttribute("data-platform", p.id);
      btn.setAttribute("aria-label", p.label);
      const ico = document.createElement("i");
      ico.className = "share-ico";
      ico.setAttribute("aria-hidden", "true");
      ico.style.setProperty("--brand", platformColor(p));
      ico.innerHTML = ICONS[p.icon] || "";
      if (p.brand.startsWith("linear-gradient")) ico.style.background = p.brand;
      const name = document.createElement("span");
      name.className = "share-name";
      name.textContent = p.label;
      btn.append(ico, name);
      grid.appendChild(btn);
    }
    root.append(label, grid);
  }

  _bind() {
    const e = this.el;
    if (e.closeBtn) e.closeBtn.addEventListener("click", () => this.close());
    if (e.overlay) {
      e.overlay.addEventListener("click", (ev) => {
        if (ev.target === e.overlay) this.close();
      });
    }
    if (e.nameInput) {
      let timer = null;
      e.nameInput.addEventListener("input", () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          this.drawCard();
          this.save.setName(this.name);
        }, 110);
      });
      e.nameInput.addEventListener("change", () => this.save.setName(this.name));
    }
    if (e.copyBtn) e.copyBtn.addEventListener("click", () => this.copyLink());
    if (e.downloadBtn) e.downloadBtn.addEventListener("click", () => this.download());
    if (e.nativeBtn) {
      if (navigator.share) e.nativeBtn.classList.remove("hidden");
      e.nativeBtn.addEventListener("click", () => this.nativeShare());
    }
    if (e.platforms) {
      e.platforms.addEventListener("click", (ev) => {
        const btn = ev.target.closest("[data-platform]");
        if (btn) this.shareTo(btn.getAttribute("data-platform"));
      });
    }
  }

  get name() {
    const raw = this.el.nameInput ? this.el.nameInput.value : this.save.getName();
    return String(raw || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, 24);
  }

  get score() {
    const c = this.context || {};
    return Math.max(0, Math.round(Number(c.score || 0)));
  }

  hasRun() {
    return !!this.context && this.context.score != null;
  }

  shareUrl() {
    const params = new URLSearchParams();
    params.set("ref", "share");
    params.set("lang", this.t("lang_name") === "中文" ? "zh" : "en");
    if (this.name) params.set("from", this.name);
    if (this.score) params.set("score", String(this.score));
    if (this.context.wave) params.set("wave", String(this.context.wave));
    return SHARE_BASE + "?" + params.toString();
  }

  shareText() {
    if (this.name) {
      return this.t("share_caption", { name: this.name + " ", score: fmt(this.score) });
    }
    return this.t("share_caption_noname", { score: fmt(this.score) });
  }

  open(context) {
    this.context = context || {};
    this.isOpen = true;
    if (this.el.nameInput) this.el.nameInput.value = this.save.getName() || "";
    this._syncLabels();
    this.drawCard();
    if (this.el.nativeBtn) this.el.nativeBtn.classList.toggle("hidden", !navigator.share);
  }

  close() {
    this.isOpen = false;
    this.save.setName(this.name);
    this.onClose();
  }

  _syncLabels() {
    const root = this.el.platforms;
    if (root) {
      const label = root.querySelector(".share-label");
      if (label) label.textContent = this.t("share_to");
    }
    if (this.el.copyBtn) {
      const span = this.el.copyBtn.querySelector("[data-i18n]");
      if (span) span.textContent = this.t("share_copy");
    }
    if (this.el.downloadBtn) {
      const span = this.el.downloadBtn.querySelector("[data-i18n]");
      if (span) span.textContent = this.t("share_download");
    }
  }

  intentFor(id) {
    const p = PLATFORMS.find((x) => x.id === id);
    if (!p) return null;
    const url = this.shareUrl();
    const text = this.shareText();
    if (p.manual) return { p, target: p.manual, manual: true };
    if (id === "facebook") return { p, target: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}&quote=${enc(text)}` };
    if (id === "x") return { p, target: `https://twitter.com/intent/tweet?text=${enc(text)}&url=${enc(url)}` };
    if (id === "reddit") return { p, target: `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(text)}` };
    if (id === "whatsapp") return { p, target: `https://wa.me/?text=${enc(text + " " + url)}` };
    if (id === "telegram") return { p, target: `https://t.me/share/url?url=${enc(url)}&text=${enc(text)}` };
    if (id === "linkedin") return { p, target: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` };
    return { p, target: SHARE_BASE, manual: true };
  }

  shareTo(id) {
    const built = this.intentFor(id);
    if (!built) return;
    this.save.setName(this.name);
    this._track(id);
    this.audio && this.audio.play("share", { volume: 0.55 });
    if (built.manual) {
      this._copyBoth(`${this.shareText()} ${this.shareUrl()}`);
      this.download(true);
      this.onToast(this.t("share_paste_hint", { platform: built.p.label }));
    }
    const win = window.open(built.target, "_blank", "noopener,noreferrer,width=680,height=620");
    if (!win) this.onToast(this.t("toast_share_blocked"));
  }

  _track(platform) {
    if (this.save && this.save.addShare) this.save.addShare(platform);
    const sdk = window.GameSDK;
    if (sdk && sdk.trackCustom) {
      sdk.trackCustom("share", {
        platform,
        score: this.score,
        wave: this.context.wave || 0,
        lang: this.t("lang_name") === "中文" ? "zh" : "en"
      });
    }
  }

  async _copyBoth(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else if (this.el.copyField) {
        this.el.copyField.classList.remove("hidden");
        this.el.copyField.value = text;
        this.el.copyField.select();
        document.execCommand("copy");
        this.el.copyField.classList.add("hidden");
      }
    } catch (_) { /* clipboard may be blocked */ }
  }

  async copyLink() {
    const url = this.shareUrl();
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        ok = true;
      }
    } catch (_) { ok = false; }
    if (!ok && this.el.copyField) {
      this.el.copyField.classList.remove("hidden");
      this.el.copyField.value = url;
      this.el.copyField.select();
      try { ok = document.execCommand("copy"); } catch (_) { ok = false; }
    }
    if (ok) {
      this._track("copy");
      this.audio && this.audio.play("click", { volume: 0.5 });
    }
    this.onToast(this.t(ok ? "share_copied" : "share_copy_fail"));
  }

  async nativeShare() {
    if (!navigator.share) return;
    this.save.setName(this.name);
    this._track("native");
    this.audio && this.audio.play("share", { volume: 0.5 });
    const title = this.t("share_card_title") + " · " + this.t("share_card_sub");
    try {
      const canvas = this.el.cardCanvas;
      if (canvas && canvas.toBlob && navigator.canShare) {
        const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
        if (blob) {
          const file = new File([blob], "sky-buddies.png", { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title, text: this.shareText(), url: this.shareUrl() });
            return;
          }
        }
      }
      await navigator.share({ title, text: this.shareText(), url: this.shareUrl() });
    } catch (_) { /* dismissed */ }
  }

  download(silent = false) {
    const canvas = this.el.cardCanvas;
    if (!canvas) return;
    this.drawCard();
    try {
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `sky-buddies-${this.score || "run"}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (!silent) {
        this._track("card");
        this.audio && this.audio.play("share", { volume: 0.55 });
        this.onToast(this.t("share_saved"));
      }
    } catch (_) {
      this.onToast(this.t("toast_share_blocked"));
    }
  }

  /* ============================ poster ============================ */
  drawCard() {
    const canvas = this.el.cardCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = 1200, H = 630;
    if (canvas.width !== W) { canvas.width = W; canvas.height = H; }

    const zh = this.t("lang_name") === "中文";
    const display = (size) => (zh ? `900 ${size}px ${BODY}` : `400 ${size}px ${DISPLAY}`);
    const body = (size, weight = 600) => `${weight} ${size}px ${BODY}`;

    ctx.clearRect(0, 0, W, H);

    /* sky */
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#3f93d5");
    sky.addColorStop(0.28, "#78c4ee");
    sky.addColorStop(0.55, "#b9e6f9");
    sky.addColorStop(0.76, "#fff0dc");
    sky.addColorStop(1, "#ffd9c2");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sun = ctx.createRadialGradient(905, 110, 16, 905, 110, 300);
    sun.addColorStop(0, "rgba(255,255,240,0.98)");
    sun.addColorStop(0.28, "rgba(255,244,196,0.7)");
    sun.addColorStop(1, "rgba(255,232,170,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(560, 0, 640, 520);

    drawCloud(ctx, 760, 170, 310, 120, 0.5);
    drawCloud(ctx, 1010, 300, 240, 95, 0.42);
    drawCloud(ctx, 610, 470, 360, 130, 0.34);
    drawCloud(ctx, 1010, 520, 280, 105, 0.3);

    /* key art panel on the right */
    const key = this.images.keyart;
    if (key && key.complete && key.naturalWidth) {
      const targetW = 660, targetH = H;
      const ir = key.naturalWidth / key.naturalHeight;
      const tr = targetW / targetH;
      const dw = ir > tr ? targetH * ir : targetW;
      const dh = ir > tr ? targetH : targetW / ir;
      ctx.save();
      ctx.beginPath();
      ctx.rect(540, 0, 660, H);
      ctx.clip();
      ctx.globalAlpha = 0.96;
      ctx.drawImage(key, 1200 - dw, (H - dh) / 2, dw, dh);
      ctx.restore();
      const fade = ctx.createLinearGradient(540, 0, 900, 0);
      fade.addColorStop(0, "rgba(76, 156, 204, 1)");
      fade.addColorStop(0.5, "rgba(88, 168, 214, 0.55)");
      fade.addColorStop(1, "rgba(88, 168, 214, 0)");
      ctx.save();
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = fade;
      ctx.fillRect(540, 0, 360, H);
      ctx.restore();
    } else {
      const g = ctx.createLinearGradient(560, 0, 1200, H);
      g.addColorStop(0, "rgba(59,143,200,0.15)");
      g.addColorStop(1, "rgba(255,216,180,0.4)");
      ctx.fillStyle = g;
      ctx.fillRect(540, 0, 660, H);
    }

    /* readable left wash */
    const wash = ctx.createLinearGradient(0, 0, 980, 0);
    wash.addColorStop(0, "rgba(31, 93, 136, 0.92)");
    wash.addColorStop(0.36, "rgba(39, 108, 152, 0.78)");
    wash.addColorStop(0.68, "rgba(52, 130, 175, 0.26)");
    wash.addColorStop(1, "rgba(52, 130, 175, 0)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 1080, H);

    /* cream frame */
    ctx.save();
    ctx.shadowColor = "rgba(20, 60, 88, 0.35)";
    ctx.shadowBlur = 26;
    ctx.strokeStyle = "rgba(255, 251, 240, 0.92)";
    ctx.lineWidth = 10;
    roundRect(ctx, 20, 20, W - 40, H - 40, 34);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(255, 159, 128, 0.55)";
    ctx.lineWidth = 2;
    roundRect(ctx, 34, 34, W - 68, H - 68, 26);
    ctx.stroke();

    /* emblem + brand */
    const em = this.images.emblem;
    if (em && em.complete && em.naturalWidth) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(108, 104, 46, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255, 251, 240, 0.94)";
      ctx.fill();
      ctx.clip();
      ctx.drawImage(em, 62, 58, 92, 92);
      ctx.restore();
      ctx.strokeStyle = "rgba(255, 251, 240, 0.92)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(108, 104, 48, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(255, 248, 226, 0.92)";
    ctx.font = body(14, 800);
    ctx.fillText(this.t("brand_presents"), 172, 88);
    ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
    ctx.font = body(12, 600);
    ctx.fillText("pipygames.com", 172, 110);

    const title = this.t("share_card_title");
    ctx.font = display(zh ? 54 : 58);
    const titleGrad = ctx.createLinearGradient(66, 140, 640, 200);
    titleGrad.addColorStop(0, "#fffdf4");
    titleGrad.addColorStop(0.62, "#fff0c8");
    titleGrad.addColorStop(1, "#ffd7a4");
    ctx.fillStyle = titleGrad;
    ctx.shadowColor = "rgba(21, 68, 98, 0.4)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillText(title, 66, 202);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    ctx.fillStyle = "rgba(255, 242, 210, 0.82)";
    ctx.font = body(zh ? 16 : 15, 800);
    const sub = this.t("share_card_sub");
    ctx.fillText(zh ? sub : spaced(sub), 70, 234);

    ctx.strokeStyle = "rgba(255, 246, 222, 0.34)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(68, 258);
    ctx.lineTo(546, 258);
    ctx.stroke();

    /* score block */
    ctx.fillStyle = "rgba(255, 244, 218, 0.76)";
    ctx.font = body(16, 800);
    ctx.fillText(this.t("share_card_score"), 70, 306);
    ctx.font = display(zh ? 76 : 82);
    const scoreGrad = ctx.createLinearGradient(66, 320, 580, 414);
    scoreGrad.addColorStop(0, "#fffdf3");
    scoreGrad.addColorStop(0.55, "#ffe7a9");
    scoreGrad.addColorStop(1, "#ffc274");
    ctx.fillStyle = scoreGrad;
    ctx.shadowColor = "rgba(26, 72, 101, 0.35)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    ctx.fillText(fmt(this.score), 66, 396);
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    const wave = Math.max(1, Number(this.context.wave || 1));
    const best = Math.max(this.score, Number(this.context.best || this.score));
    this._pill(ctx, 70, 428, this.t("share_card_wave", { n: wave }), body(16, 800), "rgba(255, 251, 240, 0.16)", "rgba(255, 251, 240, 0.55)");
    const wavePillW = this._pillWidth(ctx, this.t("share_card_wave", { n: wave }), body(16, 800));
    this._pill(ctx, 70 + wavePillW + 16, 428, `${this.t("share_card_best")} ${fmt(best)}`, body(16, 800), "rgba(255, 223, 158, 0.2)", "rgba(255, 231, 176, 0.6)");

    /* player portrait */
    const player = this.images.player;
    if (player && player.complete && player.naturalWidth) {
      const pw = 250;
      const ph = (player.naturalHeight / player.naturalWidth) * pw;
      ctx.save();
      ctx.globalAlpha = 0.96;
      ctx.drawImage(player, 646, 330 - ph * 0.3, pw, ph);
      ctx.restore();
    }

    /* nickname */
    const name = this.name;
    if (name) {
      ctx.fillStyle = "rgba(255, 251, 238, 0.88)";
      ctx.font = body(21, 700);
      ctx.fillText(this.t("share_nick_pill", { name }), 70, 512);
    } else {
      ctx.fillStyle = "rgba(255, 251, 238, 0.66)";
      ctx.font = body(18, 600);
      ctx.fillText(this.t("share_cta"), 70, 510);
    }

    /* QR */
    const qrSize = 132;
    const qx = W - 88 - qrSize;
    const qy = H - 96 - qrSize;
    ctx.save();
    ctx.shadowColor = "rgba(20, 60, 88, 0.3)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "rgba(255, 252, 244, 0.98)";
    roundRect(ctx, qx - 10, qy - 10, qrSize + 20, qrSize + 20, 16);
    ctx.fill();
    ctx.restore();
    this._drawQR(ctx, this.shareUrl(), qx, qy, qrSize);
    ctx.fillStyle = "rgba(255, 250, 236, 0.9)";
    ctx.font = body(13, 800);
    ctx.textAlign = "right";
    ctx.fillText("pipygames.com", W - 74, qy + qrSize + 32);

    /* footer */
    ctx.textAlign = "left";
    ctx.strokeStyle = "rgba(255, 246, 222, 0.24)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(70, H - 74);
    ctx.lineTo(670, H - 74);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 248, 230, 0.86)";
    ctx.font = body(17, 800);
    ctx.fillText(this.t("share_cta"), 70, H - 44);
    ctx.fillStyle = "rgba(255, 248, 230, 0.55)";
    ctx.font = body(14, 600);
    const brandFoot = zh
      ? `${this.t("brand_name")} · ${this.t("brand_sub")}`
      : `${this.t("brand_name")} · ${spaced(this.t("brand_sub"))}`;
    ctx.fillText(brandFoot, 70, H - 94);
  }

  _pill(ctx, x, y, text, font, fill, stroke) {
    ctx.save();
    ctx.font = font;
    const w = this._pillWidth(ctx, text, font);
    const h = 38;
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 251, 240, 0.94)";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x + 18, y + h / 2 + 1);
    ctx.restore();
  }

  _pillWidth(ctx, text, font) {
    ctx.save();
    ctx.font = font;
    const w = ctx.measureText(text).width + 36;
    ctx.restore();
    return w;
  }

  _drawQR(ctx, text, x, y, size) {
    try {
      if (typeof window.qrcode !== "function") throw new Error("qr-unavailable");
      const qr = window.qrcode(0, "M");
      qr.addData(text);
      qr.make();
      const count = qr.getModuleCount();
      const cell = size / count;
      ctx.fillStyle = "#24506c";
      for (let row = 0; row < count; row++) {
        for (let col = 0; col < count; col++) {
          if (qr.isDark(row, col)) {
            ctx.fillRect(x + col * cell, y + row * cell, Math.ceil(cell), Math.ceil(cell));
          }
        }
      }
    } catch (_) {
      ctx.fillStyle = "#24506c";
      ctx.font = `700 13px ${BODY}`;
      ctx.textAlign = "center";
      ctx.fillText("pipygames.com", x + size / 2, y + size / 2);
    }
  }
}

function spaced(str) {
  return String(str).split("").join(" ");
}

export default ShareStudio;
