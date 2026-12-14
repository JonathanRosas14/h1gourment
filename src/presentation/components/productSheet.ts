import type { OrderSession } from '../../application/orderSession';
import { NOTE_MAX, QTY_MAX, unitPrice, type Selection } from '../../domain/cart';
import { formatCop } from '../../domain/money';
import { catalog } from '../../infrastructure/config';
import { copy } from '../copy.es';
import { $, h, icon, lockScroll, reducedMotion, unlockScroll } from '../dom';
import { glyphOf } from '../glyphs';

type OpenOpts = { productId: string; trigger: HTMLElement | null; lineKey?: string; fallbackFocus?: () => HTMLElement | null };

/** Hoja de producto: único lugar donde se agrega, personaliza, actualiza y quita. */
export function createProductSheet(session: OrderSession, announce: (msg: string) => void) {
  const dialog = $('#psheet') as HTMLDialogElement;
  let returnTo: HTMLElement | null = null;
  let fallback: (() => HTMLElement | null) | undefined;

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close(); // clic en el fondo
  });
  dialog.addEventListener('close', () => {
    unlockScroll();
    dialog.style.transform = '';
    dialog.replaceChildren();
    const t = returnTo && returnTo.isConnected ? returnTo : fallback?.() ?? null;
    t?.focus();
    returnTo = null;
  });

  function open(o: OpenOpts) {
    const product = catalog.productById.get(o.productId);
    const cat = catalog.categoryOfProduct.get(o.productId);
    if (!product || !cat) return;
    returnTo = o.trigger;
    fallback = o.fallbackFocus;
    const line = (o.lineKey ? session.state.cart.lines.find((l) => l.key === o.lineKey) : undefined) ?? session.state.cart.lines.find((l) => l.productId === o.productId);
    const editing = line !== undefined;
    let qty = line?.qty ?? 1;
    const chosen = new Set(line?.addOnIds ?? []);
    const open = session.isOpen();

    const title = h('h2', { id: 'ps-t', tabindex: '-1' }, product.name);
    dialog.setAttribute('aria-labelledby', 'ps-t');
    const out = h('output', { 'aria-live': 'polite' }, qty);
    const primary = h('button', { class: 'btn gold', type: 'button', 'aria-disabled': open ? null : 'true' });
    const minus = h('button', { type: 'button', 'aria-label': 'Quitar uno' }, icon('minus'));
    const plus = h('button', { type: 'button', 'aria-label': 'Agregar uno' }, icon('plus'));

    const selection = (): Selection => ({ productId: product.id, addOnIds: [...chosen], note: note.value });
    const total = () => unitPrice(catalog, { ...selection(), addOnIds: [...chosen].filter((id) => (product.addOnIds ?? []).includes(id)) }) * qty;
    const refresh = () => {
      out.textContent = String(qty);
      primary.textContent = `${editing ? 'Actualizar' : 'Agregar'} · ${formatCop(total())}`;
      minus.toggleAttribute('disabled', qty <= 1);
      plus.toggleAttribute('disabled', qty >= QTY_MAX);
    };

    const note = h('textarea', { id: 'ps-n', maxlength: NOTE_MAX, rows: 2, 'aria-describedby': 'ps-h ps-c', placeholder: copy.notePlaceholder });
    note.value = line?.note ?? '';
    const counter = h('span', { class: 'counter', id: 'ps-c', 'aria-hidden': 'true' }, `${note.value.length}/${NOTE_MAX}`);
    note.addEventListener('input', () => (counter.textContent = `${note.value.length}/${NOTE_MAX}`));

    const addOns = (product.addOnIds ?? []).map((id) => catalog.addOnById.get(id)).filter((a) => a !== undefined);
    const addonsEl = addOns.length
      ? h('fieldset', {}, h('legend', {}, 'Adiciones'), h('div', { class: 'ps-ads' },
          ...addOns.map((a) => {
            const input = h('input', { type: 'checkbox', checked: chosen.has(a.id) });
            input.addEventListener('change', () => {
              if (input.checked) chosen.add(a.id);
              else chosen.delete(a.id);
              refresh();
            });
            return h('label', { class: 'addon' }, input, h('span', {}, a.name), h('span', { class: 'price' }, `+ ${formatCop(a.price)}`));
          }),
        ))
      : null;

    minus.addEventListener('click', () => { qty = Math.max(1, qty - 1); refresh(); });
    plus.addEventListener('click', () => { qty = Math.min(QTY_MAX, qty + 1); refresh(); });
    primary.addEventListener('click', () => {
      if (!session.isOpen()) return;
      if (line) session.updateLine(line.key, selection(), qty);
      else session.addProduct(selection(), qty);
      announce(`${product.name}: ${qty} en tu pedido`);
      dialog.close();
    });

    const closeBtn = h('button', { class: 'glass round ps-close', type: 'button', 'aria-label': 'Cerrar' }, icon('close'));
    closeBtn.addEventListener('click', () => dialog.close());
    const grab = h('div', { class: 'grab' });
    const media = h('div', { class: 'ps-media' }, h('div', { class: 'ps-art', 'aria-hidden': 'true' }, icon(glyphOf(cat.id))), closeBtn);

    const remove = line
      ? h('button', { class: 'btn soft danger', type: 'button' }, 'Quitar del pedido')
      : null;
    remove?.addEventListener('click', () => {
      session.removeLine(line!.key);
      announce(`${product.name} quitado del pedido`);
      dialog.close();
    });

    dialog.replaceChildren(
      h('div', { class: 'ps-inner' },
        grab,
        media,
        h('div', { class: 'ps-body' },
          h('p', { class: 'ps-cat' }, cat.name),
          title,
          product.description ? h('p', { class: 'ps-desc' }, product.description) : null,
          h('p', { class: 'ps-price num' }, formatCop(product.price)),
          open ? null : h('div', { class: 'notice', role: 'status' }, icon('clock'), h('span', {}, copy.closedSheet)),
          addonsEl,
          h('div', { class: 'field' }, h('label', { for: 'ps-n' }, 'Nota para este plato (opcional)'), note, h('div', { class: 'ps-hint' }, h('span', { class: 'small', id: 'ps-h' }, copy.notesHint), counter)),
          remove,
        ),
        h('footer', { class: 'ps-foot' }, h('div', { class: 'stepper', role: 'group', 'aria-label': 'Cantidad' }, minus, out, plus), primary),
      ),
    );
    refresh();
    lockScroll();
    dialog.showModal();
    title.focus();

    // Arrastre hacia abajo (>90 px) sobre el asa o la imagen cierra la hoja.
    for (const handle of [grab, media]) {
      let startY = 0;
      let dy = 0;
      let dragging = false;
      handle.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).closest('button')) return;
        dragging = true;
        startY = e.clientY;
        dy = 0;
        handle.setPointerCapture(e.pointerId);
      });
      handle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        dy = Math.max(0, e.clientY - startY);
        dialog.style.transition = 'none';
        dialog.style.transform = `translateY(${dy}px)`;
      });
      const end = () => {
        if (!dragging) return;
        dragging = false;
        dialog.style.transition = reducedMotion() ? 'none' : 'transform .25s var(--ease)';
        if (dy > 90) dialog.close();
        else dialog.style.transform = '';
      };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    }
  }

  return { open, dialog };
}
