// 8.96: abre a Agenda, as Audiências, o CRM e os Relatórios novos (desenho aprovado em 14/12/2026) no Chromium com dados INVENTADOS:
// semana em grade, lista e mês, o compromisso na gaveta; a pauta das audiências com os avisos e a ficha; o funil com a gaveta do contato
// e o arrastar; os números do mês e a página da Equipe; colaborador e celular sem rolagem lateral.
// Precisa do PostgreSQL de teste e de `python3 -m http.server 8099` na pasta do site (LEIA.md).
process.env.N = process.env.N || '60';
const T = require('./teste.js'); const { S, C, G, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
// ---------- Google Agenda de mentira (mesma ideia do etapaAgenda.mjs) ----------
const IDS = { 'ATENDIMENTOS': 'cal-at', 'AUDIÊNCIA CONCILIAÇÃO': 'cal-con', 'AUDIÊNCIA INSTRUÇÃO': 'cal-ins', 'PERÍCIAS': 'cal-per' };
const hora = (n, h, m) => new Date(T.dia(n) + 'T' + String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0') + ':00-03:00');
const proc = C.tabela_('Processos').linhas;
const evs = [];
const novo = (cal, id, titulo, ini, fim, extra) => evs.push(Object.assign({ cal, id, titulo, ini, fim, desc: '', local: '', diaTodo: false }, extra || {}));
novo('cal-con', 'e1', 'Audiência de conciliação ' + proc[1].numero, hora(0, 14, 0), hora(0, 15, 0), { local: 'Sala 3' });
novo('cal-at', 'e1b', 'Atendimento que bate com a audiência', hora(0, 14, 30), hora(0, 15, 30));
novo('cal-ins', 'e2', 'Instrução — ' + proc[2].numero, hora(2, 9), hora(2, 11));
novo('cal-per', 'e3', 'Perícia médica', new Date(T.dia(3) + 'T00:00:00-03:00'), new Date(T.dia(4) + 'T00:00:00-03:00'), { diaTodo: true, desc: 'Processo ' + proc[4].numero });
novo('cal-at', 'e5', 'Atendimento Cliente Novo', hora(1, 16), hora(1, 17));
novo('cal-at', 'e6', 'Reunião de equipe', hora(-1, 8, 30), hora(-1, 9, 30));
const embrulho = e => ({ getId: () => e.id, getTitle: () => e.titulo, getLocation: () => e.local, getDescription: () => e.desc, isAllDayEvent: () => e.diaTodo,
  getStartTime: () => e.ini, getEndTime: () => e.fim, getAllDayStartDate: () => e.ini });
const cal = id => ({ getId: () => id, getTimeZone: () => 'America/Sao_Paulo', getEvents: (a, b) => evs.filter(e => e.cal === id && e.fim > a && e.ini < b).sort((x, y) => x.ini - y.ini).map(embrulho) });
C.CalendarApp = { getCalendarById: id => cal(id), getCalendarsByName: n => IDS[n] ? [cal(IDS[n])] : [], Color: {} };
C.setConfig_('AGENDAS', JSON.stringify(IDS), 'teste');
for (const k of [...G.cache.keys()]) if (!k.startsWith('sessao_') && !k.startsWith('usr_')) G.cache.delete(k);
C.aquecerAgenda_();
// leads com datas de agora (o funil do mês e o "para fazer hoje")
{ const tL = C.tabela_('Leads'), agora = new Date().toISOString();
  C.inserirLinha_(tL, { id: 'LX961', criado_em: agora, nome: 'Contato Novo Teste', telefone: '48 99111-2233', etapa: 'novo', canal: 'Google', area: 'Trabalhista', assunto: 'Demitido sem receber a rescisão', responsavel: 'admin' });
  C.inserirLinha_(tL, { id: 'LX962', criado_em: agora, nome: '48 99222-3344', telefone: '48 99222-3344', etapa: 'contato', canal: 'Robô do WhatsApp', primeiro_contato_em: agora, proxima_acao: 'Ligar de novo', proxima_data: T.dia(-1) });
  C.inserirLinha_(tL, { id: 'LX963', criado_em: agora, nome: 'Fechou Teste', telefone: '48 99333-4455', etapa: 'ganho', canal: 'Indicação', primeiro_contato_em: agora, ganho_em: agora }); }
C.sbEnviarSujas_ && C.sbEnviarSujas_();
C.copiarParaSupabase_(240000, true);
(async () => {
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const abrir = async (usId, W, nome, rota) => {
    const tok = logar(usId, usId === 'U3' ? '2' : '0'); const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === usId));
    const ctx = await b.newContext({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' });
    const pg = await ctx.newPage();
    ctx.on('page', p => { if (p !== pg) p.close().catch(() => {}); });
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
  const semLado = async (pg, nome) => { const sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, nome + ': sem rolagem lateral (' + sw + ')'); };
  // ---------- Agenda ----------
  let pg = await abrir('U1', 1440, 'agenda', '#/agenda');
  await pg.waitForSelector('.k9-ag', { timeout: 60000 }); await pg.waitForTimeout(1200);
  ok(await pg.$('.k9-sem') !== null, 'agenda: abre na semana em grade');
  const evN = await pg.$$eval('.k9-sem .k9-ev', l => l.map(e => e.textContent));
  ok(evN.length >= 3, 'agenda: compromissos na grade (' + evN.length + ')');
  ok(await pg.$$eval('.k9-ev.conf', l => l.length) >= 2, 'agenda: os dois compromissos no mesmo horário aparecem como conflito');
  ok(await pg.$('.k9-mc .k9-mc-g') !== null && await pg.$$eval('.k9-ags input[type=checkbox]', l => l.length) >= 3, 'agenda: mini calendário e as agendas para ligar/desligar');
  await semLado(pg, 'agenda');
  await pg.screenshot({ path: pasta + '/ag-semana.png' });
  await pg.click('.k9-sem .k9-ev >> nth=0'); await pg.waitForSelector('.g96', { timeout: 10000 }); await pg.waitForTimeout(600);
  ok(/Onde|Agenda/.test(await pg.$eval('.g96', e => e.textContent)), 'agenda: o compromisso abre na gaveta à direita');
  await pg.screenshot({ path: pasta + '/ag-gaveta.png' });
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  ok(await pg.$('.g96') === null, 'agenda: Esc fecha a gaveta');
  await pg.click('.k9-ag-top button >> text=Lista'); await pg.waitForSelector('.k9-lista-ag', { timeout: 10000 });
  ok(await pg.$$eval('.k9-li-ag', l => l.length) >= 3, 'agenda: visão lista');
  await pg.click('.k9-ag-top button >> text=Mês'); await pg.waitForSelector('.k9-mes-g', { timeout: 10000 });
  ok(await pg.$$eval('.k9-mes-d', l => l.length) >= 28, 'agenda: visão mês');
  await pg.click('.k9-ag-top button >> text=Semana'); await pg.waitForSelector('.k9-sem', { timeout: 10000 });
  await pg.close();
  // ---------- Audiências ----------
  pg = await abrir('U1', 1440, 'aud', '#/audiencias');
  await pg.waitForSelector('.k9-au', { timeout: 60000 }); await pg.waitForTimeout(1200);
  const rows = await pg.$$eval('.k9-pauta .k9-ar', l => l.length);
  ok(rows >= 3, 'aud: a pauta com as audiências (' + rows + ')');
  ok(await pg.$$eval('.k9-avs i', l => l.length) >= 4, 'aud: as bolinhas dos 4 avisos em cada linha');
  ok(await pg.$('.k9-hoje') !== null, 'aud: o quadro de hoje ao lado');
  ok(await pg.$$eval('.k9-tabs .k9-tab', l => l.length) >= 4, 'aud: abas Próximas/Conciliação/Instrução/Perícias…');
  await semLado(pg, 'aud');
  await pg.screenshot({ path: pasta + '/aud-pauta.png' });
  await pg.click('.k9-pauta .k9-ar >> nth=0'); await pg.waitForSelector('.g96', { timeout: 10000 }); await pg.waitForTimeout(800);
  const gtxt = await pg.$eval('.g96', e => e.textContent);
  ok(/aviso|Aviso/.test(gtxt) && /Como vai ser|Online|Presencial/i.test(gtxt), 'aud: a ficha abre na gaveta com avisos e "como vai ser"');
  await pg.screenshot({ path: pasta + '/aud-ficha.png' });
  await pg.keyboard.press('Escape');
  await pg.click('.k9-tabs .k9-tab >> text=Conciliação'); await pg.waitForTimeout(800);
  ok(/conc/.test(await pg.evaluate(() => location.hash)), 'aud: aba Conciliação');
  await pg.click('button >> text=+ Lançar audiência'); await pg.waitForSelector('dialog input[name=numero]', { timeout: 10000 });
  ok(true, 'aud: "+ Lançar audiência" pede o número do processo');
  await pg.close();
  // ---------- CRM ----------
  pg = await abrir('U1', 1440, 'crm', '#/crm');
  await pg.waitForSelector('.k9-quadro', { timeout: 60000 }); await pg.waitForTimeout(800);
  ok(await pg.$$eval('.k9-qc', l => l.length) === 8, 'crm: quadro com as 8 etapas');
  ok(await pg.$$eval('.k9-cn > div', l => l.length) === 6 && await pg.$('.k9-funil-b i') !== null, 'crm: os 6 números do período e o funil agora');
  ok(await pg.$$eval('.k9-hc', l => l.length) >= 1, 'crm: "Para fazer hoje" com os atalhos');
  ok(/nome a confirmar/.test(await pg.$eval('.k9-quadro', e => e.textContent)), 'crm: contato sem nome aparece como "nome a confirmar"');
  await semLado(pg, 'crm');
  await pg.screenshot({ path: pasta + '/crm-quadro.png' });
  await pg.click('.k9-lc >> text=Contato Novo Teste'); await pg.waitForSelector('.g96 .k9-stp', { timeout: 10000 }); await pg.waitForTimeout(400);
  ok(/Mensagem pronta/.test(await pg.$eval('.g96', e => e.textContent)) && await pg.$('.g96 textarea') !== null, 'crm: a gaveta do contato com etapa, mensagem pronta e conversa');
  await pg.screenshot({ path: pasta + '/crm-gaveta.png' });
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // arrastar Novo → Em conversa
  const a = await pg.$eval('.k9-lc >> text=Contato Novo Teste', e => { const r = e.closest('.k9-lc').getBoundingClientRect(); return { x: r.x, y: r.y }; });
  const d = await pg.$eval('.k9-qc >> nth=1', e => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y }; });
  await pg.mouse.move(a.x + 40, a.y + 15); await pg.mouse.down(); await pg.mouse.move(a.x + 60, a.y + 30, { steps: 5 }); await pg.mouse.move(d.x + 60, d.y + 80, { steps: 10 }); await pg.mouse.up();
  await pg.waitForTimeout(2500);
  ok(C.tabela_('Leads').linhas.find(l => l.id === 'LX961').etapa === 'contato', 'crm: arrastar o cartão muda a etapa');
  await pg.click('.k9-hc >> nth=0'); await pg.waitForTimeout(600);
  ok(/f=/.test(await pg.evaluate(() => location.hash)), 'crm: clicar no atalho filtra o quadro');
  await pg.close();
  // ---------- Relatórios ----------
  pg = await abrir('U1', 1440, 'rel', '#/relatorios');
  await pg.waitForSelector('.k9-kpis', { timeout: 60000 }); await pg.waitForTimeout(1500);
  ok(await pg.$$eval('.k9-kp', l => l.length) === 6, 'rel: 6 números do mês');
  ok((await pg.$eval('.k9-achado', e => e.textContent)).length > 20, 'rel: a frase do mês — ' + await pg.$eval('.k9-achado', e => e.textContent));
  ok(await pg.$$eval('.k9-cols > a', l => l.length) === 12, 'rel: entradas e saídas em 12 colunas');
  ok(await pg.$('.k9-fig svg path') !== null, 'rel: clientes × contratos em linhas');
  ok(await pg.$('.k9-fun .k9-fu') !== null, 'rel: o funil do mês');
  ok(await pg.$$eval('.k9-hb', l => l.length) >= 3, 'rel: processos por área e origem dos contatos');
  await semLado(pg, 'rel');
  await pg.screenshot({ path: pasta + '/rel-mes.png', fullPage: true });
  await pg.click('.k9-cols > a >> nth=9'); await pg.waitForTimeout(2500);
  ok(/mes=/.test(await pg.evaluate(() => location.hash)) && await pg.$('.k9-kpis') !== null, 'rel: clicar numa coluna abre aquele mês');
  await pg.click('.k9-mais > summary'); await pg.waitForTimeout(1500);
  ok(await pg.$$eval('.k9-mais .rel-cartao', l => l.length) >= 3, 'rel: "Ver todos os gráficos" abre os gráficos antigos');
  await pg.goto('http://localhost:8099/painel/#/relatorios?ver=equipe'); await pg.waitForSelector('.k9-tbl table', { timeout: 60000 }); await pg.waitForTimeout(800);
  ok(await pg.$$eval('.k9-tbl tbody tr', l => l.length) >= 1, 'rel: Equipe com uma linha por pessoa');
  await pg.click('.k9-seg button >> text=Mês'); await pg.waitForTimeout(1500);
  ok(/per=mes/.test(await pg.evaluate(() => location.hash)), 'rel: Equipe por mês');
  await pg.screenshot({ path: pasta + '/rel-equipe.png' });
  await pg.close();
  // ---------- colaborador ----------
  pg = await abrir('U2', 1280, 'colab', '#/agenda');
  await pg.waitForSelector('.k9-ag', { timeout: 60000 }); await pg.waitForTimeout(800); await semLado(pg, 'colab agenda');
  await pg.goto('http://localhost:8099/painel/#/audiencias'); await pg.waitForSelector('.k9-au', { timeout: 60000 }); await pg.waitForTimeout(800); await semLado(pg, 'colab audiências');
  await pg.close();
  // ---------- celular ----------
  for (const [rota, sel, arq] of [['#/agenda', '.k9-lista-ag', 'cel-agenda'], ['#/audiencias', '.k9-au', 'cel-aud'], ['#/crm', '.k9-quadro', 'cel-crm'], ['#/relatorios', '.k9-kpis', 'cel-rel']]) {
    pg = await abrir('U1', 390, 'cel ' + rota, rota);
    await pg.waitForSelector(sel, { timeout: 60000 }); await pg.waitForTimeout(1200);
    await semLado(pg, 'cel ' + rota);
    await pg.screenshot({ path: pasta + '/' + arq + '.png' });
    await pg.close();
  }
  await b.close();
  ok(!erros.length, 'sem erros no navegador' + (erros.length ? ': ' + erros.slice(0, 5).join(' | ') : ''));
  console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
