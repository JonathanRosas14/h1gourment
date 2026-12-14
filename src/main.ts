import './presentation/styles/tokens.css';
import './presentation/styles/components.css';
import { createOrderSession } from './application/orderSession';
import { business, catalog, schedule } from './infrastructure/config';
import { systemNow } from './infrastructure/clock';
import { readUrlParams } from './infrastructure/urlParams';
import { createOrderPanel } from './presentation/components/orderPanel';
import { createProductSheet } from './presentation/components/productSheet';
import { mountFloatingBar } from './presentation/components/floatingBar';
import { mountShortcuts, mountStatus } from './presentation/components/hero';
import { mountBand, mountMenu } from './presentation/components/menu';
import { $ } from './presentation/dom';

const params = readUrlParams(location.search);
const session = createOrderSession({ catalog, business, schedule, now: systemNow, forceClosed: params.forceClosed, initialTable: params.mesa });

const live = $('#live');
const announce = (m: string) => {
  live.textContent = '';
  requestAnimationFrame(() => (live.textContent = m));
};

const sheet = createProductSheet(session, announce);
const panel = createOrderPanel(session, {
  announce,
  editLine: (productId, key, trigger) => sheet.open({ productId, trigger, lineKey: key, fallbackFocus: () => $('#op-t') }),
});

const renderStatus = mountStatus(session);
mountShortcuts();
const menu = mountMenu(session, (productId, trigger) => sheet.open({ productId, trigger }));
const band = mountBand(session, (trigger) => panel.open(trigger));
const renderBar = mountFloatingBar(session, (trigger) => panel.open(trigger));
const renderAll = () => {
  menu.sync();
  band.sync();
  renderStatus();
  renderBar();
};
session.subscribe(renderAll);
renderAll();
// El horario puede cambiar con la página abierta.
setInterval(() => session.refresh(), 60_000);
$('#footer-year').textContent = String(new Date().getFullYear());
