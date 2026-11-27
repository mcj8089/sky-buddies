/**
 * SKY BUDDIES · 玩法引擎
 * ------------------------------------------------------------------
 * 原作核心 1:1：机炮自动开火、按住拖动飞行、四类敌机（HP 2/20/50/10
 * 与分数 2/20/50/10）、碰触即坠机、无尽刷怪与计分。
 * 本项目扩展：
 *   · 进化 —— 击落积攒进化能量，5 档形态，换基础弹型并挂机体光环
 *   · 光点 —— 激光/追踪/等离子/冰霜 4 种临时弹型光球 + 护盾/散射舱
 *   · BOSS —— 每 4 波一场，5 个 BOSS 轮换，弹幕、移动、掉落各不相同
 *   · 难度 —— 第 1 波宽松教学向，逐波收紧出怪、提速、加血、上精英
 */

import * as THREE from "three";
import { PLAYER, WORLD, TUTORIAL } from "../../config/game.config.js";
import {
  LEVELS, WAVES, ENEMIES, BOSS, POWERUPS, MODS, EVOLUTION,
  waveDuration, spawnIntervalFor, maxEnemiesFor, enemySpeedMul, enemyHpMul,
  eliteInterval, modDropChance, bossFor, evoStage, evoProgress
} from "../../config/levels.js";
import {
  createPlayerPlane, createFrogScout, createPigBomber, createCatAce,
  createOwlGunship, createBoss, createPickup, createOrb,
  createBulletRig, bulletMaterialFor, bulletLook
} from "../art/models.js";
import { createBossStorm, createBossIron, createBossFrost, createBossVoid } from "../art/bosses.js";
import { ringTexture, starFlashTexture, glowTexture } from "../art/textures.js";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pickOne = (arr) => arr[(Math.random() * arr.length) | 0];

const ENEMY_FACTORY = [createFrogScout, createPigBomber, createCatAce, createOwlGunship];
const BOSS_FACTORY = {
  baron: createBoss,
  storm: createBossStorm,
  iron: createBossIron,
  frost: createBossFrost,
  void: createBossVoid
};

/** 各进化形态的基础弹型（[x, y, 额外角度] × stage.unit） */
/** BOSS 弹幕调度表：config 里出现的这些键都当作“间隔秒数” */
const ATTACK_KEYS = ["fan", "ring", "volley", "wall", "aim", "rain", "icicle", "orb", "spiral", "minions"];

const FORM_SHOTS = {
  twin: [[-0.52, 0.66, 0], [0.52, 0.66, 0]],
  quad: [[-0.5, 0.62, 0], [0.5, 0.62, 0], [-0.78, 0.42, -0.1], [0.78, 0.42, 0.1]],
  fan: [[0, 0.72, 0], [-0.52, 0.62, -0.07], [0.52, 0.62, 0.07], [-0.9, 0.36, -0.2], [0.9, 0.36, 0.2]],
  storm: [
    [0, 0.75, 0], [-0.45, 0.66, -0.05], [0.45, 0.66, 0.05],
    [-0.82, 0.5, -0.15], [0.82, 0.5, 0.15], [-1.12, 0.3, -0.28], [1.12, 0.3, 0.28]
  ],
  prism: [
    [0, 0.78, 0], [-0.42, 0.68, -0.04], [0.42, 0.68, 0.04],
    [-0.8, 0.54, -0.13], [0.8, 0.54, 0.13], [-1.15, 0.34, -0.26], [1.15, 0.34, 0.26],
    [-1.4, 0.1, -0.45], [1.4, 0.1, 0.45]
  ]
};

/* ================================================================ */
export function createGame(stage, fx, deps = {}) {
  const audio = deps.audio || null;
  const cb = deps.callbacks || {};
  const emit = (name, payload) => {
    if (typeof cb[name] === "function") cb[name](payload);
  };

  const root = new THREE.Group();
  root.name = "play-root";
  stage.scene.add(root);

  const shadowTex = stage.makeShadow;
  const ringTex = ringTexture();
  const starTex = starFlashTexture();
  const glowTex = glowTexture();

  const G = {
    state: "idle",
    menu: false,
    score: 0,
    best: 0,
    wave: 1,
    kills: 0,
    bossKills: 0,
    power: 1,
    xp: 0,
    evo: 0,
    bestEvo: 0,
    aura: null,
    mod: null,
    modTime: 0,
    eliteTimer: 0,
    shieldTime: 0,
    shieldGroup: null,
    invuln: 0,
    time: 0,
    runTime: 0,
    player: null,
    playerRefs: null,
    playerTarget: new THREE.Vector2(),
    playerVel: new THREE.Vector2(),
    enemies: [],
    bullets: [],
    eBullets: [],
    pickups: [],
    boss: null,
    spawnTimer: 0,
    waveTimer: 0,
    restTimer: 0,
    bossIntro: 0,
    fireTimer: 0,
    tutorial: null,
    reviveUsed: false,
    dyingTimer: 0,
    banner: null,
    markers: [],
    paused: false,
    input: {
      dragging: false,
      pointerId: null,
      startPointer: new THREE.Vector2(),
      startPlayer: new THREE.Vector2(),
      keys: new Set()
    }
  };

  /* ================================================================ 对象池 */
  const orbGeo = new THREE.SphereGeometry(0.13, 12, 9);
  const shardGeo = new THREE.OctahedronGeometry(0.19, 0);
  const orbMatCache = new Map();
  function enemyOrbMat(color) {
    const c = color === undefined ? 0xff8a72 : color;
    if (orbMatCache.has(c)) return orbMatCache.get(c);
    const m = new THREE.MeshStandardMaterial({
      color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.28, metalness: 0.05
    });
    orbMatCache.set(c, m);
    return m;
  }
  const defaultOrbMat = enemyOrbMat(0xff8a72);

  function makeBullet() {
    const rig = createBulletRig({ glow: glowTex, star: starTex });
    root.add(rig.group);
    return {
      obj: rig.group, parts: rig.parts, glow: rig.glow, star: rig.star,
      shape: "capsule", active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0,
      dmg: 1, pierce: 0, splash: 0, slow: 0, homing: 0, turn: 0, lastHit: null,
      color: 0xffb347
    };
  }

  function makeEnemyBullet() {
    const g = new THREE.Group();
    const orb = new THREE.Mesh(orbGeo, defaultOrbMat);
    const shard = new THREE.Mesh(shardGeo, defaultOrbMat);
    shard.visible = false;
    g.add(orb);
    g.add(shard);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xff9d7a, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.scale.setScalar(0.72);
    halo.position.z = 0.2;
    g.add(halo);
    const star = new THREE.Sprite(new THREE.SpriteMaterial({
      map: starTex, color: 0xffe2c0, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    star.scale.setScalar(0.6);
    star.position.z = 0.24;
    g.add(star);
    g.visible = false;
    root.add(g);
    return { obj: g, orb, shard, halo, star, active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, big: false, shape: "orb", turn: 0, spin: 0 };
  }

  for (let i = 0; i < 72; i++) G.bullets.push(makeBullet());
  for (let i = 0; i < 64; i++) G.eBullets.push(makeEnemyBullet());

  function takeBullet() {
    for (const b of G.bullets) if (!b.active) return b;
    return G.bullets[0];
  }
  function takeEnemyBullet() {
    for (const b of G.eBullets) if (!b.active) return b;
    return G.eBullets[0];
  }

  /* ================================================================ 玩家 */
  function buildPlayer() {
    const p = createPlayerPlane();
    p.scale.setScalar(stage.unit);
    p.visible = false;
    root.add(p);
    G.player = p;
    G.playerRefs = p.userData.refs;
    const shadow = stage.makeShadow(stage.unit * 1.5);
    shadow.position.set(-0.18, -0.28, -0.34);
    shadow.material.opacity = 0.4;
    p.add(shadow);
    return p;
  }

  function resetPlayerPosition() {
    const b = stage.bounds;
    G.player.position.set(0, b.bottom + stage.H * 0.16, 0.32);
    G.player.rotation.set(0, 0, 0);
    G.player.scale.setScalar(stage.unit * EVOLUTION.stages[G.evo].scale);
    G.player.visible = true;
    G.playerTarget.set(0, G.player.position.y);
    G.playerVel.set(0, 0);
    G.invuln = PLAYER.invulnTime;
  }

  /* ================================================================ 输入 */
  const raycaster = new THREE.Raycaster();
  const planeZ = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

  function pointerWorld(clientX, clientY) {
    const rect = stage.canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera({ x: nx, y: ny }, stage.camera);
    const hit = new THREE.Vector3();
    if (raycaster.ray.intersectPlane(planeZ, hit)) return hit;
    return new THREE.Vector3(0, 0, 0);
  }

  function canControl() {
    return !G.paused && (G.state === "playing" || G.state === "tutorial" || G.state === "boss");
  }

  function onPointerDown(e) {
    if (!canControl()) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    stage.canvas.setPointerCapture?.(e.pointerId);
    G.input.dragging = true;
    G.input.pointerId = e.pointerId;
    const w = pointerWorld(e.clientX, e.clientY);
    G.input.startPointer.set(w.x, w.y);
    G.input.startPlayer.set(G.player.position.x, G.player.position.y);
    e.preventDefault();
  }

  function onPointerMove(e) {
    if (!canControl() || !G.input.dragging) return;
    if (G.input.pointerId !== null && e.pointerId !== G.input.pointerId) return;
    const w = pointerWorld(e.clientX, e.clientY);
    let tx = G.input.startPlayer.x + (w.x - G.input.startPointer.x);
    let ty = G.input.startPlayer.y + (w.y - G.input.startPointer.y);
    G.playerTarget.set(tx, ty);
    e.preventDefault();
  }

  function onPointerUp(e) {
    if (G.input.pointerId !== null && e.pointerId !== G.input.pointerId) return;
    G.input.dragging = false;
    G.input.pointerId = null;
  }

  const KEYMAP = {
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
    ArrowUp: [0, 1], KeyW: [0, 1],
    ArrowDown: [0, -1], KeyS: [0, -1]
  };

  function onKeyDown(e) {
    if (KEYMAP[e.code]) {
      G.input.keys.add(e.code);
      if (canControl()) e.preventDefault();
    }
  }
  function onKeyUp(e) {
    G.input.keys.delete(e.code);
  }

  stage.canvas.addEventListener("pointerdown", onPointerDown, { passive: false });
  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  /* ================================================================ 波次 */
  function spawnInterval() {
    return spawnIntervalFor(G.wave);
  }
  function maxEnemies() {
    return maxEnemiesFor(G.wave);
  }
  function isBossWave(w) {
    return w % WAVES.bossEvery === 0;
  }
  function bossTierFor(w) {
    return Math.max(1, Math.floor(w / WAVES.bossEvery));
  }

  function pickEnemyType() {
    let total = 0;
    const pool = [];
    for (const row of LEVELS.spawnTable) {
      if (G.wave < row.fromWave) continue;
      let w = row.weight;
      if (row.type === 2) w += (G.wave - 5) * 2.1;
      if (row.type === 3) w += (G.wave - 2) * 1.4;
      if (row.type === 0) w -= Math.max(0, G.wave - 4) * 2.4;
      w = Math.max(4, w);
      total += w;
      pool.push({ type: row.type, w });
    }
    let r = Math.random() * total;
    for (const p of pool) {
      r -= p.w;
      if (r <= 0) return p.type;
    }
    return 0;
  }

  /** 第 8 波起侦察机会成对出现 */
  function packSize() {
    const esc = LEVELS.enemyEscalation;
    return G.wave >= esc.packFromWave ? esc.packSize : 1;
  }

  function startWave(n) {
    G.wave = n;
    emit("onWave", n);
    if (isBossWave(n)) {
      G.state = "bossIntro";
      G.bossIntro = 2.5;
      const preview = bossFor(bossTierFor(n)).def;
      emit("onBanner", { key: "boss_warning", vars: { name: preview.name, key: preview.key }, type: "warn" });
      if (audio) audio.play("bossAlarm", { volume: 0.8 });
      return;
    }
    G.state = "playing";
    G.waveTimer = waveDuration(n);
    G.spawnTimer = n === 1 ? 1.1 : 0.7;
    G.eliteTimer = eliteInterval(n);
    emit("onBanner", { key: "wave_announce", vars: { n }, type: "wave" });
    if (audio) audio.play("wave", { volume: 0.6 });
  }

  function waveClear() {
    const bonus = WAVES.clearBonus + G.wave * WAVES.clearBonusPerWave;
    addScore(bonus);
    addXp(WAVES.clearXp);
    emit("onBanner", { key: "wave_clear", vars: { bonus }, type: "clear" });
    G.state = "rest";
    G.restTimer = isBossWave(G.wave + 1) ? WAVES.restAfterBoss : WAVES.rest;
    if (audio) audio.play("wave", { volume: 0.5, rate: 1.12 });
  }

  /* ================================================================ 敌机 */
  const eliteRingTex = ringTexture();

  function decorateElite(e, cfg) {
    const ring = new THREE.Sprite(new THREE.SpriteMaterial({
      map: eliteRingTex, color: 0xffd24a, transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    ring.scale.setScalar(cfg.hitRadius * stage.unit * 3.6);
    ring.position.set(0, 0, -0.45);
    e.model.add(ring);
    e.refs.eliteRing = ring;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: 0xffc94a, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    glow.scale.setScalar(cfg.hitRadius * stage.unit * 5);
    glow.position.set(0, 0, -0.6);
    e.model.add(glow);
    e.refs.eliteGlow = glow;
  }

  function spawnEnemy(typeOverride, opts = {}) {
    const type = typeOverride !== undefined ? typeOverride : pickEnemyType();
    const cfg = ENEMIES[type];
    const model = ENEMY_FACTORY[type]();
    const elite = !!opts.elite && typeOverride === undefined;
    const eCfg = WAVES.elite;
    const sizeMul = (opts.scale || cfg.scale) * (elite ? eCfg.scaleMul : 1);
    const scale = sizeMul * stage.unit;
    model.scale.setScalar(scale);
    model.rotation.z = Math.PI;
    const b = stage.bounds;
    const x = opts.x !== undefined ? opts.x : rand(-0.78, 0.78) * b.halfW;
    const y = opts.y !== undefined ? opts.y : b.top + 1.6 * stage.unit + scale;
    model.position.set(x, y, 0.12 + Math.random() * 0.12);
    root.add(model);

    const shadow = stage.makeShadow(scale * cfg.scale * 1.4);
    shadow.position.set(-0.16, -0.25, -0.3);
    shadow.material.opacity = 0.33;
    model.add(shadow);

    const hpMul = opts.hp === undefined && !opts.training ? enemyHpMul(G.wave) : 1;
    const speedMul = opts.training ? 1 : enemySpeedMul(G.wave);
    const esc = LEVELS.enemyEscalation;
    let shots = type === 3 ? 3 : 0;
    if (type === 3) {
      if (G.wave >= esc.owlMoreShots.atWave) shots = esc.owlMoreShots.shots;
      else if (G.wave >= esc.owlExtraShots.atWave) shots = esc.owlExtraShots.shots;
    }

    const e = {
      type,
      model,
      refs: model.userData.refs || {},
      modelScale: scale,
      x, y,
      baseX: x,
      hp: (opts.hp !== undefined ? opts.hp : cfg.hp * hpMul) * (elite ? eCfg.hpMul : 1),
      maxHp: 0,
      radius: cfg.hitRadius * stage.unit * (elite ? eCfg.scaleMul : 1),
      speed: (opts.speed !== undefined ? opts.speed : cfg.speed * speedMul) * (elite ? eCfg.speedMul : 1),
      score: Math.round(cfg.score * (elite ? eCfg.scoreMul : 1)),
      xp: Math.round((cfg.xp || cfg.score) * (elite ? 2.4 : 1)),
      motion: cfg.motion,
      swayAmp: cfg.swayAmp || 0,
      swayRate: cfg.swayRate || 1,
      swayPhase: rand(0, TAU),
      flash: 0,
      shotTimer: 0,
      shots,
      diveMul: type === 2 && G.wave >= esc.catDiveBoost.atWave ? esc.catDiveBoost.mul : 1,
      warning: null,
      leaving: false,
      training: !!opts.training,
      elite,
      dropChance: opts.dropChance !== undefined ? opts.dropChance : (elite ? eCfg.dropChance : cfg.dropChance),
      slow: 0,
      slowTime: 0,
      slowSprite: null,
      age: 0,
      alive: true
    };
    e.maxHp = e.hp;

    if (elite) decorateElite(e, cfg);

    if (type === 3) {
      e.hoverY = b.top - stage.H * cfg.hoverAt;
      e.shotTimer = 1.0;
      e.warning = new THREE.Sprite(new THREE.SpriteMaterial({
        map: ringTex, color: 0xff7a5c, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      e.warning.scale.setScalar(2.4 * stage.unit);
      e.warning.position.set(0, -0.1, 0.7);
      model.add(e.warning);
    }

    G.enemies.push(e);
    return e;
  }

  /** 冰霜弹命中：减速 + 挂一片冰晶 */
  function applySlow(e, factor, time) {
    e.slow = Math.max(e.slow, factor);
    e.slowTime = Math.max(e.slowTime, time);
    if (!e.slowSprite) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: starTex, color: 0xa8e4ff, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
      s.scale.setScalar(e.radius * 2.6);
      s.position.set(0, 0, 0.6);
      e.model.add(s);
      e.slowSprite = s;
    }
  }

  function clearSlow(e) {
    e.slow = 0;
    e.slowTime = 0;
    if (e.slowSprite) {
      e.model.remove(e.slowSprite);
      e.slowSprite = null;
    }
  }

  function damageEnemy(e, dmg, hx, hy, color) {
    if (!e.alive) return;
    e.hp -= dmg;
    e.flash = 0.09;
    if (audio) audio.play("hit", { volume: 0.35, rate: rand(0.94, 1.08), throttle: 28 });
    fx.hit(hx, hy, color || (e.type === 2 ? 0xffd6a0 : 0xffe8ad));
    emit("onBossHit", null);
    if (e.hp <= 0) killEnemy(e);
  }

  /** 掉一枚补给：按波次概率决定是临时弹型光球还是护盾/散射舱 */
  function rollDrop(x, y) {
    const mods = Object.keys(MODS);
    if (Math.random() < modDropChance(G.wave)) {
      spawnPickup(pickOne(mods), x, y);
      return;
    }
    const w = POWERUPS.weights;
    const kind = Math.random() < w.spread / (w.spread + w.shield) ? "spread" : "shield";
    spawnPickup(kind, x, y);
  }

  function killEnemy(e) {
    if (!e.alive) return;
    e.alive = false;
    G.enemies.splice(G.enemies.indexOf(e), 1);
    const scale = e.model.scale.x / stage.unit;
    fx.explode(e.x, e.y, {
      scale: 0.55 + scale * 0.6 * (e.elite ? 1.3 : 1),
      colors: e.elite ? [0xffe6a8, 0xffc94a, 0xfff6d8] : e.type === 0 ? [0xb8f078, 0xfff2c4, 0xffc86e] : [0xffd27a, 0xff9d5c, 0xfff4d6],
      debrisColor: e.type % 4
    });
    stage.shake(e.elite ? 0.26 : e.type === 2 ? 0.22 : 0.1);
    e.model.visible = false;
    root.remove(e.model);
    if (e.slowSprite) e.slowSprite = null;
    addScore(e.score);
    addXp(e.xp);
    G.kills += 1;
    if (audio) audio.play("enemyBoom", { volume: e.type === 2 ? 0.7 : 0.45, rate: rand(0.92, 1.1), throttle: 40 });
    if (e.elite) {
      const mods = Object.keys(MODS);
      spawnPickup(pickOne(mods), e.x, e.y);
      if (Math.random() < 0.5) spawnPickup("shield", e.x + rand(-1, 1) * stage.unit, e.y);
    } else if (Math.random() < e.dropChance) {
      rollDrop(e.x, e.y);
    }
    if (G.tutorial && G.tutorial.step === 1 && G.tutorial.target === e) {
      advanceTutorial(2);
    }
    emit("onKill", e.type);
  }

  function updateEnemies(dt) {
    const p = G.player.position;
    const b = stage.bounds;
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      const e = G.enemies[i];
      if (!e.alive) continue;
      e.age += dt;
      const m = e.model;
      const cfg = ENEMIES[e.type];
      const prevX = e.x;

      if (e.slowTime > 0) {
        e.slowTime -= dt;
        if (e.slowSprite) {
          e.slowSprite.material.opacity = 0.5 + Math.sin(G.time * 9) * 0.35;
          e.slowSprite.material.rotation += dt * 2.2;
        }
        if (e.slowTime <= 0) clearSlow(e);
      }
      const slowK = 1 - e.slow;

      if (e.flash > 0) {
        e.flash -= dt;
        m.scale.setScalar(e.modelScale * (1 + e.flash * 1.4));
      } else {
        m.scale.setScalar(e.modelScale);
      }
      if (e.refs && e.refs.eliteRing) {
        e.refs.eliteRing.material.rotation += dt * 1.6;
        e.refs.eliteRing.material.opacity = 0.6 + Math.sin(G.time * 5 + e.swayPhase) * 0.3;
      }

      if (e.motion === "sway") {
        e.y -= e.speed * stage.H * dt * slowK;
        e.x = e.baseX + Math.sin(G.time * e.swayRate + e.swayPhase) * e.swayAmp * stage.W;
      } else if (e.motion === "drift") {
        e.y -= e.speed * stage.H * dt * slowK;
        e.x = e.baseX + Math.sin(G.time * e.swayRate + e.swayPhase) * e.swayAmp * stage.W;
      } else if (e.motion === "dive") {
        e.y -= e.speed * stage.H * dt * slowK * e.diveMul;
        const dx = clamp(p.x - e.x, -1, 1);
        e.x += dx * 0.35 * stage.H * 0.05 * dt * 12 * slowK;
      } else if (e.motion === "hover") {
        if (!e.leaving) {
          if (e.y > e.hoverY) {
            e.y -= e.speed * stage.H * dt * slowK;
          } else {
            e.y = e.hoverY + Math.sin(G.time * 1.8 + e.swayPhase) * 0.12 * stage.unit;
            e.x = e.baseX + Math.sin(G.time * e.swayRate + e.swayPhase) * e.swayAmp * stage.W;
            e.shotTimer -= dt * slowK;
            const warnAt = cfg.fire.interval - cfg.fire.telegraph;
            if (e.warning) {
              const t = e.shotTimer;
              const warn = t <= cfg.fire.telegraph;
              e.warning.material.opacity = warn ? 0.45 + Math.sin(G.time * 26) * 0.35 : 0;
              e.warning.scale.setScalar((2.1 + (warn ? Math.sin(G.time * 20) * 0.18 : 0)) * stage.unit);
            }
            if (e.shotTimer <= 0) {
              fireAimed(e);
              e.shots -= 1;
              e.shotTimer = cfg.fire.interval;
              if (e.shots <= 0) e.leaving = true;
            }
          }
        } else {
          e.y -= e.speed * stage.H * 1.5 * dt * slowK;
        }
      }

      if (e.motion !== "hover") {
        e.baseX = clamp(e.baseX, -b.halfW * 0.82, b.halfW * 0.82);
        e.x = clamp(e.x, -b.halfW * 0.9, b.halfW * 0.9);
      }

      m.position.set(e.x, e.y, m.position.z);
      const vx = (e.x - prevX) / Math.max(dt, 0.0001);
      m.rotation.z = Math.PI + clamp(vx * 0.12, -0.3, 0.3);
      m.rotation.x = Math.sin(G.time * 1.2 + e.swayPhase) * 0.05;

      // 螺旋桨 / 旋翼
      const r = e.refs;
      if (r.prop) r.prop.rotation.z += dt * 26;
      if (r.props) r.props.forEach((pr) => (pr.rotation.z += dt * 20));
      if (r.rotor) r.rotor.rotation.z += dt * 30;
      if (r.tailRotor) r.tailRotor.rotation.y += dt * 34;

      // 离场
      if (e.y < b.bottom - 1.4 * stage.unit) {
        e.alive = false;
        root.remove(m);
        G.enemies.splice(i, 1);
      }
    }
  }

  function fireAimed(e) {
    const cfg = ENEMIES[3].fire;
    const p = G.player.position;
    const dx = p.x - e.x;
    const dy = p.y - (e.y - 0.5 * stage.unit);
    const a = Math.atan2(dx, -dy) + rand(-cfg.aimJitter, cfg.aimJitter);
    const speed = cfg.speed * stage.H;
    spawnEnemyBullet(
      e.x + Math.sin(a) * 0.3 * stage.unit,
      e.y - 0.6 * stage.unit,
      Math.sin(a) * speed,
      -Math.cos(a) * speed,
      false
    );
    if (audio) audio.play("shoot", { volume: 0.32, rate: 0.72 });
    fx.muzzle(e.x, e.y - 0.6 * stage.unit, 0xff8a6a);
  }

  /* ================================================================ 子弹 */
  /**
   * @param {boolean} big 放大 1.9 倍
   * @param {object} opts { color, shape:"orb"|"shard", turn, life, spin, glow }
   */
  function spawnEnemyBullet(x, y, vx, vy, big, opts = {}) {
    const b = takeEnemyBullet();
    const color = opts.color === undefined ? 0xff8a72 : opts.color;
    b.active = true;
    b.x = x;
    b.y = y;
    b.vx = vx;
    b.vy = vy;
    b.life = opts.life || 6;
    b.big = !!big;
    b.shape = opts.shape || "orb";
    b.turn = opts.turn || 0;
    b.spin = opts.spin === undefined ? 4 : opts.spin;
    b.orb.material = enemyOrbMat(color);
    b.shard.material = enemyOrbMat(color);
    b.orb.visible = b.shape === "orb";
    b.shard.visible = b.shape === "shard";
    b.halo.material.color.set(opts.glow === undefined ? color : opts.glow);
    b.star.material.color.set(color);
    b.star.material.opacity = b.shape === "shard" ? 0.85 : 0;
    b.obj.visible = true;
    b.obj.position.set(x, y, 0.6);
    b.obj.scale.setScalar(big ? 1.9 : 1);
  }

  /** 距离 (x,y) 最近的目标（敌机或 BOSS），返回单位方向 */
  function nearestTarget(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y);
      if (d < bestD) { bestD = d; best = { x: e.x, y: e.y }; }
    }
    if (G.boss && !G.boss.dying) {
      const d = (G.boss.x - x) * (G.boss.x - x) + (G.boss.y - y) * (G.boss.y - y);
      if (d < bestD) best = { x: G.boss.x, y: G.boss.y };
    }
    return best;
  }

  /** 决定这一轮打什么弹：光点形态优先，否则用进化形态基础弹 */
  function weaponPlan() {
    const stCfg = EVOLUTION.stages[G.evo];
    const mod = G.mod && MODS[G.mod] ? MODS[G.mod] : null;
    const plan = {
      interval: PLAYER.fireInterval * stCfg.fireMul,
      dmg: PLAYER.bulletDamage * stCfg.dmgMul,
      speed: PLAYER.bulletSpeed * stage.H,
      shape: "capsule",
      color: "default",
      pierce: 0,
      splash: 0,
      slow: 0,
      turn: 0,
      shots: []
    };

    if (mod) {
      plan.interval = mod.fireInterval;
      plan.dmg = mod.dmg * stCfg.dmgMul;
      plan.speed = mod.speed * stage.H;
      plan.shape = mod.shape;
      plan.color = mod.key;
      plan.pierce = mod.pierce || 0;
      plan.splash = mod.splash || 0;
      plan.splashDmg = mod.splashDmg || 0;
      plan.slow = mod.slow || 0;
      plan.slowLife = mod.slowLife || 0;
      plan.turn = mod.turn || 0;
      const lv = G.evo;
      if (mod.key === "laser") {
        plan.shots.push([0, 0.78, 0]);
        if (lv >= 2) plan.shots.push([-0.46, 0.6, -0.03], [0.46, 0.6, 0.03]);
        if (lv >= 4) plan.shots.push([-0.95, 0.4, -0.08], [0.95, 0.4, 0.08]);
      } else if (mod.key === "homing") {
        const side = G.time % 1 > 0.5 ? 1 : -1;
        plan.shots.push([side * 0.72, 0.4, side * 0.5]);
        if (lv >= 2) plan.shots.push([-side * 0.72, 0.4, -side * 0.5]);
        if (lv >= 4) plan.shots.push([0, 0.7, 0]);
      } else if (mod.key === "plasma") {
        plan.shots.push([0, 0.72, 0]);
        if (lv >= 3) plan.shots.push([-0.72, 0.44, -0.1], [0.72, 0.44, 0.1]);
      } else {
        // frost：宽扇面冰棱
        const n = 3 + Math.min(3, Math.floor(lv));
        for (let i = 0; i < n; i++) {
          const k = (i - (n - 1) / 2) / Math.max(1, n - 1);
          plan.shots.push([k * 1.5, 0.6, k * mod.spread]);
        }
      }
      return plan;
    }

    // 形态基础弹
    const base = FORM_SHOTS[stCfg.form] || FORM_SHOTS.twin;
    for (const s of base) plan.shots.push(s);
    for (let lv = 2; lv <= G.power; lv++) {
      const off = 0.9 + lv * 0.3;
      plan.shots.push([-off, 0.24, -(0.24 + lv * 0.07)], [off, 0.24, 0.24 + lv * 0.07]);
    }
    if (stCfg.form === "prism") {
      // 终极形态：最外侧两发自动追踪
      plan.homingFlank = true;
    }
    return plan;
  }

  function firePlayer() {
    if (!G.player || !G.player.visible) return;
    const a = G.player.rotation.z;
    const px = G.player.position.x;
    const py = G.player.position.y;
    const u = stage.unit;
    const plan = weaponPlan();
    const look = bulletLook(plan.color);

    for (let i = 0; i < plan.shots.length; i++) {
      const [ox, oy, angle] = plan.shots[i];
      const ca = Math.cos(a), sa = Math.sin(a);
      const x = px + (ox * ca - oy * sa) * u;
      const y = py + (ox * sa + oy * ca) * u;
      const aa = a + angle;
      const b = takeBullet();
      b.active = true;
      b.shape = plan.shape;
      b.x = x;
      b.y = y;
      b.vx = Math.sin(aa) * plan.speed;
      b.vy = Math.cos(aa) * plan.speed;
      b.life = plan.shape === "beam" ? 1.6 : 2.4;
      b.dmg = plan.dmg;
      b.pierce = plan.pierce;
      b.splash = plan.splash;
      b.splashDmg = plan.splashDmg || 0;
      b.slow = plan.slow;
      b.slowLife = plan.slowLife || 0;
      b.turn = plan.turn;
      b.lastHit = null;
      b.color = look.glow;
      if (plan.homingFlank && (i === plan.shots.length - 1 || i === plan.shots.length - 2)) {
        b.turn = 3.2;
        b.shape = "comet";
      }
      styleBullet(b, plan.shape, plan.color);
      b.obj.visible = true;
      b.obj.position.set(x, y, 0.7);
      b.obj.rotation.z = aa;
      b.obj.scale.setScalar(stage.unit);
    }
    if (audio) {
      audio.play("shoot", {
        volume: plan.shape === "beam" ? 0.16 : 0.22,
        rate: plan.shape === "plasma" ? 0.7 : rand(0.97, 1.05),
        throttle: 70
      });
    }
    const muzzles = G.playerRefs.muzzles || [];
    if (muzzles.length && Math.random() > 0.45) {
      const mz = muzzles[Math.random() > 0.5 ? 0 : 1];
      const ca = Math.cos(a), sa = Math.sin(a);
      const wx = px + (mz.x * ca - mz.y * sa) * u;
      const wy = py + (mz.x * sa + mz.y * ca) * u;
      fx.muzzle(wx, wy, look.star);
    }
    G.weaponInterval = plan.interval;
  }

  /** 按弹型切换刚体、光晕、星芒 */
  function styleBullet(b, shape, lookKey) {
    for (const key of Object.keys(b.parts)) b.parts[key].visible = key === shape;
    const part = b.parts[shape] || b.parts.capsule;
    part.material = bulletMaterialFor(lookKey);
    const look = bulletLook(lookKey);
    if (shape === "beam") {
      b.glow.scale.set(0.34, 3.4, 1);
      b.star.scale.set(0.5, 2.2, 1);
    } else if (shape === "plasma") {
      b.glow.scale.setScalar(1.5);
      b.star.scale.setScalar(1.1);
    } else if (shape === "shard") {
      b.glow.scale.setScalar(0.72);
      b.star.scale.set(0.6, 0.6, 1);
    } else if (shape === "comet") {
      b.glow.scale.set(0.7, 1.2, 1);
      b.star.scale.set(0.5, 0.5, 1);
    } else {
      b.glow.scale.set(0.52, 0.86, 1);
      b.star.scale.set(0.44, 0.64, 1);
    }
    b.glow.material.color.set(look.glow);
    b.glow.material.opacity = shape === "beam" ? 0.75 : 0.55;
    b.star.material.color.set(look.star);
    b.glow.visible = true;
    b.star.visible = shape !== "capsule" || Math.random() > 0.4;
  }

  function updateBullets(dt) {
    const b = stage.bounds;
    for (const s of G.bullets) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.turn > 0) {
        const tgt = nearestTarget(s.x, s.y);
        if (tgt) {
          const cur = Math.atan2(s.vx, s.vy);
          const want = Math.atan2(tgt.x - s.x, tgt.y - s.y);
          let diff = want - cur;
          while (diff > Math.PI) diff -= TAU;
          while (diff < -Math.PI) diff += TAU;
          const maxTurn = s.turn * dt;
          const step = clamp(diff, -maxTurn, maxTurn);
          const na = cur + step;
          const sp = Math.hypot(s.vx, s.vy);
          s.vx = Math.sin(na) * sp;
          s.vy = Math.cos(na) * sp;
          s.obj.rotation.z = na;
        }
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.obj.position.set(s.x, s.y, 0.7);
      if (s.shape === "plasma") s.parts.plasma.rotation.z += dt * 3.4;
      if (s.shape === "shard") s.parts.shard.rotation.y += dt * 6;
      if (s.shape === "comet") s.obj.scale.setScalar(stage.unit * (1 + Math.sin(G.time * 18) * 0.06));
      if (s.life <= 0 || s.y > b.top + 2 || s.y < b.bottom - 2 || s.x < b.left - 2 || s.x > b.right + 2) {
        s.active = false;
        s.obj.visible = false;
        continue;
      }
      // 敌机碰撞
      for (const e of G.enemies) {
        if (!e.alive || e === s.lastHit) continue;
        const dx = s.x - e.x;
        const dy = s.y - e.y;
        const rr = e.radius + 0.16;
        if (dx * dx + dy * dy < rr * rr) {
          s.lastHit = e;
          damageEnemy(e, s.dmg, s.x, s.y, s.color);
          if (s.slow > 0 && e.alive) applySlow(e, s.slow, s.slowLife);
          if (s.splash > 0) splashHit(e.x, e.y, s.splash * stage.unit, s.splashDmg || s.dmg, s.color);
          if (s.pierce > 0) {
            s.pierce -= 1;
          } else {
            s.active = false;
            s.obj.visible = false;
          }
          break;
        }
      }
      if (!s.active) continue;
      // BOSS 碰撞
      if (G.boss && !G.boss.dying) {
        const bo = G.boss;
        const cs = bo.collisionScale || 1;
        const hw = (bo.def.hitW || 3.6) * stage.unit * cs * 1.08;
        const hh = (bo.def.hitH || 2.1) * stage.unit * cs * 1.08;
        const dx = (s.x - bo.x) / hw;
        const dy = (s.y - bo.y) / hh;
        if (dx * dx + dy * dy < 1) {
          damageBoss(s.dmg, s.x, s.y, s.color);
          if (s.splash > 0) splashHit(s.x, s.y, s.splash * stage.unit, s.splashDmg || s.dmg, s.color);
          if (s.pierce > 0) s.pierce -= 1;
          else {
            s.active = false;
            s.obj.visible = false;
          }
        }
      }
    }

    for (const s of G.eBullets) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.turn > 0) {
        const p = G.player.position;
        const cur = Math.atan2(s.vx, s.vy);
        const want = Math.atan2(p.x - s.x, p.y - s.y);
        let diff = want - cur;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        const na = cur + clamp(diff, -s.turn * dt, s.turn * dt);
        const sp = Math.hypot(s.vx, s.vy);
        s.vx = Math.sin(na) * sp;
        s.vy = Math.cos(na) * sp;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.obj.position.set(s.x, s.y, 0.6);
      s.obj.rotation.z += dt * s.spin;
      if (s.life <= 0 || s.y < b.bottom - 2 || s.y > b.top + 2 || s.x < b.left - 2 || s.x > b.right + 2) {
        s.active = false;
        s.obj.visible = false;
        continue;
      }
      const p = G.player;
      if (p && p.visible) {
        const dx = s.x - p.position.x;
        const dy = s.y - p.position.y;
        if (dx * dx + dy * dy < (0.3 * stage.unit) ** 2) {
          s.active = false;
          s.obj.visible = false;
          damagePlayer(s.x, s.y);
        }
      }
    }
  }

  /** 等离子爆裂：范围内连带伤害 */
  function splashHit(x, y, radius, dmg, color) {
    fx.burst(x, y, color || 0x6dff9f, { scale: radius / (1.6 * stage.unit), count: 12 });
    for (const e of G.enemies) {
      if (!e.alive) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy < radius * radius) damageEnemy(e, dmg * 0.6, e.x, e.y, color);
    }
    if (G.boss && !G.boss.dying) {
      const bo = G.boss;
      const dx = bo.x - x;
      const dy = bo.y - y;
      if (dx * dx + dy * dy < radius * radius * 1.4) damageBoss(dmg * 0.6, x, y, color);
    }
  }

  /* ================================================================ 补给 */
  function isMod(kind) {
    return !!MODS[kind];
  }

  function spawnPickup(kind, x, y) {
    const mod = isMod(kind);
    const model = mod ? createOrb(kind) : createPickup(kind);
    model.scale.setScalar((mod ? 0.62 : 0.78) * stage.unit);
    model.position.set(x, y, 0.35);
    root.add(model);
    const shadow = stage.makeShadow(stage.unit * (mod ? 0.5 : 0.7));
    shadow.position.set(-0.1, -0.22, -0.3);
    shadow.material.opacity = 0.28;
    model.add(shadow);
    const color = mod ? MODS[kind].color : kind === "shield" ? 0x9ff5ff : 0xffd36a;
    const p = {
      kind,
      mod,
      color,
      model,
      refs: model.userData.refs,
      x, y,
      vx: rand(-0.15, 0.15) * stage.unit,
      vy: -WORLD.pickupSpeed * stage.H,
      life: mod ? POWERUPS.life + 2 : POWERUPS.life,
      phase: rand(0, TAU),
      trailTimer: 0,
      magnet: false,
      alive: true
    };
    G.pickups.push(p);
    return p;
  }

  /** 拾取光点 → 切换弹型；护盾/散射沿用原规则 */
  function collectPickup(p) {
    p.alive = false;
    root.remove(p.model);
    const i = G.pickups.indexOf(p);
    if (i >= 0) G.pickups.splice(i, 1);
    fx.pickup(p.x, p.y, p.color);
    if (p.mod) fx.burst(p.x, p.y, p.color, { scale: 1.4, count: 14 });
    if (audio) audio.play("powerup", { volume: 0.7, rate: p.mod ? rand(1.1, 1.3) : 1 });

    if (p.kind === "shield") {
      G.shieldTime = PLAYER.shieldTime;
      if (!G.shieldGroup) G.shieldGroup = fx.attachShield(G.player);
      if (audio) audio.play("shield", { volume: 0.6 });
      emit("onPowerup", { kind: "shield", level: G.power });
    } else if (p.mod) {
      G.mod = p.kind;
      G.modTime = MODS[p.kind].life;
      emit("onMod", { kind: p.kind, seconds: Math.ceil(G.modTime) });
      emit("onPowerup", { kind: p.kind, level: G.power, mod: true });
    } else if (G.power < POWERUPS.spreadMax) {
      G.power += 1;
      emit("onPowerup", { kind: "spread", level: G.power });
    } else {
      addScore(150);
      emit("onPowerup", { kind: "spread", level: G.power, maxed: true });
    }
    updateShieldUI(true);
    if (G.tutorial && G.tutorial.step === 2) advanceTutorial(3);
  }

  /* ================================================================ 进化 */
  function addXp(n) {
    if (!n) return;
    G.xp += n;
    const stage2 = evoStage(G.xp);
    if (stage2 > G.evo) evolveTo(stage2);
    emit("onEvo", evoSnapshot());
  }

  function evoSnapshot() {
    const pr = evoProgress(G.xp);
    const st = EVOLUTION.stages[pr.stage];
    return {
      stage: pr.stage,
      key: st.key,
      form: st.form,
      pips: st.pips,
      ratio: pr.stage >= EVOLUTION.stages.length - 1 ? 1 : pr.ratio,
      maxed: pr.stage >= EVOLUTION.stages.length - 1,
      xp: G.xp
    };
  }

  function evolveTo(idx) {
    G.evo = idx;
    if (idx > G.bestEvo) G.bestEvo = idx;
    const st = EVOLUTION.stages[idx];
    G.player.scale.setScalar(stage.unit * st.scale);
    if (G.aura) {
      fx.detachAura(G.aura);
      G.aura = null;
    }
    G.aura = fx.attachAura(G.player, idx, st.aura);
    fx.evolveBurst(G.player.position.x, G.player.position.y, st.aura);
    stage.shake(0.32);
    G.invuln = Math.max(G.invuln, 0.7);
    emit("onBanner", { key: "evo_up", vars: { name: st.key, n: idx + 1 }, type: "evo" });
    emit("onEvo", evoSnapshot());
    if (audio) {
      audio.play("powerup", { volume: 0.85, rate: 1.25 });
      audio.play("high", { volume: 0.55 });
    }
  }

  function refreshAura() {
    const st = EVOLUTION.stages[G.evo];
    G.player.scale.setScalar(stage.unit * st.scale);
    if (G.aura) {
      fx.detachAura(G.aura);
      G.aura = null;
    }
    if (G.evo > 0) G.aura = fx.attachAura(G.player, G.evo, st.aura);
  }

  function updatePickups(dt) {
    const p = G.player ? G.player.position : { x: 0, y: 0 };
    const mag = WORLD.magnetRadius * stage.unit;
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const k = G.pickups[i];
      if (!k.alive) continue;
      k.life -= dt;
      k.phase += dt * (k.mod ? 3.1 : 2.2);
      const dx = p.x - k.x;
      const dy = p.y - k.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < mag * mag) {
        k.magnet = true;
        const d = Math.sqrt(d2) || 1;
        k.x += (dx / d) * (14 * stage.unit) * dt;
        k.y += (dy / d) * (14 * stage.unit) * dt;
      } else {
        k.y += k.vy * dt;
        k.x += Math.sin(k.phase * 0.9) * 0.3 * stage.unit * dt + k.vx * dt;
      }
      k.model.position.set(k.x, k.y, 0.35 + Math.sin(k.phase) * 0.06);
      if (k.mod) {
        const r = k.refs;
        k.model.rotation.z = Math.sin(k.phase * 0.8) * 0.2;
        if (r.core) r.core.rotation.y += dt * r.spin;
        if (r.ringA) r.ringA.rotation.z += dt * 1.9;
        if (r.ringB) r.ringB.rotation.z -= dt * 2.6;
        if (r.satellites) {
          r.satellites.forEach((s, j) => {
            const a = k.phase * 1.6 + (j / r.satellites.length) * TAU;
            s.position.set(Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.3 * Math.sin(a * 2));
          });
        }
        if (r.halo) r.halo.material.opacity = 0.5 + Math.sin(k.phase * 2.6) * 0.22;
        if (r.flash) {
          r.flash.material.rotation += dt * 1.4;
          r.flash.scale.setScalar(1.3 + Math.sin(k.phase * 3.4) * 0.35);
        }
        // 拖尾光点
        k.trailTimer -= dt;
        if (k.trailTimer <= 0) {
          k.trailTimer = 0.09;
          fx.trail(k.x, k.y, k.color, 1.5);
        }
      } else {
        k.model.rotation.z = Math.sin(k.phase * 0.7) * 0.14;
        k.model.rotation.y = Math.sin(k.phase * 0.5) * 0.24;
        const r = k.refs;
        if (r.prop) r.prop.rotation.z += dt * 12;
        if (r.halo) r.halo.material.opacity = 0.38 + Math.sin(k.phase * 2.4) * 0.18;
      }
      if (k.life < 3) k.model.visible = Math.sin(k.life * 16) > -0.2;
      if (k.life <= 0) {
        k.alive = false;
        root.remove(k.model);
        G.pickups.splice(i, 1);
        continue;
      }
      if (d2 < (1.15 * stage.unit) ** 2) collectPickup(k);
    }
  }

  /* ================================================================ BOSS */
  /** 每个 BOSS 的弹丸形状（配色见 config/levels.js 各 BOSS 的 bar 字段） */
  const BOLT_SHAPE = { baron: "orb", storm: "shard", iron: "orb", frost: "shard", void: "orb" };

  function bossMuzzle(bo, i) {
    const list = (bo.refs && bo.refs.muzzles) || [];
    const m = list.length ? list[i % list.length] : { x: 0, y: -1.6, z: 0.6 };
    return { x: bo.x + m.x * bo.scale, y: bo.y + m.y * bo.scale };
  }

  function spawnBoss() {
    const tier = bossTierFor(G.wave);
    const info = bossFor(tier);
    const def = info.def;
    const factory = BOSS_FACTORY[def.model] || createBoss;
    const model = factory();
    const baseScale = def.scale * stage.unit;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const fitScale = Math.min(stage.W * 0.66 / Math.max(0.001, size.x), stage.H * 0.36 / Math.max(0.001, size.y));
    const bossScale = Math.min(baseScale, fitScale);
    model.scale.setScalar(bossScale);
    const b = stage.bounds;
    const y = b.top + 6 * stage.unit;
    model.position.set(0, y, 0);
    root.add(model);
    const refs = model.userData.refs || {};
    const hp = def.hp + info.cycle * def.hpPerCycle;
    const mv = def.move || {};
    // 让模型最高点（含上下浮动余量）落在 HUD 安全线之下，否则会被血条挡住
    const hudLine = b.top - stage.H * (BOSS.hudSafe || 0.265);
    const topClear = box.max.y * bossScale + Math.max(0, (mv.bob || 0) * 1.5 * stage.unit);
    const targetY = Math.min(b.top - stage.H * def.entryY, hudLine - topClear);

    G.boss = {
      def,
      tier,
      cycle: info.cycle,
      model,
      refs,
      x: 0,
      y,
      targetY,
      scale: bossScale,
      collisionScale: bossScale / baseScale,
      hp,
      maxHp: hp,
      phase: -1,
      t: 0,
      entering: true,
      cd: {},
      spiralA: rand(0, TAU),
      lungeT: def.move && def.move.lunge ? def.move.lunge : 6.5,
      lunging: false,
      lungePhase: 0,
      burstLeft: 0,
      burstTimer: 0,
      dying: false,
      deathTimer: 0,
      flash: 0
    };
    // 模型层若没标 rest，这里补一份，供 bob 动画回位
    if (Array.isArray(refs.anim)) {
      for (const a of refs.anim) {
        if (!a.node) continue;
        if (!a.node.userData.rest) a.node.userData.rest = a.node.position.clone();
        if (a.type === "prop" || a.type === "spin") a.node.userData.spinDriven = true;
      }
    }
    emit("onBoss", {
      key: def.key, name: def.name, tag: def.tag, bar: def.bar,
      hp, maxHp: hp, tier, cycle: info.cycle
    });
    G.state = "boss";
    emit("onBanner", { key: "boss_in", vars: { name: def.name, key: def.key }, type: "warn" });
    if (audio) audio.playMusic(deps.bgm ? deps.bgm.boss : "boss_theme", { fade: 1.2, volume: 0.7 });
  }

  function bossPhaseFor(def, ratio) {
    const ph = def.phases;
    for (let i = ph.length - 1; i >= 0; i--) if (ratio <= ph[i].at) return i;
    return 0;
  }

  function damageBoss(dmg, x, y, color) {
    const bo = G.boss;
    if (!bo || bo.dying) return;
    const cap = bo.def.dmgCap;
    bo.hp -= cap ? Math.min(dmg, cap) : dmg;
    bo.flash = 0.08;
    if (audio) audio.play("hit", { volume: 0.25, rate: 1.12, throttle: 40 });
    fx.hit(x, y, color || 0xffe2a0);
    emit("onBossHp", { hp: Math.max(0, bo.hp), maxHp: bo.maxHp });
    if (bo.hp <= 0) {
      bo.hp = 0;
      bo.dying = true;
      bo.deathTimer = 2.6;
      emit("onBossHp", { hp: 0, maxHp: bo.maxHp });
      fx.bossExplode(bo.x, bo.y, () => {
        if (audio) audio.play("bossBoom", { volume: 1.0 });
      });
      stage.shake(0.45);
      if (audio) audio.play("explosion", { volume: 0.8 });
    }
  }

  /* ------------------------------------------------ 弹幕原语 */
  function boltColor(bo) {
    return bo.def.bar;
  }

  function fanBurst(bo, cfg, count) {
    const p = G.player.position;
    const aim = Math.atan2(p.x - bo.x, bo.y - p.y);
    const speed = (cfg.fanSpeed || cfg.aimSpeed || 0.36) * stage.H * (1 + bo.cycle * 0.1);
    const n = count || cfg.fanCount || 3;
    const spread = cfg.spread || 0.34;
    const mz = bossMuzzle(bo, 0);
    for (let i = 0; i < n; i++) {
      const a = aim + (i - (n - 1) / 2) * (spread / Math.max(1, n - 1));
      spawnEnemyBullet(
        mz.x + Math.sin(a) * 1.1 * stage.unit,
        mz.y,
        Math.sin(a) * speed,
        -Math.cos(a) * speed,
        n > 4,
        { color: boltColor(bo), shape: BOLT_SHAPE[bo.def.key] }
      );
    }
    fx.muzzle(mz.x, mz.y, boltColor(bo));
    if (audio) audio.play("shoot", { volume: 0.45, rate: 0.6 });
  }

  function ringBurst(bo, cfg) {
    const count = cfg.ringCount || 14;
    const speed = (cfg.ringSpeed || 0.3) * stage.H * (1 + bo.cycle * 0.08);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + bo.t * 0.6;
      spawnEnemyBullet(
        bo.x + Math.cos(a) * 1.6 * stage.unit,
        bo.y - 1.2 * stage.unit + Math.sin(a) * 0.8 * stage.unit,
        Math.cos(a) * speed,
        Math.sin(a) * speed - 0.03 * stage.H,
        false,
        { color: boltColor(bo), shape: BOLT_SHAPE[bo.def.key] }
      );
    }
    fx.burst(bo.x, bo.y - stage.unit, boltColor(bo), { scale: 1.6, count: 8 });
    if (audio) audio.play("warn", { volume: 0.5 });
  }

  /** 螺旋臂：每次 tick 沿旋转角射出数发 */
  function spiralTick(bo, cfg) {
    const arms = cfg.spiralArms || 2;
    const speed = (cfg.spiralSpeed || 0.32) * stage.H * (1 + bo.cycle * 0.1);
    bo.spiralA += cfg.spiralStep || 0.4;
    for (let i = 0; i < arms; i++) {
      const a = bo.spiralA + (i / arms) * TAU;
      spawnEnemyBullet(
        bo.x + Math.cos(a) * 1.2 * stage.unit,
        bo.y + Math.sin(a) * 0.6 * stage.unit,
        Math.cos(a) * speed,
        Math.sin(a) * speed * 0.7 - 0.05 * stage.H,
        false,
        { color: boltColor(bo), shape: BOLT_SHAPE[bo.def.key], spin: 8 }
      );
    }
    if (audio) audio.play("shoot", { volume: 0.2, rate: 1.4, throttle: 90 });
  }

  /** 弹幕墙：整排子弹留出缺口，逼玩家找缝穿 */
  function wallBurst(bo, cfg) {
    const b = stage.bounds;
    const cols = cfg.wallCount || 9;
    const gap = cfg.wallGap === undefined ? 3 : cfg.wallGap;
    const speed = (cfg.wallSpeed || 0.34) * stage.H * (1 + bo.cycle * 0.08);
    const gapStart = Math.floor(rand(0, Math.max(1, cols - gap)));
    for (let i = 0; i < cols; i++) {
      if (i >= gapStart && i < gapStart + gap) continue;
      const x = b.left + ((i + 0.5) / cols) * (b.right - b.left);
      spawnEnemyBullet(x, bo.y - 1.4 * stage.unit, 0, -speed, false, {
        color: boltColor(bo), shape: BOLT_SHAPE[bo.def.key], life: 9
      });
    }
    fx.burst(bo.x, bo.y - stage.unit * 1.2, boltColor(bo), { scale: 2.2, count: 10 });
    stage.shake(0.14);
    if (audio) audio.play("warn", { volume: 0.55, rate: 0.85 });
  }

  /** 炮塔瞄准齐射 */
  function aimBurst(bo, cfg) {
    const count = cfg.aimCount || cfg.fanCount || 3;
    const speed = (cfg.aimSpeed || 0.46) * stage.H * (1 + bo.cycle * 0.1);
    const p = G.player.position;
    for (let i = 0; i < count; i++) {
      const mz = bossMuzzle(bo, i);
      const a = Math.atan2(p.x - mz.x, mz.y - p.y) + rand(-0.09, 0.09);
      spawnEnemyBullet(mz.x, mz.y, Math.sin(a) * speed, -Math.cos(a) * speed, false, {
        color: boltColor(bo), shape: BOLT_SHAPE[bo.def.key]
      });
    }
    fx.muzzle(bo.x, bo.y - stage.unit, boltColor(bo));
    if (audio) audio.play("shoot", { volume: 0.4, rate: 0.8 });
  }

  /** 冰锥雨：屏幕上方随机位置落下 */
  function rainTick(bo, cfg) {
    const b = stage.bounds;
    const n = cfg.rainCount || 4;
    const speed = (cfg.rainSpeed || 0.52) * stage.H;
    for (let i = 0; i < n; i++) {
      const x = rand(-0.85, 0.85) * b.halfW;
      spawnEnemyBullet(x, b.top + 0.6 * stage.unit, 0, -speed, false, {
        color: 0xa8e4ff, shape: "shard", spin: 10, life: 7
      });
    }
    if (audio) audio.play("shoot", { volume: 0.2, rate: 1.7, throttle: 80 });
  }

  /** 冰柱齐射：从机身向下扇形抛出粗大冰棱 */
  function icicleTick(bo, cfg) {
    const n = cfg.icicleCount || 6;
    const speed = (cfg.icicleSpeed || 0.62) * stage.H;
    const spread = cfg.icicleSpread || 0.7;
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      const a = Math.PI + k * spread;
      spawnEnemyBullet(
        bo.x + k * 2.4 * stage.unit,
        bo.y - 1.2 * stage.unit,
        Math.sin(a) * speed * 0.35,
        -Math.abs(Math.cos(a)) * speed,
        true,
        { color: 0xbfeaff, shape: "shard", spin: 3, life: 8 }
      );
    }
    fx.burst(bo.x, bo.y - stage.unit, 0xa8e4ff, { scale: 1.8, count: 10 });
    if (audio) audio.play("warn", { volume: 0.45, rate: 1.3 });
  }

  /** 追踪精怪：慢，但会跟着玩家绕 */
  function orbTick(bo, cfg) {
    const n = cfg.orbCount || 2;
    const speed = (cfg.orbSpeed || 0.22) * stage.H;
    for (let i = 0; i < n; i++) {
      const a = rand(0, TAU);
      spawnEnemyBullet(
        bo.x + Math.cos(a) * 2 * stage.unit,
        bo.y + Math.sin(a) * 0.8 * stage.unit,
        Math.cos(a) * speed * 0.4,
        -speed,
        true,
        { color: boltColor(bo), shape: BOLT_SHAPE[bo.def.key], turn: 0.8, life: 11, spin: 2 }
      );
    }
    if (audio) audio.play("warn", { volume: 0.35, rate: 1.5 });
  }

  function spawnMinions(bo) {
    const cs = bo.collisionScale || 1;
    const types = bo.def.minionTypes || [0, 3];
    for (let i = 0; i < 2; i++) {
      spawnEnemy(pickOne(types), {
        x: bo.x + rand(-4, 4) * stage.unit * cs,
        y: bo.y + 1.2 * stage.unit * cs,
        dropChance: i === 0 ? 0.14 : 0.06
      });
    }
  }

  /* ------------------------------------------------ 移动方式 */
  function moveBoss(bo, dt) {
    const b = stage.bounds;
    const mv = bo.def.move || { type: "sweep", amp: 0.16, rate: 0.55, bob: 0.22 };
    const amp = mv.amp * b.halfW;
    if (mv.type === "figure8") {
      bo.x = Math.sin(bo.t * mv.rate) * amp;
      bo.y = bo.targetY + Math.sin(bo.t * mv.rate * 2) * mv.bob * 1.5 * stage.unit;
      return;
    }
    if (mv.type === "dash") {
      bo.x = Math.sin(bo.t * mv.rate) * amp * (bo.lunging ? 0.35 : 1);
      bo.lungeT -= dt;
      if (!bo.lunging && bo.lungeT <= 0 && bo.phase >= 1) {
        bo.lunging = true;
        bo.lungePhase = 0;
        bo.lungeFrom = bo.y;
        bo.lungeTo = bo.targetY + stage.H * (mv.lungeDepth || 0.3);
        bo.lungeT = mv.lunge || 6.5;
        stage.shake(0.2);
        if (audio) audio.play("warn", { volume: 0.6, rate: 0.7 });
      }
      if (bo.lunging) {
        bo.lungePhase += dt;
        const k = Math.min(1, bo.lungePhase / 1.2);
        bo.y = lerp(bo.lungeFrom, bo.lungeTo, Math.sin(k * Math.PI));
        if (k >= 1) {
          bo.lunging = false;
          bo.lungePhase = 0;
        }
      } else {
        bo.y = bo.targetY + Math.sin(bo.t * 0.9) * mv.bob * stage.unit;
      }
      return;
    }
    if (mv.type === "glide") {
      const g = Math.sin(bo.t * mv.rate);
      bo.x = amp * g * (0.62 + 0.38 * Math.sin(bo.t * mv.rate * 0.37));
      bo.y = bo.targetY + (Math.sin(bo.t * 0.8) * 0.7 + Math.sin(bo.t * 1.9) * 0.3) * mv.bob * stage.unit;
      return;
    }
    bo.x = Math.sin(bo.t * mv.rate) * amp;
    bo.y = bo.targetY + Math.sin(bo.t * 0.8) * mv.bob * stage.unit;
  }

  /* ------------------------------------------------ 通用部件动画 */
  function animateBossParts(bo, dt, entering) {
    const refs = bo.refs || {};
    if (Array.isArray(refs.anim)) {
      for (const a of refs.anim) {
        const n = a.node;
        if (!n) continue;
        if (a.type === "spin" || a.type === "prop") {
          n.rotation[a.axis || "z"] += dt * (a.speed || 1) * (entering ? 0.4 : 1);
        } else if (a.type === "bob") {
          const rest = n.userData.rest || (n.userData.rest = n.position.clone());
          const amp = (a.amp === undefined ? 0.2 : a.amp) * bo.scale;
          const k = Math.sin(bo.t * (a.speed || 1.4));
          if (a.axis === "x") n.position.x = rest.x + k * amp;
          else if (a.axis === "z") n.position.z = rest.z + k * amp;
          else n.position.y = rest.y + k * amp;
        } else if (a.type === "pulse") {
          const rest = n.userData.restScale || (n.userData.restScale = n.scale.clone());
          const ranged = a.min !== undefined && a.max !== undefined;
          const mid = ranged ? (a.min + a.max) / 2 : 1;
          const amp = ranged ? (a.max - a.min) / 2 : (a.amp === undefined ? 0.1 : a.amp);
          const k = mid + Math.sin(bo.t * (a.speed || 4)) * amp;
          n.scale.set(rest.x * k, rest.y * k, rest.z * k);
        } else if (a.type === "sway") {
          n.rotation.z = Math.sin(bo.t * (a.speed || 1)) * (a.amp === undefined ? 0.2 : a.amp);
        }
      }
    }
    if (Array.isArray(refs.turrets) && !entering) {
      const p = G.player.position;
      for (const tu of refs.turrets) {
        const wx = bo.x + tu.position.x * bo.scale;
        const wy = bo.y + tu.position.y * bo.scale;
        const ang = clamp(Math.atan2(p.x - wx, wy - p.y), -0.85, 0.85);
        tu.rotation.z = lerp(tu.rotation.z, ang, 1 - Math.exp(-4 * dt));
      }
    }
    if (refs.coreGlow) refs.coreGlow.scale.setScalar(1 + Math.sin(bo.t * 4.5) * 0.12);
    if (refs.coreShell) refs.coreShell.rotation.z += dt * 0.8;
    if (refs.coreShell2) refs.coreShell2.rotation.z -= dt * 1.1;
    if (refs.props) refs.props.forEach((pr) => { if (!pr.userData.spinDriven) pr.rotation.z += dt * 9; });
  }

  /* ------------------------------------------------ 每帧驱动 */
  function updateBoss(dt) {
    const bo = G.boss;
    if (!bo) return;
    const def = bo.def;
    const cs = bo.collisionScale || 1;
    bo.t += dt;

    if (bo.dying) {
      bo.deathTimer -= dt;
      bo.model.position.x = bo.x + rand(-0.1, 0.1);
      bo.model.position.y = bo.y + rand(-0.1, 0.1);
      if (Math.random() < dt * 6) stage.shake(0.18);
      if (bo.deathTimer <= 0) {
        root.remove(bo.model);
        G.boss = null;
        G.bossKills += 1;
        addScore(def.score + (bo.tier - 1) * def.scorePerTier);
        addXp(def.xp);
        const drops = def.drops || [];
        drops.forEach((kind, i) => {
          spawnPickup(kind, bo.x + (i - (drops.length - 1) / 2) * 2.4 * stage.unit * cs, bo.y - 1.2 * stage.unit * cs);
        });
        emit("onBossEnd", { key: def.key, tier: bo.tier });
        if (audio) audio.play("victory", { volume: 0.8 });
        waveClear();
      }
      return;
    }

    if (bo.entering) {
      const k = 1 - Math.exp(-2.2 * dt);
      bo.y = lerp(bo.y, bo.targetY, k);
      if (Math.abs(bo.y - bo.targetY) < 0.1) {
        bo.y = bo.targetY;
        bo.entering = false;
      }
      bo.model.position.set(0, bo.y, 0);
      animateBossParts(bo, dt, true);
      return;
    }

    const ratio = bo.hp / bo.maxHp;
    const ph = bossPhaseFor(def, ratio);
    if (ph !== bo.phase) {
      bo.phase = ph;
      bo.cd = {};
      stage.shake(0.25);
      if (audio) audio.play("bossAlarm", { volume: 0.6, rate: 1.15 });
      emit("onBossPhase", ph);
      emit("onBanner", { key: "boss_phase", vars: { name: def.name, key: def.key, n: ph + 1 }, type: "warn" });
    }

    moveBoss(bo, dt);
    bo.model.position.set(bo.x, bo.y, 0);
    const mv = def.move || {};
    bo.model.rotation.z = Math.sin(bo.t * (mv.rate || 0.55)) * 0.035;

    if (bo.flash > 0) {
      bo.flash -= dt;
      bo.model.scale.setScalar(bo.scale * (1 + bo.flash * 0.7));
    } else {
      bo.model.scale.setScalar(bo.scale);
    }

    animateBossParts(bo, dt, false);

    const cfg = def.phases[bo.phase];
    const speedK = 1 - bo.phase * 0.12;
    for (const key of ATTACK_KEYS) {
      const v = cfg[key];
      if (v === undefined) continue;
      if (bo.cd[key] === undefined) bo.cd[key] = v * 0.45;
      bo.cd[key] -= dt;
      if (bo.cd[key] > 0) continue;
      if (key === "fan") fanBurst(bo, cfg);
      else if (key === "ring") ringBurst(bo, cfg);
      else if (key === "volley") {
        bo.burstLeft = cfg.volleyCount || cfg.fanCount || 4;
        bo.burstTimer = 0;
      } else if (key === "wall") wallBurst(bo, cfg);
      else if (key === "aim") aimBurst(bo, cfg);
      else if (key === "rain") rainTick(bo, cfg);
      else if (key === "icicle") icicleTick(bo, cfg);
      else if (key === "orb") orbTick(bo, cfg);
      else if (key === "minions") spawnMinions(bo);
      else if (key === "spiral") spiralTick(bo, cfg);
      bo.cd[key] = v * speedK;
    }

    if (bo.burstLeft > 0) {
      bo.burstTimer -= dt;
      if (bo.burstTimer <= 0) {
        fanBurst(bo, cfg, cfg.volleyCount || cfg.fanCount || 4);
        bo.burstLeft -= 1;
        bo.burstTimer = 0.15;
      }
    }
  }
  /* ================================================================ 玩家更新 */
  function updatePlayer(dt) {
    const p = G.player;
    if (!p) return;
    // 坠机 / 结算期间保持隐藏，不再复活机体
    if (G.state === "dying" || G.state === "gameover") return;
    const b = stage.bounds;
    const u = stage.unit;
    const prevX = p.position.x, prevY = p.position.y;

    // 键盘
    let kx = 0, ky = 0;
    for (const code of G.input.keys) {
      const v = KEYMAP[code];
      if (v) { kx += v[0]; ky += v[1]; }
    }
    if (kx || ky) {
      const len = Math.hypot(kx, ky) || 1;
      const sp = PLAYER.keySpeed * stage.H * dt;
      G.playerTarget.x += (kx / len) * sp;
      G.playerTarget.y += (ky / len) * sp;
    }

    const marginX = Math.max(1.5 * u, b.halfW * 0.08);
    const marginY = 1.5 * u;
    const bottomY = Math.max(marginY, stage.H * (WORLD.playerBottomInset || 0.148));
    G.playerTarget.x = clamp(G.playerTarget.x, b.left + marginX, b.right - marginX);
    G.playerTarget.y = clamp(G.playerTarget.y, b.bottom + bottomY, b.top - marginY);

    const k = 1 - Math.exp(-15 * dt);
    const nx = lerp(p.position.x, G.playerTarget.x, k);
    const ny = lerp(p.position.y, G.playerTarget.y, k);
    p.position.x = nx;
    p.position.y = ny;
    p.position.z = 0.32 + Math.sin(G.time * 2.4) * 0.045;

    const vx = (nx - prevX) / Math.max(dt, 0.0001);
    const vy = (ny - prevY) / Math.max(dt, 0.0001);
    G.playerVel.set(vx, vy);
    const bank = clamp(-vx / (stage.W * 1.6), -PLAYER.bankMax, PLAYER.bankMax);
    p.rotation.z = lerp(p.rotation.z, bank, 1 - Math.exp(-9 * dt));
    p.rotation.x = lerp(p.rotation.x, clamp(vy / (stage.H * 2.4), -0.22, 0.22), 1 - Math.exp(-7 * dt));

    if (G.playerRefs.prop) G.playerRefs.prop.rotation.z += dt * 30;
    if (G.playerRefs.propBlur) G.playerRefs.propBlur.material.opacity = 0.2 + Math.sin(G.time * 20) * 0.03;
    if (G.playerRefs.wingLights) {
      G.playerRefs.wingLights.forEach((l, i) => {
        l.scale.setScalar(0.05 * (1 + Math.sin(G.time * 6 + i * 2) * 0.12));
      });
    }

    // 无敌闪烁
    if (G.invuln > 0) {
      G.invuln -= dt;
      p.visible = Math.sin(G.time * 34) > -0.3;
    } else {
      p.visible = true;
    }

    // 护盾倒计时
    if (G.shieldTime > 0) {
      G.shieldTime -= dt;
      updateShieldUI();
      if (G.shieldTime <= 0) {
        G.shieldTime = 0;
        if (G.shieldGroup) {
          fx.detachShield(G.shieldGroup);
          G.shieldGroup = null;
        }
        updateShieldUI(true);
      }
    }

    // 光点形态倒计时
    if (G.modTime > 0) {
      G.modTime -= dt;
      if (G.modTime <= 0) {
        G.modTime = 0;
        G.mod = null;
        emit("onMod", { kind: null, seconds: 0 });
      } else {
        const sec = Math.ceil(G.modTime);
        if (sec !== lastModSec) {
          lastModSec = sec;
          emit("onMod", { kind: G.mod, seconds: sec });
        }
      }
    }

    // 自动开火（射速由形态/光点决定）
    if (G.state === "playing" || G.state === "boss" || G.state === "tutorial") {
      G.fireTimer -= dt;
      if (G.fireTimer <= 0) {
        firePlayer();
        G.fireTimer = G.weaponInterval || PLAYER.fireInterval;
      }
    }
  }

  let lastModSec = -1;

  /** 更新护盾 UI（每 0.25 秒或状态变化时） */
  let lastShieldSec = -1;
  function updateShieldUI(force) {
    const sec = Math.ceil(G.shieldTime);
    if (force || sec !== lastShieldSec) {
      lastShieldSec = sec;
      emit("onShield", { seconds: Math.max(0, sec) });
    }
  }

  /* ================================================================ 碰撞：玩家 */
  function updatePlayerCollisions() {
    const p = G.player;
    if (!p || !p.visible) return;
    const px = p.position.x, py = p.position.y;
    const pr = PLAYER.hitRadius * stage.unit;
    const u = stage.unit;

    for (const e of G.enemies) {
      if (!e.alive) continue;
      const dx = px - e.x, dy = py - e.y;
      const rr = pr + e.radius * 0.82;
      if (dx * dx + dy * dy < rr * rr) {
        if (G.shieldTime > 0) {
          breakShield();
          killEnemy(e);
        } else {
          damagePlayer(e.x, e.y);
        }
        return;
      }
    }

    if (G.boss && !G.boss.dying) {
      const bo = G.boss;
      const cs = bo.collisionScale || 1;
      const dx = (px - bo.x) / ((bo.def.hitW || 3.6) * u * cs);
      const dy = (py - bo.y) / ((bo.def.hitH || 2.1) * u * cs);
      if (dx * dx + dy * dy < 1) {
        if (G.shieldTime > 0) breakShield();
        else damagePlayer(px, py);
      }
    }
  }

  function breakShield() {
    G.shieldTime = 0;
    if (G.shieldGroup) {
      fx.detachShield(G.shieldGroup);
      G.shieldGroup = null;
    }
    fx.shieldBreak(G.player.position.x, G.player.position.y);
    G.invuln = PLAYER.invulnTime;
    stage.shake(0.3);
    if (audio) audio.play("shieldBreak", { volume: 0.8 });
    updateShieldUI(true);
  }

  function damagePlayer(hx, hy) {
    if (G.invuln > 0 || G.state === "dying" || G.state === "gameover" || G.state === "rest" || G.state === "bossIntro") return;
    if (G.state === "tutorial") {
      // 教学期不判死，给一次友好的击退与无敌
      G.invuln = 2.2;
      stage.shake(0.35);
      fx.explode(G.player.position.x, G.player.position.y, { scale: 0.7, debris: false, colors: [0xfff0c0, 0xffb27a] });
      if (audio) audio.play("playerBoom", { volume: 0.5 });
      emit("onTutorialHit", null);
      return;
    }
    if (G.shieldTime > 0) {
      breakShield();
      return;
    }
    G.state = "dying";
    G.dyingTimer = 1.5;
    G.player.visible = false;
    if (G.shieldGroup) {
      fx.detachShield(G.shieldGroup);
      G.shieldGroup = null;
    }
    fx.explode(G.player.position.x, G.player.position.y, {
      scale: 2.2, colors: [0xfff0c0, 0xffb27a, 0xff7a5c], debris: true
    });
    stage.shake(0.65);
    if (audio) {
      audio.play("playerBoom", { volume: 1 });
      audio.stopMusic(0.8);
    }
    emit("onDying", null);
  }

  /* ================================================================ 计分 */
  function addScore(n) {
    G.score += n;
    emit("onScore", G.score);
    if (G.score > G.best) G.best = G.score;
  }

  /* ================================================================ 教学 */
  function startTutorial() {
    G.tutorial = {
      step: 0,
      timer: 0,
      target: null,
      moved: 0,
      owl: null,
      started: false
    };
    G.state = "tutorial";
    G.spawnTimer = 999;
    G.waveTimer = 999;
    emit("onTutorial", { step: 0 });
    // 教学期间自动开火，但初始不加敌人
  }

  function advanceTutorial(step) {
    if (!G.tutorial) return;
    if (G.tutorial.step >= 3) {
      finishTutorial();
      return;
    }
    G.tutorial.step = step;
    G.tutorial.timer = 0;
    emit("onTutorial", { step });

    if (step === 1) {
      // 第一架练习侦察机
      const b = stage.bounds;
      const e = spawnEnemy(0, {
        x: 0,
        y: b.top - stage.H * 0.22,
        hp: 3,
        dropChance: 0,
        training: true,
        scale: 0.95
      });
      e.speed = 0.035;
      G.tutorial.target = e;
    } else if (step === 2) {
      const b = stage.bounds;
      const p = spawnPickup("shield", b.halfW * 0.45, b.top - stage.H * 0.18);
      p.vy = -0.09 * stage.H;
      G.tutorial.target = p;
    } else if (step === 3) {
      const b = stage.bounds;
      const owl = spawnEnemy(3, {
        x: b.halfW * 0.42,
        y: b.top - stage.H * 0.12,
        dropChance: 0,
        training: true
      });
      owl.leaving = false;
      owl.shots = 1;
      owl.shotTimer = 1.8;
      owl.hoverY = b.top - stage.H * 0.3;
      owl.speed = 0.06;
      G.tutorial.owl = owl;
      G.tutorial.target = owl;
      G.tutorial.timer = 0;
    }
  }

  function finishTutorial() {
    G.tutorial = null;
    emit("onTutorial", { done: true });
    // 清理教学单位
    for (const e of [...G.enemies]) {
      e.alive = false;
      root.remove(e.model);
    }
    G.enemies.length = 0;
    for (const k of [...G.pickups]) {
      k.alive = false;
      root.remove(k.model);
    }
    G.pickups.length = 0;
    startWave(1);
  }

  function updateTutorial(dt) {
    const t = G.tutorial;
    if (!t) return;
    t.timer += dt;

    if (t.step === 0) {
      const moved = G.player.position.distanceTo(new THREE.Vector3(G.input.startPlayer.x, G.input.startPlayer.y, 0.32));
      if (moved > 0.4 * stage.unit || G.input.keys.size > 0) t.moved += dt;
      else if (t.moved > 0) t.moved = Math.max(0, t.moved - dt * 0.5);
      if (t.moved > 0.35 && (G.input.dragging || G.input.keys.size > 0)) advanceTutorial(1);
      else if (t.timer > TUTORIAL.stepTimeout) advanceTutorial(1);
      emit("onTutorialTarget", null);
    } else if (t.step === 1) {
      emit("onTutorialTarget", t.target && t.target.alive ? worldMarker(t.target.x, t.target.y) : null);
      if (t.timer > TUTORIAL.stepTimeout) advanceTutorial(2);
    } else if (t.step === 2) {
      emit("onTutorialTarget", t.target && t.target.alive ? worldMarker(t.target.x, t.target.y) : null);
      if (t.timer > TUTORIAL.stepTimeout + 3) advanceTutorial(3);
    } else if (t.step === 3) {
      const owlAlive = t.owl && t.owl.alive;
      emit("onTutorialTarget", owlAlive ? worldMarker(t.owl.x, t.owl.y) : null);
      if (t.timer > 5.5 || !owlAlive) finishTutorial();
    }
  }

  function worldMarker(x, y) {
    const s = stage.project(new THREE.Vector3(x, y, 0.7));
    return { x: s.x, y: s.y, visible: s.visible };
  }

  /* ================================================================ 更新 */
  function update(dt) {
    if (G.paused) return;
    dt = Math.min(Math.max(dt, 0), 0.05);
    G.time += dt;
    if (G.state === "playing" || G.state === "boss" || G.state === "tutorial") G.runTime += dt;

    if (G.menu) {
      updateMenuScene(dt);
      return;
    }

    if (G.state === "idle") return;

    updatePlayer(dt);
    updateEnemies(dt);
    updateBullets(dt);
    updatePickups(dt);
    updatePlayerCollisions();

    if (G.boss) updateBoss(dt);

    if (G.tutorial) updateTutorial(dt);

    if (G.state === "playing") {
      G.waveTimer -= dt;
      G.spawnTimer -= dt;
      G.eliteTimer -= dt;
      if (G.spawnTimer <= 0 && G.enemies.length < maxEnemies()) {
        const elite = G.eliteTimer <= 0 && G.wave >= WAVES.elite.fromWave;
        const type = pickEnemyType();
        const e = spawnEnemy(type, { elite });
        if (elite) {
          fx.burst(e.x, e.y, 0xffd24a, { scale: 1.6, count: 12 });
          G.eliteTimer = eliteInterval(G.wave);
          emit("onBanner", { key: "elite_in", type: "warn" });
          if (audio) audio.play("warn", { volume: 0.55, rate: 1.2 });
        }
        // 第 8 波起侦察机成对出现
        if (!elite && type === 0) {
          for (let i = 1; i < packSize(); i++) {
            if (G.enemies.length >= maxEnemies()) break;
            spawnEnemy(0, { x: clamp(e.x + rand(-2.4, 2.4) * stage.unit, -0.8 * stage.bounds.halfW, 0.8 * stage.bounds.halfW) });
          }
        }
        G.spawnTimer = spawnInterval() * rand(0.78, 1.16);
      }
      if (G.waveTimer <= 0) waveClear();
    } else if (G.state === "rest") {
      G.restTimer -= dt;
      if (G.restTimer <= 0) {
        startWave(G.wave + 1);
        if (G.boss === null && G.wave % WAVES.bossEvery === 1) {
          if (audio) audio.playMusic(deps.bgm ? deps.bgm.patrol : "sky_patrol", { fade: 1.2 });
        }
      }
    } else if (G.state === "bossIntro") {
      G.bossIntro -= dt;
      if (G.bossIntro <= 0 && !G.boss) spawnBoss();
    } else if (G.state === "dying") {
      G.dyingTimer -= dt;
      stage.shake(0.06);
      if (G.dyingTimer <= 0) {
        G.state = "gameover";
        emit("onGameOver", {
          score: G.score,
          wave: G.wave,
          kills: G.kills,
          bosses: G.bossKills,
          power: G.power,
          evo: G.bestEvo,
          xp: G.xp,
          canRevive: !G.reviveUsed
        });
      }
    }
  }

  /* ================================================================ 运行时控制 */
  function resetRun() {
    for (const e of G.enemies) root.remove(e.model);
    G.enemies.length = 0;
    for (const k of G.pickups) root.remove(k.model);
    G.pickups.length = 0;
    for (const b of G.bullets) { b.active = false; b.obj.visible = false; }
    for (const b of G.eBullets) { b.active = false; b.obj.visible = false; }
    if (G.boss) { root.remove(G.boss.model); G.boss = null; }
    if (G.shieldGroup) { fx.detachShield(G.shieldGroup); G.shieldGroup = null; }
    fx.clear();
    G.score = 0;
    G.wave = 1;
    G.kills = 0;
    G.bossKills = 0;
    G.power = 1;
    G.xp = 0;
    G.evo = 0;
    G.bestEvo = 0;
    G.mod = null;
    G.modTime = 0;
    G.weaponInterval = PLAYER.fireInterval;
    G.eliteTimer = Infinity;
    lastModSec = -1;
    if (G.aura) {
      fx.detachAura(G.aura);
      G.aura = null;
    }
    G.shieldTime = 0;
    G.invuln = 0;
    G.fireTimer = 0;
    G.reviveUsed = false;
    G.runTime = 0;
    G.menu = false;
    G.paused = false;
    G.tutorial = null;
    G.banner = null;
    lastShieldSec = -1;
    resetPlayerPosition();
    emit("onScore", 0);
    emit("onWave", 1);
    emit("onPowerup", { kind: "spread", level: 1 });
    emit("onShield", { seconds: 0 });
    emit("onMod", { kind: null, seconds: 0 });
    emit("onEvo", evoSnapshot());
    emit("onBossHp", null);
  }

  function startRun(opts = {}) {
    stopMenuScene();
    resetRun();
    if (opts.tutorial) {
      startTutorial();
    } else {
      startWave(1);
      if (audio) audio.playMusic(deps.bgm ? deps.bgm.patrol : "sky_patrol", { fade: 1.2 });
    }
  }

  function pause() {
    if (G.state === "gameover" || G.state === "idle") return;
    G.paused = true;
    if (audio) audio.duck(true);
  }
  function resume() {
    G.paused = false;
    if (audio) audio.duck(false);
    if (audio && !G.menu) {
      const key = G.boss ? (deps.bgm ? deps.bgm.boss : "boss_theme") : (deps.bgm ? deps.bgm.patrol : "sky_patrol");
      audio.playMusic(key, { fade: 0.5 });
    }
  }

  function revive() {
    if (G.reviveUsed) return false;
    G.reviveUsed = true;
    G.state = "playing";
    G.player.visible = true;
    G.invuln = 3;
    G.dyingTimer = 0;
    resetPlayerPosition();
    G.invuln = 3;
    for (const b of G.eBullets) { b.active = false; b.obj.visible = false; }
    for (const e of [...G.enemies]) {
      if (Math.abs(e.y - G.player.position.y) < stage.H * 0.3) killEnemy(e);
    }
    fx.pickup(G.player.position.x, G.player.position.y, 0xfff2b0);
    // 复活跌一档形态，能量回到该档门槛
    if (G.evo > EVOLUTION.loseOnRevive) {
      const to = G.evo - EVOLUTION.loseOnRevive;
      G.evo = to;
      G.xp = EVOLUTION.stages[to].xp;
      refreshAura();
      emit("onEvo", evoSnapshot());
    }
    G.mod = null;
    G.modTime = 0;
    emit("onMod", { kind: null, seconds: 0 });
    G.shieldTime = PLAYER.shieldTime * 0.5;
    if (!G.shieldGroup) G.shieldGroup = fx.attachShield(G.player);
    updateShieldUI(true);
    if (audio) audio.playMusic(G.boss ? (deps.bgm ? deps.bgm.boss : "boss_theme") : (deps.bgm ? deps.bgm.patrol : "sky_patrol"), { fade: 0.8 });
    return true;
  }

  /* ================================================================ 菜单演示 */
  let menuUnits = [];
  function startMenuScene() {
    stopMenuScene();
    G.menu = true;
    G.state = "menu";
    G.player.visible = true;
    G.player.position.set(0, stage.bounds.centerY + stage.H * 0.055, 0.32);
    G.player.rotation.set(0, 0, 0);
    menuUnits = [];
    const b = stage.bounds;
    const f = spawnEnemy(0, { x: -b.halfW * 0.66, y: b.centerY + stage.H * 0.12, dropChance: 0 });
    f.speed = 0.02;
    const c = spawnEnemy(2, { x: b.halfW * 0.72, y: b.centerY - stage.H * 0.13, dropChance: 0 });
    c.speed = 0.015;
    const o = spawnEnemy(3, { x: -b.halfW * 0.74, y: b.centerY - stage.H * 0.04, dropChance: 0 });
    o.leaving = true;
    o.speed = 0.01;
    menuUnits = [f, c, o];
    menuUnits.forEach((e) => (e.menuHome = e.x));
  }

  function updateMenuScene(dt) {
    const p = G.player;
    const t = G.time;
    if (!p) return;
    p.visible = true;
    p.position.x = Math.sin(t * 0.42) * stage.bounds.halfW * 0.24;
    p.position.y = stage.bounds.centerY + stage.H * 0.055 + Math.sin(t * 0.8) * 0.12 * stage.unit;
    p.rotation.z = Math.cos(t * 0.42) * 0.13;
    p.rotation.x = 0.03;
    if (G.playerRefs.prop) G.playerRefs.prop.rotation.z += dt * 26;
    if (G.playerRefs.wingLights) {
      G.playerRefs.wingLights.forEach((l, i) => l.scale.setScalar(0.05 * (1 + Math.sin(t * 5 + i * 2) * 0.1)));
    }
    for (const e of G.enemies) {
      e.age += dt;
      e.x = e.menuHome + Math.sin(t * 0.5 + e.swayPhase) * 1.2 * stage.unit;
      e.y -= e.speed * stage.H * dt * 0.4;
      if (e.y < stage.bounds.bottom - 2) e.y = stage.bounds.top + 1.5;
      e.model.position.set(e.x, e.y, e.model.position.z);
      e.model.rotation.z = Math.PI + Math.sin(t * 0.5 + e.swayPhase) * 0.08;
      const r = e.refs;
      if (r.prop) r.prop.rotation.z += dt * 22;
      if (r.props) r.props.forEach((pr) => (pr.rotation.z += dt * 18));
      if (r.rotor) r.rotor.rotation.z += dt * 26;
      if (r.tailRotor) r.tailRotor.rotation.y += dt * 30;
    }
  }

  function stopMenuScene() {
    if (!G.menu) return;
    G.menu = false;
    G.state = "idle";
    for (const e of menuUnits) {
      const i = G.enemies.indexOf(e);
      if (i >= 0) G.enemies.splice(i, 1);
      root.remove(e.model);
    }
    menuUnits = [];
  }

  /* ================================================================ 标记（教程高亮） */
  function getMarkers() {
    const out = [];
    if (G.tutorial) {
      const t = G.tutorial;
      if (t.target) {
        let x, y;
        if (t.target instanceof Object && "model" in t.target) { x = t.target.x; y = t.target.y; }
        else { x = t.target.x; y = t.target.y; }
        if (x !== undefined) {
          const m = worldMarker(x, y);
          out.push({ x: m.x, y: m.y, kind: t.step === 3 ? "danger" : t.step === 2 ? "pickup" : "target" });
        }
      }
      if (t.step === 3 && t.owl && t.owl.warning && t.owl.warning.material.opacity > 0.1) {
        const m = worldMarker(t.owl.x, t.owl.y);
        out.push({ x: m.x, y: m.y, kind: "danger" });
      }
    } else if (G.state === "playing" || G.state === "boss") {
      for (const k of G.pickups) {
        if (k.life < 4) continue;
        const m = worldMarker(k.x, k.y);
        out.push({ x: m.x, y: m.y, kind: "pickup" });
      }
      if (G.boss && !G.boss.dying) {
        const m = worldMarker(G.boss.x, G.boss.y - 0.6 * stage.unit);
        out.push({ x: m.x, y: m.y, kind: "weak" });
      }
    }
    return out;
  }

  /* ================================================================ 工具 */
  function cleanup() {
    stopMenuScene();
    for (const e of G.enemies) root.remove(e.model);
    G.enemies.length = 0;
    for (const k of G.pickups) root.remove(k.model);
    G.pickups.length = 0;
    if (G.boss) { root.remove(G.boss.model); G.boss = null; }
    if (G.shieldGroup) { fx.detachShield(G.shieldGroup); G.shieldGroup = null; }
    if (G.aura) { fx.detachAura(G.aura); G.aura = null; }
    stage.canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    stage.scene.remove(root);
  }

  buildPlayer();
  startMenuScene();

  const game = {
    startRun,
    startMenuScene,
    stopMenuScene,
    stopRun: resetRun,
    pause,
    resume,
    revive,
    update,
    getMarkers,
    addXp,
    spawnPickup,
    nextTutorial: () => { if (G.tutorial) advanceTutorial(G.tutorial.step + 1); },
    skipTutorial: () => { if (G.tutorial) finishTutorial(); },
    cleanup,
    resetPlayerPosition,
    state: () => G.state,
    isPaused: () => G.paused,
    _state: () => G,
    snapshot: () => ({
      score: G.score,
      wave: G.wave,
      kills: G.kills,
      bosses: G.bossKills,
      power: G.power,
      evo: G.evo,
      evoKey: EVOLUTION.stages[G.evo].key,
      bestEvo: G.bestEvo,
      xp: G.xp,
      mod: G.mod,
      modTime: G.modTime,
      bossKey: G.boss ? G.boss.def.key : null,
      shield: G.shieldTime,
      bossHp: G.boss ? G.boss.hp : 0,
      bossMaxHp: G.boss ? G.boss.maxHp : 0,
      tutorialStep: G.tutorial ? G.tutorial.step : null,
      state: G.state
    }),
    player: () => G.player
  };
  return game;
}
