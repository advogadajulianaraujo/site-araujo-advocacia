// 8.97: calculadora de rescisão do painel e do site no Chromium (dados INVENTADOS): o exemplo de cálculo da usuária linha por linha,
// clicar na linha mostra a conta, deduções e resumo, pedido de demissão com "não cumpriu o aviso", celular sem rolagem lateral.
// Precisa do PostgreSQL de teste e de `python3 -m http.server 8099` na pasta do site (LEIA.md).
process.env.N = process.env.N || '20';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
S.sql('delete from painel_sessoes');
C.copiarParaSupabase_(240000, true);
(async () => {
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const abrir = async (W, nome, url, logado) => {
    const ctx = await b.newContext({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' });
    const pg = await ctx.newPage();
    pg.on('pageerror', e => erros.push(nome + ': ' + String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|whatsapp/i.test(m.text())) erros.push(nome + ': ' + m.text()); });
    if (logado) {
      const tok = logar('U1', '0'); const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === 'U1'));
      await pg.route('https://script.google.com/**', async r => {
        if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
        r.fulfill({ status: 200, contentType: 'application/json', body: C.doPost({ postData: { contents: r.request().postData() } }).getContent(), headers: { 'Access-Control-Allow-Origin': '*' } });
      });
      await pg.route('https://teste.supabase.co/**', async r => {
        if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
        const x = S.postgrest(r.request().url(), { method: r.request().method(), body: r.request().postData() }, 'anon');
        r.fulfill({ status: x.status, contentType: 'application/json', body: x.txt, headers: { 'Access-Control-Allow-Origin': '*' } });
      });
      await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); }, [JSON.stringify({ token: tok, usuario: u })]);
    }
    await pg.goto(url);
    return pg;
  };
  const semLado = async (pg, nome) => { const sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, nome + ': sem rolagem lateral (' + sw + ')'); };
  const preencher = async pg => {
    await pg.fill('form [name=salario]', '271840');
    await pg.fill('form [name=admissao]', '2026-08-11');
    await pg.fill('form [name=saida]', '2026-12-03');
    await pg.click('.seg-campo:has(input[name=fgts_dep]) .seg-bt >> text=Não depositou');
    await pg.check('form [name=mfgts]');
    await pg.click('form button[type=submit]');
    await pg.waitForSelector('.rc-tab', { timeout: 10000 });
  };
  for (const [W, nome] of [[1440, 'computador'], [390, 'celular']]) {
    const pg = await abrir(W, nome, 'http://localhost:8099/painel/#/calculadoras?c=rescisao', true);
    await pg.waitForSelector('form [name=salario]', { timeout: 60000 }); await pg.waitForTimeout(500);
    await preencher(pg);
    const linhas = await pg.$$eval('.rc-tab tr.rc-lin', l => l.map(tr => [...tr.children].map(c => c.textContent.replace(/^[+−]/, '').trim())));
    const acha = re => linhas.find(x => re.test(x[0])) || [];
    if (nome === 'computador') {
      ok(acha(/^Saldo de salário/)[1] === '271,84' && acha(/^Saldo de salário/)[2] === '21,75', 'saldo de salário 271,84 | FGTS 21,75');
      ok(acha(/^Aviso prévio/)[1] === '2.718,40' && acha(/^Aviso prévio/)[2] === '217,47', 'aviso 2.718,40 | 217,47');
      ok(acha(/^13º salário de 2026 sobre o aviso/)[1] === '226,53' && acha(/^Férias proporcionais sobre o aviso/)[1] === '226,53' && acha(/^1\/3 constitucional das férias sobre o aviso/)[1] === '75,51', 'o que vem do aviso logo abaixo dele (226,53 · 226,53 · 75,51)');
      ok(acha(/^13º salário de 2026 — 11\/08\/2026/)[1] === '906,13' && acha(/^13º salário de 2026 — 11\/08\/2026/)[2] === '72,49', '13º de 2026: 11/08 a 03/12 (4/12) 906,13 | 72,49');
      ok(acha(/^Diferenças mensais de FGTS/)[2] === '797,40' && acha(/^Indenização de 40%/)[2] === '356,66', 'diferenças mensais 797,40 e indenização de 40% 356,66 na coluna FGTS (sem o aviso — Tema 255)');
      const tot = await pg.$$eval('.rc-tab tr.rc-tot', l => l.map(tr => [...tr.children].map(c => c.textContent.trim())));
      ok(tot[0][1] === '5.633,11' && tot[0][2] === '329,83', 'total das verbas 5.633,11 | FGTS 329,83');
      ok(/Soma estimada/.test(await pg.$eval('.rc-final', e => e.textContent)) && /7\.117,00/.test(await pg.$eval('.rc-final', e => e.textContent)), 'resumo geral: soma estimada R$ 7.117,00');
      ok(!/líquido/i.test(await pg.$eval('.rc-resumo', e => e.textContent.replace(/não é o valor líquido/g, ''))), 'resumo sem "total líquido"');
      ok(/Data de admissão\s*11\/08\/2026/.test(await pg.$eval('.rc-dados', e => e.textContent)), 'dados para o cálculo no topo');
      await pg.click('.rc-lin:has-text("Indenização de 40%")');
      ok(/Tema 255/.test(await pg.$eval('.rc-conta:not([hidden])', e => e.textContent)), 'clicar na linha mostra a conta (indenização sem o aviso — Tema 255)');
      await pg.click('button:has-text("Mostrar todas as contas")');
      ok(await pg.$$eval('.rc-conta[hidden]', l => l.length) === 0, '"Mostrar todas as contas" abre todas');
      await pg.screenshot({ path: pasta + '/calc-pc.png', fullPage: true });
      // pedido de demissão: aviso com "não cumpriu" → dedução
      await pg.selectOption('form [name=motivo]', 'pedido');
      const ops = await pg.$$eval('form [name=aviso] option', l => l.map(o => o.value));
      ok(ops.join() === 'trabalhado,dispensado,nao_cumprido', 'pedido de demissão: opções do aviso próprias');
      await pg.selectOption('form [name=aviso]', 'nao_cumprido');
      await pg.fill('form [name=decimo_pago]', '30000');
      await pg.click('form button[type=submit]'); await pg.waitForSelector('.rc-ded', { timeout: 10000 });
      const ded = await pg.$eval('.rc-ded', e => e.textContent);
      ok(/Aviso prévio não cumprido/.test(ded) && /Adiantamento do 13º/.test(ded) && /− 300,00/.test(ded), 'deduções: aviso não cumprido e adiantamento do 13º');
      await pg.selectOption('form [name=motivo]', 'sem_justa');
      ok(await pg.$eval('form [name=aviso]', e => e.value) === 'indenizado', 'voltar para dispensa: aviso indenizado de novo');
      // 8.98: contrato de vários anos — férias SEM resposta não calcula (antes vinham todas "não foi paga" e o valor saía inflado)
      ok(await pg.$eval('form [name=decimo_ant]', e => e.parentElement.hidden), 'admissão no mesmo ano: não pergunta o 13º do ano passado');
      await pg.fill('form [name=admissao]', '2020-03-15'); await pg.fill('form [name=saida]', '2026-06-20'); await pg.dispatchEvent('form [name=saida]', 'change');
      ok(await pg.$$eval('.rc-ferias-lin', l => l.length) === 6 && await pg.$$eval('.rc-ferias-lin .seg-bt.ativo', l => l.length) === 0, '6 anos: 6 perguntas de férias, nenhuma marcada');
      ok(!(await pg.$eval('form [name=decimo_ant]', e => e.parentElement.hidden)), 'admissão em outro ano: pergunta o 13º do ano passado');
      await pg.click('form button[type=submit]'); await pg.waitForTimeout(300);
      ok(/Falta responder/.test(await pg.$eval('.calc-saida', e => e.textContent)) && await pg.$eval('.ferias-periodos', e => e.classList.contains('falta')), 'sem responder as férias: pede a resposta e não calcula');
      ok(await pg.$$eval('.rc-ferias-lin', l => l.filter(x => /Gozou fora do prazo/.test(x.textContent)).length) === 5, 'só os períodos com o prazo de concessão vencido têm "Gozou fora do prazo"');
      await pg.click('.rc-atalhos button:has-text("Só a última não foi gozada")');
      ok(await pg.$$eval('.rc-ferias-lin .seg-bt.ativo', l => l.map(b => b.dataset.v).join()) === 'prazo,prazo,prazo,prazo,prazo,nao', 'atalho "Só a última não foi gozada" responde todas');
      await pg.evaluate(() => { document.querySelector('details.rc-grupo').open = true; }); await (await pg.$('form.rc-form')).screenshot({ path: pasta + '/calc-form.png' }); await pg.evaluate(() => { document.querySelector('details.rc-grupo').open = false; });
      await pg.click('form button[type=submit]'); await pg.waitForSelector('.rc-tab', { timeout: 10000 });
      const tx = await pg.$eval('.rc-tab', e => e.textContent);
      ok(/Férias integrais de 15\/03\/2025 a 14\/03\/2026/.test(tx) && !/EM DOBRO/.test(tx) && !/Férias integrais de 15\/03\/2020/.test(tx), 'calcula só a última férias não gozada (sem dobro dos anos gozados)');
      ok(/13º salário de 2025 — a confirmar/.test(tx) && !/2025 em aberto/.test(tx), '13º do ano passado vem "a confirmar" e não soma');
      await pg.selectOption('form [name=aviso]', 'trabalhado'); await pg.click('form button[type=submit]'); await pg.waitForSelector('.rc-tab', { timeout: 10000 });
      ok(/48 dias: 30 trabalhados \(até 20\/06\/2026\) e 18 indenizados/.test(await pg.$eval('.rc-dados', e => e.textContent)) && /Aviso prévio indenizado \(18 dias — proporcional, além dos 30 trabalhados, do aviso de 48\)/.test(await pg.$eval('.rc-tab', e => e.textContent)), 'aviso trabalhado de 48 dias: 18 dias indenizados');
      // 8.99: caso de conferência da usuária (dados trocados): aviso misto, 13º por ano, férias, extrato do FGTS e Tema 255
      ok(await pg.$eval('form [name=av_trab]', e => e.parentElement.hidden), 'aviso trabalhado: sem os campos do aviso misto');
      await pg.fill('form [name=decimo_pago]', ''); // o adiantamento de 300,00 do teste anterior sairia nos descontos
      await pg.fill('form [name=salario]', '239200'); await pg.fill('form [name=admissao]', '2016-09-01'); await pg.fill('form [name=saida]', '2026-12-18'); await pg.dispatchEvent('form [name=saida]', 'change');
      await pg.selectOption('form [name=aviso]', 'misto');
      ok(!(await pg.$eval('form [name=av_trab]', e => e.parentElement.hidden)) && /60 dias/.test(await pg.$eval('.rc-form .rc-dica:not([hidden])', e => e.textContent)), 'aviso misto: campos dos dias e o aviso de 60 dias');
      await pg.fill('form [name=av_trab]', '30'); await pg.fill('form [name=av_ind]', '30');
      await pg.click('.rc-atalhos button:has-text("Só a última não foi gozada")');
      ok(await pg.$eval('.seg-campo:has(input[name=decimo_ant]) .seg-bt.ativo', e => e.textContent) === 'A confirmar' && /13º de 2025/.test(await pg.$eval('.seg-campo:has(input[name=decimo_ant]) > span', e => e.textContent)), '13º de 2025: "A confirmar" por padrão');
      await pg.click('.seg-campo:has(input[name=fgts_dep]) .seg-bt >> text=Os atrasados já estão em outro pedido da inicial');
      ok(await pg.$eval('.rc-somar', e => e.hidden), 'sem o valor do extrato: não pergunta os depósitos da rescisão');
      await pg.fill('form [name=fgts_base]', '2233365');
      ok(!(await pg.$eval('.rc-somar', e => e.hidden)), 'com o valor do extrato: pergunta se os depósitos da rescisão já estão nele');
      await pg.check('form [name=mfgts]');
      await pg.click('form button[type=submit]'); await pg.waitForSelector('.rc-resumo', { timeout: 10000 });
      const ln2 = await pg.$$eval('.rc-tab tr.rc-lin', l => l.map(tr => [...tr.children].map(c => c.textContent.replace(/^[+−]/, '').trim())));
      const a2 = re => ln2.find(x => re.test(x[0])) || [];
      ok(a2(/^13º salário de 2026 — /)[1] === '2.392,00' && a2(/^13º salário de 2027 pela projeção/)[1] === '199,33', 'dois anos de 13º em linhas separadas (2026: 2.392,00 · 2027: 199,33)');
      ok(a2(/^13º salário de 2025 — a confirmar/)[1] && !a2(/^13º salário de 2025 — a confirmar/)[2], '13º de 2025 a confirmar: só conferência, fora do total');
      const tot2 = await pg.$$eval('.rc-tab tr.rc-tot', l => l.map(tr => [...tr.children].map(c => c.textContent.trim())));
      ok(tot2[0][1] === '10.936,74' && tot2[0][2] === '513,49', 'verbas brutas 10.936,74 | FGTS rescisório 513,49');
      ok(a2(/^Indenização de 40%/)[2] === '8.933,46', 'indenização de 40% sobre o extrato: 8.933,46');
      const rs = await pg.$$eval('.rc-resumo tr', l => l.map(tr => [...tr.children].map(c => c.textContent.trim())));
      ok(rs.some(x => /^Subtotal bruto pago diretamente/.test(x[0]) && x[1] === '10.936,74') && rs.some(x => /^Depósitos e indenização na conta do FGTS/.test(x[0]) && x[1] === '9.446,95') && rs.some(x => /^Descontos e abatimentos/.test(x[0]) && x[1] === '0,00'), 'resumo: bruto direto, conta do FGTS e descontos');
      ok(/20\.383,69/.test(await pg.$eval('.rc-final', e => e.textContent)), 'soma estimada R$ 20.383,69');
      ok(/Último dia trabalhado\s*18\/12\/2026/.test(await pg.$eval('.rc-dados', e => e.textContent)) && /60 dias: 30 trabalhados \(até 18\/12\/2026\) e 30 indenizados — projeta o contrato até 17\/01\/2027/.test(await pg.$eval('.rc-dados', e => e.textContent)), 'dados: aviso misto projetado até 17/01/2027');
      await pg.screenshot({ path: pasta + '/calc-899.png', fullPage: true });
    } else {
      ok(linhas.length >= 8, 'celular: as 8 verbas na tabela');
      await semLado(pg, 'celular');
      await pg.screenshot({ path: pasta + '/calc-cel.png', fullPage: true });
    }
    await pg.context().close();
  }
  // site público
  const ps = await abrir(390, 'site', 'http://localhost:8099/calculadoras/', false);
  await ps.waitForSelector('#calc-rescisao'); await ps.waitForTimeout(400);
  await ps.fill('#calc-rescisao [name=salario]', '271840');
  await ps.fill('#calc-rescisao [name=admissao]', '2026-08-11');
  await ps.fill('#calc-rescisao [name=saida]', '2026-12-03');
  await ps.selectOption('#calc-rescisao [name=ferias_pend]', '0');
  await ps.selectOption('#calc-rescisao [name=fgts_dep]', 'nao');
  await ps.check('#calc-rescisao [name=mfgts]');
  await ps.click('#calc-rescisao button[type=submit]'); await ps.waitForSelector('#res-rescisao .calc-tab3', { timeout: 10000 });
  const txt = await ps.$eval('#res-rescisao', e => e.textContent);
  ok(/906,13/.test(txt) && /226,53/.test(txt) && /797,40/.test(txt) && /356,66/.test(txt) && /7\.117,00/.test(txt) && /Soma estimada/.test(txt), 'site: mesmo resultado (13º 906,13 + 226,53 sobre o aviso, FGTS 797,40, indenização 356,66, soma R$ 7.117,00)');
  ok(await ps.$eval('#calc-rescisao .campo-misto', e => e.hidden), 'site: campos do aviso misto escondidos');
  await ps.selectOption('#calc-rescisao [name=aviso]', 'misto');
  ok(!(await ps.$eval('#calc-rescisao .campo-misto', e => e.hidden)), 'site: "Trabalhado + indenizado" mostra os dias');
  await semLado(ps, 'site no celular');
  await ps.screenshot({ path: pasta + '/calc-site.png', fullPage: true });
  ok(erros.length === 0, 'sem erros no navegador' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  await b.close();
  console.log(falhas ? falhas + ' falha(s)' : 'calculadora 8.99: tudo certo');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
