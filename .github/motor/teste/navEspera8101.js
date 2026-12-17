// 8.101.1: "Esperando o termo de rescisão" em destaque no quadro da Petição inicial e na tela do processo. Dados inventados.
process.env.N = process.env.N || '40';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
const adm = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' }, agora = new Date().toISOString();
const cl = C.tabela_('Clientes').linhas.slice(0, 2);
C.inserirLinha_(C.tabela_('Processos'), { id: 'Pesp1', cliente_id: cl[0].id, fase: 'contratado', status: 'ativo', area: 'Trabalhista', docs_ok: 'sim', responsavel: 'admin', criado_em: agora });
C.inserirLinha_(C.tabela_('Processos'), { id: 'Pesp2', cliente_id: cl[1].id, fase: 'contratado', status: 'ativo', area: 'Trabalhista', docs_ok: 'sim', responsavel: 'admin', criado_em: agora });
C.processoAguarda_({ id: 'Pesp2', oque: 'Termo de rescisão (TRCT) da empresa' }, adm);
C.copiarParaSupabase_(240000, true);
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
  await pg.goto('http://localhost:8099/painel/#/processos?aba=peticao');
  await pg.waitForSelector('.pv-k.espera', { timeout: 60000 });
  const card = pg.locator('.pv-k.espera').first();
  ok(/Esperando: Termo de rescisão \(TRCT\) da empresa/.test(await card.textContent()), 'quadro: o cartão mostra "⏳ Esperando: Termo de rescisão (TRCT)"');
  ok(await pg.$eval('.pv-k.espera', e => e.getAttribute('data-id')) === 'Pesp2' && await pg.evaluate(() => { const k = document.querySelector('.pv-k.espera'); return k.parentElement.querySelector('.pv-k') === k; }), 'quadro: quem espera vem primeiro na coluna');
  await card.screenshot({ path: pasta + '/espera-cartao.png' });
  // marcar outro pelo ⋯
  const outro = pg.locator('.pv-k[data-id="Pesp1"]');
  await outro.hover(); await outro.locator('.pv-mais').click();
  await pg.click('text=Esperando algo (ex.: termo de rescisão)');
  await pg.click('.dlg-espera button:has-text("Termo de rescisão (TRCT) da empresa")');
  await pg.click('.dlg-espera button:has-text("Salvar")');
  await pg.waitForSelector('.pv-k.espera[data-id="Pesp1"]', { timeout: 30000 });
  ok(true, 'quadro: ⋯ › "Esperando algo" marca outro cliente');
  // tela do processo: destaque e "Chegou"
  await pg.goto('http://localhost:8099/painel/#/processo/Pesp2');
  await pg.waitForSelector('.espera-destaque', { timeout: 60000 });
  await pg.locator('.espera-destaque').screenshot({ path: pasta + '/espera-processo.png' });
  await pg.click('.espera-destaque button:has-text("Chegou")');
  await pg.waitForSelector('.espera-destaque', { state: 'detached', timeout: 30000 });
  ok(!C.tabela_('Processos').linhas.find(p => p.id === 'Pesp2').aguarda, 'tela do processo: "✓ Chegou" tira o destaque');
  ok(!erros.length, 'sem erros no navegador' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('✗ ERRO', e); process.exit(1); });
