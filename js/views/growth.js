// Wachstum (Gewicht) und Gesundheit
import * as db from '../db.js';
import { h, choice, field, emptyState, pageHead, openForm, confirmDialog, toast } from '../ui.js';
import { weightChart } from '../chart.js';
import { ageAt, daysBetween, formatDate, formatKg, parseWeight, plural, todayISO, uid } from '../util.js';
import { refresh } from '../app.js';

let section = 'gewicht';

const HEALTH_TYPES = [
  { value: 'impfung', label: 'Impfung', emoji: '💉' },
  { value: 'entwurmung', label: 'Entwurmung', emoji: '💊' },
  { value: 'tierarzt', label: 'Tierarzt', emoji: '🩺' },
];
const typeOf = (value) => HEALTH_TYPES.find((t) => t.value === value) || HEALTH_TYPES[2];

async function removeRecord(store, id, question) {
  if (!(await confirmDialog(question, { ok: 'Löschen', danger: true }))) return false;
  await db.remove(store, id);
  await refresh();
  return true;
}

function editWeight(entry) {
  const date = h('input', { type: 'date', value: entry?.date || todayISO(), max: todayISO() });
  const weight = h('input', {
    type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: 'z. B. 1,25',
    value: entry ? String(entry.grams / 1000).replace('.', ',') : '',
  });
  openForm({
    title: entry ? 'Gewicht bearbeiten' : 'Gewicht eintragen',
    fields: [field('Datum', date), field('Gewicht in kg', weight, 'Zahlen ab 100 zählen als Gramm.')],
    onSubmit: async () => {
      const grams = parseWeight(weight.value);
      if (!date.value) { toast('Bitte wähle ein Datum.'); return false; }
      if (!grams) { toast('Bitte gib ein Gewicht zwischen 0,05 und 30 kg ein.'); return false; }
      await db.put('weights', { id: entry?.id || `w-${uid()}`, date: date.value, grams });
      await refresh();
      return true;
    },
    onDelete: entry ? () => removeRecord('weights', entry.id, 'Diesen Gewichtseintrag löschen?') : null,
  });
}

function editHealth(entry) {
  const type = choice({
    label: 'Art', className: 'segmented', value: entry?.type || 'impfung',
    options: HEALTH_TYPES.map((t) => ({ value: t.value, label: t.label })),
  });
  const date = h('input', { type: 'date', value: entry?.date || todayISO() });
  const title = h('input', { type: 'text', maxlength: '80', value: entry?.title || '', placeholder: 'z. B. Katzenschnupfen, Kontrolle' });
  const note = h('textarea', { value: entry?.note || '', placeholder: 'Praxis, Präparat, nächster Termin …' });
  openForm({
    title: entry ? 'Eintrag bearbeiten' : 'Gesundheit eintragen',
    fields: [type.element, field('Datum', date, 'Auch künftige Termine sind möglich.'), field('Bezeichnung (optional)', title), field('Notiz', note)],
    onSubmit: async () => {
      if (!date.value) { toast('Bitte wähle ein Datum.'); return false; }
      await db.put('health', {
        id: entry?.id || `h-${uid()}`, type: type.getValue(), date: date.value,
        title: title.value.trim(), note: note.value.trim(),
      });
      await refresh();
      return true;
    },
    onDelete: entry ? () => removeRecord('health', entry.id, 'Diesen Gesundheitseintrag löschen?') : null,
  });
}

function weightSection(weights, profile) {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date));
  const rows = sorted.map((w, i) => ({ ...w, diff: i ? w.grams - sorted[i - 1].grams : null })).reverse();
  return [
    h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => editWeight() }, '＋ Gewicht eintragen'),
    sorted.length
      ? [h('div', { class: 'card' }, weightChart(sorted)),
        h('ul', { class: 'list' }, rows.map((w) => h('li', null,
          h('button', { type: 'button', class: 'list-item', onclick: () => editWeight(w) },
            h('span', { class: 'emoji' }, '⚖️'),
            h('span', { class: 'grow' },
              h('strong', null, formatKg(w.grams)), h('br'),
              h('span', { class: 'small muted' }, formatDate(w.date)),
              ageAt(profile.birthday, w.date) ? [h('br'), h('span', { class: 'small muted' }, ageAt(profile.birthday, w.date))] : null),
            w.diff === null ? null : h('span', { class: `badge ${w.diff > 0 ? 'green' : ''}` },
              `${w.diff > 0 ? '+' : w.diff < 0 ? '−' : '±'}${Math.abs(w.diff)} g`)))))]
      : emptyState(`Noch kein Gewicht notiert … ${profile.name} passt noch in jeden Karton 📦`),
  ];
}

function healthItem(entry) {
  const type = typeOf(entry.type);
  const inDays = daysBetween(todayISO(), entry.date);
  return h('li', null, h('button', { type: 'button', class: 'list-item', onclick: () => editHealth(entry) },
    h('span', { class: 'emoji' }, type.emoji),
    h('span', { class: 'grow' },
      h('strong', null, entry.title || type.label), h('br'),
      h('span', { class: 'small muted' }, `${type.label} · ${formatDate(entry.date)}`),
      entry.note ? [h('br'), h('span', { class: 'small moment-text' }, entry.note)] : null),
    inDays > 0 ? h('span', { class: 'badge' }, `in ${plural(inDays, 'Tag', 'Tagen')}`) : inDays === 0 ? h('span', { class: 'badge' }, 'heute') : null));
}

function healthSection(health) {
  const today = todayISO();
  const upcoming = health.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = health.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date));
  return [
    h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => editHealth() }, '＋ Impfung, Entwurmung, Termin'),
    upcoming.length ? [h('h2', null, 'Anstehend'), h('ul', { class: 'list' }, upcoming.map(healthItem))] : null,
    past.length ? [h('h2', null, 'Bisher'), h('ul', { class: 'list' }, past.map(healthItem))] : null,
    health.length ? null : emptyState('Hier ist noch nichts … nur ein leerer Karton 📦'),
  ];
}

export async function renderGrowth({ profile }) {
  const [weights, health] = await Promise.all([db.getAll('weights'), db.getAll('health')]);
  const tabs = choice({
    label: 'Bereich', className: 'segmented', value: section,
    options: [{ value: 'gewicht', label: 'Gewicht' }, { value: 'gesundheit', label: 'Gesundheit' }],
    onChange: (value) => { section = value; refresh(); },
  });
  return h('div', { class: 'page' },
    pageHead('Wachstum', 'Gewicht und Gesundheit'),
    tabs.element,
    section === 'gewicht' ? weightSection(weights, profile) : healthSection(health));
}
