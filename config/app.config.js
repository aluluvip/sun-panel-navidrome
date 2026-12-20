/**
 * 微应用配置文件
 * Navidrome 流体毛玻璃音乐播放器
 */

export default {
  // =======================
  // 应用基础信息
  // =======================
  appJsonVersion: '1.1',
  author: 'luluvip',
  microAppId: 'luluvip-navidrome',
  version: '1.0.0',
  entry: 'main.js',
  icon: 'icon.png',
  debug: false,

  // 应用多语言信息
  appInfo: {
    appName: '$t:APP_NAME',
    description: '$t:APP_DESCRIPTION',
    networkDescription: '$t:NETWORK_DESCRIPTION',
  },

  // 支持的语言列表
  locales: {
    'zh-CN': 'zh-CN.json',
    'en-US': 'en-US.json',
  },

  defaultLocale: 'zh-CN',

  // 权限配置
  permissions: [
    'dataNode',
    'network',
  ],

  // 允许访问用户自建的 Navidrome 服务器地址
  networkDomains: [
    '*',
  ],

  // 用户级私有数据节点（保存 Navidrome 连接配置与播放偏好，不向公开访客暴露）
  dataNodes: {
    navidrome: {
      scope: 'user',
      isPublic: false,
    },
  },
};
