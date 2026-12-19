# Relatório de Teste Manual — Vagas SISU (versão publicada)

- **URL testada:** https://diogoko.github.io/vagas-sisu/
- **Data:** 2026-12-18
- **Ferramenta:** Playwright (Chromium headless)
- **Viewports:** desktop 1440×900 e mobile 390×844 (touch, DPR 2)
- **Escopo:** carregamento, entrada de notas, filtros, busca, ordenação, persistência, layout desktop e mobile

## Resumo

Os filtros, a busca e a ordenação estão corretos: todas as contagens batem com um cálculo independente feito sobre os JSON publicados. Não houve erros de JavaScript no console nem requisições com falha, e os dados carregaram em menos de 1 s.

Mas há **dois defeitos graves nos dados**: o site mostra só **1.477 de 62.567 vagas** (cerca de 2%), e todas vêm de 9 instituições. Também há **problemas de layout**: os cards se sobrepõem na lista. O restante são problemas de comportamento, de texto e de acessibilidade.

Os dados publicados (`/data/*.json`) eram idênticos aos de `sisu-web/public/data/` na data do teste.

## Status das correções

| Item | Status |
|---|---|
| 1. Falha na junção dos dados | **Corrigido** no repositório (falta publicar) |
| 2. Último arquivo de dados não carregado | **Corrigido** no repositório (falta publicar) |
| 3. Cards se sobrepõem na lista | **Corrigido** no repositório (falta publicar) |
| 4. "Salvar notas no navegador" não lembra quando é desligado | **Corrigido** no repositório (falta publicar) |
| 5. Problemas no campo de nota | **Corrigido** no repositório (falta publicar) |
| 6. Informações enganosas no card | **Corrigido** no repositório (falta publicar) |
| 7. Acentuação ausente nos textos da interface | **Corrigido** no repositório (falta publicar) |
| 8. Acessibilidade | **Corrigido** no repositório (falta publicar) |
| 9 | Pendente |

---

## Verificações que passaram

As contagens da tela foram comparadas com um cálculo independente sobre os JSON publicados, usando a mesma lógica de `matchesFilters`.

| Cenário | Tela | Esperado |
|---|---|---|
| Sem filtros | 1.477 | 1.477 |
| UF = SP | 118 | 118 |
| UF = SP + MG | 309 | 309 |
| UF = AC (sem vagas, mostra estado vazio) | 0 | 0 |
| Modalidade = Ampla | 198 | 198 |
| Ampla + Licenciatura | 63 | 63 |
| Ampla + Licenciatura + Noturno | 32 | 32 |
| Depois de "Limpar filtros (3)" | 1.477 | 1.477 |
| Busca "matematica" | 64 | 64 |
| Busca "MATEMÁTICA" (ignora acentos e maiúsculas) | 64 | 64 |
| Busca "sao carlos" (cidade) | 118 | 118 |
| Busca "ufscar" (sigla) | 118 | 118 |
| Busca "cuiabá" | 182 | 182 |
| Busca "direito" | 99 | 99 |
| Busca "  fisica  " (espaços nas pontas) | 53 | 53 |
| Busca "xyzabc" (mostra estado vazio) | 0 | 0 |

Outros itens verificados:
- As ordenações (Melhor chance, Menor nota de corte, Menor concorrência, Nome do curso, Nome da instituição) reordenam a lista como esperado.
- Com o filtro SP+MG, todos os cards visíveis eram de SP ou MG.
- O painel de filtros do mobile abre e fecha (ao tocar fora dele ou no X). O botão "Filtros" mostra quantos filtros estão ativos e o "Limpar filtros (N)" aparece no fim do painel.
- O mobile não tem rolagem horizontal (`scrollWidth` = 390).
- Com o salvamento ligado, as notas persistem após recarregar a página.
- O aviso "não atende aos requisitos mínimos" aparece quando a redação fica abaixo do mínimo.
- Validação: letras são rejeitadas, o sinal "-" é ignorado e valores acima de 1000 mostram "Valor deve estar entre 0 e 1000".

---

## Problemas encontrados

### 1. [Crítico] Cerca de 97% das vagas não aparecem (falha na junção dos dados) — ✅ CORRIGIDO

**Sintoma:** só 1.477 resultados, todos de 9 instituições: UFAM (361), UFS (208), UFPI (193), UFMT (182), UFSCAR (118), UEL (117), UFV (110), UNB (107) e UFOP (81).

**Causa:** `scripts/prepare-web-data.js:43` e `:99` juntam vagas com inscrições pela chave `instituicao.codigo | curso.codigo | tipoConcorrencia | turno`. No arquivo de inscrições, os códigos vêm formatados com separador de milhar:

- `sisu-inscricoes-nota-corte.json`: `"curso.codigo": "15,402"` (60.672 de 62.567 linhas têm vírgula; 20.503 têm vírgula também no código da instituição)
- `sisu-vagas-ofertadas.json`: `"curso.codigo": "1419755"`

Quando a junção falha, `notaCorte` fica 0. O app descarta toda vaga com `nc === 0` em `sisu-web/src/lib/calculator.ts:151`.

**Medição:**

| Chave | Registros casados | Com nota de corte > 0 |
|---|---|---|
| Atual (códigos sem tratamento) | 1.805 | 1.477 |
| Removendo `,` e `.` dos códigos | 62.567 | 46.937 |

**Sugestão:** normalizar os códigos (remover tudo que não for dígito) antes de montar a chave. O ideal é fazer isso já na leitura do xlsx (`sisu-data.js`), porque a CLI (`sisu-search.js`) provavelmente tem o mesmo problema. Depois, gerar os dados de novo e publicar.

**Correção aplicada:**

- A causa real estava na leitura: `getSheetContent` devolvia o texto *formatado* das células (com separador de milhar). Os carregadores de `sisu-data.js` agora leem o valor da célula (`raw: true`), e os códigos passam por `normalizeCodigo()` (só dígitos).
- A chave de junção ficou numa só função, `createJoinKey()` em `sisu-data.js`, usada pela CLI (`sisu-search.js`) e por `scripts/prepare-web-data.js`.
- `prepare-web-data.js` agora informa quantas vagas foram juntadas e falha se houver chave duplicada nas inscrições.
- Testes de regressão em `test/sisu-data.test.js`.
- Os caches JSON e `sisu-web/public/data/*.json` foram gerados de novo.

**Problemas relacionados encontrados durante a correção:**

- **Inscrições ≥ 1000 lidas errado.** O mesmo formato de milhar afetava `QT_INSCRICAO`: em 1.652 linhas, `"1,402"` virava `1.402`, o que distorcia a concorrência (candidatos por vaga). A leitura com `raw: true` resolve.
- **A chave não separava os campi.** Alguns cursos (por exemplo, semipresenciais do IFPB) usam o mesmo código de curso em vários campi, cada um com sua nota de corte. Havia 118 grupos de chaves repetidas (880 registros), e essas vagas recebiam a nota de outro campus. A chave agora inclui o nome do campus e o município, e ficou única.

**Resultado:** 62.567 de 62.567 vagas casadas, **46.996** com nota de corte > 0 (antes: 1.477). Para chegar ao site, falta publicar (as 2.567 vagas de `vagas-12.json` dependiam do item 2, já corrigido).

### 2. [Alto] O último arquivo de dados nunca é carregado — ✅ CORRIGIDO

`sisu-web/src/hooks/useVacancyData.ts:5` usa `CHUNK_COUNT = 12`, mas o script gera 13 arquivos (`vagas-0.json` a `vagas-12.json`). Os **2.567 registros** de `vagas-12.json` existem no site publicado (HTTP 200), mas o app nunca os pede.

**Sugestão:** gerar um manifesto (por exemplo `data/manifest.json`, com o número de arquivos) no `prepare-web-data.js` e lê-lo no app, em vez de deixar o número fixo no código.

**Correção aplicada:**

- `scripts/prepare-web-data.js` grava `data/manifest.json` (`{"chunkCount": 13, "totalRecords": 62567}`) e apaga os `vagas-N.json` de execuções anteriores antes de gravar os novos, para não sobrar arquivo antigo se a base diminuir.
- `useVacancyData.ts` lê o manifesto junto com `lookups.json` e não tem mais o número fixo. Depois de juntar os arquivos, confere se o total bate com `totalRecords` e mostra erro se não bater.
- Os arquivos de dados são pedidos com `cache: 'no-cache'` (o navegador revalida com o servidor), para não misturar manifesto novo com arquivos antigos do cache depois de uma publicação.
- `manual-test/t2.mjs` lia 12 arquivos fixos (repetia o defeito no cálculo de referência); agora usa o manifesto.

**Verificação** (build local com `vite preview` + Playwright): os 13 arquivos são pedidos (HTTP 200), a tela mostra **46.996** resultados sem filtros e **2.266** com UF = SP, iguais ao cálculo independente, sem erros no console.

### 3. [Alto] Cards se sobrepõem na lista de resultados — ✅ CORRIGIDO

`sisu-web/src/components/ResultsList.tsx:34` reserva uma altura fixa (`estimateSize: () => 220`) para cada card, sem medir a altura real. Com as notas preenchidas, o card mostra mais informação (Sua Nota, Margem) e fica **cerca de 30px mais alto** que o espaço reservado. Nos 9 cards visíveis medidos, todos passaram do limite. O card seguinte cobre a linha de rodapé (modalidade · tipo · vagas · cand/vaga), no desktop e no mobile. Cards com o aviso de notas mínimas ficam ainda mais altos.

**Sugestão:** usar `measureElement` do `@tanstack/react-virtual` (com `ref={virtualizer.measureElement}` e `data-index` em cada item) e remover o `height` fixo do item.

**Correção aplicada:**

- Em `ResultsList.tsx`, cada item da lista tem `data-index` e `ref={virtualizer.measureElement}`, e não tem mais `height` fixo. O virtualizador mede a altura real de cada card (e volta a medir quando ela muda) e posiciona o seguinte logo abaixo.
- `estimateSize` passou a ser só a estimativa inicial (240 px, mais perto da altura de um card com notas).

**Verificação** (build local com `vite preview` + Playwright, desktop 1440×900 e mobile 390×844): sem notas, com as 5 notas, com redação baixa (aviso de notas mínimas), rolando até 200.000 px e depois de trocar a ordenação. Em todos os casos, **nenhum** card passou do espaço reservado e nenhum se sobrepôs ao seguinte. As alturas medidas variaram de 218 a 336 px, o que confirma que um valor fixo não serviria. Sem erros no console.

### 4. [Médio] "Salvar notas no navegador" não lembra quando é desligado — ✅ CORRIGIDO

Em `sisu-web/src/components/ScorePanel.tsx:83`, desligar o botão **remove** a chave `sisu-save-scores-enabled` em vez de gravar `'false'`. Na carga (`:35`), `saved !== 'false'` dá `true` quando a chave não existe.

**Reprodução:**
1. Desligue o botão. O localStorage fica vazio.
2. Recarregue a página. O botão aparece **ligado** de novo.
3. Digite uma nota. Ela volta a ser gravada em `sisu-enem-scores`.

**Sugestão:** gravar `localStorage.setItem(STORAGE_ENABLED_KEY, 'false')` ao desligar e apagar só as notas.

**Causa adicional encontrada durante a correção:** `App.tsx` monta dois `ScorePanel` ao mesmo tempo (um para o mobile e outro para o desktop, e o CSS esconde um deles). Cada um tinha o próprio estado `saveEnabled` e o próprio efeito de salvar. Ao desligar o botão no painel visível, o painel escondido continuava ligado e voltava a gravar as notas a cada mudança, **mesmo sem recarregar a página**. Só gravar `'false'` não resolveria.

**Correção aplicada:**

- As notas e a preferência de salvar ficaram num só lugar, o hook `sisu-web/src/hooks/useSavedScores.ts`, usado pelo `App`. Os dois `ScorePanel` recebem `saveEnabled` e `onSaveEnabledChange` por props e não acessam mais o `localStorage`.
- Desligar grava `sisu-save-scores-enabled = 'false'` e apaga as notas. Ligar grava `'true'` e salva as notas atuais.
- As notas salvas são lidas na inicialização do estado (e não num efeito depois da primeira renderização). Valores fora de 0 a 1000 ou que não são números são descartados, e um JSON corrompido é ignorado.
- Apagar todos os campos agora apaga as notas salvas. Antes elas voltavam na próxima visita.

**Verificação** (build local com `vite preview` + Playwright, desktop 1440×900 e mobile 390×844): desligar grava `'false'` e apaga as notas; digitar com o botão desligado não grava nada, antes ou depois de recarregar; o botão continua desligado depois de recarregar; religar salva as notas atuais e elas voltam depois de recarregar; limpar os campos apaga as notas salvas; JSON corrompido e valores inválidos não quebram a página. Sem erros no console. O mesmo teste rodado sobre o código anterior falha em 16 pontos.

### 5. [Médio] Problemas no campo de nota (`ScoreInput.tsx`) — ✅ CORRIGIDO

**a) Vírgula decimal descartada sem aviso.** A expressão regular em `:33` (`/^\d*\.?\d*$/`) não aceita vírgula, então o caractere é ignorado: digitar `650,5` vira `6505` e dá erro de faixa. Usuários brasileiros digitam vírgula naturalmente.

| Digitado | Campo exibe | Erro |
|---|---|---|
| `650,5` | `6505` | sim |
| `650.5` | `650.5` | não |
| `1e3` | `13` | não |
| `-5` | `5` | não |

**b) Valor inválido usa o último valor válido.** Ao digitar `1200` tecla por tecla, o app recebe 1, 12 e 120. No 1200 ele só mostra o erro e **não atualiza a nota**. O cálculo continua com `120`, e o painel mostra "(Completo)" mesmo com o erro visível. Ao sair do campo, `handleBlur` (`:54`) troca o texto pelo último valor válido sem avisar o usuário (no teste, o campo voltou a mostrar `13`, valor de uma digitação anterior).

**Sugestão:** aceitar vírgula (convertendo para ponto), passar `null` para o app quando o valor for inválido e não reescrever o campo ao sair dele quando houver erro.

**Correção aplicada:**

- A leitura da nota ficou numa função só, `parseScore()` em `sisu-web/src/lib/score.ts`. Ela aceita vírgula ou ponto como separador decimal (`650,5` e `650.5` valem 650,5). Texto vazio quer dizer "sem nota". Qualquer outro texto que não seja um número de 0 a 1000 é erro, e a nota fica `null`.
- O campo não descarta mais caracteres em silêncio: ele mostra o texto como foi digitado. Se o texto não for um número (`1e3`, `-5`, `abc`, `650,5,1`), aparece o erro "Digite só números, como 650,5". Se estiver fora da faixa, aparece "Valor deve estar entre 0 e 1000".
- Com erro, o app recebe `null`: o cálculo não usa um valor antigo, e o painel não mostra "(Completo)".
- Ao sair do campo, um valor válido é arrumado (`0650,` vira `650`, `650.5` vira `650,5`). Um valor com erro fica como está.
- As notas aparecem com vírgula decimal (por exemplo, `712,3` depois de recarregar a página).
- O campo deriva o erro do texto, em vez de guardar um estado `isValid` separado. Ele só substitui o texto quando a nota muda por fora (pelo outro `ScorePanel` ou pelas notas salvas) e o texto não representa mais essa nota. Antes isso era feito num efeito, que o lint apontava (`react-hooks/set-state-in-effect`).
- O campo com erro recebe `aria-invalid`.

**Verificação** (build local com `vite preview` + Playwright, desktop 1440×900 e mobile 390×844), com as teclas digitadas uma a uma: vírgula e ponto; `1e3`, `-5`, `abc`, `650,5,1` e `,` (o texto fica, o erro aparece e a nota fica `null`); `1200` (erro de faixa, nota `null`, sem "(Completo)", o campo continua `1200` ao sair); corrigir para `700`; arrumação ao sair; campo vazio; recarregar a página. O painel escondido (mobile, no desktop) acompanha o visível, e fica vazio quando o visível tem um valor inválido. Sem erros no console. O mesmo teste rodado sobre o site publicado falha em 18 pontos só no desktop.

**Problema relacionado encontrado durante a correção — ✅ CORRIGIDO:**

- **No mobile, o painel de notas se recolhia no meio da digitação.** O app recolhia o painel assim que as 5 notas existiam (efeito em `App.tsx`). Como cada tecla já gera uma nota, ao digitar `650` na última nota que faltava, o painel se recolhia depois do `6`. O campo sumia, o teclado fechava e a nota ficava **6**. Isso foi reproduzido no site publicado (`linguagens: 6` no localStorage). Os testes anteriores usavam `fill()`, que preenche o campo de uma vez, por isso não pegaram o problema.

  **Correção aplicada:** o `ScorePanel` do mobile chama `onAutoCollapse` só quando o foco sai do painel, e só se as notas foram completadas enquanto o foco estava nele. Trocar de campo, tocar no botão de salvar ou digitar uma nota inválida não recolhe o painel. Abrir o painel de novo para editar notas que já estavam completas também não. Ao carregar a página com notas salvas completas, o painel já começa recolhido. Isso é feito no estado inicial, e não mais num efeito. O desktop continua sem recolher.

  **Verificação** (build local + Playwright, com toques e teclas): no mobile, o painel fica aberto enquanto a última nota é digitada, e a nota fica 650. Trocar de campo não recolhe, tocar fora recolhe, e Tab para fora do painel recolhe (Tab só até o botão de salvar, não). Tocar no cabeçalho com um campo focado recolhe. Reabrir e editar notas completas não recolhe. Tocar no botão de salvar logo depois da última nota não recolhe e desliga o botão. Uma última nota inválida (`1200`) não recolhe. Ao recarregar com notas completas, o painel começa recolhido. No desktop, nunca recolhe. Sem erros no console. O mesmo teste sobre o site publicado falha logo no início (a nota fica 6).

**Problema causado por essa correção, encontrado ao testar o item 6 — ✅ CORRIGIDO:**

- **No mobile, o primeiro toque depois de digitar as notas se perdia.** O painel recolhia quando o foco saía dele, e o foco sai já no início do toque (no `mousedown`, antes do `mouseup` e do `click`). O painel encolhia, tudo abaixo dele subia (o botão "Filtros" foi de y=662 para y=189) e o toque terminava em outro elemento. Na prática, tocar em "Filtros" logo depois da última nota só recolhia o painel, e era preciso tocar de novo. Reproduzido com toque e com clique.

  **Correção aplicada:** quando o foco sai do painel durante um toque ou clique, o `ScorePanel` espera o botão ser solto (`mouseup`, também o que o navegador gera para um toque) e só recolhe o painel depois do clique, com um `setTimeout(0)`. Assim o clique chega ao elemento tocado antes de o layout mudar. Ao sair pelo teclado (Tab), o painel recolhe na hora, como antes.

  **Verificação** (build local + Playwright, mobile 390×844): o primeiro toque, e também o primeiro clique, em "Filtros" logo depois da última nota abre a folha de filtros, e o painel fica recolhido. O toque na ordenação chega a ela. Com o botão do mouse pressionado fora do painel, ele só recolhe quando o botão é solto. As regras anteriores continuam valendo: digitar a última nota não recolhe, nem trocar de campo, nem tocar no botão de salvar, nem editar notas que já estavam completas, nem uma última nota inválida. Tocar fora recolhe. Tab para fora recolhe (Tab só até o botão de salvar, não). Tocar no cabeçalho com um campo focado recolhe uma vez só. No desktop, nunca recolhe. Sem erros no console. O mesmo teste sobre o código anterior falha em 3 pontos (o toque e o clique em "Filtros" e o botão do mouse pressionado).

### 6. [Médio] Informações enganosas no card — ✅ CORRIGIDO

- **Vagas que não atendem às notas mínimas** continuam com o selo "MUITO ALTA" e a margem em verde (`ResultCard.tsx:41`). O único sinal é um aviso pequeno em laranja (`:95`). Nesses casos o candidato é eliminado, então o selo deveria ser "INELEGÍVEL" (ou parecido), ou essas vagas deveriam ir para o fim da lista.
- **"Nota de Corte 2024"** (`ResultCard.tsx:87`): os dados são de 2026.
- **Ordenação não muda sozinha:** depois que as 5 notas são preenchidas, a lista continua em "Menor nota de corte" (`App.tsx:58` troca para essa ordem quando faltam notas, mas nada volta para "Melhor chance" depois). Isso acontece no desktop e no mobile.

**Correção aplicada:**

- **Vagas inelegíveis:** `processVacancies()` (`sisu-web/src/lib/calculator.ts`) dá o nível `'inelegivel'` a toda vaga em que alguma nota fica abaixo do mínimo, qualquer que seja a margem. O card mostra o selo cinza "⛔ INELEGÍVEL", a margem em cinza (nem verde nem vermelha) e o aviso "Suas notas não atingem o mínimo exigido por esta vaga". Em "Melhor chance", as vagas elegíveis vêm primeiro e as inelegíveis vão para o fim, cada grupo ordenado pela margem. As outras ordenações não mudam, porque o selo já identifica essas vagas.
- **Ano da nota de corte:** o card mostra "Nota de Corte 2026", com e sem notas. O ano está numa constante só, `SISU_EDITION` em `sisu-web/src/types/index.ts`, usada também no rodapé.
- **Ordenação:** o `App` guarda a ordenação escolhida pelo usuário (`'chance'` no início) e calcula a que é usada: enquanto faltam notas, "Melhor chance" vira "Menor nota de corte"; com as 5 notas, volta a ser "Melhor chance". Se o usuário escolheu outra ordenação, ela continua escolhida quando as notas mudam. O efeito que trocava a ordenação foi removido.

**Verificação** (build local com `vite preview` + Playwright, desktop 1440×900 e mobile 390×844), com as notas digitadas tecla por tecla e comparando com um cálculo independente sobre `public/data/`: sem notas, a ordenação é "Menor nota de corte", os cards dizem "Nota de Corte 2026" e o rodapé diz "SISU 2026"; ao completar as notas, a ordenação volta sozinha para "Melhor chance". Com a busca "unifesp" (492 vagas, das quais 44 inelegíveis para as notas usadas), a lista inteira foi percorrida: as 44 têm o selo "INELEGÍVEL", o aviso e a margem em cinza, e estão no fim, depois das 448 elegíveis; algumas tinham margem positiva e antes apareciam como "MUITO ALTA". Escolher "Menor concorrência", apagar uma nota e completá-la de novo mantém "Menor concorrência". Com "Melhor chance", apagar uma nota troca para "Menor nota de corte" e completá-la volta para "Melhor chance". Sem erros no console.

### 7. [Baixo] Acentuação ausente nos textos da interface — ✅ CORRIGIDO

Exemplos: "Redacao", "Matematica", "Ciencias Humanas", "Ciencias da Natureza", "Ampla Concorrencia", "Bonus", "Tecnologico", "RAZOAVEL", "Menor concorrencia", "Nome da instituicao", placeholder "Curso, instituicao ou cidade...", "Nao atende aos requisitos minimos", "Preencha suas notas ... onde voce tem chance", rodapé "Esta ferramenta e apenas informativa" e "informacoes oficiais".

Locais: `sisu-web/src/types/index.ts` (`SCORE_LABELS`, `CHANCE_LABELS`, `GRAU_LABELS`, `MODALIDADE_LABELS`, `SORT_LABELS`), `FilterPanel.tsx`, `ResultCard.tsx`, `ResultsList.tsx` e `App.tsx`.

Também: "1 vagas" deveria ser "1 vaga" no singular (`ResultCard.tsx`).

**Correção aplicada:**

- `types/index.ts`: "Redação", "Matemática", "Ciências Humanas", "Ciências da Natureza", "RAZOÁVEL", "Tecnológico", "Ampla Concorrência", "Bônus", "Menor concorrência" e "Nome da instituição".
- `FilterPanel.tsx`: placeholder "Curso, instituição ou cidade...".
- `ResultCard.tsx`: "1 vaga" no singular (o plural continua para 2 ou mais) e as dicas (`title`) "Tipo de Concorrência" e "Concorrência".
- `ResultsList.tsx`: "onde você tem chance". `App.tsx`: rodapé "Esta ferramenta é apenas informativa" e "informações oficiais".
- O aviso "Nao atende aos requisitos minimos" já tinha sido trocado no item 6 por "Suas notas não atingem o mínimo exigido por esta vaga".
- `manual-test/t2.mjs` procurava o filtro pelo texto "Ampla Concorrencia"; agora usa "Ampla Concorrência".

**Problema relacionado encontrado durante a correção:** a tela "Erro ao carregar dados" mostrava mensagens em inglês ("Failed to load data manifest", "Failed to load chunk 3", "Incomplete data: ...") e, numa falha de rede, o texto do próprio navegador ("Failed to fetch"). Agora `useVacancyData.ts` mostra mensagens em português, como "Não foi possível carregar as vagas (parte 4 de 13)." e "Dados incompletos: 62.567 de 62.568 vagas carregadas.". Falhas de rede e JSON inválido também recebem a mensagem do arquivo que falhou.

**Verificação** (build local com `vite preview` + Playwright, desktop 1440×900 e mobile 390×844): os rótulos das notas, as ordenações, os filtros (no mobile, dentro do painel de filtros), o placeholder da busca e o rodapé aparecem com acento. Com a busca "fmp" (todas as vagas com 1 vaga) e as notas preenchidas, os cards dizem "1 vaga", e com "ufscar" o plural continua. Uma varredura do texto visível, dos placeholders, das dicas e das opções da ordenação não encontrou nenhuma das palavras sem acento listadas acima. Simulando falhas (manifesto inacessível, um arquivo de vagas inacessível, JSON inválido e total que não bate), a tela de erro mostra a mensagem em português. Sem erros no console. O mesmo teste rodado sobre o código anterior falha em 34 pontos.

### 8. [Baixo] Acessibilidade — ✅ CORRIGIDO

- **Rótulos das notas soltos:** os rótulos não estão ligados aos campos (`ScoreInput.tsx:63`, falta `htmlFor`/`id`). `getByLabel('Linguagens')` encontra 0 elementos, então o leitor de tela não anuncia o nome do campo.
- **Escape:** a tecla Esc não fecha o painel de filtros no mobile (só tocar fora ou no X).

**Correção aplicada:**

- **Rótulos das notas:** cada `ScoreInput` gera o `id` do campo com `useId()` e o rótulo usa `htmlFor`. Como há dois painéis de notas na página (mobile e desktop), um `id` fixo se repetiria. A mensagem de erro fica ligada ao campo por `aria-describedby`, e o leitor de tela a lê junto com o nome. O ícone de "válido" ficou oculto para o leitor de tela.
- **Painel de filtros (`ui/sheet.tsx`):** Esc fecha o painel. O painel agora é um diálogo (`role="dialog"`, `aria-modal`, com o nome "Filtros", que vem do título). Ao abrir, o foco vai para o painel (e não para a busca, para o teclado do celular não abrir por cima dos filtros). Tab e Shift+Tab ficam dentro do painel. Ao fechar (por Esc, toque fora ou X), o foco volta para o botão "Filtros". O botão informa que abre um diálogo e se ele está aberto (`aria-haspopup`, `aria-expanded`).
- Esc com o foco na busca fecha o painel sem apagar o texto digitado (o navegador apagaria o campo de busca no Esc).
- O campo de busca recebeu o nome "Buscar curso, instituição ou cidade" (antes só tinha o placeholder). O botão de recolher o painel de notas informa se ele está aberto (`aria-expanded`). Os emojis e ícones dos títulos e botões ficaram ocultos para o leitor de tela, e o diálogo se chama "Filtros", e não "🔍 Filtros".

**Problema relacionado encontrado durante a correção:**

- **`id="sort"` repetido.** A lista de resultados também é montada duas vezes (mobile e desktop), e as duas tinham `id="sort"` na ordenação. O rótulo "Ordenar:" do desktop apontava para a ordenação do mobile, que fica escondida, e a ordenação visível ficava sem nome. No mobile, o rótulo tinha `display: none` e também não dava nome. O `id` agora vem de `useId()`, e no mobile o rótulo fica só para o leitor de tela (`sr-only`).

**Verificação** (build local com `vite preview` + Playwright, desktop 1440×900 e mobile 390×844): os cinco campos de nota são encontrados pelo nome (`getByRole('textbox', { name })` e `getByLabel`), e clicar no rótulo foca o campo do painel visível. Não há `id` repetido na página. Com `1200`, o campo tem `aria-invalid` e é descrito pela mensagem de erro, e com `700` a descrição sai. A ordenação visível se chama "Ordenar:" nos dois layouts, e a busca tem nome. No mobile: o foco vai para o painel ao abrir; Esc fecha e devolve o foco ao botão "Filtros"; Esc na busca fecha e mantém "direito"; Shift+Tab a partir do painel vai para "Fechar", e Tab de lá volta para a busca; 120 Tabs e 20 Shift+Tabs não saem do painel; marcar SP com a barra de espaço mantém o foco na caixa; tocar fora e no X fecham e devolvem o foco; Esc com o painel fechado não faz nada. O teste do primeiro toque em "Filtros" depois da última nota (item 5) continua passando. Sem erros no console. O mesmo teste sobre o código anterior falha logo nos rótulos e na ordenação, e Esc não fecha o painel.

### 9. [Baixo] Layout no mobile

- **Resultados muito abaixo:** sem notas preenchidas, o painel de notas ocupa a tela inteira e os resultados só aparecem depois de rolar. Quando as 5 notas são preenchidas o painel se recolhe sozinho, o que ajuda, mas o primeiro acesso fica pouco claro.
- **Lista com rolagem própria:** a lista tem altura fixa (`h-[calc(100vh-280px)]`) e rola por dentro, então a página fica com duas rolagens.

---

## Prioridade sugerida

1. ~~Corrigir a junção dos dados (item 1) e gerar os dados de novo~~ (feito); falta publicar.
2. ~~Carregar todos os arquivos de dados (item 2)~~ (feito); falta publicar.
3. ~~Corrigir a sobreposição dos cards (item 3)~~ (feito); falta publicar.
4. ~~Corrigir o botão de salvar (item 4), o campo de nota (item 5) e o painel que se recolhia no meio da digitação no mobile~~ (feito); falta publicar.
5. ~~Corrigir os cards enganosos (item 6)~~ (feito); falta publicar.
6. ~~Corrigir os textos (item 7)~~ (feito); falta publicar.
7. ~~Corrigir a acessibilidade (item 8)~~ (feito); falta publicar.
8. Melhorar o layout do mobile (item 9).

## Artefatos do teste

As capturas de tela do teste estão em [`manual-test/screenshots/`](manual-test/screenshots/). `d-chance.png`, `d-minimos.png` e `m-scores.png` mostram a sobreposição dos cards.

Os scripts Playwright do teste e as verificações de cada correção viraram testes automatizados em [`sisu-web/e2e/`](sisu-web/e2e/) (Playwright Test, desktop e mobile, rodando no CI). Cada item tem a sua spec:

| Item | Testes |
|---|---|
| Verificações que passaram (filtros, busca, ordenação) | `filters.spec.ts`, `real-data.spec.ts` (dados reais) |
| 1. Junção dos dados | `real-data.spec.ts` e `test/sisu-data.test.js` (`normalizeCodigo`, `createJoinKey`) |
| 2. Último arquivo de dados | `data-loading.spec.ts` |
| 3. Cards sobrepostos | `results.spec.ts` ("cards do not overlap") |
| 4. Salvar notas no navegador | `save-scores.spec.ts` |
| 5. Campo de nota e painel que se recolhia | `score-input.spec.ts`, `score-panel-collapse.spec.ts`, `src/lib/score.test.ts` |
| 6. Informações enganosas no card | `results.spec.ts`, `src/lib/calculator.test.ts` |
| 7. Acentuação e mensagens de erro | `results.spec.ts` ("interface texts"), `data-loading.spec.ts` ("error screen") |
| 8. Acessibilidade | `accessibility.spec.ts` |

Como rodar: seção "Testes" do [`README.md`](README.md).
