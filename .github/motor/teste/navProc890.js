// 8.90: abre a tela nova de Processos (Petição inicial, Na Justiça, No INSS) no Chromium com dados inventados e tira as fotos.
process.env.N = process.env.N || '300';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
{ // petições sem número em cada etapa, uma com dois clientes, uma tentativa de acordo e pedidos no INSS (dados inventados)
  const tC = C.tabela_('Clientes'), tP = C.tabela_('Processos'), tI = C.tabela_('Inss'), cl = tC.linhas.slice(0, 14), hoje = new Date().toISOString();
  const d = n => new Date(Date.now() - n * 864e5).toISOString();
  [['docs', 12, ''], ['docs', 2, ''], ['fazer', 4, 'sim'], ['fazer', 15, 'sim'], ['avisar', 3, 'sim'], ['protocolar', 1, 'sim']].forEach(([e, dias, ok], i) =>
    C.inserirLinha_(tP, { id: 'Ppet890' + i, cliente_id: cl[i].id, numero: '', fase: 'contratado', status: 'ativo', area: i % 2 ? 'Cível' : 'Trabalhista', parte_contraria: 'Empresa Exemplo ' + i + ' Ltda', responsavel: 'Davi', criado_em: d(dias),
      docs_ok: ok, inicial_feita_em: ['avisar', 'protocolar'].includes(e) ? d(2) : '', inicial_enviada_em: e === 'protocolar' ? d(1) : '', coautores: i === 2 ? cl[13].id : '' }));
  C.inserirLinha_(tP, { id: 'Pacordo890', cliente_id: cl[6].id, numero: '5000001-11.2026.8.24.0075', fase: 'ajuizado', status: 'ativo', area: 'Cível', parte_contraria: 'Banco Exemplo S.A.', acordo_tent: 'pendente', criado_em: d(20), inicial_feita_em: d(5), inicial_enviada_em: d(3) });
  C.inserirLinha_(tP, { id: 'Pprev890', cliente_id: cl[7].id, numero: '', fase: 'contratado', status: 'ativo', area: 'Previdenciário', tipo_acao: 'Aposentadoria por idade', criado_em: d(5) });
  [['assinado', 3], ['protocolado', 50], ['protocolado', 10], ['analise', 30], ['exigencia', 4], ['deferido', 2]].forEach(([e, dias], i) =>
    C.inserirLinha_(tI, { id: 'N890' + i, cliente_id: cl[8 + (i % 5)].id, beneficio: 'BPC/LOAS', protocolo: e === 'assinado' ? '' : '12345678' + i, der: e === 'assinado' ? '' : d(dias + 5).slice(0, 10), etapa: e, etapa_em: d(dias), responsavel: 'Davi',
      exigencia_prazo: e === 'exigencia' ? new Date(Date.now() + 26 * 864e5).toISOString().slice(0, 10) : '', criado_em: d(dias + 6) }));
}
C.copiarParaSupabase_(240000, true);
(async () => {
  const tok = logar('U1', '0');
  const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === 'U1'));
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  for (const [W, nome] of [[1440, 'proc-pc'], [390, 'proc-cel']]) {
    const pg = await b.newPage({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' });
    pg.on('pageerror', e => erros.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()); });
    await pg.route('https://script.google.com/**', async r => {
      if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      const out = C.doPost({ postData: { contents: r.request().postData() } }).getContent();
      try { const pd = JSON.parse(r.request().postData()); if (process.env.LOGA && !/listar|resumo|sessao|lote/.test(pd.acao || '')) console.log('  →', pd.acao, out.slice(0, 160)); } catch (e) { /* lote */ }
      r.fulfill({ status: 200, contentType: 'application/json', body: out, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await pg.route('https://teste.supabase.co/**', async r => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
      const x = S.postgrest(r.request().url(), { method: r.request().method(), body: r.request().postData() }, 'anon');
      r.fulfill({ status: x.status, contentType: 'application/json', body: x.txt, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); }, [JSON.stringify({ token: tok, usuario: u })]);
    for (const [aba, sufixo] of [['', 'pet'], ['?aba=ajuizados', 'jus'], ['?aba=inss', 'inss'], ['?aba=ajuizados&ver=lista', 'lista']]) {
      await pg.goto('http://localhost:8099/painel/#/processos' + aba);
      await pg.waitForSelector('.pv-mapa', { timeout: 60000 }); await pg.waitForTimeout(900);
      const n = await pg.$$eval('.pv-st', l => l.length), cards = await pg.$$eval('.pv-k', l => l.length), linhas = await pg.$$eval('a.pv-tr', l => l.length);
      ok(n >= (sufixo === 'pet' ? 5 : 6), nome + ' ' + sufixo + ': ' + n + ' etapas no mapa, ' + cards + ' cartões, ' + linhas + ' linhas');
      if (sufixo === 'pet') ok(!(await pg.evaluate(() => /Tentativa de acordo/.test(document.querySelector('.app').innerText))), nome + ' pet: sem a coluna "Tentativa de acordo" (8.100: virou tarefa)');
      const sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, nome + ' ' + sufixo + ': sem rolagem lateral da página (' + sw + ')');
      await pg.screenshot({ path: pasta + '/' + nome + '-' + sufixo + '.png', fullPage: W > 500 ? false : false });
    }
    if (W > 500) {
      // arrastar um cartão da Justiça para outra etapa muda a fase
      await pg.goto('http://localhost:8099/painel/#/processos?aba=ajuizados'); await pg.waitForSelector('.pv-k'); await pg.waitForTimeout(600);
      const id = await pg.$eval('.pv-col-c[data-e="andamento"] .pv-k', e => e.dataset.id).catch(() => '');
      if (id) {
        if (process.env.LOGA) { pg.on('console', m => console.log('  pg:', m.text())); await pg.evaluate(() => ['dragstart', 'dragover', 'drop'].forEach(t => document.addEventListener(t, e => { if (t !== 'dragover' || !window._o) { console.log(t, e.target.className, e.defaultPrevented); if (t === 'dragover') window._o = 1; } }, true))); }
        if (process.env.LOGA) console.log('  attr', await pg.$eval('.pv-col-c[data-e="andamento"] .pv-k', e => [e.getAttribute('draggable'), e.draggable, e.outerHTML.slice(0, 120)]));
        const a = await pg.locator('.pv-col-c[data-e="andamento"] .pv-k').first().boundingBox(), d = await pg.locator('.pv-col-c[data-e="pericia"]').boundingBox();
        await pg.mouse.move(a.x + 40, a.y + 20); await pg.mouse.down(); await pg.mouse.move(a.x + 60, a.y + 40, { steps: 5 }); await pg.mouse.move(d.x + 60, d.y + 60, { steps: 10 }); await pg.mouse.up();
        await pg.waitForTimeout(1500);
        const f = C.tabela_('Processos').linhas.find(p => p.id === id); ok(f && f.fase === 'pericia', 'arrastar para Perícia gravou a fase (' + (f && f.fase) + ')');
      } else ok(false, 'sem cartão em Em andamento para arrastar');
      // clicar numa estação do mapa leva até a coluna
      await pg.click('.pv-st[data-ir="execucao"]'); await pg.waitForTimeout(900);
      const sl = await pg.$eval('.pv-board', e => e.scrollLeft); ok(sl > 100, 'clicar em Execução no mapa rolou o quadro (' + sl + ')');
      const nt = await pg.$$eval('.pv-st.na-tela', l => l.map(x => x.dataset.ir).join(',')); ok(/execucao/.test(nt), 'etapas na tela marcadas no mapa: ' + nt);
      await pg.screenshot({ path: pasta + '/proc-pc-jus-fim.png' });
      // filtro "Sentença para analisar"
      await pg.click('.pv-ch:has-text("Sentença para analisar")'); await pg.waitForTimeout(700);
      const outras = await pg.$$eval('.pv-col-c:not([data-e="sentenca"]) .pv-k', l => l.length); ok(outras === 0, 'filtro Sentença: só cartões na coluna Sentença');
      // petição: Documentos OK passa para Fazer a inicial
      await pg.goto('http://localhost:8099/painel/#/processos'); await pg.waitForSelector('.pv-mapa'); await pg.waitForTimeout(600);
      const pid = await pg.$eval('.pv-col-c[data-e="docs"] .pv-k', e => e.dataset.id).catch(() => '');
      if (pid) { await pg.click('.pv-col-c[data-e="docs"] .pv-k .btn'); await pg.waitForTimeout(1500); const pp = C.tabela_('Processos').linhas.find(p => p.id === pid); ok(pp && pp.docs_ok === 'sim', 'Documentos OK gravou'); }
      else console.log('(sem petição em Documentos nos dados de teste)');
    }
    await pg.close();
  }
  ok(!erros.length, 'sem erros no navegador ' + erros.slice(0, 3).join(' | '));
  console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
  await b.close(); process.exit(falhas ? 1 : 0);
})().catch(e => { console.log('ERRO', e); process.exit(1); });
