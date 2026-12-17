// Selbst gezeichnetes Liniendiagramm für das Gewicht (SVG, ohne Bibliothek).
import { s } from './ui.js';
import { daysBetween, formatDate, formatKg, formatShort } from './util.js';

const W = 340;
const H = 210;
const PAD = { left: 40, right: 16, top: 24, bottom: 26 };

function niceStep(range) {
  for (const step of [100, 200, 250, 500, 1000, 2000, 5000]) {
    if (range / step <= 4) return step;
  }
  return 10000;
}

// weights: nach Datum aufsteigend sortiert, [{date, grams}]
export function weightChart(weights) {
  const values = weights.map((w) => w.grams);
  const step = niceStep(Math.max(...values) - Math.min(...values) || 500);
  const min = Math.max(0, Math.floor((Math.min(...values) - step / 4) / step) * step);
  const max = Math.ceil((Math.max(...values) + step / 4) / step) * step;
  const first = weights[0].date;
  const span = daysBetween(first, weights[weights.length - 1].date);

  const x = (date) => (span ? PAD.left + (daysBetween(first, date) / span) * (W - PAD.left - PAD.right) : (W + PAD.left - PAD.right) / 2);
  const y = (grams) => PAD.top + (1 - (grams - min) / (max - min)) * (H - PAD.top - PAD.bottom);

  const grid = [];
  for (let g = min; g <= max; g += step) {
    grid.push(
      s('line', { class: 'grid', x1: PAD.left, x2: W - PAD.right, y1: y(g), y2: y(g) }),
      s('text', { class: 'axis', x: PAD.left - 6, y: y(g) + 4, 'text-anchor': 'end' },
        (g / 1000).toLocaleString('de-DE', { maximumFractionDigits: 2 })));
  }
  grid.push(s('text', { class: 'axis', x: PAD.left - 6, y: 10, 'text-anchor': 'end' }, 'kg'));

  const points = weights.map((w) => `${x(w.date)},${y(w.grams)}`);
  const label = s('text', { class: 'value', 'text-anchor': 'middle' });
  const show = (w) => {
    label.textContent = `${formatKg(w.grams)} · ${formatShort(w.date)}`;
    label.setAttribute('x', Math.min(Math.max(x(w.date), 62), W - 62));
    label.setAttribute('y', Math.max(y(w.grams) - 12, 12));
  };
  show(weights[weights.length - 1]);

  const dates = span
    ? [s('text', { class: 'axis', x: PAD.left, y: H - 6 }, formatShort(first)),
      s('text', { class: 'axis', x: W - PAD.right, y: H - 6, 'text-anchor': 'end' }, formatShort(weights[weights.length - 1].date))]
    : [s('text', { class: 'axis', x: x(first), y: H - 6, 'text-anchor': 'middle' }, formatShort(first))];

  const last = weights[weights.length - 1];
  return s('svg', {
    class: 'chart',
    viewBox: `0 0 ${W} ${H}`,
    role: 'img',
    'aria-label': `Gewichtsverlauf, zuletzt ${formatKg(last.grams)} am ${formatDate(last.date)}`,
  },
    grid,
    weights.length > 1
      ? [s('polygon', { class: 'area', points: `${x(first)},${y(min)} ${points.join(' ')} ${x(last.date)},${y(min)}` }),
        s('polyline', { class: 'line', points: points.join(' ') })]
      : null,
    weights.map((w) => [
      s('circle', { class: 'dot', cx: x(w.date), cy: y(w.grams), r: 4.5 }),
      s('circle', { class: 'hit', cx: x(w.date), cy: y(w.grams), r: 14, onclick: () => show(w) }),
    ]),
    label,
    dates);
}
