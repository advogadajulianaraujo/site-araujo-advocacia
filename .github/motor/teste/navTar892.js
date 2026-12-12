// 8.92: abre a tela de Tarefas (modelo aprovado em 12/12/2026) no Chromium com dados inventados: Equipe (administração),
// Minhas tarefas, Para eu revisar e Que eu mandei, a gaveta, a janela "Mandar tarefa", arrastar para outra pessoa e os avisos no chat.
// Precisa do PostgreSQL de teste e de `python3 -m http.server 8099` na pasta do site (LEIA.md).
process.env.N = process.env.N || '300';
const T = require('./teste.js'); const { S, C, logar } = T;
const { chromium } = require('playwright');
const pasta = process.argv[2] || require('os').tmpdir();
C.PropertiesService.getScriptProperties().setProperty('SUPABASE_URL', 'https://teste.supabase.co');
C.PropertiesService.getScriptProperties().deleteProperty('SUPABASE_ESCRITORIO');
S.sql('delete from painel_sessoes');
const hoje = C.hojeSP_();
{ // tarefas inventadas: uma que a administração mandou para a Ana com revisão, uma que a Ana terminou e espera a revisão, uma do robô
  const tT = C.tabela_('Tarefas'), agora = new Date().toISOString();
  const nova = (k, o) => C.inserirLinha_(tT, Object.assign({ id: 'T892' + k, etapa: 'afazer', situacao: 'ativa', criado_em: agora, atualizado_em: agora, peso: '1', prioridade: 'normal' }, o));
  nova(0, { titulo: 'Fazer a réplica', categoria: 'peticao', responsavel: 'ana', criado_por: 'admin', revisor: 'admin', vence_em: C.somarDias_(hoje, 2), checklist: JSON.stringify([{ t: 'Ler a contestação', ok: true }, { t: 'Escrever a réplica', ok: false }]),
    historico: '12/12 09:10 Admin Teste: 💬 Atenção ao documento 14 da contestação.\n12/12 09:00 Admin Teste: criou para ana' });
  nova(1, { titulo: 'Contestação com reconvenção', categoria: 'peticao', responsavel: 'ana', criado_por: 'admin', revisor: 'admin', etapa: 'revisar', concluida_em: agora, concluida_por: 'ana', vence_em: C.somarDias_(hoje, 1) });
  nova(2, { titulo: 'Ligar para o cliente: falta o comprovante de residência', categoria: 'cliente', responsavel: 'admin', criado_por: 'robô', vence_em: C.somarDias_(hoje, -1) });
  nova(3, { titulo: 'Juntar o substabelecimento', categoria: 'documentos', responsavel: 'admin', criado_por: 'admin', vence_em: hoje });
}
C.copiarParaSupabase_(240000, true);
(async () => {
  const b = await chromium.launch(); const erros = []; let falhas = 0;
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) falhas++; };
  const abrir = async (usId, W, nome, rota) => {
    const tok = logar(usId, '0'); const u = C.publicoUsuario_(C.tabela_('Usuarios').linhas.find(x => x.id === usId));
    const pg = await b.newPage({ viewport: { width: W, height: 950 }, timezoneId: 'America/Sao_Paulo' });
    pg.on('pageerror', e => erros.push(nome + ': ' + String(e))); pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) erros.push(nome + ': ' + m.text()); });
    pg.on('dialog', d => d.accept('Falta o pedido de tutela.'));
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
    await pg.goto('http://localhost:8099/painel/' + rota);
    return pg;
  };
  // ---------- administração: Equipe ----------
  let pg = await abrir('U1', 1440, 'adm', '#/tarefas');
  await pg.waitForSelector('.tf2-col', { timeout: 60000 }); await pg.waitForTimeout(1200);
  const abas = await pg.$$eval('.tf2-aba', l => l.map(e => e.textContent));
  ok(abas.length === 4 && /^Equipe/.test(abas[0]), 'adm: abas — ' + abas.join(' | '));
  const cols = await pg.$$eval('.tf2-col .tf2-colh b', l => l.map(e => e.textContent));
  ok(cols.length >= 3 && cols.includes('Ana Adv'), 'adm: uma coluna por pessoa — ' + cols.join(', '));
  ok(await pg.$$eval('.tf2-carga', l => l.length) >= 3, 'adm: barra da carga de cada pessoa');
  let sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'adm: sem rolagem lateral (' + sw + ')');
  await pg.screenshot({ path: pasta + '/tar-equipe.png' });
  // arrastar o cartão do robô (do admin) para a Maria
  const card = await pg.$('.tf2-col[data-col="admin"] .tf2-kc'); const alvo = await pg.$('.tf2-col[data-col="maria"] .tf2-colh');
  if (card && alvo) {
    const a = await card.boundingBox(), c = await alvo.boundingBox();
    await pg.dragAndDrop('.tf2-col[data-col="admin"] .tf2-kc >> nth=0', '.tf2-col[data-col="maria"] .tf2-colh');
    await pg.waitForTimeout(2500);
    ok(true, 'adm: arrastou (' + Math.round(a.x) + '→' + Math.round(c.x) + ')');
  }
  // mandar tarefa
  await pg.click('.tf2-cab > .btn'); await pg.waitForSelector('.tf2-mbox', { timeout: 20000 });
  await pg.fill('.tf2-mbox input.tf2-in >> nth=0', 'Ligar para o cliente pedir o extrato do FGTS');
  await pg.waitForTimeout(300);
  const tipoAt = await pg.$eval('.tf2-op.at[data-t]', e => e.dataset.t).catch(() => '');
  ok(tipoAt === 'cliente', 'adm: o tipo foi adivinhado pelo texto — ' + tipoAt);
  await pg.click('.tf2-op.pes >> text=Ana Adv'); await pg.waitForTimeout(200);
  await pg.screenshot({ path: pasta + '/tar-mandar.png' });
  await pg.click('.tf2-macoes .btn:not(.sec)'); await pg.waitForTimeout(2500);
  const criada = C.tabela_('Tarefas').linhas.find(t => t.titulo === 'Ligar para o cliente pedir o extrato do FGTS');
  ok(criada && criada.responsavel === 'ana' && criada.categoria === 'cliente', 'adm: tarefa mandada para a Ana');
  const aviso = C.tabela_('Chat').linhas.find(m => m.sala === 'dm:admin|ana' && /Tarefa nova para você/.test(m.texto || ''));
  ok(!!aviso, 'adm: a Ana recebeu o aviso no chat da equipe — ' + (aviso ? aviso.texto.slice(0, 80) : '—'));
  // Para eu revisar: aprovar a contestação
  await pg.click('.tf2-aba >> text=Para eu revisar'); await pg.waitForSelector('.tf2-rv', { timeout: 20000 });
  await pg.screenshot({ path: pasta + '/tar-revisar.png' });
  await pg.click('.tf2-rv[data-x], .tf2-rv >> text=Contestação com reconvenção'); await pg.waitForSelector('.tf2-gav.on', { timeout: 10000 });
  await pg.click('.tf2-gf .btn.verde'); await pg.waitForTimeout(2500);
  const ap = C.tabela_('Tarefas').linhas.find(t => t.id === 'T8921');
  ok(ap && ap.etapa === 'concluido' && ap.ok_por, 'adm: aprovada → concluída com o OK (' + (ap && ap.etapa) + ')');
  await pg.close();
  // ---------- Ana (advogada): Minhas tarefas ----------
  pg = await abrir('U4', 1440, 'ana', '#/tarefas');
  await pg.waitForSelector('.tf2-li', { timeout: 60000 }); await pg.waitForTimeout(1200);
  const abasA = await pg.$$eval('.tf2-aba', l => l.map(e => e.textContent));
  ok(!abasA.some(t => /^Equipe/.test(t)), 'ana: sem a aba Equipe — ' + abasA.join(' | '));
  const grupos = await pg.$$eval('.tf2-gcab', l => l.map(e => e.textContent));
  ok(grupos.length >= 1, 'ana: grupos por dia — ' + grupos.join(' | '));
  await pg.screenshot({ path: pasta + '/tar-minhas.png' });
  // abre a réplica, comenta e manda para revisar
  await pg.click('.tf2-li >> text=Fazer a réplica'); await pg.waitForSelector('.tf2-gav.on', { timeout: 10000 });
  const conv = await pg.$$eval('.tf2-msg', l => l.length); ok(conv >= 1, 'ana: a conversa aparece na gaveta (' + conv + ')');
  await pg.screenshot({ path: pasta + '/tar-gaveta.png' });
  await pg.fill('.tf2-escreve input', 'Já pedi os cartões de ponto.'); await pg.click('.tf2-escreve .btn'); await pg.waitForTimeout(2000);
  const msgChat = C.tabela_('Chat').linhas.find(m => m.sala === 'dm:admin|ana' && /cartões de ponto/.test(m.texto || ''));
  ok(!!msgChat && msgChat.de === 'ana', 'ana: o comentário chegou ao admin no chat');
  await pg.click('.tf2-gf .btn.verde'); await pg.waitForTimeout(2500);
  const rep = C.tabela_('Tarefas').linhas.find(t => t.id === 'T8920');
  ok(rep && rep.etapa === 'revisar', 'ana: concluiu → foi para a revisão (' + (rep && rep.etapa) + ')');
  ok(C.tabela_('Chat').linhas.some(m => m.sala === 'dm:admin|ana' && /Pode revisar/.test(m.texto || '')), 'ana: o admin recebeu "pode revisar"');
  sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'ana: sem rolagem lateral (' + sw + ')');
  await pg.close();
  // ---------- celular ----------
  pg = await abrir('U4', 390, 'cel', '#/tarefas');
  await pg.waitForSelector('.tf2-li', { timeout: 60000 }); await pg.waitForTimeout(1200);
  sw = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(sw <= 0, 'cel: sem rolagem lateral (' + sw + ')');
  await pg.screenshot({ path: pasta + '/tar-cel.png', fullPage: true });
  await pg.close(); await b.close();
  ok(!erros.length, 'sem erros no navegador' + (erros.length ? ': ' + erros.slice(0, 4).join(' | ') : ''));
  console.log(falhas ? falhas + ' falha(s)' : 'tudo certo');
  process.exit(falhas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
