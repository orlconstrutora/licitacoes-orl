# Teste no navegador sem tela, com backend simulado (não acessa Apps Script, Drive nem IA).
# Rode com: python3 testes/navegador.py   (requer: pip install playwright && playwright install chromium)
import sys, os, pathlib, tempfile
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
MOCK = r"""
window.__db={Licitacoes:[],Documentos:[],Checklist:[],Balancos:[],Arquivos:[],Historico:[],Diario:[],
  Usuarios:[{id:'u1',nome:'Master',codigo:'111111',ativo:'true',master:'true',modulos:'',obras:'*'},
            {id:'u2',nome:'Engenheiro',codigo:'222222',ativo:'true',master:'false',modulos:'obras',obras:'o1'},
            {id:'u3',nome:'Visitante',codigo:'333333',ativo:'true',master:'false',modulos:'obras,licitacoes',leitura:'obras,licitacoes',obras:'*'}],
  Obras:[{id:'o1',codigo:'001',nome:'Reforma Comercial',status:'Em andamento'},{id:'o2',codigo:'002',nome:'Muro',status:'Planejamento'}],ObraItens:[]};
const MODS=['diretoria','comercial','engenharia','licitacoes','obras','financeiro','administrativo'];
const nid=()=>Math.random().toString(36).slice(2,10);
function sv(t,row){const a=__db[t];if(!row.id)row.id=nid();const i=a.findIndex(x=>x.id===row.id);if(i>-1){a[i]=Object.assign(a[i],row);return a[i]}a.push(row);return row}
function arq(f,meta){return sv('Arquivos',Object.assign({nome:f.name,mime:f.mime,tamanho:'1200000',enviado_em:new Date().toISOString(),drive_id:'d',url:'u'},meta))}
function usr(c){const u=__db.Usuarios.find(x=>x.codigo===c);if(!u)throw{m:'Código de usuário não encontrado.'};if(u.ativo!=='true')throw{m:'Usuário desativado.'};
  const m=u.master==='true';return {u,me:{id:u.id,nome:u.nome,master:m,modulos:m?MODS:u.modulos.split(',').filter(Boolean),leitura:m?[]:String(u.leitura||'').split(',').filter(Boolean),obras:(m||u.obras==='*')?'*':u.obras.split(',').filter(Boolean)}}}
function ler(me,t,r){const po=id=>(me.master||me.modulos.includes('obras'))&&(me.obras==='*'||me.obras.includes(id));
  if(t==='Usuarios')return me.master; if(t==='Obras')return po(r.id); if(t==='ObraItens')return po(r.obra_id);
  if(t==='Arquivos')return r.obra_id?po(r.obra_id):me.modulos.includes('licitacoes'); return me.modulos.includes('licitacoes')}
window.fetch=async(u,o)=>{const b=JSON.parse(o.body);let r={ok:true};await new Promise(z=>setTimeout(z,40));
 let ctx; try{ctx=usr(b.usuario)}catch(e){return {json:async()=>({ok:false,error:e.m,acesso:true})}}
 const me=ctx.me, A=b.action;
 if(A==='getAll'){const d={};Object.keys(__db).forEach(t=>{if(t==='Usuarios'&&!me.master)return;d[t]=JSON.parse(JSON.stringify(__db[t].filter(x=>ler(me,t,x))))});r={ok:true,ia:true,data:d,me}}
 else if(A==='ping') r={ok:true,ia:true,me};
 else if(['save','saveMany','delete','upload','deleteFile'].includes(A) && me.leitura.length && (me.leitura.includes(['Obras','ObraItens'].includes(b.table)||b.obra_id?'obras':'licitacoes'))) r={ok:false,error:'Seu acesso é somente leitura.'};
 else if(A==='save'){ if(b.table==='Usuarios'){ if(!me.master) return {json:async()=>({ok:false,error:'Sem permissão'})}; if(b.row.codigo!==undefined&&b.row.codigo!=='__novo__'&&b.row.codigo!==''&&!/^\d{6}$/.test(b.row.codigo)) return {json:async()=>({ok:false,error:'O código precisa ter exatamente 6 números.'})}; if(!b.row.codigo||b.row.codigo==='__novo__') if(!__db.Usuarios.find(x=>x.id===b.row.id)||b.row.codigo==='__novo__') b.row.codigo=String(100000+Math.floor(Math.random()*899999)); }
   r={ok:true,row:JSON.parse(JSON.stringify(sv(b.table,b.row)))} }
 else if(A==='saveMany') b.rows.forEach(x=>sv(b.table,x));
 else if(A==='delete') __db[b.table]=__db[b.table].filter(x=>x.id!==b.id);
 else if(A==='deleteWhere') __db[b.table]=__db[b.table].filter(x=>String(x[b.field])!==String(b.value));
 else if(A==='upload') r={ok:true,arquivo:arq(b.file,{tipo:b.tipo,licitacao_id:b.licitacao_id||'',obra_id:b.obra_id||'',obra_item_id:b.obra_item_id||'',lat:b.lat||'',lng:b.lng||'',foto_em:b.foto_em||''})};
 else if(A==='deleteFile') __db.Arquivos=__db.Arquivos.filter(x=>x.id!==b.arquivo_id);
 else if(A==='getFile'){ const a=__db.Arquivos.find(x=>x.id===b.arquivo_id)||{}; r=/^image/.test(a.mime||'')?{ok:true,nome:a.nome,mime:'image/png',b64:'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANBwEBmPF0LwAAAABJRU5ErkJggg=='}:{ok:true,nome:'x.pdf',mime:'application/pdf',b64:btoa('%PDF-1.4')}; }
 else if(A==='lerDocumento'){const a=arq(b.file,{tipo:'Documento'});const cndt=b.file.name.includes('cndt');
   const m=__db.Documentos.find(d=>d.nome.toLowerCase().includes(cndt?'cndt':'rfb'));
   r={ok:true,arquivo_id:a.id,dados:{documento_id:m?m.id:'',nome:cndt?'CNDT':'CND conjunta RFB/PGFN',categoria:'Fiscal, social e trabalhista',orgao_emissor:'X',numero:'1',emissao:'2026-12-10',validade:'2027-06-08',sem_validade:false,situacao:'Negativa',titular_confere:true,observacao:''}}}
 else if(A==='lerEdital'){let id=b.licitacao_id; if(!id) id=sv('Licitacoes',{status:'Triagem',orgao:'(lendo)'}).id;
   const a=b.file?arq(b.file,{tipo:'Edital',licitacao_id:id}):{id:b.arquivo_id};
   const l=sv('Licitacoes',{id,edital_arquivo_id:a.id,orgao:'Prefeitura Municipal de Nova Iguaçu',numero:'CP 012/2027',modalidade:'Concorrência',objeto:'Reforma',valor_estimado:'4850000',data_sessao:'2027-01-20',ia_recomendacao:'Participar com ressalvas',ia_parecer:'ok',ia_resumo:'ok',ia_analisado_em:new Date().toISOString()});
   [['Jurídica','Contrato social','9.2.1'],['Técnica','CAT','9.4.1']].forEach((c,i)=>sv('Checklist',{licitacao_id:id,categoria:c[0],item:c[1],base_legal:c[2],status:'Pendente',origem:'IA',ordem:String(i+1),documento_id:''}));
   r={ok:true,licitacao:l,itens:2}}
 else if(A==='chat') r={ok:true,resposta:'Para habilitar falta **CRF**.'};
 return {json:async()=>r}};
"""

def main():
    tmp = pathlib.Path(tempfile.mkdtemp())
    for n in ('edital.pdf', 'cnd.pdf', 'cndt.pdf'):
        (tmp / n).write_bytes(b'%PDF-1.4\n%teste\n')
    import base64
    from PIL import Image as _Im
    _ex = _Im.Exif(); _gps = {1:'S', 2:(23.0, 18.0, 15.0), 3:'W', 4:(51.0, 9.0, 36.0)}
    _ex[0x8825] = _gps
    _Im.new('RGB', (640, 480), (120, 140, 160)).save(tmp / 'gps.jpg', 'JPEG', exif=_ex.tobytes())
    (tmp / 'foto.png').write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAGCAIAAABxZ0isAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANBwEBmPF0LwAAAABJRU5ErkJggg=='))
    erros, falhas = [], []
    def check(c, msg):
        print(('  ✔ ' if c else '  ✘ ') + msg)
        if not c: falhas.append(msg)
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={'width': 420, 'height': 900})
        pg.on('pageerror', lambda e: erros.append(str(e))); pg.on('dialog', lambda d: d.accept())
        pg.add_init_script(MOCK)
        deps = pathlib.Path(os.environ.get('PDF_DEPS', '/tmp/pdfdeps/node_modules'))
        def cdn(route):
            u = route.request.url
            f = deps / ('jspdf/dist/jspdf.umd.min.js' if 'autotable' not in u else 'jspdf-autotable/dist/jspdf.plugin.autotable.min.js')
            route.fulfill(path=str(f), content_type='application/javascript') if f.exists() else route.abort()
        pg.route('**/cdnjs.cloudflare.com/**', cdn); pg.route('**/cdn.jsdelivr.net/**', cdn)
        def baixa(acao):
            with pg.expect_download(timeout=20000) as dl:
                acao()
            d = dl.value; caminho = tmp / d.suggested_filename; d.save_as(str(caminho))
            return d.suggested_filename, caminho.read_bytes()
        pg.goto((RAIZ / 'index.html').as_uri())
        def entrar(cod):
            pg.fill('#lg_url', 'https://script.google.com/macros/u/2/s/X/exec'); pg.fill('#lg_tok', 'T'); pg.fill('#lg_usr', cod)
            pg.click('button:has-text("Entrar")'); pg.wait_for_timeout(500)
        entrar('999999')
        check('não encontrado' in pg.inner_text('body'), 'código inválido é recusado')
        entrar('111111')
        check(pg.evaluate('CFG.url') == 'https://script.google.com/macros/s/X/exec', 'remove /u/N/ da URL')
        check(pg.locator('.tile').count() == 8, 'master vê 7 setores + acesso master')
        check(pg.locator('text=Baixar backup').count() == 0, 'sem backup JSON')
        # licitações
        pg.click('.tile:has-text("Licitações")')
        pg.click('nav >> text=Documentos'); pg.click('text=Carregar lista padrão'); pg.wait_for_timeout(300)
        with pg.expect_file_chooser() as fc: pg.click('text=Enviar vários')
        fc.value.set_files([str(tmp / 'cnd.pdf'), str(tmp / 'cndt.pdf')]); pg.wait_for_timeout(1200)
        pg.click('#mf button[type=submit]')
        check(len([d for d in pg.evaluate('__db.Documentos') if d.get('arquivo_id') and d.get('validade')]) == 2, 'envio em lote preenche validade')
        pg.click('nav >> text=Licitações'); pg.click('text=+ Nova')
        with pg.expect_file_chooser() as fc: pg.click('text=Enviar o edital (PDF)')
        fc.value.set_files(str(tmp / 'edital.pdf')); pg.wait_for_timeout(1000)
        check(pg.evaluate('__db.Licitacoes[0].orgao').startswith('Prefeitura'), 'nova licitação por edital')
        pg.fill('textarea[id^="dp_"]', 'Parecer completo'); pg.click('.card.ai button:has-text("Enviar")'); pg.wait_for_timeout(300)
        check(pg.evaluate('__db.Diario[0].autor') == 'Master', 'pedido no Diário com o nome do usuário')
        for aba in ('Checklist', 'Arquivos', 'Econ.-financeira', 'Histórico', 'Dados'):
            pg.click('.tabs >> text=' + aba)
        for nav in ('Painel', 'Índices', 'Claude'):
            pg.click('nav >> text=' + nav); pg.wait_for_timeout(80)
        # obras
        pg.click('header .hbtn'); pg.click('.tile:has-text("Obras")'); pg.wait_for_timeout(100)
        pg.click('text=OBRA 001 – Reforma Comercial')
        check(pg.locator('.secoes .sec').count() == 12, 'obra com 12 seções')
        pg.click('.obra-card button:has-text("Editar")')
        with pg.expect_file_chooser() as fc: pg.click('#mf button:has-text("Carregar logo") >> nth=0')
        fc.value.set_files(str(tmp / 'foto.png'))
        with pg.expect_file_chooser() as fc: pg.click('#mf button:has-text("Carregar logo") >> nth=1')
        fc.value.set_files(str(tmp / 'foto.png'))
        check(pg.locator('#prev_logo_arquivo_id img').count() == 1 and pg.locator('#prev_logo_cliente_arquivo_id img').count() == 1, 'logos da obra: prévia antes de salvar')
        pg.click('#mf button[type=submit]'); pg.wait_for_timeout(600)
        lid, cid = pg.evaluate("[__db.Obras[0].logo_arquivo_id, __db.Obras[0].logo_cliente_arquivo_id]")
        check(bool(lid) and bool(cid) and lid != cid, 'segunda marca da ORL e logo do cliente salvas no cadastro')
        pg.click('.sec:has-text("Diário de obra")'); pg.click('button:has-text("+ Novo")')
        pg.fill('#mf [name=titulo]', 'Concretagem da laje')
        h0 = pg.evaluate("document.querySelector('#mf [name=descricao]').offsetHeight")
        pg.fill('#mf [name=descricao]', '\n'.join(f'Linha {n} do relato do dia com bastante texto' for n in range(12)))
        h1 = pg.evaluate("document.querySelector('#mf [name=descricao]').offsetHeight")
        check(h1 > h0 + 100, 'caixa de descrição cresce com o texto')
        pg.mouse.click(5, 5); pg.wait_for_timeout(100)
        check(pg.locator('#mf').count() == 1 and pg.input_value('#mf [name=titulo]') == 'Concretagem da laje', 'clicar fora não fecha o formulário')
        pg.evaluate("window.__conf = window.confirm; window.__avisos = []; window.confirm = m => { __avisos.push(m); return false; }; 0")
        pg.click('#modal .hd .x'); pg.wait_for_timeout(100)
        avisos = pg.evaluate("__avisos"); pg.evaluate("window.confirm = window.__conf; 0")
        check(avisos and 'sem salvar' in avisos[0] and pg.locator('#mf').count() == 1, 'X com texto não salvo pede confirmação')
        with pg.expect_file_chooser() as fc: pg.click('#mf .drop:has-text("Tirar foto")')
        check(fc.value.element.get_attribute('capture') == 'environment' and not fc.value.is_multiple(), 'Tirar foto abre a câmera direto')
        fc.value.set_files(str(tmp / 'foto.png'))
        pg.wait_for_function("document.querySelector('#itPend').textContent.includes('1 arquivo')", timeout=20000)
        with pg.expect_file_chooser() as fc: pg.click('#mf .drop:has-text("Galeria")')
        check(fc.value.is_multiple(), 'Galeria aceita várias fotos')
        fc.value.set_files(str(tmp / 'gps.jpg'))
        pg.wait_for_function("document.querySelector('#itPend').textContent.includes('2 arquivo')", timeout=20000)
        check('1 de 2 foto(s) com coordenadas' in pg.text_content('#itPend'), 'coordenadas lidas do GPS da foto')
        pg.click('#mf button[type=submit]'); pg.wait_for_timeout(1200)
        g = [a for a in pg.evaluate('__db.Arquivos') if a.get('lat')]
        check(len(g) == 1 and g[0]['lat'] == '-23.304167' and g[0]['lng'] == '-51.160000', 'coordenadas salvas junto com a foto')
        it = pg.evaluate('__db.ObraItens[0]')
        check(it['titulo'] == 'Concretagem da laje' and it['secao'] == 'diario' and it['obra_id'] == 'o1', 'registro salvo na seção certa')
        check(any(a.get('obra_item_id') == it['id'] for a in pg.evaluate('__db.Arquivos')), 'foto anexada ao registro')
        pg.click('header .hbtn'); pg.click('.sec:has-text("Financeiro")'); pg.click('button:has-text("+ Novo")')
        pg.fill('#mf [name=titulo]', 'Medição 1'); pg.select_option('#mf [name=tipo]', 'Receita')
        pg.click('#mf [name=valor]'); pg.keyboard.type('12a3456')
        check(pg.input_value('#mf [name=valor]') == '1.234,56' and pg.get_attribute('#mf [name=valor]','inputmode') == 'numeric', 'valor: só números, com pontos e vírgula automáticos')
        pg.fill('#mf [name=valor]', ''); pg.keyboard.type('1000000')
        pg.click('#mf button[type=submit]'); pg.wait_for_timeout(400)
        check('10.000,00' in pg.inner_text('main').replace('\xa0',' '), 'financeiro da obra soma receitas')
        nome, dados = baixa(lambda: (pg.click('button:has-text("Extrato PDF")'), pg.click('#mf button[type=submit]')))
        check(dados[:4] == b'%PDF' and 'Extrato financeiro' in nome and b'/Image' in dados, 'gera extrato financeiro em PDF (com a logo da obra)')
        # medições
        pg.click('header .hbtn'); pg.click('.sec:has-text("Medições")'); pg.click('button:has-text("+ Novo")')
        pg.fill('#mf [name=titulo]', 'Medição 01'); pg.fill('#mf [name=valor]', '40.000,00')
        pg.select_option('#mf [name=status]', 'Paga parcialmente'); pg.fill('#mf [name=valor_recebido]', '30.000,00')
        pg.click('#mf button[type=submit]'); pg.wait_for_timeout(400)
        txt = pg.inner_text('main').replace('\xa0',' ')
        check('valor do contrato' in txt and '10.000,00' in txt, 'medições: avisa contrato e mostra a receber')
        pg.evaluate("__db.Obras[0].valor_contrato='100000'"); pg.click('text=Sincronizar'); pg.wait_for_timeout(500)
        txt = pg.inner_text('main').replace('\xa0',' ')
        check('100.000,00' in txt and '60.000,00' in txt and '40,0%' in txt, 'medições: contrato, % medido e saldo a medir')
        nome, dados = baixa(lambda: (pg.click('button:has-text("Extrato PDF")'), pg.click('#mf button[type=submit]')))
        check(dados[:4] == b'%PDF' and 'medicoes' in nome, 'gera extrato de medições em PDF')
        # orçamentos aprovados e aditivos somam ao contrato
        pg.click('header .hbtn'); pg.click('.sec:has-text("Orçamentos")')
        for tit, tipo, st, val in [('Aditivo 01','Aditivo','Aprovado','2000000'),('Cotação extra','Cotação','Reprovado','500000'),('Orçamento base','Orçamento','Aprovado','900000')]:
            pg.click('button:has-text("+ Novo")'); pg.fill('#mf [name=titulo]', tit); pg.select_option('#mf [name=tipo]', tipo); pg.select_option('#mf [name=status]', st)
            pg.click('#mf [name=valor]'); pg.keyboard.type(val); pg.click('#mf button[type=submit]'); pg.wait_for_timeout(250)
        check('20.000,00' in pg.inner_text('main').replace('\xa0',' '), 'orçamentos: mostra o que soma ao contrato')
        pg.click('header .hbtn'); pg.click('.sec:has-text("Medições")'); pg.click('button:has-text("+ Novo")')
        pg.fill('#mf [name=titulo]', 'Aditivo de prazo e escopo'); pg.select_option('#mf [name=tipo]', 'Aditivo'); pg.click('#mf [name=valor]'); pg.keyboard.type('1000000')
        pg.click('#mf button[type=submit]'); pg.wait_for_timeout(300)
        txt = pg.inner_text('main').replace('\xa0',' ')
        check('130.000,00' in txt and '90.000,00' in txt and '30,8%' in txt and '40.000,00' in txt, 'medições: contrato = base + orçamentos aprovados + aditivos; aditivo não conta como medido')
        nome, dados = baixa(lambda: (pg.click('button:has-text("Extrato PDF")'), pg.click('#mf button[type=submit]')))
        check(dados[:4] == b'%PDF', 'extrato de medições com composição do contrato')
        pg.click('header .hbtn'); pg.wait_for_timeout(100)
        cab = pg.inner_text('.obra-card').replace('\xa0',' ')
        check('contrato R$ 100.000,00' in cab and 'aditivos + R$ 30.000,00' in cab and 'total R$ 130.000,00' in cab, 'cartão da obra: contrato, aditivos e novo total')
        pg.click('.sec:has-text("Medições")')
        pg.click('header .hbtn'); pg.click('.sec:has-text("Diário de obra")')
        nome, dados = baixa(lambda: (pg.click('button:has-text("Baixar PDF")'), pg.click('#mf button[type=submit]')))
        check(dados[:4] == b'%PDF' and b'/Image' in dados, 'diário do dia em PDF com foto')
        def periodo():
            pg.click('button:has-text("Baixar PDF")'); pg.check('#mf [name=modo][value=periodo]'); pg.fill('#mf [name=de]', '2020-01-01'); pg.click('#mf button[type=submit]')
        nome, dados = baixa(periodo)
        check(dados[:4] == b'%PDF' and ' a ' in nome, 'diário de um período em PDF')
        # master
        pg.click('header img'); pg.click('.tile.master')
        pg.click('button:has-text("+ Novo usuário")'); pg.fill('#mf [name=nome]', 'Comprador'); pg.click('#mf button[type=submit]'); pg.wait_for_timeout(500)
        novo = [u for u in pg.evaluate('__db.Usuarios') if u['nome'] == 'Comprador'][0]
        check(len(novo['codigo']) == 6 and novo['codigo'] in pg.inner_text('#modal'), 'novo usuário recebe código de 6 dígitos')
        pg.click('#modal .x')
        pg.click('.usr:has-text("Comprador") .swrow:has-text("Licitações") .sw'); pg.wait_for_timeout(300)
        check('licitacoes' in [u for u in pg.evaluate('__db.Usuarios') if u['nome'] == 'Comprador'][0]['modulos'], 'liga setor para o usuário')
        pg.click('.usr:has-text("Comprador") .swrow:has-text("Licitações") .segs button:has-text("Só ver")'); pg.wait_for_timeout(300)
        check('licitacoes' in [u for u in pg.evaluate('__db.Usuarios') if u['nome'] == 'Comprador'][0].get('leitura',''), 'master marca setor como só ver')
        pg.click('.usr:has-text("Comprador") button:has-text("Definir código")'); pg.fill('#mf [name=codigo]', '12ab'); pg.click('#mf button[type=submit]'); pg.wait_for_timeout(200)
        check([u for u in pg.evaluate('__db.Usuarios') if u['nome'] == 'Comprador'][0]['codigo'] != '12ab', 'recusa código inválido')
        pg.click('.usr:has-text("Comprador") button:has-text("Definir código")'); pg.fill('#mf [name=codigo]', '654321'); pg.click('#mf button[type=submit]'); pg.wait_for_timeout(400)
        check([u for u in pg.evaluate('__db.Usuarios') if u['nome'] == 'Comprador'][0]['codigo'] == '654321', 'master define código de 6 números')
        pg.click('.usr:has-text("Master") > .row'); pg.wait_for_timeout(100)
        pg.click('.usr:has-text("você") button:has-text("Definir código")'); pg.fill('#mf [name=codigo]', '122407'); pg.click('#mf button[type=submit]'); pg.wait_for_timeout(400)
        check(pg.evaluate('CFG.usuario') == '122407', 'ao trocar o próprio código, o aparelho continua conectado')
        pg.click('text=Sincronizar'); pg.wait_for_timeout(400)
        check(pg.locator('#lg_usr').count() == 0, 'segue logado após sincronizar com o código novo')
        check(pg.locator('.usr:has-text("você") .swrow:has-text("Usuário ativo") .sw').is_disabled(), 'master não desativa a si mesmo')
        # usuário só ver
        pg.click('header button[title="Configurações"]'); pg.click('button:has-text("Sair")'); pg.wait_for_timeout(200)
        entrar('333333')
        pg.click('.tile:has-text("Obras")'); pg.click('text=OBRA 001'); pg.click('.sec:has-text("Diário de obra")')
        check(pg.locator('.robar').count() == 1 and not pg.locator('button:has-text("+ Novo")').is_visible(), 'só ver: sem botão de novo registro')
        check(pg.locator('button:has-text("Baixar PDF")').is_visible(), 'só ver: pode baixar PDF')
        pg.click('.it >> nth=0')
        check('somente leitura' in pg.inner_text('#modal') and not pg.locator('#mf button[type=submit]').is_visible() and pg.locator('#mf [name=titulo]').is_disabled(), 'só ver: formulário aberto sem edição')
        pg.click('#modal button:has-text("Fechar")')
        antes = len(pg.evaluate('__db.ObraItens'))
        pg.evaluate("api('save',{table:'ObraItens',row:{obra_id:'o1',secao:'diario',titulo:'x'}}).catch(()=>{})"); pg.wait_for_timeout(200)
        check(len(pg.evaluate('__db.ObraItens')) == antes, 'só ver: backend recusa gravação')
        pg.click('header img'); pg.click('.tile:has-text("Licitações")')
        check(not pg.locator('button:has-text("+ Nova")').is_visible(), 'só ver: licitações sem botão de nova')
        pg.click('nav >> text=Documentos')
        check(not pg.locator('button:has-text("+ Documento")').is_visible(), 'só ver: documentos sem botão de cadastro')
        # usuário restrito
        pg.click('header img'); pg.click('header button[title="Configurações"]'); pg.click('button:has-text("Sair")'); pg.wait_for_timeout(200)
        entrar('222222')
        check(pg.locator('.tile').count() == 1 and pg.locator('.tile:has-text("Obras")').count() == 1, 'usuário restrito vê só Obras')
        pg.click('.tile:has-text("Obras")')
        check(pg.locator('text=OBRA 001').count() == 1 and pg.locator('text=OBRA 002').count() == 0, 'vê só a obra liberada')
        check(pg.locator('text=+ Nova obra').count() == 0, 'não-master não cria obra')
        pg.evaluate("__db.Usuarios.find(u=>u.codigo==='222222').ativo='false'")
        pg.click('text=Sincronizar'); pg.wait_for_timeout(500)
        check(pg.locator('#lg_usr').count() == 1 and 'desativado' in pg.inner_text('body'), 'usuário desativado é desconectado')
        b.close()
    check(not erros, 'sem erros de JavaScript' + ('' if not erros else ': ' + '; '.join(erros)))
    print('\n' + (f'{len(falhas)} falha(s).' if falhas else 'Tudo certo.'))
    sys.exit(1 if falhas else 0)

if __name__ == '__main__':
    main()
