/**
 * SKY BUDDIES · 图片加载
 * 单文件构建时优先使用 window.__EMBEDDED_IMAGES__（data URI），
 * 开发服务器下回退到 assets/images/ 路径。
 */

const EMBEDDED = () => (typeof window !== "undefined" && window.__EMBEDDED_IMAGES__) || {};

export function imgSrc(name, fallbackPath) {
  const map = EMBEDDED();
  return map[name] || fallbackPath || ("assets/images/" + name);
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image failed: " + src.slice(0, 60)));
    img.src = src;
  });
}
