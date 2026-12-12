// 8.91: abre a tela de Intimações (modelo aprovado em 12/12/2026) no Chromium com dados inventados, confere as partes novas e tira as fotos.
// Precisa do PostgreSQL de teste e de `python3 -m http.server 8099` na pasta do site (LEIA.md).
process.env.N = process.env.N || '300';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
const hojeSP = C.hojeSP_(), util = n => { let d = hojeSP, k = 0; while (k < n) { d = C.somarDias_(d, 1); const w = new Date(d + 'T12:00:00Z').getUTCDay(); if (w && w < 6) k++; } return d; };
{ // intimações inventadas: um prazo do portal, um "ato não identificado", uma só para ciência e uma já feita esperando o OK
  const tI = C.tabela_('Intimacoes'), tZ = C.tabela_('Prazos'), tP = C.tabela_('Processos'), procs = tP.linhas.filter(p => p.numero && p.cliente_id).slice(0, 4), agora = new Date().toISOString();
  const nova = (k, p, extra, z) => {
    if (z) C.inserirLinha_(tZ, Object.assign({ id: 'Z891' + k, processo_id: p.id, numero: p.numero, situacao: 'calculado', dias: 5, contagem: 'uteis', ciencia: C.somarDias_(hojeSP, -3), criado_em: agora, responsavel: 'U2' }, z));
    C.inserirLinha_(tI, Object.assign({ id: 'I891' + k, numero: p.numero, processo_id: p.id, recebido_em: agora, prazo_id: z ? 'Z891' + k : '', fonte: 'DJEN', movimento: 'Intimação' }, extra));
  };
  nova(0, procs[0], { fonte: 'eproc TJSC (painel do advogado)', texto: 'Ato: Intimação para manifestação sobre documentos\nPrazo: 5 dias úteis' }, { descricao: 'Prazo do eproc: manifestação — 5 dias', origem: 'vinculado ao eproc (painel do advogado)', situacao: 'conferido', fatal: util(2) });
  nova(1, procs[1], { fonte: 'PJe TRT12 [PUSH]', texto: '' }, { descricao: 'ATO NÃO IDENTIFICADO (PROVISÓRIO): documento sigiloso', fatal: hojeSP });
  nova(2, procs[2], { texto: 'Vistos. Aguarde-se o retorno da carta precatória. Intimem-se.', terminada_por: '' });
  nova(3, procs[3], { texto: 'Fica a parte autora intimada para manifestar-se sobre os cálculos.', tratada_em: agora, tratada_por: 'Ana Exemplo', tratamento: 'concluida' });
}
C.copiarParaSupabase_(240000, true);
(async () => {
  const tok = logar('U1', '0');
  const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === 'U1'));
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  for (const [W, nome] of [[1440, 'int-pc'], [390, 'int-cel']]) {
    const pg = await b.newPage({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' });
    pg.on('pageerror', e => erros.push(String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(m.text()); });
    await pg.route('https://script.google.com/**', async r => {
      if (r.request().method() === 'GET') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      const out = C.doPost({ postData: { contents: r.request().postData() } }).getContent();
      try { const pd = JSON.parse(r.request().postData()); if (process.env.LOGA && !/listar|resumo|sessao|lote|caixa/.test(pd.acao || '')) console.log('  →', pd.acao, out.slice(0, 160)); } catch (e) { /* lote */ }
      r.fulfill({ status: 200, contentType: 'application/json', body: out, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await pg.route('https://teste.supabase.co/**', async r => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST' } });
      const x = S.postgrest(r.request().url(), { method: r.request().method(), body: r.request().postData() }, 'anon');
      r.fulfill({ status: x.status, contentType: 'application/json', body: x.txt, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    await pg.addInitScript(([s]) => { if (!sessionStorage.getItem('painel_sessao')) sessionStorage.setItem('painel_sessao', s); }, [JSON.stringify({ token: tok, usuario: u })]);
    await pg.goto('http://localhost:8099/painel/#/prazos');
    await pg.waitForSelector('.ixp-linha', { timeout: 60000 }); await pg.waitForTimeout(1500);
    const chips = await pg.$$eval('.ixp-ch', l => l.map(e => e.textContent));
    ok(chips.length >= 2 && /Todas/.test(chips[0]), nome + ': filtros rápidos — ' + chips.join(' | '));
    const grupos = await pg.$$eval('.ixp-gcab', l => l.map(e => e.textContent));
    ok(grupos.length >= 1 && /^Hoje/.test(grupos[0]), nome + ': lista separada por dia — ' + grupos.slice(0, 4).join(' | '));
    const prog = await pg.$eval('.ixp-prog', e => e.textContent).catch(() => '');
    ok(/resolvidas? hoje/.test(prog), nome + ': barra do dia — ' + prog);
    const origem = await pg.$$eval('.ixp-fo', l => [...new Set(l.map(e => e.textContent))]);
    ok(origem.some(t => /portal/.test(t)) && origem.some(t => /conferir/.test(t)), nome + ': de onde veio a data — ' + origem.join(', '));
    ok(W < 700 || await pg.$$eval('.ixp-av', l => l.length) > 0, nome + ': iniciais de quem cuida');
    const sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, nome + ': sem rolagem lateral (' + sw + ')');
    await pg.screenshot({ path: pasta + '/' + nome + '-topo.png' });
    // abre o prazo do portal: conta do prazo, passos e (no celular) anterior/próxima
    await pg.click('.ixp-linha[data-id="I8910"]'); await pg.waitForSelector('.ixp-conta-l', { timeout: 20000 }); await pg.waitForTimeout(1200);
    const conta = await pg.$eval('.ixp-conta summary', e => e.textContent);
    ok(/Ciência .* → conta de .* → 5 dias úteis → /.test(conta) && /igual ao|vale a do portal/.test(conta), nome + ': como o prazo foi contado — ' + conta);
    ok(await pg.$$eval('.ixp-passos span', l => l.length) === 3, nome + ': passos Fazer → Feito → OK');
    if (W < 700) ok(await pg.$eval('.ixp-navcel', e => getComputedStyle(e).display !== 'none'), nome + ': anterior/próxima no celular');
    await pg.screenshot({ path: pasta + '/' + nome + '.png', fullPage: false });
    if (W > 700) {
      await pg.click('.ixp-conta summary'); await pg.waitForTimeout(300);
      ok(await pg.$$eval('.ixp-dias span', l => l.length) >= 5, nome + ': dia a dia aberto');
      await pg.screenshot({ path: pasta + '/' + nome + '-conta.png' });
      // provisório: aviso "conferir" e data de segurança
      await pg.click('.ixp-linha[data-id="I8911"]'); await pg.waitForSelector('.ixp-conta-l'); await pg.waitForTimeout(1000);
      ok(/Data de segurança/.test(await pg.$eval('.ixp-conta summary', e => e.textContent)), nome + ': ato não identificado mostra a data de segurança');
      // filtro "Conferir no tribunal"
      const fConf = await pg.$('.ixp-ch.k-amb'); if (fConf) { await fConf.click(); await pg.waitForTimeout(400); const n = await pg.$$eval('.ixp-linha', l => l.length); ok(n >= 1, nome + ': filtro conferir mostra ' + n); }
      await pg.click('.ixp-ch'); await pg.waitForTimeout(300);
      // só ciência: concluir de uma vez (dois cliques: confirmar)
      const cien = await pg.$$('.ixp-ch'); let achou = false;
      for (const c of cien) if (/Só ciência/.test(await c.textContent())) { achou = true; await c.click(); break; }
      if (achou) {
        await pg.waitForTimeout(400);
        const antes = await pg.$$eval('.ixp-linha', l => l.length);
        await pg.click('.ixp-lote .btn'); await pg.click('.ixp-lote .btn'); await pg.waitForTimeout(3000);
        const resta = C.tabela_('Intimacoes').linhas.filter(i => i.id === 'I8912')[0];
        ok(resta && resta.tratada_em, nome + ': concluir as de só ciência de uma vez (' + antes + ' na lista) gravou');
      } else ok(false, nome + ': filtro Só ciência não apareceu');
      // Esperando OK separado por pessoa
      await pg.goto('http://localhost:8099/painel/#/prazos?st=aguardando_ok'); await pg.waitForSelector('.ixp-pessoa', { timeout: 30000 }).catch(() => {}); await pg.waitForTimeout(800);
      const pes = await pg.$$eval('.ixp-pessoa', l => l.map(e => e.textContent));
      ok(pes.length >= 1, nome + ': Esperando OK por pessoa — ' + pes.slice(0, 3).join(' | '));
      await pg.screenshot({ path: pasta + '/' + nome + '-ok.png' });
    }
    await pg.close();
  }
  ok(!erros.length, 'sem erro no navegador' + (erros.length ? ': ' + erros.slice(0, 3).join(' / ') : ''));
  await b.close();
  console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})();
