import { chromium } from 'playwright';
import fs from 'fs';
const R = new URL('../sisu-web/public/data/', import.meta.url).pathname;
const L = JSON.parse(fs.readFileSync(R+'lookups.json'));
const M = JSON.parse(fs.readFileSync(R+'manifest.json'));
let V = []; for (let i=0;i<M.chunkCount;i++) V = V.concat(JSON.parse(fs.readFileSync(`${R}vagas-${i}.json`)));
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' ');
function expected(f={}) {
  return V.filter(v => {
    if (v.nc===0) return false;
    const m=L.municipios[v.l], ins=L.instituicoes[v.i], c=L.cursos[v.c];
    if (f.ufs && !f.ufs.includes(m.u)) return false;
    if (f.mod && !f.mod.includes(v.m)) return false;
    if (f.grau && !f.grau.includes(v.g)) return false;
    if (f.turno && !f.turno.includes(v.t)) return false;
    if (f.q) { const q=norm(f.q); if(!(c._n.includes(q)||ins._n.includes(q)||ins._s.includes(q)||m._m.includes(q))) return false; }
    return true;
  }).length;
}
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();
const errs=[]; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error'||m.type()==='warning') errs.push(m.text()); });
await p.goto('https://diogoko.github.io/vagas-sisu/'); await p.waitForTimeout(4000);
const aside = p.locator('aside');
const count = async () => { await p.waitForTimeout(900); const hdr = p.locator('.lg\\:grid .border-b').filter({hasText: /resultado|Calculando/}).first(); const t = await hdr.innerText(); const m=t.match(/([\d.]+)\s*resultado/); return m?+m[1].replace(/\./g,''):t; };
const check = async (name, f) => { const got = await count(); const exp = expected(f); console.log(`${got===exp?'OK  ':'FAIL'} ${name}: tela=${got} esperado=${exp}`); };
const cb = (label) => aside.locator('label', { hasText: new RegExp(`^\\s*${label}\\s*$`) }).locator('input');

await check('sem filtros', {});
// Scores
const inputs = aside.locator('input[inputmode=decimal]');
const sc = [619, 629, 600, 464, 680]; // L, CH, CN, M, R
for (let i=0;i<5;i++) await inputs.nth(i).fill(String(sc[i]));
await p.waitForTimeout(1000);
console.log('sort after scores:', await p.locator('.lg\\:grid select').inputValue());
await p.screenshot({ path: 'screenshots/d-scores.png' });
await p.locator('.lg\\:grid select').selectOption('chance'); await p.waitForTimeout(800);
await p.screenshot({ path: 'screenshots/d-chance.png' });
// verify first card numbers
const card1 = await p.locator('.lg\\:grid .virtual-list h3').first().innerText(); console.log('primeiro card (chance):', card1);

await cb('SP').check(); await check('UF=SP', {ufs:['SP']});
await cb('MG').check(); await check('UF=SP,MG', {ufs:['SP','MG']});
const locs = await p.locator('.lg\\:grid .virtual-list h3 + p').allInnerTexts(); console.log('locais visíveis:', [...new Set(locs)].join(' | '));
await cb('SP').uncheck(); await cb('MG').uncheck();
await cb('Ampla Concorrencia').check(); await check('Mod=A', {mod:['A']});
await cb('Licenciatura').check(); await check('Mod=A + Licenciatura', {mod:['A'],grau:['L']});
await cb('Noturno').check(); await check('Mod=A + Lic + Noturno', {mod:['A'],grau:['L'],turno:['N']});
const clear = aside.getByRole('button', { name: /Limpar filtros/ }); console.log('botão limpar:', await clear.innerText());
await clear.click(); await check('após limpar', {});
const search = aside.locator('input[type=search]');
for (const q of ['matematica', 'MATEMÁTICA', 'sao carlos', 'ufscar', 'cuiabá', 'direito', '  fisica  ', 'xyzabc']) { await search.fill(q); await check(`busca "${q}"`, {q}); }
await p.screenshot({ path: 'screenshots/d-empty.png' });
await search.fill('');
// UF with no results
await cb('AC').check(); await check('UF=AC', {ufs:['AC']}); await p.screenshot({ path: 'screenshots/d-uf-ac.png' }); await cb('AC').uncheck();
// sort orders
for (const s of ['notaCorte','concorrencia','curso','instituicao','chance']) { await p.locator('.lg\\:grid select').selectOption(s); await p.waitForTimeout(700); const h = await p.locator('.lg\\:grid .virtual-list h3').evaluateAll(e=>e.slice(0,4).map(x=>x.innerText)); const pp = await p.locator('.lg\\:grid .virtual-list h3 + p').evaluateAll(e=>e.slice(0,4).map(x=>x.innerText)); console.log('sort',s,h.map((x,i)=>x+' @'+pp[i]).join(' ; ')); }
// overlap check in virtual list
await search.fill('');
const boxes = await p.locator('.lg\\:grid .virtual-list > div > div').evaluateAll(es => es.map(e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }).sort((a, b) => a.top - b.top));
// Each slot must end at or before the next one starts (overlap > 1px means cards overlap)
const overlaps = boxes.slice(1).map((b, i) => boxes[i].bottom - b.top);
console.log('slots visíveis:', boxes.length, 'slots sobrepostos:', overlaps.filter(o => o > 1).length, overlaps.slice(0,6).map(Math.round));
console.log('errors:', errs);
await b.close();
