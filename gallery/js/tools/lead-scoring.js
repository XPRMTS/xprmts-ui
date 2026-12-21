import { h, still, T } from '../../pieces/core.js';
import { key } from '../specimen.js';
import { studio, select, row, code, hint, rail } from '../studio.js';
import { label, tabbed } from '../workshop.js';

export const id = 'lead-scoring',
  name = 'Lead scoring',
  about = 'Rank prospects';
export const use =
  'Choose a priority and set its weight. The remaining weight splits evenly between the other factors. Open a lead to see its scores.';
export const keys = [['Tab', 'Move to Priority weight.'], ['Arrow keys', 'Adjust the selected factor and check the new ranking.'], ['Space or Enter', 'Choose a factor or inspect a lead.']];
const modes = ['Fit', 'Interest', 'Budget'];
export const settings = (t) => [select(t, 'mode', 'Priority', 'fit', modes, 'Choose the starting priority.')];
export const variants = modes.map((text) => [text, { mode: text.toLowerCase() }]);
export const connect = `const demo = document.querySelector('#lead-scoring');
mount(demo, [], demo.dataset);
demo.addEventListener('leadscoringchange', e => {
  console.log(e.detail);
});`;

export function mount(host, pictures, options = {}) {
  const { emit, dispose, number } = studio(host, id, 'leadscoringchange');
  const leads = options.leads ?? [
    { name: 'North Gallery', scores: [91, 34, 89], note: 'Edition inquiry' },
    { name: 'South House', scores: [65, 88, 32], note: 'Requested a sample' },
    { name: 'East Studio', scores: [82, 65, 98], note: 'Quoted for 12 prints' },
  ];
  let priority = Math.max(
    0,
    modes.findIndex((m) => m.toLowerCase() === options.mode),
  );
  const weight = code('');
  const slider = rail('Priority weight', 75, 100, () => rank(true), 34);
  const list = h('div', { class: 'lead-list' });
  const rows = leads.map(({ name, scores, note }, i) => {
    const position = code(''),
      points = label('');
    const factors = h(
      'span',
      { class: 'lead-factors', hidden: true },
      scores.map((v, k) => h('span', {}, hint(modes[k]), code(v))),
    );
    const button = key(
      null,
      [position, h('span', { class: 'st-stack' }, h('strong', {}, name), hint(note)), points, factors],
      () => {
        factors.hidden = !factors.hidden;
        button.setAttribute('aria-expanded', String(!factors.hidden));
      },
      'lead',
    );
    button.setAttribute('aria-expanded', 'false');
    return { position, button, points, scores, i };
  });
  function rank(send) {
    const w = +slider.value;
    weight.textContent = w + '%';
    slider.style.setProperty('--share', (100 * (w - 34)) / 66 + '%');
    slider.setAttribute('aria-valuetext', w + '% ' + modes[priority]);
    const weights = modes.map((_, i) => (i === priority ? w : (100 - w) / 2));
    const ranking = rows
      .map((entry) => ({
        ...entry,
        y: entry.button.getBoundingClientRect().top,
        score: Math.round(entry.scores.reduce((s, v, i) => s + v * weights[i], 0) / 100),
      }))
      .sort((a, b) => b.score - a.score);
    ranking.forEach(({ position, button, score, points }, i) => {
      position.textContent = String(i + 1).padStart(2, '0');
      number(points, score + ' pts');
      if (list.children[i] !== button) list.insertBefore(button, list.children[i] || null);
    });
    if (send) {
      if (!still.matches)
        for (const { button, y } of ranking) {
          if (!button.getAnimations().length && button.getBoundingClientRect().top === y) continue;
          button
            .getAnimations()
            .filter((a) => a.id === 'rank')
            .forEach((a) => a.cancel());
          const dy = y - button.getBoundingClientRect().top;
          button.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], {
            duration: T(280),
            easing: 'ease-out',
            id: 'rank',
          });
        }
      emit({
        selection: modes[priority],
        index: priority,
        weights,
        ranking: ranking.map(({ i, score }) => ({ index: i, score })),
      });
    }
  }
  const tabs = tabbed('Priority', modes, priority, (i) => {
    priority = i;
    rank(true);
  });
  host.replaceChildren(row(label('Lead priority'), weight), tabs, slider, list);
  rank(false);
  return { destroy: dispose };
}
