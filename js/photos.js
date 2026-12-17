// Fotos verkleinern, speichern, anzeigen und auswählen.
import * as db from './db.js';
import { h, icon, toast } from './ui.js';
import { uid } from './util.js';

const MAX_SIZE = 1600;
const QUALITY = 0.8;

export async function resizeImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // berücksichtigt die Drehung aus den Kameradaten
    const scale = Math.min(1, MAX_SIZE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY));
    if (!blob) throw new Error('Bild konnte nicht umgewandelt werden');
    const photo = {
      id: uid(),
      data: await blob.arrayBuffer(), // ArrayBuffer ist in Safari zuverlässiger als Blob
      type: 'image/jpeg',
      width: canvas.width,
      height: canvas.height,
      createdAt: new Date().toISOString(),
    };
    canvas.width = 0; // Speicher auf dem iPhone sofort freigeben
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const urls = new Map();

export async function photoURL(id) {
  if (!urls.has(id)) {
    urls.set(id, db.get('photos', id).then((photo) =>
      photo ? URL.createObjectURL(new Blob([photo.data], { type: photo.type })) : null));
  }
  return urls.get(id);
}

export async function forgetPhotos(ids) {
  for (const id of ids) {
    const url = await urls.get(id);
    if (url) URL.revokeObjectURL(url);
    urls.delete(id);
  }
}

export function clearPhotoCache() {
  return forgetPhotos([...urls.keys()]);
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    observer.unobserve(entry.target);
    photoURL(entry.target.dataset.photo).then((url) => { if (url) entry.target.src = url; });
  }
}, { rootMargin: '300px' });

// <img>, das sein Foto erst lädt, wenn es in die Nähe des Bildschirms kommt.
export function photoImg(id, alt = 'Foto', fallback) {
  const img = h('img', { alt, 'data-photo': id, decoding: 'async', src: id ? null : fallback });
  if (id) observer.observe(img);
  return img;
}

export async function openViewer(ids, start = 0) {
  let index = start;
  const img = h('img', { alt: 'Foto in groß' });
  const show = async () => { img.src = (await photoURL(ids[index])) || ''; };
  const step = (delta) => { index = (index + delta + ids.length) % ids.length; show(); };
  const dialog = h('dialog', { class: 'viewer' }, img,
    h('button', { type: 'button', class: 'icon-btn v-close', 'aria-label': 'Schließen', onclick: () => dialog.close() }, '✕'),
    ids.length > 1 ? [
      h('button', { type: 'button', class: 'icon-btn v-prev', 'aria-label': 'Vorheriges Foto', onclick: () => step(-1) }, '‹'),
      h('button', { type: 'button', class: 'icon-btn v-next', 'aria-label': 'Nächstes Foto', onclick: () => step(1) }, '›'),
    ] : null);
  dialog.addEventListener('close', () => dialog.remove());
  await show();
  document.body.append(dialog);
  dialog.showModal();
}

export function photoStrip(ids) {
  if (!ids?.length) return null;
  return h('div', { class: 'photo-strip' }, ids.map((id, i) =>
    h('button', { type: 'button', class: 'photo-thumb', 'aria-label': `Foto ${i + 1} vergrößern`, onclick: () => openViewer(ids, i) },
      photoImg(id, ''))));
}

// Foto-Auswahl für Formulare. Gespeichert wird erst mit dem Formular.
export function photoField({ ids = [], multiple = true, label = 'Fotos' } = {}) {
  let current = [...ids];
  const fresh = new Map(); // id -> { photo, url }
  const removed = new Set();
  let pending = Promise.resolve();
  const grid = h('div', { class: 'photo-grid' });

  const drop = (id) => {
    if (fresh.has(id)) {
      URL.revokeObjectURL(fresh.get(id).url);
      fresh.delete(id);
    } else {
      removed.add(id);
    }
    current = current.filter((x) => x !== id);
  };

  const input = h('input', {
    type: 'file',
    accept: 'image/*',
    multiple,
    class: 'visually-hidden',
    onchange: () => {
      const files = [...input.files];
      input.value = '';
      pending = pending.then(() => addFiles(files));
    },
  });

  const addTile = h('label', {
    class: 'photo-add',
    tabindex: '0',
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
  }, input, icon('camera'), h('span', null, multiple ? 'Foto dazu' : 'Foto wählen'));

  async function addFiles(files) {
    addTile.lastChild.textContent = 'Lädt …';
    for (const file of multiple ? files : files.slice(0, 1)) {
      try {
        const photo = await resizeImage(file);
        if (!multiple) [...current].forEach(drop);
        fresh.set(photo.id, { photo, url: URL.createObjectURL(new Blob([photo.data], { type: photo.type })) });
        current.push(photo.id);
        draw();
      } catch (error) {
        console.error(error);
        toast('Dieses Bild konnte nicht gelesen werden.');
      }
    }
    addTile.lastChild.textContent = multiple ? 'Foto dazu' : 'Foto wählen';
    grid.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function draw() {
    grid.replaceChildren(...current.map((id) =>
      h('div', { class: 'photo-item' },
        fresh.has(id) ? h('img', { src: fresh.get(id).url, alt: 'Neues Foto' }) : photoImg(id),
        h('button', {
          type: 'button',
          class: 'photo-remove',
          'aria-label': 'Foto entfernen',
          onclick: () => { drop(id); draw(); grid.dispatchEvent(new Event('change', { bubbles: true })); },
        }, '✕'))), addTile);
  }
  draw();

  return {
    element: h('div', { class: 'field' }, h('span', { class: 'field-label' }, label), grid),
    ready: () => pending,
    ids: () => [...current],
    changes: () => ({ added: current.filter((id) => fresh.has(id)).map((id) => fresh.get(id).photo), removed: [...removed] }),
    dispose: () => { fresh.forEach(({ url }) => URL.revokeObjectURL(url)); },
  };
}
