// Gizmos Profil, Lieblingsdinge und Einstellungen
import * as db from '../db.js';
import { h, field, pageHead, openForm, openSheet, toast } from '../ui.js';
import { photoField, photoImg, forgetPhotos } from '../photos.js';
import { getProfile } from '../data.js';
import { openBackupSheet, pickAndRestore } from '../backup.js';
import { iconGrid, currentIcon, installURL } from '../icons.js';
import { ageAt, formatDate, todayISO } from '../util.js';
import { refresh } from '../app.js';

const FAVORITES = [
  { key: 'futter', emoji: '🍗', label: 'Lieblingsfutter' },
  { key: 'spielzeug', emoji: '🍉', label: 'Lieblingsspielzeug' },
  { key: 'schlafplatz', emoji: '🛏️', label: 'Lieblingsschlafplatz' },
  { key: 'leckerli', emoji: '🐟', label: 'Lieblingsleckerli' },
  { key: 'angewohnheiten', emoji: '🤪', label: 'Lustige Angewohnheiten', long: true },
];

// Felder des Profils; wird auch beim ersten Start benutzt.
export function profileFields(profile) {
  const name = h('input', { type: 'text', maxlength: '40', value: profile.name, autocomplete: 'off' });
  const birthday = h('input', { type: 'date', value: profile.birthday, max: todayISO() });
  const gotcha = h('input', { type: 'date', value: profile.gotchaDay });
  const fur = h('input', { type: 'text', maxlength: '60', value: profile.furColor, placeholder: 'z. B. Creme-Apricot' });
  const nick = h('input', { type: 'text', maxlength: '120', value: profile.nicknames, placeholder: 'z. B. Gizzy, Knöpfchen' });
  const chip = h('input', { type: 'text', inputmode: 'numeric', maxlength: '30', value: profile.chip, autocomplete: 'off' });
  const photo = photoField({ ids: profile.photoId ? [profile.photoId] : [], multiple: false, label: 'Profilfoto' });

  return {
    nodes: [
      photo.element,
      field('Name', name),
      field('Geburtstag (geschätzt)', birthday),
      field('Adoptionstag („Gotcha Day“)', gotcha),
      field('Fellfarbe', fur),
      field('Spitznamen', nick),
      field('Chip-Nummer (optional)', chip),
    ],
    dispose: photo.dispose,
    save: async () => {
      await photo.ready();
      const changes = photo.changes();
      const value = {
        name: name.value.trim() || 'Gizmo',
        photoId: photo.ids()[0] || null,
        birthday: birthday.value,
        gotchaDay: gotcha.value,
        furColor: fur.value.trim(),
        nicknames: nick.value.trim(),
        chip: chip.value.trim(),
      };
      await db.saveWithPhotos('meta', { key: 'profile', value }, changes);
      await forgetPhotos(changes.removed);
    },
  };
}

export function editProfile(profile) {
  const fields = profileFields(profile);
  openForm({
    title: 'Profil bearbeiten',
    fields: fields.nodes,
    onClose: fields.dispose,
    onSubmit: async () => { await fields.save(); await refresh(); },
  });
}

function editFavorites(favorites) {
  const inputs = FAVORITES.map((f) => ({
    ...f,
    input: h(f.long ? 'textarea' : 'input', { type: f.long ? null : 'text', value: favorites[f.key] || '' }),
  }));
  openForm({
    title: 'Lieblingsdinge',
    fields: inputs.map((f) => field(`${f.emoji} ${f.label}`, f.input)),
    onSubmit: async () => {
      await db.setMeta('favorites', Object.fromEntries(inputs.map((f) => [f.key, f.input.value.trim()])));
      await refresh();
    },
  });
}

async function openIconSheet() {
  const current = await currentIcon();
  const details = h('div', { class: 'stack' });
  const pick = (key) => {
    const url = installURL(key);
    details.replaceChildren(
      h('div', { class: 'card stack' },
        h('h3', null, 'So bekommst du dieses Icon'),
        h('p', null, 'Das iPhone übernimmt ein Icon nur beim Hinzufügen zum Home-Bildschirm. Deine Erinnerungen ziehst du per Backup mit um:'),
        h('ol', { class: 'steps' },
          h('li', null, 'Zuerst ein Backup sichern.',
            h('br'), h('button', { type: 'button', class: 'btn btn-primary', onclick: () => openBackupSheet() }, 'Jetzt sichern')),
          h('li', null, 'Link kopieren und in Safari öffnen.',
            h('br'), h('button', {
              type: 'button',
              class: 'btn btn-secondary',
              onclick: async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast('Link kopiert');
                } catch {
                  toast('Kopieren ging nicht. Tippe den Link unten lange an.');
                }
              },
            }, 'Link kopieren'),
            h('br'), h('span', { class: 'small muted', style: 'overflow-wrap:anywhere;user-select:all;-webkit-user-select:all' }, url)),
          h('li', null, 'Dort „Teilen“ → „Zum Home-Bildschirm“. Das neue Icon kommt zusätzlich dazu.'),
          h('li', null, 'Die neue App öffnen und „Backup wiederherstellen“ wählen.'),
          h('li', null, h('strong', null, 'Erst wenn alles wieder da ist'), ', die alte App löschen.'))));
    details.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  openSheet({
    title: 'App-Icon',
    content: [
      h('p', { class: 'muted' }, current ? 'Dein jetziges Icon ist markiert. Tippe auf ein anderes, um zu wechseln.' : 'Tippe auf das Icon, das du haben möchtest.'),
      iconGrid(current, pick),
      details,
    ],
  });
}

async function appVersion() {
  if (!('caches' in window)) return '';
  const key = (await caches.keys()).find((k) => k.startsWith('gizmo-buch-'));
  return key ? ` · Version ${key.slice('gizmo-buch-'.length)}` : '';
}

export async function renderGizmo() {
  const [profile, favorites, lastBackup, persisted, estimate, version] = await Promise.all([
    getProfile(),
    db.getMeta('favorites', {}),
    db.getMeta('lastBackup', null),
    navigator.storage?.persisted?.().catch(() => false),
    navigator.storage?.estimate?.().catch(() => null),
    appVersion(),
  ]);

  const facts = [
    ['Geburtstag', profile.birthday ? `${formatDate(profile.birthday)} (geschätzt)` : ''],
    ['Alter', ageAt(profile.birthday, todayISO()).replace(' alt', '')],
    ['Gotcha Day', formatDate(profile.gotchaDay)],
    ['Fellfarbe', profile.furColor],
    ['Spitznamen', profile.nicknames],
    ['Chip-Nummer', profile.chip],
  ].filter(([, value]) => value);

  const profileCard = h('section', { class: 'card fleece stack' },
    h('figure', { class: 'polaroid tilt-r', style: 'width:min(60%,220px);margin:0 auto' },
      profile.photoId ? photoImg(profile.photoId, profile.name) : photoImg(null, profile.name, 'img/welcome.jpg'),
      h('figcaption', null, profile.name)),
    facts.length
      ? h('dl', { class: 'facts' }, facts.map(([label, value]) => [h('dt', null, label), h('dd', null, value)]))
      : h('p', { class: 'center' }, `Erzähl mehr über ${profile.name}!`),
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => editProfile(profile) }, 'Profil bearbeiten'));

  const favoriteCard = h('section', { class: 'card stack' },
    h('h2', null, 'Lieblingsdinge'),
    h('dl', { class: 'facts', style: 'grid-template-columns:auto 1fr' }, FAVORITES.map((f) => [
      h('dt', { title: f.label }, f.emoji),
      h('dd', null,
        h('span', { class: 'small muted' }, f.label), h('br'),
        h('span', { class: 'moment-text' }, favorites[f.key] || '–')),
    ])),
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => editFavorites(favorites) }, 'Bearbeiten'));

  const backupCard = h('section', { class: 'card stack', id: 'backup' },
    h('h2', null, '💾 Backup'),
    h('p', null, 'Deine Erinnerungen liegen nur auf diesem Gerät. Mach ab und zu ein Backup und speichere es über „In Dateien sichern“ in iCloud Drive.'),
    h('p', null, 'Letztes Backup: ', h('strong', null, lastBackup ? formatDate(todayISO(new Date(lastBackup))) : 'noch nie')),
    h('button', { type: 'button', class: 'btn btn-primary', onclick: () => openBackupSheet() }, 'Jetzt sichern'),
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => pickAndRestore() }, 'Backup wiederherstellen'));

  const used = estimate?.usage ? `${Math.max(1, Math.round(estimate.usage / 1048576))} MB belegt. ` : '';
  const settings = h('section', { class: 'card stack' },
    h('h2', null, 'Einstellungen'),
    h('button', { type: 'button', class: 'btn btn-secondary', onclick: openIconSheet }, '🎨 App-Icon wählen'),
    h('p', { class: 'small muted' }, `${used}${persisted
      ? 'Dauerhaftes Speichern ist aktiv.'
      : 'Das Gerät hat dauerhaftes Speichern noch nicht zugesagt. Backups sind deshalb besonders wichtig.'}`));

  return h('div', { class: 'page' },
    pageHead(profile.name, 'Steckbrief und Einstellungen'),
    profileCard,
    favoriteCard,
    backupCard,
    settings,
    h('p', { class: 'center small muted' }, `Von Marc mit ❤️${version}`));
}
