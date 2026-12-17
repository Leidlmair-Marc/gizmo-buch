// Erinnerungskarte als Bild (Canvas) erzeugen und teilen.
import { h, icon, openSheet, toast } from './ui.js';
import { photoURL, photoImg } from './photos.js';
import { shareFile, download } from './share.js';
import { ageAt, formatDate, genitive } from './util.js';

const W = 1080;
const H = 1350;
const FONT = 'ui-rounded, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';

function paw(ctx, x, y, size, angle, color, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.scale(size / 64, size / 64);
  ctx.translate(-32, -32);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  for (const [cx, cy, rx, ry, rot] of [[11, 28, 7, 9, -20], [24, 13, 7, 9.5, -6], [40, 13, 7, 9.5, 6], [53, 28, 7, 9, 20]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, (rot * Math.PI) / 180, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fill(new Path2D('M32 29c10 0 19 13 19 21 0 6-5 9-10 8-3-.6-6-2-9-2s-6 1.4-9 2c-5 1-10-2-10-8 0-8 9-21 19-21z'));
  ctx.restore();
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

// Größte Schrift, mit der der Titel in zwei Zeilen passt.
function fitTitle(ctx, text, maxWidth) {
  for (let size = 68; ; size -= 4) {
    ctx.font = `800 ${size}px ${FONT}`;
    const lines = wrap(ctx, text, maxWidth);
    const fits = lines.length <= 2 && lines.every((l) => ctx.measureText(l).width <= maxWidth);
    if (fits || size <= 36) return { size, lines: lines.slice(0, 2) };
  }
}

async function loadImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

export async function renderCard(milestone, profile, photoId) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#fff7ee';
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, size, angle] of [[55, 130, 70, -25], [1030, 330, 60, 20], [45, 760, 55, 12], [1035, 960, 75, -18], [70, 1280, 80, 25], [1010, 1270, 60, -30]]) {
    paw(ctx, x, y, size, angle, '#e9a66b', 0.35);
  }

  // Polaroid
  ctx.save();
  ctx.translate(W / 2, 650);
  ctx.rotate((-1.4 * Math.PI) / 180);
  ctx.translate(-450, -590);
  ctx.shadowColor = 'rgba(90, 70, 54, 0.28)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#fffdf9';
  ctx.fillRect(0, 0, 900, 1180);
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#c9a27a';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, 900, 1180);

  const url = photoId ? await photoURL(photoId) : null;
  if (url) {
    const img = await loadImage(url);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 30, 30, 840, 840);
  } else {
    ctx.fillStyle = '#fbe0df';
    ctx.fillRect(30, 30, 840, 840);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `340px ${FONT}`;
    ctx.fillStyle = '#5a4636';
    ctx.fillText(milestone.emoji || '🐾', 450, 470);
  }

  // Klebestreifen
  ctx.save();
  ctx.translate(450, 10);
  ctx.rotate((2 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(233, 166, 107, 0.78)';
  ctx.fillRect(-130, -36, 260, 66);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#5a4636';
  const { size, lines } = fitTitle(ctx, milestone.title, 820);
  let y = lines.length === 1 ? 1000 : 964;
  for (const line of lines) {
    ctx.fillText(line, 450, y);
    y += size * 1.15;
  }
  ctx.fillStyle = '#6e5747';
  ctx.font = `600 38px ${FONT}`;
  ctx.fillText([formatDate(milestone.date), ageAt(profile.birthday, milestone.date)].filter(Boolean).join(' · '), 450, 1130);

  // Pfoten-Stempel
  ctx.save();
  ctx.translate(800, 835);
  ctx.rotate((-14 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(255, 253, 249, 0.93)';
  ctx.beginPath();
  ctx.arc(0, 0, 98, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a8454f';
  for (const [radius, width] of [[92, 7], [78, 3]]) {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  paw(ctx, 0, 0, 108, 0, '#a8454f');
  ctx.restore();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#93532a';
  ctx.font = `700 36px ${FONT}`;
  ctx.fillText(`${genitive(profile.name)} Erinnerungsbuch`, W / 2, H - 46);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  canvas.width = 0;
  if (!blob) throw new Error('Karte konnte nicht erzeugt werden');
  return blob;
}

const fileName = (milestone) => {
  const slug = milestone.title
    .replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40);
  return `Gizmo-${slug || 'Erinnerung'}-${milestone.date}.jpg`;
};

export function openShareSheet(milestone, profile) {
  let file = null;
  let previewURL = null;
  let request = 0;
  const preview = h('img', { class: 'card-preview', alt: 'Vorschau der Erinnerungskarte', width: W, height: H, style: 'height:auto' });
  const share = h('button', { type: 'button', class: 'btn btn-primary btn-block', disabled: true }, icon('share'), 'Teilen oder sichern');
  const save = h('button', { type: 'button', class: 'btn btn-secondary btn-block', disabled: true }, 'Als Datei speichern');

  async function update(photoId) {
    const mine = ++request;
    share.disabled = save.disabled = true;
    try {
      const blob = await renderCard(milestone, profile, photoId);
      if (mine !== request) return;
      // Die Datei liegt schon bereit, damit das Teilen direkt beim Antippen startet.
      file = new File([blob], fileName(milestone), { type: 'image/jpeg' });
      if (previewURL) URL.revokeObjectURL(previewURL);
      previewURL = URL.createObjectURL(blob);
      preview.src = previewURL;
      share.disabled = save.disabled = false;
    } catch (error) {
      console.error(error);
      toast('Die Karte konnte nicht erzeugt werden.');
    }
  }

  share.addEventListener('click', () => shareFile(file));
  save.addEventListener('click', () => download(file));

  openSheet({
    title: 'Erinnerungskarte',
    onClose: () => { if (previewURL) URL.revokeObjectURL(previewURL); },
    content: [
      preview,
      milestone.photoIds.length > 1
        ? h('div', { class: 'photo-strip', 'aria-label': 'Foto für die Karte wählen' }, milestone.photoIds.map((id, i) =>
          h('button', { type: 'button', class: 'photo-thumb', 'aria-label': `Foto ${i + 1} verwenden`, onclick: () => update(id) }, photoImg(id, ''))))
        : null,
      share,
      save,
      h('p', { class: 'small muted center' }, 'Auf dem iPhone kannst du die Karte im Teilen-Menü auch mit „Bild sichern“ in deine Fotos legen.'),
    ],
  });
  update(milestone.photoIds[0] || null);
}
