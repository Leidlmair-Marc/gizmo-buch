// Start der App, Tab-Navigation und Offline-Funktion.
import * as db from './db.js';
import { h, icon, toast } from './ui.js';
import { getProfile } from './data.js';
import { rememberIcon } from './icons.js';
import { renderStart } from './views/start.js';
import { renderFirsts } from './views/firsts.js';
import { renderDiary } from './views/diary.js';
import { renderGrowth } from './views/growth.js';
import { renderGizmo } from './views/gizmo.js';
import { renderWelcome } from './views/welcome.js';
import { renderInstall } from './views/install.js';

const TABS = [
  { id: 'start', label: 'Start', icon: 'home', render: renderStart },
  { id: 'erste-male', label: 'Erste Male', icon: 'paw', render: renderFirsts },
  { id: 'tagebuch', label: 'Tagebuch', icon: 'book', render: renderDiary },
  { id: 'wachstum', label: 'Wachstum', icon: 'chart', render: renderGrowth },
  { id: 'gizmo', label: 'Gizmo', icon: 'cat', render: renderGizmo },
];

const view = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
let ready = false;
let latest = 0;
let shown = null;

const currentTab = () => TABS.find((t) => `#/${t.id}` === location.hash) || TABS[0];

// Zeichnet die aktuelle Seite neu, z. B. nach dem Speichern.
export async function refresh() {
  if (!ready) return;
  const request = ++latest;
  const tab = currentTab();
  const profile = await getProfile();
  const page = await tab.render({ profile });
  if (request !== latest) return; // inzwischen wurde schon weitergetippt

  const samePage = shown === tab.id;
  const scroll = window.scrollY;
  if (samePage) page.style.animation = 'none';
  view.replaceChildren(page);
  window.scrollTo(0, samePage ? scroll : 0);
  shown = tab.id;

  tabbar.replaceChildren(...TABS.map((t) => h('a', { href: `#/${t.id}`, 'aria-current': t === tab ? 'page' : null },
    icon(t.icon), h('span', null, t.id === 'gizmo' ? profile.name : t.label))));
}

function showApp() {
  ready = true;
  tabbar.hidden = false;
  refresh();
}

async function openApp() {
  await rememberIcon();
  if (!(await db.getMeta('welcomeDone', false))) {
    renderWelcome(view, { onDone: () => { location.hash = '#/start'; showApp(); } });
    return;
  }
  showApp();
  if (sessionStorage.getItem('restored')) {
    sessionStorage.removeItem('restored');
    toast('Alles wieder da 🎉');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  let updating = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((registration) => {
    const offer = (worker) => toast('Eine neue Version ist da ✨', {
      action: 'Aktualisieren',
      sticky: true,
      onAction: () => { updating = true; worker.postMessage('SKIP_WAITING'); },
    });
    if (registration.waiting && navigator.serviceWorker.controller) offer(registration.waiting);
    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
      });
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {});
    });
  }).catch((error) => console.warn('Offline-Modus nicht verfügbar', error));
}

async function start() {
  // Bittet iOS, die Daten nicht von selbst zu löschen.
  navigator.storage?.persist?.().catch(() => {});
  registerServiceWorker();

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const forceInstall = new URLSearchParams(location.search).has('install');

  if (forceInstall || (isIOS && !installed && !sessionStorage.getItem('browserOk'))) {
    renderInstall(view, {
      onSkip: () => { sessionStorage.setItem('browserOk', '1'); openApp(); },
    });
    return;
  }
  await openApp();
}

window.addEventListener('hashchange', refresh);
// Nach Mitternacht oder längerer Pause: "seit X Tagen" und "Heute vor einem Jahr" aktualisieren.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) refresh();
});

start().catch((error) => {
  console.error(error);
  view.replaceChildren(h('div', { class: 'card' },
    h('h2', null, 'Ups!'),
    h('p', null, 'Die App konnte nicht starten. Bitte schließe den privaten Modus und öffne sie noch einmal.')));
});
