/**
 * SKY BUDDIES · 3D 机体与场景道具模型
 * ------------------------------------------------------------------
 * 全部为原创程序化建模：机身用旋转曲面（Lathe），机翼/尾翼用带
 * 圆角倒角的挤出曲面，配合黄铜环、玻璃座舱、螺旋桨、铆钉饰条、
 * 动物飞行员等细节。模型统一约定：机头 +Y，机背 +Z。
 * 敌机在运行时绕 Z 轴旋转 180°，机头朝屏幕下方。
 */

import * as THREE from "three";
import {
  insigniaTexture, eyeTexture, stripeTexture, propBlurTexture,
  waterfallTexture, glowTexture, grassTexture, soilTexture, starFlashTexture
} from "./textures.js";

/* ================================================================ 材质 */
const matCache = new Map();

function standard(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial(Object.assign({
    color,
    roughness: 0.4,
    metalness: 0.05,
    envMapIntensity: 0.55
  }, opts));
  matCache.set(key, m);
  return m;
}

export function paint(color, opts = {}) {
  return standard(color, Object.assign({ roughness: 0.36, metalness: 0.06 }, opts));
}
export function metal(color, opts = {}) {
  return standard(color, Object.assign({ roughness: 0.25, metalness: 0.72, envMapIntensity: 1.0 }, opts));
}
export function matte(color, opts = {}) {
  return standard(color, Object.assign({ roughness: 0.72, metalness: 0.02 }, opts));
}
export function glassMat(color = 0x9fe6ff) {
  const key = "glass" + color;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity: 0.42,
    roughness: 0.06,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  matCache.set(key, m);
  return m;
}
export function glowMat(color, intensity = 2.4) {
  const key = "glow" + color + intensity;
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.3,
    metalness: 0
  });
  matCache.set(key, m);
  return m;
}

/* ================================================================ 工具 */

const SPHERE = new THREE.SphereGeometry(1, 22, 16);
const SMALL_SPHERE = new THREE.SphereGeometry(1, 12, 9);

export function sphere(parent, r, pos, mat, scale = null) {
  const m = new THREE.Mesh(SPHERE, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  if (scale) m.scale.set(r * scale[0], r * scale[1], r * scale[2]);
  else m.scale.setScalar(r);
  parent.add(m);
  return m;
}

export function smallSphere(parent, r, pos, mat) {
  const m = new THREE.Mesh(SMALL_SPHERE, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.scale.setScalar(r);
  parent.add(m);
  return m;
}

export function lathe(profile, mat, seg = 36) {
  const pts = profile.map((p) => new THREE.Vector2(p[0], p[1]));
  const geo = new THREE.LatheGeometry(pts, seg);
  return new THREE.Mesh(geo, mat);
}

export function extrude(shape, depth, bevel = 0.03, curve = 14) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: curve
  });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function polyShape(points, closed = true) {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) s.lineTo(points[i][0], points[i][1]);
  if (closed) s.closePath();
  return s;
}

/** 侧视轮廓 → 竖直尾翼（x=厚度, y=弦长, z=高度） */
export function sidePlate(shape, depth, bevel = 0.02) {
  const geo = extrude(shape, depth, bevel);
  geo.rotateX(Math.PI / 2);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

export function decal(parent, texture, w, h, pos, rotZ = 0) {
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: 0.98,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.z = rotZ;
  parent.add(mesh);
  return mesh;
}

export function bladeShape(len, chord) {
  const s = new THREE.Shape();
  s.moveTo(0.1, -chord * 0.5);
  s.bezierCurveTo(len * 0.38, -chord * 0.7, len * 0.82, -chord * 0.28, len, 0);
  s.bezierCurveTo(len * 0.8, chord * 0.44, len * 0.34, chord * 0.52, 0.1, chord * 0.5);
  s.closePath();
  return s;
}

export function makeProp(parent, { y, z = 0, radius = 0.78, blades = 3, color = 0x3a3f52, blur = true, material }) {
  const grp = new THREE.Group();
  grp.position.set(0, y, z);
  parent.add(grp);
  const bm = material || metal(color);
  for (let i = 0; i < blades; i++) {
    const geo = extrude(bladeShape(radius, radius * 0.24), 0.05, 0.018, 10);
    geo.rotateX(Math.PI / 2);
    const blade = new THREE.Mesh(geo, bm);
    blade.rotation.y = (i / blades) * Math.PI * 2;
    blade.position.z = 0;
    grp.add(blade);
  }
  // 桨叶前端的奶油色装饰
  const tipMat = paint(0xfff0d0);
  for (let i = 0; i < blades; i++) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), tipMat);
    const a = (i / blades) * Math.PI * 2;
    cap.position.set(Math.cos(a) * radius * 0.94, 0, -Math.sin(a) * radius * 0.94);
    grp.add(cap);
  }
  let blurMesh = null;
  if (blur) {
    blurMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2.2, radius * 2.2),
      new THREE.MeshBasicMaterial({
        map: propBlurTexture(),
        transparent: true,
        opacity: 0.26,
        color: 0xcfe0ee,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      })
    );
    blurMesh.rotation.x = Math.PI / 2;
    grp.add(blurMesh);
  }
  return { group: grp, blur: blurMesh };
}

export function spinner(parent, y, mat, scale = 1) {
  const m = lathe([
    [0.0, 0], [0.11, 0.05], [0.13, 0.16], [0.09, 0.28], [0.0, 0.36]
  ], mat, 20);
  m.position.set(0, y, 0);
  m.scale.setScalar(scale);
  parent.add(m);
  return m;
}

export function addWingLight(parent, x, y, z, color) {
  const m = smallSphere(parent, 0.05, [x, y, z], glowMat(color, 3.4));
  return m;
}

/* ================================================================ 玩家：小熊机长 */

export function createPlayerPlane() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  root.userData.refs = { model };

  const cream = paint(0xfff0d4);
  const coral = paint(0xf45b4e);
  const deep = paint(0xb73536);
  const brass = metal(0xf0b552);
  const navy = paint(0x24445e);
  const glass = glassMat();

  /* ---- 机身 ---- */
  const body = lathe([
    [0.0, -1.58], [0.10, -1.52], [0.22, -1.32], [0.31, -1.04],
    [0.39, -0.62], [0.45, -0.14], [0.48, 0.34], [0.46, 0.76],
    [0.38, 1.06], [0.26, 1.27], [0.14, 1.39], [0.0, 1.44]
  ], cream, 40);
  body.scale.set(1, 1, 0.88);
  model.add(body);

  // 机腹珊瑚色（薄薄一层，制造双色漆面）
  const belly = lathe([
    [0.0, -1.42], [0.16, -1.3], [0.3, -0.9], [0.36, 0.2], [0.3, 0.9], [0.14, 1.15], [0.0, 1.2]
  ], coral, 32);
  belly.scale.set(1.01, 1, 0.89);
  belly.position.z = -0.07;
  model.add(belly);

  // 球形机鼻整流罩
  sphere(model, 0.44, [0, 0.92, 0.02], coral, [0.96, 0.78, 0.9]);
  // 黄铜鼻环
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.055, 10, 30), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 1.25, 0);
  model.add(ring);
  // 机鼻尖
  const nose = lathe([[0, 0], [0.2, 0.04], [0.26, 0.16], [0.16, 0.3], [0, 0.34]], coral, 24);
  nose.position.y = 1.24;
  nose.scale.set(1, 1, 0.92);
  model.add(nose);

  /* ---- 螺旋桨 ---- */
  const prop = makeProp(model, { y: 1.56, radius: 0.86, blades: 3, material: metal(0x404657), blur: true });
  spinner(model, 1.64, brass, 1.0);
  root.userData.refs.prop = prop.group;
  root.userData.refs.propBlur = prop.blur;

  /* ---- 主翼 ---- */
  const wing = new THREE.Shape();
  wing.moveTo(0.2, -0.66);
  wing.bezierCurveTo(0.85, -0.82, 1.46, -0.74, 1.86, -0.44);
  wing.quadraticCurveTo(2.02, -0.2, 1.96, 0.06);
  wing.quadraticCurveTo(1.7, 0.42, 1.12, 0.53);
  wing.quadraticCurveTo(0.62, 0.6, 0.2, 0.46);
  wing.closePath();
  const wingGeo = extrude(wing, 0.16, 0.05);
  const rightWing = new THREE.Mesh(wingGeo, cream);
  rightWing.position.set(0, 0.06, 0.14);
  model.add(rightWing);
  const leftWing = rightWing.clone();
  leftWing.scale.x = -1;
  model.add(leftWing);

  // 翼尖珊瑚色涂装
  const tip = new THREE.Shape();
  tip.moveTo(1.3, -0.68);
  tip.bezierCurveTo(1.62, -0.6, 1.84, -0.46, 1.94, -0.24);
  tip.quadraticCurveTo(1.99, 0.0, 1.9, 0.2);
  tip.quadraticCurveTo(1.74, 0.38, 1.53, 0.44);
  tip.quadraticCurveTo(1.46, 0.2, 1.3, -0.02);
  tip.closePath();
  const tipGeo = extrude(tip, 0.045, 0.015);
  const tipR = new THREE.Mesh(tipGeo, coral);
  tipR.position.set(0, 0.06, 0.235);
  model.add(tipR);
  const tipL = tipR.clone();
  tipL.scale.x = -1;
  model.add(tipL);

  // 翼上奶油高光条
  const stripe = new THREE.Shape();
  stripe.moveTo(0.55, 0.16);
  stripe.quadraticCurveTo(1.05, 0.32, 1.55, 0.18);
  stripe.quadraticCurveTo(1.05, 0.42, 0.55, 0.3);
  stripe.closePath();
  const stripeGeo = extrude(stripe, 0.028, 0.01);
  const stripeR = new THREE.Mesh(stripeGeo, deep);
  stripeR.position.set(0, 0.06, 0.24);
  model.add(stripeR);
  const stripeL = stripeR.clone();
  stripeL.scale.x = -1;
  model.add(stripeL);

  // 中队星徽
  const insignia = insigniaTexture();
  decal(model, insignia, 0.72, 0.72, [1.05, 0.02, 0.262]);
  decal(model, insignia, 0.72, 0.72, [-1.05, 0.02, 0.262]);

  // 翼下挂载的小糖果火箭
  const rocketMat = paint(0xf25b4e);
  const rocketTip = paint(0xfff0d4);
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.52, 6, 12), rocketMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx * 0.92, 0.12, -0.04);
    model.add(pod);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), rocketTip);
    cap.position.set(sx * 0.92, 0.48, -0.04);
    cap.scale.set(1, 1.4, 1);
    model.add(cap);
  }

  // 翼根支柱
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 8), brass);
    strut.rotation.z = sx * 1.05;
    strut.position.set(sx * 0.48, 0.06, 0.02);
    model.add(strut);
  }

  /* ---- 座舱 ---- */
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), glass);
  cockpit.scale.set(0.82, 1.15, 0.62);
  cockpit.position.set(0, 0.32, 0.34);
  cockpit.renderOrder = 4;
  model.add(cockpit);
  const sill = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.045, 8, 26), brass);
  sill.rotation.x = Math.PI / 2;
  sill.position.set(0, 0.18, 0.3);
  sill.scale.set(0.88, 1.18, 1);
  model.add(sill);

  /* ---- 小熊飞行员 ---- */
  const pilot = new THREE.Group();
  pilot.position.set(0, 0.14, 0.34);
  model.add(pilot);
  const fur = paint(0xb97b4d);
  const furLight = paint(0xe0b184);
  const muzzleMat = paint(0xf4d6b4);
  const innerEar = paint(0xf6a8a0);
  const leather = paint(0x6b4630);
  const goggle = metal(0xe8ae55);

  const head = sphere(pilot, 0.28, [0, 0, 0.12], fur, [1, 0.96, 0.95]);
  // 耳朵
  for (const sx of [-1, 1]) {
    sphere(pilot, 0.11, [sx * 0.2, 0.05, 0.29], fur);
    sphere(pilot, 0.065, [sx * 0.22, 0.07, 0.33], innerEar);
  }
  // 口鼻
  sphere(pilot, 0.14, [0, -0.2, 0.2], muzzleMat, [1, 0.85, 0.8]);
  smallSphere(pilot, 0.055, [0, -0.28, 0.26], leather);
  // 眼睛
  for (const sx of [-1, 1]) {
    smallSphere(pilot, 0.036, [sx * 0.1, -0.14, 0.35], paint(0x1b1d24));
    smallSphere(pilot, 0.013, [sx * 0.11, -0.125, 0.38], paint(0xffffff));
  }
  // 护目镜（架在额头上，俯视可见）
  for (const sx of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 8, 18), goggle);
    rim.position.set(sx * 0.105, 0.09, 0.33);
    rim.rotation.x = 1.1;
    pilot.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.062, 18), glassMat(0x8fe3ff));
    lens.position.set(sx * 0.105, 0.095, 0.345);
    lens.rotation.x = -0.45;
    pilot.add(lens);
  }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.02, 6, 24, Math.PI * 1.2), leather);
  strap.rotation.set(Math.PI / 2, 0, 0.4);
  strap.position.set(0, 0.08, 0.09);
  pilot.add(strap);

  // 红围巾：环 + 向后飘的尾巴
  const scarfMat = paint(0xf0564b);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.05, 8, 22), scarfMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.set(0, -0.03, 0.09);
  pilot.add(scarf);
  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.bezierCurveTo(-0.1, -0.2, -0.38, -0.42, -0.7, -0.34);
  tailShape.bezierCurveTo(-0.48, -0.16, -0.32, -0.02, -0.3, 0.14);
  tailShape.closePath();
  const scarfTail = new THREE.Mesh(extrude(tailShape, 0.03, 0.01), scarfMat);
  scarfTail.position.set(-0.05, -0.06, -0.16);
  scarfTail.rotation.x = -0.55;
  pilot.add(scarfTail);

  /* ---- 尾翼 ---- */
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.46, 0.0);
  finShape.bezierCurveTo(-0.4, 0.44, -0.12, 0.74, 0.12, 0.9);
  finShape.quadraticCurveTo(0.3, 0.7, 0.32, 0.44);
  finShape.lineTo(0.36, 0.0);
  finShape.closePath();
  const fin = new THREE.Mesh(sidePlate(finShape, 0.1, 0.025), coral);
  fin.position.set(0, -1.02, 0.36);
  model.add(fin);
  const finTip = lathe([[0, 0], [0.09, 0.02], [0.07, 0.16], [0, 0.2]], cream, 14);
  finTip.position.set(0, -0.75, 1.22);
  finTip.rotation.x = -0.5;
  model.add(finTip);

  const stab = new THREE.Shape();
  stab.moveTo(0.06, -0.36);
  stab.bezierCurveTo(0.5, -0.44, 0.9, -0.36, 1.08, -0.18);
  stab.quadraticCurveTo(1.16, 0.02, 1.0, 0.16);
  stab.quadraticCurveTo(0.6, 0.26, 0.06, 0.2);
  stab.closePath();
  const stabGeo = extrude(stab, 0.07, 0.025);
  const stabR = new THREE.Mesh(stabGeo, cream);
  stabR.position.set(0, -1.22, 0.16);
  model.add(stabR);
  const stabL = stabR.clone();
  stabL.scale.x = -1;
  model.add(stabL);

  /* ---- 细节 ---- */
  // 机身腰线
  const cheat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.65, 0.02), deep);
  cheat.position.set(0, -0.18, 0.44);
  cheat.rotation.x = -0.03;
  model.add(cheat);

  // 引擎排气管
  for (const sx of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.3, 10), metal(0x59606f));
    pipe.rotation.z = sx * 0.5;
    pipe.position.set(sx * 0.37, 0.65, 0.05);
    model.add(pipe);
  }

  // 天线
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.55, 6), metal(0x59606f));
  antenna.rotation.z = -0.35;
  antenna.position.set(0, -0.6, 0.62);
  model.add(antenna);
  smallSphere(model, 0.04, [0.09, -0.32, 0.85], glowMat(0xff6b5a, 2.2));

  // 翼尖灯
  const wingLights = [];
  for (const sx of [-1, 1]) {
    const light = addWingLight(model, sx * 1.86, -0.08, 0.2, sx > 0 ? 0x7ef0c8 : 0xff7b68);
    wingLights.push(light);
  }

  // 发动机尾焰（藏在整流罩两侧，运行时呼吸）
  const exhausts = [];
  for (const sx of [-1, 1]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xffb45e,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    sp.position.set(sx * 0.44, 0.9, 0.02);
    sp.scale.setScalar(0.6);
    model.add(sp);
    exhausts.push(sp);
  }

  root.userData.refs.pilot = pilot;
  root.userData.refs.wingLights = wingLights;
  root.userData.refs.exhausts = exhausts;
  root.userData.refs.muzzles = [new THREE.Vector3(0.68, 0.62, 0.2), new THREE.Vector3(-0.68, 0.62, 0.2)];
  root.userData.refs.canopy = cockpit;

  root.scale.setScalar(1);
  return root;
}

/* ================================================================ 敌机 0：青蛙侦察机 */

export function createFrogScout() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  root.userData.refs = { model };

  const green = paint(0x8ecb4a);
  const greenDark = paint(0x4d8f3c);
  const cream = paint(0xfff0cf);
  const brass = metal(0xe3b45b);
  const skin = paint(0x9bd95e);
  const skinLight = paint(0xd7f2a8);
  const dark = paint(0x23301f);

  // 机身
  const body = lathe([
    [0, -1.05], [0.12, -0.98], [0.26, -0.75], [0.34, -0.35],
    [0.38, 0.1], [0.34, 0.55], [0.22, 0.82], [0, 0.95]
  ], green, 30);
  body.scale.set(1, 1, 0.9);
  model.add(body);
  sphere(model, 0.36, [0, 0.5, 0.02], greenDark, [0.96, 0.8, 0.88]);
  // 鼻环
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 8, 22), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.8;
  model.add(ring);

  // 机翼（圆润短翼）
  const w = new THREE.Shape();
  w.moveTo(0.16, -0.42);
  w.bezierCurveTo(0.7, -0.52, 1.15, -0.42, 1.36, -0.16);
  w.quadraticCurveTo(1.46, 0.0, 1.34, 0.2);
  w.quadraticCurveTo(0.9, 0.34, 0.16, 0.3);
  w.closePath();
  const wg = extrude(w, 0.13, 0.04);
  const wr = new THREE.Mesh(wg, cream);
  wr.position.set(0, 0.02, 0.16);
  model.add(wr);
  const wl = wr.clone();
  wl.scale.x = -1;
  model.add(wl);
  // 翼尖绿条
  const t = new THREE.Shape();
  t.moveTo(1.02, -0.47);
  t.quadraticCurveTo(1.3, -0.34, 1.4, -0.1);
  t.quadraticCurveTo(1.44, 0.06, 1.33, 0.18);
  t.quadraticCurveTo(1.18, 0.05, 1.02, 0.1);
  t.closePath();
  const tg = extrude(t, 0.035, 0.012);
  const tr = new THREE.Mesh(tg, greenDark);
  tr.position.set(0, 0.02, 0.245);
  model.add(tr);
  const tl = tr.clone();
  tl.scale.x = -1;
  model.add(tl);

  // 座舱与青蛙
  const tub = lathe([[0, 0], [0.3, 0.02], [0.32, 0.16], [0.25, 0.3], [0, 0.32]], cream, 22);
  tub.position.set(0, 0.28, 0.18);
  tub.scale.set(1, 1, 0.8);
  model.add(tub);
  const frog = new THREE.Group();
  frog.position.set(0, 0.3, 0.34);
  model.add(frog);
  sphere(frog, 0.3, [0, 0, 0.12], skin, [1.05, 0.95, 0.85]);
  // 腮红
  for (const sx of [-1, 1]) sphere(frog, 0.055, [sx * 0.22, -0.07, 0.32], paint(0xff9a8e), [1, 0.7, 0.4]);
  // 大眼睛
  const eyeTex = eyeTexture("#2d8b74", true);
  for (const sx of [-1, 1]) {
    sphere(frog, 0.12, [sx * 0.15, 0.13, 0.27], paint(0xf7f4e8));
    decal(frog, eyeTex, 0.2, 0.2, [sx * 0.15, 0.13, 0.39]);
  }
  // 嘴
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 16, Math.PI), dark);
  mouth.position.set(0, -0.18, 0.36);
  mouth.rotation.set(0.2, 0, 0);
  frog.add(mouth);
  // 手
  for (const sx of [-1, 1]) smallSphere(frog, 0.06, [sx * 0.28, -0.14, 0.26], skinLight);

  // 螺旋桨
  const prop = makeProp(model, { y: 1.02, radius: 0.6, blades: 2 });
  spinner(model, 1.08, brass, 0.7);
  root.userData.refs.prop = prop.group;

  // 尾翼
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.34, 0);
  finShape.bezierCurveTo(-0.3, 0.38, -0.1, 0.56, 0.08, 0.64);
  finShape.quadraticCurveTo(0.22, 0.42, 0.24, 0.2);
  finShape.lineTo(0.28, 0);
  finShape.closePath();
  const fin = new THREE.Mesh(sidePlate(finShape, 0.08, 0.02), green);
  fin.position.set(0, -0.66, 0.28);
  model.add(fin);
  const stab = new THREE.Shape();
  stab.moveTo(0.04, -0.26);
  stab.bezierCurveTo(0.4, -0.3, 0.72, -0.24, 0.84, -0.1);
  stab.quadraticCurveTo(0.9, 0.04, 0.74, 0.14);
  stab.quadraticCurveTo(0.38, 0.18, 0.04, 0.14);
  stab.closePath();
  const sg = extrude(stab, 0.06, 0.02);
  const sr = new THREE.Mesh(sg, green);
  sr.position.set(0, -0.82, 0.14);
  model.add(sr);
  const sl = sr.clone();
  sl.scale.x = -1;
  model.add(sl);

  // 小铆钉饰条
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.24, 8), metal(0xc9c2a8));
    p.rotation.z = sx * 0.6;
    p.position.set(sx * 0.28, 0.52, 0.02);
    model.add(p);
  }

  root.userData.refs.eyes = eyeTex;
  root.userData.refs.muzzles = [new THREE.Vector3(0.42, 0.45, 0.2), new THREE.Vector3(-0.42, 0.45, 0.2)];
  return root;
}

/* ================================================================ 敌机 1：小猪轰炸飞艇 */

export function createPigBomber() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  root.userData.refs = { model };

  const orange = paint(0xf2a04b);
  const cream = paint(0xfff0d2);
  const pink = paint(0xf3a8a0);
  const pinkDark = paint(0xd97f7e);
  const brass = metal(0xdfad55);
  const burgundy = paint(0xa94b40);
  const wood = paint(0x7c4e33);
  const dark = paint(0x3a2a28);

  // 气球
  const balloon = new THREE.Mesh(
    new THREE.SphereGeometry(1.28, 36, 26),
    standard(0xffffff, {
      map: stripeTexture("#f2a04b", "#fff0d2", "#c95b45", 8),
      roughness: 0.52,
      metalness: 0.02,
      envMapIntensity: 0.4
    })
  );
  balloon.scale.set(1.18, 1.02, 0.88);
  balloon.position.set(0, 0.62, 0.62);
  model.add(balloon);
  // 气球鼻子
  const nose = lathe([[0, 0], [0.2, 0.05], [0.3, 0.2], [0.2, 0.36], [0, 0.4]], brass, 22);
  nose.position.set(0, 1.62, 0.62);
  nose.rotation.x = Math.PI / 2;
  model.add(nose);
  // 尾鳍
  for (const ang of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.52), burgundy);
    fin.position.set(Math.cos(ang) * 1.1, -0.38, 0.62 + Math.sin(ang) * 0.9);
    fin.rotation.y = -ang;
    model.add(fin);
  }

  // 吊舱
  const gondola = lathe([
    [0, -0.95], [0.22, -0.88], [0.38, -0.62], [0.44, -0.15],
    [0.42, 0.36], [0.3, 0.64], [0, 0.72]
  ], brass, 28);
  gondola.scale.set(1, 1, 0.9);
  gondola.position.y = -0.28;
  model.add(gondola);
  // 吊舱窗口（玻璃罩）
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), glassMat(0xffe8b5));
  dome.scale.set(1.02, 0.92, 0.7);
  dome.position.set(0, 0.16, 0.36);
  dome.renderOrder = 3;
  model.add(dome);

  // 小猪机长
  const pig = new THREE.Group();
  pig.position.set(0, 0.08, 0.42);
  model.add(pig);
  sphere(pig, 0.29, [0, 0, 0.08], pink, [1.05, 0.98, 0.9]);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 3), pinkDark);
    ear.position.set(sx * 0.19, 0.19, 0.16);
    ear.rotation.set(0.2, 0, sx * -0.5);
    pig.add(ear);
  }
  // 猪鼻
  sphere(pig, 0.11, [0, -0.16, 0.3], pinkDark, [1.15, 0.8, 0.7]);
  smallSphere(pig, 0.022, [-0.035, -0.17, 0.37], dark);
  smallSphere(pig, 0.022, [0.035, -0.17, 0.37], dark);
  for (const sx of [-1, 1]) {
    smallSphere(pig, 0.032, [sx * 0.1, 0.02, 0.34], paint(0x201a20));
    smallSphere(pig, 0.011, [sx * 0.11, 0.035, 0.37], paint(0xffffff));
  }
  // 飞行帽
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), leather());
  cap.position.set(0, 0.1, 0.1);
  pig.add(cap);
  const goggles = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 22), brass);
  goggles.rotation.x = Math.PI / 2.1;
  goggles.position.set(0, 0.15, 0.18);
  pig.add(goggles);

  // 侧发动机 + 螺旋桨
  const props = [];
  for (const sx of [-1, 1]) {
    const engine = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 6, 14), cream);
    engine.rotation.z = Math.PI / 2;
    engine.rotation.y = 0.15 * sx;
    engine.position.set(sx * 0.92, -0.42, 0.34);
    model.add(engine);
    const p = makeProp(model, { y: -0.95, z: 0.34, radius: 0.55, blades: 2, blur: true });
    p.group.position.set(sx * 0.92, -0.42, 0.34);
    p.group.scale.set(1, 0.9, 0.9);
    // 螺旋桨轴朝下（-Y）：旋转盘已是 XZ，需要让桨叶围绕 Y 轴即可
    props.push(p.group);
  }

  // 炸弹挂架
  for (const sx of [-1, 1]) {
    const rack = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 6), metal(0x8a8f9e));
    rack.position.set(sx * 0.5, -0.55, 0.1);
    model.add(rack);
    const bomb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), burgundy);
    bomb.scale.set(1, 1.4, 1);
    bomb.position.set(sx * 0.5, -0.8, 0.1);
    model.add(bomb);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.2, 4), cream);
    fin.position.set(sx * 0.5, -1.0, 0.1);
    fin.rotation.z = Math.PI;
    model.add(fin);
  }

  // 吊绳
  const ropeMat = metal(0x6b5a48);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.15, 5), ropeMat);
      rope.position.set(sx * 0.3, 0.32, 0.4 + sz * 0.16);
      rope.rotation.z = sx * 0.13;
      model.add(rope);
    }
  }

  // 尾灯
  smallSphere(model, 0.06, [0, -0.95, 0.2], glowMat(0xff6b5a, 2.6));

  root.userData.refs.props = props;
  root.userData.refs.muzzles = [new THREE.Vector3(0, -0.7, 0.2)];
  return root;
}

/* ================================================================ 敌机 2：猫咪王牌战机 */

export function createCatAce() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  root.userData.refs = { model };

  const blue = paint(0x4aa3e8);
  const navy = paint(0x265f98);
  const cream = paint(0xfff1d6);
  const cyan = glowMat(0x8ff5ff, 2.8);
  const dark = paint(0x263341);
  const fur = paint(0xa9b6c9);
  const furDark = paint(0x71819b);
  const glass = glassMat(0x9fe6ff);

  // 机身（细长流线）
  const body = lathe([
    [0, -1.35], [0.1, -1.28], [0.2, -1.05], [0.28, -0.6],
    [0.33, -0.1], [0.34, 0.4], [0.28, 0.85], [0.18, 1.12], [0, 1.22]
  ], blue, 32);
  body.scale.set(0.92, 1, 0.82);
  model.add(body);

  // 机鼻
  const nose = lathe([[0, 0], [0.24, 0.03], [0.29, 0.18], [0.18, 0.4], [0, 0.46]], navy, 24);
  nose.position.y = 1.08;
  nose.scale.set(0.92, 1, 0.82);
  model.add(nose);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 16), metal(0xdfe6ef));
  cone.rotation.x = Math.PI / 2;
  cone.position.set(0, 1.45, 0);
  model.add(cone);

  // 三角翼
  const wing = new THREE.Shape();
  wing.moveTo(0.16, -0.68);
  wing.bezierCurveTo(0.85, -0.5, 1.5, -0.16, 1.72, 0.26);
  wing.quadraticCurveTo(1.2, 0.36, 0.7, 0.44);
  wing.quadraticCurveTo(0.36, 0.5, 0.16, 0.36);
  wing.closePath();
  const wg = extrude(wing, 0.11, 0.035);
  const wr = new THREE.Mesh(wg, blue);
  wr.position.set(0, -0.06, 0.1);
  model.add(wr);
  const wl = wr.clone();
  wl.scale.x = -1;
  model.add(wl);

  // 翼上奶油条纹
  const s = new THREE.Shape();
  s.moveTo(0.6, -0.5);
  s.bezierCurveTo(1.0, -0.38, 1.36, -0.1, 1.52, 0.2);
  s.quadraticCurveTo(1.28, 0.24, 1.16, 0.2);
  s.bezierCurveTo(1.0, -0.06, 0.78, -0.24, 0.56, -0.3);
  s.closePath();
  const sg = extrude(s, 0.026, 0.01);
  const sr = new THREE.Mesh(sg, cream);
  sr.position.set(0, -0.06, 0.22);
  model.add(sr);
  const sl = sr.clone();
  sl.scale.x = -1;
  model.add(sl);

  // 鸭翼
  for (const sx of [-1, 1]) {
    const canard = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 5, 10), cream);
    canard.rotation.z = Math.PI / 2;
    canard.rotation.y = sx * 0.3;
    canard.position.set(sx * 0.42, 0.58, 0.1);
    model.add(canard);
  }

  // 座舱
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 12), glass);
  dome.scale.set(0.9, 1.25, 0.75);
  dome.position.set(0, 0.2, 0.28);
  dome.renderOrder = 4;
  model.add(dome);
  const sill = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.032, 6, 22), metal(0xdfe6ef));
  sill.rotation.x = Math.PI / 2;
  sill.position.set(0, 0.08, 0.26);
  sill.scale.set(0.92, 1.25, 1);
  model.add(sill);

  // 猫咪飞行员
  const cat = new THREE.Group();
  cat.position.set(0, 0.06, 0.3);
  model.add(cat);
  sphere(cat, 0.26, [0, 0, 0.1], fur, [1, 1, 0.9]);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.2, 4), furDark);
    ear.position.set(sx * 0.16, 0.22, 0.08);
    ear.rotation.z = sx * -0.25;
    cat.add(ear);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), pinkMat());
    inner.position.set(sx * 0.16, 0.22, 0.12);
    cat.add(inner);
  }
  for (const sx of [-1, 1]) {
    smallSphere(cat, 0.032, [sx * 0.09, 0.02, 0.3], paint(0x203040));
    smallSphere(cat, 0.011, [sx * 0.1, 0.035, 0.325], paint(0xffffff));
  }
  smallSphere(cat, 0.03, [0, -0.06, 0.33], paint(0xe48a95));
  // 护目镜推到额头
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), glassMat(0xffb85e));
    lens.position.set(sx * 0.085, 0.11, 0.27);
    lens.rotation.x = -0.6;
    cat.add(lens);
  }

  // 双垂尾
  for (const sx of [-1, 1]) {
    const finShape = new THREE.Shape();
    finShape.moveTo(-0.34, 0);
    finShape.bezierCurveTo(-0.3, 0.46, -0.08, 0.66, 0.1, 0.74);
    finShape.quadraticCurveTo(0.22, 0.5, 0.24, 0.24);
    finShape.lineTo(0.28, 0);
    finShape.closePath();
    const fin = new THREE.Mesh(sidePlate(finShape, 0.07, 0.018), navy);
    fin.position.set(sx * 0.36, -0.86, 0.18);
    fin.rotation.z = sx * 0.16;
    model.add(fin);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), cream);
    tip.position.set(sx * 0.46, -0.52, 0.9);
    model.add(tip);
  }

  // 双发喷口
  const nozzles = [];
  for (const sx of [-1, 1]) {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.4, 14), metal(0x4b5566));
    tube.rotation.x = Math.PI / 2;
    tube.position.set(sx * 0.26, -0.98, 0.06);
    model.add(tube);
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), cyan);
    core.position.set(sx * 0.26, -1.19, 0.06);
    core.rotation.x = Math.PI / 2;
    model.add(core);
    nozzles.push(core);
  }

  // 翼下导弹
  for (const sx of [-1, 1]) {
    for (const off of [-0.18, 0.18]) {
      const missile = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.34, 4, 8), cream);
      missile.rotation.x = Math.PI / 2;
      missile.position.set(sx * (0.78 + off), -0.32, -0.02);
      model.add(missile);
    }
  }

  root.userData.refs.nozzles = nozzles;
  root.userData.refs.muzzles = [new THREE.Vector3(0.55, 0.2, 0.2), new THREE.Vector3(-0.55, 0.2, 0.2)];
  return root;
}

/* ================================================================ 敌机 3：猫头鹰炮艇 */

let _leather = null;
function leather() {
  if (!_leather) _leather = paint(0x6b4630);
  return _leather;
}
let _pink = null;
function pinkMat() {
  if (!_pink) _pink = paint(0xf3a8a0);
  return _pink;
}

export function createOwlGunship() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  root.userData.refs = { model };

  const purple = paint(0x8f6bd8);
  const purpleDark = paint(0x5c3f9e);
  const cream = paint(0xfff0d0);
  const brass = metal(0xdfb056);
  const steel = metal(0x6a7183);
  const teal = glowMat(0x5fe0c8, 2.0);
  const feather = paint(0xcbb6f0);
  const yellow = paint(0xffce4f);

  // 机身
  const body = lathe([
    [0, -1.15], [0.12, -1.08], [0.26, -0.86], [0.35, -0.42],
    [0.4, 0.08], [0.36, 0.55], [0.24, 0.82], [0, 0.94]
  ], purple, 30);
  body.scale.set(1, 1, 0.92);
  model.add(body);
  // 侧装甲
  for (const sx of [-1, 1]) {
    const armor = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.9, 5, 12), purpleDark);
    armor.rotation.x = Math.PI / 2;
    armor.position.set(sx * 0.34, -0.18, 0.04);
    model.add(armor);
  }

  // 短翼
  const w = new THREE.Shape();
  w.moveTo(0.24, -0.38);
  w.bezierCurveTo(0.7, -0.46, 1.1, -0.34, 1.26, -0.1);
  w.quadraticCurveTo(1.32, 0.06, 1.16, 0.18);
  w.bezierCurveTo(0.78, 0.26, 0.42, 0.24, 0.24, 0.18);
  w.closePath();
  const wg = extrude(w, 0.14, 0.04);
  const wr = new THREE.Mesh(wg, purple);
  wr.position.set(0, 0.05, 0.12);
  model.add(wr);
  const wl = wr.clone();
  wl.scale.x = -1;
  model.add(wl);
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.46, 5, 10), steel);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx * 1.02, 0.02, 0.04);
    model.add(pod);
  }

  // 顶部主旋翼
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.02, 0.72);
  model.add(rotor);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 10), steel);
  mast.position.z = 0.25;
  rotor.add(mast);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), brass);
  hub.position.z = 0.5;
  rotor.add(hub);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(
      extrude(bladeShape(1.5, 0.22), 0.035, 0.012, 10),
      cream
    );
    blade.rotation.x = Math.PI / 2;
    blade.rotation.y = (i / 3) * Math.PI * 2;
    blade.position.z = 0.5;
    rotor.add(blade);
  }
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 3.3),
    new THREE.MeshBasicMaterial({
      map: propBlurTexture(), transparent: true, opacity: 0.28,
      depthWrite: false, side: THREE.DoubleSide
    })
  );
  disc.rotation.x = Math.PI / 2;
  disc.position.z = 0.52;
  rotor.add(disc);
  root.userData.refs.rotor = rotor;

  // 座舱与猫头鹰
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), glassMat(0xd9ccff));
  dome.scale.set(1.0, 1.15, 0.78);
  dome.position.set(0, 0.42, 0.34);
  dome.renderOrder = 4;
  model.add(dome);
  const owl = new THREE.Group();
  owl.position.set(0, 0.36, 0.42);
  model.add(owl);
  sphere(owl, 0.3, [0, 0, 0.08], feather, [1.1, 1, 0.85]);
  // 耳羽
  for (const sx of [-1, 1]) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), feather);
    tuft.position.set(sx * 0.18, 0.24, 0.05);
    tuft.rotation.z = sx * -0.3;
    owl.add(tuft);
  }
  // 大眼睛
  const eyeTex = eyeTexture("#f2a93b", false);
  for (const sx of [-1, 1]) {
    sphere(owl, 0.13, [sx * 0.14, 0.03, 0.23], paint(0xfff6de));
    decal(owl, eyeTex, 0.22, 0.22, [sx * 0.14, 0.03, 0.36]);
  }
  // 喙
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), yellow);
  beak.rotation.x = Math.PI / 2.2;
  beak.position.set(0, -0.13, 0.36);
  owl.add(beak);
  // 护目镜
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.025, 6, 22), leather());
  strap.rotation.x = Math.PI / 2.2;
  strap.position.set(0, 0.06, 0.12);
  owl.add(strap);

  // 机鼻双炮
  const barrels = [];
  for (const sx of [-1, 1]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.72, 10), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(sx * 0.24, 0.85, 0.02);
    model.add(barrel);
    const tip = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 6, 14), teal);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(sx * 0.24, 1.18, 0.02);
    model.add(tip);
    barrels.push(tip);
  }

  // 尾梁 + 尾桨
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 0.9, 10), purple);
  boom.rotation.x = Math.PI / 2;
  boom.position.set(0, -1.35, 0.12);
  model.add(boom);
  const tailFinShape = new THREE.Shape();
  tailFinShape.moveTo(-0.26, 0);
  tailFinShape.bezierCurveTo(-0.2, 0.36, -0.04, 0.5, 0.1, 0.56);
  tailFinShape.quadraticCurveTo(0.2, 0.36, 0.22, 0.16);
  tailFinShape.lineTo(0.24, 0);
  tailFinShape.closePath();
  const tf = new THREE.Mesh(sidePlate(tailFinShape, 0.07, 0.02), purpleDark);
  tf.position.set(0, -1.5, 0.28);
  model.add(tf);
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.15, -1.66, 0.4);
  model.add(tailRotor);
  for (let i = 0; i < 2; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.08), cream);
    blade.rotation.z = i * Math.PI / 2;
    tailRotor.add(blade);
  }
  root.userData.refs.rotor = rotor;
  root.userData.refs.tailRotor = tailRotor;
  root.userData.refs.barrels = barrels;
  root.userData.refs.muzzles = [new THREE.Vector3(0.24, 1.2, 0.05), new THREE.Vector3(-0.24, 1.2, 0.05)];
  return root;
}

/* ================================================================ BOSS：野猪男爵飞艇 */

export function createBoss() {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const burgundy = paint(0xa33b45);
  const burgundyDark = paint(0x6f2833);
  const brass = metal(0xdfa947);
  const cream = paint(0xfff0cf);
  const wood = paint(0x7b4b32);
  const steel = metal(0x5b6274);
  const glow = glowMat(0xffb347, 3.2);
  const glowHot = glowMat(0xfff0a8, 4.5);

  // 主气囊：沿 Y 生成再横放
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(1.9, 40, 28),
    standard(0xffffff, {
      map: stripeTexture("#a33b45", "#fff0cf", "#d9a24a", 12),
      roughness: 0.55, metalness: 0.08, envMapIntensity: 0.5
    }));
  balloon.scale.set(2.35, 1.0, 1.02);
  balloon.position.z = 0.9;
  model.add(balloon);

  // 黄铜鼻锥（左右）
  for (const sx of [-1, 1]) {
    const nose = lathe([[0, 0], [0.3, 0.06], [0.42, 0.22], [0.3, 0.44], [0, 0.5]], brass, 24);
    nose.rotation.z = sx * Math.PI / 2;
    nose.position.set(sx * 4.35, 0, 0.9);
    nose.scale.set(1, 1, 0.95);
    model.add(nose);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 16), steel);
    spike.rotation.z = sx * -Math.PI / 2;
    spike.position.set(sx * 4.95, 0, 0.9);
    model.add(spike);
  }

  // 气囊环箍
  for (let i = -2; i <= 2; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.87, 0.055, 8, 40), brass);
    ring.rotation.y = Math.PI / 2;
    ring.scale.set(1.0, 1.02, 1.02);
    ring.position.set(i * 1.5, 0, 0.9);
    model.add(ring);
  }

  // 顶部尾鳍
  for (const ang of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.9, 0.85), burgundyDark);
    fin.position.set(Math.cos(ang) * 4.25, Math.sin(ang) * 1.55, 0.9 + Math.sin(ang) * 0.3);
    fin.rotation.z = ang;
    model.add(fin);
  }

  // 舰桥 / 吊舱：面向屏幕下方（-Y）
  const gondola = lathe([
    [0, -1.55], [0.35, -1.42], [0.65, -1.05], [0.78, -0.4],
    [0.76, 0.5], [0.56, 1.2], [0.3, 1.5], [0, 1.56]
  ], wood, 30);
  gondola.rotation.x = Math.PI / 2;
  gondola.position.set(0, -0.3, 2.05);
  gondola.scale.set(1.0, 1.0, 0.55);
  model.add(gondola);

  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 2.1, 0.3, 24), brass);
  deck.position.set(0, -0.1, 2.55);
  model.add(deck);

  // 舰桥玻璃罩
  const bridge = new THREE.Mesh(new THREE.SphereGeometry(0.95, 22, 14), glassMat(0xffdca8));
  bridge.scale.set(1.35, 0.95, 0.72);
  bridge.position.set(0, 0.1, 3.0);
  bridge.renderOrder = 5;
  model.add(bridge);
  const bridgeRim = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 30), brass);
  bridgeRim.rotation.x = Math.PI / 2;
  bridgeRim.position.set(0, -0.1, 3.0);
  bridgeRim.scale.set(1, 0.85, 1);
  model.add(bridgeRim);

  // 野猪船长
  const boar = new THREE.Group();
  boar.position.set(0, 0.1, 3.1);
  model.add(boar);
  const fur = paint(0x6c4a3c);
  const furLight = paint(0x9a6b4f);
  const snout = paint(0xe0a58e);
  sphere(boar, 0.6, [0, 0, 0.2], fur, [1.1, 1.05, 0.95]);
  // 耳朵
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.36, 4), fur);
    ear.position.set(sx * 0.45, 0.4, 0.22);
    ear.rotation.z = sx * -0.4;
    boar.add(ear);
  }
  // 猪鼻
  sphere(boar, 0.26, [0, -0.2, 0.62], snout, [1.2, 0.82, 0.85]);
  smallSphere(boar, 0.045, [-0.08, -0.22, 0.81], burgundyDark);
  smallSphere(boar, 0.045, [0.08, -0.22, 0.81], burgundyDark);
  // 獠牙
  for (const sx of [-1, 1]) {
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.3, 8), paint(0xfff6de));
    tusk.position.set(sx * 0.24, -0.34, 0.65);
    tusk.rotation.set(0.3, 0, sx * 0.5);
    boar.add(tusk);
  }
  // 眼睛 + 单片眼镜
  for (const sx of [-1, 1]) {
    smallSphere(boar, 0.062, [sx * 0.24, 0.12, 0.65], paint(0x1d1a20));
    smallSphere(boar, 0.02, [sx * 0.26, 0.15, 0.7], paint(0xffffff));
  }
  const monocle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 18), brass);
  monocle.position.set(0.25, 0.12, 0.73);
  boar.add(monocle);
  // 船长帽
  const cap = lathe([[0, 0], [0.5, 0.02], [0.55, 0.1], [0.5, 0.2], [0, 0.22]], burgundyDark, 24);
  cap.position.set(0, 0.36, 0.2);
  boar.add(cap);
  const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.045, 6, 26), brass);
  capBand.rotation.x = Math.PI / 2;
  capBand.position.set(0, 0.38, 0.2);
  boar.add(capBand);
  const badge = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), glowHot);
  badge.position.set(0, 0.38, 0.66);
  boar.add(badge);

  // 能量核心
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, 0.55, 1.55);
  model.add(coreGroup);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 18), glow);
  coreGroup.add(core);
  const coreShell = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.06, 8, 30), brass);
  coreShell.rotation.x = Math.PI / 2;
  coreGroup.add(coreShell);
  const coreShell2 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 8, 30), steel);
  coreShell2.rotation.set(0.6, 0.4, 0);
  coreGroup.add(coreShell2);
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    color: 0xffb347, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  coreGlow.scale.set(3.2, 3.2, 1);
  coreGroup.add(coreGlow);

  // 炮塔 ×3
  const turrets = [];
  const turretPos = [
    [-2.6, 0.9, 2.3], [2.6, 0.9, 2.3], [0, -2.0, 1.9]
  ];
  for (const p of turretPos) {
    const g = new THREE.Group();
    g.position.set(p[0], p[1], p[2]);
    model.add(g);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), burgundyDark);
    shell.scale.set(1, 1, 0.8);
    g.add(shell);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.06, 6, 22), brass);
    band.rotation.x = Math.PI / 2;
    g.add(band);
    for (const sx of [-1, 1]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.85, 10), steel);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(sx * 0.16, -0.55, 0.08);
      g.add(barrel);
      const tipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glowHot);
      tipGlow.position.set(sx * 0.16, -0.98, 0.08);
      g.add(tipGlow);
    }
    turrets.push(g);
  }

  // 两侧推进器
  const props = [];
  for (const sx of [-1, 1]) {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.25, 8, 16), brass);
    pod.rotation.z = Math.PI / 2;
    pod.position.set(sx * 2.8, -1.15, 1.2);
    model.add(pod);
    const p = makeProp(model, { y: 0, z: 0, radius: 0.85, blades: 3, blur: true });
    p.group.position.set(sx * 3.65, -1.15, 1.2);
    p.group.rotation.z = Math.PI / 2;
    props.push(p.group);
  }

  // 甲板栏杆与旗帜
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.25, 5), brass);
    post.position.set(Math.cos(a) * 1.9, -0.2, 2.6 + Math.sin(a) * 0.5);
    model.add(post);
  }
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.5, 6), brass);
    pole.position.set(sx * 1.7, 0.35, 3.1);
    model.add(pole);
    const flagShape = new THREE.Shape();
    flagShape.moveTo(0, 0);
    flagShape.bezierCurveTo(-0.5, 0.1, -0.85, 0.05, -1.05, -0.1);
    flagShape.bezierCurveTo(-0.7, -0.28, -0.4, -0.34, 0, -0.3);
    flagShape.closePath();
    const flag = new THREE.Mesh(extrude(flagShape, 0.02, 0.01), paint(0xffd35e));
    flag.position.set(sx * 1.7, 0.9, 3.1);
    flag.rotation.y = sx * 0.2;
    model.add(flag);
  }

  // 铆钉装饰
  for (const z of [0.2, 1.6]) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      smallSphere(model, 0.05, [Math.cos(a) * 4.1, Math.sin(a) * 1.55, z], brass);
    }
  }

  root.userData.refs = {
    core, coreGlow, coreShell, coreShell2, turrets, props, bridge, boar,
    materials: { glow }
  };
  root.userData.refs.muzzles = [
    new THREE.Vector3(0, -1.4, 2.2),
    new THREE.Vector3(-2.6, 0.1, 2.5),
    new THREE.Vector3(2.6, 0.1, 2.5)
  ];
  return root;
}

/* ================================================================ 补给舱 */

export function createPickup(kind) {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const isShield = kind === "shield";
  const shell = paint(isShield ? 0x58c8f5 : 0xff8a4e);
  const shellDeep = paint(isShield ? 0x2a7fb8 : 0xc45328);
  const cream = paint(0xfff4dc);
  const brass = metal(0xe8bd63);
  const glow = glowMat(isShield ? 0x9ff5ff : 0xffd36a, 2.6);

  // 糖果胶囊外壳
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.5, 8, 20), shell);
  body.rotation.z = Math.PI / 2;
  model.add(body);
  // 两端奶油盖
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), cream);
    cap.rotation.z = sx * -Math.PI / 2;
    cap.position.x = sx * 0.25;
    model.add(cap);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 6, 22), brass);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = sx * 0.2;
    model.add(ring);
  }
  // 玻璃窗
  const window = new THREE.Mesh(new THREE.CircleGeometry(0.33, 22), glassMat(isShield ? 0xbff7ff : 0xffe3a8));
  window.position.z = 0.36;
  model.add(window);
  // 图标：盾牌 / 翼形星
  if (isShield) {
    const s = new THREE.Shape();
    s.moveTo(0, 0.28);
    s.bezierCurveTo(0.13, 0.28, 0.22, 0.2, 0.22, 0.08);
    s.bezierCurveTo(0.22, -0.1, 0.08, -0.24, 0, -0.3);
    s.bezierCurveTo(-0.08, -0.24, -0.22, -0.1, -0.22, 0.08);
    s.bezierCurveTo(-0.22, 0.2, -0.13, 0.28, 0, 0.28);
    s.closePath();
    const shield = new THREE.Mesh(extrude(s, 0.06, 0.015), glow);
    shield.position.z = 0.4;
    model.add(shield);
    const star = new THREE.Mesh(extrude(starShape(0.11, 0.05), 0.03, 0.01), cream);
    star.position.z = 0.46;
    model.add(star);
  } else {
    const badge = new THREE.Mesh(extrude(starShape(0.2, 0.09), 0.06, 0.02), glow);
    badge.position.z = 0.4;
    model.add(badge);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 4, 8), cream);
      wing.rotation.z = Math.PI / 2 + sx * 0.4;
      wing.position.set(sx * 0.24, -0.02, 0.42);
      model.add(wing);
    }
  }
  // 顶部小气球/螺旋桨，让补给更像飞行道具
  const prop = makeProp(model, { y: 0, z: 0.1, radius: 0.3, blades: 2, blur: false, material: brass });
  prop.group.position.set(0, 0.62, 0.1);
  prop.group.scale.setScalar(0.7);
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 4), brass);
  string.position.set(0, 0.45, 0.1);
  model.add(string);
  // 光晕 Sprite
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(),
    color: isShield ? 0x9ff5ff : 0xffd36a,
    transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  halo.scale.set(2.6, 2.6, 1);
  halo.position.z = -0.12;
  model.add(halo);

  root.userData.refs = { body, window, halo, prop: prop.group, icon: glow };
  root.userData.kind = kind;
  return root;
}

/* ================================================================ 弹型光点 */
/**
 * 临时子弹形态的拾取光球：一颗会自转的水晶核心 + 玻璃外壳 + 光环 +
 * 环绕小点 + 叠加辉光。四种形态各有各的轮廓，纯发光体，不带机身。
 */
const ORB_STYLE = {
  laser: { color: 0x6ff2ff, rim: 0xd6fdff, spin: 5.2, facets: "octa", spikes: 0 },
  homing: { color: 0xc58cff, rim: 0xf0e0ff, spin: 2.4, facets: "comet", spikes: 3 },
  plasma: { color: 0x6dff9f, rim: 0xd8ffdd, spin: 1.6, facets: "bubbles", spikes: 4 },
  frost: { color: 0xa8e4ff, rim: 0xffffff, spin: 3.1, facets: "flake", spikes: 6 }
};

export function createOrb(kind) {
  const st = ORB_STYLE[kind] || ORB_STYLE.laser;
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const glow = glowMat(st.color, 3.4);
  const rim = glowMat(st.rim, 4.4);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: st.rim, transparent: true, opacity: 0.2, roughness: 0.05,
    metalness: 0, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide
  });

  // 核心轮廓
  let core;
  if (st.facets === "octa") {
    core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), glow);
    core.scale.set(0.62, 1.5, 0.62);
  } else if (st.facets === "comet") {
    core = new THREE.Group();
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), glow);
    core.add(head);
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.16 - i * 0.04, 0.34, 10), rim);
      t.position.y = -0.34 - i * 0.22;
      core.add(t);
    }
  } else if (st.facets === "bubbles") {
    core = new THREE.Group();
    core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), glow));
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), rim);
      const a = (i / 4) * Math.PI * 2;
      b.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0.1);
      core.add(b);
    }
  } else {
    core = new THREE.Group();
    core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), glow));
    for (let i = 0; i < 6; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 6), rim);
      const a = (i / 6) * Math.PI * 2;
      spike.position.set(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0);
      spike.rotation.z = a - Math.PI / 2;
      core.add(spike);
    }
  }
  model.add(core);

  // 玻璃外壳 + 两道能量环
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.66, 20, 14), shellMat);
  model.add(shell);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.035, 6, 28), rim);
  ringA.rotation.x = Math.PI / 2.4;
  model.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.028, 6, 24), glow);
  ringB.rotation.set(0.9, 0.4, 0.6);
  model.add(ringB);

  // 环绕小光点
  const satellites = [];
  for (let i = 0; i < st.spikes; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), rim);
    model.add(s);
    satellites.push(s);
  }

  // 叠加辉光 + 星芒
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: st.color, transparent: true, opacity: 0.62,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  halo.scale.set(3.1, 3.1, 1);
  model.add(halo);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({
    map: starFlashTexture(), color: st.rim, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  flash.scale.set(1.5, 1.5, 1);
  model.add(flash);

  root.userData.refs = { core, shell, ringA, ringB, satellites, halo, flash, spin: st.spin };
  root.userData.kind = kind;
  return root;
}

/* ================================================================ 子弹外观 */
/** 每种弹型一套共享发光材质（同色同参，缓存复用） */
const bulletMatCache = new Map();
function bulletMat(core, hot, intensity) {
  const key = core + "/" + hot + "/" + intensity;
  if (bulletMatCache.has(key)) return bulletMatCache.get(key);
  const m = new THREE.MeshStandardMaterial({
    color: core, emissive: hot, emissiveIntensity: intensity,
    roughness: 0.22, metalness: 0.05
  });
  bulletMatCache.set(key, m);
  return m;
}

export const BULLET_LOOK = {
  default: { core: 0xffb347, hot: 0xff6a2a, glow: 0xff9d4a, star: 0xffe6a8, intensity: 1.8 },
  laser: { core: 0xe4feff, hot: 0x5ce6ff, glow: 0x6ff2ff, star: 0xffffff, intensity: 3.2 },
  homing: { core: 0xefdcff, hot: 0xa86bff, glow: 0xc58cff, star: 0xf4e8ff, intensity: 2.6 },
  plasma: { core: 0xdcffdd, hot: 0x49ff92, glow: 0x6dff9f, star: 0xe8ffe8, intensity: 2.8 },
  frost: { core: 0xf0fbff, hot: 0x7ccfff, glow: 0xa8e4ff, star: 0xffffff, intensity: 2.4 }
};

const BULLET_GEO = {};
function bulletGeo(kind) {
  if (BULLET_GEO[kind]) return BULLET_GEO[kind];
  let g;
  if (kind === "beam") g = new THREE.BoxGeometry(0.1, 1, 0.07);
  else if (kind === "orb") g = new THREE.SphereGeometry(0.14, 12, 9);
  else if (kind === "plasma") g = new THREE.IcosahedronGeometry(0.34, 1);
  else if (kind === "shard") g = new THREE.OctahedronGeometry(0.2, 0);
  else g = new THREE.CapsuleGeometry(0.08, 0.32, 6, 12);
  BULLET_GEO[kind] = g;
  return g;
}

/**
 * 一条子弹的全部可选外观，挂在同一个 Group 下，由引擎按弹型切换可见性。
 * 对象池只建一次，颜色/缩放每次发射时改写。
 */
export function createBulletRig(tex) {
  const group = new THREE.Group();
  const parts = {};
  const mk = (shape, geoKind, scale) => {
    const m = new THREE.Mesh(bulletGeo(geoKind), bulletMaterialFor("default"));
    if (shape === "beam") m.scale.set(1, scale[1], 1);
    else if (scale) m.scale.setScalar(scale[0]);
    if (geoKind === "capsule") m.rotation.x = Math.PI / 2;
    if (geoKind === "shard") m.scale.set(0.62, 1.7, 0.62);
    m.visible = false;
    parts[shape] = m;
    group.add(m);
    return m;
  };
  mk("capsule", "capsule");
  mk("beam", "beam", [1, 2.6]);
  mk("comet", "orb");
  mk("plasma", "plasma");
  mk("shard", "shard");

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex.glow, color: 0xff9d4a, transparent: true, opacity: 0.6,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  glow.scale.set(0.52, 0.86, 1);
  glow.position.z = 0.04;
  glow.visible = false;
  group.add(glow);

  const star = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex.star, color: 0xffe6a8, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false
  }));
  star.scale.set(0.44, 0.64, 1);
  star.position.z = 0.1;
  star.visible = false;
  group.add(star);

  group.visible = false;
  return { group, parts, glow, star };
}

/** 按弹型取材质 */
export function bulletMaterialFor(shape) {
  const look = BULLET_LOOK[shape] || BULLET_LOOK.default;
  return bulletMat(look.core, look.hot, look.intensity);
}
export function bulletLook(shape) {
  return BULLET_LOOK[shape] || BULLET_LOOK.default;
}

export function starShape(outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

/* ================================================================ 浮空岛 */

export function createIsland(seed = 1, opts = {}) {
  const rand = (() => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  })();
  const root = new THREE.Group();
  const scale = opts.scale || 1;
  const grassBase = opts.grass || 0x8fd06a;
  const grass = new THREE.MeshStandardMaterial({
    map: grassTexture("#" + grassBase.toString(16).padStart(6, "0"), seed),
    color: 0xffffff, roughness: 0.86, metalness: 0.02, envMapIntensity: 0.25
  });
  const grassDeep = paint(0x5fae56);
  const soil = new THREE.MeshStandardMaterial({
    map: soilTexture("#b9825d", seed + 4),
    color: 0xffffff, roughness: 0.9, metalness: 0.02, envMapIntensity: 0.2
  });
  const rock = new THREE.MeshStandardMaterial({
    color: 0x9c8f9e, roughness: 0.78, metalness: 0.04, flatShading: true
  });
  const rockDark = paint(0x6c6074);
  const trunk = paint(0x8a5b3c);
  const leaf = paint(opts.leaf || 0x67c46a);
  const leafLight = paint(0x9be08a);
  const cream = paint(0xfff1d2);
  const brass = metal(0xf0b552);

  // 岛体：不规则 12 边形挤出
  const topShape = new THREE.Shape();
  const R = 3.6;
  const N = 14;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const r = R * (0.86 + rand() * 0.18);
    pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.72]);
  }
  topShape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i <= N; i++) {
    const p = pts[i % N];
    const prev = pts[(i - 1) % N];
    const cx = (prev[0] + p[0]) / 2;
    const cy = (prev[1] + p[1]) / 2;
    topShape.quadraticCurveTo(cx * 1.05, cy * 1.05, p[0], p[1]);
  }
  const topGeo = extrude(topShape, 0.5, 0.22, 20);
  const top = new THREE.Mesh(topGeo, grass);
  top.position.z = 0.1;
  root.add(top);
  // 草沿：略大一圈的深绿边，制造层叠轮廓
  const rim = new THREE.Mesh(topGeo.clone(), grassDeep);
  rim.scale.set(1.045, 1.045, 0.7);
  rim.position.z = 0.02;
  root.add(rim);
  // 圆润草丘
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2;
    const d = 1.1 + rand() * 1.7;
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.42 + rand() * 0.34, 14, 10), grass);
    mound.position.set(Math.cos(a) * d, Math.sin(a) * d * 0.66, 0.28);
    mound.scale.set(1.1, 0.95, 0.42);
    root.add(mound);
  }
  // 零散岩石
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    const d = 1.4 + rand() * 1.6;
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.16 + rand() * 0.2, 8, 6), rand() > 0.5 ? rock : rockDark);
    r.position.set(Math.cos(a) * d, Math.sin(a) * d * 0.6, 0.36);
    r.scale.set(1, 0.8, 0.6);
    root.add(r);
  }

  // 土层
  const soilMesh = new THREE.Mesh(extrude(topShape, 0.9, 0.18, 20), soil);
  soilMesh.position.z = -0.58;
  soilMesh.scale.set(0.92, 0.92, 1);
  root.add(soilMesh);

  // 下方倒悬岩体
  const under = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const r = (1.2 - i * 0.16) * (0.7 + rand() * 0.3);
    const rockMesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), i % 2 ? rock : rockDark);
    rockMesh.position.set((rand() - 0.5) * 1.7, (rand() - 0.5) * 1.2, -1.0 - i * 0.62);
    rockMesh.scale.set(1, 0.9, 1.25);
    under.add(rockMesh);
  }
  root.add(under);

  // 瀑布
  let waterfall = null;
  if (opts.waterfall) {
    const wtex = waterfallTexture();
    const mat = new THREE.MeshBasicMaterial({
      map: wtex, transparent: true, opacity: 0.9,
      depthWrite: false, side: THREE.DoubleSide
    });
    wtex.wrapS = THREE.RepeatWrapping;
    wtex.wrapT = THREE.RepeatWrapping;
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.2), mat);
    fall.position.set(opts.fallX || 1.2, 0, -1.6);
    fall.rotation.x = 0.12;
    root.add(fall);
    waterfall = { mesh: fall, tex: wtex };
    // 底部水雾
    for (let i = 0; i < 4; i++) {
      const mist = new THREE.Mesh(new THREE.SphereGeometry(0.4 + rand() * 0.2, 8, 6), new THREE.MeshBasicMaterial({
        color: 0xe8fbff, transparent: true, opacity: 0.22, depthWrite: false
      }));
      mist.position.set(fall.position.x + (rand() - 0.5) * 0.8, -0.2, -3.2 - rand() * 0.5);
      root.add(mist);
    }
  }

  // 树木
  const treeCount = 3 + Math.floor(rand() * 3);
  for (let i = 0; i < treeCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = 1.2 + rand() * 1.3;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d * 0.62;
    const h = 0.7 + rand() * 0.6;
    const trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 7), trunk);
    trunkMesh.position.set(x, y, 0.3 + h / 2);
    root.add(trunkMesh);
    for (let j = 0; j < 3; j++) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.42 + rand() * 0.16, 10, 8), j === 2 ? leafLight : leaf);
      blob.position.set(x + (rand() - 0.5) * 0.3, y + (rand() - 0.5) * 0.3, 0.3 + h + j * 0.2);
      blob.scale.set(1, 0.9, 0.9);
      root.add(blob);
    }
  }

  // 风车小屋
  let windmill = null;
  if (opts.windmill) {
    const wm = new THREE.Group();
    wm.position.set(-1.1, 0.7, 0.4);
    wm.scale.setScalar(0.9);
    root.add(wm);
    const tower = lathe([[0.6, 0], [0.5, 0.7], [0.42, 1.4], [0.36, 1.9], [0, 2.0]], cream, 18);
    wm.add(tower);
    const roof = lathe([[0, 0], [0.55, 0.05], [0.6, 0.2], [0, 0.9]], paint(0xe25a4c), 18);
    roof.position.z = 1.95;
    wm.add(roof);
    const hub = new THREE.Group();
    hub.position.set(0, -0.5, 2.1);
    wm.add(hub);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.05), cream);
      blade.position.y = 0.75;
      const arm = new THREE.Group();
      arm.rotation.z = (i / 4) * Math.PI * 2;
      arm.add(blade);
      hub.add(arm);
    }
    smallSphere(wm, 0.14, [0, -0.5, 2.16], brass);
    windmill = hub;
    // 小屋
    const house = new THREE.Group();
    house.position.set(1.2, -0.7, 0.35);
    house.scale.setScalar(0.7);
    root.add(house);
    const walls = lathe([[0.55, 0], [0.58, 0.5], [0.5, 0.9], [0, 0.95]], paint(0xffe7c2), 18);
    house.add(walls);
    const houseRoof = lathe([[0, 0], [0.65, 0.08], [0.52, 0.45], [0, 0.7]], paint(0x5aa7c9), 18);
    houseRoof.position.z = 0.9;
    house.add(houseRoof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.4), trunk);
    door.position.set(0, -0.46, 0.25);
    house.add(door);
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.09, 12), glowMat(0xffd36a, 1.8));
      win.position.set(sx * 0.28, -0.4, 0.35);
      win.rotation.x = -0.1;
      house.add(win);
    }
  }

  // 花丛
  const petals = [0xff8c9e, 0xffd45e, 0xa28cf0];
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * 2.6;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d * 0.7;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.08 + rand() * 0.06, 7, 5), paint(petals[i % 3]));
    b.position.set(x, y, 0.38 + rand() * 0.1);
    root.add(b);
  }

  root.scale.setScalar(scale);
  root.userData.animated = { windmill, waterfall, baseRot: rand() * Math.PI * 2 };
  root.userData.radius = R * scale;
  return root;
}

/* ================================================================ 空中点缀 */

export function createBird() {
  const root = new THREE.Group();
  const bodyMat = paint(0xffffff);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), bodyMat);
  body.scale.set(0.8, 1.4, 0.8);
  root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), bodyMat);
  head.position.set(0, 0.18, 0.04);
  root.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 4), paint(0xffb347));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 0.24, 0.12);
  root.add(beak);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.28, 0.06, 0.62, -0.02, 0.86, -0.18);
  wingShape.bezierCurveTo(0.5, -0.24, 0.22, -0.2, 0, -0.06);
  wingShape.closePath();
  const wingGeo = extrude(wingShape, 0.03, 0.01);
  const wings = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(wingGeo, bodyMat);
    w.position.set(sx * 0.1, 0, 0);
    w.scale.x = sx;
    root.add(w);
    wings.push(w);
  }
  root.userData.wings = wings;
  return root;
}

export function createBalloon() {
  const root = new THREE.Group();
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18),
    standard(0xffffff, {
      map: stripeTexture("#f7c15c", "#fff0d0", "#e0775a", 21),
      roughness: 0.6, metalness: 0.03, envMapIntensity: 0.3
    }));
  balloon.scale.set(0.88, 1.12, 0.88);
  balloon.position.y = 1.2;
  root.add(balloon);
  const basket = lathe([[0.42, 0], [0.46, 0.18], [0.38, 0.5], [0, 0.52]], paint(0x9d6a42), 16);
  basket.position.y = -0.65;
  root.add(basket);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 4), paint(0x6d5038));
    rope.position.set(Math.cos(a) * 0.3, 0.35, Math.sin(a) * 0.3);
    rope.rotation.z = Math.cos(a) * 0.16;
    root.add(rope);
  }
  smallSphere(root, 0.1, [0, -0.2, 0.3], glowMat(0xffb347, 2));
  root.scale.setScalar(0.7);
  return root;
}

export function createNeutralAirship() {
  const root = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), paint(0xdfe7f2));
  hull.scale.set(2.1, 0.7, 0.7);
  root.add(hull);
  const gondola = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.9, 6, 12), paint(0xf4e2c4));
  gondola.rotation.z = Math.PI / 2;
  gondola.position.y = -0.72;
  root.add(gondola);
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.45), paint(0xd45a52));
    fin.position.set(sx * 1.9, 0.05, 0);
    fin.rotation.z = sx * 0.25;
    root.add(fin);
  }
  smallSphere(root, 0.06, [0, -0.4, 0.62], glowMat(0xffb347, 2));
  return root;
}
