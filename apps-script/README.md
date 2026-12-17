# History Intelligence — Ecossistema (piloto Apps Script)

Camada de engenharia sobre o History Intelligence. Isolada do site estático existente.
Não há IDs de planilha, dados de manutenção, credenciais ou informações operacionais no repositório.

## Instalação corporativa
1. Na conta Google **corporativa de manutenção**, importe `History_Intelligence_Base_Ecossistema.xlsx` como Google Sheets, ou crie uma planilha nova e use `prepararBase()` após configurar as propriedades.
2. Na nova planilha, abra Extensões → Apps Script. Copie `Engine.gs`, `Code.gs`, `Index.html` (arquivo HTML com nome Index), e `appsscript.json` para o projeto V8. Habilite a exibição do manifesto na configuração do projeto. Preserve a configuração de acesso mais restrita disponível.
3. Em Configurações do projeto → Propriedades do script, insira somente os IDs das quatro planilhas corporativas (parte entre /d/ e /edit no URL). Não use cópias pessoais.

| Propriedade | Origem |
|---|---|
| HI_BASE_ID | Nova base analítica |
| HI_PM_ID | BASE_INICIAL_PM_GMIN (corporativa) |
| HI_COMPONENTS_ID | Controle de Componentes (corporativa) |
| HI_SOS_ID | BaseDadosSOS (corporativa) |

4. Execute `prepararBase()` no editor para completar abas ausentes; não sobrescreve dados existentes. Opcionalmente cole os exportes IW38/IW39, IW29 e um snapshot MB24 nas abas SAP_ORDENS, SAP_NOTAS, SAP_RESERVAS, com cabeçalhos do exporte. Use apenas um snapshot por aba. Sem ordens/notas locais, a leitura usa os respectivos espelhos SAP no SOS; MB24 não tem fallback.
5. Execute `atualizarAnalise()` e examine AUDITORIA. O teste de ambiente e o ajuste de permissões são indispensáveis. A execução presencialmente no Apps Script, limites reais da conta e dados corporativos ainda precisam de homologação. Se houver erro de prazo, não considere a saída válida; a auditoria deverá ficar PROCESSANDO ou FALHOU. Teste com um subconjunto de ordens em base separada antes de um volume completo.
6. Implantar → Nova implantação → Aplicativo da Web. Executar como **usuário que acessa**, selecionar acesso **somente eu** para piloto. Não publicar como anônimo, não executar como proprietário em benefício de terceiros e não compartilhar a base com pessoas que não possam consultar as fontes. Ajustar a regra de acesso somente após governança corporativa.
7. Atualizações são manuais, via editor, menu vinculado ou botão web. Sem triggers automáticos. Não conceda acesso a contas pessoais. O aplicativo usa o ID da base nas propriedades; nunca aceita IDs vindos do browser.

## Contratos lidos (somente leitura)
- PM Forecast: EQUIPAMENTOS (TAG, SAP, frota, próxima PM), LEITURAS (última leitura válida), HISTORICO_PM (OS classificada CONFIRMADA), KITS_PM e KITS_OLEO (material SAP + frota + descrição/sistema).
- Controle de Componentes: Equipamentos (TAG/Ativo_ID/SAP/criticidade/frota), Locais_Instalacao (hierarquia cadastrada), Componentes (PN, horas, vida, localização atual), Aplicacoes (aplicação ativa).
- SOS: CONFIG_CRITICIDADE_EQUIPAMENTOS (família/criticidade e categoria), SOS_DB, SOS_ARCHIVE, SAP_OS_DB e SAP_NOTAS_DB.
- A leitura usa colunas permitidas, recusa mudanças de esquema, não lê os campos JSON brutos de SOS e não escreve nessas planilhas.

## Modelo
PAINEL_ATIVOS: uma TAG. SISTEMAS_ATIVOS: uma TAG × sistema. FATO_OS: uma ordem única; custos somados uma vez (custos ausentes não equivalem a zero). DIM_COMPONENTES e SOS_CONTEXTO: contexto atual. MAPA_TERMOS e FMEA_REFERENCIAS: tabelas técnicas editáveis. AUDITORIA: estado, fontes, contagem, lacunas. Ativo sem vínculo não é atribuído a uma frota por semelhança textual.

- Criticidade SOS (família) e criticidade de Componentes são campos distintos. Frota PM é a chave do catálogo de kits; frota de Componentes é mantida para inspeção de divergências. Rótulos são atuais, não reconstrução temporal.
- Prioridade da evidência: texto explícito, nota/conjunto/SOS vinculado e temporalmente compatível, material com redução positiva MB24 e correspondência do kit na **mesma frota**. Também considera segmentos físicos específicos do local SAP (referência técnica do jogo, sem fabricar códigos) e associações anteriores código de material × ativo (mínimo 3 OS encerradas) ou frota (mínimo 5), com concordância integral, texto explícito e redução positiva. A calibração admite apenas OS encerradas antes da data de entrada da ordem-alvo; MB24 é um snapshot posterior e não reconstrói a data de redução. A associação histórica tem menor prioridade. Evidência conflitante é indicada; sem evidência suficiente, mantém desconhecido. PM01, atividade 001 ou ausente, é corretiva provável administrativa, não falha comprovada.
- MB24 com saldo aberto é intenção/material pendente. Linhas eliminadas com redução positiva preservam o indicador histórico. Não agrega quantidades de unidades diferentes; conta linhas e ordens. Não é comprovação de consumo físico ou de execução.
- PM confirmada é conforme cadastro PM Forecast, não verificação física independente. A previsão de horas restantes refere-se à leitura utilizada; nenhuma extrapolação de horímetro é feita.
- Componente atual e localização atual não são retroagidos. Aplicação atual é apenas identificada quando há um único registro aberto consistente; não reconstrói a configuração histórica.
- SOS atual: status pendente e gravidade conforme vocabulário do SOS. Arquivo é utilizado só para vínculo por nota/OS e data. Nota ou SOS incompatível com ativo/OS/data gera conflito. Sem identificação, mantém lacuna.
- Reincidência: indícios textuais do mesmo ativo/sistema/sintoma em até 30 dias, sem conflito e sem cancelamento. Não equivale a MTBF nem confirma repetição de causa.
- FMEA Database fornece conceitos e requisitos de evidência; P.O.R.C.A.R.I.A. fornece separação entre níveis físicos e diagnóstico (sistema/grupo/subgrupo/componente/dano/causa). O ID físico SAP fica separado e os IDs FMEA são referências a hipóteses de investigação, nunca a causas confirmadas ou códigos de catálogo aprovados. Não calcular RPN ou probabilidade sem dados validados de severidade, ocorrência, detecção e exposição. Vida consumida é horas ciclo/referência, com flags de presunção/estimativa.
- FATO_OS guarda candidatos e fontes em texto compacto (limitado a 4.000 caracteres); não faz reconstrução de posições de reserva sem identificador. PM, condição atual e criticidade atual não retroalimentam inferência de falha histórica.

## Conhecimento de referência (repos consultados)
- [PM Forecast](https://github.com/gmining-maintenance/gmining-pm-forecast)
- [Controle de Componentes](https://github.com/gmining-maintenance/gmining-components)
- [SOS](https://github.com/gmining-maintenance/gmining-sos)
- [FMEA Database — níveis causais](https://github.com/pedromaintenance/fmea-database-mining/blob/main/data/ontology/causal-levels.v1.json) e [arquitetura funcional](https://github.com/pedromaintenance/fmea-database-mining/blob/main/data/knowledge/functional-architecture.v1.json)
- [P.O.R.C.A.R.I.A. — contrato de diagnóstico](https://github.com/pedromaintenance/porcaria-voce-quebra-eu-conserto/blob/main/docs/CONTRATO_DIAGNOSTICO_SAP_SEIS_NIVEIS.md)

O bloco inicial de Engine.gs incorpora o classificador genérico do History Intelligence (history-semantic, history-analytics, history-relations); o bloco HI implementa a camada nova. Atualizar o bloco legado a partir dos fontes do repositório após verificar os testes.

## Testes
`node apps-script/tests/engine.test.cjs` (a partir da raiz do repositório).
`node apps-script/tests/benchmark.cjs <IW38.json> <IW29.json> <MB24.json>` para benchmark local opcional; jamais versionar exportes nem resultados com dados reais.

## v2 — Estação analítica History Intelligence

A interface web original de contexto foi substituída por um dashboard em preto/dourado no padrão Fault Intelligence, com Visão Geral, Ordens IW38/IW39, Backlog IW29, Materiais MB24, Frota / Ativos, Sistemas, Dossiê e Auditoria. A análise de sessão e filtros é local ao navegador. Não é necessário gravar os exportes em planilhas ou em servidores.

### Publicação

1. Mantenha os quatro IDs corporativos nas propriedades existentes do script. **Não coloque IDs, arquivos SAP ou dados reais no GitHub.**
2. Atualize os arquivos completos `Code.gs`, `Engine.gs` e `Index.html` no projeto Apps Script existente. O Index é gerado por `node apps-script/ui/build-ui.cjs`; não copie separadamente os fragmentos em `ui/`.
3. Em Gerenciar implantações, crie nova versão do Web App mantendo a política de acesso corporativa já aprovada. Não exponha o Web App anonimamente nem amplie permissões.
4. Aguarde o Pages publicar o bundle `vendor/duckdb.mjs` v2 da branch main (workflow pages.yml). O navegador importa exclusivamente bibliotecas estáticas por HTTPS. As consultas SQL usam DuckDB-WASM em memória, com worker single-thread. O Apps Script atua como ponte paginada de leitura autorizada. O status do motor indica DuckDB ativo ou fallback JavaScript; testar na implantação real, pois a política de iframe/CSP pode bloquear workers.
5. Para carregar: consulte fontes corporativas; selecione arquivo local ou aba corporativa de OS (prioridade base preenchida, importação RAW do SOS, espelho normalizado), notas e MB24. Se não existir MB24 na base, selecione seu snapshot local. XLSX/XLS dependem do bundle SheetJS estático; CSV/TSV são lidos diretamente. Apenas uma aba compatível por arquivo e um snapshot MB24 por sessão.
6. A integração PM Forecast, Componentes, SOS e tabelas de regras/FMEA usa fontes permitidas, reportando indisponibilidades na auditoria. A aplicação verifica cabeçalhos e número de linhas a cada página; alterações com a mesma altura não são detectadas, portanto prefira exportes estáveis durante a carga.
7. O painel é uma sessão temporária: atualizar ou fechar a página descarta os dados. Exportar visão CSV é uma ação local e explícita. O botão Limpar sessão encerra os workers. A rotina histórica do menu `atualizarAnalise()` permanece independente, não persiste os uploads da estação.

**Método:** ordens deduplicadas; notas deduplicadas por ID e vinculadas em ambas as direções SAP; reservas preservadas por linha. Sem posição de reserva não unir snapshots. Filtros relacionais por existência (sem duplicar valores de OS); órfãos disponíveis em escopo independente. Soma de material por código+UM e custo por moeda. PM01 e redução MB24 são indícios, não prova de falha ou consumo físico. Contexto de condição atual não é retroativamente atribuído a ordens antigas. Sem dados não equivale a zero.

**Testes:** `node apps-script/tests/engine.test.cjs`, `node apps-script/tests/session.test.cjs`, `node apps-script/ui/build-ui.cjs --check`. Teste de interface com `node apps-script/tests/browser-smoke.cjs --duck` após instalar dependências, gerar vendor e instalar Chromium com Playwright (também exigido pelo workflow Pages). O teste usa somente dados sintéticos.

Documentação técnica: [HTML Service restrictions](https://developers.google.com/apps-script/guides/html/restrictions), [DuckDB WASM](https://duckdb.org/docs/stable/clients/wasm/instantiation), [DuckDB WASM deployment](https://duckdb.org/docs/stable/clients/wasm/deploying_duckdb_wasm).
