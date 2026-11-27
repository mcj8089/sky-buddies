/**
 * SKY BUDDIES · 天空小队 · 全局配置
 * ------------------------------------------------------------------
 * 集中管理渲染、相机、玩家物理、敌机、补给、引导与音频键位。
 * 玩法数值在 config/levels.js；文案在 config/locales.js。
 */

export const GAME_CONFIG = {
  meta: {
    id: "sky-buddies",
    title: "Sky Buddies",
    subtitle: "Cloud Patrol",
    titleZh: "天空小队",
    subtitleZh: "云海巡航",
    site: "pipygames.com",
    shareBase: "https://pipygames.com/games/sky-buddies/",
    version: "1.0.0"
  },

  /* ---------------- 渲染 ---------------- */
  render: {
    maxDpr: 2,
    mobileDpr: 1.6,
    lowDpr: 1.15,
    targetFps: 60,
    /** 视野宽度（世界单位）：宽屏最多 30，窄屏最少 10.5 */
    viewWidthMax: 30,
    viewWidthMin: 10.5,
    /** 视野宽度 = 22 × 宽高比，再收进上区间 */
    viewWidthFactor: 22,
    /** 实体缩放：以桌面视野为 1，移动端最低 0.58 */
    entityScaleMin: 0.58,
    /** 实体默认缩放基准视野 */
    entityScaleBase: 30
  },

  /* ---------------- 相机 ---------------- */
  camera: {
    /** 相机距画布平面距离（世界单位） */
    distance: 34,
    /** 轻微俯仰：相机下沉，画面顶部产生纵深压缩 */
    lift: 3.4,
    /** 相机注视点略微上移 */
    lookY: 0.6,
    /** 命中震动幅度（世界单位） */
    shakeHit: 0.14,
    shakeBoom: 0.34,
    shakeDecay: 7.5,
    /** 菜单镜头缓慢漂移幅度 */
    menuDrift: 0.45
  },

  /* ---------------- 玩家 ---------------- */
  player: {
    /** 键盘移动速度（占画面高度比例/秒） */
    keySpeed: 0.78,
    /** 拖拽时指尖上方留白（世界单位，按实体缩放） */
    touchLift: 1.1,
    /** 命中判定半径（占实体缩放） */
    hitRadius: 0.42,
    /** 自动开火间隔（秒） */
    fireInterval: 0.155,
    /** 子弹速度（占画面高度比例/秒） */
    bulletSpeed: 0.95,
    /** 子弹基础伤害 */
    bulletDamage: 1,
    /** 机身倾斜上限（弧度） */
    bankMax: 0.42,
    /** 起始护盾（0 = 无） */
    startShield: 0,
    /** 护盾持续（秒） */
    shieldTime: 12,
    /** 无敌闪烁时长（复活/教学） */
    invulnTime: 1.2
  },

  /* ---------------- 世界/氛围 ---------------- */
  world: {
    /** 云层滚动速度（占画面高度比例/秒） */
    cloudSpeed: 0.055,
    /** 远景浮岛滚动速度 */
    islandSpeed: 0.018,
    /** 敌人出生线在画面上方多远 */
    spawnAbove: 2.2,
    /** 掉落物下落速度 */
    pickupSpeed: 0.075,
    /** 掉落物磁吸半径（世界单位 × 实体缩放） */
    magnetRadius: 4.2,
    /** 底部 HUD 让位区（占视高比例）：军衔条 + 弹药/光点胶囊，机体不得飞进去 */
    playerBottomInset: 0.19
  },

  /* ---------------- 引导 ---------------- */
  tutorial: {
    autoPlay: true,
    steps: ["drag", "fire", "pickup", "dodge"],
    /** 每步最长停留（秒），超时自动推进，避免卡死 */
    stepTimeout: 10,
    /** 闲置多久弹出拖拽提示（秒） */
    idleHintAfter: 3.2,
    /** 教学演示中敌人/补给出现的延迟 */
    spawnDelay: 0.45
  },

  /* ---------------- 音频键位 ---------------- */
  audio: {
    bgm: {
      menu: "menu_theme",
      patrol: "sky_patrol",
      boss: "boss_theme"
    },
    sfx: {
      shoot: "shoot",
      hit: "hit",
      enemyBoom: "enemy_boom",
      playerBoom: "player_boom",
      bossBoom: "boss_boom",
      powerup: "powerup",
      shield: "shield_up",
      shieldBreak: "shield_break",
      warn: "warn",
      wave: "wave_start",
      bossAlarm: "boss_alarm",
      victory: "victory",
      gameover: "game_over",
      high: "new_high",
      click: "ui_click",
      hover: "ui_hover",
      back: "ui_back",
      open: "ui_open",
      share: "share_pop",
      splash: "wind_ambient"
    }
  }
};

export const CAMERA = GAME_CONFIG.camera;
export const PLAYER = GAME_CONFIG.player;
export const WORLD = GAME_CONFIG.world;
export const RENDER = GAME_CONFIG.render;
export const TUTORIAL = GAME_CONFIG.tutorial;
