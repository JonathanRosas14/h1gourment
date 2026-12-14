import type { FieldError, OrderSession, OrderType } from '../../application/orderSession';
import { validateDelivery } from '../../domain/delivery';
import { lineTotal } from '../../domain/cart';
import { formatCop } from '../../domain/money';
import { parseTable } from '../../domain/table';
import { business, catalog, nequi, privacyUrl } from '../../infrastructure/config';
import { copyText, selectNode } from '../../infrastructure/clipboard';
import { openWhatsApp } from '../../infrastructure/wa';
import { copy } from '../copy.es';
import { $, clear, h, icon, lockScroll, unlockScroll } from '../dom';

type Handlers = { editLine: (productId: string, key: string, trigger: HTMLElement | null) => void; announce: (m: string) => void };

const TYPES: { id: OrderType; label: string; icon: string }[] = [
  { id: 'mesa', label: 'Mesa', icon: 'table' },
  { id: 'llevar', label: 'Para llevar', icon: 'walk' },
  { id: 'domicilio', label: 'Domicilio', icon: 'moto' },
];

export function createOrderPanel(session: OrderSession, handlers: Handlers) {
  const dialog = $('#opanel') as HTMLDialogElement;
  let returnTo: HTMLElement | null = null;
  let errors: Partial<Record<FieldError, string>> = {};

  const linesEl = h('div', { class: 'lines' });
  const typeBlock = h('div', { class: 'type-block' });
  const tipsEl = h('div', { class: 'tips', role: 'group', 'aria-labelledby': 'tip-t' });
  const totalsEl = h('section', { class: 'card', 'aria-label': 'Resumen' });
  const sendBtn = h('button', { class: 'btn wa', type: 'button' }, icon('wa'), copy.sendWa);
  const alertEl = h('div', { class: 'notice', role: 'alert', hidden: true });
  const closedEl = h('div', { class: 'notice', role: 'status', hidden: true }, icon('clock'), h('span', {}, copy.closedHint));
  const infoEl = h('p', { class: 'small', role: 'status', hidden: true });
  const body = h('div', { class: 'page' });
  const title = h('h2', { id: 'op-t', tabindex: '-1' }, copy.yourOrder);
  const back = h('button', { class: 'glass round', type: 'button', 'aria-label': 'Volver al menú' }, icon('back'));
  back.addEventListener('click', () => dialog.close());
  const head = h('div', { class: 'page-head' }, back, title);
  const foot = h('div', { class: 'bar-wrap panel-foot' }, sendBtn, h('p', { class: 'small hint' }, copy.sendHint));
  const emptyEl = h('div', { class: 'empty' }, h('div', { class: 'ring' }, icon('bag')), h('strong', {}, copy.emptyOrder), h('p', { class: 'small' }, copy.emptyOrderHint), h('button', { class: 'btn gold', type: 'button' }, copy.seeMenu));
  emptyEl.querySelector('button')!.addEventListener('click', () => dialog.close());

  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    unlockScroll();
    const t = returnTo && returnTo.isConnected ? returnTo : null;
    t?.focus();
    returnTo = null;
  });

  // ---- líneas ----
  function renderLines() {
    clear(linesEl);
    for (const line of session.state.cart.lines) {
      const product = catalog.productById.get(line.productId)!;
      const mods = [...line.addOnIds.map((id) => `+ ${catalog.addOnById.get(id)?.name ?? id}`), line.note ? `Nota: ${line.note}` : ''].filter(Boolean).join(' · ');
      const out = h('output', { 'aria-live': 'polite' }, line.qty);
      const dec = h('button', { type: 'button', 'aria-label': `Quitar uno de ${product.name}` }, icon('minus'));
      const inc = h('button', { type: 'button', 'aria-label': `Agregar otro ${product.name}` }, icon('plus'));
      dec.addEventListener('click', () => session.setLineQty(line.key, line.qty - 1));
      inc.addEventListener('click', () => session.setLineQty(line.key, line.qty + 1));
      const custom = h('button', { class: 'link', type: 'button', 'aria-label': `Personalizar ${product.name}` }, 'Personalizar');
      custom.addEventListener('click', () => handlers.editLine(line.productId, line.key, custom));
      linesEl.append(
        h('div', { class: 'line' },
          h('h3', {}, product.name),
          h('span', { class: 'price' }, formatCop(lineTotal(catalog, line))),
          mods ? h('span', { class: 'mod' }, mods) : null,
          h('div', { class: 'act' }, custom, h('div', { class: 'stepper sm', role: 'group', 'aria-label': `Cantidad de ${product.name}` }, dec, out, inc)),
        ),
      );
    }
  }

  // ---- propina y totales ----
  function renderTips() {
    clear(tipsEl);
    for (const o of session.tipOptions()) {
      const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(session.state.tipPercent === o.percent) },
        ...(o.percent === 0 ? ['Sin propina'] : [h('span', {}, `${o.percent}%`), h('span', { class: 'tip-amt' }, formatCop(o.amount))]));
      b.addEventListener('click', () => session.setTip(o.percent));
      tipsEl.append(b);
    }
  }
  function renderTotals() {
    const t = session.totals();
    clear(totalsEl);
    totalsEl.append(
      h('div', { class: 'row' }, h('span', {}, 'Subtotal'), h('span', { class: 'num' }, formatCop(t.subtotal))),
      h('div', { class: 'row' }, h('span', {}, copy.tipLabel), h('span', { class: 'num' }, formatCop(t.tip))),
      h('div', { class: 'row total' }, h('span', {}, 'Total'), h('b', { class: 'num' }, formatCop(t.total))),
      h('p', { class: 'small', style: 'margin-top:6px' }, copy.pricesNote),
    );
  }

  // ---- formulario según tipo ----
  function field(id: string, label: string, props: Record<string, string>, value: string, onInput: (v: string) => void, validate: (v: string) => string | undefined, key: FieldError) {
    const input = h('input', { id, value, 'aria-describedby': `${id}-e`, ...props });
    const err = h('p', { class: 'err', id: `${id}-e`, hidden: true });
    const wrap = h('div', { class: 'field' }, h('label', { for: id }, label), input, err);
    const show = (msg: string | undefined) => {
      wrap.classList.toggle('invalid', !!msg);
      input.setAttribute('aria-invalid', String(!!msg));
      err.hidden = !msg;
      clear(err);
      if (msg) err.append(icon('alert'), msg);
    };
    input.addEventListener('input', () => {
      onInput(input.value);
      if (wrap.classList.contains('invalid') && !validate(input.value)) show(undefined);
    });
    input.addEventListener('blur', () => {
      if (input.value !== '' || wrap.classList.contains('invalid')) show(validate(input.value));
    });
    if (errors[key]) show(errors[key]);
    return wrap;
  }

  function renderType() {
    const s = session.state;
    clear(typeBlock);
    if (s.orderType === 'mesa') {
      typeBlock.append(
        field('f-mesa', 'Número de mesa', { inputmode: 'numeric', autocomplete: 'off', maxlength: '2' }, s.table, (v) => session.setTable(v), (v) => (parseTable(v, business.tables) === null ? 'Escribe un número de mesa del 1 al 10.' : undefined), 'table'),
        h('p', { class: 'small' }, copy.privacyChannelNote, ' ', h('a', { href: privacyUrl, target: '_blank', rel: 'noopener' }, copy.privacyLink)),
      );
    } else if (s.orderType === 'llevar') {
      typeBlock.append(h('p', { class: 'small' }, copy.privacyChannelNote, ' ', h('a', { href: privacyUrl, target: '_blank', rel: 'noopener' }, copy.privacyLink)));
    } else {
      const d = s.delivery;
      const fieldErr = (k: 'name' | 'phone' | 'address') => (v: string) => {
        const r = validateDelivery({ name: k === 'name' ? v : 'xx', phone: k === 'phone' ? v : '3000000000', address: k === 'address' ? v : 'xxxxx' });
        return r.ok ? undefined : r.errors[k];
      };
      const consent = h('input', { type: 'checkbox', id: 'f-consent', 'aria-describedby': 'f-consent-e' });
      consent.checked = false; // nunca premarcada
      const consentErr = h('span', { class: 'err', id: 'f-consent-e', hidden: true });
      const consentWrap = h('label', { class: 'check', for: 'f-consent' }, consent, h('span', {}, copy.consentLabel, consentErr));
      const showConsent = (msg: string | undefined) => {
        consentWrap.classList.toggle('invalid', !!msg);
        consent.setAttribute('aria-invalid', String(!!msg));
        consentErr.hidden = !msg;
        clear(consentErr);
        if (msg) consentErr.append(icon('alert'), msg);
      };
      consent.addEventListener('change', () => {
        session.setConsent(consent.checked);
        if (consent.checked) showConsent(undefined);
      });
      if (s.consent) consent.checked = true;
      if (errors.consent) showConsent(errors.consent);
      typeBlock.append(
        field('f-name', 'Nombre', { autocomplete: 'name', maxlength: '60' }, d.name, (v) => session.setDelivery({ name: v }), fieldErr('name'), 'name'),
        field('f-phone', 'Celular', { inputmode: 'tel', autocomplete: 'tel', maxlength: '20' }, d.phone, (v) => session.setDelivery({ phone: v }), fieldErr('phone'), 'phone'),
        field('f-address', 'Dirección', { autocomplete: 'street-address', maxlength: '120' }, d.address, (v) => session.setDelivery({ address: v }), fieldErr('address'), 'address'),
        h('p', { class: 'small' }, copy.deliveryFeeNote),
        h('section', { class: 'card' }, h('p', { class: 'small ink' }, copy.privacyShort, ' ', h('a', { href: privacyUrl, target: '_blank', rel: 'noopener' }, copy.privacyLink))),
        consentWrap,
      );
    }
  }

  const seg = h('fieldset', {}, h('legend', {}, copy.orderType));
  const segRow = h('div', { class: 'seg' });
  for (const t of TYPES) {
    const input = h('input', { type: 'radio', name: 'tipo', value: t.id, checked: session.state.orderType === t.id });
    input.addEventListener('change', () => {
      errors = {};
      alertEl.hidden = true;
      session.setOrderType(t.id);
    });
    segRow.append(h('label', {}, input, h('span', {}, icon(t.icon), t.label)));
  }
  seg.append(segRow);

  const tipCard = h('section', { class: 'card', 'aria-labelledby': 'tip-t' }, h('h3', { id: 'tip-t' }, copy.tipLabel), tipsEl, h('p', { class: 'small' }, copy.tipNote));

  // Nequi
  const nqNumber = h('div', { class: 'no', id: 'nq-no' }, nequi.number);
  const nqLive = h('span', { class: 'vh', role: 'status' });
  const nqBtn = h('button', { type: 'button' }, copy.copyNumber);
  const nqHint = h('p', { class: 'small', style: 'margin-top:10px' }, copy.nequiNote, nequi.isExample ? ` ${copy.nequiExample}` : '');
  nqBtn.addEventListener('click', async () => {
    const ok = await copyText(nequi.number.replace(/\s/g, ''));
    nqLive.textContent = '';
    if (ok) {
      nqBtn.textContent = copy.copied;
      nqLive.textContent = copy.copied;
      setTimeout(() => (nqBtn.textContent = copy.copyNumber), 2500);
    } else {
      selectNode(nqNumber);
      nqLive.textContent = copy.copyManual;
      nqHint.textContent = copy.copyManual;
    }
  });
  const nequiCard = h('section', { class: 'card', 'aria-labelledby': 'nq-t' },
    h('h3', { id: 'nq-t', style: 'margin-bottom:10px' }, copy.nequiTitle),
    h('div', { class: 'pay' }, h('span', { class: 'lbl' }, 'Nequi · Envía a'), nqNumber, h('div', { class: 'ft' }, h('span', {}, 'Muestra el comprobante al recibir'), nqBtn)),
    nqHint, nqLive,
  );

  body.append(alertEl, closedEl, linesEl, seg, typeBlock, tipCard, totalsEl, nequiCard, infoEl);
  dialog.replaceChildren(h('div', { class: 'opanel-inner' }, head, body, emptyEl, foot));

  // ---- estado de envío ----
  function renderState() {
    const empty = session.count() === 0;
    const open = session.isOpen();
    for (const el of [linesEl, seg, typeBlock, tipCard, totalsEl, nequiCard]) el.hidden = empty;
    emptyEl.hidden = !empty;
    foot.hidden = empty;
    closedEl.hidden = open;
    sendBtn.setAttribute('aria-disabled', String(!open || empty));
  }
  function renderAll() {
    renderLines();
    renderTips();
    renderTotals();
    renderState();
  }
  let lastType: OrderType | null = null;
  session.subscribe(() => {
    if (!dialog.open) return;
    renderAll();
    if (lastType !== session.state.orderType) {
      lastType = session.state.orderType;
      renderType();
    }
  });

  const clearAlertIfValid = () => {
    if (!typeBlock.querySelector('[aria-invalid="true"]')) alertEl.hidden = true;
  };
  typeBlock.addEventListener('input', clearAlertIfValid);
  typeBlock.addEventListener('change', clearAlertIfValid);

  function focusFirstInvalid() {
    const bad = typeBlock.querySelector<HTMLElement>('[aria-invalid="true"]');
    bad?.focus();
  }

  sendBtn.addEventListener('click', () => {
    infoEl.hidden = true;
    const r = session.prepareOrder();
    if (!r.ok) {
      if (r.reason === 'closed') {
        renderState();
        closedEl.scrollIntoView({ block: 'center' });
        return;
      }
      if (r.reason === 'invalid') {
        errors = r.errors;
        renderType();
        alertEl.hidden = false;
        alertEl.replaceChildren(icon('alert'), h('span', {}, session.state.orderType === 'domicilio' ? copy.missingData : copy.checkData));
        focusFirstInvalid();
      }
      return;
    }
    errors = {};
    alertEl.hidden = true;
    if (r.plan.kind === 'link') {
      openWhatsApp(r.plan.url);
      handlers.announce('Abriendo WhatsApp con tu pedido');
    } else {
      void copyText(r.plan.text).then(() => {
        infoEl.hidden = false;
        infoEl.textContent = copy.copyOpen;
        openWhatsApp(r.plan.url);
      });
    }
  });

  function open(trigger: HTMLElement | null) {
    returnTo = trigger;
    errors = {};
    alertEl.hidden = true;
    infoEl.hidden = true;
    lastType = session.state.orderType;
    segRow.querySelectorAll<HTMLInputElement>('input').forEach((i) => (i.checked = i.value === session.state.orderType));
    renderAll();
    renderType();
    lockScroll();
    dialog.showModal();
    title.focus();
  }

  return { open, dialog };
}
