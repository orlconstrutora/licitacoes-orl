/**
 * Gestão ORL — Codigo.gs (Google Apps Script + Google Sheets + Drive + Gemini)
 * ORL Construtora LTDA ME
 *
 * Fonte no repositório: apps-script/Codigo.gs. Publicado automaticamente pelo GitHub Actions
 * (.github/workflows/apps-script.yml) a cada mudança, mantendo a mesma URL /exec.
 *
 * IMPLANTAÇÃO
 * 1. Planilha Google nova ("ORL - Licitações - Base") > Extensões > Apps Script > cole este arquivo.
 * 2. Configurações do projeto (engrenagem) > Propriedades do script > adicione:
 *      GEMINI_API_KEY = AIza...            (chave gratuita do Google AI Studio)
 *      GEMINI_MODEL   = gemini-3.5-flash   (opcional; se não existir, o código tenta outros modelos)
 * 3. Execute  setup()  uma vez e autorize (Planilhas, Drive, serviços externos, e-mail).
 *    O TOKEN do app aparece no Registro de execução.
 * 4. Implantar > Nova implantação > App da Web | Executar como: Eu | Acesso: Qualquer pessoa.
 * 5. No app, informe a URL /exec, o TOKEN e o CÓDIGO DO USUÁRIO.
 *    O código do usuário master aparece no Registro do setup() (e em mostrarMaster()).
 *    Os demais usuários são criados no próprio app, em "Acesso master".
 *
 * Alterou o código? Implantar > Gerenciar implantações > Editar > Nova versão.
 *
 * DIVISÃO DE PAPÉIS
 * - Gemini (aqui no Apps Script): leitura imediata de editais, certidões e balanços + perguntas rápidas.
 * - Claude (fora do app, via conector Google Sheets): lê a planilha e responde os pedidos da aba Diario,
 *   SOMENTE acrescentando linhas. Nunca apaga nem altera dados.
 */

/* Perfil da empresa usado pela IA nas análises (edite à vontade). Sem dados pessoais: este arquivo fica em repositório público. */
const EMPRESA = [
  'ORL Construtora LTDA ME — construção civil e engenharia, porte ME, optante do Simples Nacional.',
  'Sede em Niterói/RJ; execução de obras principalmente no estado do RJ (Nova Iguaçu e região) e atuação no Paraná (Londrina, Curitiba).',
  'Registro no CREA-RJ; responsável técnico engenheiro civil e eletricista, com especialização em engenharia de segurança do trabalho.',
  'Experiência: reformas, reforço estrutural, coberturas, contenções, drenagem, instalações elétricas e fornecimento/instalação de painéis.',
  'Ponto sensível conhecido: índices econômico-financeiros e patrimônio líquido para editais de valor alto.'
].join('\n');

const SCHEMA = {
  Licitacoes: [
    'id', 'orgao', 'numero', 'processo', 'modalidade', 'criterio', 'regime', 'objeto',
    'cidade_uf', 'portal', 'link_edital', 'valor_estimado', 'prazo_execucao',
    'data_publicacao', 'data_esclarecimento', 'data_impugnacao', 'data_sessao', 'hora_sessao',
    'status', 'prioridade',
    'lg_min', 'lc_min', 'sg_min', 'pl_min_pct', 'capital_min_pct', 'garantia_proposta_pct',
    'visita_tecnica', 'data_visita', 'exig_tecnica', 'cota_me_epp',
    'valor_proposta', 'desconto_pct', 'colocacao', 'vencedor', 'valor_vencedor',
    'edital_arquivo_id', 'ia_resumo', 'ia_pontos_atencao', 'ia_parecer', 'ia_recomendacao', 'ia_analisado_em',
    'obs', 'criado_em', 'atualizado_em'
  ],
  Documentos: [
    'id', 'categoria', 'nome', 'orgao_emissor', 'numero', 'emissao', 'validade',
    'sem_validade', 'situacao', 'arquivo_id', 'link', 'obs', 'atualizado_em'
  ],
  Checklist: [
    'id', 'licitacao_id', 'categoria', 'item', 'base_legal', 'documento_id',
    'status', 'origem', 'obs', 'ordem', 'atualizado_em'
  ],
  Balancos: [
    'id', 'exercicio', 'ativo_circulante', 'realizavel_lp', 'ativo_total',
    'passivo_circulante', 'passivo_nao_circulante', 'patrimonio_liquido',
    'capital_social', 'receita_bruta', 'arquivo_id', 'link', 'obs', 'atualizado_em'
  ],
  Arquivos: [
    'id', 'licitacao_id', 'documento_id', 'balanco_id', 'obra_id', 'obra_item_id', 'tipo', 'nome', 'mime',
    'drive_id', 'url', 'tamanho', 'lat', 'lng', 'foto_em', 'enviado_em', 'atualizado_em'
  ],
  // Acesso: cada pessoa tem um código; modulos = lista separada por vírgula; obras = ids separados por vírgula ou *
  Usuarios: ['id', 'nome', 'codigo', 'ativo', 'master', 'modulos', 'leitura', 'obras', 'ultimo_acesso', 'criado_em', 'atualizado_em'],
  Obras: ['id', 'codigo', 'nome', 'cliente', 'endereco', 'cidade_uf', 'status', 'inicio', 'termino_previsto',
    'valor_contrato', 'responsavel', 'logo_arquivo_id', 'logo_cliente_arquivo_id', 'obs', 'criado_em', 'atualizado_em'],
  ObraItens: ['id', 'obra_id', 'secao', 'titulo', 'data', 'tipo', 'valor', 'quantidade', 'unidade', 'status',
    'responsavel', 'descricao', 'valor_recebido', 'data_recebimento', 'criado_por', 'criado_em', 'atualizado_em'],
  Historico: ['id', 'licitacao_id', 'data', 'evento', 'atualizado_em'],
  // Diario: pedidos do usuário e respostas do Claude. O Claude só ACRESCENTA linhas (autor = Claude).
  Diario: ['id', 'data', 'licitacao_id', 'autor', 'tipo', 'texto', 'ref_id', 'criado_em', 'atualizado_em']
};

/* Setores do app (chaves usadas nas permissões) */
const MODULOS = ['diretoria', 'comercial', 'engenharia', 'licitacoes', 'obras', 'financeiro', 'administrativo'];
const TABELA_MODULO = {
  Licitacoes: 'licitacoes', Documentos: 'licitacoes', Checklist: 'licitacoes', Balancos: 'licitacoes',
  Historico: 'licitacoes', Diario: 'licitacoes', Obras: 'obras', ObraItens: 'obras', Usuarios: 'master', Arquivos: '*'
};

/* Versão do backend (acompanha versao.json) */
const VERSAO_BACKEND = '3.5.0';

const CATS = ['Jurídica', 'Fiscal, social e trabalhista', 'Técnica', 'Econômico-financeira', 'Declarações', 'Outros'];

/* ================================================================== */
/* Setup                                                               */
/* ================================================================== */

/** Abre a planilha do app pelo ID (evita o erro "Planilha 0 não encontrada" da aba ativa). */
let __ss = null;
function ss_() {
  if (__ss) return __ss;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  try { const a = SpreadsheetApp.getActiveSpreadsheet(); if (a && id && a.getId() === id) return (__ss = a); } catch (e) {} // caminho rápido
  if (id) { try { return (__ss = SpreadsheetApp.openById(id)); } catch (e) {} }
  const ativa = SpreadsheetApp.getActiveSpreadsheet();
  if (!ativa) throw new Error('Abra o Apps Script pela planilha (Extensões > Apps Script) e rode setup().');
  const novoId = ativa.getId();
  props.setProperty('SHEET_ID', novoId);
  return (__ss = SpreadsheetApp.openById(novoId));
}

function setup() {
  const ss = ss_();
  Object.keys(SCHEMA).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    const current = sh.getLastColumn() > 0
      ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].filter(String) : [];
    const merged = current.slice();
    SCHEMA[name].forEach(h => { if (merged.indexOf(h) === -1) merged.push(h); });
    sh.getRange(1, 1, 1, merged.length).setValues([merged])
      .setFontWeight('bold').setBackground('#2b2b2b').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, Math.max(sh.getMaxRows(), 2), merged.length).setNumberFormat('@');
  });
  try {
    const def = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1');
    if (def && def.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(def);
  } catch (e) {} // aba padrão vazia: remover é só estética

  rootFolder_(); // cria a pasta no Drive
  // usuário master inicial e obra de exemplo
  if (!read_('Usuarios').some(u => String(u.master) === 'true')) {
    save_('Usuarios', { nome: 'Master', codigo: novoCodigo_(), ativo: 'true', master: 'true', modulos: MODULOS.join(','), obras: '*' });
  }
  if (!read_('Obras').length) save_('Obras', { codigo: '001', nome: 'Reforma Comercial', status: 'Em andamento' });
  // corrige códigos de obra gravados como número (ex.: 1 -> 001)
  read_('Obras').forEach(o => { if (/^\d{1,2}$/.test(String(o.codigo))) save_('Obras', { id: o.id, codigo: String(o.codigo).padStart(3, '0') }); });
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('TOKEN');
  if (!token) { token = Utilities.getUuid().replace(/-/g, '').slice(0, 24); props.setProperty('TOKEN', token); }
  Logger.log('TOKEN do app: ' + token);
  read_('Usuarios').filter(u => String(u.master) === 'true').forEach(u => Logger.log('Código do usuário master (' + u.nome + '): ' + u.codigo));
  Logger.log('Chave do Gemini configurada: ' + (props.getProperty('GEMINI_API_KEY') ? 'sim' : 'NÃO — adicione GEMINI_API_KEY'));
  Logger.log('ID desta planilha (para o conector do Claude): ' + ss.getId());
  return token;
}

/** Mostra no registro os usuários master e seus códigos (para recuperar o acesso). */
function mostrarMaster() {
  read_('Usuarios').filter(u => String(u.master) === 'true')
    .forEach(u => Logger.log(u.nome + ' — código ' + u.codigo + (String(u.ativo) === 'true' ? '' : ' (DESATIVADO)')));
}

function trocarToken() {
  const token = Utilities.getUuid().replace(/-/g, '').slice(0, 24);
  PropertiesService.getScriptProperties().setProperty('TOKEN', token);
  Logger.log('NOVO TOKEN: ' + token);
}

/** Teste rápido da chave do Gemini (rode no editor). */
function testarGemini() {
  Logger.log(iaText_('Responda apenas: OK, conectado.', [{ role: 'user', content: 'teste' }], 200));
  Logger.log('Modelo em uso: ' + (PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL_OK') || '?'));
}

/* ================================================================== */
/* HTTP                                                                */
/* ================================================================== */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!checkToken_(p.token)) return json_({ ok: false, error: 'Token inválido' });
  if (p.action === 'ping') return json_({ ok: true, app: 'Gestão ORL', versao: VERSAO_BACKEND, ia: !!apiKey_() });
  return json_({ ok: false, error: 'Use POST' });
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents || '{}'); }
  catch (err) { return json_({ ok: false, error: 'JSON inválido' }); }
  if (!checkToken_(b.token)) return json_({ ok: false, error: 'Token inválido' });
  try {
    const u = usuario_(b.usuario);
    const exigeLic = () => { if (!pode_(u, 'licitacoes')) throw new Error('Sem acesso ao setor Licitações.'); };
    const exigeLicEd = () => { exigeLic(); if (!podeEditarMod_(u, 'licitacoes')) throw new Error('Seu acesso a Licitações é somente leitura.'); };
    switch (b.action) {
      case 'ping':
        locked_(() => save_('Usuarios', { id: u.id, ultimo_acesso: new Date().toISOString() }));
        return json_({ ok: true, app: 'Gestão ORL', versao: VERSAO_BACKEND, ia: !!apiKey_(), me: me_(u) });
      case 'getAll':      return json_({ ok: true, data: getAll_(u), ia: !!apiKey_(), me: me_(u) });
      case 'save':        return json_({ ok: true, row: locked_(() => salvarComPermissao_(u, b.table, b.row)) });
      case 'saveMany':    return json_({ ok: true, rows: locked_(() => (b.rows || []).map(r => salvarComPermissao_(u, b.table, r))) });
      case 'delete':      return json_({ ok: true, deleted: locked_(() => excluirComPermissao_(u, b.table, b.id)) });
      case 'deleteWhere':
        if (['Checklist', 'Historico'].indexOf(b.table) === -1 || b.field !== 'licitacao_id') throw new Error('Operação não permitida.');
        exigeLicEd();
        return json_({ ok: true, deleted: locked_(() => deleteWhere_(b.table, b.field, b.value)) });

      case 'upload':      return json_(Object.assign({ ok: true }, upload_(u, b)));
      case 'getFile':     return json_(Object.assign({ ok: true }, getFile_(b.arquivo_id, u)));
      case 'deleteFile':  return json_({ ok: true, deleted: deleteFile_(b.arquivo_id, u) });

      case 'lerDocumento': exigeLicEd(); return json_(Object.assign({ ok: true }, lerDocumento_(b)));
      case 'lerBalanco':   exigeLicEd(); return json_(Object.assign({ ok: true }, lerBalanco_(b)));
      case 'lerEdital':    exigeLicEd(); return json_(Object.assign({ ok: true }, lerEdital_(b)));
      case 'chat':         exigeLic(); return json_({ ok: true, resposta: chat_(b) });
      default:             return json_({ ok: false, error: 'Ação desconhecida: ' + b.action });
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err), acesso: !!(err && err.acesso) });
  }
}

/* ================================================================== */
/* Usuários e permissões                                               */
/* ================================================================== */

function lista_(v) { return String(v || '').split(',').map(x => x.trim()).filter(String); }
function erroAcesso_(msg) { const e = new Error(msg); e.acesso = true; return e; }

function novoCodigo_() {
  const usados = read_('Usuarios').map(u => String(u.codigo));
  for (let i = 0; i < 50; i++) {
    const c = String(Math.floor(100000 + Math.random() * 900000));
    if (usados.indexOf(c) === -1) return c;
  }
  throw new Error('Não foi possível gerar um código novo.');
}

function usuario_(codigo) {
  codigo = String(codigo || '').trim();
  if (!codigo) throw erroAcesso_('Informe o código do usuário.');
  const u = read_('Usuarios').find(x => String(x.codigo) === codigo);
  if (!u) throw erroAcesso_('Código de usuário não encontrado.');
  if (String(u.ativo) !== 'true') throw erroAcesso_('Usuário desativado. Fale com o administrador.');
  u.isMaster = String(u.master) === 'true';
  u.mods = u.isMaster ? MODULOS.slice() : lista_(u.modulos).filter(m => MODULOS.indexOf(m) > -1);
  u.obrasLib = (u.isMaster || String(u.obras).trim() === '*') ? '*' : lista_(u.obras);
  u.leit = u.isMaster ? [] : lista_(u.leitura).filter(m => MODULOS.indexOf(m) > -1);
  return u;
}
function me_(u) { return { id: u.id, nome: u.nome, master: u.isMaster, modulos: u.mods, leitura: u.leit, obras: u.obrasLib }; }
function podeEditarMod_(u, mod) { return pode_(u, mod) && (u.isMaster || u.leit.indexOf(mod) === -1); }
function pode_(u, mod) { return u.isMaster || u.mods.indexOf(mod) > -1; }
function podeObra_(u, obraId) { return pode_(u, 'obras') && (u.obrasLib === '*' || u.obrasLib.indexOf(String(obraId)) > -1); }

function podeLer_(u, table, row) {
  if (table === 'Usuarios') return u.isMaster;
  if (table === 'Obras') return podeObra_(u, row.id);
  if (table === 'ObraItens') return podeObra_(u, row.obra_id);
  if (table === 'Arquivos') return row.obra_id ? podeObra_(u, row.obra_id) : pode_(u, 'licitacoes');
  return pode_(u, TABELA_MODULO[table]);
}
function podeEscrever_(u, table, row) {
  if (table === 'Usuarios' || table === 'Obras') return u.isMaster;
  if (!podeLer_(u, table, row)) return false;
  const mod = table === 'Arquivos' ? (row.obra_id ? 'obras' : 'licitacoes') : TABELA_MODULO[table];
  return podeEditarMod_(u, mod); // "só ver" bloqueia qualquer gravação
}

function getAll_(u) {
  const o = {};
  Object.keys(SCHEMA).forEach(t => {
    if (t === 'Usuarios' && !u.isMaster) return;
    o[t] = read_(t).filter(r => podeLer_(u, t, r));
  });
  return o;
}

function salvarComPermissao_(u, table, row) {
  if (!row) throw new Error('Linha vazia');
  const atual = row.id ? find_(table, row.id) : null;
  if (atual && !podeEscrever_(u, table, atual)) throw new Error('Sem permissão para alterar este registro.');
  if (!podeEscrever_(u, table, Object.assign({}, atual || {}, row))) throw new Error('Sem permissão para este registro.');

  if (table === 'Usuarios') {
    if (!atual || row.codigo === '__novo__' || (row.codigo !== undefined && !String(row.codigo).trim())) row.codigo = novoCodigo_();
    if (row.codigo !== undefined && !/^\d{6}$/.test(String(row.codigo))) throw new Error('O código precisa ter exatamente 6 números.');
    if (row.codigo !== undefined && read_('Usuarios').some(x => String(x.codigo) === String(row.codigo) && x.id !== row.id))
      throw new Error('Este código já está em uso por outro usuário.');
    if (!atual) { if (row.ativo === undefined) row.ativo = 'true'; if (row.master === undefined) row.master = 'false'; }
    if (atual && atual.id === u.id && (row.ativo === 'false' || row.master === 'false'))
      throw new Error('Você não pode desativar nem tirar o acesso master do seu próprio usuário.');
  }
  if (table === 'ObraItens' && !atual) row.criado_por = u.nome;
  if (table === 'Diario' && !atual && !row.autor) row.autor = u.nome;
  return save_(table, row);
}

function excluirComPermissao_(u, table, id) {
  const atual = find_(table, id);
  if (!atual) return 0;
  if (!podeEscrever_(u, table, atual)) throw new Error('Sem permissão para excluir este registro.');
  if (table === 'Usuarios' && atual.id === u.id) throw new Error('Você não pode excluir o seu próprio usuário.');
  if (table === 'Obras') {
    if (read_('ObraItens').some(i => i.obra_id === id)) throw new Error('Esta obra tem registros. Mude o status para "Arquivada" em vez de excluir.');
  }
  return delete_(table, id);
}

/* ================================================================== */
/* Planilha                                                            */
/* ================================================================== */

function locked_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function checkToken_(t) {
  const token = PropertiesService.getScriptProperties().getProperty('TOKEN');
  return token && t && String(t) === token;
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
const __sheets = {}, __memo = {};
function sheet_(table) {
  if (!SCHEMA[table]) throw new Error('Tabela inválida: ' + table);
  if (__sheets[table]) return __sheets[table];
  const sh = __sheets[table] = ss_().getSheetByName(table);
  if (!sh) throw new Error('Aba não encontrada: ' + table + ' (rode setup())');
  return sh;
}
function headers_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String); }
function cell_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return v === null || v === undefined ? '' : v;
}
/** Lê a aba inteira numa só chamada (cabeçalho + dados) e guarda na memória desta execução. */
function read_(table) {
  if (!__memo[table]) {
    const sh = sheet_(table);
    const vals = sh.getDataRange().getValues();
    const h = (vals.shift() || []).map(String);
    __memo[table] = vals.filter(r => r[0] !== '' && r[0] !== null)
      .map(r => { const o = {}; h.forEach((k, i) => { if (k) o[k] = cell_(r[i]); }); return o; });
  }
  return __memo[table].map(r => Object.assign({}, r));
}
function invalida_(table) { delete __memo[table]; }

/** Garante que a aba tem todas as colunas do SCHEMA (acrescenta as novas no fim, sem rodar setup). */
function garanteColunas_(sh, table) {
  const h = headers_(sh);
  const falta = SCHEMA[table].filter(c => h.indexOf(c) === -1);
  if (!falta.length) return h;
  sh.getRange(1, h.length + 1, 1, falta.length).setValues([falta])
    .setFontWeight('bold').setBackground('#2b2b2b').setFontColor('#ffffff');
  sh.getRange(1, h.length + 1, sh.getMaxRows(), falta.length).setNumberFormat('@');
  return h.concat(falta);
}
function newId_() { return Utilities.getUuid().slice(0, 8) + Date.now().toString(36); }

function save_(table, row) {
  if (!row) throw new Error('Linha vazia');
  const sh = sheet_(table);
  const h = garanteColunas_(sh, table);
  invalida_(table);
  const now = new Date().toISOString();
  if (!row.id) row.id = newId_();
  if (h.indexOf('atualizado_em') > -1) row.atualizado_em = now;
  const last = sh.getLastRow();
  let rowIndex = -1;
  if (last >= 2) {
    const ids = sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0]));
    const i = ids.indexOf(String(row.id));
    if (i > -1) rowIndex = i + 2;
  }
  if (rowIndex === -1 && h.indexOf('criado_em') > -1 && !row.criado_em) row.criado_em = now;
  const existing = {};
  if (rowIndex > -1) {
    const vals = sh.getRange(rowIndex, 1, 1, h.length).getValues()[0];
    h.forEach((k, i) => existing[k] = cell_(vals[i]));
  }
  const merged = Object.assign({}, existing, row);
  const values = h.map(k => {
    let v = merged[k] === undefined || merged[k] === null ? '' : String(merged[k]);
    return v.length > 49000 ? v.slice(0, 49000) + '…' : v; // limite de célula
  });
  if (rowIndex > -1) sh.getRange(rowIndex, 1, 1, h.length).setNumberFormat('@').setValues([values]);
  else {
    // formata como texto ANTES de gravar (senão "001" vira 1 e datas viram número)
    const nova = sh.getLastRow() + 1;
    if (nova > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
    sh.getRange(nova, 1, 1, h.length).setNumberFormat('@').setValues([values]);
  }
  return merged;
}
function delete_(table, id) {
  invalida_(table);
  const sh = sheet_(table);
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues().map(r => String(r[0]));
  const i = ids.indexOf(String(id));
  if (i === -1) return 0;
  sh.deleteRow(i + 2);
  return 1;
}
function deleteWhere_(table, field, value) {
  invalida_(table);
  const sh = sheet_(table);
  const h = headers_(sh);
  const col = h.indexOf(field);
  if (col === -1) throw new Error('Campo inválido: ' + field);
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const vals = sh.getRange(2, col + 1, last - 1, 1).getValues();
  let n = 0;
  for (let i = vals.length - 1; i >= 0; i--) if (String(vals[i][0]) === String(value)) { sh.deleteRow(i + 2); n++; }
  return n;
}
function find_(table, id) { return read_(table).find(r => String(r.id) === String(id)) || null; }

/* ================================================================== */
/* Drive (arquivos)                                                    */
/* ================================================================== */

function rootFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ROOT_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('Gestão ORL - Arquivos');
  props.setProperty('ROOT_FOLDER', f.getId());
  return f;
}
function subFolder_(parent, name) {
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}
function folderFor_(tipo, licitacao_id, obra_id, secao) {
  const root = rootFolder_();
  if (obra_id) {
    const o = find_('Obras', obra_id);
    const nome = o ? ('Obra ' + [o.codigo, o.nome].filter(String).join(' - ')).replace(/[\/\\]/g, '-').slice(0, 90) : obra_id;
    const pasta = subFolder_(subFolder_(root, 'Obras'), nome);
    return secao ? subFolder_(pasta, secao) : pasta;
  }
  if (tipo === 'Documento') return subFolder_(root, 'Documentos de habilitação');
  if (tipo === 'Balanço') return subFolder_(root, 'Balanços');
  const lics = subFolder_(root, 'Licitações');
  if (!licitacao_id) return subFolder_(lics, '_sem licitação');
  const l = find_('Licitacoes', licitacao_id);
  const nome = l ? [l.orgao, l.numero].filter(String).join(' - ').replace(/[\/\\]/g, '-').slice(0, 90) || licitacao_id : licitacao_id;
  return subFolder_(lics, nome + ' [' + licitacao_id.slice(0, 6) + ']');
}

/** Salva o arquivo (base64) no Drive e registra na aba Arquivos. */
function salvarArquivo_(f, meta) {
  if (!f || !f.b64) throw new Error('Arquivo vazio');
  const bytes = Utilities.base64Decode(f.b64);
  const blob = Utilities.newBlob(bytes, f.mime || 'application/octet-stream', f.name || 'arquivo');
  const file = folderFor_(meta.tipo, meta.licitacao_id, meta.obra_id, meta.secao).createFile(blob);
  const row = {
    licitacao_id: meta.licitacao_id || '', documento_id: meta.documento_id || '', balanco_id: meta.balanco_id || '',
    obra_id: meta.obra_id || '', obra_item_id: meta.obra_item_id || '',
    tipo: meta.tipo || 'Outro', nome: f.name, mime: f.mime, drive_id: file.getId(), url: file.getUrl(),
    tamanho: String(bytes.length), enviado_em: new Date().toISOString(),
    lat: coord_(meta.lat, 90), lng: coord_(meta.lng, 180), foto_em: String(meta.foto_em || '').slice(0, 30)
  };
  return locked_(() => save_('Arquivos', row));
}

function coord_(v, max) {
  const n = Number(v);
  return (v === '' || v == null || isNaN(n) || Math.abs(n) > max) ? '' : n.toFixed(6);
}

function upload_(u, b) {
  if (!podeEscrever_(u, 'Arquivos', { obra_id: b.obra_id || '' }) || (b.obra_id && !podeObra_(u, b.obra_id))) throw new Error('Sem permissão para enviar arquivos aqui.');
  const arq = salvarArquivo_(b.file, b);
  return { arquivo: arq };
}

function getFile_(arquivo_id, u) {
  const a = find_('Arquivos', arquivo_id);
  if (!a) throw new Error('Arquivo não encontrado');
  if (u && !podeLer_(u, 'Arquivos', a)) throw new Error('Sem permissão para este arquivo.');
  const blob = DriveApp.getFileById(a.drive_id).getBlob();
  return { nome: a.nome, mime: blob.getContentType(), b64: Utilities.base64Encode(blob.getBytes()) };
}

function deleteFile_(arquivo_id, u) {
  const a = find_('Arquivos', arquivo_id);
  if (!a) return 0;
  if (u && !podeEscrever_(u, 'Arquivos', a)) throw new Error('Sem permissão para excluir este arquivo.');
  try { DriveApp.getFileById(a.drive_id).setTrashed(true); } catch (e) {}
  return locked_(() => delete_('Arquivos', arquivo_id));
}

/* ================================================================== */
/* IA — Gemini (Google AI Studio)                                      */
/* ================================================================== */

function apiKey_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY'); }

/** Modelos tentados em ordem; o primeiro que funcionar fica memorizado em GEMINI_MODEL_OK. */
function modelos_() {
  const p = PropertiesService.getScriptProperties();
  const lista = [p.getProperty('GEMINI_MODEL'), p.getProperty('GEMINI_MODEL_OK'), 'gemini-3.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash'];
  return lista.filter((m, i) => m && lista.indexOf(m) === i);
}

/** Converte o formato interno de conteúdo para "parts" do Gemini. */
function toParts_(content) {
  if (typeof content === 'string') return [{ text: content }];
  return content.map(c => {
    if (c.type === 'text') return { text: c.text };
    if (c.type === 'document' || c.type === 'image') return { inline_data: { mime_type: c.source.media_type, data: c.source.data } };
    return { text: String(c.text || '') };
  });
}

/** Chamada ao Gemini. messages: [{role:'user'|'assistant', content}] */
function geminiCall_(system, messages, opts) {
  const key = apiKey_();
  if (!key) throw new Error('Chave do Gemini não configurada (propriedade GEMINI_API_KEY no Apps Script).');
  opts = opts || {};
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toParts_(m.content) })),
    generationConfig: { temperature: 0.2, maxOutputTokens: opts.maxTokens || 8192 }
  };
  if (opts.json) body.generationConfig.responseMimeType = 'application/json';

  let ultimoErro = '';
  const modelos = modelos_();
  for (let i = 0; i < modelos.length; i++) {
    const modelo = modelos[i];
    for (let tentativa = 0; tentativa < 2; tentativa++) {
      const r = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': key }, payload: JSON.stringify(body)
      });
      const code = r.getResponseCode();
      const txt = r.getContentText() || '{}';
      if (code === 200) {
        PropertiesService.getScriptProperties().setProperty('GEMINI_MODEL_OK', modelo);
        const j = JSON.parse(txt);
        const cand = (j.candidates || [])[0] || {};
        const out = ((cand.content && cand.content.parts) || []).filter(p => p.text && !p.thought).map(p => p.text).join('\n').trim();
        if (!out) throw new Error('O Gemini não devolveu texto (' + (cand.finishReason || (j.promptFeedback && j.promptFeedback.blockReason) || 'sem motivo') + ').');
        return { texto: out, truncado: cand.finishReason === 'MAX_TOKENS' };
      }
      let msg = txt.slice(0, 300);
      try { msg = JSON.parse(txt).error.message; } catch (e) {}
      ultimoErro = 'Gemini ' + code + ' (' + modelo + '): ' + msg;
      if (code === 429) throw new Error('Limite gratuito do Gemini atingido. Aguarde 1 minuto e tente de novo. ' + msg);
      if (code === 400 && body.generationConfig.responseMimeType && /responseMimeType|response_mime_type/i.test(msg)) {
        delete body.generationConfig.responseMimeType; continue; // repete sem o modo JSON
      }
      if (code === 503 || code === 500) { Utilities.sleep(3000); continue; }
      break; // 404 (modelo inexistente) e outros: tenta o próximo modelo
    }
  }
  throw new Error(ultimoErro || 'Falha ao chamar o Gemini.');
}

function parseJson_(t) {
  let s = String(t || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a > -1 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}

/** Extração estruturada: o esquema (formato JSON Schema) vai no prompt; a resposta é JSON. */
function iaJson_(system, content, tool, maxTokens) {
  const instr = '\n\nRESPONDA SOMENTE com um objeto JSON válido (sem texto antes ou depois) que siga este esquema. ' +
    'Campos sem informação: omita. Datas AAAA-MM-DD. Números sem separador de milhar e com ponto decimal.\n' +
    JSON.stringify(tool.input_schema);
  const parts = (typeof content === 'string' ? [{ type: 'text', text: content }] : content.slice());
  parts.push({ type: 'text', text: instr });
  const r = geminiCall_(system, [{ role: 'user', content: parts }], { json: true, maxTokens: Math.max(maxTokens || 8192, 8192) });
  let d;
  try { d = parseJson_(r.texto); }
  catch (e) { throw new Error('A IA devolveu uma resposta fora do formato' + (r.truncado ? ' (resposta cortada por tamanho; tente um PDF menor)' : '') + '. Tente novamente.'); }
  if (r.truncado) d._truncado = true;
  return d;
}
function iaText_(system, messages, maxTokens) {
  return geminiCall_(system, messages, { maxTokens: maxTokens || 8192 }).texto;
}

/** Bloco de conteúdo (PDF ou imagem) a partir de base64. */
function fileBlock_(b64, mime) {
  mime = String(mime || '').toLowerCase();
  if (mime === 'application/pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: b64 } };
  if (/^image\/(jpeg|png|gif|webp)$/.test(mime)) return { type: 'image', source: { type: 'base64', media_type: mime, data: b64 } };
  throw new Error('Para leitura pela IA envie PDF ou imagem (JPG/PNG). Recebido: ' + mime);
}
function blockFromArquivo_(arquivo_id) {
  const f = getFile_(arquivo_id);
  return fileBlock_(f.b64, f.mime);
}

function hoje_() { return Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'); }

/* ---------------- Ler documento de habilitação ---------------- */

function lerDocumento_(b) {
  // b.arquivo_id (já enviado) ou b.file (base64) ; b.documento_id opcional
  let arquivo = null;
  if (b.file) arquivo = salvarArquivo_(b.file, { tipo: 'Documento', documento_id: b.documento_id || '' });
  const arquivo_id = arquivo ? arquivo.id : b.arquivo_id;
  const block = b.file ? fileBlock_(b.file.b64, b.file.mime) : blockFromArquivo_(arquivo_id);

  const docs = read_('Documentos').map(d => ({ id: d.id, nome: d.nome, categoria: d.categoria }));
  const tool = {
    name: 'registrar_documento',
    description: 'Registra os dados lidos de uma certidão ou documento de habilitação.',
    input_schema: {
      type: 'object',
      properties: {
        documento_id: { type: 'string', description: 'id do documento da lista da ORL a que este arquivo corresponde; vazio se nenhum corresponder' },
        nome: { type: 'string', description: 'nome padronizado do documento, ex.: "CNDT — Débitos trabalhistas (TST)"' },
        categoria: { type: 'string', enum: CATS },
        orgao_emissor: { type: 'string' },
        numero: { type: 'string', description: 'número da certidão ou código de controle' },
        emissao: { type: 'string', description: 'data de emissão AAAA-MM-DD ou vazio' },
        validade: { type: 'string', description: 'data de validade AAAA-MM-DD; se o documento só traz prazo em dias, calcule a partir da emissão; vazio se não houver' },
        sem_validade: { type: 'boolean', description: 'true se o documento não tem prazo de validade (ex.: contrato social, CAT)' },
        situacao: { type: 'string', enum: ['Negativa', 'Positiva com efeitos de negativa', 'Positiva', 'Regular', 'Irregular', 'Não se aplica'] },
        titular_confere: { type: 'boolean', description: 'true se o documento está em nome da ORL Construtora (ou do responsável técnico, quando aplicável)' },
        observacao: { type: 'string', description: 'alertas curtos: documento positivo, de outra empresa, ilegível, vencido etc.' }
      },
      required: ['nome', 'categoria', 'sem_validade', 'situacao', 'observacao']
    }
  };
  const system = 'Você lê documentos de habilitação de licitações públicas brasileiras (Lei 14.133/2021) para a empresa abaixo e extrai dados com precisão. Hoje é ' + hoje_() + '. Nunca invente datas: se não estiver legível, deixe vazio e explique na observação.\n\nEMPRESA:\n' + EMPRESA;
  const content = [block, { type: 'text', text: 'Documentos já cadastrados pela ORL (escolha o correspondente, se houver):\n' + JSON.stringify(docs) + (b.documento_id ? '\nO usuário indicou que este arquivo é do documento id ' + b.documento_id + '.' : '') }];
  const dados = iaJson_(system, content, tool, 4096);
  if (b.documento_id) dados.documento_id = b.documento_id;
  return { dados, arquivo_id };
}

/* ---------------- Ler balanço ---------------- */

function lerBalanco_(b) {
  const arquivo = b.file ? salvarArquivo_(b.file, { tipo: 'Balanço' }) : null;
  const arquivo_id = arquivo ? arquivo.id : b.arquivo_id;
  const block = b.file ? fileBlock_(b.file.b64, b.file.mime) : blockFromArquivo_(arquivo_id);
  const num = { type: 'number' };
  const tool = {
    name: 'registrar_balanco',
    description: 'Registra os totais do balanço patrimonial (valores em reais, número puro).',
    input_schema: {
      type: 'object',
      properties: {
        exercicio: { type: 'string' }, ativo_circulante: num, realizavel_lp: num, ativo_total: num,
        passivo_circulante: num, passivo_nao_circulante: num, patrimonio_liquido: num, capital_social: num,
        receita_bruta: num, observacao: { type: 'string', description: 'inconsistências, ausência de assinatura do contador, termo de abertura/encerramento etc.' }
      },
      required: ['exercicio', 'observacao']
    }
  };
  const dados = iaJson_('Você é contador e extrai os totais do balanço patrimonial e da DRE de uma empresa brasileira. Use o exercício mais recente do documento. Se um valor não existir, omita o campo.', [block, { type: 'text', text: 'Extraia os totais.' }], tool, 4096);
  return { dados, arquivo_id };
}

/* ---------------- Ler edital ---------------- */

function lerEdital_(b) {
  // b.licitacao_id (opcional: cria se vazio), b.file (base64) ou b.arquivo_id
  const nova = !b.licitacao_id;
  const licId = nova ? locked_(() => save_('Licitacoes', { status: 'Triagem', prioridade: 'Média', orgao: '(lendo edital…)' })).id : b.licitacao_id;
  try { return lerEditalCore_(b, licId); }
  catch (err) {
    if (nova) locked_(() => { delete_('Licitacoes', licId); deleteWhere_('Arquivos', 'licitacao_id', licId); });
    throw err;
  }
}

function lerEditalCore_(b, licId) {
  let arquivo_id = b.arquivo_id;
  let block;
  if (b.file) {
    arquivo_id = salvarArquivo_(b.file, { tipo: 'Edital', licitacao_id: licId }).id;
    block = fileBlock_(b.file.b64, b.file.mime);
  } else block = blockFromArquivo_(arquivo_id);

  const docs = read_('Documentos').map(d => ({ id: d.id, nome: d.nome, validade: d.validade, sem_validade: d.sem_validade }));
  const bal = read_('Balancos').sort((x, y) => String(y.exercicio).localeCompare(String(x.exercicio)))[0] || null;
  const S = { type: 'string' }, N = { type: 'number' };
  const tool = {
    name: 'registrar_edital',
    description: 'Registra os dados do edital, o checklist de habilitação e a análise para a ORL.',
    input_schema: {
      type: 'object',
      properties: {
        orgao: S, numero: { type: 'string', description: 'número do edital, ex.: 012/2026' }, processo: S,
        modalidade: { type: 'string', enum: ['Concorrência', 'Pregão', 'Dispensa eletrônica', 'Dispensa', 'Inexigibilidade', 'Diálogo competitivo', 'Concurso', 'Leilão', 'Credenciamento', 'Tomada de preços (lei antiga)', 'Convite (lei antiga)', 'Cotação privada'] },
        criterio: { type: 'string', enum: ['Menor preço', 'Maior desconto', 'Técnica e preço', 'Melhor técnica ou conteúdo artístico', 'Maior retorno econômico', 'Maior lance'] },
        regime: { type: 'string', enum: ['Empreitada por preço unitário', 'Empreitada por preço global', 'Empreitada integral', 'Contratação por tarefa', 'Contratação integrada', 'Contratação semi-integrada', 'Fornecimento e prestação de serviço associado'] },
        objeto: S, cidade_uf: S, portal: { type: 'string', description: 'plataforma eletrônica da disputa' },
        valor_estimado: { type: 'number', description: 'valor estimado/orçado em reais; omita se sigiloso' },
        prazo_execucao: S,
        data_publicacao: { type: 'string', description: 'AAAA-MM-DD' }, data_esclarecimento: { type: 'string', description: 'AAAA-MM-DD — último dia para esclarecimento' },
        data_impugnacao: { type: 'string', description: 'AAAA-MM-DD — último dia para impugnação' },
        data_sessao: { type: 'string', description: 'AAAA-MM-DD' }, hora_sessao: { type: 'string', description: 'HH:MM' },
        visita_tecnica: { type: 'string', enum: ['Não prevista', 'Facultativa', 'Obrigatória'] }, data_visita: { type: 'string', description: 'AAAA-MM-DD' },
        lg_min: N, lc_min: N, sg_min: N,
        pl_min_pct: { type: 'number', description: '% do valor estimado exigido como patrimônio líquido mínimo' },
        capital_min_pct: { type: 'number', description: '% do valor estimado exigido como capital social mínimo' },
        garantia_proposta_pct: N,
        cota_me_epp: { type: 'string', enum: ['Não', 'Exclusiva ME/EPP', 'Cota reservada', 'Subcontratação ME/EPP'] },
        exig_tecnica: { type: 'string', description: 'parcelas de maior relevância e quantitativos mínimos exigidos, profissional e operacional, citando os itens do edital' },
        resumo: { type: 'string', description: 'resumo do edital em markdown (objeto, prazos, forma de disputa, medição/pagamento, garantias, penalidades relevantes)' },
        pontos_atencao: { type: 'array', items: S, description: 'cláusulas restritivas, exigências incomuns, possíveis ilegalidades frente à Lei 14.133 e jurisprudência do TCU, riscos para a ORL' },
        recomendacao: { type: 'string', enum: ['Participar', 'Participar com ressalvas', 'Não participar', 'Inconclusivo'] },
        parecer: { type: 'string', description: 'parecer em markdown sobre a aderência da ORL: o que ela atende, o que falta (documentos vencidos, atestados, índices, PL), e próximos passos com datas' },
        checklist: {
          type: 'array',
          description: 'TODAS as exigências de habilitação e de proposta do edital, uma por item',
          items: {
            type: 'object',
            properties: {
              categoria: { type: 'string', enum: CATS },
              item: S,
              base_legal: { type: 'string', description: 'item do edital (ex.: "Edital 9.3.2") e/ou artigo da Lei 14.133' },
              documento_id: { type: 'string', description: 'id do documento da ORL que atende, se houver na lista' }
            },
            required: ['categoria', 'item', 'base_legal']
          }
        }
      },
      required: ['orgao', 'objeto', 'resumo', 'pontos_atencao', 'recomendacao', 'parecer', 'checklist']
    }
  };
  const system = [
    'Você é especialista em licitações de obras e serviços de engenharia (Lei 14.133/2021, jurisprudência do TCU) e assessora a empresa abaixo.',
    'Hoje é ' + hoje_() + '. Leia o edital com atenção e extraia os dados com precisão: não invente; deixe vazio o que não constar.',
    'Datas sempre AAAA-MM-DD. Valores em reais como número. Índices como número (1,00 → 1).',
    'Se o prazo de impugnação/esclarecimento não estiver explícito, calcule 3 dias úteis antes da sessão (art. 164) e diga isso no parecer.',
    '', 'EMPRESA:', EMPRESA
  ].join('\n');
  const ctx = 'Documentos da ORL (id, nome, validade):\n' + JSON.stringify(docs) +
    '\n\nÚltimo balanço da ORL: ' + (bal ? JSON.stringify(bal) : 'não cadastrado') +
    '\n\nCompare a validade dos documentos com a data da sessão e os índices/PL com o exigido.';
  const d = iaJson_(system, [block, { type: 'text', text: ctx }], tool, 32768);

  const campos = ['orgao', 'numero', 'processo', 'modalidade', 'criterio', 'regime', 'objeto', 'cidade_uf', 'portal', 'valor_estimado', 'prazo_execucao',
    'data_publicacao', 'data_esclarecimento', 'data_impugnacao', 'data_sessao', 'hora_sessao', 'visita_tecnica', 'data_visita',
    'lg_min', 'lc_min', 'sg_min', 'pl_min_pct', 'capital_min_pct', 'garantia_proposta_pct', 'cota_me_epp', 'exig_tecnica'];
  const upd = { id: licId, edital_arquivo_id: arquivo_id };
  campos.forEach(k => { if (d[k] !== undefined && d[k] !== null && d[k] !== '') upd[k] = String(d[k]); });
  upd.ia_resumo = d.resumo || '';
  upd.ia_pontos_atencao = (d.pontos_atencao || []).map(s => '- ' + s).join('\n');
  upd.ia_parecer = d.parecer || '';
  upd.ia_recomendacao = d.recomendacao || '';
  upd.ia_analisado_em = new Date().toISOString();

  const docIds = docs.map(x => x.id);
  const itens = (d.checklist || []).map((c, i) => ({
    licitacao_id: licId, categoria: CATS.indexOf(c.categoria) > -1 ? c.categoria : 'Outros',
    item: c.item, base_legal: c.base_legal || '', documento_id: docIds.indexOf(c.documento_id) > -1 ? c.documento_id : '',
    status: 'Pendente', origem: 'IA', obs: '', ordem: String(i + 1)
  }));

  const lic = locked_(() => {
    const l = save_('Licitacoes', upd);
    if (itens.length) {
      // substitui itens gerados por IA/modelo que ainda estão pendentes; preserva os marcados e os manuais
      const atuais = read_('Checklist').filter(c => c.licitacao_id === licId);
      atuais.filter(c => (c.origem === 'IA' || c.origem === 'Modelo' || !c.origem) && c.status === 'Pendente').forEach(c => delete_('Checklist', c.id));
      itens.forEach(c => save_('Checklist', c));
    }
    save_('Historico', { licitacao_id: licId, data: hoje_(), evento: 'Edital lido pela IA (Gemini) — recomendação: ' + (d.recomendacao || '—') });
    return l;
  });
  return { licitacao: lic, itens: itens.length, truncado: !!d._truncado };
}

/* ---------------- Chat com contexto ---------------- */

function contexto_(licId) {
  const L = read_('Licitacoes'), D = read_('Documentos'), C = read_('Checklist'), B = read_('Balancos');
  const bal = B.sort((x, y) => String(y.exercicio).localeCompare(String(x.exercicio)))[0] || null;
  const docs = D.map(d => ({ nome: d.nome, categoria: d.categoria, validade: d.validade, sem_validade: d.sem_validade, situacao: d.situacao, tem_arquivo: !!d.arquivo_id }));
  if (licId) {
    const l = L.find(x => x.id === licId) || {};
    const ck = C.filter(c => c.licitacao_id === licId).map(c => ({ categoria: c.categoria, item: c.item, base: c.base_legal, status: c.status, doc: (D.find(d => d.id === c.documento_id) || {}).nome || '' }));
    return 'LICITAÇÃO EM FOCO:\n' + JSON.stringify(l) + '\n\nCHECKLIST:\n' + JSON.stringify(ck) +
      '\n\nDOCUMENTOS DA ORL:\n' + JSON.stringify(docs) + '\n\nÚLTIMO BALANÇO:\n' + JSON.stringify(bal);
  }
  const lics = L.map(l => ({ id: l.id, orgao: l.orgao, numero: l.numero, objeto: String(l.objeto || '').slice(0, 160), status: l.status, valor_estimado: l.valor_estimado,
    data_sessao: l.data_sessao, data_impugnacao: l.data_impugnacao, lg_min: l.lg_min, lc_min: l.lc_min, sg_min: l.sg_min, pl_min_pct: l.pl_min_pct,
    recomendacao_ia: l.ia_recomendacao, checklist_pendentes: C.filter(c => c.licitacao_id === l.id && c.status === 'Pendente').length,
    valor_proposta: l.valor_proposta, colocacao: l.colocacao, valor_vencedor: l.valor_vencedor }));
  return 'CARTEIRA DE LICITAÇÕES:\n' + JSON.stringify(lics) + '\n\nDOCUMENTOS DA ORL:\n' + JSON.stringify(docs) + '\n\nÚLTIMO BALANÇO:\n' + JSON.stringify(bal);
}

function chat_(b) {
  const msgs = (b.messages || []).slice(-20).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '') }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new Error('Mensagem vazia');
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  if (b.incluir_edital && b.licitacao_id) {
    const l = find_('Licitacoes', b.licitacao_id);
    if (l && l.edital_arquivo_id) {
      const last = msgs[msgs.length - 1];
      last.content = [blockFromArquivo_(l.edital_arquivo_id), { type: 'text', text: last.content }];
    }
  }
  const system = [
    'Você é o assistente rápido de licitações da ORL Construtora dentro do app "ORL Licitações". Responda em português do Brasil, de forma direta e prática, em markdown curto.',
    'Base: Lei 14.133/2021, LC 123/2006 e jurisprudência do TCU. Cite artigos quando útil. Diga quando algo depende do edital ou exige confirmação jurídica.',
    'Use os dados abaixo (vindos do app) como fonte da verdade sobre a ORL. Hoje é ' + hoje_() + '.',
    'Quando pedirem minuta (pedido de esclarecimento, impugnação, recurso, declaração), entregue o texto pronto para revisão, com campos [entre colchetes] para o que faltar.',
    '', 'EMPRESA:', EMPRESA, '', contexto_(b.licitacao_id || '')
  ].join('\n');
  return iaText_(system, msgs, 8192);
}

/* ================================================================== */
/* Alerta diário por e-mail (opcional)                                 */
/* Acionadores > Adicionar acionador > alertaDiario > diário           */
/* ================================================================== */

function alertaDiario() {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const dias = d => { if (!d) return null; const p = String(d).split('-'); if (p.length !== 3) return null;
    return Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - hoje) / 86400000); };
  const linhas = [];
  read_('Licitacoes').forEach(l => {
    if (['Vencida', 'Perdida', 'Desistência', 'Arquivada'].indexOf(l.status) > -1) return;
    [['data_sessao', 'Sessão'], ['data_impugnacao', 'Limite impugnação'], ['data_esclarecimento', 'Limite esclarecimento'], ['data_visita', 'Visita técnica']]
      .forEach(([f, rot]) => { const n = dias(l[f]); if (n !== null && n >= 0 && n <= 7) linhas.push(`• ${rot} em ${n} dia(s) — ${l.orgao} ${l.numero}: ${l.objeto}`); });
  });
  read_('Documentos').forEach(d => {
    if (String(d.sem_validade) === 'true') return;
    const n = dias(d.validade);
    if (n !== null && n <= 15) linhas.push(n < 0 ? `• VENCIDO há ${-n} dia(s): ${d.nome}` : `• Documento vence em ${n} dia(s): ${d.nome}`);
  });
  if (!linhas.length) return;
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'ORL Licitações — alertas de prazos e documentos', linhas.join('\n'));
}
