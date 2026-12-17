// Tagebuch: Einträge und Meilensteine nach Monaten
import { h, icon, emptyState, pageHead } from '../ui.js';
import { getMoments } from '../data.js';
import { momentCard, editEntry } from '../moments.js';
import { formatMonth } from '../util.js';

export async function renderDiary({ profile }) {
  const moments = await getMoments();
  const months = new Map();
  for (const moment of moments) {
    const key = moment.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(moment);
  }

  return h('div', { class: 'page' },
    pageHead('Tagebuch', `Alles über ${profile.name}, Monat für Monat`),
    h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => editEntry() }, '＋ Neuer Eintrag'),
    moments.length
      ? [...months].map(([key, list]) => h('section', { class: 'month' },
        h('h2', null, icon('paw'), formatMonth(`${key}-01`)),
        list.map((moment) => momentCard(moment, profile))))
      : emptyState('Hier ist noch nichts … nur ein leerer Karton 📦'));
}
