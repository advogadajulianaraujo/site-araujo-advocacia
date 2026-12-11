// 8.87: abre a tela nova de Clientes no Chromium com dados inventados (Google e Supabase simulados) e tira as fotos.
process.env.N = process.env.N || '300';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
C.responsaveisProcessos887_();
C.copiarParaSupabase_(240000, true);
(async () => {
  const tok = logar('U1', '0');
  const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === 'U1'));
  const b = await chromium.launch(); const erros = [];
  for (const [W, nome] of [[1360, 'cli-pc'], [390, 'cli-cel']]) {
    const pg = await b.newPage({ viewport: { width: W, height: 900 }, timezoneId: 'America/Sao_Paulo' });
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
    await pg.goto('http://localhost:8099/painel/#/clientes');
    await pg.waitForSelector('.cli2-r', { timeout: 60000 });
    await pg.waitForTimeout(1500);
    const n = await pg.$$eval('.cli2-r', l => l.length), quem = await pg.$$eval('.cli2 .qm', l => l.length);
    console.log(nome, 'linhas', n, 'chips de responsável', quem);
    await pg.screenshot({ path: pasta + '/' + nome + '.png', fullPage: true }); await pg.screenshot({ path: pasta + '/' + nome + '-topo.png' });
    // clicar numa bolinha filtra a lista
    await pg.click('.cli2-metro .st[data-g="and"]'); await pg.waitForTimeout(500);
    console.log(nome, 'filtro andamento:', await pg.$eval('.cli2-fa', e => e.textContent));
    await pg.fill('.cli2-bwrap input', 'a'); await pg.type('.cli2-bwrap input', 'n'); await pg.waitForTimeout(400);
    console.log(nome, 'busca rápida:', await pg.$$eval('.cli2-bres a', l => l.length), 'resultado(s)');
    await pg.close();
  }
  console.log('erros:', erros.slice(0, 5));
  await b.close();
})().catch(e => { console.log('ERRO', e); process.exit(1); });
