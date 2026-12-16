// 8.100: a tentativa de acordo é uma tarefa de quem protocolou: botão no Início e em Tarefas, mensagem pronta e o que aconteceu. Dados inventados.
process.env.N = process.env.N || '120';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
C.chatRobo_ = () => {};
const cl = C.tabela_('Clientes').linhas.slice(0, 2), agora = new Date().toISOString();
[['Pna1', cl[0].id, '0000321-10.2026.5.12.0041', 'EMPRESA MENSAGEM LTDA'], ['Pna2', cl[1].id, '0000654-20.2026.5.12.0041', 'EMPRESA ACORDO SA']].forEach(([id, cli, num, emp]) =>
  C.inserirLinha_(C.tabela_('Processos'), { id, cliente_id: cli, numero: num, fase: 'ajuizado', status: 'ativo', area: 'Trabalhista', parte_contraria: emp, acordo_tent: 'pendente', responsavel: 'admin', criado_em: agora }));
C.tentativasAcordo8100_();
C.copiarParaSupabase_(240000, true);
const tarefa = id => C.tabela_('Tarefas').linhas.find(t => (t.descricao || '').indexOf('[acordotent:' + id + ']') >= 0);
(async () => {
  const tok = logar('U1', '0');
  const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === 'U1'));
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const pg = await b.newPage({ viewport: { width: 1440, height: 950 }, timezoneId: 'America/Sao_Paulo' });
  pg.on('pageerror', e => erros.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()); });
  await pg.route('https://script.google.com/**', async r => {
    if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
    const out = C.doPost({ postData: { contents: r.request().postData() } }).getContent();
    r.fulfill({ status: 200, contentType: 'application/json', body: out, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await pg.route('https://teste.supabase.co/**', async r => {
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
    const x = S.postgrest(r.request().url(), { method: r.request().method(), body: r.request().postData() }, 'anon');
    r.fulfill({ status: x.status, contentType: 'application/json', body: x.txt, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); }, [JSON.stringify({ token: tok, usuario: u })]);
  // Início: a tarefa aparece com o botão
  await pg.goto('http://localhost:8099/painel/#/inicio');
  await pg.waitForSelector('button:has-text("Tentativa de acordo")', { timeout: 60000 });
  ok(await pg.locator('button:has-text("Tentativa de acordo")').count() >= 2, 'Início: as duas tarefas com o botão "🤝 Tentativa de acordo"');
  await pg.screenshot({ path: pasta + '/acordo-inicio.png' });
  // Tarefas › Minhas: abrir, ver a mensagem, "Mandei a mensagem"
  await pg.goto('http://localhost:8099/painel/#/tarefas?aba=minhas'); await pg.waitForSelector('.tf2-li', { timeout: 60000 }); await pg.waitForTimeout(800);
  const linha = pg.locator('.tf2-li:has-text("EMPRESA MENSAGEM LTDA")').first();
  await linha.locator('button:has-text("Tentativa de acordo")').click();
  await pg.waitForSelector('dialog[open] #ta-msg');
  const msg = await pg.$eval('#ta-msg', e => e.value);
  ok(/EMPRESA MENSAGEM LTDA/.test(msg) && /0000321-10/.test(msg), 'a mensagem pronta tem a empresa e o número');
  const zap = await pg.$eval('dialog[open] a.wa', a => a.href); ok(/^https:\/\/wa\.me\/\?text=/.test(zap), 'WhatsApp sem número (escolher o contato)');
  await pg.fill('#ta-obs', 'mandei para o RH da empresa');
  await pg.screenshot({ path: pasta + '/acordo-dialogo.png' });
  await pg.click('dialog[open] button:has-text("Mandei a mensagem")'); await pg.waitForTimeout(1500);
  const t1 = tarefa('Pna1'); ok(t1 && t1.concluida_em && /RH da empresa/.test(t1.historico), 'tarefa concluída com a anotação');
  ok(C.tabela_('Processos').linhas.find(p => p.id === 'Pna1').acordo_tent === 'feito', 'processo: tentativa feita');
  // Fechou acordo: abre o lançamento do acordo do processo com número
  await pg.goto('http://localhost:8099/painel/#/tarefas?aba=minhas'); await pg.waitForSelector('.tf2-li', { timeout: 60000 }); await pg.waitForTimeout(800);
  await pg.locator('.tf2-li:has-text("EMPRESA ACORDO SA") button:has-text("Tentativa de acordo")').first().click();
  await pg.click('dialog[open] button:has-text("Fechou acordo")'); await pg.waitForSelector('dialog[open] #ae-valor');
  ok(/Fechou acordo/.test(await pg.$eval('dialog[open] h2', e => e.textContent)), 'abre "Fechou acordo" do processo');
  await pg.fill('#ae-valor', '120000'); await pg.fill('#ae-total', '400000');
  pg.once('dialog', d => d.accept());
  await pg.click('dialog[open] button:has-text("Lançar o acordo")'); await pg.waitForTimeout(2500);
  const p2 = C.tabela_('Processos').linhas.find(p => p.id === 'Pna2');
  ok(p2.fase === 'acordo' && p2.status === 'ativo', 'processo na etapa Acordo (' + p2.fase + ')');
  ok(C.tabela_('Tarefas').linhas.some(t => (t.descricao || '').indexOf('[homologar:Pna2]') >= 0), 'tarefa de pedir a homologação criada');
  ok(/#\/processo\/Pna2/.test(pg.url()), 'abre o processo depois de lançar');
  await pg.close();
  ok(!erros.length, 'sem erros no navegador ' + erros.slice(0, 3).join(' | '));
  console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
  await b.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
