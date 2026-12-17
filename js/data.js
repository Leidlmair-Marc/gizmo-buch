// Zugriff auf Profil, Meilensteine und die gemeinsame Zeitleiste.
import * as db from './db.js';

export const DEFAULT_PROFILE = {
  name: 'Gizmo', photoId: null, birthday: '', gotchaDay: '', furColor: '', nicknames: '', chip: '',
};

export async function getProfile() {
  return { ...DEFAULT_PROFILE, ...(await db.getMeta('profile', {})) };
}

// Die IDs nie ändern: daran hängen die gespeicherten Daten. Neue Meilensteine einfach anhängen.
export const PREDEFINED = [
  { id: 'p-zuhause', emoji: '🏠', title: 'Erster Tag zuhause' },
  { id: 'p-schnurren', emoji: '😻', title: 'Erstes Mal geschnurrt' },
  { id: 'p-schoss', emoji: '🤗', title: 'Erstes Mal auf dem Schoß eingeschlafen' },
  { id: 'p-bett', emoji: '🛏️', title: 'Erstes Mal im Bett geschlafen' },
  { id: 'p-klo', emoji: '🚽', title: 'Erstes Mal das Katzenklo benutzt' },
  { id: 'p-karton', emoji: '📦', title: 'Erstes Mal in einen Karton gekrochen' },
  { id: 'p-spielzeug', emoji: '🍉', title: 'Lieblingsspielzeug gefunden' },
  { id: 'p-zoomies', emoji: '💨', title: 'Erste Zoomies' },
  { id: 'p-name', emoji: '📣', title: 'Erstes Mal auf den Namen reagiert' },
  { id: 'p-tierarzt', emoji: '🩺', title: 'Erster Tierarztbesuch' },
  { id: 'p-impfung', emoji: '💉', title: 'Erste Impfung' },
  { id: 'p-kratzbaum', emoji: '🧗', title: 'Erstes Mal den Kratzbaum erklommen' },
  { id: 'p-schlafplatz', emoji: '😴', title: 'Lieblingsschlafplatz entdeckt' },
  { id: 'p-blep', emoji: '😛', title: 'Erstes Mal „Blep“ (Zunge raus)' },
  { id: 'p-schnurrbarthaar', emoji: '✨', title: 'Erstes Schnurrbarthaar gefunden' },
  { id: 'p-schnee', emoji: '❄️', title: 'Ersten Schnee am Fenster gesehen' },
  { id: 'p-weihnachten', emoji: '🎄', title: 'Erstes Weihnachten' },
  { id: 'p-geburtstag', emoji: '🎂', title: 'Erster Geburtstag' },
];

export async function getMilestones() {
  const records = await db.getAll('milestones');
  const byId = new Map(records.map((r) => [r.id, r]));
  const predefined = PREDEFINED.map((base) => ({
    date: '', note: '', photoIds: [], ...byId.get(base.id), ...base, custom: false,
  }));
  const own = records
    .filter((r) => r.custom)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
  return [...predefined, ...own];
}

// Tagebucheinträge und erledigte Meilensteine, neueste zuerst.
export async function getMoments() {
  const [entries, milestones] = await Promise.all([db.getAll('entries'), getMilestones()]);
  return [
    ...entries.map((item) => ({ kind: 'entry', date: item.date, item })),
    ...milestones.filter((m) => m.date).map((item) => ({ kind: 'milestone', date: item.date, item })),
  ].sort((a, b) => b.date.localeCompare(a.date) || String(b.item.createdAt).localeCompare(String(a.item.createdAt)));
}

export async function hasUserData() {
  const counts = await Promise.all(['milestones', 'entries', 'weights', 'health'].map((s) => db.getAllKeys(s)));
  return counts.some((keys) => keys.length > 0);
}
