# Gestão ORL — implantação

O app segue o mesmo modelo do Trilha do Saber:

- **Site:** PWA no GitHub Pages (repositório público).
- **Dados:** Apps Script com uma planilha Google. Os arquivos ficam numa pasta privada do Drive.
- **IA no app:** Gemini (chave gratuita), chamado pelo Apps Script. Lê editais, certidões e balanços e responde perguntas rápidas.
- **Claude:** pelo repositório (código) e pela aba `Diario` da planilha (pedidos e respostas). Ele só acrescenta linhas.

## 1. Chave gratuita do Gemini
1. Acesse **aistudio.google.com** com sua conta Google.
2. **Get API key › Create API key** (pode criar num projeto novo). Copie a chave (`AIza...`).

## 2. Planilha + Apps Script
1. Crie uma planilha nova no Drive: **ORL - Licitações - Base**.
2. **Extensões › Apps Script** › apague o conteúdo › cole todo o `apps-script/Codigo.gs` › salve (Ctrl+S).
3. **Configurações do projeto (engrenagem) › Propriedades do script › Adicionar**:
   - `GEMINI_API_KEY` = sua chave `AIza...`
4. No editor, escolha a função **setup** › **Executar** › autorize (**Avançado › Acessar projeto (não seguro) › Permitir**: o script é seu).
   - O *Registro de execução* mostra o **TOKEN** do app, o **código do usuário master** e o **ID da planilha**. Guarde os três.
   - Esqueceu o código master? Rode `mostrarMaster`.
5. Escolha **testarGemini** › **Executar**. Deve aparecer "OK, conectado" e o modelo em uso.
6. **Implantar › Nova implantação** › engrenagem › **App da Web**
   - Executar como: **Eu** · Quem pode acessar: **Qualquer pessoa** › **Implantar**
   - Copie a **URL** que termina em `/exec`.
7. Teste no navegador: `URL/exec?action=ping&token=TOKEN` deve responder `{"ok":true,...,"ia":true}`.
8. (Opcional) **Acionadores (relógio) › Adicionar acionador**: `alertaDiario`, baseado no tempo, diário, 7h–8h.

## 3. GitHub Pages
1. **New repository** › nome `licitacoes-orl` › **Public** › Create.
2. **uploading an existing file**: arraste **todo o conteúdo** da pasta (incluindo as pastas `apps-script` e `testes`) › **Commit changes**.
3. **Settings › Pages** › *Deploy from a branch* › `main` / `(root)` › Save.
4. Em 1–2 min: `https://SEU-USUARIO.github.io/licitacoes-orl/`

## 4. Primeiro acesso
1. Abra o endereço, cole a URL `/exec`, o TOKEN e o **código do usuário master** › **Entrar**.
2. Em **Acesso master**, crie os usuários (nome → código de 6 dígitos gerado na hora) e ligue os setores e as obras de cada um. Cada pessoa entra com a mesma URL e token, mais o código dela.
3. No celular: Chrome › ⋮ › **Adicionar à tela inicial**.
4. **Licitações › Documentos › Carregar lista padrão › Enviar vários** (certidões) · **Índices › + Balanço** · **Licitações › + Nova › Enviar o edital**.

## 5. Ligar o Claude (como no Trilha)
- Numa conversa com o Claude, conecte o repositório `licitacoes-orl`. A partir daí o Claude edita, testa (`node testes/verificar.js` e `python3 testes/navegador.py`), sobe a versão e faz commit e push. O Pages publica sozinho e o app se atualiza nos aparelhos.
- Conecte o **Google Sheets** no Claude e informe o **ID da planilha** para as tarefas agendadas (`ROTINA.md`):
  - **diária (noite):** responde os pedidos do Diário e manda alertas;
  - **semanal (domingo):** relatório da carteira.
- Regras do projeto: `CLAUDE.md`.

## 6. Publicação automática (Claude altera GitHub e Apps Script sozinho)
**A) Acesso do Claude ao repositório**
1. Repositório › **Settings › Collaborators › Add people** › `trilha-do-saber` (a conta do GitHub ligada ao Claude).
2. Entre no GitHub com essa conta e aceite o convite.

**B) GitHub publica o Apps Script (uma vez só, ~10 min, no computador)**
1. Com a conta orlconstrutora, abra **script.google.com/home/usersettings** e **ative** a "API do Google Apps Script".
2. Instale o **Node.js LTS** (nodejs.org) se ainda não tiver.
3. Abra o **Prompt de Comando** e rode: `npx @google/clasp@2.4.2 login`
   - Abre o navegador › entre com **orlconstrutora@gmail.com** › **Permitir**. Aparece "Authorization successful".
4. Abra no Bloco de Notas o arquivo `C:\Users\SEU_USUARIO\.clasprc.json` e copie todo o conteúdo.
5. No repositório: **Settings › Secrets and variables › Actions › New repository secret**. Crie três:
   - `CLASPRC_JSON` = o conteúdo copiado no passo 4
   - `SCRIPT_ID` = Apps Script › Configurações do projeto (engrenagem) › **ID do script**
   - `DEPLOYMENT_ID` = Apps Script › Implantar › Gerenciar implantações › **ID da implantação** (começa com `AKfycb`)
6. Teste: aba **Actions** › "Publicar Apps Script" › **Run workflow**. Ficando verde, está ligado.

Os segredos ficam criptografados no GitHub: não aparecem no código nem para quem vê o repositório público. Depois disso, apague o `.clasprc.json` do computador se quiser.

## Atualizações
- **Código do site:** o Claude publica pelo repositório (ou você faz upload por cima). A versão sobe em `index.html`, `sw.js` e `versao.json`, e os aparelhos atualizam sozinhos.
- **Atualizando da versão 2 (só Licitações) para a 3 (Gestão ORL):** cole o novo `Codigo.gs`, rode **setup** (cria as abas Usuarios, Obras e ObraItens, o usuário master e a OBRA 001) e publique uma **Nova versão**. Em cada aparelho, entre de novo informando o código do usuário.
- **`apps-script/Codigo.gs`:** com a publicação automática ligada (seção 6), sai sozinho a cada push. Sem ela, à mão: Cole no editor, rode **setup** (só acrescenta colunas e abas) e vá em **Implantar › Gerenciar implantações › Editar › Nova versão**. A URL continua a mesma.

## Limites e custos
- Tudo gratuito: GitHub Pages, Google e o Gemini no nível gratuito. O uso do Claude entra no seu plano.
- O nível gratuito do Gemini tem limite de pedidos por minuto e por dia. Ao estourar, o app avisa para tentar de novo em 1 minuto.
- No nível gratuito, o Google pode usar o conteúdo enviado para melhorar os produtos dele. Editais são públicos. Para balanços e documentos com dados sensíveis, considere preencher à mão.
- Arquivos de até 40 MB por envio. A leitura pela IA ajuda, mas o edital sempre prevalece.
