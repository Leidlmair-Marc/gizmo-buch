// Datum, Alter, Zahlen. Datumswerte werden überall als "JJJJ-MM-TT" gespeichert.

// Österreichisches iPhone zeigt z. B. "Jänner", deutsches "Januar".
export const LOCALE = (navigator.language || '').toLowerCase().startsWith('de') ? navigator.language : 'de-DE';

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const pad = (n) => String(n).padStart(2, '0');

export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isISODate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

const parts = (iso) => iso.split('-').map(Number);
const asDate = (iso) => {
  const [y, m, d] = parts(iso);
  return new Date(y, m - 1, d);
};

export function daysBetween(from, to) {
  const [a, b] = [from, to].map((iso) => {
    const [y, m, d] = parts(iso);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 86400000);
}

function monthsBetween(from, to) {
  const [y1, m1, d1] = parts(from);
  const [y2, m2, d2] = parts(to);
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
}

export const formatDate = (iso) =>
  isISODate(iso) ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' }).format(asDate(iso)) : '';
export const formatShort = (iso) =>
  new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: '2-digit' }).format(asDate(iso));
export const formatMonth = (iso) =>
  new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(asDate(iso));

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function ageAt(birthday, date) {
  if (!isISODate(birthday) || !isISODate(date)) return '';
  const days = daysBetween(birthday, date);
  if (days < 0) return '';
  if (days < 14) return `${plural(days, 'Tag', 'Tage')} alt`;
  if (days < 84) return `${Math.floor(days / 7)} Wochen alt`;
  const months = monthsBetween(birthday, date);
  if (months < 12) return `${months} Monate alt`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return `${plural(years, 'Jahr', 'Jahre')}${rest ? ` und ${plural(rest, 'Monat', 'Monate')}` : ''} alt`;
}

// Wie viele Jahre ist es genau heute her? 0 = kein Jahrestag.
export function anniversaryYears(date, today = todayISO()) {
  if (!isISODate(date)) return 0;
  const [y, m, d] = parts(date);
  const [ty, tm, td] = parts(today);
  if (y >= ty) return 0;
  if (m === tm && d === td) return ty - y;
  const leap = (ty % 4 === 0 && ty % 100 !== 0) || ty % 400 === 0;
  if (!leap && m === 2 && d === 29 && tm === 2 && td === 28) return ty - y;
  return 0;
}

export const formatKg = (grams) =>
  `${(grams / 1000).toLocaleString(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg`;

// "1,25" -> 1250 g; Werte ab 100 gelten als Gramm.
export function parseWeight(text) {
  const value = Number(String(text).trim().replace(',', '.').replace(/\s*(kg|g)$/i, ''));
  if (!Number.isFinite(value) || value <= 0) return null;
  const grams = Math.round(value >= 100 ? value : value * 1000);
  return grams >= 50 && grams <= 30000 ? grams : null;
}

export const genitive = (name) => (/[sßxz]$/i.test(name) ? `${name}’` : `${name}s`);
