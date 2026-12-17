// Backup: alle Daten samt Fotos als eine JSON-Datei sichern und wiederherstellen.
import * as db from './db.js';
import { h, icon, openSheet, confirmDialog, toast } from './ui.js';
import { shareFile } from './share.js';
import { DEFAULT_PROFILE } from './data.js';
import { daysBetween, formatDate, isISODate, plural, todayISO } from './util.js';
import { refresh } from './app.js';

const APP_ID = 'gizmo-erinnerungsbuch';
const PORTABLE_META = ['profile', 'favorites']; // Rest ist gerätebezogen

export const backupIsDue = (lastBackup, anyData) =>
  lastBackup ? daysBetween(todayISO(new Date(lastBackup)), todayISO()) > 30 : anyData;

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;

export async function createBackupFile() {
  const [meta, milestones, entries, weights, health, photoIds] = await Promise.all([
    db.getAll('meta'), db.getAll('milestones'), db.getAll('entries'),
    db.getAll('weights'), db.getAll('health'), db.getAllKeys('photos'),
  ]);
  const head = JSON.stringify({
    app: APP_ID,
    schema: db.DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: { meta: meta.filter((m) => PORTABLE_META.includes(m.key)), milestones, entries, weights, health },
  });
  // In Stücken zusammensetzen: ein einziger riesiger Text könnte das iPhone überfordern.
  const chunks = [head.slice(0, -1), ',"photos":['];
  for (let i = 0; i < photoIds.length; i++) {
    const photo = await db.get('photos', photoIds[i]);
    chunks.push((i ? ',' : '') + JSON.stringify({ ...photo, data: toBase64(photo.data) }));
  }
  chunks.push(']}');
  return new File(chunks, `Gizmo-Backup-${todayISO()}.json`, { type: 'application/json' });
}

// ===== Einlesen: nur bekannte Felder mit passendem Typ übernehmen =====
const text = (v, max = 20000) => (typeof v === 'string' ? v.slice(0, max) : '');
const date = (v) => (isISODate(v) ? v : '');
const idList = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
const rows = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

const CLEAN = {
  milestones: (r) => ({
    id: text(r.id, 80), custom: Boolean(r.custom), title: text(r.title, 80), emoji: text(r.emoji, 8),
    date: date(r.date), note: text(r.note), photoIds: idList(r.photoIds), createdAt: text(r.createdAt, 40),
  }),
  entries: (r) => date(r.date) && ({
    id: text(r.id, 80), date: r.date, text: text(r.text), mood: text(r.mood, 8),
    photoIds: idList(r.photoIds), createdAt: text(r.createdAt, 40),
  }),
  weights: (r) => date(r.date) && Number.isFinite(r.grams) && ({ id: text(r.id, 80), date: r.date, grams: Math.round(r.grams) }),
  health: (r) => date(r.date) && ({ id: text(r.id, 80), type: text(r.type, 20), date: r.date, title: text(r.title, 80), note: text(r.note) }),
};

function cleanMeta(row) {
  const value = row.value && typeof row.value === 'object' ? row.value : {};
  if (row.key === 'profile') {
    const profile = {};
    for (const key of Object.keys(DEFAULT_PROFILE)) profile[key] = text(value[key], 120);
    profile.name = profile.name || DEFAULT_PROFILE.name;
    profile.photoId = profile.photoId || null;
    profile.birthday = date(profile.birthday);
    profile.gotchaDay = date(profile.gotchaDay);
    return { key: 'profile', value: profile };
  }
  if (row.key === 'favorites') {
    return { key: 'favorites', value: Object.fromEntries(Object.entries(value).map(([k, v]) => [k, text(v, 2000)])) };
  }
  return null;
}

export async function readBackup(file) {
  let json;
  try {
    json = JSON.parse(await file.text());
  } catch {
    throw new Error('Das ist keine Backup-Datei.');
  }
  if (json?.app !== APP_ID || !Number.isInteger(json.schema) || !json.data) throw new Error('Das ist kein Gizmo-Backup.');
  if (json.schema > db.DB_VERSION) throw new Error('Dieses Backup ist von einer neueren App-Version. Bitte zuerst die App aktualisieren.');

  // Ältere Backups hier auf den neuesten Stand bringen, sobald es eine Version 2 gibt.

  const stores = { meta: rows(json.data.meta).map(cleanMeta).filter(Boolean) };
  for (const [name, clean] of Object.entries(CLEAN)) {
    stores[name] = rows(json.data[name]).map(clean).filter((r) => r && r.id);
  }
  stores.photos = rows(json.photos)
    .filter((p) => typeof p.id === 'string' && typeof p.data === 'string')
    .map((p) => ({
      id: p.id,
      data: fromBase64(p.data),
      type: /^image\/(jpeg|png|webp)$/.test(p.type) ? p.type : 'image/jpeg',
      width: Number(p.width) || 0,
      height: Number(p.height) || 0,
      createdAt: text(p.createdAt, 40),
    }));
  const exportedAt = Number.isNaN(Date.parse(json.exportedAt)) ? null : json.exportedAt;
  return { exportedAt, stores };
}

export async function restoreBackup({ exportedAt, stores }) {
  const icon = await db.getMeta('icon', null);
  await db.replaceAll({
    ...stores,
    meta: [
      ...stores.meta,
      { key: 'welcomeDone', value: true },
      exportedAt ? { key: 'lastBackup', value: exportedAt } : null,
      icon ? { key: 'icon', value: icon } : null,
    ].filter(Boolean),
  });
}

// ===== Oberfläche =====
export function openBackupSheet() {
  let file = null;
  const status = h('p', null, 'Backup wird vorbereitet …');
  const button = h('button', { type: 'button', class: 'btn btn-primary btn-block', disabled: true }, icon('share'), 'In Dateien sichern');
  const { close } = openSheet({
    title: 'Backup sichern',
    content: [
      h('div', { class: 'card stack' },
        status,
        h('p', null, 'Wähle im Teilen-Menü ', h('strong', null, '„In Dateien sichern“'), ' und dann ', h('strong', null, 'iCloud Drive'), '.')),
      button,
    ],
  });
  // Zwei Schritte, weil iOS das Teilen-Menü nur direkt nach einem Fingertipp öffnet.
  button.addEventListener('click', async () => {
    const result = await shareFile(file);
    if (result === 'cancelled') return;
    await db.setMeta('lastBackup', new Date().toISOString());
    close();
    await refresh();
    toast(result === 'shared' ? 'Backup gesichert ✓' : 'Backup heruntergeladen ✓');
  });
  createBackupFile().then((created) => {
    file = created;
    status.textContent = `Fertig: ${created.name} (${(created.size / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB)`;
    button.disabled = false;
  }).catch((error) => {
    console.error(error);
    status.textContent = 'Das Backup konnte nicht erstellt werden.';
  });
}

export function pickAndRestore() {
  const input = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden' });
  input.addEventListener('cancel', () => input.remove());
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.remove();
    if (!file) return;
    try {
      const backup = await readBackup(file);
      const when = backup.exportedAt ? ` vom ${formatDate(todayISO(new Date(backup.exportedAt)))}` : '';
      const ok = await confirmDialog(
        `Backup${when} mit ${plural(backup.stores.photos.length, 'Foto', 'Fotos')} wiederherstellen? Alles, was gerade in der App ist, wird dadurch ersetzt.`,
        { ok: 'Wiederherstellen', danger: true });
      if (!ok) return;
      await restoreBackup(backup);
      sessionStorage.setItem('restored', '1');
      location.hash = '#/start';
      location.reload();
    } catch (error) {
      console.error(error);
      toast(error.message || 'Wiederherstellen hat nicht geklappt.');
    }
  });
  document.body.append(input);
  input.click();
}
