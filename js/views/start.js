// Startseite
import * as db from '../db.js';
import { h, icon } from '../ui.js';
import { photoImg } from '../photos.js';
import { getMilestones, getMoments, hasUserData } from '../data.js';
import { momentCard, editEntry } from '../moments.js';
import { editProfile } from './gizmo.js';
import { openBackupSheet, backupIsDue } from '../backup.js';
import { ageAt, anniversaryYears, daysBetween, genitive, plural, todayISO } from '../util.js';

function togetherText(profile) {
  if (!profile.gotchaDay) return null;
  const days = daysBetween(profile.gotchaDay, todayISO());
  if (days < 0) return h('p', { class: 'days' }, `${profile.name} zieht in `, h('strong', null, plural(-days, 'Tag', 'Tagen')), ' bei dir ein');
  if (days === 0) return h('p', { class: 'days' }, `Heute ist ${profile.name} bei dir eingezogen 🎉`);
  return h('p', { class: 'days' }, `${profile.name} ist seit `, h('strong', null, plural(days, 'Tag', 'Tagen')), ' bei dir');
}

export async function renderStart({ profile }) {
  const [moments, milestones, lastBackup, anyData] = await Promise.all([
    getMoments(), getMilestones(), db.getMeta('lastBackup', null), hasUserData(),
  ]);
  const done = milestones.filter((m) => m.date).length;
  const age = ageAt(profile.birthday, todayISO());

  const hero = h('section', { class: 'hero' },
    icon('paw', 'hero-paw a'),
    icon('paw', 'hero-paw b'),
    h('h1', null, `${genitive(profile.name)} Erinnerungsbuch`),
    h('figure', { class: 'polaroid tilt-l' },
      profile.photoId ? photoImg(profile.photoId, profile.name) : photoImg(null, profile.name, 'img/welcome.jpg'),
      h('figcaption', null, profile.name)),
    togetherText(profile) || h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => editProfile(profile) },
      `Wann ist ${profile.name} eingezogen?`),
    age ? h('span', { class: 'badge' }, age) : null);

  const backupHint = backupIsDue(lastBackup, anyData)
    ? h('section', { class: 'card fleece stack' },
      h('h3', null, '💾 Zeit für ein Backup'),
      h('p', null, lastBackup
        ? 'Dein letztes Backup ist schon über 30 Tage her. Sichere deine Erinnerungen, damit nichts verloren geht.'
        : 'Du hast schon Erinnerungen gesammelt, aber noch kein Backup. Sichere sie, damit nichts verloren geht.'),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: () => openBackupSheet() }, 'Jetzt sichern'))
    : null;

  const today = moments
    .map((m) => ({ ...m, years: anniversaryYears(m.date) }))
    .filter((m) => m.years > 0);
  const anniversaries = today.length
    ? h('section', { class: 'stack' },
      today.map((m) => [
        h('h2', null, m.years === 1 ? '✨ Heute vor einem Jahr' : `✨ Heute vor ${m.years} Jahren`),
        momentCard(m, profile),
      ]))
    : null;

  const progress = h('a', { class: 'card link-card', href: '#/erste-male', style: 'text-decoration:none;color:inherit' },
    h('div', { class: 'stack' },
      h('h3', null, `🐾 ${done} von ${milestones.length} ersten Malen`),
      h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(milestones.length), 'aria-valuenow': String(done) },
        h('span', { style: `width:${Math.round((done / milestones.length) * 100)}%` }))));

  const latest = moments.length
    ? h('section', { class: 'stack' }, h('h2', null, 'Neueste Momente'), moments.slice(0, 3).map((m) => momentCard(m, profile)))
    : h('section', { class: 'card stack center' },
      h('figure', { class: 'polaroid tilt-r', style: 'width:min(70%,240px);margin:4px auto' },
        h('img', { src: 'img/nap.jpg', alt: `${profile.name} schläft auf dem Rücken` })),
      h('p', null, 'Noch ganz verschlafen hier. Halt den ersten Moment fest!'));

  return h('div', { class: 'page' },
    hero,
    backupHint,
    anniversaries,
    h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => editEntry() }, '＋ Neuen Moment festhalten'),
    progress,
    latest);
}
