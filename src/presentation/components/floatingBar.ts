import type { OrderSession } from '../../application/orderSession';
import { formatCop } from '../../domain/money';
import { copy } from '../copy.es';
import { $, clear, h, icon } from '../dom';

/** Barra flotante "Ver mi pedido · $total"; en cerrado muestra el aviso. */
export function mountFloatingBar(session: OrderSession, onOpen: (trigger: HTMLElement) => void): () => void {
  const wrap = $('#bar-wrap');
  return () => {
    clear(wrap);
    if (!session.isOpen()) {
      wrap.hidden = false;
      wrap.append(h('p', { class: 'bar off', role: 'status' }, icon('clock'), h('span', {}, copy.closedHint)));
      return;
    }
    const n = session.count();
    wrap.hidden = n === 0;
    if (n === 0) return;
    const btn = h('button', { class: 'bar', type: 'button', 'aria-haspopup': 'dialog' },
      h('span', { class: 'l' }, h('span', { class: 'cnt', 'aria-hidden': 'true' }, n), 'Ver mi pedido'),
      h('span', { class: 'tot num' }, formatCop(session.totals().total)),
    );
    btn.setAttribute('aria-label', `Ver mi pedido, ${n} ${n === 1 ? 'plato' : 'platos'}, total ${formatCop(session.totals().total)}`);
    btn.addEventListener('click', () => onOpen(btn));
    wrap.append(btn);
  };
}
