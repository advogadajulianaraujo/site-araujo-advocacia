// 8.94: abre a tela de Cobranças (modelo aprovado em 14/12/2026) no Chromium com dados inventados: o mês, Cobrar hoje (régua), PIX para
// conferir, o cliente na lateral (parcelas, régua, WhatsApp → aviso gravado, pagamento com recibo, cliente respondeu), o RH sem totais e o celular.
// Precisa do PostgreSQL de teste e de `python3 -m http.server 8099` na pasta do site (LEIA.md).
process.env.N = process.env.N || '120';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
const hoje = C.hojeSP_(), d = n => C.somarDias_(hoje, n), agora = new Date().toISOString();
{ // clientes inventados para cada caso da régua
  const tC = C.tabela_('Clientes'), tH = C.tabela_('Honorarios'), tQ = C.tabela_('Parcelas'), tA = C.tabela_('Avisos'), tX = C.tabela_('Pix');
  const cli = (id, nome) => C.inserirLinha_(tC, { id, tipo: 'PF', nome, telefone: '48 99876-' + id.slice(-4).replace(/\D/g, '0').padStart(4, '0'), criado_em: agora });
  const hon = (id, cid, desc, obs) => C.inserirLinha_(tH, { id, cliente_id: cid, tipo: 'parcelado', descricao: desc, situacao: 'ativo', observacoes: obs || '', criado_em: agora });
  const par = (id, h, cid, n, venc, pago) => C.inserirLinha_(tQ, { id, honorario_id: h, cliente_id: cid, numero: String(n), vencimento: venc, valor: '400.00', pago_em: pago || '', valor_pago: pago ? '400.00' : '', forma: pago ? 'Pix' : '' });
  cli('CX9401', 'Marcos Régua Atrasado'); hon('HX9401', 'CX9401', 'Contrato trabalhista'); par('QX94011', 'HX9401', 'CX9401', 1, d(-60), d(-60)); par('QX94012', 'HX9401', 'CX9401', 2, d(-30)); par('QX94013', 'HX9401', 'CX9401', 3, d(-5)); par('QX94014', 'HX9401', 'CX9401', 4, d(25));
  [-28, -20].forEach(n => C.inserirLinha_(tA, { chave: 'cobav:CX9401:' + d(n), tipo: 'cobrança', ref: 'CX9401', em: d(n) + 'T15:00:00Z', por: 'Lara Teste' }));
  cli('CX9402', 'Cláudia Vence Hoje'); hon('HX9402', 'CX9402', 'Inventário'); par('QX94021', 'HX9402', 'CX9402', 1, d(-30), d(-30)); par('QX94022', 'HX9402', 'CX9402', 2, hoje);
  cli('CX9403', 'Patrícia Lembrar Antes'); hon('HX9403', 'CX9403', 'Divórcio'); par('QX94031', 'HX9403', 'CX9403', 1, d(2));
  cli('CX9404', 'Eduarda Respondeu Teste'); hon('HX9404', 'CX9404', 'Ação cível'); par('QX94041', 'HX9404', 'CX9404', 1, d(-12));
  C.inserirLinha_(tA, { chave: 'cobresp:CX9404', tipo: 'paga na sexta', ref: d(4), em: d(-1) + 'T15:00:00Z', por: 'Lara Teste' });
  cli('CX9405', 'Igor Acordo Teste'); hon('HX9405', 'CX9405', 'Acordo na audiência', '[acordo:9000|3|30] [pagador:Construtora Teste]'); par('QX94051', 'HX9405', 'CX9405', 1, d(1));
  C.inserirLinha_(tX, { id: 'pix:x94', recebido_em: agora, valor: '400.00', pagador: 'M REGUA', situacao: 'a conferir', cliente_id: 'CX9401', sugestao: 'QX94012', motivo: 'nome abreviado e mesmo valor' });
}
C.copiarParaSupabase_(240000, true);
(async () => {
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const abrir = async (usId, W, nome, rota, opc) => {
    const tok = logar(usId, usId === 'U3' ? '2' : '0'); const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === usId));
    const ctx = await b.newContext(Object.assign({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' }, opc || {}));
    const pg = await ctx.newPage();
    ctx.on('page', p => { if (p !== pg) p.close().catch(() => {}); }); // a aba do WhatsApp
    pg.on('pageerror', e => erros.push(nome + ': ' + String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|whatsapp/i.test(m.text())) erros.push(nome + ': ' + m.text()); });
    pg.on('dialog', dd => dd.accept());
    await ctx.route(/whatsapp|wa\.me/, r => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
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
    await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); try { localStorage.setItem('whats_modo', 'web'); } catch (e) { } }, [JSON.stringify({ token: tok, usuario: u })]);
    await pg.goto('http://localhost:8099/painel/' + rota);
    return pg;
  };
  // ---------- administração ----------
  let pg = await abrir('U1', 1440, 'adm', '#/financeiro');
  await pg.waitForSelector('.c9-aba', { timeout: 60000 }); await pg.waitForTimeout(1500);
  const abas = await pg.$$eval('.c9-aba', l => l.map(e => e.textContent));
  ok(abas.length === 6 && /Cobrar hoje/.test(abas[0]), 'adm: 6 abas — ' + abas.join(' | '));
  ok(await pg.$('.c9-mes .c9-barra') !== null && await pg.$$eval('.c9-fg', l => l.length) === 4, 'adm: o mês com a barra e os 4 números');
  const linhas = await pg.$$eval('.c9-li .c9-nm b', l => l.map(e => e.textContent));
  ok(['Marcos Régua Atrasado', 'Cláudia Vence Hoje', 'Patrícia Lembrar Antes'].every(n => linhas.includes(n)), 'adm: Cobrar hoje tem atrasado, vence hoje e lembrar — ' + linhas.slice(0, 8).join(', '));
  ok(!linhas.includes('Eduarda Respondeu Teste') && !linhas.includes('Igor Acordo Teste'), 'adm: quem respondeu (espera a data) e o acordo não aparecem hoje');
  const subMarcos = await pg.$eval('.c9-li >> text=Marcos Régua Atrasado', e => e.closest('.c9-li').textContent);
  ok(/3º aviso/.test(subMarcos) && /2 parcelas/.test(subMarcos), 'adm: Marcos = 3º aviso, 2 parcelas juntas — ' + subMarcos.slice(0, 90));
  ok(await pg.$('.c9-pix .c9-px') !== null, 'adm: PIX para conferir em cima, com a parcela sugerida');
  let sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'adm: sem rolagem lateral (' + sw + ')');
  await pg.screenshot({ path: pasta + '/cob-hoje.png' });
  // abre o Marcos: parcelas, régua, mensagem
  await pg.click('.c9-li >> text=Marcos Régua Atrasado'); await pg.waitForSelector('.c9-painel .c9-pq', { timeout: 20000 }); await pg.waitForTimeout(600);
  ok(await pg.$$eval('.c9-painel .c9-pq', l => l.length) === 4, 'adm: as 4 parcelas do honorário em quadradinhos');
  ok(await pg.$$eval('.c9-painel .c9-regua span.f', l => l.length) === 3 && await pg.$('.c9-painel .c9-regua span.h') !== null, 'adm: régua com venceu + 2 avisos feitos e o 3º para hoje');
  const href = await pg.$eval('.c9-painel .c9-hj .btn.wa', e => e.getAttribute('href'));
  ok(/wa\.me\/55\d+\?text=/.test(href) && /parcelas/.test(decodeURIComponent(href)), 'adm: mensagem pronta falando das 2 parcelas');
  await pg.screenshot({ path: pasta + '/cob-painel.png' });
  await pg.click('.c9-painel .c9-hj .btn.wa'); await pg.waitForTimeout(2500);
  ok(C.tabela_('Avisos').linhas.some(a => a.chave === 'cobav:CX9401:' + hoje && a.tipo === 'cobrança'), 'adm: o aviso de hoje ficou gravado (régua)');
  ok(/Já avisado/.test(await pg.$eval('.c9-painel .c9-hj .btn.wa', e => e.textContent)), 'adm: o botão virou "✓ Já avisado"');
  ok(/1/.test(await pg.$eval('.c9-prog b', e => e.textContent)), 'adm: a barra do dia contou 1 feito');
  // pagamento com recibo (a parcela de hoje da Cláudia)
  await pg.click('.c9-li >> text=Cláudia Vence Hoje'); await pg.waitForSelector('.c9-painel .c9-pq', { timeout: 20000 });
  await pg.click('.c9-painel .c9-hj button >> text=Registrar pagamento'); await pg.waitForSelector('.c9-form select', { timeout: 5000 });
  await pg.click('.c9-form .c9-ch >> text=Dinheiro'); await pg.click('.c9-form button[type=submit]'); await pg.waitForTimeout(4000);
  const pg2 = C.tabela_('Parcelas').linhas.find(q => q.id === 'QX94022');
  ok(pg2 && pg2.pago_em && pg2.forma === 'Dinheiro', 'adm: pagamento registrado (forma ' + (pg2 && pg2.forma) + ')');
  // cliente respondeu (Marcos)
  await pg.click('.c9-aba >> text=Em atraso'); await pg.waitForSelector('.c9-li', { timeout: 20000 }); await pg.waitForTimeout(800);
  await pg.click('.c9-li >> text=Eduarda Respondeu Teste'); await pg.waitForSelector('.c9-painel .c9-hj.az', { timeout: 10000 });
  ok(/Combinou pagar até/.test(await pg.$eval('.c9-painel .c9-hj.az', e => e.textContent)), 'adm: quem respondeu mostra a data combinada');
  await pg.screenshot({ path: pasta + '/cob-atraso.png' });
  // aba Ação de cobrança continua com a tabela das etapas
  await pg.click('.c9-aba >> text=Ação de cobrança'); await pg.waitForTimeout(2500);
  ok(await pg.$('.c9-acaobox') !== null, 'adm: a aba Ação de cobrança abre o quadro de sempre');
  // mês anterior
  await pg.click('.c9-seta[aria-label="Mês anterior"]'); await pg.waitForSelector('.c9-mesvolta', { timeout: 20000 });
  ok(/Recebidas/.test(await pg.$eval('.c9-aba.at', e => e.textContent)), 'adm: mês anterior abre nas Recebidas daquele mês');
  await pg.close();
  // ---------- RH: sem totais ----------
  pg = await abrir('U3', 1440, 'rh', '#/financeiro');
  await pg.waitForSelector('.c9-aba', { timeout: 60000 }); await pg.waitForTimeout(1200);
  ok(await pg.$('.c9-mes.c9-rh') !== null && await pg.$('.c9-mes .c9-barra') === null, 'rh: o mês só com as contagens (sem totais)');
  ok(await pg.$$eval('.c9-gcab .r', l => l.length) === 0, 'rh: sem soma nos grupos');
  await pg.screenshot({ path: pasta + '/cob-rh.png' });
  await pg.close();
  // ---------- celular ----------
  pg = await abrir('U1', 390, 'cel', '#/financeiro');
  await pg.waitForSelector('.c9-li', { timeout: 60000 }); await pg.waitForTimeout(1200);
  sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'cel: sem rolagem lateral (' + sw + ')');
  await pg.click('.c9-li >> nth=0'); await pg.waitForTimeout(800);
  const dentro = await pg.$eval('.c9-painel', e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1; });
  ok(dentro, 'cel: o cliente abre por cima da lista');
  await pg.screenshot({ path: pasta + '/cob-cel.png' });
  await pg.close(); await b.close();
  ok(!erros.length, 'sem erros no navegador' + (erros.length ? ': ' + erros.slice(0, 4).join(' | ') : ''));
  console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
