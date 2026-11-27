/**
 * SKY BUDDIES · 广告位与渠道配置
 * ------------------------------------------------------------------
 * enabled 打开并填入广告位 id 即可接入；游戏代码只调用
 * src/core/ads.js 的统一接口，不感知具体平台。
 */

export const ADS_CONFIG = {
  enabled: false,

  /** none | mock | poki | crazygames | custom */
  provider: "mock",

  testMode: true,

  global: {
    pauseGameDuringAd: true,
    muteAudioDuringAd: true,
    fillTimeoutMs: 9000,
    simulateMs: 1300
  },

  placements: {
    /** 阵亡后激励复活（预留） */
    revive: {
      format: "rewarded",
      id: "",
      enabled: true,
      maxPerRun: 1,
      cooldownMs: 0,
      sdk: ""
    },
    /** 结算后插屏 */
    gameOver: {
      format: "interstitial",
      id: "",
      enabled: true,
      everyNPlays: 2,
      cooldownMs: 60000,
      sdk: ""
    },
    /** 菜单进入插屏（默认关闭） */
    menuEntry: {
      format: "interstitial",
      id: "",
      enabled: false,
      everyNPlays: 1,
      cooldownMs: 300000,
      sdk: ""
    }
  },

  providerConfig: {
    poki: {
      sdkUrl: "https://game-cdn.poki.com/scripts/v2/poki-sdk.js",
      gameId: ""
    },
    crazygames: {
      sdkUrl: "https://sdk.crazygames.com/crazygames-sdk-v3.js"
    },
    custom: {
      scriptUrl: "",
      adapterGlobal: "GameAdAdapter"
    }
  },

  mockText: "Advertisement"
};
