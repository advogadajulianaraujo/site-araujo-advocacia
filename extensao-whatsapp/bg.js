/* Assistente do WhatsApp Web — fala com o painel do escritório (programa do Google). A chave do aparelho fica só neste Chrome. */
const API = 'https://script.google.com/macros/s/AKfycbwMffQm4vsbVo7fiTygLC8uxalR7ipQeZdK4y_0ieg2iPqMO4X981nrE9kll8BBrNl4/exec';
async function chamar(acao, dados) {
  const { token } = await chrome.storage.local.get('token');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 90000);
  try {
    const r = await fetch(API, { method: 'POST', body: JSON.stringify({ acao, token: token || '', dados: dados || {} }), redirect: 'follow', signal: ctl.signal });
    const j = await r.json();
    if (j && j.sessao) await chrome.storage.local.remove(['token', 'usuario']);
    return j;
  } catch (e) { return { ok: false, erro: e.name === 'AbortError' ? 'O painel demorou demais para responder.' : 'Sem conexão com o painel.' }; }
  finally { clearTimeout(t); }
}
chrome.runtime.onMessage.addListener((msg, _de, responder) => {
  (async () => {
    if (msg.tipo === 'api') return responder(await chamar(msg.acao, msg.dados));
    if (msg.tipo === 'abrirWhats') { // 1.2.0: abre a conversa na aba do WhatsApp Web que já está aberta (ou numa nova, se não houver)
      const url = 'https://web.whatsapp.com/send?phone=' + msg.tel + (msg.texto ? '&text=' + encodeURIComponent(msg.texto) : '');
      const abas = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
      if (abas.length) { await chrome.tabs.update(abas[0].id, { url, active: true }); try { await chrome.windows.update(abas[0].windowId, { focused: true }); } catch (e) { /* ok */ } }
      else await chrome.tabs.create({ url });
      return responder({ ok: true });
    }
    if (msg.tipo === 'ativar') {
      const r = await chamar('ext.ativar', { codigo: msg.codigo, nome: msg.nome || 'Chrome' });
      if (r.ok) await chrome.storage.local.set({ token: r.dados.token, usuario: r.dados.usuario });
      return responder(r);
    }
    if (msg.tipo === 'djenAgora') return; // (respondido pelo ouvinte do DJEN)
    responder({ ok: false, erro: 'Pedido desconhecido.' });
  })();
  return true;
});

/* ---------- 1.3.0: DJEN lido pela extensão (Chrome aberto basta; o painel pode estar fechado) ----------
   O CNJ recusa os servidores (Google, GitHub, Supabase): só aceita a internet do escritório. Com o Chrome aberto, a extensão lê as
   comunicações das OABs do escritório de 2 em 2 horas e manda ao painel (rotas ext.djenConfig / ext.djenImportar). Se o painel aberto
   em algum computador já leu há menos de 2 horas, ela não lê de novo. Liga/desliga no popup ("Ler o DJEN deste computador"). */
const DJEN_API = 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
const espera = ms => new Promise(r => setTimeout(r, ms));
const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
async function buscarDjen(url) {
  let ultimo = null;
  for (let t = 0; t < 4; t++) {
    if (t) await espera([0, 3000, 8000, 15000][t]);
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', signal: ctl.signal });
      if (r.ok) return await r.json();
      ultimo = new Error('o CNJ respondeu com o código ' + r.status);
      if (!(r.status === 429 || r.status >= 500)) throw ultimo;
    } catch (e) {
      if (e === ultimo && !/código (429|5\d\d)/.test(e.message)) throw e;
      ultimo = e.name === 'AbortError' ? new Error('o CNJ demorou demais para responder') : e;
    } finally { clearTimeout(timer); }
  }
  throw ultimo || new Error('falha ao ler o DJEN');
}
let djenRodando = false;
async function lerDjen(forcar) {
  const st = await chrome.storage.local.get(['token', 'djen', 'djen_ultimo']);
  if (!st.token || st.djen === false || djenRodando) return { ok: false, erro: st.token ? 'desligado' : 'extensão não ligada' };
  if (!forcar && Date.now() - (+st.djen_ultimo || 0) < 2 * 3600e3) return { ok: true, pulou: true };
  djenRodando = true;
  const falhas = []; let novas = 0, prazos = 0, total = 0;
  try {
    const c = await chamar('ext.djenConfig', {});
    if (!c.ok) throw new Error(c.erro || 'o painel não respondeu');
    const cfg = c.dados;
    if (!forcar && cfg.ultima && Date.now() - Date.parse(cfg.ultima) < 2 * 3600e3) { await chrome.storage.local.set({ djen_ultimo: Date.parse(cfg.ultima) }); return { ok: true, pulou: true }; }
    const janelas = [];
    for (let ini = cfg.desde; ini <= cfg.hoje; ini = somaDias(ini, 7)) janelas.push([ini, somaDias(ini, 6) > cfg.hoje ? cfg.hoje : somaDias(ini, 6)]);
    let lote = [], tam = 0;
    const enviar = async fim => {
      if (!lote.length && !fim) return;
      const r = await chamar('ext.djenImportar', { itens: lote, fim });
      if (!r.ok) throw new Error(r.erro || 'o painel não gravou');
      novas += r.dados.novas || 0; prazos += r.dados.prazos || 0; lote = []; tam = 0;
    };
    for (const o of cfg.oabs) {
      for (const [ini, fim] of janelas) {
        try {
          for (let pg = 1; pg <= 20; pg++) {
            const j = await buscarDjen(`${DJEN_API}?numeroOab=${encodeURIComponent(o.numero)}&ufOab=${encodeURIComponent(o.uf)}&dataDisponibilizacaoInicio=${ini}&dataDisponibilizacaoFim=${fim}&pagina=${pg}&itensPorPagina=100`);
            const lista = j.items || j.itens || [];
            for (const it of lista) {
              const x = { id: it.id, hash: it.hash, numeroprocessocommascara: it.numeroprocessocommascara, numero_processo: it.numero_processo,
                data_disponibilizacao: it.data_disponibilizacao || it.dataDisponibilizacao, siglaTribunal: it.siglaTribunal,
                tipoComunicacao: it.tipoComunicacao, nomeOrgao: it.nomeOrgao, texto: String(it.texto || '').slice(0, 20000),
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
    }
    await enviar(!falhas.length); // "lido até hoje" só quando tudo deu certo
    if (falhas.length) throw new Error(falhas.length + ' consulta(s) falharam (o resto foi lido): ' + falhas[0]);
    await chrome.storage.local.set({ djen_ultimo: Date.now(), djen_msg: `Lido em ${new Date().toLocaleString('pt-BR')}: ${total} publicação(ões), ${novas} nova(s), ${prazos} prazo(s) novo(s).` });
    return { ok: true, total, novas, prazos };
  } catch (e) {
    const msg = e.message || String(e);
    chamar('ext.djenImportar', { erro: msg }).catch(() => {});
    await chrome.storage.local.set({ djen_ultimo: Date.now() - 1.75 * 3600e3, djen_msg: 'Problema em ' + new Date().toLocaleString('pt-BR') + ': ' + msg }); // tenta de novo em 15 min
    return { ok: false, erro: msg };
  } finally { djenRodando = false; }
}
chrome.alarms.create('djen', { periodInMinutes: 15, delayInMinutes: 1 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'djen') lerDjen(false); });
chrome.runtime.onStartup.addListener(() => chrome.alarms.create('djen', { periodInMinutes: 15, delayInMinutes: 1 }));
chrome.runtime.onMessage.addListener((msg, _de, responder) => {
  if (msg.tipo !== 'djenAgora') return false;
  lerDjen(true).then(responder);
  return true;
});

/* ---------- 1.5.0: PJe lido SOZINHO (pedido da usuária: "ler todos os tribunais, entrar nos portais") ----------
   O TRT12, o TST e o TRT23 recusam servidores: só o Chrome do escritório, com o certificado da Dra. instalado, entra. Cada tela de
   Expedientes que alguém abrir uma vez fica guardada (por tribunal). De 2 em 2 horas, nos dias úteis das 7h às 20h, a extensão reabre
   essas telas numa aba em segundo plano, o pje.js lê a lista e manda ao painel (ext.pjeLista), e a aba fecha sozinha em 90 s.
   Não clica em nada, não abre expediente (não dá ciência) e não guarda senha. Se o PJe pedir para entrar de novo, o popup mostra. */
const abasDoRobo = new Set();
async function pjeAnotar(host, dados) {
  const { pje = {} } = await chrome.storage.local.get('pje');
  pje[host] = Object.assign(pje[host] || {}, dados);
  await chrome.storage.local.set({ pje });
}
async function lerPjeSozinho(forcar, soTrt12) {
  const st = await chrome.storage.local.get(['token', 'pje', 'pje_auto', 'pje_ultimo', 't12_ok_em']);
  if (!st.token || st.pje_auto === false) return { ok: false, erro: st.token ? 'desligado' : 'extensão não ligada' };
  // 1.6.0: o TRT12 lido pela sessão nas últimas 3 h não precisa da tela; como reserva (soTrt12), só a tela do TRT12
  const agora = new Date(), h = agora.getHours(), dia = agora.getDay();
  if (!forcar && (dia === 0 || dia === 6 || h < 7 || h >= 20)) return { ok: true, pulou: true };
  if (!forcar && Date.now() - (+st.pje_ultimo || 0) < 2 * 3600e3) return { ok: true, pulou: true };
  const t12Ok = Date.now() - (+st.t12_ok_em || 0) < 3 * 3600e3;
  const telas = Object.entries(st.pje || {}).filter(([host, v]) => v && v.url && (soTrt12 ? host === T12 : !(host === T12 && t12Ok)));
  if (!soTrt12) await chrome.storage.local.set({ pje_ultimo: Date.now() });
  for (const [host, v] of telas) {
    try {
      const aba = await chrome.tabs.create({ url: v.url, active: false });
      abasDoRobo.add(aba.id);
      await pjeAnotar(host, { aberto_em: Date.now() });
      setTimeout(() => { abasDoRobo.delete(aba.id); chrome.tabs.remove(aba.id).catch(() => {}); }, 90000);
      await espera(4000);
    } catch (e) { await pjeAnotar(host, { erro: String(e.message || e).slice(0, 120), erro_em: Date.now() }); }
  }
  return { ok: true, telas: telas.length };
}
chrome.alarms.create('pje', { periodInMinutes: 30, delayInMinutes: 2 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === 'pje') lerPjeSozinho(false); });
chrome.runtime.onStartup.addListener(() => chrome.alarms.create('pje', { periodInMinutes: 30, delayInMinutes: 2 }));
chrome.runtime.onMessage.addListener((msg, de, responder) => {
  if (msg.tipo === 'pjeUrl') { pjeAnotar(msg.host, { url: msg.url, n: msg.n, lido_em: Date.now(), login_em: 0 }).then(() => responder({ ok: true })); return true; }
  if (msg.tipo === 'pjeLogin') { // só conta como "precisa entrar" quando a aba foi aberta pelo robô
    if (de && de.tab && abasDoRobo.has(de.tab.id)) pjeAnotar(msg.host, { login_em: Date.now() }).then(() => responder({ ok: true }));
    else responder({ ok: true });
    return true;
  }
  if (msg.tipo === 'pjeAgora') { lerPjeSozinho(true).then(responder); return true; }
  return false;
});

/* ---------- 1.6.0: PJe do TRT12 lido pelo computador do escritório (pedido da usuária: "tente fazer 1 e 3 automaticamente") ----------
   O TRT12 bloqueia a lista do Painel do Advogado para servidores (Amazon e Google), não para a internet do escritório. O painel (nuvem)
   faz o login — CPF, senha e 2FA ficam no cofre, nunca aqui — e entrega SÓ a sessão (ext.pjeSessao). A extensão pede a lista do acervo,
   os expedientes e as audiências (só LISTAR: nunca dá ciência, nunca abre documento) e manda ao painel (ext.pjePainel), que põe a data
   final do PJe nos prazos. A sessão vai só nos pedidos DESTA extensão (regra de cabeçalho limitada a ela): o Chrome de quem usa o
   computador NÃO fica logado no PJe. Se não der certo, a reserva automática é a 1.5.0: abrir a tela de Expedientes já logada. */
const T12 = 'pje.trt12.jus.br', REGRA_T12 = 7112, T12_MAX = 800, T12_TEMPO = 240000;
let t12Rodando = false;
async function t12Cabecalhos(s) {
  const cab = s ? [{ header: 'cookie', operation: 'set', value: s.cookie }, { header: 'referer', operation: 'set', value: s.origem + '/pjekz/' }]
    .concat(s.xsrf ? [{ header: 'x-xsrf-token', operation: 'set', value: s.xsrf }] : []) : [];
  await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [REGRA_T12], addRules: s ? [{ id: REGRA_T12, priority: 1,
    action: { type: 'modifyHeaders', requestHeaders: cab },
    condition: { requestDomains: [new URL(s.origem).host], initiatorDomains: [chrome.runtime.id], tabIds: [chrome.tabs.TAB_ID_NONE] } }] : [] });
}
async function lerPainelPjeExt(s) {
  const t0 = Date.now(), api = s.origem + '/pje-comum-api/api', grauNome = s.grau === '2g' ? '2º grau' : s.grau === '3g' ? 'TST' : '1º grau';
  const out = { chave: s.chave, sigla: s.sigla, sistema: 'PJe', ok: true, grau: grauNome, contagens: {}, prazos: [], audiencias: [], avisos: [], processos: 0 };
  await t12Cabecalhos(s);
  const jget = async (cam) => {
    let ult = null;
    for (let t = 0; t < 3; t++) {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 30000);
      try {
        const r = await fetch(api + cam, { credentials: 'omit', cache: 'no-store', headers: { Accept: 'application/json, text/plain, */*' }, signal: ctl.signal });
        const tx = await r.text();
        if (r.status === 403 && /Request blocked|cloudfront/i.test(tx)) { const e = new Error('BLOQUEIO'); e.fim = true; throw e; }
        if (r.status === 401 || r.status === 403) { const e = new Error('SESSAO'); e.fim = true; throw e; }
        if (r.status === 429 || r.status >= 500) { ult = new Error('O PJe respondeu ' + r.status); await espera(4000 * (t + 1)); continue; }
        let j; try { j = JSON.parse(tx); } catch (e) { j = undefined; }
        if (r.status >= 400 || j === undefined) { const e = new Error('O PJe respondeu ' + r.status + ' em ' + cam.split('?')[0].replace(/\d{3,}/g, '{id}')); e.fim = true; throw e; }
        return j;
      } catch (e) {
        if (e.fim) throw e;
        ult = e.name === 'AbortError' ? new Error('O PJe demorou demais') : e; await espera(4000 * (t + 1));
      } finally { clearTimeout(tm); }
    }
    throw ult || new Error('O PJe não respondeu');
  };
  try {
    const tots = await jget('/paineladvogado/' + s.id + '/totalizadores'), c = {};
    (Array.isArray(tots) ? tots : []).forEach(t => { c[String(t.nomeAgrupamentoTarefa || t.idAgrupamentoProcessoTarefa)] = +t.quantidadeProcessos || 0; });
    out.contagens[grauNome] = c;
    const procs = [];
    for (let pg = 1; pg <= 20 && procs.length < T12_MAX; pg++) {
      const j = await jget('/paineladvogado/' + s.id + '/processos?pagina=' + pg + '&tamanhoPagina=100');
      const arr = (j && j.resultado) || []; procs.push(...arr);
      if (arr.length < 100 || procs.length >= (+j.totalRegistros || 0)) break;
    }
    if (procs.length >= T12_MAX) out.avisos.push('Não consegui ler o acervo inteiro: li os ' + T12_MAX + ' primeiros processos.');
    const fila = procs.slice(0, T12_MAX), limite = new Date(Date.now() - 75 * 864e5).toISOString().slice(0, 10);
    const instancia = s.instancia || (s.grau === '2g' ? '2' : '1');
    let falhas = 0;
    const um = async (p) => {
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
  } finally { await t12Cabecalhos(null); }
  return out;
}
async function lerTrt12(forcar) {
  const st = await chrome.storage.local.get(['token', 't12_auto', 't12_ultimo']);
  if (!st.token || st.t12_auto === false) return { ok: false, erro: st.token ? 'desligado' : 'extensão não ligada' };
  if (t12Rodando) return { ok: false, erro: 'já está lendo' };
  const agora = new Date(), h = agora.getHours(), dia = agora.getDay();
  if (!forcar && (dia === 0 || dia === 6 || h < 7 || h >= 19)) return { ok: true, pulou: true };
  if (!forcar && Date.now() - (+st.t12_ultimo || 0) < 3 * 3600e3) return { ok: true, pulou: true };
  t12Rodando = true; await chrome.storage.local.set({ t12_ultimo: Date.now() });
  const hora = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ler = async (ses) => { const cs = [];
    for (const s of ses) {
      try { cs.push(await lerPainelPjeExt(s)); }
      catch (e) { const m = String(e.message || e);
        cs.push({ chave: s.chave, sigla: s.sigla, sistema: 'PJe', ok: false, etapa: m === 'BLOQUEIO' ? 'bloqueio' : m === 'SESSAO' ? 'sessao' : 'erro',
          mensagem: m === 'BLOQUEIO' ? 'o TRT12 recusou também a internet deste computador' : m === 'SESSAO' ? 'o PJe não aceitou a sessão' : m.slice(0, 200) }); }
    }
    return cs; };
  try {
    let ses = (await chrome.storage.session.get('t12_sessoes')).t12_sessoes, contas = null;
    if (ses && ses.length) { contas = await ler(ses); if (contas.some(c => c.etapa === 'sessao')) { ses = null; contas = null; } }
    if (!contas) {
      const r = await chamar('ext.pjeSessao', { forcar: !!forcar });
      if (!r.ok) throw new Error(r.erro || 'o painel não entregou a sessão');
      if (r.dados && r.dados.pular) { await chrome.storage.local.set({ t12_msg: 'TRT12: ' + r.dados.motivo + ' — ' + hora() }); return { ok: true, pulou: true }; }
      ses = (r.dados && r.dados.sessoes) || [];
      await chrome.storage.session.set({ t12_sessoes: ses });
      contas = await ler(ses);
    }
    const env = await chamar('ext.pjePainel', { contas });
    const ok = contas.filter(c => c.ok);
    await chrome.storage.local.set({ t12_msg: ok.length ? 'TRT12: lido ' + hora() + ' · ' + ok.map(c => c.grau + ': ' + c.mensagem).join(' · ') + (env.ok ? '' : ' (o painel não recebeu: ' + env.erro + ')')
      : 'TRT12: não leu (' + contas.map(c => c.mensagem).join(' · ') + ') — ' + hora() + '. Tentando pela tela do PJe.', t12_ok_em: ok.length && env.ok ? Date.now() : (await chrome.storage.local.get('t12_ok_em')).t12_ok_em || 0 });
    if (!ok.length) await lerPjeSozinho(true, true); // reserva: a tela de Expedientes já logada neste Chrome
    return { ok: !!ok.length };
  } catch (e) {
    await chrome.storage.local.set({ t12_msg: 'TRT12: ' + String(e.message || e).slice(0, 160) + ' — ' + hora() + '. Tentando pela tela do PJe.' });
    await lerPjeSozinho(true, true);
    return { ok: false, erro: String(e.message || e) };
  } finally { t12Rodando = false; try { await t12Cabecalhos(null); } catch (e) { /* ok */ } }
}
chrome.alarms.create('t12', { periodInMinutes: 30, delayInMinutes: 3 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === 't12') lerTrt12(false); });
chrome.runtime.onStartup.addListener(() => chrome.alarms.create('t12', { periodInMinutes: 30, delayInMinutes: 3 }));
chrome.runtime.onMessage.addListener((msg, _de, responder) => {
  if (msg.tipo !== 't12Agora') return false;
  lerTrt12(true).then(responder);
  return true;
});
