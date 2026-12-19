// Testes estáticos do ORL Licitações — rode com: node testes/verificar.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const raiz = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');
let falhas = 0;
const ok = (cond, msg) => { console.log((cond ? '  ✔ ' : '  ✘ ') + msg); if (!cond) falhas++; };

console.log('Arquivos');
['index.html','sw.js','versao.json','manifest.json','logo.png','favicon.png','icon-192.png','icon-512.png',
 'apps-script/Codigo.gs','CLAUDE.md','ROTINA.md','LEIAME.md'].forEach(f => ok(fs.existsSync(path.join(raiz, f)), f));

console.log('Sintaxe');
const html = ler('index.html');
const js = (html.match(/<script>([\s\S]*)<\/script>/) || [])[1] || '';
try { new vm.Script(js); ok(true, 'JavaScript do index.html'); } catch (e) { ok(false, 'JavaScript do index.html: ' + e.message); }
const gs = ler('apps-script/Codigo.gs');
try { new vm.Script(gs); ok(true, 'apps-script/Codigo.gs'); } catch (e) { ok(false, 'Codigo.gs: ' + e.message); }
try { new vm.Script(ler('sw.js')); ok(true, 'sw.js'); } catch (e) { ok(false, 'sw.js: ' + e.message); }
let manifest = null; try { manifest = JSON.parse(ler('manifest.json')); ok(true, 'manifest.json'); } catch (e) { ok(false, 'manifest.json inválido'); }
let versao = null; try { versao = JSON.parse(ler('versao.json')); ok(true, 'versao.json'); } catch (e) { ok(false, 'versao.json inválido'); }

console.log('Versão (iguais nos 3 lugares)');
const vApp = (js.match(/const APP_VERSAO = '([^']+)'/) || [])[1];
const vSw = (ler('sw.js').match(/const VERSAO = '([^']+)'/) || [])[1];
ok(!!vApp && vApp === vSw && vApp === (versao && versao.versao), `index.html=${vApp} · sw.js=${vSw} · versao.json=${versao && versao.versao}`);

console.log('Recursos obrigatórios no app');
['loginView','conectar','sync','painelView','licListaView','licDetalheView','licChecklist','licEcon','licArquivos','licClaude',
 'gerarChecklist','docsView','formDoc','loteDocs','seedDocs','indicesView','formBal','avaliaEcon','indices','novaLic','novaPorEdital',
 'analisarEdital','openArquivo','diarioBox','enviarPedido','chatBox','enviarChat','exportICS','checarVersao','docStatus',
 'inicioView','setorView','obrasView','obraView','secaoView','formItem','formObra','masterView','mNovo','mToggle','mostrarCodigo','sair','irMod',
 'mDefinirCodigo','mLeitura','pdfMenu','pdfFinanceiro','pdfMedicoes','pdfDiario','resumoMed','recebidoMed','autoSync','atualizarApp','logoObraDados']
  .forEach(fn => ok(new RegExp('function ' + fn + '\\s*\\(').test(js), 'função ' + fn));

console.log('Backend');
['Licitacoes','Documentos','Checklist','Balancos','Arquivos','Historico','Diario','Usuarios','Obras','ObraItens'].forEach(t => ok(new RegExp('\\b' + t + ':\\s*\\[').test(gs), 'aba ' + t));
['ping','getAll','save','saveMany','delete','deleteWhere','upload','getFile','deleteFile','lerDocumento','lerBalanco','lerEdital','chat']
  .forEach(a => ok(gs.includes(`case '${a}'`), 'ação ' + a));
ok(gs.includes('GEMINI_API_KEY') && !gs.includes('ANTHROPIC_API_KEY'), 'IA do app via Gemini');
['setup','trocarToken','testarGemini','alertaDiario','mostrarMaster','usuario_','podeLer_','podeEscrever_','salvarComPermissao_','excluirComPermissao_','podeEditarMod_','garanteColunas_'].forEach(f => ok(new RegExp('function ' + f + '\\s*\\(').test(gs), 'função ' + f));

ok(!/exportJSON|Baixar backup/.test(js), 'sem exportação de backup JSON');
ok(/usuario:CFG\.usuario/.test(js), 'app envia o código do usuário em toda chamada');
ok(/const u = usuario_\(b\.usuario\)/.test(gs), 'backend valida o usuário em toda chamada');

console.log('Privacidade (repositório público)');
const textos = {};
(function andar(d) { fs.readdirSync(d).forEach(n => { if (n === '.git' || n === 'node_modules') return; const p = path.join(d, n);
  if (fs.statSync(p).isDirectory()) andar(p); else if (/\.(html|js|gs|json|md|py|txt)$/.test(n)) textos[path.relative(raiz, p)] = fs.readFileSync(p, 'utf8'); }); })(raiz);
const proibidos = [
  [/sk-ant-[\w-]{10,}/, 'chave Anthropic'], [/AIza[0-9A-Za-z_-]{30,}/, 'chave Google'],
  [/script\.google\.com\/macros\/s\/AKfy[\w-]{20,}/, 'URL /exec do Apps Script'],
  [/docs\.google\.com\/spreadsheets\/d\/[\w-]{25,}/, 'link da planilha'],
  [/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/, 'CPF'],
  [/TOKEN\s*[:=]\s*['"][0-9a-f]{20,}['"]/i, 'token fixo no código']
];
let limpo = true;
Object.entries(textos).forEach(([f, t]) => proibidos.forEach(([re, nome]) => { if (f.startsWith('testes/') && nome === 'token fixo no código') return; if (re.test(t)) { limpo = false; ok(false, `${nome} em ${f}`); } }));
ok(limpo, 'nenhum segredo ou dado pessoal encontrado');

console.log(falhas ? `\n${falhas} falha(s).` : '\nTudo certo.');
process.exit(falhas ? 1 : 0);
