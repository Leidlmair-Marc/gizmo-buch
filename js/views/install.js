// Wird nur in Safari (noch nicht installiert) gezeigt: Icon aussuchen und App installieren.
// Wichtig: Safari und die installierte App haben getrennte Speicher.
import { h, icon } from '../ui.js';
import { iconGrid } from '../icons.js';
import { fallingPaws, greeting } from './welcome.js';

export function renderInstall(root, { onSkip }) {
  const selected = new URLSearchParams(location.search).get('icon') || window.DEFAULT_ICON;
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);

  const pick = (key) => {
    const url = new URL(location.href);
    url.searchParams.set('icon', key);
    sessionStorage.setItem('installScroll', String(window.scrollY));
    // Neu laden, damit Safari sicher das neue Icon nimmt.
    location.replace(url);
  };

  root.replaceChildren(h('div', { class: 'welcome' },
    fallingPaws(),
    greeting(),
    h('section', { class: 'card stack', style: 'width:100%' },
      h('h2', null, '1. Such dir ein Icon aus'),
      iconGrid(selected, pick)),
    h('section', { class: 'card stack', style: 'width:100%' },
      h('h2', null, '2. Hol Gizmo aufs iPhone'),
      otherBrowser ? h('p', null, h('strong', null, 'Öffne diese Seite bitte zuerst in Safari.')) : null,
      h('ol', { class: 'steps' },
        h('li', null, 'Tippe in Safari auf „Teilen“ ', icon('share'), ' (falls du es nicht siehst, zuerst auf „•••“).'),
        h('li', null, 'Wähle „Zum Home-Bildschirm“.'),
        h('li', null, 'Tippe auf „Hinzufügen“. Gibt es den Schalter „Als Web-App öffnen“, lass ihn eingeschaltet.'),
        h('li', null, h('strong', null, 'Öffne Gizmo ab jetzt immer über das neue Icon.')))),
    h('button', { type: 'button', class: 'btn btn-text', onclick: onSkip }, 'Nur kurz im Browser ansehen')));

  const scroll = sessionStorage.getItem('installScroll');
  if (scroll) {
    sessionStorage.removeItem('installScroll');
    requestAnimationFrame(() => window.scrollTo(0, Number(scroll)));
  }
}
