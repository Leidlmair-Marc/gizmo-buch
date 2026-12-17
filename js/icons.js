// Auswahl des App-Icons. Die Liste selbst steht in boot.js.
import * as db from './db.js';
import { h } from './ui.js';

const exists = (key) => window.APP_ICONS.some((i) => i.key === key);

// Die installierte App bekommt ?icon=… über die start_url ihres Manifests.
export async function rememberIcon() {
  const key = new URLSearchParams(location.search).get('icon');
  if (exists(key)) await db.setMeta('icon', key);
}

export const currentIcon = () => db.getMeta('icon', null);

export const installURL = (key) => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?icon=${key}`;

export function iconGrid(selected, onPick) {
  const buttons = window.APP_ICONS.map(({ key, label }) => h('button', {
    type: 'button',
    class: 'icon-choice',
    'aria-pressed': String(key === selected),
    onclick: () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
      buttons[window.APP_ICONS.findIndex((i) => i.key === key)].setAttribute('aria-pressed', 'true');
      onPick(key);
    },
  }, h('img', { src: `icons/${key}/apple-touch-icon.png`, alt: '', width: '72', height: '72' }), h('span', null, label)));
  return h('div', { class: 'icon-grid' }, buttons);
}
