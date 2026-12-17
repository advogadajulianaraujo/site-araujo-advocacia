// 8.101: Acompanhe no navegador — ficha mostra o bloqueio e libera; o site aceita o link com o código e a mensagem colada. Dados inventados.
process.env.N = process.env.N || '40';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
const adm = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };
const cli = C.tabela_('Clientes').linhas[1];
C.atualizarLinha_(C.tabela_('Clientes'), cli, { cpf_cnpj: '529.982.247-25', telefone: '48 99999-0000' });
const g = C.acessoCliente_({ id: cli.id, acao: 'gerar' }, adm);
for (let i = 0; i < 8; i++) { try { C.consultaCliente_({ cpf: '52998224725', codigo: 'ZZZZZZZZ' }); } catch (e) { /* bloqueia */ } }
C.copiarParaSupabase_(240000, true);
(async () => {
  const tok = logar('U1', '0');
  const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === 'U1'));
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const rotas = async pg => {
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
  };
  // ---- painel: ficha › Documentos e portal › Acesso do cliente ao site
  const pg = await b.newPage({ viewport: { width: 1440, height: 950 }, timezoneId: 'America/Sao_Paulo' });
  await rotas(pg);
  await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); }, [JSON.stringify({ token: tok, usuario: u })]);
  pg.on('dialog', d => d.accept());
  await pg.goto('http://localhost:8099/painel/#/cliente/' + cli.id);
  await pg.waitForSelector('text=Documentos e portal', { timeout: 60000 });
  await pg.click('text=Documentos e portal');
  await pg.click('summary:has-text("Acesso do cliente ao site")');
  await pg.waitForSelector('text=Bloqueado agora', { timeout: 30000 });
  ok(true, 'ficha: mostra "Bloqueado agora" com o horário em que libera');
  ok(await pg.locator('.acesso-situ details summary:has-text("Tentativas que não deram certo (8)")').count() === 1, 'ficha: lista as 8 tentativas que não deram certo');
  await pg.locator('.acesso-situ').screenshot({ path: pasta + '/acesso-bloqueado.png' });
  await pg.click('button:has-text("Desbloquear agora")');
  await pg.waitForSelector('text=Bloqueado agora', { state: 'detached', timeout: 30000 });
  ok(true, 'Desbloquear: o aviso some');
  await pg.click('button:has-text("Gerar código novo")');
  await pg.waitForSelector('.codigo-acesso', { timeout: 30000 });
  const novo = await pg.textContent('.codigo-acesso');
  const href = await pg.getAttribute('a.wa:has-text("Mandar no WhatsApp")', 'href');
  const msg = decodeURIComponent(href.split('text=')[1]);
  ok(msg.indexOf('acompanhe/#c=' + novo) >= 0 && /digite só o seu CPF/.test(msg), 'mensagem do WhatsApp com o link que já preenche o código');
  ok(await pg.locator('button:has-text("Copiar a mensagem")').count() === 1, 'botão para copiar a mensagem');
  await pg.locator('.acesso-situ').locator('..').screenshot({ path: pasta + '/acesso-gerado.png' });

  // ---- site: link com o código
  const sp = await b.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Sao_Paulo', deviceScaleFactor: 1 });
  await rotas(sp);
  await sp.goto('http://localhost:8099/acompanhe/#c=' + novo);
  await sp.waitForTimeout(400);
  ok(await sp.inputValue('#ac-cod') === novo, 'site: o link já preenche o código');
  ok(await sp.evaluate(() => location.hash) === '', 'site: o código sai do endereço logo depois');
  ok(/já veio pelo link/.test(await sp.textContent('#ac-dica')), 'site: avisa para digitar só o CPF');
  ok(await sp.evaluate(() => document.activeElement && document.activeElement.id) === 'ac-cpf', 'site: o cursor já vai para o CPF');
  await sp.screenshot({ path: pasta + '/site-link.png' });
  // CPF errado no dígito: nem vai ao servidor
  await sp.fill('#ac-cpf', '529.982.247-26');
  await sp.click('#acomp-form button');
  ok(/não está correto/.test(await sp.textContent('#ac-erro')), 'site: CPF com número errado avisa sem gastar tentativa');
  // colar a mensagem inteira do WhatsApp no campo do código
  await sp.fill('#ac-cod', '');
  await sp.$eval('#ac-cod', (el, t) => { const dt = new DataTransfer(); dt.setData('text/plain', t); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, msg);
  ok(await sp.inputValue('#ac-cod') === novo, 'site: colar a mensagem inteira acha o código');
  await sp.fill('#ac-cod', 'k7m2 q9x0');
  ok(/não tem as letras O, I e L nem os números 0 e 1/.test(await sp.textContent('#ac-dica')), 'site: digitou 0 → aviso das letras parecidas');
  // entra
  await sp.fill('#ac-cod', novo);
  await sp.fill('#ac-cpf', '52998224725');
  await sp.click('#acomp-form button');
  await sp.waitForSelector('.acomp-cab', { timeout: 30000 });
  ok(/Olá,/.test(await sp.textContent('.acomp-cab')), 'site: entrou com o CPF e o código do link');
  await sp.screenshot({ path: pasta + '/site-dentro.png' });
  // código errado: mensagem com as tentativas que restam
  await sp.click('button:has-text("Sair")');
  await sp.fill('#ac-cpf', '52998224725'); await sp.fill('#ac-cod', 'ZZZZZZZZ');
  await sp.click('#acomp-form button');
  await sp.waitForFunction(() => document.getElementById('ac-erro').textContent.length > 0, null, { timeout: 30000 });
  ok(/Restam 7 tentativas/.test(await sp.textContent('#ac-erro')), 'site: código errado diz quantas tentativas restam');
  await sp.screenshot({ path: pasta + '/site-erro.png' });

  ok(!erros.length, 'sem erros no navegador' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('✗ ERRO', e); process.exit(1); });
