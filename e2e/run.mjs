// Prueba de navegador (Playwright/Chromium) contra `vite preview`. Uso: npm run build && npx vite preview --port 4173 & npm run e2e
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';

const BASE = process.env.E2E_URL ?? 'http://localhost:4173';
const OUT = new URL('../.proyecto/evidence/demo/capturas/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const OPEN_TIME = new Date('2026-12-14T20:00:00Z'); // 15:00 en Bogotá (abierto)

let fails = 0;
const ok = (cond, msg, extra = '') => {
  if (!cond) fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${msg}${!cond && extra ? '  -> ' + extra : ''}`);
};

let browser;
try {
  browser = await chromium.launch();
} catch {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? `${homedir()}/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` });
}
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: false, permissions: ['clipboard-read', 'clipboard-write'], locale: 'es-CO' });
const consoleErrors = [];
const external = [];
const waRequests = [];
await context.route('https://wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa.me interceptado</title>' }));
context.on('request', (req) => {
  const u = req.url();
  if (u.startsWith('https://wa.me/')) { waRequests.push(u); if (process.env.DBG) console.log('DBG wa', Date.now() % 100000, u.slice(0, 80), req.resourceType()); }
  else if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:') && !u.startsWith('about:')) external.push(u);
});
const track = (page) => {
  page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()));
  page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
  page.on('requestfailed', (r) => !r.url().startsWith('https://wa.me/') && consoleErrors.push('requestfailed: ' + r.url()));
};
const newPage = async (url, { fixed = true } = {}) => {
  const page = await context.newPage();
  track(page);
  if (fixed) await page.clock.setFixedTime(OPEN_TIME);
  await page.goto(url);
  await page.waitForSelector('.pcard');
  return page;
};
const shot = (page, name, opts = {}) => page.screenshot({ path: `${OUT}${name}.png`, ...opts });
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth);

// ---------- 1. portada y menú ----------
let page = await newPage(`${BASE}/?mesa=4`);
await page.waitForTimeout(2300); // entrada animada
ok((await page.locator('#status').innerText()).replace(/\s+/g, ' ') === 'Abierto · Mesa 4', 'píldora "Abierto · Mesa 4"');
ok((await page.locator('.pcard').count()) === 90, '90 tarjetas');
ok((await page.locator('.chip').count()) === 14, '14 chips de categoría');
ok((await page.locator('.sc').count()) === 3, '3 atajos de categoría');
const counts = await page.locator('.sc b').allInnerTexts();
ok(counts.join() === '10,8,6', 'conteos reales de atajos (10,8,6)', counts.join());
ok((await page.locator('.feat strong').innerText()) === 'Asados', 'tarjeta destacada Asados');
ok((await page.locator('#menu-count').innerText()) === '90 platos', '"90 platos"');
await shot(page, '01-portada');

for (const w of [360, 390]) {
  await page.setViewportSize({ width: w, height: 844 });
  ok(await noHScroll(page), `sin desborde horizontal a ${w} px (portada/menú)`);
}
await page.setViewportSize({ width: 390, height: 844 });

// chip activo sincronizado con el scroll + clic en chip
await page.locator('.chip[data-cat=asados]').click();
await page.waitForFunction(() => Math.abs(document.getElementById('asados').getBoundingClientRect().top - 72) < 2, null, { timeout: 8000 });
await page.waitForTimeout(300);
ok((await page.locator('.chip[aria-pressed=true]').innerText()) === 'Asados', 'clic en chip lleva a la sección y lo deja activo');
await page.evaluate(() => document.getElementById('perros').scrollIntoView({ behavior: 'instant' }));
await page.waitForTimeout(500);
ok((await page.locator('.chip[aria-pressed=true]').innerText()) === 'Perros', 'scroll cambia el chip activo (IntersectionObserver)');
await page.evaluate(() => document.getElementById('hamburguesas').scrollIntoView({ behavior: 'instant' }));
await page.waitForTimeout(500);
await shot(page, '02-menu');

// búsqueda
await page.locator('.band > button').first().click();
await page.locator('#q').fill('SANDWICH');
ok((await page.locator('.pcard:visible').count()) === 7, 'búsqueda sin tildes/mayúsculas: "SANDWICH" -> 7 sándwiches', String(await page.locator('.pcard:visible').count()));
await page.locator('#q').fill('zzzz');
ok(await page.locator('#empty').isVisible(), 'estado vacío de búsqueda');
await shot(page, '03-busqueda-vacia');
await page.keyboard.press('Escape');
ok((await page.locator('.pcard:visible').count()) === 90, 'Esc cierra la búsqueda y restaura las 90');

// ---------- 2. hoja de producto ----------
const card = page.locator('.pcard[data-id=p007]');
await card.scrollIntoViewIfNeeded();
await card.click();
const dlg = page.locator('#psheet');
ok(await dlg.evaluate((d) => d.open), 'la hoja se abre (dialog modal)');
ok((await page.evaluate(() => document.activeElement?.id)) === 'ps-t', 'foco inicial en el título de la hoja');
ok((await page.locator('#psheet .addon').count()) === 2, 'hamburguesa: 2 adiciones (Tocineta, Queso extra)');
ok(/\$18\.000/.test(await page.locator('.ps-price').innerText()), 'precio $18.000');
await page.locator('#psheet .addon', { hasText: 'Tocineta' }).click();
await page.locator('#ps-n').fill('sin cebolla');
await page.locator('#psheet [aria-label="Agregar uno"]').click();
ok((await page.locator('#psheet .btn.gold').innerText()).includes('Agregar · $42.000'), 'total en vivo: 2 x (18.000+3.000) = $42.000', await page.locator('#psheet .btn.gold').innerText());
ok(await noHScroll(page), 'sin desborde con la hoja abierta');
await page.waitForTimeout(600);
await shot(page, '04-hoja-producto');
await page.locator('#psheet .btn.gold').click();
ok(!(await dlg.evaluate((d) => d.open)), 'Agregar cierra la hoja');
ok((await page.evaluate(() => document.activeElement?.getAttribute('data-id'))) === 'p007', 'foco devuelto a la tarjeta');
ok((await card.locator('.qty').innerText()) === '2', 'insignia de cantidad 2 en la tarjeta');
ok((await card.innerText()).includes('Hamburguesa sencilla'), 'nombre de tarjeta');
ok(/2 en tu pedido/.test(await card.evaluate((c) => c.textContent)), 'nombre accesible incluye "2 en tu pedido"');

// cierres: Esc, ×, fondo, arrastre
const closers = {
  Esc: async () => page.keyboard.press('Escape'),
  'botón ×': async () => page.locator('#psheet .ps-close').click(),
  fondo: async () => page.mouse.click(195, 60),
  arrastre: async () => {
    await page.waitForTimeout(500); // fin de la animación de apertura
    const b = await page.locator('#psheet .grab').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + 10);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + 60, { steps: 4 });
    await page.mouse.move(b.x + b.width / 2, b.y + 160, { steps: 4 });
    await page.mouse.up();
  },
};
for (const [name, fn] of Object.entries(closers)) {
  const c = page.locator('.pcard[data-id=p008]');
  await c.scrollIntoViewIfNeeded();
  await c.click();
  await fn();
  await page.waitForTimeout(150);
  ok(!(await dlg.evaluate((d) => d.open)), `la hoja se cierra con ${name}`);
  ok((await page.evaluate(() => document.activeElement?.getAttribute('data-id'))) === 'p008', `foco vuelve a la tarjeta tras cerrar con ${name}`);
}

// editar desde la tarjeta: Actualizar / Quitar
await card.click();
ok((await page.locator('#psheet .btn.gold').innerText()).startsWith('Actualizar'), 'con cantidad en pedido el botón es "Actualizar"');
ok(await page.locator('#psheet .danger').isVisible(), '"Quitar del pedido" visible');
await page.keyboard.press('Escape');

// ---------- 3. pedido (mesa) ----------
const bar = page.locator('.bar-wrap .bar');
ok((await bar.innerText()).replace(/\s+/g, ' ').includes('Ver mi pedido') && (await bar.innerText()).includes('$42.000'), 'barra flotante "Ver mi pedido · $42.000"', await bar.innerText());
await bar.click();
const panel = page.locator('#opanel');
ok(await panel.evaluate((d) => d.open), 'panel de pedido abierto');
ok((await page.locator('input[name=tipo]:checked').getAttribute('value')) === 'mesa', 'tipo Mesa preseleccionado por ?mesa=4');
ok((await page.locator('#f-mesa').inputValue()) === '4', 'mesa 4 desde la URL');
ok((await page.locator('.tips .chip[aria-pressed=true]').innerText()) === 'Sin propina', 'propina inicial 0');
ok((await page.locator('#opanel .line .mod').innerText()) === '+ Tocineta · Nota: sin cebolla', 'línea con adición y nota');
ok(await page.locator('#tip-t', { hasText: 'Propina voluntaria' }).isVisible(), 'rótulo "Propina voluntaria"');
await page.locator('.tips .chip', { hasText: '5%' }).click();
ok((await page.locator('.row.total b').innerText()) === '$44.100', 'propina 5 % -> total $44.100', await page.locator('.row.total b').innerText());
ok(await noHScroll(page), 'sin desborde con el panel abierto');
await page.waitForTimeout(600);
await shot(page, '05-pedido-mesa');
const sendWa = async (pg) => {
  const [req] = await Promise.all([context.waitForEvent('request', { predicate: (r) => r.url().startsWith('https://wa.me/'), timeout: 4000 }).catch(() => null), pg.locator('#opanel .panel-foot .btn.wa').click()]);
  return req;
};
await sendWa(page);
ok(waRequests.length === 1, 'se intentó abrir 1 URL de wa.me', String(waRequests.length));
const waUrl = waRequests[0] ?? '';
const msg = decodeURIComponent(waUrl.split('?text=')[1] ?? '');
const expected = ['*Pedido H1 Gourmet*', 'Tipo: Mesa 4', '--', '2 x Hamburguesa sencilla - $42.000', '   + Tocineta ($3.000)', '   Nota: sin cebolla', '--', 'Subtotal: $42.000', 'Propina voluntaria: $2.100', '*Total: $44.100*'].join('\n');
ok(waUrl.startsWith('https://wa.me/573044661805?text='), 'URL wa.me con el número del negocio');
ok(msg === expected, 'mensaje de mesa exacto', JSON.stringify(msg));
console.log('INFO  wa.me (mesa):', waUrl);

// Nequi
await page.locator('#opanel #nq-t').scrollIntoViewIfNeeded();
await page.locator('.pay button').click();
await page.waitForFunction(() => document.querySelector('.pay button').textContent === 'Número copiado', null, { timeout: 3000 }).catch(() => {});
ok((await page.locator('.pay button').innerText()) === 'Número copiado', 'Nequi: "Número copiado"');
ok((await page.evaluate(() => navigator.clipboard.readText())) === '3000000000', 'Nequi: portapapeles = 3000000000');
await shot(page, '06-nequi');

// cambiar a domicilio
await page.locator('#opanel').evaluate((d) => (d.scrollTop = 0));
await page.locator('label:has(input[value=domicilio])').click();
ok(!(await page.locator('#f-consent').isChecked()), 'casilla de consentimiento NO premarcada');
ok((await page.locator('#opanel').innerText()).includes('H1 Gourmet usará tu nombre, teléfono y dirección solo para gestionar'), 'aviso de privacidad corto visible');
ok((await page.locator('#opanel a[href="/privacidad.html"]').count()) >= 1, 'enlace al aviso de privacidad');
await page.waitForTimeout(500);
waRequests.length = 0;
await page.locator('#opanel .panel-foot .btn.wa').click();
await page.waitForTimeout(400);
ok(waRequests.length === 0, 'domicilio vacío no envía');
ok((await page.locator('.notice[role=alert]').innerText()).includes('Falta completar'), 'resumen de error con role=alert');
ok((await page.evaluate(() => document.activeElement?.id)) === 'f-name', 'foco al primer campo inválido');
await page.locator('#f-phone').fill('300 12');
await page.locator('#f-address').fill('Cra 15 # 45-20, apto 301');
await page.locator('#f-phone').blur();
ok((await page.locator('#f-phone-e').innerText()).includes('10 dígitos'), 'error de celular');
await page.locator('#f-name').fill('Ana Pérez');
await page.locator('#opanel .panel-foot .btn.wa').click();
await page.waitForTimeout(400);
ok(waRequests.length === 0, 'celular inválido y sin consentimiento no envía');
await page.locator('#f-consent').evaluate((e) => e.scrollIntoView({ block: 'center' }));
await shot(page, '07-pedido-domicilio-errores');
await page.locator('#f-phone').fill('300 123 4567');
await page.locator('#f-consent').check();
await page.locator('#opanel').evaluate((d) => (d.scrollTop = 0));
await shot(page, '08-pedido-domicilio');
await sendWa(page);
ok(waRequests.length === 1, 'domicilio válido: se intenta abrir wa.me');
const msg2 = decodeURIComponent((waRequests[0] ?? '').split('?text=')[1] ?? '');
ok(msg2.includes('Tipo: Domicilio\nNombre: Ana Pérez\nTeléfono: 3001234567\nDirección: Cra 15 # 45-20, apto 301\nCosto de domicilio: se confirma por WhatsApp'), 'mensaje de domicilio con datos');
ok(msg2.endsWith('Autorizó tratamiento de datos personales (aviso v1.0-borrador, privacidad.html): sí'), 'línea de autorización al final');
console.log('INFO  wa.me (domicilio):', waRequests[0]);
// vaciar pedido desde el panel
await page.locator('#opanel .line [aria-label^="Quitar uno de"]').click();
await page.locator('#opanel .line [aria-label^="Quitar uno de"]').click();
ok(await page.locator('#opanel .empty').isVisible(), 'carrito vacío: estado vacío del pedido');
await page.keyboard.press('Escape');

// sin almacenamiento
ok((await page.evaluate(() => document.cookie === '' && localStorage.length === 0 && sessionStorage.length === 0)), 'sin cookies ni localStorage/sessionStorage');

// ---------- 4. cerrado ----------
const closed = await newPage(`${BASE}/?mesa=4&demo=cerrado`);
await closed.waitForTimeout(2300);
ok((await closed.locator('#status').innerText()).trim() === 'Cerrado ahora', 'píldora "Cerrado ahora"');
ok(await closed.locator('.bar.off').isVisible(), 'aviso de cerrado en la barra inferior');
await shot(closed, '09-cerrado');
await closed.locator('.pcard[data-id=p007]').click();
ok((await closed.locator('#psheet .btn.gold').getAttribute('aria-disabled')) === 'true', 'cerrado: botón Agregar deshabilitado');
ok(await closed.locator('#psheet .notice').isVisible(), 'cerrado: aviso en la hoja');
await closed.locator('#psheet .btn.gold').click({ force: true });
ok((await closed.locator('.qty:visible').count()) === 0, 'cerrado: no se agrega nada');
await closed.waitForTimeout(600);
await shot(closed, '10-cerrado-hoja');
await closed.keyboard.press('Escape');

// ---------- 5. horario real por reloj (fuera de horario sin forzar) ----------
const night = await context.newPage();
track(night);
await night.clock.setFixedTime(new Date('2026-12-15T05:00:00Z')); // 00:00 Bogotá
await night.goto(`${BASE}/`);
await night.waitForSelector('.pcard');
ok((await night.locator('#status').innerText()).trim() === 'Cerrado ahora', 'a las 00:00 de Bogotá el reloj real marca cerrado');

// ---------- 6. desborde a 360 con panel y hoja, objetivos táctiles ----------
const small = await newPage(`${BASE}/?mesa=4`);
await small.setViewportSize({ width: 360, height: 780 });
await small.locator('.pcard[data-id=p007]').click();
ok(await noHScroll(small), 'sin desborde a 360 con la hoja');
await small.locator('#psheet .btn.gold').click();
await small.locator('.bar-wrap .bar').click();
ok(await noHScroll(small), 'sin desborde a 360 con el panel');
await small.locator('label:has(input[value=domicilio])').click();
ok(await noHScroll(small), 'sin desborde a 360 con el formulario de domicilio');
await small.keyboard.press('Escape');
const sizes = await small.evaluate(() => {
  const m = (sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return [sel, Math.round(r.width), Math.round(r.height)]; }).filter((x) => x[2] > 0);
  return [...m('.pcard'), ...m('.band .round'), ...m('.bar'), ...m('.topbar .glass')];
});
const bad = sizes.filter((s) => s[1] < 44 || s[2] < 44);
ok(bad.length === 0, 'objetivos táctiles principales ≥44 px (tarjetas, banda, barra, topbar)', JSON.stringify(bad.slice(0, 3)));

// ---------- 7. consola / red externa ----------
ok(consoleErrors.length === 0, 'sin errores de consola ni peticiones fallidas', consoleErrors.slice(0, 3).join(' | '));
ok(external.length === 0, 'sin peticiones externas (CDN/fuentes)', external.slice(0, 3).join(' | '));

await browser.close();
console.log(`\nRESUMEN: ${fails === 0 ? 'TODO OK' : fails + ' FALLOS'}`);
process.exit(fails === 0 ? 0 : 1);
