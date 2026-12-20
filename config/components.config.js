/**
 * 组件配置文件
 */

import { NavidromeWidget } from '../src/components/widget.js';
import { NavidromeWidgetConfig } from '../src/components/widgetConfig.js';
import { NavidromeMainPage } from '../src/components/mainPage.js';

export default {
  // =======================
  // 页面组件注册
  // =======================
  pages: {
    // 小部件外观与服务器配置页
    'navidrome-config': {
      component: NavidromeWidgetConfig,
      type: 'config',
      background: 'linear-gradient(155deg, #eef4ff 0%, #f5f0ff 52%, #edf8fb 100%)',
      backgroundDark: 'linear-gradient(155deg, #0d1220 0%, #151428 52%, #0e1a24 100%)',
      headerTextColor: '#171c28',
      headerTextColorDark: '#f3f6ff',
      width: 680,
      height: 680,
      resize: true,
    },

    // 沉浸式 Navidrome 音乐库与歌词主页面
    'navidrome-main': {
      component: NavidromeMainPage,
      type: 'main',
      background: '#0b0e17',
      backgroundDark: '#0b0e17',
      headerTextColor: '#f3f6ff',
      headerTextColorDark: '#f3f6ff',
      width: 1080,
      height: 700,
      showFullscreenBtn: true,
      resize: true,
    },
  },

  // =======================
  // 小部件组件注册
  // =======================
  widgets: {
    'navidrome-widget': {
      component: NavidromeWidget,
      configComponentName: 'navidrome-config',
      size: ['1x1', '1x2', '2x1', '2x2', '2x4', '4x4', '1xfull'],
      background: '',
      isModifyBackground: true,
      widgetName: '$t:WIDGET_NAME',
      widgetDescription: '$t:WIDGET_DESCRIPTION',
      sort: 10,
    },
  },
};
