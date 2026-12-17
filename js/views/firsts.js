// Erste Male
import { h, pageHead } from '../ui.js';
import { getMilestones } from '../data.js';
import { milestoneTile, editMilestone } from '../moments.js';

export async function renderFirsts({ profile }) {
  const milestones = await getMilestones();
  const done = milestones.filter((m) => m.date).length;

  return h('div', { class: 'page' },
    pageHead('Erste Male', `${done} von ${milestones.length} mit Pfoten-Stempel`),
    h('div', { class: 'milestone-grid' }, milestones.map((m) => milestoneTile(m, profile))),
    h('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => editMilestone(null, profile) },
      '＋ Eigenes erstes Mal'));
}
