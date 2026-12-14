// 8.95: abre a Biblioteca (só Documentos) no Chromium com dados INVENTADOS: a folha no meio já preenchida (prévia calculada no navegador,
// sem ir ao Google), o cliente e os documentos à direita, a proposta como item da lista, o atalho das Calculadoras no Início e o celular.
// Precisa do PostgreSQL de teste e de `python3 -m http.server 8099` na pasta do site (LEIA.md).
process.env.N = process.env.N || '40';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
const agora = new Date().toISOString();
C.inserirLinha_(C.tabela_('Clientes'), { id: 'CB951', tipo: 'PF', nome: 'Rosana Inventada Prévia', sexo: 'F', cpf_cnpj: '529.982.247-25', rg: '7.654.321', profissao: 'auxiliar de cozinha',
  estado_civil: 'casada', endereco: 'Rua das Acácias, 45, Centro', cidade: 'Imbituba', uf: 'SC', cep: '88780-000', telefone: '48 99111-2233', tipo_acao: 'Ação trabalhista (reclamatória)', criado_em: agora });
C.inserirLinha_(C.tabela_('Clientes'), { id: 'CB952', tipo: 'PF', nome: 'Otávio Sem Cadastro Teste', cpf_cnpj: '111.444.777-35', cidade: 'Tubarão', uf: 'SC', criado_em: agora });
C.comTrava_(() => { C.setConfig_('ESCRITORIO_EMAIL', 'contato@exemplo.test'); Object.keys(C.MODELOS).forEach(k => { if (C.MODELOS[k].config) C.setConfig_(C.MODELOS[k].config, 'docfalso_' + k); }); });
C.copiarParaSupabase_(240000, true);
(async () => {
  const b = await chromium.launch(); const erros = [], google = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const abrir = async (usId, W, nome, rota, opc) => {
    const tok = logar(usId, usId === 'U3' ? '2' : '0'); const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === usId));
    const ctx = await b.newContext(Object.assign({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' }, opc || {}));
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(nome + ': ' + String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_/i.test(m.text())) erros.push(nome + ': ' + m.text()); });
    pg.on('dialog', dd => dd.accept());
    await ctx.route(/comunicaapi/, r => r.abort());
    await pg.route('https://script.google.com/**', async r => {
      if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      const j = JSON.parse(r.request().postData()); google.push(j.acao === 'lote' ? j.dados.pedidos.map(p => p.acao).join(',') : j.acao);
      const out = C.doPost({ postData: { contents: r.request().postData() } }).getContent();
      r.fulfill({ status: 200, contentType: 'application/json', body: out, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await pg.route('https://teste.supabase.co/**', async r => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
      const x = S.postgrest(r.request().url(), { method: r.request().method(), body: r.request().postData() }, 'anon');
      r.fulfill({ status: x.status, contentType: 'application/json', body: x.txt, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); }, [JSON.stringify({ token: tok, usuario: u })]);
    await pg.goto('http://localhost:8099/painel/' + rota);
    return pg;
  };
  // ---------- computador ----------
  let pg = await abrir('U2', 1440, 'estagiário', '#/modelos');
  await pg.waitForSelector('.bib-grade', { timeout: 60000 });
  ok(await pg.$eval('.lateral a[data-aba=modelos] span', e => e.textContent) === 'Biblioteca', 'menu: "Documentos" virou "Biblioteca"');
  ok(!(await pg.$$eval('#subabas a', l => l.map(e => e.textContent))).some(t => /Calculadoras|Horas|Jurisprud|Gravar/.test(t)), 'Biblioteca sem as sub-abas (calculadoras, horas, jurisprudência, gravar)');
  await pg.waitForSelector('.bib-folha', { timeout: 30000 });
  ok(/\[NOME DO CLIENTE\]/.test(await pg.$eval('.bib-folha', e => e.textContent)) && await pg.$('.bib-folha .bib-fv') !== null, 'sem cliente: a folha mostra onde o cliente entra (tracejado)');
  ok(await pg.$$eval('.bib-abas button', l => l.length) === 2, 'procuração e contrato já escolhidos (abas sobre a folha)');
  ok(await pg.$('input[name=parte_contraria]') === null, 'sem o campo "parte contrária"');
  const grupos = await pg.$$eval('.bib-grupo summary > span', l => l.map(e => e.textContent));
  ok(grupos.length >= 5 && grupos.includes('Petições') && grupos.includes('Contratos de honorários'), 'todos os documentos em grupos — ' + grupos.join(' | '));
  ok(await pg.$('.bib-prop') !== null, '"Proposta de honorários" está na lista de documentos');
  // escolhe o cliente
  await pg.fill('.bib-card .bib-busca', 'rosana'); await pg.click('.bib-sug button >> text=Rosana Inventada Prévia');
  await pg.waitForFunction(() => /ROSANA INVENTADA PRÉVIA/.test((document.querySelector('.bib-folha') || {}).textContent || ''), null, { timeout: 20000 });
  const tf = await pg.$eval('.bib-folha', e => e.textContent);
  ok(/auxiliar de cozinha/.test(tf) && /Justiça do Trabalho/.test(tf), 'com a cliente: nome, qualificação e poderes da área trabalhista na folha');
  ok(await pg.$('.bib-folha .bib-fc') !== null && await pg.$('.bib-folha .bib-fx') !== null, 'o que veio do cadastro (dourado) e das escolhas (azul) aparece destacado');
  ok(/Cadastro completo/.test(await pg.$eval('.bib-cli', e => e.textContent)), 'selo "cadastro completo"');
  await pg.click('.bib-abas button:nth-child(2)'); await pg.waitForTimeout(400);
  ok(/CONTRATANTE/.test(await pg.$eval('.bib-folha', e => e.textContent)) && await pg.$('.bib-folha.mini') !== null, 'aba do contrato: folha do contrato em uma folha');
  // recibo: aparece o quadro e o valor entra na folha
  await pg.click('.bib-grupo summary >> text=Recibos e cobrança'); await pg.check('input[name=doc][value=recibo]');
  await pg.waitForSelector('input[name=recibo_valor]:visible'); await pg.type('input[name=recibo_valor]', '150000');
  await pg.waitForFunction(() => /1\.500,00/.test((document.querySelector('.bib-folha') || {}).textContent || ''), null, { timeout: 20000 });
  ok(true, 'recibo: o valor digitado aparece na folha');
  // petição: o quadro do processo aparece
  await pg.click('.bib-grupo summary >> text=Petições'); await pg.check('input[name=doc][value=dilacao]'); await pg.waitForTimeout(500);
  ok(await pg.$eval('#f-numero_processo', e => e.offsetParent !== null), 'petição escolhida: aparece o número do processo');
  await pg.waitForFunction(() => /número do processo/.test((document.querySelector('.bib-centro') || {}).textContent || ''), null, { timeout: 20000 });
  ok(true, 'sem o número: aviso na folha');
  ok(!google.some(a => /documentos\.previa/.test(a)), 'a prévia foi calculada no navegador (nada de documentos.previa no Google) — Google: ' + [...new Set(google)].join(' · '));
  let sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'computador: sem rolagem lateral (' + sw + ')');
  await pg.click('.bib-abas button:first-child'); await pg.waitForTimeout(300);
  await pg.screenshot({ path: pasta + '/bib-computador.png' });
  // gerar sem a pasta do Drive (no teste o Google não existe): mostra o erro, não trava
  await pg.uncheck('input[name=doc][value=dilacao]'); await pg.waitForTimeout(300);
  await pg.click('.bib-gerar'); await pg.waitForTimeout(3000);
  ok((await pg.$eval('.bib-rodape-form .erro', e => e.textContent)).length > 0 && await pg.$eval('.bib-gerar', e => !e.disabled), 'gerar: no teste (sem Google Drive) mostra o erro e o botão volta');
  // Início: atalho das Calculadoras
  await pg.goto('http://localhost:8099/painel/#/inicio'); await pg.waitForSelector('.i3-calc', { timeout: 60000 });
  ok(await pg.$eval('.i3-calc', e => e.getAttribute('href')) === '#/calculadoras', 'Início: atalho das Calculadoras na faixa');
  await pg.close();
  for (const [us, nm] of [['U1', 'adm'], ['U3', 'rh'], ['U4', 'advogada']]) {
    const p2 = await abrir(us, 1300, nm, '#/inicio'); await p2.waitForSelector('.i3-calc', { timeout: 60000 }).catch(() => {});
    ok(await p2.$('.i3-calc') !== null, 'Início (' + nm + '): atalho das Calculadoras');
    await p2.waitForTimeout(1500); await p2.screenshot({ path: pasta + '/bib-inicio-' + nm + '.png', clip: { x: 0, y: 0, width: 1300, height: 420 } }); await p2.close();
  }
  // ---------- celular ----------
  pg = await abrir('U2', 390, 'celular', '#/modelos?cliente=CB952&docs=procuracao,hipossuficiencia', { isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await pg.waitForSelector('.bib-folha', { timeout: 60000 });
  await pg.waitForFunction(() => /OTÁVIO SEM CADASTRO TESTE/.test((document.querySelector('.bib-folha') || {}).textContent || ''), null, { timeout: 20000 }).catch(() => {});
  ok(/Falta no cadastro/.test(await pg.$eval('.bib-lado', e => e.textContent)), 'celular: cliente com cadastro incompleto mostra o que falta');
  sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'celular: sem rolagem lateral (' + sw + ')');
  await pg.screenshot({ path: pasta + '/bib-celular.png', fullPage: true });
  ok(!erros.length, 'sem erros no navegador ' + erros.slice(0, 3).join(' / '));
  await b.close();
  console.log(falhas ? `FALHOU (${falhas})` : 'navBib895: tudo certo');
  process.exitCode = falhas ? 1 : 0;
})().catch(e => { console.log('ERRO', e); process.exitCode = 1; });
