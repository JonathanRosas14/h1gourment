import type { OrderSession } from '../../application/orderSession';
import { searchProducts } from '../../domain/catalog';
import { formatCop } from '../../domain/money';
import { catalog } from '../../infrastructure/config';
import { $, h, icon, reducedMotion } from '../dom';
import { glyphOf } from '../glyphs';
import { plural } from './hero';

export type MenuApi = { cards: Map<string, HTMLButtonElement>; sync: () => void };

/** Rejilla de tarjetas (las 90). Tocar una tarjeta abre la hoja de producto. */
export function mountMenu(session: OrderSession, onOpen: (productId: string, trigger: HTMLElement) => void): MenuApi {
  const root = $('#menu');
  const cards = new Map<string, HTMLButtonElement>();
  for (const cat of catalog.categories) {
    const list = h('ul', { class: 'grid' });
    for (const p of cat.products) {
      const card = h(
        'button',
        { class: 'pcard', type: 'button', 'aria-haspopup': 'dialog', 'data-id': p.id },
        h('span', { class: 'thumb', 'aria-hidden': 'true' }, icon(glyphOf(cat.id)), h('span', { class: 'qty', hidden: true })),
        h('span', { class: 'nm' }, p.name),
        h('span', { class: 'pr num' }, formatCop(p.price)),
        h('span', { class: 'vh' }),
      );
      card.addEventListener('click', () => onOpen(p.id, card));
      cards.set(p.id, card);
      list.append(h('li', {}, card));
    }
    root.append(h('section', { class: 'cat', id: cat.id, 'aria-labelledby': `h-${cat.id}`, 'data-count': cat.products.length }, h('h2', { id: `h-${cat.id}` }, cat.name, ' ', h('small', {}, plural(cat.products.length))), list));
  }
  const sync = () => {
    for (const [id, card] of cards) {
      const n = session.qtyOf(id);
      card.classList.toggle('in-cart', n > 0);
      const qty = card.querySelector<HTMLElement>('.qty')!;
      qty.hidden = n === 0;
      qty.textContent = n > 0 ? String(n) : '';
      card.querySelector<HTMLElement>('.vh')!.textContent = n > 0 ? `, ${n} en tu pedido` : '';
    }
  };
  sync();
  return { cards, sync };
}

/** Banda fija: buscar, chips de categoría (sincronizados con el scroll) y botón de pedido. */
export function mountBand(session: OrderSession, onOpenOrder: (trigger: HTMLElement) => void): { sync: () => void; openSearch: () => void } {
  const band = $('#band');
  const searchBtn = h('button', { class: 'glass round', type: 'button', 'aria-label': 'Buscar en el menú', 'aria-expanded': 'false', 'aria-controls': 'searchbar' }, icon('search'));
  const chips = h('nav', { class: 'chips', 'aria-label': 'Categorías' });
  const chipById = new Map<string, HTMLButtonElement>();
  catalog.categories.forEach((c, i) => {
    const chip = h('button', { class: 'chip', type: 'button', 'aria-pressed': i === 0 ? 'true' : 'false', 'data-cat': c.id }, c.name);
    chip.addEventListener('click', () => {
      setActive(c.id);
      document.getElementById(c.id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
    chipById.set(c.id, chip);
    chips.append(chip);
  });
  const input = h('input', { type: 'search', id: 'q', placeholder: 'Buscar platos', 'aria-label': 'Buscar platos', autocomplete: 'off', enterkeyhint: 'search' });
  const clearBtn = h('button', { class: 'x', type: 'button', 'aria-label': 'Borrar búsqueda', hidden: true }, icon('close'));
  const searchbar = h('div', { class: 'searchbar', id: 'searchbar', hidden: true }, h('div', { class: 'field' }, input, clearBtn));
  const bag = h('button', { class: 'glass round has-badge', type: 'button', 'aria-haspopup': 'dialog' }, icon('bag'), h('span', { class: 'badge', 'aria-hidden': 'true', hidden: true }));
  bag.addEventListener('click', () => onOpenOrder(bag));
  band.append(searchBtn, chips, searchbar, bag);

  let active = catalog.categories[0]?.id ?? '';
  function setActive(id: string) {
    if (id === active && chipById.get(id)?.getAttribute('aria-pressed') === 'true') return;
    active = id;
    for (const [cid, chip] of chipById) chip.setAttribute('aria-pressed', String(cid === id));
    const chip = chipById.get(id);
    if (chip) chips.scrollTo({ left: chip.offsetLeft - (chips.clientWidth - chip.offsetWidth) / 2, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  // Chip activo = última sección cuyo borde superior ya pasó por debajo de la banda.
  const visible = new Set<string>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id));
      const first = catalog.categories.find((c) => visible.has(c.id));
      if (first) setActive(first.id);
    },
    { rootMargin: '-80px 0px -70% 0px' },
  );
  document.querySelectorAll('.cat').forEach((s) => io.observe(s));

  // Búsqueda en vivo
  let searching = false;
  const emptyEl = $('#empty');
  function applyFilter() {
    const q = input.value;
    const ids = searching ? searchProducts(catalog, q) : null;
    let shown = 0;
    document.querySelectorAll<HTMLElement>('.cat').forEach((sec) => {
      let n = 0;
      sec.querySelectorAll<HTMLElement>('.pcard').forEach((card) => {
        const ok = ids === null || ids.has(card.dataset.id ?? '');
        (card.parentElement as HTMLElement).hidden = !ok;
        if (ok) n++;
      });
      sec.hidden = n === 0;
      sec.querySelector('small')!.textContent = plural(n);
      shown += n;
    });
    $('#menu-count').textContent = plural(shown);
    emptyEl.hidden = shown !== 0;
    clearBtn.hidden = input.value === '';
  }
  function setSearching(on: boolean) {
    searching = on;
    searchBtn.setAttribute('aria-expanded', String(on));
    searchBtn.setAttribute('aria-label', on ? 'Cerrar búsqueda' : 'Buscar en el menú');
    searchBtn.replaceChildren(icon(on ? 'back' : 'search'));
    chips.hidden = on;
    searchbar.hidden = !on;
    if (on) input.focus();
    else {
      input.value = '';
    }
    applyFilter();
  }
  searchBtn.addEventListener('click', () => setSearching(!searching));
  input.addEventListener('input', applyFilter);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setSearching(false);
      searchBtn.focus();
    }
  });
  clearBtn.addEventListener('click', () => {
    input.value = '';
    applyFilter();
    input.focus();
  });
  $('#empty-back').addEventListener('click', () => setSearching(false));

  const topSearch = $('#top-search');
  const topBag = $('#top-bag');
  topBag.addEventListener('click', () => onOpenOrder(topBag));
  const openSearch = () => {
    band.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (!searching) setSearching(true);
    else input.focus();
  };
  topSearch.addEventListener('click', openSearch);

  const sync = () => {
    const n = session.count();
    const label = n > 0 ? `Ver pedido, ${n} ${n === 1 ? 'plato' : 'platos'}` : 'Ver pedido';
    for (const b of [bag, topBag]) {
      b.setAttribute('aria-label', label);
      const badge = b.querySelector<HTMLElement>('.badge');
      if (badge) {
        badge.hidden = n === 0;
        badge.textContent = n > 0 ? String(n) : '';
      }
    }
  };
  sync();
  return { sync, openSearch };
}
