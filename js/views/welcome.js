// Erster Start: Weihnachtsgruß, dann Profil einrichten.
import * as db from '../db.js';
import { h, icon, toast } from '../ui.js';
import { getProfile } from '../data.js';
import { profileFields } from './gizmo.js';
import { pickAndRestore } from '../backup.js';

export function fallingPaws() {
  return h('div', { class: 'snow', 'aria-hidden': 'true' }, Array.from({ length: 12 }, (_, i) => {
    const size = 14 + ((i * 7) % 16);
    const paw = icon('paw');
    return h('span', {
      style: `left:${(i * 83) % 100}%;width:${size}px;height:${size}px;animation-duration:${9 + (i % 5) * 2}s;animation-delay:-${(i * 1.7) % 11}s`,
    }, paw);
  }));
}

export const greeting = () => [
  h('h1', null, 'Frohe Weihnachten, Larissa! 🎄'),
  h('p', { style: 'font-size:1.25rem;font-weight:700' }, 'Von Marc'),
  h('figure', { class: 'polaroid tilt-l' },
    h('img', { src: 'img/welcome.jpg', alt: 'Gizmo sitzt auf dem Kratzbaum und miaut' }),
    h('figcaption', null, 'Miau!')),
];

export function renderWelcome(root, { onDone }) {
  async function setup() {
    const fields = profileFields(await getProfile());
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Los geht’s 🐾');
    const form = h('form', { class: 'form', novalidate: true }, fields.nodes, submit);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        await fields.save();
        await db.setMeta('welcomeDone', true);
        fields.dispose();
        onDone();
      } catch (error) {
        console.error(error);
        toast('Speichern hat nicht geklappt. Bitte noch einmal versuchen.');
        submit.disabled = false;
      }
    });
    root.replaceChildren(h('div', { class: 'page' },
      h('header', null,
        h('h1', null, 'Wer ist das denn?'),
        h('p', { class: 'muted' }, 'Alles lässt sich später noch ändern.')),
      form,
      h('button', { type: 'button', class: 'btn btn-text', onclick: () => pickAndRestore() }, 'Ich habe schon ein Backup')));
    window.scrollTo(0, 0);
  }

  root.replaceChildren(h('div', { class: 'welcome' },
    fallingPaws(),
    greeting(),
    h('p', null, 'Ein Erinnerungsbuch für alle ersten Male mit Gizmo.'),
    h('button', { type: 'button', class: 'btn btn-primary', style: 'min-width:220px', onclick: setup }, 'Auspacken 🎁')));
}
