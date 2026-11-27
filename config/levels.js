/**
 * SKY BUDDIES · 关卡与数值
 * ------------------------------------------------------------------
 * 原作核心数值（HP / 分数 2·20·50·10）原样保留：
 *   0 侦察机   HP 2   score 2
 *   1 轰炸飞艇 HP 20  score 20
 *   2 王牌战机 HP 50  score 50
 *   3 炮艇     HP 10  score 10（唯一会开火的杂兵）
 *
 * 难度曲线：第 1 波刻意宽松（只有慢速侦察机、同屏 3 架、1.95 秒一出），
 * 之后按波次线性收紧出怪间隔、放宽同屏上限、抬高速度/血量倍率；
 * 第 5 波起出现精英机（金边、双倍血、必掉光点）。
 *
 * 进化：击落积累「进化能量」，5 档形态，每档换基础弹型 + 机体光环。
 * 光点：护盾 / 散射之外，新增 4 种临时子弹形态光球（激光、追踪、等离子、冰霜）。
 * BOSS：每 4 波一场，5 个 BOSS 轮换，造型 / 弹幕 / 移动 / 掉落全不同。
 */

/** 按波次线性缩放：base + (n-1)·perWave，再夹到 [min, max] */
function ramp(n, base, perWave, min, max) {
  const v = base + (n - 1) * perWave;
  return Math.min(max === undefined ? Infinity : max, Math.max(min === undefined ? -Infinity : min, v));
}

export const LEVELS = {
  waves: {
    /** 每 N 波一场 BOSS（第 4、8、12… 波） */
    bossEvery: 4,
    /** 波间休整（秒） */
    rest: 1.4,
    restAfterBoss: 2.6,
    /** 普通波时长：第 1 波 16 秒，逐波加长，最长 27 秒 */
    durationBase: 16,
    durationPerWave: 1.3,
    durationMax: 27,
    /** 出怪间隔：第 1 波 1.95 秒（宽松），逐波收紧到 0.5 秒 */
    spawnStart: 1.95,
    spawnPerWave: -0.13,
    spawnEnd: 0.5,
    /** 同屏上限：第 1 波只有 3 架 */
    maxEnemiesStart: 3,
    maxEnemiesPerWave: 0.95,
    maxEnemiesCap: 16,
    /** 全局速度倍率：第 1 波 0.8，逐波 +0.05 */
    speedBase: 0.8,
    speedPerWave: 0.05,
    speedCap: 1.45,
    /** 血量倍率：后期杂兵更耐打 */
    hpBase: 1,
    hpPerWave: 0.05,
    hpCap: 2.4,
    /** 精英机：第几波开始出现、每隔几波一只、倍率 */
    elite: {
      fromWave: 5,
      perWave: 7,
      hpMul: 2.6,
      scaleMul: 1.22,
      scoreMul: 3,
      speedMul: 0.9,
      /** 精英必掉一枚光点 */
      dropChance: 1
    },
    /** 普通波清场奖励 = 100 + wave×20 */
    clearBonus: 100,
    clearBonusPerWave: 20,
    /** 清场额外进化能量 */
    clearXp: 6
  },

  /** 杂兵出生权重（随波次动态调整）。第 1 波只有侦察机。 */
  spawnTable: [
    { type: 0, weight: 62, fromWave: 1 },
    { type: 3, weight: 20, fromWave: 2 },
    { type: 1, weight: 13, fromWave: 3 },
    { type: 2, weight: 8, fromWave: 5 }
  ],

  /** 逐波解锁的杂兵强化 */
  enemyEscalation: {
    /** 炮艇从第几波开始多开几发 */
    owlExtraShots: { atWave: 6, shots: 4 },
    owlMoreShots: { atWave: 10, shots: 6 },
    /** 王牌战机俯冲加速 */
    catDiveBoost: { atWave: 7, mul: 1.18 },
    /** 第 8 波起侦察机成群（一次刷 2 架） */
    packFromWave: 8,
    packSize: 2
  },

  enemies: {
    0: {
      key: "frog",
      name: "Frog Scout",
      hp: 2,
      score: 2,
      xp: 4,
      speed: 0.105,
      scale: 0.72,
      hitRadius: 0.62,
      dropChance: 0.07,
      motion: "sway",
      swayAmp: 0.055,
      swayRate: 1.5
    },
    1: {
      key: "pig",
      name: "Pig Bomber",
      hp: 20,
      score: 20,
      xp: 14,
      speed: 0.047,
      scale: 1.06,
      hitRadius: 1.05,
      dropChance: 0.3,
      motion: "drift",
      swayAmp: 0.03,
      swayRate: 0.7
    },
    2: {
      key: "cat",
      name: "Cat Ace",
      hp: 50,
      score: 50,
      xp: 26,
      speed: 0.155,
      scale: 0.86,
      hitRadius: 0.7,
      dropChance: 0.4,
      motion: "dive",
      swayAmp: 0,
      swayRate: 0
    },
    3: {
      key: "owl",
      name: "Owl Gunner",
      hp: 10,
      score: 10,
      xp: 9,
      speed: 0.058,
      scale: 0.92,
      hitRadius: 0.76,
      dropChance: 0.24,
      motion: "hover",
      swayAmp: 0.05,
      swayRate: 0.9,
      /** 悬停高度（画面高度比例，从底部算） */
      hoverAt: 0.28,
      fire: {
        /** 原作每 2 秒一发；这里带 0.55 秒炮口预警，更公平 */
        interval: 2.5,
        telegraph: 0.55,
        speed: 0.38,
        aimJitter: 0.3
      }
    }
  },

  /* ================================================================ 进化 */
  /**
   * 5 档形态：xp 为累计进化能量门槛。
   * form 决定基础弹型（无光点加成时打什么），aura 是机体光环颜色。
   */
  evolution: {
    stages: [
      { key: "cub", xp: 0, form: "twin", fireMul: 1.0, dmgMul: 1.0, aura: 0x8fd6ff, scale: 1.0, pips: 1 },
      { key: "pilot", xp: 42, form: "quad", fireMul: 0.94, dmgMul: 1.15, aura: 0x9ff5ff, scale: 1.06, pips: 2 },
      { key: "ace", xp: 118, form: "fan", fireMul: 0.88, dmgMul: 1.3, aura: 0xffd36a, scale: 1.12, pips: 3 },
      { key: "thunder", xp: 246, form: "storm", fireMul: 0.82, dmgMul: 1.5, aura: 0xc58cff, scale: 1.18, pips: 4 },
      { key: "skylord", xp: 430, form: "prism", fireMul: 0.74, dmgMul: 1.8, aura: 0xff7ad1, scale: 1.24, pips: 5 }
    ],
    /** 复活会跌一档形态（能量减半保留） */
    loseOnRevive: 1,
    /** 结算里展示最高形态 */
    trackBest: true
  },

  /* ================================================================ 子弹光点 */
  /**
   * 临时弹型光球：拾取后 G.mod 覆盖基础形态，倒计时结束回到形态弹型。
   * 每种弹道、判定、颜色、体积都不同。
   */
  mods: {
    laser: {
      key: "laser",
      color: 0x6ff2ff,
      color2: 0xffffff,
      life: 13,
      fireInterval: 0.19,
      speed: 1.7,
      dmg: 1.7,
      shape: "beam",
      pierce: 4,
      form: "beam",
      w: 0.1,
      h: 2.6
    },
    homing: {
      key: "homing",
      color: 0xc58cff,
      color2: 0xf2e2ff,
      life: 15,
      fireInterval: 0.2,
      speed: 0.78,
      dmg: 1.2,
      shape: "comet",
      turn: 4.4,
      trail: 0.05,
      w: 0.3,
      h: 0.3
    },
    plasma: {
      key: "plasma",
      color: 0x6dff9f,
      color2: 0xd8ffd8,
      life: 12,
      fireInterval: 0.32,
      speed: 0.55,
      dmg: 2.6,
      shape: "plasma",
      splash: 2.1,
      splashDmg: 2.2,
      w: 0.52,
      h: 0.52
    },
    frost: {
      key: "frost",
      color: 0xa8e4ff,
      color2: 0xffffff,
      life: 12,
      fireInterval: 0.17,
      speed: 1.0,
      dmg: 0.95,
      shape: "shard",
      slow: 0.42,
      slowLife: 2.8,
      spread: 0.5,
      w: 0.3,
      h: 0.3
    }
  },

  powerups: {
    /** 杂兵掉落时护盾/散射权重 */
    weights: { shield: 42, spread: 58 },
    /** 光点（临时弹型）权重与解锁波次 */
    modWeights: { laser: 26, homing: 25, plasma: 22, frost: 27 },
    modFromWave: 2,
    /** 第 2 波起每次掉落有这么多概率是光点，逐波小幅提高 */
    modChance: 0.3,
    modChancePerWave: 0.018,
    modChanceCap: 0.52,
    spreadMax: 3,
    /** 补给在场上停留时间（秒） */
    life: 13
  },

  /* ================================================================ BOSS */
  /**
   * 5 个 BOSS 按 tier 轮换（第 4 波 = 索引 0，第 8 波 = 索引 1…）。
   * 一轮之后循环，血量按 cycle 递增。
   * attacks 里的每一项对应引擎的一个弹幕原语。
   */
  bosses: [
    {
      key: "baron",
      model: "baron",
      name: "BARON BOAR",
      tag: "SKY PIRATE AIRSHIP",
      hp: 220,
      hpPerCycle: 150,
      score: 300,
      scorePerTier: 120,
      xp: 68,
      scale: 2.15,
      hitW: 3.6,
      hitH: 2.1,
      entryY: 0.34,
      bar: 0xff9d5c,
      move: { type: "sweep", amp: 0.16, rate: 0.55, bob: 0.22 },
      drops: ["spread", "shield", "spread"],
      phases: [
        { at: 1.0, fan: 2.6, fanCount: 3, fanSpeed: 0.34, spread: 0.34, ring: 7.5, ringCount: 14, volley: 5.2, volleyCount: 3, minions: 6.5 },
        { at: 0.66, fan: 2.1, fanCount: 5, fanSpeed: 0.38, spread: 0.52, ring: 7.0, ringCount: 16, volley: 4.6, volleyCount: 4, minions: 5.0 },
        { at: 0.33, fan: 1.6, fanCount: 7, fanSpeed: 0.44, spread: 0.68, ring: 6.4, ringCount: 18, volley: 3.8, volleyCount: 5, minions: 3.6 }
      ],
      minionTypes: [0, 3]
    },
    {
      key: "storm",
      model: "storm",
      name: "VOLTARA",
      tag: "THUNDER ROC MOTHERSHIP",
      hp: 420,
      hpPerCycle: 170,
      score: 520,
      scorePerTier: 130,
      xp: 92,
      scale: 2.05,
      hitW: 3.5,
      hitH: 2.0,
      entryY: 0.3,
      bar: 0xb08cff,
      /** 螺旋电弧 + 横向雷墙，弹幕密但弹速慢，靠走位穿缝 */
      move: { type: "figure8", amp: 0.24, rate: 0.9, bob: 0.3 },
      drops: ["laser", "spread", "shield"],
      phases: [
        { at: 1.0, spiral: 0.16, spiralStep: 0.36, spiralSpeed: 0.3, wall: 6.4, wallCount: 9, wallGap: 3, aim: 3.2, aimSpeed: 0.46, minions: 9 },
        { at: 0.62, spiral: 0.12, spiralStep: 0.44, spiralSpeed: 0.34, wall: 5.4, wallCount: 11, wallGap: 3, aim: 2.6, aimSpeed: 0.5, minions: 8 },
        { at: 0.3, spiral: 0.085, spiralStep: 0.52, spiralSpeed: 0.38, wall: 4.4, wallCount: 13, wallGap: 2.6, aim: 2.0, aimSpeed: 0.54, minions: 7 }
      ],
      minionTypes: [0, 0, 3]
    },
    {
      key: "iron",
      model: "iron",
      name: "RUSTCLAW",
      tag: "IRON FORTRESS CRUISER",
      hp: 700,
      hpPerCycle: 190,
      score: 760,
      scorePerTier: 140,
      xp: 118,
      scale: 2.1,
      hitW: 3.4,
      hitH: 2.2,
      entryY: 0.32,
      bar: 0xd88a4a,
      /** 重甲：炮塔瞄准齐射 + 冲撞俯压，弹幕少但每发都疼 */
      move: { type: "dash", amp: 0.13, rate: 0.5, bob: 0.14, lunge: 6.5, lungeDepth: 0.34 },
      drops: ["plasma", "shield", "spread"],
      phases: [
        { at: 1.0, aim: 1.9, aimSpeed: 0.5, aimCount: 3, spread: 0.3, wall: 7.2, wallCount: 10, wallGap: 2.6, ring: 9, ringCount: 12, minions: 8 },
        { at: 0.6, aim: 1.5, aimSpeed: 0.54, aimCount: 4, spread: 0.36, wall: 6.2, wallCount: 12, wallGap: 2.4, ring: 8, ringCount: 14, minions: 7 },
        { at: 0.28, aim: 1.1, aimSpeed: 0.6, aimCount: 5, spread: 0.42, wall: 5.2, wallCount: 14, wallGap: 2.2, ring: 7, ringCount: 16, minions: 6 }
      ],
      minionTypes: [1, 3],
      /** 装甲：受到的每发伤害上限，逼玩家用重弹型 */
      dmgCap: 3.2
    },
    {
      key: "frost",
      model: "frost",
      name: "FROSTFEATHER",
      tag: "GLACIAL OWL QUEEN",
      hp: 980,
      hpPerCycle: 210,
      score: 1050,
      scorePerTier: 150,
      xp: 145,
      scale: 2.0,
      hitW: 3.3,
      hitH: 2.0,
      entryY: 0.28,
      bar: 0x8fdcff,
      /** 冰锥雨 + 滞留冰凌 + 霜精追踪弹，弹幕会减速玩家 */
      move: { type: "glide", amp: 0.2, rate: 0.42, bob: 0.26 },
      drops: ["frost", "spread", "shield", "laser"],
      phases: [
        { at: 1.0, rain: 1.5, rainCount: 4, icicle: 3.2, icicleCount: 6, orb: 8, orbCount: 2, orbSpeed: 0.22, minions: 7 },
        { at: 0.62, rain: 1.1, rainCount: 5, icicle: 2.6, icicleCount: 8, orb: 7, orbCount: 3, orbSpeed: 0.24, minions: 6 },
        { at: 0.3, rain: 0.8, rainCount: 6, icicle: 2.1, icicleCount: 10, orb: 6, orbCount: 4, orbSpeed: 0.27, minions: 5 }
      ],
      minionTypes: [3, 0]
    },
    {
      key: "void",
      model: "void",
      name: "DUSKLEAM",
      tag: "TWILIGHT LEVIATHAN",
      hp: 1320,
      hpPerCycle: 240,
      score: 1500,
      scorePerTier: 170,
      xp: 180,
      scale: 2.2,
      hitW: 3.8,
      hitH: 2.3,
      entryY: 0.26,
      bar: 0xff7ad1,
      /** 终局：螺旋 + 追踪星 + 大环 + 召唤，三阶段节奏越来越快 */
      move: { type: "figure8", amp: 0.27, rate: 1.05, bob: 0.34 },
      drops: ["homing", "laser", "plasma", "shield"],
      phases: [
        { at: 1.0, spiral: 0.2, spiralStep: 0.5, spiralSpeed: 0.34, ring: 6.5, ringCount: 20, orb: 6, orbCount: 3, orbSpeed: 0.26, aim: 2.6, aimSpeed: 0.5, minions: 8 },
        { at: 0.66, spiral: 0.14, spiralStep: 0.6, spiralSpeed: 0.38, ring: 5.6, ringCount: 24, orb: 5, orbCount: 4, orbSpeed: 0.28, aim: 2.1, aimSpeed: 0.54, minions: 6.5 },
        { at: 0.33, spiral: 0.1, spiralStep: 0.72, spiralSpeed: 0.42, ring: 4.8, ringCount: 28, orb: 4, orbCount: 5, orbSpeed: 0.32, aim: 1.6, aimSpeed: 0.6, minions: 5 }
      ],
      minionTypes: [2, 3, 0]
    }
  ],

  /** 旧字段：BOSS 通用外观/入场参数（各 BOSS 覆盖同名项） */
  boss: {
    key: "baron",
    name: "Baron Boar",
    baseHp: 220,
    hpPerTier: 150,
    score: 300,
    scorePerTier: 120,
    scale: 2.15,
    hitRadius: 2.5,
    entryY: 0.34,
    /** 顶部 HUD 安全区（占视高比例）：BOSS 最高点不得越 over 这条线 */
    hudSafe: 0.265,
    sweep: 0.16,
    sweepRate: 0.55,
    phases: [
      { at: 1.0, fan: 2.6, fanCount: 3, fanSpeed: 0.34, spread: 0.34, minions: 6 },
      { at: 0.66, fan: 2.1, fanCount: 5, fanSpeed: 0.38, spread: 0.52, minions: 4.4 },
      { at: 0.33, fan: 1.6, fanCount: 7, fanSpeed: 0.44, spread: 0.68, minions: 3.2 }
    ],
    ringEvery: 7.5,
    ringCount: 14,
    volleyEvery: 5.2,
    volleyCount: 4,
    drops: 3
  },

  /** 教学演示中的固定数值 */
  tutorial: {
    enemyHp: 2,
    pickupAt: { x: 0.28, y: -0.02 },
    owlY: 0.3
  }
};

/* ================================================================ 波次函数 */
export function waveDuration(w) {
  return Math.min(LEVELS.waves.durationMax, LEVELS.waves.durationBase + (w - 1) * LEVELS.waves.durationPerWave);
}
export function spawnIntervalFor(w) {
  return ramp(w, LEVELS.waves.spawnStart, LEVELS.waves.spawnPerWave, LEVELS.waves.spawnEnd);
}
export function maxEnemiesFor(w) {
  return Math.round(ramp(w, LEVELS.waves.maxEnemiesStart, LEVELS.waves.maxEnemiesPerWave, 3, LEVELS.waves.maxEnemiesCap));
}
export function enemySpeedMul(w) {
  return ramp(w, LEVELS.waves.speedBase, LEVELS.waves.speedPerWave, LEVELS.waves.speedBase, LEVELS.waves.speedCap);
}
export function enemyHpMul(w) {
  return ramp(w, LEVELS.waves.hpBase, LEVELS.waves.hpPerWave, LEVELS.waves.hpBase, LEVELS.waves.hpCap);
}
/** 精英节奏：随波次收紧（12 → 5 波一只） */
export function eliteInterval(w) {
  const e = LEVELS.waves.elite;
  if (w < e.fromWave) return Infinity;
  return Math.max(4, Math.round(e.perWave - (w - e.fromWave) * 0.55));
}

export function modDropChance(w) {
  const p = LEVELS.powerups;
  if (w < p.modFromWave) return 0;
  return Math.min(p.modChanceCap, p.modChance + (w - p.modFromWave) * p.modChancePerWave);
}

/** tier 从 1 开始；返回 BOSS 定义与循环强化次数 */
export function bossFor(tier) {
  const list = LEVELS.bosses;
  const n = list.length;
  const idx = (tier - 1) % n;
  const cycle = Math.floor((tier - 1) / n);
  return { def: list[idx], idx, cycle };
}

/** 进化：累计能量 → 档位 */
export function evoStage(xp) {
  const st = LEVELS.evolution.stages;
  let i = 0;
  for (let k = 0; k < st.length; k++) if (xp >= st[k].xp) i = k;
  return i;
}
/** 当前档位还需多少能量 */
export function evoProgress(xp) {
  const st = LEVELS.evolution.stages;
  const i = evoStage(xp);
  if (i >= st.length - 1) return { stage: i, ratio: 1, need: 0, left: 0 };
  const from = st[i].xp;
  const to = st[i + 1].xp;
  return { stage: i, ratio: Math.max(0, Math.min(1, (xp - from) / (to - from))), need: to - xp, left: to - from };
}

export const WAVES = LEVELS.waves;
export const ENEMIES = LEVELS.enemies;
export const BOSS = LEVELS.boss;
export const BOSSES = LEVELS.bosses;
export const POWERUPS = LEVELS.powerups;
export const MODS = LEVELS.mods;
export const EVOLUTION = LEVELS.evolution;
