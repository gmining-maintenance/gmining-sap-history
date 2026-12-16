# Análise de Histórico de Manutenção SAP

Aplicação web local para enriquecimento e análise de exportações de manutenção (IW39, IW29, listas de equipamentos, locais funcionais e reservas MB24).

**Privacidade:** este repositório contém apenas código, documentação e testes fictícios. Nenhuma exportação SAP, lista de ativos reais, dados pessoais, nomes de colaboradores, ordens ou reservas da empresa pode ser versionada. O processamento é realizado na sessão do navegador, após seleção manual dos arquivos.

## Objetivo inicial

Analisar o intervalo calendário entre intervenções de material rodante e trocas de esteiras, distinguindo evento executado, evidência insuficiente e ordem planejada. Horas operadas exigem uma fonte adicional de horímetros. Reserva MB24, isoladamente, não comprova consumo efetivo.

## Como usar

Acesse a aplicação via GitHub Pages ou **baixe `standalone.html` e abra-o por duplo clique**. O HTML standalone contém o motor de análise incorporado, evitando o bloqueio de módulos JavaScript em arquivos `file://`. Selecione as exportações locais e navegue entre **Cadastros**, **Materiais** e **Ordens & Rodante**. O sistema também aceita apenas uma exportação IW39 ou IW29 e informa as limitações decorrentes.

Para executar testes sintéticos (Node.js 20+): `npm test`. Para regenerar o HTML único após alterações: `npm run build:standalone`.

Na versão publicada v0.7, a biblioteca de leitura XLSX é hospedada no próprio site. Para uso offline, mantenha o diretório vendor junto ao standalone.html. O código próprio não envia planilhas ao CDN, mas uma biblioteca externa executada no navegador pode ter acesso aos dados: **para conteúdo confidencial, submeter a dependência à revisão de TI ou usá-la instalada localmente e auditada**. CSV funciona offline, sem dependência. Nunca publique exportações reais.

Consulte `SECURITY.md` e `docs/METODOLOGIA.md` antes de interpretar médias de consumo.

## Publicação no GitHub Pages

O workflow `.github/workflows/pages.yml` executa os testes sintéticos e publica **somente** `index.html` e `src/engine.js` (sem nenhuma base corporativa). A URL esperada após ativação é:

`https://gmining-maintenance.github.io/gmining-sap-history/`

**Ativação inicial pelo proprietário do repositório:** abra `Settings → Pages → Build and deployment → Source: GitHub Actions`. Depois acompanhe `Actions → Publicar aplicativo no GitHub Pages` ou execute `Run workflow`. Não é necessário fazer upload de bancos de dados ao GitHub.

**Segurança:** a versão web hospeda localmente as dependências fixadas informadas em `SECURITY.md`; o carregamento de arquivos é local, mas, até aprovar/empacotar a dependência JS, não use planilhas classificadas como sigilosas em contexto conectado à rede sem autorização da TI.

## Relatório especial 01 — versão com cronologia e custos

A aba **Ordens & rodante** agora associa os custos previstos e reais da IW39 às ordens candidatas e mostra materiais MB24 por ordem. A classificação separa troca de conjunto, troca mista, reparo parcial, montagem, ajuste e inspeção.

A referência temporal padrão é **Data-base de início → Fim da avaria (IW29) → Data de Entrada (IW39)**. Cada fonte é identificada na exportação. A Data-base é **planejamento**, não comprovação de execução; ordens futuras e ordens sem lado conhecido não criam pares de substituição.

O relatório exportado contém abas independentes: resumo de vida, intervalos, eventos, custos por classe, custos por ordem, materiais por OS e triagem de candidatas. Custos da ordem podem incluir mais que material rodante, e uma reserva MB24 não comprova consumo. Veja a metodologia completa em `docs/METODOLOGIA.md`.

## Primeira vida observada de esteiras

O sistema disponibiliza agora uma aba **PrimeiraVida** no relatório e uma tabela no painel para equipamentos com uma ou mais trocas observadas. A leitura do equipamento aceita `Data de aquisição` e, opcionalmente, `Data de entrada em serviço` / `Data de comissionamento`; o segundo campo prevalece. As origens de datas e a limitação de estimativa são indicadas. O modo prudente evita incluir na vida trocas de parafusos, FPS e outras intervenções parciais ou ordens sem evidência financeira/material. A seleção de eventos com evidência fraca é explicitamente opt-in.

## Versão 0.3 — carga única, backup portátil e ciclo de vida

A ferramenta permite salvar e reabrir as bases sem repetir cinco importações:

- **Exportar pacote Excel completo:** gera o arquivo sap_pacote_enriquecido.xlsx, com abas de Equipamentos, Locais, Ordens IW39, Notas IW29 e Reservas MB24. Cada aba preserva campos SAP e inclui enriquecimentos. Em uma próxima sessão, importe apenas esse arquivo na opção **Carregar pacote único**.
- **Exportar sessão JSON:** gera um backup de todas as linhas importadas e suas origens, com os filtros aplicados. Reimporte em **Restaurar sessão**, sem precisar reconfigurar a análise.
- **Ciclo de vida (tela 04):** tabela por equipamento, lado e Ordem SAP exata, eventos consecutivos e primeira vida estimada, além de auditoria e reservas materiais por OS. Exporta planilha com abas Equipamentos, CiclosPorOS, AuditoriaOS, MateriaisPorOS e CiclosEmAberto.

**Segurança:** tanto o pacote quanto o JSON contêm dados corporativos reais. O download é local. Não compartilhe em GitHub, GitHub Pages, tickets ou canais públicos. O navegador não salva automaticamente a sessão: exporte o backup antes de atualizar, limpar os dados ou fechar a aba.

Uma troca simultânea dos lados esquerdo e direito representa duas esteiras físicas, mas uma única OS e um único custo de ordem. Dados de início de planejamento não comprovam a data da substituição executada. Tempo contado desde aquisição representa estimativa de primeira vida, e não vida comprovada da esteira original.

## Sessões JSON compactadas

O aplicativo aceita tanto sessões **.json** quanto sessões **.json.gz**. O formato compactado usa as APIs nativas CompressionStream e DecompressionStream em navegadores compatíveis, sem biblioteca ou servidor adicional. Para reabrir, selecione qualquer um dos dois formatos na opção Restaurar sessão. As duas variantes preservam todas as fontes carregadas e configurações, inclusive dados confidenciais: mantenha somente em dispositivo ou diretório corporativo autorizado.

O relatório da tela Ciclo de vida preserva o número exato da ordem, o lado da máquina, a OS anterior, as reservas MB24, os custos e a qualidade da identidade do ativo. O campo de ordenação da IW39 e da IW29 é usado para conciliação, e uma TAG encontrada apenas na descrição da OS é sinalizada como vínculo de baixa confiança para revisão.

## Versão 0.4 — Dashboard interativo por equipamento

A nova aba **05 · Dashboard** transforma o ciclo de vida da tela 04 em um relatório executivo e auditável:

- Selecionar/excluir equipamentos individualmente, localizar por TAG/modelo e incluir/excluir todos os resultados filtrados; as escolhas são preservadas no backup de sessão JSON (não são enviadas ao servidor).
- Cada painel de máquina contém **TAG, família de equipamento, modelo e marco inicial de operação**. Quando só houver Data de aquisição, o marco é rotulado como *estimado*.
- Dois indicadores: **ciclo de vida em dias** (priorizando mediana de intervalos consecutivos; na ausência, tempo estimado da primeira troca) e **número de ordens de substituição candidatas**. Uma OS para as duas esteiras conta como uma ordem, não duas.
- Tabela por máquina com **número SAP da OS, descrição, Data-base, Fim da avaria, Data de Entrada, custo real da ordem** e classificação.
- Ao clicar em **Materiais (N)** na mesma linha, abre o detalhamento das reservas MB24. Sem reserva disponível, a tabela informa a limitação sem presumir ausência de consumo.
- Filtro para exibir somente ordens de troca ou todas as intervenções de rodante.
- **Exportar dashboard HTML:** gera no computador um documento interativo independente e sem bibliotecas externas, incorporando **somente os equipamentos selecionados**. Pode ser aberto fora do sistema e impresso em PDF pelo navegador.

**CONFIDENCIALIDADE:** o HTML exportado contém as ordens, valores e materiais das máquinas selecionadas. Não publique os arquivos gerados no repositório, GitHub Pages ou serviços externos. A versão pública contém apenas o gerador sem dados.

Para reabrir as seleções sem repetir cargas, exporte a sessão JSON (normal ou GZIP) após marcar as máquinas e restaure-a na próxima visita.

## Revisão de precisão — assinatura do material rodante

A classificação de possível substituição integral exige **três evidências combinadas**, sem relaxar o filtro:

1. Escopo coerente: montagem ou substituição da esteira, esteira completa, backlog de material rodante completo, ou material rodante com conjunto identificado.
2. Assinatura da MB24: **corrente/conjunto de elos/lagarta mais pelo menos duas famílias complementares** (sapatas, fixadores em quantidade expressiva, roletes, roda-guia ou roda motriz). Parafusos, tensores ou roletes isolados continuam como serviços parciais.
3. Custo real positivo e ausência de cancelamento. O custo absoluto ou relativo nunca é prova isolada de substituição.

A coluna **Qtd. UM registro** passa a ser considerada mesmo quando **Item foi eliminado = X**: essa indicação administrativa não elimina a evidência quantitativa. O registro na MB24 ainda não equivale a comprovação física de saída ou instalação.

A análise separa **OS principal** com composição de materiais/custo, **OS de apoio** do mesmo equipamento com escopo ou data, e serviços parciais. Se a OS principal não tem Fim da avaria, uma OS explícita de substituição sem custo pode ser associada no intervalo de até 45 dias após o planejamento. O dashboard informa quando a data é inferida dessa OS, sem duplicar o evento.

A validação utiliza testes sintéticos de casos positivos e negativos. O código publicado não contém ordens, materiais ou valores corporativos.

## Dashboard revisável e sessão única — versão 0.5

A exportação/restauração de sessão completa (incluindo as cinco bases SAP, configurações, filtros, equipamentos excluídos e **decisões manuais de OS**) está disponível no **cabeçalho de todas as abas**. O JSON GZIP é um backup completo; cálculos e painéis são refeitos na restauração.

Na aba **05 · Dashboard**, cada OS tem controles para marcar ou desmarcar **Conta como troca**, informar **lado** (direito, esquerdo, ambos, não informado), editar **data do evento** e registrar **justificativa**. A decisão do analista substitui a sugestão automática apenas para os KPIs do dashboard; a classificação original, materiais, custo e dados SAP são preservados para auditoria.

Os cartões de cada máquina e as métricas gerais são recalculados em tempo real a partir das OS marcadas. Uma OS para ambos os lados conta **uma ordem** e **um custo**. O intervalo entre trocas só é calculado quando há duas referências consecutivas do mesmo lado. Na falta desses pares, exibe-se o tempo aproximado desde aquisição/entrada em serviço até a primeira OS marcada, devidamente qualificado.

O HTML exportado também é **editável offline**. Inclui:
- Exportar decisões JSON, sem precisar reenviar as cinco bases;
- Importar decisões JSON para continuar uma revisão;
- Exportar **HTML revisado**, incorporando dados e decisões atuais;
- Imprimir ou salvar PDF após revisar.

A aba 05 também pode importar o JSON de decisões do HTML revisado. O backup da sessão completa conserva as mesmas decisões para todos os módulos.

**Segurança:** arquivos HTML revisados, JSON de decisões (contêm identificadores SAP) e backups completos são privados. A aplicação pública disponibiliza somente código, sem bases empresariais. Não existe salvamento automático do conteúdo corporativo no navegador ou nuvem.

## Histórico geral — SAP History Intelligence (v0.6 piloto)

Acesse `analytics.html` pelo novo botão da página inicial. Preserva os cinco módulos anteriores. Upload obrigatório de exportações IW39, processamento local, reconhecimento de cabeçalho, exclusão de linhas sem OS, deduplicação por ID (modificação mais recente, empate: última ocorrência), custos por aliases sem somá-los, datas selecionáveis, status NEXE/CANC prioritário, classificação semântica auditável, 21 controles de recorte, Pareto, recorrências candidatas, matriz família × sistema, tokens e exportação enriquecida. PM02 + 002 é regra provisória; texto não confirma causa raiz. Não calcula MTBF/MTTR/DF. Moeda ausente não é presumida; diferentes moedas não são agregadas. A análise geral v0.7 usa XLSX e ECharts hospedados localmente, sujeitos à aprovação de TI. Nenhuma base real foi versionada. Exportações geradas contêm dados privados. O novo painel requer os arquivos JS junto ao HTML; a versão standalone anterior conserva suas funções.

## v0.7 — Infraestrutura analítica local

- SheetJS CE 0.20.3 (distribuição oficial), ECharts 5.5.0, DuckDB-Wasm 1.30.0, Apache Arrow 17.0.0. O build do Actions gera `vendor/` e um manifesto SHA-256 dos artefatos. Versões diretas fixadas; lockfile transitivo ainda a consolidar.
- O upload obrigatório é lido e classificado em Web Worker. Os dados retornam ao navegador e uma projeção colunar em Arrow é indexada por DuckDB em memória. Filtros SQL parametrizados retornam índices das ordens; gráficos existentes continuam calculados em JS. Em caso de falha do DuckDB, filtros JS permanecem operacionais, com aviso explícito. A aba Consulta SQL permite contagem, soma, média e mediana por dimensão (moedas separadas). O tempo de ETL, indexação e filtro é exibido na sessão.
- Não há persistência automática, upload para servidor, SQL livre nem extensões remotas. O aplicativo precisa de upload em toda nova sessão. Para rodar localmente: `npm install --ignore-scripts`, `npm run vendor:build`, servir a raiz por HTTP (por exemplo `python -m http.server 8000`). O standalone original precisa de `vendor/xlsx.full.min.js` junto ao HTML para Excel. A nova análise exige HTTP e os arquivos JS/WASM associados.
- `npm test` mantém testes de rodante e acrescenta testes SQL sintéticos. `npm run test:browser` requer Chromium do Playwright e valida o fluxo real de upload. `npm run benchmark -- 10000 50000 100000 500000` mede ETL e filtro JS sintéticos (500 mil é teste de estresse opcional, não garantia de capacidade no navegador). Não versionar exportações reais.

## v0.8 — Inteligência semântica revisável

O dicionário técnico local expande abreviações por token inteiro, sem substituir palavras ambíguas como CORR ou MOT. O texto SAP é preservado; texto normalizado, expansões e sintomas explicitamente negados ficam na trilha auditável. Negação explícita de vazamento/trinca/etc. não cria indício de falha; ausência de pressão continua sendo sintoma. Fuse.js 7.1.0 sugere grafias somente na revisão individual, sem aplicar automaticamente; Snowball (snowball-stemmers 0.6.0, português) agrupa variantes por radical na fila sem sistema inequívoco. A aba Revisão semântica permite localizar OS por número, editar natureza/sistema/componente/sintoma/intervenção com justificativa, preservar a classificação automática e restaurá-la. A revisão atualiza o registro e a projeção SQL da sessão; exporte o recorte XLSX para conservar decisões (sem persistência ou reimportação automática das revisões). O motor mantém inferências prudentes, sem alegar causa raiz.

O cliente Arrow/DuckDB v0.8 roda em Worker de módulo separado, com um Worker interno do motor WASM, porque Arrow 17 usa geração dinâmica de código que a CSP do documento proíbe. A página mantém `script-src 'self' 'wasm-unsafe-eval'`, sem `unsafe-eval`. Os Workers são arquivos locais servidos pelo Pages (a CSP do documento não é automaticamente a CSP dos Workers externos). Os testes de navegador bloqueiam requisições externas; o motor usa apenas consultas parametrizadas e extensões automáticas desativadas.

## v0.9 — Engenharia estatística

Nova aba com cinco análises, computadas em Worker dedicado sobre o recorte atual, após upload e revisões semânticas. Não há nova dependência estatística externa: fórmulas explícitas e testes sintéticos permitem auditar os estimadores. ECharts continua responsável pelos gráficos.

- **Custos / outliers:** média, desvio padrão amostral (n−1), quartis e P90 por interpolação linear, IQR e cercas de Tukey (Q1−1,5×IQR e Q3+1,5×IQR). Mínimo configurável de 8/15/30 valores. Bigodes são extremos observados dentro das cercas. Grupos de diferentes moedas nunca são combinados; ausências não viram zero; negativos/estornos permanecem. Grupos pequenos não recebem sinalização de outliers. A tabela identifica OS, descrição, valor e fonte; os pontos do gráfico podem ser amostrados, a tabela e o cálculo usam todos os valores válidos.
- **Correlação:** Pearson e Spearman entre custos planejado e real da mesma OS, por moeda, mínimo 10 pares e variância não nula, empates por posto médio. Gráfico de dispersão com até 1.500 pontos; coeficientes usam todos os pares válidos. Não há inferência causal.
- **Tendência:** contagem por mês da data global escolhida; meses sem observações são nulos. Primeiro e último mês são sinalizados como possivelmente parciais e excluídos da regressão linear; inclinação em OS/mês somente com seis meses internos observados. Média móvel exige três meses internos consecutivos observados. Cobertura integral não é comprovada; não é previsão.
- **Recorrência:** intervalo calendário entre pares consecutivos de OS com ativo, sistema e sintoma coincidentes no recorte e na janela global. Mesmo dia é separado; distribuição, mediana e P90 são condicionados à janela, não representam MTBF ou vida física.
- **Famílias:** volume, participação de indícios não cancelados sobre todas as OS da família, ativos identificados e matriz sistema × família. Não há normalização por exposição em horas ou frota completa, nem classificação de confiabilidade.
- **Exportação:** XLSX de resultados estatísticos com metodologia/filtros, tabelas integrais e rastreabilidade quando aplicável. Sem dados de exemplo ou persistência. O benchmark existente mede ETL, não ganho de velocidade dos novos gráficos.


### v1.0 — Ordens, notas e reservas (IW39 + IW29 + MB24)

Na página `analytics.html`, carregue IW39 e opcionalmente IW29 e um único
snapshot MB24 na mesma seleção. O reconhecimento usa cabeçalhos, não nomes de arquivo.
Os dados continuam exclusivamente em memória local. A carga substitui a sessão.

- **Notas / backlog:** ID único de nota, status SAP original, prioridade, idade documental
  em relação à data escolhida e vínculo via IW29 e referência inversa da IW39.
  O universo pode ser as OS filtradas, toda a carga ou notas sem vínculo; os dois
  últimos ignoram os filtros de OS explicitamente. Não se presume que toda nota
  histórica pertença ao backlog ativo.
- **Reservas / materiais:** cada linha original é preservada, inclusive possíveis
  duplicatas quando não existe posição de reserva. Um único snapshot MB24 é aceito
  para evitar a sobreposição não verificável de extrações. Estados exclusivos:
  eliminada, registro final, saldo aberto com/sem movimento permitido, saldo zero
  sem indicação de encerramento, revisão. Quantidade necessária, reduzida,
  diferença e quantidade em UM de registro são campos distintos. A diferença
  é confrontada com necessária menos reduzida. Quantidade em UM de registro não
  é retirada física. A visão agregada soma somente saldos abertos por material
  e unidade (sem mesclar unidades).
- **Ordens × notas × reservas:** uma linha por ordem, relação por chave SAP
  (zeros de preenchimento não impedem o vínculo), pares únicos nota–ordem e
  reservas pré-agrupadas por OS. A classificação de OS ativa conserva ABER/LIB/MOME
  e a precedência de NEXE/ENCE/ENTE. Nenhum custo é multiplicado por junção.
- **Exportação:** abas separadas por granularidade, ponte de vínculos, cruzamento
  por OS e auditoria. A exportação relacional segue a seleção do seu painel.
  O exportador geral segue o recorte de OS. A qualidade destaca registros sem
  vínculo, duplicatas e inconsistências.

Saldo em reserva não demonstra falta de estoque, entrega física, disponibilidade
ou prontidão do serviço. Estes indicadores exigem dados de estoque e movimentos.
As datas de diferentes extrações podem não coincidir; use snapshots alinhados.
A consulta DuckDB da v0.9 permanece no grão de ordem; o cruzamento relacional
é montado em memória, com índices de chaves e semijunções.


### v1.1 — Classificação multifonte e inteligência de materiais

A classificação automática considera o texto da IW39, as notas vinculadas da
IW29, as descrições e códigos MB24 e, opcionalmente, a planilha de kits local
(abas FROTAS com TAG/FROTA e KITS PMS com FROTA/PM/COD SAP/DESCRIÇÃO/QUANTIDADE).
Não há BOM, códigos de material, registros reais ou modelos corporativos embutidos.

- A natureza **Corretiva declarada** reconhece texto corretivo explícito sem
  confundi-lo com indício de falha. Novos termos e abreviações cobrem sistemas,
  componentes e ações; grafias corrigidas permanecem auditáveis.
- A MB24 constitui evidência do escopo provável: linha eliminada com redução
  positiva em histórico não é descartada; eliminação sem redução em OS
  encerrada é evidência secundária, não preenche classificação sozinha;
  cancelamentos preservam intenção e não recebem inferências de execução.
  Redução não é confirmação de consumo físico.
- O classificador privilegia componentes específicos, separa consumíveis
  genéricos e não infere substituição de uma montagem a partir de um kit
  auxiliar. Conflitos não sobrescrevem texto explícito. Ordens com vários
  sistemas de materiais preservam essa multiplicidade.
- Notas com texto idêntico ao da OS não contam como corroboracão independente;
  natureza, sistema, componente, sintoma e ação da nota podem preencher lacunas
  quando não há conflito. As negações explícitas não são convertidas em falhas.
- A assinatura de preventiva por frota usa códigos distintos: pelo menos três
  itens coincidentes, 80% do kit e 70% dos itens da ordem. Não compara UMs ou
  quantidades nem confirma execução. Empates de intervalo são exibidos.
- Associação histórica local por família e código: apenas ordens encerradas
  com sistema explícito no texto, sem conflito; no mínimo oito ordens
  concordantes, proporção de concordância de 90% e dois ativos distintos.
  Para preencher um sistema ausente, exige dois códigos concordantes ou um
  código com pelo menos vinte ordens concordantes e 95% de concordância.
  Não treina com suas próprias inferências, não transmite o modelo e não
  interpreta a proporção como acurácia clínica ou probabilidade calibrada.
- Em Inteligência multifonte, os indicadores antes/depois comparam o
  classificador textual desta versão ao cruzamento das fontes no mesmo
  recorte. Há visões de ordens enriquecidas, conflitos, kits e materiais
  ainda pendentes. Os filtros gerais e a consulta SQL suportam confiança,
  contexto da OS e escopo material. A exportação geral inclui as evidências
  MB24/IW29 em abas separadas, além da assinatura de kits, quando carregadas.

Os dados e o modelo ficam em memória no navegador. A classificação não
substitui a revisão técnica, o histórico de movimentos ou a comprovação de
execução. A interpretação de reserva para aprovisionamento permanece
independente da interpretação de escopo histórico.


### v1.1.1 — Atividade provável e contexto administrativo

- Nomenclaturas explícitas de fluidos, elementos filtrantes e sinalização
  ampliam o reconhecimento do escopo MB24. Líquido de arrefecimento
  identifica o sistema, não o radiador como componente interveniente.
- Para filtros, fluidos específicos e a combinação dos dois, quando o campo
  de ação está vazio e não há conflito, a intervenção recebe uma família
  de serviço rotulada **(provável MB24)**. Não se presume troca, quantidade
  instalada ou consumo físico. A reserva em ordem ativa continua indicando
  escopo previsto, não execução; cancelamentos não recebem esta inferência.
- Com natureza ainda não classificada e sem conflito ou indicação técnica
  de natureza, PM01 + atividade 001 pode identificar **Corretiva provável
  (SAP)**, conforme convenção local. É uma regra administrativa de baixa
  confiança, não confirma corretiva efetivamente realizada nem sintoma.
  Não substitui natureza obtida de texto, nota, material ou kit; não se
  aplica a OS cancelada ou com atividade diferente. Permanece na fila de
  revisão técnica e aparece como categoria independente no filtro e no
  painel, sem entrar no indicador de indícios de falha.
- O painel multifonte mostra também lacunas de intervenção e quantidade
  de corretivas administrativas prováveis. A melhora de cobertura não é
  medida de acurácia; não confundir preenchimento de natureza administrativa
  com identificação técnica do serviço.
