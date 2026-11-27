/**
 * SKY BUDDIES · 程序化画布贴图
 * 云、烟雾、火光、星芒、光环、机身彩绘等全部用 Canvas 手绘生成，
 * 自带柔和笔触与噪点，避免“纯色几何块”的廉价感。
 */

import * as THREE from "three";

const cache = new Map();

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function tex(c, { srgb = true, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.needsUpdate = true;
  return t;
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function puff(ctx, x, y, r, color, alpha = 1) {
  const g = ctx.createRadialGradient(x - r * 0.22, y - r * 0.28, r * 0.06, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.55, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/* ---------------------------------------------------------------- 云 */
export function cloudTexture(seed = 7, wide = false) {
  const key = "cloud" + seed + (wide ? "w" : "");
  if (cache.has(key)) return cache.get(key);
  const W = wide ? 1024 : 512;
  const H = wide ? 512 : 512;
  const c = canvas(W, H);
  const ctx = c.getContext("2d");
  const rand = rng(seed);
  const cx = W / 2, cy = H * 0.56;
  const spreadX = W * 0.36, spreadY = H * (wide ? 0.19 : 0.22);

  // 底层阴影：淡紫灰，给云朵体积
  for (let i = 0; i < 16; i++) {
    const x = cx + (rand() - 0.5) * spreadX * 2.1;
    const y = cy + (rand() - 0.5) * spreadY * 1.3 + H * 0.045;
    const r = (wide ? 90 : 64) + rand() * (wide ? 105 : 82);
    puff(ctx, x, y, r, "rgba(150,158,199,0.55)", 0.5);
  }
  // 中层奶油云
  for (let i = 0; i < 20; i++) {
    const t = rand();
    const x = cx + (t - 0.5) * spreadX * 2.25;
    const y = cy + (rand() - 0.5) * spreadY * 1.25;
    const r = (wide ? 72 : 54) + rand() * (wide ? 88 : 68);
    puff(ctx, x, y, r, "rgba(255,251,242,0.92)", 0.82);
  }
  // 顶部高光
  for (let i = 0; i < 14; i++) {
    const x = cx + (rand() - 0.5) * spreadX * 1.7;
    const y = cy - spreadY * (0.1 + rand() * 0.7);
    const r = 28 + rand() * (wide ? 62 : 46);
    puff(ctx, x, y, r, "rgba(255,255,255,0.95)", 0.55);
  }
  // 细碎云絮与淡彩
  for (let i = 0; i < 26; i++) {
    const x = cx + (rand() - 0.5) * spreadX * 2.4;
    const y = cy + (rand() - 0.5) * spreadY * 1.6;
    const r = 8 + rand() * 26;
    puff(ctx, x, y, r, rand() > 0.82 ? "rgba(255,214,232,0.8)" : "rgba(255,255,255,0.8)", 0.35);
  }
  // 颗粒抖动，营造手绘感
  const img = ctx.getImageData(0, 0, W, H);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) {
    if (d[i] > 0) d[i] = Math.min(255, d[i] + (rand() - 0.5) * 14);
  }
  ctx.putImageData(img, 0, 0);

  const t = tex(c);
  cache.set(key, t);
  return t;
}

/* ---------------------------------------------------------------- 通用光斑 */
export function glowTexture() {
  if (cache.has("glow")) return cache.get("glow");
  const c = canvas(128, 128);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,250,214,0.98)");
  g.addColorStop(0.46, "rgba(255,214,120,0.5)");
  g.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = tex(c);
  cache.set("glow", t);
  return t;
}

/* ---------------------------------------------------------------- 火星 */
export function sparkTexture() {
  if (cache.has("spark")) return cache.get("spark");
  const c = canvas(128, 64);
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 128, 0);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.34, "rgba(255,232,160,0.5)");
  g.addColorStop(0.72, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.quadraticCurveTo(64, 10, 128, 30);
  ctx.quadraticCurveTo(70, 40, 0, 32);
  ctx.fill();
  const g2 = ctx.createRadialGradient(94, 31, 0, 94, 31, 22);
  g2.addColorStop(0, "rgba(255,255,255,1)");
  g2.addColorStop(1, "rgba(255,210,120,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(60, 0, 68, 64);
  const t = tex(c);
  cache.set("spark", t);
  return t;
}

/* ---------------------------------------------------------------- 星芒闪光 */
export function starFlashTexture() {
  if (cache.has("starflash")) return cache.get("starflash");
  const c = canvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.translate(128, 128);
  // 主十字光芒
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.rotate(i * Math.PI / 2);
    const g = ctx.createLinearGradient(-124, 0, 124, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.45, "rgba(255,250,220,0.55)");
    g.addColorStop(0.5, "rgba(255,255,255,1)");
    g.addColorStop(0.55, "rgba(255,250,220,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-124, -7);
    ctx.quadraticCurveTo(0, -3, 124, 0);
    ctx.quadraticCurveTo(0, 3, -124, 7);
    ctx.fill();
    ctx.restore();
  }
  // 斜向小光芒
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(Math.PI / 4 + i * Math.PI / 2);
    const g = ctx.createLinearGradient(-70, 0, 70, 0);
    g.addColorStop(0, "rgba(255,240,180,0)");
    g.addColorStop(0.5, "rgba(255,246,210,0.8)");
    g.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-70, -2.5, 140, 5);
    ctx.restore();
  }
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 58);
  core.addColorStop(0, "rgba(255,255,255,1)");
  core.addColorStop(0.35, "rgba(255,246,200,0.85)");
  core.addColorStop(1, "rgba(255,220,130,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();
  const t = tex(c);
  cache.set("starflash", t);
  return t;
}

/* ---------------------------------------------------------------- 光环 */
export function ringTexture() {
  if (cache.has("ring")) return cache.get("ring");
  const c = canvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.translate(128, 128);
  const g = ctx.createRadialGradient(0, 0, 78, 0, 0, 124);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.3, "rgba(255,255,255,0.9)");
  g.addColorStop(0.42, "rgba(255,236,170,0.55)");
  g.addColorStop(0.8, "rgba(255,210,120,0)");
  g.addColorStop(1, "rgba(255,210,120,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 124, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const x = Math.cos(a) * 108, y = Math.sin(a) * 108;
    puff(ctx, x, y, 12, "rgba(255,255,255,0.95)", 0.8);
  }
  const t = tex(c);
  cache.set("ring", t);
  return t;
}

/* ---------------------------------------------------------------- 阴影 */
export function shadowTexture() {
  if (cache.has("shadow")) return cache.get("shadow");
  const c = canvas(256, 128);
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(128, 64, 8, 128, 64, 120);
  g.addColorStop(0, "rgba(38,52,92,0.66)");
  g.addColorStop(0.55, "rgba(38,52,92,0.36)");
  g.addColorStop(1, "rgba(38,52,92,0)");
  ctx.save();
  ctx.translate(128, 64);
  ctx.scale(1, 0.5);
  ctx.translate(-128, -64);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();
  const t = tex(c);
  cache.set("shadow", t);
  return t;
}

/* ---------------------------------------------------------------- 热气球/飞艇条纹彩绘 */
export function stripeTexture(base = "#f4a24c", stripe = "#fff0d2", accent = "#e2693f", seed = 3) {
  const key = "stripe" + base + stripe + accent + seed;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(512, 512);
  const ctx = c.getContext("2d");
  const rand = rng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  // 经向花瓣条纹
  for (let i = 0; i < 8; i++) {
    const x = i * 64;
    ctx.fillStyle = i % 2 ? stripe : accent;
    ctx.globalAlpha = i % 2 ? 0.92 : 0.8;
    ctx.beginPath();
    ctx.moveTo(x + 4, 0);
    ctx.bezierCurveTo(x + 20, 170, x + 44, 340, x + 28, 512);
    ctx.lineTo(x + 60, 512);
    ctx.bezierCurveTo(x + 78, 330, x + 50, 160, x + 42, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 面板缝线
  ctx.strokeStyle = "rgba(91,52,40,0.24)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = i * 64 + 12;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + 10, 180, x + 26, 340, x + 16, 512);
    ctx.stroke();
  }
  // 高光与噪点
  for (let i = 0; i < 22; i++) {
    puff(ctx, rand() * 512, rand() * 512, 30 + rand() * 70, "rgba(255,255,255,0.16)", 0.3);
  }
  const img = ctx.getImageData(0, 0, 512, 512);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 10;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const t = tex(c, { repeat: true });
  cache.set(key, t);
  return t;
}

/* ---------------------------------------------------------------- 螺旋桨残影 */
export function propBlurTexture() {
  if (cache.has("propblur")) return cache.get("propblur");
  const c = canvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.translate(128, 128);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const g = ctx.createLinearGradient(Math.cos(a) * 20, Math.sin(a) * 20,
      Math.cos(a) * 124, Math.sin(a) * 124);
    g.addColorStop(0, "rgba(30,36,58,0)");
    g.addColorStop(0.4, "rgba(30,36,58,0.16)");
    g.addColorStop(0.85, "rgba(30,36,58,0.30)");
    g.addColorStop(1, "rgba(30,36,58,0)");
    ctx.strokeStyle = g;
    ctx.lineWidth = 3 + (i % 3);
    ctx.beginPath();
    ctx.arc(0, 0, 96, a, a + 0.32);
    ctx.stroke();
  }
  const t = tex(c);
  cache.set("propblur", t);
  return t;
}

/* ---------------------------------------------------------------- 瀑布 */
export function waterfallTexture() {
  if (cache.has("waterfall")) return cache.get("waterfall");
  const c = canvas(128, 512);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "rgba(255,255,255,0)";
  ctx.fillRect(0, 0, 128, 512);
  const rand = rng(19);
  for (let i = 0; i < 40; i++) {
    const x = rand() * 128;
    const w = 1 + rand() * 5;
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "rgba(255,255,255,0.0)");
    g.addColorStop(0.2, "rgba(225,250,255,0.75)");
    g.addColorStop(0.8, "rgba(180,235,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, rand() * 40, w, 512);
  }
  for (let i = 0; i < 22; i++) {
    puff(ctx, rand() * 128, 470 + rand() * 40, 12 + rand() * 26, "rgba(255,255,255,0.7)", 0.5);
  }
  const t = tex(c, { repeat: true });
  cache.set("waterfall", t);
  return t;
}

/* ---------------------------------------------------------------- 太阳光芒 */
export function sunRaysTexture() {
  if (cache.has("sunrays")) return cache.get("sunrays");
  const c = canvas(512, 512);
  const ctx = c.getContext("2d");
  ctx.translate(256, 256);
  const rand = rng(41);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.08;
    const len = 150 + rand() * 95;
    const w = 0.018 + rand() * 0.028;
    const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
    g.addColorStop(0, "rgba(255,246,210,0.5)");
    g.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - w) * len, Math.sin(a - w) * len);
    ctx.lineTo(Math.cos(a + w) * len, Math.sin(a + w) * len);
    ctx.closePath();
    ctx.fill();
  }
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 90);
  core.addColorStop(0, "rgba(255,255,240,0.95)");
  core.addColorStop(0.5, "rgba(255,240,180,0.4)");
  core.addColorStop(1, "rgba(255,230,160,0)");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 90, 0, Math.PI * 2);
  ctx.fill();
  const t = tex(c);
  cache.set("sunrays", t);
  return t;
}

/* ---------------------------------------------------------------- 机翼彩绘（星形徽章） */
export function insigniaTexture() {
  if (cache.has("insignia")) return cache.get("insignia");
  const c = canvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.translate(128, 128);
  const disc = ctx.createRadialGradient(-24, -30, 6, 0, 0, 116);
  disc.addColorStop(0, "#fffaf0");
  disc.addColorStop(0.7, "#ffe9c4");
  disc.addColorStop(1, "#e9bf86");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(0, 0, 116, 0, Math.PI * 2);
  ctx.fill();
  // 五角星
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 34 : 82;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const star = ctx.createLinearGradient(0, -90, 0, 90);
  star.addColorStop(0, "#ff8d6e");
  star.addColorStop(1, "#e2412f");
  ctx.fillStyle = star;
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#fff3da";
  ctx.stroke();
  // 小铆钉
  ctx.fillStyle = "rgba(160,105,60,0.35)";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 102, Math.sin(a) * 102, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const t = tex(c);
  cache.set("insignia", t);
  return t;
}

/* ---------------------------------------------------------------- 眼睛（贴花） */
export function eyeTexture(iris = "#2a8c78", angry = false) {
  const key = "eye" + iris + angry;
  if (cache.has(key)) return cache.get(key);
  const c = canvas(256, 256);
  const ctx = c.getContext("2d");
  ctx.translate(128, 132);
  const white = ctx.createRadialGradient(-12, -16, 8, 0, 0, 104);
  white.addColorStop(0, "#ffffff");
  white.addColorStop(0.82, "#f6f2e6");
  white.addColorStop(1, "#d9d2c2");
  ctx.fillStyle = white;
  ctx.beginPath();
  ctx.ellipse(0, 0, 100, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  const irisG = ctx.createRadialGradient(-10, -14, 3, 0, 0, 52);
  irisG.addColorStop(0, iris);
  irisG.addColorStop(0.68, iris);
  irisG.addColorStop(1, "#163a33");
  ctx.fillStyle = irisG;
  ctx.beginPath();
  ctx.arc(0, 8, 50, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#101820";
  ctx.beginPath();
  ctx.arc(0, 8, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.beginPath();
  ctx.arc(-17, -9, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.beginPath();
  ctx.arc(14, 22, 5, 0, Math.PI * 2);
  ctx.fill();
  if (angry) {
    ctx.strokeStyle = "rgba(52,36,30,0.9)";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-70, -74);
    ctx.quadraticCurveTo(0, -46, 66, -66);
    ctx.stroke();
  }
  const t = tex(c);
  cache.set(key, t);
  return t;
}

/* ---------------------------------------------------------------- 云海平面条纹 */
export function skyNoiseTexture() {
  if (cache.has("skynoise")) return cache.get("skynoise");
  const c = canvas(256, 256);
  const ctx = c.getContext("2d");
  const rand = rng(77);
  ctx.fillStyle = "rgba(255,255,255,0)";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    puff(ctx, rand() * 256, rand() * 256, 8 + rand() * 34, "rgba(255,255,255,0.10)", 0.4);
  }
  const t = tex(c, { repeat: true });
  cache.set("skynoise", t);
  return t;
}

/* ---------------------------------------------------------------- 草地/土壤彩绘 */
export function grassTexture(base = "#8fd06a", seed = 5) {
  const key = "grass" + base + seed;
  if (cache.has(key)) return cache.get(key);
  const W = 512;
  const c = canvas(W, W);
  const ctx = c.getContext("2d");
  const rand = rng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, W);
  // 深浅色斑块
  for (let i = 0; i < 46; i++) {
    const x = rand() * W, y = rand() * W;
    const r = 18 + rand() * 62;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const light = rand() > 0.5;
    g.addColorStop(0, light ? "rgba(216,246,168,0.5)" : "rgba(74,142,72,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 草簇笔触
  ctx.lineCap = "round";
  for (let i = 0; i < 220; i++) {
    const x = rand() * W, y = rand() * W;
    const len = 5 + rand() * 12;
    ctx.strokeStyle = rand() > 0.5 ? "rgba(104,178,84,0.5)" : "rgba(196,236,140,0.5)";
    ctx.lineWidth = 1.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (rand() - 0.5) * 6, y - len * 0.6, x + (rand() - 0.5) * 10, y - len);
    ctx.stroke();
  }
  // 小花
  const flowers = ["#fff6d8", "#ffd0dc", "#ffe08a", "#e6d4ff"];
  for (let i = 0; i < 34; i++) {
    const x = rand() * W, y = rand() * W;
    ctx.fillStyle = flowers[(rand() * flowers.length) | 0];
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(x, y, 2 + rand() * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  const t = tex(c, { repeat: true });
  t.repeat.set(2.2, 2.2);
  cache.set(key, t);
  return t;
}

export function soilTexture(base = "#b9825d", seed = 9) {
  const key = "soil" + base + seed;
  if (cache.has(key)) return cache.get(key);
  const W = 512;
  const c = canvas(W, W);
  const ctx = c.getContext("2d");
  const rand = rng(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, W);
  for (let i = 0; i < 60; i++) {
    const x = rand() * W, y = rand() * W;
    const r = 10 + rand() * 48;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rand() > 0.45 ? "rgba(220,178,138,0.45)" : "rgba(116,78,58,0.4)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // 石缝横纹
  for (let i = 0; i < 26; i++) {
    const y = rand() * W;
    ctx.strokeStyle = "rgba(92,62,46,0.22)";
    ctx.lineWidth = 1 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(rand() * W * 0.3, y);
    ctx.bezierCurveTo(W * 0.35, y + rand() * 8, W * 0.65, y - rand() * 8, W * (0.7 + rand() * 0.3), y + rand() * 4);
    ctx.stroke();
  }
  const t = tex(c, { repeat: true });
  t.repeat.set(2, 1.4);
  cache.set(key, t);
  return t;
}
