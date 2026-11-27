/**
 * SKY BUDDIES · 域名锁配置
 * ------------------------------------------------------------------
 * 仅在 localhost / 127.0.0.1 / pipygames.com（含子域）正常启动；
 * 其他域名加载完成后展示倒计时面板，3 秒后自动跳转 pipygames.com。
 */

export const DOMAIN_CONFIG = {
  enabled: true,

  allowedHosts: [
    "localhost",
    "127.0.0.1",
    "::1",
    "pipygames.com",
    "www.pipygames.com"
  ],

  redirectUrl: "https://pipygames.com",

  /** 需求固定等待 3 秒 */
  redirectDelayMs: 3000,

  /** 本地 file:// 直接双击放行（便于验收 dist 单文件版） */
  allowFileProtocol: true,

  allowIframe: true
};
