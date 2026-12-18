import { chromium } from 'playwright';
const b = await chromium.launch();
// --- desktop: validation, minimums, persistence
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
await p.goto('https://diogoko.github.io/vagas-sisu/'); await p.waitForTimeout(3000);
const aside = p.locator('aside'); const inputs = aside.locator('input[inputmode=decimal]');
const tryVal = async (v) => { await inputs.nth(0).fill(''); await inputs.nth(0).pressSequentially(v); await p.waitForTimeout(200); const val = await inputs.nth(0).inputValue(); const err = await aside.getByText('Valor deve estar entre').count(); return `digitado "${v}" -> campo "${val}", erro=${err>0}`; };
for (const v of ['1200', 'abc', '-5', '650,5', '650.5', '1000', '0', '..', '1e3']) console.log(await tryVal(v));
await inputs.nth(0).fill('1200'); await p.waitForTimeout(100);
for (let i=1;i<5;i++) await inputs.nth(i).fill('600');
await p.waitForTimeout(800);
console.log('com 1200 inválido em Linguagens -> header:', await p.locator('.lg\\:grid .border-b').filter({hasText:/resultado/}).first().innerText().catch(()=> '?'), '| completo?', await aside.getByText('(Completo)').count());
await inputs.nth(0).click(); await inputs.nth(1).click(); await p.waitForTimeout(200); console.log('após blur, campo Linguagens =', await inputs.nth(0).inputValue());
await p.screenshot({ path: 'screenshots/d-invalid.png' });
// minimums: low redacao
const sc = [700, 700, 700, 700, 100];
for (let i=0;i<5;i++) await inputs.nth(i).fill(String(sc[i]));
await p.waitForTimeout(1000);
await p.locator('.lg\\:grid select').selectOption('chance'); await p.waitForTimeout(800);
const warn = await p.locator('.lg\\:grid .virtual-list').getByText(/requisitos/).count();
console.log('cards visíveis com aviso de mínimos:', warn);
await p.screenshot({ path: 'screenshots/d-minimos.png' });
// persistence
await p.reload(); await p.waitForTimeout(3000);
console.log('após reload notas =', await Promise.all([0,1,2,3,4].map(i => inputs.nth(i).inputValue())));
// toggle save off & reload
await aside.locator('button[role=switch], button').filter({ has: p.locator('span') }).last().count();
const sw = aside.getByText('Salvar notas no navegador').locator('xpath=..').locator('button, input').first();
await sw.click(); await p.waitForTimeout(300);
await p.reload(); await p.waitForTimeout(3000);
console.log('após desligar salvar + reload =', await Promise.all([0,1,2,3,4].map(i => inputs.nth(i).inputValue())), 'switch aria-checked=', await sw.getAttribute('aria-checked'));
// labels associated?
console.log('inputs de nota com label associado:', await aside.getByLabel('Linguagens').count());
await ctx.close();

// --- mobile
const m = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
const q = await m.newPage();
await q.goto('https://diogoko.github.io/vagas-sisu/'); await q.waitForTimeout(3000);
await q.screenshot({ path: 'screenshots/m-initial.png' });
const mInputs = q.locator('.lg\\:hidden input[inputmode=decimal]');
const msc = [619, 629, 600, 464, 680]; for (let i=0;i<5;i++) await mInputs.nth(i).fill(String(msc[i]));
await q.waitForTimeout(1200);
await q.screenshot({ path: 'screenshots/m-scores.png' });
const sw2 = await q.evaluate(() => document.documentElement.scrollWidth); console.log('mobile scrollWidth', sw2, '(viewport 390)');
await q.locator('.lg\\:hidden button', { hasText: /Filtro/i }).first().click(); await q.waitForTimeout(600);
await q.screenshot({ path: 'screenshots/m-sheet.png' });
await q.getByRole('dialog').locator('label', { hasText: /^\s*SP\s*$/ }).locator('input').check().catch(async e => { console.log('sem dialog role; tentando genérico'); await q.locator('label', { hasText: /^\s*SP\s*$/ }).locator('input:visible').first().check(); });
await q.waitForTimeout(400);
await q.screenshot({ path: 'screenshots/m-sheet-sp.png' });
await q.keyboard.press('Escape'); await q.waitForTimeout(600);
await q.screenshot({ path: 'screenshots/m-after.png', fullPage: false });
console.log('mobile header:', await q.locator('.lg\\:hidden .border-b').filter({hasText:/resultado/}).first().innerText());
await b.close();
