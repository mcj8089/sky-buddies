/**
 * SKY BUDDIES · 3D 舞台
 * ------------------------------------------------------------------
 * 透视相机 + 动态天空穹顶 + 六层视差云海 + 漂浮糖果岛 + 飞鸟/热气球/
 * 中立飞艇 + 阳光光束 + 浮尘。所有背景元素都持续运动，绝不静态。
 * 同时为宣传图提供 hero / emblem / bossPortrait 专用机位。
 */

import * as THREE from "three";
import { CAMERA, RENDER, WORLD } from "../../config/game.config.js";
import {
  cloudTexture, glowTexture, sunRaysTexture, shadowTexture, starFlashTexture
} from "./textures.js";
import {
  createBird, createBalloon, createNeutralAirship
} from "./models.js";

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const MODES = {
  play: {
    fit: true, distance: CAMERA.distance, lift: CAMERA.lift, lookY: CAMERA.lookY,
    background: true, fog: true, drift: 0
  },
  menu: {
    fit: true, distance: CAMERA.distance + 2.2, lift: CAMERA.lift + 1.4, lookY: CAMERA.lookY + 0.5,
    background: true, fog: true, drift: 1
  },
  hero: {
    fov: 35, pos: [5.6, -8.6, 26], look: [0, 0.1, 0.4],
    background: true, fog: false, drift: 0.25
  },
  emblem: {
    fov: 27, pos: [0, -2.2, 21], look: [0, 0.1, 0],
    background: false, fog: false, drift: 0
  },
  bossPortrait: {
    fov: 38, pos: [0, -2.2, 24], look: [0, 1.6, 0],
    background: true, fog: false, drift: 0.15
  }
};

/* ---------------------------------------------------------------- 天空贴图 */
let _skyTex = null;
function skyTexture() {
  if (_skyTex) return _skyTex;
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext("2d");

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, "#4a93dc");
  g.addColorStop(0.22, "#6cb6e9");
  g.addColorStop(0.44, "#9ed8f1");
  g.addColorStop(0.62, "#cdecf8");
  g.addColorStop(0.76, "#f0f7f2");
  g.addColorStop(0.88, "#ffe9d3");
  g.addColorStop(1.0, "#ffd2b8");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // 太阳晕染
  const sg = ctx.createRadialGradient(742, 138, 8, 742, 138, 330);
  sg.addColorStop(0, "rgba(255,255,240,0.98)");
  sg.addColorStop(0.14, "rgba(255,248,214,0.86)");
  sg.addColorStop(0.38, "rgba(255,232,182,0.34)");
  sg.addColorStop(1, "rgba(255,222,170,0)");
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, 1024, 512);

  // 淡彩云絮，让天空穹顶有手绘层次
  const wisps = [
    [180, 120, 170, 34, 0.42], [520, 96, 220, 30, 0.3], [860, 210, 200, 26, 0.36],
    [300, 250, 250, 30, 0.26], [700, 300, 260, 34, 0.3], [110, 340, 210, 28, 0.22],
    [950, 360, 190, 24, 0.26], [420, 400, 260, 30, 0.2], [640, 430, 220, 26, 0.18]
  ];
  for (const [x, y, rx, ry, a] of wisps) {
    const wg = ctx.createRadialGradient(x, y, 2, x, y, rx);
    wg.addColorStop(0, `rgba(255,255,255,${a})`);
    wg.addColorStop(0.55, `rgba(255,248,240,${a * 0.5})`);
    wg.addColorStop(1, "rgba(255,255,255,0)");
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _skyTex = tex;
  return tex;
}

/* ---------------------------------------------------------------- 创建舞台 */
export function createStage(canvas, opts = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance"
  });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  const scene = new THREE.Scene();
  const fog = new THREE.Fog(0xd8eef8, 72, 190);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 520);
  scene.add(camera);

  /* ---------------- 光照 ---------------- */
  const hemi = new THREE.HemisphereLight(0xe6f8ff, 0xffdcb4, 0.8);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2d2, 1.65);
  key.position.set(11, 18, 26);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0xa9dcff, 0.5);
  fill.position.set(-17, -9, 12);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffbfd4, 0.32);
  rim.position.set(-4, 14, -18);
  scene.add(rim);

  /* ---------------- 环境反射 ---------------- */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = skyTexture();
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  const envRT = pmrem.fromEquirectangular(envTex);
  scene.environment = envRT.texture;
  pmrem.dispose();


  /* ---------------- 背景组 ---------------- */
  const bg = new THREE.Group();
  scene.add(bg);

  const clouds = [];
  const birds = [];
  const balloons = [];
  const motes = [];
  let airship = null;

  const CLOUD_LAYERS = [
    { z: -6.5, count: 7, w: 0.33, op: 0.82, speed: 0.12, tint: 0xffffff },
    { z: -13.5, count: 9, w: 0.27, op: 0.62, speed: 0.065, tint: 0xfff6ec },
    { z: -22, count: 9, w: 0.23, op: 0.44, speed: 0.032, tint: 0xeef8ff }
  ];

  let randState = 20261024;
  const rand = () => {
    randState = (randState * 1664525 + 1013904223) >>> 0;
    return randState / 4294967296;
  };

  function buildClouds() {
    CLOUD_LAYERS.forEach((layer, li) => {
      for (let i = 0; i < layer.count; i++) {
        const wide = li !== 1 || i % 3 !== 0;
        const mat = new THREE.SpriteMaterial({
          map: cloudTexture(11 + li * 17 + i * 3, wide),
          transparent: true,
          opacity: layer.op * (0.78 + rand() * 0.22),
          depthWrite: false,
          color: layer.tint,
          fog: false
        });
        const sp = new THREE.Sprite(mat);
        sp.userData = {
          layer: li,
          nx: rand() * 2 - 1,
          ny: rand() * 2 - 1,
          width: layer.w * (0.7 + rand() * 0.55),
          aspect: wide ? 0.5 : 1,
          sway: 0.25 + rand() * 0.6,
          phase: rand() * Math.PI * 2,
          baseOp: mat.opacity
        };
        sp.renderOrder = -800 + li * 10;
        bg.add(sp);
        clouds.push(sp);
      }
    });
  }

  function buildWildlife() {
    for (let i = 0; i < 3; i++) {
      const flock = new THREE.Group();
      const n = 2 + (i % 2);
      for (let j = 0; j < n; j++) {
        const bird = createBird();
        bird.position.set((j - n / 2) * 0.7, (j % 2) * 0.35, 0);
        bird.scale.setScalar(0.8 + rand() * 0.4);
        bird.userData.phase = rand() * Math.PI * 2;
        flock.add(bird);
      }
      flock.userData.bg = {
        z: -8 - i * 6, nx: rand() * 1.6 - 0.8, ny: rand() * 1.2 - 0.45,
        speed: 0.05 + i * 0.02, phase: rand() * Math.PI * 2
      };
      bg.add(flock);
      birds.push(flock);
    }

    for (let i = 0; i < 2; i++) {
      const b = createBalloon();
      b.userData.bg = {
        z: -17 - i * 7, nx: i ? 0.68 : -0.55, ny: 0.2 - i * 0.55,
        speed: 0.026 + i * 0.01, phase: rand() * 6.28
      };
      bg.add(b);
      balloons.push(b);
    }

    airship = createNeutralAirship();
    airship.userData.bg = { z: -36, nx: 0.58, ny: 0.34, speed: 0.012, phase: 2.1 };
    bg.add(airship);

    for (let i = 0; i < 26; i++) {
      const mat = new THREE.SpriteMaterial({
        map: starFlashTexture(), transparent: true, opacity: 0.5,
        color: i % 4 === 0 ? 0xffd9a0 : 0xffffff,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.setScalar(0.17 + rand() * 0.3);
      sp.userData = {
        nx: rand() * 2 - 1, ny: rand() * 2 - 1, z: -1.5 - rand() * 7,
        speed: 0.028 + rand() * 0.05, phase: rand() * 6.28, base: 0.28 + rand() * 0.4
      };
      bg.add(sp);
      motes.push(sp);
    }
  }

  buildClouds();
  buildWildlife();

  const shadowMap = shadowTexture();

  /* ---------------- 舞台对象 ---------------- */
  const stage = {
    canvas,
    renderer,
    scene,
    camera,
    fog,
    bg,
    mode: "play",
    time: 0,
    shakeAmt: 0,
    quality: opts.quality || "auto",
    bounds: { left: -15, right: 15, top: 8.5, bottom: -8.5, halfW: 15, halfH: 8.5 },
    W: 30,
    H: 17,
    unit: 1,
    dpr: 1,
    cameraBase: new THREE.Vector3(0, -CAMERA.lift, CAMERA.distance),
    resize() {},
    setMode(mode) {},
    setQuality(q) {},
    update() {},
    render() {},
    project() {},
    shake() {},
    makeShadow(scale = 1) {}
  };

  function measure() {
    const w = Math.max(1, canvas.clientWidth || canvas.width || window.innerWidth);
    const h = Math.max(1, canvas.clientHeight || canvas.height || window.innerHeight);
    return { w, h };
  }

  function currentDpr() {
    const device = window.devicePixelRatio || 1;
    if (stage.quality === "low") return Math.min(device, RENDER.lowDpr);
    if (stage.quality === "high") return Math.min(device, RENDER.maxDpr);
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    return Math.min(device, coarse ? RENDER.mobileDpr : RENDER.maxDpr);
  }

  function applyBackground(modeCfg) {
    // 天空由 DOM 背板绘制；WebGL 始终透明叠加，避免色调映射吃掉天空颜色
    bg.visible = modeCfg.background;
    scene.background = null;
    scene.fog = modeCfg.fog === false ? null : fog;
  }

  function computeBounds() {
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
    const hit = new THREE.Vector3();
    for (const [nx, ny] of corners) {
      ray.setFromCamera({ x: nx, y: ny }, camera);
      if (ray.ray.intersectPlane(plane, hit)) {
        left = Math.min(left, hit.x);
        right = Math.max(right, hit.x);
        top = Math.max(top, hit.y);
        bottom = Math.min(bottom, hit.y);
      }
    }
    if (!isFinite(left)) {
      left = -15; right = 15; top = 8.5; bottom = -8.5;
    }
    stage.bounds = {
      left, right, top, bottom,
      halfW: (right - left) / 2,
      halfH: (top - bottom) / 2,
      centerY: (top + bottom) / 2
    };
    stage.W = right - left;
    stage.H = top - bottom;
    stage.unit = clamp(stage.W / RENDER.entityScaleBase, RENDER.entityScaleMin, 1);
  }

  function layoutBackground() {
    const { halfW, halfH } = stage.bounds;
    const H = stage.H;

    for (const sp of clouds) {
      const L = CLOUD_LAYERS[sp.userData.layer];
      sp.position.set(sp.userData.nx * halfW * 1.25, sp.userData.ny * halfH * 1.5, L.z);
      const width = sp.userData.width * stage.W;
      sp.scale.set(width, width * sp.userData.aspect, 1);
      sp.material.opacity = sp.userData.baseOp;
    }

    for (const flock of birds) {
      const d = flock.userData.bg;
      flock.position.set(d.nx * halfW * 0.95, d.ny * halfH * 0.95, d.z);
      flock.scale.setScalar(stage.unit);
    }

    for (const b of balloons) {
      const d = b.userData.bg;
      b.position.set(d.nx * halfW * 0.95, d.ny * halfH * 1.05, d.z);
      b.scale.setScalar(0.72 * stage.unit * 0.95);
    }

    airship.position.set(airship.userData.bg.nx * halfW, airship.userData.bg.ny * halfH * 1.1, airship.userData.bg.z);
    airship.scale.setScalar(stage.unit * 1.15);

    for (const m of motes) {
      m.position.set(m.userData.nx * halfW, m.userData.ny * halfH, m.userData.z);
    }
  }

  stage.resize = function resize() {
    const { w, h } = measure();
    stage.dpr = currentDpr();
    renderer.setPixelRatio(stage.dpr);
    renderer.setSize(w, h, false);

    const aspect = w / h;
    const cfg = MODES[stage.mode];
    if (cfg.fit) {
      const W = clamp(RENDER.viewWidthFactor * aspect, RENDER.viewWidthMin, RENDER.viewWidthMax);
      const H = W / aspect;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((H * 0.5) / cfg.distance));
      camera.position.set(0, -cfg.lift, cfg.distance);
      camera.lookAt(0, cfg.lookY, 0);
    } else {
      camera.fov = cfg.fov;
      camera.position.fromArray(cfg.pos);
      camera.lookAt(cfg.look[0], cfg.look[1], cfg.look[2]);
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    computeBounds();
    layoutBackground();
  };

  stage.setMode = function setMode(mode) {
    if (!MODES[mode]) return;
    stage.mode = mode;
    stage.shakeAmt = 0;
    const cfg = MODES[mode];
    applyBackground(cfg);

    renderer.setClearAlpha(0);
    renderer.setClearColor(0x000000, 0);

    if (cfg.fit) {
      stage.cameraBase.set(0, -cfg.lift, cfg.distance);
    } else {
      stage.cameraBase.fromArray(cfg.pos);
    }
    stage.resize();
  };

  stage.setQuality = function setQuality(q) {
    stage.quality = q || "auto";
    stage.resize();
  };

  stage.shake = function shake(amount) {
    stage.shakeAmt = Math.max(stage.shakeAmt, amount);
  };

  stage.project = function project(vec3) {
    const v = vec3.clone().project(camera);
    const rect = canvas.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width,
      y: (-v.y * 0.5 + 0.5) * rect.height,
      visible: v.z < 1
    };
  };

  stage.makeShadow = function makeShadow(scale = 1) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: shadowMap, transparent: true, opacity: 0.55, depthWrite: false, fog: false
    }));
    sp.scale.set(2.4 * scale, 1.2 * scale, 1);
    sp.renderOrder = 1;
    return sp;
  };

  stage.update = function update(dt) {
    dt = Math.min(Math.max(dt, 0), 0.05);
    stage.time += dt;
    const t = stage.time;
    const { halfW, halfH } = stage.bounds;
    const H = stage.H || 17;

    // 云层滚动 + 轻微横向摇摆
    for (const sp of clouds) {
      const d = sp.userData;
      const L = CLOUD_LAYERS[d.layer];
      sp.position.y -= L.speed * H * dt;
      sp.position.x += Math.sin(t * 0.22 + d.phase) * d.sway * dt;
      if (sp.position.y < -halfH * 1.35) {
        sp.position.y = halfH * 1.35;
        sp.position.x = (rand() * 2 - 1) * halfW * 1.2;
      }
      if (sp.position.x > halfW * 1.5) sp.position.x -= halfW * 3;
      if (sp.position.x < -halfW * 1.5) sp.position.x += halfW * 3;
    }

    // 鸟群
    for (const flock of birds) {
      const d = flock.userData.bg;
      flock.position.y -= d.speed * H * dt;
      flock.position.x += Math.sin(t * 0.5 + d.phase) * 0.012;
      if (flock.position.y < -halfH * 1.2) {
        flock.position.y = halfH * 1.2;
        flock.position.x = (rand() * 2 - 1) * halfW * 0.9;
      }
      flock.children.forEach((bird, i) => {
        const flap = Math.sin(t * 6.5 + bird.userData.phase) * 0.6;
        bird.userData.wings.forEach((w, wi) => {
          w.rotation.y = (wi === 0 ? 1 : -1) * flap;
        });
        bird.position.y += Math.sin(t * 2 + i) * 0.0006;
      });
    }

    // 热气球
    for (const b of balloons) {
      const d = b.userData.bg;
      b.position.y -= d.speed * H * dt;
      b.position.x += Math.sin(t * 0.24 + d.phase) * 0.006;
      if (b.position.y < -halfH * 1.2) b.position.y = halfH * 1.2;
    }

    // 中立飞艇
    if (airship) {
      const d = airship.userData.bg;
      airship.position.y -= d.speed * H * dt;
      airship.position.x += Math.sin(t * 0.1 + d.phase) * 0.004;
      if (airship.position.y < -halfH * 1.25) airship.position.y = halfH * 1.25;
    }

    // 浮尘，呼吸闪烁
    for (const m of motes) {
      const d = m.userData;
      m.position.y -= d.speed * H * dt;
      m.position.x += Math.sin(t * 0.35 + d.phase) * 0.0025;
      m.material.opacity = d.base * (0.55 + Math.sin(t * 1.6 + d.phase) * 0.45);
      if (m.position.y < -halfH * 1.1) {
        m.position.y = halfH * 1.1;
        m.position.x = (rand() * 2 - 1) * halfW;
      }
    }

    // 镜头漂移与震动
    const cfg = MODES[stage.mode];
    const base = stage.cameraBase;
    let ox = 0, oy = 0;
    if (cfg.drift) {
      ox += Math.sin(t * 0.17) * CAMERA.menuDrift * cfg.drift * 0.5;
      oy += Math.sin(t * 0.23 + 1.1) * CAMERA.menuDrift * cfg.drift * 0.35;
    }
    if (stage.shakeAmt > 0.001) {
      ox += (Math.random() * 2 - 1) * stage.shakeAmt;
      oy += (Math.random() * 2 - 1) * stage.shakeAmt;
      stage.shakeAmt *= Math.exp(-CAMERA.shakeDecay * dt);
    }
    camera.position.set(base.x + ox, base.y + oy, base.z);
    const look = cfg.fit ? [0, cfg.lookY, 0] : cfg.look;
    camera.lookAt(look[0], look[1], look[2]);
    if (stage.shakeAmt > 0.001) camera.rotation.z += (Math.random() * 2 - 1) * stage.shakeAmt * 0.05;
  };

  stage.render = function render() {
    renderer.render(scene, camera);
  };

  // 默认进入游戏机位
  stage.resize();
  stage.setMode(opts.mode || "play");

  return stage;
}
