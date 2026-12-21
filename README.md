Publicado em https://diogoko.github.io/vagas-sisu/

## Testes

### Site (`sisu-web/`)

```bash
cd sisu-web
npm test                # unitários (Vitest): src/**/*.test.ts
npm run test:e2e        # ponta a ponta (Playwright), desktop 1440×900 e mobile 390×844
npm run test:e2e:ui     # modo interativo do Playwright
npx playwright install chromium   # na primeira vez
```

- `npm run test:e2e` gera o build e o serve com `vite preview` (porta 4174). O relatório fica em `sisu-web/playwright-report/`; em caso de falha, há captura de tela e trace.
- Os testes ponta a ponta usam um conjunto de dados pequeno e fixo (`e2e/fixtures/dataset.ts`), servido no lugar de `public/data/` por `page.route`. Só `e2e/real-data.spec.ts` usa os dados reais, comparando as contagens da tela com um cálculo próprio (`npm run test:e2e -- --grep @real-data`).
- Testes que só valem para um layout levam a tag `@desktop-only` ou `@mobile-only`, e o outro projeto do Playwright os deixa de fora (`grepInvert`) em vez de mostrá-los como pulados.
- `e2e/fixtures/test.ts` define as fixtures: `app` (o page object em `e2e/support/sisu-app.ts`) e uma verificação automática que reprova o teste se a página registrar erros no console.
- Para testar o site publicado: `E2E_BASE_URL=https://diogoko.github.io/vagas-sisu/ npm run test:e2e`.
- O CI (`.github/workflows/test.yml`) roda lint, typecheck, unitários e ponta a ponta a cada push e pull request.

### Dados e CLI (raiz)

```bash
npm test          # node --test test/*.test.js
```

Esses testes leem as planilhas `portal-sisu-2026-*.xlsx` e os caches JSON, que não estão no repositório, por isso não rodam no CI.
