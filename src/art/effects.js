/**
 * SKY BUDDIES · 粒子与打击特效
 * ------------------------------------------------------------------
 * 手绘云团、火星、星芒、冲击环、碎片与护盾气泡。全部对象池复用，
 * 移动端默认 160 个精灵上限，避免频繁 GC 与掉帧。
 */

import * as THREE from "three";
import {
  cloudTexture, glowTexture, sparkTexture, starFlashTexture,
  ringTexture, shadowTexture
} from "./textures.js";

const TAU = Math.PI * 2;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

const TEX = {};
function textures() {
  if (!TEX.puff) {
    TEX.puff = cloudTexture(31, true);
    TEX.cloud = cloudTexture(8, false);
    TEX.glow = glowTexture();
    TEX.spark = sparkTexture();
    TEX.star = starFlashTexture();
    TEX.ring = ringTexture();
    TEX.shadow = shadowTexture();
  }
  return TEX;
}

/* 碎片共用材质，避免每块碎片新建材质 */
let _debrisMats = null;
function debrisMats() {
  if (_debrisMats) return _debrisMats;
  _debrisMats = [
    new THREE.MeshStandardMaterial({ color: 0xf45b4e, roughness: 0.45, metalness: 0.15 }),
    new THREE.MeshStandardMaterial({ color: 0xfff0d4, roughness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xf0b552, roughness: 0.3, metalness: 0.75 }),
    new THREE.MeshStandardMaterial({ color: 0x24445e, roughness: 0.4, metalness: 0.3 }),
    new THREE.MeshStandardMaterial({ color: 0x6b4630, roughness: 0.7 })
  ];
  return _debrisMats;
}

let _debrisGeo = null;
function debrisGeo() {
  if (!_debrisGeo) {
    _debrisGeo = new THREE.TetrahedronGeometry(0.5, 0);
    _debrisGeo.scale(1, 1, 0.45);
  }
  return _debrisGeo;
}

/* ================================================================ */
export function createEffects(stage) {
  const tex = textures();
  const group = new THREE.Group();
  group.name = "fx";
  stage.scene.add(group);

  const MAX_SPRITES = 170;
  const MAX_DEBRIS = 36;
  const sprites = [];
  const debris = [];
  const timers = [];
  const shields = [];

  for (let i = 0; i < MAX_SPRITES; i++) {
    const additive = i % 3 !== 0;
    const mat = new THREE.SpriteMaterial({
      map: additive ? tex.glow : tex.puff,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false
    });
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    sp.renderOrder = 30;
    sp.userData.fx = null;
    group.add(sp);
    sprites.push(sp);
  }
  let spriteCursor = 0;

  const debrisGroup = new THREE.Group();
  group.add(debrisGroup);
  for (let i = 0; i < MAX_DEBRIS; i++) {
    const m = new THREE.Mesh(debrisGeo(), debrisMats()[i % 4]);
    m.visible = false;
    m.userData.fx = null;
    debrisGroup.add(m);
    debris.push(m);
  }
  let debrisCursor = 0;

  /* ---------------------------------------------------------------- 基础发射 */
  function emit(cfg) {
    let sp = null;
    for (let i = 0; i < MAX_SPRITES; i++) {
      const cand = sprites[(spriteCursor + i) % MAX_SPRITES];
      if (!cand.visible) {
        sp = cand;
        spriteCursor = (spriteCursor + i + 1) % MAX_SPRITES;
        break;
      }
    }
    if (!sp) {
      sp = sprites[spriteCursor];
      spriteCursor = (spriteCursor + 1) % MAX_SPRITES;
    }

    sp.material.map = cfg.map || tex.glow;
    sp.material.color.set(cfg.color !== undefined ? cfg.color : 0xffffff);
    sp.material.rotation = cfg.rotation || 0;
    sp.material.opacity = cfg.opacity !== undefined ? cfg.opacity : 1;
    sp.position.set(cfg.x, cfg.y, cfg.z !== undefined ? cfg.z : 0.4);
    const s = cfg.scale || 0.5;
    sp.scale.set((cfg.stretch || 1) * s, s, 1);
    sp.visible = true;
    sp.userData.fx = {
      vx: cfg.vx || 0,
      vy: cfg.vy || 0,
      vz: cfg.vz || 0,
      life: cfg.life || 0.5,
      max: cfg.life || 0.5,
      s0: cfg.scale || 0.5,
      s1: cfg.scale1 !== undefined ? cfg.scale1 : cfg.scale || 0.5,
      stretch: cfg.stretch || 1,
      op: cfg.opacity !== undefined ? cfg.opacity : 1,
      drag: cfg.drag || 0,
      gravity: cfg.gravity || 0,
      spin: cfg.spin || 0,
      fadeIn: cfg.fadeIn || 0,
      fadePow: cfg.fadePow || 1,
      mode: cfg.mode || "out"
    };
  }

  function emitDebris(x, y, z, colorIndex, power) {
    const m = debris[(debrisCursor++) % MAX_DEBRIS];
    m.material = debrisMats()[colorIndex % debrisMats().length];
    m.visible = true;
    m.position.set(x + rand(-0.3, 0.3), y + rand(-0.3, 0.3), z);
    m.rotation.set(rand(0, TAU), rand(0, TAU), rand(0, TAU));
    m.scale.setScalar(rand(0.55, 1.1));
    m.userData.fx = {
      vx: rand(-1, 1) * power,
      vy: rand(-0.4, 1.2) * power * 0.7,
      vz: rand(0.5, 2.2) * power * 0.4,
      life: rand(0.7, 1.2),
      max: 1.2,
      rx: rand(-9, 9),
      ry: rand(-9, 9),
      rz: rand(-9, 9),
      gravity: 5.5,
      base: m.scale.x
    };
  }

  /* ---------------------------------------------------------------- 特效预设 */
  function explosion(x, y, opts = {}) {
    const scale = opts.scale || 1;
    const colors = opts.colors || [0xffd27a, 0xff9d5c, 0xfff4d6];
    const hot = opts.hot || 0xfff1c6;

    emit({
      map: tex.star, x, y, z: 0.7, color: hot, scale: 3.2 * scale, scale1: 8.5 * scale,
      opacity: 0.95, life: 0.28, fadePow: 1.6, rotation: rand(0, TAU)
    });
    emit({
      map: tex.ring, x, y, z: 0.55, color: opts.ringColor || 0xffd89a,
      scale: 1.1 * scale, scale1: 7.4 * scale, opacity: 0.9, life: 0.5, fadePow: 1.4
    });

    const puffs = Math.round(7 * Math.min(scale, 2.4));
    for (let i = 0; i < puffs; i++) {
      const a = rand(0, TAU);
      const d = rand(0.2, 1.4) * scale;
      emit({
        map: tex.puff, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, z: rand(0.2, 0.9),
        color: pick(colors),
        scale: rand(0.6, 1.25) * scale, scale1: rand(1.2, 2.4) * scale,
        opacity: rand(0.65, 0.95), life: rand(0.5, 0.95), fadePow: 1.3,
        vx: Math.cos(a) * rand(0.8, 2.6) * scale,
        vy: Math.sin(a) * rand(0.6, 2.2) * scale + 0.5,
        drag: 2.2, rotation: rand(0, TAU), spin: rand(-2, 2)
      });
    }

    const sparks = Math.round(9 * Math.min(scale, 2.6));
    for (let i = 0; i < sparks; i++) {
      const a = rand(0, TAU);
      const sp = rand(3, 9) * Math.min(scale, 1.8);
      emit({
        map: Math.random() > 0.5 ? tex.spark : tex.star,
        x, y, z: rand(0.4, 1.2), color: pick([0xfff1b8, 0xffc46a, 0xff8d5c]),
        scale: rand(0.25, 0.5) * Math.min(scale, 1.6),
        scale1: 0.02, opacity: 1, life: rand(0.3, 0.65),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 1.2,
        drag: 1.6, gravity: 7, rotation: a, stretch: 2.4
      });
    }

    for (let i = 0; i < 4; i++) {
      emit({
        map: tex.cloud, x: x + rand(-1, 1) * scale, y: y + rand(-0.6, 0.8) * scale, z: rand(0.1, 0.6),
        color: pick([0xb9c0d6, 0xd7c9c8, 0xaeb6cc]),
        scale: 0.8 * scale, scale1: rand(2.2, 3.4) * scale,
        opacity: rand(0.24, 0.4), life: rand(0.9, 1.45), fadePow: 1.2,
        vx: rand(-0.6, 0.6), vy: rand(0.1, 0.8), drag: 1.2, rotation: rand(0, TAU)
      });
    }

    if (opts.debris !== false) {
      const count = Math.round(5 * Math.min(scale, 2));
      for (let i = 0; i < count; i++) {
        emitDebris(x, y, rand(0.3, 1), opts.debrisColor !== undefined ? opts.debrisColor + i : i, 2.2 * Math.min(scale, 2));
      }
    }
  }

  function hit(x, y, color = 0xffe9a8) {
    for (let i = 0; i < 4; i++) {
      const a = rand(0, TAU);
      emit({
        map: tex.spark, x, y, z: 0.6, color,
        scale: rand(0.16, 0.32), scale1: 0.02, opacity: 1, life: rand(0.16, 0.32),
        vx: Math.cos(a) * rand(2, 5), vy: Math.sin(a) * rand(2, 5),
        drag: 3, rotation: a, stretch: 2.1
      });
    }
    emit({
      map: tex.star, x, y, z: 0.65, color, scale: 0.45, scale1: 0.9,
      opacity: 0.8, life: 0.12, rotation: rand(0, TAU)
    });
  }

  function muzzle(x, y, color = 0xffd06a) {
    emit({
      map: tex.star, x, y, z: 0.5, color, scale: 0.32, scale1: 0.62,
      opacity: 0.95, life: 0.075, rotation: rand(0, TAU)
    });
    emit({
      map: tex.glow, x, y, z: 0.45, color, scale: 0.3, scale1: 0.12,
      opacity: 0.7, life: 0.1
    });
  }

  function pickupBurst(x, y, color = 0x8ef0c8) {
    emit({
      map: tex.ring, x, y, z: 0.6, color, scale: 0.6, scale1: 2.6,
      opacity: 0.95, life: 0.4, fadePow: 1.5
    });
    for (let i = 0; i < 8; i++) {
      const a = rand(0, TAU);
      emit({
        map: tex.star, x, y, z: 0.55, color: i % 2 ? color : 0xfff5c8,
        scale: rand(0.22, 0.4), scale1: 0.05, opacity: 1, life: rand(0.3, 0.6),
        vx: Math.cos(a) * rand(2, 4.5), vy: Math.sin(a) * rand(2, 4.5),
        drag: 2.4, rotation: rand(0, TAU)
      });
    }
  }

  function trail(x, y, color = 0xffffff, strength = 1) {
    emit({
      map: tex.puff, x, y, z: rand(-0.1, 0.4), color,
      scale: 0.16 * strength, scale1: 0.62 * strength,
      opacity: 0.22 * strength, life: rand(0.3, 0.55),
      vx: rand(-0.2, 0.2), vy: rand(-0.4, -0.1), drag: 1.5, rotation: rand(0, TAU)
    });
  }

  function shieldBreak(x, y) {
    emit({
      map: tex.ring, x, y, z: 0.6, color: 0x8fe8ff, scale: 1.4, scale1: 5,
      opacity: 1, life: 0.55, fadePow: 1.4
    });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      emit({
        map: i % 2 ? tex.spark : tex.star,
        x: x + Math.cos(a) * 1.2, y: y + Math.sin(a) * 1.2, z: rand(0.3, 0.8),
        color: i % 2 ? 0xa8f2ff : 0xffffff,
        scale: rand(0.2, 0.38), scale1: 0.04, opacity: 1, life: rand(0.35, 0.7),
        vx: Math.cos(a) * rand(2, 5), vy: Math.sin(a) * rand(2, 5),
        drag: 2, rotation: a, stretch: 2
      });
    }
    emit({
      map: tex.glow, x, y, z: 0.5, color: 0xbaf3ff, scale: 2.4, scale1: 0.4,
      opacity: 0.8, life: 0.35
    });
  }

  /* -------------------------------------------------- 形态光环（进化视觉） */
  const auras = [];
  const AURA_GEM = new THREE.OctahedronGeometry(0.11, 0);

  /** 给机体挂上/更新第 level 档进化光环（0 = 卸下） */
  function attachAura(parent, level, color) {
    if (level <= 0) return null;
    const g = new THREE.Group();
    g.position.z = 0.05;
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: color, emissiveIntensity: 2.2,
      roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.85, depthWrite: false
    });
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xfff6e0, emissive: color, emissiveIntensity: 3, roughness: 0.18, metalness: 0.1,
      transparent: true, opacity: 0.95
    });
    const rings = [];
    const ringCount = Math.min(3, level);
    for (let i = 0; i < ringCount; i++) {
      const r = new THREE.Mesh(new THREE.TorusGeometry(1.35 + i * 0.26, 0.028, 6, 34), ringMat);
      r.rotation.x = 1.2 + i * 0.35;
      g.add(r);
      rings.push(r);
    }
    const gems = [];
    const gemCount = 2 + level;
    for (let i = 0; i < gemCount; i++) {
      const m = new THREE.Mesh(AURA_GEM, gemMat);
      g.add(m);
      gems.push(m);
    }
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex.glow, color, transparent: true, opacity: 0.28 + level * 0.06,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    halo.scale.setScalar(3.4 + level * 0.7);
    g.add(halo);

    g.userData = { t: rand(0, TAU), rings, gems, halo, level, color, ringMat, gemMat };
    parent.add(g);
    auras.push(g);
    return g;
  }

  function detachAura(g) {
    if (!g) return;
    if (g.parent) g.parent.remove(g);
    const i = auras.indexOf(g);
    if (i >= 0) auras.splice(i, 1);
  }

  function recolorAura(g, color, level) {
    if (!g || !g.userData) return;
    g.userData.color = color;
    g.userData.level = level;
    g.userData.ringMat.emissive.set(color);
    g.userData.gemMat.emissive.set(color);
    g.userData.halo.material.color.set(color);
  }

  /** 进化瞬间：三重冲击环 + 星爆 + 彩带 */
  function evolveBurst(x, y, color = 0xffe6a8) {
    for (let i = 0; i < 3; i++) {
      timers.push({
        t: i * 0.14,
        fn: () => emit({
          map: tex.ring, x, y, z: 0.8, color: i === 0 ? color : 0xffffff,
          scale: 1.2 + i * 0.4, scale1: 9 + i * 2.5, opacity: 0.95, life: 0.6, fadePow: 1.5
        })
      });
    }
    emit({
      map: tex.star, x, y, z: 0.9, color: 0xffffff, scale: 1.4, scale1: 11,
      opacity: 1, life: 0.4, fadePow: 1.8, rotation: rand(0, TAU)
    });
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU);
      emit({
        map: i % 2 ? tex.spark : tex.star, x, y, z: rand(0.4, 1.2),
        color: i % 3 ? color : 0xfff4cc,
        scale: rand(0.2, 0.42), scale1: 0.03, opacity: 1, life: rand(0.4, 0.95),
        vx: Math.cos(a) * rand(2.5, 7), vy: Math.sin(a) * rand(2.5, 7) + 1,
        drag: 1.5, gravity: 2.2, rotation: a, stretch: 2.2
      });
    }
    confetti(x, y + 0.6);
  }

  /** 彩色爆点（冰冻 / 等离子等着色反馈） */
  function burst(x, y, color, opts = {}) {
    emit({
      map: tex.ring, x, y, z: 0.7, color, scale: opts.scale || 0.8,
      scale1: (opts.scale || 0.8) * 5.5, opacity: 0.9, life: 0.42, fadePow: 1.4
    });
    const n = opts.count || 10;
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      emit({
        map: i % 2 ? tex.spark : tex.glow, x, y, z: rand(0.3, 1), color,
        scale: rand(0.18, 0.4), scale1: 0.03, opacity: 1, life: rand(0.25, 0.6),
        vx: Math.cos(a) * rand(1.8, 5), vy: Math.sin(a) * rand(1.8, 5),
        drag: 2, rotation: a, stretch: 1.8
      });
    }
  }

  function bossExplode(x, y, onDone) {
    let i = 0;
    for (; i < 7; i++) {
      timers.push({
        t: i * 0.17,
        fn: () => {
          const ox = rand(-2.4, 2.4);
          const oy = rand(-1.5, 1.5);
          explosion(x + ox, y + oy, {
            scale: rand(0.9, 1.6),
            colors: [0xffd27a, 0xff8d5c, 0xfff0c2],
            debrisColor: (Math.random() * 3) | 0
          });
          stage.shake(0.35);
        }
      });
    }
    timers.push({
      t: 1.35,
      fn: () => {
        explosion(x, y, { scale: 3.1, hot: 0xffffff, ringColor: 0xfff0c0 });
        stage.shake(0.7);
        if (onDone) onDone();
      }
    });
  }

  function confetti(x, y) {
    const palette = [0xff8c9e, 0xffd45e, 0x8ef0c8, 0x8fc4ff, 0xc9a8ff, 0xfff3c4];
    for (let i = 0; i < 36; i++) {
      const a = rand(-Math.PI * 0.85, -Math.PI * 0.15);
      emit({
        map: i % 3 ? tex.star : tex.glow,
        x: x + rand(-1.5, 1.5), y: y + rand(-0.4, 0.6), z: rand(0.3, 1.4),
        color: pick(palette), scale: rand(0.18, 0.36), scale1: 0.1,
        opacity: 1, life: rand(1.1, 2), gravity: 3.4,
        vx: Math.cos(a) * rand(2, 6), vy: Math.sin(a) * rand(3, 8),
        drag: 1.1, rotation: rand(0, TAU), spin: rand(-6, 6), fadePow: 0.8
      });
    }
  }

  /* ---------------------------------------------------------------- 护盾 */
  function attachShield(parent) {
    const g = new THREE.Group();
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(1.55, 28, 18),
      new THREE.MeshPhysicalMaterial({
        color: 0x9fe8ff, transparent: true, opacity: 0.13, roughness: 0.04,
        metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
        depthWrite: false, side: THREE.DoubleSide
      })
    );
    g.add(glass);

    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex.ring, transparent: true, opacity: 0.55, color: 0x9ff0ff,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    halo.scale.setScalar(3.9);
    g.add(halo);

    const petals = [];
    const petalMat = new THREE.MeshStandardMaterial({
      color: 0xd8fbff, emissive: 0x5fd8ff, emissiveIntensity: 1.4,
      roughness: 0.25, metalness: 0.2, transparent: true, opacity: 0.85
    });
    for (let i = 0; i < 6; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), petalMat);
      p.scale.set(1, 0.45, 2.1);
      g.add(p);
      petals.push(p);
    }
    g.userData = { glass, halo, petals, t: 0 };
    parent.add(g);
    shields.push(g);
    return g;
  }

  function detachShield(g) {
    if (!g) return;
    if (g.parent) g.parent.remove(g);
    const i = shields.indexOf(g);
    if (i >= 0) shields.splice(i, 1);
  }

  function shieldImpact(x, y) {
    emit({
      map: tex.ring, x, y, z: 0.8, color: 0x9ff0ff, scale: 0.5, scale1: 1.8,
      opacity: 0.8, life: 0.28
    });
  }

  /* ---------------------------------------------------------------- 更新 */
  function update(dt) {
    dt = Math.min(Math.max(dt, 0), 0.05);
    for (const sp of sprites) {
      const f = sp.userData.fx;
      if (!f || !sp.visible) continue;
      f.life -= dt;
      if (f.life <= 0) {
        sp.visible = false;
        sp.userData.fx = null;
        continue;
      }
      const p = Math.min(1, Math.max(0, 1 - f.life / f.max));
      const ease = 1 - Math.pow(1 - p, 2);
      const dragF = Math.max(0, 1 - f.drag * dt);
      f.vx *= dragF;
      f.vy *= dragF;
      f.vz *= dragF;
      f.vy -= f.gravity * dt;
      sp.position.x += f.vx * dt;
      sp.position.y += f.vy * dt;
      sp.position.z += f.vz * dt;
      const s = f.s0 + (f.s1 - f.s0) * ease;
      sp.scale.set(s * f.stretch, s, 1);
      sp.material.opacity = f.op * (f.fadeIn > 0 && p < f.fadeIn
        ? p / f.fadeIn
        : Math.pow(1 - p, f.fadePow));
      if (f.spin) sp.material.rotation += f.spin * dt;
    }

    for (const m of debris) {
      const f = m.userData.fx;
      if (!f || !m.visible) continue;
      f.life -= dt;
      if (f.life <= 0) {
        m.visible = false;
        m.userData.fx = null;
        continue;
      }
      const p = Math.min(1, Math.max(0, 1 - f.life / f.max));
      f.vy -= f.gravity * dt;
      m.position.x += f.vx * dt;
      m.position.y += f.vy * dt;
      m.position.z += f.vz * dt;
      m.rotation.x += f.rx * dt;
      m.rotation.y += f.ry * dt;
      m.rotation.z += f.rz * dt;
      const s = f.base * (p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1);
      m.scale.setScalar(Math.max(0.001, s));
    }

    for (let i = timers.length - 1; i >= 0; i--) {
      timers[i].t -= dt;
      if (timers[i].t <= 0) {
        const fn = timers[i].fn;
        timers.splice(i, 1);
        fn();
      }
    }

    for (const s of shields) {
      s.userData.t += dt;
      const t = s.userData.t;
      s.userData.halo.material.rotation += dt * 0.4;
      s.userData.glass.scale.setScalar(1 + Math.sin(t * 3.2) * 0.02);
      s.userData.petals.forEach((p, i) => {
        const a = t * 1.4 + (i / 6) * TAU;
        p.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.45, 0.55 + Math.sin(t * 2 + i) * 0.2);
        p.rotation.z = a + Math.PI / 2;
      });
      s.userData.halo.material.opacity = 0.38 + Math.sin(t * 4.4) * 0.14;
    }

    for (const g of auras) {
      const u = g.userData;
      u.t += dt;
      u.rings.forEach((r, i) => {
        r.rotation.z += dt * (1.1 + i * 0.5) * (i % 2 ? -1 : 1);
        r.rotation.y += dt * 0.4;
      });
      u.gems.forEach((m, i) => {
        const a = u.t * 1.5 + (i / u.gems.length) * TAU;
        const rad = 1.5 + Math.sin(u.t * 1.8 + i) * 0.16;
        m.position.set(Math.cos(a) * rad, Math.sin(a) * rad * 0.78, 0.3 + Math.sin(u.t * 2.2 + i) * 0.35);
        m.rotation.x += dt * 2.6;
        m.rotation.z += dt * 1.8;
        m.scale.setScalar(0.9 + Math.sin(u.t * 5 + i) * 0.16);
      });
      u.halo.material.opacity = 0.2 + u.level * 0.05 + Math.sin(u.t * 3.6) * 0.08;
    }
  }

  function clear() {
    for (const sp of sprites) {
      sp.visible = false;
      sp.userData.fx = null;
    }
    for (const m of debris) {
      m.visible = false;
      m.userData.fx = null;
    }
    timers.length = 0;
  }

  return {
    group,
    explode: explosion,
    hit,
    muzzle,
    pickup: pickupBurst,
    trail,
    shieldBreak,
    bossExplode,
    confetti,
    attachShield,
    detachShield,
    attachAura,
    detachAura,
    recolorAura,
    evolveBurst,
    burst,
    shieldImpact,
    update,
    clear
  };
}
