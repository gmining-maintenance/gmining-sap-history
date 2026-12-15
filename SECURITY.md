# Segurança e segregação dos dados

O código é público, mas **nenhuma exportação operacional, cadastro de equipamento real, nota, ordem, reserva, custo ou informação pessoal** deve ir para GitHub, PRs, Issues, imagens, logs ou testes.

O HTML realiza processamento em memória depois do upload manual e não possui API de upload, banco de dados, cookies, localStorage ou telemetria. Downloads do navegador ficam sob responsabilidade do usuário no ambiente corporativo autorizado.

**Atenção à cadeia de suprimento:** o leitor XLSX é carregado de CDN público. Ainda que o código próprio não envie dados, JavaScript de terceiros executado na mesma página tem acesso aos dados carregados. Para bases confidenciais, use somente após aprovação da TI, com biblioteca vendorizada/auditada, pinagem de integridade e execução preferencialmente sem rede. CSV funciona sem a biblioteca. Não colocar arquivos reais na pasta pública do GitHub Pages.

Se dados reais forem versionados por engano, remover o arquivo em um novo commit **não** apaga o histórico. Interromper publicação, seguir plano corporativo de resposta, avaliar exposição e limpar histórico com procedimento formal.

## v0.7

O site publicado serve as bibliotecas do próprio domínio, geradas pelo build com versões diretas fixadas. A página analytics aplica CSP de mesma origem (inclusive Worker e WASM) e não utiliza extensões remotas nem SQL fornecido pelo usuário. O banco DuckDB é em memória; limpar a sessão encerra os Workers e descarta as referências. O manifesto vendor/manifest.json registra versões e SHA-256 dos arquivos gerados, não substitui auditoria independente nem bloqueio de dependências transitivas. A versão standalone precisa da pasta vendor para Excel. A aprovação de TI continua necessária para dados restritos. O script original de terceiros não é mais carregado de CDN no navegador.

### Isolamento Arrow/DuckDB (v0.8)

A CSP do documento continua sem `unsafe-eval`. O cliente Arrow executa em Worker de módulo separado, pois Arrow 17 usa código dinâmico internamente. Workers externos têm sua própria política de resposta HTTP; o Pages não permite configurar cabeçalhos CSP específicos neste projeto. A aplicação usa dependências locais fixadas, nenhuma SQL livre e desativa autoinstall/autoload de extensões. O teste sintético intercepta e bloqueia rede externa. Isso não constitui sandbox de segurança integral contra dependência comprometida; aprovação de TI segue obrigatória.
