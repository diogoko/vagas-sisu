# Teste manual do site publicado

Capturas de tela do teste de 2026-12-18 no site publicado (https://diogoko.github.io/vagas-sisu/), usadas no relatório [`../MANUAL-TEST-REPORT.md`](../MANUAL-TEST-REPORT.md). Elas mostram o estado do site **antes** das correções (por exemplo, a sobreposição dos cards em `d-chance.png`, `d-minimos.png` e `m-scores.png`).

Os scripts Playwright avulsos usados no teste (`t1.mjs` a `t4.mjs`) e as verificações feitas depois de cada correção viraram a suíte automatizada em [`../sisu-web/e2e/`](../sisu-web/e2e/). Veja a seção "Testes" do [`README.md`](../README.md) da raiz.

Para repetir o teste no site publicado:

```bash
cd sisu-web
E2E_BASE_URL=https://diogoko.github.io/vagas-sisu/ npm run test:e2e
```
