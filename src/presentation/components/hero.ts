import type { OrderSession } from '../../application/orderSession';
import { catalog, home } from '../../infrastructure/config';
import { copy } from '../copy.es';
import { $, clear, h, icon } from '../dom';
import { glyphOf } from '../glyphs';

const plural = (n: number) => `${n} ${n === 1 ? 'plato' : 'platos'}`;

export function mountStatus(session: OrderSession): () => void {
  const el = $('#status');
  const render = () => {
    const open = session.isOpen();
    el.classList.toggle('closed', !open);
    clear(el);
    el.append(h('span', { class: 'dot', 'aria-hidden': 'true' }));
    if (open) {
      el.append(copy.openNow);
      if (session.urlTable !== null) el.append(' ', h('span', { class: 'sep' }, '·'), ` Mesa ${session.urlTable}`);
    } else el.append(copy.closedNow);
  };
  render();
  return render;
}

export function mountShortcuts(): void {
  const shortcuts = $('#shortcuts');
  for (const id of home.shortcuts) {
    const cat = catalog.categories.find((c) => c.id === id);
    if (!cat) continue;
    shortcuts.append(h('a', { class: 'sc', href: `#${cat.id}` }, icon(glyphOf(cat.id)), h('b', {}, cat.products.length), h('span', {}, cat.name)));
  }
  const feat = catalog.categories.find((c) => c.id === home.featured);
  if (feat) {
    $('#feat').append(
      h('a', { class: 'feat', href: `#${feat.id}` },
        h('span', { class: 'art', 'aria-hidden': 'true' }, icon(glyphOf(feat.id))),
        h('span', { class: 'tx' }, h('small', {}, copy.grill), h('strong', {}, feat.name), h('span', {}, `${feat.products.length} platos de la casa`)),
        h('span', { class: 'glass round', 'aria-hidden': 'true' }, icon('arrow')),
      ),
    );
  }
  $('#menu-count').textContent = plural(catalog.categories.reduce((n, c) => n + c.products.length, 0));
}
export { plural };
