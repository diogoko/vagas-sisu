import { chromium } from 'playwright';
const b = await chromium.launch();
const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const q = await m.newPage();
await q.goto('https://diogoko.github.io/vagas-sisu/'); await q.waitForTimeout(3000);
await q.locator('.lg\\:hidden button', { hasText: /Filtro/i }).first().click(); await q.waitForTimeout(600);
await q.locator('label', { hasText: /^\s*SP\s*$/ }).locator('input:visible').first().check();
await q.locator('label', { hasText: /^\s*Noturno\s*$/ }).locator('input:visible').first().check();
// scroll sheet to bottom
await q.evaluate(() => { document.querySelectorAll('*').forEach(e => { const s = getComputedStyle(e); if ((s.overflowY==='auto'||s.overflowY==='scroll') && e.scrollHeight > e.clientHeight) e.scrollTop = e.scrollHeight; }); });
await q.waitForTimeout(400); await q.screenshot({ path: 'screenshots/m-sheet-bottom.png' });
await q.mouse.click(195, 60); await q.waitForTimeout(600); // tap overlay
console.log('após tocar overlay, sheet aberto?', await q.getByText('Estados (UFs)').filter({ visible: true }).count());
await q.screenshot({ path: 'screenshots/m-closed.png' });
console.log('botão filtros:', await q.locator('.lg\\:hidden button', { hasText: /Filtro/i }).first().innerText());
await m.close();
// save toggle
const c = await b.newContext({ viewport: { width: 1440, height: 900 } }); const p = await c.newPage();
await p.goto('https://diogoko.github.io/vagas-sisu/'); await p.waitForTimeout(2500);
const ls = () => p.evaluate(() => ({ ...localStorage }));
const sw = p.locator('aside').getByRole('switch').first();
console.log('switch existe?', await sw.count(), 'aria-checked inicial', await sw.getAttribute('aria-checked'));
await sw.click(); await p.waitForTimeout(200); console.log('após desligar:', await sw.getAttribute('aria-checked'), await ls());
await p.reload(); await p.waitForTimeout(2500); console.log('após reload:', await sw.getAttribute('aria-checked'), await ls());
await p.locator('aside input[inputmode=decimal]').first().fill('555'); await p.waitForTimeout(300); console.log('após digitar nota:', await ls());
await b.close();
