/**
 * SKY BUDDIES · 四大主题 BOSS 程序化模型
 * ------------------------------------------------------------------
 * 伏尔塔拉（雷鸟空艇）· 锈钳将军（甲壳铁堡）· 霜羽枭后（冰羽炮艇）· 暮光鲸母（星渊飞鲸）
 * 全部为原创程序化建模，无任何外部素材。
 * 约定（与 createBoss 一致）：武器朝 -Y（屏幕下方 = 玩家），机背/座舱朝 +Z（镜头），
 * 整体包围盒约 10（x）× 5（y），主体与螺旋桨在 z ≈ 0..3.5，根节点不做 180° 预旋转。
 * root.userData.refs 契约：muzzles / anim / turrets / core / coreGlow / coreShell(2)。
 */

import * as THREE from "three";
import {
  paint, metal, matte, glassMat, glowMat,
  sphere, smallSphere, lathe, extrude, polyShape, sidePlate, decal,
  bladeShape, makeProp, spinner, addWingLight, starShape
} from "./models.js";
import {
  glowTexture, stripeTexture, insigniaTexture, eyeTexture, propBlurTexture
} from "./textures.js";

const TAU = Math.PI * 2;

/* ================================================================ 图元小工具 */

/** 半透明能量面（太阳能膜 / 冰霜膜 / 星芒膜） */
function energyMat(color, opacity = 0.55, intensity = 1.7) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    transparent: true,
    opacity,
    roughness: 0.28,
    metalness: 0,
    depthWrite: false,
    side: THREE.DoubleSide
  });
}

/** 每个 BOSS 只共用一张 glowTexture() 光斑贴图 */
function halo(parent, size, color, pos = [0, 0, 0], opacity = 0.85) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  s.scale.set(size, size, 1);
  s.position.set(pos[0], pos[1], pos[2]);
  s.renderOrder = 8;
  parent.add(s);
  return s;
}

function torus(parent, r, tube, mat, pos, rot = [0, 0, 0], seg = 28) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, seg), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

/** 圆柱：默认轴为局部 Y */
function cyl(parent, rTop, rBottom, h, mat, pos, rot = [0, 0, 0], seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

function cone(parent, r, h, mat, pos, rot = [0, 0, 0], seg = 10) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

function box(parent, w, h, d, mat, pos, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

function capsule(parent, r, len, mat, pos, rot = [0, 0, 0]) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

/** 折线多边形板（面向镜头挤出） */
function plate(parent, points, depth, mat, pos, rot = [0, 0, 0], bevel = 0.03) {
  const m = new THREE.Mesh(extrude(polyShape(points), depth, bevel, 18), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

function disc(parent, r, mat, pos, rot = [0, 0, 0], seg = 26) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, seg), mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  parent.add(m);
  return m;
}

/** 镜像侧容器：几何一律按 +x 侧建模，此处用 scale.x = ±1 翻转（渲染器自动修正剔除面） */
function sideGroup(parent, sx, pos, rotZ = 0, k = 1) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.set(0, 0, rotZ);
  g.scale.set(sx * k, k, k);
  parent.add(g);
  return g;
}

/** 沿 X 排列的椭圆箍环（本地 x→世界 z，本地 y→世界 y） */
function ribRing(parent, x, cy, cz, ry, rz, mat, tube = 0.05) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(1, tube, 8, 30), mat);
  m.rotation.y = Math.PI / 2;
  m.scale.set(rz, ry, 1);
  m.position.set(x, cy, cz);
  parent.add(m);
  return m;
}

function rivetRun(parent, x1, y1, x2, y2, z, count, r, mat) {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0;
    smallSphere(parent, r, [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, z], mat);
  }
}

function rivetArc(parent, cx, cy, cz, rx, ry, count, r, mat, from = 0, to = TAU) {
  for (let i = 0; i < count; i++) {
    const a = from + (to - from) * (i / count);
    smallSphere(parent, r, [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cz], mat);
  }
}

/** 闪电折带（用于电弧 / 权杖） */
function boltShape(len, amp, seg = 9, w = 0.07) {
  const top = [];
  const bot = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const y = (i === 0 || i === seg) ? 0 : (i % 2 ? amp : -amp);
    const ww = w * (1 - 0.7 * t);
    top.push([t * len, y + ww]);
    bot.push([t * len, y - ww]);
  }
  const s = new THREE.Shape();
  s.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i < top.length; i++) s.lineTo(top[i][0], top[i][1]);
  for (let i = bot.length - 1; i >= 0; i--) s.lineTo(bot[i][0], bot[i][1]);
  s.closePath();
  return s;
}

/** 登记 bob 动画：必须先记录 rest，再入队 */
function bob(anim, node, speed, amp, axis = "y") {
  node.userData.rest = node.position.clone();
  anim.push({ node, type: "bob", speed, amp, axis });
  return node;
}

/**
 * 羽片扇：多层 bladeShape 羽毛，全部沿局部 +x 展开
 * 镜像侧请由父级 group 的 scale.x = -1 完成（three 会自动修正反面剔除）。
 * rows：层数，per：每层羽枝数
 */
function featherFan(parent, opts) {
  const {
    rows = 3, per = 5, len = 1.9, chord = 0.5, step = 0.36,
    rowDrop = 0.5, rowSplay = 0.22, baseAngle = -0.25,
    depth = 0.1, bevel = 0.028, mats, pos = [0, 0, 0], tilt = 0
  } = opts;
  const group = new THREE.Group();
  group.position.set(pos[0], pos[1], pos[2]);
  group.rotation.x = tilt;
  parent.add(group);
  for (let r = 0; r < rows; r++) {
    const mat = mats[r % mats.length];
    for (let i = 0; i < per; i++) {
      const l = len - r * 0.28 - i * 0.08;
      const f = new THREE.Mesh(extrude(bladeShape(l, chord - r * 0.07), depth, bevel, 12), mat);
      f.position.set(i * step + r * 0.06, -r * rowDrop + i * 0.07, r * 0.13);
      f.rotation.z = baseAngle + r * rowSplay + i * 0.02;
      group.add(f);
    }
  }
  return group;
}

/* ================================================================ BOSS 1
 * 伏尔塔RA / Voltara, the Thunder Roc
 * 电紫巨鸟空艇：双特斯拉塔 +  feathered 光伏翼 + 电弧环
 * ============================================================== */
export function createBossStorm() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const anim = [];
  const muzzles = [];
  const turrets = [];
  const props = [];

  const plum = new THREE.MeshStandardMaterial({
    map: stripeTexture("#6b4fd0", "#b9a6f5", "#e0b559", 21),
    color: 0xffffff, roughness: 0.52, metalness: 0.09, envMapIntensity: 0.6
  });
  const violet = paint(0x6b4fd0);
  const violetDeep = paint(0x3c2a8a);
  const indigo = matte(0x241d58);
  const cream = paint(0xf3ecff);
  const brass = metal(0xe0b559);
  const steel = metal(0x7f88ae);
  const cyan = glowMat(0x6ff0ff, 3.4);
  const cyanSoft = glowMat(0xa8e9ff, 1.9);
  const solar = energyMat(0x4fe0ff, 0.46, 1.5);
  const fanGlow = energyMat(0x8fe8ff, 0.8, 2.2);
  const eyeTex = eyeTexture("#66e6ff", true);

  /* ---- 鸟形船体 ---- */
  const hull = sphere(model, 1, [0, 0.05, 1.1], plum, [3.0, 1.3, 1.15]);
  const belly = sphere(model, 1, [0, -0.5, 1.3], violetDeep, [2.25, 0.75, 0.92]);
  const chest = sphere(model, 1, [0, -0.05, 2.02], cream, [1.3, 0.92, 0.46]);
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.05;
    const rr = Math.sqrt(Math.max(0.1, 1 - (x / 3.05) ** 2));
    ribRing(model, x, 0.05, 1.1, 1.3 * rr, 1.16 * rr, brass, 0.05);
    if (i !== 0) ribRing(model, x + 0.16, 0.05, 1.1, 1.24 * rr, 1.1 * rr, indigo, 0.02);
  }
  // 机背散热鳍
  for (let i = -2; i <= 2; i++) {
    box(model, 0.16, 0.1, 0.9, steel, [i * 0.62, 1.18 - Math.abs(i) * 0.16, 0.75]);
  }

  /* ---- 颈与巨喙（面向镜头） ---- */
  const neck = cyl(model, 0.55, 0.85, 0.95, violet, [0, 0.1, 2.25], [Math.PI / 2, 0, 0], 18);
  const ruff = torus(model, 0.72, 0.12, brass, [0, 0.1, 2.1], [Math.PI / 2, 0, 0], 26);
  const head = sphere(model, 0.78, [0, 0.12, 2.75], violet, [1.0, 0.95, 0.98]);
  const brow = sphere(model, 0.55, [0, 0.44, 2.9], violetDeep, [1.45, 0.4, 0.72]);
  const beak = plate(model, [[-0.34, 0.06], [0.34, 0.06], [0.26, -0.52], [0, -0.98], [-0.26, -0.52]],
    0.36, metal(0xf6cf6b), [0, -0.2, 3.1]);
  const beakTip = cone(model, 0.1, 0.34, paint(0xfff0c2), [0, -1.16, 3.12], [Math.PI, 0, 0], 8);
  box(model, 0.5, 0.06, 0.3, violetDeep, [0, -0.32, 3.24]);
  for (const sx of [-1, 1]) {
    sphere(model, 0.2, [sx * 0.4, 0.24, 3.0], cream, [1, 1, 0.6]);
    decal(model, eyeTex, 0.34, 0.34, [sx * 0.4, 0.25, 3.16]);
    smallSphere(model, 0.05, [sx * 0.4, 0.24, 3.2], cyan);
    // 耳羽簇
    cone(model, 0.13, 0.34, violetDeep, [sx * 0.66, 0.52, 2.6], [0, 0, sx * -0.5], 4);
  }
  // 头冠（可摆动）
  const crest = new THREE.Group();
  crest.position.set(0, 0.62, 2.55);
  model.add(crest);
  for (let i = 0; i < 3; i++) {
    const geo = extrude(bladeShape(0.62 + i * 0.18, 0.24), 0.07, 0.02, 10);
    geo.rotateZ(Math.PI / 2 - (i - 1) * 0.38);
    const feather = new THREE.Mesh(geo, i === 1 ? cyanSoft : violet);
    feather.position.set(-(i - 1) * 0.16, 0.1, -i * 0.12);
    crest.add(feather);
  }
  anim.push({ node: crest, type: "sway", speed: 1.5, amp: 0.09 });

  /* ---- 双特斯拉塔 ---- */
  const coilOrbs = [];
  for (const sx of [-1, 1]) {
    const tower = new THREE.Group();
    tower.position.set(sx * 1.85, 0.66, 1.12);
    model.add(tower);
    cyl(tower, 0.52, 0.62, 0.26, brass, [0, 0.13, 0], [0, 0, 0], 18);
    rivetArc(tower, 0, 0.13, 0, 0.55, 0.55, 14, 0.045, steel);
    const column = lathe([
      [0, 0.2], [0.3, 0.24], [0.26, 0.62], [0.2, 1.02], [0.26, 1.24], [0.16, 1.36], [0, 1.4]
    ], indigo, 22);
    tower.add(column);
    for (let i = 0; i < 5; i++) {
      const y = 0.36 + i * 0.17;
      torus(tower, 0.3 - i * 0.012, 0.035, brass, [0, y, 0], [Math.PI / 2, 0, 0], 22);
      const wind = torus(tower, 0.26 - i * 0.012, 0.022, sx > 0 ? cyan : cyanSoft,
        [0, y + 0.08, 0], [Math.PI / 2, 0, 0], 22);
      anim.push({ node: wind, type: "pulse", speed: 5 + i * 0.9, min: 0.92, max: 1.14 });
    }
    const toroid = torus(tower, 0.6, 0.16, steel, [0, 1.46, 0], [Math.PI / 2, 0, 0], 30);
    toroid.scale.set(1, 1, 1.1);
    const orb = sphere(tower, 0.21, [0, 1.68, 0], cyan, [1, 1.15, 1]);
    coilOrbs.push(orb);
    const glow = halo(tower, 1.1, 0x8fe8ff, [0, 1.66, 0.1], 0.7);
    anim.push({ node: glow, type: "pulse", speed: 8.5, min: 0.8, max: 1.3 });
    anim.push({ node: orb, type: "pulse", speed: 8.5, min: 0.85, max: 1.2 });
    // 塔尖放电细弧
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(extrude(boltShape(0.55, 0.1, 7, 0.035), 0.03, 0.008, 6), solar);
      arc.position.set(sx * 0.35, 1.5, 0.15);
      arc.rotation.z = -0.5 + i * 0.5;
      tower.add(arc);
      anim.push({ node: arc, type: "pulse", speed: 11 + i * 3, min: 0.7, max: 1.35 });
    }
    addWingLight(tower, sx * 0.55, 1.1, 0.25, 0xa8e9ff);
  }

  /* ---- 线圈之间的噼啪电弧环 ---- */
  for (let i = 0; i < 3; i++) {
    const ring = torus(model, 1, 0.028, i % 2 ? solar : cyan, [0, 1.62, 1.12], [0, 0, 0], 40);
    ring.scale.set(1.75 - i * 0.16, 0.36 + i * 0.07, 1);
    anim.push({ node: ring, type: "spin", speed: (i % 2 ? -1 : 1) * (0.5 + i * 0.25), axis: "z" });
  }
  for (let i = 0; i < 3; i++) {
    const bolt = new THREE.Mesh(
      extrude(boltShape(3.3 - i * 0.35, 0.16 + i * 0.05, 9, 0.055), 0.045, 0.012, 6), solar);
    bolt.position.set(-1.6 + i * 0.1, 1.92 - i * 0.28, 1.05 - i * 0.2);
    bolt.rotation.z = i % 2 ? 0.08 : -0.06;
    model.add(bolt);
    anim.push({ node: bolt, type: "pulse", speed: 9 + i * 4, min: 0.75, max: 1.25 });
  }

  /* ---- 光伏羽翼 ×2 ---- */
  const buildWing = (sx) => {
    // 按右翼建模，左翼靠 scale.x 镜像
    const orient = sideGroup(model, sx, [1.95 * sx, 0.22, 0.9], 0.12);
    const wing = new THREE.Group();
    orient.add(wing);
    anim.push({ node: wing, type: "sway", speed: 0.95, amp: 0.075 });

    // 太阳能膜（翼内发光板）
    const mem = new THREE.Shape();
    mem.moveTo(0.2, -0.3);
    mem.bezierCurveTo(1.4, -0.62, 2.35, -0.4, 2.86, 0.02);
    mem.bezierCurveTo(2.3, 0.42, 1.2, 0.5, 0.2, 0.42);
    mem.closePath();
    const membrane = new THREE.Mesh(extrude(mem, 0.05, 0.015), solar);
    membrane.position.set(0, 0.1, -0.06);
    wing.add(membrane);

    // 三层羽片
    featherFan(wing, {
      rows: 3, per: 5, len: 1.78, chord: 0.55, step: 0.33, rowDrop: 0.42,
      rowSplay: 0.2, baseAngle: -0.2, mats: [violet, violetDeep, cream]
    });
    // 黄铜桁条与铆钉
    capsule(wing, 0.09, 2.4, brass, [1.4, 0.16, 0.16], [0, 0, 0.1]);
    rivetRun(wing, 0.4, 0.24, 2.7, 0.02, 0.26, 11, 0.04, steel);
    // 翼根护甲
    sphere(wing, 0.42, [0.2, 0.0, 0.22], violetDeep, [1, 1.1, 0.7]);
    torus(wing, 0.34, 0.05, brass, [0.2, 0.0, 0.24], [0, 0, Math.PI / 2]);
    // 星徽贴花
    decal(wing, insigniaTexture(), 0.8, 0.8, [1.4, -0.05, 0.3]);
    addWingLight(wing, 2.95, 0.05, 0.2, sx > 0 ? 0x9ffcff : 0xd6b3ff);

    // 翼尖涵道桨（轴沿翼展）
    const fanMount = new THREE.Group();
    fanMount.position.set(2.42, -0.12, 0.55);
    fanMount.rotation.z = Math.PI / 2;
    wing.add(fanMount);
    cyl(fanMount, 0.2, 0.2, 0.5, steel, [0, -0.25, 0], [0, 0, 0], 12);
    torus(fanMount, 0.68, 0.09, brass, [0, 0.02, 0], [Math.PI / 2, 0, 0], 26);
    const p = makeProp(fanMount, { y: 0.04, z: 0, radius: 0.64, blades: 3, material: violetDeep, blur: true });
    props.push(p.group);
    anim.push({ node: p.group, type: "prop", speed: 8.5, axis: "y" });
    spinner(fanMount, 0.16, brass, 0.9);
    return wing;
  };
  buildWing(1);
  buildWing(-1);

  /* ---- 尾部羽扇 + 侧舱 ---- */
  const tail = new THREE.Group();
  tail.position.set(0, 0.9, -0.15);
  model.add(tail);
  for (let i = 0; i < 5; i++) {
    const geo = extrude(bladeShape(1.35, 0.4), 0.07, 0.02, 10);
    const f = new THREE.Mesh(geo, i % 2 ? violetDeep : cream);
    f.rotation.z = 1.15 + (i - 2) * 0.28;
    f.position.set((i - 2) * 0.3, 0.2, -0.1 * Math.abs(i - 2));
    tail.add(f);
  }
  torus(tail, 0.34, 0.06, brass, [0, 0.1, 0], [0, 0, 0], 20);
  anim.push({ node: tail, type: "sway", speed: 1.2, amp: 0.06 });

  for (const sx of [-1, 1]) {
    const nac = capsule(model, 0.4, 1.25, brass, [sx * 3.2, 0.06, 0.45], [0, 0, Math.PI / 2]);
    nac.scale.set(1, 1, 0.9);
    ribRing(model, sx * 3.8, 0.06, 0.45, 0.44, 0.44, indigo, 0.05);
    disc(model, 0.36, fanGlow, [sx * 3.86, 0.06, 0.45], [0, sx * Math.PI / 2, 0], 20);
    halo(model, 0.9, 0x8fe8ff, [sx * 3.95, 0.06, 0.45], 0.5);
    for (let i = 0; i < 3; i++) {
      box(model, 0.08, 0.34, 0.05, steel, [sx * (3.0 + i * 0.28), 0.5, 0.45]);
    }
  }

  /* ---- 利爪挂架 ---- */
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      cone(model, 0.09, 0.62, brass, [sx * (0.85 + i * 0.24), -1.35, 1.15 + i * 0.2],
        [0.25 * i, 0, sx * (0.2 + i * 0.12)], 8);
    }
  }

  /* ---- 腹部炮塔 ×3（身下朝 -Y） ---- */
  const gunPos = [[-2.0, -1.05, 1.4], [2.0, -1.05, 1.4], [0, -1.32, 1.95]];
  for (const p of gunPos) {
    const g = new THREE.Group();
    g.position.set(p[0], p[1], p[2]);
    model.add(g);
    sphere(g, 0.44, [0, 0, 0], violetDeep, [1, 0.9, 0.85]);
    torus(g, 0.4, 0.055, brass, [0, 0, 0], [Math.PI / 2, 0, 0], 22);
    for (const sx of [-1, 1]) {
      cyl(g, 0.06, 0.085, 0.9, steel, [sx * 0.16, -0.6, 0.06], [0, 0, 0], 10);
      const tip = torus(g, 0.075, 0.025, cyan, [sx * 0.16, -1.06, 0.06], [Math.PI / 2, 0, 0], 12);
      anim.push({ node: tip, type: "pulse", speed: 7, min: 0.85, max: 1.25 });
      muzzles.push(new THREE.Vector3(p[0] + sx * 0.16, p[1] - 1.12, p[2] + 0.06));
    }
    smallSphere(g, 0.07, [0, -0.25, 0.42], cyan);
    turrets.push(g);
  }

  /* ---- 风暴核心 ---- */
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, -0.52, 2.42);
  model.add(coreGroup);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.46, 26, 18), cyan);
  coreGroup.add(core);
  const coreShell = torus(coreGroup, 0.62, 0.055, brass, [0, 0, 0.02], [0, 0, 0], 30);
  const coreShell2 = torus(coreGroup, 0.54, 0.038, steel, [0, 0, 0.06], [0.5, 0.3, 0], 30);
  const coreGlow = halo(coreGroup, 3.0, 0x86eaff, [0, 0, 0.35], 0.85);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    const spark = halo(coreGroup, 0.7, 0xffffff, [Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.2], 0.5);
    anim.push({ node: spark, type: "pulse", speed: 6 + i, min: 0.4, max: 1.1 });
  }
  muzzles.push(new THREE.Vector3(0, -1.2, 3.0));
  muzzles.push(new THREE.Vector3(-1.85, -0.9, 1.6));
  muzzles.push(new THREE.Vector3(1.85, -0.9, 1.6));

  /* ---- 雷鸟飞行员 ---- */
  const pilot = new THREE.Group();
  pilot.position.set(0, 1.28, 1.55);
  model.add(pilot);
  const chick = paint(0x8f6fe0);
  sphere(pilot, 0.3, [0, 0, 0.06], chick, [1, 1.05, 0.95]);
  sphere(pilot, 0.17, [0, -0.2, 0.2], cream, [1, 0.9, 0.8]);
  cone(pilot, 0.06, 0.16, paint(0xf6cf6b), [0, -0.14, 0.35], [Math.PI / 2.1, 0, 0], 6);
  for (const sx of [-1, 1]) {
    smallSphere(pilot, 0.042, [sx * 0.11, 0.04, 0.31], paint(0x1b1d24));
    smallSphere(pilot, 0.015, [sx * 0.12, 0.055, 0.345], paint(0xffffff));
    const rim = torus(pilot, 0.075, 0.022, brass, [sx * 0.11, 0.04, 0.32], [Math.PI / 2.1, 0, 0], 16);
    rim.scale.set(1, 1.3, 1);
    disc(pilot, 0.06, glassMat(0x9ff4ff), [sx * 0.11, 0.045, 0.33], [0, 0, 0], 14);
    const tuft = cone(pilot, 0.07, 0.22, violetDeep, [sx * 0.2, 0.26, 0.02], [0, 0, sx * -0.45], 4);
    tuft.scale.set(1, 1, 0.6);
  }
  const cap = lathe([[0, 0], [0.36, 0.02], [0.4, 0.12], [0.32, 0.24], [0, 0.26]], indigo, 22);
  cap.position.set(0, 0.24, 0.04);
  pilot.add(cap);
  const badge = new THREE.Mesh(extrude(starShape(0.12, 0.05), 0.03, 0.01), cyanSoft);
  badge.position.set(0, 0.3, 0.3);
  pilot.add(badge);
  // 手中的闪电权杖
  const baton = new THREE.Mesh(extrude(boltShape(0.62, 0.12, 7, 0.05), 0.035, 0.01, 6), cyan);
  baton.position.set(0.24, -0.16, 0.26);
  baton.rotation.z = -0.6;
  pilot.add(baton);
  anim.push({ node: baton, type: "pulse", speed: 9, min: 0.85, max: 1.2 });

  const deckRing = torus(model, 0.95, 0.07, brass, [0, 1.12, 1.55], [Math.PI / 2, 0, 0], 30);
  deckRing.scale.set(1, 1, 1);
  const dome = sphere(model, 0.88, [0, 1.42, 1.55], glassMat(0xc9b8ff), [1.05, 0.95, 1.0]);
  dome.renderOrder = 5;
  rivetArc(model, 0, 1.14, 1.55, 0.95, 0.95, 16, 0.04, brass);
  bob(anim, pilot, 1.7, 0.045);

  root.userData.refs = {
    model, core, coreGlow, coreShell, coreShell2, turrets, props, anim, muzzles,
    coilOrbs, pilot, dome, crest, tail,
    materials: { glow: cyan }
  };
  return root;
}

/* ================================================================ BOSS 2
 * 锈钳将军 / General Rustclaw
 * 铆接铁壳蟹形堡垒：双关节巨螯 + 3 旋转炮舱 + 烟囱
 * ============================================================== */
export function createBossIron() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const anim = [];
  const muzzles = [];
  const turrets = [];
  const props = [];
  const claws = [];

  const rust = paint(0xb5502a, { roughness: 0.58 });
  const rustDark = paint(0x7a3419, { roughness: 0.66 });
  const iron = metal(0x4a5060, { roughness: 0.42, metalness: 0.6 });
  const ironDark = metal(0x2f3542, { roughness: 0.5, metalness: 0.55 });
  const brass = metal(0xd89a3f);
  const amber = glowMat(0xffa63d, 3.2);
  const amberSoft = glowMat(0xffd27a, 1.8);
  const soot = matte(0x4c4643, { roughness: 0.9 });
  const smokeA = new THREE.MeshStandardMaterial({
    color: 0x736a64, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.5
  });
  const smokeB = new THREE.MeshStandardMaterial({
    color: 0x8b827c, roughness: 0.95, metalness: 0, transparent: true, opacity: 0.3
  });
  const shellRust = new THREE.MeshStandardMaterial({
    map: stripeTexture("#b5502a", "#7a3419", "#d89a3f", 33),
    color: 0xffffff, roughness: 0.62, metalness: 0.25, envMapIntensity: 0.5
  });

  /* ---- 铆接六边形主甲壳 ---- */
  const shell = plate(model, [
    [3.7, 0], [1.95, 1.5], [-1.95, 1.5], [-3.7, 0], [-1.95, -1.5], [1.95, -1.5]
  ], 1.45, shellRust, [0, 0.1, 1.15], [0, 0, 0], 0.07);
  const inner = plate(model, [
    [2.7, 0], [1.4, 1.05], [-1.4, 1.05], [-2.7, 0], [-1.4, -1.05], [1.4, -1.05]
  ], 0.35, rustDark, [0, 0.1, 1.95], [0, 0, 0], 0.05);
  // 装甲缝与铆钉
  rivetRun(model, -3.55, 0.85, -1.9, 1.5, 1.9, 9, 0.05, brass);
  rivetRun(model, 1.9, 1.5, 3.55, 0.85, 1.9, 9, 0.05, brass);
  rivetRun(model, -3.55, -0.7, -1.9, -1.35, 1.9, 9, 0.05, brass);
  rivetRun(model, 1.9, -1.35, 3.55, -0.7, 1.9, 9, 0.05, brass);
  for (const sx of [-1, 1]) {
    rivetRun(model, sx * 1.95, 1.48, sx * 1.95, -1.48, 1.9, 10, 0.05, brass);
    box(model, 0.12, 2.7, 0.1, iron, [sx * 2.6, 0.1, 1.9]);
    plate(sideGroup(model, sx, [sx * 1.95, 0.35, 1.94]),
      [[0, 0.9], [0.62, 0.2], [0.55, -0.75], [0, -0.5]], 0.2, ironDark, [0, 0, 0]);
  }
  // 背脊装甲带
  for (let i = -2; i <= 2; i++) {
    box(model, 0.5, 0.28, 0.5, iron, [i * 0.85, 1.55 - Math.abs(i) * 0.12, 1.0]);
    smallSphere(model, 0.06, [i * 0.85, 1.7 - Math.abs(i) * 0.12, 1.0], brass);
  }
  // 舷侧刮痕
  for (let i = 0; i < 8; i++) {
    const x = -3.1 + i * 0.8;
    box(model, 0.5 + (i % 3) * 0.2, 0.04, 0.03, rustDark, [x, -0.6 + (i % 4) * 0.42, 1.92]);
  }

  /* ---- 中央炉舱穹顶 + 格栅 ---- */
  const furnace = sphere(model, 1.05, [0, -0.1, 1.0], shellRust, [1.5, 1.15, 1.0]);
  const grille = new THREE.Group();
  grille.position.set(0, -0.35, 1.9);
  model.add(grille);
  plate(grille, [[-1.15, 0.62], [1.15, 0.62], [1.0, -0.62], [-1.0, -0.62]], 0.14, ironDark, [0, 0, 0]);
  for (let i = 0; i < 7; i++) {
    box(grille, 0.1, 1.0, 0.12, iron, [-0.9 + i * 0.3, 0, 0.12]);
  }
  const grillGlow = disc(grille, 0.9, amberSoft, [0, 0, 0.07], [0, 0, 0], 22);
  grillGlow.scale.set(1.15, 0.55, 1);
  anim.push({ node: grillGlow, type: "pulse", speed: 3.2, min: 0.85, max: 1.15 });
  halo(grille, 2.2, 0xffa63d, [0, 0, 0.3], 0.45);

  /* ---- 双关节巨螯（各自独立 Group） ---- */
  const buildClaw = (sx) => {
    // 按右螯建模，左螯靠 scale.x 镜像（0.72 整体缩比，控制总宽）
    const mount = sideGroup(model, sx, [2.68 * sx, -0.15, 1.4], 0.18, 0.66);
    const claw = new THREE.Group();
    mount.add(claw);
    claws.push(claw);
    anim.push({ node: claw, type: "sway", speed: 1.15 + (sx > 0 ? 0.18 : 0), amp: 0.11 });

    // 肩节
    sphere(claw, 0.5, [0, 0, 0], ironDark, [1, 1, 0.9]);
    torus(claw, 0.44, 0.07, brass, [0, 0, 0], [Math.PI / 2, 0, 0], 22);
    rivetArc(claw, 0, 0, 0.4, 0.42, 0.42, 10, 0.045, brass);
    // 上臂
    capsule(claw, 0.28, 1.05, rust, [0.68, 0.16, 0.04], [0, 0, 0.32]);
    for (let i = 0; i < 3; i++) {
      ribRing(claw, 0.42 + i * 0.34, 0.16 + i * 0.05, 0.04, 0.3 - i * 0.02, 0.3 - i * 0.02, brass, 0.035);
    }
    // 腕关节
    sphere(claw, 0.34, [1.32, 0.32, 0.05], iron, [1, 1, 0.95]);
    torus(claw, 0.3, 0.055, brass, [1.32, 0.32, 0.05], [0, 0, Math.PI / 2], 20);
    // 掌节 + 上下螯指
    sphere(claw, 0.42, [1.8, 0.22, 0.06], rustDark, [1.1, 0.9, 0.9]);
    const upperGeo = extrude(polyShape([
      [0, 0.16], [0.7, 0.3], [1.35, 0.14], [1.5, -0.06], [0.75, -0.06], [0, -0.14]
    ]), 0.3, 0.04, 16);
    const upper = new THREE.Group();
    upper.position.set(2.0, 0.38, 0.08);
    claw.add(upper);
    upper.add(new THREE.Mesh(upperGeo, iron));
    // 下螯指：开合动画
    const lowerGeo = extrude(polyShape([
      [0, -0.16], [0.72, -0.34], [1.38, -0.14], [1.5, 0.06], [0.75, 0.06], [0, 0.14]
    ]), 0.3, 0.04, 16);
    const lower = new THREE.Group();
    lower.position.set(2.0, 0.05, 0.08);
    claw.add(lower);
    lower.add(new THREE.Mesh(lowerGeo, rust));
    anim.push({ node: lower, type: "sway", speed: 2.4, amp: 0.16 });
    for (let i = 0; i < 4; i++) {
      cone(upper, 0.055, 0.18, ironDark, [0.5 + i * 0.28, 0.02, 0.18],
        [Math.PI / 2, 0, 0.4 + i * 0.2], 6);
      cone(lower, 0.055, 0.18, ironDark, [0.5 + i * 0.28, -0.02, 0.18],
        [-Math.PI / 2, 0, -(0.4 + i * 0.2)], 6);
    }
    box(claw, 0.7, 0.05, 0.16, amber, [2.6, 0.21, 0.1]);
    halo(claw, 1.0, 0xffa63d, [2.6, 0.21, 0.2], 0.5);
    // 螯内小灯
    addWingLight(claw, 1.8, 0.62, 0.2, 0xffd27a);
    muzzles.push(new THREE.Vector3(sx * 4.9, -0.55, 1.5));
    return claw;
  };
  buildClaw(1);
  buildClaw(-1);

  /* ---- 蟹足 ×6 ---- */
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.position.set(sx * (1.4 + i * 0.95), -1.05, 0.85 - i * 0.1);
      model.add(g);
      capsule(g, 0.12, 0.55, iron, [sx * 0.22, -0.2, 0], [0, 0, sx * 0.9]);
      sphere(g, 0.14, [sx * 0.5, -0.38, 0], brass);
      capsule(g, 0.09, 0.5, ironDark, [sx * 0.65, -0.72, 0], [0, 0, sx * -0.32]);
      cone(g, 0.09, 0.3, brass, [sx * 0.78, -1.0, 0], [0, 0, sx * -0.16], 8);
      anim.push({ node: g, type: "sway", speed: 1.6 + i * 0.35, amp: 0.055 });
    }
  }

  /* ---- 烟囱 ×2 + 浓烟 ---- */
  for (const sx of [-1, 1]) {
    const stack = new THREE.Group();
    stack.position.set(sx * 1.15, 1.12, 0.9);
    model.add(stack);
    cyl(stack, 0.24, 0.3, 0.85, iron, [0, 0.42, 0], [0, 0, sx * 0.1], 14);
    torus(stack, 0.28, 0.055, brass, [0, 0.84, sx * 0.1], [Math.PI / 2, 0, 0], 20);
    cyl(stack, 0.3, 0.26, 0.16, rustDark, [0, 0.94, sx * 0.1], [0, 0, sx * 0.1], 14);
    for (let i = 0; i < 3; i++) {
      torus(stack, 0.26, 0.03, rust, [0, 0.2 + i * 0.18, -sx * 0.02 * i], [Math.PI / 2, 0, 0], 18);
    }
    for (let i = 0; i < 4; i++) {
      const puff = sphere(stack, 0.14 + i * 0.05, [0.05 * i * sx, 1.0 + i * 0.23, 0.02],
        i < 2 ? smokeA : smokeB, [1, 0.85, 1]);
      bob(anim, puff, 0.9 + i * 0.28, 0.1 + i * 0.04);
      anim.push({ node: puff, type: "pulse", speed: 0.7 + i * 0.2, min: 0.9, max: 1.2 });
    }
    // 火星
    const ember = halo(stack, 0.7, 0xffa63d, [0, 1.04, 0.15], 0.6);
    anim.push({ node: ember, type: "pulse", speed: 5.5, min: 0.6, max: 1.2 });
  }

  /* ---- 3 座旋转炮舱（rest：炮管朝 -Y） ---- */
  const podPos = [[-2.15, -0.95, 1.85], [2.15, -0.95, 1.85], [0, -1.3, 1.62]];
  for (let k = 0; k < podPos.length; k++) {
    const p = podPos[k];
    const g = new THREE.Group();
    g.position.set(p[0], p[1], p[2]);
    model.add(g);
    const yoke = torus(g, 0.5, 0.07, brass, [0, 0.24, 0], [0, 0, Math.PI / 2], 22);
    yoke.scale.set(1, 1, 0.7);
    sphere(g, 0.42, [0, 0, 0], iron, [1.05, 0.85, 0.9]);
    box(g, 0.72, 0.16, 0.5, rustDark, [0, 0.3, 0]);
    rivetArc(g, 0, 0, 0.36, 0.4, 0.4, 12, 0.04, brass);
    const n = k === 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const ox = (i - (n - 1) / 2) * 0.2;
      cyl(g, 0.065, 0.09, 0.95, ironDark, [ox, -0.62, 0.02], [0, 0, 0], 10);
      torus(g, 0.09, 0.028, brass, [ox, -1.06, 0.02], [Math.PI / 2, 0, 0], 14);
      smallSphere(g, 0.055, [ox, -1.14, 0.02], amber);
      muzzles.push(new THREE.Vector3(p[0] + ox, p[1] - 1.2, p[2] + 0.02));
    }
    const sight = smallSphere(g, 0.08, [0, 0.12, 0.44], amberSoft);
    anim.push({ node: sight, type: "pulse", speed: 4 + k, min: 0.8, max: 1.25 });
    turrets.push(g);
  }

  /* ---- 舷外蒸汽桨（两侧各一，轴沿 X） ---- */
  for (const sx of [-1, 1]) {
    const mount = new THREE.Group();
    mount.position.set(sx * 4.05, -0.85, 0.6);
    mount.rotation.z = Math.PI / 2;
    model.add(mount);
    cyl(mount, 0.16, 0.16, 0.55, iron, [0, -0.3, 0], [0, 0, 0], 12);
    torus(mount, 0.62, 0.075, brass, [0, 0.02, 0], [Math.PI / 2, 0, 0], 24);
    const blur = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.24),
      new THREE.MeshBasicMaterial({
        map: propBlurTexture(), transparent: true, opacity: 0.22, color: 0xd8c3a8,
        depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
      }));
    blur.rotation.x = Math.PI / 2;
    blur.position.y = 0.04;
    mount.add(blur);
    const p = makeProp(mount, { y: 0.05, z: 0, radius: 0.56, blades: 4, material: ironDark, blur: false });
    props.push(p.group);
    anim.push({ node: p.group, type: "prop", speed: 6.5, axis: "y" });
    spinner(mount, 0.18, brass, 0.8);
    box(model, 0.1, 0.5, 0.1, iron, [sx * 3.9, -0.62, 0.6]);
  }

  /* ---- 弱点：炉心 ---- */
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.55, 2.25);
  model.add(coreGroup);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.44, 24, 18), amber);
  coreGroup.add(core);
  const coreShell = torus(coreGroup, 0.6, 0.06, brass, [0, 0, 0], [0, 0, 0], 28);
  const coreShell2 = torus(coreGroup, 0.52, 0.04, iron, [0, 0, 0.04], [0.4, -0.35, 0], 26);
  const coreGlow = halo(coreGroup, 2.8, 0xffa63d, [0, 0, 0.3], 0.9);
  cageArc(coreGroup, brass);

  /* ---- 锈钳将军（甲壳上将） ---- */
  const bridge = torus(model, 1.0, 0.09, brass, [0, 1.15, 1.45], [Math.PI / 2, 0, 0], 30);
  const dome = sphere(model, 0.9, [0, 1.5, 1.45], glassMat(0xffd6a0), [1.08, 0.92, 0.98]);
  dome.renderOrder = 5;
  rivetArc(model, 0, 1.18, 1.45, 1.0, 1.0, 18, 0.045, brass);

  const admiral = new THREE.Group();
  admiral.position.set(0, 1.42, 1.5);
  model.add(admiral);
  const shellOrange = paint(0xe2622f);
  const shellPale = paint(0xffc79c);
  sphere(admiral, 0.34, [0, 0, 0.05], shellOrange, [1.15, 0.95, 0.85]);
  sphere(admiral, 0.2, [0, -0.2, 0.22], shellPale, [1.15, 0.7, 0.7]);
  const eyeTex = eyeTexture("#f4a72a", true);
  for (const sx of [-1, 1]) {
    // 眼柄
    cyl(admiral, 0.045, 0.05, 0.18, shellOrange, [sx * 0.13, 0.16, 0.24], [0.3, 0, sx * -0.2], 8);
    sphere(admiral, 0.1, [sx * 0.15, 0.28, 0.28], paint(0xfff4de), [1, 1, 0.7]);
    decal(admiral, eyeTex, 0.18, 0.18, [sx * 0.15, 0.28, 0.36]);
    // 触须
    const whisker = capsule(admiral, 0.022, 0.4, shellPale, [sx * 0.28, -0.14, 0.28], [0, 0, sx * 1.1]);
    whisker.scale.set(1, 1, 0.7);
    // 小钳手
    sphere(admiral, 0.09, [sx * 0.36, -0.1, 0.12], shellOrange, [1.2, 0.9, 0.9]);
  }
  // 上将帽
  const hat = lathe([[0, 0], [0.42, 0.03], [0.46, 0.14], [0.34, 0.26], [0, 0.3]], ironDark, 24);
  hat.position.set(0, 0.32, 0.04);
  admiral.add(hat);
  torus(admiral, 0.4, 0.05, brass, [0, 0.34, 0.04], [Math.PI / 2, 0, 0], 24);
  const visor = disc(admiral, 0.3, metal(0x2b3040), [0, 0.3, 0.36], [-0.5, 0, 0], 18);
  visor.scale.set(1.25, 0.5, 1);
  const medal = new THREE.Mesh(extrude(starShape(0.14, 0.06), 0.04, 0.012), amberSoft);
  medal.position.set(0, 0.42, 0.2);
  admiral.add(medal);
  // 领口白须
  for (let i = 0; i < 5; i++) {
    cone(admiral, 0.05, 0.2, paint(0xf6f0e2), [-0.2 + i * 0.1, -0.36, 0.22], [0.3, 0, 0], 5);
  }
  bob(anim, admiral, 1.35, 0.04);

  muzzles.push(new THREE.Vector3(0, -1.0, 2.3));

  root.userData.refs = {
    model, core, coreGlow, coreShell, coreShell2, turrets, props, anim, muzzles,
    claws, admiral, dome, bridge, shell,
    materials: { glow: amber }
  };
  return root;
}

/** 炉心外的黄铜笼架 */
function cageArc(parent, mat) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    const bar = torus(parent, 0.58, 0.03, mat, [0, 0, 0], [0, 0, 0], 24);
    bar.rotation.set(Math.PI / 2, a, 0);
    bar.scale.set(1, 1, 0.8);
  }
}

/* ================================================================ BOSS 3
 * 霜羽枭后 / Frostfeather Queen
 * 雪鸮炮艇：冰晶笋 + 霜玻璃王冠穹顶 + 6 门朝下霜炮
 * ============================================================== */
export function createBossFrost() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const anim = [];
  const muzzles = [];
  const turrets = [];
  const props = [];

  const snow = paint(0xf2f8ff, { roughness: 0.44 });
  const snowDeep = paint(0x7fb0d0);
  const iceBlue = paint(0x2f7fb5);
  const silver = metal(0xd6e6f2, { roughness: 0.2, metalness: 0.8 });
  const steelCold = metal(0x4c6377);
  const aurora = glowMat(0x5fd8ff, 3.6);
  const auroraSoft = glowMat(0xd2f4ff, 1.6);
  const frostMat = energyMat(0x7fdcff, 0.55, 1.2);
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xa8e2ff, roughness: 0.12, metalness: 0, transmission: 0,
    transparent: true, opacity: 0.72, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false
  });
  const snowSkin = new THREE.MeshStandardMaterial({
    map: stripeTexture("#f4fbff", "#a9cfe6", "#3d7ca8", 44),
    color: 0xffffff, roughness: 0.5, metalness: 0.06, envMapIntensity: 0.7
  });

  /* ---- 雪鸮躯干 ---- */
  const hull = sphere(model, 1, [0, 0.05, 1.15], snowSkin, [2.35, 1.32, 1.2]);
  const breast = sphere(model, 1, [0, -0.3, 1.9], snow, [1.55, 0.9, 0.5]);
  for (let i = 0; i < 4; i++) {
    ribRing(model, (i - 1.5) * 0.9, 0.05, 1.15, 1.3 * Math.sqrt(Math.max(0.15, 1 - ((i - 1.5) * 0.9 / 2.4) ** 2)),
      1.2 * Math.sqrt(Math.max(0.15, 1 - ((i - 1.5) * 0.9 / 2.4) ** 2)), silver, 0.04);
  }
  // 胸腹羽毛纹
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 6; i++) {
      const geo = extrude(polyShape([[-0.22, 0], [0.22, 0], [0, -0.34]]), 0.05, 0.015, 8);
      const sc = new THREE.Mesh(geo, r === 1 ? iceBlue : snowDeep);
      sc.position.set(-1.1 + i * 0.44 + r * 0.2, 0.15 - r * 0.42, 2.28 - r * 0.12);
      model.add(sc);
    }
  }

  /* ---- 正面脸盘 ---- */
  const face = sphere(model, 1.1, [0, 0.42, 2.1], snow, [1.42, 1.15, 0.4]);
  torus(model, 1.15, 0.09, silver, [0, 0.42, 2.25], [0, 0, 0], 34).scale.set(1.35, 1.05, 1);
  // 脸盘羽环
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const tuft = cone(model, 0.11, 0.3, i % 2 ? snowDeep : snow,
      [Math.cos(a) * 1.42, 0.42 + Math.sin(a) * 1.12, 2.12], [0, 0, a - Math.PI / 2], 6);
    tuft.scale.set(1, 1, 0.6);
  }
  const eyeTex = eyeTexture("#2ec4ff", false);
  for (const sx of [-1, 1]) {
    sphere(model, 0.42, [sx * 0.6, 0.52, 2.42], paint(0xfffcee), [1, 1, 0.5]);
    torus(model, 0.44, 0.06, silver, [sx * 0.6, 0.52, 2.44], [0, 0, 0], 26);
    decal(model, eyeTex, 0.76, 0.76, [sx * 0.6, 0.52, 2.62]);
    smallSphere(model, 0.06, [sx * 0.6, 0.52, 2.7], aurora);
    // 耳羽簇
    cone(model, 0.16, 0.46, snowDeep, [sx * 1.1, 1.32, 2.0], [0, 0, sx * -0.42], 5);
  }
  const beak = cone(model, 0.13, 0.4, paint(0xfbd98a), [0, 0.05, 2.62], [Math.PI / 2.4, 0, 0], 6);
  box(model, 0.34, 0.06, 0.22, iceBlue, [0, -0.12, 2.5]);

  /* ---- 宽翼（层叠扇形 + 冰凌） ---- */
  const buildWing = (sx) => {
    // 按右翼建模，左翼靠 scale.x 镜像
    const orient = sideGroup(model, sx, [1.9 * sx, 0.3, 0.85], -0.09);
    const wing = new THREE.Group();
    orient.add(wing);
    anim.push({ node: wing, type: "sway", speed: 0.8, amp: 0.085 });

    // 三层扇形羽毛板
    const rows = [
      { len: 3.0, drop: 0.0, mat: snow },
      { len: 2.6, drop: -0.46, mat: snowDeep },
      { len: 2.2, drop: -0.88, mat: iceBlue }
    ];
    for (let r = 0; r < rows.length; r++) {
      const sc = new THREE.Shape();
      const L = rows[r].len;
      sc.moveTo(0.2, 0.44);
      sc.bezierCurveTo(L * 0.5, 0.66, L * 0.86, 0.34, L, -0.06);
      sc.bezierCurveTo(L * 0.9, -0.5, L * 0.5, -0.68, 0.2, -0.5);
      sc.bezierCurveTo(0.02, -0.2, 0.02, 0.2, 0.2, 0.44);
      sc.closePath();
      const panel = new THREE.Mesh(extrude(sc, 0.13 - r * 0.02, 0.035, 20), rows[r].mat);
      panel.position.set(0, rows[r].drop, -r * 0.14);
      wing.add(panel);
      // 银翼桁
      capsule(wing, 0.06, L * 0.8, silver, [L * 0.46, rows[r].drop - 0.06, 0.1 - r * 0.14],
        [0, 0, 0.04]);
    }
    // 翼上霜膜
    const film = new THREE.Shape();
    film.moveTo(0.3, 0.24);
    film.bezierCurveTo(1.5, 0.4, 2.3, 0.1, 2.6, -0.2);
    film.bezierCurveTo(1.9, -0.44, 0.9, -0.34, 0.3, -0.2);
    film.closePath();
    wing.add(new THREE.Mesh(extrude(film, 0.04, 0.012, 16), frostMat));

    // 翼缘冰晶笋（朝下）
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const x = 0.55 + t * 2.4;
      const y = -1.05 - t * 0.2 + Math.sin(t * Math.PI) * 0.35;
      const h = 0.42 + Math.sin(t * Math.PI * 1.3) * 0.5;
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.15 + h * 0.1, 0), iceMat);
      spike.scale.set(0.55, 1.6 + h, 0.55);
      spike.position.set(x, y - h * 0.5, 0.4);
      wing.add(spike);
      anim.push({ node: spike, type: "pulse", speed: 2.2 + i * 0.4, min: 0.92, max: 1.08 });
      smallSphere(wing, 0.05, [x, y - h, 0.4], aurora);
      // 冰凌后沿还有一排小晶
      if (i < 6) {
        const tiny = cone(wing, 0.07, 0.26, iceMat, [0.75 + t * 2.4, y + 0.42, 0.15],
          [Math.PI, 0, 0], 6);
        tiny.scale.set(1, 1, 0.8);
      }
    }
    // 翼尖冰蓝灯 + 徽章
    addWingLight(wing, 2.9, -0.2, 0.3, 0x8fe6ff);
    decal(wing, insigniaTexture(), 0.72, 0.72, [1.35, 0.1, 0.16], Math.PI / 4);
    return wing;
  };
  const wingR = buildWing(1);
  const wingL = buildWing(-1);

  /* ---- 6 门朝下霜炮（挂在未镜像的 model 上，便于引擎瞄准） ---- */
  const cannonPos = [
    [2.9, -1.35, 0.95], [-2.9, -1.35, 0.95],
    [1.5, -1.45, 1.7], [-1.5, -1.45, 1.7],
    [0.68, -1.5, 2.15], [-0.68, -1.5, 2.15]
  ];
  for (let k = 0; k < cannonPos.length; k++) {
    const p = cannonPos[k];
    const g = new THREE.Group();
    g.position.set(p[0], p[1], p[2]);
    model.add(g);
    sphere(g, 0.3, [0, 0.18, 0], snowDeep, [1.1, 0.8, 1]);
    torus(g, 0.3, 0.05, silver, [0, 0.02, 0], [Math.PI / 2, 0, 0], 20);
    cyl(g, 0.13, 0.19, 0.72, steelCold, [0, -0.4, 0], [0, 0, 0], 12);
    for (let i = 0; i < 3; i++) {
      torus(g, 0.17 - i * 0.01, 0.03, iceMat, [0, -0.24 - i * 0.2, 0], [Math.PI / 2, 0, 0], 16);
    }
    const muzzle = torus(g, 0.14, 0.045, aurora, [0, -0.78, 0], [Math.PI / 2, 0, 0], 18);
    anim.push({ node: muzzle, type: "pulse", speed: 4 + k * 0.6, min: 0.85, max: 1.2 });
    disc(g, 0.12, frostMat, [0, -0.82, 0], [Math.PI / 2, 0, 0], 16);
    // 结晶弹鼓
    const drum = new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), iceBlue);
    drum.position.set(0, 0.1, 0.28);
    g.add(drum);
    turrets.push(g);
    muzzles.push(new THREE.Vector3(p[0], p[1] - 0.86, p[2]));
  }

  /* ---- 霜玻璃王冠穹顶 ---- */
  const crown = new THREE.Group();
  crown.position.set(0, 1.35, 1.6);
  model.add(crown);
  const domeGeo = new THREE.SphereGeometry(0.95, 28, 18, 0, TAU, 0, Math.PI * 0.56);
  const dome = new THREE.Mesh(domeGeo, new THREE.MeshPhysicalMaterial({
    color: 0xe6f7ff, transparent: true, opacity: 0.4, roughness: 0.22, metalness: 0.05,
    clearcoat: 1, clearcoatRoughness: 0.2, side: THREE.DoubleSide, depthWrite: false
  }));
  dome.renderOrder = 5;
  crown.add(dome);
  torus(crown, 0.95, 0.09, silver, [0, 0.02, 0], [Math.PI / 2, 0, 0], 34);
  rivetArc(crown, 0, 0.04, 0, 0.96, 0.96, 20, 0.04, auroraSoft);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const spike = cone(crown, 0.12, 0.6, silver, [Math.cos(a) * 0.86, 0.36 + (i % 2) * 0.14, Math.sin(a) * 0.86],
      [Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28], 6);
    spike.scale.set(1, 1, 1);
    smallSphere(crown, 0.07, [Math.cos(a) * 0.98, 0.66 + (i % 2) * 0.14, Math.sin(a) * 0.98], aurora);
  }
  const crownGem = sphere(crown, 0.17, [0, 0.9, 0], aurora, [1, 1.2, 1]);
  halo(crown, 1.4, 0x8fe6ff, [0, 0.9, 0.1], 0.7);
  anim.push({ node: crownGem, type: "pulse", speed: 3.4, min: 0.85, max: 1.2 });
  // 冠内旋转雪flake
  const flake = new THREE.Group();
  flake.position.set(0, 0.34, 0);
  crown.add(flake);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(extrude(starShape(0.5, 0.16), 0.04, 0.012, 5), auroraSoft);
    arm.rotation.z = (i / 3) * Math.PI;
    flake.add(arm);
  }
  anim.push({ node: flake, type: "spin", speed: 0.9, axis: "z" });
  anim.push({ node: crown, type: "sway", speed: 0.7, amp: 0.03 });

  /* ---- 枭后（驾驶员） ---- */
  const queen = new THREE.Group();
  queen.position.set(0, 0.34, 0.1);
  crown.add(queen);
  const feather = paint(0xfbf5ff);
  const featherShade = paint(0xd9cbe8);
  sphere(queen, 0.34, [0, 0.06, 0.06], feather, [1.05, 1.0, 0.92]);
  sphere(queen, 0.2, [0, -0.12, 0.26], featherShade, [1.2, 0.8, 0.7]);
  const qEye = eyeTexture("#bfe9ff", false);
  for (const sx of [-1, 1]) {
    sphere(queen, 0.14, [sx * 0.15, 0.12, 0.24], paint(0xfffdf2), [1, 1, 0.55]);
    decal(queen, qEye, 0.24, 0.24, [sx * 0.15, 0.12, 0.34]);
    cone(queen, 0.055, 0.2, featherShade, [sx * 0.2, 0.36, 0.02], [0, 0, sx * -0.3], 4);
    // 冰霜珠宝项链
    smallSphere(queen, 0.035, [sx * 0.1, -0.3, 0.22], auroraSoft);
  }
  cone(queen, 0.06, 0.18, paint(0xfbd98a), [0, -0.06, 0.36], [Math.PI / 2.2, 0, 0], 6);
  const miniCrown = lathe([[0, 0], [0.24, 0.02], [0.2, 0.12], [0.12, 0.2], [0, 0.22]], silver, 20);
  miniCrown.position.set(0, 0.34, 0.04);
  queen.add(miniCrown);
  torus(queen, 0.2, 0.03, auroraSoft, [0, 0.36, 0.04], [Math.PI / 2, 0, 0], 18);
  // 霜纱围巾
  const scarfMat = matte(0xbfe4f7);
  torus(queen, 0.22, 0.05, scarfMat, [0, -0.24, 0.06], [Math.PI / 2, 0, 0], 20);

  /* ---- 尾羽与冰晶推进喷口 ---- */
  const tail = new THREE.Group();
  tail.position.set(0, 0.2, -0.35);
  model.add(tail);
  for (let i = 0; i < 5; i++) {
    const geo = extrude(bladeShape(1.2, 0.42), 0.07, 0.02, 10);
    const f = new THREE.Mesh(geo, i % 2 ? snowDeep : iceBlue);
    f.rotation.z = Math.PI + (i - 2) * 0.3;
    f.position.set(-(i - 2) * 0.28, 0.1, -0.1 * Math.abs(i - 2));
    tail.add(f);
  }
  anim.push({ node: tail, type: "sway", speed: 1.05, amp: 0.05 });
  for (const sx of [-1, 1]) {
    cyl(model, 0.34, 0.28, 0.5, silver, [sx * 2.35, -0.55, 0.2], [Math.PI / 2, 0, 0], 16);
    disc(model, 0.3, frostMat, [sx * 2.35, -0.55, 0.46], [0, 0, 0], 20);
    halo(model, 1.1, 0xbfeaff, [sx * 2.35, -0.55, 0.5], 0.5);
    // 喷口冰晶
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      smallSphere(model, 0.05, [sx * 2.35 + Math.cos(a) * 0.3, -0.55 + Math.sin(a) * 0.3, 0.44], auroraSoft);
    }
  }

  /* ---- 寒霜核心 ---- */
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, -0.62, 2.35);
  model.add(coreGroup);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.44, 26, 18), aurora);
  coreGroup.add(core);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.58, 0), iceMat);
  shell.scale.set(1, 1, 0.8);
  coreGroup.add(shell);
  const coreShell = torus(coreGroup, 0.68, 0.05, silver, [0, 0, 0], [0, 0, 0], 30);
  const coreShell2 = torus(coreGroup, 0.58, 0.035, steelCold, [0, 0, 0.04], [0.55, -0.4, 0], 28);
  const coreGlow = halo(coreGroup, 3.0, 0x9fe8ff, [0, 0, 0.3], 0.85);
  for (const sx of [-1, 1]) {
    cone(coreGroup, 0.1, 0.4, iceMat, [sx * 0.62, -0.1, 0.1], [0, 0, sx * 0.9], 6);
  }
  anim.push({ node: shell, type: "spin", speed: 0.5, axis: "y" });

  /* ---- 飘散霜雾 ---- */
  for (let i = 0; i < 6; i++) {
    const v = sphere(model, 0.22 + (i % 3) * 0.08, [-3.2 + i * 1.28, 0.9 - (i % 2) * 0.5, 0.5], frostMat,
      [1.2, 0.8, 0.6]);
    bob(anim, v, 0.8 + i * 0.18, 0.16, i % 2 ? "y" : "x");
  }

  muzzles.push(new THREE.Vector3(0, -1.1, 2.6));
  muzzles.push(new THREE.Vector3(0, -0.55, 2.85));

  root.userData.refs = {
    model, core, coreGlow, coreShell, coreShell2, turrets, props, anim, muzzles,
    crown, queen, dome, tail, face, wings: [wingR, wingL],
    materials: { glow: aurora }
  };
  return root;
}

/* ================================================================ BOSS 4
 * 暮光鲸母 / Duskgleam Leviathan
 * 星渊飞鲸：透光星腹（内含漂浮光球）+ 头部光环 + 4 组吊舱发射器
 * ============================================================== */
export function createBossVoid() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const anim = [];
  const muzzles = [];
  const turrets = [];
  const props = [];

  const teal = paint(0x1f5f74, { roughness: 0.42 });
  const tealDeep = paint(0x123747);
  const navy = matte(0x16284e, { roughness: 0.7 });
  const bellyPale = paint(0x6fd8c8);
  const gold = metal(0xf0c060);
  const goldDark = metal(0xb08030);
  const magenta = glowMat(0xff4fa3, 3.2);
  const magentaSoft = glowMat(0xff9ac8, 1.6);
  const starMat = energyMat(0xffd48c, 0.85, 2.4);
  const veilMat = new THREE.MeshPhysicalMaterial({
    color: 0x7fe0d8, transparent: true, opacity: 0.34, roughness: 0.1, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.1, emissive: 0x2f8f9c, emissiveIntensity: 0.7,
    side: THREE.DoubleSide, depthWrite: false
  });
  const skin = new THREE.MeshStandardMaterial({
    map: stripeTexture("#1f5f74", "#16284e", "#f0c060", 58),
    color: 0xffffff, roughness: 0.46, metalness: 0.12, envMapIntensity: 0.6
  });

  /* ---- 鲸形气囊主体 ---- */
  const hull = sphere(model, 1, [0, 0.2, 0.95], skin, [4.0, 1.45, 1.35]);
  const under = sphere(model, 1, [0, -0.42, 1.15], tealDeep, [3.2, 0.85, 1.05]);
  for (let i = 0; i < 3; i++) {
    box(model, 5.4 - i * 1.1, 0.05, 0.05, bellyPale, [0, -0.62 + i * 0.22, 1.9 - i * 0.28]);
  }
  // 黄铜缝合环
  for (let i = -2; i <= 2; i++) {
    const x = i * 1.25;
    const rr = Math.sqrt(Math.max(0.12, 1 - (x / 4.05) ** 2));
    ribRing(model, x, 0.2, 0.95, 1.46 * rr, 1.36 * rr, gold, 0.045);
    if (i !== 0) ribRing(model, x + 0.2, 0.2, 0.95, 1.38 * rr, 1.3 * rr, navy, 0.02);
  }
  // 头部面板与颊甲
  const headPlate = sphere(model, 1.1, [0, 0.15, 2.0], teal, [1.5, 1.05, 0.55]);
  for (const sx of [-1, 1]) {
    sphere(model, 0.6, [sx * 1.3, -0.15, 1.9], tealDeep, [1, 0.9, 0.5]);
    // 大眼
    sphere(model, 0.34, [sx * 0.95, 0.55, 2.3], paint(0xf6fbff), [1, 1, 0.5]);
    torus(model, 0.36, 0.05, gold, [sx * 0.95, 0.55, 2.32], [0, 0, 0], 26);
    decal(model, eyeTexture("#ff5fae", false), 0.62, 0.62, [sx * 0.95, 0.55, 2.46]);
    smallSphere(model, 0.05, [sx * 0.95, 0.55, 2.52], magenta);
    // 须须（鲸须）
    for (let i = 0; i < 3; i++) {
      const whisker = capsule(model, 0.03, 0.7, goldDark,
        [sx * (0.6 + i * 0.42), -1.05 - i * 0.06, 2.0 - i * 0.12], [0, 0, sx * (0.35 + i * 0.22)]);
      whisker.scale.set(1, 1, 0.7);
    }
  }
  // 张口（朝玩家的武器口）
  const mouth = new THREE.Group();
  mouth.position.set(0, -1.15, 1.95);
  model.add(mouth);
  plate(mouth, [[-1.5, 0.4], [1.5, 0.4], [1.2, -0.5], [-1.2, -0.5]], 0.3, tealDeep, [0, 0, 0]);
  const throat = disc(mouth, 1.0, magentaSoft, [0, 0, 0.2], [0, 0, 0], 26);
  throat.scale.set(1.3, 0.45, 1);
  halo(mouth, 2.4, 0xff4fa3, [0, 0, 0.35], 0.5);
  for (let i = 0; i < 6; i++) {
    cone(mouth, 0.1, 0.3, paint(0xfff4de), [-1.15 + i * 0.46, 0.42, 0.2], [Math.PI, 0, 0], 6);
  }
  anim.push({ node: throat, type: "pulse", speed: 2.1, min: 0.85, max: 1.18 });
  muzzles.push(new THREE.Vector3(0, -1.6, 2.1));

  /* ---- 头部光环 ---- */
  const haloRing = new THREE.Group();
  haloRing.position.set(0, 0.5, -0.5);
  model.add(haloRing);
  const bigRing = torus(haloRing, 3.15, 0.075, gold, [0, 0, 0], [0, 0, 0], 60);
  bigRing.scale.set(1, 0.62, 1);
  const thinRing = torus(haloRing, 2.6, 0.04, goldDark, [0, 0, -0.18], [0, 0, 0], 54);
  thinRing.scale.set(1, 0.6, 1);
  const haloGlow = new THREE.Mesh(new THREE.RingGeometry(2.2, 3.3, 60, 1), energyMat(0xffd48c, 0.22, 1.6));
  haloGlow.scale.set(1, 0.62, 1);
  haloGlow.position.z = -0.32;
  haloRing.add(haloGlow);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const star = new THREE.Mesh(extrude(starShape(0.2, 0.08), 0.05, 0.015, 5), starMat);
    star.position.set(Math.cos(a) * 3.15, Math.sin(a) * 1.95, 0.05);
    star.rotation.z = a;
    haloRing.add(star);
  }
  anim.push({ node: haloRing, type: "spin", speed: 0.34, axis: "z" });
  const innerRing = torus(haloRing, 1.85, 0.035, magentaSoft, [0, 0, -0.1], [0, 0, 0], 40);
  innerRing.scale.set(1, 0.6, 1);
  anim.push({ node: innerRing, type: "spin", speed: -0.6, axis: "z" });
  halo(model, 4.2, 0x8fd8e8, [0, 0.15, -0.9], 0.28);

  /* ---- 透光星腹（内含漂浮光球） ---- */
  const belly = new THREE.Group();
  belly.position.set(0, -0.7, 1.5);
  model.add(belly);
  const bubble = sphere(belly, 1, [0, 0, 0.1], veilMat, [2.5, 0.78, 0.92]);
  bubble.renderOrder = 4;
  // 金色腹环：局部 XY 圆环经 rotation.x=90° 后 local y→世界 z、local z→世界 y，
  // 故 (1, 0.38, 0.3) 让环贴合腹部椭球（x 2.5 / z 0.95 / y 0.75）
  torus(belly, 2.5, 0.07, gold, [0, 0, 0.1], [Math.PI / 2, 0, 0], 44).scale.set(1, 0.38, 0.3);
  for (let i = 0; i < 5; i++) {
    ribRing(belly, -2.1 + i * 1.05, 0, 0.1, 0.72 * Math.sqrt(Math.max(0.2, 1 - ((-2.1 + i * 1.05) / 2.5) ** 2)),
      0.86 * Math.sqrt(Math.max(0.2, 1 - ((-2.1 + i * 1.05) / 2.5) ** 2)), goldDark, 0.03);
  }
  const orbs = [];
  const orbColors = [0xff4fa3, 0xffd48c, 0x8fe6ff, 0xff9ac8, 0xf0c060, 0x9fffd8];
  for (let i = 0; i < 9; i++) {
    const c = orbColors[i % orbColors.length];
    const mat = (i % 3 === 0) ? magenta : glowMat(c, 2.4);
    const r = 0.13 + (i % 4) * 0.045;
    const orb = sphere(belly, r, [-2.0 + (i % 5) * 1.0, -0.1 + ((i / 5) | 0) * 0.3, 0.05 + (i % 3) * 0.28], mat,
      [1, 1, 1]);
    orbs.push(orb);
    bob(anim, orb, 0.7 + (i % 5) * 0.24, 0.2 + (i % 3) * 0.08, i % 2 ? "y" : "x");
    if (i % 3 === 0) anim.push({ node: orb, type: "pulse", speed: 2.4 + i * 0.3, min: 0.8, max: 1.2 });
    halo(belly, r * 6, c, [orb.position.x, orb.position.y, orb.position.z + 0.05], 0.4);
  }
  for (let i = 0; i < 14; i++) {
    smallSphere(belly, 0.035, [-2.1 + (i % 7) * 0.66, -0.3 + ((i / 7) | 0) * 0.42,
      0.5 - (i % 3) * 0.2], starMat);
  }

  /* ---- 4 组吊舱发射器（炮管朝 -Y） ---- */
  const podPos = [[-1.6, -1.5, 1.35], [1.6, -1.5, 1.35], [-3.15, -0.95, 0.85], [3.15, -0.95, 0.85]];
  for (let k = 0; k < podPos.length; k++) {
    const p = podPos[k];
    const g = new THREE.Group();
    g.position.set(p[0], p[1], p[2]);
    model.add(g);
    box(g, 0.72, 0.22, 0.6, gold, [0, 0.32, 0]);
    sphere(g, 0.36, [0, 0.05, 0], tealDeep, [1.1, 0.85, 1]);
    torus(g, 0.36, 0.05, goldDark, [0, 0.16, 0], [Math.PI / 2, 0, 0], 22);
    rivetArc(g, 0, 0.32, 0.31, 0.3, 0.3, 8, 0.035, goldDark);
    for (let i = 0; i < 2; i++) {
      const ox = (i - 0.5) * 0.42;
      cyl(g, 0.11, 0.14, 0.72, navy, [ox, -0.34, 0], [0, 0, 0], 12);
      // 待发星辉鱼雷
      const rocket = capsule(g, 0.11, 0.36, magentaSoft, [ox, 0.42, 0.28], [0, 0, 0]);
      rocket.scale.set(0.9, 1, 0.9);
      cone(g, 0.11, 0.2, gold, [ox, 0.86, 0.28], [0, 0, 0], 10);
      for (let f = 0; f < 3; f++) {
        box(g, 0.03, 0.16, 0.12, goldDark, [ox + (f - 1) * 0.08, 0.24, 0.28], [0, 0, (f - 1) * 0.4]);
      }
      torus(g, 0.13, 0.035, magenta, [ox, -0.72, 0], [Math.PI / 2, 0, 0], 16);
      smallSphere(g, 0.055, [ox, -0.78, 0], magenta);
      muzzles.push(new THREE.Vector3(p[0] + ox, p[1] - 0.84, p[2]));
    }
    anim.push({ node: g, type: "sway", speed: 1.3 + k * 0.2, amp: 0.05 });
    turrets.push(g);
  }

  /* ---- 胸鳍 / 尾鳍 ---- */
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0.4);
  finShape.bezierCurveTo(1.1, 0.5, 1.9, 0.0, 2.3, -0.6);
  finShape.bezierCurveTo(1.6, -0.7, 0.7, -0.5, 0, -0.34);
  finShape.closePath();
  for (const sx of [-1, 1]) {
    const holder = sideGroup(model, sx, [sx * 2.2, -0.2, 0.35], 0.25);
    holder.add(new THREE.Mesh(extrude(finShape, 0.14, 0.04, 20), tealDeep));
    const goldEdge = new THREE.Mesh(extrude(finShape, 0.05, 0.02, 20), gold);
    goldEdge.scale.set(0.86, 0.82, 1);
    goldEdge.position.set(0.06, 0.04, 0.44);
    holder.add(goldEdge);
    for (let i = 0; i < 4; i++) {
      smallSphere(holder, 0.05, [0.5 + i * 0.42, 0.3 - i * 0.06, 0.1], magentaSoft);
    }
    addWingLight(model, sx * 4.35, -0.55, 0.4, 0xff9ac8);
  }
  // 尾叶
  const fluke = new THREE.Group();
  fluke.position.set(0, 1.05, -0.3);
  model.add(fluke);
  const flukeShape = new THREE.Shape();
  flukeShape.moveTo(0, 0);
  flukeShape.bezierCurveTo(0.5, 0.5, 1.35, 0.75, 1.75, 0.45);
  flukeShape.bezierCurveTo(1.3, 0.0, 0.55, -0.12, 0, -0.1);
  flukeShape.closePath();
  for (const sx of [-1, 1]) {
    const holder = sideGroup(fluke, sx, [0, 0, 0], 0.35);
    holder.add(new THREE.Mesh(extrude(flukeShape, 0.09, 0.03, 16), teal));
    const trim = new THREE.Mesh(extrude(flukeShape, 0.04, 0.02, 16), gold);
    trim.scale.set(0.9, 0.86, 1);
    trim.position.set(0, 0.02, 0.08);
    holder.add(trim);
  }
  anim.push({ node: fluke, type: "sway", speed: 0.85, amp: 0.07 });
  // 背鳍
  const dorsal = new THREE.Shape();
  dorsal.moveTo(-0.75, 0);
  dorsal.bezierCurveTo(-0.3, 0.7, 0.4, 0.95, 0.95, 0.72);
  dorsal.quadraticCurveTo(0.5, 0.2, 0.72, 0);
  dorsal.closePath();
  plate(model, [[-0.75, 0], [-0.3, 0.7], [0.4, 0.95], [0.95, 0.72], [0.5, 0.2], [0.72, 0]],
    0.14, tealDeep, [0.3, 1.5, 0.75]);

  /* ---- 喷气孔星辉柱 ---- */
  const spout = new THREE.Group();
  spout.position.set(-0.5, 1.3, 1.45);
  model.add(spout);
  cyl(spout, 0.16, 0.22, 0.3, gold, [0, 0.1, 0], [0, 0, 0], 14);
  for (let i = 0; i < 4; i++) {
    const bead = sphere(spout, 0.1 + (i % 2) * 0.05, [(i % 2 ? 0.12 : -0.1), 0.34 + i * 0.24, 0.05],
      i % 2 ? magentaSoft : starMat);
    bob(anim, bead, 1.1 + i * 0.35, 0.12);
    anim.push({ node: bead, type: "pulse", speed: 3 + i, min: 0.75, max: 1.2 });
  }
  halo(spout, 1.1, 0xffd48c, [0, 0.85, 0.1], 0.5);

  /* ---- 舷外推进短舱（镜头朝向的涵道桨） ---- */
  for (const sx of [-1, 1]) {
    const mount = new THREE.Group();
    mount.position.set(sx * 3.55, 0.75, 0.35);
    mount.rotation.x = Math.PI / 2;
    model.add(mount);
    capsule(mount, 0.3, 0.7, navy, [0, 0.45, 0], [0, 0, 0]);
    torus(mount, 0.56, 0.07, gold, [0, 0, -0.06], [Math.PI / 2, 0, 0], 24);
    const p = makeProp(mount, { y: -0.02, z: 0, radius: 0.5, blades: 4, material: goldDark, blur: true });
    props.push(p.group);
    anim.push({ node: p.group, type: "prop", speed: 5.5, axis: "y" });
    spinner(mount, -0.12, gold, 0.8);
    disc(mount, 0.5, energyMat(0x8fe6ff, 0.35, 1.4), [0, -0.16, 0], [Math.PI / 2, 0, 0], 20);
  }

  /* ---- 灯笼鱼船员 ---- */
  const cockpitRing = torus(model, 0.9, 0.08, gold, [0.9, 1.15, 1.75], [Math.PI / 2, 0, 0], 30);
  const canopy = sphere(model, 0.82, [0.9, 1.42, 1.75], glassMat(0x9ff0e6), [1, 0.95, 1]);
  canopy.renderOrder = 5;
  rivetArc(model, 0.9, 1.18, 1.75, 0.9, 0.9, 16, 0.04, gold);
  const crew = new THREE.Group();
  crew.position.set(0.9, 1.4, 1.78);
  model.add(crew);
  const fishMat = paint(0x2f9fb5);
  const fishPale = paint(0xbdf0ea);
  sphere(crew, 0.28, [0, 0, 0.02], fishMat, [1.25, 0.9, 0.85]);
  sphere(crew, 0.13, [0, -0.12, 0.2], fishPale, [1.1, 0.8, 0.7]);
  const crewEye = eyeTexture("#ffd48c", false);
  for (const sx of [-1, 1]) {
    smallSphere(crew, 0.05, [sx * 0.11, 0.05, 0.24], paint(0x12212e));
    decal(crew, crewEye, 0.14, 0.14, [sx * 0.11, 0.05, 0.28]);
    const fin = new THREE.Mesh(extrude(bladeShape(0.24, 0.12), 0.04, 0.012, 8), fishPale);
    fin.position.set(sx * 0.24, -0.04, 0);
    fin.rotation.z = sx * -1.1;
    crew.add(fin);
  }
  cone(crew, 0.09, 0.22, fishPale, [0, 0.02, -0.24], [-Math.PI / 2, 0, 0], 5);
  // 灯笼触角
  const lanternArm = capsule(crew, 0.02, 0.36, goldDark, [0.06, 0.3, 0.1], [0, 0, -0.5]);
  const lantern = sphere(crew, 0.1, [0.16, 0.46, 0.14], starMat, [1, 1, 1]);
  halo(crew, 1.1, 0xffd48c, [0.16, 0.46, 0.2], 0.7);
  anim.push({ node: lantern, type: "pulse", speed: 4.2, min: 0.82, max: 1.22 });
  anim.push({ node: lanternArm, type: "sway", speed: 2.0, amp: 0.1 });
  const capSmall = lathe([[0, 0], [0.26, 0.02], [0.22, 0.12], [0.12, 0.2], [0, 0.22]], navy, 20);
  capSmall.position.set(0, 0.2, 0.02);
  crew.add(capSmall);
  torus(crew, 0.24, 0.03, gold, [0, 0.22, 0.02], [Math.PI / 2, 0, 0], 20);
  const starBadge = new THREE.Mesh(extrude(starShape(0.1, 0.045), 0.03, 0.01), magentaSoft);
  starBadge.position.set(0, 0.26, 0.14);
  crew.add(starBadge);
  bob(anim, crew, 1.5, 0.04);

  /* ---- 暮光核心 ---- */
  const coreGroup = new THREE.Group();
  coreGroup.position.set(-1.5, 0.35, 2.3);
  model.add(coreGroup);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.46, 26, 18), magenta);
  coreGroup.add(core);
  const coreShell = torus(coreGroup, 0.64, 0.055, gold, [0, 0, 0], [0, 0, 0], 30);
  const coreShell2 = torus(coreGroup, 0.55, 0.038, goldDark, [0, 0, 0.04], [0.5, 0.4, 0], 28);
  const coreGlow = halo(coreGroup, 3.0, 0xff4fa3, [0, 0, 0.3], 0.9);
  const cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0),
    energyMat(0xffd48c, 0.3, 1.6));
  cage.scale.set(0.9, 0.9, 0.7);
  coreGroup.add(cage);
  anim.push({ node: cage, type: "spin", speed: 0.45, axis: "y" });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const s = halo(coreGroup, 0.8, 0xffd48c, [Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.15], 0.5);
    anim.push({ node: s, type: "pulse", speed: 5 + i * 1.5, min: 0.4, max: 1.1 });
  }

  root.userData.refs = {
    model, core, coreGlow, coreShell, coreShell2, turrets, props, anim, muzzles,
    orbs, belly, haloRing, crew, canopy, cockpitRing, mouth, spout, fluke,
    materials: { glow: magenta }
  };
  return root;
}
