// Meilensteine und Tagebucheinträge: ansehen, bearbeiten, als Karte anzeigen.
import * as db from './db.js';
import { h, icon, choice, field, openForm, openSheet, confirmDialog, toast } from './ui.js';
import { photoField, photoImg, photoStrip, forgetPhotos } from './photos.js';
import { ageAt, formatDate, todayISO, uid } from './util.js';
import { openShareSheet } from './card.js';
import { refresh } from './app.js';

const MOODS = [
  { value: '😺', label: '😺', title: 'fröhlich' },
  { value: '😻', label: '😻', title: 'verliebt' },
  { value: '😹', label: '😹', title: 'lustig' },
  { value: '😴', label: '😴', title: 'verschlafen' },
  { value: '🙀', label: '🙀', title: 'erschrocken' },
  { value: '😼', label: '😼', title: 'frech' },
  { value: '🤒', label: '🤒', title: 'krank' },
];

export const stamp = (className = '') => h('span', { class: `stamp ${className}`, title: 'Erledigt' }, icon('paw'));

const dateInput = (value) => h('input', { type: 'date', value: value || '', max: todayISO() });
const noteInput = (value, placeholder) => h('textarea', { placeholder, value: value || '' });

// ===== Meilensteine =====
export function editMilestone(milestone, profile) {
  const isNew = !milestone;
  const m = milestone || { id: `c-${uid()}`, custom: true, title: '', emoji: '', date: '', note: '', photoIds: [] };
  const wasDone = Boolean(m.date);

  const title = h('input', { type: 'text', maxlength: '80', value: m.title, placeholder: 'z. B. Erstes Mal im Waschbecken' });
  const emoji = h('input', { type: 'text', maxlength: '4', value: m.emoji || '', placeholder: '🐾' });
  // Vorgegebene Meilensteine werden beim Öffnen direkt mit heute vorausgefüllt.
  const date = dateInput(m.date || (m.custom ? '' : todayISO()));
  const note = noteInput(m.note, 'Was ist passiert?');
  const photos = photoField({ ids: m.photoIds });

  openForm({
    title: isNew ? 'Eigenes erstes Mal' : m.custom ? 'Bearbeiten' : `${m.emoji} ${m.title}`,
    fields: [
      m.custom ? [field('Titel', title), field('Emoji (optional)', emoji)] : null,
      field('Datum', date, m.custom ? 'Leer lassen, wenn es noch nicht passiert ist.' : null),
      photos.element,
      field('Notiz', note),
    ],
    submitLabel: m.custom ? 'Speichern' : wasDone ? 'Speichern' : 'Abhaken 🐾',
    onClose: photos.dispose,
    onSubmit: async () => {
      await photos.ready();
      if (m.custom && !title.value.trim()) { toast('Bitte gib einen Titel ein.'); return false; }
      if (!m.custom && !date.value) { toast('Bitte wähle ein Datum.'); return false; }
      const record = {
        id: m.id,
        custom: m.custom,
        title: m.custom ? title.value.trim() : m.title,
        emoji: m.custom ? emoji.value.trim() : m.emoji,
        date: date.value,
        note: note.value.trim(),
        photoIds: photos.ids(),
        createdAt: m.createdAt || new Date().toISOString(),
      };
      const changes = photos.changes();
      await db.saveWithPhotos('milestones', record, changes);
      await forgetPhotos(changes.removed);
      await refresh();
      if (!wasDone && record.date) showMilestone(record, profile, true);
      return true;
    },
    onDelete: m.custom && !isNew ? async () => {
      if (!(await confirmDialog(`„${m.title}“ mit Fotos endgültig löschen?`, { ok: 'Löschen', danger: true }))) return false;
      await db.deleteWithPhotos('milestones', m.id, m.photoIds);
      await forgetPhotos(m.photoIds);
      await refresh();
      return true;
    } : null,
  });
}

export function showMilestone(m, profile, fresh = false) {
  openSheet({
    title: `${m.emoji || '🐾'} ${m.title}`,
    content: (close) => [
      stamp(`big ${fresh ? 'fresh' : ''}`),
      h('p', { class: 'center' },
        h('strong', null, formatDate(m.date)),
        ageAt(profile.birthday, m.date) ? [h('br'), h('span', { class: 'muted' }, `${profile.name} war ${ageAt(profile.birthday, m.date)}`)] : null),
      photoStrip(m.photoIds),
      m.note ? h('div', { class: 'card' }, h('p', { class: 'moment-text' }, m.note)) : null,
      h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => openShareSheet(m, profile) },
        icon('share'), 'Erinnerungskarte teilen'),
      h('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { close(); editMilestone(m, profile); } }, 'Bearbeiten'),
      h('button', {
        type: 'button',
        class: 'btn btn-text',
        onclick: async () => {
          if (!(await confirmDialog('Häkchen wieder entfernen? Datum, Notiz und Fotos dieses Meilensteins werden gelöscht.', { ok: 'Entfernen', danger: true }))) return;
          if (m.custom) {
            await db.saveWithPhotos('milestones', { ...m, date: '', note: '', photoIds: [] }, { removed: m.photoIds });
          } else {
            await db.deleteWithPhotos('milestones', m.id, m.photoIds);
          }
          await forgetPhotos(m.photoIds);
          close();
          await refresh();
        },
      }, 'Häkchen entfernen'),
    ],
  });
}

// ===== Tagebuch =====
export function editEntry(entry) {
  const e = entry || { id: `e-${uid()}`, date: todayISO(), text: '', mood: '', photoIds: [] };
  const date = dateInput(e.date);
  const mood = choice({ label: 'Stimmung', options: MOODS, value: e.mood, allowNone: true });
  const text = noteInput(e.text, 'Was hat Gizmo heute angestellt?');
  const photos = photoField({ ids: e.photoIds });

  openForm({
    title: entry ? 'Eintrag bearbeiten' : 'Neuer Eintrag',
    fields: [
      field('Datum', date),
      photos.element,
      field('Text', text),
      h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Stimmung (optional)'), mood.element),
    ],
    onClose: photos.dispose,
    onSubmit: async () => {
      await photos.ready();
      if (!date.value) { toast('Bitte wähle ein Datum.'); return false; }
      if (!text.value.trim() && !photos.ids().length) { toast('Schreib etwas oder füg ein Foto dazu.'); return false; }
      const changes = photos.changes();
      await db.saveWithPhotos('entries', {
        id: e.id,
        date: date.value,
        text: text.value.trim(),
        mood: mood.getValue(),
        photoIds: photos.ids(),
        createdAt: e.createdAt || new Date().toISOString(),
      }, changes);
      await forgetPhotos(changes.removed);
      await refresh();
      return true;
    },
    onDelete: entry ? async () => {
      if (!(await confirmDialog('Diesen Eintrag mit Fotos endgültig löschen?', { ok: 'Löschen', danger: true }))) return false;
      await db.deleteWithPhotos('entries', e.id, e.photoIds);
      await forgetPhotos(e.photoIds);
      await refresh();
      return true;
    } : null,
  });
}

function showEntry(entry, profile) {
  openSheet({
    title: formatDate(entry.date),
    content: (close) => [
      h('p', { class: 'center' },
        entry.mood ? h('span', { class: 'mood' }, `${entry.mood} `) : null,
        h('span', { class: 'muted' }, ageAt(profile.birthday, entry.date))),
      photoStrip(entry.photoIds),
      entry.text ? h('div', { class: 'card' }, h('p', { class: 'moment-text' }, entry.text)) : null,
      h('button', { type: 'button', class: 'btn btn-secondary btn-block', onclick: () => { close(); editEntry(entry); } }, 'Bearbeiten'),
    ],
  });
}

// Karte für Zeitstrahl und Startseite.
export function momentCard({ kind, item, date }, profile) {
  const isMilestone = kind === 'milestone';
  const age = ageAt(profile.birthday, date);
  const text = isMilestone ? item.note : item.text;
  return h('article', { class: `card moment ${isMilestone ? 'pink' : ''}` },
    isMilestone ? stamp() : null,
    h('button', {
      type: 'button',
      class: 'moment-open',
      onclick: () => (isMilestone ? showMilestone(item, profile) : showEntry(item, profile)),
    },
      h('span', { class: 'moment-head' },
        h('span', { class: 'small muted' }, formatDate(date)),
        age ? h('span', { class: 'badge', style: isMilestone ? 'margin-right:44px' : null }, age) : null),
      isMilestone ? h('strong', { class: 'moment-title' }, `${item.emoji || '🐾'} ${item.title}`) : null,
      !isMilestone && item.mood ? h('span', { class: 'mood' }, item.mood) : null,
      text ? h('span', { class: 'moment-text clamp' }, text) : null),
    photoStrip(item.photoIds));
}

export function milestoneTile(m, profile) {
  const done = Boolean(m.date);
  return h('button', {
    type: 'button',
    class: `milestone ${done ? 'done' : 'open'}`,
    'aria-label': `${m.title}, ${done ? `erledigt am ${formatDate(m.date)}` : 'noch nicht'}`,
    onclick: () => (done ? showMilestone(m, profile) : editMilestone(m, profile)),
  },
    done ? stamp() : null,
    h('span', { class: 'art' }, done && m.photoIds.length ? photoImg(m.photoIds[0], '') : h('span', null, m.emoji || '🐾')),
    h('span', { class: 'title', lang: 'de' }, m.title),
    h('span', { class: 'when' }, done ? formatDate(m.date) : 'noch nicht'));
}
