# Gestão ORL — regras do projeto (leia antes de qualquer mudança)

App de gestão da ORL Construtora. A tela inicial mostra os setores (Diretoria, Comercial, Engenharia, Licitações, Obras, Financeiro, Administrativo) liberados para o usuário.
- **Licitações:** módulo completo (Lei 14.133/2021): editais, checklist de habilitação, documentos com validade, índices contábeis e análise por IA.
- **Obras:** cada obra (ex.: OBRA 001 – Reforma Comercial) tem 12 seções: Documentos, Projetos, Orçamentos e Aditivos, Quantitativos, ARTs, Cronograma, Materiais, Equipe, Medições, Diário de obra, Financeiro e Qualidade e SST. Os registros ficam na aba `ObraItens` e os anexos em `Arquivos`.
- **Diretoria, Comercial, Engenharia, Financeiro, Administrativo:** ainda em construção.
- **Acesso master:** cadastro de usuários (nome + código de 6 dígitos), com setores e obras ligados ou desligados por usuário.

## Onde o app vive
- **Front-end:** PWA em HTML/CSS/JS puro, num arquivo só (`index.html`), publicado no **GitHub Pages** (repositório público).
- **Backend:** Google Apps Script + Google Sheets (planilha "ORL - Licitações - Base"). Os arquivos (editais, certidões, balanços) ficam numa pasta privada do Google Drive ("ORL Licitações - Arquivos").
- **IA no app:** Gemini (chave gratuita do Google AI Studio), chamado só pelo Apps Script. Ele lê editais, certidões e balanços e responde perguntas rápidas.
- **Claude:** trabalha fora do app. Edita este repositório e responde os pedidos da aba `Diario` da planilha pelo conector Google Sheets.
- O acesso ao app é feito com a URL `/exec` do Apps Script + TOKEN + **código do usuário**, digitados no aparelho (nunca no código).
- **Permissões são aplicadas no Apps Script** (`usuario_`, `podeLer_`, `podeEscrever_`, `podeEditarMod_`): o backend filtra o que cada código pode ver e alterar. A tela só esconde; quem protege é o backend. Nunca mover essa checagem para o front-end.

## Arquivos
| Arquivo | Função |
|---|---|
| `index.html` | App inteiro (HTML, CSS e JS). Contém `APP_VERSAO`. |
| `sw.js` | Service worker (rede primeiro). Contém `VERSAO`. |
| `versao.json` | Versão publicada. O app compara com `APP_VERSAO` e se atualiza sozinho. |
| `manifest.json`, `logo.png`, `favicon.png`, `icon-192.png`, `icon-512.png` | PWA e identidade visual (vermelho `#b51a21`, cinza `#25272a`). |
| `apps-script/Codigo.gs`, `apps-script/appsscript.json` | Backend. Publicado automaticamente pelo GitHub Actions. |
| `.github/workflows/apps-script.yml` | Publica o backend no Apps Script a cada mudança em `apps-script/`. |
| `testes/verificar.js` | Testes estáticos. Rodar antes de toda publicação. |
| `testes/navegador.py` | Teste no navegador sem tela (Playwright, com backend simulado). |
| `ROTINA.md` | Instruções das tarefas agendadas (diária e semanal). |
| `LEIAME.md` | Implantação passo a passo. |

## Recursos que NÃO podem ser removidos
- Login por URL + TOKEN + código do usuário; usuário desativado ou código trocado é desconectado na próxima sincronização.
- Tela inicial por setores; Acesso master (usuários, códigos gerados ou definidos pelo master — sempre 6 números —, setores e obras por usuário; master não pode desativar a si mesmo).
- Obras com as 12 seções, registros com anexos/fotos e totais (Financeiro: receitas, despesas, saldo).
- Medições: valor do contrato atualizado = valor_contrato da obra + Orçamentos do tipo Aditivo, Cotação ou Composição com status Aprovado + itens de Medições do tipo Aditivo. Aditivos não contam como medido nem recebido. Mostra medido acumulado e %, recebido (valor_recebido ou status Paga), a receber e saldo a medir; o PDF traz a composição do contrato.
- PDFs: extrato financeiro e extrato de medições (com período), diário de obra de um dia ou período (com fotos). Logos por obra (Editar obra): `logo_arquivo_id` = segunda marca da ORL (ex.: ORL Acústica), ao lado da logo da ORL à esquerda; `logo_cliente_arquivo_id` = logo do cliente, no canto direito do cabeçalho de todos os PDFs da obra. jsPDF carregado sob demanda (cdnjs, reserva jsdelivr).
- Permissão "só ver" por setor (coluna `leitura` em Usuarios): o backend recusa gravações; o app esconde botões (classe `ed`) e abre formulários sem edição. PDFs e consultas continuam liberados.
- Sem exportação de backup pelo app (os dados ficam só na planilha).
- Painel com prazos, documentos vencidos/vencendo, funil e taxa de vitória.
- Licitações: cadastro, status, histórico, exportação .ics, abas Dados / Análise / Checklist / Arquivos / Econ.-financeira / Histórico.
- Nova licitação por upload do edital com preenchimento automático pela IA.
- Checklist com base nos arts. 62–70 da Lei 14.133 e alerta de documento que vence antes da sessão.
- Documentos: lista padrão, upload (único e em lote) com leitura de validade pela IA, versões dos arquivos, alertas.
- Índices: LG, LC, SG, PL, leitura do balanço pela IA, verificação "atende / não atende" por edital.
- Diário com o Claude (pedidos e respostas) e Pergunta rápida (Gemini).
- Atualização automática por versão (checa ao abrir, ao voltar para o app e a cada 3 min; recarrega por endereço novo `?v=` e o service worker busca sempre com `cache:'no-cache'`), botão "Atualizar app agora" em Configurações; alerta diário por e-mail (`alertaDiario`).

## Regras
1. **Repositório público:** nada de dados pessoais, nomes de pessoas, CPF, endereços, fotos, tokens, chaves, URL `/exec` ou ID da planilha no código. Dados sensíveis ficam só na planilha ou no Drive.
2. **Nada de material protegido por direitos autorais.** Editais são documentos públicos, mas não devem ir para o repositório.
3. **Planilha:** o Claude só pode **ACRESCENTAR linhas na aba `Diario`**. Nunca apagar nem alterar nenhuma célula, em nenhuma aba. A aba `Usuarios` tem os códigos de acesso: nunca copiar códigos para o Diário, para o repositório ou para respostas.
4. **Apps Script:** `apps-script/Codigo.gs` + `apps-script/appsscript.json` são a fonte do backend. Ao fazer push de mudanças em `apps-script/`, o GitHub Actions (`.github/workflows/apps-script.yml`) roda os testes, envia o código (clasp) e atualiza a **mesma** implantação (a URL /exec não muda). Confira a aba Actions depois do push; se falhar, avise o responsável. Se uma mudança exigir novas permissões do Google (novo serviço), avise: será preciso autorizar à mão uma vez no editor.
5. **Versão:** toda publicação sobe a versão nos **três** lugares: `APP_VERSAO` (index.html), `VERSAO` (sw.js) e `versao.json` (com data e notas).
6. **Testes antes de publicar:** `node testes/verificar.js` e `python3 testes/navegador.py` (para os PDFs, instale `jspdf@2.5.1` e `jspdf-autotable@3.8.2` com npm e aponte `PDF_DEPS` para a pasta node_modules).
   Botões que alteram dados recebem a classe `ed` (somem no modo só ver). Só faça commit/push se passarem.
7. **Mudanças grandes:** explique o plano antes e espere o "pode aplicar". Depois de publicar, diga como testar.
8. Quando uma regra ou recurso mudar, **atualize este CLAUDE.md** no mesmo commit.
9. Textos do app e do Diário em português do Brasil. Citar a Lei 14.133/2021 e o TCU quando útil e lembrar que o edital prevalece.

## Aba Diario (formato para acrescentar linhas)
Colunas na ordem A–I: `id | data | licitacao_id | autor | tipo | texto | ref_id | criado_em | atualizado_em`
- Pedido (criado pelo app): `autor` = nome do usuário que pediu, `tipo = Pedido`.
- Resposta do Claude: `id = cl-AAAAMMDD-HHMM-n`, `data = AAAA-MM-DD`, `licitacao_id` = o mesmo do pedido, `autor = Claude`, `tipo = Resposta`, `texto` em markdown curto, `ref_id = id do pedido`, `criado_em` = data e hora ISO.
- Texto do Claude sem pedido (relatório, alerta): `tipo = Relatório semanal` ou `Alerta`, `ref_id` vazio.
- Um pedido está pendente enquanto não existir linha do Claude com `ref_id` igual ao id dele.
- Limite de célula: 49.000 caracteres. Para textos maiores, divida em mais de uma linha com o mesmo `ref_id`.
- Fotos do Diário de obra: botões "📷 Tirar foto" (input com capture=environment, sem multiple — com multiple o Android esconde a câmera) e "🖼️ Galeria / arquivos". Cada foto ganha coordenadas (GPS do EXIF; se não houver e a foto for recente, localização do aparelho), carimbo de data/hora/coordenadas/obra na imagem e colunas `lat`, `lng`, `foto_em` em Arquivos; o PDF do diário mostra a legenda com coordenadas (link para o mapa).
