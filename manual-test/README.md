# Teste manual do site publicado

Scripts Playwright usados para o relatório [`../MANUAL-TEST-REPORT.md`](../MANUAL-TEST-REPORT.md).
Eles testam o site publicado em https://diogoko.github.io/vagas-sisu/ e gravam capturas de tela em `screenshots/`.

| Script | O que testa |
|---|---|
| `t1.mjs` | Carregamento inicial, erros de console e requisições com falha |
| `t2.mjs` | Filtros, busca e ordenação; compara cada contagem da tela com um cálculo independente sobre `../sisu-web/public/data/`; mede a sobreposição dos cards |
| `t3.mjs` | Validação do campo de nota, aviso de notas mínimas, persistência das notas e layout mobile |
| `t4.mjs` | Painel de filtros do mobile e botão "Salvar notas no navegador" |

`t2.mjs` usa os dados locais como referência. No dia do teste eles eram idênticos aos publicados. Se os dados locais forem gerados de novo antes de publicar, as contagens vão divergir.

## Como rodar

O Playwright não é dependência do projeto. Instale sem gravar no `package.json`:

```bash
cd manual-test
npm i --no-save playwright
npx playwright install chromium   # se o navegador ainda não estiver instalado
node t2.mjs
```

Os scripts devem ser executados de dentro de `manual-test/`, porque as capturas são gravadas em `screenshots/` relativo ao diretório atual.
