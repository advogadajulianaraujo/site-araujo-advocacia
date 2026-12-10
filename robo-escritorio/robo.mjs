/* Robô do DJEN (8.78; 8.81 só DJEN; 8.82 também no servidor Linux) — roda num computador LIGADO do escritório OU num servidor (Locaweb),
   sem Chrome e sem extensão. No servidor: sudo bash instalar-servidor.sh CODIGO (lê de hora em hora, todos os dias, das 6h às 22h).
   Por quê: o DJEN do CNJ recusa servidores da internet (Amazon, Google, Supabase); só aceita a internet do escritório. Assim o DJEN é lido
   mesmo com o painel fechado. Este programa:
   - DJEN: lê as publicações das OABs do escritório e manda ao painel (ext.djenImportar); para audiência/perícia sem data ou sem hora,
     procura também pelo número do processo (o painel só acerta a agenda).
   - TRT12: DESLIGADO (8.81). O tribunal respondeu que não permite robôs no PJe; os avisos do TRT12 chegam pelo DJEN e pelo e-mail.
   Uso: node robo.mjs ativar CODIGO   (código de 6 letras: Configurações › Pessoas e acessos › Assistente do WhatsApp Web › Gerar código)
        node robo.mjs testar          (só confere se o CNJ aceita a internet desta máquina — nada é gravado)
        node robo.mjs agora           (uma rodada já, para testar)
   8.82: também renova sozinho a chave pública do DataJud (o CNJ troca de tempos em tempos) lendo a página oficial do CNJ.
        node robo.mjs                 (fica ligado: DJEN de 2 em 2 h, dias úteis das 7h às 19h)
        ROBO_MODO=servidor node robo.mjs   (no servidor: de hora em hora, todos os dias das 6h às 22h)
   Nada de cliente fica neste computador: só a chave do aparelho (arquivo chave.json), que pode ser desligada no painel. */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const PASTA = dirname(fileURLToPath(import.meta.url)), ARQ = join(PASTA, 'chave.json'), LOG = join(PASTA, 'robo.log');
const API = process.env.ROBO_API || 'https://script.google.com/macros/s/AKfycbwMffQm4vsbVo7fiTygLC8uxalR7ipQeZdK4y_0ieg2iPqMO4X981nrE9kll8BBrNl4/exec';
const DJEN_API = process.env.ROBO_DJEN || 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
const MODO = process.env.ROBO_MODO === 'servidor' || process.argv.includes('--servidor') ? 'servidor' : 'escritorio';
const WIKI_DATAJUD = 'https://datajud-wiki.cnj.jus.br/api-publica/acesso';
const espera = ms => new Promise(r => setTimeout(r, ms));
const hora = () => new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
const log = m => { const l = hora() + '  ' + m; console.log(l); try { appendFileSync(LOG, l + '\n'); } catch (e) { /* ok */ } };
const lerEstado = () => { try { return JSON.parse(readFileSync(ARQ, 'utf8')); } catch (e) { return {}; } };
const gravarEstado = o => writeFileSync(ARQ, JSON.stringify(Object.assign(lerEstado(), o), null, 1));

async function chamar(acao, dados) {
  const { token } = lerEstado();
  for (let t = 0; t < 3; t++) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 120000);
    try {
      const r = await fetch(API, { method: 'POST', body: JSON.stringify({ acao, token: token || '', dados: dados || {} }), redirect: 'follow', signal: ctl.signal });
      const j = await r.json();
      if (j && j.sessao) throw new Error('A chave deste computador foi desligada no painel. Gere um código novo e rode: node robo.mjs ativar CODIGO');
      if (j && !j.ok && /ocupado|gravando/i.test(j.erro || '') && t < 2) { await espera(20000); continue; }
      return j;
    } catch (e) { if (/chave deste computador/.test(e.message) || t === 2) throw e; await espera(10000); }
    finally { clearTimeout(tm); }
  }
}

/* ---------------- TRT12 ---------------- */
const T12_MAX = 800, T12_TEMPO = 300000;
async function lerPainelPje(s) {
  const t0 = Date.now(), api = s.origem + '/pje-comum-api/api', grauNome = s.grau === '2g' ? '2º grau' : s.grau === '3g' ? 'TST' : '1º grau';
  const out = { chave: s.chave, sigla: s.sigla, sistema: 'PJe', ok: true, grau: grauNome, contagens: {}, prazos: [], audiencias: [], avisos: [], processos: 0 };
  const cab = { Accept: 'application/json, text/plain, */*', Cookie: s.cookie, Referer: s.origem + '/pjekz/',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' };
  if (s.xsrf) cab['X-XSRF-TOKEN'] = s.xsrf;
  const jget = async cam => {
    let ult = null;
    for (let t = 0; t < 3; t++) {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 30000);
      try {
        const r = await fetch(api + cam, { headers: cab, signal: ctl.signal });
        const tx = await r.text();
        if (r.status === 403 && /Request blocked|cloudfront/i.test(tx)) { const e = new Error('BLOQUEIO'); e.fim = true; throw e; }
        if (r.status === 401 || r.status === 403) { const e = new Error('SESSAO'); e.fim = true; throw e; }
        if (r.status === 429 || r.status >= 500) { ult = new Error('O PJe respondeu ' + r.status); await espera(4000 * (t + 1)); continue; }
        let j; try { j = JSON.parse(tx); } catch (e) { j = undefined; }
        if (r.status >= 400 || j === undefined) { const e = new Error('O PJe respondeu ' + r.status); e.fim = true; throw e; }
        return j;
      } catch (e) { if (e.fim) throw e; ult = e.name === 'AbortError' ? new Error('O PJe demorou demais') : e; await espera(4000 * (t + 1)); }
      finally { clearTimeout(tm); }
    }
    throw ult || new Error('O PJe não respondeu');
  };
  const tots = await jget('/paineladvogado/' + s.id + '/totalizadores'), c = {};
  (Array.isArray(tots) ? tots : []).forEach(t => { c[String(t.nomeAgrupamentoTarefa || t.idAgrupamentoProcessoTarefa)] = +t.quantidadeProcessos || 0; });
  out.contagens[grauNome] = c;
  const procs = [];
  for (let pg = 1; pg <= 20 && procs.length < T12_MAX; pg++) {
    const j = await jget('/paineladvogado/' + s.id + '/processos?pagina=' + pg + '&tamanhoPagina=100');
    const arr = (j && j.resultado) || []; procs.push(...arr);
    if (arr.length < 100 || procs.length >= (+j.totalRegistros || 0)) break;
  }
  const fila = procs.slice(0, T12_MAX), limite = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
  const instancia = s.instancia || (s.grau === '2g' ? '2' : '1');
  let falhas = 0;
  const um = async p => {
    const numero = String(p.numeroProcesso || ''), vara = String(p.descricaoOrgaoJulgador || '');
    const partes = [p.nomeParteAutora ? p.nomeParteAutora + (p.qtdeParteAutora > 1 ? ' e outros' : '') : '', p.nomeParteRe ? p.nomeParteRe + (p.qtdeParteRe > 1 ? ' e outros' : '') : ''].filter(Boolean).join(' × ');
    const base0 = { numero, grau: grauNome, classe: String(p.classeJudicial || ''), vara, partes, sigilo: !!p.segredoDeJustica };
    const ex = await jget('/processos/id/' + p.id + '/expedientes?pagina=1&tamanhoPagina=100&instancia=' + instancia);
    ((ex && ex.resultado) || (Array.isArray(ex) ? ex : [])).forEach(e => {
      if (e.fechado || !e.fimDoPrazoLegal) return;
      const dest = String(e.nomePessoaParte || ''), polo = dest && dest === p.nomeParteAutora ? 'ativo' : dest && dest === p.nomeParteRe ? 'passivo' : 'outro';
      out.prazos.push({ ...base0, evento: String(e.tipoExpediente || 'Intimação') + (e.meioExpediente ? ' (' + e.meioExpediente + ')' : ''), dias: +e.prazoLegal || 0,
        corridos: /CORRID/i.test(String(e.tipoPrazoEnum || e.tipoPrazo || '')), envio: String(e.dataCriacao || '').slice(0, 16), inicio: String(e.dataCiencia || '').slice(0, 10),
        fim: String(e.fimDoPrazoLegal).slice(0, 10), destinatario: dest, polo, expediente: e.id, vencido: !!e.prazoVencido });
    });
    const au = await jget('/processos/id/' + p.id + '/audiencias?canceladas=true');
    (Array.isArray(au) ? au : []).forEach(a => {
      const ini = String(a.dataInicio || ''), st = String(a.status || '');
      if (!/^\d{4}-\d{2}-\d{2}T/.test(ini) || ini.slice(0, 10) < limite) return;
      out.audiencias.push({ ...base0, evento: String((a.tipo && (a.tipo.descricao || a.tipo)) || 'Audiência') + (/designad/i.test(st) ? '' : ' — ' + st), situacao: st,
        data: ini.slice(0, 10), hora: ini.slice(11, 16), sala: String((a.salaFisica && a.salaFisica.nome) || ''), obs: '' });
    });
  };
  let i = 0;
  for (; i < fila.length; i += 3) {
    if (Date.now() - t0 > T12_TEMPO) { out.avisos.push('Tempo esgotado: li ' + i + ' de ' + fila.length + ' processos; o resto na próxima rodada.'); break; }
    await Promise.all(fila.slice(i, i + 3).map(p => um(p).catch(e => { if (e.fim && /BLOQUEIO|SESSAO/.test(e.message)) throw e; falhas++; })));
    await espera(250);
  }
  if (falhas) out.avisos.push('Não consegui ler ' + falhas + ' processo(s) nesta rodada.');
  out.processos = Math.min(i, fila.length); out.acervo = fila.slice(0, out.processos).map(p => String(p.numeroProcesso || ''));
  out.mensagem = out.processos + ' processo(s), ' + out.prazos.length + ' expediente(s) com prazo em aberto, ' + out.audiencias.length + ' audiência(s)';
  return out;
}
async function lerTrt12(forcar) {
  const r = await chamar('ext.pjeSessao', { forcar: !!forcar });
  if (!r.ok) throw new Error(r.erro || 'o painel não entregou a sessão');
  if (r.dados && r.dados.pular) { log('TRT12: ' + r.dados.motivo); return; }
  const contas = [];
  for (const s of (r.dados && r.dados.sessoes) || []) {
    try { contas.push(await lerPainelPje(s)); }
    catch (e) { const m = String(e.message || e);
      contas.push({ chave: s.chave, sigla: s.sigla, sistema: 'PJe', ok: false, etapa: m === 'BLOQUEIO' ? 'bloqueio' : m === 'SESSAO' ? 'sessao' : 'erro',
        mensagem: m === 'BLOQUEIO' ? 'o TRT12 recusou também a internet deste computador' : m === 'SESSAO' ? 'o PJe não aceitou a sessão' : m.slice(0, 200) }); }
  }
  const env = await chamar('ext.pjePainel', { contas });
  log('TRT12: ' + contas.map(c => c.grau + ' — ' + (c.ok ? c.mensagem : 'NÃO LEU: ' + c.mensagem)).join(' · ') + (env.ok ? '' : ' (o painel não recebeu: ' + env.erro + ')'));
  if (contas.some(c => c.ok) && env.ok) gravarEstado({ t12_ok: Date.now() });
}

/* ---------------- DJEN ---------------- */
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
async function buscarDjen(url) {
  let ultimo = null;
  for (let t = 0; t < 4; t++) {
    if (t) await espera([0, 3000, 8000, 15000][t]);
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctl.signal });
      if (r.ok) return await r.json();
      ultimo = new Error(r.status === 403 ? 'o CNJ recusou a internet desta máquina (código 403: bloqueio de servidor/datacenter)' : 'o CNJ respondeu com o código ' + r.status);
      if (!(r.status === 429 || r.status >= 500)) throw ultimo;
    } catch (e) { if (e === ultimo && !/código (429|5\d\d)/.test(e.message)) throw e; ultimo = e.name === 'AbortError' ? new Error('o CNJ demorou demais') : e; }
    finally { clearTimeout(tm); }
  }
  throw ultimo || new Error('falha ao ler o DJEN');
}
async function lerDjen(forcar) {
  const c = await chamar('ext.djenConfig', {});
  if (!c.ok) throw new Error(c.erro || 'o painel não respondeu');
  const cfg = c.dados;
  if (!forcar && cfg.ultima && Date.now() - Date.parse(cfg.ultima) < (MODO === 'servidor' ? 50 * 60e3 : 2 * 3600e3)) return;
  const janelas = [];
  for (let ini = cfg.desde; ini <= cfg.hoje; ini = somaDias(ini, 7)) janelas.push([ini, somaDias(ini, 6) > cfg.hoje ? cfg.hoje : somaDias(ini, 6)]);
  let lote = [], tam = 0, novas = 0, prazos = 0, total = 0; const falhas = [];
  const enviar = async fim => {
    if (!lote.length && !fim) return;
    const r = await chamar('ext.djenImportar', { itens: lote, fim });
    if (!r.ok) throw new Error(r.erro || 'o painel não gravou');
    novas += r.dados.novas || 0; prazos += r.dados.prazos || 0; lote = []; tam = 0;
  };
  for (const o of cfg.oabs) for (const [ini, fim] of janelas) {
    try {
      for (let pg = 1; pg <= 20; pg++) {
        const j = await buscarDjen(`${DJEN_API}?numeroOab=${encodeURIComponent(o.numero)}&ufOab=${encodeURIComponent(o.uf)}&dataDisponibilizacaoInicio=${ini}&dataDisponibilizacaoFim=${fim}&pagina=${pg}&itensPorPagina=100`);
        const lista = j.items || j.itens || [];
        for (const it of lista) {
          const x = { id: it.id, hash: it.hash, numeroprocessocommascara: it.numeroprocessocommascara, numero_processo: it.numero_processo,
            data_disponibilizacao: it.data_disponibilizacao || it.dataDisponibilizacao, siglaTribunal: it.siglaTribunal, tipoComunicacao: it.tipoComunicacao,
            nomeOrgao: it.nomeOrgao, texto: String(it.texto || '').slice(0, 20000),
                    // 8.80: para quem é a intimação, advogados, link, classe e situação (o servidor guarda só nome, polo e OAB)
                    destinatarios: (it.destinatarios || []).slice(0, 12).map(d => ({ nome: d && d.nome, polo: d && d.polo })), destinatarioadvogados: (it.destinatarioadvogados || []).slice(0, 12).map(d => { const a = (d && d.advogado) || d || {}; return { nome: a.nome, numero_oab: a.numero_oab, uf_oab: a.uf_oab }; }),
                    link: it.link, nomeClasse: it.nomeClasse, status: it.status, tipoDocumento: it.tipoDocumento };
          const t = JSON.stringify(x).length;
          if (lote.length && (tam + t > 140000 || lote.length >= 150)) await enviar(false);
          lote.push(x); tam += t; total++;
        }
        if (lista.length < 100) break;
                if (pg === 20) throw new Error('mais de 2.000 publicações nesta semana: parte ficou sem ler'); // 8.80: nunca dar por lido com página cheia
        await espera(500);
      }
    } catch (e) { falhas.push(`OAB ${o.numero}/${o.uf} ${ini}–${fim}: ${e.message}`); }
    await espera(300);
  }
  await enviar(!falhas.length);
  if (falhas.length) { chamar('ext.djenImportar', { erro: falhas[0] }).catch(() => {}); throw new Error(falhas.length + ' consulta(s) falharam: ' + falhas[0]); }
  log(`DJEN: ${total} publicação(ões), ${novas} nova(s), ${prazos} prazo(s) novo(s).`);
  await buscaPorNumero(cfg);
}
/* 8.81: audiência/perícia sem data ou sem hora → procura no DJEN pelo número do processo (o painel só acerta a agenda) */
async function buscaPorNumero(cfg) {
  let acertos = 0;
  for (const numero of (cfg.buscar || []).slice(0, 8)) {
    const dig = String(numero).replace(/\D/g, ''), itens = [];
    const pedir = async (ini, fim) => {
      for (let pg = 1; pg <= 5; pg++) {
        const j = await buscarDjen(`${DJEN_API}?numeroProcesso=${dig}&dataDisponibilizacaoInicio=${ini}&dataDisponibilizacaoFim=${fim}&pagina=${pg}&itensPorPagina=100`);
        const lista = j.items || j.itens || [];
        lista.forEach(it => itens.push({ data_disponibilizacao: it.data_disponibilizacao || it.dataDisponibilizacao, texto: String(it.texto || '').slice(0, 20000), tipoComunicacao: it.tipoComunicacao, nomeOrgao: it.nomeOrgao }));
        if (lista.length < 100) break;
        await espera(400);
      }
    };
    try {
      try { await pedir(cfg.buscar_desde, cfg.hoje); }
      catch (e) { if (!/código 4\d\d/.test(e.message || '')) throw e; for (let ini = cfg.buscar_desde; ini <= cfg.hoje; ini = somaDias(ini, 90)) { const fim = somaDias(ini, 89) > cfg.hoje ? cfg.hoje : somaDias(ini, 89); await pedir(ini, fim); await espera(300); } }
      const r = await chamar('ext.djenImportar', { busca: numero, itens: itens.slice(-200) });
      if (r.ok && r.dados && r.dados.marcados) acertos += r.dados.marcados;
    } catch (e) { log('DJEN (busca ' + numero + '): ' + e.message); }
    await espera(400);
  }
  if ((cfg.buscar || []).length) log(`DJEN: busca pelo número em ${Math.min(8, cfg.buscar.length)} processo(s) com audiência/perícia sem data ou hora — ${acertos} acerto(s) na agenda.`);
}

/* ---------------- DataJud (8.82): a chave pública muda; o robô lê a página oficial e manda ao painel, que testa antes de usar ---------------- */
async function chaveDatajud(forcar) {
  const st = lerEstado();
  if (!forcar && Date.now() - (+st.datajud_em || 0) < 12 * 3600e3) return;
  gravarEstado({ datajud_em: Date.now() });
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(WIKI_DATAJUD, { headers: { Accept: 'text/html' }, signal: ctl.signal });
    const tx = await r.text();
    const m = /APIKey\s+([A-Za-z0-9+\/=_\-]{20,200})/.exec(tx.replace(/<[^>]+>/g, ' '));
    if (!m) { log('DataJud: não achei a chave na página do CNJ (código ' + r.status + ').'); return; }
    if (m[1] === st.datajud_chave && !forcar) return;
    const j = await chamar('ext.datajudChave', { chave: m[1], origem: 'página oficial do CNJ (robô ' + MODO + ')' });
    if (j && j.ok && j.dados && j.dados.ok) { gravarEstado({ datajud_chave: m[1] }); log('DataJud: chave ' + (j.dados.igual ? 'conferida (a mesma).' : 'nova salva no painel' + (j.dados.testada ? ' e testada.' : '.'))); }
    else log('DataJud: o painel não aceitou a chave — ' + ((j && (j.erro || (j.dados && j.dados.erro))) || 'sem resposta'));
  } catch (e) { log('DataJud: não consegui ler a página do CNJ — ' + (e.name === 'AbortError' ? 'demorou demais' : e.message)); }
  finally { clearTimeout(tm); }
}

/* ---------------- rodadas ---------------- */
async function rodada(forcar) {
  const agora = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' })), h = agora.getHours(), dia = agora.getDay();
  const st = lerEstado(), fds = dia === 0 || dia === 6, util = !fds && h >= 7 && h < 19;
  // escritório: dias úteis das 7h às 19h, de 2 em 2 h; servidor (8.82): todos os dias das 6h às 22h, de hora em hora (fim de semana de 3 em 3 h)
  const janela = MODO === 'servidor' ? h >= 6 && h < 22 : !fds && h >= 7 && h < 19;
  const intervalo = MODO === 'servidor' ? (fds ? 3 : 1) * 3600e3 - 5 * 60e3 : 2 * 3600e3;
  if (forcar || (janela && Date.now() - (+st.djen_em || 0) >= intervalo)) {
    gravarEstado({ djen_em: Date.now() });
    try { await lerDjen(forcar); } catch (e) { log('DJEN: problema — ' + e.message); gravarEstado({ djen_em: Date.now() - intervalo + 15 * 60e3 }); if (/chave deste computador/.test(e.message)) throw e; }
  }
  try { await chaveDatajud(forcar); } catch (e) { if (/chave deste computador/.test(e.message)) throw e; }
  // 8.81: o TRT12 proíbe robôs no PJe (resposta oficial de 09/12/2026) → desligado. Só liga com ROBO_TRT12=sim.
  if (process.env.ROBO_TRT12 === 'sim' && (forcar || (util && Date.now() - (+st.t12_em || 0) >= 3 * 3600e3))) {
    gravarEstado({ t12_em: Date.now() });
    try { await lerTrt12(forcar); } catch (e) { log('TRT12: problema — ' + e.message); if (/chave deste computador/.test(e.message)) throw e; }
  }
}
const [cmd, arg] = process.argv.slice(2);
if (cmd === 'ativar') {
  if (!/^[A-Za-z0-9]{6}$/.test(arg || '')) { console.log('Use: node robo.mjs ativar CODIGO (6 letras/números, gerado no painel)'); process.exit(1); }
  const r = await chamar('ext.ativar', { codigo: arg.toUpperCase(), nome: process.env.ROBO_NOME || (MODO === 'servidor' ? 'Robô do servidor (DJEN)' : 'Robô do escritório') });
  if (!r.ok) { console.log('Não ativou: ' + r.erro); process.exit(1); }
  gravarEstado({ token: r.dados.token, usuario: r.dados.usuario });
  log('Ativado. Agora rode: node robo.mjs agora');
} else if (cmd === 'testar') {
  // 8.82: o CNJ aceita a internet desta máquina? (consulta pública de hoje, sem gravar nada)
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  try {
    const j = await buscarDjen(`${DJEN_API}?siglaTribunal=TJSC&dataDisponibilizacaoInicio=${somaDias(hoje, -3)}&dataDisponibilizacaoFim=${hoje}&pagina=1&itensPorPagina=5`);
    console.log('OK: o CNJ aceitou esta máquina (' + ((j.items || j.itens || []).length) + ' publicação(ões) na amostra). O robô vai funcionar aqui.');
  } catch (e) { console.log('NÃO: ' + e.message + (/403/.test(e.message) ? ' — o CNJ recusa a internet desta máquina (servidor de datacenter). Use um computador do escritório ou fale com o suporte.' : '')); process.exit(2); }
  try { const r = await fetch(WIKI_DATAJUD); console.log('Página do DataJud: código ' + r.status + (r.ok ? ' (a chave será renovada sozinha)' : ' (sem acesso: a chave pode ser colada no painel)')); } catch (e) { console.log('Página do DataJud: sem acesso (' + e.message + ').'); }
} else if (!lerEstado().token) {
  console.log('Primeiro ative: node robo.mjs ativar CODIGO'); process.exit(1);
} else if (cmd === 'agora') {
  try { await rodada(true); } catch (e) { log(e.message); process.exit(1); }
} else {
  log(MODO === 'servidor' ? 'Robô do servidor ligado (DJEN de hora em hora, todos os dias das 6h às 22h; chave do DataJud a cada 12 h).' : 'Robô do escritório ligado (DJEN de 2 em 2 h, dias úteis das 7h às 19h; o TRT12 fica desligado).');
  for (;;) { try { await rodada(false); } catch (e) { log(e.message); if (/chave deste computador/.test(e.message)) process.exit(1); } await espera(10 * 60000); }
}
