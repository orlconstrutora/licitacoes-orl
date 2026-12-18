# ORL Licitações — regras do projeto (leia antes de qualquer mudança)

App da ORL Construtora para organizar licitações públicas (Lei 14.133/2021): editais, checklist de habilitação, documentos com validade, índices contábeis e análise por IA.

## Onde o app vive
- **Front-end:** PWA em HTML/CSS/JS puro, num arquivo só (`index.html`), publicado no **GitHub Pages** (repositório público).
- **Backend:** Google Apps Script + Google Sheets (planilha "ORL - Licitações - Base"). Os arquivos (editais, certidões, balanços) ficam numa pasta privada do Google Drive ("ORL Licitações - Arquivos").
- **IA no app:** Gemini (chave gratuita do Google AI Studio), chamado só pelo Apps Script. Ele lê editais, certidões e balanços e responde perguntas rápidas.
- **Claude:** trabalha fora do app. Edita este repositório e responde os pedidos da aba `Diario` da planilha pelo conector Google Sheets.
- O acesso ao app é feito com a URL `/exec` do Apps Script + TOKEN, digitados no aparelho (nunca no código).

## Arquivos
| Arquivo | Função |
|---|---|
| `index.html` | App inteiro (HTML, CSS e JS). Contém `APP_VERSAO`. |
| `sw.js` | Service worker (rede primeiro). Contém `VERSAO`. |
| `versao.json` | Versão publicada. O app compara com `APP_VERSAO` e se atualiza sozinho. |
| `manifest.json`, `logo.png`, `favicon.png`, `icon-192.png`, `icon-512.png` | PWA e identidade visual (vermelho `#b51a21`, cinza `#25272a`). |
| `apps-script/Codigo.gs` | Cópia de referência do backend. |
| `testes/verificar.js` | Testes estáticos. Rodar antes de toda publicação. |
| `testes/navegador.py` | Teste no navegador sem tela (Playwright, com backend simulado). |
| `ROTINA.md` | Instruções das tarefas agendadas (diária e semanal). |
| `LEIAME.md` | Implantação passo a passo. |

## Recursos que NÃO podem ser removidos
- Login por URL + TOKEN e sincronização com a planilha.
- Painel com prazos, documentos vencidos/vencendo, funil e taxa de vitória.
- Licitações: cadastro, status, histórico, exportação .ics, abas Dados / Análise / Checklist / Arquivos / Econ.-financeira / Histórico.
- Nova licitação por upload do edital com preenchimento automático pela IA.
- Checklist com base nos arts. 62–70 da Lei 14.133 e alerta de documento que vence antes da sessão.
- Documentos: lista padrão, upload (único e em lote) com leitura de validade pela IA, versões dos arquivos, alertas.
- Índices: LG, LC, SG, PL, leitura do balanço pela IA, verificação "atende / não atende" por edital.
- Diário com o Claude (pedidos e respostas) e Pergunta rápida (Gemini).
- Atualização automática por versão; alerta diário por e-mail (`alertaDiario`).

## Regras
1. **Repositório público:** nada de dados pessoais, nomes de pessoas, CPF, endereços, fotos, tokens, chaves, URL `/exec` ou ID da planilha no código. Dados sensíveis ficam só na planilha ou no Drive.
2. **Nada de material protegido por direitos autorais.** Editais são documentos públicos, mas não devem ir para o repositório.
3. **Planilha:** o Claude só pode **ACRESCENTAR linhas na aba `Diario`**. Nunca apagar nem alterar nenhuma célula, em nenhuma aba.
4. **Apps Script:** `apps-script/Codigo.gs` é só cópia. A reimplantação é sempre manual, feita pelo responsável (colar no editor, Implantar › Gerenciar implantações › Nova versão). Quando mudar o `Codigo.gs`, avise que precisa reimplantar.
5. **Versão:** toda publicação sobe a versão nos **três** lugares: `APP_VERSAO` (index.html), `VERSAO` (sw.js) e `versao.json` (com data e notas).
6. **Testes antes de publicar:** `node testes/verificar.js` e `python3 testes/navegador.py`. Só faça commit/push se passarem.
7. **Mudanças grandes:** explique o plano antes e espere o "pode aplicar". Depois de publicar, diga como testar.
8. Quando uma regra ou recurso mudar, **atualize este CLAUDE.md** no mesmo commit.
9. Textos do app e do Diário em português do Brasil. Citar a Lei 14.133/2021 e o TCU quando útil e lembrar que o edital prevalece.

## Aba Diario (formato para acrescentar linhas)
Colunas na ordem A–I: `id | data | licitacao_id | autor | tipo | texto | ref_id | criado_em | atualizado_em`
- Pedido do usuário (criado pelo app): `autor = Usuário`, `tipo = Pedido`.
- Resposta do Claude: `id = cl-AAAAMMDD-HHMM-n`, `data = AAAA-MM-DD`, `licitacao_id` = o mesmo do pedido, `autor = Claude`, `tipo = Resposta`, `texto` em markdown curto, `ref_id = id do pedido`, `criado_em` = data e hora ISO.
- Texto do Claude sem pedido (relatório, alerta): `tipo = Relatório semanal` ou `Alerta`, `ref_id` vazio.
- Um pedido está pendente enquanto não existir linha do Claude com `ref_id` igual ao id dele.
- Limite de célula: 49.000 caracteres. Para textos maiores, divida em mais de uma linha com o mesmo `ref_id`.
