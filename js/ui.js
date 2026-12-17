// Bausteine für die Oberfläche. Texte werden immer als Textknoten eingesetzt, nie als HTML.

function addChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
}

export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  let value;
  for (const [key, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), v);
    else if (key === 'value') value = v;
    else el.setAttribute(key, v === true ? '' : v);
  }
  addChildren(el, children);
  if (value !== undefined) el.value = value;
  return el;
}

export function s(tag, attrs, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, v] of Object.entries(attrs || {})) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2), v);
    else el.setAttribute(key, v);
  }
  addChildren(el, children);
  return el;
}

// ===== Zeichnungen (nur feste Zeichenketten, keine Nutzerdaten) =====
const stroke = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
const ICONS = {
  paw: '<svg viewBox="0 0 64 64" fill="currentColor"><ellipse cx="11" cy="28" rx="7" ry="9" transform="rotate(-20 11 28)"/><ellipse cx="24" cy="13" rx="7" ry="9.5" transform="rotate(-6 24 13)"/><ellipse cx="40" cy="13" rx="7" ry="9.5" transform="rotate(6 40 13)"/><ellipse cx="53" cy="28" rx="7" ry="9" transform="rotate(20 53 28)"/><path d="M32 29c10 0 19 13 19 21 0 6-5 9-10 8-3-.6-6-2-9-2s-6 1.400-9 2c-5 1-10-2-10-8 0-8 9-21 19-21z"/></svg>',
  home: `<svg viewBox="0 0 24 24" ${stroke}><path d="M3 11l9-7 9 7"/><path d="M5.500 9.500V20h13V9.500"/><path d="M10 20v-5h4v5"/></svg>`,
  book: `<svg viewBox="0 0 24 24" ${stroke}><path d="M12 6c-2-1.500-5-2-8-1.500v14c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500v-14c-3-.5-6 0-8 1.500z"/><path d="M12 6v14"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" ${stroke}><path d="M4 4v16h16"/><path d="M7 15l4-5 3 3 5-6"/></svg>`,
  cat: `<svg viewBox="0 0 24 24" ${stroke}><path d="M5 11V4l4.500 3.200a9 9 0 0 1 5 0L19 4v7c.6 1 1 2 1 3 0 3.500-3.600 6-8 6s-8-2.500-8-6c0-1 .4-2 1-3z"/><path d="M9 13v.5M15 13v.5M11 16l1 .8 1-.8"/></svg>`,
  camera: `<svg viewBox="0 0 24 24" ${stroke}><path d="M4 8h3l2-2.500h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.500"/></svg>`,
  share: `<svg viewBox="0 0 24 24" width="20" height="20" ${stroke}><path d="M12 15V4M8 7.500L12 3.500l4 4"/><path d="M7 11H5v9h14v-9h-2"/></svg>`,
};

// Ohne Klasse kommt die reine Zeichnung zurück, mit Klasse in einer Hülle.
export function icon(name, className) {
  const span = h('span', { class: className, 'aria-hidden': 'true' });
  span.innerHTML = ICONS[name];
  if (className) return span;
  const svg = span.firstElementChild;
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

const CARTON = '<svg viewBox="0 0 200 150" aria-hidden="true"><ellipse cx="100" cy="138" rx="84" ry="8" fill="#000" opacity=".08"/><path d="M45 58L22 34l48-8 30 24z" fill="#dcbb93"/><path d="M155 58l23-24-48-8-30 24z" fill="#dcbb93"/><path d="M45 58l55-12 55 12-55 14z" fill="#8e6c4c"/><path d="M45 58l55 14v66l-55-18z" fill="#c9a27a"/><path d="M155 58l-55 14v66l55-18z" fill="#b48d66"/><path d="M45 58L18 80l52 16 30-24z" fill="#d8b58c"/><path d="M155 58l27 22-52 16-30-24z" fill="#cfa97f"/><path d="M122 101l20-6v9l-20 6z" fill="#fff7ee" opacity=".7"/></svg>';

export function emptyState(text, ...extra) {
  const art = h('div', null);
  art.innerHTML = CARTON;
  return h('div', { class: 'empty' }, art.firstElementChild, h('p', null, text), extra);
}

export function pageHead(title, subtitle) {
  return h('header', { class: 'page-head' },
    h('div', null, h('h1', null, title), subtitle ? h('p', { class: 'muted' }, subtitle) : null),
    icon('paw', 'paw-deco'));
}

export const field = (label, control, hint) =>
  h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), control,
    hint ? h('span', { class: 'field-hint' }, hint) : null);

// Auswahl aus mehreren Knöpfen (Stimmung, Art, ...). getValue() liefert die Wahl.
export function choice({ label, options, value = '', allowNone = false, className = 'chips', onChange }) {
  let current = value;
  const buttons = options.map((option) =>
    h('button', {
      type: 'button',
      class: className === 'chips' ? 'chip-btn' : null,
      'aria-label': option.title,
      title: option.title,
      onclick: () => {
        current = allowNone && current === option.value ? '' : option.value;
        sync();
        group.dispatchEvent(new Event('change', { bubbles: true }));
        onChange?.(current);
      },
    }, option.label));
  const sync = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i].value === current)));
  const group = h('div', { class: className, role: 'group', 'aria-label': label }, buttons);
  sync();
  return { element: group, getValue: () => current };
}

// ===== Hinweise und Dialoge =====
export function toast(message, { action, onAction, sticky = false } = {}) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const el = h('div', { class: 'toast', role: 'status' }, message,
    action ? h('button', { type: 'button', onclick: () => { el.remove(); onAction(); } }, action) : null);
  // In einem offenen Dialog anzeigen, sonst läge der Hinweis dahinter.
  const dialogs = document.querySelectorAll('dialog[open]');
  (dialogs[dialogs.length - 1] || document.body).append(el);
  if (!sticky) setTimeout(() => el.remove(), 3500);
}

export function confirmDialog(message, { ok = 'OK', cancel = 'Abbrechen', danger = false } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const dialog = h('dialog', { class: 'confirm' });
    dialog.append(h('div', { class: 'stack' },
      h('p', null, message),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn btn-secondary', onclick: () => dialog.close() }, cancel),
        h('button', {
          type: 'button',
          class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`,
          onclick: () => { result = true; dialog.close(); },
        }, ok))));
    dialog.addEventListener('close', () => { dialog.remove(); resolve(result); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

// Blatt, das von unten hereinfährt. `isDirty` verhindert, dass Eingaben aus Versehen verloren gehen.
export function openSheet({ title, content, isDirty, onClose }) {
  const dialog = h('dialog', { class: 'sheet' });
  const close = () => dialog.close();
  const requestClose = async () => {
    if (isDirty?.() && !(await confirmDialog('Änderungen verwerfen?', { ok: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true }))) return;
    close();
  };
  const body = h('div', { class: 'sheet-body' });
  dialog.append(
    h('header', { class: 'sheet-head' },
      h('h2', null, title),
      h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Schließen', onclick: requestClose }, '✕')),
    body);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); requestClose(); });
  dialog.addEventListener('close', () => { dialog.remove(); onClose?.(); });
  addChildren(body, [typeof content === 'function' ? content(close) : content]);
  document.body.append(dialog);
  dialog.showModal();
  return { close, body };
}

// Formular in einem Blatt. onSubmit liefert false, wenn das Blatt offen bleiben soll.
export function openForm({ title, fields, submitLabel = 'Speichern', onSubmit, onDelete, deleteLabel = 'Löschen', onClose }) {
  let dirty = false;
  let busy = false;
  const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, submitLabel);
  return openSheet({
    title,
    isDirty: () => dirty,
    onClose,
    content: (close) => {
      const form = h('form', { class: 'form', novalidate: true }, fields, submit,
        onDelete ? h('button', {
          type: 'button',
          class: 'btn btn-danger btn-block',
          onclick: async () => { if (await onDelete()) close(); },
        }, deleteLabel) : null);
      form.addEventListener('input', () => { dirty = true; });
      form.addEventListener('change', () => { dirty = true; });
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (busy) return;
        busy = true;
        submit.disabled = true;
        try {
          if ((await onSubmit()) !== false) close();
        } catch (error) {
          console.error(error);
          toast(error?.name === 'QuotaExceededError'
            ? 'Der Speicher ist voll. Bitte etwas Platz auf dem iPhone schaffen.'
            : 'Speichern hat nicht geklappt. Bitte noch einmal versuchen.');
        } finally {
          busy = false;
          submit.disabled = false;
        }
      });
      return form;
    },
  });
}
