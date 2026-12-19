// =============================================================
// タイトル画面（iOS のオーディオ解放のため最初のタップをここで受ける）
// =============================================================
import { registerScreen } from '../app.js';
import { h } from '../dom.js';
import { audio } from '../../core/audio.js';
import { GAME_VERSION } from './settings.js';

registerScreen('title', {
  chrome: false,
  render(app, params) {
    const root = h('div.title-screen', [
      h('div.title-bg', [h('div.nebula'), h('div.stars'), h('div.stars.s2'), h('div.title-circle')]),
      h('div.title-logo', [
        h('div.tl-astral', 'ASTRAL'),
        h('div.tl-infinity', 'INFINITY'),
        h('div.tl-sub', '― 神域の覚醒 ―'),
      ]),
      h('div.title-tap', 'TAP TO START'),
      params.notice ? h('div.title-notice', { html: params.notice }) : null,
      h('div.title-ver', 'ver ' + GAME_VERSION),
    ]);
    const start = () => {
      root.removeEventListener('pointerup', start);
      audio.unlock();
      audio.sfx('select');
      root.classList.add('out');
      setTimeout(() => app.go('home'), 350);
    };
    root.addEventListener('pointerup', start);
    return root;
  },
});
