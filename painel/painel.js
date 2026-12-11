/* Painel interno — Araújo Advocacia.
   Página estática: todo dado vem do programa do Google (painel-backend/Code.gs),
   que confere a senha e o perfil antes de responder. */
// 8.72 segurança: o painel nunca abre dentro de outra página (golpe do "clique disfarçado"). O GitHub Pages não deixa mandar o
// cabeçalho que proíbe isso, então a própria página confere: dentro de um quadro de outro site, não mostra nada.
if (window.top !== window.self) {
  try { window.top.location.replace(window.location.href); } catch (e) { /* outro site não deixa trocar */ }
  document.documentElement.replaceChildren();
  throw new Error('painel dentro de outra página');
}
(() => {
  'use strict';

  const API = window.PAINEL_API_URL || '';
  const app = document.getElementById('app');
  const abasEl = document.getElementById('abas');
  const quemEl = document.getElementById('quem');
  let sessao = null; // { token, usuario }

  /* ---------- utilidades ---------- */

  // 8.24: replaceChildren/append/prepend nunca escrevem "null"/"undefined" na tela (filhos opcionais com ? … : null)
  ['replaceChildren', 'append', 'prepend'].forEach(nome => {
    [Element.prototype, DocumentFragment.prototype].forEach(P => {
      const orig = P[nome];
      if (!orig || orig.__limpo) return;
      const novo = function (...f) { return orig.apply(this, f.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false)); };
      novo.__limpo = true; P[nome] = novo;
    });
  });

  function h(tag, attrs, ...filhos) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
    for (const f of filhos.flat(Infinity)) {
      if (f === null || f === undefined || f === false) continue;
      el.append(f instanceof Node ? f : document.createTextNode(String(f)));
    }
    return el;
  }

  function guardar(chave, valor) {
    try { valor === null ? sessionStorage.removeItem(chave) : sessionStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* navegação privada */ }
  }
  function ler(chave) {
    try { return JSON.parse(sessionStorage.getItem(chave) || 'null'); } catch (e) { return null; }
  }

  let avisoTimer;
  /** 8.52: copia um texto e avisa (com reserva para navegador sem permissão de área de transferência). */
  /** 8.52.4: qualificação montada no próprio navegador (igual à do servidor) — o botão aparece mesmo com o servidor numa versão anterior. */
  function qualificacaoCliente(c) {
    if (!c || !c.nome) return '';
    if (c.qualificacao) return c.qualificacao;
    const sx = String(c.sexo || '').toUpperCase().charAt(0);
    const g = sx === 'F' || sx === 'M' ? sx : (/a$/i.test(String(c.nome).trim().split(/\s+/)[0]) && !/^(luca|joshua|nikita)$/i.test(String(c.nome).trim().split(/\s+/)[0]) ? 'F' : 'M');
    const x = (m, f) => g === 'F' ? f : m;
    const prep = t => /^(rua|r\.|avenida|av\.?|travessa|tv\.|rodovia|rod\.|estrada|servid[aã]o|alameda|pra[cç]a|linha|vila|localidade|comunidade|marginal|via)\b/i.test(t) ? 'na ' + t
      : /^(loteamento|beco|largo|s[ií]tio|condom[ií]nio|conjunto|bairro|residencial|parque|jardim|caminho)\b/i.test(t) ? 'no ' + t : 'em ' + t;
    let cep = String(c.cep || '').replace(/\D/g, ''); cep = cep.length === 8 ? cep.slice(0, 5) + '-' + cep.slice(5) : String(c.cep || '').trim();
    const local = [String(c.endereco || '').trim().replace(/[\s,]+$/, ''), c.cidade && c.uf ? c.cidade + '/' + c.uf : (c.cidade || ''), cep ? 'CEP ' + cep : ''].filter(Boolean).join(', ');
    const p = [String(c.nome).trim().toUpperCase()];
    if (c.tipo === 'PJ') {
      p.push('pessoa jurídica de direito privado');
      if (c.cpf_cnpj) p.push('inscrita no CNPJ de n° ' + String(c.cpf_cnpj).trim());
      if (local) p.push('com sede ' + prep(local));
      if (c.representante) p.push('neste ato representada por ' + String(c.representante).trim());
    } else {
      p.push(x('brasileiro', 'brasileira'));
      if (c.estado_civil) { const ec = String(c.estado_civil).trim(); p.push(/^uni[aã]o est[aá]vel$/i.test(ec) ? 'convivente em união estável' : ec.replace(/(\w+)o\(a\)/gi, (m, r) => r + (g === 'F' ? 'a' : 'o')).toLowerCase()); }
      if (c.profissao) p.push(String(c.profissao).trim().toLowerCase());
      if (c.cpf_cnpj) p.push(x('inscrito', 'inscrita') + ' no CPF de n° ' + String(c.cpf_cnpj).trim());
      if (c.rg) p.push(x('portador', 'portadora') + ' do RG de n° ' + String(c.rg).trim());
      if (local) p.push('residente e ' + x('domiciliado', 'domiciliada') + ' ' + prep(local));
    }
    return p.join(', ');
  }
  async function copiar(txt, ok) {
    try { await navigator.clipboard.writeText(String(txt || '')); avisar(ok || 'Copiado.'); }
    catch (e) { try { const t = document.createElement('textarea'); t.value = String(txt || ''); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); avisar(ok || 'Copiado.'); } catch (e2) { avisar('Não consegui copiar: selecione o texto e use Ctrl+C.', true); } }
  }
  function avisar(msg, ruim) {
    const el = document.getElementById('aviso');
    el.textContent = msg;
    el.className = 'aviso' + (ruim ? ' ruim' : '');
    el.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => { el.hidden = true; }, ruim ? 7000 : 3500);
  }

  /* ---------- memória das telas ----------
     O Google demora 1 a 3 s por pedido. O painel guarda na memória desta aba o que já leu,
     mostra na hora e confere por trás; se algo mudou, redesenha. Qualquer gravação limpa a memória. */
  const LEITURAS = new Set(['marketing.adsPalavras', 'ia.assistente', 'processos.acordoMsg', 'ia.situacao', 'inss.listar', 'inss.obter', 'comissoes.listar', 'horas.listar', 'fin.fatura', 'intimacoes.caixa', 'intimacoes.obter', 'andamentos.importantes', 'audiencias.cliente', 'chat.listar', 'indicadores.mes', 'fluxos.processo', 'clientes.portal', 'fin.conferencia', 'audiencias.listar', 'fin.acaoCobranca', 'whats.conversas', 'crm.listar', 'padroes.listar', 'prompts.listar', 'ia.transcricoes', 'fin.recibos', 'fin.painel', 'calc.prazo', 'calc.indices', 'inicio.acoes', 'processos.linhaTempo', 'organizar.listar', 'resumo', 'agenda.listar', 'clientes.listar', 'clientes.obter', 'clientes.documentos',
    'processos.listar', 'prazos.listar', 'intimacoes.listar', 'feriados.listar', 'usuarios.listar', 'relatorio.cumpridos',
    'fin.resumo', 'fin.honorarios', 'fin.honorario', 'fin.areceber', 'modelos.listar', 'tarefas.listar', 'fin.caixa', 'relatorio.geral', 'eu.painel', 'equipe.listar', 'trabalho.aguardando', 'fin.pix', 'relatorio.semana', 'inicio.extras', 'marketing.resumo', 'fin.alevantar', 'future.resumo', 'future.unidade', 'future.pessoas', 'future.cobrancas', 'future.lancamentos', 'future.relatorio', 'future.contratos', 'future.lavanderia', 'future.energia', 'documentos.assinaturas']);
  const FRESCO_MS = 15000; // dentro disso nem confere de novo
  const memoria = new Map(); // chave → { t, txt (JSON), promessa }; guarda texto para cada tela receber sua própria cópia
  let geracao = 0, sujo = false, redesenhoTimer = null;

  function chaveDe(acao, dados) {
    const d = {};
    Object.keys(dados || {}).sort().forEach(k => { const v = dados[k]; if (v !== '' && v !== null && v !== undefined && v !== false) d[k] = v; });
    return acao + '|' + JSON.stringify(d);
  }
  function esquecerTudo() { try { if (window.PAINEL_BANCO && window.PAINEL_BANCO.envelhecer) window.PAINEL_BANCO.envelhecer(); } catch (e) { /* ok */ } memoria.clear(); geracao++; salvarMemoria(); }
  /* A memória sobrevive ao F5 (só nesta aba; some ao sair ou fechar o navegador): as telas abrem na hora e são conferidas por trás. */
  let salvarTimer = null;
  function salvarMemoria() {
    clearTimeout(salvarTimer);
    salvarTimer = setTimeout(() => {
      try {
        if (!sessao) { sessionStorage.removeItem('painel_memoria'); return; }
        const obj = {};
        for (const [k, m] of memoria) if ('txt' in m && m.txt.length < 1500000) obj[k] = m.txt;
        sessionStorage.setItem('painel_memoria', JSON.stringify(obj));
      } catch (e) { try { sessionStorage.removeItem('painel_memoria'); } catch (e2) { /* sem espaço */ } }
    }, 800);
  }
  function recuperarMemoria() {
    try {
      const obj = JSON.parse(sessionStorage.getItem('painel_memoria') || '{}');
      Object.entries(obj).forEach(([k, txt]) => { if (!memoria.has(k)) memoria.set(k, { t: 0, txt }); });
    } catch (e) { /* começa vazia */ }
  }
  /* Depois de gravar, apaga só o que a gravação pode ter mudado; o resto continua na tela na hora e é conferido por trás. */
  const AFETA = {
    clientes: ['eu', 'clientes', 'processos', 'resumo', 'modelos', 'tarefas', 'organizar'], organizar: ['organizar', 'clientes', 'processos', 'resumo', 'eu', 'inicio'], documentos: ['clientes', 'fin', 'modelos', 'resumo', 'processos', 'tarefas', 'eu', 'documentos'],
    processos: ['eu', 'trabalho', 'processos', 'clientes', 'resumo', 'prazos', 'intimacoes', 'tarefas', 'inss'], prazos: ['eu', 'trabalho', 'prazos', 'resumo', 'agenda', 'intimacoes', 'relatorio', 'processos', 'tarefas'],
    intimacoes: ['eu', 'trabalho', 'intimacoes', 'prazos', 'resumo', 'relatorio'], registro: ['eu', 'relatorio'], trabalho: ['eu', 'trabalho', 'prazos', 'intimacoes', 'resumo', 'relatorio', 'processos', 'tarefas', 'clientes'], robo: ['resumo', 'intimacoes', 'prazos', 'processos', 'eu', 'trabalho', 'tarefas', 'agenda'], agenda: ['agenda', 'inicio', 'resumo', 'prazos', 'intimacoes', 'processos', 'tarefas'], fin: ['fin', 'inicio', 'resumo', 'clientes', 'relatorio'],
    tarefas: ['eu', 'trabalho', 'tarefas', 'prazos', 'resumo', 'relatorio', 'processos', 'agenda'], ia: ['intimacoes', 'prazos', 'tarefas', 'resumo'], resumo: [],
    andamentos: ['andamentos'], explicacoes: ['andamentos'], inss: ['inss', 'tarefas', 'clientes', 'fin', 'processos', 'eu', 'inicio'], horas: ['horas', 'fin'], comissoes: ['comissoes', 'fin'], advogados: ['modelos'], marketing: ['marketing'], usuarios: ['usuarios', 'equipe', 'eu'], feriados: ['feriados', 'prazos', 'resumo'], future: ['future']
  };
  function esquecerDepois(acao) {
    // 8.47 (chat "muito travado"): mensagem e "lida" do chat não mudam nada das telas. Antes, cada mensagem (e cada conversa aberta,
    // que marca "lida") apagava a memória de TODAS as telas e o painel inteiro buscava tudo de novo.
    if (/^chat\./.test(acao)) return;
    try { if (window.PAINEL_BANCO && window.PAINEL_BANCO.envelhecer) window.PAINEL_BANCO.envelhecer(); } catch (e) { /* ok */ }
    const lista = AFETA[acao.split('.')[0]];
    if (!lista) { esquecerTudo(); return; }
    geracao++;
    // tudo que a gravação pode ter mudado fica "velho": a tela abre na hora com o que já tinha e se redesenha
    // sozinha quando o Google responde (normalmente em 1 a 2 segundos)
    for (const [k, m] of memoria) {
      if ('txt' in m) { m.t = 0; m.velho = lista.includes(k.split('|')[0].split('.')[0]); m.promessa = null; } else memoria.delete(k);
    }
    salvarMemoria();
  }

  /* Tela velha não desenha por cima da nova: as leituras pedidas ao abrir uma tela ficam marcadas com a "vez" da rota;
     se a pessoa já foi para outra tela quando a resposta chega, a tela velha para ali. */
  let rotaN = 0, vezAtual = 0;
  function api(acao, dados) {
    const v = vezAtual, pr = apiBase(acao, dados);
    if (!v || !LEITURAS.has(acao)) return pr;
    return pr.then(x => { if (v !== rotaN) throw Object.assign(new Error('tela trocada'), { obsoleto: true }); return x; });
  }
  const GRAVANDO = new Map();
  async function apiBase(acao, dados) {
    if (!LEITURAS.has(acao) && !(acao === 'processos.andamentos' && !(dados && dados.atualizar))) {
      // clique duplo: o mesmo pedido de gravação em andamento não é enviado de novo
      const kg = chaveDe(acao, dados);
      if (GRAVANDO.has(kg)) return GRAVANDO.get(kg);
      const p = (async () => {
        try { return await chamar(acao, dados); } finally { GRAVANDO.delete(kg); if (acao !== 'situacao') esquecerDepois(acao); }
      })();
      GRAVANDO.set(kg, p);
      return p;
    }
    const k = chaveDe(acao, dados);
    const m = memoria.get(k);
    if (m && 'txt' in m) {
      if ((m.velho || Date.now() - m.t > FRESCO_MS) && !m.promessa) conferir(k, acao, dados, m);
      return JSON.parse(m.txt);
    }
    if (m && m.promessa) return m.promessa.then(v => JSON.parse(JSON.stringify(v)));
    const g = geracao;
    const promessa = chamar(acao, dados).then(v => {
      if (g === geracao) { memoria.set(k, { t: Date.now(), txt: JSON.stringify(v) }); salvarMemoria(); } else memoria.delete(k);
      return JSON.parse(JSON.stringify(v));
    }, e => { memoria.delete(k); throw e; });
    memoria.set(k, { promessa });
    return promessa;
  }

  /** Busca direto no Google, sem usar o que está guardado (para um item recém-criado). */
  function apiFresco(acao, dados) { memoria.delete(chaveDe(acao, dados)); return api(acao, dados); }

  /* Faixa dourada no topo enquanto alguma tela velha é conferida no Google. */
  let conferindo = 0;
  function fimConferir() { conferindo = Math.max(0, conferindo - 1); if (!conferindo) document.body.classList.remove('atualizando'); }
  function conferir(k, acao, dados, m) {
    const g = geracao, velho = !!m.velho;
    if (velho) { conferindo++; document.body.classList.add('atualizando'); }
    m.promessa = chamar(acao, dados).then(v => {
      if (g !== geracao) {
        // houve outra gravação no meio: confere de novo, para não ficar com a tela velha
        const atual = memoria.get(k);
        if (atual && 'txt' in atual && atual.velho && !atual.promessa) conferir(k, acao, dados, atual);
        if (velho) fimConferir();
        return;
      }
      const txt = JSON.stringify(v);
      const mudou = txt !== m.txt;
      memoria.set(k, { t: Date.now(), txt });
      if (velho) fimConferir();
      if (mudou) { pedirRedesenho(); salvarMemoria(); }
    }, () => { m.promessa = null; if (velho) fimConferir(); });
  }

  function pedirRedesenho() {
    const hash = location.hash;
    clearTimeout(redesenhoTimer);
    redesenhoTimer = setTimeout(() => {
      // não atrapalha quem está digitando num formulário
      if (!sessao || sujo || location.hash !== hash || document.querySelector('dialog[open]')) return;
      const y = window.scrollY;
      rota().then(() => window.scrollTo(0, y));
    }, 200);
  }
  app.addEventListener('input', () => { sujo = true; });
  // quem abriu uma parte da tela (ex.: "+ Nova tarefa") não perde o que abriu com o redesenho
  // 8.35.8: só conta como "mexendo" o abrir que veio de um clique/tecla de verdade (um <details> criado já aberto também dispara
  // "toggle" com isTrusted, e isso travava o redesenho do Início para sempre — o "Seu dia" ficava em "Carregando…")
  let ultimoGesto = 0;
  ['pointerdown', 'keydown'].forEach(t => app.addEventListener(t, () => { ultimoGesto = Date.now(); }, true));
  app.addEventListener('toggle', ev => { if (ev.target.open && ev.target.tagName === 'DETAILS' && ev.isTrusted && Date.now() - ultimoGesto < 1500) sujo = true; }, true);

  // acorda o programa do Google logo que a página abre: a primeira resposta de verdade vem bem mais rápida
  try { if (window.PAINEL_API_URL) setTimeout(() => fetch(window.PAINEL_API_URL, { method: 'GET', credentials: 'omit', cache: 'no-store' }).catch(() => {}), 50); } catch (e) { /* sem problema */ }

  /** Depois do login, já busca o que as abas principais usam. */
  function preaquecer() {
    const pode = (sessao && sessao.usuario && sessao.usuario.pode) || {};
    const lista = [['resumo'], ['clientes.listar', {}], ['processos.listar', {}], ['prazos.listar', {}], ['modelos.listar', {}]];
    if (pode.financeiro) lista.push(['fin.resumo'], ['fin.honorarios', {}]);
    if (BANCO) { BANCO.acordar(); BANCO.iniciar(); }
    lista.forEach(([a, d]) => api(a, d).catch(() => {}));
    setTimeout(() => lerDjenNavegador(false), 4000);
  }
  /* ---------- DJEN pelo navegador do escritório ----------
     O CNJ recusa os servidores do Google (403). Daqui, com a internet do escritório, o painel busca as
     comunicações das OABs cadastradas a cada 2 horas enquanto estiver aberto e manda para a planilha. */
  const DJEN_API = 'https://comunicaapi.pje.jus.br/api/v1/comunicacao';
  const espera = ms => new Promise(r => setTimeout(r, ms));
  let djenRodando = null;
  function djenLinkPublico(oab, uf, ini, fim) {
    return `https://comunica.pje.jus.br/consulta?numeroOab=${encodeURIComponent(oab)}&ufOab=${encodeURIComponent(uf)}&dataDisponibilizacaoInicio=${ini}&dataDisponibilizacaoFim=${fim}`;
  }
  /** Um pedido ao DJEN que não desiste fácil: até 4 tentativas (internet caiu, CNJ lento, "muitos pedidos", erro 5xx), 25 s cada. */
  async function buscarDjen(url) {
    let ultimo = null;
    for (let t = 0; t < 4; t++) {
      if (t) await espera([0, 3000, 8000, 15000][t]);
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctl ? setTimeout(() => ctl.abort(), 25000) : null;
      try {
        const resp = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ctl ? ctl.signal : undefined });
        if (resp.ok) return await resp.json();
        ultimo = new Error('o CNJ respondeu com o código ' + resp.status);
        if (!(resp.status === 429 || resp.status >= 500)) throw ultimo; // 4xx (fora o 429): não adianta repetir
      } catch (e) {
        if (e === ultimo && !(/código (429|5\d\d)/.test(e.message))) throw e;
        ultimo = e.name === 'AbortError' ? new Error('o CNJ demorou demais para responder') : e instanceof TypeError ? new Error('sem conexão com o site do CNJ (internet ou bloqueio)') : e;
      } finally { if (timer) clearTimeout(timer); }
    }
    throw ultimo || new Error('falha ao ler o DJEN');
  }
  function lerDjenNavegador(forcar) {
    if (!sessao || djenRodando) return djenRodando;
    let ult = 0;
    try { ult = +localStorage.getItem('djen_ultimo') || 0; } catch (e) { /* sem memória do navegador */ }
    if (!forcar && Date.now() - ult < 2 * 3600e3) return null;
    try { localStorage.setItem('djen_ultimo', String(Date.now())); } catch (e) { /* idem */ }
    djenRodando = (async () => {
      const falhas = [];
      let novas = 0, prazos = 0, total = 0;
      try {
        const cfg = await chamar('djen.config', {});
        // janelas de 7 dias: pedidos menores respondem mais rápido e caem menos
        const janelas = [];
        for (let ini = cfg.desde; ini <= cfg.hoje; ini = isoSoma(ini, 7)) { const fim = isoSoma(ini, 6) > cfg.hoje ? cfg.hoje : isoSoma(ini, 6); janelas.push([ini, fim]); }
        let lote = [], tam = 0;
        const enviar = async fim => { if (!lote.length && !fim) return; const r = await api('djen.importar', { itens: lote, fim }); novas += r.novas || 0; prazos += r.prazos || 0; lote = []; tam = 0; };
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
                  if (lote.length && (tam + t > 140000 || lote.length >= 150)) await enviar(false); // manda aos poucos: nada se perde se algo cair depois
                  lote.push(x); tam += t; total++;
                }
                if (lista.length < 100) break;
                if (pg === 20) throw new Error('mais de 2.000 publicações nesta semana: parte ficou sem ler'); // 8.80: nunca dar por lido com página cheia
                await espera(500);
              }
            } catch (e) { falhas.push(`OAB ${o.numero}/${o.uf} ${dataBR(ini)}–${dataBR(fim)}: ${e.message}`); }
            await espera(300);
          }
        }
        // só marca "lido até hoje" quando TUDO deu certo; senão a próxima rodada volta a buscar o mesmo período
        await enviar(!falhas.length);
        if (falhas.length) throw new Error(`${falhas.length} consulta(s) falharam (o resto foi lido): ${falhas[0]}`);
        historicoDjen(cfg).catch(() => {}); // por trás: completa os processos antigos (até 2020)
        buscaDjenPorNumero(cfg).catch(() => {}); // 8.81: audiência/perícia sem data ou sem hora → procura no DJEN pelo número do processo
        if (novas) { avisar(`DJEN: ${novas} comunicação(ões) nova(s), ${prazos} prazo(s) novo(s).`); if (/^#\/(inicio|prazos)?$/.test(location.hash.split('?')[0] || '#/')) pedirRedesenho(); }
        return { ok: true, total, novas, prazos };
      } catch (e) {
        const msg = e.message || String(e);
        chamar('djen.importar', { erro: msg }).catch(() => {});
        try { localStorage.setItem('djen_ultimo', String(Date.now() - 1.75 * 3600e3)); } catch (e2) { /* tenta de novo em 15 min */ }
        return { ok: false, erro: msg, total, novas };
      } finally { djenRodando = null; }
    })();
    return djenRodando;
  }
  setInterval(() => { if (sessao) lerDjenNavegador(false); }, 15 * 60e3);

  /** 8.81: para cada processo da lista (audiência/perícia sem data ou sem hora), busca no DJEN PELO NÚMERO os últimos ~400 dias e manda as
   *  publicações ao servidor, que só acerta a agenda (não cria intimação nem prazo). Período grande recusado pelo CNJ → janelas de 90 dias. */
  async function buscaDjenPorNumero(cfg) {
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
        catch (e) { if (!/código 4\d\d/.test(e.message || '')) throw e; for (let ini = cfg.buscar_desde; ini <= cfg.hoje; ini = isoSoma(ini, 90)) { const fim = isoSoma(ini, 89) > cfg.hoje ? cfg.hoje : isoSoma(ini, 89); await pedir(ini, fim); await espera(300); } }
        await api('djen.importar', { busca: numero, itens: itens.slice(-200) });
      } catch (e) { /* tenta de novo na próxima leitura */ }
      await espera(400);
    }
  }
  /** Volta no DJEN, 30 dias por vez, até 2020, e manda só os números dos processos (o servidor cadastra os que faltarem). */
  let histDjenRodando = false;
  async function historicoDjen(cfg, tempoMax) {
    if (histDjenRodando || !cfg.hist || cfg.hist.fim) return { fim: true };
    histDjenRodando = true;
    const t0 = Date.now();
    let ate = cfg.hist.ate, novos = 0;
    try {
      while (Date.now() - t0 < (tempoMax || 120e3)) {
        const ini = isoSoma(ate, -30) < cfg.hist.limite ? cfg.hist.limite : isoSoma(ate, -30);
        const itens = [];
        for (const o of cfg.oabs) {
          for (let pg = 1, tent = 0; pg <= 30; pg++) {
            const url = `${DJEN_API}?numeroOab=${encodeURIComponent(o.numero)}&ufOab=${encodeURIComponent(o.uf)}&dataDisponibilizacaoInicio=${ini}&dataDisponibilizacaoFim=${ate}&pagina=${pg}&itensPorPagina=100`;
            const resp = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
            if (resp.status === 429 && tent++ < 3) { await espera(5000 * tent); pg--; continue; }
            if (!resp.ok) throw new Error('DJEN ' + resp.status);
            const j = await resp.json();
            const lista = j.items || j.itens || [];
            lista.forEach(it => itens.push({ numero: it.numeroprocessocommascara || it.numero_processo, data: it.data_disponibilizacao || it.dataDisponibilizacao,
              tribunal: it.siglaTribunal, orgao: it.nomeOrgao, tipo: it.tipoComunicacao, nomes: (it.destinatarios || []).map(x => x && x.nome).filter(Boolean).slice(0, 6) }));
            if (lista.length < 100) break;
            await espera(600);
          }
        }
        // um item por processo (o mais novo da janela) basta para cadastrar
        const porNum = new Map();
        itens.forEach(x => { const k = String(x.numero || ''); if (!porNum.has(k) || String(x.data) > String(porNum.get(k).data)) porNum.set(k, x); });
        const unicos = [...porNum.values()];
        const proximo = isoSoma(ini, -1), fim = ini <= cfg.hist.limite;
        for (let i = 0; i < unicos.length || i === 0; i += 300) {
          const ultimo = i + 300 >= unicos.length;
          const r = await chamar('djen.historico', { itens: unicos.slice(i, i + 300), ate: ultimo ? proximo : undefined, fim: ultimo && fim });
          novos += r.novos || 0;
          if (!unicos.length) break;
        }
        ate = proximo;
        if (fim) { cfg.hist.fim = true; break; }
      }
      if (novos) avisar(`DJEN antigo: ${novos} processo(s) que faltavam foram cadastrados.`);
      return { novos, ate, fim: !!cfg.hist.fim };
    } finally { histDjenRodando = false; }
  }

  /** Ao passar o mouse (ou encostar o dedo) numa aba, já começa a buscar o que ela mostra. */
  const LEITURAS_DA_ABA = {
    inicio: () => [['resumo'], ['agenda.listar', { inicio: hojeISO(), fim: isoSoma(hojeISO(), 14) }]],
    clientes: () => [['clientes.listar', {}], ['processos.listar', {}]],
    processos: () => [['processos.listar', {}], ['clientes.listar', {}]],
    prazos: () => [['prazos.listar', {}], ['resumo']],
    tarefas: () => [['tarefas.listar', {}]],
    modelos: () => [['modelos.listar', {}], ['clientes.listar', {}]],
    financeiro: () => [['fin.resumo'], ['fin.honorarios', {}]]
  };
  function preBuscar(aba) { const f = LEITURAS_DA_ABA[aba]; if (f && sessao) f().forEach(([a, d]) => api(a, d).catch(() => {})); }

  /* Velocidade: as leituras pedidas juntas (a mesma tela, a busca por trás) vão numa ida só ao Google ("lote"). */
  const EM_LOTE = new Set(['inss.listar', 'inss.obter', 'comissoes.listar', 'horas.listar', 'intimacoes.caixa', 'intimacoes.obter', 'andamentos.importantes', 'audiencias.cliente', 'audiencias.listar', 'fin.acaoCobranca', 'ia.transcricoes', 'prompts.listar', 'fin.recibos', 'fin.alevantar', 'resumo', 'agenda.listar', 'clientes.listar', 'clientes.obter', 'clientes.documentos', 'processos.listar', 'prazos.listar',
    'intimacoes.listar', 'feriados.listar', 'usuarios.listar', 'relatorio.cumpridos', 'fin.honorarios', 'fin.honorario', 'fin.areceber', 'tarefas.listar',
    'relatorio.geral', 'eu.painel', 'equipe.listar', 'trabalho.aguardando', 'fin.pix', 'relatorio.semana']);
  let filaLote = [], loteTimer = null, loteDesligado = false;
  /* 8.27: leitura pelo banco novo (Supabase) quando dá; se ele falhar ou demorar, a mesma leitura vai ao Google (painel/banco.js). */
  const BANCO = window.PAINEL_BANCO || null;
  let ultimoGoogle = Date.now();
  if (BANCO) BANCO.configurar((a, d) => chamarUm(a, d));
  // 8.32: o que o navegador não calcula vai ao motor do Supabase (Etapa C); precisa do Google → Apps Script, sozinho
  const SO_GOOGLE = /^(login|logout|sessao|primeiroAcesso|situacao|banco\.|usuarios\.|senha\.|ext\.|future\.)/;
  function chamar(acao, dados) {
    const google = () => chamarGoogle(acao, dados);
    // 8.36.3: o que usa arquivos/documentos/e-mail/agenda do Google vai direto (lista feita pelo gerar.mjs a partir do Code.gs)
    const M = window.PAINEL_MOTOR;
    if (!BANCO || !sessao || SO_GOOGLE.test(acao) || (M && M.google && M.google.indexOf(acao) >= 0)) return google();
    const viaEdge = () => BANCO.lerViaEdge(acao, dados, google);
    if (LEITURAS.has(acao)) return BANCO.pode(acao) ? BANCO.lerOuPlanilha(acao, dados, viaEdge) : viaEdge();
    if (acao === 'processos.andamentos' && !(dados && dados.atualizar)) return viaEdge();
    return BANCO.gravarViaEdge(acao, dados, google);
  }
  // a sessão do Google cai com 6 h sem uso: com as telas vindo do banco, um "oi" leve de vez em quando mantém a sessão viva
  setInterval(() => { if (sessao && !document.hidden && Date.now() - ultimoGoogle > 20 * 60000) chamarUm('sessao', {}).catch(() => {}); }, 5 * 60000);
  // 8.33: mantém a função do Supabase acordada enquanto o painel está aberto e à vista (a 1ª chamada depois de parada demora mais)
  if (BANCO) { BANCO.acordar(); setInterval(() => { if (!document.hidden) BANCO.acordar(); }, 4 * 60000); }
  function chamarGoogle(acao, dados) {
    if (!EM_LOTE.has(acao) || loteDesligado || !sessao) return chamarUm(acao, dados);
    return new Promise((ok, falhou) => {
      filaLote.push({ acao, dados: dados || {}, ok, falhou });
      if (filaLote.length >= 12) { clearTimeout(loteTimer); enviarLote(); }
      else if (!loteTimer) loteTimer = setTimeout(enviarLote, 25);
    });
  }
  async function enviarLote() {
    const fila = filaLote; filaLote = []; loteTimer = null;
    if (!fila.length) return;
    ultimoGoogle = Date.now();
    if (fila.length === 1) { const x = fila[0]; chamarUm(x.acao, x.dados).then(x.ok, x.falhou); return; }
    let j;
    try {
      const resp = await comLimite(API, { method: 'POST', body: JSON.stringify({ acao: 'lote', token: sessao && sessao.token, dados: { pedidos: fila.map(x => ({ acao: x.acao, dados: x.dados })) } }), redirect: 'follow' }, 60000);
      j = await resp.json();
    } catch (e) { fila.forEach(x => chamarUm(x.acao, x.dados).then(x.ok, x.falhou)); return; }
    if (!j || !j.ok || !Array.isArray(j.dados)) { // programa do Google antigo (sem "lote"): volta a pedir um por um
      if (j && /desconhecida|inválido/i.test(j.erro || '')) loteDesligado = true;
      fila.forEach(x => chamarUm(x.acao, x.dados).then(x.ok, x.falhou)); return;
    }
    let caiu = false;
    fila.forEach((x, i) => {
      const r = j.dados[i] || { ok: false, erro: 'Resposta incompleta.' };
      if (r.ok) x.ok(r.dados);
      else { if (r.sessao) caiu = true; x.falhou(new Error(r.erro || 'Erro.')); }
    });
    if (caiu) sair(true);
  }
  /** fetch com tempo limite: o painel nunca fica "carregando" para sempre se o Google travar. */
  async function comLimite(url, op, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), ms) : null;
    try { return await fetch(url, Object.assign({}, op, ctl ? { signal: ctl.signal } : {})); } finally { if (timer) clearTimeout(timer); }
  }
  async function chamarUm(acao, dados, tentativa) {
    if (!API) throw new Error('O painel ainda não foi ligado ao Google. Veja painel-backend/INSTALAR.md.');
    ultimoGoogle = Date.now();
    let resp;
    try {
      resp = await comLimite(API, { method: 'POST', body: JSON.stringify({ acao, token: sessao && sessao.token, dados: dados || {} }), redirect: 'follow' }, LEITURAS.has(acao) ? 90000 : 340000);
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('O Google demorou demais para responder. Tente de novo em instantes.');
      console.error('[painel] falha ao chamar o servidor', e);
      throw new Error('Sem conexão com o servidor. Verifique a internet e tente de novo. (' + (e && e.message || e) + ')');
    }
    let j;
    try { j = await resp.json(); } catch (e) { throw new Error('Resposta inesperada do servidor.'); }
    if (!j.ok && /sistema está ocupado/i.test(j.erro || '') && !LEITURAS.has(acao) && (tentativa || 0) < 18) {
      // 8.12: o robô está gravando; o pedido nem começou no servidor. Espera e manda de novo (até ~3 min), sem a pessoa perder o que digitou.
      if (!tentativa) avisar('O robô está gravando na planilha agora. Seu pedido será salvo em instantes, não feche esta tela…');
      await new Promise(r => setTimeout(r, 8000));
      return chamarUm(acao, dados, (tentativa || 0) + 1);
    }
    if (!j.ok) {
      if (j.sessao) { sair(true); }
      if (j.erro === 'Ação desconhecida.') throw new Error('Esta parte precisa da atualização do programa do Google (etapa 2): cole o Code.gs novo no Apps Script e implante uma nova versão.');
      throw new Error(j.erro || 'Erro.');
    }
    return j.dados;
  }

  /** Dia (aaaa-mm-dd) de Brasília de uma data ISO com hora. */
  function diaLocal(iso) { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return String(iso).slice(0, 10); return new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10); }
  function hojeISO() {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  }
  function dataBR(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '';
    const [a, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${a}`;
  }
  function diasAte(iso) {
    if (!iso) return null;
    const um = Date.UTC(...iso.split('-').map((n, i) => i === 1 ? n - 1 : +n));
    const dois = Date.UTC(...hojeISO().split('-').map((n, i) => i === 1 ? n - 1 : +n));
    return Math.round((um - dois) / 86400000);
  }
  function etiquetaDias(iso) {
    const d = diasAte(iso);
    if (d === null) return '';
    if (d < 0) return h('span', { class: 'tag' }, `há ${-d} dia${d === -1 ? '' : 's'}`);
    if (d === 0) return h('span', { class: 'tag urgente' }, 'HOJE');
    const cls = d <= 2 ? 'urgente' : d <= 5 ? 'atencao' : 'ok';
    return h('span', { class: 'tag ' + cls }, `faltam ${d} dia${d === 1 ? '' : 's'}`);
  }
  /** "Audiência 26/10" + 2026-10-26 → "Audiência 26/10/2026"; sem data no texto, acrescenta a data. */
  function atoComData(ato, iso) {
    const t = String(ato || '').trim();
    if (!iso) return t;
    const [a, m, d] = iso.split('-');
    const re = new RegExp('\\b0?' + (+d) + '/0?' + (+m) + '(?!/\\d)\\b');
    return re.test(t) ? t.replace(re, `${d}/${m}/${a}`) : `${t} ${d}/${m}/${a}`;
  }
  /** Tabela mais junta (menos espaço entre as linhas). */
  function compacta(t) { t.classList.add('compacta'); return t; }
  function etiquetaSituacao(s) {
    if (s === 'completo') return h('span', { class: 'tag ok' }, 'completo');
    return h('span', { class: 'tag atencao' }, s || 'a conferir');
  }
  function botao(texto, onclick, cls) {
    return h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), onclick }, texto);
  }

  /** Endereço do sistema do tribunal para o processo (PJe abre o processo; eproc abre o login). */
  function linkTribunal(numero) {
    const m = /^(\d{7}-\d{2}\.\d{4})\.(\d)\.(\d{2})\.(\d{4})$/.exec(numero || '');
    if (!m) return null;
    const [, , j, tr, orig] = m;
    if (j === '5') return { nome: 'PJe', url: `https://pje.trt${+tr}.jus.br/consultaprocessual/detalhe-processo/${numero}` };
    if (j === '8' && tr === '24') return { nome: 'eproc', url: orig === '0000' ? 'https://eproc2g.tjsc.jus.br/eproc/' : 'https://eproc1g.tjsc.jus.br/eproc/' };
    if (j === '4' && tr === '04') return { nome: 'eproc', url: orig === '0000' ? 'https://eproc.trf4.jus.br/eproc2trf4/' : 'https://eproc.jfsc.jus.br/eprocV2/' };
    return null;
  }
  function acessoTribunal(numero) {
    const l = linkTribunal(numero);
    if (!numero) return null;
    const copiar = h('button', { type: 'button', class: 'link escuro', onclick: async ev => {
      ev.stopPropagation();
      try { await navigator.clipboard.writeText(numero); avisar('Número copiado: ' + numero); } catch (e) { avisar('Não deu para copiar. Selecione o número e copie.', true); }
    } }, 'copiar nº');
    return h('span', { class: 'acesso' },
      l ? h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer', onclick: ev => ev.stopPropagation() }, 'abrir no ' + l.nome) : null,
      copiar);
  }

  /** Envia um formulário com o botão travado e mostra o erro embaixo. */
  function aoEnviar(form, fn) {
    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      const erro = form.querySelector('.erro');
      if (erro) erro.textContent = '';
      if (btn) btn.disabled = true;
      try { await fn(new FormData(form)); }
      catch (e) { if (erro) erro.textContent = e.message; else avisar(e.message, true); }
      finally { if (btn) btn.disabled = false; }
    });
  }

  function campo(nome, rotulo, valor, extra) {
    extra = extra || {};
    const id = 'f-' + nome;
    let input;
    if (extra.opcoes) {
      input = h('select', { id, name: nome }, extra.opcoes.map(([v, t]) => h('option', { value: v, selected: v === (valor || '') }, t)));
    } else if (extra.area) {
      input = h('textarea', { id, name: nome }, valor || '');
    } else {
      const moeda = extra.modo === 'decimal' && /R\$/.test(rotulo); // 8.36.1: valor em reais se preenche sozinho (320000 → 3.200,00)
      input = h('input', { id, name: nome, type: extra.tipo || 'text', value: moeda ? formatarMoeda(valor) : (valor || ''), autocomplete: extra.auto || 'off',
        required: extra.obrigatorio, inputmode: extra.modo, maxlength: extra.max || 300, placeholder: moeda ? '0,00' : extra.dica, 'data-moeda': moeda ? '1' : null });
      if (moeda && extra.dica) input.title = extra.dica;
    }
    return h('div', { class: extra.largo ? 'largo' : '' }, h('label', { for: id }, rotulo + (extra.obrigatorio ? ' *' : '')), input);
  }

  /* 8.36.1 (pedido da usuária): todo campo de valor em reais funciona como maquininha — os números entram pelos centavos:
     digitar 320000 mostra 3.200,00. Vale para os campos do painel com "R$" no nome (data-moeda) e para os campos soltos com "R$" na dica. */
  function formatarMoeda(v) {
    if (v === null || v === undefined || v === '') return '';
    let n;
    if (typeof v === 'number') n = v;
    else { const t = String(v).replace(/[R$\s]/g, ''); n = /,/.test(t) ? parseFloat(t.replace(/\./g, '').replace(',', '.')) : parseFloat(t); }
    return isNaN(n) ? '' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const ehCampoMoeda = el => el && el.tagName === 'INPUT' && (el.dataset.moeda === '1' || (el.getAttribute('inputmode') === 'decimal' && /R\$/.test((el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '') + ' ' + ((el.labels && el.labels[0] && el.labels[0].textContent) || ''))));
  document.addEventListener('input', ev => {
    const el = ev.target; if (!ehCampoMoeda(el)) return;
    const dig = el.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 13);
    el.value = dig ? (parseInt(dig, 10) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
    try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) { /* ok */ }
  }, true);

  /** Troca o conteúdo da tela, ignorando partes vazias (null). */
  function mostrar(...itens) { app.replaceChildren(...itens.filter(x => x !== null && x !== undefined && x !== false)); }

  function carregando() {
    const el = h('p', { class: 'carregando' }, 'Carregando…');
    mostrar(el);
    // 8.10: nada fica "Carregando…" sem explicação — depois de 20 s aparece o aviso e o "Tentar de novo"
    setTimeout(() => { if (el.isConnected) el.replaceChildren('Carregando… o Google está demorando para responder. ', h('button', { type: 'button', class: 'btn mini sec', onclick: () => rota() }, 'Tentar de novo')); }, 20000);
  }

  /* ---------- sessão ---------- */

  function sair(expirou) {
    const token = sessao && sessao.token;
    sessao = null;
    if (BANCO) BANCO.sair(!expirou);
    clearInterval(chatTimer); if (chatF) { chatF.raiz.remove(); chatF = null; }
    esquecerTudo();
    ['ia-gaveta', 'ia-puxar', 'assist-bt'].forEach(i => { const e = document.getElementById(i); if (e) e.remove(); }); document.body.classList.remove('ia-gaveta-on');
    try { sessionStorage.removeItem('painel_memoria'); Object.keys(sessionStorage).filter(k => /^ia_conversas_|^assistente_conversa/.test(k)).forEach(k => sessionStorage.removeItem(k)); } catch (e) { /* ok */ }
    guardar('painel_sessao', null);
    if (token && !expirou) fetch(API, { method: 'POST', body: JSON.stringify({ acao: 'logout', token }) }).catch(() => {});
    abasEl.hidden = true;
    quemEl.hidden = true;
    document.body.classList.add('sem-sessao');
    if (expirou) avisar('Sua sessão terminou. Entre de novo.', true);
    history.replaceState(null, '', location.pathname); // limpa o endereço sem desenhar a tela duas vezes
    telaLogin();
  }

  const quemBtn = document.getElementById('quem-btn'), quemMenu = document.getElementById('quem-menu');
  const menuQuem = abrir => { quemMenu.hidden = !abrir; quemBtn.setAttribute('aria-expanded', String(abrir)); };
  quemBtn.addEventListener('click', ev => { ev.stopPropagation(); menuQuem(quemMenu.hidden); });
  document.addEventListener('click', ev => { if (!quemMenu.hidden && !quemMenu.contains(ev.target)) menuQuem(false); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !quemMenu.hidden) { menuQuem(false); quemBtn.focus(); } });
  quemMenu.addEventListener('click', () => menuQuem(false));
  document.getElementById('btn-sair').addEventListener('click', () => sair(false));
  document.getElementById('btn-senha').addEventListener('click', () => { location.hash = '#/senha'; });

  /* ---------- WhatsApp: sempre na MESMA aba (ou no aplicativo do computador) ----------
     Todo link wa.me do painel é ajustado na hora do clique: no computador abre o WhatsApp Web numa aba com nome fixo
     ("whatsapp_painel"), então o 2º clique em diante cai na aba que já está aberta, em vez de abrir outra. Quem usa o
     aplicativo do WhatsApp no computador escolhe "WhatsApp: no aplicativo" no menu do nome (fica guardado neste computador).
     No celular continua o wa.me, que abre o aplicativo. O telefone é conferido (2 números juntos, 0 na frente, sem DDI). */
  const celular = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  /* 8.12.3 (pedido da usuária: "não quero apertar esses botões"): modo AUTOMÁTICO. No 1º envio o painel tenta o APLICATIVO do
     WhatsApp do computador (já aberto e logado); se o aplicativo abriu, guarda "app" e todos os próximos vão direto para ele.
     Se não abriu, pergunta uma vez só e passa a usar o WhatsApp Web, sempre na MESMA aba (whatsapp_painel), que fica logada.
     A escolha fica neste computador (localStorage whats_modo = auto|app|web e whats_aprendido = app|web). */
  const lerLS = (k, pad) => { try { return localStorage.getItem(k) || pad; } catch (e) { return pad; } };
  const gravarLS = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* sem memória */ } };
  // 8.58.4 ("num computador funciona, nos outros não abre a conversa"): o modo automático confundia o aviso do Chrome ("Abrir WhatsApp?")
  // com o aplicativo aberto e passava a mandar para um aplicativo que nem existe. Agora é SEMPRE o WhatsApp Web (aba fixa), salvo quem
  // escolher "aplicativo" de propósito. O que foi aprendido antes é esquecido.
  gravarLS('whats_aprendido', null); if (lerLS('whats_modo', '') === 'auto') gravarLS('whats_modo', null);
  const modoWhats = () => lerLS('whats_modo', 'web') === 'app' ? 'app' : 'web';
  const btnWhats = document.getElementById('btn-whats');
  const rotuloWhats = () => {
    if (!btnWhats) return;
    btnWhats.textContent = 'WhatsApp: ' + (modoWhats() === 'app' ? 'aplicativo' : 'WhatsApp Web');
  };
  const btnWhatsAbrir = document.getElementById('btn-whats-abrir');
  if (btnWhatsAbrir) btnWhatsAbrir.hidden = true; // a aba do WhatsApp Web abre sozinha no 1º envio
  if (btnWhats) {
    if (celular) btnWhats.hidden = true;
    rotuloWhats();
    btnWhats.addEventListener('click', () => {
      const caixa = h('dialog', { class: 'dialogo whats-modo' },
        h('h2', {}, 'Para onde vão as mensagens de WhatsApp'),
        h('p', { class: 'peq' }, 'Neste computador.'),
        ...[['web', 'WhatsApp Web (recomendado)', 'Abre numa aba do Chrome que o painel reaproveita em todos os envios.'],
          ['app', 'Aplicativo do WhatsApp instalado no computador', 'Só escolha se o aplicativo estiver instalado e logado neste computador.']].map(([v, t, d]) =>
          h('button', { type: 'button', class: 'whats-op' + (modoWhats() === v ? ' ativo' : ''), onclick: () => {
            gravarLS('whats_modo', v); rotuloWhats(); caixa.close(); avisar('Pronto: ' + t.replace(' (recomendado)', '') + '.');
          } }, h('strong', {}, t), h('span', {}, d))),
        h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn sec', onclick: () => caixa.close() }, 'Fechar')));
      caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
    });
  }
  const urlApp = (tel, enc) => 'whatsapp://send?phone=' + tel + (enc ? '&text=' + enc : '');
  const urlWeb = (tel, enc) => 'https://web.whatsapp.com/send?phone=' + tel + (enc ? '&text=' + enc : '');
  /** 1º envio no modo automático: tenta o aplicativo; se o Chrome perder o foco (o app abriu), aprende "app". Senão pergunta UMA vez. */
  function descobrirWhats(tel, enc) {
    let abriu = false;
    const viu = () => { if (abriu) return; abriu = true; gravarLS('whats_aprendido', 'app'); rotuloWhats(); if (caixa.open) caixa.close(); };
    const caixa = h('dialog', { class: 'dialogo whats-modo' },
      h('h2', {}, 'O WhatsApp abriu no aplicativo?'),
      h('p', { class: 'peq' }, 'Pergunto só desta vez: depois o painel manda sempre para o mesmo lugar, sem perguntar.'),
      h('div', { class: 'acoes' },
        h('button', { type: 'button', class: 'btn', onclick: () => { gravarLS('whats_aprendido', 'app'); rotuloWhats(); caixa.close(); avisar('Combinado: as mensagens vão sempre para o aplicativo do WhatsApp deste computador.'); } }, 'Sim, abriu no aplicativo'),
        h('button', { type: 'button', class: 'btn sec', onclick: () => {
          gravarLS('whats_aprendido', 'web'); rotuloWhats(); caixa.close();
          const w = window.open(urlWeb(tel, enc), 'whatsapp_painel');
          if (w) avisar('Combinado: as mensagens vão para o WhatsApp Web, sempre nesta mesma aba (ela fica logada).');
        } }, 'Não, usar o WhatsApp Web')));
    caixa.addEventListener('close', () => { caixa.remove(); removeEventListener('blur', viu); document.removeEventListener('visibilitychange', vis); });
    const vis = () => { if (document.hidden) viu(); };
    addEventListener('blur', viu); document.addEventListener('visibilitychange', vis);
    document.body.append(caixa); caixa.showModal();
    location.href = urlApp(tel, enc); // se o aplicativo existe, o Chrome entrega a mensagem para ele (na 1ª vez pede "Abrir WhatsApp?")
  }
  /** 8.52.5 (pedido da usuária: "cliente com dois números aparece indisponível"): TODOS os telefones do cadastro, já no formato do WhatsApp
   *  (55 + DDD + número): separa "… / …", "ou", "e", "-", vírgula; celular antigo sem o 9 ganha o 9; sem DDD = 48 (Tubarão); dois números
   *  colados = dois; "+351…" ou 12–13 dígitos de fora = número estrangeiro. Celulares primeiro. */
  function telefonesWhats(bruto) {
    const achados = [];
    const um = (t, intl) => {
      t = t.replace(/^0+/, ''); if (!t) return;
      if (/^55\d{10,11}$/.test(t)) t = t.slice(2);
      else if (t.length > 11) {
        if (intl || (t.length <= 13 && !/^[1-9][1-9]9/.test(t))) { achados.push({ t, cel: true }); return; }
        const n = t[2] === '9' ? 11 : 10; um(t.slice(0, n)); um(t.slice(n)); return;
      }
      if (t.length === 8 || t.length === 9) t = '48' + t;
      if (t.length === 10 && /[6-9]/.test(t[2])) t = t.slice(0, 2) + '9' + t.slice(2);
      if (t.length !== 10 && t.length !== 11) return;
      achados.push({ t: '55' + t, cel: t.length === 11 && t[2] === '9' });
    };
    String(bruto || '').split(/\s*(?:[\/;,|\n_]|\s-\s|\bou\b|\be\b|\btamb[eé]m\b)\s*/i)
      .forEach(p => { const d = p.replace(/\D/g, ''); if (d.length >= 8) um(d, /^\s*\+(?!55)/.test(p)); });
    const vistos = new Set();
    return achados.filter(x => !vistos.has(x.t) && vistos.add(x.t)).sort((a, b) => b.cel - a.cel).map(x => x.t).slice(0, 3);
  }
  /** 8.53: o endereço guardado termina com ", Bairro"; no formulário o bairro fica no campo dele (sem repetir). */
  function semBairroNoFim(end, bairro) {
    end = String(end || ''); bairro = String(bairro || '').trim();
    if (!bairro) return end;
    const i = end.toLowerCase().lastIndexOf(', ' + bairro.toLowerCase());
    return i >= 0 && i + bairro.length + 2 === end.length ? end.slice(0, i) : end;
  }
  /** Para os links: um número, ou vários separados por "_" (o clique pergunta qual usar). */
  function telefoneWhats(bruto) { return telefonesWhats(bruto).join('_'); }
  /** Cliente com mais de um número: pergunta qual (o último usado vem primeiro e fica lembrado neste computador). */
  function escolherNumeroWhats(lista, seguir) {
    const chave = 'whats_num_' + lista.slice().sort().join('_');
    const ult = lerLS(chave, ''); const ord = ult && lista.includes(ult) ? [ult, ...lista.filter(x => x !== ult)] : lista;
    const fmt = t => { const d = t.startsWith('55') ? t.slice(2) : '+' + t; return t.startsWith('55') ? '(' + d.slice(0, 2) + ') ' + d.slice(2, d.length - 4) + '-' + d.slice(-4) : d; };
    const caixa = h('dialog', { class: 'dialogo whats-modo' },
      h('h2', {}, 'Este cliente tem ' + lista.length + ' números'),
      h('p', { class: 'peq' }, 'Qual tem WhatsApp? Se o WhatsApp disser que o número é inválido, volte e escolha o outro.'),
      ...ord.map((t, i) => h('button', { type: 'button', class: 'whats-op' + (i === 0 && ult ? ' ativo' : ''), onclick: () => { gravarLS(chave, t); caixa.close(); seguir(t); } },
        h('strong', {}, fmt(t)), h('span', {}, i === 0 && ult ? 'usado da última vez' : (t.length === 13 || !t.startsWith('55') ? 'celular' : 'fixo')))),
      h('div', { class: 'acoes' }, h('button', { type: 'button', class: 'btn sec', onclick: () => caixa.close() }, 'Cancelar')));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  document.addEventListener('click', ev => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    const m = /^https:\/\/(?:wa\.me\/([\d_]*)|api\.whatsapp\.com\/send\/?|web\.whatsapp\.com\/send\/?)(?:\?(.*))?$/.exec(a.href);
    if (!m) return;
    const q = new URLSearchParams(m[2] || '');
    const lista = telefonesWhats(m[1] || q.get('phone') || '');
    const texto = q.get('text') || '';
    if (!lista.length) { ev.preventDefault(); avisar('Telefone incompleto ou inválido no cadastro: confira o número (com DDD) e tente de novo.', true); return; }
    if (lista.length > 1) { // 8.52.5: dois números no cadastro → a pessoa escolhe; depois o clique segue com o número escolhido
      ev.preventDefault();
      escolherNumeroWhats(lista, t => { const b = h('a', { href: 'https://wa.me/' + t + (texto ? '?text=' + encodeURIComponent(texto) : ''), target: a.target || '_blank', rel: a.rel || 'noopener' });
        b.hidden = true; document.body.append(b); b.click(); b.remove(); });
      return;
    }
    const tel = lista[0];
    const enc = encodeURIComponent(texto);
    if (celular) { a.href = 'https://wa.me/' + tel + (texto ? '?text=' + enc : ''); return; }
    const modo = modoWhats();
    // 8.37.2 (pedido da usuária: "os botões do WhatsApp Web não vão"): o WhatsApp Web não deixa outra página reaproveitar a aba dele
    // (cada clique abria uma aba nova com "Usar aqui"). Com o Assistente do WhatsApp (extensão 1.2.0) instalado, a conversa abre NA ABA
    // QUE JÁ ESTÁ ABERTA, com a mensagem escrita (a pessoa aperta Enviar).
    if (modo !== 'app' && document.documentElement.dataset.araujoWhats) {
      ev.preventDefault();
      window.postMessage({ araujo: 'whats', tel, texto }, location.origin);
      return;
    }
    if (modo === 'app') { a.href = urlApp(tel, enc); a.removeAttribute('target'); return; }
    // WhatsApp Web sempre na MESMA aba (nome fixo): o 1º clique abre a aba do painel; os próximos caem nela. Se o WhatsApp Web também estiver
    // aberto numa aba aberta à mão, o WhatsApp pede "Usar aqui" uma vez — depois disso use só a aba do painel.
    ev.preventDefault();
    const w = window.open(urlWeb(tel, enc), 'whatsapp_painel');
    if (!w) { location.href = urlWeb(tel, enc); return; }
    try { w.focus(); } catch (e) { /* ok */ }
    if (!sessionStorage.getItem('dica_whats_aba')) { try { sessionStorage.setItem('dica_whats_aba', '1'); } catch (e) { /* ok */ }
      setTimeout(() => avisar('O WhatsApp abre sempre na mesma aba. Se aparecer "Usar aqui", clique nele uma vez e feche a outra aba do WhatsApp que estava aberta.'), 800); }
  }, true);

  /* Menu lateral: [id, nome, grupo, permissão, ícone (traços SVG 24×24)] */
  const ICONES = {
    inicio: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h5v-6h3v6h5V10',
    clientes: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.3c1.8.8 3 2.7 3 5.7',
    processos: 'M7 3.5h7l4 4V20.5H7zM14 3.5V8h4M9.5 12h6M9.5 15.5h6',
    prazos: 'M12 21a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM12 8v5l3 2',
    tarefas: 'M4 5.5h4v4H4zM4 14.5h4v4H4zM11 7.5h9M11 16.5h9',
    agenda: 'M4.5 6h15v14h-15zM4.5 10h15M8.5 3.5v4M15.5 3.5v4',
    modelos: 'M6 3.5h12v17H6zM9 8h6M9 11.5h6M9 15h4',
    financeiro: 'M3.5 7h17v11h-17zM3.5 10.5h17M7 14.5h3',
    relatorios: 'M4.5 19.5h15M7 16V11M11.5 16V7M16 16v-6',
    marketing: 'M4 10v4h3l6 4V6L7 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11',
    audiencias: 'M12 3.5v3M7 8.5h10l-1.5 4h-7zM5 20.5h14M12 12.5v8M8.5 20.5l3.5-3 3.5 3',
    usuarios: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5'
  };
  const CANAIS_CONHECEU = ['Google Ads (anúncio)', 'Google (pesquisa ou mapa)', 'Site', 'Instagram / Facebook', 'Indicação', 'Já era cliente', 'Outro'];
  // 8.12 (pedido da usuária): Relacionamento (CRM e Marketing), Documentos (com calculadoras e padrões), Inteligência (IA) e Gestão
  Object.assign(ICONES, {
    crm: 'M3.5 5h17l-6.5 7.5V18l-4 2.5v-8z',
    conversas: 'M4 5.5h16v10H9l-5 4zM8 9.5h8M8 12.5h5',
    calculadoras: 'M6 3.5h12v17H6zM8.5 6.5h7v3h-7zM8.5 13h2M13.5 13h2M8.5 16.5h2M13.5 16.5h2',
    padroes: 'M12 3.5l7 3v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9v-5zM9 12l2 2 4-4',
    transcricao: 'M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM6 11.5a6 6 0 0 0 12 0M12 17.5v3M9 20.5h6',
    pecas: 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7-4.7-1.8 4.7-1.8zM18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1-2.1-.9 2.1-.9z',
    prompts: 'M4 5.5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5.5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z',
    recibos: 'M6 3.5h12v17l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5-2 1.5zM9 8h6M9 11.5h6M9 15h3',
    ia: 'M13.5 2.5 5 13.5h6.5L10.5 21.5 19 10.5h-6.5z'
  });
  // 8.24 (pedido da usuária, layout "C"): menu lateral CLARO com poucos itens; o resto virou sub-aba no topo (SUBABAS)
  // 8.36 (pedido da usuária: "menu menor, mais abas na esquerda, como o ADVBOX"; "troque o nome de prazos para intimações"):
  // [rota, nome, permissão, ícone, grupo]. Relatórios, Equipe e Gerenciar acessos continuam também no menu do nome.
  const ABAS = [
    ['inicio', 'Início', null, null, 'Escritório'],
    ['clientes', 'Clientes', null, null, 'Escritório'],
    ['processos', 'Processos', null, null, 'Escritório'],
    ['prazos', 'Intimações', null, 'prazos', 'Escritório'],
    ['tarefas', 'Tarefas', null, null, 'Escritório'],
    ['ia', 'IA Jurídica', null, 'ia', 'Escritório'],
    ['agenda', 'Agenda', null, null, 'Agenda'],
    ['audiencias', 'Audiências', null, null, 'Agenda'],
    ['financeiro', 'Cobranças', 'financeiro', 'cobranca', 'Gestão'],
    ['modelos', 'Documentos', null, null, 'Gestão'],
    ['crm', 'CRM', 'usuarios', 'conversas', 'Gestão'],
    ['relatorios', 'Relatórios', 'usuarios', null, 'Gestão']
  ];
  // sub-abas da barra do topo: [rota, nome, permissão]
  const SUBABAS = {
    modelos: [['modelos', 'Gerar documentos'], ['calculadoras', 'Calculadoras'], ['horas', 'Horas trabalhadas'], ['transcricao', 'Gravar e resumir conversa'], ['juridico', 'Jurisprudência e peças (IA)']],
    crm: [['crm', 'Funil', 'usuarios'], ['conversas', 'Chatbot do WhatsApp', 'usuarios'], ['marketing', 'Marketing', 'usuarios']],
    relatorios: [['relatorios', 'Resumo do mês', 'usuarios'], ['relatorios?ver=equipe', 'Equipe', 'usuarios']]
  };
  const SECAO_DA_TELA = { juridico: 'modelos', horas: 'modelos', compromisso: 'agenda', calculadoras: 'modelos', transcricao: 'modelos', conversas: 'crm', marketing: 'crm',
    processo: 'processos', cliente: 'clientes', organizar: 'clientes', honorario: 'financeiro', prazo: 'prazos' };
  ICONES.chat = 'M3.5 5h12v8.5h-7L3.5 17zM18 9.5h2.5V20L17.5 17.5H11v-2';
  ICONES.predio = 'M5 20.5V4.5h9v16M14 9.5h5v11M8 8h3M8 11.5h3M8 15h3M3.5 20.5h17';
  ICONES.trocar = 'M4 8h13l-3.5-3.5M20 16H7l3.5 3.5';
  ICONES.cobranca = 'M4 6.5h16v11H4zM4 10h16M8 14h4';
  ICONES.inss = 'M4 20.5h16M5.5 18V10M9.5 18V10M14.5 18V10M18.5 18V10M3.5 8.5 12 4l8.5 4.5z';
  ICONES.horas = 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4.5l2.5 1.5M10 2.5h4';
  ICONES.energia = 'M13 3 6 13.5h5.5L10.5 21 18 10h-5.5z';
  ICONES.pessoas = ICONES.clientes;
  const ABAS_FUTURE = [ // 8.4: menos abas e na ordem do mês (pedido do Luiz: "está confuso")
    ['future', 'Visão geral', 'Dia a dia', 'predio'],
    ['future/cobrancas', 'Cobranças', 'Dia a dia', 'cobranca'],
    ['future/energia', 'Energia', 'Dia a dia', 'energia'],
    ['future/lavanderia', 'Lavanderia e faxina', 'Dia a dia', 'tarefas'],
    ['future/caixa', 'Despesas', 'Dia a dia', 'financeiro'],
    ['future/unidades', 'Apartamentos e salas', 'Cadastro', 'inicio'],
    ['future/pessoas', 'Locatários', 'Cadastro', 'pessoas'],
    ['future/contratos', 'Contratos', 'Cadastro', 'modelos'],
    ['future/relatorio', 'Relatório do mês', 'Fechamento', 'relatorios'],
    ['future/config', 'Configurações', 'Fechamento', 'usuarios']
  ];
  const modoFuture = () => /^#\/future(\/|\?|$)/.test(location.hash || '');
  const icone = id => { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('class', 'ico');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', ICONES[id] || ''); svg.append(p); return svg; };

  function montarTopo() {
    const pode = sessao.usuario.pode;
    const itens = [];
    let grupo = '';
    const fut = !!pode.future && modoFuture();
    montarTopo.modo = fut;
    document.body.classList.toggle('modo-future', fut);
    const marca = document.querySelector('.lateral .marca span'); if (marca) marca.textContent = fut ? 'Edifício Future' : NOME_ESC();
    if (fut) ABAS_FUTURE.forEach(([id, nome, g, ic]) => {
      if (g !== grupo) { grupo = g; itens.push(h('span', { class: 'abas-grupo' }, g)); }
      itens.push(h('a', { href: '#/' + id, 'data-aba': id, onclick: () => abrirLateral(false) }, icone(ic), h('span', {}, nome)));
    });
    else ABAS.filter(a => !a[2] || pode[a[2]]).forEach(([id, nome, , ic, g]) => {
      if (g && g !== grupo) { grupo = g; itens.push(h('span', { class: 'abas-grupo' }, g)); }
      if (id === 'chat') { itens.push(h('a', { href: '#/chat', 'data-aba': id, onclick: ev => { ev.preventDefault(); abrirLateral(false); if (chatF) chatF.abrir(chatF.st.modo === 'fechado' ? 'pequeno' : chatF.st.modo); } }, icone(ic || id), h('span', {}, nome))); return; }
      itens.push(h('a', { href: '#/' + id, 'data-aba': id, onpointerenter: () => preBuscar(id), onfocus: () => preBuscar(id), onclick: () => abrirLateral(false) }, icone(ic || id), h('span', {}, nome)));
    });
    // botão de trocar de painel (só para quem tem acesso ao Edifício Future)
    if (pode.future) itens.push(h('a', { class: 'trocar-painel', href: fut ? '#/inicio' : '#/future', onclick: () => abrirLateral(false) },
      icone(fut ? 'trocar' : 'predio'), h('span', {}, fut ? 'Voltar ao escritório' : 'Painel Edifício Future')));
    abasEl.replaceChildren(...itens);
    const nome = sessao.usuario.nome || sessao.usuario.usuario;
    document.getElementById('quem-nome').textContent = nome;
    document.getElementById('quem-perfil').textContent = sessao.usuario.perfilNome;
    document.getElementById('quem-avatar').textContent = String(nome).split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
    const mUs = document.getElementById('menu-usuarios'); mUs.textContent = 'Gerenciar acessos'; mUs.hidden = true;
    const mRel = document.getElementById('menu-relatorios'); mRel.hidden = true;
    const mDist = document.getElementById('menu-distribuicao'); if (mDist) mDist.hidden = true;
    const mEq = document.getElementById('menu-equipe'); if (mEq) mEq.hidden = true;
    document.body.classList.remove('sem-sessao');
    abasEl.hidden = false;
    quemEl.hidden = false;
    iniciarNotificacoes();
    try { montarCronometro(); } catch (e) { /* o cronômetro é opcional */ }
    try { montarAssistente(); } catch (e) { /* o assistente é opcional */ }
    iniciarChat();
  }

  /* ---------- 8.36 Avisos discretos no canto da tela (administração e secretaria) ----------
     De 90 em 90 s (só com a aba visível) olha PIX recebidos e intimações novas; o que já foi visto fica guardado neste computador
     (só os ids). Na primeira vez marca tudo como visto, para não despejar avisos antigos. */
  let notifTimer = null;
  /* 8.55 (Etapa 3): cada pessoa escolhe os avisos que quer no canto da tela (Configurações › Minha conta). Fica guardado no
     servidor (Usuarios.avisos) e, enquanto não chega, neste computador. Padrão: tudo ligado. */
  const TIPOS_NOTIF = [['intimacao', '📨 Intimação nova'], ['prazo', '⏰ Prazo meu chegando (dias marcados no prazo)'], ['pix', '💰 PIX recebido (só administração)'],
    ['importante', '⚖ Andamento importante nos meus processos'], ['chat', '💬 Mensagem no chat da equipe']];
  function prefNotif(tipo) {
    const u = sessao && sessao.usuario; if (!u) return true;
    let off = u.avisos_off;
    if (off === undefined) { try { off = JSON.parse(localStorage.getItem('notif_off_' + u.usuario) || '[]'); } catch (e) { off = []; } }
    return !String(Array.isArray(off) ? off.join(',') : off || '').split(',').includes(tipo);
  }
  function iniciarNotificacoes() {
    clearInterval(notifTimer);
    const p = sessao && sessao.usuario && sessao.usuario.pode; if (!p) return;
    // 8.47 (pedido da usuária): aviso de PIX recebido SÓ para a administração; as outras notificações (intimação nova) para todos
    const admin = !!p.usuarios;
    const CH = 'notif_vistos_' + sessao.usuario.usuario;
    const lerVistos = () => { try { return JSON.parse(localStorage.getItem(CH) || 'null'); } catch (e) { return null; } };
    const rodar = async () => {
      if (document.hidden || !sessao) return;
      const antes = lerVistos(), primeira = !antes, vistos = new Set(antes || []), novos = [], alertas = [];
      try {
        if (admin && p.financeiro && prefNotif('pix')) {
          const r = await apiFresco('fin.pix', { dias: 2 });
          (r.lista || []).forEach(x => { if (vistos.has('pix:' + x.id)) return; vistos.add('pix:' + x.id);
            const v = x.valor === null || x.valor === undefined || x.valor === '' ? '' : 'R$ ' + formatarMoeda(x.valor);
            novos.push({ ico: '💰', tit: `PIX ${v ? 'de ' + v + ' ' : ''}recebido`, sub: [primeiroNome(x.pagador || ''), x.situacao === 'baixado' ? 'baixado ✓' : x.situacao === 'a conferir' ? 'conferir' : x.situacao].filter(Boolean).join(' · '), ir: '#/financeiro?ver=pix', cls: x.situacao === 'baixado' ? 'ok' : 'atencao' }); });
        }
        if (prefNotif('intimacao')) {
          const r = await apiFresco('intimacoes.listar', { limite: 15, abertas: true });
          ((r && r.lista) || []).forEach(x => { if (vistos.has('int:' + x.id)) return; vistos.add('int:' + x.id);
            novos.push({ ico: '📨', tit: 'Intimação nova', sub: [x.numero, x.cliente || x.cliente_nome].filter(Boolean).join(' · '), ir: '#/prazos', cls: '' }); });
        }
        // 8.55: andamento importante (sentença, acórdão, alvará…) nos processos da pessoa
        if (prefNotif('importante')) {
          const r = await apiFresco('andamentos.importantes', { dias: 3, minhas: 1 });
          ((r && r.lista) || []).filter(x => !x.visto_em).forEach(x => { const k = x.chave; if (vistos.has(k)) return; vistos.add(k);
            novos.push({ ico: '⚖', tit: x.rotulo + ' — ' + (x.cliente || x.numero), sub: String(x.texto || '').slice(0, 80), ir: '#/prazos?parte=importantes', cls: '' }); });
        }
        // 8.55: prazo meu com "avisar X dias antes" — um aviso por dia, desde X dias antes até a data final (também na 1ª vez)
        if (prefNotif('prazo')) {
          const hoje = hojeISO(), lst = await api('prazos.listar', {});
          (lst || []).forEach(z => {
            if (!z.alerta_dias || !z.fatal || z.responsavel !== sessao.usuario.usuario || !SITUACOES_ABERTAS.includes(z.situacao) || z.fatal < hoje) return;
            if (z.fatal > isoSoma(hoje, +z.alerta_dias)) return;
            const k = 'alerta:' + z.id + ':' + hoje; if (vistos.has(k)) return; vistos.add(k);
            const dif = Math.round((Date.parse(z.fatal) - Date.parse(hoje)) / 864e5);
            alertas.push({ ico: '⏰', tit: dif === 0 ? 'Prazo vence HOJE' : dif === 1 ? 'Prazo vence amanhã' : `Prazo vence em ${dif} dias (${dataBR(z.fatal).slice(0, 5)})`,
              sub: [z.cliente, String(z.descricao || '').slice(0, 60), z.etiqueta].filter(Boolean).join(' · '), ir: '#/prazo/' + z.id, cls: dif <= 1 ? 'urgente' : '' });
          });
        }
      } catch (e) { return; }
      try { localStorage.setItem(CH, JSON.stringify([...vistos].slice(-400))); } catch (e) { /* ok */ }
      alertas.slice(0, 3).forEach(mostrarNotif);
      if (primeira || !novos.length) return;
      if (novos.length > 3) { const pix = novos.filter(n => n.ico === '💰').length, int = novos.length - pix;
        mostrarNotif({ ico: '🔔', tit: [pix ? pix + ' PIX recebido(s)' : '', int ? int + ' aviso(s) novo(s)' : ''].filter(Boolean).join(' · '), sub: 'clique para ver', ir: pix ? '#/financeiro?ver=pix' : '#/prazos' }); }
      else novos.forEach(mostrarNotif);
    };
    setTimeout(rodar, 6000); notifTimer = setInterval(rodar, 90000);
  }
  function mostrarNotif(n) {
    let caixa = document.getElementById('notifs');
    if (!caixa) { caixa = h('div', { id: 'notifs', class: 'notifs', 'aria-live': 'polite' }); document.body.append(caixa); }
    const fechar = () => { el.classList.add('saindo'); setTimeout(() => el.remove(), 250); };
    const el = h('div', { class: 'notif ' + (n.cls || ''), role: 'status' },
      h('span', { class: 'notif-ico', 'aria-hidden': 'true' }, n.ico || '🔔'),
      h('button', { type: 'button', class: 'notif-txt', onclick: () => { location.hash = n.ir; fechar(); } }, h('b', {}, n.tit), n.sub ? h('span', {}, n.sub) : null),
      h('button', { type: 'button', class: 'notif-x', 'aria-label': 'Fechar', onclick: fechar }, '×'));
    caixa.append(el);
    while (caixa.children.length > 4) caixa.firstChild.remove();
    setTimeout(fechar, 12000);
  }

  /* ---------- 8.39.1 Chat da equipe FLUTUANTE (pedido da usuária: "um chat pequeno no canto direito de baixo, que dê para
     aumentar e diminuir, e quando alguém mandar mensagem aparecer") ----------
     Bolinha no canto (com o número de não lidas) → janela pequena (lista OU conversa) → grande (lista E conversa lado a lado).
     Chegou mensagem de outra pessoa: a janela abre sozinha, pequena, na conversa dela (sem tirar o cursor de onde a pessoa está).
     De 15 em 15 s pergunta ao banco se há novidade (painel_chat_ping, consulta pequena); só busca as mensagens quando há. */
  let chatTimer = null, chatF = null;
  const CHAT_ULT = () => 'chat_ult_' + ((sessao && sessao.usuario.usuario) || '');
  const lerLSc = (k, p) => { try { const v = localStorage.getItem(k); return v === null ? p : v; } catch (e) { return p; } };
  const gravarLSc = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ok */ } };
  function chatBadge(n) {
    [abasEl && abasEl.querySelector('a[data-aba="chat"]'), chatF && chatF.bolha].forEach(el => {
      if (!el) return;
      let b = el.querySelector('.chat-badge');
      if (!n) { if (b) b.remove(); return; }
      if (!b) { b = h('span', { class: 'chat-badge' }); el.append(b); }
      b.textContent = n > 99 ? '99+' : String(n);
    });
  }
  function montarChatFlutuante() {
    if (chatF) { chatF.raiz.remove(); chatF = null; }
    if (!sessao) return;
    const eu = sessao.usuario.usuario;
    const st = { modo: lerLSc('chat_modo', 'fechado'), sala: lerLSc('chat_sala', 'geral'), vista: lerLSc('chat_vista', 'lista'), dados: null, desenho: '' };
    if (!['fechado', 'pequeno', 'grande'].includes(st.modo)) st.modo = 'fechado';
    const bolha = h('button', { type: 'button', class: 'chatf-bolha', title: 'Chat da equipe', 'aria-label': 'Abrir o chat da equipe', onclick: () => { if (arrastou) return; modo('pequeno'); } },
      h('span', { 'aria-hidden': 'true' }, '💬'), h('span', { class: 'chatf-bolha-txt' }, 'Chat'));
    const voltar = h('button', { type: 'button', class: 'chatf-bt', title: 'Ver as conversas', 'aria-label': 'Voltar para as conversas', onclick: () => vista('lista') }, '‹');
    const tit = h('div', { class: 'chatf-tit' });
    const btTam = h('button', { type: 'button', class: 'chatf-bt', onclick: () => modo(st.modo === 'grande' ? 'pequeno' : 'grande') });
    const btMin = h('button', { type: 'button', class: 'chatf-bt', title: 'Minimizar', 'aria-label': 'Minimizar o chat', onclick: () => modo('fechado') }, '—');
    const listaEl = h('nav', { class: 'chat-salas', 'aria-label': 'Conversas' });
    const msgsEl = h('div', { class: 'chat-msgs', 'aria-live': 'polite' });
    const ta = h('textarea', { rows: 1, placeholder: 'Mensagem', 'aria-label': 'Mensagem', maxlength: 4000 });
    // 8.53 (pedido da usuária: "mandar áudio, mandar anexo, tipo o WhatsApp"): 📎 anexar · 🎤 gravar áudio (aparece com a caixa vazia) · ➤ enviar
    const enviarBt = h('button', { type: 'submit', class: 'chatf-enviar', 'aria-label': 'Enviar', title: 'Enviar (Enter)' }, '➤');
    const micBt = h('button', { type: 'button', class: 'chatf-enviar chatf-mic', 'aria-label': 'Gravar áudio', title: 'Gravar áudio' }, '🎤');
    const arqIn = h('input', { type: 'file', multiple: true, hidden: true, 'aria-label': 'Escolher arquivos' });
    const clipBt = h('button', { type: 'button', class: 'chatf-clip', 'aria-label': 'Anexar arquivo ou foto', title: 'Anexar foto, PDF ou documento (até 25 MB) — dá também para colar ou arrastar' }, '📎');
    const respEl = h('div', { class: 'chat-resp-barra', hidden: true });
    const gravEl = h('div', { class: 'chat-grav', hidden: true });
    const form = h('form', { class: 'chat-form' }, clipBt, arqIn, ta, micBt, enviarBt);
    const conversa = h('div', { class: 'chatf-conversa' }, msgsEl, respEl, gravEl, form);
    const janela = h('section', { class: 'chatf-janela', role: 'dialog', 'aria-label': 'Chat da equipe' },
      h('header', { class: 'chatf-topo', title: 'Arraste por aqui para mudar o chat de lugar' }, voltar, tit, btTam, btMin), h('div', { class: 'chatf-corpo' }, listaEl, conversa));
    const raiz = h('div', { class: 'chatf', id: 'chatf' }, janela, bolha);
    document.body.append(raiz);
    chatF = { raiz, bolha, st, carregar: () => carregar(), abrir: (m, sala) => { if (sala) { st.sala = sala; st.vista = 'conversa'; st.desenho = ''; } modo(m || 'pequeno'); } };

    // 8.39.4 (pedido da usuária: "deixe esse botão ajustável, pra poder mover"): ARRASTA a bolinha (ou a janela pelo topo escuro)
    // para qualquer lugar da tela; a posição fica neste computador (localStorage chat_pos = distância da direita e de baixo).
    // Duplo clique na bolinha volta para o canto direito de baixo. A janela aberta nunca sai da tela (posicionar).
    let pos = null, arr = null, arrastou = false;
    try { pos = JSON.parse(localStorage.getItem('chat_pos') || 'null'); } catch (e) { pos = null; }
    if (!pos || !isFinite(pos.r) || !isFinite(pos.b)) pos = null;
    function posicionar() {
      if (!pos) { raiz.style.removeProperty('right'); raiz.style.removeProperty('bottom'); return; }
      raiz.style.setProperty('right', pos.r + 'px'); raiz.style.setProperty('bottom', pos.b + 'px');
      const q = raiz.getBoundingClientRect();
      const r = Math.max(6, Math.min(pos.r, window.innerWidth - q.width - 6));
      const b = Math.max(6, Math.min(pos.b, window.innerHeight - q.height - 6));
      raiz.style.setProperty('right', r + 'px'); raiz.style.setProperty('bottom', b + 'px');
    }
    function comecar(ev) {
      if (ev.button !== 0) return;
      if (ev.currentTarget !== bolha && ev.target.closest('button')) return;
      const q = raiz.getBoundingClientRect();
      arr = { x: ev.clientX, y: ev.clientY, r: window.innerWidth - q.right, b: window.innerHeight - q.bottom, id: ev.pointerId };
      arrastou = false;
      try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch (e) { /* ok */ }
    }
    function mover(ev) {
      if (!arr || ev.pointerId !== arr.id) return;
      const dx = ev.clientX - arr.x, dy = ev.clientY - arr.y;
      if (!arrastou && Math.abs(dx) + Math.abs(dy) < 6) return;
      arrastou = true; raiz.classList.add('arrastando');
      pos = { r: Math.round(arr.r - dx), b: Math.round(arr.b - dy) }; posicionar();
      ev.preventDefault();
    }
    function soltar(ev) {
      if (!arr || ev.pointerId !== arr.id) return;
      arr = null; raiz.classList.remove('arrastando');
      if (!arrastou) return;
      pos = { r: parseInt(raiz.style.right, 10) || 18, b: parseInt(raiz.style.bottom, 10) || 18 };
      gravarLSc('chat_pos', JSON.stringify(pos));
      setTimeout(() => { arrastou = false; }, 0);
    }
    const topo = janela.querySelector('.chatf-topo');
    [bolha, topo].forEach(el => {
      el.addEventListener('pointerdown', comecar); el.addEventListener('pointermove', mover);
      el.addEventListener('pointerup', soltar); el.addEventListener('pointercancel', soltar);
    });
    bolha.addEventListener('dblclick', () => { pos = null; try { localStorage.removeItem('chat_pos'); } catch (e) { /* ok */ } posicionar(); modo('fechado'); });
    if (window.addEventListener) window.addEventListener('resize', () => { if (chatF && chatF.raiz === raiz) posicionar(); });

    function aplicar() {
      raiz.dataset.modo = st.modo; raiz.dataset.vista = st.modo === 'grande' && window.innerWidth > 760 ? 'ambas' : st.vista;
      btTam.textContent = st.modo === 'grande' ? '⤡' : '⤢';
      btTam.title = st.modo === 'grande' ? 'Diminuir' : 'Aumentar'; btTam.setAttribute('aria-label', btTam.title + ' o chat');
      gravarLSc('chat_modo', st.modo); gravarLSc('chat_sala', st.sala); gravarLSc('chat_vista', st.vista);
      desenharTitulo();
      posicionar();
    }
    function modo(m) { st.modo = m; aplicar(); if (m !== 'fechado') carregar(); }
    function vista(v) { st.vista = v; aplicar(); if (v === 'conversa') carregar(); }
    function desenharTitulo() {
      const atual = st.dados && (st.dados.salas || []).find(x => x.sala === st.sala);
      const naConversa = raiz.dataset.vista !== 'lista';
      tit.replaceChildren(h('b', {}, naConversa ? (atual ? atual.nome : 'Equipe toda') : 'Chat da equipe'),
        h('small', {}, naConversa ? (atual && atual.tipo === 'dm' ? 'só vocês dois veem' : 'todo mundo vê') : 'escolha uma conversa'));
    }
    const dia = iso => { const d = new Date(iso), hj = new Date(), ont = new Date(); ont.setDate(hj.getDate() - 1);
      return d.toDateString() === hj.toDateString() ? 'Hoje' : d.toDateString() === ont.toDateString() ? 'Ontem' : d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }); };
    const hora = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const comLinks = t => { const out = []; String(t).split(/(https?:\/\/[^\s]+)/g).forEach((p, i) => out.push(i % 2 ? h('a', { href: p, target: '_blank', rel: 'noopener' }, p) : p)); return out; };
    // 8.48: a resposta ATRASADA da conversa anterior não volta para ela; cada conversa já vista abre NA HORA (st.cache) e confere por trás.
    // 8.53 (pedido da usuária: "não deixe travar"): tudo DIRETO no banco (painel_chat_* no Supabase, ~0,1 s); sem o banco, o caminho antigo.
    // A lista de mensagens é atualizada por PEÇAS (só o que mudou): um áudio tocando não para quando chega mensagem nova.
    st.cache = {}; st.seq = 0; st.links = {}; st.resp = null; st.carregando = false; st.denovo = false;
    const PB = () => window.PAINEL_BANCO;
    const novoId = () => { const b = new Uint8Array(6); crypto.getRandomValues(b); return 'M' + Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); };
    const tamTxt = n => { n = +n || 0; return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; };
    const durTxt = seg => { seg = Math.max(0, Math.round(seg || 0)); return Math.floor(seg / 60) + ':' + String(seg % 60).padStart(2, '0'); };
    async function lerSala(sala) {
      let r = null;
      try { r = PB() && PB().chatRpc ? await PB().chatRpc('painel_chat_listar', { p_sala: sala }, 9000) : null; }
      catch (e) { throw e; }
      if (r && !r.semBanco) return r;
      return apiFresco('chat.listar', { sala });
    }
    async function rpcOu(nome, args, acao, dados) {
      const r = PB() && PB().chatRpc ? await PB().chatRpc(nome, args, 12000) : { semBanco: true };
      if (r && !r.semBanco) return r;
      if (!acao) throw new Error('Sem conexão com o banco agora: tente de novo em instantes.');
      return api(acao, dados);
    }
    async function carregar() {
      if (!sessao || st.modo === 'fechado') return;
      if (st.carregando) { st.denovo = true; return; } // 8.53: uma leitura por vez (com a internet lenta, os pedidos não se empilham)
      st.carregando = true;
      const salaPedida = st.sala, n = ++st.seq;
      const guardado = st.cache[salaPedida];
      if (guardado) desenhar(guardado);
      else if (raiz.dataset.vista !== 'lista' && st.salaDesenhada !== salaPedida) { limparMsgs(); msgsEl.append(h('p', { class: 'chat-vazio' }, 'Abrindo a conversa…')); }
      let r;
      try { r = await lerSala(salaPedida); }
      catch (e) { if (n === st.seq && !guardado) { limparMsgs(); msgsEl.append(h('p', { class: 'erro' }, e.message)); } return; }
      finally { st.carregando = false; if (st.denovo) { st.denovo = false; setTimeout(carregar, 50); } }
      st.cache[r.sala || salaPedida] = r;
      if (n !== st.seq || st.sala !== salaPedida) return;
      if (r.sala && r.sala !== salaPedida) st.sala = r.sala;
      desenhar(r);
    }
    const pecas = new Map(); // chave → elemento já desenhado (mensagens e separadores de dia)
    function limparMsgs() { pecas.clear(); msgsEl.replaceChildren(); st.salaDesenhada = ''; }
    /** link assinado (1 h) dos arquivos — pedidos juntos, guardados por 50 min */
    async function linksDe(paths) {
      const falta = paths.filter(p => p && !(st.links[p] && st.links[p].ate > Date.now()));
      if (falta.length && PB() && PB().chatArquivo) {
        try { const j = await PB().chatArquivo({ acao: 'baixar', paths: falta }); Object.entries(j.links || {}).forEach(([k, v]) => { st.links[k] = { url: v, ate: Date.now() + 50 * 60000 }; }); }
        catch (e) { /* tenta na próxima */ }
      }
      const o = {}; paths.forEach(p => { if (st.links[p]) o[p] = st.links[p].url; }); return o;
    }
    function playerAudio(m) {
      const au = new Audio(); au.preload = 'none';
      const bt = h('button', { type: 'button', class: 'chat-play', 'aria-label': 'Ouvir o áudio' }, '▶');
      const barra = h('input', { type: 'range', min: 0, max: 1000, value: 0, class: 'chat-barra', 'aria-label': 'Posição do áudio' });
      const tempo = h('span', { class: 'chat-au-t' }, m.duracao || '0:00');
      const vel = h('button', { type: 'button', class: 'chat-vel', title: 'Velocidade' }, '1x');
      let carregou = false;
      async function preparar() {
        if (carregou) return true;
        const l = await linksDe([m.arquivo]); if (!l[m.arquivo]) { avisar('Não consegui abrir o áudio agora. Tente de novo.', true); return false; }
        au.src = l[m.arquivo]; carregou = true; return true;
      }
      bt.addEventListener('click', async () => {
        if (!au.paused) { au.pause(); return; }
        document.querySelectorAll('.chat-msg audio, .chatf audio').forEach(x => x !== au && x.pause && x.pause());
        bt.textContent = '…'; if (!(await preparar())) { bt.textContent = '▶'; return; }
        try { await au.play(); } catch (e) { bt.textContent = '▶'; avisar('Não consegui tocar o áudio: ' + e.message, true); }
      });
      au.addEventListener('play', () => { bt.textContent = '❚❚'; });
      au.addEventListener('pause', () => { bt.textContent = '▶'; });
      au.addEventListener('ended', () => { bt.textContent = '▶'; barra.value = 0; tempo.textContent = m.duracao || durTxt(au.duration); });
      au.addEventListener('timeupdate', () => { if (au.duration && isFinite(au.duration)) { barra.value = Math.round(au.currentTime * 1000 / au.duration); tempo.textContent = durTxt(au.currentTime); } });
      barra.addEventListener('input', async () => { if (!(await preparar())) return; if (au.duration && isFinite(au.duration)) au.currentTime = au.duration * barra.value / 1000; });
      vel.addEventListener('click', () => { const v = au.playbackRate === 1 ? 1.5 : au.playbackRate === 1.5 ? 2 : 1; au.playbackRate = v; vel.textContent = String(v).replace('.', ',') + 'x'; });
      const el = h('div', { class: 'chat-audio' }, bt, barra, tempo, vel); el.append(au); au.hidden = true;
      return el;
    }
    function conteudo(m) {
      const partes = [];
      if (m.tipo === 'audio') partes.push(playerAudio(m));
      else if (m.tipo === 'imagem') {
        const img = h('img', { class: 'chat-img', alt: m.arquivo_nome || 'Foto', loading: 'lazy' });
        const caixa = h('button', { type: 'button', class: 'chat-img-bt', title: 'Abrir a foto' }, img);
        caixa.addEventListener('click', async () => { const l = await linksDe([m.arquivo]); if (l[m.arquivo]) window.open(l[m.arquivo], '_blank', 'noopener'); });
        linksDe([m.arquivo]).then(l => { if (l[m.arquivo]) img.src = l[m.arquivo]; else caixa.replaceChildren(h('span', { class: 'peq' }, '📷 foto (toque para abrir)')); });
        partes.push(caixa);
      } else if (m.tipo === 'arquivo') {
        const ext = (String(m.arquivo_nome).split('.').pop() || '').toUpperCase().slice(0, 4);
        const card = h('button', { type: 'button', class: 'chat-arq', title: 'Abrir / baixar' },
          h('span', { class: 'chat-arq-ic' }, ext === 'PDF' ? 'PDF' : ext || 'ARQ'),
          h('span', { class: 'chat-arq-txt' }, h('b', {}, m.arquivo_nome || 'Arquivo'), h('small', {}, (m.arquivo_tam ? tamTxt(m.arquivo_tam) + ' · ' : '') + 'abrir')));
        card.addEventListener('click', async () => { const l = await linksDe([m.arquivo]); if (l[m.arquivo]) window.open(l[m.arquivo], '_blank', 'noopener'); else avisar('Não consegui abrir o arquivo agora. Tente de novo.', true); });
        partes.push(card);
      }
      if (m.texto) partes.push(h('span', { class: 'chat-txt' }, ...comLinks(m.texto)));
      return partes;
    }
    function ticks(m, r) {
      if (!m.meu || !r.vistos) return null;
      const outros = (r.vistos || []).filter(v => v.em >= m.em);
      const atual = (r.salas || []).find(x => x.sala === st.sala) || {};
      const todos = atual.tipo === 'dm' ? outros.length >= 1 : outros.length && outros.length >= (r.salas || []).filter(x => x.tipo === 'dm').length;
      return h('span', { class: 'chat-tick' + (todos ? ' lido' : ''), title: outros.length ? 'Visto por: ' + outros.map(v => primeiroNome(v.nome)).join(', ') : 'Enviada' }, outros.length ? '✓✓' : '✓');
    }
    function responder(m) {
      st.resp = { id: m.id, nome: m.meu ? 'você' : primeiroNome(m.nome), texto: m.tipo === 'audio' ? '🎤 Áudio' : m.tipo === 'imagem' ? '📷 Foto' + (m.texto ? ' — ' + m.texto : '') : m.tipo === 'arquivo' ? '📎 ' + m.arquivo_nome : m.texto };
      respEl.replaceChildren(h('div', { class: 'chat-cit' }, h('b', {}, 'Respondendo a ' + st.resp.nome), h('span', {}, String(st.resp.texto).slice(0, 120))),
        h('button', { type: 'button', class: 'chatf-bt', 'aria-label': 'Cancelar a resposta', onclick: () => { st.resp = null; respEl.hidden = true; } }, '✕'));
      respEl.hidden = false; ta.focus();
    }
    function elMsg(m, r, comNome) {
      const atual = (r.salas || []).find(x => x.sala === st.sala) || {};
      const acoes = h('span', { class: 'chat-acoes' },
        h('button', { type: 'button', title: 'Responder', 'aria-label': 'Responder', onclick: () => responder(m) }, '↩'),
        m.texto ? h('button', { type: 'button', title: 'Copiar o texto', 'aria-label': 'Copiar', onclick: () => copiar(m.texto, 'Texto copiado.') }, '⧉') : null,
        m.meu ? h('button', { type: 'button', title: 'Apagar para todos', 'aria-label': 'Apagar', onclick: async () => {
          if (!confirm('Apagar esta mensagem para todos?')) return;
          try { await rpcOu('painel_chat_apagar', { p_id: m.id }, 'chat.apagar', { id: m.id }); delete st.cache[st.sala]; carregar(); } catch (e) { avisar(e.message, true); } } }, '🗑') : null);
      const cit = m.resp ? h('button', { type: 'button', class: 'chat-cit', title: 'Ir para a mensagem', onclick: () => { const alvo = pecas.get('m:' + m.resp.id); if (alvo) { alvo.scrollIntoView({ block: 'center' }); alvo.classList.add('piscou'); setTimeout(() => alvo.classList.remove('piscou'), 1200); } } },
        h('b', {}, m.resp.nome ? primeiroNome(m.resp.nome) : ''), h('span', {}, String(m.resp.texto || '').slice(0, 120))) : null;
      const pe = h('span', { class: 'chat-hora' }, hora(m.em), ticks(m, r));
      const el = h('div', { class: 'chat-msg' + (m.meu ? ' meu' : '') + (m.tipo ? ' com-' + m.tipo : '') },
        !m.meu && atual.tipo === 'geral' && comNome ? h('b', { class: 'chat-de' }, primeiroNome(m.nome)) : null, cit, ...conteudo(m), pe, acoes);
      el._pe = pe; el._m = m;
      return el;
    }
    function desenhar(r) {
      st.dados = r;
      const verConversa = raiz.dataset.vista !== 'lista';
      chatBadge((r.salas || []).reduce((a, x) => a + (verConversa && x.sala === st.sala ? 0 : x.naoLidas || 0), 0));
      listaEl.replaceChildren(...(r.salas || []).map(x => h('button', { type: 'button', class: 'chat-sala' + (x.sala === st.sala && st.modo === 'grande' ? ' atual' : '') + (x.naoLidas && !(verConversa && x.sala === st.sala) ? ' nova' : ''),
        onclick: () => { if (st.sala === x.sala && raiz.dataset.vista !== 'lista') return; st.sala = x.sala; st.resp = null; respEl.hidden = true; vista('conversa'); setTimeout(() => ta.focus(), 30); } },
        h('span', { class: 'chat-av' + (x.tipo === 'geral' ? ' geral' : '') }, x.tipo === 'geral' ? '👥' : String(x.nome).split(' ').filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase()),
        h('span', { class: 'chat-sala-txt' }, h('b', {}, x.nome), h('small', {}, x.ultima ? (x.ultima.de === eu ? 'Você: ' : x.tipo === 'geral' ? primeiroNome(x.ultima.nome) + ': ' : '') + x.ultima.texto : x.tipo === 'geral' ? 'recados para todos' : 'sem mensagens')),
        x.naoLidas && !(verConversa && x.sala === st.sala) ? h('span', { class: 'chat-n' }, String(x.naoLidas)) : null)));
      desenharTitulo();
      const atual = (r.salas || []).find(x => x.sala === st.sala) || {};
      if (st.salaDesenhada !== st.sala) limparMsgs();
      const novaSala = !st.salaDesenhada; st.salaDesenhada = st.sala;
      const perto = msgsEl.scrollHeight - msgsEl.scrollTop - msgsEl.clientHeight < 80;
      // peças desejadas, na ordem
      const quero = []; let ultDia = '', ultDe = '';
      (r.mensagens || []).forEach(m => {
        const dd = dia(m.em); if (dd !== ultDia) { quero.push(['d:' + dd, () => h('div', { class: 'chat-dia' }, dd)]); ultDia = dd; ultDe = ''; }
        const comNome = m.de !== ultDe; ultDe = m.de;
        const assin = [m.id, m.texto.length, m.tipo, m.arquivo, comNome ? 1 : 0, atual.tipo].join('|');
        quero.push(['m:' + m.id, () => elMsg(m, r, comNome), assin, m]);
      });
      if (!quero.length) { limparMsgs(); st.salaDesenhada = st.sala; msgsEl.append(h('p', { class: 'chat-vazio' }, atual.tipo === 'geral' ? 'Nenhuma mensagem ainda. Escreva um recado, mande um áudio 🎤 ou um arquivo 📎 para a equipe toda.' : 'Nenhuma mensagem ainda com ' + (atual.nome || 'esta pessoa') + '.')); return; }
      msgsEl.querySelectorAll(':scope > .chat-vazio, :scope > .erro').forEach(x => x.remove());
      const manter = new Set(quero.map(q => q[0]));
      [...pecas.keys()].forEach(k => { if (!manter.has(k)) { const el = pecas.get(k); if (el && el.parentNode) el.remove(); pecas.delete(k); } });
      let ref = msgsEl.firstChild;
      while (ref && ref.classList && ref.classList.contains('enviando')) ref = ref.nextSibling;
      quero.forEach(([k, criar, assin, m]) => {
        let el = pecas.get(k);
        if (el && assin && el._assin !== assin) { const novo = criar(); novo._assin = assin; el.replaceWith(novo); el = novo; pecas.set(k, el); }
        if (!el) { el = criar(); if (assin) el._assin = assin; pecas.set(k, el); }
        else if (m && el._pe) { const t = ticks(m, r); const velho = el._pe.querySelector('.chat-tick'); if (velho && t) velho.replaceWith(t); }
        if (el !== ref) msgsEl.insertBefore(el, ref || null); else ref = ref.nextSibling;
        if (el === ref) ref = ref.nextSibling;
        ref = el.nextSibling;
      });
      msgsEl.querySelectorAll(':scope > .enviando').forEach(x => msgsEl.append(x)); // as que estão subindo ficam no fim
      if (perto || novaSala) msgsEl.scrollTop = msgsEl.scrollHeight;
      const ult = (r.mensagens || []).slice(-1)[0];
      if (ult && atual.naoLidas && verConversa && !document.hidden && st.lidoEm !== st.sala + ult.em) {
        st.lidoEm = st.sala + ult.em;
        rpcOu('painel_chat_lido', { p_sala: st.sala, p_em: ult.em }, 'chat.lido', { sala: st.sala, em: ult.em }).catch(() => { st.lidoEm = ''; });
      }
    }
    function provisoria(conteudoEls, rotulo) {
      const status = h('span', { class: 'chat-hora' }, rotulo || 'enviando…');
      const el = h('div', { class: 'chat-msg meu enviando' }, ...conteudoEls, status);
      msgsEl.querySelector('.chat-vazio')?.remove(); msgsEl.append(el); msgsEl.scrollTop = msgsEl.scrollHeight;
      el._status = status; return el;
    }
    let enviando = false; // 8.42: Enter duas vezes / clique duplo não manda duas vezes
    async function enviar() {
      const texto = ta.value.trim(); if (!texto || enviando) return;
      if (texto.length > 4000) { avisar('Mensagem grande demais (até 4.000 letras).', true); return; }
      enviando = true; enviarBt.disabled = true;
      const id = novoId(), resp = st.resp, sala = st.sala;
      const prov = provisoria([resp ? h('span', { class: 'chat-cit' }, h('b', {}, resp.nome), h('span', {}, String(resp.texto).slice(0, 80))) : null, h('span', { class: 'chat-txt' }, ...comLinks(texto))]);
      ta.value = ''; ta.style.height = ''; st.resp = null; respEl.hidden = true; trocarBotoes();
      try {
        await rpcOu('painel_chat_enviar', { p_sala: sala, p_texto: texto, p_id: id, p_tipo: '', p_arquivo: null, p_resposta: resp ? resp.id : '' }, 'chat.enviar', { sala, texto, id, resposta: resp ? resp.id : '' });
        prov.remove(); delete st.cache[sala]; await carregar();
      } catch (e) { prov.remove(); if (!ta.value.trim()) ta.value = texto; trocarBotoes(); avisar('A mensagem NÃO foi enviada: ' + e.message + ' — o texto voltou para a caixa.', true); }
      finally { enviando = false; enviarBt.disabled = false; ta.focus(); }
    }
    /** foto, documento ou áudio: 1) link de envio  2) sobe direto ao Storage (com %)  3) grava a mensagem */
    async function enviarArquivo(blob, nome, opc) {
      opc = opc || {};
      if (!PB() || !PB().chatArquivo) { avisar('Para mandar arquivos o painel precisa da conexão com o banco. Recarregue a página (F5).', true); return; }
      if (blob.size > 25 * 1048576) { avisar('"' + nome + '" passa de 25 MB. Mande um arquivo menor (ou o link do Drive).', true); return; }
      if (!blob.size) { avisar('"' + nome + '" está vazio.', true); return; }
      const tipo = opc.tipo || (/^image\//.test(blob.type) ? 'imagem' : /^audio\//.test(blob.type) ? 'audio' : 'arquivo');
      const sala = st.sala, resp = st.resp, legenda = opc.legenda || '';
      st.resp = null; respEl.hidden = true;
      const prov = provisoria([h('span', { class: 'chat-txt' }, (tipo === 'audio' ? '🎤 Áudio ' + (opc.duracao || '') : (tipo === 'imagem' ? '📷 ' : '📎 ') + nome) + (legenda ? ' — ' + legenda : ''))], 'preparando…');
      try {
        const j = await PB().chatArquivo({ acao: 'enviar', sala });
        prov._status.textContent = 'enviando 0%';
        await PB().chatSubir(j.url, blob, pct => { prov._status.textContent = 'enviando ' + pct + '%'; });
        prov._status.textContent = 'quase…';
        await rpcOu('painel_chat_enviar', { p_sala: sala, p_texto: legenda, p_id: novoId(), p_tipo: tipo,
          p_arquivo: { path: j.path, nome: String(nome).slice(0, 160), tam: String(blob.size), mime: blob.type || '', duracao: opc.duracao || '' }, p_resposta: resp ? resp.id : '' });
        prov.remove(); delete st.cache[sala]; await carregar();
      } catch (e) {
        prov._status.textContent = 'não enviado'; prov.classList.add('falhou');
        prov.append(h('button', { type: 'button', class: 'btn mini sec', onclick: () => { prov.remove(); enviarArquivo(blob, nome, opc); } }, 'Tentar de novo'),
          h('button', { type: 'button', class: 'btn mini sec', onclick: () => prov.remove() }, 'Descartar'));
        avisar('"' + nome + '" NÃO foi enviado: ' + e.message, true);
      }
    }
    function enviarArquivos(lista) {
      const arr = Array.from(lista || []).slice(0, 10); if (!arr.length) return;
      const legenda = ta.value.trim(); if (legenda) { ta.value = ''; ta.style.height = ''; trocarBotoes(); }
      arr.forEach((f, i) => enviarArquivo(f, f.name || ('foto-' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.png'), { legenda: i === 0 ? legenda : '' }));
    }
    clipBt.addEventListener('click', () => arqIn.click());
    arqIn.addEventListener('change', () => { enviarArquivos(arqIn.files); arqIn.value = ''; });
    ta.addEventListener('paste', ev => { const fs = Array.from((ev.clipboardData && ev.clipboardData.files) || []); if (fs.length) { ev.preventDefault(); enviarArquivos(fs); } });
    conversa.addEventListener('dragover', ev => { if (ev.dataTransfer && Array.from(ev.dataTransfer.types || []).includes('Files')) { ev.preventDefault(); conversa.classList.add('soltar'); } });
    conversa.addEventListener('dragleave', ev => { if (!conversa.contains(ev.relatedTarget)) conversa.classList.remove('soltar'); });
    conversa.addEventListener('drop', ev => { conversa.classList.remove('soltar'); if (ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files.length) { ev.preventDefault(); enviarArquivos(ev.dataTransfer.files); } });
    // ---- gravar áudio (até 5 min; o som fica só no Storage do escritório) ----
    let grav = null;
    function trocarBotoes() { const vazio = !ta.value.trim(); micBt.hidden = !vazio; enviarBt.hidden = vazio; }
    async function gravar() {
      if (grav) return;
      if (!navigator.mediaDevices || !window.MediaRecorder) { avisar('Este navegador não grava áudio. Use o Chrome atualizado.', true); return; }
      let stream;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
      catch (e) { avisar('O microfone não foi liberado. Clique no cadeado ao lado do endereço do site e permita o microfone.', true); return; }
      const tipos = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
      const mime = tipos.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
      let mr; try { mr = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 32000 } : undefined); } catch (e) { mr = new MediaRecorder(stream); }
      const pedacos = [], ini = Date.now();
      grav = { mr, stream, ini, cancelado: false };
      mr.addEventListener('dataavailable', ev => { if (ev.data && ev.data.size) pedacos.push(ev.data); });
      mr.addEventListener('stop', () => {
        stream.getTracks().forEach(t => t.stop());
        const g = grav; grav = null; clearInterval(g.relogio); gravEl.hidden = true; form.hidden = false; ta.focus();
        if (g.cancelado) return;
        const seg = (Date.now() - g.ini) / 1000;
        if (seg < 1) { avisar('Áudio curto demais: segure um pouco mais.', true); return; }
        const tipo = (mr.mimeType || mime || 'audio/webm').split(';')[0];
        const blob = new Blob(pedacos, { type: tipo });
        const ext = /mp4/.test(tipo) ? 'm4a' : /ogg/.test(tipo) ? 'ogg' : 'webm';
        enviarArquivo(blob, 'audio-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.' + ext, { tipo: 'audio', duracao: durTxt(seg) });
      });
      mr.start(1000);
      const tempo = h('span', { class: 'chat-grav-t' }, '0:00');
      gravEl.replaceChildren(
        h('button', { type: 'button', class: 'chatf-bt chat-grav-x', title: 'Cancelar o áudio', 'aria-label': 'Cancelar o áudio', onclick: () => { if (grav) { grav.cancelado = true; grav.mr.stop(); } } }, '🗑'),
        h('span', { class: 'chat-grav-bola', 'aria-hidden': 'true' }), tempo, h('span', { class: 'chat-grav-txt' }, 'gravando…'),
        h('button', { type: 'button', class: 'chatf-enviar', title: 'Enviar o áudio', 'aria-label': 'Enviar o áudio', onclick: () => { if (grav) grav.mr.stop(); } }, '➤'));
      gravEl.hidden = false; form.hidden = true;
      grav.relogio = setInterval(() => { const seg = (Date.now() - ini) / 1000; tempo.textContent = durTxt(seg); if (seg >= 300 && grav) grav.mr.stop(); }, 250);
    }
    micBt.addEventListener('click', gravar);
    form.addEventListener('submit', ev => { ev.preventDefault(); enviar(); });
    ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); enviar(); } if (ev.key === 'Escape') { if (st.resp) { st.resp = null; respEl.hidden = true; } else modo('fechado'); } });
    ta.addEventListener('input', () => { ta.style.height = ''; ta.style.height = Math.min(ta.scrollHeight, 110) + 'px'; trocarBotoes(); });
    trocarBotoes();
    aplicar();
    if (st.modo !== 'fechado') carregar();
  }
  function iniciarChat() {
    clearInterval(chatTimer);
    montarChatFlutuante();
    if (!sessao) return;
    const vigiar = async () => {
      if (document.hidden || !sessao || !chatF) return;
      let r = null;
      try { r = BANCO && BANCO.chatPing ? await BANCO.chatPing() : null; } catch (e) { r = null; }
      // 8.39.5: sem o banco NÃO pergunta mais ao Google (era um pedido por pessoa a cada minuto e sobrecarregava o servidor);
      // tenta de novo daqui a 15 s. A janela aberta carrega as mensagens quando alguém abre a conversa.
      if (!r) {
        vigiar.falhas = (vigiar.falhas || 0) + 1;
        if (vigiar.falhas >= 3) chatF.raiz.classList.add('sem-conexao');
        // 8.42: o banco não responde há 3 tentativas → uma consulta leve a cada 2 min (não a cada minuto, que sobrecarregava)
        if (vigiar.falhas >= 3 && vigiar.falhas % 8 === 0 && chatF.st.modo !== 'fechado') chatF.carregar();
        return;
      }
      vigiar.falhas = 0; chatF.raiz.classList.remove('sem-conexao');
      const st = chatF.st;
      if (st.modo === 'fechado') chatBadge(r.naoLidas || 0);
      const u = r.ultima; if (!u) return;
      const visto = lerLSc(CHAT_ULT(), '');
      if (u.em <= visto) return;
      gravarLSc(CHAT_ULT(), u.em);
      if (!visto) return; // 1ª vez neste computador: só anota
      if (u.de === 'robô' && st.modo === 'fechado') { chatF.bolha.classList.add('pisca'); setTimeout(() => chatF && chatF.bolha.classList.remove('pisca'), 4000); return; } // 8.42: aviso do robô não abre a janela
      if (u.de !== sessao.usuario.usuario && st.modo === 'fechado' && !prefNotif('chat')) { chatF.bolha.classList.add('pisca'); setTimeout(() => chatF && chatF.bolha.classList.remove('pisca'), 4000); return; } // 8.55: quem desligou o aviso do chat só vê a bolinha piscar
      if (u.de !== sessao.usuario.usuario && st.modo === 'fechado') { chatF.abrir('pequeno', u.sala); chatF.bolha.classList.add('pisca'); setTimeout(() => chatF && chatF.bolha.classList.remove('pisca'), 4000); return; }
      chatF.carregar();
    };
    // 8.47: com a janela aberta pergunta de 5 em 5 s (a consulta é pequena); fechada, de 15 em 15 s
    let tique = 0;
    setTimeout(vigiar, 2500); chatTimer = setInterval(() => { tique++; if ((chatF && chatF.st.modo !== 'fechado') || tique % 3 === 0) vigiar(); }, 5000);
  }
  async function telaChat(params) { // #/chat (menu e links antigos): abre a janela grande e volta para a tela de antes
    if (chatF) chatF.abrir('grande', params.get('sala') || '');
    const antes = rota.anterior && !/^#\/chat/.test(rota.anterior) ? rota.anterior : '#/inicio';
    location.replace(antes);
  }

  // 8.36.1: atalhos de teclado (g/n/?) retirados a pedido da usuária; fica só o Ctrl+K da busca

  // celular: o menu lateral abre por cima da tela
  const lateralEl = document.getElementById('lateral'), fundoEl = document.getElementById('lateral-fundo'), menuCel = document.getElementById('menu-cel');
  function abrirLateral(abrir) {
    document.body.classList.toggle('lateral-aberta', !!abrir);
    fundoEl.hidden = !abrir;
    menuCel.setAttribute('aria-expanded', String(!!abrir));
  }
  menuCel.addEventListener('click', () => abrirLateral(!document.body.classList.contains('lateral-aberta')));
  fundoEl.addEventListener('click', () => abrirLateral(false));
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') abrirLateral(false); });
  if (!lateralEl) console.warn('menu lateral ausente');

  function marcarAba(id) {
    if (modoFuture()) { const c = (location.hash.slice(2).split('?')[0]).replace(/^future\/unidade\/.*/, 'future/unidades'); abasEl.querySelectorAll('a').forEach(a => a.toggleAttribute('aria-current', a.dataset.aba === c)); desenharSubabas(''); return; }
    const tela = id;
    document.body.dataset.tela = tela; // 8.37: telas com busca própria escondem a barra do topo
    id = SECAO_DA_TELA[id] || id;
    abasEl.querySelectorAll('a').forEach(a => a.toggleAttribute('aria-current', a.dataset.aba === id));
    desenharSubabas(id, tela);
  }
  /** 8.24: barra do topo — busca única + sub-abas da seção (Agenda › Audiências, Documentos › Calculadoras, Atendimento › Chatbot…). */
  function desenharSubabas(secao, tela) {
    const nav = document.getElementById('subabas'); if (!nav) return;
    const pode = (sessao && sessao.usuario.pode) || {};
    const lista = (SUBABAS[secao] || []).filter(x => !x[2] || pode[x[2]]);
    const hashAgora = location.hash.slice(2);
    const atual = lista.find(x => x[0] === hashAgora) || lista.find(x => x[0] === tela && !/\?/.test(x[0]) && !/[?&]ver=equipe/.test(hashAgora)) || lista.find(x => x[0].split('?')[0] === tela);
    nav.replaceChildren(...(lista.length > 1 ? lista.map(x => h('a', { href: '#/' + x[0], 'aria-current': x === atual ? 'page' : null }, x[1])) : []));
    nav.hidden = lista.length < 2;
  }
  (function montarBuscaTopo() {
    const form = document.getElementById('busca-topo'); if (!form) return;
    form.addEventListener('submit', ev => { ev.preventDefault(); const v = form.q.value.trim(); if (!v) return;
      // 8.58.3: em Processos a busca do topo filtra a aba aberta (Petição inicial, Ajuizados ou INSS)
      if (/^#\/processos(\?|$)/.test(location.hash)) { const u = new URLSearchParams(location.hash.split('?')[1] || ''); u.set('q', v); u.delete('pg'); u.delete('visao'); location.hash = '#/processos?' + u; }
      else location.hash = '#/clientes?busca=' + encodeURIComponent(v);
      form.q.blur(); });
    document.addEventListener('keydown', ev => { if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); form.q.focus(); form.q.select(); } });
  })();

  /* ---------- login ---------- */

  async function telaLogin() {
    if (!API) {
      mostrar(h('div', { class: 'entrar' }, h('h1', {}, 'Painel interno'),
        h('p', {}, 'O painel ainda não foi ligado ao Google. Siga o passo a passo em painel-backend/INSTALAR.md e cole o endereço em painel/config.js.')));
      return;
    }
    let lembrado = '';
    try { lembrado = localStorage.getItem('painel_usuario') || ''; } catch (e) { /* navegação privada */ }
    const form = h('form', { class: 'entrar', novalidate: true },
      h('h1', {}, 'Entrar'),
      h('p', {}, 'Acesso restrito à equipe da ' + NOME_ESC() + '.'),
      h('div', { class: 'campo' }, h('label', { for: 'l-u' }, 'Usuário'), h('input', { id: 'l-u', name: 'usuario', autocomplete: 'username', required: true, autocapitalize: 'none' })),
      h('div', { class: 'campo' }, h('label', { for: 'l-s' }, 'Senha'), h('input', { id: 'l-s', name: 'senha', type: 'password', autocomplete: 'current-password', required: true })),
      h('label', { class: 'marcar lembrar' }, h('input', { type: 'checkbox', name: 'lembrar', checked: true }), 'Lembrar meu usuário neste computador'),
      h('button', { type: 'submit', class: 'btn' }, 'Entrar'),
      h('p', { class: 'peq dica-senha' }, 'Para não digitar a senha toda vez, aceite quando o navegador perguntar "Salvar senha?". Use só no computador do escritório.'),
      h('p', { class: 'erro' }),
      h('div', { class: 'rodape', id: 'primeiro' }));
    mostrar(form);
    if (lembrado) { form.usuario.value = lembrado; form.senha.focus(); } else form.querySelector('input').focus();
    aoEnviar(form, async fd => {
      const dl = { usuario: fd.get('usuario'), senha: fd.get('senha') };
      // 8.36.3: pelo Supabase (2 s); se não der, pelo Google — que às vezes demora minutos: depois de 45 s a tela avisa em vez de ficar parada
      const r = (BANCO && await BANCO.entrarViaEdge(dl)) || await Promise.race([api('login', dl),
        new Promise((_, nao) => setTimeout(() => nao(new Error('O Google está demorando para responder agora. Espere um minuto e aperte "Entrar" de novo.')), 45000))]);
      try { if (fd.get('lembrar')) localStorage.setItem('painel_usuario', fd.get('usuario')); else localStorage.removeItem('painel_usuario'); } catch (e) { /* navegação privada */ }
      // pede ao navegador para guardar usuário e senha no gerenciador de senhas (Chrome/Edge)
      try { if (window.PasswordCredential && navigator.credentials) await navigator.credentials.store(new PasswordCredential({ id: fd.get('usuario'), password: fd.get('senha'), name: r.usuario.nome })); } catch (e) { /* o navegador recusou */ }
      sessao = r;
      document.getElementById('aviso').hidden = true;
      guardar('painel_sessao', r);
      montarTopo();
      preaquecer();
      location.hash = '#/inicio';
      rota();
    });
    try {
      const s = await api('situacao');
      if (s.precisaPrimeiroAcesso) {
        document.getElementById('primeiro').replaceChildren(
          h('a', { href: '#/primeiro-acesso' }, 'Primeiro acesso: criar o administrador'));
      }
    } catch (e) {
      if (BANCO && BANCO.temEdge()) return; // 8.33: o Google não respondeu, mas dá para entrar pelo Supabase
      document.getElementById('primeiro').replaceChildren(
        h('p', { class: 'erro' }, e.message),
        h('a', { href: '#/primeiro-acesso' }, 'Primeiro acesso: criar o administrador'));
    }
  }

  function telaPrimeiroAcesso() {
    const form = h('form', { class: 'entrar' },
      h('h1', {}, 'Primeiro acesso'),
      h('p', {}, 'Crie o primeiro administrador. O código está na aba Config da planilha "PAINEL — BANCO DE DADOS", no Drive.'),
      h('div', { class: 'campo' }, campo('codigo', 'Código de primeiro acesso', '', { obrigatorio: true })),
      h('div', { class: 'campo' }, campo('nome', 'Seu nome', '', { obrigatorio: true })),
      h('div', { class: 'campo' }, campo('usuario', 'Usuário (sem espaços)', '', { obrigatorio: true, auto: 'username' })),
      h('div', { class: 'campo' }, campo('senha', 'Senha', '', { obrigatorio: true, tipo: 'password', auto: 'new-password' , dica: 'mínimo 4 caracteres (pode ser só números)' })),
      h('div', { class: 'campo' }, campo('senha2', 'Repita a senha', '', { obrigatorio: true, tipo: 'password', auto: 'new-password' })),
      h('button', { type: 'submit', class: 'btn' }, 'Criar administrador'),
      h('p', { class: 'erro' }),
      h('div', { class: 'rodape' }, h('a', { href: '#' }, 'Voltar ao login')));
    mostrar(form);
    aoEnviar(form, async fd => {
      if (fd.get('senha') !== fd.get('senha2')) throw new Error('As senhas não conferem.');
      await api('primeiroAcesso', { codigo: fd.get('codigo'), nome: fd.get('nome'), usuario: fd.get('usuario'), senha: fd.get('senha') });
      avisar('Administrador criado. Agora entre com o usuário e a senha.');
      location.hash = '';
    });
  }

  /* ---------- início ---------- */

  async function telaInicio() {
    carregando();
    const hoje = hojeISO();
    const secretaria = ['secretario', 'rh'].includes(sessao.usuario.perfil);
    // 8.33: o que não é essencial espera no máximo 1,5 s; o Início abre com o que já tem e se redesenha sozinho quando o resto chegar
    // (antes esperava até 25 s pela agenda e pelos blocos extras do Google antes de aparecer)
    const tardes = [], SEM = {};
    const ate = (p, vazio) => { const x = p.catch(() => vazio); return Promise.race([x, new Promise(ok => setTimeout(() => ok(SEM), 1500))]).then(v => v === SEM ? (tardes.push(x), vazio) : v); };
    const [r, ag, meu, aguarda, extras] = await Promise.all([api('resumo'), ate(api('agenda.listar', { inicio: hoje, fim: isoSoma(hoje, 14) }), null),
      ate(api('eu.painel'), null), sessao.usuario.pode.usuarios ? ate(api('trabalho.aguardando'), []) : Promise.resolve([]),
      secretaria || sessao.usuario.pode.usuarios ? ate(api('inicio.extras', { dia: hoje }), null) : Promise.resolve(null)]);
    // 8.35.8: redesenha quando o resto chegar SEMPRE que o Início ainda estiver na tela com algo "Carregando…" (antes desistia se qualquer
    // outra coisa tivesse redesenhado a tela no meio, e o "Seu dia" ficava carregando para sempre)
    if (tardes.length) Promise.allSettled(tardes).then(() => {
      const app = document.querySelector('.app');
      if (!sujo && /^\/?(inicio)?(\?|$)/.test(location.hash.replace('#', '')) && app && /Carregando/.test(app.innerText)) rota();
    });
    const procsIni = [];
    const t = r.totais, pode = sessao.usuario.pode;
    const pz = Object.assign({ vencendo: 0, aDefinir: 0, aConferir: 0, vencidos: 0, proximos: [], atrasados: [] }, r.prazos);
    const eventos = ag ? ag.eventos.slice().sort((a, b) => a.inicio < b.inicio ? -1 : 1) : [];
    const deHoje = eventos.filter(e => e.inicio.slice(0, 10) === hoje);
    const hora = e => e.diaTodo ? 'dia todo' : e.inicio.slice(11, 16);
    const mes = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', month: 'short' }).replace('.', '');
    const selo = (iso, cls) => h('div', { class: 'selo-data ' + (cls || '') }, h('b', {}, iso.slice(8, 10)), h('span', {}, mes(iso)));
    const vazio = txt => h('p', { class: 'ini-vazio' }, txt);
    const item = (onclick, lado, titulo, sub, extra) => h('li', { tabindex: 0, onclick, onkeydown: e => { if (e.key === 'Enter') onclick(); } },
      lado, h('div', { class: 'ini-txt' }, h('div', { class: 'ini-tit' }, titulo), sub ? h('div', { class: 'peq' }, sub) : null), extra || null);
    const bloco = (titulo, link, rotuloLink, corpo) => h('section', { class: 'ini-bloco' },
      h('div', { class: 'bloco-cab' }, h('h2', {}, titulo), link ? h('a', { href: link }, rotuloLink) : null), corpo);

    const semAcento = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const evAtos = eventos.filter(e => e.agenda !== 'ATENDIMENTOS');
    const jaNaAgenda = p => evAtos.some(e => e.inicio.slice(0, 10) === p.proximo_ato_data &&
      (semAcento(e.titulo + ' ' + e.descricao).includes(semAcento(p.numero)) || (p.cliente && semAcento(e.titulo).includes(semAcento(primeiroNome(p.cliente))))));
    const nHoje = deHoje.length + (r.proximos || []).filter(p => p.proximo_ato_data === hoje && !jaNaAgenda(p)).length;

    // números principais (4)
    const ICO_ATALHO = { '#/prazos': 'prazos', '#/tarefas': 'tarefas', '#/agenda?visao=dia': 'agenda', '#/agenda?visao=semana': 'agenda', '#/processos': 'processos', '#/clientes': 'clientes', '#/': 'financeiro' };
    const atalho = (href, nome, numero, legenda, cls) => h('a', { class: 'atalho ' + (cls || ''), href },
      h('span', { class: 'atalho-ico' }, icone(ICO_ATALHO[href] || 'inicio')),
      h('span', { class: 'atalho-corpo' }, h('b', {}, String(numero)), h('span', { class: 'atalho-nome' }, nome), h('span', { class: 'atalho-leg' }, legenda)));
    const tar = r.tarefas || {};
    const atalhos = h('nav', { class: 'atalhos ini-numeros', 'aria-label': 'Resumo' },
      atalho('#/prazos', 'Prazos', pz.vencidos || pz.vencendo, pz.vencidos ? 'vencido(s) sem baixa' : 'vencem em até 5 dias', pz.vencidos ? 'alerta' : pz.vencendo ? 'atencao' : ''),
      atalho('#/agenda?visao=dia', 'Hoje', nHoje, nHoje === 1 ? 'compromisso' : 'compromissos'),
      atalho('#/tarefas', 'Tarefas', tar.abertas || 0, tar.atrasadas ? `${tar.atrasadas} atrasada(s)` : 'com você', tar.atrasadas ? 'alerta' : ''),
      atalho('#/processos', 'Processos', t.processos, `${t.clientes} clientes`));

    // prazos: vencidos primeiro, depois os próximos pela data fatal
    const sisIni = sistemaPreferido();
    const listaPrazos = pz.atrasados.concat(pz.proximos.filter(z => z.fatal)).filter(z => filtroSisOk(z, sisIni)).slice(0, 6);
    const blocoPrazos = bloco(nomeSis(sisIni), '#/prazos', 'ver todos',
      h('div', {},
        listaPrazos.length ? h('ul', { class: 'ini-lista' }, listaPrazos.map(z => item(() => { location.hash = '#/prazo/' + z.id; },
          selo(z.fatal, filaDe(z) === 'conferir' ? 'faixa-conferir' : 'faixa-' + faixaPrazo(z)), filaDe(z) === 'conferir' ? '⚠ ' + String(z.descricao || '').replace(/^ATO NÃO IDENTIFICADO \(PROVISÓRIO\):?\s*/i, 'Ato não identificado: ').replace(/PROVISÓRIO:?\s*/i, 'Conferir no tribunal: ') : z.descricao, (z.cliente || 'cliente a identificar') + ' · ' + z.numero, etiquetaContagem(z.fatal))))
          : vazio('Nenhum prazo em aberto com data fatal.'),
        pz.aConferir ? h('a', { class: 'ini-aviso', href: '#/prazos?ver=conferir' }, `${pz.aConferir} prazo(s) calculado(s) pelo robô para conferir`) : null));

    // agenda: hoje (prazos fatais, atendimentos, audiências) e os próximos dias, numa lista só
    const fataisHoje = pz.proximos.filter(z => z.fatal === hoje);
    const agenda = eventos.map(e => ({ data: e.inicio.slice(0, 10), hora: hora(e), ir: () => { location.hash = '#/agenda?visao=dia&data=' + e.inicio.slice(0, 10); },
      tit: e.titulo, sub: [hora(e), NOME_CURTO[e.agenda] || e.agenda, e.local].filter(Boolean).join(' · ') }))
      .concat((r.proximos || []).filter(p => !jaNaAgenda(p)).map(p => ({ data: p.proximo_ato_data, hora: '', ir: () => { location.hash = '#/processo/' + p.id; },
        tit: p.proximo_ato, sub: [p.cliente || 'cliente a identificar', p.orgao || p.numero].filter(Boolean).join(' · ') })))
      .filter(x => x.data && x.data >= hoje)
      .sort((a, b) => (a.data + a.hora) < (b.data + b.hora) ? -1 : 1).slice(0, 6)
      .map(x => item(x.ir, selo(x.data, x.data === hoje ? 'faixa-hoje' : ''), x.tit, x.sub, x.data === hoje ? h('span', { class: 'tag urgente' }, 'hoje') : etiquetaDias(x.data)));
    const blocoAgenda = bloco('Agenda', '#/agenda?visao=semana', 'ver semana',
      agenda.length ? h('ul', { class: 'ini-lista' }, agenda) : vazio(ag ? 'Nada marcado para os próximos 14 dias.' : tardes.length ? 'Carregando a agenda…' : 'Agenda indisponível no momento.'));

    // dois gráficos redondos: prazos em aberto e processos por área
    const ativosIni = (procsIni || []).filter(p => p.status !== 'arquivado' && p.fase !== 'extinto');
    const porAreaIni = {};
    ativosIni.forEach(p => { const a = p.area || 'Sem área'; porAreaIni[a] = (porAreaIni[a] || 0) + 1; });
    const areasOrd = Object.keys(porAreaIni).sort((a, b) => porAreaIni[b] - porAreaIni[a]);
    const areasTop = areasOrd.slice(0, 5).map(a => ({ nome: a, valor: porAreaIni[a], ir: () => { location.hash = '#/processos?area=' + encodeURIComponent(a); } }));
    const outras = areasOrd.slice(5).reduce((n, a) => n + porAreaIni[a], 0);
    if (outras) areasTop.push({ nome: 'Outras áreas', valor: outras, cor: '#9aa0aa', ir: () => { location.hash = '#/processos'; } });
    const maisDe5 = Math.max(0, (pz.abertos || 0) - (pz.vencidos || 0) - (pz.vencendo || 0) - (pz.aDefinir || 0));
    const blocoVisao = ativosIni.length || pz.abertos ? h('section', { class: 'ini-visao' },
      h('div', { class: 'ini-roscas dois' },
        h('div', { class: 'ini-rosca' }, h('h3', {}, 'Prazos em aberto'), grafRosca([
          { nome: 'Vencidos', valor: pz.vencidos || 0, cor: '#8f1d14', ir: () => { location.hash = '#/prazos?ver=vencido'; } },
          { nome: 'Até 5 dias', valor: pz.vencendo || 0, cor: '#e0a23a', ir: () => { location.hash = '#/prazos?ver=urgente'; } },
          { nome: 'Mais de 5 dias', valor: maisDe5, cor: '#1f8a4c', ir: () => { location.hash = '#/prazos'; } },
          { nome: 'A definir', valor: pz.aDefinir || 0, cor: '#7a4fc0', ir: () => { location.hash = '#/prazos?ver=definir'; } }], { rotulo: 'prazos', titulo: 'Prazos em aberto', vazio: 'Nenhum prazo em aberto.' })),
        h('div', { class: 'ini-rosca' }, h('h3', {}, 'Processos ativos por área'), grafRosca(areasTop, { rotulo: 'ativos', titulo: 'Processos por área' })))) : null;

    const nTar = meu ? meu.abertas : (tar.abertas || 0);

    // ----- o que é de cada um: minhas tarefas e prazos, e o que fiz na semana -----
    const PRI = { urgente: 'Urgente', alta: 'Alta' };
    const blocoMinhas = meu ? bloco('Minhas tarefas e prazos', '#/tarefas?quem=eu', 'abrir quadro',
      meu.minhas.length ? h('ul', { class: 'ini-lista' }, meu.minhas.slice(0, 7).map(x => item(
        () => { if (x.tipo === 'prazo') location.hash = '#/prazo/' + x.id; else location.hash = '#/tarefas?quem=eu'; },
        x.vence_em ? selo(x.vence_em, x.atrasada ? 'faixa-vencido' : x.vence_em === hoje ? 'faixa-hoje' : '') : h('div', { class: 'selo-data' }, h('b', {}, '—'), h('span', {}, 'sem data')),
        h('span', {}, x.titulo, x.prioridade && PRI[x.prioridade] ? h('span', { class: 'tag mini-tag pri-' + x.prioridade }, PRI[x.prioridade]) : null),
        [x.tipo === 'prazo' ? 'prazo' : x.inicial ? 'petição inicial' : 'tarefa', x.cliente, x.numero].filter(Boolean).join(' · '),
        botaoConferido(x.tipo === 'prazo' ? 'prazo' : 'tarefa', x.id, 'Quem fez?', null, '✓'))))
        : vazio('Nada com você agora. 🎉'),
      meu.esperando ? h('p', { class: 'ini-aviso ok' }, `${meu.esperando} item(ns) que você conferiu esperam o OK da administração.`) : null) : null;
    const blocoMinhaSemana = meu ? (() => {
      const cats = meu.categorias.filter(c => meu.semana.grupos[c.id]);
      const el = bloco('O que eu fiz nesta semana', null, null,
        h('div', {},
          h('div', { class: 'minha-semana-topo' }, h('b', {}, String(meu.semana.total)), h('span', {}, meu.semana.total === 1 ? 'ação registrada' : 'ações registradas'),
            meu.semana.posicao ? h('span', { class: 'tag mini-tag ok' }, `${meu.semana.posicao}º da equipe`) : null),
          cats.length ? h('div', { class: 'eq-tiles mini' }, cats.map(c => h('div', { class: 'eq-tile', 'data-cor': corCat(c.id) }, h('span', { class: 'eq-tile-ico' }, icoCat(c.id)), h('b', {}, String(meu.semana.grupos[c.id])), h('span', {}, c.nome))))
            : vazio('Ainda nada nesta semana. Use "✓ Feito" quando terminar algo: conta aqui e no relatório.'),
          meu.semana.itens.length ? h('ul', { class: 'minha-linha' }, meu.semana.itens.slice(0, 6).map(x => h('li', {},
            h('span', { class: 'eq-ponto', 'data-cor': corCat(x.cat) }), h('time', {}, new Date(x.quando).toLocaleString('pt-BR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })), ' ', x.texto || x.acao))) : null));
      el.querySelectorAll('[data-cor]').forEach(x => x.style.setProperty('--c', x.dataset.cor));
      return el;
    })() : null;
    const admin = !!pode.usuarios;
    const robo = r.robo || {};
    const ext = extras || { audiencias: [], aniversarios: [], cobrancas: [] };

    // ----- audiências e perícias: HOJE (lembrete do dia) e próximos 7 dias (aviso de 1 semana), com WhatsApp pronto -----
    const NOME_A = { conciliacao: 'Conciliação', instrucao: 'Instrução', pericia: 'Perícia' };
    const audHoje = ext.audiencias.filter(a => a.data === hoje), audSemana = ext.audiencias.filter(a => a.data > hoje);
    const linhaAud = (a, dia) => item(() => { location.hash = '#/audiencias'; },
        selo(a.data, dia ? 'faixa-hoje' : ''), `${NOME_A[a.tipo] || a.nome}${a.hora ? ' · ' + a.hora : ''} — ${a.cliente || a.titulo || 'cliente a identificar'}`,
        [a.numero, a.local, a.tipo === 'instrucao' ? (a.testemunhas && a.testemunhas.length ? a.testemunhas.length + ' testemunha(s)' : '⚠ testemunhas não anotadas') : ''].filter(Boolean).join(' · '),
        h('div', { onclick: ev => ev.stopPropagation() }, a.avisos ? chipsAvisosAto(a) : null));
    const blocoAudHoje = bloco('⚖ Audiências e perícias de HOJE', '#/audiencias', 'todas as audiências',
      audHoje.length ? h('ul', { class: 'ini-lista' }, audHoje.map(a => linhaAud(a, true))) : vazio('Nenhuma audiência ou perícia hoje.'));
    const blocoAudiencias = bloco('📅 Próximos 7 dias — avisar o cliente (1 semana, véspera e no dia)', '#/audiencias', 'audiências',
      audSemana.length ? h('ul', { class: 'ini-lista' }, audSemana.slice(0, 12).map(a => linhaAud(a, false))) : vazio('Nenhuma audiência ou perícia nos próximos 7 dias.'));

    // 8.62 (pedido da usuária: "deixar FIXO no Início se fechou ou não", principalmente secretaria e RH): hoje + últimos 14 dias, com o resultado
    const audRes = ext.audResultados || [];
    const chipRes = a => {
      if (a.resultado === 'acordo') return h('span', { class: 'res-aud ok' }, '✓ Fechou acordo' + (a.valor ? ' · ' + reais(+a.valor) : '') + (a.parcelas ? ' em ' + a.parcelas + 'x' : '') + (a.primeiro ? ' · 1º pgto ' + dataBR(a.primeiro) : ''));
      if (a.resultado === 'sem_acordo') return h('span', { class: 'res-aud nao' }, '✕ Não fechou' + (a.proposta ? ' · ofereceram ' + reais(+a.proposta) : ''));
      if (a.resultado === 'redesignada') return h('span', { class: 'res-aud redes' }, '↻ Redesignada');
      if (a.resultado === 'nao_houve') return h('span', { class: 'res-aud redes' }, '— Não aconteceu');
      if (a.resultado === 'ok_auto') return h('span', { class: 'res-aud redes' }, '— OK (ninguém anotou em 5 dias)');
      if (a.resultado === 'realizada') return h('span', { class: 'res-aud ok' }, '✓ Realizada');
      return h('a', { class: 'res-aud falta', href: '#/audiencias', onclick: ev => ev.stopPropagation() }, '⏳ Falta anotar o resultado');
    };
    const faltaRes = audRes.filter(a => !a.resultado).length;
    const blocoResultados = audRes.length ? bloco(`⚖ Resultado das audiências — hoje e últimos 14 dias${faltaRes ? ` (${faltaRes} sem resultado)` : ''}`, '#/audiencias', 'abrir Audiências',
      h('ul', { class: 'ini-lista ini-res-aud' }, audRes.slice(0, 12).map(a => item(() => { location.hash = a.processo_id ? '#/processo/' + a.processo_id : '#/audiencias'; },
        selo(a.data, a.data === hoje ? 'faixa-hoje' : ''), `${NOME_A[a.tipo] || 'Audiência'}${a.hora ? ' · ' + a.hora : ''} — ${a.cliente || 'cliente a identificar'}`,
        [a.numero, a.resultado === 'acordo' && a.empresa ? 'paga: ' + a.empresa : '', a.obs].filter(Boolean).join(' · '), chipRes(a))))) : null;

    // 8.37.2: audiências NOVAS (o tribunal acabou de marcar: avisar o cliente já) e designadas sem a data no aviso
    const audNovas = ext.audNovas || [], audSemData = ext.audSemData || [];
    const blocoAudNovas = audNovas.length || audSemData.length ? bloco(`📅 Audiências novas — avisar o cliente (${audNovas.length + audSemData.length})`, '#/audiencias', 'abrir Audiências',
      h('ul', { class: 'ini-lista' },
        audNovas.slice(0, 10).map(a => linhaAud(a, false)),
        audSemData.slice(0, 6).map(x => item(() => { location.hash = '#/audiencias'; }, selo(x.desde, ''), `${x.tipo === 'pericia' ? 'Perícia' : 'Audiência'} designada — ${x.cliente || 'cliente a identificar'}`,
          [x.numero, 'a data não veio no aviso: abrir o processo e lançar'].filter(Boolean).join(' · '),
          h('div', { onclick: ev => ev.stopPropagation() }, h('button', { type: 'button', class: 'btn mini', onclick: () => caixaMarcarAto({ numero: x.numero, processo_id: x.processo_id, texto: x.tipo === 'pericia' ? 'perícia' : 'audiência' }) }, '📅 Lançar a data')))))) : null;

    // 8.42 (pedido da usuária): quem AINDA NÃO FECHOU há tempo (aguardando assinatura 7+ dias) e petição inicial PARADA (10+ dias), para todos
    const esp = ext.esperando || { assinatura: [], iniciais: [] };
    const zapAssin = c => { let tel = telefoneWhats(c.telefone || ''); if (!tel) return null; if (tel.length <= 11) tel = '55' + tel;
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(`Olá, ${nomeProprioJS(String(c.cliente).split(' ')[0])}! Aqui é do escritório ${NOME_ESC()}. Ficou faltando a assinatura da procuração e do contrato para darmos andamento ao seu caso. Conseguiu ver? Se tiver alguma dúvida, é só nos chamar.`); };
    const pedirDocsLink = c => { const tel = telefoneWhats(c.telefone || ''); if (!tel) return null;
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(`Olá, ${nomeProprioJS(String(c.cliente).split(' ')[0])}! Aqui é do escritório ${NOME_ESC()}. Para darmos entrada na sua ação, ainda faltam alguns documentos. Pode nos enviar por aqui? Se tiver dúvida de quais são, é só perguntar.`); };
    const blocoEsperando = esp.assinatura.length || esp.iniciais.length || (esp.semDocs || []).length ? h('details', { class: 'caixa ini-esperando', open: true },
      h('summary', {}, h('strong', {}, `⏳ Esperando (${esp.assinatura.length + esp.iniciais.length + (esp.semDocs || []).length})`), h('span', { class: 'peq' }, ` · não assinaram há ${esp.assinDias || 7}+ dias · petição inicial parada há ${esp.inicialDias || 10}+ dias · faltam documentos`)),
      h('div', { class: 'ini-duas' },
        h('div', {}, h('h3', {}, `✍ Ainda não assinaram (${esp.assinatura.length})`),
          esp.assinatura.length ? h('ul', { class: 'ini-lista' }, esp.assinatura.slice(0, 12).map(x => item(() => { location.hash = '#/cliente/' + x.cliente_id; },
            h('div', { class: 'selo-data faixa-vencido' }, h('b', {}, String(x.dias)), h('span', {}, 'dias')), x.cliente || 'cliente', [x.documentos, x.por ? 'gerou: ' + x.por : ''].filter(Boolean).join(' · '),
            zapAssin(x) ? h('a', { class: 'btn mini wa', href: zapAssin(x), target: '_blank', rel: 'noopener', onclick: ev => ev.stopPropagation() }, 'Lembrar no WhatsApp') : h('span', { class: 'peq' }, 'sem telefone'))))
            : vazio('Ninguém esperando assinatura há tanto tempo.')),
        h('div', {}, h('h3', {}, `📄 Petição inicial parada (${esp.iniciais.length})`),
          esp.iniciais.length ? h('ul', { class: 'ini-lista' }, esp.iniciais.slice(0, 12).map(x => item(() => { location.hash = '#/processo/' + x.processo_id; },
            h('div', { class: 'selo-data faixa-vencido' }, h('b', {}, String(x.dias)), h('span', {}, 'dias')), x.cliente || 'cliente', [x.area, x.responsavel ? 'com ' + x.responsavel : 'SEM responsável'].filter(Boolean).join(' · '), null)))
            : vazio('Nenhuma petição inicial parada.')),
        (esp.semDocs || []).length ? h('div', {}, h('h3', {}, `📎 Faltam documentos (${esp.semDocs.length})`),
          h('ul', { class: 'ini-lista' }, esp.semDocs.slice(0, 12).map(x => item(() => { location.hash = '#/processos'; },
            h('div', { class: 'selo-data' + (x.dias >= 7 ? ' faixa-vencido' : '') }, h('b', {}, String(x.dias)), h('span', {}, 'dias')), x.cliente || 'cliente', [x.area, x.marcado ? 'marcado: faltam documentos' : 'documentos não conferidos'].filter(Boolean).join(' · '),
            pedirDocsLink(x) ? h('a', { class: 'btn mini wa', href: pedirDocsLink(x), target: '_blank', rel: 'noopener', onclick: ev => ev.stopPropagation() }, 'Pedir no WhatsApp') : null)))) : null)) : null;

    // ----- aniversariantes de hoje -----
    const parabens = c => { let tel = telefoneWhats(c.telefone || ''); if (!tel) return null; if (tel.length <= 11) tel = '55' + tel;
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(`Olá, ${nomeProprioJS(String(c.nome).split(' ')[0])}! Aqui é do escritório ${NOME_ESC()}. Hoje é o seu dia e não podíamos deixar passar: feliz aniversário! Desejamos muita saúde, paz e conquistas. Conte sempre com a gente. 🎉`); };
    const blocoAniversarios = bloco('🎂 Aniversariantes de hoje', null, null,
      ext.aniversarios.length ? h('ul', { class: 'ini-lista' }, ext.aniversarios.map(c => item(() => { location.hash = '#/cliente/' + c.id; },
        h('div', { class: 'selo-data niver' }, h('b', {}, '🎉')), c.nome, c.idade ? c.idade + ' anos' : '',
        parabens(c) ? botaoAvisar(parabens(c), 'Parabéns', c.avisado_em ? { em: c.avisado_em, por: c.avisado_por } : null, () => registrarWhats({ cliente: c.nome }, 'aniversário', c.chave)) : h('span', { class: 'peq' }, 'sem telefone'))))
        : vazio('Ninguém faz aniversário hoje.'));

    // ----- cobranças do dia (parcelas que vencem hoje e atrasadas) -----
    const cobrar = x => { let tel = telefoneWhats(x.telefone || ''); if (!tel) return null; if (tel.length <= 11) tel = '55' + tel;
      const nome = nomeProprioJS(String(x.cliente).split(' ')[0]), parc = x.numero ? `a ${x.numero}ª parcela` : 'uma parcela';
      const valor = x.valor !== null && x.valor !== undefined ? `, no valor de ${reais(+x.valor)},` : '';
      const msg = x.dias === 0 ? `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Passando para lembrar que ${parc} dos honorários${valor} vence hoje. O pagamento pode ser feito por PIX. Se já pagou, desconsidere. Obrigado!`
        : `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Consta em aberto ${parc} dos honorários${valor} vencida em ${dataBR(x.vencimento)}. Pedimos, por gentileza, que regularize o pagamento por PIX ou entre em contato para combinarmos. Se já pagou, por favor nos envie o comprovante. Obrigado!`;
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg); };
    const linhaCob = x => item(() => { if (x.cliente_id) location.hash = '#/cliente/' + x.cliente_id; },
        h('div', { class: 'selo-data ' + (x.dias === 0 ? 'faixa-hoje' : 'faixa-vencido') }, h('b', {}, x.dias === 0 ? 'hoje' : String(x.dias)), h('span', {}, x.dias === 0 ? '' : 'dias')),
        x.cliente, [x.numero ? x.numero + 'ª parcela' : 'parcela', 'venc. ' + dataBR(x.vencimento), x.valor !== null && x.valor !== undefined ? reais(+x.valor) : ''].filter(Boolean).join(' · '),
        cobrar(x) ? botaoAvisar(cobrar(x), x.dias === 0 ? 'Lembrar' : 'Cobrar', x.avisado_em ? { em: x.avisado_em, por: x.avisado_por } : null, () => registrarWhats({ cliente: x.cliente }, 'cobrança', x.chave)) : h('span', { class: 'peq' }, 'sem telefone'));
    const cobHoje = ext.cobrancas.filter(x => x.dias === 0), naoPagos = ext.cobrancas.filter(x => x.dias > 0);
    const blocoCobHoje = bloco('💬 Vencem hoje — lembrar', pode.financeiro ? '#/financeiro' : null, 'financeiro',
      cobHoje.length ? h('ul', { class: 'ini-lista' }, cobHoje.map(linhaCob)) : vazio('Nenhuma parcela vence hoje.'));
    const blocoNaoPagos = bloco('⚠ Não pagos — cobrar', pode.financeiro ? '#/financeiro?ver=atraso' : null, 'em atraso',
      naoPagos.length ? h('ul', { class: 'ini-lista' }, naoPagos.slice(0, 10).map(linhaCob), naoPagos.length > 10 ? h('li', { class: 'peq ini-mais' }, `+ ${naoPagos.length - 10} parcela(s) em atraso`) : null)
        : vazio('Nenhuma parcela em atraso. 👏'));
    const blocoCobrancas = bloco('💬 Cobranças do dia', pode.financeiro ? '#/financeiro/receber' : null, 'a receber',
      ext.cobrancas.length ? h('ul', { class: 'ini-lista' }, ext.cobrancas.slice(0, 8).map(x => item(() => {},
        h('div', { class: 'selo-data ' + (x.dias === 0 ? 'faixa-hoje' : 'faixa-vencido') }, h('b', {}, x.dias === 0 ? 'hoje' : String(x.dias)), h('span', {}, x.dias === 0 ? '' : 'dias')),
        x.cliente, [x.numero ? x.numero + 'ª parcela' : 'parcela', 'venc. ' + dataBR(x.vencimento), x.valor !== null && x.valor !== undefined ? reais(+x.valor) : ''].filter(Boolean).join(' · '),
        cobrar(x) ? botaoAvisar(cobrar(x), x.dias === 0 ? 'Lembrar' : 'Cobrar', x.avisado_em ? { em: x.avisado_em, por: x.avisado_por } : null, () => registrarWhats({ cliente: x.cliente }, 'cobrança', x.chave)) : h('span', { class: 'peq' }, 'sem telefone'))),
        ext.cobrancas.length > 8 ? h('li', { class: 'peq ini-mais' }, `+ ${ext.cobrancas.length - 8} parcela(s) em aberto`) : null)
        : vazio('Nenhuma parcela vencendo hoje ou em atraso. 👏'));

    const naoAvisadas = ext.audiencias.filter(a => a.devido).length + (ext.audNovas || []).filter(a => a.data > isoSoma(hoje, 7)).length + (ext.audSemData || []).length; // 8.21: aviso na hora (semana, véspera ou dia) que ninguém mandou
    const vencemHoje = ext.cobrancas.filter(x => x.dias === 0).length;
    const frase = secretaria
      ? [`${audHoje.length} audiência(s)/perícia(s) hoje`, `${audSemana.length} nos próximos 7 dias`, naoAvisadas ? `${naoAvisadas} para avisar` : 'todos avisados', `${ext.cobrancas.length} cobrança(s)`, ext.aniversarios.length ? `${ext.aniversarios.length} aniversariante(s) 🎂` : ''].filter(Boolean).join(' · ')
      : admin
        ? [pz.vencidos ? `${pz.vencidos} prazo(s) vencido(s)` : 'nenhum prazo vencido', fataisHoje.length ? `${fataisHoje.length} fatal(is) hoje` : 'nenhum fatal hoje', `${ext.audiencias.length} audiência(s) na semana`].join(' · ')
        : [nTar ? `${nTar} tarefa${nTar > 1 ? 's' : ''} com você` : 'nada pendente com você', meu && meu.atrasadas ? `${meu.atrasadas} atrasada(s)` : '', nHoje ? `${nHoje} compromisso(s) hoje` : 'agenda livre'].filter(Boolean).join(' · ');

    const hero = h('section', { class: 'ini-hero simples' },
      h('div', { class: 'ini-hero-txt' },
        h('p', { class: 'cap' }, hojeExtenso().replace(/^./, c => c.toUpperCase())),
        h('h1', {}, `${saudacao()}, ${primeiroNome(r.usuario.nome)}`),
        h('p', { class: 'ini-frase' }, frase)),
      h('div', { class: 'ini-hero-acoes' },
        admin && pz.vencidos ? h('a', { class: 'ini-hero-alerta', href: '#/prazos?ver=vencido' }, `${pz.vencidos} prazo(s) vencido(s) — ver`) : null,
        admin && aguarda && aguarda.length ? h('a', { class: 'ini-hero-alerta ok', href: '#/prazos' }, `✓ ${aguarda.length} esperando o seu OK`) : null,
        h('a', { class: 'btn dourado', href: '#/cliente/novo' }, '+ Novo cliente'),
        secretaria ? h('a', { class: 'btn contorno-claro', href: '#/compromisso' }, 'Novo compromisso') : h('a', { class: 'btn contorno-claro', href: '#/prazo/novo' }, 'Novo prazo')));
    const pill = h('p', { class: 'ini-robo ' + (robo.atrasado ? 'parado' : 'ligado') }, h('span', { class: 'ponto' }), linhaRobo(r.robo));

    // 8.36 (pedido da usuária: "no Início, cada pessoa com o que vai fazer no dia, mais bonito e com gráficos"):
    // SEU DIA — para fazer hoje · compromissos de hoje. Aparece para todos os perfis.
    // 8.39.3 (pedido da usuária: "o relatório não precisa ficar na tela inicial"): saíram "A sua semana" e "Equipe nesta semana" (estão em Relatórios).
    const blocoMeuDia = (() => {
      const minhas = meu ? meu.minhas.slice().sort((a, b) => (a.vence_em || '9') < (b.vence_em || '9') ? -1 : 1) : [];
      const paraHoje = minhas.filter(x => x.atrasada || (x.vence_em && x.vence_em <= hoje));
      const lista = (paraHoje.length ? paraHoje : minhas).slice(0, 6);
      const colFazer = h('div', { class: 'md-col' }, h('h3', {}, paraHoje.length ? `Para fazer hoje (${paraHoje.length})` : 'Próximas tarefas'),
        lista.length ? h('ul', { class: 'ini-lista md-lista' }, lista.map(x => item(
          () => { if (x.tipo === 'prazo') location.hash = '#/prazo/' + x.id; else location.hash = '#/tarefas?quem=eu'; },
          x.vence_em ? selo(x.vence_em, x.atrasada ? 'faixa-vencido' : x.vence_em === hoje ? 'faixa-hoje' : '') : h('div', { class: 'selo-data' }, h('b', {}, '—'), h('span', {}, 'sem data')),
          x.titulo, [x.tipo === 'prazo' ? 'prazo' : x.inicial ? 'petição inicial' : 'tarefa', x.cliente].filter(Boolean).join(' · '),
          botaoConferido(x.tipo === 'prazo' ? 'prazo' : 'tarefa', x.id, 'Quem fez?', null, '✓'))))
          : vazio(meu ? 'Nada com você agora. 🎉' : tardes.length ? 'Carregando…' : 'Não carregou agora: aperte F5.'),
        h('a', { class: 'md-mais', href: '#/tarefas?quem=eu' }, 'todas as minhas tarefas →'));
      const compromissos = deHoje.map(e => ({ hora: hora(e), tit: e.titulo, sub: [NOME_CURTO[e.agenda] || e.agenda, e.local].filter(Boolean).join(' · '), ir: () => { location.hash = '#/agenda?visao=dia'; } }))
        .concat(audHoje.filter(a => !deHoje.some(e => a.hora && hora(e) === a.hora)).map(a => ({ hora: a.hora || '', tit: `${NOME_A[a.tipo] || 'Audiência'} — ${a.cliente || 'cliente'}`, sub: a.numero || '', ir: () => { location.hash = '#/audiencias'; } })))
        .sort((a, b) => a.hora < b.hora ? -1 : 1);
      const colHoje = h('div', { class: 'md-col' }, h('h3', {}, `Compromissos de hoje (${compromissos.length})`),
        compromissos.length ? h('ul', { class: 'md-agenda' }, compromissos.slice(0, 6).map(c => h('li', { onclick: c.ir }, h('b', {}, c.hora || '—'), h('span', {}, c.tit, c.sub ? h('small', {}, c.sub) : null))))
          : vazio(ag || !tardes.length ? 'Agenda livre hoje.' : 'Carregando a agenda…'),
        h('a', { class: 'md-mais', href: '#/agenda' }, 'abrir a agenda →'));
      return h('section', { class: 'meu-dia' },
        h('header', {}, h('h2', {}, 'Seu dia'), h('span', { class: 'peq' }, [meu ? `${meu.abertas} com você` : '', meu && meu.atrasadas ? `${meu.atrasadas} atrasada(s)` : '', `${compromissos.length} compromisso(s) hoje`].filter(Boolean).join(' · '))),
        h('div', { class: 'md-cols' }, colFazer, colHoje));
    })();
    const acoes = blocoAcoesAgora(admin, secretaria);
    const agMini = blocoAgendaMini();
    // 8.49 (pedido da usuária): botões para ir direto às páginas mais usadas, no Início de TODOS (administração também)
    const pd = sessao.usuario.pode || {};
    const rapidos = h('nav', { class: 'ini-rapidos', 'aria-label': 'Ir direto para' }, [
      ['#/prazos', '⚖', 'Intimações'], ['#/audiencias', '🗓', 'Audiências'], ['#/calculadoras', '🧮', 'Calculadoras'], ['#/modelos?passo=gerar', '📄', 'Documentos'],
      ['#/clientes', '👥', 'Clientes'], ['#/processos', '📁', 'Processos'], ['#/tarefas', '✓', 'Tarefas'], ['#/agenda', '📅', 'Agenda'],
      pd.financeiro ? ['#/financeiro', '💰', 'Cobranças'] : null, pd.usuarios ? ['#/crm', '📈', 'CRM'] : null
    ].filter(Boolean).map(([href, ico, nome]) => h('a', { class: 'ini-rap', href }, h('span', { class: 'ini-rap-ico', 'aria-hidden': 'true' }, ico), h('span', {}, nome))));
    // 8.55: intimações recebidas esperando alguém resolver (aparece só quando há)
    const faixaCaixa = h('a', { class: 'ini-caixa', href: '#/prazos', hidden: true });
    api('intimacoes.caixa', { status: 'nao', busca: '', minhas: '', dias: 7 }).then(r => {
      const P = (r && r.placar) || {}; if (!P.nao) return;
      faixaCaixa.replaceChildren(h('span', { class: 'ini-caixa-ico', 'aria-hidden': 'true' }, '📥'),
        h('b', {}, `${P.nao} intimaç${P.nao === 1 ? 'ão' : 'ões'} para resolver`), P.nao_hoje ? h('span', {}, ` · ${P.nao_hoje} chegaram hoje`) : null,
        P.tratadas_hoje ? h('span', {}, ` · ${P.tratadas_hoje} resolvidas hoje`) : null, h('span', { class: 'ini-caixa-ir' }, 'Resolver →'));
      faixaCaixa.hidden = false;
    }).catch(() => {});
    if (secretaria) {
      // 8.68 (prévia "2b" aprovada pela usuária em 30/11): resumo curto em cima (cada linha leva ao bloco) e, embaixo, as listas com UM botão
      // por linha: audiências de hoje, próximos 7 dias com os avisos, cobranças (vencem hoje / em atraso), assinatura aguardando, aniversários.
      const ir = id => ev => { ev.preventDefault(); const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
      const resumo = [];
      const R = (chip, cls, txt, id) => resumo.push(h('div', { class: 'oqf-linha mini' }, h('span', { class: 'oqf-chip ' + (cls || '') }, chip), h('span', { class: 'oqf-txt' }, txt), h('a', { href: '#', onclick: ir(id) }, 'ver ↓')));
      const hojeSemAviso = audHoje.filter(a => a.devido).length;
      if (audHoje.length) R('Hoje', hojeSemAviso ? 'vermelho' : '', `${audHoje.length} audiência${audHoje.length > 1 ? 's' : ''}/perícia${audHoje.length > 1 ? 's' : ''} hoje` + (hojeSemAviso ? ` · ${hojeSemAviso} sem o aviso do dia` : ' · avisados'), 'sec-hoje');
      const semanaAv = audSemana.filter(a => a.devido).length + (ext.audNovas || []).filter(a => a.data > isoSoma(hoje, 7)).length;
      if (semanaAv) R('Avisar', 'ambar', `${semanaAv} aviso${semanaAv > 1 ? 's' : ''} de audiência para mandar`, 'sec-semana');
      if (ext.cobrancas.length) R('Cobrar', naoPagos.length ? 'vermelho' : '', [cobHoje.length ? `${cobHoje.length} vence${cobHoje.length > 1 ? 'm' : ''} hoje` : '', naoPagos.length ? `${naoPagos.length} em atraso` : ''].filter(Boolean).join(' · '), 'sec-cob');
      const nAss = h('span', { class: 'oqf-txt' }, 'carregando…');
      const linhaAss = h('div', { class: 'oqf-linha mini', hidden: true }, h('span', { class: 'oqf-chip' }, 'Assinar'), nAss, h('a', { href: '#', onclick: ir('sec-assin') }, 'ver ↓'));
      resumo.push(linhaAss);
      if (ext.aniversarios.length) R('Parabéns', '', `${ext.aniversarios.length} aniversariante${ext.aniversarios.length > 1 ? 's' : ''} hoje`, 'sec-niver');
      if (faltaRes) R('Resultado', '', `${faltaRes} audiência${faltaRes > 1 ? 's' : ''} sem o resultado anotado`, 'sec-res');
      const vazioRes = h('p', { class: 'oqf-vazio' + (resumo.length > 1 ? ' oculto' : '') }, '✓ Nada urgente agora.');
      const blocoResumo = h('section', { class: 'oqf oqf-mini' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'O que fazer agora'), h('span', {}, 'resumo · os detalhes estão logo abaixo')), resumo, vazioRes);
      const agHoje = deHoje.map(e => h('li', { onclick: () => { location.hash = '#/agenda?visao=dia'; } }, h('b', {}, hora(e)), h('span', {}, e.titulo, h('small', {}, [NOME_CURTO[e.agenda] || e.agenda, e.local].filter(Boolean).join(' · ')))));
      const blocoAg = h('section', { class: 'oqf-lado' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'Hoje na agenda'), h('a', { href: '#/agenda' }, 'abrir a agenda')),
        agHoje.length ? h('ul', { class: 'oqf-ag' }, agHoje.slice(0, 6)) : h('p', { class: 'peq' }, ag ? 'Agenda livre hoje.' : 'Carregando a agenda…'));
      const cartao = (id, titulo, link, rotLink, corpo) => h('section', { class: 'sec-bloco', id }, h('div', { class: 'oqf-cab' }, h('h2', {}, titulo), link ? h('a', { href: link }, rotLink) : null), corpo);
      const linhaAt = (a, dia) => h('div', { class: 'sec-linha' },
        h('div', { class: 'sec-quando' }, dia ? h('b', {}, a.hora || '—') : [h('b', {}, dataBR(a.data).slice(0, 5)), h('small', {}, a.hora ? a.hora.replace(':00', 'h') : '')]),
        h('div', { class: 'sec-oque', onclick: () => { location.hash = '#/audiencias'; } }, `${NOME_A[a.tipo] || 'Audiência'} — ${a.cliente || a.titulo || 'cliente a identificar'}`,
          h('small', {}, [a.modo === 'online' ? 'online' : a.modo === 'presencial' ? 'presencial' : '', a.numero, a.tipo === 'instrucao' ? (a.testemunhas && a.testemunhas.length ? a.testemunhas.length + ' testemunha(s)' : 'testemunhas não anotadas') : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'sec-acao' }, a.avisos ? chipsAvisosAto(a, rota) : null));
      const semanaLista = audSemana.concat((ext.audNovas || []).filter(a => a.data > isoSoma(hoje, 7))).sort((x, y) => (x.data + x.hora) < (y.data + y.hora) ? -1 : 1);
      const blocoHojeA = cartao('sec-hoje', '⚖ Audiências e perícias de hoje', '#/audiencias', 'todas',
        audHoje.length ? h('div', {}, audHoje.map(a => linhaAt(a, true))) : h('p', { class: 'peq sec-vazio' }, 'Nenhuma audiência ou perícia hoje.'));
      const blocoSemana = cartao('sec-semana', '📅 Próximos dias — avisos ao cliente', '#/audiencias', 'audiências',
        semanaLista.length ? h('div', {}, semanaLista.slice(0, 12).map(a => linhaAt(a, false)), audSemData.length ? h('div', { class: 'sec-linha' }, h('div', { class: 'sec-quando' }, h('b', {}, '—')), h('div', { class: 'sec-oque' }, `${audSemData.length} designada${audSemData.length > 1 ? 's' : ''} sem a data no aviso`, h('small', {}, 'abrir o processo no tribunal e lançar a data')), h('div', { class: 'sec-acao' }, h('a', { class: 'btn mini', href: '#/audiencias' }, 'Lançar'))) : null)
          : h('p', { class: 'peq sec-vazio' }, 'Nenhuma audiência nos próximos dias.'));
      const linhaC = x => h('div', { class: 'sec-linha' }, h('div', { class: 'sec-oque', onclick: () => { if (x.cliente_id) location.hash = '#/cliente/' + x.cliente_id; } }, x.cliente,
          h('small', {}, [x.numero ? x.numero + 'ª parcela' : 'parcela', x.valor !== null && x.valor !== undefined ? reais(+x.valor) : '', x.dias > 0 ? x.dias + ' dias em atraso' : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'sec-acao' }, cobrar(x) ? botaoAvisar(cobrar(x), x.dias === 0 ? 'Lembrar' : 'Cobrar', x.avisado_em ? { em: x.avisado_em, por: x.avisado_por } : null, () => registrarWhats({ cliente: x.cliente }, 'cobrança', x.chave)) : h('span', { class: 'peq' }, 'sem telefone')));
      const blocoCob = cartao('sec-cob', '💬 Cobranças', pode.financeiro ? '#/financeiro' : null, 'todas',
        ext.cobrancas.length ? h('div', {}, cobHoje.length ? h('div', { class: 'sec-grupo' }, `Vencem hoje · ${cobHoje.length}`) : null, cobHoje.map(linhaC),
          naoPagos.length ? h('div', { class: 'sec-grupo vermelho' }, `Em atraso · ${naoPagos.length}`) : null, naoPagos.slice(0, 8).map(linhaC),
          naoPagos.length > 8 ? h('p', { class: 'peq sec-vazio' }, `+ ${naoPagos.length - 8} em atraso · `, h('a', { href: '#/financeiro?ver=atrasadas' }, 'ver todas')) : null)
          : h('p', { class: 'peq sec-vazio' }, 'Nenhuma parcela vencendo hoje ou em atraso. 👏'));
      const corpoAss = h('div', {}, h('p', { class: 'peq sec-vazio' }, 'Carregando…'));
      const zapA = c => { let tel = telefoneWhats(c.telefone || ''); if (!tel) return null; if (tel.length <= 11) tel = '55' + tel;
        return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(`Olá, ${nomeProprioJS(String(c.cliente).split(' ')[0])}! Aqui é do escritório ${NOME_ESC()}. Ficou faltando a assinatura ${/contrat/i.test(c.documentos || '') && /procura/i.test(c.documentos || '') ? 'da procuração e do contrato' : /contrat/i.test(c.documentos || '') ? 'do contrato' : 'da procuração'} para darmos andamento ao seu caso. Conseguiu ver? Se tiver alguma dúvida, é só nos chamar.`); };
      api('documentos.assinaturas', {}).then(l => {
        l = (l || []).slice().sort((a, b) => b.dias - a.dias);
        if (l.length) { nAss.textContent = `${l.length} cliente${l.length > 1 ? 's' : ''} esperando assinatura` + (l.some(a => a.dias >= 7) ? ` · ${l.filter(a => a.dias >= 7).length} há 7+ dias` : ''); linhaAss.hidden = false; vazioRes.classList.add('oculto'); }
        corpoAss.replaceChildren(...(l.length ? l.slice(0, 10).map(c => h('div', { class: 'sec-linha' },
          h('span', { class: 'oqf-chip ' + (c.dias >= 7 ? 'vermelho' : '') }, c.dias + (c.dias === 1 ? ' dia' : ' dias')),
          h('div', { class: 'sec-oque', onclick: () => { location.hash = '#/cliente/' + c.cliente_id; } }, c.cliente || 'cliente', h('small', {}, [c.documentos, c.tipo_acao].filter(Boolean).join(' · '))),
          h('div', { class: 'sec-acao' }, zapA(c) ? botaoAvisar(zapA(c), 'Lembrar', c.avisado_em ? { em: c.avisado_em, por: c.avisado_por } : null, () => registrarWhats({ cliente: c.cliente }, 'assinatura', c.chave)) : h('span', { class: 'peq' }, 'sem telefone'))))
          : [h('p', { class: 'peq sec-vazio' }, 'Ninguém esperando assinatura. 👏')]),
          l.length > 10 ? h('p', { class: 'peq sec-vazio' }, `+ ${l.length - 10} · `, h('a', { href: '#/clientes?grupo=assinatura' }, 'ver todos')) : '');
      }).catch(() => corpoAss.replaceChildren(h('p', { class: 'peq sec-vazio' }, 'Não carregou agora.')));
      const blocoAss = cartao('sec-assin', '✍ Assinatura aguardando', '#/clientes?grupo=assinatura', 'todos', corpoAss);
      const blocoNiver = cartao('sec-niver', '🎂 Aniversariantes de hoje', null, null,
        ext.aniversarios.length ? h('div', {}, ext.aniversarios.map(c => h('div', { class: 'sec-linha' }, h('div', { class: 'sec-oque', onclick: () => { location.hash = '#/cliente/' + c.id; } }, c.nome, h('small', {}, c.idade ? c.idade + ' anos' : '')),
          h('div', { class: 'sec-acao' }, parabens(c) ? botaoAvisar(parabens(c), 'Parabéns', c.avisado_em ? { em: c.avisado_em, por: c.avisado_por } : null, () => registrarWhats({ cliente: c.nome }, 'aniversário', c.chave)) : h('span', { class: 'peq' }, 'sem telefone')))))
          : h('p', { class: 'peq sec-vazio' }, 'Ninguém faz aniversário hoje.'));
      const blocoRes = cartao('sec-res', '⚖ Resultado das audiências', '#/audiencias', 'abrir Audiências',
        audRes.length ? h('div', {}, audRes.slice(0, 6).map(a => h('div', { class: 'sec-linha' }, h('div', { class: 'sec-quando' }, h('b', {}, dataBR(a.data).slice(0, 5))),
          h('div', { class: 'sec-oque', onclick: () => { location.hash = a.processo_id ? '#/processo/' + a.processo_id : '#/audiencias'; } }, a.cliente || 'cliente', h('small', {}, NOME_A[a.tipo] || 'Audiência')), h('div', { class: 'sec-acao' }, chipRes(a)))))
          : h('p', { class: 'peq sec-vazio' }, 'Nenhuma audiência nos últimos 14 dias.'));
      const minhasHoje = meu ? meu.minhas.filter(x => x.atrasada || (x.vence_em && x.vence_em <= hoje)).slice(0, 8) : [];
      const blocoTar = cartao('sec-tar', 'Minhas tarefas de hoje', '#/tarefas?quem=eu', 'todas',
        minhasHoje.length ? h('ul', { class: 'oqf-tar' }, minhasHoje.map(x => h('li', {}, h('span', {}, botaoConferido(x.tipo === 'prazo' ? 'prazo' : 'tarefa', x.id, 'Quem fez?', null, '✓')),
          h('a', { href: x.tipo === 'prazo' ? '#/prazo/' + x.id : '#/tarefas?quem=eu' }, x.titulo), h('small', {}, [x.atrasada ? 'atrasada' : 'hoje', x.cliente].filter(Boolean).join(' · ')))))
          : h('p', { class: 'peq sec-vazio' }, meu ? 'Nada com você para hoje. 🎉' : 'Carregando…'));
      const topo = h('div', { class: 'oqf-topo ini-topo' },
        h('div', {}, h('p', { class: 'oqf-data' }, hojeExtenso().replace(/^./, c => c.toUpperCase())), h('h1', {}, `${saudacao()}, ${r.usuario.nome || primeiroNome(r.usuario.nome)}`)),
        h('div', { class: 'barra' }, h('a', { class: 'btn sec', href: '#/cliente/novo' }, '+ Novo cliente'), h('a', { class: 'btn sec', href: '#/compromisso' }, '+ Compromisso')));
      mostrar(topo, h('div', { class: 'oqf-grade' }, blocoResumo, blocoAg),
        h('div', { class: 'sec-grade' }, blocoHojeA, blocoSemana, blocoCob, h('div', { class: 'sec-col' }, blocoAss, blocoNiver)),
        h('div', { class: 'sec-grade' }, blocoRes, blocoTar), pill);
      return;
    }
    if (!admin) {
      // 8.69 (pedido da usuária: "no mesmo estilo, e deixe destacado as tarefas"): Início das advogadas/estagiários — MINHAS TAREFAS em destaque
      // (anotar rápido, atrasadas / hoje / amanhã / próximos dias, ✓ de um clique), e ao lado o resumo, os meus prazos e a agenda de hoje.
      const eu = sessao.usuario.usuario, amanha = isoSoma(hoje, 1);
      const todas = meu ? meu.minhas : [];
      const tarefas = todas.filter(x => x.tipo !== 'prazo'), prazosMeus = todas.filter(x => x.tipo === 'prazo');
      const GR = [['Atrasadas', x => x.atrasada || (x.vence_em && x.vence_em < hoje), 'vermelho'], ['Hoje', x => x.vence_em === hoje, ''], ['Amanhã', x => x.vence_em === amanha, ''],
        ['Próximos dias', x => x.vence_em > amanha, ''], ['Sem data', x => !x.vence_em, '']];
      const usados = new Set();
      const linhaT = x => h('li', { class: 'mt-item' + (x.atrasada ? ' atrasada' : '') },
        h('span', { class: 'mt-check' }, botaoConferido('tarefa', x.id, 'Quem fez?', null, '✓')),
        h('a', { class: 'mt-txt', href: '#/tarefas?quem=eu' }, h('span', { class: 'mt-tit' }, chipTipo ? chipTipo(x.categoria, true) : null, ' ', x.titulo,
          x.prioridade === 'urgente' || x.prioridade === 'alta' ? h('span', { class: 'tag mini-tag pri-' + x.prioridade }, x.prioridade === 'urgente' ? 'Urgente' : 'Alta') : null),
          h('small', {}, [x.cliente, x.numero, (x.checklist || []).length ? `☑ ${(x.checklist || []).filter(i => i.ok).length}/${x.checklist.length}` : ''].filter(Boolean).join(' · '))),
        h('span', { class: 'mt-acao' }, x.ato ? botaoWhatsAto(x) : x.wa && MOTIVO_WA[x.wa] ? botaoWhatsTarefa(x) : null,
          x.vence_em ? h('span', { class: 'mt-data' + (x.atrasada ? ' vermelho' : '') }, x.vence_em === hoje ? 'hoje' : dataBR(x.vence_em).slice(0, 5)) : null));
      const grupos = GR.map(([nome, f, cls]) => { const l = tarefas.filter(x => !usados.has(x.id) && f(x)); l.forEach(x => usados.add(x.id)); return [nome, l, cls]; }).filter(g => g[1].length);
      const fAdd = h('form', { class: 'mt-add', novalidate: true },
        h('input', { name: 'titulo', placeholder: 'Anotar uma tarefa… (ex.: ligar para a Maria sobre os documentos)', maxlength: 200, 'aria-label': 'Nova tarefa' }),
        h('select', { name: 'quando', 'aria-label': 'Quando' }, [['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['semana', 'Esta semana'], ['', 'Sem data']].map(([v, t]) => h('option', { value: v }, t))),
        h('button', { type: 'submit', class: 'btn' }, 'Anotar'));
      fAdd.addEventListener('submit', async ev => {
        ev.preventDefault(); const titulo = fAdd.titulo.value.trim(); if (!titulo) { fAdd.titulo.focus(); return; }
        const q = fAdd.quando.value, vence = q === 'hoje' ? hoje : q === 'amanha' ? amanha : q === 'semana' ? isoSoma(hoje, 4) : '';
        fAdd.querySelector('button').disabled = true;
        try { await api('tarefas.salvar', { tarefa: { titulo, categoria: (typeof adivinharTipo === 'function' && adivinharTipo(titulo)) || 'outro', responsavel: eu, vence_em: vence, prioridade: 'normal', peso: 1 } }); avisar('Anotado ✓'); await apiFresco('eu.painel', {}).catch(() => null); rota(); }
        catch (e) { avisar(e.message, true); fAdd.querySelector('button').disabled = false; }
      });
      const nAtr = tarefas.filter(x => x.atrasada).length, nHj = tarefas.filter(x => x.vence_em === hoje).length;
      const blocoTarefas = h('section', { class: 'mt-bloco' },
        h('div', { class: 'mt-cab' }, h('div', {}, h('h2', {}, 'Minhas tarefas'), h('span', {}, `${tarefas.length} aberta${tarefas.length === 1 ? '' : 's'}` + (nAtr ? ` · ${nAtr} atrasada${nAtr > 1 ? 's' : ''}` : '') + (nHj ? ` · ${nHj} para hoje` : ''))),
          h('a', { href: '#/tarefas?quem=eu' }, 'abrir Tarefas →')),
        fAdd,
        grupos.length ? grupos.map(([nome, l, cls], gi) => {
          const lista = h('ul', { class: 'mt-lista' }, l.slice(0, gi < 3 ? 30 : 0).map(linhaT));
          if (gi < 3) return [h('div', { class: 'mt-grupo ' + cls }, nome + ' · ' + l.length), lista];
          const d = h('details', { class: 'mt-rec' }, h('summary', { class: 'mt-grupo' }, nome + ' · ' + l.length, h('span', {}, ' mostrar')));
          d.addEventListener('toggle', () => { if (d.open && !d.dataset.ok) { d.dataset.ok = '1'; d.append(h('ul', { class: 'mt-lista' }, l.slice(0, 40).map(linhaT))); } });
          return d;
        }) : h('p', { class: 'mt-vazio' }, meu ? '✓ Nenhuma tarefa com você. Anote acima o que precisa fazer.' : tardes.length ? 'Carregando as suas tarefas…' : 'Não carregou agora: aperte F5.'));
      // resumo pequeno ao lado
      const resumo = [];
      const R = (chip, cls, txt, href) => resumo.push(h('a', { class: 'oqf-linha mini', href }, h('span', { class: 'oqf-chip ' + (cls || '') }, chip), h('span', { class: 'oqf-txt' }, txt), h('span', { class: 'oqf-ir' }, '›')));
      const pzAtr = prazosMeus.filter(x => x.atrasada).length, pzHoje = prazosMeus.filter(x => x.vence_em === hoje).length;
      if (pzAtr) R('Vencido', 'vermelho', `${pzAtr} prazo${pzAtr > 1 ? 's' : ''} meu${pzAtr > 1 ? 's' : ''} vencido${pzAtr > 1 ? 's' : ''}`, '#/prazos?ver=meus');
      if (pzHoje) R('Hoje', 'vermelho', `${pzHoje} prazo${pzHoje > 1 ? 's vencem' : ' vence'} hoje`, '#/prazos?ver=meus');
      if (meu && meu.iniciais) R('Inicial', '', `${meu.iniciais} ${meu.iniciais > 1 ? 'petições iniciais' : 'petição inicial'} comigo`, '#/processos');
      if (meu && meu.esperando) R('OK', '', `${meu.esperando} feito${meu.esperando > 1 ? 's' : ''} esperando o OK`, '#/tarefas?quem=eu');
      const nIx = h('span', { class: 'oqf-txt' }, '');
      const linhaIx = h('a', { class: 'oqf-linha mini', href: '#/prazos?minhas=1', hidden: true }, h('span', { class: 'oqf-chip ambar' }, 'Intimações'), nIx, h('span', { class: 'oqf-ir' }, '›'));
      resumo.unshift(linhaIx);
      api('intimacoes.caixa', { status: 'hoje', busca: '', minhas: 1, dias: 7 }).then(cx => { const P = (cx && cx.placar) || {}; const n = (P.hoje || 0) + (P.proximos || 0);
        if (n) { nIx.textContent = `${n} intimaç${n === 1 ? 'ão' : 'ões'} para resolver`; linhaIx.hidden = false; vz.classList.add('oculto'); } }).catch(() => {});
      const vz = h('p', { class: 'oqf-vazio' + (resumo.length > 1 ? ' oculto' : '') }, '✓ Nada urgente agora.');
      const blocoResumo = h('section', { class: 'oqf oqf-mini' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'O que fazer agora')), resumo, vz);
      const proxPz = prazosMeus.slice().sort((a, b) => (a.vence_em || '9') < (b.vence_em || '9') ? -1 : 1).slice(0, 6);
      const blocoPz = h('section', { class: 'oqf-lado' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'Meus prazos'), h('a', { href: '#/prazos?ver=meus' }, 'todos')),
        proxPz.length ? h('ul', { class: 'oqf-ag' }, proxPz.map(x => h('li', { onclick: () => { location.hash = '#/prazo/' + x.id; } },
          h('b', { class: x.atrasada ? 'vermelho' : '' }, x.vence_em ? dataBR(x.vence_em).slice(0, 5) : '—'), h('span', {}, x.titulo, h('small', {}, [x.cliente, x.numero].filter(Boolean).join(' · '))))))
          : h('p', { class: 'peq' }, meu ? 'Nenhum prazo com você.' : 'Carregando…'));
      const agHoje = deHoje.map(e => h('li', { onclick: () => { location.hash = '#/agenda?visao=dia'; } }, h('b', {}, hora(e)), h('span', {}, e.titulo, h('small', {}, [NOME_CURTO[e.agenda] || e.agenda, e.local].filter(Boolean).join(' · ')))));
      const blocoAg = h('section', { class: 'oqf-lado' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'Hoje na agenda'), h('a', { href: '#/agenda' }, 'abrir')),
        agHoje.length ? h('ul', { class: 'oqf-ag' }, agHoje.slice(0, 6)) : h('p', { class: 'peq' }, ag ? 'Agenda livre hoje.' : 'Carregando a agenda…'));
      const topo = h('div', { class: 'oqf-topo ini-topo' },
        h('div', {}, h('p', { class: 'oqf-data' }, hojeExtenso().replace(/^./, c => c.toUpperCase())), h('h1', {}, `${saudacao()}, ${primeiroNome(r.usuario.nome)}`)),
        h('div', { class: 'barra' }, h('a', { class: 'btn sec', href: '#/prazo/novo' }, '+ Novo prazo'), h('a', { class: 'btn sec', href: '#/cliente/novo' }, '+ Novo cliente')));
      mostrar(topo, h('div', { class: 'oqf-grade mt-grade' }, blocoTarefas, h('div', { class: 'oqf-col' }, blocoResumo, blocoPz, blocoAg)), blocoOQueFiz(), pill);
      return;
    }
    // 8.68 (aprovado pela usuária, prévia de 30/11): Início da administração = "O que fazer agora" em ordem de urgência, a agenda de hoje,
    // 4 números e as minhas tarefas. Cada linha tem UM botão; nada repetido; gráficos ficam em Relatórios.
    const ok = aguarda ? aguarda.length : 0;
    const linhas = [];
    const L = (chip, cls, tit, sub, rot, href) => linhas.push(linhaOQF(chip, cls, tit, sub, rot, href));
    if (pz.vencidos) L('Vencido', 'vermelho', `${pz.vencidos} prazo${pz.vencidos > 1 ? 's' : ''} vencido${pz.vencidos > 1 ? 's' : ''} sem baixa`, (pz.atrasados || []).slice(0, 2).map(z => (z.cliente || z.numero)).join(' · '), `Ver ${pz.vencidos > 1 ? 'os ' + pz.vencidos : ''}`.trim(), '#/prazos?ver=venc');
    if (fataisHoje.length) L('Hoje', 'vermelho', `${fataisHoje.length} prazo${fataisHoje.length > 1 ? 's vencem' : ' vence'} hoje`, [...new Set(fataisHoje.map(z => z.responsavel ? 'com ' + primeiroNome(z.responsavel) : 'SEM responsável'))].join(' · '), 'Ver', '#/prazos?ver=venc');
    if (ok) L('Seu OK', '', `${ok} ite${ok > 1 ? 'ns feitos' : 'm feito'} pela equipe espera${ok > 1 ? 'm' : ''} o seu OK`, 'prazos e intimações', 'Conferir', '#/prazos?st=aguardando_ok');
    const devidos = ext.audiencias.filter(a => a.devido);
    if (devidos.length) { const a0 = devidos[0]; L(a0.data === hoje ? 'Hoje' : 'Avisar', a0.data === hoje ? 'vermelho' : 'ambar', devidos.length === 1 ? `${NOME_A[a0.tipo] || 'Audiência'}${a0.hora ? ' ' + a0.hora : ''} — ${a0.cliente || 'cliente'}` : `${devidos.length} audiências com aviso ao cliente para mandar`, devidos.length === 1 ? 'aviso ao cliente ainda não mandado' : devidos.slice(0, 3).map(a => a.cliente || a.numero).join(' · '), 'Avisar', '#/audiencias?ver=avisar'); }
    if (audSemData.length) L('Sem data', 'ambar', `${audSemData.length} audiência${audSemData.length > 1 ? 's' : ''}/perícia${audSemData.length > 1 ? 's' : ''} sem a data no aviso`, 'abrir o processo no tribunal e lançar a data', 'Lançar', '#/audiencias');
    if (faltaRes) L('Resultado', '', `${faltaRes} audiência${faltaRes > 1 ? 's' : ''} sem o resultado anotado`, 'fechou acordo? redesignada?', 'Anotar', '#/audiencias');
    if (naoPagos.length) L('Cobrar', '', `${naoPagos.length} parcela${naoPagos.length > 1 ? 's' : ''} em atraso`, pode.financeiro ? reais(naoPagos.reduce((x, c) => x + (+c.valor || 0), 0)) + ' no total' : '', 'Cobrar', '#/financeiro?ver=atrasadas');
    if (esp.assinatura.length) L('Assinatura', '', `${esp.assinatura.length} cliente${esp.assinatura.length > 1 ? 's' : ''} sem assinar há ${esp.assinDias || 7}+ dias`, esp.assinatura.slice(0, 3).map(x => x.cliente).join(' · '), 'Ver', '#/clientes?grupo=assinatura');
    if (esp.iniciais.length) L('Parada', '', `${esp.iniciais.length} ${esp.iniciais.length > 1 ? 'petições iniciais paradas' : 'petição inicial parada'} há ${esp.inicialDias || 10}+ dias`, esp.iniciais.slice(0, 3).map(x => x.cliente).join(' · '), 'Ver', '#/processos');
    const listaOQF = h('div', { class: 'oqf-lista' }, linhas);
    const vazioOQF = h('p', { class: 'oqf-vazio' + (linhas.length ? ' oculto' : '') }, '✓ Nada urgente agora.');
    const oqf = h('section', { class: 'oqf' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'O que fazer agora'), h('span', {}, 'em ordem de urgência')), listaOQF, vazioOQF);
    // intimações para resolver: entra logo depois dos prazos quando chegar
    api('intimacoes.caixa', { status: 'nao', busca: '', minhas: '', dias: 7 }).then(cx => {
      const P = (cx && cx.placar) || {}; const n = (P.hoje || 0) || P.nao || 0; if (!n) return;
      const el = linhaOQF('Intimações', 'ambar', `${n} intimaç${n === 1 ? 'ão' : 'ões'} para resolver hoje`, P.proximos ? `e ${P.proximos} nos próximos dias` : '', 'Resolver', '#/prazos');
      const ref = listaOQF.children[fataisHoje.length && pz.vencidos ? 2 : (fataisHoje.length || pz.vencidos) ? 1 : 0];
      listaOQF.insertBefore(el, ref || null); vazioOQF.classList.add('oculto');
    }).catch(() => {});
    const agHoje = deHoje.map(e => h('li', { onclick: () => { location.hash = '#/agenda?visao=dia'; } }, h('b', {}, hora(e)), h('span', {}, e.titulo, h('small', {}, [NOME_CURTO[e.agenda] || e.agenda, e.local].filter(Boolean).join(' · ')))));
    const blocoHoje = h('section', { class: 'oqf-lado' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'Hoje na agenda'), h('a', { href: '#/agenda' }, 'abrir a agenda')),
      agHoje.length ? h('ul', { class: 'oqf-ag' }, agHoje.slice(0, 6)) : h('p', { class: 'peq' }, ag ? 'Agenda livre hoje.' : 'Carregando a agenda…'));
    const recMes = (r.financeiro && r.financeiro.aReceberMes) || null;
    const nums = h('section', { class: 'oqf-lado oqf-nums' },
      h('a', { href: '#/prazos' }, h('b', {}, String(pz.abertos || 0)), h('span', {}, 'prazos abertos')),
      h('a', { href: '#/audiencias' }, h('b', {}, String(ext.audiencias.length)), h('span', {}, 'audiências na semana')),
      h('a', { href: '#/tarefas' }, h('b', {}, String(meu ? (meu.hoje || 0) : 0)), h('span', {}, 'tarefas suas hoje')),
      h('a', { href: '#/processos' }, h('b', {}, String(t.processos)), h('span', {}, 'processos ativos')));
    void recMes;
    const aniv = ext.aniversarios.length ? h('section', { class: 'oqf-lado' }, h('div', { class: 'oqf-cab' }, h('h2', {}, '🎂 Aniversário hoje')),
      h('ul', { class: 'oqf-ag' }, ext.aniversarios.slice(0, 4).map(c => h('li', {}, h('span', {}, c.nome), parabens(c) ? botaoAvisar(parabens(c), 'Parabéns', c.avisado_em ? { em: c.avisado_em, por: c.avisado_por } : null, () => registrarWhats({ cliente: c.nome }, 'aniversário', c.chave)) : null)))) : null;
    const minhasHoje = meu ? meu.minhas.filter(x => x.atrasada || (x.vence_em && x.vence_em <= hoje)).slice(0, 8) : [];
    const blocoMinhasHoje = h('section', { class: 'oqf' }, h('div', { class: 'oqf-cab' }, h('h2', {}, 'Minhas tarefas de hoje'), h('a', { href: '#/tarefas?quem=eu' }, 'todas as tarefas')),
      minhasHoje.length ? h('ul', { class: 'oqf-tar' }, minhasHoje.map(x => h('li', {},
        h('span', { onclick: ev => ev.stopPropagation() }, botaoConferido(x.tipo === 'prazo' ? 'prazo' : 'tarefa', x.id, 'Quem fez?', null, '✓')),
        h('a', { href: x.tipo === 'prazo' ? '#/prazo/' + x.id : '#/tarefas?quem=eu' }, x.titulo), h('small', {}, [x.atrasada ? 'atrasada' : 'hoje', x.cliente].filter(Boolean).join(' · ')))))
        : h('p', { class: 'peq' }, meu ? 'Nada com você para hoje. 🎉' : 'Carregando…'));
    const topo = h('div', { class: 'oqf-topo ini-topo' },
      h('div', {}, h('p', { class: 'oqf-data' }, hojeExtenso().replace(/^./, c => c.toUpperCase())), h('h1', {}, `${saudacao()}, ${r.usuario.nome && /julian/i.test(r.usuario.nome) ? 'Dra. Júlian' : primeiroNome(r.usuario.nome)}`)),
      h('div', { class: 'barra' }, h('a', { class: 'btn sec', href: '#/cliente/novo' }, '+ Novo cliente'), h('a', { class: 'btn sec', href: '#/prazo/novo' }, '+ Novo prazo')));
    mostrar(topo, h('div', { class: 'oqf-grade' }, oqf, h('div', { class: 'oqf-col' }, blocoHoje, nums, aniv)), blocoMinhasHoje, pill);
    void hero; void rapidos; void faixaCaixa; void blocoPrazos; void blocoCobrancas; void agMini; void acoes; void blocoMeuDia; void blocoAudNovas; void blocoAudiencias; void blocoAudHoje; void blocoResultados; void blocoEsperando;
  }
  /** 8.68: uma linha do "O que fazer agora" (etiqueta, o que é, detalhe e UM botão). */
  function linhaOQF(chip, cls, tit, sub, rot, href) {
    return h('div', { class: 'oqf-linha' }, h('span', { class: 'oqf-chip ' + (cls || '') }, chip),
      h('div', { class: 'oqf-txt' }, h('b', {}, tit), sub ? h('small', {}, sub) : null), h('a', { class: 'btn', href }, rot));
  }

  /** 8.53 (pedido da usuária: "uma demanda do que já foi feito, para a pessoa ver o que ELA fez; no Início, bonito"): o relatório da própria
   *  pessoa — Hoje | Semana | Mês, quantas tarefas e prazos terminou, por TIPO (cores das tarefas), quantos no prazo e a lista. Busca sozinho. */
  function blocoOQueFiz() {
    const eu = sessao.usuario.usuario, euNome = sessao.usuario.nome || '';
    let per = 'semana'; try { per = localStorage.getItem('fiz_per') || 'semana'; } catch (e) { /* ok */ }
    const corpo = h('div', { class: 'fiz-corpo' }, h('p', { class: 'peq' }, 'Carregando o que você fez…'));
    const seg = h('div', { class: 'fiz-seg', role: 'group', 'aria-label': 'Período' });
    const caixa = h('section', { class: 'caixa fiz' }, h('div', { class: 'fiz-topo' }, h('h2', {}, '✅ O que eu fiz'), seg), corpo);
    let dados = null;
    const desenhar = () => {
      seg.replaceChildren(...[['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês']].map(([v, t]) => h('button', { type: 'button', class: 'seg' + (per === v ? ' ativo' : ''), 'aria-pressed': String(per === v),
        onclick: () => { per = v; try { localStorage.setItem('fiz_per', v); } catch (e) { /* ok */ } desenhar(); } }, t)));
      if (!dados) return;
      const hoje = dados.hoje, d = new Date(hoje + 'T12:00:00');
      const ini = per === 'hoje' ? hoje : per === 'mes' ? hoje.slice(0, 8) + '01' : isoSoma(hoje, -((d.getDay() + 6) % 7));
      const meus = (dados.itens || []).filter(x => /protocolado|concluido/.test(x.etapa) && x.concluida_em && diaLocal(x.concluida_em) >= ini &&
        (x.concluida_por === eu || (euNome && x.concluida_por === euNome))).sort((a, b) => a.concluida_em < b.concluida_em ? 1 : -1);
      const noPrazo = meus.filter(x => x.no_prazo).length;
      const porTipo = {}; meus.forEach(x => { const c = x.categoria || 'outro'; porTipo[c] = (porTipo[c] || 0) + 1; });
      const nomePer = per === 'hoje' ? 'hoje' : per === 'mes' ? 'neste mês' : 'nesta semana';
      corpo.replaceChildren(
        h('div', { class: 'fiz-num' }, h('b', {}, String(meus.length)), h('span', {}, (meus.length === 1 ? 'tarefa / prazo feito ' : 'tarefas e prazos feitos ') + nomePer),
          meus.length ? h('span', { class: 'tag mini-tag ' + (noPrazo === meus.length ? 'ok' : 'atencao') }, `${noPrazo} no prazo`) : null),
        meus.length ? h('div', { class: 'fiz-tipos' }, TIPOS_T.filter(t => porTipo[t[0]]).map(t => h('span', { class: 'tt-chip tt-' + t[0] }, t[1] + ' ' + t[2] + ' ', h('b', {}, String(porTipo[t[0]])))))
          : h('p', { class: 'peq' }, per === 'hoje' ? 'Ainda nada hoje. Quando terminar algo, marque ✓ em Tarefas ou "✓ Feito" no prazo: aparece aqui.' : 'Nada marcado como feito ' + nomePer + '.'),
        meus.length ? h('ul', { class: 'fiz-lista' }, meus.slice(0, 8).map(x => h('li', { onclick: () => { location.hash = x.tipo === 'prazo' ? '#/prazo/' + x.id : '#/tarefas?ver=lista'; } },
          chipTipo(x.categoria, true), h('span', { class: 'fiz-tit' }, x.titulo, x.cliente ? h('small', {}, ' · ' + x.cliente) : null),
          h('time', {}, new Date(x.concluida_em).toLocaleString('pt-BR', per === 'hoje' ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit' }))))) : null,
        meus.length > 8 ? h('a', { class: 'peq fiz-mais', href: '#/tarefas?ver=lista' }, `ver todas as ${meus.length} em Tarefas →`) : null);
    };
    desenhar();
    api('tarefas.listar', { dias: 31 }).then(r => { dados = r; desenhar(); }).catch(e => { corpo.replaceChildren(h('p', { class: 'peq' }, 'Não deu para carregar agora: ' + e.message)); });
    return caixa;
  }
  /** 8.25 (pedido da usuária): agenda PEQUENA no Início, em tabela (hoje · amanhã · 7 dias), que dá para minimizar (lembra a escolha). */
  function blocoAgendaMini() {
    let aberta = true; try { aberta = localStorage.getItem('inicio_agenda') !== 'fechada'; } catch (e) { /* ok */ }
    const resumo = h('span', { class: 'agm-resumo' }, 'carregando…');
    const corpo = h('div', { class: 'agm-corpo' }, h('p', { class: 'peq' }, 'Carregando a agenda…'));
    const det = h('details', { class: 'agm', open: aberta }, h('summary', {}, h('span', { class: 'agm-tit' }, '📅 Agenda'), resumo, h('a', { class: 'agm-link', href: '#/agenda', onclick: e => e.stopPropagation() }, 'abrir a agenda')), corpo);
    det.addEventListener('toggle', () => { try { localStorage.setItem('inicio_agenda', det.open ? 'aberta' : 'fechada'); } catch (e) { /* ok */ } });
    const hoje = hojeISO(), fim = isoSoma(hoje, 6), amanha = isoSoma(hoje, 1);
    api('agenda.listar', { inicio: hoje, fim }).then(dados => {
      const linhas = [];
      for (let d = hoje; d <= fim; d = isoSoma(d, 1)) itensDoDia({ eventos: semRepetidosAgenda(dados.eventos || []), prazos: [] }, d).forEach(it => linhas.push({ d, it }));
      const nHoje = linhas.filter(x => x.d === hoje).length, nAm = linhas.filter(x => x.d === amanha).length;
      resumo.textContent = `hoje ${nHoje} · amanhã ${nAm} · 7 dias ${linhas.length}`;
      const quando = d => d === hoje ? 'Hoje' : d === amanha ? 'Amanhã' : nomeDia(d);
      corpo.replaceChildren(linhas.length ? h('div', { class: 'rolar' }, h('table', { class: 'agm-tab' },
        h('thead', {}, h('tr', {}, ['Quando', 'Hora', 'O quê', 'Agenda'].map(t => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, linhas.slice(0, 12).map(({ d, it }) => h('tr', { class: d === hoje ? 'hoje' : '', tabindex: 0, onclick: () => detalheEvento({ ...it, quando: dataBR(d) + ' · ' + it.hora }) },
          h('td', {}, quando(d), h('small', {}, dataBR(d).slice(0, 5))), h('td', { class: 'num' }, it.hora),
          h('td', {}, h('span', { class: 'bolinha ' + it.cls }), it.titulo, it.local ? h('small', {}, it.local) : null), h('td', { class: 'peq' }, it.rotulo))))),
        linhas.length > 12 ? h('a', { class: 'peq', href: '#/agenda' }, `+ ${linhas.length - 12} na agenda`) : null)
        : h('p', { class: 'peq' }, 'Nada marcado nos próximos 7 dias.'));
    }).catch(() => { resumo.textContent = ''; corpo.replaceChildren(h('p', { class: 'peq' }, 'A agenda não respondeu agora. ', h('a', { href: '#/agenda' }, 'Abrir a agenda'))); });
    return det;
  }

  /** 8.10: "Precisa de ação agora" — fila curta no topo do Início: divergência de prazo, provisório vencendo, prazo sem ninguém,
      audiência sem horário ou sem aviso ao cliente. Cada linha diz quem cuida e a próxima ação. Carrega sozinho (não segura o Início). */
  function blocoAcoesAgora(admin, secretaria) {
    const caixa = h('section', { class: 'acoes-agora', hidden: true });
    const eu = sessao.usuario.usuario;
    const NIV = { risco: 'Prazo em risco', conferir: 'Conferir no tribunal', aviso: 'Avisar / organizar' };
    api('inicio.acoes', {}).then(r => {
      let itens = r.itens || [];
      if (!admin) itens = itens.filter(x => x.quem_us === eu || (x.tipo === 'semresp') || (secretaria && (x.tipo === 'aviso' || x.tipo === 'semhora' || x.tipo === 'testemunhas')));
      const nIntim = admin ? r.intimSemResp : 0;
      if (!itens.length && !nIntim) return;
      // 8.36.2 (pedido da usuária: "muito ruim… deixe bem menor"): uma linha com os totais por tipo; só os urgentes aparecem, até 3
      const grupoDe = x => x.tipo === 'aviso' ? ['avisar', 'audiência(s) para avisar o cliente', '#/audiencias']
        : x.tipo === 'testemunhas' ? ['test', 'instrução sem testemunhas', '#/audiencias']
        : x.tipo === 'semhora' ? ['hora', 'audiência(s) sem horário', '#/audiencias']
        : x.tipo === 'semresp' ? ['semresp', 'prazo(s) sem responsável', '#/prazos']
        : x.nivel === 'conferir' ? ['conf', 'prazo(s) para conferir no tribunal', '#/prazos?fila=conferir']
        : x.nivel === 'risco' ? ['risco', 'prazo(s) em risco', '#/prazos'] : ['outro', NIV[x.nivel] || 'outros', x.link];
      const grupos = {};
      itens.forEach(x => { const g = grupoDe(x); (grupos[g[0]] = grupos[g[0]] || { n: 0, rot: g[1], link: g[2], risco: false }).n++; if (x.nivel === 'risco') grupos[g[0]].risco = true; });
      if (nIntim) grupos.intim = { n: nIntim, rot: 'intimação(ões) sem responsável', link: '#/prazos', risco: false };
      const total = itens.length + (nIntim ? 1 : 0);
      const linhaMini = x => h('li', { class: 'acm-' + x.nivel, tabindex: 0, title: x.acao + (x.quem ? ' · ' + x.quem : ''), onclick: () => { location.hash = x.link; }, onkeydown: e => { if (e.key === 'Enter') location.hash = x.link; } },
        h('b', {}, x.titulo), h('span', { class: 'peq' }, ' · ' + x.sub + (x.quem ? ' · ' + x.quem : '')));
      const urgentes = itens.filter(x => x.nivel === 'risco');
      const todos = h('ul', { class: 'acm-lista', hidden: true }, itens.map(linhaMini));
      const ver = h('button', { type: 'button', class: 'acm-ver', onclick: () => { todos.hidden = !todos.hidden; ver.textContent = todos.hidden ? `ver todos (${total})` : 'esconder'; } }, `ver todos (${total})`);
      caixa.className = 'acoes-mini';
      caixa.replaceChildren(
        h('div', { class: 'acm-linha' }, h('span', { class: 'acm-tit' }, 'Precisa de ação'),
          Object.values(grupos).map(g => h('a', { class: 'acm-chip' + (g.risco ? ' risco' : ''), href: g.link }, h('b', {}, String(g.n)), ' ' + g.rot)),
          itens.length ? ver : null),
        urgentes.length ? h('ul', { class: 'acm-lista' }, urgentes.slice(0, 3).map(linhaMini)) : null,
        todos);
      caixa.hidden = false;
    }).catch(() => { /* Code.gs antigo: o Início segue sem o bloco */ });
    return caixa;
  }

  /* ---------- Assinatura de procuração/contrato (8.4.1): só depois de "✓ Assinado" o caso vai para Petição inicial ---------- */
  function cartaoAssinatura(a, depois) {
    const quando = a.gerado_em ? dataBR(a.gerado_em.slice(0, 10)) : '';
    const el = h('div', { class: 'assin-card' + (a.dias >= 7 ? ' atrasada' : '') },
      h('div', { class: 'assin-txt' }, h('strong', {}, a.cliente), h('div', { class: 'peq' }, a.documentos + (a.tipo_acao ? ' · ' + a.tipo_acao : '')),
        a.honorario ? h('div', { class: 'peq' }, '💰 ' + a.honorario + ' — entra no Financeiro ao assinar') : null,
        h('div', { class: 'peq' }, `gerado em ${quando}` + (a.dias ? ` · há ${a.dias} dia(s)` : ' · hoje') + (a.dias >= 7 ? ' · ⚠ lembrar o cliente' : ''))),
      h('div', { class: 'assin-acoes' },
        botao('✓ Assinado', ev => {
          // 8.39.7 (pedido da usuária): cliente que tem MAIS de uma ação (ex.: trabalhista e previdenciário) — marca as outras aqui e cada
          // uma ganha a sua petição inicial
          ev.stopPropagation();
          const marcadas = new Set();
          const chips = ['Trabalhista', 'Previdenciário', 'Cível', 'Família', 'Criminal'].map(ar => {
            const b = h('button', { type: 'button', class: 'chip-filtro', 'aria-pressed': 'false', onclick: () => { const on = !marcadas.has(ar); on ? marcadas.add(ar) : marcadas.delete(ar); b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); } }, '＋ ' + ar);
            return b;
          });
          // 8.55 (pedido da usuária): previdenciário pode começar pelo INSS (administrativo) — vai para a aba INSS, não para a petição inicial
          const prev = /previd|inss|benef|aposent|loas|aux[ií]lio/i.test(a.tipo_acao || '');
          const inssCk = prev ? h('input', { type: 'checkbox', checked: true }) : null;
          const inssLinha = prev ? h('label', { class: 'cx-check inss-ck' }, inssCk, ' Começa pelo INSS (pedido administrativo) — vai para a aba INSS. Desmarque se for direto à Justiça.') : null;
          const confirmar = botao('Confirmar: assinado', async ev2 => {
            ev2.target.disabled = true;
            try { const x = await api('documentos.assinatura', { id: a.id, acao: 'assinado', outras: [...marcadas], inss: inssCk && inssCk.checked ? 1 : '' });
              const outras = (x.outras || []).filter(o => !o.ja);
              if (x.inss_id) { avisar(`${a.cliente}: assinado. O caso foi para a aba INSS (pedido administrativo).`); el.replaceChildren(h('span', {}, '✓ Assinado — ', h('a', { href: '#/inss/' + x.inss_id }, 'abrir o pedido no INSS'))); if (depois) depois(); return; }
              avisar(`${a.cliente}: assinado. O caso foi para Processos › Petição inicial.` + (outras.length ? ` Também abri: ${outras.map(o => o.area).join(', ')}.` : '') + (x.lancados ? ` ${x.lancados} honorário(s) lançado(s) no Financeiro.` : ''));
              el.replaceChildren(h('span', {}, '✓ Assinado — ', h('a', { href: '#/processo/' + x.processo_id + '?avisar=1' }, 'abrir a petição inicial e avisar o cliente'),
                ...(x.outras || []).map(o => h('span', {}, ' · ', h('a', { href: '#/processo/' + o.id }, 'inicial ' + o.area))))); if (depois) depois(); }
            catch (e) { avisar(e.message, true); ev2.target.disabled = false; }
          }, 'mini');
          const caixa = h('div', { class: 'assin-outras' }, inssLinha, h('div', { class: 'peq' }, 'O cliente também vai ter outra ação? Marque (cada uma ganha a sua petição inicial). Se não, só confirme.'),
            h('div', { class: 'chips' }, chips), h('div', {}, confirmar, botao('Cancelar', () => caixa.remove(), 'mini sec')));
          el.querySelector('.assin-outras')?.remove(); el.append(caixa);
        }, 'mini'),
        botao('Não vai assinar', async ev => {
          ev.stopPropagation();
          if (!confirm(`${a.cliente} não vai assinar? O registro sai da lista (os arquivos continuam na pasta).`)) return;
          ev.target.disabled = true;
          try { await api('documentos.assinatura', { id: a.id, acao: 'desistiu' }); el.replaceChildren(h('span', { class: 'peq' }, 'Marcado: não vai assinar.')); avisar(`${a.cliente}: não vai assinar. Saiu da lista de aguardando.`); if (depois) depois(); else setTimeout(rota, 400); }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        }, 'mini sec')));
    return el;
  }
  function blocoAssinaturas(lista, titulo) {
    if (!lista || !lista.length) return null;
    return h('section', { class: 'caixa assin-bloco' }, h('h2', {}, titulo || `✍ Aguardando assinatura (${lista.length})`),
      h('p', { class: 'peq' }, 'Procurações e contratos gerados que o cliente ainda não assinou. Quando assinar, aperte "✓ Assinado": o caso vai para Processos › Petição inicial. Sem assinatura em 7 dias, o robô cria um lembrete.'),
      h('div', { class: 'assin-lista' }, lista.map(a => cartaoAssinatura(a))));
  }

  function saudacao() { const hr = new Date().getHours(); return hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite'; }
  function primeiroNome(n) { return String(n || '').split(' ')[0]; }
  function hojeExtenso() {
    return new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function tabela(cabecalho, itens, linha, clique, vazio, classe) {
    const corpo = itens.length
      ? itens.map(it => h('tr', { tabindex: 0, class: classe ? classe(it) : null, onclick: () => clique(it), onkeydown: e => { if (e.key === 'Enter') clique(it); } }, linha(it)))
      : [h('tr', {}, h('td', { class: 'vazio', colspan: cabecalho.length }, vazio))];
    return h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, cabecalho.map(c => h('th', { scope: 'col' }, c)))), h('tbody', {}, corpo));
  }

  /* ---------- clientes ---------- */

  /** Quadro largo (colunas de etapas): setas ◀ ▶ para andar para o lado, sem precisar da barra de rolagem. */
  function comSetas(quadro) {
    const passo = dir => () => quadro.scrollBy({ left: dir * Math.max(240, quadro.clientWidth * 0.8), behavior: 'smooth' });
    const esq = h('button', { type: 'button', class: 'seta-quadro esq', 'aria-label': 'Ver etapas anteriores', onclick: passo(-1) }, '‹');
    const dir = h('button', { type: 'button', class: 'seta-quadro dir', 'aria-label': 'Ver próximas etapas', onclick: passo(1) }, '›');
    const atualizar = () => { esq.hidden = quadro.scrollLeft <= 4; dir.hidden = quadro.scrollLeft + quadro.clientWidth >= quadro.scrollWidth - 4; };
    quadro.addEventListener('scroll', atualizar, { passive: true });
    setTimeout(atualizar, 50); window.addEventListener('resize', atualizar);
    return h('div', { class: 'quadro-com-setas' }, esq, quadro, dir);
  }

  /* ---------- Clientes e processos (uma aba, duas visões) ---------- */

  const semAcentoG = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  /** 8.10 (pedido da usuária): "toni" acha TONI e TONINHO, mas não ANTÔNIO nem quem só tem essas letras no meio.
      Cada palavra digitada precisa ser o COMEÇO de uma palavra do texto. Com números, compara os dígitos (CPF, telefone, nº do processo). */
  const palavrasComecam = (texto, busca) => {
    const ws = semAcentoG(busca).split(/[^a-z0-9]+/).filter(Boolean);
    if (!ws.length) return true;
    const ps = semAcentoG(texto).split(/[^a-z0-9]+/).filter(Boolean);
    return ws.every(w => ps.some(p => p.startsWith(w)));
  };
  const bateBusca = (texto, busca) => {
    const qd = String(busca || '').replace(/\D/g, '');
    if (qd.length >= 3 && /^[\d\s.\-/()]+$/.test(String(busca).trim())) return String(texto || '').replace(/\D/g, '').includes(qd);
    return palavrasComecam(texto, busca);
  };
  // caixas com lista (datalist): o navegador mostraria tudo que CONTÉM as letras; aqui a lista vira só quem começa com a palavra digitada
  const LISTAS_ORIG = new WeakMap();
  document.addEventListener('input', ev => {
    const inp = ev.target; const dl = inp && inp.list; if (!dl || inp.tagName !== 'INPUT') return;
    if (!LISTAS_ORIG.has(dl)) LISTAS_ORIG.set(dl, [...dl.options].map(o => [o.value, o.textContent]));
    const todas = LISTAS_ORIG.get(dl), q = inp.value.trim();
    const ok = q ? todas.filter(([v, t]) => v === inp.value || bateBusca(v + ' ' + (t || ''), q)).slice(0, 40) : todas.slice(0, 200);
    dl.replaceChildren(...ok.map(([v, t]) => { const o = document.createElement('option'); o.value = v; if (t) o.textContent = t; return o; }));
  }, true);
  function lembrarVisao(v) { try { localStorage.setItem('carteira_visao', v); } catch (e) { /* ok */ } }

  /** Cabeçalho comum: título, números, troca de visão (por cliente / por processo), botões e a busca única. */
  function cabCarteira(visao, o) {
    const ir = v => { lembrarVisao(v); location.hash = '#/' + v + (o.busca ? '?busca=' + encodeURIComponent(o.busca) : ''); };
    const form = h('form', { class: 'busca-grande', role: 'search' },
      h('span', { class: 'busca-ico', 'aria-hidden': 'true' }, '⌕'),
      h('input', { type: 'search', name: 'busca', value: o.busca || '', placeholder: visao === 'clientes' ? 'Buscar cliente por nome, CPF, telefone ou nº do processo' : 'Buscar processo por número, cliente, parte contrária ou vara', 'aria-label': visao === 'clientes' ? 'Buscar clientes' : 'Buscar processos' }),
      h('button', { type: 'submit', class: 'btn' }, 'Buscar'));
    form.addEventListener('submit', ev => { ev.preventDefault(); o.ir({ busca: form.busca.value.trim() }); });
    void ir;
    return [
      h('header', { class: 'carteira-topo' },
        h('div', { class: 'carteira-tit' },
          h('span', { class: 'carteira-kicker' }, visao === 'clientes' ? 'Carteira do escritório' : 'Processos e prazos'),
          h('h1', {}, visao === 'clientes' ? 'Clientes' : 'Processos'),
          h('p', {}, `${o.nCli} cliente${o.nCli === 1 ? '' : 's'} · ${o.nProc} processo${o.nProc === 1 ? '' : 's'}${o.nAjuizar ? ` · ${o.nAjuizar} petição(ões) inicial(is) a fazer` : ''}`)),
        h('div', { class: 'carteira-acoes' },
          visao === 'clientes' ? h('button', { type: 'button', class: 'btn dourado', onclick: () => { location.hash = '#/cliente/novo'; } }, '+ Novo cliente') : null,
          h('button', { type: 'button', class: visao === 'clientes' ? 'btn sec' : 'btn dourado', onclick: () => { location.hash = '#/processo/novo'; } }, '+ Novo processo'),
          h('button', { type: 'button', class: 'btn sec', title: 'Processos sem cliente e cadastros para completar', onclick: () => { location.hash = '#/organizar'; } }, '🔧 Organizar cadastros'))),
      h('section', { class: 'painel-busca carteira-busca' },
        form, o.filtros || null),
      faixaAssinaturas()
    ];
  }
  /** 8.6.0 (pedido da usuária): as observações do cliente aparecem onde se olha o cliente (processo, prazo, tarefa). */
  /** 8.13.1: anotação com várias linhas (ex.: transcrição de audiência/atendimento, separadas por " ⏎ "): 1ª linha à vista, o resto em "ver tudo". */
  function corpoNota(corpo) {
    const partes = String(corpo || '').split(/\s*⏎\s*/).filter((x, i) => x || i === 0);
    if (partes.length < 2) return corpo;
    return [h('div', { class: 'nota-l1' }, partes[0]), h('details', { class: 'nota-mais' }, h('summary', {}, /transcri/i.test(corpo) ? 'ver o resumo e a transcrição' : 'ver tudo'),
      partes.slice(1).map(p => h('div', { class: /^Transcrição:/.test(p) ? 'nota-rot' : '' }, p)))];
  }
  function notasDoCliente(clienteId) {
    const el = h('div');
    if (!clienteId) return el;
    api('clientes.obter', { id: clienteId }).then(r => {
      const obs = String((r && r.cliente && r.cliente.observacoes) || '').split('\n').filter(Boolean);
      if (!obs.length) return;
      el.replaceChildren(h('section', { class: 'caixa notas-cli' },
        h('div', { class: 'bloco-cab' }, h('h2', {}, '📝 Observações do cliente — ' + r.cliente.nome), h('a', { href: '#/cliente/' + clienteId }, 'abrir ficha')),
        h('ul', {}, obs.slice(0, 4).map(o => { const m = /^\[([^\]]+)\]\s*(.*)$/.exec(o); const t = (m ? m[2] : o).split(/\s*⏎\s*/)[0]; return h('li', {}, m ? [h('span', { class: 'peq' }, m[1] + ' '), t] : t); })),
        obs.length > 4 ? h('a', { class: 'peq', href: '#/cliente/' + clienteId }, `+ ${obs.length - 4} anotação(ões) na ficha`) : null));
    }).catch(() => {});
    return el;
  }
  /** Faixa em Clientes e Processos: procurações/contratos gerados que o cliente ainda não assinou. */
  function faixaAssinaturas() {
    const el = h('div');
    api('documentos.assinaturas', {}).then(l => {
      if (!l || !l.length) return;
      const velhas = l.filter(a => a.dias >= 7).length;
      el.replaceChildren(h('a', { class: 'faixa-assin' + (velhas ? ' atrasada' : ''), href: '#/clientes?grupo=assinatura' },
        h('strong', {}, `✍ ${l.length} cliente(s) com procuração/contrato aguardando assinatura`),
        h('span', {}, velhas ? ` · ${velhas} há mais de 7 dias — lembrar o cliente` : ' · ver e marcar "✓ Assinado"')));
    }).catch(() => {});
    return el;
  }

  /** 8.15: etapa de cada cliente (calculada no servidor: funil, assinatura e processos; muda sozinha). */
  const JORNADA = [['contato', 'Em atendimento · em conversa', '#5b6ee1'], ['cadastro', 'Em atendimento · cadastro enviado', '#7a4fc0'], ['cliente', 'Em atendimento · cadastro preenchido', '#a04fb0'],
    ['atendido', 'Em atendimento · consulta feita', '#1d8a8a'], ['proposta', 'Em atendimento · procuração e contrato enviados', '#c98a12'], ['inicial', 'Contrato assinado · petição inicial', '#1f8a4c'],
    ['andamento', 'Processo em andamento', '#17693a'], ['encerrado', 'Caso encerrado', '#6f6f76'], ['perdido', 'Não fechou', '#9aa0aa'], ['sem', 'Sem caso aberto', '#b9b4aa']];
  const NOME_JORNADA = Object.fromEntries(JORNADA.map(j => [j[0], j[1]])), COR_JORNADA = Object.fromEntries(JORNADA.map(j => [j[0], j[2]]));
  function seloJornada(j, mini) {
    if (!j) return null;
    const el = h('span', { class: 'selo-jornada' + (mini ? ' mini' : ''), title: 'Etapa do cliente (muda sozinha)' }, NOME_JORNADA[j] || j);
    el.style.setProperty('--cor', COR_JORNADA[j] || '#888'); return el;
  }
  /** 8.37: topo da tela Clientes — gráficos de fechamento (semana/mês), contratos por período e números da carteira. */
  function painelClientes(todos, procs, assins, params, ir) {
    const per = params.get('per') === 'mes' ? 'mes' : 'semana';
    const hoje = hojeISO(), dia = s => String(s || '').slice(0, 10);
    const inicioPer = d => { if (per === 'mes') return d.slice(0, 8) + '01'; const dt = new Date(d + 'T12:00:00Z'); dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7)); return dt.toISOString().slice(0, 10); };
    const ini = inicioPer(hoje);
    const noPer = d => d && d >= ini && d <= hoje;
    const fecharam = assins.filter(a => a.situacao === 'assinado' && noPer(dia(a.assinado_em))).length;
    const naoFecharam = assins.filter(a => /n[aã]o assinou|desist/i.test(a.situacao || '') && noPer(dia(a.assinado_em || a.gerado_em))).length;
    const aguardando = assins.filter(a => a.situacao === 'aguardando').length;
    const gerados = assins.filter(a => noPer(dia(a.gerado_em))).length;
    const taxa = fecharam + naoFecharam ? Math.round(fecharam * 100 / (fecharam + naoFecharam)) : null;
    const filtro = h('div', { class: 'seg-mini', role: 'group', 'aria-label': 'Período' },
      [['semana', 'Semana'], ['mes', 'Mês']].map(([v, t]) => h('button', { type: 'button', class: per === v ? 'on' : '', 'aria-pressed': String(per === v), onclick: () => ir({ per: v === 'semana' ? '' : v }) }, t)));
    const card1 = h('section', { class: 'pc-card pc-escuro' },
      h('header', {}, h('h3', {}, per === 'mes' ? 'Fechamentos do mês' : 'Fechamentos da semana'), filtro),
      grafCols([{ nome: 'Fecharam', valor: fecharam, cor: '#5FA37A' }, { nome: 'Não fecharam', valor: naoFecharam, cor: '#C4652F' }, { nome: 'Aguardando', valor: aguardando, cor: '#C9A46A', ir: () => ir({ grupo: 'assinatura' }) }], { alto: 150 }),
      h('p', { class: 'pc-rodape' }, taxa === null ? `${gerados} procuração/contrato gerado(s) no período` : `${taxa}% de fechamento · ${gerados} documento(s) gerado(s) no período`));
    // contratos assinados nas últimas 6 semanas (ou 6 meses)
    const periodos = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(ini + 'T12:00:00Z');
      if (per === 'mes') d.setUTCMonth(d.getUTCMonth() - i); else d.setUTCDate(d.getUTCDate() - 7 * i);
      const a = d.toISOString().slice(0, 10), e = new Date(d); if (per === 'mes') e.setUTCMonth(e.getUTCMonth() + 1); else e.setUTCDate(e.getUTCDate() + 7);
      const b = e.toISOString().slice(0, 10);
      periodos.push({ nome: per === 'mes' ? new Date(a + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '') : a.slice(8, 10) + '/' + a.slice(5, 7),
        valor: assins.filter(x => x.situacao === 'assinado' && dia(x.assinado_em) >= a && dia(x.assinado_em) < b).length, cor: i === 0 ? '#2A2622' : null });
    }
    const card2 = h('section', { class: 'pc-card' }, h('header', {}, h('h3', {}, per === 'mes' ? 'Contratos assinados · 6 meses' : 'Contratos assinados · 6 semanas')), grafCols(periodos, { alto: 150 }));
    const ativos = new Set(procs.filter(p => p.status !== 'arquivado' && p.cliente_id).map(p => p.cliente_id)).size;
    const num = (n, t, cls, f) => h(f ? 'button' : 'div', Object.assign({ class: 'pc-num ' + (cls || '') }, f ? { type: 'button', onclick: f } : {}), h('b', {}, String(n)), h('span', {}, t));
    const card3 = h('section', { class: 'pc-card pc-nums' }, h('header', {}, h('h3', {}, 'Carteira')),
      num(todos.length, 'clientes no total'),
      num(ativos, 'com processo em andamento', 'ok'),
      num(todos.filter(c => c.parc_atrasadas).length, 'com parcela atrasada', 'ruim', () => { location.hash = '#/financeiro?ver=atrasadas'; }),
      num(todos.filter(c => c.situacao && c.situacao !== 'completo').length, 'cadastros a completar', 'atencao', () => ir({ conferir: '1' })));
    return h('div', {},
      h('header', { class: 'px-topo' }, h('div', { class: 'px-tit' }, h('h1', {}, 'Clientes'), h('span', {}, `${todos.length} clientes · ${procs.length} processos`)),
        h('div', { class: 'px-topo-bts' }, h('a', { class: 'btn dourado', href: '#/cliente/novo' }, '+ Novo cliente'), h('a', { class: 'btn sec', href: '#/processo/novo' }, '+ Novo processo'), h('a', { class: 'btn sec', href: '#/organizar' }, '🔧 Organizar'))),
      h('div', { class: 'pc-grade' }, card1, card2, card3));
  }

  async function telaClientes(params) {
    carregando();
    const busca = params.get('busca') || '';
    const soConferir = params.get('conferir') === '1';
    const area = params.get('area') || '';
    const grupo = ['assinatura'].includes(params.get('grupo')) ? params.get('grupo') : '';
    const etapa = NOME_JORNADA[params.get('etapa')] ? params.get('etapa') : '';
    const limite = Math.max(100, parseInt(params.get('mais'), 10) || 100);
    lembrarVisao('clientes');
    const [todos, procs, assinsTodas] = await Promise.all([api('clientes.listar', {}), api('processos.listar', {}).catch(() => []), api('documentos.assinaturas', { todas: true }).catch(() => [])]);
    const assins = (assinsTodas || []).filter(a => a.situacao === 'aguardando');
    const aguarda = {}; (assins || []).forEach(a => { aguarda[a.cliente_id] = a; });
    const porCli = {};
    procs.forEach(p => { if (p.cliente_id) (porCli[p.cliente_id] = porCli[p.cliente_id] || []).push(p); });
    // busca única: dados do cliente ou de qualquer processo dele
    const q = semAcentoG(busca.trim()), qd = busca.replace(/\D/g, '');
    // 8.10: primeiro pelo NOME (cada palavra digitada = começo de uma palavra do nome); só se nenhum nome bater, procura em
    // cidade, área, parte contrária, vara e nº do processo — assim "toni" não traz gente que nada tem a ver com o nome
    const soDigitos = qd.length >= 3 && /^[\d\s.\-/()]+$/.test(busca.trim());
    const procBate = p => q && (soDigitos ? String(p.numero || '').replace(/\D/g, '').includes(qd) : palavrasComecam([p.parte_contraria, p.orgao, p.tribunal].join(' '), busca));
    const porNome = q && !soDigitos ? todos.filter(c => palavrasComecam(c.nome, busca)) : [];
    const cliBate = c => !q || (soDigitos
      ? (String(c.cpf_cnpj || '').replace(/\D/g, '').includes(qd) || String(c.telefone || '').replace(/\D/g, '').includes(qd) || (porCli[c.id] || []).some(procBate))
      : palavrasComecam([c.nome, c.cidade, c.area, c.tipo_acao].join(' '), busca) || (porCli[c.id] || []).some(procBate));
    let base = porNome.length ? porNome : todos.filter(cliBate);
    if (soConferir) base = base.filter(c => c.situacao !== 'completo');
    if (area) base = base.filter(c => (c.area || 'Sem área') === area);
    const contaEtapa = {}; base.forEach(c => { contaEtapa[c.jornada || 'sem'] = (contaEtapa[c.jornada || 'sem'] || 0) + 1; });
    const lista = (grupo === 'assinatura' ? base.filter(c => aguarda[c.id]) : base).filter(c => !etapa || (c.jornada || 'sem') === etapa);
    const nAssin = base.filter(c => aguarda[c.id]).length;
    const areas = [...new Set(todos.map(c => c.area || 'Sem área'))].sort();
    const aConferir = todos.filter(c => c.situacao !== 'completo').length;
    const ir = (mud) => {
      const qs = new URLSearchParams({ busca, area, grupo, etapa, conferir: soConferir ? '1' : '', per: params.get('per') || '', mais: '', ...mud });
      [...qs.keys()].forEach(k => { if (!qs.get(k)) qs.delete(k); });
      location.hash = '#/clientes' + (qs.toString() ? '?' + qs : '');
    };
    // 8.36 (pedido da usuária: "clientes muito poluído"): filtros numa linha só e lista em TABELA (estilo ADVBOX);
    // as observações e os chips de processo saíram da lista (estão na ficha, que abre ao clicar)
    const filtros = h('div', { class: 'filtros-linha cli-filtros' },
      h('div', { class: 'cli-grupos', role: 'group', 'aria-label': 'Grupo' },
        [['', 'Todos', base.length], ['assinatura', '✍ Aguardando assinatura', nAssin]].map(([v, nome, n]) =>
          h('button', { type: 'button', class: 'chip-filtro' + (grupo === v ? ' ativo' : ''), 'aria-pressed': String(grupo === v), onclick: () => ir({ grupo: v }) }, nome, h('span', { class: 'cb-n' }, String(n))))),
      h('label', { class: 'filtro-sel' }, 'Etapa', h('select', { onchange: e => ir({ etapa: e.target.value }) },
        h('option', { value: '' }, 'Todas'), JORNADA.filter(([id]) => contaEtapa[id]).map(([id, nome]) => h('option', { value: id, selected: etapa === id }, `${nome} (${contaEtapa[id]})`)))),
      h('label', { class: 'filtro-sel' }, 'Área', h('select', { onchange: e => ir({ area: e.target.value }) },
        h('option', { value: '' }, `Todas (${todos.length})`), areas.map(a => h('option', { value: a, selected: area === a }, a)))),
      h('label', { class: 'marcar' }, h('input', { type: 'checkbox', checked: soConferir, onchange: e => ir({ conferir: e.target.checked ? '1' : '' }) }), `Cadastros a completar (${aConferir})`),
      (busca || area || soConferir || grupo || etapa) ? h('button', { type: 'button', class: 'link escuro', onclick: () => { location.hash = '#/clientes'; } }, 'Limpar filtros') : null,
      (() => { const f = h('form', { class: 'busca-peq', role: 'search' }, h('span', { 'aria-hidden': 'true' }, '⌕'),
        h('input', { type: 'search', name: 'busca', value: busca, placeholder: 'Buscar cliente', 'aria-label': 'Buscar cliente por nome, CPF, telefone ou nº do processo' }));
        f.addEventListener('submit', ev => { ev.preventDefault(); ir({ busca: f.busca.value.trim() }); }); return f; })());

    const ORD = { contratado: 0, ajuizado: 1, andamento: 2, sentenca: 3, acordo: 3, homologacao: 3, recurso: 4, execucao: 5, extinto: 9 };
    const linha = c => {
      const ps = (porCli[c.id] || []).slice().sort((x, y) => (ORD[x.fase] ?? 2) - (ORD[y.fase] ?? 2));
      const ativos = ps.filter(p => p.status !== 'arquivado');
      const prox = ps.filter(p => p.proximo_ato_data && p.proximo_ato_data >= hojeISO()).sort((x, y) => x.proximo_ato_data < y.proximo_ato_data ? -1 : 1)[0];
      const ir1 = () => { location.hash = '#/cliente/' + c.id; };
      const p1 = ativos[0] || ps[0];
      return h('tr', { tabindex: '0', onclick: ir1, onkeydown: ev => { if (ev.key === 'Enter') ir1(); } },
        h('td', { class: 'ct-nome' }, h('span', { class: 'cli-ini' }, String(c.nome || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase()),
          h('span', {}, h('b', {}, c.nome), h('small', {}, [c.telefone, c.cidade].filter(Boolean).join(' · ') || (c.cpf_cnpj || '—')))),
        h('td', { class: 'ct-area' }, c.area || '—'),
        h('td', { class: 'ct-etapa' }, seloJornada(c.jornada, true),
          aguarda[c.id] ? h('span', { class: 'tag mini-tag ' + (aguarda[c.id].dias >= 7 ? 'urgente' : 'atencao') }, '✍ assinatura' + (aguarda[c.id].dias ? ` ${aguarda[c.id].dias}d` : '')) : null,
          c.situacao && c.situacao !== 'completo' ? h('span', { class: 'tag atencao mini-tag' }, 'cadastro incompleto') : null),
        h('td', { class: 'ct-proc' }, ps.length ? [h('b', {}, String(ativos.length || ps.length)), h('small', {}, p1 ? (p1.numero ? p1.numero.slice(0, 15) + '…' : 'a ajuizar') : '')] : h('span', { class: 'peq' }, '—')),
        h('td', { class: 'ct-prox' }, prox ? h('span', {}, atoComData(prox.proximo_ato || 'Ato', prox.proximo_ato_data)) : h('span', { class: 'peq' }, '—')),
        h('td', { class: 'ct-fin' }, c.parc_atrasadas ? h('span', { class: 'cb-chip atraso' }, `${c.parc_atrasadas} atrasada${c.parc_atrasadas === 1 ? '' : 's'}`)
          : c.parc_abertas ? h('span', { class: 'cb-chip ok' }, 'em dia') : h('span', { class: 'peq' }, '—')),
        h('td', { class: 'ct-seta', 'aria-hidden': 'true' }, '›'));
    };
    const nAjuizar = procs.filter(p => p.fase === 'contratado' && p.status !== 'arquivado').length;
    mostrar(
      // 8.37 (pedido da usuária): no topo um painel com gráficos (fecharam × não fecharam, filtro Semana/Mês pequeno DENTRO do gráfico),
      // ao lado os contratos por período e números da carteira; uma linha reta; os filtros numa linha com a busca PEQUENA; depois a lista
      painelClientes(todos, procs, assinsTodas || [], params, ir),
      h('hr', { class: 'px-linha' }),
      faixaAssinaturas(),
      filtros,
      grupo === 'assinatura' ? blocoAssinaturas((assins || []).filter(a => base.some(c => c.id === a.cliente_id)), '✍ Aguardando assinatura — marque quando o cliente assinar') : null,
      h('p', { class: 'peq contagem-lista' }, lista.length > limite ? `Mostrando ${limite} de ${lista.length}. Use a busca para achar mais rápido.` : `${lista.length} cliente${lista.length === 1 ? '' : 's'}${busca ? ' para "' + busca + '"' : ''}`),
      lista.length ? h('div', { class: 'cli-tab-caixa' }, h('table', { class: 'cli-tab' },
        h('thead', {}, h('tr', {}, ['Cliente', 'Área', 'Etapa', 'Processos', 'Próximo ato', 'Financeiro', ''].map(t => h('th', {}, t)))),
        h('tbody', {}, lista.slice(0, limite).map(linha))))
        : h('div', { class: 'caixa vazio-t' }, 'Nenhum cliente encontrado. ', busca ? h('a', { href: '#/processos?busca=' + encodeURIComponent(busca) }, 'Procurar nos processos') : null),
      lista.length > limite ? h('div', { class: 'acoes' }, botao(`Mostrar mais ${Math.min(100, lista.length - limite)}`, () => ir({ mais: String(limite + 100) }), 'sec')) : null);
  }

  const ESTADO_CIVIL = [['', '—'], ['solteiro(a)', 'Solteiro(a)'], ['casado(a)', 'Casado(a)'], ['união estável', 'União estável'],
    ['divorciado(a)', 'Divorciado(a)'], ['separado(a)', 'Separado(a)'], ['viúvo(a)', 'Viúvo(a)']];
  const AREAS = ['', 'Trabalhista', 'Previdenciário', 'Cível', 'Consumidor', 'Família', 'Criminal', 'Empresarial', 'Federal', 'Cobrança de honorários'].map(a => [a, a || '—']);

  /* ---------- gerar documentos (aba Modelos e ficha do cliente) ---------- */

  async function carregarModelos() {
    const r = await api('modelos.listar');
    if (Array.isArray(r)) throw new Error('Os modelos novos precisam da atualização do programa do Google: cole o Code.gs novo no Apps Script, rode "configurar" e implante uma nova versão.');
    return r;
  }

  const FORMAS_HON = [['percentual', 'Percentual (êxito)'], ['avista', 'Valor fixo à vista'], ['parcelado', 'Valor fixo parcelado'],
    ['misto', 'Fixo + percentual'], ['mensal', 'Mensal (assessoria)'], ['cadastrado', 'Usar honorário já cadastrado']];

  /* Escolha dos documentos: um botão abre a janela com categorias e busca. */
  const CATEGORIAS_DOC = [
    { id: 'procuracoes', nome: 'Procurações', ico: '⚖', desc: 'Ad judicia, filhos menores, inventário', tem: m => /^procuracao/.test(m.chave) },
    { id: 'contratos', nome: 'Contratos de honorários', ico: '✍', desc: 'Êxito, extrajudicial, mensal, INSS', tem: m => ['contrato', 'prestacao', 'assessoria', 'contrato_previdenciario'].includes(m.chave) },
    { id: 'declaracoes', nome: 'Declarações e termos', ico: '📝', desc: 'Justiça gratuita, residência, LGPD…', tem: m => ['hipossuficiencia', 'residencia', 'lgpd', 'comparecimento', 'isencao_irpf'].includes(m.chave) },
    { id: 'financeiro', nome: 'Recibos e cobrança', ico: '💰', desc: 'Recibo, promissórias, cobrança, execução', tem: m => ['recibo', 'cobranca', 'promissoria', 'execucao'].includes(m.chave) },
    { id: 'peticoes', nome: 'Petições', ico: '📄', desc: 'Precisam do nº do processo', tem: m => m.processo || /^Petições \(precisam/.test(m.grupo || '') },
    { id: 'outros', nome: 'Notificações e outros', ico: '✉', desc: 'Notificação e modelos do Drive', tem: () => true }
  ];

  function seletorDocumentos(modelos, marcados) {
    const semAcento = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const catDe = m => CATEGORIAS_DOC.find(c => c.tem(m)).id;
    const itens = modelos.map(m => {
      const cx = h('input', { type: 'checkbox', name: 'doc', value: m.chave, checked: marcados.includes(m.chave) });
      const el = h('label', { class: 'doc-op', 'data-cat': catDe(m) }, cx, h('span', { class: 'doc-op-txt' }, h('strong', {}, m.nome),
        h('span', { class: 'doc-op-tags' }, m.processo ? h('span', { class: 'tag mini-tag' }, 'precisa do nº') : null,
          m.escritorio ? h('span', { class: 'tag mini-tag' }, 'modelo do Drive') : null)));
      return { m, cx, el, cat: catDe(m), busca: semAcento(m.nome) };
    });
    const cats = CATEGORIAS_DOC.filter(c => itens.some(i => i.cat === c.id));
    let catAtual = cats[0] ? cats[0].id : '';

    const chips = h('div', { class: 'doc-chips' });
    const btAbrir = h('button', { type: 'button', class: 'btn doc-abrir' });
    const busca = h('input', { type: 'search', class: 'doc-busca', placeholder: 'Buscar documento… (ex.: procuração, recibo)', 'aria-label': 'Buscar documento' });
    const abas = h('div', { class: 'doc-abas', role: 'tablist' });
    const lista = h('div', { class: 'doc-lista' }, itens.map(i => i.el));
    const contador = h('span', { class: 'doc-conta' });
    const marcar = (chaves, so) => {
      itens.forEach(i => { if (so) i.cx.checked = chaves.includes(i.m.chave); else if (chaves.includes(i.m.chave)) i.cx.checked = true; });
      itens[0] && itens[0].cx.dispatchEvent(new Event('change', { bubbles: true }));
      resumo();
    };
    const janela = h('dialog', { class: 'dialogo doc-janela', 'aria-label': 'Escolher documentos' },
      h('div', { class: 'doc-jan-topo' }, h('h2', {}, 'Escolher documentos'), h('button', { type: 'button', class: 'doc-fechar', 'aria-label': 'Fechar', onclick: () => janela.close() }, '×')),
      busca,
      h('div', { class: 'doc-corpo' }, abas, lista),
      h('div', { class: 'doc-rodape' }, contador,
        h('button', { type: 'button', class: 'btn sec mini', onclick: () => marcar([], true) }, 'Limpar'),
        h('button', { type: 'button', class: 'btn', onclick: () => janela.close() }, 'Pronto')));

    function filtrar() {
      const q = semAcento(busca.value.trim());
      itens.forEach(i => { i.el.hidden = q ? !i.busca.includes(q) : i.cat !== catAtual; });
      abas.querySelectorAll('.doc-aba').forEach(b => { const on = !q && b.dataset.cat === catAtual; b.classList.toggle('ativa', on); b.setAttribute('aria-selected', on); });
    }
    function resumo() {
      const esc = itens.filter(i => i.cx.checked);
      btAbrir.replaceChildren(h('span', { 'aria-hidden': 'true' }, '📂 '), esc.length ? `Escolher documentos (${esc.length})` : 'Escolher documentos');
      contador.textContent = esc.length ? `${esc.length} selecionado${esc.length === 1 ? '' : 's'}` : 'Nenhum selecionado';
      chips.replaceChildren(...(esc.length ? esc.map(i => h('span', { class: 'doc-chip' }, h('span', { class: 'doc-chip-ico', 'aria-hidden': 'true' }, CATEGORIAS_DOC.find(c => c.id === i.cat).ico), i.m.nome,
        h('button', { type: 'button', 'aria-label': 'Tirar ' + i.m.nome, onclick: () => { i.cx.checked = false; i.cx.dispatchEvent(new Event('change', { bubbles: true })); resumo(); } }, '×')))
        : [h('span', { class: 'peq' }, 'Nenhum documento escolhido ainda.')]));
      abas.replaceChildren(...cats.map(c => {
        const n = itens.filter(i => i.cat === c.id && i.cx.checked).length;
        return h('button', { type: 'button', role: 'tab', class: 'doc-aba', 'data-cat': c.id, onclick: () => { catAtual = c.id; busca.value = ''; filtrar(); } },
          h('span', { class: 'doc-aba-ico', 'aria-hidden': 'true' }, c.ico),
          h('span', { class: 'doc-aba-txt' }, h('strong', {}, c.nome), h('span', {}, c.desc)),
          n ? h('span', { class: 'doc-aba-n' }, String(n)) : null);
      }));
      filtrar();
    }
    busca.addEventListener('input', filtrar);
    btAbrir.addEventListener('click', () => { busca.value = ''; filtrar(); janela.showModal(); });
    janela.addEventListener('change', resumo);
    resumo();
    return { el: h('div', { class: 'doc-escolha' }, h('div', { class: 'doc-linha' }, btAbrir, chips), janela), resumo, marcar,
      abrirEm: cat => { if (cats.some(c => c.id === cat)) catAtual = cat; busca.value = ''; filtrar(); janela.showModal(); } };
  }

  /** Formulário de geração. opc: { cliente } (ficha) ou { clientes, clienteInicial } (aba Modelos). */
  function formGerar(info, opc) {
    const advs = info.advogados || [];
    const padrao = (advs.find(a => a.padrao === 'sim') || advs[0] || {}).id || '';
    const tipoDoCliente = opc.cliente && opc.cliente.tipo_acao ? (info.tipos.find(t => t.nome === opc.cliente.tipo_acao) || {}).chave || '' : '';

    let blocoCliente;
    const idCliente = h('input', { type: 'hidden', name: 'cliente_id', value: opc.cliente ? opc.cliente.id : (opc.clienteInicial || '') });
    // 8.11.2: prévia — o que vai entrar no documento e o que está faltando (em vermelho), antes de gerar
    const previa = h('div', { class: 'previa-doc', 'aria-live': 'polite' });
    const desenharPrevia = c => {
      if (!c) { previa.replaceChildren(); return; }
      const pj = c.tipo === 'PJ';
      const itens = [[pj ? 'CNPJ' : 'CPF', c.cpf_cnpj], pj ? ['Representante', c.representante] : ['RG', c.rg], pj ? null : ['Estado civil', c.estado_civil], pj ? null : ['Profissão', c.profissao],
        ['Endereço', [c.endereco, c.cidade && c.uf ? c.cidade + '/' + c.uf : c.cidade].filter(Boolean).join(', ')], ['Telefone', c.telefone]].filter(Boolean);
      const faltam = itens.filter(x => !String(x[1] || '').trim()).map(x => x[0]);
      previa.replaceChildren(h('div', { class: 'previa-cab' }, h('strong', {}, 'Vai no documento: '), c.nome),
        h('div', { class: 'previa-itens' }, itens.map(([r, v]) => h('span', { class: v ? 'ok' : 'falta' }, r + ': ' + (v || 'FALTA')))),
        faltam.length ? h('div', { class: 'previa-falta' }, `Falta ${faltam.join(', ')}. O documento sai só com o que está no cadastro (sem esses dados) — `, h('a', { href: '#/cliente/' + c.id }, 'completar o cadastro')) : h('div', { class: 'peq' }, '✓ Cadastro completo para a procuração e o contrato.'));
    };
    if (opc.cliente) blocoCliente = h('div', { class: 'largo' }, idCliente, previa);
    else {
      const rotulo = c => c.nome + (c.cpf_cnpj ? ' · ' + c.cpf_cnpj : '');
      const porRotulo = new Map(opc.clientes.map(c => [rotulo(c), c]));
      const inicial = opc.clientes.find(c => c.id === opc.clienteInicial);
      const busca = h('input', { id: 'f-cliente-busca', list: 'dl-clientes', placeholder: 'Digite o nome ou o CPF e escolha na lista', autocomplete: 'off', value: inicial ? rotulo(inicial) : '' });
      const aviso = h('div', { class: 'peq' }, inicial ? (inicial.situacao !== 'completo' ? 'Cadastro a completar: confira CPF, RG, profissão e endereço.' : '') : '');
      busca.addEventListener('input', () => {
        const c = porRotulo.get(busca.value);
        idCliente.value = c ? c.id : '';
        carregarProcessos(idCliente.value);
        aviso.textContent = c ? (c.situacao !== 'completo' ? 'Cadastro a completar: confira CPF, RG, profissão e endereço antes de gerar.' : '✓ Cliente escolhido') : '';
      });
      blocoCliente = h('div', { class: 'largo' }, h('label', { for: 'f-cliente-busca' }, 'Cliente *'), busca,
        h('datalist', { id: 'dl-clientes' }, opc.clientes.map(c => h('option', { value: rotulo(c) }))), idCliente, aviso, previa);
    }

    // nº do processo: opcional; obrigatório só para petições e substabelecimento
    const dlProc = h('datalist', { id: 'dl-processos' });
    const rotProc = h('label', { for: 'f-numero_processo' }, 'Número do processo (opcional)');
    const avisoProc = h('div', { class: 'peq' }, 'Escolha um processo do cliente ou digite o número. Puxa o juízo e a parte contrária do cadastro do processo.');
    const campoProc = h('div', {}, rotProc, h('input', { id: 'f-numero_processo', name: 'numero_processo', list: 'dl-processos', inputmode: 'numeric', autocomplete: 'off', placeholder: '0000000-00.0000.0.00.0000', maxlength: 25 }), dlProc, avisoProc);
    const orgaos = {};
    const campoVara = campo('vara', 'Vara / juízo (opcional)', '', { max: 120, dica: 'Ex.: 2ª Vara Cível, 1ª Vara do Trabalho' });
    const campoComarca = campo('comarca', 'Comarca (cidade/UF)', '', { max: 80, dica: 'Ex.: Tubarão/SC' });
    // 8.21 (pedido da usuária): a linha "Cidade, data" em cima da assinatura usa a cidade do CLIENTE (onde mora; no trabalhista, onde trabalhou)
    const campoCidadeAss = campo('cidade_assinatura', 'Cidade da assinatura (linha "Cidade, data" dos documentos)', '', { max: 80, dica: 'Vem a cidade onde o cliente mora. Trabalhista: troque pela cidade onde trabalhou, se for outra.' });
    campoCidadeAss.querySelector('input').addEventListener('input', ev => { ev.target.dataset.mexeu = '1'; });
    const carregarProcessos = async id => {
      dlProc.replaceChildren();
      const cc = (opc.clientes || []).find(x => x.id === id) || opc.cliente || null;
      const inCid = campoCidadeAss.querySelector('input');
      if (cc && cc.cidade && inCid && !inCid.dataset.mexeu) inCid.value = cc.cidade + (cc.uf ? '/' + cc.uf : '');
      if (!id) { desenharPrevia(null); return; }
      try {
        const r = await api('clientes.obter', { id });
        desenharPrevia(r.cliente);
        r.processos.forEach(p => { orgaos[p.numero] = p.orgao || ''; });
        dlProc.replaceChildren(...r.processos.filter(p => p.numero).map(p => h('option', { value: p.numero }, [p.area, p.orgao, p.parte_contraria].filter(Boolean).join(' · '))));
        avisoProc.textContent = r.processos.length ? `${r.processos.length} processo(s) deste cliente na lista.` : 'Este cliente não tem processo cadastrado; digite o número, se houver.';
      } catch (e) { /* digita à mão */ }
    };
    if (opc.cliente) carregarProcessos(opc.cliente.id);
    else if (opc.clienteInicial) carregarProcessos(opc.clienteInicial);

    // 8.21: área previdenciária já vem com a procuração + o contrato PREVIDENCIÁRIO (pedido da usuária: "puxe o que estiver ligado")
    const docsDaArea = area => area === 'Previdenciário' ? ['procuracao', 'contrato_previdenciario'] : ['procuracao', 'contrato'];
    const areaInicial = tipoDoCliente ? ((info.tipos.find(t => t.chave === tipoDoCliente) || {}).area || '') : '';
    const marcados = opc.marcar || (opc.docs ? opc.docs.split(',') : docsDaArea(areaInicial));
    const seletor = seletorDocumentos(info.modelos, marcados);
    if (opc.abrirCat) setTimeout(() => { if (seletor.el.isConnected) seletor.abrirEm(opc.abrirCat); }, 250);
    const docs = seletor.el;

    const campoF = (nome, rotulo, valor, extra, formas) => { const el = campo(nome, rotulo, valor, extra); el.dataset.formas = formas.join(' '); return el; };
    const lancar = h('label', { class: 'marcar' }, h('input', { type: 'checkbox', name: 'lancar', checked: true }), 'Lançar no Financeiro quando o cliente assinar (cria o honorário e as parcelas no "✓ Assinado")');
    const hon = h('fieldset', { class: 'caixa-int' }, h('legend', {}, 'Honorários do contrato'),
      h('div', { class: 'formas' }, FORMAS_HON.map(([v, t]) => h('label', { class: 'opcao' }, h('input', { type: 'radio', name: 'forma', value: v, checked: v === 'percentual' }), h('span', {}, t)))),
      h('div', { class: 'campos' },
        campoF('percentual', 'Percentual (%)', '30', { modo: 'decimal', max: 6 }, ['percentual', 'misto']),
        campoF('valor_total', 'Valor total (R$)', '', { modo: 'decimal', max: 20, dica: 'Ex.: 3.000,00' }, ['avista', 'parcelado', 'misto']),
        campoF('parcelas', 'Nº de parcelas', '', { modo: 'numeric', max: 3, dica: 'Ex.: 10' }, ['parcelado', 'misto']),
        campoF('primeiro_vencimento', 'Vencimento (1ª parcela / à vista)', '', { tipo: 'date' }, ['avista', 'parcelado', 'misto', 'mensal']),
        campoF('dia_demais', 'Demais parcelas: todo dia', '', { modo: 'numeric', max: 2, dica: 'Vazio = mesmo dia da 1ª' }, ['parcelado', 'misto']),
        campoF('valor_mensal', 'Mensalidade (R$)', '', { modo: 'decimal', max: 20 }, ['mensal']),
        campoF('dia_vencimento', 'Dia do vencimento', '10', { modo: 'numeric', max: 2 }, ['mensal'])),
      h('p', { class: 'peq', 'data-formas': 'cadastrado' }, 'A cláusula usa o honorário ativo deste cliente na aba Financeiro.'),
      // 8.11.2: formato do contrato — uma folha (compacto) ou o padrão do escritório (EB Garamond 12, entrelinha 1,5, recuo de 1 cm)
      h('div', { class: 'formas formato-contrato' }, h('span', { class: 'peq' }, 'Formato do contrato: '),
        [['umafolha', 'Uma folha (compacto)'], ['padrao', 'Padrão do escritório (entrelinha 1,5)']].map(([v, t]) => h('label', { class: 'opcao' },
          h('input', { type: 'radio', name: 'formato_contrato', value: v, checked: (() => { try { return (localStorage.getItem('formato_contrato') || 'umafolha') === v; } catch (e) { return v === 'umafolha'; } })(),
            onchange: () => { try { localStorage.setItem('formato_contrato', v); } catch (e) { /* ok */ } } }), h('span', {}, t)))),
      lancar);
    const prev = h('fieldset', { class: 'caixa-int' }, h('legend', {}, 'Honorários do contrato previdenciário (concessão)'),
      h('div', { class: 'formas' }, [['padrao', '2 benefícios ou 30% dos atrasados (o que for maior)'], ['duas_retro', '2 primeiras parcelas do benefício + retroativos'], ['duas', 'Apenas as 2 primeiras parcelas do benefício']]
        .map(([v, t]) => h('label', { class: 'opcao' }, h('input', { type: 'radio', name: 'prev_forma', value: v, checked: v === 'padrao' }), h('span', {}, t)))),
      h('div', { class: 'campos' }, campo('prev_percentual', 'Percentual sobre os retroativos/atrasados (%)', '30', { modo: 'decimal', max: 5 })),
      h('p', { class: 'peq' }, 'Revisões continuam com 30% dos valores recebidos.'));
    const rec = h('fieldset', { class: 'caixa-int' }, h('legend', {}, 'Recibo'),
      h('div', { class: 'campos' }, campo('recibo_valor', 'Valor recebido (R$)', '', { modo: 'decimal', max: 20 }),
        campo('recibo_referente', 'Referente a', '', { max: 200, dica: 'Ex.: 1ª parcela dos honorários da reclamatória trabalhista' })));

    const linhaMenor = () => h('div', { class: 'linha-menor' },
      h('input', { name: 'menor_nome', placeholder: 'Nome completo do(a) filho(a)', 'aria-label': 'Nome do(a) filho(a)', maxlength: 160 }),
      h('input', { name: 'menor_cpf', placeholder: 'CPF (se tiver)', inputmode: 'numeric', 'aria-label': 'CPF', maxlength: 14 }),
      h('input', { name: 'menor_nasc', type: 'date', 'aria-label': 'Data de nascimento' }),
      h('select', { name: 'menor_sexo', 'aria-label': 'Sexo' }, h('option', { value: '' }, '— pelo nome —'), h('option', { value: 'feminino' }, 'Feminino'), h('option', { value: 'masculino' }, 'Masculino')));
    const listaMenores = h('div', { class: 'lista-menores' }, linhaMenor());
    const menoresBox = h('fieldset', { class: 'caixa-int' }, h('legend', {}, 'Filhos menores (outorgantes)'),
      h('p', { class: 'peq' }, 'O cliente escolhido acima é quem representa (pai, mãe, tutor ou guardião). Até 15 anos sai "representado"; de 16 e 17 anos, "assistido".'),
      campo('representacao', 'O cliente é', 'genitor', { opcoes: [['genitor', 'Pai / mãe'], ['tutor', 'Tutor(a)'], ['guardiao', 'Guardião / guardiã']] }),
      listaMenores,
      botao('+ outro filho(a)', () => listaMenores.append(linhaMenor()), 'sec mini'));
    const notaCobranca = h('div', { class: 'nota' }, 'A notificação de cobrança lista sozinha as parcelas em atraso deste cliente na aba Financeiro e dá 5 dias para pagar.');
    const form = h('form', { class: 'gerador', novalidate: true },
      h('div', { class: 'campos' },
        blocoCliente,
        campo('advogado_id', 'Advogado(a) outorgado(a)', padrao, { opcoes: advs.map(a => [a.id, `${a.nome} — OAB/${a.uf} ${a.oab}`]) }),
        campo('tipo_acao', 'Tipo de ação (obrigatório na procuração: define a área e os poderes)', tipoDoCliente, { opcoes: [['', '— escolha —']].concat(info.tipos.map(t => [t.chave, t.nome])) }),
        campoProc, campoVara, campoComarca, campoCidadeAss),
      h('h4', {}, 'Quais documentos'), docs, notaCobranca, menoresBox, hon, prev, rec,
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Gerar em PDF')),
      h('p', { class: 'erro' }), h('div', { class: 'gerados' }));

    const atualizar = () => {
      const escolhidos = [...form.querySelectorAll('input[name=doc]:checked')].map(i => info.modelos.find(m => m.chave === i.value));
      const comHon = escolhidos.some(m => m && (m.honorarios || m.mensal));
      hon.hidden = !comHon;
      rec.hidden = !escolhidos.some(m => m && m.recibo);
      prev.hidden = !escolhidos.some(m => m && m.chave === 'contrato_previdenciario');
      const pf = (form.querySelector('input[name=prev_forma]:checked') || {}).value;
      form.querySelector('[name=prev_percentual]').parentElement.hidden = pf === 'duas';
      menoresBox.hidden = !escolhidos.some(m => m && m.menores);
      if (comHon && !escolhidos.some(m => m.honorarios) && escolhidos.some(m => m.mensal)) {
        const r = form.querySelector('input[name=forma][value=mensal]'); if (r && !r.checked && form.dataset.mexeu !== '1') r.checked = true;
      }
      const forma = (form.querySelector('input[name=forma]:checked') || {}).value;
      hon.querySelectorAll('[data-formas]').forEach(el => { el.hidden = !el.dataset.formas.split(' ').includes(forma); });
      lancar.hidden = forma === 'cadastrado';
      const precisaProc = escolhidos.some(m => m && m.processo);
      rotProc.textContent = precisaProc ? 'Número do processo *' : 'Número do processo (opcional)';
      notaCobranca.hidden = !escolhidos.some(m => m && m.cobranca);
    };
    form.addEventListener('change', ev => {
      if (ev.target.name === 'forma') form.dataset.mexeu = '1';
      if (ev.target.name === 'doc') { seletor.resumo(); form.dataset.docsMexeu = '1'; }
      // 8.21: trocou o tipo de ação → troca o contrato pelo da área (previdenciário ↔ comum), mantendo o resto que foi escolhido
      if (ev.target.name === 'tipo_acao') {
        const area = (info.tipos.find(t => t.chave === ev.target.value) || {}).area || '';
        const marc = [...form.querySelectorAll('input[name=doc]:checked')].map(i => i.value);
        const temContrato = marc.includes('contrato') || marc.includes('contrato_previdenciario');
        if (area === 'Previdenciário' && (temContrato || form.dataset.docsMexeu !== '1')) seletor.marcar(marc.filter(x => x !== 'contrato').concat(['procuracao', 'contrato_previdenciario']), true);
        else if (area && area !== 'Previdenciário' && marc.includes('contrato_previdenciario')) seletor.marcar(marc.filter(x => x !== 'contrato_previdenciario').concat(['contrato']), true);
        if (area === 'Previdenciário') avisar('Área previdenciária: escolhi a procuração e o contrato previdenciário.');
      }
      atualizar();
    });
    // ao escolher o processo, mostra a vara cadastrada (o painel completa o que ficar vazio)
    form.numero_processo.addEventListener('input', () => {
      const o = orgaos[form.numero_processo.value.trim()];
      form.vara.placeholder = o ? 'do processo: ' + o : 'Ex.: 2ª Vara Cível, 1ª Vara do Trabalho';
      form.comarca.placeholder = o ? 'do processo (deixe vazio para usar)' : 'Ex.: Tubarão/SC';
    });
    if (opc.honorario) { const r = form.querySelector('input[name=forma][value=cadastrado]'); if (r) { r.checked = true; form.dataset.mexeu = '1'; } }
    atualizar();

    aoEnviar(form, async fd => {
      if (!fd.get('cliente_id')) throw new Error('Escolha o cliente na lista.');
      const modelos = fd.getAll('doc');
      if (!modelos.length) throw new Error('Marque pelo menos um documento.');
      if (!(fd.get('numero_processo') || '').trim() && modelos.some(k => (info.modelos.find(m => m.chave === k) || {}).processo)) throw new Error('Informe o número do processo: as petições e o substabelecimento precisam dele.');
      const dados = {
        cliente_id: fd.get('cliente_id'), modelos, advogado_id: fd.get('advogado_id'), tipo_acao: fd.get('tipo_acao'), honorario_id: opc.honorario || '',
        numero_processo: (fd.get('numero_processo') || '').trim(), vara: fd.get('vara'), comarca: fd.get('comarca'), cidade_assinatura: (fd.get('cidade_assinatura') || '').trim(),
        honorarios: hon.hidden ? null : { forma: fd.get('forma'), percentual: fd.get('percentual'), valor_total: fd.get('valor_total'),
          parcelas: fd.get('parcelas'), primeiro_vencimento: fd.get('primeiro_vencimento'), dia_demais: fd.get('dia_demais'), valor_mensal: fd.get('valor_mensal'),
          dia_vencimento: fd.get('dia_vencimento'), lancar: !!fd.get('lancar') },
        recibo: rec.hidden ? null : { valor: fd.get('recibo_valor'), referente: fd.get('recibo_referente') },
        prev: prev.hidden ? null : { forma: fd.get('prev_forma'), percentual: fd.get('prev_percentual') },
        representacao: fd.get('representacao'), formato_contrato: fd.get('formato_contrato') || 'umafolha',
        menores: menoresBox.hidden ? [] : fd.getAll('menor_nome').map((nome, i) => ({ nome: nome.trim(), cpf: fd.getAll('menor_cpf')[i], nascimento: fd.getAll('menor_nasc')[i], genero: fd.getAll('menor_sexo')[i] })).filter(m => m.nome)
      };
      const r = await api('documentos.gerar', dados);
      form.querySelector('.gerados').replaceChildren(...[
        r.faltando.length ? h('div', { class: 'nota alerta' }, 'Atenção, faltou no cadastro: ' + r.faltando.join(', ') + '. Esses campos saíram em branco; complete o cadastro e gere de novo.') : null,
        h('div', { class: 'nota ok' }, h('strong', {}, `${r.gerados.length} documento${r.gerados.length === 1 ? '' : 's'} gerado${r.gerados.length === 1 ? '' : 's'} na pasta do cliente.`),
          r.pasta_assinar ? h('span', {}, ' Os que o cliente assina estão em ', h('a', { href: r.pasta_assinar, target: '_blank', rel: 'noopener noreferrer' }, 'DOCUMENTOS PARA ASSINAR'), '.') : '',
          r.lancados ? ` ${r.lancados} honorário(s) lançado(s) no Financeiro.` : '', r.honorario_pendente ? ' O honorário vai para o Financeiro só quando apertar "✓ Assinado".' : '', r.ja_lancados ? ` ${r.ja_lancados} honorário(s) igual(is) já estava(m) no Financeiro e não foi(ram) lançado(s) de novo.` : ''),
        r.assinatura ? h('div', { class: 'nota assin-nota' }, h('div', {}, h('strong', {}, '✍ Aguardando assinatura. '),
            'Quando o cliente assinar, aperte "✓ Assinado": aí o caso vai para Processos › Petição inicial, com a tarefa para quem faz as iniciais. Se não assinar em 7 dias, o painel lembra vocês.'),
          cartaoAssinatura({ id: r.assinatura, cliente: (form.querySelector('[name=cliente_id] option:checked') || {}).textContent || (opc.cliente && opc.cliente.nome) || 'Cliente', documentos: 'procuração/contrato gerados agora', dias: 0, gerado_em: new Date().toISOString() })) : null,
        r.a_ajuizar ? h('div', { class: 'nota' }, 'O cliente entrou em Processos na fase ', h('strong', {}, 'Petição inicial (a ajuizar)'), ', com tarefa para quem faz as iniciais. ',
          h('a', { href: '#/processo/' + r.a_ajuizar + '?avisar=1' }, 'Abrir e avisar o cliente no WhatsApp'), '. Quando protocolar, coloque o número lá.') : null,
        r.gerados.some(g => g.assinar) ? h('div', { class: 'imprimir-caixa' },
          h('div', {}, h('strong', {}, '🖨 Documentos para o cliente assinar'),
            h('div', { class: 'peq' }, 'Abre o PDF; clique no ícone da impressora (ou Ctrl+P) para imprimir. Eles também estão na pasta "DOCUMENTOS PARA ASSINAR".')),
          r.imprimir_tudo ? h('a', { class: 'btn', href: r.imprimir_tudo, target: '_blank', rel: 'noopener noreferrer' }, `Imprimir tudo (${r.gerados.filter(g => g.assinar).length} documentos)`) : null) : null,
        h('ul', { class: 'lista-int lista-gerados' }, r.gerados.map(g => h('li', {}, h('strong', {}, g.modelo),
          g.assinar ? h('span', { class: 'tag atencao mini-tag' }, 'assinar') : null, ' · ',
          g.assinar ? h('a', { class: 'btn mini', href: g.pdf, target: '_blank', rel: 'noopener noreferrer' }, 'Imprimir') : h('a', { href: g.pdf, target: '_blank', rel: 'noopener noreferrer' }, 'abrir PDF'), ' · ',
          h('a', { href: g.doc, target: '_blank', rel: 'noopener noreferrer' }, 'editar no Google Docs')))),
        h('p', {}, h('a', { class: 'btn sec', href: r.pasta_url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir pasta do cliente'))].filter(Boolean));
      avisar('Documentos gerados na pasta do cliente.');
      if (opc.aoGerar) opc.aoGerar(r);
    });
    return form;
  }

  /** O que tem na pasta do cliente: procuração, contrato, honorário, declarações e quantos outros arquivos. */
  function caixaDocumentos(c) {
    const caixa = h('section', { class: 'caixa' }, h('p', { class: 'peq' }, 'Verificando a pasta no Drive…'));
    (async () => {
      let d;
      try { d = await api('clientes.documentos', { id: c.id }); } catch (e) { caixa.lastChild.textContent = e.message; return; }
      const docItem = (rotulo, lista, falta) => h('div', { class: 'doc-item ' + (lista.length ? 'tem' : 'falta') },
        h('span', { class: 'doc-ico', 'aria-hidden': 'true' }, lista.length ? '✓' : '✗'),
        h('div', {}, h('strong', {}, rotulo),
          lista.length ? h('div', { class: 'doc-arqs' }, lista.slice(0, 3).map(f => h('a', { href: f.url, target: '_blank', rel: 'noopener noreferrer' }, f.nome, f.assinar ? h('span', { class: 'tag atencao mini-tag' }, 'a assinar') : null)),
            lista.length > 3 ? h('span', { class: 'peq' }, `e mais ${lista.length - 3}`) : null)
            : h('div', { class: 'peq' }, falta)));
      const hon = d.honorarios
        ? h('div', { class: 'doc-item ' + (d.honorarios.total ? 'tem' : 'falta') },
          h('span', { class: 'doc-ico', 'aria-hidden': 'true' }, d.honorarios.total ? '✓' : '✗'),
          h('div', {}, h('strong', {}, 'Honorário no Financeiro'),
            h('div', { class: 'peq' }, d.honorarios.total ? `${d.honorarios.total} lançado(s), ${d.honorarios.ativos} ativo(s)` : 'nenhum honorário lançado',
              ' · ', h('a', { href: '#/honorario/novo?cliente=' + c.id }, 'novo honorário'))))
        : null;
      caixa.replaceChildren(...[
        h('div', { class: 'acoes-sec' },
          d.pasta_url ? h('a', { class: 'btn sec', href: d.pasta_url, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir pasta no Google Drive')
            : h('span', { class: 'peq' }, '📁 Sem pasta ainda: ela é criada sozinha quando gerar o primeiro documento (procuração, contrato…). ', h('a', { href: '#/modelos?cliente=' + c.id }, 'Gerar documentos'))),
        d.erroPasta ? h('div', { class: 'nota alerta' }, d.erroPasta) : null,
        d.para_assinar ? h('div', { class: 'nota' }, h('strong', {}, `${d.para_assinar} arquivo(s) esperando assinatura`), ' na subpasta "DOCUMENTOS PARA ASSINAR". ',
          h('a', { href: d.pasta_assinar, target: '_blank', rel: 'noopener noreferrer' }, 'abrir'), '. Depois de assinados, salve os escaneados na pasta principal.') : null,
        h('div', { class: 'docs-grade' },
          docItem('Procuração', d.procuracao, 'não encontrada na pasta'),
          docItem('Contrato de honorários', d.contrato, 'não encontrado na pasta'),
          hon,
          docItem('Declarações e termos', d.declaracao, 'nenhuma declaração na pasta'),
          d.recibo.length ? docItem('Recibos', d.recibo, '') : null),
        d.pasta_url ? h('p', { class: 'peq mt-p' }, d.outros ? `Mais ${d.outros} documento${d.outros === 1 ? '' : 's'} na pasta (${d.total} arquivo${d.total === 1 ? '' : 's'} ao todo).` : 'Nenhum outro documento na pasta.') : null].filter(Boolean));
    })();
    return caixa;
  }

  /** Cliente em atendimento contratou: cria o processo "Petição inicial (a ajuizar)" e a tarefa para o responsável. */
  async function caixaAbrirAcao(c, nova) {
    const [info, t] = await Promise.all([carregarModelos().catch(() => ({ tipos: [] })), api('tarefas.listar', {}).catch(() => ({ usuarios: [], responsaveis: {} }))]);
    const tipoAtual = nova ? '' : (info.tipos.find(x => x.nome === c.tipo_acao) || {}).chave || '';
    const caixa = h('dialog', { class: 'dialogo' });
    const form = h('form', { class: 'campos', novalidate: true },
      h('h2', { class: 'largo' }, nova ? 'Nova ação para este cliente' : 'Cliente contratou'),
      nova ? h('p', { class: 'largo nota' }, 'O mesmo cadastro serve para todas as ações. Cada ação vira um processo separado, com a sua etapa, prazos e honorário.') : null,
      h('p', { class: 'largo peq' }, h('strong', {}, c.nome), ' vai para Processos › Petição inicial. Quando protocolar, coloque o número no processo e ele passa sozinho para "Em andamento".'),
      campo('tipo_acao', 'Tipo de ação', tipoAtual, { opcoes: [['', '— escolha —']].concat((info.tipos || []).map(x => [x.chave, x.nome])) }),
      campo('parte_contraria', 'Contra quem (parte contrária)', '', { max: 200 }),
      campo('responsavel', 'Quem faz a petição inicial', (t.responsaveis || {}).inicial || '', { opcoes: [['', '— ninguém —']].concat((t.usuarios || []).map(u => [u.usuario, u.nome])) }),
      h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, 'Abrir ação'), botao('Cancelar', () => caixa.close(), 'sec')),
      h('p', { class: 'erro largo' }));
    aoEnviar(form, async fd => {
      if (nova && !fd.get('tipo_acao')) throw new Error('Escolha o tipo da nova ação.');
      const r = await api('clientes.abrirAcao', { id: c.id, tipo_acao: fd.get('tipo_acao'), parte_contraria: fd.get('parte_contraria'), responsavel: fd.get('responsavel'), nova: !!nova });
      caixa.close();
      avisar(r.ja ? 'Este cliente já tinha uma ação a ajuizar.' : 'Ação aberta: o cliente está em Processos › Petição inicial.');
      location.hash = '#/processo/' + r.id;
    });
    caixa.append(form);
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa);
    caixa.showModal();
  }

  /** Cadastro: o essencial para a procuração e o contrato. */
  function formCliente(c, novo) {
    const pf = (c.tipo || 'PF') === 'PF';
    const soPF = el => { el.dataset.so = 'PF'; return el; };
    const soPJ = el => { el.dataset.so = 'PJ'; return el; };
    const form = h('form', { class: 'caixa form-cliente', novalidate: true },
      h('fieldset', {}, h('legend', {}, 'Identificação'),
        h('div', { class: 'campos' },
          campo('tipo', 'Pessoa', c.tipo || 'PF', { opcoes: [['PF', 'Pessoa física'], ['PJ', 'Pessoa jurídica']] }),
          campo('nome', pf ? 'Nome completo' : 'Razão social', c.nome, { obrigatorio: true, max: 200 }),
          campo('cpf_cnpj', pf ? 'CPF' : 'CNPJ', c.cpf_cnpj, { modo: 'numeric', max: 18, obrigatorio: novo }),
          soPF(campo('rg', 'RG', c.rg, { max: 30 })),
          soPF(campo('genero', 'Sexo (para os documentos)', c.genero || '', { opcoes: [['', '— pelo nome —'], ['feminino', 'Feminino'], ['masculino', 'Masculino']], dica: 'Sai "brasileira, casada" ou "brasileiro, casado" nos documentos' })),
          soPF(campo('nascimento', 'Data de nascimento', c.nascimento, { tipo: 'date' })),
          soPF(campo('estado_civil', 'Estado civil', c.estado_civil, { opcoes: ESTADO_CIVIL })),
          soPF(campo('profissao', 'Profissão', c.profissao, { max: 100, obrigatorio: novo })),
          soPJ(campo('representante', 'Representante legal (nome e CPF)', c.representante, { max: 200 })))),
      h('fieldset', {}, h('legend', {}, 'Endereço e contato'),
        h('div', { class: 'campos' },
          campo('cep', 'CEP', c.cep, { modo: 'numeric', max: 9, dica: 'Preenche rua e cidade sozinho' }),
          campo('endereco', 'Endereço (rua, número e complemento)', semBairroNoFim(c.endereco, c.bairro), { max: 200, obrigatorio: novo }),
          campo('bairro', 'Bairro', c.bairro || '', { max: 80, obrigatorio: novo, dica: c.bairro || novo ? 'O CEP preenche sozinho · o PJe pede o bairro' : 'cadastro antigo: o bairro pode estar no fim do endereço — copie para cá' }),
          campo('cidade', 'Cidade', c.cidade, { max: 80 }),
          campo('uf', 'UF', c.uf, { max: 2 }),
          campo('telefone', 'Telefone / WhatsApp', c.telefone, { tipo: 'tel', max: 30 }),
          campo('email', 'E-mail', c.email, { tipo: 'email', max: 120 }),
          campo('como_conheceu', 'Como nos conheceu?', c.como_conheceu || '', { opcoes: [['', '— perguntar ao cliente —']].concat(CANAIS_CONHECEU.map(x => [x, x])), dica: 'Conta no Marketing: mostra se o anúncio do Google traz cliente.' }),
          campo('origem', 'Detalhe (qual anúncio, de onde veio…)', c.origem, { max: 120 }))),
      // 8.55 (pedido da usuária, comparação com o Astrea): documentos e família, dados bancários/Pix e a indicação com comissão
      h('details', { class: 'fs-mais', open: !!(c.ctps || c.pis || c.nome_mae || c.nome_pai || c.cnh || c.naturalidade || c.falecido) },
        h('summary', {}, 'Documentos e família (CTPS, PIS, CNH, pai e mãe, naturalidade)'),
        h('div', { class: 'campos' },
          soPF(campo('ctps', 'CTPS (número e série)', c.ctps, { max: 40 })), soPF(campo('pis', 'PIS / NIS / NIT', c.pis, { modo: 'numeric', max: 20 })),
          soPF(campo('cnh', 'CNH', c.cnh, { max: 20 })), soPF(campo('naturalidade', 'Naturalidade (cidade/UF)', c.naturalidade, { max: 80 })),
          soPF(campo('nome_mae', 'Nome da mãe', c.nome_mae, { max: 160 })), soPF(campo('nome_pai', 'Nome do pai', c.nome_pai, { max: 160 })),
          soPF(campo('falecido', 'Falecido(a)?', c.falecido || '', { opcoes: [['', 'Não'], ['sim', 'Sim']] })), soPF(campo('obito_em', 'Data do óbito', c.obito_em, { tipo: 'date' })))),
      h('details', { class: 'fs-mais', open: !!(c.banco || c.pix) }, h('summary', {}, 'Dados bancários e Pix (para repasses)'),
        h('div', { class: 'campos' }, campo('banco', 'Banco', c.banco, { max: 60 }), campo('agencia', 'Agência', c.agencia, { max: 20 }), campo('conta', 'Conta (com dígito)', c.conta, { max: 30 }),
          campo('pix', 'Chave Pix', c.pix, { max: 120 }))),
      h('details', { class: 'fs-mais', open: !!c.indicado_por }, h('summary', {}, 'Indicação e comissão'),
        h('div', { class: 'campos' }, campo('indicado_por', 'Quem indicou', c.indicado_por, { max: 120, dica: 'Nome de quem indicou (recebe a comissão)' }),
          campo('indicacao_pct', 'Comissão (%)', c.indicacao_pct, { modo: 'decimal', max: 6, dica: 'Ex.: 10' }),
          campo('indicacao_base', 'Sobre o quê', c.indicacao_base || 'exito', { opcoes: [['exito', 'Só quando ganhar (êxito, acordo, alvará, benefício)'], ['todos', 'Sobre todos os honorários recebidos']] }),
          h('p', { class: 'largo peq' }, 'A comissão nasce sozinha em Cobranças › Comissões de indicação a cada parcela paga depois de hoje; "Paguei" lança no Caixa.'))),
      novo ? null : h('fieldset', {}, h('legend', {}, 'Escritório'),
        h('div', { class: 'campos' },
          campo('tipo_acao', 'Tipo de ação', c.tipo_acao, { max: 200 }),
          campo('area', 'Área', c.area, { opcoes: AREAS.some(a => a[0] === (c.area || '')) ? AREAS : AREAS.concat([[c.area, c.area]]) }),
          campo('situacao', 'Cadastro', c.situacao, { opcoes: [['completo', 'Completo'], ['importado — conferir', 'Importado — conferir'], ['incompleto', 'Incompleto']] }),
          campo('pasta_link', 'Pasta no Google Drive (link)', c.pasta_url, { max: 300, largo: true, dica: 'Se a pasta estiver errada ou faltando, abra a pasta certa no Drive, copie o endereço e cole aqui.' }))),
      h('div', { class: 'acoes' },
        h('button', { type: 'submit', class: 'btn' }, novo ? 'Cadastrar e criar pasta' : 'Salvar alterações'),
        h('a', { class: 'btn sec', href: '#/clientes' }, 'Voltar')),
      h('p', { class: 'erro' }));

    const ajustarTipo = () => {
      const t = form.tipo.value;
      form.querySelectorAll('[data-so]').forEach(el => { el.hidden = el.dataset.so !== t; });
      form.querySelector('label[for=f-nome]').textContent = (t === 'PJ' ? 'Razão social' : 'Nome completo') + ' *';
      form.querySelector('label[for=f-cpf_cnpj]').textContent = (t === 'PJ' ? 'CNPJ' : 'CPF') + (novo ? ' *' : '');
    };
    form.tipo.addEventListener('change', ajustarTipo);
    ajustarTipo();

    // CEP → rua, bairro, cidade e UF (ViaCEP, só o número do CEP sai do navegador)
    form.cep.addEventListener('change', async () => {
      const cep = form.cep.value.replace(/\D/g, '');
      if (cep.length !== 8) return;
      try {
        const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`).then(x => x.json());
        if (r.erro) return;
        form.cep.value = cep.slice(0, 5) + '-' + cep.slice(5);
        if (!form.endereco.value) form.endereco.value = r.logradouro ? r.logradouro + ', nº ' : '';
        if (form.bairro && !form.bairro.value && !(r.bairro && form.endereco.value.includes(r.bairro))) form.bairro.value = r.bairro || '';
        if (!form.cidade.value) form.cidade.value = r.localidade || '';
        if (!form.uf.value) form.uf.value = r.uf || '';
        form.endereco.focus();
      } catch (e) { /* sem internet ou CEP inexistente: preenche à mão */ }
    });

    aoEnviar(form, async fd => {
      const dados = Object.fromEntries(fd.entries());
      // 8.53 (pedido da usuária: "coloque bairro no cadastro; no PJe precisa"): o bairro é coluna própria (aparece separado na ficha) e também
      // vai no fim do endereço ("Rua X, nº 10, Centro"), para procurações e contratos continuarem com o endereço inteiro.
      const bairro = String(dados.bairro || '').trim(); dados.bairro = bairro;
      if (bairro && !String(dados.endereco || '').toLowerCase().includes(bairro.toLowerCase())) dados.endereco = String(dados.endereco || '').trim().replace(/[,\s]+$/, '') + ', ' + bairro;
      if (dados.tipo === 'PJ') { delete dados.rg; delete dados.nascimento; delete dados.estado_civil; delete dados.profissao; delete dados.genero; }
      if (novo) {
        const falta = [];
        if (!dados.nome.trim()) falta.push(dados.tipo === 'PJ' ? 'razão social' : 'nome completo');
        if (!dados.cpf_cnpj.trim()) falta.push(dados.tipo === 'PJ' ? 'CNPJ' : 'CPF');
        if (dados.tipo !== 'PJ' && !dados.profissao.trim()) falta.push('profissão');
        if (!dados.endereco.trim()) falta.push('endereço');
        if (!bairro && !/,[^,]+$/.test(dados.endereco.replace(/,\s*nº\s*[^,]*$/i, ''))) falta.push('bairro');
        if (falta.length) throw new Error('Para cadastrar, preencha: ' + falta.join(', ') + '.');
      } else dados.id = c.id;
      const res = await api('clientes.salvar', { cliente: dados });
      if (res.avisoPasta) avisar(res.avisoPasta, true);
      else avisar(novo ? (res.pasta && res.pasta.pasta_url ? 'Cliente cadastrado e ligado à pasta que já existia no Drive.' : 'Cliente cadastrado. A pasta no Drive será criada quando gerar o primeiro documento.') : 'Alterações salvas.');
      if (novo) location.hash = '#/modelos?cliente=' + encodeURIComponent(res.id) + '&novo=1'; else telaCliente(c.id);
    });
    return form;
  }

  /** Seção que abre e fecha pela seta (como "Editar cadastro"). Carrega o conteúdo só ao abrir. */
  /** Código para o cliente acompanhar os processos no site (araujoadvocaciasc.com.br/acompanhe). */
  function caixaAcesso(c) {
    const saida = h('div', {});
    const estado = h('p', {}, c.acesso_ativo
      ? h('span', {}, h('span', { class: 'tag ok' }, 'acesso ativo'), c.acesso_criado_em ? ` desde ${new Date(c.acesso_criado_em).toLocaleDateString('pt-BR')}` : '')
      : h('span', { class: 'tag' }, 'sem acesso'));
    const gerar = botao(c.acesso_ativo ? 'Gerar código novo' : 'Gerar código de acesso', async ev => {
      if (c.acesso_ativo && !confirm('O código antigo deixa de funcionar. Gerar um novo?')) return;
      ev.target.disabled = true;
      try {
        const r = await api('clientes.acesso', { id: c.id, acao: 'gerar' });
        let tel = telefoneWhats(c.telefone || ''); if (tel && tel.length <= 11) tel = '55' + tel;
        const nome = nomeProprioJS(String(c.nome || '').split(' ')[0]);
        const msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Agora você pode acompanhar seu processo pelo nosso site: ${r.link}\nDigite seu CPF e este código: ${r.codigo}\nGuarde o código e não o compartilhe. Qualquer dúvida, estamos à disposição.`;
        saida.replaceChildren(h('div', { class: 'nota ok' },
          h('p', {}, 'Código do cliente: ', h('strong', { class: 'codigo-acesso' }, r.codigo)),
          h('p', { class: 'peq' }, 'Ele aparece só agora. Mande para o cliente; se perder, gere um novo (o antigo deixa de valer).'),
          tel ? h('a', { class: 'btn sec wa', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener noreferrer' }, 'Mandar no WhatsApp') : h('p', { class: 'peq' }, 'Cliente sem telefone: copie o código e o link ' + r.link)));
        estado.replaceChildren(h('span', { class: 'tag ok' }, 'acesso ativo'), ' desde hoje');
        c.acesso_ativo = true;
      } catch (e) { avisar(e.message, true); }
      ev.target.disabled = false;
    });
    const revogar = botao('Desativar acesso', async () => {
      if (!confirm('O cliente não vai mais conseguir consultar pelo site. Desativar?')) return;
      try { await api('clientes.acesso', { id: c.id, acao: 'revogar' }); c.acesso_ativo = false; estado.replaceChildren(h('span', { class: 'tag' }, 'sem acesso')); saida.replaceChildren(); avisar('Acesso desativado.'); }
      catch (e) { avisar(e.message, true); }
    }, 'sec');
    return h('div', {},
      h('p', {}, 'Com o CPF e um código, o cliente vê no site a situação dos processos dele, a vara, a próxima audiência e a data da última movimentação. Ele não vê prazos internos, valores nem observações do escritório.'),
      estado, h('div', { class: 'acoes' }, gerar, revogar), saida);
  }

  /** WhatsApp → PDF: instruções, pasta de entrada e botão para converter agora. */
  function caixaWhats(c) {
    const saida = h('div', {});
    const btn = h('button', { type: 'button', class: 'btn' }, 'Converter agora');
    const linkEntrada = h('a', { class: 'btn sec', target: '_blank', rel: 'noopener noreferrer', href: '#' }, 'Abrir a pasta de entrada no Drive');
    api('whatsapp.entrada', {}).then(r => { linkEntrada.href = r.url; }).catch(() => { linkEntrada.hidden = true; });
    btn.addEventListener('click', async () => {
      btn.disabled = true; btn.textContent = 'Convertendo… (pode levar alguns minutos)';
      try {
        const r = await api('clientes.whatsapp', { id: c.id });
        const meus = r.feitos.filter(f => f.cliente_id === c.id);
        saida.replaceChildren(...[
          meus.length ? h('div', { class: 'nota ok' }, h('strong', {}, `${meus.length} conversa(s) convertida(s).`),
            h('ul', { class: 'lista-int' }, meus.map(f => h('li', {}, `${f.fotos} foto(s), ${f.outros} vídeo(s)/áudio(s)/outros · `,
              ...f.pdfs.map((u, i) => h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, f.pdfs.length > 1 ? ` PDF das fotos ${i + 1} ` : 'PDF das fotos')),
              f.conversa ? [' · ', h('a', { href: f.conversa, target: '_blank', rel: 'noopener noreferrer' }, 'conversa em PDF')] : '',
              ' · ', h('a', { href: f.pasta, target: '_blank', rel: 'noopener noreferrer' }, 'pasta com os arquivos'))))) :
            h('div', { class: 'nota alerta' }, 'Não achei nenhuma conversa deste cliente na pasta de entrada. Confira se o arquivo exportado terminou de subir para o Drive.'),
          r.erros.length ? h('div', { class: 'nota alerta' }, 'Problemas: ' + r.erros.join(' · ')) : null].filter(Boolean));
      } catch (e) { saida.replaceChildren(h('div', { class: 'nota alerta' }, e.message)); }
      btn.disabled = false; btn.textContent = 'Converter agora';
    });
    return h('div', {},
      h('p', {}, 'O WhatsApp não deixa nenhum sistema ler as conversas direto do celular. O jeito é exportar a conversa para o Drive; o painel faz o resto sozinho: junta as fotos num PDF (uma por página, com a data), guarda a conversa em PDF e salva vídeos e áudios numa subpasta, tudo na pasta deste cliente.'),
      h('ol', { class: 'passos' },
        h('li', {}, 'No celular, abra a conversa com o cliente no WhatsApp.'),
        h('li', {}, 'Toque nos ⋮ (Android) ou no nome do contato (iPhone) › Mais › ', h('strong', {}, 'Exportar conversa'), ' › ', h('strong', {}, 'Anexar mídia'), '.'),
        h('li', {}, 'Escolha ', h('strong', {}, 'Drive'), ' e salve na pasta ', h('strong', {}, 'ENTRADA DO WHATSAPP'), '.'),
        h('li', {}, 'Pronto: o robô converte nas próximas horas, ou aperte "Converter agora".')),
      h('p', { class: 'peq' }, 'Se o contato estiver salvo com outro nome, o painel também reconhece pelo telefone. Arquivos acima de 48 MB não abrem: nesse caso, selecione as fotos no celular, compartilhe para o Drive numa pasta com o nome do cliente dentro da ENTRADA DO WHATSAPP.'),
      h('div', { class: 'acoes' }, btn, linkEntrada), saida);
  }

  function secao(titulo, conteudo, aberto) {
    const det = h('details', { class: 'caixa secao', open: !!aberto }, h('summary', {}, titulo));
    const carregar = () => { if (det.dataset.ok) return; det.dataset.ok = '1'; det.append(typeof conteudo === 'function' ? conteudo() : conteudo); };
    if (aberto) carregar();
    det.addEventListener('toggle', () => { if (det.open) carregar(); });
    return det;
  }

  /** 8.11.1 (pedido da usuária): quantas parcelas faltam pagar — em vermelho na ficha (e no cartão da lista). */
  /** 8.12.3 (pedido da usuária): DITAR a observação pelo microfone, direto no cadastro do cliente. O texto aparece na caixa enquanto
      a pessoa fala (reconhecimento de voz do Chrome, em português) e dá para corrigir antes de salvar. "✨ Arrumar o texto" pede ao
      Gemini só pontuação e organização (sem inventar nada). Nada de áudio fica guardado: só o texto que for salvo. */
  function ditado(ta, clienteId) {
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const status = h('span', { class: 'ditado-status', 'aria-live': 'polite' });
    const bt = h('button', { type: 'button', class: 'btn sec ditado-bt', title: 'Falar a observação em vez de digitar' }, '🎙 Ditar');
    const arrumar = h('button', { type: 'button', class: 'btn sec', title: 'A IA só corrige a pontuação e organiza o que foi dito' }, '✨ Arrumar o texto');
    let rec = null, ligado = false;
    const parar = () => { ligado = false; try { rec && rec.stop(); } catch (e) { /* ok */ } bt.textContent = '🎙 Ditar'; bt.classList.remove('gravando'); status.textContent = ''; };
    bt.addEventListener('click', () => {
      if (!Rec) { avisar('Este navegador não faz ditado. Use o Google Chrome (no computador ou no celular).', true); return; }
      if (ligado) { parar(); return; }
      rec = new Rec(); rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = true;
      const base = () => (ta.value && !/\s$/.test(ta.value) ? ta.value + ' ' : ta.value);
      rec.onresult = ev => {
        let parcial = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const t = ev.results[i][0].transcript.trim();
          if (ev.results[i].isFinal) { ta.value = base() + t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.'); ta.dispatchEvent(new Event('input')); }
          else parcial += t + ' ';
        }
        status.textContent = parcial ? '… ' + parcial.trim() : 'ouvindo…';
      };
      rec.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') { avisar('O navegador não liberou o microfone: clique no cadeado ao lado do endereço e permita o microfone.', true); parar(); } };
      rec.onend = () => { if (ligado) { try { rec.start(); } catch (e) { parar(); } } };
      try { rec.start(); ligado = true; bt.textContent = '■ Parar'; bt.classList.add('gravando'); status.textContent = 'ouvindo…'; ta.focus(); } catch (e) { avisar('Não consegui ligar o microfone.', true); }
    });
    arrumar.addEventListener('click', async () => {
      if (ta.value.trim().length < 15) { avisar('Fale ou escreva a observação primeiro.', true); return; }
      if (ligado) parar();
      arrumar.disabled = true; const antes = arrumar.textContent; arrumar.textContent = 'Arrumando…';
      try { const r = await api('ia.organizarNota', { texto: ta.value, cliente_id: clienteId || '' }); if (r.texto) { ta.value = r.texto; avisar('Texto arrumado. Confira antes de salvar.'); } }
      catch (e) { avisar(e.message, true); }
      finally { arrumar.disabled = false; arrumar.textContent = antes; }
    });
    const caixa = h('span', { class: 'ditado' }, bt, arrumar, status);
    // saiu da tela com o microfone ligado: desliga
    const obs = new MutationObserver(() => { if (!caixa.isConnected) { parar(); obs.disconnect(); } }); setTimeout(() => obs.observe(document.body, { childList: true, subtree: true }), 0);
    return caixa;
  }

  /** 8.12.1: em que ponto do CRM / Funil o cliente está (clicar abre o funil já filtrado pelo nome). */
  const NOME_ETAPA_CRM = { novo: 'Novo contato', contato: 'Em conversa', cadastro: 'Cadastro enviado', cliente: 'Cadastro preenchido', atendido: 'Consulta feita', proposta: 'Procuração e contrato enviados', ganho: 'Contrato assinado', perdido: 'Não fechou' };
  function seloFunil(l, c) {
    if (!l) return null;
    return h('a', { class: 'selo-funil etapa-' + l.etapa, href: '#/crm?ver=lista&q=' + encodeURIComponent(c.nome), title: 'Abrir no CRM / Funil' },
      h('strong', {}, '📈 Funil: ' + (NOME_ETAPA_CRM[l.etapa] || l.etapa)), l.canal ? h('span', {}, ' · veio por ' + l.canal) : null);
  }
  function seloParcelas(p, cid) {
    if (!p || !p.abertas) return null;
    const rh = sessao.usuario.pode.ocultarValores;
    return h('a', { class: 'selo-parcelas' + (p.atrasadas ? ' atrasado' : ''), href: '#/cliente/' + cid, title: 'Ver os honorários deste cliente', onclick: ev => { ev.preventDefault(); const alvo = document.querySelector('.fin-cliente'); if (alvo) alvo.scrollIntoView({ behavior: 'smooth' }); else location.hash = '#/financeiro?ver=honorarios'; } },
      h('strong', {}, `💰 Faltam ${p.abertas} parcela${p.abertas === 1 ? '' : 's'}`),
      p.atrasadas ? h('span', {}, ` · ${p.atrasadas} atrasada${p.atrasadas === 1 ? '' : 's'}` + (rh ? '' : ` (${reais(p.valor_atrasado)})`)) : null,
      rh ? null : h('span', {}, ` · total em aberto ${reais(p.valor)}`),
      p.proxima ? h('span', {}, ` · próxima ${dataBR(p.proxima.vencimento)}`) : null);
  }

  async function telaCliente(id, params) {
    carregando();
    params = params || new URLSearchParams();
    const novo = id === 'novo';
    if (novo) {
      mostrar(
        h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Novo cliente'),
          h('p', {}, 'Só o necessário para a procuração e o contrato. Ao cadastrar, o painel cria a pasta do cliente em 02. CLIENTES e abre a aba Modelos para gerar os documentos.'))),
        formCliente({ tipo: 'PF', situacao: 'completo' }, true));
      document.getElementById('f-nome').focus();
      return;
    }
    const r = await api('clientes.obter', { id });
    const c = r.cliente;
    const incompleto = c.situacao && c.situacao !== 'completo';
    const pfFalta = c.tipo !== 'PJ';
    const faltam = [['cpf_cnpj', pfFalta ? 'CPF' : 'CNPJ'], ['profissao', 'profissão'], ['endereco', 'endereço'], ['telefone', 'telefone']]
      .filter(([k]) => !c[k] && !(!pfFalta && /rg|profissao/.test(k))).map(x => x[1]);
    const pf = c.tipo !== 'PJ';

    const endereco = [c.endereco, c.cidade && c.uf ? c.cidade + '/' + c.uf : c.cidade, c.cep ? 'CEP ' + c.cep : ''].filter(Boolean).join(' · ');

    // Observações: escreve aqui e vê depois, com data e quem escreveu
    const notas = () => {
      const lista = h('ul', { class: 'notas' });
      const desenhar = obs => {
        // 8.10: cada anotação tem "Editar" (corrige ou apaga; fica registrado quem editou)
        const brutas = String(obs || '').split('\n');
        const itens = brutas.map((l, i) => ({ l: l.trim(), i })).filter(x => x.l);
        const editar = (li, x, textoAtual) => {
          const ta = h('textarea', { rows: Math.min(14, Math.max(3, Math.ceil(textoAtual.length / 90))) }, textoAtual);
          const salvar = async apagar => {
            if (apagar && !confirm('Apagar esta observação? Fica registrado no histórico quem apagou.')) return;
            try { const r = await api('clientes.notaEditar', { id: c.id, indice: x.i, original: x.l, texto: apagar ? '' : ta.value }); c.observacoes = r.observacoes; desenhar(r.observacoes); avisar(apagar ? 'Observação apagada.' : 'Observação corrigida.'); }
            catch (e) { avisar(e.message, true); }
          };
          li.replaceChildren(ta, h('div', { class: 'acoes' }, botao('Salvar correção', () => salvar(false)), botao('Apagar', () => salvar(true), 'sec'), botao('Cancelar', () => desenhar(c.observacoes), 'sec')));
          ta.focus();
        };
        lista.replaceChildren(...(itens.length ? itens.map(x => {
          const m = /^\[(\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}) — ([^\]]+)\] (.*)$/.exec(x.l);
          const corpo = m ? m[3] : x.l.split(' | ').join('\n');
          const li = h('li', m ? {} : { class: 'antiga' },
            h('div', { class: 'nota-cab' }, m ? [h('strong', {}, m[2]), ' · ', m[1]] : 'registro antigo',
              h('button', { type: 'button', class: 'link nota-editar', title: 'Corrigir ou apagar esta observação', onclick: () => editar(li, x, corpo.replace(/\s*\(editado em [^)]*\)\s*$/, '')) }, '✎ editar')),
            h('div', { class: 'nota-texto' }, corpoNota(corpo)));
          return li;
        }) : [h('li', { class: 'vazia' }, 'Nenhuma observação ainda.')]));
      };
      desenhar(c.observacoes);
      const taNota = h('textarea', { name: 'texto', rows: 3, placeholder: 'Escreva ou dite (🎙) uma observação sobre o cliente (atendimento, combinado, pendência…) — sem limite de tamanho', 'aria-label': 'Nova observação' });
      const f = h('form', { class: 'nota-form', novalidate: true }, taNota,
        h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar observação'), ditado(taNota, c.id),
          h('a', { class: 'btn sec', href: '#/transcricao?cliente=' + encodeURIComponent(c.id), title: 'Grava a conversa (presencial, Meet ou WhatsApp no computador); a IA transcreve, resume e guarda aqui nas observações' }, '🎙 Gravar atendimento')), h('p', { class: 'erro' }));
      aoEnviar(f, async fd => {
        const r = await api('clientes.nota', { id: c.id, texto: fd.get('texto') });
        c.observacoes = r.observacoes; f.reset(); desenhar(r.observacoes); avisar('Observação salva.');
      });
      const antigas = String(c.obs_antigas || '').split('\n').filter(x => x.trim());
      return h('div', {}, f, lista, antigas.length ? h('details', { class: 'notas-antigas' }, h('summary', {}, `Observações antigas (${antigas.length})`),
        h('ul', { class: 'notas' }, antigas.map(l => { const m = /^\[(\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}) — ([^\]]+)\] (.*)$/.exec(l);
          return h('li', {}, h('div', { class: 'nota-cab' }, m ? [h('strong', {}, m[2]), ' · ', m[1]] : 'registro antigo'), h('div', { class: 'nota-texto' }, m ? m[3] : l)); }))) : null);
    };

    const procs = () => h('div', {},
      h('div', { class: 'acoes-sec' }, botao('Novo processo', () => { location.hash = '#/processo/novo?cliente=' + encodeURIComponent(c.id); }, 'sec')),
      r.processos.length > 1 ? h('p', { class: 'nota' }, `${c.nome.split(' ')[0]} tem ${r.processos.length} processos. Cada um anda sozinho, com a sua etapa, prazos e honorário.`) : null,
      tabela(['Processo', 'Etapa', 'Área', 'Órgão', 'Parte contrária', 'Situação'], r.processos, p => [
        h('td', { class: 'num', 'data-r': 'Processo' }, p.numero || '(sem número)', h('div', {}, acessoTribunal(p.numero))),
        h('td', { 'data-r': 'Etapa' }, (() => { const e = h('span', { class: 'tag etapa-tag' }, FASES[p.fase] || p.fase || '—'); if (CORES_FASE[p.fase]) { e.style.setProperty('background', CORES_FASE[p.fase]); e.style.setProperty('color', '#fff'); } return e; })()),
        h('td', { 'data-r': 'Área' }, p.area || '—', h('div', { class: 'peq' }, p.tribunal)),
        h('td', { 'data-r': 'Órgão' }, p.orgao),
        h('td', { 'data-r': 'Parte contrária' }, p.parte_contraria),
        h('td', { 'data-r': 'Situação' }, p.status === 'arquivado' ? h('span', { class: 'tag' }, 'arquivado') : h('span', { class: 'tag ok' }, 'em andamento'),
          p.proximo_ato ? h('div', { class: 'peq' }, p.proximo_ato) : null)
      ], p => { location.hash = '#/processo/' + p.id; }, 'Nenhum processo ligado a este cliente.'));

    const hons = () => {
      const caixa = h('div', { class: 'fin-cliente' }, h('p', { class: 'peq' }, 'Carregando…'));
      api('fin.honorarios', { cliente_id: c.id }).catch(() => []).then(hs => caixa.replaceChildren(
        h('div', { class: 'acoes-sec' }, botao('Novo honorário', () => { location.hash = '#/honorario/novo?cliente=' + c.id; }, 'sec')),
        tabela(['Tipo', 'Descrição', 'Recebido', 'Em atraso', 'Situação'], hs, x => [
          h('td', {}, TIPOS_HON[x.tipo] || x.tipo), h('td', {}, x.descricao), h('td', { class: 'num' }, reais(x.resumo.pago)),
          h('td', { class: 'num' }, x.resumo.atrasado ? h('span', { class: 'tag urgente' }, reais(x.resumo.atrasado)) : '—'), h('td', {}, x.situacao)
        ], x => { location.hash = '#/honorario/' + x.id; }, 'Nenhum honorário cadastrado.')));
      return caixa;
    };

    const pasta = () => { const d = caixaDocumentos(c); d.className = 'docs-pasta'; return d; };
    // 8.22: portal do cliente — o que está na pasta "PORTAL — O CLIENTE VÊ" aparece para baixar no /acompanhe/; o que ele envia cai em "ENVIADOS PELO CLIENTE"
    const portal = () => {
      const box = h('div', { class: 'portal-cli' }, h('p', { class: 'peq' }, 'Carregando…'));
      const desenhar = r => box.replaceChildren(
        r.semPasta ? h('p', { class: 'peq' }, 'O cliente ainda não tem pasta no Drive: ela nasce ao gerar o primeiro documento. Depois, os documentos do portal ficam numa subpasta dela.')
          : h('div', {},
            h('p', {}, r.url ? `${r.arquivos} documento(s) visíveis para o cliente no site (Acompanhe). Ponha na pasta só o que ele pode ver: contrato assinado, decisões, recibos.`
              : 'Crie a pasta do portal e ponha nela os documentos que o cliente pode baixar pelo site.'),
            h('div', { class: 'acoes-sec' },
              r.url ? h('a', { class: 'btn sec', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, '📤 Abrir a pasta do portal (o cliente vê)')
                : botao('📤 Criar a pasta do portal', async () => desenhar(await api('clientes.portal', { id: c.id, criar: true })), 'sec'),
              r.recebidos_url ? h('a', { class: 'btn sec', href: r.recebidos_url, target: '_blank', rel: 'noopener noreferrer' }, '📥 Documentos enviados pelo cliente') : null),
            r.tem_acesso ? null : h('p', { class: 'nota' }, 'O cliente ainda não tem código de acesso ao site: gere em "Acesso do cliente ao site".')));
      api('clientes.portal', { id: c.id }).then(desenhar).catch(e => box.replaceChildren(h('p', { class: 'erro' }, e.message)));
      return box;
    };
    const assinBox = h('div');
    // 8.10: onde o atendimento parou — documento gerado → assinatura → assinado → financeiro (uma linha só)
    const jornada = h('div');
    api('documentos.assinaturas', { cliente_id: c.id, todas: true }).then(l => {
      const a = (l || []).slice().sort((x, y) => (x.gerado_em || '') < (y.gerado_em || '') ? 1 : -1)[0];
      if (!a) return;
      const passo = (rot, sub, est) => h('li', { class: 'jor-' + est }, h('span', { class: 'jor-bola' }, est === 'ok' ? '✓' : est === 'agora' ? '•' : ''), h('b', {}, rot), sub ? h('span', { class: 'peq' }, sub) : null);
      const ass = a.situacao === 'assinado', desist = a.situacao === 'não assinou';
      const fin = !a.tem_honorarios ? ['Financeiro', ass ? 'sem honorário no contrato gerado' : '', ass ? 'ok' : 'falta']
        : a.honorarios_lancados ? ['Financeiro lançado', /^\d{4}-\d{2}-\d{2}/.test(a.honorarios_lancados) ? dataBR(a.honorarios_lancados.slice(0, 10)) : '', 'ok']
        : ['Financeiro', ass ? 'falta lançar o honorário' : 'entra ao assinar', ass ? 'agora' : 'falta'];
      jornada.replaceChildren(h('section', { class: 'caixa jornada' }, h('h2', {}, 'Onde o atendimento está'),
        h('ol', { class: 'jor-linha' },
          passo('Documentos gerados', (a.gerado_em ? dataBR(a.gerado_em.slice(0, 10)) : '') + (a.documentos ? ' · ' + String(a.documentos).slice(0, 60) : ''), 'ok'),
          passo(desist ? 'Não vai assinar' : 'Assinatura', desist ? '' : ass ? '' : `aguardando há ${a.dias || 0} dia(s)`, desist ? 'parou' : ass ? 'ok' : 'agora'),
          passo('Assinado', ass && a.assinado_em ? dataBR(String(a.assinado_em).slice(0, 10)) : '', ass ? 'ok' : 'falta'),
          passo(fin[0], fin[1], desist ? 'falta' : fin[2])),
        ass ? h('p', { class: 'peq' }, 'Marcou "Assinado" por engano ou o cliente desistiu? ', botao('↩ Desfazer "Assinado"', async ev => {
          if (!confirm(`Voltar ${c.nome} para "aguardando assinatura"? A petição inicial sem número criada no "Assinado" é APAGADA e o honorário lançado ao assinar sai do Financeiro (parcelas pagas ficam).`)) return;
          ev.target.disabled = true;
          try { await api('documentos.assinatura', { id: a.id, acao: 'desfazer_assinado' }); avisar('Pronto: voltou para "aguardando assinatura".'); rota(); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        }, 'mini sec'), ' ', botao('Não vai fechar', async ev => {
          if (!confirm(`${c.nome} não vai fechar? A petição inicial sem número é arquivada e o honorário lançado ao assinar sai do Financeiro (parcelas pagas ficam).`)) return;
          ev.target.disabled = true;
          try { const r = await api('documentos.assinatura', { id: a.id, acao: 'desistiu' }); avisar('Pronto: não fechou.' + (r && r.honorarios ? '' : '')); rota(); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        }, 'mini sec')) : desist ? h('p', { class: 'peq' }, 'Marcou "Não vai fechar" e o cliente fechou? ', botao('↩ Fechou sim', async ev => {
          if (!confirm(`${c.nome} fechou? Volta a petição inicial (com a tarefa) e o honorário combinado no contrato entra no Financeiro.`)) return;
          ev.target.disabled = true;
          try { const r = await api('documentos.assinatura', { id: a.id, acao: 'fechou' }); avisar('Pronto: fechou.' + (r && r.lancados ? ' Honorário lançado no Financeiro.' : '')); rota(); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        }, 'mini')) : null));
    }).catch(() => {});
    api('documentos.assinaturas', { cliente_id: c.id }).then(l => {
      const b = blocoAssinaturas(l, '✍ Documentos aguardando assinatura');
      if (b) assinBox.replaceChildren(b);
      else assinBox.replaceChildren(h('p', { class: 'peq acoes-sec' }, 'Fez procuração ou contrato fora do painel e o cliente ainda não assinou? ',
        botao('Marcar "aguardando assinatura"', async ev => { ev.target.disabled = true; try { await api('documentos.assinatura', { acao: 'criar', cliente_id: c.id }); avisar('Marcado. Em 7 dias sem assinatura o painel lembra.'); rota(); } catch (e) { avisar(e.message, true); ev.target.disabled = false; } }, 'mini sec')));
    }).catch(() => {});
    // 8.36 (pedido da usuária: "ao clicar na pessoa, uma FICHA COMPLETA, mais automática"): visão geral com tudo do cliente
    // numa tela só — dados, processos, próximos atos, financeiro e as últimas anotações —, sem faixas soltas por cima
    const abrirAba = qual => { if (fichaEmAbas.abrir) fichaEmAbas.abrir(qual); const d = document.querySelector('.ficha-abas'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    const tel = telefoneWhats(c.telefone);
    const idade = c.nascimento && /^\d{4}-\d{2}-\d{2}/.test(c.nascimento) ? Math.floor((Date.now() - new Date(c.nascimento + 'T12:00:00').getTime()) / 31557600000) : null;
    const visaoGeral = () => {
      const card = (tit, link, ...corpo) => h('section', { class: 'fg-card' }, h('header', {}, h('h2', {}, tit), link || null), ...corpo);
      const dado = (rot, val) => val ? [h('dt', {}, rot), h('dd', {}, val)] : [];
      // 8.52.3 (pedido da usuária): botão pequeno "📋 qualificação" no quadro Dados do cliente (copia o parágrafo pronto)
      const dados = card('Dados do cliente', h('span', { class: 'fg-links' },
          h('button', { type: 'button', class: 'link fg-link', title: qualificacaoCliente(c), onclick: () => copiar(qualificacaoCliente(c), 'Qualificação copiada: é só colar.') }, '📋 qualificação'),
          h('button', { type: 'button', class: 'link fg-link', onclick: () => abrirAba('cadastro') }, '✎ editar')),
        h('dl', { class: 'fg-dados' },
          ...dado(pf ? 'CPF' : 'CNPJ', c.cpf_cnpj), ...dado('RG', pf ? c.rg : ''), ...dado('Nascimento', c.nascimento ? dataBR(c.nascimento) + (idade ? ` (${idade} anos)` : '') : ''),
          ...dado('Estado civil', pf ? c.estado_civil : ''), ...dado('Profissão', pf ? c.profissao : ''), ...dado('Representante', pf ? '' : c.representante),
          ...dado('Telefone', c.telefone ? [c.telefone, tel ? h('a', { class: 'fg-wa', href: 'https://wa.me/' + tel, target: '_blank', rel: 'noopener' }, 'WhatsApp') : null] : ''),
          ...dado('E-mail', c.email), ...dado('Endereço', endereco), ...dado('CTPS', pf ? c.ctps : ''), ...dado('PIS/NIS', pf ? c.pis : ''), ...dado('CNH', pf ? c.cnh : ''), ...dado('Naturalidade', pf ? c.naturalidade : ''), ...dado('Mãe', pf ? c.nome_mae : ''), ...dado('Pai', pf ? c.nome_pai : ''), ...dado('Falecido(a)', c.falecido === 'sim' ? 'Sim' + (c.obito_em ? ' — óbito em ' + dataBR(c.obito_em) : '') : ''), ...dado('Banco', [c.banco, c.agencia ? 'ag. ' + c.agencia : '', c.conta ? 'conta ' + c.conta : ''].filter(Boolean).join(' · ')), ...dado('Pix', c.pix), ...dado('Indicado por', c.indicado_por ? c.indicado_por + (c.indicacao_pct ? ' · comissão ' + String(c.indicacao_pct).replace('.', ',') + '%' + (c.indicacao_base === 'todos' ? ' de todos os honorários' : ' do êxito') : '') : ''), ...dado('Bairro', c.bairro || h('span', { class: 'peq' }, 'falta — o PJe pede (✎ editar)')), ...dado('Área', c.area), ...dado('Tipo de ação', c.tipo_acao), ...dado('Como chegou', c.origem)),
        faltam.length ? h('p', { class: 'fg-falta' }, 'Falta: ', h('b', {}, faltam.join(', ')), ' ', h('button', { type: 'button', class: 'link', onclick: () => abrirAba('cadastro') }, 'completar')) : null);
      const hoje = hojeISO();
      const ativos = r.processos.filter(p => p.status !== 'arquivado');
      const procCard = card(`Processos (${r.processos.length})`, r.processos.length ? h('button', { type: 'button', class: 'link fg-link', onclick: () => abrirAba('processos') }, 'ver todos') : null,
        r.processos.length ? h('ul', { class: 'fg-procs' }, (ativos.length ? ativos : r.processos).slice(0, 5).map(p => {
          const et = h('span', { class: 'fg-fase' }, FASES[p.fase] || p.fase || 'Em andamento'); if (CORES_FASE[p.fase]) et.style.setProperty('--cor', CORES_FASE[p.fase]);
          return h('li', { onclick: () => { location.hash = '#/processo/' + p.id; } },
            h('div', {}, h('b', { class: 'num' }, p.numero || 'Petição inicial (a ajuizar)'), h('small', {}, [p.area, p.orgao, p.parte_contraria ? 'contra ' + p.parte_contraria : ''].filter(Boolean).join(' · '))),
            h('div', { class: 'fg-proc-lado' }, et, p.proximo_ato_data && p.proximo_ato_data >= hoje ? h('small', {}, atoComData(p.proximo_ato || 'Próximo ato', p.proximo_ato_data)) : null));
        })) : h('div', { class: 'fg-vazio' }, h('p', {}, 'Ainda sem processo. Quando contratar, abra a ação: ela vai para Petição inicial e a tarefa vai para quem faz as iniciais.'), botao('Cliente contratou: abrir ação', () => caixaAbrirAcao(c), 'mini')));
      const fin = r.parcelas || {};
      const rh = sessao.usuario.pode.ocultarValores;
      const finCard = sessao.usuario.pode.financeiro ? card('Financeiro', h('button', { type: 'button', class: 'link fg-link', onclick: () => abrirAba('cobrancas') }, 'ver honorários'),
        fin.abertas ? h('div', { class: 'fg-fin' + (fin.atrasadas ? ' atrasado' : '') },
          h('div', {}, h('small', {}, 'Parcelas em aberto'), h('b', {}, String(fin.abertas))),
          h('div', {}, h('small', {}, 'Atrasadas'), h('b', {}, String(fin.atrasadas || 0))),
          rh ? null : h('div', {}, h('small', {}, 'Total em aberto'), h('b', {}, reais(fin.valor || 0))),
          fin.proxima ? h('div', {}, h('small', {}, 'Próxima'), h('b', {}, dataBR(fin.proxima.vencimento))) : null)
          : h('p', { class: 'peq' }, 'Nenhuma parcela em aberto.')) : null;
      const obs = String(c.observacoes || '').split('\n').map(x => x.trim()).filter(Boolean);
      const ultimas = obs.slice(-3).reverse();
      const taRap = h('input', { type: 'text', placeholder: 'Anotar algo rápido (Enter salva)…', 'aria-label': 'Anotação rápida' });
      const listaObs = h('ul', { class: 'fg-notas' }, ultimas.length ? ultimas.map(o => { const m = /^\[([^\]]+)\]\s*(.*)$/.exec(o); return h('li', {}, m ? h('small', {}, m[1]) : null, h('span', {}, (m ? m[2] : o).split(/\s*⏎\s*/)[0])); }) : [h('li', { class: 'peq' }, 'Nenhuma anotação ainda.')]);
      const fRap = h('form', { class: 'fg-nota-rapida' }, taRap, h('button', { type: 'submit', class: 'btn mini' }, 'Salvar'));
      fRap.addEventListener('submit', async ev => { ev.preventDefault(); const t = taRap.value.trim(); if (!t) return;
        try { const x = await api('clientes.nota', { id: c.id, texto: t }); c.observacoes = x.observacoes; avisar('Anotação salva.'); rota(); } catch (e) { avisar(e.message, true); } });
      const notasCard = card(`Anotações (${obs.length})`, h('button', { type: 'button', class: 'link fg-link', onclick: () => abrirAba('anotacoes') }, 'ver todas'), fRap, listaObs);
      // 8.37.3 (pedido da usuária: "fiz procuração e contrato para trabalhista e previdenciário, mas só tem previdenciário — são duas ações"):
      // o cadastro diz uma área e não há processo dela → aviso com o botão para abrir a outra ação
      const semAr = s0 => String(s0 || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().slice(0, 6);
      const areaCad = c.area || ((/trabalh/i.test(c.tipo_acao || '') && 'Trabalhista') || (/previd|inss|aposent|benef/i.test(c.tipo_acao || '') && 'Previdenciário') || '');
      const temArea = !areaCad || (r.processos || []).some(p => p.status !== 'arquivado' && semAr(p.area) === semAr(areaCad));
      const avisoOutraAcao = !temArea && (r.processos || []).some(p => p.status !== 'arquivado') ? h('div', { class: 'nota alerta outra-acao' },
        h('strong', {}, `O cadastro diz ${areaCad}, mas não há processo de ${areaCad}. `),
        'Se são duas ações (ex.: trabalhista e previdenciária), abra a outra: cada ação tem o seu processo, a sua etapa e o seu honorário. ',
        h('button', { type: 'button', class: 'btn mini', onclick: () => caixaAbrirAcao(c, true) }, `＋ Abrir a ação de ${areaCad}`)) : null;
      return h('div', { class: 'fg' }, h('div', { class: 'fg-col' }, avisoOutraAcao, procCard, notasCard, jornada, assinBox), h('div', { class: 'fg-col fg-lado' }, dados, finCard));
    };
    const iniciais = String(c.nome || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    const mais = h('details', { class: 'cb-mais fg-mais' }, h('summary', { title: 'Mais ações' }, '⋯'),
      h('div', { class: 'cb-mais-menu' },
        sessao.usuario.pode.usuarios && window.GESTAO && window.GESTAO.mandarLinkCadastro
          ? h('button', { type: 'button', class: 'btn sec', onclick: () => window.GESTAO.mandarLinkCadastro(r.lead ? { id: r.lead.id } : { cliente_id: c.id }, () => apiFresco('clientes.obter', { id: c.id }).catch(() => {})) }, '📝 Pedir o cadastro ao cliente') : null,
        h('button', { type: 'button', class: 'btn sec', onclick: () => caixaAbrirAcao(c, !!r.processos.length) }, r.processos.length ? '＋ Nova ação' : '＋ Abrir ação'),
        h('a', { class: 'btn sec', href: '#/transcricao?cliente=' + encodeURIComponent(c.id) }, '🎙 Gravar atendimento'),
        h('a', { class: 'btn sec', href: '#/honorario/novo?cliente=' + encodeURIComponent(c.id) }, '💰 Novo honorário')));
    mostrar(
      h('header', { class: 'fg-topo' },
        h('span', { class: 'fg-av' }, iniciais),
        h('div', { class: 'fg-tit' }, h('h1', {}, c.nome),
          h('p', {}, [c.cidade && c.uf ? c.cidade + '/' + c.uf : c.cidade, c.area, r.processos.length ? `${r.processos.length} processo${r.processos.length === 1 ? '' : 's'}` : 'sem processo'].filter(Boolean).join(' · ')),
          h('div', { class: 'fg-selos' }, seloJornada(r.jornada), incompleto ? h('span', { class: 'tag atencao' }, 'cadastro incompleto') : null,
            r.parcelas && r.parcelas.atrasadas ? h('span', { class: 'cb-chip atraso' }, `${r.parcelas.atrasadas} parcela(s) atrasada(s)`) : null, seloFunil(r.lead, c))),
        h('div', { class: 'fg-acoes' },
          tel ? h('a', { class: 'btn wa', href: 'https://wa.me/' + tel, target: '_blank', rel: 'noopener' }, 'WhatsApp') : null,
          h('a', { class: 'btn', href: '#/modelos?cliente=' + encodeURIComponent(c.id) }, 'Gerar documentos'),
          // 8.52: copia a qualificação pronta (só com o que está no cadastro)
          h('button', { type: 'button', class: 'btn mini sec', title: qualificacaoCliente(c), onclick: () => copiar(qualificacaoCliente(c), 'Qualificação copiada: é só colar.') }, '📋 Qualificação'),
          h('button', { type: 'button', class: 'btn sec', onclick: () => abrirAba('cadastro') }, '✎ Editar'), mais)),
      // abas: Visão geral · Processos · Cobranças · Anotações · Documentos · Cadastro
      fichaEmAbas(c.id, [
        ['resumo', 'Visão geral', visaoGeral],
        ['processos', `Processos (${r.processos.length})`, procs],
        sessao.usuario.pode.financeiro ? ['cobrancas', 'Cobranças', hons] : null,
        ['anotacoes', 'Anotações', notas],
        ['audiencias', 'Audiências', () => { // 8.49: todas as audiências do cliente (próximas + histórico), como na tela Audiências
          const box = h('div', { class: 'caixa' }, h('p', { class: 'peq' }, 'Carregando as audiências…'));
          telaAudiencias(new URLSearchParams(), c.id).then(el => box.replaceChildren(el)).catch(e => box.replaceChildren(h('p', { class: 'erro' }, e.message)));
          return box; }],
        ['documentos', 'Documentos e portal', () => h('div', {}, secao('Pasta do cliente', pasta, true), secao('Portal do cliente (documentos no site)', portal, false), secao('Acesso do cliente ao site (acompanhar processo)', () => caixaAcesso(c), false))],
        ['cadastro', 'Cadastro', () => h('div', { class: 'caixa editar-cad' }, formCliente(c, false))]
      ], incompleto ? 'cadastro' : ''));
  }

  /** 8.25: abas da ficha do cliente. Cada aba só monta o conteúdo quando é aberta; lembra a última aba na sessão (por cliente). */
  function fichaEmAbas(id, abas, inicial) {
    abas = abas.filter(Boolean);
    let salva = ''; try { salva = sessionStorage.getItem('ficha_aba_' + id) || ''; } catch (e) { /* ok */ }
    let atual = inicial || (abas.some(a => a[0] === salva) ? salva : 'resumo');
    const corpo = h('div', { class: 'ficha-corpo', role: 'tabpanel' });
    const feitos = {};
    const barra = h('div', { class: 'ficha-abas', role: 'tablist' });
    const abrir = qual => {
      atual = qual; try { sessionStorage.setItem('ficha_aba_' + id, qual); } catch (e) { /* ok */ }
      barra.querySelectorAll('button').forEach(b => { const on = b.dataset.aba === qual; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
      const a = abas.find(x => x[0] === qual) || abas[0];
      if (!feitos[a[0]]) feitos[a[0]] = typeof a[2] === 'function' ? a[2]() : a[2];
      corpo.replaceChildren(feitos[a[0]]);
    };
    barra.append(...abas.map(a => h('button', { type: 'button', role: 'tab', 'data-aba': a[0], onclick: () => abrir(a[0]) }, a[1])));
    fichaEmAbas.abrir = abrir;
    const el = h('div', { class: 'ficha-abas-caixa' }, barra, corpo);
    abrir(atual);
    return el;
  }

  /* ---------- processos ---------- */

  // Etapas do processo, na ordem em que acontecem
  const FASES = { contratado: 'Petição inicial', ajuizado: 'Ajuizado (citação)', conciliacao: 'Audiência de conciliação', andamento: 'Em andamento (defesa e réplica)',
    pericia: 'Perícia', instrucao: 'Audiência de instrução', sentenca: 'Sentença', acordo: 'Acordo', homologacao: 'Homologação', recurso: 'Recurso',
    execucao: 'Execução / cumprimento', extinto: 'Encerrado / arquivado' };
  // colunas do quadro (Acordo e Homologação ficam juntos)
  const COLUNAS_PROC = [['contratado', ['contratado']], ['protocolar', ['contratado']], ['ajuizado', ['ajuizado']], ['conciliacao', ['conciliacao']], ['andamento', ['andamento']],
    ['pericia', ['pericia']], ['instrucao', ['instrucao']], ['sentenca', ['sentenca']], ['acordo', ['acordo', 'homologacao']], ['recurso', ['recurso']],
    ['execucao', ['execucao']], ['extinto', ['extinto']]];
  const NOME_COLUNA = { acordo: 'Acordo / homologação', protocolar: 'Protocolar' };
  /* 8.47: "Petição inicial" = a fazer; "Protocolar" = inicial feita (mandar ao cliente e protocolar). As duas são a etapa contratado. */
  const colunaDoProc = p => { const f = p.fase || 'andamento'; if (f === 'contratado') return p.inicial_feita_em ? 'protocolar' : 'contratado'; return (COLUNAS_PROC.find(c => c[0] !== 'protocolar' && c[1].includes(f)) || ['andamento'])[0]; };
  function linkInicialCliente(nomeCliente, tel) {
    const t = telefoneWhats(tel || ''); if (!t) return '';
    const nome = nomeProprioJS(String(nomeCliente || '').split(' ')[0]);
    return 'https://wa.me/' + t + '?text=' + encodeURIComponent(`Olá${nome ? ', ' + nome : ''}! Aqui é do escritório ${NOME_ESC()}. Sua petição inicial ficou pronta e vou te enviar o arquivo logo abaixo para você ler com calma. ` +
      `Veja se está tudo certo, se ficou alguma informação de fora ou se você quer mudar alguma coisa. Assim que você aprovar, damos entrada no processo e te mandamos o número para acompanhar pelo site: https://araujoadvocaciasc.com.br/acompanhe/`);
  }
  function etiquetaFase(f) { return f ? h('span', { class: 'tag fase fase-' + f }, FASES[f] || f) : '—'; }

  /** Mensagem pronta para avisar o cliente do processo (opcional: com um código novo de acesso ao site). */
  function whatsProcesso(p, cliente, codigo, jaTem) {
    let tel = telefoneWhats((cliente && cliente.telefone) || '');
    if (!tel) return null;
    if (tel.length <= 11) tel = '55' + tel;
    const nome = nomeProprioJS(String((cliente && cliente.nome) || '').split(' ')[0]);
    const site = 'https://araujoadvocaciasc.com.br/acompanhe/';
    const corpo = p.numero
      ? `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Informamos que sua ação foi protocolada na Justiça: processo nº ${p.numero}${p.orgao ? ' (' + p.orgao + ')' : ''}. Vamos acompanhar cada passo e avisar você das novidades.`
      : `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Recebemos sua procuração e o contrato. Já estamos preparando a sua ação e avisaremos assim que ela for protocolada.`;
    const acomp = codigo ? `\n\nVocê também pode acompanhar pelo nosso site: ${site}\nDigite seu CPF e este código: ${codigo} (guarde e não compartilhe).`
      : jaTem ? `\n\nVocê também pode acompanhar pelo nosso site: ${site} com o seu CPF e o código de acesso que já enviamos (se perdeu, é só pedir).`
      : `\n\nVocê também pode acompanhar pelo nosso site: ${site} (se ainda não tem o código de acesso, é só pedir para nós).`;
    return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(corpo + acomp);
  }
  /** Campo do número do processo na janela "Quem fez a petição inicial?". */
  function campoNumeroInicial() {
    const inp = h('input', { id: 'f-num-inicial', inputmode: 'numeric', maxlength: 25, placeholder: '0000000-00.0000.0.00.0000 (deixe vazio se ainda não saiu)' });
    const el = h('div', { class: 'campo-inicial' }, h('label', { for: 'f-num-inicial' }, 'Número do processo (se já protocolou)'), inp,
      h('p', { class: 'peq' }, 'Com o número, o processo vai para "Em andamento". Sem ele, a inicial fica em "Protocolar" (feita, ainda não protocolada).'));
    el.valor = () => inp.value.trim();
    return el;
  }
  /** 8.47: "Protocolar →" — número do processo OBRIGATÓRIO (só se sabe depois de protocolar) + vara. */
  function campoProtocolo() {
    const num = h('input', { id: 'f-num-prot', inputmode: 'numeric', maxlength: 25, placeholder: '0000000-00.0000.0.00.0000', required: true });
    const vara = h('input', { id: 'f-vara-prot', maxlength: 200, placeholder: 'Ex.: 1ª Vara do Trabalho de Tubarão' });
    const erro = h('p', { class: 'erro' });
    const el = h('div', { class: 'campo-inicial' }, h('label', { for: 'f-num-prot' }, 'Número do processo (saiu no protocolo)'), num,
      h('label', { for: 'f-vara-prot' }, 'Vara / juízo (se já apareceu)'), vara, erro,
      h('p', { class: 'peq' }, 'O processo vai para "Em andamento" e o painel já prepara o aviso ao cliente com o número e o código do Acompanhe.'));
    el.valor = () => ({ numero: num.value.trim(), orgao: vara.value.trim() });
    el.validar = () => { const ok = /^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$/.test(num.value.trim()); erro.textContent = ok ? '' : 'Informe o número do processo no padrão 0000000-00.0000.0.00.0000 (só sai depois de protocolar).'; if (!ok) num.focus(); return ok; };
    return el;
  }

  /** 8.11: "Não vai fechar" — o cliente desistiu (mesmo se alguém marcou "Assinado" por engano). Arquiva a inicial sem número,
   *  cancela a tarefa e tira do Financeiro o honorário lançado ao assinar (só parcelas não pagas). */
  function botaoNaoFechou(p, cls) {
    return h('button', { type: 'button', class: 'btn mini ' + (cls || 'sec'), title: 'O cliente não vai fechar: arquiva esta petição inicial e cancela o honorário lançado', onclick: async ev => {
      ev.stopPropagation();
      const motivo = prompt(`${p.cliente_nome || 'Cliente'} não vai fechar?\n\nA petição inicial é arquivada, a tarefa da inicial é cancelada e o honorário lançado ao assinar sai do Financeiro (parcelas já pagas não são mexidas).\n\nMotivo (opcional):`, 'cliente desistiu');
      if (motivo === null) return;
      ev.target.disabled = true;
      try {
        const r = await api('processos.naoFechou', { id: p.id, motivo });
        avisar('Pronto: não fechou.' + (r.honorarios ? ` ${r.honorarios} honorário(s) e ${r.parcelas} parcela(s) saíram do Financeiro.` : ''));
        if (location.hash.startsWith('#/processo/')) location.hash = '#/processos'; else rota();
      } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
    } }, 'Não vai fechar');
  }

  /** 8.37.3 (pedido da usuária: "botei não fechar e fechou"; "um sinalzinho de apagar a petição, às vezes nem foi protocolado"):
   *  processo SEM número → "🗑 Apagar este processo"; arquivado pelo "Não vai fechar" → "↩ Fechou sim". */
  function caixaDesfazerProcesso(p) {
    if (p.numero) return null;
    const naoFechou = p.status === 'arquivado' && /Não fechou:/.test(p.observacoes || '');
    const apagar = h('button', { type: 'button', class: 'btn mini sec perigo', title: 'Ainda não foi protocolado: apaga o processo e cancela as tarefas dele', onclick: async ev => {
      if (!confirm(`Apagar este processo de ${p.cliente_nome || 'cliente'}${p.tipo_acao ? ' (' + p.tipo_acao + ')' : ''}?\n\nSó dá porque ainda não tem número (não foi protocolado). As tarefas dele são canceladas.`)) return;
      // 8.49: pergunta se o honorário desta ação sai junto (parcelas não pagas são apagadas; as pagas ficam registradas)
      const hon = sessao.usuario.pode.financeiro && confirm('Apagar também o HONORÁRIO lançado para esta ação?\n\nOK = sim, a ação não vai ter: as parcelas não pagas saem do Financeiro (as já pagas ficam registradas).\nCancelar = não, manter o honorário.');
      ev.target.disabled = true;
      try { const r = await api('processos.apagar', { id: p.id, honorario: hon }); avisar('Processo apagado.' + (r.tarefas ? ` ${r.tarefas} tarefa(s) cancelada(s).` : '') + (r.honorarios ? ` ${r.honorarios} honorário(s) retirado(s) (${r.parcelas} parcela(s) em aberto apagadas).` : hon ? ' Não havia honorário ligado a esta ação.' : '')); location.hash = p.cliente_id ? '#/cliente/' + p.cliente_id : '#/processos'; }
      catch (e) { avisar(e.message, true); ev.target.disabled = false; }
    } }, '🗑 Apagar este processo (não foi protocolado)');
    const fechou = naoFechou ? h('button', { type: 'button', class: 'btn mini', onclick: async ev => {
      if (!confirm('O cliente fechou? A petição inicial volta (etapa "Petição inicial"), a tarefa da inicial é reaberta e o honorário combinado no contrato volta para o Financeiro.')) return;
      ev.target.disabled = true;
      try { const r = await api('processos.fechouSim', { id: p.id }); avisar('Pronto: voltou para a petição inicial.' + (r.lancados ? ' Honorário lançado no Financeiro.' : '')); rota(); }
      catch (e) { avisar(e.message, true); ev.target.disabled = false; }
    } }, '↩ Fechou sim (voltar para a petição inicial)') : null;
    return h('div', { class: 'acoes-sec desfazer-proc' }, naoFechou ? h('span', { class: 'peq' }, 'Este processo foi arquivado pelo "Não vai fechar". ') : h('span', { class: 'peq' }, 'Sem número (ainda não protocolado). '), fechou, apagar);
  }

  /** Processo "a ajuizar": 1) avisar o cliente no WhatsApp; 2) Conferido (quem fez a inicial e, se já tiver, o número). */
  function caixaPeticaoInicial(p, cliente) {
    // 8.11.2 (pedido da usuária): primeiro a petição inicial vai para o CLIENTE ler e aprovar; depois de mandar no WhatsApp,
    // o "✓ Conferido" aparece junto, no mesmo passo (quem fez a inicial e, se já protocolou, o número)
    const msgFeita = (() => {
      const tel = telefoneWhats(cliente && cliente.telefone); if (!tel) return null;
      const nome = nomeProprioJS(String(cliente.nome || '').split(' ')[0]);
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(`Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Sua petição inicial ficou pronta e vou te enviar o arquivo logo abaixo para você ler com calma. ` +
        `Veja se está tudo certo, se ficou alguma informação de fora ou se você quer mudar alguma coisa. Assim que você aprovar, damos entrada no processo e te mandamos o número para acompanhar pelo site: https://araujoadvocaciasc.com.br/acompanhe/`);
    })();
    const conferido = botaoConferido('inicial', p.id, 'Quem protocolou a petição inicial?', campoProtocolo, 'Protocolar →');
    let enviado = !!p.inicial_enviada_em; try { enviado = enviado || sessionStorage.getItem('inicial_wa_' + p.id) === '1'; } catch (e) { /* segue */ }
    const lugarConf = h('span', { class: 'inicial-conf' }, enviado || !msgFeita ? conferido : null);
    const wa = msgFeita ? h('a', { class: 'btn mini wa', href: msgFeita, target: '_blank', rel: 'noopener noreferrer', onclick: () => {
      api('processos.inicialEnviada', { id: p.id }).catch(() => {}); // 8.47: o quadro mostra "✓ cliente avisado" e o "Protocolar →"
      try { sessionStorage.setItem('inicial_wa_' + p.id, '1'); } catch (e) { /* segue */ }
      setTimeout(() => { lugarConf.replaceChildren(conferido); lugarConf.classList.add('aparece'); }, 300);
    } }, 'WhatsApp: mandar a inicial ao cliente') : h('span', { class: 'peq' }, 'Cliente sem telefone');
    return h('section', { class: 'caixa inicial-caixa destaque-caixa' },
      h('div', { class: 'inicial-cab' }, h('span', { class: 'inicial-ico', 'aria-hidden': 'true' }, '⚖'),
        h('div', { class: 'inicial-tit' }, h('h2', {}, 'Petição inicial'), h('p', { class: 'peq' }, p.responsavel ? 'Responsável: ' + (p.responsavel === sessao.usuario.usuario ? 'você' : p.responsavel) + ' · está nas Tarefas dessa pessoa' : 'Vai sozinha para quem cuida da área (Configurações › Quem faz o quê).')),
        h('div', { class: 'barra' }, botoesEuFaco('inicial', p.id, ''), botaoNaoFechou(p))),
      h('ol', { class: 'passos-inicial' },
        h('li', {}, h('span', { class: 'passo-n' }, '1'),
          h('div', {}, h('strong', {}, enviado ? '✓ Inicial mandada ao cliente — agora protocole' : 'Mande a inicial para o cliente aprovar'), h('div', { class: 'peq' }, enviado ? 'Depois de protocolar no sistema do tribunal, aperte "Protocolar →" e informe o número do processo (e a vara).' : 'A mensagem diz que a petição está pronta e pede para ver se está certa ou se quer mudar algo. Anexe o arquivo no WhatsApp. Depois de mandar, aparece o "Protocolar →" (com o número do processo).')),
          h('div', { class: 'barra inicial-acoes' }, wa, lugarConf))));
  }

  /** 8.11: o código do Acompanhe gerado ao protocolar só existe nesta aba (o servidor guarda embaralhado). */
  const PROTOCOLOS = {};
  function guardarProtocolo(id, r) { PROTOCOLOS[id] = r; }
  function caixaAvisarCliente(p, cliente, novo) {
    const saida = h('div', { class: 'barra' });
    const prot = PROTOCOLOS[p.id] || null;
    const desenhar = cod => { const l = whatsProcesso(p, cliente, cod, prot && prot.ja_tinha_codigo); saida.replaceChildren(l ? h('a', { class: 'btn wa', href: l, target: '_blank', rel: 'noopener noreferrer', onclick: () => registrarWhats({ numero: p.numero, cliente: cliente && cliente.nome, processo_id: p.id }, 'processo protocolado') }, 'Informar o cliente no WhatsApp') : h('span', { class: 'peq' }, 'Cliente sem telefone no cadastro.')); };
    desenhar(prot && prot.codigo || '');
    const notaProt = prot ? h('div', { class: 'nota' }, prot.codigo ? h('span', {}, 'Código do "Acompanhe seu processo" gerado agora: ', h('strong', { class: 'num' }, prot.codigo), ' — já está na mensagem. Ele não aparece de novo.')
      : prot.ja_tinha_codigo ? 'O cliente já tinha código de acesso ao site: a mensagem pede para usar o mesmo (se perdeu, marque "Incluir código" para gerar outro).'
      : prot.sem_cpf ? 'Sem CPF no cadastro: o código do site não foi gerado. Complete o CPF e marque "Incluir código de acesso ao site".' : prot.erro_codigo ? 'Código não gerado: ' + prot.erro_codigo : null,
      prot.andamentos ? h('div', { class: 'peq' }, `Andamentos lidos no DataJud: ${prot.andamentos}.`) : h('div', { class: 'peq' }, 'Processo novo costuma levar alguns dias para aparecer no DataJud; o robô confere de 4 em 4 horas.')) : null;
    const comCodigo = cliente && cliente.telefone ? h('label', { class: 'marcar' }, h('input', { type: 'checkbox', onchange: async ev => {
      if (!ev.target.checked) { desenhar(''); return; }
      if (!confirm('Gerar um código novo de acesso ao site? Se o cliente já tinha um, o antigo deixa de valer.')) { ev.target.checked = false; return; }
      try { const r = await api('clientes.acesso', { id: cliente.id, acao: 'gerar' }); desenhar(r.codigo); avisar('Código gerado e colocado na mensagem.'); }
      catch (e) { ev.target.checked = false; avisar(e.message, true); }
    } }), 'Incluir código de acesso ao site') : null;
    return h('section', { class: 'caixa avisar-cliente' + (novo ? ' destaque-caixa' : '') },
      h('h2', {}, novo ? '✓ Processo salvo. Avise o cliente' : 'Avisar o cliente'),
      h('p', { class: 'peq' }, 'Abre o WhatsApp com a mensagem pronta, com o número do processo e o link do "Acompanhe seu processo".'),
      notaProt, saida, prot && prot.codigo ? null : comCodigo);
  }

  /* ---------- 8.58 Processos em 3 abas (pedido da usuária, modelo "B"): Petição (Petição → Protocolar) · Ajuizados · INSS.
     Tudo começa na Petição; ao protocolar, a pessoa diz ONDE: na Justiça (número do processo → Ajuizados) ou no INSS
     (protocolo do requerimento → INSS). Cada linha tem o trilho do caminho inteiro. O quadro antigo continua em #/processos?visao=quadro. */
  const PB_JUSTICA = [['ajuizado', 'Ajuizado'], ['conciliacao', 'Conciliação'], ['andamento', 'Andamento'], ['pericia', 'Perícia'], ['instrucao', 'Instrução'],
    ['sentenca', 'Sentença'], ['recurso', 'Recurso'], ['execucao', 'Execução'], ['extinto', 'Encerrado']];
  const PB_POS_JUSTICA = { ajuizado: 0, conciliacao: 1, andamento: 2, pericia: 3, instrucao: 4, sentenca: 5, acordo: 5, homologacao: 5, recurso: 6, execucao: 7, extinto: 8 };
  const PB_INSS = ['Protocolo', 'Análise', 'Exigência / perícia', 'Resultado', 'Recurso / Justiça'];
  const PB_POS_INSS = { protocolado: 0, analise: 1, exigencia: 2, pericia: 2, resultado: 3, deferido: 3, indeferido: 3, recurso: 4, recurso_negado: 4, judicial: 4, arquivado: 4 };
  const PB_ETAPAS_INSS = [['protocolado', 'Pedido feito'], ['analise', 'Em análise'], ['exigencia', 'Exigência'], ['pericia', 'Perícia'], ['resultado', 'Aguardando resultado'],
    ['indeferido', 'Indeferido'], ['recurso', 'Recurso'], ['recurso_negado', 'Recurso negado'], ['deferido', 'Aprovado'], ['encerrados', 'Encerrados']];
  function trilhoPb(etapas, atual, fim) {
    const longo = etapas.length > 6; // trilho comprido (Justiça): só o nome da etapa atual aparece; os outros ficam no balão
    return h('div', { class: 'pb-trilho' + (longo ? ' longo' : '') }, etapas.map((n, i) => h('div', { class: 'pb-p' + (i < atual || (fim && i === atual) ? ' f' : i === atual ? ' a' : ''), title: n }, h('i'), h('small', {}, !longo || i === atual ? n : ''))));
  }
  function diasDesde(iso) { if (!iso) return null; return Math.max(0, Math.round((Date.parse(hojeISO()) - Date.parse(String(iso).slice(0, 10))) / 864e5)); }
  function dialogoProtocolar(p, beneficios) {
    const caixa = h('dialog', { class: 'dialogo pb-prot' }), erro = h('p', { class: 'erro' });
    let onde = /previd/i.test(p.area || '') ? '' : 'justica';
    const campoJ = campoProtocolo();
    const prot = h('input', { id: 'pb-inss-prot', maxlength: 60, placeholder: 'Nº do requerimento no Meu INSS' });
    const der = h('input', { id: 'pb-inss-der', type: 'date', value: hojeISO() });
    const ben = h('select', { id: 'pb-inss-ben' }, h('option', { value: '' }, '— benefício —'), (beneficios || []).map(b => h('option', { value: b, selected: b === p.tipo_acao }, b)));
    const campoI = h('div', { class: 'campo-inicial' }, h('label', { for: 'pb-inss-prot' }, 'Protocolo do requerimento *'), prot,
      h('label', { for: 'pb-inss-der' }, 'Data do pedido (DER)'), der, h('label', { for: 'pb-inss-ben' }, 'Benefício'), ben,
      h('p', { class: 'peq' }, 'O caso sai daqui e vai para a aba INSS, na etapa "Pedido feito", com as tarefas de acompanhar no Meu INSS e avisar o cliente.'));
    const corpo = h('div', { class: 'pb-prot-corpo' });
    const bJ = h('button', { type: 'button', class: 'pb-onde' }, h('b', {}, '⚖ Na Justiça'), h('small', {}, 'Saiu o número do processo'));
    const bI = h('button', { type: 'button', class: 'pb-onde' }, h('b', {}, '🏛 No INSS'), h('small', {}, 'Pedido administrativo no Meu INSS'));
    const desenhar = () => { bJ.classList.toggle('on', onde === 'justica'); bI.classList.toggle('on', onde === 'inss'); corpo.replaceChildren(onde === 'justica' ? campoJ : onde === 'inss' ? campoI : h('p', { class: 'peq' }, 'Escolha onde a petição foi protocolada.')); erro.textContent = ''; };
    bJ.onclick = () => { onde = 'justica'; desenhar(); }; bI.onclick = () => { onde = 'inss'; desenhar(); };
    const ok = botao('Protocolar', async ev => {
      const b = ev.currentTarget; erro.textContent = '';
      try {
        if (onde === 'justica') {
          if (!campoJ.validar()) return;
          const v = campoJ.valor(); b.disabled = true;
          const r = await api('trabalho.conferir', { tipo: 'inicial', id: p.id, por: sessao.usuario.usuario, numero: v.numero, orgao: v.orgao });
          caixa.close(); avisar('Protocolado na Justiça: foi para Ajuizados.');
          if (r.protocolado) { guardarProtocolo(p.id, r); location.hash = '#/processo/' + p.id + '?avisar=1'; } else rota();
        } else if (onde === 'inss') {
          if (!prot.value.trim()) { erro.textContent = 'Informe o protocolo do requerimento.'; prot.focus(); return; }
          b.disabled = true;
          const r = await api('processos.protocolarInss', { id: p.id, protocolo: prot.value.trim(), der: der.value, beneficio: ben.value });
          caixa.close(); avisar('Protocolado no INSS: foi para a aba INSS.'); location.hash = '#/inss/' + r.id;
        } else erro.textContent = 'Escolha: na Justiça ou no INSS.';
      } catch (e) { erro.textContent = e.message; b.disabled = false; }
    });
    caixa.append(h('h2', {}, 'Protocolar — ' + (p.cliente_nome || 'cliente')), h('p', { class: 'peq' }, 'Onde a petição foi protocolada?'),
      h('div', { class: 'pb-ondes' }, bJ, bI), corpo, erro, h('div', { class: 'acoes' }, ok, botao('Cancelar', () => caixa.close(), 'sec')));
    desenhar();
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  function dialogoProtocoloInss(x) {
    const caixa = h('dialog', { class: 'dialogo' }), erro = h('p', { class: 'erro' });
    const prot = h('input', { id: 'pb-i-prot', maxlength: 60, placeholder: 'Nº do requerimento no Meu INSS' }), der = h('input', { id: 'pb-i-der', type: 'date', value: hojeISO() });
    caixa.append(h('h2', {}, 'Protocolar no INSS — ' + x.cliente), h('div', { class: 'campo-inicial' }, h('label', { for: 'pb-i-prot' }, 'Protocolo do requerimento *'), prot, h('label', { for: 'pb-i-der' }, 'Data do pedido (DER)'), der), erro,
      h('div', { class: 'acoes' }, botao('Protocolar', async ev => {
        if (!prot.value.trim()) { erro.textContent = 'Informe o protocolo.'; return; }
        ev.currentTarget.disabled = true;
        try { await api('inss.etapa', { id: x.id, etapa: 'protocolado', protocolo: prot.value.trim(), der: der.value }); caixa.close(); avisar('Protocolado no INSS.'); location.hash = '#/processos?aba=inss'; }
        catch (e) { erro.textContent = e.message; ev.currentTarget.disabled = false; }
      }), botao('Cancelar', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  /* 8.58.1 (pedido da usuária: "sem trilhas; 3 abas principais em cima — Petição inicial, Ajuizados e INSS; sempre abrir na Petição inicial,
     com 2 etapas grandes embaixo: Petição inicial e Protocolo"). Ajuizados e INSS: quadrados grandes de cada etapa (clicar mostra a lista). */
  const PX3_DESC_J = { ajuizado: 'citação e defesa', conciliacao: 'tentativa de acordo', andamento: 'defesa, réplica e provas', pericia: 'perícia marcada ou em curso',
    instrucao: 'audiência com testemunhas', sentenca: 'sentença ou acordo', recurso: 'no tribunal', execucao: 'cumprimento e recebimento', extinto: 'encerrados / arquivados' };
  const PX3_ETAPAS_INSS = [['protocolado', 'Pedido feito', 'acompanhar no Meu INSS', '#9C7A43'], ['analise', 'Em análise', 'aguardando o INSS', '#6B7FA3'], ['exigencia', 'Exigência', 'falta documento — 30 dias', '#C9822B'],
    ['pericia', 'Perícia', 'perícia marcada', '#7A5BA6'], ['resultado', 'Resultado', 'aguardando a decisão', '#4F7E8C'], ['indeferido', 'Indeferido', 'recurso ou Justiça', '#B23A33'],
    ['recurso', 'Recurso', 'Junta de Recursos', '#B9752F'], ['deferido', 'Aprovado', 'benefício concedido', '#2F7D4F'], ['encerrados', 'Encerrados', 'foi à Justiça ou arquivado', '#8A8276']];
  const iniciaisPx = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  /* 8.58.5 (pedido da usuária, com desenho): as 3 abas e, embaixo, botões PEQUENOS com as etapas; à direita um gráfico de COLUNAS por área;
     cada aba vira um QUADRO por etapa (colunas com os cartões de cada cliente). Todo o PREVIDENCIÁRIO fica na aba INSS (petição sem número
     + pedidos no INSS); o que não se resolve no INSS vai à Justiça (Ajuizados). */
  async function telaProcessosB(params) {
    carregando();
    const aba = ['peticao', 'ajuizados', 'inss'].includes(params.get('aba')) ? params.get('aba') : 'peticao';
    const q = (params.get('q') || '').trim(), area = params.get('area') || '', sit = params.get('sit') || 'ativo', soEtapa = params.get('etapa') || '';
    const ir = mud => { const u = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) u.set(k, v); else u.delete(k); }); location.hash = '#/processos' + (u.toString() ? '?' + u : ''); };
    const [procs, ri] = await Promise.all([api('processos.listar', {}), api('inss.listar', {}).catch(() => ({ lista: [], beneficios: [] }))]);
    const bate = (...t) => !q || palavrasComecam(t.filter(Boolean).join(' '), q);
    const ehPrev = p => /previd/i.test(p.area || '') || (!p.area && /aposentad|benef[ií]cio|\bbpc\b|loas|aux[ií]lio|pens[ãa]o por morte|sal[áa]rio.maternidade|\binss\b/i.test(p.tipo_acao || ''));
    const semNum = procs.filter(p => !p.numero && p.fase === 'contratado' && p.status !== 'arquivado');
    const petJ = semNum.filter(p => !ehPrev(p)), petPrev = semNum.filter(ehPrev);
    const ajuiz = procs.filter(p => !(p.fase === 'contratado' && !p.numero));
    const ajAtivos = ajuiz.filter(p => p.status !== 'arquivado');
    const inssLista = ri.lista || [];
    const inssAbertos = inssLista.filter(x => !['deferido', 'judicial', 'arquivado'].includes(x.etapa));
    const parar = ev => ev.stopPropagation();
    const av = q2 => h('span', { class: 'px3-av', title: q2 ? 'Quem cuida: ' + q2 : 'Sem responsável' }, q2 ? iniciaisPx(q2) : '—');
    const ico = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); const pth = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pth.setAttribute('d', d); s.append(pth); return s; };
    const fechou = p => { const d = diasDesde(p.criado_em); return p.criado_em ? h('small', { class: 'px3-k-d' + (d >= 10 ? ' verm' : '') }, 'fechou ' + dataBR(String(p.criado_em).slice(0, 10)).slice(0, 5) + ' · há ' + d + 'd') : null; };
    // 8.58.6 (pedido da usuária): documentos completos = só um "✓ Documentos OK"; senão o botão "Documentos OK" (passa para Fazer a inicial)
    const docsOk = p => p.docs_ok === 'sim' ? h('small', { class: 'px3-ok' }, '✓ Documentos OK') : null;
    const moverPet = async (id, et) => { try { await api('processos.inicialEtapa', { id, etapa: et }); rota(); } catch (e) { avisar(e.message, true); } };
    const docsBt = p => {
      const w = h('span', { class: 'px3-docs', onclick: parar }, h('span', {}, '📎'));
      const marcar = ok => async ev => { ev.stopPropagation(); const ant = p.docs_ok; p.docs_ok = ok ? 'sim' : 'nao'; pintar();
        try { await api('processos.docs', { id: p.id, ok }); if (ok && !p.inicial_feita_em) rota(); } catch (e) { p.docs_ok = ant; pintar(); avisar(e.message, true); } };
      const bS = h('button', { type: 'button', title: 'Já tem todos os documentos', onclick: marcar(true) }, '✓ docs'), bN = h('button', { type: 'button', title: 'Faltam documentos', onclick: marcar(false) }, '✗ faltam');
      const pintar = () => { bS.classList.toggle('on', p.docs_ok === 'sim'); bN.classList.toggle('on', p.docs_ok === 'nao'); };
      w.append(bS, bN); pintar(); return w;
    };
    const voltar = p => h('button', { type: 'button', class: 'btn mini sec', title: 'Voltar uma etapa', onclick: async ev => { ev.stopPropagation(); ev.currentTarget.disabled = true; try { await api('processos.inicialFeita', { id: p.id, desfazer: true }); rota(); } catch (e) { avisar(e.message, true); } } }, '↩');
    const avisarCli = p => { const link = linkInicialCliente(p.cliente_nome, p.cliente_tel);
      const ok = () => api('processos.inicialEnviada', { id: p.id }).then(() => { avisar('Cliente avisado: foi para Protocolar.'); rota(); }).catch(e => avisar(e.message, true));
      return link ? h('a', { class: 'btn mini wa', href: link, target: '_blank', rel: 'noopener noreferrer', onclick: ev => { ev.stopPropagation(); setTimeout(ok, 400); } }, '📄 Mandar ao cliente') : botao('Já avisei', ok, 'mini sec'); };
    const inicialFeita = p => botao('Inicial feita', async ev => { ev.currentTarget.disabled = true; try { await api('processos.inicialFeita', { id: p.id }); avisar('Inicial feita: agora mande ao cliente.'); rota(); } catch (e) { avisar(e.message, true); ev.currentTarget.disabled = false; } }, 'mini');
    // cartão do quadro
    const cartao = (o) => { const c = h('article', { class: 'px3-k' + (o.alerta ? ' atraso' : ''), tabindex: 0, draggable: o.arrastar ? 'true' : null, onclick: o.abrir, onkeydown: ev => { if (ev.key === 'Enter' && ev.target === ev.currentTarget) o.abrir(); },
        ondragstart: o.arrastar ? ev => { ev.dataTransfer.setData('text/plain', o.id); c.classList.add('arrastando'); } : null, ondragend: () => c.classList.remove('arrastando') },
      h('div', { class: 'px3-k-t' }, h('b', {}, o.nome || 'Cliente a identificar'), av(o.quem)),
      o.sub ? h('small', { class: 'num' }, o.sub) : null, o.linha || null,
      o.bts && o.bts.filter(Boolean).length ? h('div', { class: 'px3-k-a', onclick: parar }, o.bts) : null);
      return c; };
    const peticaoCartao = (p, col) => cartao({ id: p.id, arrastar: true, nome: p.cliente_nome, quem: p.responsavel, abrir: () => { location.hash = '#/processo/' + p.id; }, alerta: diasDesde(p.criado_em) >= 10 && col !== 'protocolar',
      sub: [p.area, p.tipo_acao].filter(Boolean).join(' · ') || 'área a definir',
      linha: h('div', { class: 'px3-k-l' }, fechou(p), col === 'protocolar' && p.inicial_enviada_em ? h('small', { class: 'px3-k-d ok' }, '✓ avisado ' + dataBR(String(p.inicial_enviada_em).slice(0, 10)).slice(0, 5)) : col !== 'docs' ? docsOk(p) : null),
      bts: col === 'docs' ? [botao('Documentos OK', ev => { ev.currentTarget.disabled = true; moverPet(p.id, 'fazer'); }, 'mini')] : col === 'fazer' ? [inicialFeita(p)] : col === 'avisar' ? [avisarCli(p)] : [botao('Protocolar', () => dialogoProtocolar(p, ri.beneficios), 'mini')] });
    const colPet = p => p.inicial_enviada_em ? 'protocolar' : p.inicial_feita_em ? 'avisar' : p.docs_ok === 'sim' ? 'fazer' : 'docs';
    // 8.62 (pedido da usuária): depois de protocolar, "Tentativa de acordo" — mensagem fixa à outra parte (muda o nome e o número)
    const msgAcordoR = aba === 'peticao' ? await api('processos.acordoMsg', {}).catch(() => ({ texto: '' })) : { texto: '' };
    const textoAcordo = p => String(msgAcordoR.texto || '').replace(/\[CLIENTE\]/g, p.cliente_nome || 'o nosso cliente').replace(/\[N[ÚU]MERO\]/g, p.numero || '')
      .replace(/\[EMPRESA\]/g, p.parte_contraria || 'a empresa').replace(/\[VARA\]/g, p.orgao || 'vara');
    const marcarAcordo = (p, situacao) => async ev => { ev.stopPropagation(); ev.currentTarget.disabled = true;
      try { await api('processos.acordoTentativa', { id: p.id, situacao }); avisar(situacao === 'feito' ? 'Pronto: tentativa de acordo feita.' : 'Anotado: sem contato com a outra parte.'); rota(); } catch (e) { avisar(e.message, true); } };
    const acordoCartao = p => cartao({ id: p.id, nome: (p.cliente_nome || 'Cliente') + (p.parte_contraria ? ' × ' + p.parte_contraria : ''), quem: p.responsavel, abrir: () => { location.hash = '#/processo/' + p.id; },
      sub: [p.numero, p.orgao].filter(Boolean).join(' · '),
      bts: [h('button', { type: 'button', class: 'btn mini sec', onclick: ev => { ev.stopPropagation(); copiar(textoAcordo(p), 'Mensagem copiada.'); } }, 'Copiar mensagem'),
        h('a', { class: 'btn mini wa', href: 'https://wa.me/?text=' + encodeURIComponent(textoAcordo(p)), target: '_blank', rel: 'noopener noreferrer', onclick: ev => ev.stopPropagation() }, 'WhatsApp'),
        h('a', { class: 'btn mini sec', href: 'mailto:?subject=' + encodeURIComponent('Processo nº ' + (p.numero || '') + ' — proposta de conversa sobre acordo') + '&body=' + encodeURIComponent(textoAcordo(p)), onclick: ev => ev.stopPropagation() }, 'E-mail'),
        h('button', { type: 'button', class: 'btn mini', onclick: marcarAcordo(p, 'feito') }, '✓ Feito'), h('button', { type: 'button', class: 'btn mini sec', onclick: marcarAcordo(p, 'sem_contato') }, 'Sem contato')] });
    // colunas por aba: [chave, nome, descrição, cor, itens(cartões), contagem]
    let cols = [], dica = '', arrastavel = false, mover = null;
    if (aba === 'peticao') {
      const lp = petJ.filter(p => bate(p.cliente_nome, p.tipo_acao, p.area));
      cols = [['docs', 'Documentos', 'conferir se o cliente mandou tudo', '#B9752F'], ['fazer', 'Fazer a inicial', 'documentos completos', '#6B7FA3'],
        ['avisar', 'Avisar o cliente', 'inicial feita: mandar para aprovar', '#9C7A43'], ['protocolar', 'Protocolar', 'cliente avisado: protocolar', '#2F7D4F']]
        .map(([k, n, d, c]) => { const its = lp.filter(p => colPet(p) === k).sort((a, b) => (a.criado_em || '') < (b.criado_em || '') ? -1 : 1); return [k, n, d, c, its.map(p => peticaoCartao(p, k)), its.length]; });
      const tent = procs.filter(p => p.numero && p.acordo_tent === 'pendente' && p.status !== 'arquivado' && bate(p.cliente_nome, p.parte_contraria, p.numero));
      cols.push(['acordo', 'Tentativa de acordo', 'protocolado: chamar a outra parte para conversar', '#B58D52', tent.map(acordoCartao), tent.length]);
      arrastavel = true; mover = (id, et) => { if (et !== 'acordo') moverPet(id, et); };
      dica = 'Arraste o cartão de um quadro para o outro. Documentos → inicial → avisar o cliente → protocolar. O previdenciário fica na aba INSS.';
    } else if (aba === 'inss') {
      const lp = petPrev.filter(p => bate(p.cliente_nome, p.tipo_acao));
      const li = inssLista.filter(x => bate(x.cliente, x.beneficio, x.protocolo, x.nb));
      const inssCartao = x => cartao({ nome: x.cliente, quem: x.responsavel_nome, abrir: () => { location.hash = '#/inss/' + x.id; }, alerta: x.atrasado,
        sub: (x.beneficio || 'benefício a definir').replace(/ \(.*\)$/, '') + (x.protocolo ? ' · prot. ' + x.protocolo : ''),
        linha: x.proxima_data ? h('div', { class: 'px3-k-p' }, x.proxima_tipo + ' ' + dataBR(x.proxima_data).slice(0, 5), ' ', etiquetaDias(x.proxima_data)) : (x.dias_etapa ? h('small', { class: 'px3-k-d' }, x.dias_etapa + ' dias nesta etapa') : null),
        bts: ['assinado', 'documentos'].includes(x.etapa) ? [botao('Protocolar no INSS', () => dialogoProtocoloInss(x), 'mini')] : null });
      const prevCartao = p => cartao({ id: p.id, nome: p.cliente_nome, quem: p.responsavel, abrir: () => { location.hash = '#/processo/' + p.id; }, sub: 'Previdenciário · ' + (p.tipo_acao || 'petição'),
        linha: h('div', { class: 'px3-k-l' }, fechou(p), docsOk(p)), bts: [p.docs_ok === 'sim' ? null : botao('Documentos OK', ev => { ev.currentTarget.disabled = true; moverPet(p.id, 'fazer'); }, 'mini sec'), p.inicial_feita_em ? null : inicialFeita(p), botao('Protocolar', () => dialogoProtocolar(p, ri.beneficios), 'mini')] });
      const grupoI = x => ['assinado', 'documentos'].includes(x.etapa) ? 'pedido' : x.etapa === 'recurso_negado' ? 'recurso' : ['judicial', 'arquivado'].includes(x.etapa) ? 'encerrados' : x.etapa;
      const defs = [['pedido', 'Fazer o pedido', 'documentos e pedido no Meu INSS', '#B9752F']].concat(PX3_ETAPAS_INSS);
      cols = defs.map(([k, n, d, c]) => { const its = li.filter(x => grupoI(x) === k); const extra = k === 'pedido' ? lp : [];
        return [k, n, d, c, extra.map(prevCartao).concat(its.map(inssCartao)), its.length + extra.length]; });
      dica = 'Todo o previdenciário: começa pelo INSS; indeferido ou negado no recurso vai à Justiça (Ajuizados).';
    } else {
      const base = ajuiz.filter(p => (sit === 'todos' || (p.status === 'arquivado') === (sit === 'arquivado')) && (!area || (p.area || 'Sem área') === area) && bate(p.cliente_nome, p.numero, p.parte_contraria, p.orgao, p.tribunal));
      const chave = p => PB_JUSTICA[PB_POS_JUSTICA[p.fase] ?? 2][0];
      arrastavel = true;
      mover = async (id, para) => { try { const r = await api('processos.fase', { id, fase: para }); avisar('Etapa: ' + (r.nome || FASES[para] || para)); rota(); } catch (e) { avisar(e.message, true); } };
      cols = PB_JUSTICA.map(([k, n]) => { const its = base.filter(p => chave(p) === k).sort((a, b) => (a.proximo_ato_data || '9999') < (b.proximo_ato_data || '9999') ? -1 : 1);
        return [k, n, PX3_DESC_J[k], CORES_FASE[k] || '#9aa0aa', its.map(p => { const fut = p.proximo_ato_data && p.proximo_ato_data >= hojeISO();
          return cartao({ id: p.id, arrastar: true, nome: p.cliente_nome, quem: p.responsavel, abrir: () => { location.hash = '#/processo/' + p.id; }, sub: [p.numero, p.area].filter(Boolean).join(' · '),
            linha: fut ? h('div', { class: 'px3-k-p' }, atoComData(p.proximo_ato || 'Próximo ato', p.proximo_ato_data), ' ', etiquetaDias(p.proximo_ato_data)) : null }); }), its.length]; });
      dica = 'Arraste o cartão para mudar a etapa. As etapas também mudam sozinhas pelas intimações e pelo DataJud.';
    }
    // abas (3 quadrados médios) + botões PEQUENOS das etapas
    const ABAS3 = [['peticao', 'Petição inicial', 'fazer e protocolar', 'M7 3.5h7l4 4V20.5H7zM14 3.5V8h4M9.5 12h6M9.5 15.5h6', petJ.length],
      ['ajuizados', 'Ajuizados', 'processos na Justiça', 'M12 3.5v3M7 8.5h10l-1.5 4h-7zM5 20.5h14M12 12.5v8', ajAtivos.length],
      ['inss', 'INSS', 'todo o previdenciário', 'M4 9.5 12 4l8 5.5M5.5 10v8M9.5 10v8M14.5 10v8M18.5 10v8M3.5 20h17', petPrev.length + inssAbertos.length]];
    const abas = h('nav', { class: 'px3-abas', role: 'tablist', 'aria-label': 'Processos' }, ABAS3.map(([k, nome, sub, d, n]) =>
      h('button', { type: 'button', role: 'tab', 'aria-selected': String(aba === k), class: 'px3-aba' + (aba === k ? ' on' : ''), onclick: () => ir({ aba: k === 'peticao' ? '' : k, area: '', sit: '', q: '', etapa: '' }) },
        h('span', { class: 'px3-aba-ic' }, ico(d)), h('span', { class: 'px3-aba-tx' }, h('b', {}, nome), h('small', {}, sub)), h('span', { class: 'px3-aba-n num' }, String(n)))));
    // 8.58.6 (pedido da usuária: "tire esse filtro e coloque outras informações melhores"): 4 números do que pede atenção em cada aba
    const hj = hojeISO(), em7 = isoSoma(hj, 7), ini7 = isoSoma(hj, -7);
    const conta = (arr, f) => arr.filter(f).length;
    const INFO = aba === 'peticao' ? [
        ['Fecharam em 7 dias', conta(petJ, p => String(p.criado_em || '').slice(0, 10) >= ini7), 'contratos novos', ''],
        ['Paradas há 10+ dias', conta(petJ, p => !p.inicial_enviada_em && diasDesde(p.criado_em) >= 10), 'sem a inicial pronta', 'verm'],
        ['Esperando documentos', conta(petJ, p => colPet(p) === 'docs'), 'pedir ao cliente', 'ambar'],
        ['Prontas p/ protocolar', conta(petJ, p => colPet(p) === 'protocolar'), 'cliente já avisado', 'verde']]
      : aba === 'inss' ? [
        ['Pedidos a fazer', petPrev.length + conta(inssLista, x => ['assinado', 'documentos'].includes(x.etapa)), 'petição ou pedido no Meu INSS', 'ambar'],
        ['Exigências abertas', conta(inssLista, x => x.etapa === 'exigencia'), 'prazo de 30 dias', 'verm'],
        ['Perícias marcadas', conta(inssLista, x => x.etapa === 'pericia'), 'avisar o cliente', ''],
        ['Indeferidos', conta(inssLista, x => x.etapa === 'indeferido' || x.etapa === 'recurso_negado'), 'recurso ou Justiça', 'verm']]
      : [
        ['Atos em 7 dias', conta(ajAtivos, p => p.proximo_ato_data && p.proximo_ato_data >= hj && p.proximo_ato_data <= em7), 'audiências, perícias e prazos', 'ambar'],
        ['Com sentença', conta(ajAtivos, p => p.fase === 'sentenca'), 'ver recurso ou cumprimento', ''],
        ['Em execução', conta(ajAtivos, p => p.fase === 'execucao'), 'valores a receber', 'verde'],
        ['Novos em 30 dias', conta(ajAtivos, p => String(p.criado_em || '').slice(0, 10) >= isoSoma(hj, -30)), 'processos ajuizados', '']];
    // 8.58.7 (pedido da usuária: "isso é feio"): UMA faixa — a barra das etapas (cada cor do tamanho da quantidade) e, ao lado, os avisos curtos
    const totalCols = cols.reduce((a, c) => a + c[5], 0) || 1;
    const barraEt = h('div', { class: 'px5-barra', role: 'img', 'aria-label': cols.map(c => c[1] + ': ' + c[5]).join(', ') }, cols.filter(c => c[5]).map(c => {
      const seg = h('i', { title: c[1] + ': ' + c[5] }); seg.style.setProperty('flex-grow', String(c[5])); seg.style.setProperty('background', c[3]); return seg; }));
    const legenda = h('div', { class: 'px5-leg' }, cols.map(c => { const b = h('span', { class: c[5] ? '' : 'zero' }, h('i'), c[1], ' ', h('b', {}, String(c[5])));
      b.querySelector('i').style.setProperty('background', c[3]); return b; }));
    const alertas = INFO.filter(x => x[1]).map(([rot, n, , cor]) => h('span', { class: 'px5-al ' + (cor || 'neutro') }, h('b', {}, String(n)), ' ', rot));
    const etapasBts = h('section', { class: 'px5' }, h('div', { class: 'px5-cab' }, h('b', {}, (aba === 'peticao' ? 'Petições' : aba === 'inss' ? 'Pedidos no INSS' : 'Processos na Justiça') + ' por etapa'),
        h('span', {}, totalCols === 1 && !cols.some(c => c[5]) ? 'nenhum' : String(cols.reduce((a, c) => a + c[5], 0)) + ' no total')),
      barraEt, legenda, alertas.length ? h('div', { class: 'px5-als' }, alertas) : null);
    // gráfico de colunas por área (à direita)
    const ordemA = ['Trabalhista', 'Previdenciário', 'Cível', 'Família', 'Consumidor', 'Criminal', 'Empresarial', 'Federal'];
    const porArea = {}; ajAtivos.concat(semNum).forEach(p => { const a = p.area || 'Sem área'; porArea[a] = (porArea[a] || 0) + 1; });
    const areasG = Object.keys(porArea).sort((a, b) => ((ordemA.indexOf(a) + 1) || 99) - ((ordemA.indexOf(b) + 1) || 99) || porArea[b] - porArea[a]).slice(0, 9);
    const curto = { 'Previdenciário': 'Previd.', 'Trabalhista': 'Trabalh.', 'Consumidor': 'Consum.', 'Empresarial': 'Empres.', 'Cobrança de honorários': 'Cobrança', 'Sem área': 'Sem área' };
    const grafico = h('section', { class: 'px3-graf' }, h('header', {}, h('b', {}, 'Processos por área'), h('small', {}, (ajAtivos.length + semNum.length) + ' em andamento · ' + inssAbertos.length + ' no INSS')),
      grafCols(areasG.map(a => ({ nome: curto[a] || a, valor: porArea[a], cor: '#9C7A43', ativo: area === a, ir: () => ir({ aba: 'ajuizados', area: area === a ? '' : a, etapa: '' }) })), { alto: 150 }));
    // o quadro
    const visiveis = soEtapa ? cols.filter(c => c[0] === soEtapa) : cols;
    const quadro = h('div', { class: 'px3-kanban' + (soEtapa ? ' uma' : '') }, visiveis.map(([k, n, d, c, itens, qt]) => {
      const col = h('section', { class: 'px3-col' + (qt ? '' : ' vazia'),
          ondragover: arrastavel ? ev => { ev.preventDefault(); col.classList.add('alvo'); } : null, ondragleave: () => col.classList.remove('alvo'),
          ondrop: arrastavel ? ev => { ev.preventDefault(); col.classList.remove('alvo'); const id = ev.dataTransfer.getData('text/plain'); if (id) mover(id, k); } : null },
        h('header', {}, h('i'), h('div', {}, h('b', {}, n), h('small', {}, d)), h('span', { class: 'num' }, String(qt))),
        h('div', { class: 'px3-col-c' }, itens.length ? itens : h('p', { class: 'px3-col-v' }, '—')));
      col.style.setProperty('--cor', c); return col; }));
    const areas = [...new Set(ajuiz.map(p => p.area || 'Sem área'))].sort();
    const filtros = h('div', { class: 'px3-filtros' }, h('span', { class: 'px3-dica' }, dica),
      aba === 'ajuizados' ? h('select', { 'aria-label': 'Área', onchange: e => ir({ area: e.target.value }) }, h('option', { value: '' }, 'Todas as áreas'), areas.map(a => h('option', { value: a, selected: a === area }, a))) : null,
      aba === 'ajuizados' ? h('select', { 'aria-label': 'Situação', onchange: e => ir({ sit: e.target.value === 'ativo' ? '' : e.target.value }) }, [['ativo', 'Em andamento'], ['arquivado', 'Arquivados'], ['todos', 'Todos']].map(([v, t]) => h('option', { value: v, selected: sit === v }, t))) : null,
      q ? h('button', { type: 'button', class: 'link', onclick: () => ir({ q: '' }) }, 'limpar a busca "' + q + '"') : null);
    mostrar(h('div', { class: 'px3 px4' },
      h('div', { class: 'px3-topo' }, h('div', {}, h('h1', {}, 'Processos'), h('p', {}, 'Petição inicial → Ajuizados (Justiça). O previdenciário começa no INSS.')),
        h('div', { class: 'px3-topo-bts' }, aba === 'inss' ? botao('＋ Pedido no INSS', async () => { const clis = await api('clientes.listar', {}).catch(() => []); dialogoNovoInss((Array.isArray(clis) ? clis : clis.lista || []).map(c => ({ id: c.id, nome: c.nome })), ri.beneficios || [], rr => { location.hash = '#/inss/' + rr.id; }); }, 'sec') : null,
          h('a', { class: 'btn', href: '#/processo/novo' }, '+ Novo processo'))),
      h('div', { class: 'px4-cima' }, h('div', { class: 'px4-esq' }, abas, etapasBts), grafico),
      filtros, comSetas(quadro)));
  }

  async function telaProcessos(params) {
    carregando();
    const busca = params.get('busca') || '';
    const semCliente = params.get('semcliente') === '1';
    const area = params.get('area') || '';
    // 8.11.2 (pedido da usuária: "tirar os que desistiram"): abre só com os processos EM ANDAMENTO; arquivados, "não fechou" e
    // desistências ficam em Situação › Arquivados / Todos
    const sit = params.get('sit') || 'ativo';
    const trib = params.get('trib') || '';
    const cli = params.get('cli') || '';
    const ato = params.get('ato') === '1';
    const fase = params.get('fase') || '';
    const visao = params.get('visao') === 'lista' || (params.get('fase') && params.get('visao') !== 'quadro') ? 'lista' : 'quadro'; // 8.35.5 (pedido da usuária): abre sempre no quadro com TODAS as etapas, como no CRM
    lembrarVisao('processos');
    const [todosSit, nClientes] = await Promise.all([api('processos.listar', { busca, semCliente }), api('clientes.listar', {}).then(l => l.length).catch(() => 0)]);
    const totalProc = busca || semCliente ? (await api('processos.listar', {}).catch(() => todosSit)).length : todosSit.length;
    const nAtivos = todosSit.filter(p => p.status !== 'arquivado').length, nArq = todosSit.length - nAtivos;
    const tribunais = [...new Set(todosSit.map(p => p.tribunal || '—'))].sort();
    const todos = todosSit
      .filter(p => sit === 'todos' || (p.status === 'arquivado') === (sit === 'arquivado'))
      .filter(p => !trib || (p.tribunal || '—') === trib)
      .filter(p => !cli || (cli === 'com' ? !!p.cliente_id : !p.cliente_id))
      .filter(p => !ato || (p.proximo_ato_data && p.proximo_ato_data >= hojeISO()));
    const nomeArea = p => p.area || 'Sem área';
    const porFase = {};
    todos.forEach(p => { porFase[p.fase] = (porFase[p.fase] || 0) + 1; });
    const lista = (area ? todos.filter(p => nomeArea(p) === area) : todos).filter(p => !fase || p.fase === fase);
    const porFaseArea = {};
    todos.filter(p => !area || nomeArea(p) === area).forEach(p => { porFaseArea[p.fase] = (porFaseArea[p.fase] || 0) + 1; });
    const porArea = {}, porTrib = {};
    todos.forEach(p => { porArea[nomeArea(p)] = (porArea[nomeArea(p)] || 0) + 1; const t = p.tribunal || '—'; porTrib[t] = (porTrib[t] || 0) + 1; });
    const ordemAreas = ['Trabalhista', 'Cível', 'Previdenciário', 'Federal', 'Empresarial', 'Família', 'Criminal', 'Consumidor', 'Cobrança de honorários'];
    const areas = Object.keys(porArea).sort((a, b) => ((ordemAreas.indexOf(a) + 1) || 99) - ((ordemAreas.indexOf(b) + 1) || 99));
    const ir = mud => {
      const q = new URLSearchParams({ busca, area, fase, visao, sit: sit === 'ativo' ? '' : sit, trib, cli, ato: ato ? '1' : '', semcliente: semCliente ? '1' : '', ...mud });
      [...q.keys()].forEach(k => { if (!q.get(k)) q.delete(k); });
      location.hash = '#/processos' + (q.toString() ? '?' + q : '');
    };
    const corEt = el => { if (el.dataset.cor) el.style.setProperty('--cor-et', el.dataset.cor); return el; };
    const etapasProc = h('div', {},
      h('div', { class: 'secao-tit' }, h('h2', {}, 'Etapas'), h('span', { class: 'peq' }, visao === 'quadro' ? 'Arraste entre as etapas' : 'Clique numa etapa para filtrar'),
        h('div', { class: 'alternar', role: 'group', 'aria-label': 'Ver como' },
          h('button', { type: 'button', class: visao === 'quadro' ? 'ativo' : '', 'aria-pressed': String(visao === 'quadro'), onclick: () => { localStorageSet('proc_visao', 'quadro'); ir({ visao: 'quadro', fase: '' }); } }, 'Quadro por etapa'),
          h('button', { type: 'button', class: visao === 'lista' ? 'ativo' : '', 'aria-pressed': String(visao === 'lista'), onclick: () => { localStorageSet('proc_visao', 'lista'); ir({ visao: 'lista' }); } }, 'Lista'))),
      visao === 'quadro' ? h('p', { class: 'peq quadro-dica' }, 'Arraste o cartão para a próxima etapa (ou use a seta →). Audiência e perícia marcadas pelo robô, petição inicial conferida e audiência de conciliação concluída mudam a etapa sozinhas.') : null,
      visao === 'quadro' ? null :
      h('div', { class: 'etapas-cli etapas-proc', role: 'group', 'aria-label': 'Etapas' },
        h('button', { type: 'button', class: 'etapa-card todas' + (!fase ? ' ativo' : ''), onclick: () => ir({ fase: '' }) },
          h('span', { class: 'etapa-n' }, String(todos.filter(p => !area || nomeArea(p) === area).length)), h('span', { class: 'etapa-nome' }, 'Todas')),
        Object.keys(FASES).map(f => corEt(h('button', { type: 'button', 'data-cor': CORES_FASE[f] || '', class: 'etapa-card' + (fase === f ? ' ativo' : ''), onclick: () => ir({ fase: fase === f ? '' : f }) },
          h('span', { class: 'etapa-n' }, String(porFaseArea[f] || 0)), h('span', { class: 'etapa-nome' }, FASES[f]))))));
    const moverFase = async (p, f, el) => {
      if (el) el.classList.add('movendo');
      try { const r2 = await api('processos.fase', { id: p.id, fase: f }); avisar('Etapa: ' + (r2.nome || FASES[f])); rota(); }
      catch (e) { avisar(e.message, true); if (el) el.classList.remove('movendo'); }
    };
    const ordemCol = COLUNAS_PROC.map(c => c[0]);
    const inicialFeita = async (p, el, desfazer) => {
      if (el) el.classList.add('movendo');
      try { await api('processos.inicialFeita', { id: p.id, desfazer: !!desfazer }); avisar(desfazer ? 'Voltou para Petição inicial.' : 'Inicial pronta: agora mande ao cliente e depois protocole.'); rota(); }
      catch (e) { avisar(e.message, true); if (el) el.classList.remove('movendo'); }
    };
    // coluna Protocolar: 1º mandar a inicial ao cliente; depois "Protocolar →" (número do processo)
    const botoesProtocolar = p => {
      const prot = botaoConferido('inicial', p.id, 'Quem protocolou a petição inicial?', campoProtocolo, 'Protocolar →');
      if (p.inicial_enviada_em) return [h('span', { class: 'proc-enviada', title: 'Mandada ao cliente em ' + dataBR(String(p.inicial_enviada_em).slice(0, 10)) }, '✓ cliente avisado'), prot];
      const link = linkInicialCliente(p.cliente_nome, p.cliente_tel);
      prot.classList.add('sec');
      const wa = link ? h('a', { class: 'btn mini wa', href: link, target: '_blank', rel: 'noopener noreferrer', title: 'Abre o WhatsApp com a mensagem pronta; anexe o arquivo da inicial',
        onclick: ev => { p.inicial_enviada_em = new Date().toISOString(); const a = ev.currentTarget; setTimeout(() => { prot.classList.remove('sec'); a.replaceWith(h('span', { class: 'proc-enviada' }, '✓ cliente avisado')); }, 200);
          api('processos.inicialEnviada', { id: p.id }).catch(e => avisar(e.message, true)); } }, '📄 Mandar ao cliente')
        : h('a', { class: 'btn mini sec', href: '#/processo/' + p.id, title: 'Cliente sem telefone no cadastro' }, 'Sem telefone');
      return [wa, prot];
    };
    // 8.35.6 (pedido da usuária, com a foto do CRM): quadro de processos IGUAL ao do CRM — colunas com bolinha, nome e número; cartões limpos
    const iniciais = n => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    const quadroProc = h('div', { class: 'crm-quadro quadro-proc' }, COLUNAS_PROC.map(([col, fasesCol]) => {
      void fasesCol;
      const daFase = lista.filter(p => colunaDoProc(p) === col)
        .sort((a, b) => ((a.proximo_ato_data || '9999') < (b.proximo_ato_data || '9999') ? -1 : 1));
      const i = ordemCol.indexOf(col);
      const cartao = p => {
        const card = h('article', { class: 'crm-card proc-card', draggable: 'true', tabindex: 0,
          ondragstart: ev => { ev.dataTransfer.setData('text/plain', p.id); card.classList.add('arrastando'); }, ondragend: () => card.classList.remove('arrastando'),
          onclick: () => { location.hash = '#/processo/' + p.id; }, onkeydown: ev => { if (ev.key === 'Enter') card.click(); } },
          h('div', { class: 'crm-card-topo' }, h('strong', {}, p.cliente_id ? p.cliente_nome : (p.cliente_nome && p.cliente_nome !== 'a identificar' ? p.cliente_nome : 'Cliente a identificar'))),
          h('div', { class: 'crm-tags' }, p.area ? h('span', { class: 'tag' }, p.area) : null, p.tribunal ? h('span', { class: 'tag sec' }, p.tribunal) : null),
          h('p', { class: 'peq proc-card-num' }, p.numero || '(a ajuizar)'),
          p.proximo_ato_data && p.proximo_ato_data >= hojeISO() ? h('p', { class: 'crm-prox' }, '→ ', atoComData(p.proximo_ato || 'Próximo ato', p.proximo_ato_data), ' ', etiquetaDias(p.proximo_ato_data)) : null,
          h('div', { class: 'crm-card-pe', onclick: ev => ev.stopPropagation() },
            h('span', { class: 'crm-quem' }, h('span', { class: 'crm-av', title: p.responsavel ? 'Com ' + p.responsavel : 'Sem responsável' }, p.responsavel ? iniciais(p.responsavel) : '—')),
            h('span', { class: 'crm-bts' },
              col === 'protocolar' ? h('button', { type: 'button', class: 'btn mini sec', title: 'Voltar para Petição inicial (ainda não está pronta)', onclick: () => inicialFeita(p, card, true) }, '←')
                : i > 0 && col !== 'contratado' ? h('button', { type: 'button', class: 'btn mini sec', title: 'Voltar para ' + (NOME_COLUNA[ordemCol[i - 1]] || FASES[ordemCol[i - 1]]), onclick: () => moverFase(p, ordemCol[i - 1] === 'protocolar' ? 'contratado' : ordemCol[i - 1], card) }, '←') : null,
              col === 'contratado' ? [botaoNaoFechou(p), h('button', { type: 'button', class: 'btn mini', title: 'A petição inicial ficou pronta: vai para "Protocolar" (mandar ao cliente e protocolar)', onclick: () => inicialFeita(p, card) }, 'Inicial feita →')]
                : col === 'protocolar' ? botoesProtocolar(p)
                : i < ordemCol.length - 1 ? h('button', { type: 'button', class: 'btn mini sec', title: 'Concluir etapa e passar para ' + (NOME_COLUNA[ordemCol[i + 1]] || FASES[ordemCol[i + 1]]), onclick: () => moverFase(p, ordemCol[i + 1], card) }, '→') : null)));
        return card;
      };
      const sec = h('section', { class: 'crm-col', 'data-fase': col,
        ondragover: ev => { ev.preventDefault(); sec.classList.add('alvo'); }, ondragleave: () => sec.classList.remove('alvo'),
        ondrop: ev => { ev.preventDefault(); sec.classList.remove('alvo'); const id = ev.dataTransfer.getData('text/plain'); const p = lista.find(x => x.id === id); if (!p || colunaDoProc(p) === col) return; if (col === 'protocolar') { if (p.fase === 'contratado') inicialFeita(p); else avisar('Só processos na Petição inicial vão para Protocolar.', true); } else if (col === 'contratado' && colunaDoProc(p) === 'protocolar') inicialFeita(p, null, true); else moverFase(p, col); } },
        h('header', {}, h('span', { class: 'crm-ponto' }), h('strong', {}, NOME_COLUNA[col] || FASES[col]), h('span', { class: 'visao-n' }, String(daFase.length))),
        h('div', { class: 'crm-col-corpo' }, daFase.length ? daFase.slice(0, 40).map(cartao) : h('p', { class: 'peq crm-vazio' }, 'Arraste um processo para cá'),
          daFase.length > 40 ? h('a', { class: 'peq', href: '#/processos?visao=lista&fase=' + col }, `+ ${daFase.length - 40} — ver na lista`) : null));
      sec.style.setProperty('--cor', CORES_FASE[col] || '#9aa0aa');
      return sec;
    }));
    const filtrosProc = h('div', { class: 'filtros-proc' },
        h('label', {}, 'Situação', h('select', { onchange: e => ir({ sit: e.target.value === 'ativo' ? '' : e.target.value, area: '' }) },
          [['todos', `Todos (${todosSit.length})`], ['ativo', `Em andamento (${nAtivos})`], ['arquivado', `Arquivados / baixados (${nArq})`]].map(([v, t]) => h('option', { value: v, selected: sit === v }, t)))),
        h('label', {}, 'Área', h('select', { onchange: e => ir({ area: e.target.value }) },
          h('option', { value: '' }, `Todas (${todos.length})`), areas.map(a => h('option', { value: a, selected: area === a }, `${a} (${porArea[a]})`)))),
        h('label', {}, 'Tribunal', h('select', { onchange: e => ir({ trib: e.target.value, area: '' }) },
          h('option', { value: '' }, 'Todos'), tribunais.map(t => h('option', { value: t, selected: trib === t }, t)))),
        h('label', {}, 'Cliente', h('select', { onchange: e => ir({ cli: e.target.value }) },
          [['', 'Todos'], ['com', 'Com cliente cadastrado'], ['sem', 'Sem cliente (a identificar)']].map(([v, t]) => h('option', { value: v, selected: cli === v }, t)))),
        h('label', { class: 'marcar' }, h('input', { type: 'checkbox', checked: ato, onchange: e => ir({ ato: e.target.checked ? '1' : '' }) }), 'Só com audiência/ato marcado'),
        (sit !== 'todos' || trib || cli || ato || area || busca || fase) ? h('button', { type: 'button', class: 'link escuro', onclick: () => { location.hash = '#/processos'; } }, 'Limpar filtros') : null);
    const tabelaLista = () => compacta(tabela(['Processo', 'Etapa', 'Cliente', 'Área · tribunal', 'Próximo ato'], lista, p => [
        h('td', { class: 'num', 'data-r': 'Processo', title: p.orgao || '' }, p.numero || '(a ajuizar)', p.status === 'arquivado' ? h('span', { class: 'tag mini-tag' }, 'arquivado') : null),
        h('td', { 'data-r': 'Etapa' }, etiquetaFase(p.fase)),
        h('td', { 'data-r': 'Cliente' }, p.cliente_id ? p.cliente_nome : h('span', { class: 'tag atencao' }, p.cliente_nome && p.cliente_nome !== 'a identificar' ? p.cliente_nome + ' (sem cadastro)' : 'a identificar')),
        h('td', { 'data-r': 'Área · tribunal' }, [p.area, p.tribunal].filter(Boolean).join(' · ') || '—'),
        h('td', { 'data-r': 'Próximo ato' }, p.proximo_ato
          ? h('span', { class: 'ato-linha', title: atoComData(p.proximo_ato, p.proximo_ato_data) }, String(p.proximo_ato).replace(/^Audiência de /i, '').replace(/^./, x => x.toUpperCase()).slice(0, 22) + (p.proximo_ato_data ? ' ' + p.proximo_ato_data.slice(8, 10) + '/' + p.proximo_ato_data.slice(5, 7) : ''), p.proximo_ato_data ? etiquetaDias(p.proximo_ato_data) : null)
          : h('span', { class: 'peq' }, p.ultimo_movimento_em ? 'últ. mov. ' + new Date(p.ultimo_movimento_em).toLocaleDateString('pt-BR') : '—'))
      ], p => { location.hash = '#/processo/' + p.id; }, 'Nenhum processo encontrado.'));
    // 8.37 (pedido da usuária: "mais futurista"): título + busca numa linha, uma linha reta, gráfico das ÁREAS, as ETAPAS e os filtros à DIREITA
    const formBusca = h('form', { class: 'px-busca', role: 'search' }, h('span', { 'aria-hidden': 'true' }, '⌕'),
      h('input', { type: 'search', name: 'busca', value: busca, placeholder: 'Buscar processo: número, cliente, parte contrária ou vara', 'aria-label': 'Buscar processos' }),
      h('button', { type: 'submit', class: 'btn mini' }, 'Buscar'));
    formBusca.addEventListener('submit', ev => { ev.preventDefault(); ir({ busca: formBusca.busca.value.trim() }); });
    const graficoAreas = h('div', { class: 'px-areas-g pc-escuro' }, h('div', { class: 'px-g-tit' }, h('h3', {}, 'Processos por área'), area ? h('button', { type: 'button', class: 'link', onclick: () => ir({ area: '' }) }, 'ver todas') : null),
      grafCols(areas.map((a, i) => ({ nome: a, valor: porArea[a], cor: CORES_GRAF[1 + i % (CORES_GRAF.length - 1)], ativo: area === a, ir: () => ir({ area: area === a ? '' : a }) })), { alto: 110 }));
    // 8.37 (pedido da usuária: "etapas como antes: cada etapa um quadro, que passa um para o outro")
    const etapas = comSetas(h('div', { class: 'px-etapa-cards', role: 'group', 'aria-label': 'Etapas' },
      h('button', { type: 'button', class: 'px-et todas' + (!fase ? ' ativo' : ''), onclick: () => ir({ fase: '' }) },
        h('b', {}, String(todos.filter(p => !area || nomeArea(p) === area).length)), h('span', {}, 'Todas as etapas')),
      Object.keys(FASES).map(f => { const b2 = h('button', { type: 'button', class: 'px-et' + (fase === f ? ' ativo' : '') + (porFaseArea[f] ? '' : ' vazia'), onclick: () => ir({ fase: fase === f ? '' : f }) },
        h('b', {}, String(porFaseArea[f] || 0)), h('span', {}, FASES[f])); b2.style.setProperty('--cor', CORES_FASE[f] || '#9aa0aa'); return b2; })));
    const nFiltros = [sit !== 'ativo', trib, cli, ato].filter(Boolean).length;
    const lado = h('div', { class: 'px-lado' },
      h('label', {}, 'Andamento', h('select', { onchange: e => ir({ sit: e.target.value === 'ativo' ? '' : e.target.value, area: '' }) },
        [['ativo', `Em andamento (${nAtivos})`], ['arquivado', `Arquivados / baixados (${nArq})`], ['todos', `Todos (${todosSit.length})`]].map(([v, t]) => h('option', { value: v, selected: sit === v }, t)))),
      h('label', {}, 'Tribunal', h('select', { onchange: e => ir({ trib: e.target.value, area: '' }) },
        h('option', { value: '' }, 'Todos'), tribunais.map(t => h('option', { value: t, selected: trib === t }, `${t} (${porTrib[t] || 0})`)))),
      h('label', {}, 'Cliente', h('select', { onchange: e => ir({ cli: e.target.value }) },
        [['', 'Todos'], ['com', 'Com cadastro'], ['sem', 'Sem cliente (a identificar)']].map(([v, t]) => h('option', { value: v, selected: cli === v }, t)))),
      h('label', { class: 'marcar' }, h('input', { type: 'checkbox', checked: ato, onchange: e => ir({ ato: e.target.checked ? '1' : '' }) }), 'Só com audiência/ato marcado'),
      h('div', { class: 'px-visao' }, h('span', {}, 'Ver como'),
        h('div', { class: 'alternar', role: 'group' },
          h('button', { type: 'button', class: visao === 'lista' ? 'ativo' : '', onclick: () => { localStorageSet('proc_visao', 'lista'); ir({ visao: 'lista' }); } }, 'Lista'),
          h('button', { type: 'button', class: visao === 'quadro' ? 'ativo' : '', onclick: () => { localStorageSet('proc_visao', 'quadro'); ir({ visao: 'quadro', fase: '' }); } }, 'Quadro'))),
      (sit !== 'ativo' || trib || cli || ato || area || busca || fase) ? h('button', { type: 'button', class: 'link escuro', onclick: () => { location.hash = '#/processos'; } }, 'Limpar filtros') : null,
      h('hr'),
      h('a', { class: 'btn sec mini', href: '#/organizar' }, '🔧 Organizar cadastros'));
    mostrar(
      h('header', { class: 'px-topo' },
        h('div', { class: 'px-tit' }, h('h1', {}, 'Processos'), h('span', {}, `${nAtivos} em andamento · ${totalProc} no total`)),
        formBusca,
        h('a', { class: 'btn dourado', href: '#/processo/novo' }, '+ Novo processo')),
      h('hr', { class: 'px-linha' }),
      faixaAssinaturas(),
      graficoAreas,
      h('div', { class: 'px-barra-lista' },
        h('p', { class: 'peq contagem-lista' }, `${lista.length} processo${lista.length === 1 ? '' : 's'}${area ? ' em ' + area : ''}${fase ? ' · ' + FASES[fase] : ''}${trib ? ' · ' + trib : ''}${busca ? ' · busca "' + busca + '"' : ''}`),
        h('details', { class: 'px-filtros' }, h('summary', { class: 'btn sec' }, '⚙ Filtros', nFiltros ? h('span', { class: 'cb-n' }, String(nFiltros)) : null, ' ▾'), lado)),
      visao === 'quadro' ? comSetas(quadroProc) : h('div', { class: 'px-main' }, tabelaLista()));
    void etapasProc; void filtrosProc; void etapas;
  }

  async function telaProcesso(id, params) {
    carregando();
    const novo = id === 'novo';
    const [clientes, lista, equipe] = await Promise.all([api('clientes.listar', {}), novo ? Promise.resolve([]) : api('processos.listar', {}), api('tarefas.listar', {}).then(t => t.usuarios || []).catch(() => [])]);
    let p = novo ? { cliente_id: params.get('cliente') || '', status: 'ativo' } : lista.find(x => x.id === id);
    if (!p) p = (await apiFresco('processos.listar', {})).find(x => x.id === id); // recém-criado: ainda não estava na memória
    if (!p) throw new Error('Processo não encontrado.');
    // cliente cadastrado agora (por outra pessoa ou noutra aba) ainda fora da lista guardada: busca na hora
    if (p.cliente_id && !clientes.some(c => c.id === p.cliente_id)) {
      const r = await api('clientes.obter', { id: p.cliente_id }).catch(() => null);
      if (r && r.cliente) clientes.push(r.cliente);
    }
    const opcoesCliente = [['', '— cliente a identificar —']].concat(clientes.map(c => [c.id, c.nome + (c.cpf_cnpj ? ' · ' + c.cpf_cnpj : '')]));
    const form = h('form', { class: 'caixa', novalidate: true },
      h('div', { class: 'campos' },
        campo('cliente_id', 'Cliente', p.cliente_id, { opcoes: opcoesCliente, largo: true }),
        campo('numero', 'Número (padrão CNJ)', p.numero, { dica: '0000000-00.0000.0.00.0000', max: 25 }),
        campo('tribunal', 'Tribunal', p.tribunal, { dica: 'preenchido pelo número', max: 40 }),
        campo('sistema', 'Sistema', p.sistema, { opcoes: [['', '—'], ['PJe', 'PJe'], ['eproc', 'eproc'], ['outro', 'Outro']] }),
        campo('orgao', 'Vara / juízo', p.orgao, { max: 120 }),
        campo('area', 'Área', p.area, { opcoes: AREAS.some(a => a[0] === (p.area || '')) ? AREAS : AREAS.concat([[p.area, p.area]]) }),
        campo('polo', 'Nosso cliente é', p.polo, { opcoes: [['', '—'], ['ativo', 'Autor / reclamante'], ['passivo', 'Réu / reclamado']] }),
        campo('parte_contraria', 'Parte contrária', p.parte_contraria, { max: 200 }),
        campo('proximo_ato', 'Próximo ato', p.proximo_ato, { max: 200, dica: 'Ex.: Audiência de instrução 10h' }),
        campo('proximo_ato_data', 'Data do próximo ato', p.proximo_ato_data, { tipo: 'date' }),
        campo('status', 'Situação', p.status || 'ativo', { opcoes: [['ativo', 'Ativo'], ['suspenso', 'Suspenso'], ['arquivado', 'Arquivado']] }),
        campo('responsavel', p.fase === 'contratado' || (novo && !p.numero) ? 'Responsável (quem faz a petição inicial)' : 'Responsável', p.responsavel || '', { opcoes: [['', '— ninguém —']].concat(equipe.map(u => [u.usuario, u.nome])).concat(p.responsavel && !equipe.some(u => u.usuario === p.responsavel) ? [[p.responsavel, p.responsavel]] : []) }),
        campo('fase', 'Fase' + (p.fase_auto === 'nao' ? ' (escolhida à mão)' : ' (muda sozinha com as movimentações)'), p.fase || (novo ? '' : 'andamento'), { opcoes: [['', novo ? 'Automática (ajuizado se tiver número)' : '—']].concat(Object.entries(FASES)) }),
        campo('observacoes', 'Observações', p.observacoes, { area: true, largo: true })),
      h('div', { class: 'acoes' },
        h('button', { type: 'submit', class: 'btn' }, novo ? 'Cadastrar processo' : 'Salvar'),
        h('a', { class: 'btn sec', href: p.cliente_id ? '#/cliente/' + p.cliente_id : '#/processos' }, 'Voltar')),
      h('p', { class: 'erro' }));
    aoEnviar(form, async fd => {
      const dados = Object.fromEntries(fd.entries());
      if (!novo) dados.id = p.id;
      dados.cliente_nome = dados.cliente_id ? '' : 'a identificar';
      const res = await api('processos.salvar', { processo: dados });
      if (res.protocolado) guardarProtocolo(res.id, res);
      avisar(res.juntou ? 'Este cliente tinha a petição inicial sem número: o número entrou nela (não ficou processo repetido).' : novo ? 'Processo cadastrado.' : 'Alterações salvas.');
      location.hash = '#/processo/' + res.id + (novo || (!p.numero && dados.numero) ? '?avisar=1' : '');
      if (!novo) telaProcesso(res.id, new URLSearchParams());
    });
    if (novo) {
      mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Novo processo'))), form);
      return;
    }
    // 8.36 (pedido da usuária: "quando clico no processo, mostre as observações do cliente e todos os detalhes"; "está desorganizado"):
    // topo com o essencial e ABAS — Visão geral (detalhes + cliente e observações) · Prazos · Andamentos · Editar
    const lp = await api('prazos.listar', { processo_id: p.id, encerrados: true });
    const cli = clientes.find(c => c.id === p.cliente_id);
    const abertos = lp.filter(z => !/cumprido|cancelado/.test(z.situacao || ''));
    const fase = h('span', { class: 'fg-fase' }, FASES[p.fase] || p.fase || 'Em andamento'); if (CORES_FASE[p.fase]) fase.style.setProperty('--cor', CORES_FASE[p.fase]);
    const dado = (rot, val) => val ? [h('dt', {}, rot), h('dd', {}, val)] : [];
    const card = (tit, link, ...corpo) => h('section', { class: 'fg-card' }, h('header', {}, h('h2', {}, tit), link || null), ...corpo);
    const abrirAbaP = qual => { if (fichaEmAbas.abrir) fichaEmAbas.abrir(qual); };
    const detalhes = card('Detalhes do processo', h('button', { type: 'button', class: 'link fg-link', onclick: () => abrirAbaP('editar') }, '✎ editar'),
      h('dl', { class: 'fg-dados' },
        ...dado('Área', p.area), ...dado('Tribunal', [p.tribunal, p.sistema].filter(Boolean).join(' · ')), ...dado('Vara / juízo', p.orgao),
        ...dado('Nosso cliente', p.polo === 'ativo' ? 'Autor / reclamante' : p.polo === 'passivo' ? 'Réu / reclamado' : ''), ...dado('Parte contrária', p.parte_contraria),
        ...dado('Etapa', FASES[p.fase] || p.fase), ...dado('Situação', p.status === 'arquivado' ? 'Arquivado' : p.status === 'suspenso' ? 'Suspenso' : 'Em andamento'),
        ...dado('Responsável', (equipe.find(u => u.usuario === p.responsavel) || {}).nome || p.responsavel), ...dado('Origem', p.origem)),
      p.observacoes ? h('div', { class: 'proc-obs' }, h('small', {}, 'Observações do processo'), h('p', {}, p.observacoes)) : null);
    const agora = card('Agora', null,
      h('dl', { class: 'fg-dados' },
        ...dado('Próximo ato', p.proximo_ato ? [atoComData(p.proximo_ato, p.proximo_ato_data), ' ', p.proximo_ato_data ? etiquetaDias(p.proximo_ato_data) : ''] : 'nenhum marcado'),
        ...dado('Prazos abertos', abertos.length ? abertos.slice(0, 3).map(z => h('div', {}, h('a', { href: '#/prazo/' + z.id }, `${dataBR(z.fatal)} · ${z.descricao}`))) : 'nenhum'),
        ...dado('Última movimentação', p.ultimo_movimento ? [(p.ultimo_movimento_em ? new Date(p.ultimo_movimento_em).toLocaleDateString('pt-BR') + ' — ' : ''), p.ultimo_movimento] : '')));
    // cliente e TODAS as observações dele (mais novas primeiro), com anotação rápida
    const cliCard = h('section', { class: 'fg-card proc-cli' }, h('header', {}, h('h2', {}, 'Cliente')), h('p', { class: 'peq' }, p.cliente_id ? 'Carregando…' : 'Cliente a identificar — ligue em "Editar".'));
    if (p.cliente_id) api('clientes.obter', { id: p.cliente_id }).then(r => {
      const c = r.cliente, tel = telefoneWhats(c.telefone);
      const obs = String(c.observacoes || '').split('\n').map(x => x.trim()).filter(Boolean).reverse();
      const inp = h('input', { type: 'text', placeholder: 'Anotar sobre o cliente/processo (Enter salva)…', 'aria-label': 'Anotação rápida' });
      const f = h('form', { class: 'fg-nota-rapida' }, inp, h('button', { type: 'submit', class: 'btn mini' }, 'Salvar'));
      f.addEventListener('submit', async ev => { ev.preventDefault(); const t = inp.value.trim(); if (!t) return;
        try { await api('clientes.nota', { id: c.id, texto: (p.numero ? `[proc. ${p.numero}] ` : '') + t }); avisar('Anotação salva na ficha do cliente.'); rota(); } catch (e) { avisar(e.message, true); } });
      cliCard.replaceChildren(h('header', {}, h('h2', {}, 'Cliente'), h('a', { class: 'fg-link', href: '#/cliente/' + c.id }, 'abrir ficha')),
        h('div', { class: 'proc-cli-topo' }, h('b', {}, c.nome), h('small', {}, [c.telefone, c.cidade].filter(Boolean).join(' · ')),
          tel ? h('a', { class: 'btn wa mini', href: 'https://wa.me/' + tel, target: '_blank', rel: 'noopener' }, 'WhatsApp') : null),
        h('h3', { class: 'proc-cli-sub' }, `Observações do cliente (${obs.length})`), f,
        h('ul', { class: 'fg-notas proc-notas' }, obs.length ? obs.map(o => { const m = /^\[([^\]]+)\]\s*(.*)$/.exec(o); return h('li', {}, m ? h('small', {}, m[1]) : null, h('div', {}, corpoNota(m ? m[2] : o))); }) : [h('li', { class: 'peq' }, 'Nenhuma observação ainda.')]));
    }).catch(() => cliCard.replaceChildren(h('p', { class: 'peq' }, 'Não deu para carregar o cliente agora.')));
    // 8.62 "⚡ A IA explica" (pedido da usuária): onde o processo está, o último acontecimento e o que esperar — guardado; refaz quando muda
    const iaCard = h('section', { class: 'fg-card ia-explica-proc' }, h('header', {}, h('h2', {}, '⚡ A IA explica')), h('p', { class: 'peq' }, p.numero ? 'Carregando…' : 'Aparece depois que o processo tiver número.'));
    const pintarIA = (r, gerando) => {
      const bt = botao(gerando ? 'Lendo…' : '↻ Ler de novo', async ev => { ev.currentTarget.disabled = true; pintarIA(r, true);
        try { pintarIA(await api('ia.situacaoRefazer', { id: p.id })); } catch (e) { avisar(e.message, true); pintarIA(r); } }, 'mini sec');
      if (gerando) bt.disabled = true;
      iaCard.replaceChildren(h('header', {}, h('h2', {}, '⚡ A IA explica'), bt),
        r && r.texto ? h('div', { class: 'ia-md' }, mdParaDom(r.texto)) : h('p', { class: 'peq' }, gerando ? 'A IA está lendo o processo…' : 'Ainda sem resumo.'),
        r && r.em ? h('small', { class: 'peq' }, 'Lido em ' + new Date(r.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + ' · a IA ajuda a ler; confira sempre no tribunal.') : null);
    };
    if (p.numero) api('ia.situacao', { id: p.id }).then(async r => {
      pintarIA(r, r.velho);
      if (r.velho) { try { pintarIA(await api('ia.situacaoRefazer', { id: p.id })); } catch (e) { pintarIA(r); } }
    }).catch(() => pintarIA(null));
    const visao = () => h('div', { class: 'fg' },
      h('div', { class: 'fg-col' },
        p.numero && !cnjValido(p.numero) ? h('div', { class: 'nota alerta' }, h('strong', {}, '⚠ Número com o dígito verificador errado. '), 'O PJe/eproc e o DataJud não acham este processo. Confira no tribunal e corrija em "Editar".') : null,
        p.numero ? iaCard : null,
        agora,
        p.fase === 'contratado' ? caixaPeticaoInicial(p, cli) : null,
        caixaDesfazerProcesso(p),
        detalhes, blocoFluxo(p),
        p.cliente_id && p.fase !== 'contratado' ? caixaAvisarCliente(p, cli, params.get('avisar') === '1') : null),
      h('div', { class: 'fg-col fg-lado' }, cliCard));
    const prazosAba = () => h('div', {}, h('div', { class: 'acoes-sec' }, botao('Novo prazo', () => { location.hash = '#/prazo/novo?processo=' + p.id; }, 'sec')), tabelaPrazos(lp, 'Nenhum prazo lançado.'));
    mostrar(
      h('header', { class: 'fg-topo proc-topo' },
        h('div', { class: 'fg-tit' },
          h('h1', { class: 'num' }, p.numero || 'Processo sem número (petição inicial)'),
          h('p', {}, p.cliente_id ? h('a', { href: '#/cliente/' + p.cliente_id }, p.cliente_nome || (cli && cli.nome) || 'cliente') : 'Cliente a identificar',
            p.parte_contraria ? ' × ' + p.parte_contraria : '', p.orgao ? ' · ' + p.orgao : ''),
          h('div', { class: 'fg-selos' }, fase, p.area ? h('span', { class: 'tag' }, p.area) : null, p.status === 'arquivado' ? h('span', { class: 'tag' }, 'arquivado') : null,
            abertos.length ? h('span', { class: 'tag atencao' }, `${abertos.length} prazo(s) aberto(s)`) : null)),
        h('div', { class: 'fg-acoes' }, p.numero ? acessoTribunal(p.numero) : null,
          h('button', { type: 'button', class: 'btn sec', onclick: () => abrirAbaP('editar') }, '✎ Editar'))),
      fichaEmAbas('proc_' + p.id, [
        ['resumo', 'Visão geral', visao],
        ['prazos', `Prazos (${lp.length})`, prazosAba],
        ['andamentos', 'Andamentos e linha do tempo', () => h('div', {}, blocoResumoIA(p), blocoAndamentos(p), blocoLinhaTempo(p))],
        ['editar', 'Editar', () => form]
      ]));
  }
  /** 8.22: checklist da etapa atual (fluxo por tipo de ação). Marcar aqui marca na tarefa do fluxo. */
  function blocoFluxo(p) {
    const box = h('section', { class: 'caixa fluxo-caixa', hidden: true });
    api('fluxos.processo', { id: p.id }).then(r => {
      if (!r.itens.length) return;
      box.hidden = false;
      const ck = r.tarefa ? r.tarefa.checklist : r.itens.map(t => ({ t, ok: false }));
      const feitos = ck.filter(x => x.ok).length;
      box.replaceChildren(h('h2', {}, `📋 Checklist da etapa: ${r.fase_nome}`),
        h('p', { class: 'peq' }, (r.area === 'geral' ? 'Fluxo geral' : 'Fluxo ' + r.area) + ` · ${feitos} de ${ck.length} feitos` + (r.tarefa ? '' : ' · a tarefa com este checklist é criada pelo robô na próxima rodada')),
        h('ul', { class: 'fluxo-lista' }, ck.map((x, i) => h('li', {}, h('label', {}, h('input', { type: 'checkbox', checked: !!x.ok, disabled: !r.tarefa,
          onchange: async ev => { try { await api('tarefas.check', { id: r.tarefa.id, i, ok: ev.target.checked }); } catch (e) { ev.target.checked = !ev.target.checked; avisar(e.message, true); } } }), ' ', x.t)))),
        r.tarefa ? h('a', { class: 'more', href: '#/tarefas?q=' + encodeURIComponent(r.tarefa.titulo) }, 'Abrir a tarefa') : null);
    }).catch(() => {});
    return box;
  }

  /* ---------- usuários ---------- */

  const PERFIS = [['rh', 'RH (usa tudo, inclusive o financeiro; não vê Relatórios, Usuários nem os totais a receber)'], ['secretario', 'Secretário (tudo, menos financeiro)'], ['advogada', 'Advogada (tudo, menos financeiro; confere prazos)'], ['estagiario', 'Estagiário (tudo, menos financeiro)'], ['administrador', 'Administrador (tudo)']];

  /** 8.14: assistente do WhatsApp Web (extensão do Chrome): baixar, instalar, ligar com código e desligar aparelhos. */
  /** 8.26: Banco novo (Supabase) — ligar com o endereço e a chave "service_role" (vão só para as Propriedades do Google), testar, copiar agora. */
  function caixaBancoNovo() {
    const caixa = h('section', { class: 'caixa banco-caixa' }, h('h2', {}, '🗄 Banco novo (Supabase)'), h('p', { class: 'peq' }, 'Carregando…'));
    const SQL = n => h('a', { href: 'https://raw.githubusercontent.com/advogadajulianaraujo/site-araujo-advocacia/main/supabase/' + n, target: '_blank', rel: 'noopener noreferrer' }, n);
    const seg = ms => ms === null || ms === undefined ? '—' : (ms / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s';
    const NOMES = { 'clientes.listar': 'Clientes', 'processos.listar': 'Processos', 'prazos.listar': 'Intimações', 'intimacoes.listar': 'Intimações (lista)', 'tarefas.listar': 'Tarefas',
      'eu.painel': 'Início (minha parte)', 'fin.resumo': 'Cobranças', 'fin.honorarios': 'Honorários', 'documentos.assinaturas': 'Aguardando assinatura', 'equipe.listar': 'Equipe', 'clientes.obter': 'Ficha do cliente',
      'trabalho.aguardando': 'Aguardando o seu OK', 'resumo': 'Cartão do robô', 'inicio.acoes': 'Precisa de ação agora', 'inicio.extras': 'Início (audiências, aniversários)', 'fin.pix': 'PIX recebidos',
      'relatorio.cumpridos': 'Prazos cumpridos', 'audiencias.listar': 'Audiências', 'fin.areceber': 'A receber', 'indicadores.mes': 'Indicadores', 'relatorio.semana': 'Semana da equipe',
      'fluxos.processo': 'Checklist da etapa', 'prazos.memoria': 'Conta do prazo', 'feriados.listar': 'Feriados', 'fin.honorario': 'Honorário', 'fin.acaoCobranca': 'Ação de cobrança', 'fin.conferencia': 'Conferir cobranças',
      'agenda.listar': 'Agenda', 'modelos.listar': 'Documentos', 'crm.listar': 'Funil' };
    const porque = m => /CalendarApp/.test(m) ? 'usa o Google Agenda' : /Gmail|Properties|Session|UrlFetch/.test(m) ? 'usa dados do robô no Google' : /gravar/.test(m) ? 'precisou gravar algo' : /negada|coluna|listar:|filtrada|permiss/.test(m) ? 'precisa de dados que este perfil não recebe' : 'precisa do Google';
    const medidor = h('div', {});
    const resumoMedidas = () => {
      const est = BANCO ? BANCO.estado() : null;
      if (!est) return h('p', { class: 'peq' }, 'Este painel não carregou a leitura rápida.');
      const por = {};
      est.medidas.forEach(m => { const x = por[m.acao] = por[m.acao] || { banco: [], google: [], falhou: 0 }; if (m.fonte === 'banco') x.banco.push(m.ms); else if (m.fonte === 'google') x.google.push(m.ms); else x.falhou++; });
      const med = l => l.length ? l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)] : null;
      const linhas = Object.entries(por).sort((a, b) => (b[1].banco.length + b[1].google.length) - (a[1].banco.length + a[1].google.length)).slice(0, 14);
      return h('div', {},
        h('p', { class: 'nota' }, est.ligado ? h('strong', {}, '⚡ Leitura rápida ligada neste computador') : h('strong', {}, 'Leitura rápida desligada neste computador'),
          est.motivo ? ' · ' + est.motivo : '', est.tabelas.length ? ` · ${est.tabelas.length} tabela(s) na memória desta aba` : ''),
        linhas.length ? h('table', { class: 'tabela compacta mini-tab' }, h('thead', {}, h('tr', {}, h('th', {}, 'Tela (desde que abriu o painel)'), h('th', {}, 'Banco novo'), h('th', {}, 'Planilha (Google)'), h('th', {}, 'Voltou p/ planilha'))),
          h('tbody', {}, linhas.map(([a, x]) => h('tr', {}, h('td', {}, NOMES[a] || a), h('td', {}, x.banco.length ? `${seg(med(x.banco))} (${x.banco.length}×)` : '—'),
            h('td', {}, x.google.length ? `${seg(med(x.google))} (${x.google.length}×)` : '—'), h('td', {}, x.falhou ? String(x.falhou) + '×' : '—'))))) : h('p', { class: 'peq' }, 'Ainda sem medidas: use o painel um pouco e volte aqui.'),
        est.fora.length ? h('p', { class: 'peq' }, 'Sempre pela planilha (precisam do Google ou de algo que este perfil não lê): ' + est.fora.map(([a, m]) => (NOMES[a] || a) + ' (' + porque(m) + ')').join(', ')) : null);
    };
    const testar = async ev => {
      ev.target.disabled = true; ev.target.textContent = 'Medindo… (até 2 min)';
      const pode = (sessao.usuario && sessao.usuario.pode) || {};
      const lista = [['clientes.listar', {}], ['processos.listar', {}], ['prazos.listar', {}], ['intimacoes.listar', { limite: 30, abertas: true }], ['tarefas.listar', {}], ['eu.painel', {}], ['documentos.assinaturas', {}]];
      if (pode.financeiro) lista.push(['fin.resumo', undefined], ['fin.honorarios', {}]);
      try {
        const r = await BANCO.comparar(lista, (a, d) => chamarUm(a, d));
        medidor.replaceChildren(h('table', { class: 'tabela compacta mini-tab' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Tela'), h('th', {}, 'Banco novo'), h('th', {}, 'Planilha (Google)'), h('th', {}, 'Mais rápido'), h('th', {}, 'Resultado igual?'))),
          h('tbody', {}, r.map(x => h('tr', {}, h('td', {}, NOMES[x.acao] || x.acao), h('td', {}, seg(x.banco)), h('td', {}, seg(x.google)),
            h('td', {}, x.banco && x.google ? (x.google / x.banco).toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + '×' : '—'),
            h('td', {}, x.igual === true ? h('span', { class: 'tag ok' }, 'igual') : x.igual === false ? h('span', { class: 'tag atencao', title: x.obs }, 'diferente') : '—', x.obs ? h('div', { class: 'peq' }, x.obs) : null))))),
          h('p', { class: 'peq' }, 'A primeira leitura do banco traz as tabelas inteiras; as seguintes só o que mudou. "Diferente" logo depois de uma gravação ou de um minuto virar pode ser só o tempo entre as duas leituras: meça de novo.'));
      } catch (e) { medidor.replaceChildren(h('p', { class: 'erro' }, e.message)); }
      ev.target.disabled = false; ev.target.textContent = '⏱ Medir de novo';
    };
    /* 8.29: banco PRINCIPAL — conferência planilha × banco e a chave planilha/Supabase */
    const principal = h('div', { class: 'nota' }, h('strong', {}, 'Banco principal: '), 'carregando…');
    const desenharPrincipal = (x, rel) => {
      const c = x.conferencia, ehSb = x.principal === 'supabase';
      const tabela = rel && rel.some(a => !a.ok) ? h('table', { class: 'tabela compacta mini-tab' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Aba'), h('th', {}, 'Planilha'), h('th', {}, 'Banco'), h('th', {}, 'Situação'))),
        h('tbody', {}, rel.filter(a => !a.ok).map(a => h('tr', {}, h('td', {}, a.aba), h('td', {}, a.faltou_tempo ? '—' : String(a.planilha)), h('td', {}, a.faltou_tempo ? '—' : String(a.banco)),
          h('td', {}, a.ok ? h('span', { class: 'tag ok' }, a.consertada ? 'igual (consertada)' : 'igual') : a.faltou_tempo ? 'fica para a próxima' : h('span', { class: 'tag atencao' }, a.erro ? 'erro' : 'diferente'),
            !a.ok && (a.erro || (a.exemplos || []).length) ? h('div', { class: 'peq' }, a.erro || [a.faltam ? a.faltam + ' faltam no banco' : '', a.sobram ? a.sobram + ' sobram no banco' : '', a.diferentes ? a.diferentes + ' diferentes' : '', a.repetidos ? a.repetidos + ' repetidas na planilha' : ''].filter(Boolean).join(' · ') + ' — ' + a.exemplos.join('; ')) : null))))) : null;
      const conferir = consertar => async ev => {
        ev.target.disabled = true; ev.target.textContent = 'Conferindo todas as abas (até 4 min)…';
        try { const y = await api('banco.conferir', { conferir: true, consertar }); desenharPrincipal(y, y.abas); avisar(`${y.resumo.iguais} de ${y.resumo.abas} abas iguais na planilha e no banco.`, !!y.resumo.diferentes.length); }
        catch (e) { avisar(e.message, true); ev.target.disabled = false; }
      };
      principal.replaceChildren(
        h('strong', {}, 'Banco principal: '), ehSb ? (x.ativo ? '⚡ Supabase (o servidor também lê do banco; a planilha continua recebendo tudo, como reserva)' : 'Supabase escolhido, mas agora lendo da planilha (algo pendente ou o banco falhou há pouco)') : 'planilha (o servidor lê da planilha; as telas já leem do banco)',
        h('div', { class: 'peq' }, c ? `Última conferência ${quando(c.em)}: ${c.iguais} de ${c.abas} abas iguais` + (c.diferentes.length ? ` · diferentes: ${c.diferentes.join(', ')}` : '') + '. O robô confere e conserta sozinho 1 vez por dia.' : 'Ainda não conferiu a planilha com o banco.'),
        ehSb ? h('div', { class: 'peq' }, `Lidas do banco: ${x.tabelas_ok.filter(a => !x.so_planilha.includes(a)).length} abas. Sempre da planilha: ${x.so_planilha.join(', ')} (senhas e registros gravados direto nela).`) : null,
        ehSb ? h('div', { class: 'peq' }, h('strong', {}, 'Quem grava primeiro: '), x.grava === 'supabase'
          ? `o Supabase (a planilha recebe a cópia do banco de 30 em 30 min${x.espelho ? '; última cópia ' + quando(x.espelho.em) + (x.espelho.erro ? ' ⚠ ' + x.espelho.erro : '') : ''}).`
          : 'a planilha (e o Supabase recebe na hora).') : null,
        ehSb && x.grava === 'supabase' ? h('div', { class: 'peq' }, h('strong', {}, 'Login, senhas e registro de atividades: '), x.login === 'supabase'
          ? 'no Supabase (o painel entra, lê e grava mesmo com a planilha fora do ar; as senhas continuam embaralhadas e nunca vão ao navegador).'
          : 'ainda na planilha.') : null,
        ehSb && x.login === 'supabase' ? h('div', { class: 'peq' }, h('strong', {}, 'Motor do painel: '), x.edge === 'sim'
          ? `no Supabase${x.edge_versao ? ' (função ' + x.edge_versao + ')' : ''}: as telas e as gravações não passam mais pelo Google; documentos, Drive, Agenda, e-mail e IA continuam no Google, sozinhos.`
          : 'no Google (Apps Script).' + (x.edge_erro ? ' Função do Supabase: ' + x.edge_erro + '.' : '')) : null,
        ehSb && x.edge === 'sim' ? h('div', { class: 'peq' }, h('strong', {}, 'Entrar no painel: '), x.entrar === 'sim'
          ? 'pelo Supabase: dá para entrar e trabalhar mesmo com o Google fora do ar (o Google fica só com os robôs, documentos, Drive, Agenda, e-mail e IA). A planilha é só cópia de segurança.'
          : 'pelo Google (Apps Script).') : null,
        h('div', { class: 'acoes' }, botao('🔎 Conferir planilha × banco', conferir(false), 'mini sec'), botao('🔧 Conferir e consertar', conferir(true), 'mini sec'),
          ehSb && x.grava !== 'supabase' ? botao('⚡ Gravar primeiro no Supabase (planilha vira cópia)', async ev => {
            if (!confirm('Passar a gravar primeiro no Supabase? A planilha passa a receber a cópia do banco de 30 em 30 minutos. Dá para voltar a qualquer momento (o painel copia tudo do banco para a planilha antes de trocar).')) return;
            ev.target.disabled = true;
            try { desenharPrincipal(await api('banco.conferir', { grava: 'supabase' })); avisar('Pronto: o Supabase grava primeiro.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
          }, 'mini') : null,
          ehSb && x.grava === 'supabase' && x.login !== 'supabase' ? botao('🔐 Levar o login e as senhas para o Supabase', async ev => {
            if (!confirm('Levar o login, as senhas (embaralhadas) e o registro de atividades para o Supabase? Depois disso o painel funciona mesmo se a planilha cair. Dá para voltar.')) return;
            ev.target.disabled = true; ev.target.textContent = 'Levando…';
            try { desenharPrincipal(await api('banco.conferir', { login: 'supabase' })); avisar('Pronto: login e senhas no Supabase.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
          }, 'mini') : null,
          ehSb && x.login === 'supabase' && x.edge !== 'sim' ? botao('🚀 Ligar o motor do Supabase', async ev => {
            if (!confirm('Ligar o motor do Supabase? As telas e as gravações passam a ser feitas no Supabase, sem o Google. O que precisa do Google (documentos, Drive, Agenda, e-mail, IA) continua indo para lá sozinho. Dá para desligar na hora.')) return;
            ev.target.disabled = true; ev.target.textContent = 'Conferindo a função…';
            try { desenharPrincipal(await api('banco.conferir', { edge: 'sim' })); if (BANCO) { BANCO.sair(); BANCO.iniciar(); } avisar('Pronto: o motor do Supabase está ligado.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = '🚀 Ligar o motor do Supabase'; }
          }, 'mini') : null,
          ehSb && x.edge === 'sim' && x.entrar !== 'sim' ? botao('🔑 Entrar pelo Supabase (Etapa D)', async ev => {
            if (!confirm('Entrar no painel pelo Supabase? Usuário, senha e as mesmas travas continuam iguais; a chave das senhas vai para o cofre criptografado do Supabase. Dá para desligar na hora.')) return;
            ev.target.disabled = true; ev.target.textContent = 'Conferindo…';
            try { desenharPrincipal(await api('banco.conferir', { entrar: 'sim' })); if (BANCO) { BANCO.sair(); BANCO.iniciar(); } avisar('Pronto: a próxima entrada no painel já é pelo Supabase.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = '🔑 Entrar pelo Supabase (Etapa D)'; }
          }, 'mini') : null,
          ehSb && x.entrar === 'sim' ? botao('Entrar pelo Google de novo', async ev => {
            ev.target.disabled = true;
            try { desenharPrincipal(await api('banco.conferir', { entrar: 'nao' })); avisar('Pronto: as próximas entradas voltam a ser pelo Google.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
          }, 'mini sec') : null,
          ehSb && x.edge === 'sim' ? botao('Desligar o motor do Supabase', async ev => {
            ev.target.disabled = true;
            try { desenharPrincipal(await api('banco.conferir', { edge: 'nao' })); if (BANCO) { BANCO.sair(); BANCO.iniciar(); } avisar('Motor do Supabase desligado: tudo volta a passar pelo Google.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
          }, 'mini sec') : null,
          ehSb && x.login === 'supabase' && x.edge !== 'sim' ? botao('Login e senhas de volta na planilha', async ev => {
            ev.target.disabled = true;
            try { desenharPrincipal(await api('banco.conferir', { login: 'planilha' })); avisar('Login e senhas de volta na planilha (copiados do banco antes).'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
          }, 'mini sec') : null,
          ehSb && x.grava === 'supabase' && x.login !== 'supabase' ? botao('Voltar a gravar primeiro na planilha', async ev => {
            ev.target.disabled = true; ev.target.textContent = 'Copiando o banco para a planilha…';
            try { desenharPrincipal(await api('banco.conferir', { grava: 'planilha' })); avisar('A planilha voltou a gravar primeiro (recebeu tudo do banco antes).'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
          }, 'mini sec') : null,
          ehSb && x.grava !== 'supabase' ? botao('Voltar a planilha como principal', async () => { desenharPrincipal(await api('banco.conferir', { principal: false })); avisar('A planilha voltou a ser o banco principal.'); }, 'mini sec')
            : ehSb ? null
            : botao('⚡ Usar o Supabase como banco principal', async ev => {
              if (!confirm('Usar o Supabase como banco principal? O servidor passa a ler do banco. A planilha continua recebendo todas as gravações (reserva) e dá para voltar a qualquer momento.')) return;
              ev.target.disabled = true;
              try { desenharPrincipal(await api('banco.conferir', { principal: true })); avisar('Pronto: o Supabase é o banco principal.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
            }, 'mini')),
        tabela);
    };
    const carregarPrincipal = () => api('banco.conferir', {}).then(x => desenharPrincipal(x), e => principal.replaceChildren(h('strong', {}, 'Banco principal: '), /desconhec/i.test(e.message) ? 'cole o Code.gs novo (8.29).' : e.message));
    const desenhar = r => {
      if (r.ligado && r.rpc) carregarPrincipal();
      const u = r.ultima;
      const status = r.ligado
        ? h('p', { class: 'nota ' + (u && u.erro ? 'alerta' : '') }, h('strong', {}, '✓ Ligado'), ` · ${r.url}`, u ? ` · última cópia completa ${quando(u.em)}: ${u.copiadas} aba(s) copiada(s), ${u.iguais} sem mudança${u.faltam ? `, ${u.faltam} na próxima rodada` : ''}` : ' · ainda não copiou', u && u.erro ? h('div', {}, '⚠ ' + u.erro) : null,
          r.pendente ? h('div', {}, '⚠ Alguma mudança ainda não chegou ao banco (o painel lê da planilha até chegar): ' + r.pendente) : null)
        : h('p', { class: 'nota' }, 'Desligado. A planilha continua sendo o banco do painel. Ligando aqui, o painel passa a copiar a planilha para o Supabase de 30 em 30 minutos (só o que mudou). A senha dos usuários nunca sai do Google.');
      const passo2 = !r.ligado ? null : h('div', { class: 'nota' }, h('strong', {}, 'Leitura rápida: '),
        !r.rpc ? h('span', {}, 'falta rodar o arquivo ', SQL('leitura-rapida.sql'), ' no Supabase › SQL Editor › New query › colar › Run (uma vez).')
          : !r.publica ? 'falta colar a chave pública (publishable/anon) aqui embaixo.'
            : r.leitura ? h('span', {}, '✓ ligada: as telas leem direto do Supabase; se ele falhar ou demorar, voltam sozinhas para a planilha. ', botao('Desligar a leitura rápida', async () => { desenhar(await api('banco.config', { leitura: false })); if (BANCO) BANCO.sair(); avisar('Leitura rápida desligada: tudo volta a vir da planilha.'); }, 'mini sec'))
              : h('span', {}, 'desligada. ', botao('Ligar a leitura rápida', async () => { desenhar(await api('banco.config', { leitura: true })); if (BANCO) { BANCO.sair(); BANCO.iniciar(); } avisar('Leitura rápida ligada.'); }, 'mini')));
      const f = h('form', { class: 'campos', novalidate: true },
        campo('url', 'Endereço do projeto (Project URL)', r.url || '', { dica: 'Supabase › Project Settings › API · parecido com https://abcdefgh.supabase.co', max: 120 }),
        campo('chave', r.ligado ? 'Chave secreta (já cadastrada: deixe vazio para manter)' : 'Chave secreta (secret / service_role)', '', { tipo: 'password', max: 400, dica: 'Supabase › Project Settings › API Keys › Secret keys (sb_secret_…). Fica só no Google; nunca vai ao navegador.' }),
        campo('publica', r.publica ? 'Chave pública (já cadastrada: deixe vazio para manter)' : 'Chave pública (publishable / anon)', '', { max: 400, dica: 'Supabase › Project Settings › API Keys › Publishable key (sb_publishable_…). É pública por natureza: sozinha não lê nada.' }),
        campo('gestao', r.gestao ? 'Chave de publicação (já cadastrada: deixe vazio para manter)' : 'Chave de publicação do Supabase (sbp_…) — para atualizar sozinho', '', { tipo: 'password', max: 200, dica: 'supabase.com › ícone da conta › Account preferences › Access Tokens › Generate new token (vencimento: nunca). Fica só no Google; serve para o painel atualizar o banco e a função sozinho.' }),
        h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, r.ligado ? 'Salvar e testar' : 'Ligar e testar'),
          r.ligado ? botao('Copiar agora', async ev => { ev.target.disabled = true; ev.target.textContent = 'Copiando (até 4 min)…'; try { const x = await api('banco.config', { copiar: true }); avisar(`Cópia feita: ${x.copia.copiadas.length} aba(s)` + (x.copia.erros.length ? ` · ${x.copia.erros.length} com erro` : '') + '.', !!x.copia.erros.length); desenhar(x); } catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = 'Copiar agora'; } }, 'sec') : null,
          r.ligado ? botao('Copiar tudo de novo', async ev => { ev.target.disabled = true; try { const x = await api('banco.config', { copiar: true, tudo: true }); avisar(`Cópia completa: ${x.copia.copiadas.length} aba(s).`); desenhar(x); } catch (e) { avisar(e.message, true); ev.target.disabled = false; } }, 'sec') : null,
          r.ligado ? botao('Desligar', async () => { if (!confirm('Desligar o banco novo? O painel volta a ler só da planilha. Os dados que já estão no Supabase continuam lá.')) return; desenhar(await api('banco.config', { desligar: true })); if (BANCO) BANCO.sair(); avisar('Banco novo desligado.'); }, 'sec') : null),
        h('p', { class: 'erro largo' }));
      aoEnviar(f, async fd => {
        const d = Object.fromEntries(fd.entries()); if (!d.chave) delete d.chave; if (!d.publica) delete d.publica; if (!d.gestao) delete d.gestao;
        const x = await api('banco.config', Object.assign(d, { testar: true }));
        if (BANCO && d.publica) { BANCO.sair(); BANCO.iniciar(); }
        avisar(x.teste || 'Salvo.', /⚠/.test(x.teste || '')); desenhar(x);
      });
      const au = r.auto || {};
      const auto = h('div', { class: 'nota' + (au.erro ? ' alerta' : '') }, h('strong', {}, '🔄 Atualização automática: '),
        au.erro ? '⚠ ' + au.erro : au.ultimo ? '✓ última versão instalada sozinha: ' + au.ultimo : `ligada (versão ${au.versao || VERSAO_PAINEL}). De 10 em 10 minutos o painel confere o GitHub e se atualiza sozinho.`,
        r.ligado && !r.gestao ? h('div', {}, 'Para atualizar também o banco e a função do Supabase sozinho, cole a "chave de publicação" no campo abaixo (uma vez só).') : null,
        ' ', botao('Atualizar agora', async ev => {
          ev.target.disabled = true; ev.target.textContent = 'Conferindo o GitHub (até 2 min)…';
          try {
            const x = await api('sistema.atualizar', {});
            avisar(x.atualizado ? `Pronto: versão ${x.atualizado} instalada. Aperte F5.` : x.erro ? x.erro : `Já está na versão mais nova (${x.atual}).`, !!x.erro);
          } catch (e) { avisar(e.message, true); }
          ev.target.disabled = false; ev.target.textContent = 'Atualizar agora';
        }, 'mini sec'));
      caixa.replaceChildren(h('h2', {}, '🗄 Banco novo (Supabase)'), auto, status, passo2, r.ligado && r.rpc ? principal : null, r.teste ? h('p', { class: /⚠/.test(r.teste) ? 'erro' : 'peq' }, r.teste) : null,
        r.ligado && r.rpc && r.publica && r.leitura ? h('details', { class: 'sub', open: true }, h('summary', {}, '⏱ Velocidade: banco novo × planilha'),
          resumoMedidas(), h('div', { class: 'acoes' }, botao('⏱ Medir agora (as mesmas telas pelos dois caminhos)', testar, 'sec')), medidor) : null,
        h('details', { class: 'sub', open: !r.ligado }, h('summary', {}, r.ligado ? 'Trocar o endereço ou as chaves' : 'Como ligar (5 minutos)'),
          r.ligado ? null : h('ol', { class: 'peq' },
            h('li', {}, 'Crie a conta grátis em supabase.com e um projeto novo na região São Paulo (sa-east-1). Guarde a senha do banco num lugar seguro.'),
            h('li', {}, 'No projeto: SQL Editor › New query › cole todo o arquivo ', SQL('esquema.sql'), ' › Run. Depois, numa query nova, ', SQL('leitura-rapida.sql'), ' › Run.'),
            h('li', {}, 'Project Settings › API Keys: copie o Project URL, a chave secreta e a chave pública para os campos abaixo e aperte "Ligar e testar".'),
            h('li', {}, 'Depois aperte "Copiar agora". A partir daí o painel copia sozinho de 30 em 30 minutos e as telas leem direto do banco.')),
          f));
    };
    api('banco.config', {}).then(desenhar).catch(e => caixa.replaceChildren(h('h2', {}, '🗄 Banco novo (Supabase)'), h('p', { class: 'peq' }, /desconhec|não existe|rota/i.test(e.message) ? 'Cole o Code.gs novo (8.27) no Google para ligar o banco novo.' : e.message)));
    return caixa;
  }
  function caixaExtensao() {
    const lista = h('div', {}, h('p', { class: 'peq' }, 'Carregando os computadores ligados…'));
    const codigoBox = h('div', { class: 'ext-codigo', 'aria-live': 'polite' });
    const desenharLista = r => {
      lista.replaceChildren(r.itens.length ? h('ul', { class: 'ext-lista' }, r.itens.map(z => h('li', {},
        h('strong', {}, z.nome || 'Computador'), h('span', { class: 'peq' }, ` · ${z.usuario || ''} · ligado em ${z.criado ? new Date(z.criado).toLocaleDateString('pt-BR') : '—'}` + (z.ultimo ? ` · último uso ${new Date(z.ultimo).toLocaleString('pt-BR')}` : '')),
        botao('Desligar', async ev => { if (!confirm('Desligar o assistente neste computador? Ele para de funcionar na hora.')) return; ev.target.disabled = true; try { desenharLista(await api('ext.dispositivos', { revogar: z.id })); avisar('Computador desligado.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; } }, 'mini sec'))))
        : h('p', { class: 'peq' }, 'Nenhum computador ligado ainda.'));
    };
    api('ext.dispositivos', {}).then(desenharLista).catch(e => lista.replaceChildren(h('p', { class: 'peq erro' }, e.message.includes('não existe') || e.message.includes('desconhecida') ? 'Atualize o programa do Google (Code.gs) para usar o assistente.' : e.message)));
    return h('section', { class: 'caixa ext-caixa' }, h('h2', {}, '🟢 Assistente do WhatsApp Web (extensão do Chrome)'),
      h('p', {}, 'Ao lado de cada conversa do WhatsApp Web mostra quem é a pessoa no painel (cliente, processos, etapa do funil), põe no funil quem chega falando de um caso, prepara o link do cadastro e as mensagens e anda a etapa sozinho quando o link do cadastro ou a procuração e o contrato são mandados. Nunca envia nada sozinho: só coloca o texto na caixa.'),
      h('ol', { class: 'ext-passos' },
        h('li', {}, h('a', { class: 'btn mini', href: 'extensao-whatsapp.zip', download: 'extensao-whatsapp.zip' }, '⬇ Baixar a extensão'), ' e descompacte (botão direito › Extrair tudo).'),
        h('li', {}, 'No Chrome, abra ', h('code', {}, 'chrome://extensions'), ', ligue o "Modo do desenvolvedor" (canto de cima, à direita) e clique em "Carregar sem compactação". Escolha a pasta extraída.'),
        h('li', {}, 'Abra o WhatsApp Web: o painel do escritório aparece à direita. Clique em "Gerar código" aqui e digite o código lá.')),
      h('div', { class: 'acoes' }, botao('Gerar código', async ev => {
        ev.target.disabled = true;
        try { const r = await api('ext.parear', {}); codigoBox.replaceChildren(h('p', {}, 'Digite no WhatsApp Web: ', h('strong', { class: 'ext-cod' }, r.codigo), h('span', { class: 'peq' }, ` (vale ${r.validade_min} minutos e uma vez só)`))); setTimeout(() => api('ext.dispositivos', {}).then(desenharLista).catch(() => {}), 60000); }
        catch (e) { avisar(e.message, true); } finally { ev.target.disabled = false; }
      }), botao('Atualizar a lista', async () => desenharLista(await api('ext.dispositivos', {})), 'sec')),
      codigoBox, h('h3', {}, 'Computadores ligados'), lista,
      h('p', { class: 'peq' }, 'A chave de cada computador fica guardada embaralhada no painel e só abre as funções do assistente. Perdeu o computador ou a pessoa saiu? Clique em Desligar.'));
  }

  async function telaUsuarios() {
    carregando();
    // 8.39.8 (pedido da usuária: "Configurações demorando muito"): a lista de pessoas abre sem esperar o quadro "Segurança dos dados"
    // (ele confere o compartilhamento da planilha no Drive e o Log inteiro — lento); o quadro aparece sozinho quando chega
    const segP = api('seguranca').catch(() => null);
    const lista = await api('usuarios.listar');
    const form = h('form', { class: 'caixa', novalidate: true },
      h('h2', {}, 'Novo usuário'),
      h('p', { class: 'peq' }, 'Depois de 5 senhas erradas seguidas, o usuário fica bloqueado por 15 minutos.'),
      h('div', { class: 'campos' },
        campo('nome', 'Nome da pessoa', '', { obrigatorio: true }),
        campo('usuario', 'Usuário (ex.: Estagiario)', '', { obrigatorio: true }),
        campo('perfil', 'Perfil', 'secretario', { opcoes: PERFIS }),
        campo('senha', 'Senha inicial', '', { tipo: 'password', obrigatorio: true, auto: 'new-password' , dica: 'mínimo 4 caracteres (pode ser só números)' }),
        campo('email', 'E-mail Google (resumo das 7h e edição dos modelos)', '', { tipo: 'email', auto: 'off' })),
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Criar usuário')),
      h('p', { class: 'erro' }));
    aoEnviar(form, async fd => {
      await api('usuarios.salvar', Object.fromEntries(fd.entries()));
      avisar('Usuário criado.');
      telaUsuarios();
    });
    const montarSeg = seg => {
    return seg ? h('section', { class: 'caixa seguranca' }, h('h2', {}, 'Segurança dos dados'),
      h('ul', { class: 'lista-seg' },
        h('li', { class: seg.backup && seg.backupRecente ? 'ok' : 'alerta' }, h('strong', {}, 'Cópia de segurança diária: '),
          seg.backup ? `última em ${new Date(seg.backup).toLocaleString('pt-BR')} (guarda os últimos 30 dias)` : 'ainda não foi feita',
          seg.backupUrl ? h('span', {}, ' · ', h('a', { href: seg.backupUrl, target: '_blank', rel: 'noopener noreferrer' }, 'abrir pasta das cópias')) : null),
        h('li', { class: seg.semanal && seg.semanalRecente ? 'ok' : 'alerta' }, h('strong', {}, 'Cópia semanal (toda sexta-feira): '),
          seg.semanal ? `última em ${new Date(seg.semanal).toLocaleString('pt-BR')} (planilha + Excel, guarda 1 ano)` : 'a primeira sai na próxima sexta-feira, por volta das 18h',
          seg.semanalErro ? h('span', { class: 'erro' }, ' · problema: ' + seg.semanalErro) : null,
          seg.semanalUrl ? h('span', {}, ' · ', h('a', { href: seg.semanalUrl, target: '_blank', rel: 'noopener noreferrer' }, 'abrir cópias semanais')) : null),
        h('li', { class: seg.planilhaPrivada ? 'ok' : 'alerta' }, h('strong', {}, 'Planilha de dados: '), seg.planilhaPrivada ? 'privada, só a conta do escritório acessa' : 'ATENÇÃO: compartilhada com ' + seg.compartilhadaCom.join(', ')),
        h('li', { class: 'ok' }, h('strong', {}, 'Senhas: '), 'guardadas embaralhadas com chave secreta; ninguém consegue ler, nem na planilha'),
        h('li', { class: 'ok' }, h('strong', {}, 'Sessões: '), 'caem após 1 hora parado no painel, 6 horas sem uso ou 12 horas no total; trocar a senha derruba as outras'),
        h('li', { class: seg.falhasRecentes ? 'alerta' : 'ok' }, h('strong', {}, 'Tentativas de entrada erradas (7 dias): '), String(seg.falhasRecentes)),
        h('li', { class: 'ok' }, h('strong', {}, 'Registro: '), 'todo login, alteração e acesso negado fica na aba Log da planilha'))) : null;
    };
    const caixaSeg = h('section', { class: 'caixa seguranca' }, h('h2', {}, 'Segurança dos dados'), h('p', { class: 'peq' }, 'Conferindo as cópias de segurança…'));
    segP.then(seg => { const x = montarSeg(seg); if (x) caixaSeg.replaceWith(x); else caixaSeg.remove(); });
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Gerenciar acessos'), h('p', {}, 'Quem pode entrar no painel, o que cada perfil vê, senhas, bloqueios e a segurança dos dados.'))),
      caixaSeg,
      caixaExtensao(),
      caixaBancoNovo(),
      tabela(['Nome', 'Usuário', 'Perfil', 'Situação', 'Último acesso'], lista, u => [
        h('td', { 'data-r': 'Nome' }, u.nome),
        h('td', { 'data-r': 'Usuário' }, u.usuario, u.email ? h('div', { class: 'peq' }, u.email + (u.resumo_email === 'nao' ? ' (sem resumo)' : '')) : null),
        h('td', { 'data-r': 'Perfil' }, (PERFIS.find(p => p[0] === u.perfil) || [0, u.perfil])[1].split(' (')[0]),
        h('td', { 'data-r': 'Situação' }, u.ativo === 'sim' ? h('span', { class: 'tag ok' }, 'ativo') : h('span', { class: 'tag' }, 'desativado'), u.bloqueado ? h('span', { class: 'tag urgente' }, 'bloqueado') : null),
        h('td', { 'data-r': 'Último acesso' }, u.ultimo_acesso ? new Date(u.ultimo_acesso).toLocaleString('pt-BR') : '—')
      ], u => editarUsuario(u), 'Nenhum usuário.'),
      h('div', { id: 'editar-usuario' }),
      h('section', { class: 'caixa' }, h('h2', {}, 'Quem pode ver o quê'),
        h('table', { class: 'mini-tab permissoes' }, h('thead', {}, h('tr', {}, ['Perfil', 'Clientes, processos, intimações, agenda, documentos, calculadoras e transcrição', 'Tarefas', 'Conferir prazos', 'Painel financeiro', 'CRM, Marketing, Relatórios e acessos'].map(x => h('th', {}, x)))),
          h('tbody', {}, [['Administrador', '✓', 'todas', '✓', '✓', '✓'], ['Advogada', '✓', 'só as dela', '✓', '—', '—'], ['RH', '✓', 'só as dela', '—', '✓ (sem totais)', '—'], ['Secretário', '✓', 'só as dele', '—', '—', '—'], ['Estagiário', '✓', 'só as dele', '—', '—', '—']]
            .map(l => h('tr', {}, l.map((x, i) => h(i ? 'td' : 'th', { scope: i ? null : 'row' }, x))))))),
      caixaRevisao(),
      form,
      caixaEmailDiario(lista),
      caixaIA(),
      await relatorioCumpridos());
  }

  /** Confere o dígito verificador do número CNJ (módulo 97), como o servidor (cnjValido_). */
  function cnjValido(n) {
    const m = /^(\d{7})-(\d{2})\.(\d{4})\.(\d)\.(\d{2})\.(\d{4})$/.exec(String(n || '').trim());
    if (!m) return false;
    let resto = 0; for (const c of m[1] + m[3] + m[4] + m[5] + m[6] + '00') resto = (resto * 10 + +c) % 97;
    return +m[2] === 98 - resto;
  }

  /** Revisão geral dos dados: prévia e "Corrigir agora" (etapas, encerrados, área, cliente ligado, cadastros, prazos sem data, releitura do Gmail). */
  function caixaRevisao() {
    const corpo = h('div', {});
    const desenhar = r => {
      const f = r.faltando || {};
      corpo.replaceChildren(h('ul', { class: 'revisao-lista' },
        h('li', {}, h('b', {}, String(r.fase)), ' processo(s) sem etapa gravada → recebem a etapa certa'),
        h('li', {}, h('b', {}, String(r.encerrados)), ' arquivado(s) → vão para "Encerrado / arquivado"'),
        h('li', {}, h('b', {}, String(r.etapas || 0)), ' processo(s) em etapa errada → etapa conferida com toda a história do processo (DataJud e avisos)',
          Object.keys(r.etapasPor || {}).length ? h('span', { class: 'peq' }, ' (' + Object.entries(r.etapasPor).map(([f, n]) => `${FASES[f] || f}: ${n}`).join(' · ') + ')') : ''),
        h('li', {}, h('b', {}, String(r.arquivados || 0)), ' processo(s) com baixa definitiva / execução extinta e nada depois → "Encerrado / arquivado"'),
        h('li', {}, h('b', {}, String((r.intimMovimento || 0) + (r.intimPrazoBaixado || 0))), ' intimação(ões) saem da lista de abertas ',
          h('span', { class: 'peq' }, `(${r.intimMovimento || 0} só movimentação, sem prazo, há mais de 7 dias · ${r.intimPrazoBaixado || 0} com o prazo já cumprido ou baixado). Continuam em "Todas".`)),
        h('li', {}, r.prazosVencidos ? [h('b', {}, String(r.prazosVencidos)), ' prazo(s) aberto(s) com a data fatal já passada: confira em Intimações.'] : '✓ Nenhum prazo aberto com a data fatal vencida.'),
        (r.numerosErrados || []).length ? h('li', { class: 'alerta-txt' }, h('b', {}, String(r.numerosErrados.length)), ' processo(s) com o NÚMERO ERRADO (dígito verificador não bate: o PJe/eproc não acha). Abra e corrija o número: ',
          r.numerosErrados.map((x, i) => [i ? ', ' : '', h('a', { href: '#/processo/' + x.id }, x.numero + (x.cliente ? ' (' + x.cliente + ')' : ''))])) : h('li', {}, '✓ Todos os números de processo conferem (dígito verificador).'),
        h('li', {}, h('b', {}, String(r.area)), ' sem área → área pelo tribunal ou pela vara', r.tribunal ? ` · ${r.tribunal} sem tribunal` : ''),
        h('li', {}, h('b', {}, String(r.clienteLigado)), ' processo(s) ligados ao cliente', r.clientesCriados ? ` (${r.clientesCriados} cadastro(s) novo(s) criado(s) com o nome que veio do tribunal, sem pasta nova)` : '', ' · ', h('span', { class: 'peq' }, `${r.semCliente} continuam "a identificar" (o aviso não trouxe o nome ou é sigiloso)`)),
        h('li', {}, h('b', {}, String(r.cadastros)), ' cadastro(s) "importado — conferir" → concluídos ', h('span', { class: 'peq' }, `(na ficha aparece o que falta: sem CPF ${f.cpf_cnpj || 0}, sem endereço ${f.endereco || 0}, sem telefone ${f.telefone || 0}, sem RG ${f.rg || 0}, sem profissão ${f.profissao || 0})`)),
        r.aplicado ? h('li', {}, h('b', {}, String(r.prazosDefinidos || 0)), ' prazo(s) "a definir" ganharam data · Gmail dos últimos 10 dias será relido na próxima rodada do robô') : h('li', {}, 'Prazos "a definir" ganham data (prazo mais curto) e o Gmail dos últimos 10 dias é relido.'),
        r.semNumero.length ? h('li', {}, h('b', {}, String(r.semNumero.length)), ' processo(s) sem número (não estão em "Petição inicial"): ',
          r.semNumero.map((x, i) => [i ? ', ' : '', h('a', { href: '#/processo/' + x.id }, x.cliente || 'sem cliente')])) : h('li', {}, '✓ Todos os processos têm número (fora os de "Petição inicial").')),
        r.aplicado ? h('p', { class: 'nota ok' }, '✓ Correções feitas.') : null);
    };
    const bPrevia = botao('Ver o que será corrigido', async ev => { ev.target.disabled = true; try { desenhar(await api('revisao.geral', { aplicar: false })); } catch (e) { avisar(e.message, true); } ev.target.disabled = false; }, 'sec');
    const bAplicar = botao('Corrigir agora', async ev => {
      if (!confirm('Fazer a revisão geral agora? Uma cópia de segurança da planilha é feita todo dia às 3h.')) return;
      ev.target.disabled = true; ev.target.textContent = 'Corrigindo… (até 2 min)';
      try { desenhar(await api('revisao.geral', { aplicar: true })); avisar('Revisão geral feita.'); } catch (e) { avisar(e.message, true); }
      ev.target.disabled = false; ev.target.textContent = 'Corrigir agora';
    });
    return h('section', { class: 'caixa' }, h('h2', {}, 'Revisão geral dos dados'),
      h('p', { class: 'peq' }, 'Confere processos, clientes e prazos e arruma o que dá para arrumar sozinho. Não apaga nada.'),
      h('div', { class: 'barra' }, bPrevia, bAplicar), corpo);
  }

  async function relatorioCumpridos() {
    const r = await api('relatorio.cumpridos', { dias: 30 }).catch(e => ({ erro: e.message, lista: [], porPessoa: [] }));
    return h('section', { class: 'mt' },
      h('h2', {}, 'Prazos cumpridos — últimos 30 dias'),
      r.erro ? h('p', { class: 'erro' }, r.erro) : null,
      h('div', { class: 'numeros' }, r.porPessoa.length ? r.porPessoa.map(x => h('div', { class: 'numero' }, h('b', {}, x.total),
        h('span', {}, `${x.quem} · ${x.noPrazo} no prazo${x.total - x.noPrazo ? ' · ' + (x.total - x.noPrazo) + ' depois do fatal' : ''}`))) : h('p', { class: 'peq' }, 'Ninguém marcou prazo como cumprido nos últimos 30 dias.')),
      tabela(['Quando', 'Quem cumpriu', 'Processo', 'Cliente', 'Prazo', 'Fatal'], r.lista, x => [
        h('td', { class: 'num', 'data-r': 'Quando' }, new Date(x.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })),
        h('td', { 'data-r': 'Quem cumpriu' }, h('strong', {}, x.quem)),
        h('td', { class: 'num', 'data-r': 'Processo' }, x.numero),
        h('td', { 'data-r': 'Cliente' }, x.cliente),
        h('td', { 'data-r': 'Prazo' }, x.descricao),
        h('td', { 'data-r': 'Fatal' }, x.fatal ? dataBR(x.fatal) : '—', ' ', x.noPrazo ? h('span', { class: 'tag ok' }, 'no prazo') : h('span', { class: 'tag urgente' }, 'depois do fatal'))
      ], x => { location.hash = '#/prazo/' + x.id; }, 'Sem registros.'));
  }

  function editarUsuario(u) {
    const alvo = document.getElementById('editar-usuario');
    const form = h('form', { class: 'caixa', novalidate: true },
      h('h2', {}, 'Editar ' + u.usuario),
      h('div', { class: 'campos' },
        campo('nome', 'Nome', u.nome, { obrigatorio: true }),
        campo('perfil', 'Perfil', u.perfil, { opcoes: PERFIS }),
        campo('ativo', 'Situação', u.ativo, { opcoes: [['sim', 'Ativo'], ['nao', 'Desativado']] }),
        campo('email', 'E-mail Google (resumo das 7h e edição dos modelos)', u.email, { tipo: 'email', auto: 'off' }),
        campo('resumo_email', 'Resumo das 7h por e-mail', u.resumo_email === 'nao' ? 'nao' : 'sim', { opcoes: [['sim', 'Receber'], ['nao', 'Não receber']] }),
        campo('senha', 'Nova senha (deixe em branco para manter; mínimo 4 caracteres)', '', { tipo: 'password', auto: 'new-password' })),
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar'),
        botao('Desconectar agora', async ev => {
          ev.target.disabled = true;
          try { await api('usuarios.salvar', { id: u.id, desconectar: true }); avisar(`${u.nome} foi desconectado(a) de todos os aparelhos.`); }
          catch (e) { avisar(e.message, true); } ev.target.disabled = false;
        }, 'sec'),
        u.bloqueado ? botao('Desbloquear', async () => { await api('usuarios.salvar', { id: u.id, desbloquear: true }); avisar('Usuário desbloqueado.'); telaUsuarios(); }, 'sec') : null,
        u.usuario !== sessao.usuario.usuario ? botao('🗑 Excluir pessoa', async ev => {
          if (!confirm(`Excluir ${u.nome} do painel? A pessoa não entra mais e some das listas (o que ela fez continua registrado).`)) return;
          ev.target.disabled = true;
          try { await api('usuarios.salvar', { id: u.id, excluir: true }); avisar(`${u.nome} foi excluído(a) do painel.`); telaUsuarios(); } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        }, 'perigo') : null,
        botao('Cancelar', () => alvo.replaceChildren(), 'sec')),
      h('p', { class: 'peq' }, '"Desconectar agora" tira a pessoa do painel em todos os computadores e celulares; ela precisa entrar de novo com a senha. Para impedir a entrada de vez, mude a Situação para Desativado.'),
      h('p', { class: 'erro' }));
    aoEnviar(form, async fd => {
      const d = Object.fromEntries(fd.entries());
      d.id = u.id;
      if (!d.senha) delete d.senha;
      await api('usuarios.salvar', d);
      avisar('Usuário atualizado.');
      telaUsuarios();
    });
    alvo.replaceChildren(form);
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function telaSenha() {
    const form = h('form', { class: 'entrar' },
      h('h1', {}, 'Trocar senha'),
      h('div', { class: 'campo' }, campo('atual', 'Senha atual', '', { tipo: 'password', obrigatorio: true, auto: 'current-password' })),
      h('div', { class: 'campo' }, campo('nova', 'Nova senha', '', { tipo: 'password', obrigatorio: true, auto: 'new-password' , dica: 'mínimo 4 caracteres (pode ser só números)' })),
      h('div', { class: 'campo' }, campo('nova2', 'Repita a nova senha', '', { tipo: 'password', obrigatorio: true, auto: 'new-password' })),
      h('button', { type: 'submit', class: 'btn' }, 'Trocar senha'),
      h('p', { class: 'erro' }));
    aoEnviar(form, async fd => {
      if (fd.get('nova') !== fd.get('nova2')) throw new Error('As senhas novas não conferem.');
      const r = await api('senha.trocar', { atual: fd.get('atual'), nova: fd.get('nova') });
      if (r && r.token) { sessao.token = r.token; guardar('painel_sessao', sessao); if (BANCO) { BANCO.sair(); BANCO.iniciar(); } } // as outras sessões abertas caem
      avisar('Senha trocada. Se você estava logado em outro computador, entre de novo lá.');
      location.hash = '#/inicio';
    });
    mostrar(form);
  }

  function telaEmBreve(nome, etapa, texto) {
    mostrar(h('div', { class: 'cab' }, h('h1', {}, nome)), h('div', { class: 'nota' }, `Entra na ${etapa}. ${texto}`));
  }

  /* ---------- prazos ---------- */

  /** Quanto falta até 23h59 do dia fatal (horário de Brasília). */
  function contagem(fatal) {
    if (!fatal) return null;
    const fim = new Date(fatal + 'T23:59:59-03:00').getTime();
    const ms = fim - Date.now();
    if (ms < 0) {
      // 8.11: conta em DIAS DO CALENDÁRIO (fatal 04/11 visto em 05/11 = "venceu ontem", não "venceu hoje")
      const d = Math.max(1, -(diasAte(fatal) || 0));
      return { cls: 'tag', texto: d === 1 ? 'venceu ontem' : `venceu há ${d} dias`, vencido: true };
    }
    const d = Math.floor(ms / 86400000);
    const hrs = Math.floor((ms % 86400000) / 3600000);
    const cls = d <= 2 ? 'urgente' : d <= 5 ? 'atencao' : 'ok';
    if (d === 0) return { cls: 'tag urgente', texto: `VENCE HOJE · faltam ${hrs} h` };
    return { cls: 'tag ' + cls, texto: `faltam ${d} dia${d === 1 ? '' : 's'} e ${hrs} h` };
  }
  function etiquetaContagem(fatal) {
    const c = contagem(fatal);
    if (!c) return h('span', { class: 'tag urgente' }, 'prazo a definir');
    return h('span', { class: c.cls, 'data-fatal': fatal }, c.texto);
  }
  setInterval(() => {
    document.querySelectorAll('[data-fatal]').forEach(el => {
      const c = contagem(el.dataset.fatal);
      if (c) { el.className = c.cls; el.textContent = c.texto; }
    });
  }, 60000);

  function etiquetaPrazo(z) {
    if (z.situacao === 'a definir') return h('span', { class: 'tag urgente' }, 'prazo a definir');
    if (z.situacao === 'conferido') return h('span', { class: 'tag ok', title: (z.conferido_em ? new Date(z.conferido_em).toLocaleString('pt-BR') : '') + (z.conferido_fonte ? ' · ' + z.conferido_fonte : '') }, '✓ confirmado' + (z.conferido_por ? ' por ' + z.conferido_por : '') + (z.conferido_fonte ? ' · ' + z.conferido_fonte.split(' — ')[0].replace(/^Conferi no sistema do tribunal.*$/, 'no tribunal').replace(/^Publicação no DJEN$/, 'DJEN') : ''));
    if (divergente(z)) return h('span', { class: 'tag conferir', title: z.resumo_ia }, '⚠ conferir no tribunal');
    if (z.situacao === 'calculado') return h('span', {},
      /PROVISÓRIO/i.test(z.descricao || '') ? h('span', { class: 'tag conferir', title: 'O aviso do tribunal não traz o ato e o painel ainda não achou o texto (DJEN) nem a movimentação (DataJud). A data é só de segurança: abra no sistema do tribunal.' }, 'ato não identificado · abrir no tribunal') : null,
      ' ', h('span', { class: 'tag atencao' }, z.origem === 'robô' ? 'calculado pelo robô' : 'lançado · a conferir'));
    if (z.situacao === 'cumprido') return h('span', { class: 'tag cumprido' }, '✓ cumprido' + (z.cumprido_por ? ' por ' + z.cumprido_por : ''));
    return h('span', { class: 'tag' }, z.situacao);
  }
  function textoDias(z) {
    if (!(+z.dias)) return 'dias a definir';
    return `${z.dias} dia${+z.dias === 1 ? '' : 's'} ${z.contagem === 'corridos' ? 'corridos' : 'úteis'}`;
  }

  async function acaoPrazo(acao, dados, msg) {
    await api(acao, dados);
    avisar(msg);
    rota();
  }

  /** WhatsApp para o cliente: avisa que chegou intimação e que o escritório já está cuidando do prazo. */
  /* ---------- Conferido (equipe) → OK (administração) ---------- */

  const iniciais = n => String(n || '?').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  /** 8.48 (pedido da usuária: "não precisa colocar qual pessoa fez; bote a pessoa que apertou o botão"): quem fez = quem está logado.
   *  Sem campo extra, grava na hora; com campo (comprovante, número do processo), abre só esse campo e o botão "✓ Feito". */
  async function escolherQuem(titulo, extra) {
    const eu = { usuario: sessao.usuario.usuario, nome: sessao.usuario.nome };
    if (!extra) return Object.assign({ extra: '' }, eu);
    return new Promise(resolve => {
      const caixa = h('dialog', { class: 'dialogo quem-fez' });
      let feito = false;
      const fim = v => { if (feito) return; feito = true; caixa.close(); resolve(v); };
      const campoExtra = extra();
      const ok = () => { if (campoExtra && campoExtra.validar && !campoExtra.validar()) return; fim(Object.assign({}, eu, { extra: campoExtra && campoExtra.valor ? campoExtra.valor() : '' })); };
      caixa.append(...[
        h('h2', {}, String(titulo || 'Feito').replace(/^Quem protocolou/i, 'Protocolou').replace(/^Quem fez (est[ae] )?/i, 'Feito: ').replace(/\?$/, '')),
        h('p', { class: 'peq' }, 'Fica no seu nome (' + eu.nome + ') e vai para o OK da administração.'),
        campoExtra,
        h('div', { class: 'acoes' }, botao('Cancelar', () => fim(null), 'sec'), h('button', { type: 'button', class: 'btn quem-bt', onclick: ok }, '✓ Feito'))].filter(Boolean));
      caixa.addEventListener('close', () => { caixa.remove(); if (!feito) { feito = true; resolve(null); } });
      document.body.append(caixa);
      caixa.showModal();
    });
  }
  /** O cartão/linha clicado some na hora (o Google confirma por trás; se der erro, volta). */
  function sumirNaHora(el) { const alvo = el && el.closest('li, tr, article, .aguarda-item'); if (alvo) alvo.classList.add('saindo'); return alvo; }
  async function conferirTrabalho(tipo, id, titulo, extra, origem) {
    // 8.42 (Central de Prazos: "o vencimento não comprova o protocolo"): no prazo, o Conferido pede o COMPROVANTE (recomendado)
    if (!extra && tipo === 'prazo') extra = () => {
      const inp = h('input', { type: 'text', maxlength: 200, placeholder: 'Nº do protocolo, link do PJe/eproc ou "protocolado no eproc em 17/11"' });
      const w = h('label', { class: 'campo largo' }, h('span', {}, 'Comprovante do protocolo (recomendado)'), inp);
      w.valor = () => inp.value.trim(); return w;
    };
    const q = await escolherQuem(titulo, extra);
    if (!q) return false;
    const alvo = sumirNaHora(origem);
    let r;
    try { r = await api('trabalho.conferir', tipo === 'prazo' ? { tipo, id, por: q.usuario, comprovante: q.extra || '' } : q.extra && typeof q.extra === 'object' ? { tipo, id, por: q.usuario, numero: q.extra.numero || '', orgao: q.extra.orgao || '' } : { tipo, id, por: q.usuario, numero: q.extra || '' }); }
    catch (e) { if (alvo) alvo.classList.remove('saindo'); throw e; }
    avisar(r.repetido ? 'Já estava marcado como feito' + (r.por ? ' por ' + r.por : '') + '.' : '✓ Feito. Foi para o OK da administração.');
    // 8.11: inicial protocolada → abre o processo com a mensagem do WhatsApp pronta (com o código do Acompanhe gerado sozinho)
    if (tipo === 'inicial' && r.protocolado) { guardarProtocolo(id, r); location.hash = '#/processo/' + id + '?avisar=1'; return true; }
    if (/^#\/prazo\//.test(location.hash)) { location.hash = '#/prazos'; return true; } // 8.19: conferiu dentro do prazo → fecha a tela do prazo
    rota();
    return true;
  }
  /** Botão verde "Conferido" (vem depois do WhatsApp). */
  function botaoConferido(tipo, id, titulo, extra, rotulo) {
    return h('button', { type: 'button', class: 'btn mini terminei', onclick: async ev => {
      ev.stopPropagation(); const b = ev.currentTarget; b.disabled = true;
      try { if (!(await conferirTrabalho(tipo, id, titulo, extra, b))) b.disabled = false; } catch (e) { b.disabled = false; avisar(e.message, true); }
    } }, String(rotulo || '✓ Feito').replace('Conferido', 'Feito'));
  }
  /** 8.48 (pedido da usuária): sem "Eu faço" e sem "Passar para…" — o trabalho vai sozinho para quem cuida da área (Quem faz o quê);
   *  aqui só aparece o responsável. */
  function botoesEuFaco(tipo, id, responsavel) {
    const eu = sessao.usuario.usuario;
    return [responsavel ? h('span', { class: 'tag mini-tag resp-tag', title: 'Responsável' }, '👤 ' + (responsavel === eu ? 'você' : responsavel)) : null];
  }

  /** Para a administração: OK final ou devolver para a equipe. */
  function botoesOk(tipo, id) {
    const parar = fn => async ev => { ev.stopPropagation(); const b = ev.currentTarget; b.disabled = true; try { await fn(b); } catch (e) { b.disabled = false; avisar(e.message, true); } };
    return [
      h('button', { type: 'button', class: 'btn mini ok-bt', onclick: parar(async b => { const alvo = sumirNaHora(b); try { await api('trabalho.ok', { tipo, id }); } catch (e) { if (alvo) alvo.classList.remove('saindo'); throw e; } avisar('OK dado.'); rota(); }) }, '✓ OK'),
      h('button', { type: 'button', class: 'btn mini sec', onclick: parar(async () => { const m = prompt('Devolver para a equipe. Motivo (opcional):', ''); if (m === null) throw new Error('Cancelado.'); await api('trabalho.devolver', { tipo, id, motivo: m }); avisar('Devolvido: voltou para a lista da equipe.'); rota(); }) }, 'Devolver')];
  }

  /** Painel da administração: o que a equipe conferiu e espera o OK. */
  /* ---------- 8.36.1 Configurações (pedido da usuária: "quando clicar no nome, aparece só Configurações, organizado por tópicos") ---------- */
  /* 8.56: intimações direto do eproc (serviço oficial do tribunal). Usuário e senha vão direto ao cofre do Supabase (nunca ficam no navegador
     nem na planilha). O teste só LISTA o que está pendente — não abre nenhuma intimação, então não dá ciência. */
  /* 8.59 (pedido da usuária: "igual ao Astrea"): intimações eletrônicas do PJe com login, senha e 2FA Seed. Os dados vão do navegador direto
     à função "tribunais" do Supabase (em São Paulo) e ficam no COFRE; só são guardados se o PJe aceitar o login. O robô só LISTA. */
  function dialogoPje() {
    const B = window.PAINEL_BANCO;
    // 8.81.1: o TJSC usa o mesmo login novo (SSO + 2FA) da função "tribunais" (a função de diagnóstico antiga foi apagada do Supabase)
    async function tjscSso(corpo) {
      const acao = corpo.acao === 'apagar_guardado' ? 'sso_apagar' : corpo.acao === 'guardar' ? 'sso_guardar' : 'sso_testar';
      const r = await B.tribunais({ acao, chave: 'ssotjsc', login: corpo.login, senha: corpo.senha, seed: corpo.seed }, 120000);
      return { ...r, sso: true, diagnostico: r.contagens || {}, mensagem: r.mensagem || '', erro: r.ok ? '' : (r.erro || 'Não deu certo.') };
    }
    const lista = h('div', { class: 'pje-lista' }, h('p', { class: 'peq' }, 'Carregando…'));
    const res = h('div', { class: 'pje-res' });
    const selTrib = h('select', { 'aria-label': 'Tribunal' }), selGrau = h('select', { 'aria-label': 'Consulta' });
    const nome = h('input', { type: 'text', placeholder: 'Nome da advogada, como aparece no PJe', autocomplete: 'off' });
    const login = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'CPF', autocomplete: 'off' });
    const senha = h('input', { type: 'password', placeholder: 'Senha do PJe', autocomplete: 'new-password' });
    const seed = h('input', { type: 'password', placeholder: 'ex.: JBSW Y3DP EHPK 3PXP …', autocomplete: 'off', spellcheck: 'false' });
    const G1 = { id: '1g', nome: 'Intimação Eletrônica PJe Primeiro Grau' }, G2 = { id: '2g', nome: 'Intimação Eletrônica PJe Segundo Grau' };
    let opcoes = [['trt12', 'TRT 12 — Santa Catarina'], ['trt6', 'TRT 6 — Pernambuco'], ['trt23', 'TRT 23 — Mato Grosso'], ['trt4', 'TRT 4 — Rio Grande do Sul'], ['trt9', 'TRT 9 — Paraná'], ['trt16', 'TRT 16 — Maranhão']]
      .map(([id, n]) => ({ id, nome: n, graus: [G1, G2] })).concat([{ id: 'tst', nome: 'TST', graus: [{ id: '3g', nome: 'Intimação Eletrônica PJe TST' }] }]);
    // 8.59: o eproc entra na MESMA tela (pedido da usuária: "no painel não aparece") — usuário e senha do eproc, sem 2FA Seed
    // 8.60: o TJSC passou o login para sso.tjsc.jus.br (com 2FA): usuário + senha + 2FA Seed do eproc, como a pessoa entra
    const EPROC = [{ id: 'eproc:tjsc', nome: 'TJSC — eproc (Justiça Estadual)', graus: [{ id: 'eproc', nome: 'Painel do Advogado do eproc (1º e 2º grau)' }] },
      { id: 'eproc:trf4', nome: 'Justiça Federal — eproc (JFSC e TRF4)', graus: [{ id: 'eproc', nome: 'Intimações do eproc (JFSC e TRF4)' }] },
      { id: 'eproc:tjrs', nome: 'TJRS — eproc (Justiça Estadual do RS)', graus: [{ id: 'eproc', nome: 'Painel do Advogado do eproc (1º e 2º grau)' }] }];
    const CHAVE_SSO = { 'eproc:tjsc': 'ssotjsc', 'eproc:trf4': 'ssotrf4', 'eproc:tjrs': 'ssotjrs' };
    opcoes = EPROC.concat(opcoes);
    const ehEproc = () => /^eproc:/.test(selTrib.value);
    let campoSeed = null, rotLogin = null;
    const pintarGraus = () => { const t = opcoes.find(x => x.id === selTrib.value); selGrau.replaceChildren(...(t ? t.graus : []).map(g => h('option', { value: g.id }, g.nome)));
      if (rotLogin) rotLogin.textContent = ehEproc() ? 'o usuário do eproc (a OAB, ex.: SC012345), o mesmo da tela de entrada' : 'o CPF usado no PJe';
      login.placeholder = ehEproc() ? 'Usuário do eproc' : 'CPF'; senha.placeholder = ehEproc() ? 'Senha do eproc' : 'Senha do PJe'; };
    selTrib.addEventListener('change', pintarGraus);
    const campo = (rot, el, obr, dica) => h('label', { class: 'pje-campo' }, h('span', {}, rot, obr ? h('b', { class: 'pje-obr' }, ' *') : null), el, dica ? h('small', {}, dica) : null);
    const guia = h('details', { class: 'pje-guia' }, h('summary', {}, 'Como pegar a 2FA Seed (a chave do autenticador)'),
      h('p', {}, 'Se você já tem a chave permanente do TJSC ou do PJe, use a chave existente. Não é necessário remover nem reconfigurar o autenticador. As instruções abaixo são para o PJe quando a chave ainda não foi guardada.'),
      h('ol', {},
        h('li', {}, 'Entre na sua conta do login nacional do PJe: ', h('a', { href: 'https://sso.cloud.pje.jus.br/auth/realms/pje/account/', target: '_blank', rel: 'noopener noreferrer' }, 'sso.cloud.pje.jus.br › Minha conta'), ' (mesmo CPF e senha do PJe).'),
        h('li', {}, 'Vá em ', h('b', {}, 'Autenticação / Como entrar'), ' › ', h('b', {}, 'Aplicativo autenticador'), '. Para ver a chave é preciso configurar de novo: remova o autenticador atual e clique em configurar.'),
        h('li', {}, 'Quando aparecer o QR Code, clique em ', h('b', {}, '"Não consegue escanear?"'), ': aparece a CHAVE em letras e números (grupos de 4). Copie e cole aqui no campo 2FA Seed.'),
        h('li', {}, 'Leia o MESMO QR Code no celular (Google Authenticator), digite o código de 6 dígitos para confirmar e dê um nome (ex.: "celular").'),
        h('li', {}, 'Pronto: o celular e o painel geram o mesmo código. Se um dia trocar o autenticador no PJe, cole a chave nova aqui.'),
        h('li', {}, h('b', {}, 'eproc da Justiça Federal: '), 'a chave é a do login do TRF4 (vale para JFSC, JFRS, JFPR e TRF4).'),
        h('li', {}, h('b', {}, 'eproc do TJSC: '), 'a chave é OUTRA (a do eproc). Em ', h('a', { href: 'https://sso.tjsc.jus.br/realms/eproc/account/', target: '_blank', rel: 'noopener noreferrer' }, 'sso.tjsc.jus.br › Minha conta'),
          ' › Autenticação em dois fatores › configurar › "Não consegue escanear?" — copie a chave e leia o mesmo QR no celular.')));
    const salvar = botao('Salvar e testar', async ev => {
      const b = ev.currentTarget; b.disabled = true; res.replaceChildren(h('p', { class: 'peq' }, 'Testando o acesso ao tribunal… (até 2 minutos)'));
      try {
        if (CHAVE_SSO[selTrib.value]) { // 8.60: login novo (SSO + 2FA) — TJSC, Justiça Federal (TRF4) e, desde 8.63.1, TJRS
          res.replaceChildren(h('p', { class: 'peq' }, 'Entrando no eproc… (até 1 minuto)'));
          const r = await B.tribunais({ acao: 'sso_guardar', chave: CHAVE_SSO[selTrib.value], login: login.value, senha: senha.value, seed: seed.value }, 120000);
          if (!r.ok) { res.replaceChildren(h('p', { class: 'erro' }, r.erro || 'Não deu certo.')); return; }
          senha.value = ''; seed.value = ''; res.replaceChildren(h('p', { class: 'pje-ok' }, '✓ ', r.mensagem, ' Acesso guardado no cofre.'));
          carregarEproc(); avisar('Acesso ao eproc guardado.'); return;
        }
        if (ehEproc()) {
          const r = selTrib.value === 'eproc:tjsc' ? await tjscSso({ acao: 'guardar', login: login.value, senha: senha.value, seed: seed.value, aceito: true }) : await B.tribunais({ acao: 'guardar', tribunal: selTrib.value.slice(6), usuario: login.value, senha: senha.value }, 90000);
          if (!r.ok) { res.replaceChildren(h('p', { class: 'erro' }, r.erro || 'Não deu certo.'), h('ul', { class: 'peq' }, (r.partes || []).map(x => h('li', {}, (x.ok ? '✓ ' : '✕ ') + x.nome + (x.mensagem ? ': ' + x.mensagem : ''))))); return; }
          senha.value = ''; seed.value = ''; res.replaceChildren(h('p', { class: 'pje-ok' }, r.sso ? '✓ ' + r.mensagem : '✓ O eproc aceitou o login. ' + String((r.avisos || []).length) + ' intimação(ões) pendente(s) agora. Acesso guardado no cofre.'), r.sso ? h('pre', { class: 'peq' }, JSON.stringify(r.diagnostico, null, 2)) : null);
          carregarEproc(); avisar('Acesso ao eproc guardado.'); return;
        }
        const r = await B.tribunais({ acao: 'pje_guardar', tribunal: selTrib.value, grau: selGrau.value, nome: nome.value, login: login.value, senha: senha.value, seed: seed.value }, 90000);
        if (!r.ok) { res.replaceChildren(h('p', { class: 'erro' }, r.erro || 'Não deu certo.')); return; }
        senha.value = ''; seed.value = '';
        res.replaceChildren(h('p', { class: 'pje-ok' }, '✓ ', r.mensagem, ' Acesso guardado no cofre.'));
        desenhar(r.acessos); avisar('Acesso ao PJe guardado.');
      } catch (e) { res.replaceChildren(h('p', { class: 'erro' }, e.message)); } finally { b.disabled = false; }
    });
    const dataBR2 = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
    const listaEproc = h('div', { class: 'pje-lista' });
    const listaSso = h('div', { class: 'pje-lista' });
    const contagensTxt = c => Object.entries(c || {}).map(([g, v]) => g + ': ' + v.prazos_em_aberto + ' prazo(s) em aberto, ' + v.aguardando_abertura + ' aguardando abertura' + (v.pauta ? ', ' + v.pauta + ' de pauta' : '')).join(' · ');
    function carregarSso() {
      B.tribunais({ acao: 'sso_status' }, 30000).then(r => { const lig = (r.sso || []).filter(t => t.ligado); estadoPortais.sso = r.sso || []; desenharResumo();
        listaSso.replaceChildren(...lig.map(t => h('div', { class: 'pje-ac' },
          h('div', {}, h('b', {}, t.nome), ' · login novo com 2FA', h('br'), h('small', {}, 'usuário ' + t.login + (t.com_seed ? ' · com 2FA' : ' · sem 2FA') + ' · guardado por ' + (t.guardado_por || '—') + ' em ' + dataBR2(t.guardado_em)),
            t.teste ? h('div', { class: t.teste.ok ? 'pje-ok' : 'erro' }, (t.teste.ok ? '✓ ' : '✕ ') + (t.teste.mensagem || '') + ' (' + (t.teste.por === 'robô' ? 'robô, ' : '') + dataBR2(t.teste.em) + ')') : null,
            t.teste && t.teste.ok && t.teste.contagens ? h('small', {}, contagensTxt(t.teste.contagens)) : null),
          h('div', { class: 'mini-acoes' },
            botao('Testar', async ev => { const b = ev.currentTarget; b.disabled = true; try { const r2 = await B.tribunais({ acao: 'sso_testar', chave: t.chave }, 120000); avisar(r2.ok ? r2.mensagem : r2.erro, !r2.ok); carregarSso(); } catch (e) { avisar(e.message, true); } finally { b.disabled = false; } }, 'mini'),
            botao('Apagar', async () => { if (!confirm('Apagar o acesso do eproc (' + t.nome + ') do cofre? O robô para de ler o Painel do Advogado.')) return; try { await B.tribunais({ acao: 'sso_apagar', chave: t.chave }); carregarSso(); avisar('Acesso apagado.'); } catch (e) { avisar(e.message, true); } }, 'mini sec')))));
      }).catch(() => { /* a lista do PJe continua */ });
    }
    function carregarEproc() {
      carregarSso();
      B.tribunais({ acao: 'status' }, 30000).then(r => { const lig = (r.tribunais || []).filter(t => t.ligado);
        listaEproc.replaceChildren(...lig.map(t => h('div', { class: 'pje-ac' },
          h('div', {}, h('b', {}, t.nome), ' · eproc', h('br'), h('small', {}, 'usuário ' + t.usuario + ' · guardado por ' + (t.guardado_por || '—') + ' em ' + dataBR2(t.guardado_em)),
            t.teste ? h('div', { class: t.teste.ok ? 'pje-ok' : 'erro' }, (t.teste.ok ? (t.sso ? '✓ SSO e autenticador validados; listas em diagnóstico' : '✓ ' + t.teste.n + ' pendente(s)') : '✕ não conectou') + ' (' + dataBR2(t.teste.em) + ')') : null),
          h('div', { class: 'mini-acoes' },
            botao('Testar', async ev => { const b = ev.currentTarget; b.disabled = true; try { const r2 = t.sso ? await tjscSso({ acao: 'login_guardado' }) : await B.tribunais({ acao: 'testar', tribunal: t.id }, 90000); avisar(r2.ok ? (r2.sso ? r2.mensagem : (r2.avisos || []).length + ' pendente(s) no eproc.') : r2.erro, !r2.ok); if (r2.sso) res.replaceChildren(h('p', { class: r2.ok ? 'pje-ok' : 'erro' }, r2.mensagem || r2.erro), h('pre', { class: 'peq' }, JSON.stringify(r2.diagnostico, null, 2))); carregarEproc(); } catch (e) { avisar(e.message, true); } finally { b.disabled = false; } }, 'mini'),
            botao('Apagar', async () => { if (!confirm('Apagar o acesso do eproc (' + t.nome + ') do cofre?')) return; try { if (t.sso) await tjscSso({ acao: 'apagar_guardado' }); else await B.tribunais({ acao: 'apagar', tribunal: t.id }); carregarEproc(); avisar('Acesso apagado.'); } catch (e) { avisar(e.message, true); } }, 'mini sec')))));
      }).catch(() => { /* a lista do PJe continua */ });
    }
    function desenhar(acessos) {
      lista.replaceChildren(...(acessos.length ? acessos.map(a => {
        const r2 = h('span', { class: 'peq' });
        return h('div', { class: 'pje-ac' },
          h('div', {}, h('b', {}, a.tribunal_nome), ' · ', a.consulta, h('br'), h('small', {}, (a.nome ? a.nome + ' · ' : '') + 'CPF ' + a.login + (a.com_seed ? ' · com 2FA' : ' · sem 2FA') + ' · guardado por ' + (a.guardado_por || '—') + ' em ' + dataBR2(a.guardado_em)),
            a.teste ? h('div', { class: a.teste.ok ? 'pje-ok' : /^entrou/.test(a.teste.mensagem || '') ? 'peq' : 'erro' }, (a.teste.ok ? '✓ ' : /^entrou/.test(a.teste.mensagem || '') ? '⚠ ' : '✕ ') + a.teste.mensagem + ' (' + (a.teste.por === 'robô' ? 'robô, ' : '') + dataBR2(a.teste.em) + ')') : null,
            a.teste && a.teste.ok && a.teste.contagens ? h('small', {}, Object.entries(a.teste.contagens).map(([g, v]) => g + ': ' + Object.entries(v || {}).map(([n, q]) => n + ' ' + q).join(', ')).join(' · ')) : null, r2),
          h('div', { class: 'mini-acoes' },
            botao('Testar', async ev => { const b = ev.currentTarget; b.disabled = true; r2.textContent = ' entrando…';
              try { const r = await B.tribunais({ acao: 'pje_testar', chave: a.chave }, 90000); r2.textContent = ''; desenhar(r.acessos || acessos); if (!r.ok) avisar(r.erro, true); else avisar(r.mensagem); }
              catch (e) { r2.textContent = ' ' + e.message; } finally { b.disabled = false; } }, 'mini'),
            botao('Apagar', async () => { if (!confirm('Apagar este acesso do cofre? O robô para de ler este PJe.')) return;
              try { const r = await B.tribunais({ acao: 'pje_apagar', chave: a.chave }); desenhar(r.acessos); avisar('Acesso apagado.'); } catch (e) { avisar(e.message, true); } }, 'mini sec')));
      }) : [h('p', { class: 'peq' }, 'PJe: nenhum acesso guardado.')]));
    }
    // 8.63.1 (pedido da usuária: "sempre avise no sistema quais faltam"): tribunais com processo ATIVO e o acesso de cada um.
    // O tribunal vem do nº CNJ; ligado = o robô entra e lê; o resto chega só pelo e-mail do tribunal, pelo DJEN e pelo DataJud.
    const faltamAcessos = h('div', { class: 'pje-faltam' });
    let procsAtivos = null;
    api('processos.listar', {}).then(l => { procsAtivos = (l || []).filter(p => p.numero && p.status !== 'arquivado' && p.fase !== 'extinto'); desenharResumo(); }).catch(() => {});
    const SSO_DO_TRIB = { TJSC: 'ssotjsc', TRF4: 'ssotrf4', TJRS: 'ssotjrs' };
    function desenharFaltam() {
      if (!procsAtivos) return;
      const cont = {}; procsAtivos.forEach(p => { const t = tribunalPeloNumero(p.numero); if (t) cont[t] = (cont[t] || 0) + 1; });
      const sitDe = t => {
        const ss = SSO_DO_TRIB[t] && (estadoPortais.sso || []).find(x => x.chave === SSO_DO_TRIB[t]);
        const pj = /^TRT\d+$|^TST$/.test(t) ? (estadoPortais.pje || []).filter(a => String(a.tribunal).toUpperCase() === (t === 'TST' ? 'TST' : t)) : [];
        const acs = (ss && ss.ligado ? [ss.teste] : []).concat(pj.map(a => a.teste));
        if (!acs.length) return ['vermelho', 'Falta o acesso — ' + (({ TJRS: 'login do eproc do TJRS (é outro, não o sc054832 da Justiça Federal)', TJPR: 'Projudi do TJPR', TJRR: 'Projudi do TJRR', TJAL: 'e-SAJ do TJAL', TJSP: 'e-SAJ do TJSP', TRF3: 'PJe do TRF3', TJMA: 'PJe do TJMA', TJRJ: 'PJe/eproc do TJRJ' })[t] || 'login do portal do ' + t) + '. Enquanto isso, chega pelo e-mail do tribunal, pelo DJEN e pelo DataJud.'];
        const s0 = acs.map(situacaoPortal); return s0.find(x => x[0] === 'verde') || s0[0];
      };
      const lin = Object.keys(cont).sort((a, b) => cont[b] - cont[a]).map(t => ({ t, n: cont[t], s: sitDe(t) }));
      const falta = lin.filter(l => l.s[0] !== 'verde');
      faltamAcessos.replaceChildren(
        h('h4', {}, falta.length ? '⚠ Tribunais com processo ativo e sem leitura direta: ' + falta.length + ' (' + falta.reduce((a, l) => a + l.n, 0) + ' processos)' : '✓ Todos os tribunais com processo ativo estão ligados'),
        h('table', { class: 'tabela compacta pje-tab' }, h('thead', {}, h('tr', {}, h('th', {}, 'Tribunal'), h('th', { class: 'num' }, 'Processos ativos'), h('th', {}, 'Acesso'))),
          h('tbody', {}, ...lin.map(l => h('tr', {}, h('td', {}, h('b', {}, l.t)), h('td', { class: 'num' }, String(l.n)), h('td', { class: 'pje-sit ' + l.s[0] }, ({ verde: '✓ ', ambar: '⚠ ', vermelho: '✕ ', cinza: '• ' })[l.s[0]] + l.s[1]))))));
    }
    // 8.62 (pedido da usuária: "deixar claro que todos estão"): quadro único com TODOS os portais e a situação de cada um
    const resumoPortais = h('div', { class: 'pje-resumo' }, h('p', { class: 'peq' }, 'Carregando…'));
    const estadoPortais = { sso: null, pje: null };
    const situacaoPortal = t => {
      if (!t) return ['cinza', 'Guardado — o robô lê na próxima rodada (de hora em hora)'];
      if (t.ok) return ['verde', 'Funcionando' + (t.mensagem ? ' — ' + t.mensagem : '')];
      if (/bloqueio/.test(t.etapa || '') || /bloqueia a lista/.test(t.mensagem || '')) return ['ambar', 'Entra com o login, mas o tribunal bloqueia a lista para servidores — os avisos dele chegam pelo e-mail do PJe e pelo DJEN'];
      if (/senha/.test(t.etapa || '')) return ['vermelho', 'O tribunal recusou a senha — atualize em "Ligar ou atualizar um portal"'];
      if (/tempo/.test(t.etapa || '')) return ['cinza', 'Fica para a próxima rodada'];
      return ['vermelho', t.mensagem || 'Não conectou'];
    };
    function desenharResumo() {
      if (!estadoPortais.sso && !estadoPortais.pje) return;
      const linhas = [];
      (estadoPortais.sso || []).filter(t => t.ligado).forEach(t => linhas.push({ nome: t.nome, t: t.teste }));
      (estadoPortais.pje || []).slice().sort((a, b) => String(a.tribunal_nome).localeCompare(String(b.tribunal_nome), 'pt', { numeric: true }) || String(a.grau).localeCompare(String(b.grau)))
        .forEach(a => linhas.push({ nome: 'PJe ' + a.tribunal_nome + ' · ' + (a.grau === '2g' ? '2º grau' : a.grau === '3g' ? 'TST' : '1º grau'), t: a.teste }));
      const sits = linhas.map(l => situacaoPortal(l.t)), ok = sits.filter(x => x[0] === 'verde').length;
      desenharFaltam();
      resumoPortais.replaceChildren(
        h('p', { class: ok === linhas.length ? 'pje-ok' : 'peq' }, ok === linhas.length ? '✓ Todos os ' + linhas.length + ' portais estão funcionando.' : ok + ' de ' + linhas.length + ' portais funcionando — veja abaixo o que falta em cada um.'),
        h('table', { class: 'tabela compacta pje-tab' }, h('thead', {}, h('tr', {}, h('th', {}, 'Portal'), h('th', {}, 'Situação'), h('th', {}, 'Última leitura'))),
          h('tbody', {}, ...linhas.map((l, i) => h('tr', {}, h('td', {}, h('b', {}, l.nome)), h('td', { class: 'pje-sit ' + sits[i][0] }, ({ verde: '✓ ', ambar: '⚠ ', vermelho: '✕ ', cinza: '• ' })[sits[i][0]] + sits[i][1]),
            h('td', {}, l.t && l.t.em ? dataBR2(l.t.em) + (l.t.por === 'robô' ? ' (robô)' : '') : '—'))))),
        faltamAcessos,
        h('p', { class: 'peq' }, 'O robô lê os portais duas vezes por dia, às 7h30 e às 13h30 (para não sobrecarregar nem ser bloqueado), manda um resumo no chat da equipe e põe no painel: intimações com o texto e o resumo da IA, prazos com a data final do tribunal, audiências na Agenda e em Audiências, com checklist e o botão "✨ Avisar o cliente".'));
    }
    const caixa = h('dialog', { class: 'dialogo pje-dialogo' },
      h('h2', {}, 'Intimações eletrônicas'),
      h('p', { class: 'peq' }, 'O robô usa estes dados para LISTAR as intimações. No eproc do TJSC ele entra com usuário, senha e 2FA e lê o Painel do Advogado (prazos em aberto com a data final, intimações aguardando abertura e audiências). ', h('b', {}, 'Ele nunca abre um expediente, então nunca dá ciência.'),
        ' A senha e a chave vão direto para o cofre do banco de dados (não ficam no navegador, na planilha nem no código) e só são guardadas se o tribunal aceitar o login.'),
      h('h3', {}, 'Portais ligados (o que o robô está lendo)'), resumoPortais, h('details', { class: 'pje-det' }, h('summary', {}, 'Ver cada acesso (testar, apagar)'), listaSso, lista, listaEproc),
      h('h3', {}, 'Ligar ou atualizar um portal'),
      h('div', { class: 'pje-form' }, campo('Nome de pesquisa', nome, true), campo('Tribunal', selTrib, true), campo('Consulta', selGrau, true),
        (() => { const c = campo('Login de acesso no tribunal', login, true, 'o CPF usado no PJe'); rotLogin = c.querySelector('small'); return c; })(),
        campo('Senha de acesso no tribunal', senha, true), (campoSeed = campo('2FA Seed — chave de acesso', seed, false, 'Obrigatória para o eproc (TJSC e Justiça Federal — cada um tem a sua) e para o PJe com autenticador. Use a chave permanente do QR Code (a que você já tem), não o código de seis dígitos.'))),
      guia, h('div', { class: 'acoes' }, salvar, botao('Fechar', () => caixa.close(), 'sec')), res);
    selTrib.replaceChildren(...opcoes.map(t => h('option', { value: t.id, selected: t.id === 'trt12' }, t.nome))); pintarGraus();
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa); caixa.showModal();
    if (!(B && B.tribunais)) { lista.replaceChildren(h('p', { class: 'erro' }, 'O banco novo não está ligado neste computador.')); salvar.disabled = true; return; }
    B.tribunais({ acao: 'pje_status' }, 30000).then(r => {
      if (!r.ok) { lista.replaceChildren(h('p', { class: 'erro' }, r.erro || 'Não deu certo.')); return; }
      if ((r.tribunais || []).length) { const v = selTrib.value; opcoes = EPROC.concat(r.tribunais); selTrib.replaceChildren(...opcoes.map(t => h('option', { value: t.id, selected: t.id === v }, t.nome))); pintarGraus(); }
      desenhar(r.acessos || []); estadoPortais.pje = r.acessos || []; desenharResumo();
    }).catch(e => lista.replaceChildren(h('p', { class: 'erro' }, e.message)));
    carregarEproc();
  }
  function dialogoTribunais() {
    const B = window.PAINEL_BANCO;
    const corpo = h('div', { class: 'trib-corpo' }, h('p', { class: 'peq' }, 'Carregando…'));
    const caixa = h('dialog', { class: 'dialogo trib-dialogo' }, h('h2', {}, '⚖ Intimações direto do eproc'),
      h('p', { class: 'peq' }, 'O robô entra no serviço oficial do eproc com o usuário e a senha da Dra. e LISTA as intimações que estão pendentes. ',
        h('b', {}, 'Ele não abre nenhuma intimação, então não dá ciência.'), ' A senha vai direto para o cofre do banco: não fica no navegador, na planilha nem no código.'),
      corpo, h('div', { class: 'acoes' }, botao('Fechar', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa); caixa.showModal();
    const dataBR = iso => { if (!iso) return ''; const d = new Date(iso); return isNaN(d) ? String(iso).slice(0, 16) : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
    const dispBR = v => { const m = /^(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?/.exec(String(v || '').replace(/\D/g, '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v || ''); };
    const numCNJ = n => { const d = String(n || '').replace(/\D/g, ''); return d.length === 20 ? d.replace(/^(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})$/, '$1-$2.$3.$4.$5.$6') : n; };
    function resultado(r) {
      const partes = (r.partes || []).map(p => h('li', { class: p.ok ? 'trib-ok' : 'trib-erro' }, (p.ok ? '✓ ' : '✕ ') + p.nome + ': ' + (p.ok ? p.n + ' pendente(s)' : p.mensagem)));
      const av = r.avisos || [];
      return h('div', { class: 'trib-res' }, h('ul', { class: 'trib-partes' }, partes),
        av.length ? h('div', { class: 'trib-tab-wrap' }, h('table', { class: 'tabela compacta trib-tab' },
          h('thead', {}, h('tr', {}, h('th', {}, 'Sistema'), h('th', {}, 'Processo'), h('th', {}, 'Disponibilizada'), h('th', {}, 'Tipo'), h('th', {}, 'Para quem'), h('th', {}, 'Órgão'))),
          h('tbody', {}, av.map(a => h('tr', {}, h('td', {}, a.sistema), h('td', {}, h('a', { href: '#/processos?busca=' + encodeURIComponent(numCNJ(a.numero)) }, numCNJ(a.numero))),
            h('td', {}, dispBR(a.disponibilizado)), h('td', {}, a.tipo || ''), h('td', {}, a.destinatario || ''), h('td', {}, a.orgao || '')))))) :
          (r.ok ? h('p', { class: 'peq' }, 'Nenhuma intimação pendente no eproc agora.') : null));
    }
    function desenhar(lista) {
      corpo.replaceChildren(...lista.map(t => {
        const res = h('div');
        const usuario = h('input', { type: 'text', autocomplete: 'off', placeholder: 'usuário do eproc', 'aria-label': 'Usuário do eproc — ' + t.nome });
        const senha = h('input', { type: 'password', autocomplete: 'new-password', placeholder: 'senha do eproc', 'aria-label': 'Senha do eproc — ' + t.nome });
        const form = h('div', { class: 'trib-form' + (t.ligado ? ' oculto' : '') }, usuario, senha,
          botao('Guardar e testar', async (ev) => {
            const b = ev.currentTarget; b.disabled = true; res.replaceChildren(h('p', { class: 'peq' }, 'Falando com o eproc… (pode levar até 1 minuto)'));
            try {
              const r = await B.tribunais({ acao: 'guardar', tribunal: t.id, usuario: usuario.value, senha: senha.value });
              senha.value = '';
              if (!r.ok) { res.replaceChildren(h('p', { class: 'erro' }, r.erro || 'Não deu certo.'), resultado(r)); return; }
              desenhar(r.tribunais); avisar('Login guardado. ' + (r.avisos || []).length + ' intimação(ões) pendente(s).');
              const novo = corpo.querySelector('[data-trib="' + t.id + '"] .trib-res-lugar'); if (novo) novo.replaceChildren(resultado(r));
            } catch (e) { res.replaceChildren(h('p', { class: 'erro' }, e.message)); }
            finally { b.disabled = false; }
          }));
        const info = t.ligado ? h('p', { class: 'peq' }, '✓ Login guardado (', h('b', {}, t.usuario), ') por ', t.guardado_por || '—', ' em ', dataBR(t.guardado_em),
          t.teste ? h('span', {}, ' · último teste ', dataBR(t.teste.em), ': ', t.teste.ok ? t.teste.n + ' pendente(s)' : 'não conectou') : null) :
          h('p', { class: 'peq' }, 'Sem login. Use ' + t.dica + ' (o mesmo usuário e senha da tela de entrada do eproc).');
        const botoes = t.ligado ? h('div', { class: 'mini-acoes' },
          botao('Testar agora', async (ev) => {
            const b = ev.currentTarget; b.disabled = true; res.replaceChildren(h('p', { class: 'peq' }, 'Falando com o eproc… (pode levar até 1 minuto)'));
            try { const r = await B.tribunais({ acao: 'testar', tribunal: t.id }); res.replaceChildren(r.ok ? null : h('p', { class: 'erro' }, r.erro), resultado(r)); }
            catch (e) { res.replaceChildren(h('p', { class: 'erro' }, e.message)); } finally { b.disabled = false; }
          }, 'mini'),
          botao('Trocar a senha', () => form.classList.toggle('oculto'), 'mini sec'),
          botao('Apagar o login', async () => {
            if (!confirm('Apagar o login do eproc (' + t.nome + ') do cofre? O robô para de ler este tribunal.')) return;
            try { const r = await B.tribunais({ acao: 'apagar', tribunal: t.id }); desenhar(r.tribunais); avisar('Login apagado.'); } catch (e) { avisar(e.message, true); }
          }, 'mini sec')) : null;
        res.className = 'trib-res-lugar';
        return h('section', { class: 'trib-item', 'data-trib': t.id }, h('h3', {}, t.nome, ' ', h('small', {}, t.sistemas.join(' · '))), info, botoes, form, res);
      }),
      h('p', { class: 'peq trib-nota' }, 'PJe do TRT12 e do TST e eproc do TJRS: o tribunal recusa servidores, com ou sem certificado. Esses são lidos pelo Chrome do escritório (extensão).'));
    }
    B && B.tribunais ? B.tribunais({ acao: 'status' }, 30000).then(r => r.ok ? desenhar(r.tribunais) : corpo.replaceChildren(h('p', { class: 'erro' }, r.erro || 'Não deu certo.')))
      .catch(e => corpo.replaceChildren(h('p', { class: 'erro' }, e.message))) : corpo.replaceChildren(h('p', { class: 'erro' }, 'O banco novo não está ligado neste computador.'));
  }
  /* 8.57 Certificado digital A1 (pedido da usuária: "igual ao Astrea"): 1º o TERMO de responsabilidade; depois de "Li e aceito", o formulário
     (arquivo .pfx/.p12, nome, senha, UF e número da OAB). O arquivo e a senha vão direto do navegador ao cofre do Supabase (função "tribunais"):
     a função confere se a senha abre o arquivo, de quem é e até quando vale; nada fica no navegador, na planilha nem no código. */
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');
  function dialogoCertificado() {
    const B = window.PAINEL_BANCO;
    const corpo = h('div', { class: 'cert-corpo' }, h('p', { class: 'peq' }, 'Carregando…'));
    const caixa = h('dialog', { class: 'dialogo cert-dialogo' }, corpo);
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa); caixa.showModal();
    const fechar = botao('Fechar', () => caixa.close(), 'sec');
    const dataBR2 = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '';
    function guardado(c) {
      corpo.replaceChildren(h('h2', {}, 'Certificado digital'),
        h('div', { class: 'cert-ok' }, h('b', {}, '✓ Certificado guardado no cofre'),
          h('div', {}, 'Titular: ', h('b', {}, c.titular || '—')), h('div', {}, 'Identificador: ', c.nome || '—', ' · OAB/', c.uf, ' ', c.oab),
          h('div', {}, 'Vale até ', h('b', {}, dataBR2(c.validade))), h('small', {}, 'Guardado por ', c.por || '—', ' em ', dataBR2(c.em), '. O termo de responsabilidade foi aceito na mesma hora.')),
        h('p', { class: 'peq' }, 'O arquivo e a senha ficam só no cofre do banco e nunca voltam ao navegador. O PJe do TRT12 e do TST recusam servidores; nesses o painel usa o Chrome do escritório, onde o certificado está instalado.'),
        h('div', { class: 'acoes' }, botao('Trocar o certificado', termo), botao('Apagar do cofre', async () => {
          if (!confirm('Apagar o certificado digital do cofre?')) return;
          try { await B.tribunais({ acao: 'cert_apagar' }); avisar('Certificado apagado.'); termo(); } catch (e) { avisar(e.message, true); }
        }, 'sec'), fechar));
    }
    function termo() {
      const ok = h('input', { type: 'checkbox', id: 'cert-li' });
      const seguir = botao('Li e aceito', () => form(), '');
      seguir.disabled = true; ok.addEventListener('change', () => { seguir.disabled = !ok.checked; });
      corpo.replaceChildren(h('h2', {}, 'Certificado digital A1'),
        h('div', { class: 'cert-termo' },
          h('p', {}, 'Esta funcionalidade permite usar o Certificado Digital A1 para o acesso automatizado aos sistemas de processo eletrônico dos Tribunais de Justiça, Tribunais Regionais e demais órgãos do Poder Judiciário.'),
          h('p', {}, h('b', {}, 'Antes de prosseguir, leia com atenção:')),
          h('h3', {}, 'Responsabilidade do usuário'),
          h('ul', {}, h('li', {}, 'Ao prosseguir, você declara ser o titular do Certificado Digital A1 ou estar legalmente autorizado(a) a utilizá-lo;'),
            h('li', {}, 'Você reconhece que a utilização do certificado implica a prática de atos processuais em nome próprio ou de terceiros, conforme as procurações e permissões legais;'),
            h('li', {}, 'Toda e qualquer operação realizada por meio deste certificado será considerada válida, autêntica e de sua inteira responsabilidade, nos termos da legislação vigente, especialmente do Estatuto da OAB e do CPC.')),
          h('h3', {}, 'Consentimento e aceite'),
          h('ul', {}, h('li', {}, 'O uso desta funcionalidade depende da sua concordância expressa com estes termos;'),
            h('li', {}, 'O painel atua apenas como intermediário no envio de pedidos a sistemas externos, sem qualquer ingerência sobre o conteúdo acessado, os prazos processuais ou os atos judiciais praticados por meio do certificado;'),
            h('li', {}, 'O painel NUNCA abre intimações (não dá ciência) nem protocola nada: só lê listas de expedientes pendentes.')),
          h('h3', {}, 'Segurança e sigilo'),
          h('ul', {}, h('li', {}, 'É de sua exclusiva responsabilidade a guarda segura do Certificado Digital A1 e de suas credenciais, bem como o uso em ambiente confiável;'),
            h('li', {}, 'O uso indevido do certificado por terceiros, por falha de segurança ou negligência, será de sua inteira responsabilidade;'),
            h('li', {}, 'O arquivo e a senha ficam guardados de forma cifrada no cofre do banco de dados do escritório e podem ser apagados a qualquer momento.')),
          h('p', {}, 'Ao clicar em "Li e aceito", você manifesta ciência e concordância com os termos acima e autoriza o uso do Certificado Digital A1 neste painel.')),
        h('label', { class: 'cx-check cert-li', for: 'cert-li' }, ok, ' Li e concordo com o termo acima'),
        h('div', { class: 'acoes' }, seguir, fechar));
    }
    function form() {
      let arquivo = '', nomeArq = '';
      const msgArq = h('span', {}, 'Arraste o arquivo do seu certificado ou clique aqui');
      const inp = h('input', { type: 'file', accept: '.pfx,.p12,application/x-pkcs12', hidden: true });
      const ler = f => { if (!f) return; if (!/\.(pfx|p12)$/i.test(f.name)) { avisar('O arquivo precisa ser .pfx ou .p12.', true); return; }
        const r = new FileReader(); r.onload = () => { arquivo = String(r.result); nomeArq = f.name; msgArq.textContent = '✓ ' + f.name; zona.classList.add('ok'); }; r.readAsDataURL(f); };
      inp.addEventListener('change', () => ler(inp.files[0]));
      const zona = h('div', { class: 'cert-zona', tabindex: '0', role: 'button', onclick: () => inp.click(), onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } } }, msgArq, inp);
      zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('sobre'); });
      zona.addEventListener('dragleave', () => zona.classList.remove('sobre'));
      zona.addEventListener('drop', e => { e.preventDefault(); zona.classList.remove('sobre'); ler(e.dataTransfer.files[0]); });
      const nome = h('input', { type: 'text', id: 'cert-nome', placeholder: 'Exemplo: certificado da Dra. Júlian', maxlength: 80 });
      const senha = h('input', { type: 'password', id: 'cert-senha', placeholder: 'Digite a senha', autocomplete: 'new-password' });
      const uf = h('select', { id: 'cert-uf' }, h('option', { value: '' }, 'UF'), UFS.map(x => h('option', { value: x, selected: x === 'SC' }, x)));
      const oab = h('input', { type: 'text', id: 'cert-oab', inputmode: 'numeric', placeholder: '123456', maxlength: 8 });
      const erro = h('p', { class: 'erro', hidden: true });
      const salvar = botao('Salvar', async ev => {
        erro.hidden = true;
        const falta = !arquivo ? 'Escolha o arquivo do certificado.' : !nome.value.trim() ? 'Dê um nome ao certificado.' : !senha.value ? 'Digite a senha do certificado.' : !uf.value ? 'Escolha a UF da OAB.' : !oab.value.replace(/\D/g, '') ? 'Este campo é obrigatório: número da OAB.' : '';
        if (falta) { erro.textContent = falta; erro.hidden = false; return; }
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'Conferindo…';
        try {
          const r = await B.tribunais({ acao: 'certificado', aceito: true, nome: nome.value.trim(), senha: senha.value, uf: uf.value, oab: oab.value, arquivo });
          senha.value = ''; arquivo = '';
          if (!r.ok) { erro.textContent = r.erro || 'Não deu certo.'; erro.hidden = false; return; }
          avisar('Certificado guardado: ' + (r.certificado.titular || nomeArq)); guardado(r.certificado);
        } catch (e) { erro.textContent = e.message; erro.hidden = false; }
        finally { b.disabled = false; b.textContent = 'Salvar'; }
      }, '');
      const campo = (rot, el) => h('label', { class: 'cert-campo' }, h('span', {}, rot, h('i', {}, '*')), el);
      corpo.replaceChildren(h('h2', {}, 'Adicionar certificado'),
        h('div', { class: 'cert-campo' }, h('span', {}, 'Upload do certificado (arquivo .pfx ou .p12)', h('i', {}, '*')), zona),
        h('div', { class: 'cert-grade' }, campo('Nome/Identificador do certificado', nome), campo('Senha do certificado', senha), campo('UF da OAB', uf), campo('Número da OAB', oab)),
        erro, h('div', { class: 'acoes' }, botao('Cancelar', () => caixa.close(), 'sec'), salvar));
    }
    B && B.tribunais ? B.tribunais({ acao: 'status' }, 30000).then(r => r.ok && r.certificado ? guardado(r.certificado) : termo())
      .catch(() => termo()) : corpo.replaceChildren(h('p', { class: 'erro' }, 'O banco novo não está ligado neste computador.'), fechar);
  }
  function dialogoMeusAvisos() {
    const u = sessao.usuario, admin = !!u.pode.usuarios;
    const off = new Set(String(u.avisos_off || '').split(',').filter(Boolean));
    const caixas = TIPOS_NOTIF.filter(([k]) => k !== 'pix' || (admin && u.pode.financeiro)).map(([k, rot]) => {
      const c = h('input', { type: 'checkbox', checked: !off.has(k), value: k });
      return h('label', { class: 'cx-check cfg-aviso' }, c, ' ', rot);
    });
    const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, '🔔 Meus avisos'),
      h('p', { class: 'peq' }, 'Marque o que você quer ver no canto da tela. Vale só para você, em qualquer computador.'),
      h('div', { class: 'cfg-avisos' }, caixas),
      h('div', { class: 'acoes' }, botao('Salvar', async () => {
        const desl = caixas.map(l => l.querySelector('input')).filter(i => !i.checked).map(i => i.value);
        try {
          const r = await api('eu.avisos', { off: desl });
          sessao.usuario.avisos_off = r.off; guardar('painel_sessao', sessao);
          try { localStorage.setItem('notif_off_' + u.usuario, JSON.stringify(desl)); } catch (e) { /* ok */ }
          avisar('Avisos salvos.'); caixa.close();
        } catch (e) { avisar(e.message, true); }
      }), botao('Cancelar', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa); caixa.showModal();
  }

  function telaConfiguracoes() {
    const p = sessao.usuario.pode, admin = !!p.usuarios;
    const item = (ico, tit, txt, alvo) => h(typeof alvo === 'string' ? 'a' : 'button', Object.assign({ class: 'cfg-item' }, typeof alvo === 'string' ? { href: alvo } : { type: 'button', onclick: alvo }),
      h('span', { class: 'cfg-ico', 'aria-hidden': 'true' }, ico), h('span', { class: 'cfg-txt' }, h('b', {}, tit), h('small', {}, txt)), h('span', { class: 'cfg-seta', 'aria-hidden': 'true' }, '›'));
    const grupo = (tit, ...itens) => h('section', { class: 'cfg-grupo' }, h('h2', {}, tit), h('div', { class: 'cfg-lista' }, itens.filter(Boolean)));
    const whats = () => { const b = document.getElementById('btn-whats'); if (b) b.click(); };
    mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Configurações'), h('p', {}, 'Tudo o que se ajusta no painel, separado por assunto.'))),
      h('div', { class: 'cfg-grade' },
        grupo('👤 Minha conta',
          item('🔑', 'Trocar minha senha', 'Senha de entrada no painel', '#/senha'),
          item('🔔', 'Meus avisos', 'Escolher o que aparece no canto da tela', () => dialogoMeusAvisos()),
          celular ? null : item('💬', 'WhatsApp neste computador', 'Abrir no aplicativo ou no WhatsApp Web', whats),
          item('🌐', 'Ver o site do escritório', 'araujoadvocaciasc.com.br', '/')),
        admin ? grupo('👥 Equipe',
          item('🧑‍🤝‍🧑', 'Pessoas e acessos', 'Quem entra no painel, perfis, senhas e bloqueios', '#/usuarios'),
          item('🗂', 'Quem faz o quê', 'Distribuição automática de prazos, petições e secretaria', '#/distribuicao'),
          item('🤝', 'Mensagem da tentativa de acordo', 'Texto mandado à outra parte depois do protocolo (muda só o nome e o número)', () => dialogoMsgAcordo()),
          item('📈', 'O que cada um fez', 'Produtividade da equipe na semana e no mês', '#/relatorios?ver=equipe')) : null,
        admin && p.financeiro ? grupo('💳 Cobrança',
          item('⚡', 'Boleto e Pix automático', 'Cobrança que dá baixa sozinha quando o cliente paga', '#/financeiro?ver=asaas'),
          item('💰', 'PIX recebidos', 'O que o robô leu do banco e o que falta conferir', '#/financeiro?ver=pix'),
          item('🧾', 'Recibos', 'Recibos gerados das parcelas pagas', '#/financeiro?ver=recibos')) : null,
        admin ? grupo('🤖 Robôs e sistema',
          item('🚦', 'Situação dos robôs', 'Gmail, DJEN, andamentos, agenda e IA', '#/prazos'),
          item('⚖', 'Intimações eletrônicas', 'PJe (TRT) e eproc (TJSC e Justiça Federal): login, senha e 2FA no cofre; o robô lista sem dar ciência', () => dialogoPje()),
          item('🔐', 'Certificado digital', 'Certificado A1 da advogada, guardado no cofre do banco de dados', () => dialogoCertificado()),
          item('🗄', 'Banco de dados e atualização', 'Supabase, velocidade e atualização automática', '#/usuarios?ver=banco'),
          item('🤖', 'Chatbot do WhatsApp', 'Atendimento automático e conversas', '#/conversas'),
          item('📣', 'Marketing', 'Investimento, origem dos clientes e Google Ads', '#/marketing')) : null,
        p.future ? grupo('🏢 Edifício Future', item('🏢', 'Painel do prédio', 'Apartamentos, cobranças, contratos e configurações', '#/future')) : null));
  }

  /* 8.62: texto da tentativa de acordo (Config ACORDO_MSG) — marcas [CLIENTE] [NÚMERO] [EMPRESA] [VARA] */
  async function dialogoMsgAcordo() {
    const r = await api('processos.acordoMsg', {});
    const ta = h('textarea', { id: 'msg-acordo', rows: 7 }); ta.value = r.texto || '';
    const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, 'Mensagem da tentativa de acordo'),
      h('p', { class: 'peq' }, 'Vai para a outra parte depois do protocolo (quadro Processos › Petição inicial › Tentativa de acordo). O painel troca sozinho: [CLIENTE], [NÚMERO], [EMPRESA] e [VARA].'),
      ta, h('div', { class: 'acoes' },
        botao('Salvar', async () => { try { await api('processos.acordoMsg', { texto: ta.value }); avisar('Mensagem salva.'); caixa.close(); } catch (e) { avisar(e.message, true); } }),
        botao('Voltar ao texto padrão', () => { ta.value = r.padrao || ''; }, 'sec'), botao('Fechar', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  /* ---------- 8.36 Quem faz o quê (distribuição automática por área e tipo de trabalho) ---------- */
  const AREAS_DIST = [['trabalhista', 'Trabalhista'], ['civel', 'Cível e consumidor'], ['familia', 'Família'], ['previdenciario', 'Previdenciário (INSS)'], ['criminal', 'Criminal'], ['outros', 'Outras áreas']];
  async function telaDistribuicao() {
    if (!sessao.usuario.pode.usuarios) { mostrar(h('div', { class: 'nota alerta' }, '"Quem faz o quê" é só da administração.')); return; }
    carregando();
    const [r, equipe] = await Promise.all([api('distribuicao.config', {}), api('equipe.listar', {})]);
    const cargas = r.cargas || {};
    const dist = JSON.parse(JSON.stringify(r.dist || {})); dist.prazo = dist.prazo || {}; dist.inicial = dist.inicial || {}; dist.secretaria = dist.secretaria || [];
    const vazio = !Object.keys(dist.prazo).length && !Object.keys(dist.inicial).length && !dist.secretaria.length;
    // sugestão (o que a usuária descreveu em 16/11/2026) — só quando ainda não há nada salvo; precisa conferir e salvar
    if (vazio) {
      const por = re => equipe.filter(x => re.test(semAcentoG(x.nome + ' ' + x.usuario)) && x.perfil !== 'administrador').map(x => x.usuario);
      const sec = equipe.filter(x => ['secretario', 'rh'].includes(x.perfil)).map(x => x.usuario);
      const lara = por(/\blara\b/), davi = por(/\bdavi\b/), jen = por(/\bjen+if+er\b/), gusAdv = por(/\bgustavo\b/).filter(u => !sec.includes(u));
      const pz = { trabalhista: lara, civel: davi.concat(jen), familia: jen, previdenciario: gusAdv }, ini = { trabalhista: lara, civel: davi, familia: jen, previdenciario: gusAdv };
      Object.entries(pz).forEach(([a, l]) => { if (l.length) dist.prazo[a] = l; });
      Object.entries(ini).forEach(([a, l]) => { if (l.length) dist.inicial[a] = l; });
      if (sec.length) dist.secretaria = sec;
    }
    const sugeriu = vazio && (Object.keys(dist.prazo).length || Object.keys(dist.inicial).length || dist.secretaria.length);
    const chips = (lista, onChange) => h('div', { class: 'qf-chips' }, equipe.map(x => {
      const on = lista.includes(x.usuario);
      const b2 = h('button', { type: 'button', class: 'qf-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), title: (cargas[x.usuario] || 0) + ' coisa(s) aberta(s) com ' + x.nome },
        h('span', { class: 'quem-ini mini' }, iniciais(x.nome)), primeiroNome(x.nome), h('small', {}, String(cargas[x.usuario] || 0)));
      b2.onclick = () => { const i = lista.indexOf(x.usuario); if (i >= 0) lista.splice(i, 1); else lista.push(x.usuario); b2.classList.toggle('on'); b2.setAttribute('aria-pressed', String(lista.includes(x.usuario))); onChange && onChange(); };
      return b2;
    }));
    const tabelaTipo = (tipo, titulo, txt) => h('section', { class: 'caixa qf-caixa' }, h('h2', {}, titulo), h('p', { class: 'peq' }, txt),
      h('div', { class: 'qf-linhas' }, AREAS_DIST.map(([a, nome]) => { dist[tipo][a] = dist[tipo][a] || []; return h('div', { class: 'qf-linha' }, h('b', {}, nome), chips(dist[tipo][a])); })));
    const redis = h('input', { type: 'checkbox', checked: true });
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Quem faz o quê'), h('p', {}, 'Cada trabalho novo vai sozinho para a pessoa certa. Com duas ou mais pessoas na mesma área, vai para quem está com menos coisa aberta (o número ao lado do nome).'))),
      sugeriu ? h('div', { class: 'nota' }, '✨ Já deixei marcado como você descreveu (Lara no trabalhista, Davi e Jennifer no cível, Jennifer na família, Gustavo no previdenciário e a secretaria no resto). Confira e aperte "Salvar".') : null,
      tabelaTipo('prazo', '⏱ Prazos e intimações', 'Quem recebe os prazos novos que o robô lê dos tribunais, conforme a área do processo.'),
      tabelaTipo('inicial', '⚖ Petições iniciais', 'Quem faz a petição inicial quando o cliente assina a procuração e o contrato.'),
      h('section', { class: 'caixa qf-caixa' }, h('h2', {}, '🗂 Secretaria'), h('p', { class: 'peq' }, 'Cobranças, WhatsApp, cadastros, procurações e contratos para assinar, aniversários, avisos de audiência ao cliente e pedidos de avaliação.'),
        chips(dist.secretaria)),
      h('p', { class: 'peq' }, 'Luís e Júlian (administração) veem tudo e dão o OK. Quem não estiver marcado em lugar nenhum só recebe o que alguém passar para ele.'),
      h('div', { class: 'acoes' }, h('label', { class: 'marcar' }, redis, ' Distribuir agora os prazos abertos que estão sem responsável'),
        botao('Salvar', async ev => {
          ev.target.disabled = true;
          try { const x = await api('distribuicao.config', { salvar: true, dist, redistribuir: redis.checked }); avisar('Salvo. ' + (x.distribuidos ? x.distribuidos + ' prazo(s) distribuído(s) agora.' : 'Os próximos trabalhos já seguem esta divisão.')); rota(); }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        })));
  }

  /** 8.35.9 (pedido da usuária: "deixar o aguardando o OK no administrador"): sempre à vista para a administração — no Início (lista aberta,
      até 8 itens) e em Intimações; vazio mostra "✓ a equipe está em dia". opc = { inicio: true } */
  function blocoAguardandoOk(opc) {
    opc = opc || {};
    const caixa = h('section', { class: 'caixa aguarda-ok' + (opc.inicio ? ' aguarda-ini' : ''), id: 'aguardando-ok' });
    if (!sessao.usuario.pode.usuarios) return null;
    (async () => {
      let itens;
      try { itens = await api('trabalho.aguardando'); } catch (e) { caixa.remove(); return; }
      if (!itens.length) {
        caixa.classList.add('aguarda-vazio');
        caixa.replaceChildren(h('div', { class: 'aguarda-cab aguarda-compacta' }, h('div', {}, h('strong', {}, '✓ Aguardando o seu OK: nada'), h('span', { class: 'peq' }, ' · a equipe está em dia'))));
        return;
      }
      const ICO = { prazo: '⏱', intimacao: '📨', inicial: '⚖' }, NOME = { prazo: 'Prazo', intimacao: 'Intimação', inicial: 'Petição inicial' };
      // 8.11 (pedido da usuária): uma linha só, com um botão pequeno de OK; a lista inteira só abre no "ver a lista"
      let aberta = false; // 8.52.1 (pedido da usuária): a lista abre SEMPRE escondida (Início e Intimações); só mostra ao apertar "ver a lista"
      const lista = h('ul', { class: 'aguarda-lista', hidden: !aberta });
      const verBt = h('button', { type: 'button', class: 'btn mini sec', 'aria-expanded': String(aberta), onclick: () => {
        aberta = !aberta; lista.hidden = !aberta; verBt.textContent = aberta ? 'esconder a lista' : 'ver a lista'; verBt.setAttribute('aria-expanded', String(aberta));
      } }, aberta ? 'esconder a lista' : 'ver a lista');
      const PLURAL = { prazo: ['prazo', 'prazos'], intimacao: ['intimação', 'intimações'], inicial: ['petição inicial', 'petições iniciais'] };
      const porTipo = ['prazo', 'intimacao', 'inicial'].map(t => [t, itens.filter(x => x.tipo === t).length]).filter(x => x[1]).map(([t, n]) => `${n} ${PLURAL[t][n === 1 ? 0 : 1]}`).join(' · ');
      caixa.replaceChildren(
        h('div', { class: 'aguarda-cab aguarda-compacta' }, h('div', {}, h('strong', {}, `Aguardando o seu OK: ${itens.length}`), h('span', { class: 'peq' }, ' · ' + porTipo)),
          h('div', { class: 'barra' },
            botao('✓ OK', async ev => {
              if (!confirm(`Dar OK nos ${itens.length} itens que a equipe conferiu?`)) return;
              ev.target.disabled = true; const r = await api('trabalho.ok', { itens: itens.map(x => ({ tipo: x.tipo, id: x.id })) }); avisar(`${r.feitos} OK dado(s).`); rota();
            }, 'mini ok-bt'),
            verBt)),
        lista);
      const mostrar8 = opc.inicio ? itens.slice(0, 8) : itens;
      if (opc.inicio && itens.length > 8) caixa.append(h('p', { class: 'peq aguarda-mais' }, h('a', { href: '#/prazos' }, `ver todos os ${itens.length} em Intimações →`)));
      lista.append(...mostrar8.map(x => h('li', { class: 'aguarda-item t-' + x.tipo },
          h('span', { class: 'aguarda-ico', 'aria-hidden': 'true' }, ICO[x.tipo]),
          h('div', { class: 'aguarda-txt' },
            h('div', {}, h('span', { class: 'tag mini-tag' }, NOME[x.tipo]), ' ', h('a', { href: x.link }, h('strong', {}, String(x.titulo || '').slice(0, 90)))),
            h('div', { class: 'peq' }, [x.cliente, x.numero].filter(Boolean).join(' · ') || '—'),
            h('div', { class: 'peq aguarda-quem' }, h('span', { class: 'quem-ini mini' }, iniciais(x.por)), ' feito por ', h('strong', {}, x.por || '—'),
              x.em ? ' · ' + new Date(x.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '',
              x.tipo === 'prazo' && x.fatal ? h('span', { class: 'tag mini-tag ' + (x.no_prazo ? 'ok' : 'urgente') }, x.no_prazo ? 'no prazo' : 'depois do fatal') : null)),
          h('div', { class: 'aguarda-bts' }, botoesOk(x.tipo, x.id)))));
    })();
    caixa.append(h('p', { class: 'peq' }, 'Carregando o que espera o seu OK…'));
    return caixa;
  }

  /** Guarda no relatório que o cliente foi avisado pelo WhatsApp (não atrapalha se falhar). */
  /** 8.19 (pedido da usuária): só estes atos pedem avisar o cliente; o resto (síntese, manifestar, ciência…) não tem WhatsApp. */
  const AVISAR_CLIENTE = [['perícia', /per[ií]cia|laudo|perito/i], ['contestação', /contesta[çc][ãa]o|r[ée]plica/i], ['audiência', /audi[êe]ncia|designo .{0,40}(dia|data)/i],
    ['sentença', /senten[çc]a|ac[óo]rd[ãa]o|julg(o|ou) (im)?procedente|julgamento/i], ['acordo', /acordo|homolog/i]];
  function avisoCliente(...textos) {
    const t = textos.filter(Boolean).join(' ');
    if (!t) return '';
    const x = AVISAR_CLIENTE.find(([, re]) => re.test(t));
    return x ? x[0] : '';
  }
  /** "✨ Avisar o cliente": a IA escreve o que aconteceu (curto, simples) e a pessoa confere antes de mandar. */
  async function dialogoAvisoCliente(prazoId, ctx) {
    let tel = telefoneWhats(ctx.telefone || '');
    if (tel && tel.length <= 11) tel = '55' + tel;
    const ta = h('textarea', { rows: 7, class: 'aviso-texto' }, 'A IA está escrevendo…');
    const ir = h('a', { class: 'btn wa', target: '_blank', rel: 'noopener noreferrer', hidden: !tel, onclick: () => registrarWhats(ctx, 'aviso ao cliente: ' + (ctx.tipo || 'andamento')) }, 'Mandar no WhatsApp');
    const atualizar = () => { if (tel) ir.href = 'https://wa.me/' + tel + '?text=' + encodeURIComponent(ta.value); };
    ta.addEventListener('input', atualizar);
    const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, '✨ Avisar o cliente' + (ctx.tipo ? ' — ' + ctx.tipo : '')),
      h('p', { class: 'peq' }, `${ctx.cliente || 'Cliente'} · ${ctx.numero || ''}. Texto feito pela IA a partir do ato: confira e ajuste antes de mandar. Ela não informa prazos internos nem promete resultado.`),
      ta, tel ? null : h('p', { class: 'nota alerta' }, 'O cliente está sem telefone no cadastro: copie o texto.'),
      h('div', { class: 'acoes' }, ir, botao('Copiar o texto', () => copiar(ta.value, 'Texto copiado.'), 'sec'), botao('Fechar', () => { caixa.close(); caixa.remove(); }, 'sec')));
    document.body.append(caixa); caixa.showModal();
    try { const r = await api('ia.textoCliente', { id: prazoId }); ta.value = r.texto; }
    catch (e) { ta.value = `Olá! Passando para avisar que houve uma novidade no seu processo nº ${ctx.numero}. A Dra. Júlian já está cuidando de tudo. Qualquer dúvida, é só nos chamar.`; avisar(e.message, true); }
    atualizar();
  }
  /** 📌 A data final que aparece no PJe/eproc vira a do painel (o robô não recalcula mais). */
  function dialogoDataSistema(z) {
    return new Promise(ok => {
      const data = h('input', { type: 'date', value: z.fatal || '', required: true, 'aria-label': 'Data final' });
      const sis = h('select', { 'aria-label': 'Sistema' }, ['PJe', 'eproc'].map(x => h('option', { value: x, selected: (/eproc/i.test(z.sistema || z.observacoes || '') ? 'eproc' : 'PJe') === x }, x)));
      const desc = h('input', { type: 'text', maxlength: 200, value: String(z.descricao || '').replace(/^PROVISÓRIO:?\s*/i, ''), placeholder: 'O que fazer (ex.: Réplica)' });
      const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, '📌 Data final igual à do sistema'),
        h('p', { class: 'peq' }, `${z.numero}. Abra o processo no PJe ou no eproc, veja a data final do prazo (expedientes / intimações) e digite aqui: o painel fica igual ao sistema e o robô não muda mais.`),
        h('label', { class: 'campo' }, h('span', {}, 'Sistema'), sis), h('label', { class: 'campo' }, h('span', {}, 'Data final no sistema'), data), h('label', { class: 'campo' }, h('span', {}, 'O que fazer'), desc),
        h('div', { class: 'acoes' }, botao('Salvar a data', async () => {
          if (!data.value) { avisar('Informe a data final.', true); return; }
          try { const r = await api('prazos.vincular', { id: z.id, fatal: data.value, sistema: sis.value, descricao: desc.value });
            avisar(r.antes && r.antes !== r.fatal ? `Prazo igual ao ${sis.value}: ${dataBR(r.fatal)} (o painel tinha ${dataBR(r.antes)}).` : `Prazo confirmado igual ao ${sis.value}: ${dataBR(r.fatal)}.`);
            caixa.close(); caixa.remove(); ok(true); } catch (e) { avisar(e.message, true); }
        }), botao('Cancelar', () => { caixa.close(); caixa.remove(); ok(false); }, 'sec')));
      document.body.append(caixa); caixa.showModal();
    });
  }
  function registrarWhats(z, motivo, chave) { api('registro.whatsapp', { numero: z.numero || '', cliente: z.cliente || '', motivo, chave: chave || '', processo_id: z.processo_id || '' }).catch(() => {}); }
  // 8.20 (pedido da usuária): botão de aviso no WhatsApp que, ao clicar, vira "✓ Já avisado" na hora e fica assim (pode clicar de novo)
  function quandoAvisado(em, por) { if (!em) return ''; const d = new Date(em); return 'Avisado' + (por ? ' por ' + por : '') + (isNaN(d) ? '' : ' em ' + d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })) + ' · clique para mandar de novo'; }
  function botaoAvisar(link, texto, feito, aoClicar, cls, textoFeito) {
    const marcar = el => { el.textContent = textoFeito || '✓ Já avisado'; el.classList.add('feito'); };
    const a = h('a', { class: 'btn mini wa' + (cls ? ' ' + cls : ''), href: link, target: '_blank', rel: 'noopener noreferrer', title: feito ? quandoAvisado(feito.em, feito.por) : '',
      onclick: ev => { ev.stopPropagation(); marcar(a); a.title = quandoAvisado(new Date().toISOString(), sessao && sessao.usuario ? sessao.usuario.nome : ''); try { aoClicar && aoClicar(); } catch (e) { } } }, texto);
    if (feito && feito.em) marcar(a);
    return a;
  }
  function whatsPrazo(z) {
    let tel = telefoneWhats(z.telefone || '');
    if (!tel || !z.cliente) return null;
    if (tel.length <= 11) tel = '55' + tel;
    const nome = nomeProprioJS(String(z.cliente).split(' ')[0]);
    const ato = /PROVIS|a definir|conferir/i.test(z.descricao || '') ? '' : ` (${String(z.descricao || '').split(/[—:(]/)[0].trim().toLowerCase()})`;
    const msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Passando para informar que hoje recebemos uma intimação no seu processo nº ${z.numero}${ato}. Nossa equipe já está cuidando do prazo e tomará as providências necessárias. Se precisarmos de algum documento ou informação, entraremos em contato.\n\nVocê pode acompanhar seu processo pelo site: https://araujoadvocaciasc.com.br/acompanhe/`;
    return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg);
  }
  /** Meta interna: 2 dias úteis antes do fatal (sábado e domingo não contam). */
  function metaInterna(fatal) {
    if (!fatal) return '';
    let d = fatal, n = 0;
    while (n < 2) { d = isoSoma(d, -1); const w = diaSem(d); if (w !== 0 && w !== 6) n++; }
    return d;
  }

  function botoesPrazo(z) {
    const pode = sessao.usuario.pode;
    const tipoAviso = z.avisar_cliente || avisoCliente(z.descricao, z.observacoes, z.resumo_ia);
    const parar = fn => ev => { ev.stopPropagation(); const b = ev.currentTarget; b.disabled = true; fn().catch(e => { b.disabled = false; avisar(e.message, true); }); };
    const aberto = SITUACOES_ABERTAS.includes(z.situacao);
    // 8.36 (pedido da usuária: "muita informação"): à vista só o principal (avisar, conferido, confirmar); o resto no ⋯
    const extras = [
      aberto && z.situacao !== 'conferido' && !/^ato:/.test(z.observacoes || '') ? h('button', { type: 'button', class: 'btn mini sec', title: 'Digite a data final que aparece no PJe/eproc: o painel fica igual', onclick: parar(async () => { if (await dialogoDataSistema(z)) rota(); else throw new Error('Cancelado.'); }) }, '📌 Data do PJe/eproc') : null,
      aberto ? botoesEuFaco('prazo', z.id, z.responsavel) : null,
      aberto && /PROVIS|Vista ao|indicado|sem prazo fixado|audiência|Perícia marcada|conferir/i.test(z.descricao || '') && !/^ato:/.test(z.observacoes || '')
        ? h('button', { type: 'button', class: 'btn mini sec', title: 'Abriu o processo e o ato não pede nada do escritório (ex.: vista ao MP, só ciência)',
            onclick: parar(async () => { if (!confirm('Confirma que este aviso NÃO tem prazo para o escritório? O prazo sai da lista (fica registrado quem conferiu).')) throw new Error('Cancelado.');
              await acaoPrazo('prazos.situacao', { id: z.id, situacao: 'semprazo' }, 'Marcado: sem prazo para o escritório.'); }) }, 'Não há prazo') : null].filter(Boolean);
    return h('div', { class: 'mini-acoes' },
      SITUACOES_ABERTAS.includes(z.situacao) && tipoAviso ? h('button', { type: 'button', class: 'btn mini wa', title: 'A IA escreve o que aconteceu para mandar ao cliente', onclick: ev => { ev.stopPropagation(); dialogoAvisoCliente(z.id, { ...z, tipo: tipoAviso }); } }, '✨ Avisar') : null,
      aberto ? botaoConferido('prazo', z.id, 'Quem fez este prazo?') : null,
      pode.conferePrazos && z.situacao === 'calculado'
        ? (filaDe(z) === 'conferir'
          ? h('button', { type: 'button', class: 'btn mini conferir', title: 'Abriu o processo no tribunal? Confirme dizendo onde conferiu', onclick: parar(async () => { await confirmarPrazoComFonte(z); avisar('Prazo confirmado.'); rota(); }) }, 'Conferi no tribunal')
          : h('button', { type: 'button', class: 'btn mini sec', title: 'Confirmar a data fatal calculada pelo robô', onclick: parar(() => acaoPrazo('prazos.conferir', { id: z.id }, 'Data do prazo confirmada.')) }, 'Confirmar data')) : null,
      extras.length ? h('details', { class: 'cb-mais', onclick: ev => ev.stopPropagation() }, h('summary', { title: 'Mais ações' }, '⋯'), h('div', { class: 'cb-mais-menu' }, h('div', { class: 'mini-acoes' }, ...extras))) : null,
      z.situacao === 'cumprido' && !z.ok_em
        ? (pode.usuarios ? botoesOk('prazo', z.id) : h('span', { class: 'tag mini-tag atencao' }, 'feito por ' + (z.cumprido_por || '—') + ' · aguarda OK'))
        : null,
      z.situacao === 'cumprido' && z.ok_em ? h('span', { class: 'tag mini-tag ok' }, '✓ OK de ' + z.ok_por) : null,
      z.situacao === 'cancelado' && pode.usuarios
        ? h('button', { type: 'button', class: 'btn mini sec', onclick: parar(() => acaoPrazo('prazos.situacao', { id: z.id, situacao: 'reabrir' }, 'Prazo reaberto.')) }, 'Reabrir') : null);
  }
  const SITUACOES_ABERTAS = ['a definir', 'calculado', 'conferido'];
  /** 8.10: fila do prazo (igual ao servidor): conferir no tribunal / calculado pelo robô / confirmado. */
  const filaDe = z => z.fila !== undefined && z.fila !== null && z.fila !== '' ? z.fila
    : !SITUACOES_ABERTAS.includes(z.situacao) ? '' : z.situacao === 'conferido' ? 'confirmado'
    : (z.situacao === 'a definir' || /PROVISÓRIO/i.test(z.descricao || '') || /⚠ ATENÇÃO/.test(z.resumo_ia || '')) ? 'conferir' : 'calculado';
  const divergente = z => filaDe(z) === 'conferir' && /⚠ ATENÇÃO/.test(z.resumo_ia || '');
  const FONTES_CONF = ['Conferi no sistema do tribunal (PJe / eproc)', 'Publicação no DJEN', 'E-mail / intimação do tribunal', 'Outra fonte'];
  async function confirmarPrazoComFonte(z) {
    return new Promise((ok, falhou) => {
      const sel = h('select', {}, FONTES_CONF.map(f => h('option', { value: f }, f)));
      const obs = h('input', { type: 'text', maxlength: 100, placeholder: 'Detalhe (opcional): ex. "despacho de 03/11, 5 dias"' });
      const caixa = h('dialog', { class: 'dialogo' },
        h('h2', {}, 'Confirmar o prazo'),
        h('p', {}, `${z.descricao || 'Prazo'} · ${z.numero}`), h('p', { class: 'peq' }, `Data fatal: ${z.fatal ? dataBR(z.fatal) : '—'} (${textoDias(z)}). Se o ato pede outro prazo, feche e corrija os dias antes.`),
        divergente(z) ? h('p', { class: 'nota alerta' }, z.resumo_ia) : null,
        h('label', { class: 'campo' }, h('span', {}, 'Onde você conferiu?'), sel), h('label', { class: 'campo' }, h('span', {}, 'Detalhe'), obs),
        h('div', { class: 'acoes' },
          botao('✓ Confirmar a data', async () => { try { await api('prazos.conferir', { id: z.id, fonte: sel.value + (obs.value.trim() ? ' — ' + obs.value.trim() : '') }); caixa.close(); caixa.remove(); ok(); } catch (e) { avisar(e.message, true); } }),
          botao('Cancelar', () => { caixa.close(); caixa.remove(); falhou(new Error('Cancelado.')); }, 'sec')));
      document.body.append(caixa); caixa.showModal();
    });
  }
  const VERSAO_PAINEL = '8.83.0';

  /** Faixa de urgência do prazo (para a cor da linha). */
  function faixaPrazo(z) {
    if (!SITUACOES_ABERTAS.includes(z.situacao)) return 'encerrado';
    if (z.situacao === 'a definir' || !z.fatal) return 'definir';
    const d = diasAte(z.fatal);
    return d < 0 ? 'vencido' : d <= 2 ? 'urgente' : d <= 5 ? 'atencao' : 'tranquilo';
  }

  /** 8.37.2 (pedido da usuária: "melhore como apresenta a intimação"): em cima, O ATO (o que a IA leu, ou a descrição);
   *  "PROVISÓRIO 5 dias" vira uma etiqueta; embaixo, a conta (dias, ciência) e quem cuida. */
  function oQueFazer(z) {
    const desc = String(z.descricao || '');
    const prov = /PROVIS[ÓO]RIO/i.test(desc);
    const ia = String(z.resumo_ia || '').replace(/^⚠\s*ATEN[ÇC][ÃA]O:?\s*/i, '').replace(/\s+/g, ' ').trim();
    // provisório: o ato de verdade costuma estar no resumo da IA; senão, o pedaço útil da descrição
    const limpo = desc.replace(/^ATO NÃO IDENTIFICADO \(PROVIS[ÓO]RIO\):?\s*/i, '').replace(/^PROVIS[ÓO]RIO:?\s*\d+\s*dias[^—–-]*[—–-]\s*/i, '').replace(/^Intima[çc][ãa]o de /i, '').trim();
    const titulo = prov && ia ? ia : (prov && /aviso não informa o ato/i.test(limpo) ? 'Ato não informado no aviso — abrir no tribunal' : limpo || desc || 'Prazo');
    return { titulo, prov, ia: prov && ia ? '' : ia, desc };
  }
  function celulaOQueFazer(z) {
    const o = oQueFazer(z), div = divergente(z);
    return h('div', { class: 'oqf' },
      h('div', { class: 'oqf-tit', title: o.desc + (z.resumo_ia ? '\n\nIA: ' + z.resumo_ia : '') }, o.titulo),
      h('div', { class: 'oqf-tags' },
        o.prov ? h('span', { class: 'tag conferir mini-tag', title: 'O aviso não traz o ato e o painel ainda não achou o texto (DJEN) nem a movimentação (DataJud). Data de segurança: abra no sistema do tribunal.' }, 'ato não identificado · ' + textoDias(z)) : h('span', { class: 'oqf-dias' }, textoDias(z)),
        div ? h('span', { class: 'tag urgente mini-tag', title: z.resumo_ia }, '⚠ IA leu outro prazo') : null,
        z.fatal_texto ? h('span', { class: 'tag mini-tag ' + (z.fatal_texto >= hojeISO() ? 'ok' : 'urgente'), title: `O texto do ato fala em ${z.dias_texto} dias: pela conta do painel com esse número, a data final seria ${dataBR(z.fatal_texto)}. Confira no tribunal; até lá vale a data mais curta.` },
          (z.fatal_texto >= hojeISO() ? '✓ pelo texto: ' : 'pelo texto: ') + dataBR(z.fatal_texto).slice(0, 5)) : null,
        // 8.53.3: o DJEN publicou este ato antes da ciência do eproc → pela publicação o prazo vence antes (na dúvida, a mais curta)
        z.fatal_djen ? h('span', { class: 'tag mini-tag ' + (z.fatal_djen >= hojeISO() ? 'atencao' : 'urgente'), title: `O DJEN publicou este ato em ${dataBR(z.djen_pub)}. Contando da publicação, o prazo vence em ${dataBR(z.fatal_djen)} — antes da data do eproc (${dataBR(z.fatal)}). Na dúvida, faça até a data mais curta.` },
          '⚠ pelo DJEN: ' + dataBR(z.fatal_djen).slice(0, 5)) : null,
        z.ciencia ? h('span', { class: 'oqf-meta' }, 'ciência ' + dataBR(z.ciencia).slice(0, 5)) : null,
        z.responsavel ? h('span', { class: 'oqf-quem', title: 'Quem cuida: ' + z.responsavel }, h('span', { class: 'quem-ini mini' }, iniciais(z.responsavel)), primeiroNome(z.responsavel)) : h('span', { class: 'oqf-meta sem' }, 'sem responsável')),
      o.ia ? h('div', { class: 'oqf-ia' + (/⚠/.test(z.resumo_ia || '') ? ' alerta' : ''), title: z.resumo_ia }, 'IA: ' + o.ia) : null);
  }
  function tabelaPrazos(lista, vazio, ordem) {
    const cabFatal = ordem
      ? h('button', { type: 'button', class: 'ordenar', title: ordem.dir === 'asc' ? 'Mais urgentes primeiro. Clique para inverter.' : 'Mais distantes primeiro. Clique para inverter.', onclick: () => ordem.mudar(ordem.dir === 'asc' ? 'desc' : 'asc') },
        'Fatal ', h('span', { class: 'seta' }, ordem.dir === 'asc' ? '▼' : '▲'))
      : 'Fatal';
    return compacta(tabela([cabFatal, 'Processo', 'Cliente', 'O que fazer', 'Situação', ''], lista, z => [
      h('td', { class: 'num col-fatal', 'data-r': 'Fatal' }, z.fatal ? h('strong', { class: 'data-fatal' }, dataBR(z.fatal)) : '—', h('div', {}, etiquetaContagem(z.fatal)),
        z.fatal && SITUACOES_ABERTAS.includes(z.situacao) && metaInterna(z.fatal) >= hojeISO() ? h('div', { class: 'peq meta-int', title: 'Meta do escritório: 2 dias úteis antes do fatal' }, 'fazer até ' + dataBR(metaInterna(z.fatal))) : null),
      h('td', { class: 'num', 'data-r': 'Processo' }, z.numero, h('div', {}, acessoTribunal(z.numero))),
      h('td', { 'data-r': 'Cliente' }, z.cliente || h('span', { class: 'tag atencao' }, 'a identificar')),
      h('td', { 'data-r': 'O que fazer' }, celulaOQueFazer(z)),
      h('td', { 'data-r': 'Situação' }, etiquetaPrazo(z)),
      h('td', {}, botoesPrazo(z))
    ], z => { location.hash = '#/prazo/' + z.id; }, vazio, z => filaDe(z) === 'conferir' ? 'linha-conferir' : 'linha-' + faixaPrazo(z)));
  }

  function linhaRobo(robo) {
    if (!robo || !robo.ultima) return 'O robô ainda não rodou. Ele lê o DJEN e os avisos do eproc e do PJe no Gmail de 6 em 6 horas.';
    return `Última leitura do robô: ${new Date(robo.ultima).toLocaleString('pt-BR')}. ${robo.resultado ? robo.resultado.replace(/^Robô em [^:]+: /, '') : ''}`;
  }

  const quando = iso => { const d = new Date(iso); return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };

  /** Cartão do robô: última e próxima leitura; se estiver atrasado, roda sozinho ao abrir a tela. */
  /** 8.25: semáforo do robô — uma linha (verde/âmbar/vermelho) com o que falta para rodar 100%; os detalhes abrem embaixo. */
  // 8.35.7 (pedido da usuária: "isso está muito feio… sem brechas"): central dos robôs — UMA linha de status e, aberta, cartões por robô
  // + "O que fazer" com um botão para cada pendência. Pendência do sistema (versão do Google, API) só aparece para a administração.
  function semaforoRobo(robo) {
    robo = robo || {};
    const admin = !!sessao.usuario.pode.usuarios;
    const agora = Date.now();
    const ms = iso => { const t = Date.parse(String(iso || '').split(' ')[0]); return isNaN(t) ? 0 : t; };
    const ha = iso => { const t = ms(iso); if (!t) return 'ainda não rodou'; const m = Math.round((agora - t) / 60000);
      return m < 1 ? 'agora há pouco' : m < 60 ? `há ${m} min` : m < 24 * 60 ? `há ${Math.round(m / 60)} h` : quando(new Date(t).toISOString()); };
    const lido = (pre, iso) => ms(iso) ? pre + ' ' + ha(iso) : 'ainda não rodou';
    const vServ = robo.versao || '';
    const velho = admin && (!vServ || vServ.localeCompare(VERSAO_PAINEL, undefined, { numeric: true }) < 0);
    const alertas = (robo.alertas || []).slice();
    const tira = re => { const k = alertas.findIndex(a => re.test(a)); return k >= 0 ? alertas.splice(k, 1)[0] : ''; };
    const aApi = tira(/API do Google Apps Script|atualiza[çc][ãa]o autom[áa]tica/i);
    const aIa = tira(/IA encontrou prazo diferente/i);
    const nIa = aIa ? ((aIa.match(/\d{7}-\d{2}\.\d{4}/g) || []).length || +(aIa.match(/em (\d+) processo/) || [])[1] || 0) : 0;
    const dj = robo.djen || {}, dj2 = robo.datajud || {}, ia = robo.ia || {};
    const gmailParado = !robo.ultima || robo.atrasado;
    const djenParado = !dj.ultima || agora - Date.parse(dj.ultima) > 26 * 3600e3;
    const iaPassageiro = /\b(503|429|500)\b|high demand|overloaded|try again later/i.test(ia.erro || '');

    // ---------- pendências: [nível, título curto (chip), explicação, ações] ----------
    const pend = [];
    const rodarRobo = async ev => { const b = ev.currentTarget; b.disabled = true; b.textContent = 'Lendo…';
      try { const r = await api('robo.rodar'); avisar(r.resumo.replace(/^Robô em [^:]+: /, '')); rota(); } catch (e) { avisar(e.message, true); b.disabled = false; b.textContent = 'Ler agora'; } };
    const lerDjen = async ev => { const b = ev.currentTarget; b.disabled = true; b.textContent = 'Lendo o DJEN…';
      const r = await lerDjenNavegador(true);
      if (r && r.ok) { avisar(`DJEN lido: ${r.total} comunicação(ões), ${r.novas} nova(s).`); rota(); }
      else { avisar('Não consegui ler o DJEN: ' + ((r && r.erro) || 'tente de novo'), true); b.disabled = false; b.textContent = 'Ler o DJEN agora'; } };
    const tentarAtualizar = async ev => { const b = ev.currentTarget; b.disabled = true; b.textContent = 'Tentando (até 2 min)…';
      try { const r = await api('sistema.atualizar', {}) || {}; avisar(r.atualizado ? `Pronto: versão ${r.atualizado} instalada. Aperte F5.` : r.erro ? 'Ainda não deu: ' + r.erro : `O Google já está na versão ${r.atual || 'mais nova'}. Aperte F5.`, !!r.erro); b.disabled = false; b.textContent = 'Já fiz: tentar de novo'; }
      catch (e) { avisar(e.message, true); b.disabled = false; b.textContent = 'Já fiz: tentar de novo'; } };
    if (gmailParado) pend.push(['vermelho', 'Gmail parado', 'O robô não leu os avisos dos tribunais nas últimas horas. Ele tenta sozinho; se continuar, aperte "Ler agora".',
      [h('button', { type: 'button', class: 'btn mini', onclick: rodarRobo }, 'Ler agora')]]);
    if (velho) {
      const passos = h('ol', { class: 'cr-passos' },
        h('li', {}, 'Abra o Apps Script do painel e confira se o Code.gs colado é o mais novo (', h('a', { href: 'https://raw.githubusercontent.com/advogadajulianaraujo/site-araujo-advocacia/main/painel-backend/Code.gs', target: '_blank', rel: 'noopener noreferrer' }, 'abrir o Code.gs'), ') e aperte 💾 Salvar.'),
        h('li', {}, 'Lá em cima, à direita: ', h('b', {}, 'Implantar › Gerenciar implantações'), '.'),
        h('li', {}, 'Clique no lápis ✎, em ', h('b', {}, 'Versão'), ' escolha ', h('b', {}, '"Nova versão"'), ' e aperte ', h('b', {}, 'Implantar'), '. Colar e salvar NÃO basta: sem a nova versão o painel continua usando a antiga.'),
        h('li', {}, 'Para isso acontecer sozinho daqui em diante: ligue a ', h('a', { href: 'https://script.google.com/home/usersettings', target: '_blank', rel: 'noopener noreferrer' }, '"API do Google Apps Script"'), ' (uma vez só) e, no editor, rode a função ', h('b', {}, 'autorizar'), '.'));
      pend.push(['amarelo', 'Publicar a versão ' + VERSAO_PAINEL + ' no Google', `O Google ainda responde com a versão ${vServ || 'antiga'}. Enquanto isso Agenda, Audiências e Início ficam mais lentos.`,
        [h('details', { class: 'cr-como' }, h('summary', { class: 'btn mini sec' }, 'Passo a passo'), passos),
         h('button', { type: 'button', class: 'btn mini', onclick: tentarAtualizar }, 'Já fiz: tentar de novo')]]);
    } else if (aApi && admin) pend.push(['amarelo', 'Atualização automática desligada', 'Falta ligar a "API do Google Apps Script" (uma vez só). Sem ela, cada versão nova precisa ser publicada à mão.',
      [h('a', { class: 'btn mini sec', href: 'https://script.google.com/home/usersettings', target: '_blank', rel: 'noopener noreferrer' }, 'Abrir a configuração'),
       h('button', { type: 'button', class: 'btn mini', onclick: tentarAtualizar }, 'Já liguei: tentar de novo')]]);
    if (aIa) pend.push(['amarelo', `${nIa || 'Alguns'} prazo${nIa === 1 ? '' : 's'} para conferir`, 'A IA leu um número de dias ou uma data diferente da que o painel calculou. Abra no tribunal e confirme a data certa.',
      [h('a', { class: 'btn mini', href: '#/prazos?fila=conferir' }, `Ver ${nIa ? 'os ' + nIa : 'os prazos'}`)]]);
    if (djenParado) pend.push(['amarelo', 'DJEN sem leitura', 'O CNJ só deixa ler o DJEN pelo navegador: com o painel aberto ele lê de 2 em 2 horas.',
      [h('button', { type: 'button', class: 'btn mini', onclick: lerDjen }, 'Ler o DJEN agora')]]);
    if (dj2.erro && admin) pend.push(['amarelo', 'Andamentos com erro', dj2.erro, [h('button', { type: 'button', class: 'btn mini sec', onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = 'Consertando…'; try { await api('robo.consertar'); rota(); } catch (e) { avisar(e.message, true); b.disabled = false; b.textContent = 'Consertar agora'; } } }, 'Consertar agora'),
      // 8.82: o CNJ troca a chave pública de tempos em tempos; o robô do servidor renova sozinho, e aqui dá para colar a da página oficial
      /chave|401|403/i.test(dj2.erro) ? h('button', { type: 'button', class: 'btn mini', onclick: async ev => {
        const k = prompt('Cole a chave nova do DataJud (página oficial do CNJ: datajud-wiki.cnj.jus.br › API Pública › Acesso — o código depois de "APIKey"):'); if (!k) return;
        const b = ev.currentTarget; b.disabled = true;
        try { const r = await api('robo.datajudChave', { chave: k.trim(), origem: 'colada no painel', forcar: true }); if (!r.ok) throw new Error(r.erro || 'O DataJud recusou'); avisar('Chave do DataJud salva' + (r.testada ? ' e testada.' : '.')); rota(); }
        catch (e) { avisar(e.message, true); b.disabled = false; } } }, 'Colar a chave nova') : null]]);
    if (ia.erro && !iaPassageiro && admin) pend.push(['amarelo', 'IA com erro', ia.erro, []]);
    alertas.filter(a => admin || !/Code\.gs|Apps Script|Supabase|vers[ãa]o/i.test(a)).forEach(a => pend.push(['vermelho', a.length > 46 ? a.slice(0, 44) + '…' : a, a, []]));

    const nivel = pend.some(x => x[0] === 'vermelho') ? 'vermelho' : pend.length ? 'amarelo' : 'verde';
    const titulo = nivel === 'verde' ? 'Robôs em dia' : nivel === 'vermelho' ? 'Atenção nos robôs' : 'Robôs funcionando';

    // ---------- cartões por robô ----------
    const cartaoR = (nome, ok, linha1, linha2) => h('div', { class: 'cr-tile cr-' + ok }, h('span', { class: 'cr-dot' }),
      h('div', {}, h('b', {}, nome), h('span', {}, linha1), linha2 ? h('small', {}, linha2) : null));
    const tempo = robo.tempoRobo;
    const tiles = h('div', { class: 'cr-tiles' },
      cartaoR('Gmail dos tribunais', gmailParado ? 'vermelho' : 'verde', lido('Leu', robo.ultima), robo.proxima ? 'próxima: ' + quando(robo.proxima).split(' às ')[1] : 'de hora em hora'),
      cartaoR('DJEN', djenParado ? 'amarelo' : 'verde', lido('Leu', dj.ultima), 'de 2 em 2 h com o painel aberto'),
      cartaoR('Andamentos (CNJ)', dj2.erro ? 'amarelo' : 'verde', lido('Leu', dj2.ok || dj2.ultima), /pausa/.test(dj2.ultima || '') ? 'o CNJ pediu pausa: continua sozinho' : 'de 4 em 4 h'),
      cartaoR('Google Agenda', robo.agenda ? 'verde' : 'amarelo', lido('Sincronizou', robo.agenda), 'prazos fatais e audiências'),
      ia.ligada || ia.erro ? cartaoR('Resumo por IA', ia.erro && !iaPassageiro ? 'amarelo' : 'verde', ia.ultima ? lido('Rodou', ia.ultima) : 'ligado', iaPassageiro ? 'Google ocupado: tenta de novo' : 'só resume, nunca muda prazo') : null,
      tempo && admin ? cartaoR('Tempo de robô hoje', tempo.min >= 70 ? 'amarelo' : 'verde', `${tempo.min} de 90 min`, tempo.ontem != null ? `ontem: ${tempo.ontem} min` : '') : null,
      admin ? cartaoR('Programa do Google', velho ? 'amarelo' : 'verde', 'Versão ' + (vServ || '?'), velho ? 'painel: ' + VERSAO_PAINEL : 'igual ao painel') : null);

    const lista = pend.length ? h('div', { class: 'cr-pend' }, h('h4', {}, 'O que fazer'),
      pend.map(([nv, tit, txt, acoes]) => h('div', { class: 'cr-item cr-' + nv }, h('span', { class: 'cr-dot' }),
        h('div', { class: 'cr-item-txt' }, h('b', {}, tit), tit !== txt ? h('p', {}, txt) : null), h('div', { class: 'cr-item-bts' }, acoes)))) : null;

    const det = h('details', { class: 'semaforo cr s-' + nivel },
      h('summary', {}, h('span', { class: 'sem-ponto' }), h('b', { class: 'cr-tit' }, titulo),
        h('span', { class: 'cr-sub' }, gmailParado ? 'Gmail parado' : lido('última leitura', robo.ultima)),
        h('span', { class: 'cr-chips' }, pend.map(([nv, tit]) => h('span', { class: 'cr-chip cr-' + nv }, tit))),
        h('span', { class: 'sem-ver' }, pend.length ? 'ver o que fazer ▾' : 'detalhes ▾')),
      h('div', { class: 'cr-corpo' }, lista, tiles,
        h('div', { class: 'cr-rodape' }, h('button', { type: 'button', class: 'btn mini sec', onclick: rodarRobo }, 'Ler agora'),
          h('a', { class: 'link escuro', href: djenLinkPublico('54832', 'SC', isoSoma(hojeISO(), -7), hojeISO()), target: '_blank', rel: 'noopener noreferrer' }, 'ver no site do DJEN'))));
    if (gmailParado && !ler('robo_auto')) { guardar('robo_auto', Date.now()); setTimeout(() => { api('robo.rodar').then(() => rota()).catch(() => {}); }, 300); }
    return det;
  }
  function cartaoRobo(robo) {
    const atrasado = !robo || !robo.ultima || robo.atrasado;
    const status = h('div', { class: 'robo-txt' },
      h('strong', {}, atrasado ? 'Robô atrasado: atualizando agora…' : 'Robô ligado · lê o Gmail de hora em hora (todos os tribunais, inclusive o spam) e o DJEN de 2 em 2 horas'),
      h('div', { class: 'peq' }, robo && robo.ultima ? `Última leitura: ${quando(robo.ultima)}` + (robo.proxima ? ` · próxima: ${quando(robo.proxima)}` : '') : 'Ainda não houve leitura.'),
      robo && robo.resultado ? h('div', { class: 'peq' }, robo.resultado.replace(/^Robô em [^:]+: /, '')) : null);
    const rodar = async btn => {
      if (btn) { btn.disabled = true; btn.textContent = 'Lendo intimações…'; }
      const aqui = location.hash;
      try { const r = await api('robo.rodar'); avisar(r.resumo.replace(/^Robô em [^:]+: /, '')); if (location.hash === aqui) rota(); }
      catch (e) { avisar(e.message, true); if (btn) { btn.disabled = false; btn.textContent = 'Atualizar agora'; } }
    };
    const btn = botao('Atualizar agora', ev => rodar(ev.target), 'sec');
    const dj = (robo && robo.djen) || {};
    const hojeD = hojeISO();
    const linkDjen = djenLinkPublico('54832', 'SC', isoSoma(hojeD, -7), hojeD);
    const djVelho = !dj.ultima || Date.now() - Date.parse(dj.ultima) > 6 * 3600e3;
    const linhaDjen = h('div', { class: 'peq djen-linha' + (dj.erro && djVelho ? ' erro' : '') },
      h('strong', {}, 'DJEN: '),
      dj.ultima ? `última leitura boa: ${quando(dj.ultima)} · lido de 2 em 2 horas enquanto o painel estiver aberto em algum computador (o CNJ bloqueia os servidores do Google, então não dá para ler com o painel fechado)` : 'ainda não foi lido pelo navegador',
      dj.erro ? h('span', {}, djVelho ? ' · problema: ' + dj.erro : ' · a última tentativa falhou, mas o painel tenta de novo sozinho em 15 min') : null,
      ' · ', h('button', { type: 'button', class: 'link escuro', onclick: async ev => {
        ev.target.disabled = true; ev.target.textContent = 'lendo o DJEN…';
        const r = await lerDjenNavegador(true);
        if (r && r.ok) { avisar(`DJEN lido: ${r.total} comunicação(ões) no período, ${r.novas} nova(s).`); rota(); }
        else { avisar('Não consegui ler o DJEN: ' + ((r && r.erro) || 'tente de novo') + '. Use o link "ver no site do DJEN".', true); ev.target.disabled = false; ev.target.textContent = 'ler o DJEN agora'; }
      } }, 'ler o DJEN agora'),
      ' · ', h('a', { href: linkDjen, target: '_blank', rel: 'noopener noreferrer' }, 'ver no site do DJEN'));
    status.append(linhaDjen);
    (robo && robo.alertas || []).forEach(a => status.append(h('div', { class: 'robo-alerta' }, '⚠ ' + a)));
    const dj2 = (robo && robo.datajud) || {}, ia = (robo && robo.ia) || {};
    if (dj2.ultima || dj2.erro) {
      const iniDj = (dj2.ultima || '').split(' ')[0], prox = iniDj && !isNaN(Date.parse(iniDj)) ? new Date(Date.parse(iniDj) + 4 * 3600e3).toISOString() : '';
      status.append(h('div', { class: 'peq' + (dj2.erro ? ' erro' : '') }, h('strong', {}, 'Andamentos (DataJud/CNJ): '),
        dj2.ultima ? dj2.ultima.replace(/^(\S+)/, iso => quando(iso)) : '',
        dj2.ok ? ' · última leitura boa: ' + quando(dj2.ok) : '',
        prox ? ' · próxima tentativa: ' + quando(prox) : '',
        dj2.erro ? ' · problema: ' + dj2.erro : ''));
    }
    const tr = robo && robo.tempoRobo;
    if (tr && sessao.usuario.pode.usuarios) status.append(h('div', { class: 'peq' + (tr.min >= 70 ? ' erro' : '') }, h('strong', {}, 'Tempo de robô hoje: '),
      `${tr.min} de 90 min do Google`, tr.ontem != null ? ` · ontem: ${tr.ontem} min` : '', tr.min >= 70 ? ' · perto do limite: o Google para os robôs ao chegar em 90' : '',
      // 8.53.3: quanto cada robô gastou (para saber o que espaçar)
      tr.por && Object.keys(tr.por).length ? h('div', {}, 'Por robô: ' + Object.entries(tr.por).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${String(v).replace('.', ',')} min`).join(' · ')) : null));
    if (robo && robo.agenda) status.append(h('div', { class: 'peq' }, h('strong', {}, 'Google Agenda: '), robo.agenda.replace(/^(\S+)/, iso => quando(iso)), ' · prazos fatais na agenda "PRAZOS FATAIS" do celular'));
    const iaPassageiro = /\b(503|429|500)\b|high demand|overloaded|try again later/i.test(ia.erro || '');
    if (ia.ligada || ia.erro) status.append(h('div', { class: 'peq' + (ia.erro && !iaPassageiro ? ' erro' : '') }, h('strong', {}, 'Resumo por IA: '),
      ia.ultima ? ia.ultima.replace(/^(\S+)/, iso => quando(iso)) : 'ligado',
      ia.erro ? (iaPassageiro ? ' · o Google estava ocupado na última vez; o robô tenta de novo sozinho (e usa o outro modelo se precisar)' : ' · problema: ' + ia.erro) : ''));
    // o programa do Google ainda é o antigo? (os avisos de 429 e do modelo aposentado só somem com o Code.gs novo)
    const vServ = (robo && robo.versao) || '';
    const velho = !vServ || vServ.localeCompare(VERSAO_PAINEL, undefined, { numeric: true }) < 0;
    if (velho && robo && sessao.usuario.pode.usuarios) status.append(h('div', { class: 'robo-alerta' }, '⚠ O programa do Google está ', vServ ? 'na versão ' + vServ : 'desatualizado',
      ' e o painel é da ' + VERSAO_PAINEL + '. Cole o Code.gs novo no Apps Script e publique uma Nova versão: ',
      h('a', { href: 'https://raw.githubusercontent.com/advogadajulianaraujo/site-araujo-advocacia/main/painel-backend/Code.gs', target: '_blank', rel: 'noopener noreferrer' }, 'abrir o Code.gs')));
    if ((dj2.erro || (ia.erro && !iaPassageiro)) && !velho && sessao.usuario.pode.usuarios) status.append(h('div', {}, h('button', { type: 'button', class: 'btn mini', onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = 'Consertando (até 2 min)…';
      try { const r = await api('robo.consertar'); const ok = !(r.datajud && r.datajud.erro) && !(r.ia && r.ia.erro); avisar(ok ? 'Pronto: DataJud e IA funcionando.' : 'Ainda há problema: ' + [(r.datajud || {}).erro, (r.ia || {}).erro].filter(Boolean).join(' · '), !ok); rota(); }
      catch (e) { avisar(e.message, true); b.disabled = false; b.textContent = 'Consertar agora'; }
    } }, 'Consertar agora'), h('span', { class: 'peq' }, ' roda o DataJud e testa a IA na hora; o aviso some quando funcionar.')));
    const cartao = h('div', { class: 'robo-cartao ' + (atrasado ? 'parado' : 'ligado') }, h('span', { class: 'ponto', 'aria-hidden': 'true' }), status, btn);
    if (atrasado && !ler('robo_auto')) { guardar('robo_auto', Date.now()); const h0 = location.hash; setTimeout(() => { if (location.hash === h0 && !btn.disabled) rodar(btn); }, 300); }
    return cartao;
  }

  /* eproc (TJSC e Justiça Federal: cível, família, federal…) ou PJe (Justiça do Trabalho). Cada pessoa escolhe uma vez. */
  const SISTEMAS = [['todos', 'Todos'], ['civel', 'eproc · Cível'], ['federal', 'eproc · Federal'], ['pje', 'PJe · Trabalhista']];
  const NOME_SIS = { todos: 'Prazos', civel: 'Prazos · eproc Cível', federal: 'Prazos · eproc Federal', pje: 'Prazos · PJe' };
  function sistemaDoPrazo(z) {
    const s = String(z.sistema || '').toLowerCase(), t = String(z.tribunal || ''), n = String(z.numero || '');
    if (/pje/.test(s) && !/\.4\.\d{2}\.\d{4}$/.test(n)) return 'pje';
    if (/^(TRT|TST)/i.test(t) || /\.5\.\d{2}\.\d{4}$/.test(n)) return 'pje';
    if (/^(TRF|JF)/i.test(t) || /\.4\.\d{2}\.\d{4}$/.test(n)) return 'federal';
    return 'civel';
  }
  /* 8.44.3 (pedido da usuária: "mostre todos os sistemas que a doutora atua — Pernambuco, PJe, diversos lugares"): filtro também por
     TRIBUNAL. Os da lista abaixo aparecem sempre (mesmo sem prazo aberto); outros que chegarem entram sozinhos. */
  const TRIB_LUGAR = { TRT12: 'Santa Catarina', TRT6: 'Pernambuco', TRT23: 'Mato Grosso', TRT16: 'Maranhão', TRT9: 'Paraná', TRT4: 'Rio Grande do Sul',
    TRT2: 'São Paulo (capital)', TRT15: 'Campinas', TRT20: 'Sergipe', TRT3: 'Minas Gerais', TRT1: 'Rio de Janeiro', TST: 'Tribunal Superior do Trabalho',
    TJSC: 'Santa Catarina', TJRS: 'Rio Grande do Sul', TJPR: 'Paraná', TJSP: 'São Paulo', TJPE: 'Pernambuco', TJAL: 'Alagoas', TJRJ: 'Rio de Janeiro',
    TJRR: 'Roraima', TJMA: 'Maranhão', TRF4: 'Justiça Federal do Sul (SC, RS, PR)', TRF3: 'Justiça Federal (SP e MS)', STJ: 'Superior Tribunal de Justiça', STF: 'Supremo Tribunal Federal' };
  const TRIB_ATUA = ['TRT12', 'TJSC', 'TRF4', 'TRT6', 'TRT23', 'TRT16', 'TST', 'TJRS', 'TRT9', 'TRT4', 'TRT2', 'TJPR', 'TJSP', 'TJAL', 'TJRJ'];
  // 8.58.6: sem o tribunal gravado, o tribunal sai do nº CNJ (J.TR): .5.12 = TRT12, .5.00 = TST, .8.24 = TJSC, .4.04 = TRF4…
  const UF_TJ = ['', 'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DFT', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SE', 'SP', 'TO'];
  function tribunalPeloNumero(n) { const m = /\.(\d)\.(\d{2})\.\d{4}$/.exec(String(n || '').trim()); if (!m) return ''; const tr = +m[2];
    if (m[1] === '5') return tr ? 'TRT' + tr : 'TST'; if (m[1] === '4') return tr ? 'TRF' + tr : ''; if (m[1] === '8') return UF_TJ[tr] ? 'TJ' + UF_TJ[tr] : ''; return ''; }
  const tribunalDe = z => { const t = String(z.tribunal || '').toUpperCase().replace(/\s*\/.*$/, '').trim() || tribunalPeloNumero(z.numero); return t || '?'; };
  const sistemaDoTribunal = t => /^(TRT|TST)/.test(t) ? 'PJe' : /^(TJSC|TJRS|TRF4)$/.test(t) ? 'eproc' : /^(TJPE|TJRJ|TRF3|TJMA)$/.test(t) ? 'PJe' : /^(TJSP|TJAL)$/.test(t) ? 'e-SAJ' : '';
  const nomeTrib = t => [t, sistemaDoTribunal(t)].filter(Boolean).join(' · ') + (TRIB_LUGAR[t] ? ' — ' + TRIB_LUGAR[t] : '');
  function filtroSisOk(z, sis) { if (!sis || sis === 'todos') return true; if (/^t:/.test(sis)) return tribunalDe(z) === sis.slice(2); return sistemaDoPrazo(z) === sis; }
  const sisValido = v => !!(v && (NOME_SIS[v] || /^t:[A-Z0-9]{2,6}$/.test(v)));
  const nomeSis = v => /^t:/.test(v || '') ? 'Prazos · ' + v.slice(2) : NOME_SIS[v] || 'Prazos';
  function sistemaPreferido() { try { const v = localStorage.getItem('prazos_sistema') || 'todos'; return sisValido(v) ? v : 'todos'; } catch (e) { return 'todos'; } }
  /** Seletor: por sistema (grupos) e por tribunal (cada um com o nº em aberto). */
  function seletorSistema(sis, abertosTodos, onEscolher) {
    const cont = {}; abertosTodos.forEach(z => { const t = tribunalDe(z); cont[t] = (cont[t] || 0) + 1; });
    const tribs = [...new Set(TRIB_ATUA.concat(Object.keys(cont).filter(t => t !== '?')))].sort((a, b) => (cont[b] || 0) - (cont[a] || 0) || TRIB_ATUA.indexOf(a) - TRIB_ATUA.indexOf(b));
    const nSis = k => abertosTodos.filter(z => sistemaDoPrazo(z) === k).length;
    return h('select', { 'aria-label': 'Sistema ou tribunal', class: 'ix-sel-sis', onchange: e => onEscolher(e.target.value) },
      h('option', { value: 'todos', selected: sis === 'todos' }, `Todos os tribunais (${abertosTodos.length})`),
      h('optgroup', { label: 'Por sistema' },
        h('option', { value: 'pje', selected: sis === 'pje' }, `PJe · Justiça do Trabalho, todos os TRTs (${nSis('pje')})`),
        h('option', { value: 'civel', selected: sis === 'civel' }, `Justiça Estadual · eproc e outros (${nSis('civel')})`),
        h('option', { value: 'federal', selected: sis === 'federal' }, `Justiça Federal · eproc (${nSis('federal')})`)),
      h('optgroup', { label: 'Por tribunal' }, tribs.map(t => h('option', { value: 't:' + t, selected: sis === 't:' + t }, `${nomeTrib(t)} (${cont[t] || 0})`))));
  }

  /* ---------- 8.44 INTIMAÇÕES (pedido da usuária: "não gostei da Central de Prazos; prefiro só Intimações, mais organizado") ----------
     Uma tela só, em três partes: Hoje e próximos dias · Para analisar · Execução e aprovação. Poucos números (cada um abre a lista exata).
     Robôs, versões e ferramentas ficam em "Funcionamento do sistema" (?parte=sistema); na área de trabalho só aparece um aviso quando
     uma fonte de intimações está atrasada. Cada linha responde: o que aconteceu, o que fazer, até quando, quem cuida e o que falta. */
  const docPendente = z => z.situacao !== 'conferido' && (/PROVIS/i.test(z.descricao || '') || z.situacao === 'a definir');
  /** O tipo da data da linha: data interna (documento pendente) × prazo calculado × prazo confirmado × compromisso. */
  function dataDoPrazo(z) {
    if (/^ato:/.test(z.observacoes || '')) return { rot: 'Compromisso', cls: 'k-azul' };
    if (docPendente(z)) return { rot: 'Consultar o tribunal até', cls: 'k-ambar', interna: true };
    if (divergente(z)) return { rot: 'Divergência', cls: 'k-vermelho' };
    if (z.situacao === 'conferido') return { rot: /vinculado ao PJe/.test(z.origem || '') ? 'Igual ao PJe' : 'Prazo confirmado', cls: 'k-verde' };
    // 8.55 (pergunta da usuária: "no PJe está 23/11 e aqui não"): o texto não diz o prazo → o painel usa o MAIS CURTO (5 dias) como segurança;
    // o expediente do PJe pode ter prazo maior — a lista do PJe deixa igual
    if (ehSeguranca(z)) return { rot: 'Data de segurança', cls: 'k-ambar' };
    return { rot: 'Prazo calculado', cls: 'k-ambar' };
  }
  const ehSeguranca = z => z.situacao !== 'conferido' && /sem prazo fixado no texto|prazo m[ií]nimo|art\. 218, § 3º/i.test(z.descricao || '');
  function estadoDoPrazo(z) {
    if (z.situacao === 'cumprido') return z.ok_em ? ['ix-ok', 'Aprovado'] : ['ix-info', 'Feito · aguarda aprovação'];
    if (docPendente(z)) return ['ix-conf', 'Documento pendente'];
    if (divergente(z)) return ['ix-risco', 'Divergência'];
    if (z.situacao === 'conferido') return ['ix-ok', 'Confirmado'];
    return ['ix-conf', 'Calculado · confirmar'];
  }
  function pendenciasDoPrazo(z) {
    const p = [];
    if (docPendente(z)) p.push('abrir no tribunal e registrar o ato');
    else if (divergente(z)) p.push('escolher a leitura certa');
    else if (ehSeguranca(z)) p.push('o texto não diz o prazo: no PJe o expediente pode ter prazo maior — traga a lista do PJe ou confirme');
    else if (z.situacao === 'calculado') p.push('confirmar a data');
    if (!z.responsavel) p.push('definir quem cuida');
    if (!z.cliente) p.push('identificar o cliente');
    return p;
  }
  /** 8.48: o aviso do tribunal foi aberto/apagado no Gmail? (só informa; o prazo continua até alguém marcar Feito) */
  function seloGmail(g) {
    if (g === 'apagado') return h('span', { class: 'gm-selo gm-apagado', title: 'O e-mail do tribunal foi apagado no Gmail. Isso NÃO dá baixa no prazo.' }, '✉ apagado no Gmail');
    if (g === 'aberto') return h('span', { class: 'gm-selo gm-aberto', title: 'Alguém já abriu o e-mail do tribunal no Gmail.' }, '✉ aberto no Gmail');
    if (g === 'nao') return h('span', { class: 'gm-selo gm-nao', title: 'Ninguém abriu ainda o e-mail do tribunal no Gmail.' }, '✉ não aberto no Gmail');
    return null;
  }
  function linhaPrazoIx(z) {
    const d = dataDoPrazo(z), e = estadoDoPrazo(z), o = oQueFazer(z), pend = pendenciasDoPrazo(z);
    const venc = z.fatal && z.fatal < hojeISO() && SITUACOES_ABERTAS.includes(z.situacao);
    const fonte = (String(z.observacoes || '').match(/^(DJEN|eproc [A-Z]+|PJe [A-Z0-9]+|[A-Za-z ]{2,14}?):/) || [])[1] || (z.origem === 'robô' ? 'robô' : 'lançado à mão');
    const ident = /identificado pelo (texto|DataJud)/i.test(z.descricao || '') ? (/DataJud/.test(z.descricao) ? 'ato lido no DataJud' : 'ato lido no texto da publicação') : '';
    return h('div', { class: 'ix-item' + (venc ? ' ix-vencido' : ''), tabindex: '0', role: 'link', onclick: () => { location.hash = '#/prazo/' + z.id; },
      onkeydown: ev => { if (ev.key === 'Enter') location.hash = '#/prazo/' + z.id; } },
      h('div', { class: 'ix-quando' }, folhinha(z.fatal, d.cls), h('div', { class: 'ix-qtxt' }, h('div', { class: 'ix-rot ' + d.cls }, d.rot), z.fatal ? h('div', { class: 'ix-rel' }, etiquetaContagem(z.fatal)) : null)),
      h('div', { class: 'ix-oque' },
        h('div', {}, h('span', { class: 'ix-cli' }, z.cliente || 'Cliente a identificar'), ' ', h('span', { class: 'ix-ato', title: o.titulo }, docPendente(z) ? 'Ato não identificado' : /PROVIS/i.test(o.titulo) ? 'Conferido no tribunal' : o.titulo.length > 70 ? o.titulo.slice(0, 68) + '…' : o.titulo),
          z.etiqueta ? h('span', { class: 'ix-etq' }, z.etiqueta) : null),
        h('div', { class: 'ix-proc' }, z.numero, z.tribunal ? ' · ' + z.tribunal : ''),
        h('div', { class: 'ix-auto' }, h('span', { class: 'ix-auto-ico', 'aria-hidden': 'true' }, '⟳'),
          z.criado_em ? ' chegou ' + dataBR(String(z.criado_em).slice(0, 10)).slice(0, 5) + ' ·' : '', ' via ', fonte,
          // 8.54 (pedido da usuária: "quando que entra, quero ver certinho a data"): de qual data o prazo conta
          z.ciencia ? ' · ' + (/estimad/.test(z.ciencia_tipo || '') ? 'publicação prevista ' : /publica/.test(z.ciencia_tipo || '') ? 'publicado no DJEN ' : /tácita/.test(z.ciencia_tipo || '') ? 'ciência tácita ' : /confirmada/.test(z.ciencia_tipo || '') ? 'ciência confirmada ' : 'ciência ') + dataBR(z.ciencia).slice(0, 5) : '',
          z.dias && !d.interna ? ' · ' + textoDias(z) : '', ident ? ' · ' + ident : '',
          d.interna ? ' · data interna, não é data fatal' : '', z.gmail ? ' · ' : '', seloGmail(z.gmail)),
        pend.length ? h('div', { class: 'ix-pend' }, 'Falta: ' + pend.join(' · ')) : null,
        // 8.53.3: o DJEN publicou este ato antes da ciência do eproc
        z.fatal_djen ? h('div', { class: 'ix-pend ix-djen', title: `Contando da publicação no DJEN (${dataBR(z.djen_pub)}), vence em ${dataBR(z.fatal_djen)} — antes da data do eproc. Na dúvida, faça até a data mais curta.` },
          z.fatal_djen < hojeISO() ? `⚠ Pelo DJEN (publicado ${dataBR(z.djen_pub).slice(0, 5)}) venceu em ${dataBR(z.fatal_djen)}; o eproc dá até ${dataBR(z.fatal)} — faça HOJE`
            : `⚠ Pelo DJEN (publicado ${dataBR(z.djen_pub).slice(0, 5)}) vence em ${dataBR(z.fatal_djen)} — faça até essa data`) : null),
      h('div', { class: 'ix-estado' }, h('span', { class: 'ix-chip ' + e[0] }, e[1]),
        h('div', { class: 'ix-resp' }, z.responsavel ? h('span', {}, h('span', { class: 'quem-ini mini' }, iniciais(z.responsavel)), ' ', primeiroNome(z.responsavel)) : h('span', { class: 'ix-sem' }, 'sem responsável'))),
      h('div', { class: 'ix-acoes', onclick: ev => ev.stopPropagation() }, botoesPrazo(z)));
  }
  /** Folhinha de calendário: dia da semana, dia e mês, com a cor do tipo da data. */
  function folhinha(iso, cls) {
    if (!iso) return h('div', { class: 'ix-folha ' + (cls || '') }, h('span', { class: 'ix-fs' }, '—'), h('b', {}, '?'), h('span', { class: 'ix-fm' }, 'sem data'));
    const d = new Date(iso + 'T12:00:00');
    return h('div', { class: 'ix-folha ' + (cls || '') }, h('span', { class: 'ix-fs' }, d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')),
      h('b', {}, String(d.getDate())), h('span', { class: 'ix-fm' }, d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')));
  }
  function grupoIx(titulo, itens, linha, nota, id) {
    if (!itens.length) return null;
    return h('section', { class: 'ix-grupo', id: id || null }, h('div', { class: 'ix-gtit' }, h('h3', {}, titulo), h('span', { class: 'ix-gq' }, String(itens.length)), nota ? h('span', { class: 'ix-gnota' }, nota) : null),
      h('div', { class: 'ix-lista' }, itens.map(linha)));
  }
  /** Aviso só quando uma fonte de intimações está atrasada (diz qual, desde quando, o que fazer e quem resolve). */
  /** 8.68: o estado das fontes vira um selo no topo (verde = em dia; âmbar = alguma fonte atrasada, clica e vê o que fazer). */
  function seloFontes(robo) {
    robo = robo || {};
    const ag = Date.now(), dj = robo.djen || {}, util = ![0, 6].includes(new Date().getDay());
    const atrasos = [];
    if (!robo.ultima || robo.atrasado) atrasos.push('Gmail');
    if (util && (!dj.ultima || ag - Date.parse(dj.ultima) > 26 * 3600e3)) atrasos.push('DJEN');
    const hora = robo.ultima ? new Date(robo.ultima).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
    return h('a', { class: 'selo-fontes' + (atrasos.length ? ' atraso' : ''), href: '#/prazos?parte=sistema', title: 'Funcionamento do sistema' },
      h('i', { 'aria-hidden': 'true' }), atrasos.length ? atrasos.join(' e ') + ' atrasado' + (atrasos.length > 1 ? 's' : '') + ' — ver o que fazer' : 'Robôs em dia' + (hora ? ' · lido às ' + hora : ''));
  }
  function avisoFontes(robo) {
    robo = robo || {};
    const ag = Date.now(), dj = robo.djen || {}, util = ![0, 6].includes(new Date().getDay());
    const itens = [];
    if (!robo.ultima || robo.atrasado) itens.push({ fonte: 'Avisos do PJe e do eproc (Gmail)', desde: robo.ultima, oque: 'Aperte "Ler agora" em Funcionamento do sistema; se continuar, conferir os e-mails dos tribunais à mão.' });
    if (util && (!dj.ultima || ag - Date.parse(dj.ultima) > 26 * 3600e3)) itens.push({ fonte: 'Publicações do DJEN', desde: dj.ultima, oque: 'Deixar o painel aberto num computador do escritório (lê sozinho) ou conferir no site do DJEN.' });
    if (!itens.length) return null;
    return h('div', { class: 'ix-alerta', role: 'status' }, itens.map(x => h('div', { class: 'ix-alerta-item' },
      h('b', {}, x.fonte + ' atrasada'), ' — pode haver intimações que o painel ainda não leu.',
      h('div', { class: 'peq' }, 'Última leitura boa: ' + (x.desde ? quando(x.desde) : 'nenhuma') + '. ' + x.oque + ' Quem resolve: a administração.'))),
      h('a', { class: 'btn mini sec', href: '#/prazos?parte=sistema' }, 'Ver o que fazer'));
  }

  /* 8.44.3 (pedido da usuária: "deixe as intimações melhores; 'para analisar' com 144 não é legal; vencidos/hoje/amanhã/sexta não sei se
     está legal; audiência de ontem não preciso, só as novas; mostre todos os tribunais"): Prazos dia a dia (com o nome do dia por extenso),
     audiências/perícias só as NOVAS (as que já aconteceram saem sozinhas pelo robô), "Conferir no tribunal" só com o que precisa de alguém
     (ato não identificado ou leitura divergente) e filtro por tribunal. Prazo calculado pelo robô não conta como pendência. */
  const ehAto = z => /^ato:/.test(z.observacoes || '');
  /** 8.50.3: feriado nacional/forense do dia (fixos + móveis pela Páscoa) — para a tela de Intimações dizer que não vence nada. */
  function feriadoDoDia(d) {
    const [y] = d.split('-').map(Number), md = d.slice(5);
    const FIX = { '01-01': 'Confraternização Universal', '04-21': 'Tiradentes', '05-01': 'Dia do Trabalho', '09-07': 'Independência', '10-12': 'Nossa Senhora Aparecida',
      '11-02': 'Finados', '11-15': 'Proclamação da República', '11-20': 'Consciência Negra', '12-08': 'Dia da Justiça', '12-25': 'Natal' };
    if (FIX[md]) return FIX[md];
    if (md >= '12-20' || md <= '01-20') return 'recesso forense (20/12 a 20/01)';
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      hh = (19 * a + b - dd - g + 15) % 30, i2 = Math.floor(c / 4), k2 = c % 4, l = (32 + 2 * e + 2 * i2 - hh - k2) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451),
      mes = Math.floor((hh + l - 7 * m + 114) / 31), diaP = ((hh + l - 7 * m + 114) % 31) + 1;
    const pascoa = `${y}-${String(mes).padStart(2, '0')}-${String(diaP).padStart(2, '0')}`;
    const MOV = { [-48]: 'Carnaval', [-47]: 'Carnaval', [-3]: 'Quinta-feira Santa', [-2]: 'Sexta-feira Santa', 60: 'Corpus Christi' };
    for (const off in MOV) if (isoSoma(pascoa, +off) === d) return MOV[off];
    return '';
  }
  function tituloDia(d, hoje) {
    const dt = new Date(d + 'T12:00:00'), dif = Math.round((Date.parse(d) - Date.parse(hoje)) / 864e5);
    const sem = dt.toLocaleDateString('pt-BR', { weekday: 'long' }), dm = dt.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    return dif === 0 ? 'Hoje · ' + sem + ', ' + dm : dif === 1 ? 'Amanhã · ' + sem + ', ' + dm : sem.charAt(0).toUpperCase() + sem.slice(1) + ', ' + dm;
  }
  function linhaAtoNovo(z) {
    const tipo = (String(z.observacoes || '').match(/^ato:([^|]+)/) || [])[1] || 'audiência';
    const hora = (String(z.descricao || '').match(/às (\d{1,2}:\d{2})/) || [])[1] || '';
    const novo = z.criado_em && Date.now() - Date.parse(z.criado_em) < 3 * 864e5;
    return h('div', { class: 'ix-item', tabindex: '0', role: 'link', onclick: () => { location.hash = '#/audiencias'; }, onkeydown: ev => { if (ev.key === 'Enter') location.hash = '#/audiencias'; } },
      h('div', { class: 'ix-quando' }, folhinha(z.fatal, 'k-azul'), h('div', { class: 'ix-qtxt' }, h('div', { class: 'ix-rot k-azul' }, tipo.trim().replace(/^./, c => c.toUpperCase())), h('div', { class: 'ix-rel' }, hora ? 'às ' + hora : 'horário a conferir'))),
      h('div', { class: 'ix-oque' }, h('div', {}, h('span', { class: 'ix-cli' }, z.cliente || 'Cliente a identificar'), novo ? h('span', { class: 'ix-chip ix-info ix-novo' }, 'novo') : null),
        h('div', { class: 'ix-proc' }, z.numero, z.tribunal ? ' · ' + z.tribunal : '', z.orgao ? ' · ' + z.orgao : ''),
        h('div', { class: 'ix-auto' }, h('span', { class: 'ix-auto-ico', 'aria-hidden': 'true' }, '⟳'), ' marcado em ' + (z.criado_em ? dataBR(z.criado_em.slice(0, 10)).slice(0, 5) : '—') + ' · já está na agenda')),
      h('div', { class: 'ix-estado' }, h('span', { class: 'ix-chip ix-ok' }, 'Na agenda')),
      h('div', { class: 'ix-acoes', onclick: ev => ev.stopPropagation() }, h('a', { class: 'btn mini sec', href: '#/audiencias' }, 'Avisar / preparar')));
  }

  async function telaPrazos(params) {
    carregando();
    const LEG_PARTE = { analisar: 'conferir' };
    const parte0 = LEG_PARTE[params.get('parte')] || params.get('parte');
    // 8.55: a tela abre nas intimações recebidas (para resolver); "Prazos do dia" continua a um clique (links com ?dia= abrem nele)
    const parte = ['caixa', 'prazos', 'conferir', 'execucao', 'sistema', 'importantes'].includes(parte0) ? parte0 : (params.get('dia') ? 'prazos' : 'caixa');
    // links antigos (Início, Indicadores): ver=vencido/urgente/hoje → venc; conferir/definir/fila=conferir → doc
    const LEG = { vencido: 'venc', urgente: 'venc', hoje: 'venc', atencao: 'venc', conferir: 'doc', definir: 'doc', confirmar: 'calc' };
    const ver = LEG[params.get('ver')] || params.get('ver') || (params.get('fila') === 'conferir' ? 'doc' : params.get('fila') === 'calculado' ? 'calc' : '');
    const sis = sisValido(params.get('sis')) ? params.get('sis') : sistemaPreferido();
    const busca = (params.get('q') || '').trim();
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) q.set(k, v); else q.delete(k); }); location.hash = '#/prazos' + (q.toString() ? '?' + q : ''); };
    const admin = !!sessao.usuario.pode.usuarios;
    if (parte === 'sistema') {
      const resumo = await api('resumo');
      const det = semaforoRobo(resumo.robo); det.open = true;
      mostrar(h('div', { class: 'cab' }, h('div', {}, h('p', {}, h('a', { href: '#/prazos' }, '← Intimações')), h('h1', {}, 'Funcionamento do sistema'),
          h('p', {}, 'Robôs que trazem as intimações, versões e ferramentas. A tela de Intimações só mostra um aviso quando uma fonte atrasa.'))),
        det,
        admin ? h('div', { class: 'acoes' }, botao('☁ Robô do DJEN', () => dialogoRoboDjen(), 'sec'), botao('🔧 Revisar prazos', () => dialogoRevisaoPrazos(), 'sec')) : null,
        h('details', { class: 'caixa' }, h('summary', {}, 'Como o painel conta os prazos'),
          h('p', {}, 'O ato vem do texto da publicação (DJEN) ou das movimentações do DataJud. A ciência é a data em que a intimação é aberta (confirmada) ou a tácita (10 dias após a expedição); no DJEN, o dia útil seguinte à disponibilização. A contagem usa dias úteis, os feriados e o recesso de 20/12 a 20/01. Sem o texto do ato, o painel não inventa prazo: mostra uma data interna para consultar o tribunal. Audiência ou perícia que já aconteceu sai da lista sozinha; prazo vencido sai com o motivo (petição juntada, só ciência ou sem comprovação — dá para reabrir).')),
        admin ? blocoFeriados() : null);
      return;
    }
    const [listaToda, resumo, encerr, cxN, impN] = await Promise.all([api('prazos.listar', {}), api('resumo'),
      parte === 'execucao' ? api('prazos.listar', { encerrados: true }).catch(() => []) : Promise.resolve([]),
      parte === 'caixa' ? Promise.resolve(null) : api('intimacoes.caixa', { status: 'hoje', busca: '', minhas: '', dias: 7 }).catch(() => null),
      api('andamentos.importantes', { dias: 15, minhas: '' }).catch(() => null)]);
    const hoje = hojeISO(), em7 = isoSoma(hoje, 7);
    const bate = z => !busca || palavrasComecam([z.cliente, z.numero, z.descricao, z.responsavel].join(' '), busca) || String(z.numero || '').replace(/\D/g, '').includes(busca.replace(/\D/g, '') || '§');
    const abertosTodos = listaToda.filter(z => SITUACOES_ABERTAS.includes(z.situacao));
    const abertos = abertosTodos.filter(z => filtroSisOk(z, sis) && bate(z));
    const prazos = abertos.filter(z => !ehAto(z)), atos = abertos.filter(ehAto);
    const porData = (a, b) => (a.fatal || '9') < (b.fatal || '9') ? -1 : (a.fatal || '9') > (b.fatal || '9') ? 1 : 0;
    const precisaConferir = z => docPendente(z) || divergente(z);
    // números (cada um abre a lista exata)
    const NUM = [
      ['venc', 'k-vermelho', 'Atrasados, hoje e amanhã', z => z.fatal && z.fatal <= isoSoma(hoje, 1) && !docPendente(z)],
      ['doc', 'k-ambar', 'Abrir no tribunal (ato não identificado)', docPendente],
      ['div', 'k-vermelho', 'Leitura divergente', z => !docPendente(z) && divergente(z)],
      ['semresp', '', 'Sem responsável', z => !z.responsavel],
      ['calc', 'oculto', 'Prazos calculados pelo robô', z => !docPendente(z) && !divergente(z) && z.situacao === 'calculado'],
      ['meus', 'oculto', 'Meus prazos', z => z.responsavel === sessao.usuario.usuario]];
    const numeros = h('div', { class: 'ix-nums' }, NUM.filter(x => x[1] !== 'oculto').map(([k, cor, rot, f]) => {
      const n = prazos.filter(f).length;
      return h('button', { type: 'button', class: 'ix-num ' + (n ? cor : 'zero') + (ver === k ? ' ativo' : ''), 'aria-pressed': String(ver === k), onclick: () => ir({ ver: ver === k ? '' : k }) }, h('b', {}, String(n)), h('span', {}, rot));
    }));
    const nConf = prazos.filter(precisaConferir).length;
    // 8.50 (pedido da usuária: "nas intimações só quero o que está no PJe"): só os prazos das intimações; audiências e perícias ficam na tela Audiências
    // 8.58.6 (pedido da usuária): "Recebidas" é a aba principal; "Prazos do dia" e "Conferir no tribunal" saíram (links antigos ainda abrem)
    // 8.68 (pedido da usuária): abas Para resolver · Esperando OK · Descartadas ("Andamentos importantes" saiu da tela)
    const cxCorpo = parte === 'caixa' && !ver ? await corpoCaixa(params, ir, { prazos: listaToda, robo: resumo.robo }) : null;
    const PL = (cxCorpo && cxCorpo.placar) || (cxN && cxN.placar) || {};
    const stAt = params.get('st') || '';
    const abaAt = parte !== 'caixa' || ver ? '' : /aguardando|tratadas/.test(stAt) ? 'ok' : /descart|nao_feitas/.test(stAt) ? 'desc' : 'resolver';
    const ABAS_IX = [['resolver', 'Para resolver', (PL.hoje || 0) + (PL.proximos || 0), ''], ['ok', 'Esperando OK', PL.aguardando_ok ?? '', 'aguardando_ok'], ['desc', 'Descartadas', PL.descartadas7 ?? '', 'descartadas_todas']];
    void impN;
    const barra = h('div', { class: 'ix-barra' },
      h('div', { class: 'ix-abas', role: 'tablist' }, ABAS_IX.map(([k, rot, n, st]) => h('button', { type: 'button', role: 'tab', class: 'ix-aba' + (abaAt === k ? ' ativa' : ''), 'aria-selected': String(abaAt === k), onclick: () => ir({ parte: '', ver: '', st, dia: '', rot: '', vistos: '', pg: '' }) }, rot, n === '' ? null : h('span', { class: 'ix-n' + (k === 'resolver' && n ? ' alerta' : '') }, String(n))))),
      h('div', { class: 'ix-filtros' },
        h('input', { type: 'search', class: 'busca-peq', placeholder: 'Cliente ou nº do processo', value: busca, 'aria-label': 'Buscar', onchange: e => ir({ q: e.target.value.trim() }) }),
        seletorSistema(sis, abertosTodos.filter(z => !ehAto(z)), v => { try { localStorage.setItem('prazos_sistema', v); } catch (x) { /* ok */ } ir({ sis: v === 'todos' ? '' : v }); })));
    const corpo = [];
    if (ver) {
      const n = NUM.find(x => x[0] === ver) || NUM[0];
      const lista = prazos.filter(n[3]).sort(porData);
      corpo.push(h('p', { class: 'ix-filtro' }, 'Mostrando ', h('b', {}, n[2]), ` (${lista.length}). `, botao('Limpar', () => ir({ ver: '' }), 'mini sec')),
        lista.length ? h('div', { class: 'ix-lista' }, lista.map(linhaPrazoIx)) : h('p', { class: 'ini-vazio' }, 'Nada nesta lista.'));
    } else if (parte === 'caixa') {
      if (abaAt === 'ok' && admin) corpo.push(blocoAguardandoOk({ inicio: true }));
      corpo.push(...cxCorpo);
    } else if (parte === 'importantes') {
      corpo.push(...await corpoImportantes(params, ir));
    } else if (parte === 'prazos') {
      // 8.50.3 (pedido da usuária: "apenas as intimações do dia, com a data certa, e assim vai indo; amanhã é feriado: nenhum prazo;
      // não quero audiências aqui"): UM dia por vez — ‹ dia anterior · dia · próximo dia ›; feriado e fim de semana dizem que não vence nada.
      const dia = /^\d{4}-\d{2}-\d{2}$/.test(params.get('dia') || '') ? params.get('dia') : hoje;
      const fer = feriadoDoDia(dia), semana = [0, 6].includes(new Date(dia + 'T12:00:00').getDay());
      const doDia = prazos.filter(z => z.fatal === dia).sort((a, b) => docPendente(a) - docPendente(b) || String(a.cliente || '').localeCompare(String(b.cliente || '')));
      const atrasados = dia === hoje ? prazos.filter(z => z.fatal && z.fatal < hoje && !docPendente(z)).sort(porData) : [];
      const semData = dia === hoje ? prazos.filter(z => !z.fatal) : [];
      const ir2 = d => ir({ dia: d === hoje ? '' : d });
      const proximos = [];
      for (let d = isoSoma(hoje, 1), n = 0; n < 6; d = isoSoma(d, 1)) { if ([0, 6].includes(new Date(d + 'T12:00:00').getDay()) || feriadoDoDia(d)) continue; proximos.push(d); n++; }
      const nav = h('div', { class: 'ixd-nav' },
        h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Dia anterior', onclick: () => ir2(isoSoma(dia, -1)) }, '‹'),
        h('div', { class: 'ixd-dia' }, h('b', {}, tituloDia(dia, hoje)), fer ? h('span', { class: 'ixd-fer' }, 'Feriado: ' + fer) : semana ? h('span', { class: 'ixd-fer' }, 'Fim de semana') : null),
        h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Próximo dia', onclick: () => ir2(isoSoma(dia, 1)) }, '›'),
        dia !== hoje ? h('button', { type: 'button', class: 'btn mini', onclick: () => ir2(hoje) }, 'Hoje') : null,
        h('input', { type: 'date', class: 'ixd-data', value: dia, 'aria-label': 'Ir para o dia', onchange: e => { if (e.target.value) ir2(e.target.value); } }),
        h('span', { class: 'ixd-prox' }, proximos.map(d => { const n = prazos.filter(z => z.fatal === d).length;
          return h('button', { type: 'button', class: 'ixd-chip' + (d === dia ? ' ativo' : '') + (n ? '' : ' zero'), onclick: () => ir2(d) },
            new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' }).replace('.', ''), h('b', {}, String(n))); })));
      corpo.push(nav,
        grupoIx('Atrasados — ainda abertos', atrasados, linhaPrazoIx, 'o robô retira sozinho o que foi feito ou era só ciência; estes precisam de alguém', 'ix-g-venc'),
        doDia.length ? grupoIx(dia === hoje ? 'Vencem hoje' : 'Vencem neste dia', doDia, linhaPrazoIx, '', dia === hoje ? 'ix-g-hoje' : null)
          : h('p', { class: 'ini-vazio' }, fer || semana ? `✓ ${fer ? 'Feriado (' + fer + ')' : 'Fim de semana'}: não vence nenhum prazo.` : '✓ Nenhum prazo vence neste dia.'),
        grupoIx('Sem data — conferir', semData, linhaPrazoIx),
        h('p', { class: 'ix-rodape' }, 'Audiências e perícias ficam em ', h('a', { href: '#/audiencias' }, 'Audiências →')));
    } else if (parte === 'conferir') {
      const doc = prazos.filter(docPendente).sort(porData);
      const div = prazos.filter(z => !docPendente(z) && divergente(z)).sort(porData);
      const det = h('details', { class: 'ix-depois' }, h('summary', {}, 'Todas as intimações recebidas (o que o robô leu)'));
      det.addEventListener('toggle', () => { if (det.open && !det.dataset.ok) { det.dataset.ok = '1'; det.append(blocoIntimacoes(sis)); } });
      corpo.push(
        doc.length || div.length ? null : h('p', { class: 'ini-vazio' }, '✓ Nada para conferir no tribunal. Os prazos foram lidos do texto das publicações.'),
        grupoIx('Abrir no tribunal — o aviso não traz o ato', doc, linhaPrazoIx, 'a data é interna, só para consultar a tempo; ao abrir, registre o ato ou aperte "Não há prazo"'),
        grupoIx('Leitura divergente — escolher a certa', div, linhaPrazoIx, 'a IA leu um prazo diferente do calculado'),
        det);
    } else {
      const conf = prazos.filter(z => z.situacao === 'conferido').sort(porData);
      const porResp = {};
      conf.forEach(z => { const k = z.responsavel || ''; (porResp[k] = porResp[k] || []).push(z); });
      const lote = (encerr || []).filter(z => z.situacao === 'cumprido' && /baixa em lote|sem comprova/.test(z.cumprido_por || '') && filtroSisOk(z, sis) && bate(z));
      corpo.push(admin ? blocoAguardandoOk({ inicio: true }) : null,
        ...Object.keys(porResp).sort((a, b) => (a ? 0 : -1) - (b ? 0 : -1) || a.localeCompare(b)).map(k => grupoIx(k ? 'Com ' + primeiroNome(k) : 'Confirmados sem responsável', porResp[k], linhaPrazoIx)),
        conf.length ? null : h('p', { class: 'ini-vazio' }, 'Nenhum prazo confirmado em execução.'),
        grupoIx('Retirados sem comprovante', lote, linhaPrazoIx, 'venceram sem nada no processo: se o ato não foi protocolado, reabra'));
    }
    // 8.77 (Design 3): nas intimações a leitura dos robôs vai para a faixa de cima da linha dourada (cxCorpo.barra)
    mostrar(
      h('div', { class: 'cab cab-ix' }, h('div', { class: 'cab-ix-l' }, h('h1', {}, 'Intimações'), cxCorpo && cxCorpo.barra ? null : seloFontes(resumo.robo)),
        h('div', { class: 'barra' }, botao('+ Novo prazo', () => { location.hash = '#/prazo/novo'; }, 'sec'))),
      parte === 'caixa' || parte === 'importantes' ? null : numeros, (cxCorpo && cxCorpo.barra) || barra, ...corpo.filter(Boolean));
  }

  /** Lista das intimações, sempre aberta na tela: busca, filtro do sistema, prazo de cada uma e "Marcar na agenda". */
  function blocoIntimacoes(sis) {
    const caixa = h('section', { class: 'caixa bloco-intim', id: 'intimacoes' });
    let limite = 30, busca = '', todas = false;
    const campoBusca = h('input', { type: 'search', placeholder: 'Buscar intimação por número, cliente ou texto', 'aria-label': 'Buscar intimação' });
    const corpo = h('div', {}, h('p', { class: 'peq' }, 'Carregando as intimações…'));
    const titulo = h('h2', {}, 'Intimações recebidas');
    const carregar = async () => {
      try {
        let r = await api('intimacoes.listar', { limite: sis === 'todos' ? limite : limite * 3, busca, abertas: !todas });
        if (Array.isArray(r)) r = { total: r.length, lista: r };
        const lista = r.lista.filter(i => filtroSisOk({ sistema: i.fonte, tribunal: i.tribunal, numero: i.numero }, sis)).slice(0, limite);
        titulo.textContent = todas ? `Intimações recebidas (${r.total})` : `Intimações a fazer (${r.total})`;
        corpo.replaceChildren(...[lista.length ? h('ul', { class: 'lista-intim' }, lista.map(itemIntimacao)) : h('p', { class: 'peq' }, busca ? 'Nenhuma intimação com essa busca.' : todas ? 'Nenhuma intimação lida ainda.' : '✓ Nenhuma intimação esperando. Tudo conferido.'),
          r.total > limite ? h('div', { class: 'acoes' }, botao('Mostrar mais 30', () => { limite += 30; carregar(); }, 'sec')) : null].filter(Boolean));
      } catch (e) { corpo.replaceChildren(h('p', { class: 'erro' }, e.message)); }
    };
    let t;
    campoBusca.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { busca = campoBusca.value.trim(); limite = 30; carregar(); }, 350); });
    const chkTodas = h('label', { class: 'marcar' }, h('input', { type: 'checkbox', onchange: ev => { todas = ev.target.checked; limite = 30; carregar(); } }), 'Mostrar também as já conferidas');
    caixa.append(h('div', { class: 'cab-intim' }, titulo, h('div', { class: 'barra' }, chkTodas, campoBusca)),
      h('p', { class: 'peq' }, 'O que o robô leu (Gmail do eproc e do PJe, DJEN), da mais nova para a mais antiga. Avise o cliente no WhatsApp e aperte "Feito" quando terminar: sai da lista e vai para o OK da administração. Nada é apagado.'), corpo);
    carregar();
    return caixa;
  }

  function itemIntimacao(i) {
    const z = i.prazo;
    const tipoAviso = avisoCliente(z && z.descricao, i.movimento, i.texto && i.texto.slice(0, 2000), i.resumo_ia);
    const ia = h('div', { class: 'peq ia-txt' + (/⚠/.test(i.resumo_ia || '') ? ' ia-alerta' : /estimativa/.test(i.resumo_ia || '') ? ' ia-estimativa' : '') }, i.resumo_ia || '');
    if (!i.resumo_ia) ia.hidden = true;
    const btIA = h('button', { type: 'button', class: 'btn mini ia-bt', onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true; b.textContent = 'Lendo…';
      try { const r = await api('ia.resumirIntimacao', { id: i.id }); ia.textContent = r.resumo_ia; ia.hidden = false; ia.className = 'peq ia-txt' + (/⚠/.test(r.resumo_ia) ? ' ia-alerta' : /estimativa/.test(r.resumo_ia) ? ' ia-estimativa' : ''); b.textContent = '✨ Resumir de novo'; }
      catch (e) { avisar(e.message, true); b.textContent = '✨ Resumir com IA'; }
      b.disabled = false;
    } }, i.resumo_ia ? '✨ Resumir de novo' : '✨ Resumir com IA');
    const pode = sessao.usuario.pode;
    return h('li', { class: 'item-intim' + (i.terminada_por ? ' terminada' : '') },
      h('div', { class: 'intim-topo' },
        h('strong', {}, new Date(i.recebido_em).toLocaleDateString('pt-BR')), h('span', { class: 'tag mini-tag' }, i.fonte || '—'),
        i.processo_id ? h('a', { class: 'num', href: '#/processo/' + i.processo_id }, i.numero) : h('span', { class: 'num' }, i.numero),
        i.cliente ? h('span', { class: 'peq' }, '· ' + i.cliente) : null,
        seloGmail(i.gmail_apagado_em ? 'apagado' : i.gmail_lido_em ? 'aberto' : i.gmail_id ? 'nao' : ''),
        acessoTribunal(i.numero)),
      h('div', { class: 'intim-mov' }, i.movimento || '—'),
      i.partes_cliente && !i.cliente ? h('div', { class: 'peq' }, 'Cliente no aviso: ' + i.partes_cliente) : null,
      ia,
      i.texto ? h('details', { class: 'intim-texto' }, h('summary', {}, 'Ver o texto'), h('div', { class: 'peq' }, i.texto)) : null,
      h('div', { class: 'intim-acoes' },
        z ? h('a', { class: 'chip-filtro', href: '#/prazo/' + z.id }, z.fatal ? `Prazo: ${z.descricao ? z.descricao.slice(0, 40) + ' · ' : ''}fatal ${dataBR(z.fatal)}` : 'Prazo: a definir', ['cumprido', 'cancelado'].includes(z.situacao) ? ' (feito)' : '') : h('span', { class: 'peq' }, 'Sem prazo aberto'),
        i.ato ? h('a', { class: 'tag ok', href: '#/agenda?data=' + i.ato.data }, '📅 Na agenda: ' + i.ato.tipo + ' ' + dataBR(i.ato.data))
          : botao('📅 Marcar na agenda', () => caixaMarcarAto({ intimacao_id: i.id, processo_id: i.processo_id, numero: i.numero, texto: [i.movimento, i.texto].join(' ') }), 'sec mini'),
        btIA),
      h('div', { class: 'intim-final' },
        tipoAviso && z ? h('button', { type: 'button', class: 'btn mini wa', title: 'A IA escreve o que aconteceu para mandar ao cliente', onclick: () => dialogoAvisoCliente(z.id, { telefone: i.telefone, cliente: i.cliente, numero: i.numero, tipo: tipoAviso }) }, '1 · ✨ Avisar o cliente')
          : h('span', { class: 'peq', title: 'Só perícia, contestação (réplica), audiência, sentença e acordo pedem aviso ao cliente' }, 'Não precisa avisar o cliente'),
        i.terminada_por
          ? h('span', { class: 'terminada-tag' }, '✓ Conferida por ', h('strong', {}, i.terminada_por), i.terminada_em ? ' · ' + new Date(i.terminada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '',
            i.ok_por ? ' · OK de ' + i.ok_por : ' · aguarda OK')
          : h('span', { class: 'passo2' }, botaoConferido('intimacao', i.id, 'Quem fez esta intimação?', null, '2 · ✓ Conferido')),
        i.terminada_por ? null : botoesEuFaco('intimacao', i.id, i.responsavel),
        i.terminada_por && !i.ok_por && pode.usuarios ? botoesOk('intimacao', i.id) : null));
  }

  /** Janela para lançar audiência ou perícia na agenda. O prazo da intimação continua na lista. */
  function caixaMarcarAto(o) {
    const t = String(o.texto || '').toLowerCase();
    const tipoSug = /per[ií]cia|perito/.test(t) ? 'pericia' : /instru/.test(t) ? 'instrucao' : /media[cç][aã]o/.test(t) ? 'mediacao' : /inicial|\buna\b/.test(t) ? 'inicial' : 'conciliacao';
    const caixa = h('dialog', { class: 'dialogo' });
    const form = h('form', { class: 'campos', novalidate: true },
      h('h2', { class: 'largo' }, 'Marcar na agenda'),
      h('p', { class: 'largo peq' }, 'Processo ', h('span', { class: 'num' }, o.numero || ''), '. Abra o processo no sistema do tribunal, confira a data e o horário e lance aqui. Vai para o Google Agenda certo e vira um lembrete na lista de prazos; o prazo da intimação continua lá.'),
      campo('tipo', 'O que é', tipoSug, { opcoes: [['conciliacao', 'Audiência de conciliação'], ['instrucao', 'Audiência de instrução'], ['inicial', 'Audiência inicial / una'], ['mediacao', 'Audiência de mediação (CEJUSC)'], ['pericia', 'Perícia']] }),
      campo('data', 'Data', '', { tipo: 'date', obrigatorio: true }),
      campo('hora', 'Horário', '', { tipo: 'time' }),
      h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, 'Marcar na agenda'), botao('Cancelar', () => caixa.close(), 'sec')),
      h('p', { class: 'erro largo' }));
    aoEnviar(form, async fd => {
      const r = await api('agenda.marcarAto', { intimacao_id: o.intimacao_id || '', processo_id: o.processo_id || '', tipo: fd.get('tipo'), data: fd.get('data'), hora: fd.get('hora') });
      caixa.close();
      avisar(r.erro_agenda ? 'Lembrete criado, mas o Google Agenda recusou (' + r.erro_agenda + '). O robô tenta de novo sozinho.' : 'Marcado na agenda.', !!r.erro_agenda);
      rota();
    });
    caixa.append(form);
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa);
    caixa.showModal();
  }

  function blocoFeriados() {
    const det = h('details', { class: 'caixa' }, h('summary', {}, 'Feriados e suspensões de prazo'));
    det.addEventListener('toggle', async () => {
      if (!det.open || det.dataset.ok) return;
      det.dataset.ok = '1';
      const lista = await api('feriados.listar').catch(() => []);
      const form = h('form', { class: 'barra', novalidate: true },
        h('input', { type: 'date', name: 'data', required: true, 'aria-label': 'Data (ou primeiro dia)' }),
        h('input', { type: 'date', name: 'ate', 'aria-label': 'Até (suspensão de vários dias)', title: 'Até (opcional: suspensão de vários dias)' }),
        h('input', { name: 'descricao', placeholder: 'Ex.: feriado municipal de Tubarão / suspensão de prazos (Resolução …)', 'aria-label': 'Descrição' }),
        h('select', { name: 'abrangencia', 'aria-label': 'Vale para' }, h('option', { value: 'todos' }, 'Todos os tribunais'), h('option', { value: 'TRT12' }, 'Só TRT12'), h('option', { value: 'TJSC' }, 'Só TJSC'), h('option', { value: 'TRF4' }, 'Só TRF4 / JFSC'),
          h('option', { value: 'TJRS' }, 'Só TJRS'), h('option', { value: 'JF/JT' }, 'Justiça Federal e do Trabalho')),
        h('button', { type: 'submit', class: 'btn sec' }, 'Acrescentar'), h('p', { class: 'erro' }));
      aoEnviar(form, async fd => {
        await api('feriados.salvar', Object.fromEntries(fd.entries()));
        avisar('Feriado salvo. Os prazos do robô foram recalculados.');
        rota();
      });
      det.append(h('p', { class: 'peq' }, 'O recesso de 20/12 a 20/01 é automático. Acrescente feriados municipais das comarcas e os dias em que o tribunal SUSPENDER os prazos (sistema fora do ar, resolução): nos tribunais lidos só pelo DJEN (como o TRT12), a data do prazo depende disto. Para vários dias, preencha "até".'),
        form, h('ul', { class: 'lista-int' }, lista.filter(f => f.data >= hojeISO()).sort((a, b) => a.data < b.data ? -1 : 1).slice(0, 30)
          .map(f => h('li', {}, h('strong', {}, dataBR(f.data)), ' · ', f.descricao, ' · ', h('span', { class: 'peq' }, f.abrangencia)))));
    });
    return det;
  }

  /* ================================================================================================================
     8.55 Intimações recebidas (caixa de entrada) — pedido da usuária (22/11/2026): cada intimação que chega fica "para resolver" até
     alguém RESOLVER (confirmar a sugestão do painel, lançar prazo/audiência/tarefa/evento/histórico ou "Concluir" quando é só ciência)
     ou DESCARTAR. Nomes do escritório: "Para resolver / Resolvidas / Descartadas" (nunca "não tratadas", a pedido dela).
     ================================================================================================================ */
  // 8.62 (pedido da usuária): "Gustavo · 26/11 14:32" — dia e hora de Brasília
  const diaHoraSP = iso => { const d = new Date(iso); if (isNaN(d)) return String(iso || '').slice(8, 10) + '/' + String(iso || '').slice(5, 7);
    return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ''); };
  /** 8.77: o dia (aaaa-mm-dd) de Brasília de uma data/hora gravada em Greenwich; data sem hora fica como está. */
  const diaSP = iso => { const t = String(iso || ''); if (!t) return ''; if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t; const d = new Date(t); if (isNaN(d)) return t.slice(0, 10);
    return d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); };
  const ST_CAIXA = { nao: 'Para resolver', nao_hoje: 'Chegaram hoje', tratadas: 'Resolvidas', tratadas_hoje: 'Resolvidas hoje', descartadas: 'Descartadas',
    descartadas_hoje: 'Descartadas hoje', nao_feitas: 'Não foram feitas', todas: 'Todas' };
  const ROT_TRAT = { prazo: 'prazo lançado', audiencia: 'audiência marcada', tarefa: 'tarefa criada', evento: 'evento na agenda', historico: 'histórico anotado',
    concluida: 'concluída', ia: 'sugestão confirmada' };
  const guardarFilaCaixa = ids => { try { sessionStorage.setItem('caixa_fila', JSON.stringify(ids.slice(0, 400))); } catch (e) { /* ok */ } };
  const filaCaixa = () => { try { return JSON.parse(sessionStorage.getItem('caixa_fila') || '[]'); } catch (e) { return []; } };
  const confCls = n => n >= 80 ? 'cx-c-a' : n >= 55 ? 'cx-c-m' : 'cx-c-b';

  function dialogoDescartar(x, depois) {
    const motivo = h('select', { 'aria-label': 'Motivo' }, ['É para a outra parte', 'Repetida (já chegou antes)', 'Só movimentação, nada a fazer', 'Processo que não é do escritório', 'Outro']
      .map(m => h('option', { value: m }, m)));
    const obs = h('input', { type: 'text', maxlength: 120, placeholder: 'Observação (opcional)' });
    const temPrazo = x.sug && x.sug.prazo && !x.sug.prazo.ato && ['calculado', 'a definir', 'conferido'].includes(x.sug.prazo.situacao);
    const cancelar = h('input', { type: 'checkbox', checked: true });
    const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, 'Descartar a intimação'),
      h('p', { class: 'peq' }, (x.cliente || 'Cliente a identificar') + ' · ' + (x.numero || '')),
      h('label', { class: 'campo' }, h('span', {}, 'Por quê?'), motivo), h('label', { class: 'campo' }, h('span', {}, 'Observação'), obs),
      temPrazo ? h('label', { class: 'cx-check' }, cancelar, ' Cancelar também o prazo de ' + (x.sug.prazo.fatal ? dataBR(x.sug.prazo.fatal) : 'data a definir') + ' que o robô criou') : null,
      h('div', { class: 'acoes' }, botao('Descartar', async () => {
        try {
          await api('intimacoes.tratar', { id: x.id, acao: 'descartar', motivo: motivo.value + (obs.value.trim() ? ' — ' + obs.value.trim() : ''), cancelar_prazo: temPrazo && cancelar.checked ? 1 : '' });
          caixa.close(); avisar('Intimação descartada. Dá para reabrir em "Descartadas".'); depois && depois();
        } catch (e) { avisar(e.message, true); }
      }, 'perigo'), botao('Cancelar', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa); caixa.showModal();
  }
  async function concluirIntimacao(x, depois) {
    try { await api('intimacoes.tratar', { id: x.id, acao: 'concluir' }); avisar('Intimação resolvida.'); depois && depois(); } catch (e) { avisar(e.message, true); }
  }
  async function reabrirIntimacao(x, depois) {
    try { await api('intimacoes.tratar', { id: x.id, acao: 'reabrir' }); avisar('Intimação voltou para "Para resolver".'); depois && depois(); } catch (e) { avisar(e.message, true); }
  }

  function linhaCaixa(x) {
    const s = x.sug || {}, aberta = x.status === 'nao', rec = String(x.recebido_em || '');
    const abrir = () => { location.hash = x.so_prazo ? '#/prazo/' + encodeURIComponent(x.prazo_id) : '#/intimacao/' + encodeURIComponent(x.id); }; // 8.70: prazo sem intimação abre o prazo
    const sug = !aberta ? null : s.so_historico
      ? h('div', { class: 'cx-sug cx-sug-ciencia' }, s.outra_parte ? 'Para a outra parte — basta concluir' : 'Só ciência — basta concluir')
      : h('div', { class: 'cx-sug', title: 'Sugestão do painel (confira antes de confirmar)' }, h('span', { class: 'cx-ia' }, '✨'),
        s.prazo && !s.prazo.ato ? 'Prazo ' + (s.prazo.fatal ? 'até ' + dataBR(s.prazo.fatal).slice(0, 5) : 'a definir') : (s.rotulo || 'Ver o ato'),
        s.n_tarefas ? ` + ${s.n_tarefas} tarefa${s.n_tarefas > 1 ? 's' : ''}` : '',
        h('span', { class: 'cx-conf ' + confCls(s.confianca || 0), title: 'Confiança da sugestão' }, (s.confianca || 0) + '%'));
    const feito = aberta ? null : h('div', { class: 'cx-feito' + (x.status === 'descartada' || x.status === 'nao_feita' ? ' desc' : '') },
      x.status === 'nao_feita' ? [h('span', { class: 'cx-naofeita' }, 'Descartada · o dia passou'), ' ', h('small', {}, x.tratada_por ? String(x.tratada_por).replace(/^robô \(não feita: |\)$/g, '') : 'o prazo venceu sem ser resolvida')] : x.status === 'descartada' ? 'Descartada' : 'Resolvida' + (ROT_TRAT[x.tratamento] ? ' · ' + ROT_TRAT[x.tratamento] : ''),
      x.tratada_por && x.status !== 'nao_feita' ? ' · ' + primeiroNome(x.tratada_por) : '', x.tratada_em ? ' · ' + diaHoraSP(x.tratada_em) : '');
    return h('div', { class: 'cx-item' + (aberta ? '' : ' feita'), tabindex: '0', role: 'link', onclick: abrir, onkeydown: ev => { if (ev.key === 'Enter') abrir(); } },
      (() => { // 8.58.7 (pedido da usuária): em destaque a data FINAL do prazo; a data em que chegou fica pequena embaixo
        const fat = s.prazo && !s.prazo.ato && s.prazo.fatal && !s.so_historico ? s.prazo.fatal : '';
        return h('div', { class: 'cx-quando' + (fat ? ' com-prazo' : '') }, h('span', { class: 'cx-q-rot' }, fat ? 'prazo final' : s.so_historico ? 'sem prazo' : 'prazo'),
          h('b', {}, fat ? dataBR(fat).slice(0, 5) : '—'), h('span', { class: 'cx-fonte' }, 'chegou ' + (rec ? dataBR(rec.slice(0, 10)).slice(0, 5) : '—')), h('span', { class: 'cx-fonte' }, x.fonte || '')); })(),
      h('div', { class: 'cx-oque' },
        h('div', { class: 'cx-l1' }, h('span', { class: 'ix-cli' }, x.cliente || 'Cliente a identificar'), s.rotulo ? h('span', { class: 'cx-ato' + (s.ato === 'nada' || s.ato === 'ciencia' ? ' nada' : '') }, s.rotulo) : null),
        h('div', { class: 'ix-proc' }, x.numero || '', x.tribunal ? ' · ' + x.tribunal : '', x.gmail ? ' · ' : '', seloGmail(x.gmail)),
        h('div', { class: 'cx-txt' }, String(x.resumo_ia || x.movimento || x.texto || '').replace(/^⚠[^.]*\.\s*/, '').slice(0, 220))),
      h('div', { class: 'cx-lado' }, sug || feito,
        h('div', { class: 'ix-resp' }, x.responsavel ? h('span', {}, h('span', { class: 'quem-ini mini' }, iniciais(x.responsavel_nome || x.responsavel)), ' ', primeiroNome(x.responsavel_nome || x.responsavel)) : h('span', { class: 'ix-sem' }, 'sem responsável'))),
      h('div', { class: 'cx-acoes', onclick: ev => ev.stopPropagation() },
        aberta && x.so_prazo ? botao('Resolver', abrir, 'mini') : aberta ? [botao('Resolver', abrir, 'mini'), h('details', { class: 'cb-mais' }, h('summary', { 'aria-label': 'Mais ações', title: 'Concluir, descartar…' }, '⋯'),
          h('div', { class: 'cb-mais-menu' }, h('div', { class: 'mini-acoes' }, botao('✓ Concluir sem fazer nada', () => concluirIntimacao(x, rota), 'mini sec'), botao('Descartar', () => dialogoDescartar(x, rota), 'mini sec cx-desc'),
            x.processo_id ? h('a', { class: 'btn mini sec', href: '#/processo/' + x.processo_id }, 'Ver o processo') : null)))]
          : x.status === 'tratada' && !x.ok_em ? [sessao.usuario.pode.usuarios ? botao('✓ OK', async ev => { ev.currentTarget.disabled = true; try { await api('trabalho.ok', { itens: [{ tipo: 'intimacao', id: x.id }] }); avisar('OK: a intimação saiu da lista.'); rota(); } catch (e) { avisar(e.message, true); } }, 'mini') : h('span', { class: 'cx-esp-ok' }, 'esperando o OK'), botao('Reabrir', () => reabrirIntimacao(x, rota), 'mini sec')]
          : botao('Reabrir', () => reabrirIntimacao(x, rota), 'mini sec')));
  }

  /* 8.58.6 (pedido da usuária): Recebidas em 4 partes — Resolver hoje (o prazo do painel é hoje, ou sem prazo) · Próximos dias (do dia
     seguinte em diante, por dia) · Resolvidas · aguardando o OK (a administração dá o OK e a intimação sai do sistema) · Descartadas (o dia
     passou sem resolver, ou descartadas à mão). O filtro de tribunal (no topo) vale aqui também. */
  async function corpoCaixa(params, ir, extra) {
    const LEG_ST = { nao: 'hoje', nao_hoje: 'hoje', tratadas_hoje: 'aguardando_ok', tratadas: 'aguardando_ok', descartadas_hoje: 'descartadas_todas', descartadas: 'descartadas_todas', nao_feitas: 'descartadas_todas' };
    const st0 = params.get('st') || 'hoje', st = ['hoje', 'proximos', 'aguardando_ok', 'descartadas_todas', 'todas'].includes(st0) ? st0 : (LEG_ST[st0] || 'hoje');
    const minhas = params.get('minhas') === '1', busca = (params.get('q') || '').trim(), dias = [7, 15, 30, 90].includes(+params.get('dias')) ? +params.get('dias') : 7;
    const sis = sisValido(params.get('sis')) ? params.get('sis') : sistemaPreferido();
    const admin = !!sessao.usuario.pode.usuarios;
    let r = await api('intimacoes.caixa', { status: st, busca, minhas: minhas ? 1 : '', dias, limite: 400 });
    // 8.68 (pedido da usuária): "Para resolver" junta hoje, amanhã, depois de amanhã… numa lista só, por dia
    if (st === 'hoje' && r.placar && r.placar.hoje !== undefined) {
      try { const r2 = await api('intimacoes.caixa', { status: 'proximos', busca, minhas: minhas ? 1 : '', dias, limite: 400 }); r = Object.assign({}, r, { lista: (r.lista || []).concat(r2.lista || []) }); } catch (e) { /* fica só hoje */ }
    }
    // servidor ainda na versão anterior (não conhece as 4 partes): a tela separa sozinha a partir da lista completa
    if (!r.placar || r.placar.hoje === undefined) {
      const tudo = await api('intimacoes.caixa', { status: 'todas', busca, minhas: minhas ? 1 : '', dias: 60, limite: 400 });
      const hj = hojeISO(), corte = isoSoma(hj, -dias), fat = x => (x.sug && x.sug.prazo && !x.sug.prazo.ato && x.sug.prazo.fatal) || '';
      const dia = x => String(x.tratada_em || '').slice(0, 10) || hj;
      const G = { hoje: x => x.status === 'nao' && !(fat(x) > hj), proximos: x => x.status === 'nao' && fat(x) > hj,
        aguardando_ok: x => x.status === 'tratada' && x.ok_em === '' && dia(x) >= isoSoma(hj, -30),
        descartadas_todas: x => (x.status === 'descartada' || x.status === 'nao_feita') && dia(x) >= corte, todas: x => true };
      const l = tudo.lista || [];
      r = Object.assign({}, tudo, { lista: l.filter(st === 'hoje' ? (x => G.hoje(x) || G.proximos(x)) : G[st]), placar: { hoje: l.filter(G.hoje).length, proximos: l.filter(G.proximos).length, aguardando_ok: l.filter(G.aguardando_ok).length,
        descartadas7: l.filter(x => (x.status === 'descartada' || x.status === 'nao_feita') && dia(x) >= isoSoma(hj, -7)).length } });
    }
    const P = r.placar || {};
    return caixaD3({ r, st, P, params, ir, admin, sis, busca, minhas, dias, extra: extra || {} });
  }

  /* ================================================================================================================
     8.77 INTIMAÇÕES — Design 3 aprovado pela usuária (09/12/2026): "o 3, com a linha do 1 na lista da esquerda: nome do cliente, número
     pequeno embaixo, resumo de 1–2 palavras e prazo final". Lista à esquerda; ao clicar, o painel da direita mostra o que o PORTAL diz, o que
     o DJEN diz, a explicação da IA juntando os dois, as tarefas e os botões na ordem 1 · Fazer → 2 · Feito (vai para o OK). "▶ Resolver em
     sequência" passa de uma em uma. Em tela menor (≤ 1100 px) o painel abre por cima da lista.
     ================================================================================================================ */
  const DIA_CURTO = d => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  /** O texto da intimação do portal pode trazer junto o do DJEN/e-mail ("— Do DJEN (publicação de 04/12/2026): …", 8.65.2/8.76). */
  function partesDoTexto(t) {
    t = String(t || '');
    const m = /— Do (DJEN|e-mail)([^:]*):/.exec(t);
    if (!m) return { portal: t, diario: '', deQuem: '', data: '' };
    return { portal: t.slice(0, m.index).trim(), diario: t.slice(m.index + m[0].length).trim(), deQuem: m[1], data: (/(\d{2}\/\d{2})\/\d{4}/.exec(m[2]) || [])[1] || '' };
  }
  /** A frase da intimação ("fica a parte autora intimada para…"), com acentos e maiúsculas do original. */
  function fraseDoAto(t) {
    const tx = String(t || '').replace(/\s+/g, ' ').trim(); if (!tx) return '';
    const i = tx.search(/\b(intimad|citad|notificad|cientificad)/i);
    if (i < 0) return tx.slice(0, 200) + (tx.length > 200 ? '…' : '');
    const b = tx.lastIndexOf('. ', i), ini = b < 0 ? Math.max(0, i - 160) : Math.max(b + 2, i - 160);
    const e = tx.indexOf('. ', i), fim = e < 0 ? Math.min(tx.length, i + 240) : Math.min(e + 1, i + 240);
    return (ini > 0 && b < 0 ? '…' : '') + tx.slice(ini, fim).trim() + (fim < tx.length && e < 0 ? '…' : '');
  }
  /** O que o eproc/PJe mostra (textoEproc_ no servidor): "Ato: …" e "Prazo: …". */
  function oQuePortalDiz(pt) {
    const ato = ((/Ato:\s*([^\n]+)/.exec(pt) || [])[1] || '').replace(/\.$/, '');
    const pz = ((/Prazo:\s*([^\n]+)/.exec(pt) || [])[1] || '').replace(/\s*\(data final mostrada pelo [^)]*\)/, '').replace(/\.$/, '');
    return [ato, pz].filter(Boolean).join(' · ');
  }
  const semDjenNaDesc = t => String(t || '').replace(/\s*·\s*pelo DJEN:.*$/, '').replace(/^ATO NÃO IDENTIFICADO \(PROVISÓRIO\):?\s*/i, 'Ato não identificado: ').trim();
  const limpaIA = t => String(t || '').replace(/^⚠[^.]*\.\s*/, '').trim();

  function caixaD3({ r, st, P, params, ir, admin, sis, busca, minhas, dias, extra }) {
    const hoje = hojeISO(), amanha = isoSoma(hoje, 1);
    const prazosMap = {}; (extra.prazos || []).forEach(z => { prazosMap[z.id] = z; });
    const portais = Array.isArray(r.portais) ? r.portais : [];
    const cobrePor = {}; portais.filter(q => q.ok).forEach(q => (q.cobre || [q.sigla]).forEach(t => { cobrePor[t] = q.nome; }));
    const aba = st === 'aguardando_ok' ? 'ok' : st === 'descartadas_todas' ? 'desc' : st === 'todas' ? 'todas' : 'int';
    const pzDe = x => { const s = x.sug || {}; if (x.so_prazo) return Object.assign({}, prazosMap[x.prazo_id] || {}, s.prazo || {});
      return s.prazo && !s.prazo.ato ? Object.assign({}, prazosMap[s.prazo.id] || {}, s.prazo) : null; };
    const fatalDe = x => { const z = pzDe(x), s = x.sug || {}; return z && z.fatal && !s.so_historico ? z.fatal : ''; };
    const diaDe = x => { const f = fatalDe(x); return f && f > hoje ? f : hoje; };
    // ---- a lista da aba, já com o filtro do portal e (em Intimações) a partir do dia escolhido ----
    const daAba = (r.lista || []);
    const doTrib = x => filtroSisOk({ sistema: x.fonte, tribunal: x.tribunal || tribunalPeloNumero(x.numero), numero: x.numero }, sis);
    const diasCom = [...new Set(daAba.filter(doTrib).map(diaDe))].sort();
    const desde0 = /^\d{4}-\d{2}-\d{2}$/.test(params.get('desde') || '') ? params.get('desde') : hoje;
    const desde = aba === 'int' && desde0 > hoje ? desde0 : hoje;
    let lista = daAba.filter(doTrib);
    if (aba === 'int') lista = lista.filter(x => x.status === 'nao' && diaDe(x) >= desde)
      .sort((a, b) => diaDe(a) < diaDe(b) ? -1 : diaDe(a) > diaDe(b) ? 1 : (fatalDe(a) || '9') < (fatalDe(b) || '9') ? -1 : (a.recebido_em < b.recebido_em ? 1 : -1));
    else lista = lista.slice().sort((a, b) => String(b.tratada_em || b.recebido_em) < String(a.tratada_em || a.recebido_em) ? -1 : 1);
    if (aba === 'int') guardarFilaCaixa(lista.map(x => x.id).filter(id => !/^Z:/.test(id)));

    // ---- quadrados de cima (Intimações · Esperando OK · Descartadas) + busca ----
    const ABAS = [['int', 'Intimações', (P.hoje || 0) + (P.proximos || 0), '', 'para resolver'], ['ok', 'Esperando OK', P.aguardando_ok || 0, 'aguardando_ok', admin ? 'dê o seu OK' : 'a administração confere'],
      ['desc', 'Descartadas', P.descartadas7 || 0, 'descartadas_todas', 'últimos 7 dias']];
    const numAba = {};
    /** o número do quadrado muda na hora quando a intimação sai de uma aba e vai para outra */
    const somarAba = (k, n) => { const el = numAba[k]; if (el) el.textContent = String(Math.max(0, (+el.textContent || 0) + n)); };
    const quadrados = h('div', { class: 'ixp-topo' },
      h('div', { class: 'ixp-abas', role: 'tablist' }, ABAS.map(([k, rot, n, stK, sub]) => h('button', { type: 'button', role: 'tab', class: 'ixp-aba' + (aba === k ? ' ativa' : ''), 'aria-selected': String(aba === k),
        onclick: () => ir({ parte: '', ver: '', st: stK, desde: '', pg: '', dia: '' }) }, numAba[k] = h('b', {}, String(n)), h('span', {}, rot), h('small', {}, sub)))),
      h('input', { type: 'search', class: 'ixp-busca', placeholder: 'Cliente ou nº do processo', value: busca, 'aria-label': 'Buscar', onchange: e => ir({ q: e.target.value.trim() }) }));

    // ---- faixa de cima da linha dourada: data · portal · leitura dos robôs · ▶ Resolver em sequência ----
    const tituloDesde = desde === hoje ? 'Hoje · ' + new Date(hoje + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' })
      : 'A partir de ' + new Date(desde + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
    const antes = diasCom.filter(d => d < desde && d >= hoje).pop(), depois = diasCom.find(d => d > desde);
    const navData = aba === 'int' ? h('div', { class: 'ixp-dia' },
      h('button', { type: 'button', class: 'ixp-seta', 'aria-label': 'Dia anterior', disabled: desde <= hoje, onclick: () => ir({ desde: antes && antes > hoje ? antes : '' }) }, '‹'),
      h('b', {}, tituloDesde),
      h('button', { type: 'button', class: 'ixp-seta', 'aria-label': 'Próximo dia com intimação', disabled: !depois, onclick: () => depois && ir({ desde: depois }) }, '›'),
      desde > hoje ? h('button', { type: 'button', class: 'link', onclick: () => ir({ desde: '' }) }, 'voltar para hoje') : null) : null;
    // portal: "Todos os portais", cada tribunal com prazo aqui (com o nome do portal quando o robô lê o portal; senão "pelo DJEN")
    const cont = {}; daAba.forEach(x => { const t = tribunalDe({ tribunal: x.tribunal, numero: x.numero }); if (t !== '?') cont[t] = (cont[t] || 0) + 1; });
    const tribs = Object.keys(cont).sort((a, b) => cont[b] - cont[a] || a.localeCompare(b));
    if (/^t:/.test(sis) && !cont[sis.slice(2)]) tribs.push(sis.slice(2));
    const rotTrib = t => (cobrePor[t] ? cobrePor[t] + (cobrePor[t].indexOf(t) < 0 ? ' (' + t + ')' : '') : t + ' (pelo DJEN)') + ' · ' + (cont[t] || 0);
    const selPortal = h('select', { class: 'ixp-sel', 'aria-label': 'Portal', onchange: e => { const v = e.target.value; try { localStorage.setItem('prazos_sistema', v); } catch (x) { /* ok */ } ir({ sis: v === 'todos' ? '' : v, desde: '' }); } },
      h('option', { value: 'todos', selected: sis === 'todos' }, 'Todos os portais · ' + daAba.length),
      !/^t:|^todos$/.test(sis) ? h('option', { value: sis, selected: true }, (SISTEMAS.find(q => q[0] === sis) || [, sis])[1]) : null,
      tribs.map(t => h('option', { value: 't:' + t, selected: sis === 't:' + t }, rotTrib(t))));
    const statusRobos = (() => {
      const robo = extra.robo || {}, dj = robo.djen || {}, util = ![0, 6].includes(new Date().getDay()), ag = Date.now();
      const hm = iso => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).replace(':00', 'h').replace(':', 'h').replace(/^0/, '');
      const quandoTxt = iso => !iso ? 'sem leitura' : String(diaSP(iso)) === hoje ? 'hoje às ' + hm(iso) : 'em ' + dataBR(diaSP(iso)).slice(0, 5) + ' às ' + hm(iso);
      // TRT12 bloqueia a lista para servidores (vai pelo DJEN): portal que não leu não deixa a faixa amarela; aparece no detalhe
      const okP = portais.filter(q => q.ok), nomesRuins = [...new Set(portais.filter(q => !q.ok && !okP.some(o => o.sigla === q.sigla)).map(q => q.nome))];
      const ultP = okP.map(q => q.em).sort().pop();
      const atraso = [];
      if (!robo.ultima || robo.atrasado) atraso.push('Gmail');
      if (util && (!dj.ultima || ag - Date.parse(dj.ultima) > 26 * 3600e3)) atraso.push('DJEN');
      const partes = [ultP ? 'Portais lidos ' + quandoTxt(ultP) : null, 'DJEN ' + (dj.ultima ? quandoTxt(dj.ultima).replace(/^hoje /, '') : 'sem leitura')].filter(Boolean);
      return h('a', { class: 'ixp-robos' + (atraso.length ? ' atraso' : ''), href: '#/prazos?parte=sistema',
        title: 'Funcionamento do sistema' + (nomesRuins.length ? ' — portal sem leitura (vale o DJEN e o e-mail): ' + nomesRuins.join(', ') : '') },
        h('i', { 'aria-hidden': 'true' }), h('span', {}, atraso.length ? atraso.join(' e ') + ' atrasado' + (atraso.length > 1 ? 's' : '') + ' — ver o que fazer' : partes.join(' · ')));
    })();
    const btSeq = aba === 'int' ? h('button', { type: 'button', class: 'ixp-seq', onclick: () => { try { sessionStorage.setItem('ixp_seq', '1'); } catch (e) { /* ok */ } if (lista[0]) escolher(lista[0].id, true); } }, '▶ Resolver em sequência') : null;
    const extras = h('div', { class: 'ixp-extras' },
      aba === 'desc' || aba === 'todas' ? h('select', { class: 'ixp-sel', 'aria-label': 'Período', onchange: e => ir({ dias: e.target.value === '7' ? '' : e.target.value }) },
        [7, 15, 30, 90].map(n => h('option', { value: n, selected: n === dias }, 'últimos ' + n + ' dias'))) : null,
      h('label', { class: 'cx-check' }, h('input', { type: 'checkbox', checked: minhas, onchange: e => ir({ minhas: e.target.checked ? '1' : '' }) }), ' Só as minhas'),
      aba === 'ok' && admin && lista.length ? botao('✓ OK em todas (' + lista.length + ')', async ev => { const bt = ev.currentTarget; bt.disabled = true;
        try { const rr = await api('trabalho.ok', { itens: lista.map(x => ({ tipo: 'intimacao', id: x.id })) }); avisar('OK dado em ' + (rr.feitos || lista.length) + ' intimação(ões).'); rota(); } catch (e) { avisar(e.message, true); bt.disabled = false; } }, 'mini') : null);
    const faixa = h('div', { class: 'ixp-faixa' }, navData, selPortal, statusRobos, h('span', { class: 'ixp-esp' }), extras, btSeq);

    // ---- lista (esquerda) e painel (direita) ----
    let sel = '', emSeq = false;
    try { sel = sessionStorage.getItem('ixp_sel_' + aba) || ''; emSeq = sessionStorage.getItem('ixp_seq') === '1'; } catch (e) { /* ok */ }
    const POR = 60; let mostrando = POR;
    const ul = h('div', { class: 'ixp-lista', role: 'list' });
    const painel = h('aside', { class: 'ixp-painel', 'aria-live': 'polite' });
    const fundo = h('div', { class: 'ixp-fundo', onclick: () => fecharPainel() });
    const grade = h('div', { class: 'ixp-grade' }, ul, fundo, painel);
    const estreita = () => window.matchMedia('(max-width: 1100px)').matches;
    function fecharPainel() { grade.classList.remove('aberto'); try { sessionStorage.removeItem('ixp_seq'); } catch (e) { /* ok */ } emSeq = false; }
    const nomeResp = (x, us) => us && us === x.responsavel && x.responsavel_nome ? x.responsavel_nome : us === sessao.usuario.usuario ? sessao.usuario.nome : us;
    function linha(x) {
      const s = x.sug || {}, z = pzDe(x), fat = fatalDe(x);
      const fazendo = z && z.etapa === 'fazendo';
      let quando, quandoSub, cor = '';
      if (aba === 'int') { quando = fat ? dataBR(fat).slice(0, 5) : '—'; quandoSub = fat ? (fat === hoje ? 'hoje' : fat < hoje ? 'venceu' : fat === amanha ? 'amanhã' : DIA_CURTO(fat)) : s.so_historico ? 'sem prazo' : 'a definir';
        cor = fat && fat <= hoje ? ' venc' : fat === amanha ? ' amanha' : ''; }
      else { const d = diaSP(x.tratada_em || x.recebido_em); quando = d ? dataBR(d).slice(0, 5) : '—'; quandoSub = aba === 'ok' ? 'feito' : x.status === 'nao_feita' ? 'o dia passou' : 'descartada'; }
      const chip = s.so_historico ? (s.outra_parte ? 'Outra parte' : s.ato === 'nada' ? 'Nada a fazer' : 'Só ciência') : (s.rotulo || (x.so_prazo ? 'Prazo' : 'Ver o ato'));
      const sub = aba === 'int' ? (fazendo ? h('em', { class: 'ixp-fazendo' }, 'fazendo' + (z.responsavel ? ' · ' + primeiroNome(nomeResp(x, z.responsavel)) : '')) : null)
        : h('em', {}, (x.status === 'nao_feita' ? 'baixa automática' : (x.status === 'descartada' ? 'descartada' : 'feita') + (x.tratada_por ? ' por ' + primeiroNome(String(x.tratada_por).replace(/^robô \(.*/, 'robô')) : '')));
      const el = h('button', { type: 'button', role: 'listitem', class: 'ixp-linha' + (sel === x.id ? ' sel' : ''), 'data-id': x.id, onclick: () => escolher(x.id) },
        h('span', { class: 'ixp-data' + cor }, quando, h('small', {}, quandoSub)),
        h('span', { class: 'ixp-nome' }, h('b', {}, x.cliente || 'Cliente a identificar'), h('small', {}, (x.numero || 'sem número') + (x.tribunal ? ' · ' + x.tribunal : ''), sub ? ' · ' : '', sub)),
        h('span', { class: 'ixp-chip' + (s.so_historico ? ' nada' : /audi|per[ií]cia/i.test(chip) ? ' azul' : '') }, chip));
      return el;
    }
    function desenharLista() {
      ul.replaceChildren();
      if (!lista.length) { ul.append(h('p', { class: 'ixp-vazio' }, aba === 'int' ? (desde > hoje ? 'Nada a partir deste dia.' : '✓ Nada para resolver. Tudo em dia.') : aba === 'ok' ? (admin ? '✓ Nada esperando o seu OK.' : 'Nada esperando o OK.') : 'Nenhuma descartada neste período.')); return; }
      ul.append(...lista.slice(0, mostrando).map(linha));
      if (lista.length > mostrando) ul.append(h('button', { type: 'button', class: 'ixp-mais', onclick: () => { mostrando += POR; desenharLista(); } }, 'Mostrar mais (' + (lista.length - mostrando) + ')'));
    }
    function marcarSel() { ul.querySelectorAll('.ixp-linha').forEach(b => b.classList.toggle('sel', b.dataset.id === sel)); }
    let vez = 0;
    async function escolher(id, rolar) {
      const x = lista.find(q => q.id === id); if (!x) return;
      sel = id; try { sessionStorage.setItem('ixp_sel_' + aba, id); if (sessionStorage.getItem('ixp_seq') === '1') emSeq = true; } catch (e) { /* ok */ }
      const pos = lista.indexOf(x); if (pos >= mostrando) { mostrando = pos + POR; desenharLista(); }
      marcarSel(); grade.classList.toggle('aberto', estreita()); // por cima da lista só na tela estreita
      if (rolar !== false) { const b = ul.querySelector('[data-id="' + CSS.escape(id) + '"]'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest' }); }
      const minha = ++vez;
      painel.replaceChildren(h('p', { class: 'ixp-carregando' }, 'Carregando…'));
      let det = null;
      if (!x.so_prazo) { try { det = await api('intimacoes.obter', { id: x.id }); } catch (e) { if (minha === vez) painel.replaceChildren(h('p', { class: 'erro' }, e.message), h('a', { class: 'btn sec', href: '#/intimacao/' + encodeURIComponent(x.id) }, 'Abrir a tela completa')); return; } }
      if (minha !== vez) return;
      painel.replaceChildren(...montarPainel(x, det));
      painel.scrollTop = 0;
    }
    /** A intimação saiu desta aba (feita, descartada, OK, reaberta): some da lista e o painel mostra a próxima. */
    function sair(x, para) {
      const i = lista.indexOf(x); if (i < 0) return; lista.splice(i, 1);
      somarAba(aba, -1); if (para && para !== aba) somarAba(para, 1);
      const nx = lista[i] || lista[i - 1];
      desenharLista();
      if (nx) escolher(nx.id); else { painel.replaceChildren(h('p', { class: 'ixp-vazio' }, '✓ Acabou a lista. Bom trabalho!')); sel = ''; try { sessionStorage.removeItem('ixp_seq'); } catch (e) { /* ok */ } }
    }
    const caixaInfo = (ok, tit, txt, cls) => h('div', { class: 'ixp-info' + (ok ? ' ok' : '') + (cls ? ' ' + cls : '') }, h('div', { class: 'ixp-info-tit' }, (ok ? '✓ ' : '') + tit), h('div', { class: 'ixp-info-txt' }, txt));
    function montarPainel(x, det) {
      const it = det ? det.intimacao : { id: x.id, texto: '', resumo_ia: x.resumo_ia, fonte: x.fonte, numero: x.numero, recebido_em: x.recebido_em, movimento: x.movimento };
      const s = det ? det.sugestao || {} : x.sug || {};
      const p = det ? det.processo || {} : { numero: x.numero, tribunal: x.tribunal, id: x.processo_id };
      const cli = det ? det.cliente : (x.cliente_id ? { id: x.cliente_id, nome: x.cliente } : null);
      const z0 = pzDe(x), z = z0 ? Object.assign({}, z0, s.prazo && !s.prazo.ato ? { descricao: s.prazo.descricao } : {}) : null;
      const aberto = z && SITUACOES_ABERTAS.includes(z.situacao || 'calculado');
      const fat = fatalDe(x);
      let ia = {}; try { ia = JSON.parse(it.ia_dados || '{}') || {}; } catch (e) { /* ok */ }
      const trib = tribunalDe({ tribunal: p.tribunal || x.tribunal, numero: x.numero });
      const intimPortal = /painel do advogado|\(portal\)/.test(it.fonte || '');
      const prazoPortal = z && /vinculado ao (eproc|PJe)/.test(z.origem || '');
      const pt = partesDoTexto(it.texto);
      const nomePortal = cobrePor[trib] || String(intimPortal ? it.fonte : (z && z.origem) || '').replace(/^vinculado ao /, '').replace(/\s*\((painel do advogado|portal)\)/, '').trim();
      // o PORTAL diz
      let boxPortal;
      if (intimPortal) boxPortal = caixaInfo(true, 'O portal diz (' + nomePortal + ')', oQuePortalDiz(pt.portal) || semDjenNaDesc(z && z.descricao) || 'Intimação lida no portal.');
      else if (prazoPortal) boxPortal = caixaInfo(true, 'O portal diz (' + nomePortal + ')', [semDjenNaDesc(z.descricao), z.dias ? z.dias + ' dias ' + (z.contagem === 'corridos' ? 'corridos' : 'úteis') : '', z.fatal ? 'fim ' + dataBR(z.fatal).slice(0, 5) : ''].filter(Boolean).join(' · '));
      else boxPortal = caixaInfo(false, 'Portal', cobrePor[trib] ? 'O ' + cobrePor[trib] + ' ainda não mostrou este ato.' : trib !== '?' ? 'O ' + trib + ' não é lido pelo portal: vale o texto do DJEN e do e-mail do tribunal.' : 'Sem leitura do portal para este processo.');
      // o DJEN diz
      let djTxt = pt.diario, djData = pt.data, djDe = pt.deQuem;
      if (!djTxt && /DJEN/i.test(it.fonte || '') && it.texto) { djTxt = it.texto; djData = dataBR(diaSP(it.recebido_em) || hoje).slice(0, 5); djDe = 'DJEN'; }
      const djDesc = (/pelo DJEN:\s*[“"]([^”"]+)[”"]/.exec((z && z.descricao) || '') || [])[1];
      let boxDjen;
      if (djTxt) boxDjen = caixaInfo(true, (djDe === 'e-mail' ? 'O e-mail do tribunal diz' : 'O DJEN diz') + (djData ? ' (' + djData + ')' : ''), '“' + fraseDoAto(djTxt) + '”');
      else if (djDesc) boxDjen = caixaInfo(true, 'O DJEN diz', '“' + djDesc + '”');
      else if (!intimPortal && it.texto) boxDjen = caixaInfo(true, 'O e-mail do tribunal diz', '“' + fraseDoAto(it.texto) + '”');
      else boxDjen = caixaInfo(false, 'DJEN', 'O DJEN ainda não publicou este ato. O robô junta o texto quando chegar' + (it.movimento && !intimPortal ? '. Aviso do tribunal: ' + String(it.movimento).slice(0, 140) : '.'));
      // a IA explica (juntando os dois)
      const aviso = /^⚠/.test(it.resumo_ia || '') ? (String(it.resumo_ia).match(/^⚠[^.]*\./) || [''])[0] : '';
      const djDias = (/o DJEN fala em (\d+) dias/.exec((z && z.observacoes) || '') || [])[1];
      const coer = boxPortal.classList.contains('ok') && boxDjen.classList.contains('ok') && (intimPortal || prazoPortal)
        ? (djDias ? '⚠ O DJEN fala em ' + djDias + ' dias; vale a data do portal' + (fat ? ' (' + dataBR(fat).slice(0, 5) + ')' : '') + '.' : 'O DJEN não muda a data: vale a do portal' + (fat ? ' (' + dataBR(fat).slice(0, 5) + ')' : '') + '.') : '';
      const iaTxt = h('div', { class: 'ixp-ia-txt' });
      const pintarIA = resumo => {
        const nada = s.nada || (s.so_historico ? (s.outra_parte ? 'A intimação é para a outra parte: não há prazo para o escritório. É só concluir.' : 'É só para ciência: não há o que fazer além de concluir.') : '');
        const prov = ia.providencia || s.providencia || '';
        iaTxt.replaceChildren(
          h('p', {}, nada || limpaIA(resumo) || limpaIA(ia.resumo) || 'Ainda não li esta intimação. Aperte "Pedir à IA" (quando o tribunal manda só o PDF, abra o documento no sistema do tribunal).'),
          !nada && prov ? h('p', {}, h('b', {}, 'Fazer: '), prov) : null,
          coer ? h('p', { class: djDias ? 'ixp-ia-alerta' : 'ixp-ia-ok' }, coer) : null,
          aviso ? h('p', { class: 'ixp-ia-alerta' }, aviso) : null);
      };
      pintarIA(it.resumo_ia);
      const btIA = !det ? null : h('button', { type: 'button', class: 'ixp-ia-bt', onclick: async () => { btIA.disabled = true; btIA.textContent = 'lendo…';
        try { const rr = await api('ia.resumirIntimacao', { id: it.id }); it.resumo_ia = rr.resumo_ia || ''; pintarIA(it.resumo_ia); x.resumo_ia = it.resumo_ia; btIA.textContent = '⚡ Ler de novo'; }
        catch (e) { avisar(e.message, true); btIA.textContent = '⚡ Pedir à IA'; } finally { btIA.disabled = false; } } }, it.resumo_ia ? '⚡ Ler de novo' : '⚡ Pedir à IA');
      const boxIA = h('div', { class: 'ixp-ia' }, h('div', { class: 'ixp-ia-cab' }, h('span', {}, '⚡ A IA explica'), btIA), iaTxt);
      // tarefas
      const tarefas = ((det && det.pendentes) || []).filter(q => q.tipo === 'tarefa').slice(0, 5);
      const sugeridas = aba === 'int' && aberto && z.etapa !== 'fazendo' ? (s.tarefas || []) : [];
      const marcas = sugeridas.map(t => { const c = h('input', { type: 'checkbox', checked: true }); c._t = t; return c; });
      const nomeEq = us => { const q = ((det && det.equipe) || []).find(e => e.usuario === us); return q ? q.nome : us || ''; };
      const boxTar = tarefas.length || sugeridas.length ? h('div', { class: 'ixp-tar' },
        tarefas.length ? [h('div', { class: 'ixp-sub' }, 'Tarefas já criadas'), h('ul', {}, tarefas.map(t => h('li', {}, '☐ ', t.titulo, h('small', {}, [primeiroNome(nomeEq(t.responsavel)), t.data ? (t.data === hoje ? 'hoje' : dataBR(t.data).slice(0, 5)) : ''].filter(Boolean).join(', ').replace(/^(.)/, ' — $1')))))] : null,
        sugeridas.length ? [h('div', { class: 'ixp-sub' }, 'O painel cria no “Fazer”'), h('ul', {}, sugeridas.map((t, n) => h('li', {}, h('label', {}, marcas[n], ' ', t.titulo, h('small', {}, ' — ' + primeiroNome(nomeEq(t.responsavel)) + (t.vence_em ? ', ' + (t.vence_em === hoje ? 'hoje' : dataBR(t.vence_em).slice(0, 5)) : ''))))))] : null) : null;
      // botões na ordem
      const fazendo = z && z.etapa === 'fazendo';
      const parar = fn => async ev => { const b = ev.currentTarget; b.disabled = true; try { await fn(b); } catch (e) { avisar(e.message, true); } finally { if (b.isConnected) b.disabled = false; } };
      const fazer = parar(async () => {
        if (!z || !z.id) { location.hash = '#/intimacao/' + encodeURIComponent(x.id); return; }
        await api('tarefas.mover', { tipo: 'prazo', id: z.id, etapa: 'fazendo' });
        let n = 0;
        for (const c of marcas.filter(m => m.checked)) {
          const t = c._t;
          await api('tarefas.salvar', { tarefa: { titulo: t.titulo, responsavel: t.responsavel || '', vence_em: t.vence_em || '', processo_id: p.id || '', cliente_id: (cli && cli.id) || '',
            prioridade: t.prioridade || 'normal', categoria: t.categoria || '', descricao: 'Da intimação de ' + dataBR(diaSP(it.recebido_em) || hoje) + ' (' + String(it.movimento || '').slice(0, 80) + ')\n[prep:' + it.id + ']' } });
          n++;
        }
        const resp = z.responsavel || sessao.usuario.usuario;
        [prazosMap[z.id], x.sug && x.sug.prazo].forEach(o => { if (o) { o.etapa = 'fazendo'; o.responsavel = o.responsavel || resp; } });
        if (x.so_prazo) prazosMap[x.prazo_id] = Object.assign(prazosMap[x.prazo_id] || {}, { etapa: 'fazendo', responsavel: resp });
        avisar('Em andamento' + (n ? ' — ' + n + ' tarefa(s) criada(s)' : '') + '. Quando terminar, aperte “2 · Feito”.');
        desenharLista(); escolher(x.id, false);
      });
      const feito = parar(async () => {
        if (z && z.id && aberto) {
          const q = await escolherQuem('Feito: ' + (cli ? cli.nome : x.numero), () => {
            const inp = h('input', { type: 'text', maxlength: 200, placeholder: 'Nº do protocolo, link do PJe/eproc ou "protocolado no eproc em 10/12"' });
            const w = h('label', { class: 'campo largo' }, h('span', {}, 'Comprovante do protocolo (recomendado)'), inp); w.valor = () => inp.value.trim(); return w; });
          if (!q) return;
          await api('trabalho.conferir', { tipo: 'prazo', id: z.id, por: q.usuario, comprovante: q.extra || '' });
        } else await api('intimacoes.tratar', { id: x.id, acao: 'concluir' });
        avisar('✓ Feito. Foi para o OK da administração.');
        sair(x, z && z.id && aberto ? 'ok' : admin ? '' : 'ok');
      });
      const concluir = parar(async () => { await api('intimacoes.tratar', { id: x.id, acao: 'concluir' }); avisar('Concluída.'); sair(x, admin ? '' : 'ok'); });
      const reabrir = parar(async () => { await api('intimacoes.tratar', { id: x.id, acao: 'reabrir' }); avisar('Voltou para Intimações.'); sair(x, 'int'); });
      const darOk = parar(async () => { await api('trabalho.ok', { itens: [{ tipo: 'intimacao', id: x.id }] }); avisar('OK dado: a intimação saiu da lista.'); sair(x); });
      const pos = lista.indexOf(x), prox = lista[pos + 1];
      const btProx = prox ? botao('Próxima ›', () => escolher(prox.id), 'sec ixp-prox') : null;
      let botoes;
      if (aba === 'int') {
        const passo1 = !z || !aberto ? (s.so_historico ? null : botao('1 · Fazer', fazer, ''))
          : fazendo ? h('span', { class: 'ixp-passo-ok' }, '✓ 1 · Fazendo' + (z.responsavel ? ' · ' + primeiroNome(nomeResp(x, z.responsavel)) : '')) : botao('1 · Fazer', fazer, '');
        const passo2 = s.so_historico && !(z && aberto) ? botao('✓ Ciente — concluir', concluir, '') : botao('2 · Feito (vai para o OK)', feito, fazendo || !passo1 ? '' : 'sec');
        botoes = [passo1, passo2,
          z && z.id && !s.outra_parte && !x.so_prazo ? h('button', { type: 'button', class: 'btn sec', onclick: () => dialogoAvisoCliente(z.id, { telefone: cli && cli.telefone, cliente: cli && cli.nome, numero: x.numero, tipo: s.rotulo || '' }) }, '✨ Avisar o cliente') : null,
          x.so_prazo ? null : botao('Descartar', () => dialogoDescartar(Object.assign({}, x, { sug: s, cliente: cli && cli.nome }), () => sair(x, 'desc')), 'sec ixp-desc')];
      } else if (aba === 'ok') botoes = [admin ? botao('✓ OK', darOk, '') : h('span', { class: 'ixp-passo-ok' }, 'Esperando o OK da administração'), botao('Reabrir', reabrir, 'sec')];
      else botoes = [botao('Reabrir', reabrir, 'sec')];
      // cabeçalho
      const docPend = z && docPendente(z);
      const rotPrazo = !fat ? '' : docPend ? 'Consultar o tribunal até' : intimPortal || prazoPortal ? 'Prazo final (portal)' : djTxt || djDesc ? 'Prazo final (pelo DJEN)' : 'Prazo final (calculado)';
      const cab = h('div', { class: 'ixp-cab' },
        h('div', { class: 'ixp-quem' }, cli ? h('a', { href: '#/cliente/' + cli.id }, cli.nome) : h('b', {}, x.cliente || 'Cliente a identificar'),
          h('small', {}, [p.numero || x.numero, p.orgao, z && z.responsavel ? primeiroNome(nomeResp(x, z.responsavel)) : x.responsavel_nome ? primeiroNome(x.responsavel_nome) : ''].filter(Boolean).join(' · '))),
        fat ? h('div', { class: 'ixp-fatal' + (fat <= hoje ? ' venc' : docPend ? ' conf' : '') }, h('small', {}, rotPrazo),
          h('b', {}, dataBR(fat).slice(0, 5) + ' · ' + (fat === hoje ? 'hoje' : fat < hoje ? 'venceu' : fat === amanha ? 'amanhã' : DIA_CURTO(fat)))) : null);
      const seqInfo = emSeq && aba === 'int' ? h('div', { class: 'ixp-seqinfo' }, h('span', {}, '▶ Em sequência: ' + (pos + 1) + ' de ' + lista.length),
        h('button', { type: 'button', class: 'link', onclick: () => { try { sessionStorage.removeItem('ixp_seq'); } catch (e) { /* ok */ } emSeq = false; seqInfo.remove(); } }, 'parar')) : null;
      const texto = it.texto ? h('details', { class: 'ixp-texto' }, h('summary', {}, 'Ver o texto inteiro'), marcarTrecho(it.texto, ia.trecho)) : null;
      return [
        h('button', { type: 'button', class: 'ixp-fechar', 'aria-label': 'Fechar', onclick: () => fecharPainel() }, '×'), seqInfo,
        cab, h('div', { class: 'ixp-duas' }, boxPortal, boxDjen), boxIA, boxTar,
        h('div', { class: 'ixp-acoes' }, ...botoes.filter(Boolean), h('span', { class: 'ixp-esp' }), btProx),
        h('div', { class: 'ixp-links' }, h('a', { href: x.so_prazo ? '#/prazo/' + encodeURIComponent(x.prazo_id) : '#/intimacao/' + encodeURIComponent(x.id) }, 'Abrir a tela completa'),
          p.id ? h('a', { href: '#/processo/' + p.id }, 'Ver o processo') : null, acessoTribunal(p.numero || x.numero)),
        texto];
    }
    desenharLista();
    // abre a escolhida (ou, na tela larga, a primeira); a tela estreita só abre o painel no clique
    const inicial = estreita() && !emSeq ? null : (lista.find(q => q.id === sel) || lista[0]);
    if (inicial) setTimeout(() => escolher(inicial.id, false), 0);
    else painel.replaceChildren(h('p', { class: 'ixp-vazio' }, lista.length ? 'Escolha uma intimação na lista.' : ''));
    const EXPL = { ok: admin ? 'O que a equipe fez. Dê o OK: a intimação sai do sistema (continua no histórico do processo).' : 'O que já foi feito e espera o OK da administração.',
      desc: 'Intimações cujo prazo passou sem serem resolvidas aqui, e as descartadas à mão. O PRAZO de cada uma continua valendo na regra dele.', todas: 'Tudo o que chegou no período.' };
    const out = [EXPL[aba] ? h('p', { class: 'cx-expl' }, EXPL[aba]) : null, grade,
      h('p', { class: 'ix-rodape' }, 'Intimação com o prazo vencido sem ser resolvida vai sozinha para Descartadas (o prazo continua valendo na regra dele). ',
        h('a', { href: '#/prazos?parte=execucao' }, 'Prazos em execução por pessoa →'))].filter(Boolean);
    out.placar = P; out.barra = h('div', { class: 'ixp-barra' }, quadrados, faixa);
    return out;
  }

  /* ---- Andamentos importantes (sentença, acórdão, citação, alvará, audiência, perícia, acordo, penhora…) ---- */
  async function corpoImportantes(params, ir) {
    const dias = [7, 15, 30, 60].includes(+params.get('dias')) ? +params.get('dias') : 15, todos = params.get('vistos') === '1', minhas = params.get('minhas') === '1';
    const r = await api('andamentos.importantes', { dias, minhas: minhas ? 1 : '' });
    const lista = (r.lista || []).filter(x => todos || !x.visto_em);
    const ROT = [...new Set((r.lista || []).map(x => x.rotulo))].sort();
    const so = params.get('rot') || '';
    const vis = so ? lista.filter(x => x.rotulo === so) : lista;
    const marcar = async chaves => { try { await api('andamentos.visto', { chaves }); avisar(chaves.length > 1 ? chaves.length + ' andamentos marcados como vistos.' : 'Marcado como visto.'); rota(); } catch (e) { avisar(e.message, true); } };
    const porDia = {};
    vis.forEach(x => { (porDia[x.dia] = porDia[x.dia] || []).push(x); });
    const linhaImp = x => {
      const abrir = () => { if (x.processo_id) location.hash = '#/processo/' + x.processo_id; };
      return h('div', { class: 'imp-item' + (x.visto_em ? ' visto' : ''), tabindex: '0', role: 'link', onclick: abrir, onkeydown: ev => { if (ev.key === 'Enter') abrir(); } },
        h('span', { class: 'imp-rot imp-' + normal(x.rotulo).replace(/[^a-z]+/g, '-') }, x.rotulo),
        h('div', { class: 'imp-oque' },
          h('div', {}, h('span', { class: 'ix-cli' }, x.cliente || 'Cliente a identificar'), h('span', { class: 'ix-proc' }, ' · ' + x.numero)),
          h('div', { class: 'cx-txt' }, x.texto),
          h('div', { class: 'ix-auto' }, '⟳ ', x.de || '', x.responsavel ? ' · ' + primeiroNome(x.responsavel_nome || x.responsavel) : '',
            x.visto_em ? ' · visto por ' + primeiroNome(x.visto_por || '') + ' em ' + dataBR(String(x.visto_em).slice(0, 10)).slice(0, 5) : '')),
        h('div', { class: 'cx-acoes', onclick: ev => ev.stopPropagation() },
          x.cliente_id ? botao(x.explicacao === 'enviada' ? '✓ Cliente avisado' : x.explicacao === 'pendente' ? '✨ Explicação pronta — revisar' : '✨ Explicar ao cliente', () => dialogoExplicar(x, rota), 'mini ' + (x.explicacao === 'pendente' ? '' : 'sec')) : null,
          x.visto_em ? null : botao('✓ Visto', () => marcar([x.chave]), 'mini sec')));
    };
    const hoje = hojeISO();
    return [h('div', { class: 'cx-filtros' },
        h('select', { 'aria-label': 'Período', onchange: e => ir({ dias: e.target.value === '15' ? '' : e.target.value }) }, [7, 15, 30, 60].map(n => h('option', { value: n, selected: n === dias }, 'últimos ' + n + ' dias'))),
        h('select', { 'aria-label': 'Tipo', onchange: e => ir({ rot: e.target.value }) }, h('option', { value: '' }, 'Todos os tipos'), ROT.map(x => h('option', { value: x, selected: x === so }, x))),
        h('label', { class: 'cx-check' }, h('input', { type: 'checkbox', checked: todos, onchange: e => ir({ vistos: e.target.checked ? '1' : '' }) }), ' Mostrar os já vistos'),
        h('label', { class: 'cx-check' }, h('input', { type: 'checkbox', checked: minhas, onchange: e => ir({ minhas: e.target.checked ? '1' : '' }) }), ' Só os meus processos'),
        vis.some(x => !x.visto_em) ? botao('✓ Marcar todos como vistos', () => marcar(vis.filter(x => !x.visto_em).map(x => x.chave)), 'mini sec') : null),
      vis.length ? h('div', { class: 'imp-lista' }, Object.keys(porDia).sort().reverse().map(d => h('section', { class: 'imp-dia' }, h('h3', {}, tituloDia(d, hoje)), porDia[d].map(linhaImp))))
        : h('p', { class: 'ini-vazio' }, todos ? 'Nenhum andamento importante neste período.' : '✓ Você já viu todos os andamentos importantes deste período.'),
      h('p', { class: 'ix-rodape' }, 'O painel separa das movimentações comuns (conclusão, juntada, remessa…) só o que muda o processo: sentença, acórdão, citação, audiência, perícia, alvará, acordo, penhora, tutela e decisões.')];
  }
  const normal = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  /* ---- Tela da intimação: o texto à esquerda, o processo à direita, a sugestão do painel e os jeitos de resolver ---- */
  function marcarTrecho(texto, trecho) {
    const el = h('div', { class: 'in-texto' });
    const t = String(texto || ''), tr = String(trecho || '').trim();
    const i = tr.length > 15 ? t.toLowerCase().indexOf(tr.toLowerCase().slice(0, 120)) : -1;
    if (i < 0) { el.textContent = t || 'Sem o texto do ato (o aviso do tribunal não traz o conteúdo). Abra o processo no sistema do tribunal.'; return el; }
    const fim = Math.min(t.length, i + tr.length);
    el.append(t.slice(0, i), h('mark', { title: 'Trecho que o painel usou' }, t.slice(i, fim)), t.slice(fim));
    return el;
  }
  /* 8.58.7 (pedido da usuária: "quero que a IA resuma o que aconteceu e o que fazer, de um jeito bonito, como se ela estivesse falando"):
     cartão com o que aconteceu, o que fazer (1–2 palavras + a providência) e o prazo final; "Ler de novo" pede outra leitura à IA. */
  function cartaoIAIntimacao(x, s, ia, aberta, p, cli, andamentos) {
    const limpa = t => String(t || '').replace(/^⚠[^.]*\.\s*/, '').trim();
    const corpo = h('div', { class: 'iaf-corpo' });
    const pintar = resumo => {
      const aconteceu = s.nada || limpa(resumo) || limpa(ia.resumo) || '';
      const nada = s.nada || s.so_historico;
      const oque = nada ? (s.nada ? 'Nada a fazer' : s.outra_parte ? 'Nada a fazer (é da outra parte)' : 'Só ciência') : (s.rotulo || 'Ver o ato');
      const prov = nada ? (s.nada ? 'É só concluir: não há prazo para o escritório.' : 'É só tomar ciência e concluir.') : (ia.providencia || s.providencia || '');
      const fatal = !nada && s.prazo && !s.prazo.ato && s.prazo.fatal ? s.prazo.fatal : '';
      // 8.58.7 (pedido da usuária: "primeiro um resumo do caso e depois a sugestão do que fazer")
      p = p || {};
      const polo = /ativo|autor|reclamante|requerente|exequente/i.test(p.polo || '') ? (/^TRT|TST/.test(p.tribunal || '') ? 'reclamante' : 'autor(a)') : /passivo|r[ée]u|reclamad|requerid|executad/i.test(p.polo || '') ? (/^TRT|TST/.test(p.tribunal || '') ? 'reclamado(a)' : 'réu/ré') : '';
      const nomeCli = cli ? primeiroNome(cli.nome) : 'O cliente';
      const caso = [nomeCli + (polo ? ' é ' + polo : '') + (p.area ? ' num processo ' + ({ 'família': 'de família', 'cível': 'cível', 'criminal': 'criminal', 'consumidor': 'do consumidor' }[p.area.toLowerCase()] || p.area.toLowerCase()) : ''),
        p.parte_contraria ? ' contra ' + String(p.parte_contraria).replace(/^[\d.\/-]+\s*/, '') : '', p.orgao ? ', na ' + String(p.orgao).split('/')[0].trim() : '', '.',
        p.fase && FASES[p.fase] ? ' Etapa: ' + FASES[p.fase] + '.' : ''].join('');
      const ult = (andamentos || []).slice(0, 3);
      corpo.replaceChildren(
        h('div', { class: 'iaf-sec' }, h('span', { class: 'iaf-rot' }, '📁 O caso'), h('p', { class: 'iaf-caso' }, caso),
          ult.length ? h('ul', { class: 'iaf-and' }, ult.map(m => h('li', {}, h('b', {}, m.d ? dataBR(m.d).slice(0, 5) : ''), ' ', String(m.n || '').slice(0, 110)))) : null),
        h('div', { class: 'iaf-sec' }, h('span', { class: 'iaf-rot' }, '📨 O que chegou'),
          h('p', { class: 'iaf-txt' }, aconteceu || 'Ainda não li esta intimação. Peça para eu ler o texto (quando o tribunal manda só o PDF, abra o documento no PJe).')),
        h('div', { class: 'iaf-linhas' },
          h('div', { class: 'iaf-l' }, h('span', {}, 'O que fazer'), h('b', { class: 'iaf-chip' + (nada ? ' nada' : '') }, oque), prov ? h('small', {}, prov) : null),
          fatal ? h('div', { class: 'iaf-l' }, h('span', {}, 'Prazo final'), h('b', { class: 'iaf-data' }, dataBR(fatal)), h('small', {}, new Date(fatal + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long' }))) : null));
    };
    pintar(x.resumo_ia);
    const ler = h('button', { type: 'button', class: 'iaf-bt', onclick: async () => { ler.disabled = true; ler.textContent = 'lendo…';
      try { const r = await api('ia.resumirIntimacao', { id: x.id }); pintar(r.resumo_ia || ''); ler.textContent = '⚡ Ler de novo'; } catch (e) { avisar(e.message, true); ler.textContent = '⚡ Pedir à IA'; } finally { ler.disabled = false; } } },
      x.resumo_ia ? '⚡ Ler de novo' : '⚡ Pedir à IA');
    return h('section', { class: 'iaf' + (s.nada || s.so_historico ? ' nada' : '') },
      h('div', { class: 'iaf-av', 'aria-hidden': 'true' }, '⚡'),
      h('div', { class: 'iaf-bolha' }, h('div', { class: 'iaf-cab' }, h('b', {}, 'A IA explica'), aberta ? ler : null), corpo,
        h('small', { class: 'iaf-pe' }, 'A IA ajuda a ler; quem decide é você. Confira sempre no tribunal.')));
  }
  async function telaIntimacao(id) {
    carregando();
    const r = await api('intimacoes.obter', { id });
    const x = r.intimacao, s = r.sugestao || {}, p = r.processo || {}, cli = r.cliente;
    const aberta = x.status === 'nao';
    const fila = filaCaixa(), pos = fila.indexOf(id), proxima = pos >= 0 ? fila[pos + 1] : fila.find(f => f !== id);
    const seguir = () => { const f2 = filaCaixa().filter(f => f !== id); guardarFilaCaixa(f2); const nx = proxima && f2.includes(proxima) ? proxima : f2[0];
      location.hash = nx ? '#/intimacao/' + encodeURIComponent(nx) : '#/prazos'; };
    const equipe = r.equipe || [];
    const nomeEquipe = us => { const q = equipe.find(e => e.usuario === us); return q ? q.nome : us || ''; };
    const selResp = (v, rot) => h('select', { 'aria-label': rot || 'Responsável' }, h('option', { value: '' }, '— sem responsável —'),
      equipe.map(q => h('option', { value: q.usuario, selected: q.usuario === v }, q.nome)));
    let ia = {}; try { ia = JSON.parse(x.ia_dados || '{}') || {}; } catch (e) { /* ok */ }
    const rec = String(x.recebido_em || '');

    // ---------- sugestão do painel ----------
    let caixaSug = null;
    if (aberta && !s.so_historico) {
      let prazoVoto = '';
      const votoPrazo = h('span', { class: 'cx-votos' });
      const desenharVoto = () => votoPrazo.replaceChildren(
        h('button', { type: 'button', class: 'cx-voto' + (prazoVoto === 'ok' ? ' sim' : ''), title: 'O prazo está certo', 'aria-pressed': String(prazoVoto === 'ok'), onclick: () => { prazoVoto = prazoVoto === 'ok' ? '' : 'ok'; desenharVoto(); } }, '👍'),
        h('button', { type: 'button', class: 'cx-voto' + (prazoVoto === 'nao' ? ' nao' : ''), title: 'Não tem prazo / o prazo está errado (o robô cancela o prazo dele e aprende)', 'aria-pressed': String(prazoVoto === 'nao'), onclick: () => { prazoVoto = prazoVoto === 'nao' ? '' : 'nao'; desenharVoto(); } }, '👎'));
      desenharVoto();
      const rejeitadas = [];
      const linhasT = h('div', { class: 'sg-tarefas' });
      const linhaT = t => {
        const tit = h('input', { type: 'text', class: 'sg-tit', value: t.titulo || '', maxlength: 140, 'aria-label': 'Tarefa', readonly: !!t.titulo });
        const resp = selResp(t.responsavel, 'Quem faz');
        const data = h('input', { type: 'date', value: t.vence_em || '', 'aria-label': 'Fazer até' });
        const usar = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Criar esta tarefa' });
        const el = h('div', { class: 'sg-t' }, usar, chipTipo(t.categoria, true), tit, resp, data,
          h('button', { type: 'button', class: 'cx-voto', title: 'Editar o texto', onclick: () => { tit.readOnly = false; tit.focus(); tit.select(); } }, '✏️'),
          h('button', { type: 'button', class: 'cx-voto', title: 'Não sugerir isso (o painel aprende)', onclick: () => { if (t.titulo) rejeitadas.push(t.titulo); el.remove(); } }, '👎'));
        el._dados = () => usar.checked && tit.value.trim() ? { titulo: tit.value.trim(), responsavel: resp.value, vence_em: data.value, categoria: t.categoria || adivinharTipo(tit.value) || 'outro', prioridade: t.prioridade || 'normal' } : null;
        return el;
      };
      (s.tarefas || []).forEach(t => linhasT.append(linhaT(t)));
      const pz = s.prazo;
      caixaSug = h('section', { class: 'sg-caixa' },
        h('div', { class: 'sg-cab' }, h('h3', {}, '✨ O que o painel sugere'), h('span', { class: 'cx-conf ' + confCls(s.confianca || 0) }, (s.confianca || 0) + '% de confiança'),
          h('span', { class: 'sg-fonte' }, s.fonte === 'ia' ? 'lido pela IA no texto' : 'modelo do escritório para ' + (s.rotulo || 'este ato'))),
        s.providencia ? h('p', { class: 'sg-prov' }, h('b', {}, 'O que pedem: '), s.providencia) : null,
        pz ? h('div', { class: 'sg-prazo' + (pz.ato ? ' ato' : '') },
          h('div', {}, h('b', {}, pz.ato ? 'Na agenda: ' : 'Prazo: '), String(pz.descricao || '').replace(/^PROVISÓRIO:?\s*/i, ''), ' — ',
            h('b', {}, pz.fatal ? dataBR(pz.fatal) : 'data a definir'), pz.dias ? ` (${pz.dias} dias ${pz.contagem === 'corridos' ? 'corridos' : 'úteis'})` : '',
            pz.fila === 'conferir' ? h('span', { class: 'tag conferir' }, 'conferir no tribunal') : null),
          pz.ato ? null : h('div', { class: 'sg-pz-acoes' }, 'Está certo?', votoPrazo, h('a', { href: '#/prazo/' + pz.id, class: 'link' }, 'abrir o prazo'))) :
          h('p', { class: 'peq' }, 'O robô não criou prazo para esta intimação. Se tiver prazo, use "Lançar prazo".'),
        s.checklist_criado ? h('p', { class: 'pje-ok' }, '✓ Checklist já criado pelo robô: ' + s.checklist_criado + ' tarefa(s) de preparação. ', h('a', { href: '#/tarefas', class: 'link' }, 'ver em Tarefas')) : null,
        h('div', { class: 'sg-sub' }, h('b', {}, s.checklist_criado ? 'Mais alguma tarefa?' : 'Tarefas de preparação'), h('span', { class: 'peq' }, s.checklist_criado ? ' — se precisar, acrescente abaixo' : ' — confira quem faz e até quando; desmarque o que não precisa')),
        linhasT,
        h('div', { class: 'acoes' }, botao('＋ Outra tarefa', () => linhasT.append(linhaT({ titulo: '', responsavel: p.responsavel, vence_em: pz && pz.fatal ? pz.fatal : '', categoria: 'outro' })), 'mini sec')),
        h('div', { class: 'sg-fim' },
          botao('✓ Confirmar e resolver', async ev => {
            const tarefas = [...linhasT.children].map(el => el._dados && el._dados()).filter(Boolean);
            ev.target.disabled = true;
            try {
              const rr = await api('intimacoes.tratar', { id, acao: 'confirmar', tarefas, rejeitadas, prazo: prazoVoto });
              avisar('Resolvida' + (rr.tarefas && rr.tarefas.length ? ' — ' + rr.tarefas.length + ' tarefa(s) criada(s)' : '') + (prazoVoto === 'nao' ? '; o prazo do robô foi cancelado' : '') + '.');
              seguir();
            } catch (e) { ev.target.disabled = false; avisar(e.message, true); }
          }),
          botao('Ignorar a sugestão', () => { caixaSug.remove(); }, 'sec'),
          h('span', { class: 'peq' }, 'A IA ajuda; quem decide é você.')));
    }

    // ---------- resolver de outro jeito ----------
    const fazer = async (acao, dados, msg) => { try { const rr = await api(acao === 'audiencia' || acao === 'evento' ? 'intimacoes.agendar' : 'intimacoes.tratar', Object.assign({ id, acao }, dados));
      avisar(msg + (rr.erro_agenda ? ' (o Google Agenda recusou agora; o robô tenta de novo)' : '')); seguir(); return true; } catch (e) { avisar(e.message, true); return false; } };
    const dlg = (titulo, campos, ok) => {
      const caixa = h('dialog', { class: 'dialogo' }), erro = h('p', { class: 'erro' });
      const form = h('form', { class: 'campos', novalidate: true }, h('h2', { class: 'largo' }, titulo), ...campos, erro,
        h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar e resolver'), botao('Cancelar', () => caixa.close(), 'sec')));
      form.addEventListener('submit', async ev => { ev.preventDefault(); erro.textContent = ''; const b = form.querySelector('button[type=submit]'); b.disabled = true;
        try { if (await ok(new FormData(form))) caixa.close(); } catch (e) { erro.textContent = e.message; } finally { b.disabled = false; } });
      caixa.append(form); caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
    };
    const optsEquipe = v => [['', '— sem responsável —'], ...equipe.map(q => [q.usuario, q.nome])].map(([a, b]) => [a, b]);
    const TRAT = {
      prazo: () => dlg('Lançar prazo', [
        campo('descricao', 'O que fazer', (s.prazo && !s.prazo.ato ? String(s.prazo.descricao || '').replace(/^.*?PROVISÓRIO\)?:?\s*/i, '') : (ia.providencia || '')).slice(0, 140), { largo: true, obrigatorio: true }),
        campo('dias', 'Dias', String(ia.prazo_dias || (s.prazo && s.prazo.dias) || ''), { modo: 'numeric', max: 3 }),
        campo('contagem', 'Contagem', ia.contagem === 'corridos' ? 'corridos' : 'uteis', { opcoes: [['uteis', 'Dias úteis'], ['corridos', 'Dias corridos']] }),
        campo('ciencia', 'Começa a contar de (ciência)', (s.prazo && s.prazo.ciencia) || (ia.datas && ia.datas.ciencia) || '', { tipo: 'date' }),
        campo('fatal', 'Ou a data final (se já souber)', '', { tipo: 'date' }),
        campo('responsavel', 'Quem faz', (s.prazo && s.prazo.responsavel) || p.responsavel, { opcoes: optsEquipe() }),
        campo('alerta_dias', 'Avisar quantos dias antes', '2', { opcoes: [['', 'Não avisar'], ['1', '1 dia antes'], ['2', '2 dias antes'], ['3', '3 dias antes'], ['5', '5 dias antes'], ['7', '7 dias antes']] }),
        campo('etiqueta', 'Etiqueta (opcional)', '', { dica: 'ex.: urgente, recurso, cliente difícil', max: 40 })],
        async fd => { const o = Object.fromEntries(fd.entries()); if (!o.fatal && !(o.dias && o.ciencia)) throw new Error('Informe os dias e a data de ciência, ou a data final.'); return fazer('prazo', { prazo: o }, 'Prazo lançado.'); }),
      audiencia: () => dlg('Marcar audiência ou perícia', [
        campo('tipo', 'O que é', s.ato === 'pericia' ? 'pericia' : s.ato === 'instrucao' ? 'instrucao' : 'conciliacao', { opcoes: [['conciliacao', 'Audiência de conciliação'], ['instrucao', 'Audiência de instrução'], ['inicial', 'Audiência inicial / una'], ['mediacao', 'Audiência de mediação (CEJUSC)'], ['pericia', 'Perícia']] }),
        campo('data', 'Data', /^\d{4}-\d{2}-\d{2}$/.test(ia.data_ato || '') ? ia.data_ato : '', { tipo: 'date', obrigatorio: true }),
        campo('hora', 'Horário', /^\d{2}:\d{2}$/.test(ia.hora_ato || '') ? ia.hora_ato : '', { tipo: 'time' }),
        h('p', { class: 'largo peq' }, 'Vai para o Google Agenda certo e entra em Audiências com os avisos ao cliente.')],
        async fd => fazer('audiencia', { audiencia: Object.fromEntries(fd.entries()) }, 'Marcado na agenda.')),
      tarefa: () => dlg('Criar tarefa', [
        campo('titulo', 'O que precisa ser feito', '', { largo: true, obrigatorio: true }),
        campo('responsavel', 'Quem faz', p.responsavel, { opcoes: optsEquipe() }),
        campo('vence_em', 'Até quando', s.prazo && s.prazo.fatal ? s.prazo.fatal : '', { tipo: 'date' }),
        campo('categoria', 'Tipo', 'prazo', { opcoes: TIPOS_T.map(t => [t[0], t[1] + ' ' + t[2]]) }),
        campo('prioridade', 'Prioridade', 'normal', { opcoes: [['urgente', 'Urgente'], ['alta', 'Alta'], ['normal', 'Normal'], ['baixa', 'Baixa']] })],
        async fd => fazer('tarefa', { tarefa: Object.fromEntries(fd.entries()) }, 'Tarefa criada.')),
      evento: () => dlg('Marcar um compromisso', [
        campo('titulo', 'Título', (cli ? cli.nome + ' — ' : '') + (s.rotulo || ''), { largo: true, obrigatorio: true }),
        campo('agenda', 'Agenda', 'ATENDIMENTOS', { opcoes: [['ATENDIMENTOS', 'Atendimentos'], ['AUDIÊNCIA CONCILIAÇÃO', 'Audiência conciliação'], ['AUDIÊNCIA INSTRUÇÃO', 'Audiência instrução'], ['PERÍCIAS', 'Perícias']] }),
        campo('data', 'Data', '', { tipo: 'date', obrigatorio: true }), campo('inicio', 'Início', '', { tipo: 'time', obrigatorio: true }), campo('fim', 'Fim', '', { tipo: 'time' }),
        campo('local', 'Local', '', { largo: true })],
        async fd => fazer('evento', { evento: Object.fromEntries(fd.entries()) }, 'Compromisso na agenda.')),
      historico: () => dlg('Só anotar no histórico do processo', [campo('texto', 'O que anotar', s.providencia || '', { area: true, largo: true })],
        async fd => fazer('historico', { texto: fd.get('texto') }, 'Anotado no histórico.'))
    };
    const menuTrat = h('details', { class: 'in-menu' }, h('summary', { class: 'btn sec' }, 'Resolver de outro jeito ▾'),
      h('div', { class: 'in-menu-l' }, [['prazo', '⏱ Lançar prazo'], ['audiencia', '⚖ Marcar audiência / perícia'], ['tarefa', '✓ Criar tarefa'], ['evento', '📅 Compromisso na agenda'], ['historico', '🗒 Só anotar no histórico']]
        .map(([k, rot]) => h('button', { type: 'button', onclick: () => { menuTrat.open = false; TRAT[k](); } }, rot))));
    const barra = h('div', { class: 'in-barra' },
      h('a', { href: '#/prazos', class: 'link' }, '← Intimações'),
      aberta ? [menuTrat, botao('✓ Concluir', () => concluirIntimacao(x, seguir), 'sec'), botao('Descartar', () => dialogoDescartar(Object.assign({}, x, { sug: s, cliente: cli && cli.nome }), seguir), 'sec cx-desc')]
        : h('span', { class: 'cx-feito' + (x.status === 'descartada' ? ' desc' : '') }, x.status === 'descartada' ? 'Descartada' : 'Resolvida' + (ROT_TRAT[x.tratamento] ? ' · ' + ROT_TRAT[x.tratamento] : ''),
          x.tratada_por || x.terminada_por ? ' por ' + (x.tratada_por || x.terminada_por) : '', x.tratada_em || x.terminada_em ? ' em ' + quando(x.tratada_em || x.terminada_em) : ''),
      aberta ? null : botao('Reabrir', () => reabrirIntimacao(x, rota), 'sec'),
      proxima && proxima !== id ? h('a', { href: '#/intimacao/' + encodeURIComponent(proxima), class: 'btn sec in-prox' }, 'Próxima ›') : null);

    // ---------- coluna da direita ----------
    const tr = linkTribunal(p.numero);
    const lado = h('aside', { class: 'in-lado' },
      h('section', { class: 'in-card' }, h('h3', {}, 'Processo'),
        h('div', { class: 'num' }, p.numero || x.numero || '—'), acessoTribunal(p.numero || x.numero),
        h('dl', { class: 'in-dl' }, [['Tribunal', p.tribunal], ['Vara', p.orgao], ['Área', p.area], ['Etapa', FASES[p.fase] || p.fase], ['Responsável', nomeEquipe(p.responsavel)], ['Outra parte', p.parte_contraria]]
          .filter(a => a[1]).map(([a, b]) => [h('dt', {}, a), h('dd', {}, b)])),
        p.id ? h('a', { class: 'btn mini sec', href: '#/processo/' + p.id }, 'Abrir o processo') : h('p', { class: 'peq' }, 'Processo ainda não cadastrado no painel.')),
      cli ? h('section', { class: 'in-card' }, h('h3', {}, 'Cliente'), h('a', { href: '#/cliente/' + cli.id, class: 'in-cli' }, cli.nome),
        cli.telefone ? h('div', { class: 'peq' }, cli.telefone) : null) : null,
      h('section', { class: 'in-card' }, h('h3', {}, 'O que está em aberto neste processo'),
        (r.pendentes || []).length ? h('ul', { class: 'in-pend' }, r.pendentes.map(q => h('li', {},
          h('span', { class: 'in-pt in-pt-' + q.tipo }, q.tipo === 'ato' ? 'agenda' : q.tipo), ' ',
          q.tipo === 'tarefa' ? q.titulo : h('a', { href: '#/prazo/' + q.id }, String(q.titulo || '').slice(0, 80)),
          q.data ? h('span', { class: 'peq' }, ' · ' + dataBR(q.data).slice(0, 5)) : null, q.responsavel ? h('span', { class: 'peq' }, ' · ' + primeiroNome(nomeEquipe(q.responsavel))) : null)))
          : h('p', { class: 'peq' }, 'Nada em aberto.')),
      (r.andamentos || []).length ? h('section', { class: 'in-card' }, h('h3', {}, 'Últimos andamentos'),
        h('ul', { class: 'in-and' }, r.andamentos.map(m => h('li', {}, h('b', {}, m.d ? dataBR(m.d).slice(0, 5) : ''), ' ', m.n)))) : null,
      (r.outras || []).length ? h('section', { class: 'in-card' }, h('h3', {}, 'Outras intimações deste processo'),
        h('ul', { class: 'in-and' }, r.outras.map(o => h('li', {}, h('a', { href: '#/intimacao/' + encodeURIComponent(o.id) }, dataBR(String(o.recebido_em).slice(0, 10)).slice(0, 5), ' · ', o.movimento || o.fonte),
          o.status === 'nao' ? h('span', { class: 'tag conferir' }, 'para resolver') : null)))) : null);

    mostrar(barra,
      h('div', { class: 'in-grade' },
        h('div', { class: 'in-principal' },
          h('div', { class: 'in-cab' },
            h('div', {}, h('h1', {}, cli ? cli.nome : 'Cliente a identificar'), h('div', { class: 'in-sub' },
              s.rotulo ? h('span', { class: 'cx-ato' }, s.rotulo) : null, ' ', x.fonte || '', rec ? ' · chegou ' + dataBR(rec.slice(0, 10)) + (rec.length > 15 ? ' às ' + rec.slice(11, 16) : '') : '',
              x.ciencia ? ' · ciência ' + dataBR(x.ciencia) : '', x.gmail_id ? ' · ' : '', seloGmail(x.gmail_apagado_em ? 'apagado' : x.gmail_lido_em ? 'aberto' : x.gmail_id ? 'nao' : ''))),
            s.outra_parte && !s.nada ? h('div', { class: 'ix-alerta' }, 'O painel leu que esta intimação é para a OUTRA parte. Confira e conclua se não houver nada a fazer.') : null,
            // 8.60.1 (pedido da usuária: "aparecer um botão para avisar o cliente"): a IA escreve o que aconteceu, a pessoa confere e manda
            s.prazo && !s.outra_parte ? h('button', { type: 'button', class: 'btn wa', title: 'A IA escreve o que aconteceu, em linguagem simples; você confere e manda no WhatsApp',
              onclick: () => dialogoAvisoCliente(s.prazo.id, { telefone: cli && cli.telefone, cliente: cli && cli.nome, numero: x.numero, tipo: s.rotulo || '' }) }, '✨ Avisar o cliente') : null),
          cartaoIAIntimacao(x, s, ia, aberta, p, cli, r.andamentos),
          caixaSug,
          h('section', { class: 'in-doc' }, h('div', { class: 'in-doc-cab' }, h('b', {}, x.movimento ? String(x.movimento).slice(0, 160) : 'Texto da intimação'),
            h('button', { type: 'button', class: 'link', onclick: () => copiar(x.texto || '', 'Texto copiado.') }, 'copiar o texto')),
            marcarTrecho(x.texto, ia.trecho))),
        lado));
  }

  /* ================================================================================================================
     8.55 INSS — pedidos administrativos previdenciários (pedido da usuária: "não quero juntar o judiciário com o INSS; quero uma aba para o
     INSS, com as etapas bonitas"). Quadro por etapa (como Processos/CRM), linha do tempo em passos na ficha e um botão para cada próximo passo.
     ================================================================================================================ */
  const COR_INSS = { assinado: '#8a7f70', documentos: '#c98a12', protocolado: '#2f6fd0', analise: '#5b6bd6', exigencia: '#d0662f', pericia: '#8b4fc4',
    resultado: '#3a8fa0', deferido: '#1f8a4c', indeferido: '#b3261e', recurso: '#a3591b', recurso_negado: '#7a1f1a', judicial: '#1C1A17', arquivado: '#9a9286' };
  // as colunas do quadro (as etapas finais ficam juntas no fim)
  const COLUNAS_INSS = [['assinado', ['assinado']], ['documentos', ['documentos']], ['protocolado', ['protocolado', 'analise']], ['exigencia', ['exigencia']],
    ['pericia', ['pericia', 'resultado']], ['indeferido', ['indeferido', 'recurso', 'recurso_negado']], ['deferido', ['deferido']], ['judicial', ['judicial', 'arquivado']]];
  const NOME_COL_INSS = { assinado: 'Contrato assinado', documentos: 'Documentos e laudos', protocolado: 'Pedido no INSS / em análise', exigencia: 'Exigência',
    pericia: 'Perícia e resultado', indeferido: 'Indeferido e recurso', deferido: 'Aprovado', judicial: 'Justiça / arquivado' };
  const ROT_BOTAO_INSS = { documentos: 'Aguardando documentos', protocolado: 'Pedido feito no INSS', analise: 'Em análise', exigencia: 'Exigência (falta documento)',
    pericia: 'Perícia marcada', resultado: 'Perícia feita: aguardar resultado', deferido: '✓ Aprovado', indeferido: '✕ Indeferido', recurso: 'Entrar com recurso',
    recurso_negado: 'Recurso negado', judicial: 'Levar para a Justiça', arquivado: 'Arquivar / desistiu', assinado: 'Reabrir' };

  function dialogoEtapaInss(x, para, depois) {
    const caixa = h('dialog', { class: 'dialogo' }), erro = h('p', { class: 'erro' });
    const hoje = hojeISO(), C = [];
    if (para === 'protocolado') C.push(campo('protocolo', 'Número do protocolo / requerimento', x.protocolo, { max: 60 }), campo('der', 'Data do pedido (DER)', x.der || hoje, { tipo: 'date' }));
    if (para === 'exigencia') C.push(campo('exigencia', 'O que o INSS pediu', '', { area: true, largo: true, obrigatorio: true }), campo('ciencia', 'Data em que vimos a exigência', hoje, { tipo: 'date' }),
      campo('exigencia_prazo', 'Prazo final (se o INSS informou)', '', { tipo: 'date' }), h('p', { class: 'largo peq' }, 'Sem o prazo, o painel conta 30 dias da ciência e cria as tarefas para cumprir 5 dias úteis antes.'));
    if (para === 'pericia') C.push(campo('pericia_data', 'Data da perícia', x.pericia_data, { tipo: 'date', obrigatorio: true }), campo('pericia_hora', 'Horário', x.pericia_hora, { tipo: 'time' }),
      campo('pericia_local', 'Local (agência do INSS)', x.pericia_local, { largo: true }), h('label', { class: 'largo cx-check' }, h('input', { type: 'checkbox', name: 'agendar', checked: true }), ' Pôr na agenda PERÍCIAS do Google'));
    if (para === 'deferido') {
      const vb = campo('valor_beneficio', 'Valor do benefício R$', x.valor_beneficio, { modo: 'decimal' });
      C.push(campo('nb', 'Número do benefício (NB)', x.nb, { max: 30 }), vb, campo('dib', 'Início do benefício (DIB)', x.dib, { tipo: 'date' }), campo('data', 'Data da decisão', hoje, { tipo: 'date' }));
      if (sessao.usuario.pode.financeiro && !x.honorario_id) {
        const pv = h('p', { class: 'largo peq hon-previa' });
        const tot = campo('hon_total', 'Honorários: valor total R$', '', { modo: 'decimal', dica: 'ex.: 2 benefícios' });
        const n = campo('hon_parcelas', 'Em quantas parcelas', '2', { modo: 'numeric', max: 3 });
        const prim = campo('hon_primeiro', '1º vencimento', isoSoma(hoje, 30), { tipo: 'date' });
        const regra = campo('hon_regra', 'Regra do contrato', '2 primeiras parcelas do benefício', { opcoes: [['2 primeiras parcelas do benefício', '2 benefícios'], ['30% dos retroativos', '30% dos retroativos'], ['2 benefícios ou 30% (o que for maior)', '2 benefícios ou 30% — o maior'], ['outra', 'Outra']] });
        const lancar = h('label', { class: 'largo cx-check' }, h('input', { type: 'checkbox', name: 'lancar', checked: true }), ' Lançar o honorário no Financeiro agora');
        const calc = () => { const v = parseFloat(String(vb.querySelector('input').value).replace(/\./g, '').replace(',', '.')) || 0; const t = tot.querySelector('input');
          if (v && !t.value && /2 /.test(regra.querySelector('select').value)) t.value = formatarMoeda(2 * v);
          pv.textContent = t.value ? `Honorários de R$ ${t.value} em ${n.querySelector('input').value || 1}x, a partir de ${dataBR(prim.querySelector('input').value || hoje)}.` : ''; };
        [vb, tot, n, prim, regra].forEach(el => el.addEventListener('input', calc)); regra.addEventListener('change', calc);
        C.push(h('h3', { class: 'largo' }, '💰 Honorário'), regra, tot, n, prim, lancar, pv);
      }
    }
    if (para === 'indeferido') C.push(campo('motivo', 'Motivo do indeferimento', '', { area: true, largo: true }), campo('data', 'Data da decisão', hoje, { tipo: 'date' }),
      campo('ciencia', 'Data em que vimos a decisão (ciência)', hoje, { tipo: 'date' }), h('p', { class: 'largo peq' }, 'O prazo do recurso ordinário é de 30 dias da ciência (Decreto 3.048/99, art. 305, § 1º). O painel cria as tarefas.'));
    if (para === 'recurso_negado') C.push(campo('motivo', 'Motivo', '', { area: true, largo: true }));
    if (para === 'judicial') C.push(h('p', { class: 'largo' }, 'Vai abrir uma petição inicial previdenciária em Processos, ligada a este pedido. O histórico do INSS continua aqui.'));
    C.push(campo('obs', 'Observação (opcional)', '', { area: true, largo: true }));
    const form = h('form', { class: 'campos', novalidate: true }, h('h2', { class: 'largo' }, ROT_BOTAO_INSS[para] || 'Mudar a etapa'), h('p', { class: 'largo peq' }, x.cliente + (x.beneficio ? ' · ' + x.beneficio : '')),
      ...C, erro, h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar'), botao('Cancelar', () => caixa.close(), 'sec')));
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); erro.textContent = ''; const b = form.querySelector('button[type=submit]'); b.disabled = true;
      const o = Object.fromEntries(new FormData(form).entries()), dados = { id: x.id, etapa: para };
      ['protocolo', 'der', 'exigencia', 'ciencia', 'exigencia_prazo', 'pericia_data', 'pericia_hora', 'pericia_local', 'nb', 'valor_beneficio', 'dib', 'data', 'motivo', 'obs'].forEach(k => { if (o[k] !== undefined) dados[k] = o[k]; });
      if (o.lancar && o.hon_total) dados.honorario = { valor_total: o.hon_total, parcelas: o.hon_parcelas, primeiro: o.hon_primeiro, regra: o.hon_regra };
      try {
        const r = await api('inss.etapa', dados);
        if (para === 'pericia' && o.agendar) api('inss.agenda', { id: x.id }).then(() => avisar('Perícia na agenda PERÍCIAS.')).catch(e => avisar('Etapa salva; a agenda do Google recusou agora: ' + e.message, true));
        caixa.close();
        avisar((ROT_BOTAO_INSS[para] || 'Etapa salva').replace(/^[✓✕] /, '') + (r.honorario_id ? ' — honorário lançado no Financeiro.' : '.') + (r.processo_id ? ' Petição inicial aberta em Processos.' : ''));
        depois && depois(r);
      } catch (e) { erro.textContent = e.message; } finally { b.disabled = false; }
    });
    caixa.append(form); caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  function dialogoNovoInss(clientes, beneficios, depois, cli0) {
    const caixa = h('dialog', { class: 'dialogo' }), erro = h('p', { class: 'erro' });
    const lista = h('datalist', { id: 'inss-clis' }, clientes.slice(0, 3000).map(c => h('option', { value: c.nome })));
    const nome = h('input', { list: 'inss-clis', placeholder: 'Comece a digitar o nome', value: cli0 ? cli0.nome : '', 'aria-label': 'Cliente' });
    const ben = h('select', { 'aria-label': 'Benefício' }, h('option', { value: '' }, '— qual benefício? —'), beneficios.map(b => h('option', { value: b }, b)));
    const caixaForm = h('div', { class: 'campos' }, h('h2', { class: 'largo' }, '＋ Novo pedido no INSS'), h('label', { class: 'campo largo' }, h('span', {}, 'Cliente *'), nome, lista),
      h('label', { class: 'campo largo' }, h('span', {}, 'Benefício'), ben), erro,
      h('div', { class: 'acoes largo' }, botao('Criar', async () => {
        const c = cli0 && nome.value === cli0.nome ? cli0 : clientes.find(x => x.nome === nome.value.trim());
        if (!c) { erro.textContent = 'Escolha um cliente da lista (cadastre antes em Clientes, se for novo).'; return; }
        try { const r = await api('inss.salvar', { cliente_id: c.id, beneficio: ben.value }); caixa.close(); avisar('Pedido criado. Tarefas: pedir os documentos e fazer o pedido no Meu INSS.'); depois && depois(r); }
        catch (e) { erro.textContent = e.message; }
      }), botao('Cancelar', () => caixa.close(), 'sec')));
    caixa.append(caixaForm); caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  async function telaInss(params) {
    carregando();
    const [r, clis] = await Promise.all([api('inss.listar', {}), api('clientes.listar', {}).catch(() => [])]);
    const busca = (params.get('q') || '').trim(), ver = params.get('ver') === 'lista' ? 'lista' : 'quadro', minhas = params.get('minhas') === '1';
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) q.set(k, v); else q.delete(k); }); location.hash = '#/inss' + (q.toString() ? '?' + q : ''); };
    const clientes = (Array.isArray(clis) ? clis : clis.lista || []).map(c => ({ id: c.id, nome: c.nome }));
    let lista = r.lista.filter(x => (!busca || palavrasComecam([x.cliente, x.beneficio, x.protocolo, x.nb].join(' '), busca)) && (!minhas || x.responsavel === sessao.usuario.usuario));
    const ativos = lista.filter(x => !['deferido', 'judicial', 'arquivado'].includes(x.etapa));
    const nPer = lista.filter(x => x.etapa === 'pericia' && x.pericia_data >= hojeISO()).length, nExi = lista.filter(x => x.etapa === 'exigencia').length;
    const nAprov = lista.filter(x => x.etapa === 'deferido').length, nIndef = lista.filter(x => ['indeferido', 'recurso', 'recurso_negado'].includes(x.etapa)).length;
    const nums = h('div', { class: 'inss-nums' }, [[ativos.length, 'Em andamento', ''], [nExi, 'Com exigência', nExi ? 'k-ambar' : ''], [nPer, 'Perícias marcadas', nPer ? 'k-azul' : ''],
      [nIndef, 'Indeferidos / recurso', nIndef ? 'k-vermelho' : ''], [nAprov, 'Aprovados', nAprov ? 'k-verde' : '']].map(([n, rot, cor]) => h('div', { class: 'cx-card ' + (n ? cor : 'zero') }, h('b', {}, String(n)), h('span', {}, rot))));
    const proxima = x => x.proxima_data ? h('p', { class: 'crm-prox' + (x.atrasado ? ' inss-atraso' : '') }, (x.proxima_tipo === 'perícia' ? '🩺 Perícia ' : '⏱ ' + x.proxima_tipo.replace(/^./, c => c.toUpperCase()) + ' ') + dataBR(x.proxima_data).slice(0, 5) + (x.pericia_hora && x.proxima_tipo === 'perícia' ? ' ' + x.pericia_hora : ''), ' ', etiquetaDias(x.proxima_data)) : null;
    const cartao = x => h('article', { class: 'crm-card inss-card', tabindex: 0, onclick: () => { location.hash = '#/inss/' + x.id; }, onkeydown: ev => { if (ev.key === 'Enter') location.hash = '#/inss/' + x.id; } },
      h('div', { class: 'crm-card-topo' }, h('strong', {}, x.cliente || 'Cliente')),
      h('div', { class: 'crm-tags' }, x.beneficio ? h('span', { class: 'tag' }, x.beneficio.replace(/ \(.*\)$/, '')) : h('span', { class: 'tag sec' }, 'benefício a definir'),
        x.etapa !== COLUNAS_INSS.find(c => c[1].includes(x.etapa))[0] ? h('span', { class: 'tag sec' }, x.etapa_nome) : null),
      x.protocolo ? h('p', { class: 'peq proc-card-num' }, 'Protocolo ' + x.protocolo) : null, proxima(x),
      h('div', { class: 'crm-card-pe' }, h('span', { class: 'crm-quem' }, h('span', { class: 'crm-av', title: x.responsavel_nome || 'Sem responsável' }, x.responsavel ? iniciais(x.responsavel_nome || x.responsavel) : '—')),
        h('span', { class: 'inss-dias' + (x.dias_etapa >= 30 ? ' parado' : '') }, x.dias_etapa ? x.dias_etapa + ' dia' + (x.dias_etapa > 1 ? 's' : '') + ' nesta etapa' : 'hoje')));
    const quadro = h('div', { class: 'crm-quadro quadro-inss' }, COLUNAS_INSS.map(([col, ets]) => {
      const itens = lista.filter(x => ets.includes(x.etapa)).sort((a, b) => (a.proxima_data || '9') < (b.proxima_data || '9') ? -1 : 1);
      const sec = h('section', { class: 'crm-col', 'data-fase': col }, h('header', {}, h('span', { class: 'crm-ponto' }), h('strong', {}, NOME_COL_INSS[col]), h('span', { class: 'visao-n' }, String(itens.length))),
        h('div', { class: 'crm-col-corpo' }, itens.length ? itens.map(cartao) : h('p', { class: 'peq crm-vazio' }, '—')));
      sec.style.setProperty('--cor', COR_INSS[col]); return sec;
    }));
    const tabela = h('table', { class: 'tabela compacta' }, h('thead', {}, h('tr', {}, ['Cliente', 'Benefício', 'Etapa', 'Protocolo', 'Próxima data', 'Quem cuida'].map(t => h('th', {}, t)))),
      h('tbody', {}, lista.map(x => h('tr', { class: 'clicavel', onclick: () => { location.hash = '#/inss/' + x.id; } }, h('td', {}, h('b', {}, x.cliente)), h('td', {}, x.beneficio || '—'),
        h('td', {}, h('span', { class: 'inss-et', 'data-et': x.etapa }, x.etapa_nome)), h('td', {}, x.protocolo || '—'), h('td', {}, x.proxima_data ? dataBR(x.proxima_data) + ' · ' + x.proxima_tipo : '—'),
        h('td', {}, x.responsavel_nome || '—')))));
    tabela.querySelectorAll('.inss-et').forEach(el => el.style.setProperty('--cor', COR_INSS[el.dataset.et] || '#999'));
    const trazer = (r.iniciais || []).length ? h('details', { class: 'caixa inss-trazer' }, h('summary', {}, `📥 ${r.iniciais.length} petição(ões) inicial(is) previdenciária(s) sem número — é pedido no INSS?`),
      h('p', { class: 'peq' }, 'Se o caso começa pelo INSS (administrativo), traga para cá: a petição inicial sai de Processos e vira um pedido do INSS com as tarefas certas.'),
      h('ul', { class: 'lista-int' }, r.iniciais.map(p => h('li', {}, h('b', {}, p.cliente || 'Cliente'), ' · criada ' + (p.criado_em ? dataBR(p.criado_em.slice(0, 10)) : ''), ' ',
        botao('Trazer para o INSS', async ev => { ev.target.disabled = true; try { const rr = await api('inss.trazer', { processo_id: p.id }); avisar('Agora é um pedido no INSS.'); location.hash = '#/inss/' + rr.id; } catch (e) { ev.target.disabled = false; avisar(e.message, true); } }, 'mini sec'),
        ' ', h('a', { href: '#/processo/' + p.id, class: 'link' }, 'ver o processo'))))) : null;
    mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'INSS'), h('p', {}, 'Pedidos administrativos no INSS — separados dos processos judiciais. Cada etapa cria as tarefas da equipe.')),
        h('div', { class: 'barra' }, botao('＋ Novo pedido no INSS', () => dialogoNovoInss(clientes, r.beneficios, rr => { location.hash = '#/inss/' + rr.id; })))),
      nums, trazer,
      h('div', { class: 'cx-filtros' }, h('input', { type: 'search', class: 'busca-peq', placeholder: 'Cliente, benefício, protocolo ou NB', value: busca, 'aria-label': 'Buscar', onchange: e => ir({ q: e.target.value.trim() }) }),
        h('label', { class: 'cx-check' }, h('input', { type: 'checkbox', checked: minhas, onchange: e => ir({ minhas: e.target.checked ? '1' : '' }) }), ' Só os meus'),
        h('div', { class: 'seg-mini' }, h('button', { type: 'button', class: ver === 'quadro' ? 'on' : '', onclick: () => ir({ ver: '' }) }, 'Quadro'), h('button', { type: 'button', class: ver === 'lista' ? 'on' : '', onclick: () => ir({ ver: 'lista' }) }, 'Lista'))),
      lista.length ? (ver === 'lista' ? h('div', { class: 'caixa' }, tabela) : comSetas(quadro)) : h('p', { class: 'ini-vazio' }, 'Nenhum pedido no INSS ainda. Use "＋ Novo pedido no INSS" ou marque "Começa pelo INSS" ao registrar o "✓ Assinado" de um cliente previdenciário.'));
  }
  async function telaInssPedido(id) {
    carregando();
    const r = await api('inss.obter', { id }), x = r.pedido, et = r.etapas, ordem = ['assinado', 'documentos', 'protocolado', 'analise', 'pericia', 'resultado', 'deferido'];
    const passou = new Set((x.historico || []).map(hh => hh.etapa));
    const caminho = ['indeferido', 'recurso', 'recurso_negado', 'judicial', 'exigencia'].some(e => passou.has(e) || x.etapa === e)
      ? ['assinado', 'documentos', 'protocolado', 'analise', ...(passou.has('exigencia') || x.etapa === 'exigencia' ? ['exigencia'] : []), ...(passou.has('pericia') || x.etapa === 'pericia' ? ['pericia'] : []),
        ...(['indeferido', 'recurso', 'recurso_negado', 'judicial'].filter(e => passou.has(e) || x.etapa === e)), ...(x.etapa === 'deferido' ? ['deferido'] : [])] : ordem;
    const idxAtual = caminho.indexOf(x.etapa);
    const passos = h('ol', { class: 'inss-passos' }, caminho.map((e, i) => {
      const li = h('li', { class: 'inss-passo' + (i < idxAtual || (passou.has(e) && i < idxAtual) ? ' feito' : '') + (e === x.etapa ? ' atual' : '') }, h('span', { class: 'inss-bola' }, i < idxAtual ? '✓' : String(i + 1)),
        h('span', { class: 'inss-pnome' }, (et.find(q => q.id === e) || {}).nome || e));
      li.style.setProperty('--cor', COR_INSS[e] || '#999'); return li;
    }));
    const atual = et.find(q => q.id === x.etapa) || {};
    const botoes = h('div', { class: 'inss-botoes' }, (atual.vai || []).map(e => botao(ROT_BOTAO_INSS[e] || e, () => dialogoEtapaInss(x, e, () => rota()), /deferido/.test(e) && e === 'deferido' ? '' : 'sec')),
      x.etapa !== 'arquivado' && !['deferido', 'judicial'].includes(x.etapa) ? botao('Arquivar / desistiu', () => dialogoEtapaInss(x, 'arquivado', () => rota()), 'sec cx-desc') : null);
    const dado = (rot, v) => v ? [h('dt', {}, rot), h('dd', {}, v)] : null;
    const editar = () => {
      const caixa = h('dialog', { class: 'dialogo' }), erro = h('p', { class: 'erro' });
      const form = h('form', { class: 'campos', novalidate: true }, h('h2', { class: 'largo' }, '✎ Dados do pedido'),
        campo('beneficio', 'Benefício', x.beneficio, { opcoes: [['', '—'], ...r.beneficios.map(b => [b, b])], largo: true }), campo('protocolo', 'Protocolo / requerimento', x.protocolo),
        campo('der', 'DER (data do pedido)', x.der, { tipo: 'date' }), campo('nb', 'NB', x.nb), campo('valor_beneficio', 'Valor do benefício R$', x.valor_beneficio, { modo: 'decimal' }), campo('dib', 'DIB', x.dib, { tipo: 'date' }),
        campo('responsavel', 'Quem cuida', x.responsavel, { opcoes: [['', '—'], ...r.equipe.map(q => [q.usuario, q.nome])] }), campo('observacoes', 'Observações', x.observacoes, { area: true, largo: true }), erro,
        h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar'), botao('Cancelar', () => caixa.close(), 'sec')));
      form.addEventListener('submit', async ev => { ev.preventDefault(); try { await api('inss.salvar', Object.assign({ id: x.id }, Object.fromEntries(new FormData(form).entries()))); caixa.close(); avisar('Salvo.'); rota(); } catch (e) { erro.textContent = e.message; } });
      caixa.append(form); caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
    };
    const cli = x.cliente_info;
    mostrar(h('p', {}, h('a', { href: '#/inss' }, '← INSS')),
      h('div', { class: 'inss-cab' }, h('div', {}, h('h1', {}, x.cliente), h('p', { class: 'in-sub' }, x.beneficio || 'Benefício a definir', x.protocolo ? ' · protocolo ' + x.protocolo : '', x.der ? ' · pedido em ' + dataBR(x.der) : '')),
        h('div', { class: 'barra' }, botao('✎ Editar dados', editar, 'sec'), cli ? h('a', { class: 'btn sec', href: '#/cliente/' + cli.id }, 'Ficha do cliente') : null,
          x.processo_id ? h('a', { class: 'btn sec', href: '#/processo/' + x.processo_id }, 'Processo judicial') : null)),
      h('section', { class: 'caixa inss-etapas' }, passos,
        h('div', { class: 'inss-agora' }, h('div', {}, h('span', { class: 'peq' }, 'Agora'), h('h2', {}, x.etapa_nome), atual.proximo ? h('p', {}, '→ ' + atual.proximo) : null,
          x.etapa === 'exigencia' && x.exigencia ? h('p', { class: 'nota' }, '📄 ' + x.exigencia + (x.exigencia_prazo ? ' — prazo ' + dataBR(x.exigencia_prazo) : '')) : null,
          x.etapa === 'pericia' && x.pericia_data ? h('p', { class: 'nota' }, '🩺 Perícia ' + dataBR(x.pericia_data) + (x.pericia_hora ? ' às ' + x.pericia_hora : '') + (x.pericia_local ? ' — ' + x.pericia_local : ''), ' ', etiquetaDias(x.pericia_data)) : null,
          x.etapa === 'indeferido' && x.recurso_prazo ? h('p', { class: 'nota alerta' }, '⏱ Recurso até ' + dataBR(x.recurso_prazo) + (x.motivo ? ' · motivo: ' + x.motivo : ''), ' ', etiquetaDias(x.recurso_prazo)) : null,
          x.etapa === 'deferido' ? h('p', { class: 'nota ok' }, '✓ Benefício aprovado' + (x.nb ? ' · NB ' + x.nb : '') + (x.valor_beneficio ? ' · R$ ' + formatarMoeda(x.valor_beneficio) : ''), x.honorario_id ? [' · ', h('a', { href: '#/honorario/' + x.honorario_id }, 'ver o honorário')] : '') : null),
          botoes)),
      h('div', { class: 'in-grade' },
        h('div', { class: 'in-principal' },
          h('section', { class: 'caixa' }, h('h2', {}, 'Tarefas deste pedido'),
            r.tarefas.length ? h('ul', { class: 'inss-tar' }, r.tarefas.map(t => h('li', { class: t.feita ? 'feita' : '' }, t.feita ? '✓ ' : '○ ', t.titulo, t.vence_em ? h('span', { class: 'peq' }, ' · até ' + dataBR(t.vence_em).slice(0, 5)) : null, t.responsavel ? h('span', { class: 'peq' }, ' · ' + primeiroNome(t.responsavel)) : null)))
              : h('p', { class: 'peq' }, 'Nenhuma tarefa.'), h('a', { href: '#/tarefas', class: 'link' }, 'abrir Tarefas')),
          h('section', { class: 'caixa' }, h('h2', {}, 'Linha do tempo'),
            h('ul', { class: 'inss-hist' }, (x.historico || []).slice().reverse().map(hh => h('li', {}, h('b', {}, (et.find(q => q.id === hh.etapa) || {}).nome || hh.etapa), ' · ', quando(hh.em), hh.por ? ' · ' + hh.por : '', hh.obs ? h('div', { class: 'peq' }, hh.obs) : null))))),
        h('aside', { class: 'in-lado' }, h('section', { class: 'in-card' }, h('h3', {}, 'Dados'),
          h('dl', { class: 'in-dl' }, dado('Benefício', x.beneficio), dado('Protocolo', x.protocolo), dado('DER', x.der ? dataBR(x.der) : ''), dado('NB', x.nb), dado('Valor', x.valor_beneficio ? 'R$ ' + formatarMoeda(x.valor_beneficio) : ''),
            dado('DIB', x.dib ? dataBR(x.dib) : ''), dado('Quem cuida', x.responsavel_nome), dado('Observações', x.observacoes))),
          cli ? h('section', { class: 'in-card' }, h('h3', {}, 'Cliente'), h('a', { href: '#/cliente/' + cli.id, class: 'in-cli' }, cli.nome), cli.telefone ? h('div', { class: 'peq' }, cli.telefone) : null,
            cli.cpf ? h('div', { class: 'peq' }, 'CPF ' + cli.cpf) : null, cli.nascimento ? h('div', { class: 'peq' }, 'Nascimento ' + dataBR(cli.nascimento)) : null) : null)));
  }

  /* ================================================================================================================
     8.56 Horas trabalhadas: cronômetro no topo do painel (liga/para com um clique), tela #/horas com o dia a dia, totais e lançamento à mão.
     ================================================================================================================ */
  const hm = m => { m = Math.max(0, Math.round(+m || 0)); return Math.floor(m / 60) + 'h' + String(m % 60).padStart(2, '0'); };
  let cronoTimer = null;
  /* 8.57 ASSISTENTE (IA embutida, pedido da usuária: "igual à do ADVBOX, com um design para interagir"). Botão "✨ Assistente" na barra do
     topo abre um painel à direita: sugestões de perguntas, conversa, respostas com a lista clicável (abre o prazo, o processo, o cliente),
     escolha quando há dois clientes com o mesmo nome e "Criar a tarefa" para confirmar uma ação proposta (nada é gravado sem o clique).
     A conversa fica só nesta aba (sessionStorage `assistente_conversa`). Servidor: rota ia.assistente (assistenteIA_). */
  function montarAssistente() {
    const barra = document.getElementById('barra-topo'); if (!barra || !sessao || document.getElementById('assist-bt')) return;
    const bt = h('button', { type: 'button', id: 'assist-bt', class: 'assist-bt', title: 'IA jurídica e assistente do escritório', onclick: () => abrirAssistente() }, h('span', { class: 'assist-brilho', 'aria-hidden': 'true' }, '⚡'), ' IA Jurídica');
    const fb = document.getElementById('busca-topo'); if (fb && fb.nextSibling) barra.insertBefore(bt, fb.nextSibling); else barra.insertBefore(bt, document.getElementById('crono') || document.getElementById('subabas'));

  }
  /* 8.58.1 IA (pedido da usuária: "design muito bonito; sem perguntas prontas; a pessoa pergunta e a IA tira a dúvida; bem inteligente,
     não superficial"). Página inteira #/ia: conversas à esquerda (guardadas só nesta aba do navegador), conversa no centro, caixa grande
     embaixo com o modo (⚖ Jurídico | 📋 Dados do escritório). Cada pergunta leva as 4 últimas trocas (memória da conversa). */
  function mdParaDom(txt) {
    const caixa = h('div', { class: 'ia-md' });
    const inline = s => { const out = []; const re = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*\s][^*]*\*|_[^_\s][^_]*_|`[^`]+`)/g; let i = 0, m;
      while ((m = re.exec(s))) { if (m.index > i) out.push(s.slice(i, m.index)); const t = m[0];
        out.push(/^(\*\*|__)/.test(t) ? h('strong', {}, t.slice(2, -2)) : t[0] === '`' ? h('code', {}, t.slice(1, -1)) : h('em', {}, t.slice(1, -1))); i = m.index + t.length; }
      if (i < s.length) out.push(s.slice(i)); return out; };
    const linhas = String(txt || '').replace(/\r/g, '').split('\n');
    let lista = null, tipo = '';
    for (let n = 0; n < linhas.length; n++) {
      const t = linhas[n].trim();
      if (/^\|.*\|$/.test(t) && n + 1 < linhas.length && /^\|?\s*:?-{2,}/.test(linhas[n + 1].trim())) { // tabela
        const cel = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const cab = cel(t); n += 2; const corpo = [];
        while (n < linhas.length && /^\|.*\|$/.test(linhas[n].trim())) { corpo.push(cel(linhas[n])); n++; }
        n--; lista = null;
        caixa.append(h('div', { class: 'ia-tab' }, h('table', {}, h('thead', {}, h('tr', {}, cab.map(c => h('th', {}, inline(c))))), h('tbody', {}, corpo.map(r => h('tr', {}, r.map(c => h('td', {}, inline(c)))))))));
        continue;
      }
      const ul = /^[-*•]\s+(.*)/.exec(t), ol = /^\d+[.)]\s+(.*)/.exec(t), tit = /^(#{1,4})\s+(.*)/.exec(t), cit = /^>\s?(.*)/.exec(t);
      if (ul || ol) { const k = ul ? 'ul' : 'ol'; if (!lista || tipo !== k) { lista = h(k); tipo = k; caixa.append(lista); } lista.append(h('li', {}, inline((ul || ol)[1]))); continue; }
      lista = null; tipo = '';
      if (!t) continue;
      if (tit) caixa.append(h(tit[1].length <= 2 ? 'h3' : 'h4', {}, inline(tit[2].replace(/\*\*/g, ''))));
      else if (cit) caixa.append(h('blockquote', {}, inline(cit[1])));
      else if (/^---+$/.test(t)) caixa.append(h('hr'));
      else caixa.append(h('p', {}, inline(t)));
    }
    return caixa;
  }
  function abrirAssistente() { location.hash = '#/ia'; } // 8.58.4 (pedido da usuária): o botão leva à aba da IA Jurídica, sem tela à direita
  const IA_CHAVE = () => 'ia_conversas_' + (sessao && sessao.usuario ? sessao.usuario.usuario : '');
  function iaLer() { try { return JSON.parse(sessionStorage.getItem(IA_CHAVE()) || '[]'); } catch (e) { return []; } }
  function iaGuardar(l) { try { sessionStorage.setItem(IA_CHAVE(), JSON.stringify(l.slice(0, 30))); } catch (e) { /* cheio */ } }
  async function telaIA(params) { const x = iaMontar({ convId: params.get('c') || '' }); mostrar(x.raiz); setTimeout(x.foco, 50); }
  /** 8.58.3: a mesma IA serve à página #/ia e à gaveta lateral (botão ⚡ ao lado da busca, em todas as telas). */
  function iaMontar(opc) {
    const compacto = !!opc.compacto;
    let convs = iaLer(), atual = opc.convId || '';
    const modo = 'auto'; // 8.58.2: uma caixa só — a IA entende se é dúvida jurídica ou pergunta sobre os dados do escritório
    let conv = convs.find(c => c.id === atual) || null;
    const nome = primeiroNome(sessao.usuario.nome || sessao.usuario.usuario);
    const raiz = h('div', { class: 'ia' + (compacto ? ' compacto' : '') }), lado = h('aside', { class: 'ia-lado' }), centro = h('section', { class: 'ia-centro' });
    const fala = h('div', { class: 'ia-fala', role: 'log', 'aria-live': 'polite' });
    const campo = h('textarea', { id: compacto ? 'ia-campo-g' : 'ia-campo', rows: 2, 'aria-label': 'Sua pergunta' });
    const enviar = h('button', { type: 'button', class: 'ia-enviar', 'aria-label': 'Enviar', title: 'Enviar (Enter)' }, '↑');
    const pils = h('span', { class: 'ia-tipo' }, '⚡ Direito, processos e dados do escritório');
    const marcarModo = () => { campo.placeholder = 'Pergunte qualquer coisa: uma dúvida jurídica, como funciona um procedimento, ou algo do escritório (prazos, audiências, um cliente, um processo)…'; };
    const compor = h('div', { class: 'ia-compor' }, campo, h('div', { class: 'ia-compor-pe' }, pils, h('span', { class: 'ia-dica' }, 'Enter envia · Shift+Enter pula linha'), enviar));
    const salvar = () => { if (!conv) return; conv.em = Date.now(); convs = [conv].concat(convs.filter(c => c.id !== conv.id)); iaGuardar(convs); desenharLado(); };
    function desenharLado() {
      lado.replaceChildren(h('button', { type: 'button', class: 'ia-nova', onclick: () => novaConversa() }, '＋ Nova conversa'),
        h('div', { class: 'ia-lado-t' }, 'Conversas'),
        convs.length ? h('nav', { class: 'ia-convs' }, convs.map(c => h('a', { href: '#/ia?c=' + c.id, class: 'ia-conv' + (conv && conv.id === c.id ? ' on' : '') }, h('span', {}, c.titulo), h('small', {}, new Date(c.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })))))
          : h('p', { class: 'ia-lado-vazio' }, 'As conversas ficam aqui enquanto o navegador estiver aberto.'),
        convs.length ? h('button', { type: 'button', class: 'ia-limpar', onclick: () => { convs = []; iaGuardar(convs); novaConversa(); } }, 'Apagar o histórico') : null);
    }
    function respostaEl(m) {
      const r = m.r || {};
      const acoes = h('div', { class: 'ia-acoes' },
        h('button', { type: 'button', onclick: ev => { const b = ev.currentTarget; navigator.clipboard.writeText(r.texto || '').then(() => { b.textContent = '✓ Copiado'; setTimeout(() => { b.textContent = '⧉ Copiar'; }, 1600); }).catch(() => avisar('Não consegui copiar.', true)); } }, '⧉ Copiar'),
        r.juridico ? h('a', { href: '#/juridico?q=' + encodeURIComponent(m.p) }, '🔎 Buscar julgados reais no STJ') : null,
        h('button', { type: 'button', onclick: () => { conv.msgs.splice(conv.msgs.indexOf(m), 1); perguntar(m.p, m.esc, m.modo); } }, '↻ Gerar de novo'));
      const corpo = [];
      if (r.caso && r.caso.numero) corpo.push(h('a', { class: 'ia-caso', href: r.caso.link }, '📁 Aplicado ao caso: ', h('b', {}, r.caso.cliente || 'cliente'), ' · ' + r.caso.numero));
      corpo.push(r.md ? mdParaDom(r.texto) : h('p', { class: 'ia-p' }, r.texto || ''));
      if (r.opcoes && r.opcoes.length) corpo.push(h('div', { class: 'ia-opcoes' }, r.opcoes.map(o => h('button', { type: 'button', onclick: () => perguntar(m.p, o.id, m.modo) }, h('b', {}, o.nome), o.extra ? h('small', {}, o.extra) : null))));
      if (r.linhas && r.linhas.length) corpo.push(h('div', { class: 'ia-tab' }, h('table', {}, h('thead', {}, h('tr', {}, (r.colunas || []).map(c => h('th', {}, c)))),
        h('tbody', {}, r.linhas.map(l => h('tr', { tabindex: '0', class: 'clicavel', onclick: () => { if (l.link) location.hash = l.link; }, onkeydown: ev => { if (ev.key === 'Enter' && l.link) location.hash = l.link; } }, l.c.map(v => h('td', {}, v))))))));
      if (r.abrir && !r.caso) corpo.push(h('a', { class: 'ia-caso', href: r.abrir }, 'Abrir a ficha →'));
      if (r.acao && r.acao.tipo === 'tarefa') {
        corpo.push(h('div', { class: 'ia-acao' }, h('div', {}, h('b', {}, 'Nova tarefa: '), r.acao.resumo), m.feito ? h('span', { class: 'ia-ok' }, '✓ ' + m.feito) : h('div', { class: 'mini-acoes' },
          botao('Criar a tarefa', async ev => { ev.currentTarget.disabled = true; try { await api('tarefas.salvar', { tarefa: Object.assign({ prioridade: 'normal' }, r.acao.tarefa) }); m.feito = 'Tarefa criada'; avisar('Tarefa criada.'); } catch (e) { avisar(e.message, true); } salvar(); desenhar(); }, 'mini'),
          botao('Cancelar', () => { m.feito = 'Cancelada'; salvar(); desenhar(); }, 'mini sec'))));
      }
      corpo.push(acoes);
      return h('div', { class: 'ia-resp' + (r.juridico ? ' jur' : '') }, h('div', { class: 'ia-resp-cab' }, h('span', { class: 'ia-selo', 'aria-hidden': 'true' }, '⚡'),
        h('b', {}, r.juridico ? 'IA Jurídica' : 'IA Jurídica · dados do escritório'), m.seg ? h('small', {}, 'respondeu em ' + m.seg + ' s') : null), h('div', { class: 'ia-resp-corpo' }, corpo));
    }
    function desenhar() {
      fala.replaceChildren();
      raiz.classList.toggle('vazia', !conv || !conv.msgs.length);
      if (!conv || !conv.msgs.length) {
        fala.append(h('div', { class: 'ia-boas' }, h('div', { class: 'ia-emblema', 'aria-hidden': 'true' }, h('span', {}, '⚡')),
          h('span', { class: 'ia-sobre' }, 'IA JURÍDICA · ARAÚJO ADVOCACIA'),
          h('h1', {}, 'Em que posso ajudar, ' + nome + '?'),
          h('p', {}, 'Pergunte sobre qualquer tema do Direito e como funciona cada procedimento. A resposta vem com fundamento legal, entendimento dos tribunais, prática, estratégia e riscos. Também respondo sobre os prazos, audiências, clientes e processos do escritório.')));
        return;
      }
      conv.msgs.forEach(m => {
        fala.append(h('div', { class: 'ia-eu' }, h('div', {}, m.p)));
        if (m.esperando) fala.append(h('div', { class: 'ia-resp pensando' }, h('div', { class: 'ia-resp-cab' }, h('span', { class: 'ia-selo', 'aria-hidden': 'true' }, '⚡'),
          h('b', {}, 'Pensando'), h('span', { class: 'ia-pontos' }, h('i'), h('i'), h('i'))),
          h('p', { class: 'ia-espera' }, 'Analisando a pergunta, a lei e os tribunais. Respostas completas levam de 15 a 60 segundos.')));
        else if (m.erro) fala.append(h('div', { class: 'ia-resp erro' }, h('p', {}, m.erro), botao('Tentar de novo', () => { conv.msgs.splice(conv.msgs.indexOf(m), 1); perguntar(m.p, m.esc, m.modo); }, 'mini sec')));
        else fala.append(respostaEl(m));
      });
      const ult = fala.lastElementChild; if (ult) ult.scrollIntoView({ block: conv.msgs[conv.msgs.length - 1].esperando ? 'end' : 'start', behavior: 'smooth' });
    }
    async function perguntar(texto, escolha, modoMsg) {
      texto = String(texto || '').trim(); if (!texto) return;
      if (!conv) { conv = { id: 'c' + Date.now().toString(36), titulo: texto.slice(0, 60), em: Date.now(), msgs: [] }; if (!compacto) history.replaceState(null, '', '#/ia?c=' + conv.id); }
      const md = modoMsg || modo;
      const ant = conv.msgs.filter(x => x.r && x.r.texto && x.r.juridico).slice(-4).map(x => ({ p: x.p, r: String(x.r.texto).slice(0, 2200) }));
      const m = { p: texto, esc: escolha || '', modo: md, esperando: true }; conv.msgs.push(m); salvar(); desenhar(); campo.value = ''; campo.style.removeProperty('height');
      const t0 = Date.now();
      try { m.r = await api('ia.assistente', { pergunta: texto, modo: md, conversa: ant, historico: ant.map(x => x.p), escolha_cliente: escolha || '' }); m.seg = Math.round((Date.now() - t0) / 1000); }
      catch (e) { m.erro = e.message || 'Não consegui responder agora.'; }
      delete m.esperando; salvar(); if (raiz.isConnected) desenhar();
    }
    enviar.addEventListener('click', () => perguntar(campo.value));
    campo.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); perguntar(campo.value); } });
    campo.addEventListener('input', () => { campo.style.setProperty('height', 'auto'); campo.style.setProperty('height', Math.min(220, campo.scrollHeight) + 'px'); });
    centro.append(h('header', { class: 'ia-cab' }, h('span', { class: 'ia-raio', 'aria-hidden': 'true' }, '⚡'), h('div', {}, h('b', {}, 'IA Jurídica'), h('small', {}, 'Direito material e processual · procedimentos · dados do escritório')),
      compacto ? h('div', { class: 'ia-cab-bts' }, h('button', { type: 'button', class: 'ia-cab-nova', title: 'Nova conversa', onclick: () => novaConversa() }, '＋'), h('a', { class: 'ia-cab-nova', href: '#/ia', title: 'Abrir em tela inteira', onclick: () => { fecharGavetaIA(); if (conv) setTimeout(() => { location.hash = '#/ia?c=' + conv.id; }, 0); } }, '⤢'), h('button', { type: 'button', class: 'ia-cab-nova', title: 'Fechar', 'aria-label': 'Fechar', onclick: () => fecharGavetaIA() }, '✕'))
        : h('button', { type: 'button', class: 'ia-cab-nova', onclick: () => novaConversa() }, '＋ Nova conversa')), fala, h('div', { class: 'ia-baixo' }, compor, h('p', { class: 'ia-aviso' }, 'A IA auxilia; a decisão é sempre da advogada. Nomes e números de processo vão à IA trocados por códigos.')));
    function novaConversa() { conv = null; if (!compacto) { if (location.hash !== '#/ia') location.hash = '#/ia'; } desenharLado(); desenhar(); campo.focus(); }
    raiz.append(compacto ? null : lado, centro);
    desenharLado(); marcarModo(); desenhar();
    return { raiz, foco: () => campo.focus(), recarregar: () => { convs = iaLer(); if (conv) conv = convs.find(c => c.id === conv.id) || conv; desenhar(); } };
  }
  function abrirGavetaIA() {
    let g = document.getElementById('ia-gaveta');
    if (!g) { const x = iaMontar({ compacto: true }); g = h('aside', { id: 'ia-gaveta', class: 'ia-gaveta', 'aria-label': 'IA Jurídica' }, x.raiz); g.foco = x.foco; g.recarregar = x.recarregar; document.body.append(g); }
    else if (g.recarregar) g.recarregar();
    requestAnimationFrame(() => g.classList.add('aberta')); document.body.classList.add('ia-gaveta-on'); setTimeout(() => g.foco && g.foco(), 120);
  }
  function fecharGavetaIA() { const g = document.getElementById('ia-gaveta'); if (g) g.classList.remove('aberta'); document.body.classList.remove('ia-gaveta-on'); }
  function alternarGavetaIA() { const g = document.getElementById('ia-gaveta'); if (g && g.classList.contains('aberta')) fecharGavetaIA(); else if (location.hash.startsWith('#/ia')) document.getElementById('ia-campo') && document.getElementById('ia-campo').focus(); else abrirGavetaIA(); }
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && document.body.classList.contains('ia-gaveta-on')) fecharGavetaIA(); });
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#/ia')) fecharGavetaIA(); });
  function montarCronometro() {
    const barra = document.getElementById('barra-topo'); if (!barra || !sessao) return;
    let el = document.getElementById('crono'); if (!el) { el = h('div', { id: 'crono', class: 'crono' }); barra.insertBefore(el, document.getElementById('subabas')); }
    const desenhar = r => {
      clearInterval(cronoTimer);
      if (r && r.rodando) {
        const ini = Date.parse(r.rodando.inicio), tempo = h('b', { class: 'crono-t' });
        const tick = () => { const s = Math.max(0, Math.floor((Date.now() - ini) / 1000)); tempo.textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
        tick(); cronoTimer = setInterval(tick, 1000);
        el.replaceChildren(h('button', { type: 'button', class: 'crono-bt rodando', title: 'Parar o cronômetro: ' + (r.rodando.descricao || 'sem descrição'), onclick: () => dialogoPararCrono(r.rodando, () => api('horas.listar', {}).then(desenhar)) },
          h('span', { class: 'crono-ponto', 'aria-hidden': 'true' }), tempo, h('span', { class: 'crono-desc' }, r.rodando.descricao || r.rodando.cliente || 'trabalhando')));
      } else el.replaceChildren(h('button', { type: 'button', class: 'crono-bt', title: 'Ligar o cronômetro de horas', onclick: () => dialogoLigarCrono(() => api('horas.listar', {}).then(desenhar)) }, '⏱ Horas'));
    };
    api('horas.listar', {}).then(desenhar).catch(() => el.replaceChildren());
  }
  async function listaClientesLeve() { try { const c = await api('clientes.listar', {}); return (Array.isArray(c) ? c : c.lista || []).map(x => ({ id: x.id, nome: x.nome })); } catch (e) { return []; } }
  function campoCliente(clientes, valor) {
    const id = 'dl-' + Math.random().toString(36).slice(2, 8);
    const inp = h('input', { list: id, placeholder: 'Cliente (opcional)', value: valor || '', 'aria-label': 'Cliente' });
    return { el: h('span', {}, inp, h('datalist', { id }, clientes.slice(0, 3000).map(c => h('option', { value: c.nome })))), id: () => { const c = clientes.find(x => x.nome === inp.value.trim()); return c ? c.id : ''; } };
  }
  async function dialogoLigarCrono(depois) {
    const clientes = await listaClientesLeve();
    const desc = h('input', { type: 'text', maxlength: 300, placeholder: 'O que você vai fazer? (ex.: réplica do processo do Fulano)', 'aria-label': 'O que vai fazer' });
    const cli = campoCliente(clientes, ''), fat = h('input', { type: 'checkbox', checked: true });
    const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, '⏱ Ligar o cronômetro'), h('label', { class: 'campo' }, h('span', {}, 'Atividade'), desc), h('label', { class: 'campo' }, h('span', {}, 'Cliente'), cli.el),
      h('label', { class: 'cx-check' }, fat, ' Pode ir para a fatura do cliente'),
      h('div', { class: 'acoes' }, botao('▶ Começar', async () => { try { await api('horas.iniciar', { descricao: desc.value, cliente_id: cli.id(), faturavel: fat.checked ? 'sim' : 'nao' }); caixa.close(); depois && depois(); } catch (e) { avisar(e.message, true); } }),
        botao('Cancelar', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal(); desc.focus();
  }
  function dialogoPararCrono(x, depois) {
    const desc = h('input', { type: 'text', maxlength: 300, value: x.descricao || '', 'aria-label': 'O que fez' });
    const caixa = h('dialog', { class: 'dialogo' }, h('h2', {}, '⏹ Parar o cronômetro'), h('p', { class: 'peq' }, 'Começou ' + quando(x.inicio) + (x.cliente ? ' · ' + x.cliente : '')),
      h('label', { class: 'campo' }, h('span', {}, 'O que você fez'), desc),
      h('div', { class: 'acoes' }, botao('Parar e salvar', async () => { try { const r = await api('horas.parar', { id: x.id, descricao: desc.value }); caixa.close(); avisar('Salvo: ' + hm(r.minutos) + '.'); depois && depois(); } catch (e) { avisar(e.message, true); } }),
        botao('Continuar contando', () => caixa.close(), 'sec')));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
  }
  async function telaHoras(params) {
    carregando();
    const admin = !!sessao.usuario.pode.usuarios, hoje = hojeISO();
    const de = params.get('de') || isoSoma(hoje, -30), ate = params.get('ate') || hoje, quem = params.get('quem') || '';
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) q.set(k, v); else q.delete(k); }); location.hash = '#/horas' + (q.toString() ? '?' + q : ''); };
    const [r, clientes] = await Promise.all([api('horas.listar', { de, ate, usuario: quem }), listaClientesLeve()]);
    const porDia = {}; r.lista.forEach(x => { (porDia[x.dia] = porDia[x.dia] || []).push(x); });
    const cli = campoCliente(clientes, '');
    const fDesc = h('input', { type: 'text', maxlength: 300, placeholder: 'O que foi feito', 'aria-label': 'Atividade' }), fDur = h('input', { type: 'text', placeholder: '1h30', 'aria-label': 'Tempo', class: 'hr-dur' }),
      fDia = h('input', { type: 'date', value: hoje, 'aria-label': 'Dia' });
    const lancar = h('div', { class: 'caixa hr-lancar' }, h('b', {}, 'Lançar horas à mão'), fDia, fDesc, cli.el, fDur,
      botao('＋ Lançar', async () => { try { await api('horas.salvar', { dia: fDia.value, descricao: fDesc.value, cliente_id: cli.id(), duracao: fDur.value }); avisar('Horas lançadas.'); rota(); } catch (e) { avisar(e.message, true); } }));
    const tot = r.totais || {};
    const blocoTot = h('div', { class: 'inss-nums' }, h('div', { class: 'cx-card' }, h('b', {}, hm(tot.minutos)), h('span', {}, 'no período')), h('div', { class: 'cx-card k-verde' }, h('b', {}, hm(tot.faturavel)), h('span', {}, 'podem ir para fatura')),
      ...Object.entries(tot.porCliente || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => h('div', { class: 'cx-card' }, h('b', {}, hm(v)), h('span', {}, k))));
    const linha = x => h('div', { class: 'hr-item' + (x.rodando ? ' rodando' : '') },
      h('b', { class: 'hr-tempo' }, x.rodando ? '▶ ' + hm(x.minutos) : hm(x.minutos)), h('div', { class: 'hr-oque' }, h('div', {}, x.descricao || '(sem descrição)'),
        h('div', { class: 'peq' }, [x.cliente, x.numero, admin && !quem ? x.nome : '', x.faturado_em ? 'faturado (' + x.fatura_id + ')' : x.faturavel ? '' : 'não vai para fatura'].filter(Boolean).join(' · '))),
      x.faturado_em || x.rodando ? null : botao('Apagar', async () => { if (!confirm('Apagar este registro de horas?')) return; try { await api('horas.salvar', { id: x.id, apagar: 1 }); rota(); } catch (e) { avisar(e.message, true); } }, 'mini sec'));
    mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Horas trabalhadas'), h('p', {}, 'Ligue o cronômetro no topo (⏱ Horas) ou lance à mão. As horas faturáveis entram na fatura do cliente (Cobranças › Fatura do cliente).'))),
      h('div', { class: 'cx-filtros' }, h('label', {}, 'De ', h('input', { type: 'date', value: de, onchange: e => ir({ de: e.target.value }) })), h('label', {}, ' até ', h('input', { type: 'date', value: ate, onchange: e => ir({ ate: e.target.value }) })),
        admin ? h('select', { 'aria-label': 'Pessoa', onchange: e => ir({ quem: e.target.value }) }, h('option', { value: '' }, 'Toda a equipe'), r.equipe.map(q => h('option', { value: q.usuario, selected: q.usuario === quem }, q.nome))) : null),
      blocoTot, lancar,
      Object.keys(porDia).length ? h('div', { class: 'cx-lista' }, Object.keys(porDia).sort().reverse().map(d => h('section', { class: 'imp-dia' },
        h('h3', {}, tituloDia(d, hoje), ' · ', hm(porDia[d].reduce((s, x) => s + x.minutos, 0))), porDia[d].map(linha)))) : h('p', { class: 'ini-vazio' }, 'Nenhuma hora registrada neste período.'));
  }

  /* ---------- 8.56 Fatura consolidada do cliente (Cobranças › Ferramentas) ---------- */
  function blocoFatura(params) {
    const box = h('div', { class: 'caixa' }), res = h('div', {});
    listaClientesLeve().then(clientes => {
      const cli = campoCliente(clientes, ''), ate = h('input', { type: 'date', value: isoSoma(hojeISO(), 30), 'aria-label': 'Até' }), de = h('input', { type: 'date', 'aria-label': 'De (opcional)' });
      const vh = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'R$ por hora (opcional)', 'aria-label': 'Valor da hora R$' });
      const ver = async () => {
        const id = cli.id(); if (!id) { avisar('Escolha o cliente.', true); return; }
        res.replaceChildren(h('p', { class: 'peq' }, 'Calculando…'));
        try {
          const f = await api('fin.fatura', { cliente_id: id, de: de.value, ate: ate.value, valor_hora: vh.value });
          const tab = (tit, itens, cols) => itens.length ? [h('h3', {}, tit), h('table', { class: 'tabela compacta' }, h('tbody', {}, itens.map(cols)))] : null;
          res.replaceChildren(
            tab('Honorários a cobrar', f.parcelas, p => h('tr', {}, h('td', {}, p.descricao + (p.atrasada ? ' (em atraso)' : '')), h('td', {}, dataBR(p.vencimento)), h('td', { class: 'num' }, reais(p.valor)))),
            tab('Horas', f.horas, x => h('tr', {}, h('td', {}, dataBR(x.dia)), h('td', {}, x.descricao), h('td', {}, hm(x.minutos) + (x.valor_hora ? ' × ' + reais(x.valor_hora) : ' (sem valor da hora)')), h('td', { class: 'num' }, reais(x.valor)))),
            tab('Despesas a reembolsar', f.despesas, x => h('tr', {}, h('td', {}, dataBR(x.dia)), h('td', {}, x.descricao), h('td', { class: 'num' }, reais(x.valor)))),
            h('p', { class: 'fat-total' }, 'Total: ', h('b', {}, reais(f.totais.total))),
            f.totais.total > 0 ? botao('📄 Gerar a fatura (PDF)', async ev => { ev.target.disabled = true; try { const g = await api('fin.fatura.gerar', { cliente_id: id, de: de.value, ate: ate.value, valor_hora: vh.value });
              avisar('Fatura ' + g.numero + ' gerada na pasta do cliente.'); res.append(h('p', {}, h('a', { href: g.pdf, target: '_blank', rel: 'noopener' }, 'Abrir o PDF'), ' · ', h('a', { href: g.doc, target: '_blank', rel: 'noopener' }, 'editar no Google Docs'))); }
              catch (e) { avisar(e.message, true); } finally { ev.target.disabled = false; } }) : h('p', { class: 'peq' }, 'Nada a faturar neste período.'));
        } catch (e) { res.replaceChildren(h('p', { class: 'erro' }, e.message)); }
      };
      box.replaceChildren(h('p', { class: 'peq fin-dica' }, 'Junta numa fatura só: as parcelas de honorário a cobrar até a data, as horas faturáveis ainda não faturadas e as despesas reembolsáveis do cliente.'),
        h('div', { class: 'cx-filtros' }, cli.el, h('label', {}, 'De ', de), h('label', {}, 'até ', ate), vh, botao('Ver a fatura', ver)), res);
    });
    return box;
  }

  /* ---------- 8.55 Comissões de indicação (Cobranças › Ferramentas) ---------- */
  function blocoComissoes() {
    const box = h('div', {}, h('p', { class: 'peq' }, 'Carregando as comissões…'));
    api('comissoes.listar', {}).then(r => {
      const abertas = r.lista.filter(x => x.situacao === 'a pagar'), sel = new Set();
      const linha = x => h('tr', {}, h('td', {}, x.situacao === 'a pagar' ? h('input', { type: 'checkbox', 'aria-label': 'Escolher', onchange: e => e.target.checked ? sel.add(x.id) : sel.delete(x.id) }) : ''),
        h('td', {}, h('b', {}, x.indicador)), h('td', {}, x.cliente_nome), h('td', { class: 'peq' }, x.observacoes), h('td', { class: 'num' }, reais(x.base) + ' × ' + String(x.pct).replace('.', ',') + '%'),
        h('td', { class: 'num' }, h('b', {}, reais(x.valor))), h('td', {}, x.situacao === 'paga' ? h('span', { class: 'tag ok' }, 'paga ' + dataBR(x.paga_em).slice(0, 5)) : x.situacao === 'cancelada' ? h('span', { class: 'tag' }, 'não vai pagar') :
          botao('Não vai pagar', async () => { const m = prompt('Por que não vai pagar esta comissão?'); if (!m) return; try { await api('comissoes.cancelar', { id: x.id, motivo: m }); rota(); } catch (e) { avisar(e.message, true); } }, 'mini sec')));
      box.replaceChildren(h('p', { class: 'peq fin-dica' }, 'Quem indicou o cliente recebe a porcentagem combinada quando o escritório RECEBE (cadastro do cliente › Indicação). A comissão nasce sozinha a cada parcela paga; "Paguei" lança a despesa no Caixa.'),
        h('div', { class: 'inss-nums' }, r.indicadores.slice(0, 6).map(o => h('div', { class: 'cx-card' + (o.a_pagar ? ' k-ambar' : '') }, h('b', {}, reais(o.a_pagar)), h('span', {}, o.indicador), h('small', {}, `${o.clientes} cliente(s) · já pago ${reais(o.pago)}`)))),
        abertas.length ? h('div', { class: 'acoes' }, botao('✓ Paguei as marcadas', async () => { if (!sel.size) { avisar('Marque as comissões pagas.', true); return; }
          try { const rr = await api('comissoes.pagar', { ids: [...sel] }); avisar(rr.comissoes + ' comissão(ões) paga(s) — lançado no Caixa.'); rota(); } catch (e) { avisar(e.message, true); } })) : null,
        r.lista.length ? h('div', { class: 'caixa' }, h('table', { class: 'tabela compacta' }, h('thead', {}, h('tr', {}, ['', 'Quem indicou', 'Cliente', 'De onde veio', 'Base', 'Comissão', ''].map(t => h('th', {}, t)))), h('tbody', {}, r.lista.map(linha))))
          : h('p', { class: 'ini-vazio' }, 'Nenhuma comissão ainda.'),
        r.indicados.length ? h('details', { class: 'caixa' }, h('summary', {}, `Clientes indicados (${r.indicados.length})`), h('ul', { class: 'lista-int' }, r.indicados.map(c => h('li', {}, h('a', { href: '#/cliente/' + c.id }, c.nome), ' · indicado por ', h('b', {}, c.indicado_por), c.pct ? ' · ' + String(c.pct).replace('.', ',') + '% ' + (c.base === 'todos' ? 'de todos os honorários' : 'do êxito') : ' · sem % definido')))) : null);
    }).catch(e => box.replaceChildren(h('p', { class: 'erro' }, e.message)));
    return box;
  }

  /* ---------- 8.56 IA jurídica: pesquisa de jurisprudência (só julgados reais) e rascunho de peça ---------- */
  async function telaJuridico(params) {
    carregando();
    const escolhidos = [];
    const resJ = h('div', {}), pergunta = h('textarea', { rows: 2, placeholder: 'Ex.: dano moral por atraso reiterado no pagamento de salário', 'aria-label': 'Tema da pesquisa' });
    const pesquisar = async ev => {
      if (pergunta.value.trim().length < 4) { avisar('Escreva o tema da pesquisa.', true); return; }
      ev.target.disabled = true; resJ.replaceChildren(h('p', { class: 'peq' }, 'Pesquisando nas bases oficiais…'));
      try {
        const r = await api('ia.jurisprudencia', { pergunta: pergunta.value });
        resJ.replaceChildren(
          r.resumo ? h('div', { class: 'in-resumo' }, h('b', {}, '✨ O que os julgados encontrados dizem: '), r.resumo, h('div', { class: 'peq' }, 'Resumo feito só com as ementas abaixo, lidas da base oficial. Confira cada uma antes de usar.')) : null,
          r.itens.length ? h('div', { class: 'jr-lista' }, r.itens.map(x => {
            const ck = h('input', { type: 'checkbox', 'aria-label': 'Usar na peça', onchange: e => { const i = escolhidos.indexOf(x); if (e.target.checked && i < 0) escolhidos.push(x); else if (!e.target.checked && i >= 0) escolhidos.splice(i, 1); } });
            return h('article', { class: 'jr-item' }, h('div', { class: 'jr-cab' }, h('label', { class: 'cx-check' }, ck, ' usar na peça'), h('b', {}, x.tribunal + ' · ' + x.processo), h('span', { class: 'peq' }, [x.orgao, x.relator, x.data].filter(Boolean).join(' · '))),
              h('p', { class: 'jr-ementa' }, x.ementa), h('div', { class: 'acoes' }, h('a', { class: 'link', href: x.url, target: '_blank', rel: 'noopener noreferrer' }, 'ver na fonte oficial'), ' ',
                h('button', { type: 'button', class: 'link', onclick: () => copiar(`${x.tribunal}, ${x.processo}${x.orgao ? ', ' + x.orgao : ''}${x.relator ? ', Rel. ' + x.relator : ''}${x.data ? ', julgado em ' + x.data : ''}. Ementa: ${x.ementa}`, 'Citação copiada.') }, 'copiar citação')));
          })) : h('div', { class: 'nota alerta' }, 'Não trouxe julgados: ', r.erro || 'nada encontrado', '. O painel nunca inventa julgado — pesquise direto nas bases oficiais pelos links abaixo.'),
          h('details', { class: 'jr-links', open: !r.itens.length }, h('summary', {}, 'Pesquisar nas bases oficiais'), h('ul', { class: 'lista-int' }, r.links.map(l => h('li', {}, h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.nome))))));
      } catch (e) { resJ.replaceChildren(h('p', { class: 'erro' }, e.message)); } finally { ev.target.disabled = false; }
    };
    const procs = await api('processos.listar', {}).catch(() => []);
    const lp = (Array.isArray(procs) ? procs : []).filter(p => p.numero && p.status !== 'arquivado');
    const dlId = 'dl-procs-ia';
    const proc = h('input', { list: dlId, placeholder: 'Número do processo ou nome do cliente', 'aria-label': 'Processo' });
    const tipo = h('select', { 'aria-label': 'Tipo da peça' }, [['manifestacao', 'Manifestação'], ['replica', 'Réplica à contestação'], ['contrarrazoes', 'Contrarrazões'], ['recurso_ordinario', 'Recurso ordinário (trabalhista)'],
      ['apelacao', 'Apelação'], ['embargos_declaracao', 'Embargos de declaração'], ['impugnacao_laudo', 'Manifestação sobre o laudo pericial'], ['quesitos', 'Quesitos para a perícia'],
      ['alegacoes_finais', 'Razões / alegações finais'], ['recurso_inss', 'Recurso ordinário ao INSS'], ['livre', 'Peça livre']].map(([v, t]) => h('option', { value: v }, t)));
    const instr = h('textarea', { rows: 4, placeholder: 'O que a peça precisa dizer (fatos, pedidos, o que rebater). Quanto mais claro, melhor o rascunho.', 'aria-label': 'Instruções' });
    const resP = h('div', {});
    const gerar = async ev => {
      const v = proc.value.trim(), p = lp.find(x => v.includes(x.numero)) || lp.find(x => x.cliente_nome && x.cliente_nome === v);
      if (!p) { avisar('Escolha o processo da lista.', true); return; }
      ev.target.disabled = true; resP.replaceChildren(h('p', { class: 'peq' }, 'Escrevendo o rascunho… (pode levar até 1 minuto)'));
      try { const r = await api('ia.peca', { processo_id: p.id, tipo: tipo.value, instrucoes: instr.value, julgados: escolhidos });
        resP.replaceChildren(h('div', { class: 'nota ok' }, '✓ Rascunho criado na pasta do cliente: ', h('a', { href: r.doc, target: '_blank', rel: 'noopener' }, 'abrir no Google Docs'), '. Revise tudo: o que estiver "[NÃO CONSTA — conferir]" a IA não sabia.')); }
      catch (e) { resP.replaceChildren(h('p', { class: 'erro' }, e.message)); } finally { ev.target.disabled = false; }
    };
    mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'IA jurídica'), h('p', {}, 'A IA está aqui para nos auxiliar, nunca para nos substituir. Julgados só das bases oficiais; o rascunho usa só o que está no processo.'))),
      h('section', { class: 'caixa' }, h('h2', {}, '🔎 Pesquisa de jurisprudência'), pergunta, h('div', { class: 'acoes' }, botao('Pesquisar', pesquisar)), resJ),
      h('section', { class: 'caixa' }, h('h2', {}, '📝 Rascunho de peça'), h('div', { class: 'campos' },
        h('label', { class: 'campo largo' }, h('span', {}, 'Processo'), proc, h('datalist', { id: dlId }, lp.slice(0, 2000).map(p => h('option', { value: p.numero + ' — ' + (p.cliente_nome || '') })))),
        h('label', { class: 'campo' }, h('span', {}, 'Tipo da peça'), tipo), h('label', { class: 'campo largo' }, h('span', {}, 'Instruções'), instr)),
        h('p', { class: 'peq' }, 'Os julgados marcados "usar na peça" na pesquisa acima entram no rascunho; nenhum outro é citado.'), h('div', { class: 'acoes' }, botao('✨ Escrever o rascunho', gerar)), resP));
  }

  /* ---------- 8.56 Explicar o andamento ao cliente (IA, com aprovação) ---------- */
  async function dialogoExplicar(x, depois) {
    const caixa = h('dialog', { class: 'dialogo' }), area = h('textarea', { rows: 7, 'aria-label': 'Mensagem ao cliente' }, 'Escrevendo…');
    const acoes = h('div', { class: 'acoes' });
    caixa.append(h('h2', {}, '✨ Explicar ao cliente'), h('p', { class: 'peq' }, (x.cliente || '') + ' · ' + x.rotulo + ': ' + x.texto), area, acoes, h('p', { class: 'peq' }, 'Revise antes de mandar. Sem prazo interno e sem promessa.'));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal();
    let r;
    try { r = await api('ia.explicarAndamento', { chave: x.chave, numero: x.numero, processo_id: x.processo_id, texto: x.rotulo + ': ' + x.texto, dia: x.dia }); area.value = r.texto; }
    catch (e) { area.value = ''; avisar(e.message, true); return; }
    const mandar = async canal => { try { await api('explicacoes.enviar', { id: r.id, texto: area.value, canal }); avisar(canal === 'email' ? 'E-mail enviado ao cliente.' : canal === 'descartar' ? 'Descartada.' : 'Marcado como enviado.'); caixa.close(); depois && depois(); } catch (e) { avisar(e.message, true); } };
    const tel = telefoneWhats(r.telefone || '');
    acoes.replaceChildren(r.email ? botao('📧 Mandar por e-mail', () => mandar('email')) : h('span', { class: 'peq' }, 'sem e-mail no cadastro'),
      tel ? h('a', { class: 'btn wa', href: 'https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel) + '?text=' + encodeURIComponent(area.value), target: '_blank', rel: 'noopener noreferrer', onclick: ev => { ev.currentTarget.href = 'https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel) + '?text=' + encodeURIComponent(area.value); mandar('whatsapp'); } }, 'WhatsApp') : null,
      botao('Escrever de novo', async () => { area.value = 'Escrevendo…'; try { r = await api('ia.explicarAndamento', { chave: x.chave, numero: x.numero, processo_id: x.processo_id, texto: x.rotulo + ': ' + x.texto, dia: x.dia, refazer: 1 }); area.value = r.texto; } catch (e) { avisar(e.message, true); } }, 'sec'),
      botao('Não mandar', () => mandar('descartar'), 'sec'));
  }

  /* 8.55: a lista de Expedientes do PJe (copiar e colar) deixa as datas do painel iguais às do PJe; prévia antes de aplicar */
  function dialogoListaPje() {
    const area = h('textarea', { rows: 9, placeholder: 'No PJe: Painel do advogado › Expedientes. Aperte Ctrl+A e Ctrl+C na página e cole aqui (Ctrl+V).', 'aria-label': 'Lista do PJe' });
    const res = h('div', { class: 'pje-res' });
    const mostrarRes = (r, aplicado) => {
      const bloco = (tit, l, cls) => l.length ? h('details', { class: 'pje-bl ' + (cls || ''), open: l.length <= 12 }, h('summary', {}, tit + ' (' + l.length + ')'), h('ul', {}, l.map(x => h('li', {}, x)))) : null;
      res.replaceChildren(h('p', {}, h('b', {}, r.linhas + ' processo(s) na lista. '), aplicado ? 'Aplicado.' : 'Prévia — nada foi mudado ainda.'),
        bloco(aplicado ? 'Ajustados para a data do PJe' : 'Vão ficar com a data do PJe', r.ajustados, 'ajust'), bloco(aplicado ? 'Prazos novos criados' : 'Prazos novos (não estavam no painel)', r.novos, 'novo'),
        bloco('Já estavam iguais', r.iguais), bloco('Vencidos há mais de 10 dias (não criados)', r.vencidos), bloco('Processo não cadastrado no painel', r.sem_processo));
    };
    const caixa = h('dialog', { class: 'dialogo dlg-largo' }, h('h2', {}, '📥 Trazer a lista de expedientes do PJe'),
      h('p', { class: 'peq' }, 'O PJe mostra o prazo que a vara lançou em cada expediente; o painel, quando o texto não diz o prazo, usa o mais curto (5 dias) por segurança. Colando a lista, cada prazo fica IGUAL ao do PJe (o robô não muda mais) e o que faltar no painel vira prazo novo. Ler a lista não dá ciência de nada no PJe.'),
      area, res, h('div', { class: 'acoes' },
        botao('Ver o que muda', async ev => { ev.target.disabled = true; try { mostrarRes(await api('prazos.importarPje', { texto: area.value, ver: 1 }), false); } catch (e) { avisar(e.message, true); } finally { ev.target.disabled = false; } }, 'sec'),
        botao('✓ Aplicar', async ev => { ev.target.disabled = true; try { const r = await api('prazos.importarPje', { texto: area.value }); mostrarRes(r, true); avisar(`Lista do PJe aplicada: ${r.ajustados.length} ajustado(s), ${r.novos.length} novo(s).`); } catch (e) { avisar(e.message, true); } finally { ev.target.disabled = false; } }),
        botao('Fechar', () => { caixa.close(); rota(); }, 'sec')));
    caixa.addEventListener('close', () => caixa.remove()); document.body.append(caixa); caixa.showModal(); area.focus();
  }

  async function telaPrazo(id, params) {
    carregando();
    const novo = id === 'novo';
    const [procs, lista] = await Promise.all([api('processos.listar', {}), novo ? Promise.resolve([]) : api('prazos.listar', { encerrados: true })]);
    let z = novo ? { processo_id: params.get('processo') || '', contagem: 'uteis', ciencia: hojeISO() } : lista.find(x => x.id === id);
    if (!z) z = (await apiFresco('prazos.listar', { encerrados: true })).find(x => x.id === id);
    if (!z) throw new Error('Prazo não encontrado.');
    const opcoes = [['', '— escolha o processo —']].concat(procs.filter(p => p.numero).map(p => [p.id, p.numero + ' · ' + (p.cliente_nome || 'cliente a identificar')]));
    const form = h('form', { class: 'caixa', novalidate: true },
      h('div', { class: 'campos' },
        campo('processo_id', 'Processo', z.processo_id, { opcoes, largo: true }),
        campo('descricao', 'O que fazer', z.descricao, { max: 200, dica: 'Ex.: Contestação, Recurso ordinário, Manifestação' }),
        campo('dias', 'Dias do prazo', z.dias, { modo: 'numeric', max: 3 }),
        campo('contagem', 'Contagem', z.contagem, { opcoes: [['uteis', 'Dias úteis'], ['corridos', 'Dias corridos (ex.: criminal)']] }),
        campo('ciencia', 'Data da ciência / publicação', z.ciencia, { tipo: 'date' }),
        campo('fatal', 'Data fatal (só se quiser digitar à mão)', '', { tipo: 'date' }),
        // 8.55: aviso no canto da tela de quem cuida, X dias antes; etiqueta livre (aparece na lista)
        campo('alerta_dias', 'Avisar quantos dias antes', z.alerta_dias || '', { opcoes: [['', 'Não avisar'], ['1', '1 dia antes'], ['2', '2 dias antes'], ['3', '3 dias antes'], ['5', '5 dias antes'], ['7', '7 dias antes'], ['10', '10 dias antes']] }),
        campo('etiqueta', 'Etiqueta', z.etiqueta || '', { max: 40, dica: 'ex.: urgente, recurso, cliente difícil' }),
        campo('observacoes', 'Observações', z.observacoes, { area: true, largo: true })),
      h('p', { class: 'peq' }, 'Deixe a data fatal em branco para o painel calcular a partir da ciência, contando dias úteis, feriados e o recesso.'),
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, novo ? 'Lançar prazo' : 'Salvar'), h('a', { class: 'btn sec', href: '#/prazos' }, 'Voltar')),
      h('p', { class: 'erro' }));
    aoEnviar(form, async fd => {
      const d = Object.fromEntries(fd.entries());
      if (!novo) d.id = z.id;
      if (!d.fatal) delete d.fatal;
      const r = await api('prazos.salvar', { prazo: d });
      avisar(r.fatal ? 'Prazo salvo. Data fatal: ' + dataBR(r.fatal) + '.' : 'Prazo salvo, ainda sem data fatal (faltam os dias ou a ciência).');
      location.hash = '#/prazo/' + r.id;
      if (!novo) telaPrazo(r.id, new URLSearchParams());
    });
    const info = novo ? null : h('div', { class: 'caixa' },
      h('div', { class: 'linha-info' }, h('div', {}, h('div', { class: 'peq' }, 'Data fatal'), h('strong', { class: 'grande' }, z.fatal ? dataBR(z.fatal) : '—'), ' ', etiquetaContagem(z.fatal)),
        h('div', {}, etiquetaPrazo(z)), botoesPrazo(z)),
      h('p', {}, h('span', { class: 'num' }, z.numero), ' · ', z.cliente || 'cliente a identificar', ' · ', acessoTribunal(z.numero)),
      passosPrazo(z),
      z.ciencia_tipo ? h('p', { class: 'peq' }, 'Ciência: ' + z.ciencia_tipo) : null,
      z.responsavel ? h('p', { class: 'peq' }, 'Responsável: ' + z.responsavel + ' · ', h('a', { href: '#/tarefas?quem=todos' }, 'ver no quadro de tarefas')) : null,
      h('div', { class: 'ia-caixa' + (/⚠/.test(z.resumo_ia || '') ? ' ia-alerta' : /estimativa/.test(z.resumo_ia || '') ? ' ia-estimativa' : '') },
        z.resumo_ia ? h('p', {}, z.resumo_ia, h('span', { class: 'peq' }, ' — resumo automático; confira no processo antes de agir.')) : h('p', { class: 'peq' }, 'Sem resumo da IA ainda. Se o aviso não trouxer o texto do ato, a IA estima pelo nome do ato e pelas movimentações do processo.'),
        botao(z.resumo_ia ? 'Resumir de novo com IA' : 'Resumir com IA', async ev => {
          ev.target.disabled = true; ev.target.textContent = 'Lendo a intimação…';
          try { await api('ia.resumirPrazo', { id: z.id }); avisar('Resumo da IA pronto.'); telaPrazo(z.id, new URLSearchParams()); }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = 'Resumir com IA'; }
        }, 'sec mini')),
      /^ato:/.test(z.observacoes || '') ? null : h('div', { class: 'acoes-sec' }, botao('📅 Marcar audiência ou perícia na agenda', () => caixaMarcarAto({ intimacao_id: z.intimacao_id || '', processo_id: z.processo_id, numero: z.numero, texto: [z.descricao, z.observacoes, z.resumo_ia].join(' ') }), 'sec mini'),
        h('span', { class: 'peq' }, ' Este prazo continua na lista.')),
      h('p', { class: 'peq' }, 'Origem: ' + z.origem + (z.observacoes ? ' · ' + z.observacoes : '')));
    const procZ = procs.find(p => p.id === z.processo_id);
    mostrar(h('div', { class: 'cab' }, h('h1', {}, novo ? 'Novo prazo' : oQueFazer(z).titulo), novo ? null : h('p', { class: 'peq' }, z.descricao)), info, novo ? null : blocoMemoriaPrazo(z), novo ? null : notasDoCliente(procZ && procZ.cliente_id), form);
  }
  /** 8.37.2: o caminho do prazo em passos (o que já foi feito fica ✓): conferir no tribunal → fazer até a meta → avisar o cliente → Conferido → OK. */
  function passosPrazo(z) {
    if (!SITUACOES_ABERTAS.includes(z.situacao) && z.situacao !== 'cumprido') return null;
    const conferir = filaDe(z) === 'conferir', feito = z.situacao === 'cumprido', tipoAviso = z.avisar_cliente || avisoCliente(z.descricao, z.observacoes, z.resumo_ia);
    const meta = z.fatal ? metaInterna(z.fatal) : '';
    const passos = [
      conferir || z.situacao === 'conferido' ? ['Conferir o ato e a data no tribunal', z.situacao === 'conferido' || feito, z.situacao === 'conferido' ? 'conferido' + (z.conferido_por ? ' por ' + z.conferido_por : '') : 'o aviso não deixa claro: abra no PJe/eproc e use "Conferi no tribunal" ou "📌 Data do PJe/eproc"'] : null,
      ['Fazer o ato' + (meta ? ' até ' + dataBR(meta) + ' (meta)' : ''), feito, z.fatal ? 'fatal ' + dataBR(z.fatal) : 'sem data fatal'],
      tipoAviso ? ['Avisar o cliente (' + tipoAviso + ')', false, 'botão "✨ Avisar": a IA escreve, você confere e manda'] : null,
      ['✓ Feito', feito, feito ? 'por ' + (z.cumprido_por || '—') : 'aperte quando terminar'],
      ['OK da administração', !!z.ok_em, z.ok_em ? 'OK de ' + z.ok_por : 'depois do Feito']].filter(Boolean);
    const atual = passos.findIndex(p => !p[1]);
    return h('ol', { class: 'passos-prazo' }, passos.map((p, i) => h('li', { class: p[1] ? 'ok' : i === atual ? 'agora' : '' },
      h('b', {}, (p[1] ? '✓ ' : '') + p[0]), h('small', {}, p[2]))));
  }
  /** 8.23: a conta do prazo, passo a passo (como o PJe faz), para conferir com o sistema do tribunal. */
  function blocoMemoriaPrazo(z) {
    const det = h('details', { class: 'caixa memoria-prazo' }, h('summary', {}, '🧮 Como o painel contou este prazo'), h('p', { class: 'peq' }, 'Calculando…'));
    det.addEventListener('toggle', () => {
      if (!det.open || det.dataset.ok) return; det.dataset.ok = '1';
      api('prazos.memoria', { id: z.id }).then(r => {
        det.lastChild.replaceWith(h('div', {},
          h('ol', { class: 'memoria-passos' }, r.passos.map(p => h('li', {}, p.t))),
          r.fatal ? h('p', {}, h('strong', {}, 'Data final pela conta: ' + dataBR(r.fatal)), r.confere ? ' ✓ igual à gravada' : h('span', { class: 'tag conferir' }, ' a gravada é ' + dataBR(r.gravado) + ' (o robô acerta na próxima rodada, se o prazo for dele)')) : null,
          r.dias && r.dias.length <= 30 ? h('p', { class: 'peq memoria-dias' }, r.dias.map(x => `${x.n}º ${dataBR(x.data).slice(0, 5)}`).join(' · ')) : null,
          h('p', { class: 'peq' }, 'Regras: ciência em dia sem expediente vale no 1º dia útil seguinte (Lei 11.419/2006); conta a partir do dia útil seguinte (CPC arts. 219 e 224; CLT art. 775); recesso de 20/12 a 20/01 suspende (CPC art. 220; CLT art. 775-A); criminal em dias corridos (CPP art. 798). Feriado local que falte: cadastre em Calculadoras › Prazo processual › feriados.')));
      }).catch(e => det.lastChild.replaceWith(h('p', { class: 'erro' }, e.message)));
    });
    return det;
  }
  /** 8.23: robô do DJEN na nuvem (GitHub), que lê o DJEN de 2 em 2 horas mesmo com o painel fechado. */
  async function dialogoRoboDjen() {
    const d = h('dialog', { class: 'dialogo dlg-largo' }, h('p', {}, 'Carregando…'));
    document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
    const desenhar = (r, chave) => d.replaceChildren(h('h2', {}, '☁ Robô do DJEN na nuvem'),
      h('p', {}, 'O CNJ bloqueia o servidor do Google, por isso o DJEN só era lido com o painel aberto. Este robô roda no GitHub (o mesmo do blog), lê o DJEN de 2 em 2 horas, dia e noite, e manda as intimações para o painel — que calcula os prazos com a conta nova.'),
      h('div', { class: 'nota' + (r.ligado ? ' ok' : '') }, r.ligado ? 'Chave criada.' : 'Ainda não ligado.', r.ultima ? ' Última leitura boa: ' + new Date(r.ultima).toLocaleString('pt-BR') + '.' : '', r.erro ? h('div', { class: 'erro' }, 'Último erro: ' + r.erro) : null),
      chave ? h('div', { class: 'nota alerta' }, h('strong', {}, 'Copie agora (aparece só uma vez): '), h('code', {}, chave), ' ', botao('Copiar', () => navigator.clipboard.writeText(chave).then(() => avisar('Copiada.')), 'mini sec')) : null,
      h('ol', {}, h('li', {}, 'Clique em "Gerar chave" e copie.'),
        h('li', {}, 'No GitHub do site: Settings › Secrets and variables › Actions › New repository secret — crie DOIS: ', h('code', {}, 'DJEN_ROBO_CHAVE'), ' = a chave; e ',
          h('code', {}, 'PAINEL_URL'), ' = ', h('code', { class: 'quebra' }, window.PAINEL_API_URL || ''), ' ', botao('Copiar endereço', () => navigator.clipboard.writeText(window.PAINEL_API_URL || '').then(() => avisar('Copiado.')), 'mini sec')),
        h('li', {}, 'Actions › "Robô do DJEN" › Run workflow, para testar. Depois ele roda sozinho.')),
      h('div', { class: 'acoes' }, botao(r.ligado ? 'Gerar chave nova' : 'Gerar chave', async () => { const x = await api('djen.roboChave', { gerar: true }); desenhar(x, x.chave); }),
        r.ligado ? botao('Desligar', async () => desenhar(await api('djen.roboChave', { desligar: true })), 'sec') : null, botao('Fechar', () => d.close(), 'sec')));
    try { desenhar(await api('djen.roboChave', {})); } catch (e) { d.replaceChildren(h('p', { class: 'erro' }, e.message), botao('Fechar', () => d.close(), 'sec')); }
  }
  /** 8.23: revisão dos prazos — repetidos, vista ao MP, intimação de audiência já na agenda, data pela conta nova e vencidos (baixa em lote). */
  async function dialogoRevisaoPrazos() {
    const d = h('dialog', { class: 'dialogo dlg-largo' }, h('p', {}, 'Conferindo todos os prazos abertos…'));
    document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
    const desenhar = r => {
      const CATS = [['repetidos', 'Repetidos (mesmo processo, descrição e data)', 'cancelar'], ['mp', 'Vista ao Ministério Público (não é prazo do escritório)', 'cancelar'],
        ['audiencia', 'Intimação de audiência com a audiência já na agenda (só se quiser tirar: o robô não tira mais sozinho)', 'cancelar'],
        ['recalcular', 'Data final diferente da conta nova (ciência em fim de semana/feriado)', 'corrigir a data'], ['vencidos', 'Vencidos ainda abertos — conferir um a um (o vencimento NÃO comprova o protocolo; não há mais baixa em lote)', 'só listar']];
      const marc = new Set(['repetidos', 'mp', 'recalcular']); // 8.37.2: intimação de audiência fica nos prazos para conferir
      d.replaceChildren(h('h2', {}, '🔧 Revisão dos prazos'),
        h('p', { class: 'peq' }, 'O robô já faz sozinho, a cada hora: repetidos, vista ao MP e data pela conta nova. Aqui dá para ver o que ele achou e dar baixa nos vencidos que já foram feitos.'),
        ...CATS.map(([k, rot, acao]) => h('details', { class: 'rev-cat' }, h('summary', {},
          h('label', { onclick: e => e.stopPropagation() }, h('input', { type: 'checkbox', checked: marc.has(k), disabled: !r[k].length || k === 'vencidos', onchange: e => { if (e.target.checked) marc.add(k); else marc.delete(k); } }), ` ${rot}: `, h('strong', {}, String(r[k].length)), h('span', { class: 'peq' }, ' → ' + acao))),
          h('ul', { class: 'rev-lista' }, r[k].slice(0, 80).map(x => h('li', {}, h('a', { href: '#/prazo/' + x.id, onclick: () => d.close() }, `${x.numero} · ${x.descricao}`), ` · fatal ${dataBR(x.fatal)}`, x.novo ? ` → ${dataBR(x.novo)}` : ''))))),
        r.baixados && r.baixados.length ? h('details', { class: 'rev-cat' }, h('summary', {}, `Baixados em lote (${r.baixados.length}) — algum NÃO foi feito? Reabra:`),
          h('ul', { class: 'rev-lista' }, r.baixados.map(x => h('li', {}, `${x.numero} · ${x.descricao} · fatal ${dataBR(x.fatal)} `, botao('Reabrir', async ev => { ev.target.disabled = true; await api('prazos.situacao', { id: x.id, situacao: 'reabrir' }); ev.target.textContent = 'reaberto ✓'; }, 'mini sec'))))) : null,
        h('div', { class: 'acoes' }, botao('Aplicar o marcado', async ev => { ev.target.disabled = true; const x = await api('prazos.revisao', { aplicar: true, categorias: [...marc] }); avisar('Revisão aplicada.'); desenhar(x); }), botao('Fechar', () => { d.close(); rota(); }, 'sec')));
    };
    try { desenhar(await api('prazos.revisao', { aplicar: false })); } catch (e) { d.replaceChildren(h('p', { class: 'erro' }, e.message), botao('Fechar', () => d.close(), 'sec')); }
  }

  /* ---------- agenda ---------- */

  const CORES_AGENDA = { 'ATENDIMENTOS': 'ag-atend', 'AUDIÊNCIA CONCILIAÇÃO': 'ag-conc', 'AUDIÊNCIA INSTRUÇÃO': 'ag-instr', 'PERÍCIAS': 'ag-peri' };
  const NOME_CURTO = { 'ATENDIMENTOS': 'Atendimento', 'AUDIÊNCIA CONCILIAÇÃO': 'Conciliação', 'AUDIÊNCIA INSTRUÇÃO': 'Instrução', 'PERÍCIAS': 'Perícia' };
  // Filtros da agenda: o que cada visão mostra
  const FILTROS_AGENDA = {
    tudo: { nome: 'Tudo', agendas: null, prazos: false }, // 8.36 (pedido da usuária): prazos fatais saíram da agenda (ficam em Intimações)
    dra: { nome: 'Dra. Júlian', agendas: ['ATENDIMENTOS', 'AUDIÊNCIA CONCILIAÇÃO', 'AUDIÊNCIA INSTRUÇÃO'], prazos: false },
    atendimentos: { nome: 'Atendimentos', agendas: ['ATENDIMENTOS'], prazos: false },
    conciliacao: { nome: 'Audiências de conciliação', agendas: ['AUDIÊNCIA CONCILIAÇÃO'], prazos: false },
    instrucao: { nome: 'Audiências de instrução', agendas: ['AUDIÊNCIA INSTRUÇÃO'], prazos: false },
    pericias: { nome: 'Perícias', agendas: ['PERÍCIAS'], prazos: false }
  };
  function filtrarAgenda(dados, ver) {
    const f = FILTROS_AGENDA[ver] || FILTROS_AGENDA.tudo;
    return { ...dados, eventos: dados.eventos.filter(e => !f.agendas || f.agendas.includes(e.agenda)), prazos: f.prazos ? dados.prazos : [] };
  }

  function isoSoma(iso, n) { const [a, m, d] = iso.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d + n)).toISOString().slice(0, 10); }
  function diaSem(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }
  function nomeDia(iso, longo) {
    return new Date(iso + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: longo ? 'long' : 'short', day: '2-digit', month: '2-digit' });
  }

  function periodo(visao, data) {
    if (visao === 'dia') return [data, data];
    if (visao === 'semana') { const ini = isoSoma(data, -((diaSem(data) + 6) % 7)); return [ini, isoSoma(ini, 6)]; }
    const primeiro = data.slice(0, 8) + '01';
    const ultimo = isoSoma(isoSoma(primeiro, 32).slice(0, 8) + '01', -1);
    const ini = isoSoma(primeiro, -((diaSem(primeiro) + 6) % 7));
    const fim = isoSoma(ultimo, (7 - diaSem(ultimo)) % 7);
    return [ini, fim];
  }

  function itensDoDia(dados, iso) {
    const ev = dados.eventos.filter(e => e.inicio.slice(0, 10) === iso).sort((a, b) => a.inicio < b.inicio ? -1 : 1)
      .map(e => ({ tipo: 'evento', hora: e.diaTodo ? 'dia todo' : e.inicio.slice(11, 16), cls: CORES_AGENDA[e.agenda] || '', rotulo: NOME_CURTO[e.agenda] || e.agenda, titulo: e.titulo, local: e.local, desc: e.descricao }));
    const pz = dados.prazos.filter(z => z.fatal === iso)
      .map(z => filaDe(z) === 'conferir'
        ? ({ tipo: 'prazo', marca: '⚠ ', hora: '23h59', cls: 'ag-conferir', rotulo: 'Ato não identificado · conferir no tribunal', titulo: `CONFERIR: ${String(z.descricao || '').replace(/^ATO NÃO IDENTIFICADO \(PROVISÓRIO\):?\s*/i, '').replace(/PROVISÓRIO:?\s*/i, '')} · ${z.numero}${z.cliente ? ' · ' + z.cliente : ''}`, id: z.id })
        : ({ tipo: 'prazo', marca: '⚑ ', hora: '23h59', cls: 'ag-prazo', rotulo: z.situacao === 'conferido' ? 'Prazo fatal confirmado' : 'Prazo fatal', titulo: `${z.descricao} · ${z.numero}${z.cliente ? ' · ' + z.cliente : ''}`, id: z.id }));
    return pz.concat(ev);
  }

  /* Grade de horários no estilo do Google Agenda (visões dia e semana) */
  const H_INI = 7, H_FIM = 21, PX_HORA = 52;
  const minutos = hhmm => { const [hh, mm] = hhmm.split(':').map(Number); return hh * 60 + mm; };
  const nomeSem = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'short' }).replace('.', '');

  function detalheEvento(it) {
    const caixa = document.getElementById('ag-detalhe') || document.body.appendChild(h('div', { id: 'ag-detalhe', class: 'ag-detalhe', role: 'dialog', 'aria-modal': 'false' }));
    caixa.replaceChildren(
      h('button', { type: 'button', class: 'fechar', 'aria-label': 'Fechar', onclick: () => { caixa.hidden = true; } }, '×'),
      h('span', { class: 'chip ' + it.cls }, it.rotulo),
      h('h3', {}, it.titulo),
      h('p', { class: 'peq' }, it.quando),
      it.local ? h('p', {}, '📍 ', it.local) : null,
      it.desc ? h('p', { class: 'peq' }, it.desc) : null,
      it.id ? h('a', { class: 'btn mini', href: '#/prazo/' + it.id, onclick: () => { caixa.hidden = true; } }, 'Abrir prazo') : null);
    caixa.hidden = false;
  }

  /** Lado a lado quando dois compromissos se sobrepõem. */
  function faixas(evs) {
    evs.sort((a, b) => a.ini - b.ini || b.fim - a.fim);
    let grupo = [], fimGrupo = -1;
    const fechar = () => { const n = Math.max(...grupo.map(e => e.faixa)) + 1; grupo.forEach(e => { e.total = n; }); grupo = []; };
    evs.forEach(e => {
      if (grupo.length && e.ini >= fimGrupo) fechar();
      const usadas = grupo.filter(g => g.fim > e.ini).map(g => g.faixa);
      e.faixa = 0; while (usadas.includes(e.faixa)) e.faixa++;
      grupo.push(e); fimGrupo = Math.max(fimGrupo, e.fim);
    });
    if (grupo.length) fechar();
    return evs;
  }

  function gradeAgenda(dias, dados, ir) {
    const hoje = hojeISO();
    const n = dias.length;
    const linhaCols = cls => { const el = h('div', { class: cls }); el.style.setProperty('--n', n); return el; };
    const cab = linhaCols('gc-cab');
    cab.append(h('div', { class: 'gc-canto' }), ...dias.map(d => h('button', { type: 'button', class: 'gc-dia-cab' + (d === hoje ? ' hoje' : ''), onclick: () => ir('dia', d) },
      h('span', { class: 'gc-sem' }, nomeSem(d)), h('span', { class: 'gc-num' }, String(+d.slice(8))))));
    const todo = linhaCols('gc-todo');
    todo.append(h('div', { class: 'gc-canto peq' }, 'dia todo'), ...dias.map(d => {
      const itens = itensDoDia(dados, d).filter(it => it.tipo === 'prazo' || it.hora === 'dia todo');
      return h('div', { class: 'gc-todo-dia' }, itens.map(it => h('button', { type: 'button', class: 'gc-chip ' + it.cls, title: it.titulo,
        onclick: () => detalheEvento({ ...it, quando: dataBR(d) + (it.tipo === 'prazo' ? ' · até 23h59' : ' · dia todo') }) }, it.tipo === 'prazo' ? (it.marca || '⚑ ') + it.titulo : it.titulo)));
    }));
    const horas = h('div', { class: 'gc-horas' });
    for (let hh = H_INI; hh < H_FIM; hh++) horas.append(h('div', { class: 'gc-hora' }, String(hh).padStart(2, '0') + ':00'));
    const cols = linhaCols('gc-cols');
    dias.forEach(d => {
      const col = h('div', { class: 'gc-col' + (d === hoje ? ' hoje' : '') });
      col.style.setProperty('height', (H_FIM - H_INI) * PX_HORA + 'px');
      col.addEventListener('click', ev => {
        if (ev.target !== col) return;
        const min = H_INI * 60 + Math.floor(ev.offsetY / PX_HORA * 2) * 30;
        const hhmm = String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');
        location.hash = '#/compromisso/novo?data=' + d + '&hora=' + hhmm;
      });
      const evs = dados.eventos.filter(e => !e.diaTodo && e.inicio.slice(0, 10) === d).map(e => {
        const ini = minutos(e.inicio.slice(11, 16));
        const fim = e.fim && e.fim.slice(0, 10) === d ? Math.max(minutos(e.fim.slice(11, 16)), ini + 20) : ini + 60;
        return { e, ini, fim };
      });
      faixas(evs).forEach(x => {
        const top = Math.max(0, (x.ini - H_INI * 60) / 60 * PX_HORA);
        const alt = Math.max(22, (Math.min(x.fim, H_FIM * 60) - Math.max(x.ini, H_INI * 60)) / 60 * PX_HORA - 2);
        const cls = CORES_AGENDA[x.e.agenda] || '';
        const bloco = h('button', { type: 'button', class: 'gc-ev ' + cls, title: x.e.titulo,
          onclick: () => detalheEvento({ cls, rotulo: NOME_CURTO[x.e.agenda] || x.e.agenda, titulo: x.e.titulo, local: x.e.local, desc: x.e.descricao,
            quando: dataBR(d) + ' · ' + x.e.inicio.slice(11, 16) + (x.e.fim ? '–' + x.e.fim.slice(11, 16) : '') }) },
          h('strong', {}, x.e.titulo), h('span', {}, x.e.inicio.slice(11, 16) + (x.e.local ? ' · ' + x.e.local : '')));
        bloco.style.top = top + 'px';
        bloco.style.height = alt + 'px';
        bloco.style.left = (x.faixa / x.total * 100) + '%';
        bloco.style.width = 'calc(' + (100 / x.total) + '% - 4px)';
        col.append(bloco);
      });
      if (d === hoje) {
        const agora = new Date(); const min = agora.getHours() * 60 + agora.getMinutes();
        if (min >= H_INI * 60 && min <= H_FIM * 60) { const ln = h('div', { class: 'gc-agora' }); ln.style.top = ((min - H_INI * 60) / 60 * PX_HORA) + 'px'; col.append(ln); }
      }
      cols.append(col);
    });
    const corpo = h('div', { class: 'gc-corpo' }, horas, cols);
    const grade = h('div', { class: 'gc' + (n === 1 ? ' gc-um' : '') }, cab, todo, corpo);
    setTimeout(() => { const alvo = Math.max(0, (8 - H_INI) * PX_HORA); corpo.scrollTop = alvo; }, 0);
    return h('div', { class: 'gc-rolagem' }, grade);
  }


  /* ===== 8.21 Audiências: os três avisos (1 semana, véspera útil, no dia), ciência, online/presencial e testemunhas ===== */
  const ROT_AVISO = { nova: 'Audiência nova', semana: '1 semana antes', vespera: 'Véspera', dia: 'No dia' };
  /** 8.37.2: o aviso "audiência nova" só existe para as audiências que apareceram depois que ele foi ligado (ou se já foi mandado). */
  const avisosDoAto = a => (a.nova || (a.avisos && a.avisos.nova && a.avisos.nova.em) ? ['nova'] : []).concat(['semana', 'vespera', 'dia']);
  /** Três botões de aviso de uma audiência: feito (✓, clica de novo), na hora (verde) ou ainda não (cinza com a data). */
  function chipsAvisosAto(a, aoMudar) {
    const hoje = hojeISO();
    return h('div', { class: 'aud-avisos' }, avisosDoAto(a).map(q => {
      const feito = a.avisos && a.avisos[q] && a.avisos[q].em ? a.avisos[q] : null;
      const dia = q === 'nova' ? hoje : (a.dias_aviso || {})[q] || a.data;
      const link = whatsAto({ telefone: a.telefone, cliente: a.cliente, numero: a.numero, quando: q, modo: a.modo, link: a.link, forum: a.forum, sala: a.sala, ato: { tipo: a.tipo, data: a.data, hora: a.hora, local: a.local } });
      const marcar = () => api('agenda.avisado', { chave: a.chave, lembrete: a.lembrete, quando: q, numero: a.numero, data: a.data, hora: a.hora, tipo: a.tipo })
        .then(() => { a.avisos[q] = { em: new Date().toISOString(), por: sessao.usuario.nome }; if (aoMudar) aoMudar(); }).catch(e => avisar(e.message, true));
      const rot = ROT_AVISO[q];
      if (!link) return h('span', { class: 'aud-chip ' + (feito ? 'ok' : 'sem'), title: feito ? quandoAvisado(feito.em, feito.por) : 'Cliente sem telefone no cadastro' }, (feito ? '✓ ' : '') + rot + (feito ? '' : ' · sem telefone'));
      if (feito || a.devido === q || dia <= hoje) return botaoAvisar(link, (a.devido === q ? '📲 Avisar agora · ' : '') + rot, feito, marcar, a.devido === q && !feito ? 'aud-devido' : 'aud-chip-btn', '✓ ' + rot + ' · avisado');
      return h('span', { class: 'aud-chip futuro', title: 'Este aviso sai em ' + dataBR(dia) }, rot + ' · ' + dataBR(dia).slice(0, 5));
    }));
  }
  /** 8.47 (pedido da usuária: "1 semana antes · 25/11 [avisar agora]; véspera · [avisar agora]; clicou = avisado"): os avisos ao cliente
   *  em linhas, cada um com a data e um botão pequeno que abre o WhatsApp com a mensagem pronta e já marca como avisado; "já avisei"
   *  marca sem abrir o WhatsApp (avisou por telefone). Vale para qualquer aviso, mesmo antes da data. */
  function linhasAvisosAto(a, aoMudar) {
    const hoje = hojeISO();
    return h('div', { class: 'aud-av-lista' }, avisosDoAto(a).map(q => {
      const feito = a.avisos && a.avisos[q] && a.avisos[q].em ? a.avisos[q] : null;
      const dia = q === 'nova' ? (feito ? String(feito.em).slice(0, 10) : hoje) : (a.dias_aviso || {})[q] || a.data;
      const link = whatsAto({ telefone: a.telefone, cliente: a.cliente, numero: a.numero, quando: q, modo: a.modo, link: a.link, forum: a.forum, sala: a.sala, ato: { tipo: a.tipo, data: a.data, hora: a.hora, local: a.local } });
      const marcar = () => api('agenda.avisado', { chave: a.chave, lembrete: a.lembrete, quando: q, numero: a.numero, data: a.data, hora: a.hora, tipo: a.tipo })
        .then(() => { a.avisos = a.avisos || {}; a.avisos[q] = { em: new Date().toISOString(), por: sessao.usuario.nome }; if (aoMudar) aoMudar(); }).catch(e => avisar(e.message, true));
      const devido = !feito && (a.devido === q || dia <= hoje);
      return h('div', { class: 'aud-av' + (feito ? ' ok' : devido ? ' devido' : '') },
        h('span', { class: 'aud-av-rot' }, ROT_AVISO[q]),
        h('span', { class: 'aud-av-dia' }, q === 'nova' && !feito ? 'agora' : dataBR(dia).slice(0, 5)),
        feito ? h('span', { class: 'aud-av-feito', title: quandoAvisado(feito.em, feito.por) }, '✓ avisado' + (feito.por ? ' · ' + primeiroNome(feito.por) : '')) : null,
        link ? botaoAvisar(link, 'Avisar agora', feito, marcar, 'aud-av-bt' + (devido ? ' forte' : ''), 'mandar de novo') : h('span', { class: 'peq' }, 'sem telefone'),
        feito ? null : h('button', { type: 'button', class: 'link-btn aud-av-ja', title: 'Avisou por telefone ou pessoalmente: só marcar', onclick: marcar }, 'já avisei'));
    }));
  }
  /* 8.46 (pedido da usuária: "mais simples e mais automatizado"): Conciliação = em cada linha o VALOR COMBINADO com o cliente + o OK dele;
     clicar no nome abre os detalhes (o que o cliente quer, anotações, avisos). No dia (ou depois), botão amarelo "O que aconteceu?": fechou
     acordo (valor, honorários — o % do êxito do cliente ou 30% —, parcelas e 1º pagamento → lança no Financeiro sozinho), não fechou
     (quanto ofereceram) ou redesignada. Instrução: nome do cliente, testemunhas e o mesmo "O que aconteceu?". Avisos ao cliente continuam. */
  const realBR = v => v === '' || v === undefined || v === null || isNaN(+v) ? '' : 'R$ ' + (+v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ehConc = a => a.tipo !== 'instrucao' && a.tipo !== 'pericia';
  const numMoeda = v => { const t = String(v || '').replace(/[R$\s]/g, ''); const n = /,/.test(t) ? parseFloat(t.replace(/\./g, '').replace(',', '.')) : parseFloat(t); return isNaN(n) ? 0 : n; };
  function resultadoDe(a) { const o = (ehConc(a) ? a.acordo : a.preparo) || {}; return o.resultado ? o : (a.acordo && a.acordo.resultado ? a.acordo : null); }
  function chipResultado(a) {
    const o = resultadoDe(a); if (!o) return null;
    const t = { acordo: '🤝 Acordo ' + realBR(o.valor_fechado), sem_acordo: 'Sem acordo' + (o.proposta ? ' (ofereceram ' + realBR(o.proposta) + ')' : ''), redesignada: 'Redesignada', nao_houve: 'Não aconteceu', realizada: 'Realizada', ok_auto: 'OK (sem anotação)' }[o.resultado] || o.resultado;
    return h('span', { class: 'aud-l-res ' + (o.resultado === 'acordo' || o.resultado === 'realizada' ? 'r-ok' : 'r-info'), title: o.resultado_por ? 'Anotado por ' + o.resultado_por : '' }, t);
  }
  function resumoTestemunhas(a) {
    const p = a.preparo || {}, t = (a.testemunhas || []).filter(x => x.nome);
    if (p.tem === 'nao') return ['ok', 'Sem testemunhas'];
    if (!t.length) return ['falta', p.tem === 'sim' ? 'Testemunhas: falta anotar' : 'Testemunhas: perguntar'];
    const conf = t.filter(x => x.confirmou).length;
    return [conf === t.length ? 'ok' : 'falta', `${t.length} testemunha${t.length > 1 ? 's' : ''}${conf === t.length ? ' · confirmadas' : ' · ' + (t.length - conf) + ' a confirmar'}`];
  }
  function linkZapAto(a, texto) { const tel = telefoneWhats(a.telefone || ''); return tel ? 'https://wa.me/' + tel + '?text=' + encodeURIComponent(texto) : ''; }
  const quandoAto = a => dataBR(a.data) + (a.hora ? ' às ' + a.hora : '');
  const salvarAto = (a, m, msg) => api('audiencias.salvar', Object.assign({ lembrete: a.lembrete, numero: a.numero, data: a.data, hora: a.hora, tipo: a.tipo }, m)).then(() => { if (msg) avisar(msg); }).catch(e => avisar(e.message, true));

  /** "O que aconteceu na audiência?" — e, se fechou acordo, lança os honorários no Financeiro. */
  function dialogoResultadoAto(a) {
    const conc = ehConc(a), caixa = h('dialog', { class: 'dialogo aud-dlg' });
    const corpo = h('div', {});
    const titulo = h('div', {}, h('h2', {}, 'O que aconteceu na audiência?'), h('p', { class: 'peq' }, [a.cliente || 'cliente a identificar', (NOME_ATO[a.tipo] || a.nome), quandoAto(a), a.numero].filter(Boolean).join(' · ')));
    const enviar = async (dados, bt) => {
      bt.disabled = true; bt.textContent = 'Salvando…';
      try {
        const r = await api('audiencias.resultado', Object.assign({ lembrete: a.lembrete, numero: a.numero, data: a.data, hora: a.hora, tipo: a.tipo }, dados));
        caixa.close();
        // 8.50 (pedido da usuária): continua na mesma tela; os honorários já entram sozinhos em Cobranças
        avisar(r.honorario_id ? `Acordo anotado. Honorários de ${realBR(r.honorarios)} lançados em Cobranças.` : 'Anotado.');
        rota();
      } catch (e) { avisar(e.message, true); bt.disabled = false; bt.textContent = 'Salvar'; }
    };
    const telaAcordo = () => {
      const c = a.acordo || {};
      const vAc = h('input', { type: 'text', inputmode: 'decimal', 'data-moeda': '1', placeholder: 'R$ 0,00', value: c.pedir ? formatarMoeda(+c.pedir) : '', 'aria-label': 'Valor do acordo (R$)' });
      const pct = h('input', { type: 'number', min: 0, max: 100, step: '0.5', value: a.pct_exito || 30, 'aria-label': 'Honorários (%)' });
      const nParc = h('input', { type: 'number', min: 1, max: 120, value: c.parcelas || 1, 'aria-label': 'Parcelas' });
      const prim = h('input', { type: 'date', value: isoSoma(hojeISO(), 30), 'aria-label': 'Data do 1º pagamento' });
      const lancar = h('input', { type: 'checkbox', checked: true });
      const obs = h('textarea', { rows: 2, placeholder: 'Observação (ex.: depósito na conta do escritório; multa de 50% se atrasar)' });
      const empresa = h('input', { type: 'text', value: c.empresa || '', placeholder: 'Opcional — sem preencher, vale a parte contrária do processo', 'aria-label': 'Quem vai pagar o acordo' });
      const previa = h('p', { class: 'aud-previa' });
      const conta = () => {
        const v = numMoeda(vAc.value), p = +pct.value || 0, n = Math.max(1, parseInt(nParc.value, 10) || 1), hon = Math.round(v * p) / 100;
        previa.replaceChildren(!v ? 'Informe o valor do acordo.' : lancar.checked ? h('span', {}, `Honorários: ${String(p).replace('.', ',')}% de ${realBR(v)} = `, h('b', {}, realBR(hon)), n > 1 ? ` em ${n}x de ${realBR(Math.round(hon / n * 100) / 100)}` : ' à vista', prim.value ? ` · 1º pagamento em ${dataBR(prim.value)}` : '', ' → vai para o Financeiro sozinho.') : 'Só anota o acordo (sem lançar honorários).');
      };
      [vAc, pct, nParc, prim, lancar].forEach(i => { i.addEventListener('input', conta); i.addEventListener('change', conta); });
      const bt = h('button', { type: 'button', class: 'btn' }, 'Salvar');
      bt.addEventListener('click', () => {
        if (!numMoeda(vAc.value)) return avisar('Informe o valor do acordo.', true);
        enviar({ resultado: 'acordo', valor: vAc.value, pct: pct.value, parcelas: nParc.value, primeiro: prim.value, lancar: lancar.checked, obs: obs.value, empresa: empresa.value.trim() }, bt);
      });
      corpo.replaceChildren(h('h3', {}, '🤝 Fechou acordo'),
        h('div', { class: 'aud-grade' },
          h('label', { class: 'aud-campo' }, h('span', {}, 'Valor do acordo'), vAc),
          h('label', { class: 'aud-campo' }, h('span', {}, 'Em quantas parcelas'), nParc),
          h('label', { class: 'aud-campo' }, h('span', {}, 'Data do 1º pagamento'), prim),
          h('label', { class: 'aud-campo' }, h('span', {}, a.pct_exito ? 'Honorários (%) — do contrato do cliente' : 'Honorários (%) — sem contrato de êxito no painel: 30%'), pct)),
        h('label', { class: 'aud-campo' }, h('span', {}, 'Quem vai pagar (empresa) — o robô reconhece o PIX dela e desconta os honorários'), empresa),
        h('label', { class: 'aud-ok' }, lancar, ' Lançar os honorários em Cobranças (parcelas nas mesmas datas do acordo)'),
        obs, previa,
        h('div', { class: 'acoes' }, bt, botao('← Voltar', escolher, 'sec')));
      conta(); vAc.focus();
    };
    const telaSem = () => {
      const prop = h('input', { type: 'text', inputmode: 'decimal', 'data-moeda': '1', placeholder: 'R$ 0,00 (opcional)', 'aria-label': 'Quanto a outra parte ofereceu (R$)' });
      const obs = h('textarea', { rows: 2, placeholder: 'Observação (ex.: empresa não fez proposta; instrução marcada)' });
      const bt = h('button', { type: 'button', class: 'btn' }, 'Salvar');
      bt.addEventListener('click', () => enviar({ resultado: 'sem_acordo', proposta: prop.value, obs: obs.value }, bt));
      corpo.replaceChildren(h('h3', {}, 'Não fechou acordo'), h('label', { class: 'aud-campo' }, h('span', {}, 'Quanto a outra parte ofereceu'), prop), obs, h('div', { class: 'acoes' }, bt, botao('← Voltar', escolher, 'sec')));
    };
    const telaSimples = (res, rot, dica) => {
      const obs = h('textarea', { rows: 2, placeholder: dica });
      const bt = h('button', { type: 'button', class: 'btn' }, 'Salvar');
      bt.addEventListener('click', () => enviar({ resultado: res, obs: obs.value }, bt));
      corpo.replaceChildren(h('h3', {}, rot), obs, h('div', { class: 'acoes' }, bt, botao('← Voltar', escolher, 'sec')));
    };
    function escolher() {
      const op = (cls, txt, fn) => h('button', { type: 'button', class: 'aud-op ' + cls, onclick: fn }, txt);
      corpo.replaceChildren(h('div', { class: 'aud-ops' },
        conc ? op('verde', '🤝 Fechou acordo', telaAcordo) : op('verde', '✓ Audiência realizada', () => telaSimples('realizada', '✓ Audiência realizada', 'Anotação (ex.: sentença em 30 dias; prazo para razões finais)')),
        conc ? op('cinza', '✗ Não fechou acordo', telaSem) : op('verde2', '🤝 Teve acordo', telaAcordo),
        op('cinza', '📅 Redesignada', () => telaSimples('redesignada', '📅 Redesignada', 'Nova data e motivo (lance a nova data na agenda)')),
        op('cinza', 'Não aconteceu', () => telaSimples('nao_houve', 'Não aconteceu', 'Motivo'))));
    }
    escolher();
    caixa.append(titulo, corpo, h('div', { class: 'acoes' }, botao('Fechar', () => caixa.close(), 'sec mini')));
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa); caixa.showModal();
  }

  async function telaAudiencias(params, dentroCliente) {
    // 8.49: dentroCliente = id do cliente → a mesma lista dentro da ficha do cliente, com TODAS as audiências dele (próximas + histórico)
    if (!dentroCliente) carregando();
    const ver = dentroCliente ? 'todas' : ['conciliacao', 'instrucao', 'pericia', 'avisar'].includes(params.get('ver')) ? params.get('ver') : 'conciliacao';
    const r = dentroCliente ? await api('audiencias.cliente', { cliente_id: dentroCliente }) : await api('audiencias.listar', { dias: 85, passados: true }); // até 85 dias: a cópia da agenda no banco vai do mês passado a +3 meses (mais que isso iria ao Google, lento)
    const lista = (r.lista || []).map(a => Object.assign(a, { acordo: a.acordo || {}, preparo: a.preparo || {}, testemunhas: a.testemunhas || [] }));
    const hoje = hojeISO();
    const pendenteRes = a => a.data <= hoje && !resultadoDe(a);
    const conc = lista.filter(ehConc), inst = lista.filter(a => a.tipo === 'instrucao'), peri = lista.filter(a => a.tipo === 'pericia' && a.data >= hoje);
    const nAvisar = lista.filter(a => a.devido && a.data >= hoje).length;
    const filtrada = ver === 'todas' ? lista : ver === 'instrucao' ? inst : ver === 'pericia' ? peri : ver === 'avisar' ? lista.filter(a => a.devido && a.data >= hoje) : conc;
    const nPend = l => l.filter(a => pendenteRes(a) || (a.data >= hoje && (ehConc(a) ? !(a.acordo.pedir && a.acordo.autorizou) : a.tipo === 'instrucao' && resumoTestemunhas(a)[0] === 'falta'))).length;
    const topo = h('header', { class: 'carteira-topo aud-topo' },
      h('div', { class: 'carteira-tit' }, h('span', { class: 'carteira-kicker' }, 'Escritório'), h('h1', {}, 'Audiências'),
        h('p', {}, 'Combine com o cliente antes; no dia, anote o que aconteceu. Se fechar acordo, os honorários vão para o Financeiro sozinhos.')),
      h('div', { class: 'carteira-acoes aud-topo-dir' }, quadroDoDia(), botao('Ver na agenda', () => { location.hash = '#/agenda?visao=semana'; }, 'sec')));
    // 8.50 (pedido da usuária): no canto de cima, a tabela das audiências do DIA — conciliação e instrução juntas (perícias também, marcadas)
    function quadroDoDia() {
      const amanha = isoSoma(hoje, 1), ord = (x, y) => (x.hora || '99') < (y.hora || '99') ? -1 : 1;
      let dia = hoje, l = lista.filter(a => a.data === hoje).sort(ord);
      if (!l.length) { const fut = lista.filter(a => a.data > hoje).sort((x, y) => (x.data + (x.hora || '')) < (y.data + (y.hora || '')) ? -1 : 1); if (fut.length) { dia = fut[0].data; l = fut.filter(a => a.data === dia).sort(ord); } }
      const rotulo = dia === hoje ? 'Hoje' : dia === amanha ? 'Amanhã' : 'Próximo dia';
      const tipoC = a => a.tipo === 'pericia' ? ['Perícia', 'pericia'] : a.tipo === 'instrucao' ? ['Instrução', 'instrucao'] : ['Conciliação', 'conciliacao'];
      return h('aside', { class: 'aud-hoje', 'aria-label': 'Audiências do dia' },
        h('div', { class: 'aud-hoje-tit' }, h('b', {}, dia === hoje ? 'Audiências de hoje' : 'Nenhuma hoje · ' + rotulo), h('span', {}, dataBR(dia) + (l.length ? ` · ${l.length}` : ''))),
        l.length ? h('table', { class: 'aud-hoje-tab' }, h('tbody', {}, l.map(a => { const [t, c] = tipoC(a);
          return h('tr', {}, h('td', { class: 'aud-hoje-hora' }, a.hora || '—'),
            h('td', {}, a.processo_id ? h('a', { href: '#/processo/' + a.processo_id }, a.cliente || a.numero) : (a.cliente || a.numero)),
            h('td', {}, h('span', { class: 'aud-l-tipo aud-t-' + c }, t)),
            h('td', { class: 'peq' }, a.modo === 'online' ? 'online' : a.modo === 'presencial' ? 'presencial' : ''));
        }))) : h('p', { class: 'peq' }, 'Nenhuma audiência marcada.'));
    }
    const aba = (k, rot, l) => { const p = nPend(l); return h('a', { class: 'aud-aba' + (ver === k ? ' ativa' : ''), href: '#/audiencias' + (k === 'conciliacao' ? '' : '?ver=' + k), role: 'tab', 'aria-selected': String(ver === k) },
      rot, h('span', { class: 'ix-n' }, String(l.length)), p ? h('span', { class: 'aud-aba-falta' }, p + ' pendente' + (p > 1 ? 's' : '')) : null); };
    const abas = h('div', { class: 'aud-abas', role: 'tablist' }, aba('conciliacao', '🤝 Conciliação', conc), aba('instrucao', '⚖ Instrução', inst),
      h('span', { class: 'aud-abas-dir' }, nAvisar ? h('a', { class: 'aud-link-avisar' + (ver === 'avisar' ? ' ativa' : ''), href: '#/audiencias?ver=avisar' }, `📲 ${nAvisar} aviso${nAvisar > 1 ? 's' : ''} para mandar`) : null,
        peri.length ? h('a', { class: 'aud-link-peri' + (ver === 'pericia' ? ' ativa' : ''), href: '#/audiencias?ver=pericia' }, `Perícias (${peri.length})`) : null));

    // detalhes (abrem ao clicar no nome do cliente)
    const detalhes = (a, redesenhar) => {
      const box = h('div', { class: 'aud-det' });
      const desenhar = () => {
        const nome1 = nomeProprioJS(String(a.cliente || '').split(' ')[0] || '');
        const modo = a.tipo === 'pericia' ? null : h('select', { 'aria-label': 'Online ou presencial', onchange: ev => { a.modo = ev.target.value; salvarAto(a, { modo: a.modo }, 'Anotado.'); desenhar(); redesenhar(); } },
          [['', 'Como vai ser?'], ['presencial', 'Presencial'], ['online', 'Virtual (vídeo)'], ['hibrido', 'Híbrida (no fórum ou por vídeo)']].map(([v, t]) => h('option', { value: v, selected: a.modo === v }, t)));
        // 8.55 (pedido da usuária, comparação com o Astrea): link da sala virtual, fórum e sala física
        const link = a.modo === 'online' || a.modo === 'hibrido' ? h('input', { type: 'url', placeholder: 'Link da sala de vídeo', value: a.link || '', onchange: ev => { a.link = ev.target.value; salvarAto(a, { link: a.link }, 'Link guardado.'); } }) : null;
        const forum = a.modo === 'presencial' || a.modo === 'hibrido' ? h('span', { class: 'aud-forum' },
          h('input', { type: 'text', placeholder: 'Fórum / endereço', value: a.forum || '', 'aria-label': 'Fórum', onchange: ev => { a.forum = ev.target.value; salvarAto(a, { forum: a.forum }, 'Fórum guardado.'); } }),
          h('input', { type: 'text', placeholder: 'Sala', value: a.sala || '', 'aria-label': 'Sala', class: 'aud-sala', onchange: ev => { a.sala = ev.target.value; salvarAto(a, { sala: a.sala }, 'Sala guardada.'); } })) : null;
        const notas = a.obs_cliente ? h('div', { class: 'aud-notas' }, h('b', {}, 'Últimas anotações do cliente'), h('pre', {}, a.obs_cliente)) : null;
        let esp = null;
        if (ehConc(a)) {
          const c = a.acordo;
          const zap = linkZapAto(a, `Olá${nome1 ? ', ' + nome1 : ''}! Aqui é do escritório ${NOME_ESC()}. A sua audiência de conciliação é em ${quandoAto(a)}${a.modo === 'online' ? ' (online)' : a.modo === 'presencial' ? ' (presencial)' : ''}. Ela é uma tentativa de acordo com a outra parte. Para irmos preparados: qual o valor MÍNIMO que você aceitaria? Prefere à vista ou aceita parcelado?`);
          const quer = h('textarea', { rows: 3, placeholder: 'O que o cliente quer / falou para a audiência (ex.: aceita parcelado; quer a baixa na carteira; não abre mão das horas extras)', onchange: ev => { c.obs = ev.target.value; salvarAto(a, { acordo: { obs: c.obs } }, 'Anotado.'); } });
          quer.value = c.obs || '';
          const minimo = h('input', { type: 'text', inputmode: 'decimal', 'data-moeda': '1', placeholder: 'R$ 0,00', value: c.minimo ? formatarMoeda(+c.minimo) : '', 'aria-label': 'Mínimo que o cliente aceita (R$)', onchange: ev => { c.minimo = numMoeda(ev.target.value) || ''; salvarAto(a, { acordo: { minimo: ev.target.value } }, 'Mínimo salvo.'); } });
          const forma = h('select', { onchange: ev => { c.forma = ev.target.value; salvarAto(a, { acordo: { forma: c.forma } }, 'Anotado.'); } }, [['', '—'], ['avista', 'Só à vista'], ['parcelado', 'Aceita parcelado'], ['tanto', 'Tanto faz']].map(([v, t]) => h('option', { value: v, selected: (c.forma || '') === v }, t)));
          esp = h('div', {}, h('label', { class: 'aud-campo largo' }, h('span', {}, 'O que o cliente quer'), quer),
            h('div', { class: 'aud-grade' }, h('label', { class: 'aud-campo' }, h('span', {}, 'Mínimo que aceita (opcional)'), minimo), h('label', { class: 'aud-campo' }, h('span', {}, 'Forma de pagamento'), forma)),
            zap ? h('a', { class: 'btn mini wa', href: zap, target: '_blank', rel: 'noopener' }, 'Combinar o valor no WhatsApp') : h('span', { class: 'peq' }, 'Cliente sem telefone no cadastro.'));
        } else if (a.tipo === 'instrucao') {
          const p = a.preparo, tl = a.testemunhas;
          const zap = linkZapAto(a, `Olá${nome1 ? ', ' + nome1 : ''}! Aqui é do escritório ${NOME_ESC()}. A sua audiência de instrução (o juiz ouve as partes e as testemunhas) é em ${quandoAto(a)}${a.modo === 'online' ? ' (online)' : a.modo === 'presencial' ? ' (presencial)' : ''}. Você vai levar testemunhas? Se sim, mande o nome completo, o CPF e o telefone de cada uma. Se não tiver, nos avise também.`);
          if (p.tem !== 'nao' && !tl.length) tl.push({ nome: '', cpf: '', telefone: '', obs: '' });
          const linhaT = (t, i) => h('div', { class: 'aud-test' },
            ['nome', 'cpf', 'telefone', 'obs'].map(k => h('input', { type: 'text', value: t[k] || '', placeholder: { nome: 'Nome completo', cpf: 'CPF', telefone: 'Telefone', obs: 'Observação' }[k], 'aria-label': k, inputmode: k === 'cpf' || k === 'telefone' ? 'numeric' : 'text', oninput: ev => { t[k] = ev.target.value; } })),
            h('label', { class: 'aud-conf' }, h('input', { type: 'checkbox', checked: !!t.confirmou, onchange: ev => { t.confirmou = ev.target.checked; } }), 'confirmou'),
            t.telefone ? h('a', { class: 'btn mini sec', href: 'https://wa.me/' + telefoneWhats(t.telefone) + '?text=' + encodeURIComponent(`Olá${t.nome ? ', ' + nomeProprioJS(t.nome.split(' ')[0]) : ''}! Aqui é do escritório ${NOME_ESC()}. Você foi indicado(a) como testemunha na audiência de ${quandoAto(a)}. Pode confirmar que consegue participar?`), target: '_blank', rel: 'noopener' }, 'Zap') : null,
            h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Tirar', onclick: () => { tl.splice(i, 1); desenhar(); } }, '×'));
          esp = h('div', {},
            h('div', { class: 'segmentado aud-tem', role: 'group', 'aria-label': 'O cliente terá testemunhas?' }, [['sim', 'Vai ter testemunhas'], ['nao', 'Não vai ter'], ['confirmar', 'A confirmar']].map(([v, t]) =>
              h('button', { type: 'button', class: (p.tem || '') === v ? 'ativo' : '', onclick: () => { p.tem = v; salvarAto(a, { preparo: { tem: v } }, 'Anotado.'); desenhar(); redesenhar(); } }, t))),
            p.tem === 'nao' ? null : h('div', {}, tl.map(linhaT),
              tl.filter(t => t.nome).length > 3 ? h('p', { class: 'aud-aviso' }, '⚠ Mais de 3: na Justiça do Trabalho, em regra, até 3 (sumaríssimo, até 2).') : null,
              h('div', { class: 'g-acoes' }, botao('+ Testemunha', () => { tl.push({ nome: '', cpf: '', telefone: '', obs: '' }); desenhar(); }, 'sec mini'),
                botao('Salvar testemunhas', () => { const ok = tl.filter(t => t.nome || t.telefone || t.cpf); if (ok.some(t => t.nome)) p.tem = 'sim'; salvarAto(a, { testemunhas: ok, preparo: { tem: p.tem || '' } }, 'Testemunhas salvas.').then(redesenhar); }, 'mini'))),
            h('div', { class: 'aud-grade' },
              h('label', { class: 'aud-campo' }, h('span', {}, 'O que precisamos provar'), (() => { const t = h('textarea', { rows: 2, onchange: ev => salvarAto(a, { preparo: { pontos: ev.target.value } }, 'Salvo.') }); t.value = p.pontos || ''; return t; })()),
              h('label', { class: 'aud-campo' }, h('span', {}, 'Documentos para levar'), (() => { const t = h('textarea', { rows: 2, onchange: ev => salvarAto(a, { preparo: { documentos: ev.target.value } }, 'Salvo.') }); t.value = p.documentos || ''; return t; })())),
            h('label', { class: 'aud-ok' }, h('input', { type: 'checkbox', checked: !!p.orientado, onchange: ev => { p.orientado = ev.target.checked; salvarAto(a, { preparo: { orientado: ev.target.checked } }, 'Anotado.'); } }), ' Cliente orientado sobre o depoimento'),
            zap ? h('a', { class: 'btn mini wa', href: zap, target: '_blank', rel: 'noopener' }, 'Pedir as testemunhas no WhatsApp') : h('span', { class: 'peq' }, 'Cliente sem telefone no cadastro.'));
        }
        const ciente = a.ciente_em ? h('button', { type: 'button', class: 'btn mini sec', onclick: () => { a.ciente_em = ''; salvarAto(a, { ciente: 'desfazer' }); desenhar(); } }, '✓ Equipe ciente')
          : h('button', { type: 'button', class: 'btn mini sec', onclick: () => { a.ciente_em = new Date().toISOString(); salvarAto(a, { ciente: 'sim' }, 'Equipe ciente.'); desenhar(); } }, 'Dar ciência');
        box.replaceChildren(
          a.tipo === 'pericia' ? null : h('label', { class: 'aud-quem' }, h('span', {}, 'Quem faz a audiência'),
            h('select', { onchange: ev => { a.quem_faz = ev.target.value; salvarAto(a, { quem_faz: a.quem_faz }, 'Anotado: ' + a.quem_faz + ' faz esta audiência.'); redesenhar(); } },
              (a.advogados && a.advogados.length ? a.advogados : ['Dra. Júlian']).concat(a.quem_faz && !(a.advogados || []).includes(a.quem_faz) ? [a.quem_faz] : []).map(n => h('option', { value: n, selected: (a.quem_faz || '') === n }, n))),
            h('small', {}, 'A assistente prepara (cliente, testemunhas, acordo); a audiência é feita por advogado(a).')),
          h('div', { class: 'aud-det-cab' }, h('span', { class: 'peq' }, [nomeDia(a.data, true), a.numero, a.local].filter(Boolean).join(' · ')),
            h('span', { class: 'g-acoes' }, ciente, a.processo_id ? h('a', { class: 'btn mini sec', href: '#/processo/' + a.processo_id }, 'Processo') : null)),
          a.data >= hoje ? h('div', {}, h('b', { class: 'aud-det-t' }, 'Avisos ao cliente'), linhasAvisosAto(a, () => { desenhar(); redesenhar(); })) : null,
          h('div', { class: 'aud-linha' }, modo, link, forum),
          notas, esp,
          (() => { const t = h('textarea', { rows: 2, placeholder: 'Outras anotações da audiência', onchange: ev => { a.obs = ev.target.value; salvarAto(a, { obs: a.obs }, 'Anotação salva.'); } }); t.value = a.obs || ''; return t; })());
      };
      desenhar();
      return box;
    };
    const bolinhas = a => a.data < hoje ? h('span', { class: 'aud-bols' }) : h('span', { class: 'aud-bols', 'aria-label': 'Avisos ao cliente' }, avisosDoAto(a).map(q => {
      const feito = a.avisos && a.avisos[q] && a.avisos[q].em;
      return h('i', { class: 'aud-bol ' + (feito ? 'ok' : a.devido === q ? 'devido' : ''), title: ROT_AVISO[q] + (feito ? ': avisado' : a.devido === q ? ': AVISAR AGORA' : ': ainda não') });
    }));
    let aberta = null;
    const linha = a => {
      const li = h('li', { class: 'aud-item aud-r' + (a.devido && a.data >= hoje ? ' devido' : '') + (a.data === hoje ? ' hoje' : '') + (pendenteRes(a) ? ' aud-passou' : '') });
      const caixa = h('div', { class: 'aud-ficha', hidden: true });
      const meio = h('span', { class: 'aud-meio' });
      const desenharMeio = () => {
        const res = chipResultado(a);
        if (res) return meio.replaceChildren(res);
        if (ehConc(a)) {
          const c = a.acordo;
          const inp = h('input', { type: 'text', inputmode: 'decimal', 'data-moeda': '1', class: 'aud-valor', placeholder: 'R$ 0,00', value: c.pedir ? formatarMoeda(+c.pedir) : '', 'aria-label': 'Valor combinado com o cliente (R$)',
            onchange: ev => { c.pedir = numMoeda(ev.target.value) || ''; salvarAto(a, { acordo: { pedir: ev.target.value } }, c.pedir ? 'Valor combinado salvo.' : 'Valor apagado.'); desenharMeio(); } });
          const ok = h('button', { type: 'button', class: 'aud-okbt' + (c.autorizou ? ' sim' : ''), title: c.autorizou ? 'O cliente concordou' + (c.autorizou_por ? ' — anotado por ' + c.autorizou_por : '') : 'Marcar: o cliente concordou com este valor',
            onclick: () => { c.autorizou = c.autorizou ? '' : new Date().toISOString(); salvarAto(a, { acordo: { autorizou: !!c.autorizou } }, c.autorizou ? 'Anotado: o cliente concordou.' : 'Desmarcado.'); desenharMeio(); } }, c.autorizou ? '✓ Cliente OK' : 'OK do cliente');
          meio.replaceChildren(h('label', { class: 'aud-valor-l' }, h('small', {}, 'Valor combinado'), inp), ok);
        } else if (a.tipo === 'instrucao') {
          const rt = resumoTestemunhas(a);
          meio.replaceChildren(h('span', { class: 'aud-l-res r-' + rt[0] }, rt[1]));
        } else meio.replaceChildren(h('span', { class: 'aud-l-tipo aud-t-pericia' }, 'Perícia'));
      };
      desenharMeio();
      const abrir = () => {
        const vai = caixa.hidden;
        if (aberta && aberta !== li) { aberta.querySelector('.aud-ficha').hidden = true; aberta.classList.remove('aberta'); }
        if (vai && !caixa.firstChild) caixa.append(detalhes(a, desenharMeio));
        caixa.hidden = !vai; li.classList.toggle('aberta', vai); aberta = vai ? li : null;
      };
      const acao = a.tipo === 'pericia' && a.data < hoje ? h('span', {}) : pendenteRes(a) ? h('button', { type: 'button', class: 'aud-oqa', onclick: () => dialogoResultadoAto(a) }, 'O que aconteceu?')
        : resultadoDe(a) ? h('button', { type: 'button', class: 'link-btn peq', onclick: () => dialogoResultadoAto(a), title: 'Corrigir o resultado' }, 'mudar') : h('span', {});
      li.append(h('div', { class: 'aud-r-linha' },
        h('span', { class: 'aud-l-data' }, h('b', {}, dataBR(a.data).slice(0, 5)), h('small', {}, a.data === hoje ? 'hoje' : nomeDia(a.data))),
        h('span', { class: 'aud-l-hora num' }, a.hora || '—'),
        h('button', { type: 'button', class: 'aud-nome', 'aria-expanded': 'false', onclick: abrir, title: 'Ver detalhes, anotações e avisos' },
          h('b', {}, dentroCliente ? (NOME_ATO[a.tipo] || 'Audiência') : (a.cliente || a.titulo || 'cliente a identificar')), h('small', {}, [!dentroCliente && ehConc(a) && a.tipo !== 'conciliacao' ? (NOME_ATO[a.tipo] || a.nome) : '', dentroCliente && a.data < hoje ? dataBR(a.data) : '', a.numero, a.modo === 'online' ? 'online' : a.modo === 'presencial' ? 'presencial' : '', a.tipo !== 'pericia' && a.quem_faz ? 'faz: ' + a.quem_faz : ''].filter(Boolean).join(' · '))),
        meio, bolinhas(a), acao), caixa);
      return li;
    };
    const semData = (r.semData || []).length ? h('details', { class: 'caixa aud-semdata' },
      h('summary', {}, `⚠ ${r.semData.length} audiência(s)/perícia(s) designada(s) sem a data no aviso`, h('span', { class: 'peq' }, ' — clique para ver')),
      h('p', { class: 'peq' }, 'O tribunal avisou que marcou, mas o texto veio sem a data (PJe "documento sigiloso"). Abra o processo no sistema, veja a data e lance aqui: entra na agenda e nos avisos ao cliente.'),
      h('ul', { class: 'aud-sd-lista' }, r.semData.map(x => h('li', {},
        h('span', { class: 'aud-l-tipo aud-t-' + (x.tipo === 'pericia' ? 'pericia' : 'conciliacao') }, x.tipo === 'pericia' ? 'Perícia' : 'Audiência'),
        h('span', { class: 'aud-sd-quem' }, h('b', {}, x.cliente || 'cliente a identificar'), h('small', {}, [x.numero, x.orgao, 'aviso de ' + dataBR(x.desde)].filter(Boolean).join(' · '))),
        h('span', { class: 'aud-sd-acoes' },
          h('button', { type: 'button', class: 'btn mini', onclick: () => caixaMarcarAto({ numero: x.numero, processo_id: x.processo_id, texto: x.tipo === 'pericia' ? 'perícia' : 'audiência' }) }, '📅 Lançar a data'),
          x.processo_id ? h('a', { class: 'btn mini sec', href: '#/processo/' + x.processo_id }, 'Processo') : null))))) : null;
    if (dentroCliente) { // 8.49: ficha do cliente — próximas primeiro, depois o histórico (mais recente primeiro); nada some
      const prox = filtrada.filter(a => a.data >= hoje).sort((x, y) => (x.data + (x.hora || '')) < (y.data + (y.hora || '')) ? -1 : 1);
      const hist = filtrada.filter(a => a.data < hoje).sort((x, y) => (x.data + (x.hora || '')) < (y.data + (y.hora || '')) ? 1 : -1);
      return h('div', { class: 'aud-no-cliente' },
        prox.length ? h('section', {}, h('h3', { class: 'aud-gt' }, `Próximas (${prox.length})`), h('ul', { class: 'aud-lista2' }, prox.map(linha))) : h('p', { class: 'peq' }, 'Nenhuma audiência ou perícia marcada.'),
        hist.length ? h('section', {}, h('h3', { class: 'aud-gt' }, `Histórico de audiências (${hist.length})`), h('ul', { class: 'aud-lista2' }, hist.map(linha))) : null,
        h('p', { class: 'peq aud-legenda' }, 'Clique no nome para ver os avisos, o valor combinado, as testemunhas e as anotações. Tudo fica guardado aqui.'));
    }
    const ordem = filtrada.slice().sort((x, y) => (pendenteRes(y) - pendenteRes(x)) || ((x.data + (x.hora || '')) < (y.data + (y.hora || '')) ? -1 : 1));
    const passadas = ordem.filter(pendenteRes), proximas = ordem.filter(a => !pendenteRes(a));
    const VAZIO = { conciliacao: 'Nenhuma audiência de conciliação marcada nos próximos meses.', instrucao: 'Nenhuma audiência de instrução marcada.', pericia: 'Nenhuma perícia marcada.', avisar: 'Nenhum aviso para mandar agora. 👏' };
    mostrar(topo, semData, abas,
      passadas.length ? h('section', {}, h('h3', { class: 'aud-gt amarelo' }, `Já aconteceram — anote o resultado (${passadas.length})`), h('ul', { class: 'aud-lista2' }, passadas.map(linha))) : null,
      proximas.length ? h('section', {}, passadas.length ? h('h3', { class: 'aud-gt' }, 'Próximas') : null, h('ul', { class: 'aud-lista2' }, proximas.map(linha)))
        : passadas.length ? null : h('p', { class: 'vazio' }, VAZIO[ver]),
      h('p', { class: 'peq aud-legenda' }, h('i', { class: 'aud-bol ok' }), ' avisado  ', h('i', { class: 'aud-bol devido' }), ' avisar agora  ', h('i', { class: 'aud-bol' }), ' ainda não — avisos ao cliente: audiência nova · 1 semana antes · véspera · no dia. Clique no nome do cliente para ver os detalhes.'));
  }

  async function telaAgenda(params) {
    carregando();
    // 8.25 (pedido da usuária): abre na LISTA da semana (leve e fácil de ler); dia/semana em grade e mês continuam
    let visaoSalva = ''; try { visaoSalva = localStorage.getItem('agenda_visao') || ''; } catch (e) { /* ok */ }
    const visao = ['lista', 'dia', 'semana', 'mes'].includes(params.get('visao')) ? params.get('visao') : (['lista', 'dia', 'semana', 'mes'].includes(visaoSalva) ? visaoSalva : 'lista');
    try { localStorage.setItem('agenda_visao', visao); } catch (e) { /* ok */ }
    const data = /^\d{4}-\d{2}-\d{2}$/.test(params.get('data') || '') ? params.get('data') : hojeISO();
    const [ini, fim] = periodo(visao === 'lista' ? 'semana' : visao, data);
    const ver = FILTROS_AGENDA[params.get('ver')] ? params.get('ver') : 'tudo';
    const dados = filtrarAgenda(await api('agenda.listar', params.get('atualizar') ? { inicio: ini, fim, atualizar: true } : { inicio: ini, fim }), ver);
    dados.eventos = semRepetidosAgenda(dados.eventos || []);
    const ir = (v, d, f) => { location.hash = `#/agenda?visao=${v}&data=${d}&ver=${f || ver}`; };
    const passo = visao === 'dia' ? 1 : visao === 'semana' || visao === 'lista' ? 7 : 0;
    const mover = n => passo ? ir(visao, isoSoma(data, n * passo)) : ir(visao, isoSoma(data.slice(0, 8) + '15', n * 30).slice(0, 8) + '01');
    const titulo = visao === 'dia' ? nomeDia(data, true) : visao === 'semana' || visao === 'lista' ? `${dataBR(ini).slice(0, 5)} a ${dataBR(fim)}`
      : new Date(data + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' });
    const barra = h('div', { class: 'ag-topo' },
      h('div', { class: 'grupo' }, botao('Hoje', () => ir(visao, hojeISO()), 'sec'),
        h('button', { type: 'button', class: 'seta-nav', 'aria-label': 'Anterior', onclick: () => mover(-1) }, '‹'),
        h('button', { type: 'button', class: 'seta-nav', 'aria-label': 'Próximo', onclick: () => mover(1) }, '›'),
        h('h2', { class: 'ag-titulo cap' }, titulo)),
      h('div', { class: 'grupo' },
        h('div', { class: 'segmentado' }, ['lista', 'dia', 'semana', 'mes'].map(v => h('button', { type: 'button', class: v === visao ? 'ativo' : '', onclick: () => ir(v, data) }, { lista: 'Lista', dia: 'Dia', semana: 'Semana', mes: 'Mês' }[v]))),
        h('button', { type: 'button', class: 'seta-nav', title: 'Buscar de novo no Google Agenda (o painel guarda por 10 min)', 'aria-label': 'Atualizar do Google Agenda', onclick: () => { location.hash = `#/agenda?visao=${visao}&data=${data}&ver=${ver}&atualizar=1`; } }, '↻'),
        botao('+ Novo compromisso', () => { location.hash = '#/compromisso/novo?data=' + data; })));
    const filtros = h('div', { class: 'chips ag-filtros' }, Object.keys(FILTROS_AGENDA).map(k => h('button', { type: 'button', class: 'chip-filtro' + (k === ver ? ' ativo' : ''), onclick: () => ir(visao, data, k) },
      k === 'tudo' || k === 'dra' ? FILTROS_AGENDA[k].nome : h('span', { class: 'bolinha ' + (k === 'prazos' ? 'ag-prazo' : CORES_AGENDA[FILTROS_AGENDA[k].agendas[0]]) }), k === 'tudo' || k === 'dra' ? null : FILTROS_AGENDA[k].nome)));
    let corpo;
    if (visao === 'lista') {
      const dias = [];
      for (let d = ini; d <= fim; d = isoSoma(d, 1)) dias.push(d);
      const comItens = dias.map(d => [d, itensDoDia(dados, d)]).filter(([d, it]) => it.length || d === hojeISO());
      corpo = comItens.length ? h('div', { class: 'ag-lista' }, comItens.map(([d, itens]) => h('section', { class: 'ag-lista-dia' + (d === hojeISO() ? ' hoje' : '') },
        h('h3', {}, d === hojeISO() ? 'Hoje · ' + nomeDia(d, true) : nomeDia(d, true)),
        itens.length ? h('ul', {}, itens.map(it => h('li', { tabindex: 0, class: it.cls, onclick: () => detalheEvento({ ...it, quando: dataBR(d) + ' · ' + it.hora }), onkeydown: e => { if (e.key === 'Enter') detalheEvento({ ...it, quando: dataBR(d) + ' · ' + it.hora }); } },
          h('span', { class: 'ag-l-hora' }, it.tipo === 'prazo' ? 'prazo' : it.hora),
          h('span', { class: 'bolinha ' + it.cls }),
          h('span', { class: 'ag-l-tit' }, it.tipo === 'prazo' ? (it.marca || '⚑ ') + it.titulo : it.titulo, it.local ? h('small', {}, it.local) : null),
          h('span', { class: 'ag-l-tipo' }, it.rotulo)))) : h('p', { class: 'peq' }, 'Nada marcado.'))))
        : h('p', { class: 'cb-vazio' }, 'Nada nesta semana.');
    } else if (visao === 'mes') {
      const dias = [];
      for (let d = ini; d <= fim; d = isoSoma(d, 1)) dias.push(d);
      corpo = h('div', { class: 'mes' },
        ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(n => h('div', { class: 'mes-cab' }, n)),
        dias.map(d => {
          const itens = itensDoDia(dados, d);
          return h('div', { class: 'mes-dia' + (d.slice(0, 7) !== data.slice(0, 7) ? ' fora' : '') + (d === hojeISO() ? ' hoje' : '') + (itens.length ? '' : ' vazio'), onclick: () => ir('dia', d) },
            h('div', { class: 'mes-num' }, h('span', { class: 'so-cel' }, nomeDia(d)), h('span', { class: 'so-pc' }, String(+d.slice(8)))),
            itens.slice(0, 4).map(it => h('div', { class: 'mes-item ' + it.cls, title: it.titulo }, it.tipo === 'prazo' ? (it.marca || '⚑ ') : it.hora + ' ', it.titulo)),
            itens.length > 4 ? h('div', { class: 'peq' }, `+${itens.length - 4}`) : null);
        }));
    } else {
      const dias = [];
      for (let d = ini; d <= fim; d = isoSoma(d, 1)) dias.push(d);
      corpo = gradeAgenda(dias, dados, ir);
    }
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Agenda'))),
      barra, filtros,
      dados.avisos.length ? h('div', { class: 'nota alerta' }, dados.avisos.join(' ')) : null,
      conflitosAgenda(dados.eventos),
      corpo);
  }

  /** 8.37.2 (pedido da usuária: "são as duas mesmas pessoas, mesmo processo"): o mesmo processo no mesmo horário aparece UMA vez
   *  (ex.: lançado à mão e pelo robô, com o nome escrito de jeito diferente). */
  const RE_CNJ_JS = /\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}/;
  const chaveMesmoAto = e => { const n = (RE_CNJ_JS.exec((e.titulo || '') + ' ' + (e.descricao || '')) || [])[0]; return n ? n + '|' + String(e.inicio || '').slice(0, 16) : ''; };
  const mesmoProcesso = (a, b) => { const na = (RE_CNJ_JS.exec((a.titulo || '') + ' ' + (a.descricao || '')) || [])[0], nb = (RE_CNJ_JS.exec((b.titulo || '') + ' ' + (b.descricao || '')) || [])[0]; return !!na && na === nb; };
  function semRepetidosAgenda(eventos) {
    const vistos = new Set();
    return eventos.filter(e => { const k = chaveMesmoAto(e); if (!k) return true; if (vistos.has(k)) return false; vistos.add(k); return true; });
  }
  /** 8.11.2: dois compromissos com hora ao mesmo tempo (audiência × perícia × atendimento) → aviso no topo da Agenda. */
  function conflitosAgenda(eventos) {
    const comHora = (eventos || []).filter(e => !e.diaTodo && e.inicio && e.inicio.length > 10)
      .map(e => ({ e, ini: e.inicio, fim: e.fim && e.fim > e.inicio ? e.fim : e.inicio.slice(0, 11) + String(Math.min(23, +e.inicio.slice(11, 13) + 1)).padStart(2, '0') + e.inicio.slice(13, 16) }))
      .sort((a, b) => a.ini < b.ini ? -1 : 1);
    const pares = [];
    for (let i = 0; i < comHora.length; i++) for (let j = i + 1; j < comHora.length && comHora[j].ini.slice(0, 10) === comHora[i].ini.slice(0, 10); j++)
      if (comHora[j].ini < comHora[i].fim && !mesmoProcesso(comHora[i].e, comHora[j].e)) pares.push([comHora[i].e, comHora[j].e]);
    if (!pares.length) return null;
    return h('div', { class: 'nota alerta ag-conflitos' }, h('strong', {}, `⚠ ${pares.length} conflito(s) de horário: `),
      h('ul', {}, pares.slice(0, 8).map(([a, b]) => h('li', {}, `${dataBR(a.inicio.slice(0, 10))} ${a.inicio.slice(11, 16)} — ${a.titulo} × ${b.inicio.slice(11, 16)} ${b.titulo}`))),
      h('span', { class: 'peq' }, 'Remarque um deles no Google Agenda: o painel acompanha a mudança e atualiza o aviso ao cliente.'));
  }

  async function telaCompromisso(params) {
    const data = /^\d{4}-\d{2}-\d{2}$/.test(params.get('data') || '') ? params.get('data') : hojeISO();
    const form = h('form', { class: 'caixa', novalidate: true },
      h('div', { class: 'campos' },
        campo('agenda', 'Agenda', 'ATENDIMENTOS', { opcoes: Object.keys(CORES_AGENDA).map(n => [n, n]) }),
        campo('titulo', 'Título', '', { obrigatorio: true, max: 200, dica: 'Ex.: Atendimento — Maria da Silva (trabalhista)' }),
        campo('data', 'Data', data, { tipo: 'date', obrigatorio: true }),
        campo('inicio', 'Início', /^\d{2}:\d{2}$/.test(params.get('hora') || '') ? params.get('hora') : '09:00', { tipo: 'time', obrigatorio: true }),
        campo('fim', 'Fim', /^\d{2}:\d{2}$/.test(params.get('hora') || '') ? String(+params.get('hora').slice(0, 2) + 1).padStart(2, '0') + params.get('hora').slice(2) : '10:00', { tipo: 'time' }),
        campo('local', 'Local / link', '', { max: 300, dica: 'Escritório, Zoom, vara…' }),
        campo('descricao', 'Observações', '', { area: true, largo: true })),
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Marcar na agenda'), h('a', { class: 'btn sec', href: '#/agenda?data=' + data }, 'Voltar')),
      h('p', { class: 'erro' }));
    aoEnviar(form, async fd => {
      const d = Object.fromEntries(fd.entries());
      await api('agenda.criar', d);
      avisar('Compromisso marcado no Google Agenda.');
      location.hash = `#/agenda?visao=dia&data=${d.data}`;
    });
    mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Novo compromisso'), h('p', {}, 'Vai direto para a agenda escolhida no Google Agenda do escritório.'))), form);
  }

  /* ---------- financeiro ---------- */

  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const reais = v => v === null ? '•••••' : BRL.format(+v || 0); // null = valor escondido (perfil RH)
  const TIPOS_HON = { parcelado: 'Parcelado', exito: 'Êxito', mensal: 'Mensal (assessoria)' };

  /* ===== 8.23 Financeiro com layout novo (inspirado no Asaas, ADVBOX e Astrea): resumo do mês com meta, régua de cobrança,
     agenda de recebimentos e cobranças em cartões ===== */
  const iniciaisCb = n => String(n || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
  function chipVenc(p) {
    if (p.situacao === 'paga') return h('span', { class: 'cb-chip ok' }, 'recebida ' + dataBR(p.pago_em).slice(0, 5));
    const d = Math.round((new Date(p.vencimento + 'T12:00:00Z') - new Date(hojeISO() + 'T12:00:00Z')) / 864e5);
    if (d < 0) return h('span', { class: 'cb-chip atraso' + (d < -30 ? ' grave' : '') }, `${-d} dia${d === -1 ? '' : 's'} em atraso`);
    if (d === 0) return h('span', { class: 'cb-chip hoje' }, 'vence hoje');
    return h('span', { class: 'cb-chip' }, d === 1 ? 'vence amanhã' : `vence em ${d} dias`);
  }
  function listaCobrancas(lista, depois, vazio) {
    if (!lista.length) return h('div', { class: 'cb-vazio' }, vazio);
    const rh = sessao.usuario.pode.ocultarValores;
    return h('ul', { class: 'cb-lista' }, lista.map(p => h('li', { class: 'cb-item ' + (p.situacao === 'atrasada' ? 'atrasada' : p.situacao === 'paga' ? 'paga' : ''), tabindex: 0,
        onclick: () => { location.hash = '#/honorario/' + p.honorario_id; }, onkeydown: e => { if (e.key === 'Enter') location.hash = '#/honorario/' + p.honorario_id; } },
      h('span', { class: 'cb-av', 'aria-hidden': 'true' }, iniciaisCb(p.cliente)),
      h('div', { class: 'cb-quem' }, h('strong', {}, p.cliente || '—'), h('span', {}, [p.numero ? p.numero + 'ª parcela' : 'parcela', p.honorario, p.asaas_link && !/CANCEL/i.test(p.asaas_status || '') ? '⚡ boleto/Pix gerado' : ''].filter(Boolean).join(' · ')),
        h('div', { class: 'cb-tags' }, chipVenc(p), etiquetaCobranca(p))),
      h('div', { class: 'cb-valor' }, h('b', {}, rh && p.valor === null ? '•••' : reais(p.situacao === 'paga' ? (p.valor_pago || p.valor) : (p.saldo || p.valor))), h('span', {}, 'venc. ' + dataBR(p.vencimento))),
      h('div', { class: 'cb-acoes', onclick: e => e.stopPropagation() }, acoesParcela(p, depois)))));
  }
  function heroFinanceiro(r, nPix, rh) {
    const t = r.totais, m = r.mes || {}, nomeMes = new Date(hojeISO() + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long' });
    const pct = m.previsto ? Math.min(100, Math.round(m.recebido * 100 / m.previsto)) : 0;
    const barra = h('div', { class: 'fh-barra' }, h('span', { class: 'fh-feito' })); barra.firstChild.style.setProperty('width', pct + '%');
    return h('section', { class: 'fh' },
      h('div', { class: 'fh-mes' }, h('span', { class: 'fh-rot' }, 'Recebido em ' + nomeMes),
        h('b', { class: 'fh-grande' }, rh ? '—' : reais(t.recebidoMes)),
        rh ? h('span', { class: 'fh-sub' }, 'totais só para a administração') : h('div', {}, barra,
          h('span', { class: 'fh-sub' }, m.previsto ? `${pct}% de ${reais(m.previsto)} previstos para o mês · ${m.pagas} de ${m.qtd} parcelas pagas · faltam ${reais(m.falta)}` : 'Nenhuma parcela prevista para este mês.'))),
      h('div', { class: 'fh-cards' },
        h('a', { class: 'fh-card vermelho', href: '#/financeiro?ver=atraso' }, h('span', { class: 'fh-rot' }, 'Em atraso'), h('b', {}, rh ? String(t.parcelasAtrasadas) : reais(t.atrasado)), h('span', { class: 'fh-sub' }, `${t.parcelasAtrasadas} parcela(s) · ${t.clientesAtrasados} cliente(s)`)),
        h('a', { class: 'fh-card dourado', href: '#/financeiro?ver=proximas' }, h('span', { class: 'fh-rot' }, 'A receber · 30 dias'), h('b', {}, rh ? String(r.proximas.length) : reais(t.aReceber30)), h('span', { class: 'fh-sub' }, `${r.proximas.length} parcela(s)`)),
        h('a', { class: 'fh-card azul' + (nPix ? ' alerta' : ''), href: '#/financeiro?ver=pix' }, h('span', { class: 'fh-rot' }, 'PIX para conferir'), h('b', {}, String(nPix)), h('span', { class: 'fh-sub' }, nPix ? 'o robô não teve certeza' : 'tudo conciliado')),
        h('a', { class: 'fh-card verde' + (r.asaas ? '' : ' apagado'), href: '#/financeiro?ver=' + (sessao.usuario.pode.usuarios ? 'asaas' : 'proximas') }, h('span', { class: 'fh-rot' }, 'Boleto/Pix automático'), h('b', {}, r.asaas ? 'ligado' : 'desligado'), h('span', { class: 'fh-sub' }, r.asaas ? 'baixa sozinha quando pagam' : 'ligar em Configurações'))));
  }
  function reguaCobranca(r, rh) {
    const em7 = r.proximas.filter(p => p.vencimento <= isoSoma(hojeISO(), 7));
    const segs = [['Vence em 7 dias', em7.length, em7.reduce((a, p) => a + (p.saldo || 0), 0), 'r-azul', 'proximas'],
      ...r.faixas.map((f, i) => [f.nome.replace('até 30 dias', 'Atraso até 30 dias').replace('31 a 90 dias', 'Atraso 31 a 90').replace('mais de 90 dias', 'Atraso +90'), f.qtd, f.valor, ['r-amarelo', 'r-laranja', 'r-vermelho'][i], i === 2 ? 'acao' : 'atraso'])];
    const total = segs.reduce((a, x) => a + (rh ? x[1] : (x[2] || 0)), 0) || 1;
    const barra = h('div', { class: 'regua' }, segs.filter(x => x[1]).map(x => { const el = h('a', { class: 'regua-seg ' + x[3], href: '#/financeiro?ver=' + x[4], title: `${x[0]}: ${x[1]}` }); el.style.setProperty('flex-grow', String(Math.max(0.06, (rh ? x[1] : (x[2] || 0)) / total))); return el; }));
    return h('section', { class: 'caixa regua-caixa' }, h('div', { class: 'regua-cab' }, h('h2', {}, 'Régua de cobrança'), h('span', { class: 'peq' }, 'do que vence agora ao que precisa de ação')),
      barra, h('div', { class: 'regua-leg' }, segs.map(x => h('a', { class: 'regua-it', href: '#/financeiro?ver=' + x[4] }, h('span', { class: 'regua-dot ' + x[3] }), h('span', {}, x[0]), h('b', {}, rh ? String(x[1]) : reais(x[2] || 0)), h('span', { class: 'peq' }, `${x[1]} parcela(s)`)))));
  }
  function agendaRecebimentos(agenda, rh) {
    if (!agenda || !agenda.length) return null;
    const max = Math.max(1, ...agenda.map(a => rh ? a.qtd : a.valor));
    return h('section', { class: 'caixa agr-caixa' }, h('div', { class: 'regua-cab' }, h('h2', {}, 'Agenda de recebimentos'), h('span', { class: 'peq' }, 'próximos 14 dias')),
      h('div', { class: 'agr' }, agenda.map((a, i) => {
        const dt = new Date(a.dia + 'T12:00:00Z'), fds = [0, 6].includes(dt.getUTCDay());
        const col = h('div', { class: 'agr-dia' + (i === 0 ? ' hoje' : '') + (fds ? ' fds' : '') + (a.qtd ? '' : ' vazio'), title: a.qtd ? `${a.qtd} parcela(s)` : 'nada vence' },
          h('span', { class: 'agr-sem' }, dt.toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'short' }).replace('.', '')), h('span', { class: 'agr-num' }, dt.getUTCDate()),
          h('div', { class: 'agr-trilho' }, h('span', { class: 'agr-barra' })), h('span', { class: 'agr-val' }, a.qtd ? (rh ? a.qtd + 'x' : reais(a.valor).replace(',00', '')) : '—'));
        col.querySelector('.agr-barra').style.setProperty('height', Math.round(((rh ? a.qtd : a.valor) / max) * 100) + '%');
        return col;
      })));
  }
  function etiquetaParcela(p) {
    const cls = { 'paga': 'ok', 'paga em parte': 'atencao', 'atrasada': 'urgente', 'a vencer': 'info' }[p.situacao] || '';
    const extra = p.situacao === 'atrasada' ? ` há ${p.dias_atraso} dia${p.dias_atraso === 1 ? '' : 's'}` : '';
    return h('span', { class: 'tag ' + cls }, p.situacao + extra);
  }
  function etiquetaCobranca(p) {
    if (p.cobranca === 'acao') return h('span', { class: 'tag urgente' }, 'ação de cobrança');
    if (p.cobranca === 'mensagem') return h('span', { class: 'tag atencao' }, 'mensagem enviada ' + dataBR(p.mensagem_em).slice(0, 5));
    return p.situacao === 'atrasada' ? h('span', { class: 'tag' }, 'sem contato') : null;
  }

  const nomeProprioJS = n => n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : '';
  function linkWhats(p) {
    let tel = telefoneWhats(p.telefone || '');
    if (!tel) return null;
    if (tel.length <= 11) tel = '55' + tel;
    const nome = nomeProprioJS(String(p.cliente || '').split(' ')[0]);
    const semValor = p.saldo === null || p.valor === null;
    const valor = semValor ? '' : reais(p.saldo || p.valor), venc = dataBR(p.vencimento);
    const ref = p.honorario ? ` (${p.honorario})` : '';
    const linkPg = p.asaas_link && !/CANCEL/i.test(p.asaas_status || '') ? `\n\nPara pagar por boleto ou Pix: ${p.asaas_link}` : ''; // 8.22
    if (p.qtdAtrasadas > 1) {
      const msgV = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Constam em aberto ${p.qtdAtrasadas} parcelas dos honorários${ref}${semValor ? '' : ', somando ' + valor}, a primeira vencida em ${venc}. Pedimos, por gentileza, que regularize o pagamento por PIX ou no escritório, ou entre em contato para combinarmos a melhor forma. Se já pagou, por favor nos envie o comprovante. Obrigado!`;
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msgV + linkPg);
    }
    const msg = p.vencimento >= hojeISO()
      ? `Olá, ${nome}! Tudo bem? Aqui é do escritório ${NOME_ESC()}. Passando para lembrar que ${p.numero ? 'a ' + p.numero + 'ª parcela' : 'a parcela'} dos honorários${ref}${semValor ? '' : ', no valor de ' + valor}, vence em ${venc}. Você pode pagar por PIX ou no escritório. Se já tiver pago, por favor nos envie o comprovante. Obrigado!`
      : `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Consta em aberto ${p.numero ? 'a ' + p.numero + 'ª parcela' : 'uma parcela'} dos honorários${ref}${semValor ? '' : ', no valor de ' + valor}, vencida em ${venc}. Pedimos, por gentileza, que regularize o pagamento por PIX ou no escritório, ou entre em contato para combinarmos a melhor forma. Se já pagou, por favor nos envie o comprovante. Obrigado!`;
    return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg + linkPg);
  }

  /** Caixa com o recibo recém-gerado: abrir/imprimir o PDF e mandar ao cliente pelo WhatsApp. */
  function mostrarRecibo(rec) {
    const caixa = document.getElementById('recibo-pronto') || document.body.appendChild(h('div', { id: 'recibo-pronto', class: 'ag-detalhe recibo-pronto', role: 'dialog', 'aria-modal': 'false' }));
    let tel = telefoneWhats(rec.telefone || ''); if (tel && tel.length <= 11) tel = '55' + tel;
    const nome = nomeProprioJS(String(rec.cliente || '').split(' ')[0]);
    const msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Recebemos o pagamento ${rec.numero ? 'da ' + rec.numero + 'ª parcela ' : ''}dos honorários${rec.honorario ? ' (' + rec.honorario + ')' : ''}, no valor de ${reais(rec.valor)}, em ${dataBR(rec.data)}. Segue o recibo. Obrigado!`;
    caixa.replaceChildren(
      h('button', { type: 'button', class: 'fechar', 'aria-label': 'Fechar', onclick: () => { caixa.hidden = true; } }, '×'),
      h('span', { class: 'chip ag-conc' }, 'Recibo pronto'),
      h('h3', {}, `${rec.cliente} · ${reais(rec.valor)}`),
      h('p', { class: 'peq' }, 'Salvo em PDF na pasta do cliente. Para mandar no WhatsApp: baixe o PDF, abra a conversa pelo botão abaixo e anexe o arquivo.'),
      h('div', { class: 'acoes' },
        h('a', { class: 'btn', href: rec.pdf, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir / imprimir recibo'),
        tel ? h('a', { class: 'btn sec wa', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener noreferrer' }, 'Mandar no WhatsApp') : h('span', { class: 'peq' }, 'Cliente sem telefone no cadastro.')));
    caixa.hidden = false;
  }

  function acoesParcela(p, depois, semWhats) {
    const parar = fn => ev => { ev.stopPropagation(); fn(ev).catch(e => avisar(e.message, true)); };
    const caixa = h('div', { class: 'mini-acoes' });
    const wa = linkWhats(p);
    const pagar = h('button', { type: 'button', class: 'btn mini', onclick: parar(async () => {
      const f = h('form', { class: 'pagar', novalidate: true, onclick: e => e.stopPropagation() },
        h('input', { type: 'date', name: 'data', value: hojeISO(), 'aria-label': 'Data do pagamento' }),
        h('input', { name: 'valor', value: String(p.saldo || p.valor).replace('.', ','), inputmode: 'decimal', 'aria-label': 'Valor pago' }),
        h('select', { name: 'forma', 'aria-label': 'Forma' }, ['Pix', 'Dinheiro', 'Transferência', 'Boleto', 'Cartão', 'Alvará'].map(x => h('option', {}, x))),
        h('button', { type: 'submit', class: 'btn mini' }, 'Confirmar'), h('p', { class: 'erro' }));
      aoEnviar(f, async fd => {
        const btnC = f.querySelector('button[type=submit]'); if (btnC) btnC.textContent = 'Registrando e gerando recibo…';
        const r = await api('fin.parcela.pagar', { id: p.id, ...Object.fromEntries(fd.entries()) });
        avisar(r.recibo ? 'Pagamento registrado e recibo gerado.' : 'Pagamento registrado.' + (r.recibo_erro ? ' (O recibo não saiu: ' + r.recibo_erro + ')' : ''), !!r.recibo_erro);
        await depois();
        if (r.recibo) mostrarRecibo(r.recibo);
      });
      caixa.replaceChildren(f);
    }) }, 'Pago');
    if (p.situacao === 'paga' || p.situacao === 'paga em parte') {
      caixa.append(h('button', { type: 'button', class: 'btn mini sec', onclick: parar(async () => { await api('fin.parcela.pagar', { id: p.id, estornar: true }); avisar('Pagamento desfeito.'); depois(); }) }, 'Desfazer pagamento'));
      return caixa;
    }
    caixa.append(pagar);
    // 8.22 cobrança automática (Asaas): link do boleto/Pix ou "Gerar boleto/Pix"
    if (p.asaas_link && !/CANCEL/i.test(p.asaas_status || '')) {
      caixa.append(h('a', { class: 'btn mini sec', href: p.asaas_link, target: '_blank', rel: 'noopener noreferrer', onclick: ev => ev.stopPropagation(), title: 'Página de pagamento do cliente (boleto, Pix ou cartão)' }, '🔗 Boleto/Pix'),
        h('button', { type: 'button', class: 'btn mini sec', title: 'Cancela o boleto/Pix desta parcela', onclick: parar(async () => { if (!confirm('Cancelar o boleto/Pix desta parcela?')) return; await api('fin.asaas.cancelar', { id: p.id }); avisar('Cobrança cancelada.'); depois(); }) }, '✕'));
    } else if (ASAAS_LIGADO) {
      caixa.append(h('button', { type: 'button', class: 'btn mini sec', title: 'Gera boleto + Pix; o link vai junto na mensagem do WhatsApp', onclick: parar(async ev => {
        ev.target.disabled = true; ev.target.textContent = 'Gerando…';
        try { const r = await api('fin.asaas.gerar', { id: p.id }); avisar('Boleto/Pix gerado' + (r.vencimento ? ' (vence ' + dataBR(r.vencimento) + ')' : '') + '. O link já vai na mensagem do WhatsApp.'); depois(); }
        catch (e) { ev.target.disabled = false; ev.target.textContent = 'Gerar boleto/Pix'; throw e; }
      }) }, 'Gerar boleto/Pix'));
    }
    if (semWhats) { if (p.situacao === 'atrasada' && p.cobranca !== 'acao') caixa.append(h('button', { type: 'button', class: 'btn mini sec', onclick: parar(async () => { if (!confirm(`Mandar ${p.cliente || 'este cliente'} para a AÇÃO DE COBRANÇA? Todas as parcelas atrasadas dele saem de "Atrasadas" e vão para a aba "Ação de cobrança".`)) return; await api('fin.parcela.cobranca', { id: p.id, etapa: 'acao' }); avisar('Foi para a aba "Ação de cobrança".'); depois(); }) }, '⚖ Mandar para ação de cobrança')); return caixa; }
    if (p.situacao !== 'atrasada' && p.vencimento >= hojeISO()) {
      caixa.append(wa
        ? h('a', { class: 'btn mini sec wa', href: wa, target: '_blank', rel: 'noopener noreferrer', title: 'Abre o WhatsApp com um lembrete pronto', onclick: ev => ev.stopPropagation() }, 'Lembrar no WhatsApp')
        : h('span', { class: 'peq' }, 'sem telefone'));
    }
    if (p.situacao === 'atrasada') {
      caixa.append(wa
        ? h('a', { class: 'btn mini sec wa', href: wa, target: '_blank', rel: 'noopener noreferrer', title: 'Abre o WhatsApp com a cobrança pronta', onclick: ev => { ev.stopPropagation(); api('fin.parcela.cobranca', { id: p.id, etapa: 'mensagem' }).then(depois).catch(() => {}); } }, 'Cobrar no WhatsApp')
        : h('span', { class: 'peq' }, 'sem telefone'));
      if (p.cobranca !== 'acao') caixa.append(h('button', { type: 'button', class: 'btn mini sec', onclick: parar(async () => { if (!confirm(`Mandar ${p.cliente || 'este cliente'} para a AÇÃO DE COBRANÇA? Todas as parcelas atrasadas dele saem de "Atrasadas" e vão para a aba "Ação de cobrança".`)) return; await api('fin.parcela.cobranca', { id: p.id, etapa: 'acao' }); avisar('Foi para a aba "Ação de cobrança".'); depois(); }) }, '⚖ Ação de cobrança'));
    }
    return caixa;
  }

  let ASAAS_LIGADO = false; // 8.22: vem do fin.resumo / fin.honorario
  function tabelaParcelas(lista, depois, vazio, comCliente) {
    return tabela(comCliente ? ['Vencimento', 'Cliente', 'Parcela', 'Valor', 'Situação', ''] : ['Vencimento', 'Parcela', 'Valor', 'Situação', ''], lista, p => [
      h('td', { class: 'num', 'data-r': 'Vencimento' }, dataBR(p.vencimento)),
      comCliente ? h('td', { 'data-r': 'Cliente' }, p.cliente, p.telefone ? h('div', { class: 'peq' }, p.telefone) : h('div', { class: 'peq' }, 'sem telefone')) : null,
      h('td', { 'data-r': 'Parcela' }, `${p.numero}ª`, p.honorario ? h('div', { class: 'peq' }, p.honorario) : null, p.observacoes ? h('div', { class: 'peq' }, p.observacoes) : null),
      h('td', { class: 'num', 'data-r': 'Valor' }, reais(p.valor), p.pago_em ? h('div', { class: 'peq' }, `pago ${reais(p.valor_pago)} em ${dataBR(p.pago_em)}${p.forma ? ' · ' + p.forma : ''}`) : null),
      h('td', { 'data-r': 'Situação' }, etiquetaParcela(p), h('div', {}, etiquetaCobranca(p))),
      h('td', {}, acoesParcela(p, depois))
    ], p => { location.hash = '#/honorario/' + p.honorario_id; }, vazio);
  }

  /** Agradecimento com o recibo no WhatsApp (o PDF é anexado à mão: não deixamos o arquivo público). */
  function botaoReciboWhats(x) {
    let tel = telefoneWhats(x.telefone || '');
    if (!tel) return h('span', { class: 'peq' }, 'Cliente sem telefone');
    if (tel.length <= 11) tel = '55' + tel;
    const nome = nomeProprioJS(String(x.cliente || '').split(' ')[0]);
    const ps = x.parcelas || [];
    const ref = ps.length > 1 ? `das parcelas ${ps.map(q => q.numero ? q.numero + 'ª' : '').filter(Boolean).join(', ')} dos honorários` : ps[0] && ps[0].numero ? `da ${ps[0].numero}ª parcela dos honorários` : 'dos honorários';
    const msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Recebemos o seu PIX de ${reais(+x.valor)} em ${new Date(x.recebido_em).toLocaleDateString('pt-BR')}, referente ${ref}. Muito obrigado! Segue o recibo.`;
    return h('a', { class: 'btn mini wa', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener noreferrer', title: 'Abre o WhatsApp com o agradecimento; anexe o PDF do recibo',
      onclick: () => registrarWhats({ numero: '', cliente: x.cliente }, 'recibo do PIX') }, 'Mandar recibo no WhatsApp');
  }

  /** Robô do PIX (Inter): o que deu baixa sozinho e o que ficou para conferir. */
  function blocoPix() {
    const caixa = h('section', { class: 'caixa pix-caixa' }, h('p', { class: 'peq' }, 'Carregando os PIX recebidos…'));
    const rh = false; // 8.4.6: o RH também confere e dá baixa nos PIX
    const desenhar = r => {
      const conferir = r.lista.filter(x => x.situacao === 'a conferir'), baixados = r.lista.filter(x => x.situacao === 'baixado');
      const dt = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const valorTxt = v => v === null || v === undefined ? '•••••' : reais(+v);
      const linhaConferir = x => {
        const sel = h('select', { 'aria-label': 'Parcela' }, h('option', { value: '' }, x.abertas && x.abertas.length ? '— escolha a parcela —' : '— cliente sem parcela aberta —'),
          (x.abertas || []).map(q => h('option', { value: q.id }, `${q.numero ? q.numero + 'ª · ' : ''}venc. ${dataBR(q.vencimento)} · ${valorTxt(q.valor)}`)));
        const selCli = x.cliente_id ? null : h('select', { 'aria-label': 'Cliente', onchange: ev => {
          const ab = (r.abertas || {})[ev.target.value] || [];
          sel.replaceChildren(h('option', { value: '' }, ab.length ? '— escolha a parcela —' : '— sem parcela aberta —'), ab.map(q => h('option', { value: q.id }, `${q.numero ? q.numero + 'ª · ' : ''}venc. ${dataBR(q.vencimento)} · ${valorTxt(q.valor)}`)));
        } }, h('option', { value: '' }, 'De qual cliente é?'), r.clientes.map(c => h('option', { value: c.id }, c.nome)));
        const sg = x.sugestao;
        const confirmar = sg && !rh ? h('div', { class: 'pix-sugestao' }, h('span', {}, '💡 ', h('strong', {}, sg.cliente), ` — ${sg.numero ? sg.numero + 'ª parcela' : 'parcela'} · venc. ${dataBR(sg.vencimento)} · ${valorTxt(sg.valor)}`),
          botao('✓ Confirmar', async ev => {
            ev.target.disabled = true;
            try { const res = await api('fin.pixBaixar', { id: x.id, parcela_id: sg.id }); avisar('Baixa feita' + (res.recibo ? ' e recibo gerado.' : '.')); if (res.recibo) mostrarRecibo(res.recibo); rota(); }
            catch (e) { ev.target.disabled = false; avisar(e.message, true); }
          }, 'mini ok-bt')) : null;
        return h('li', { class: 'pix-item conferir' },
          h('div', { class: 'pix-valor' }, valorTxt(x.valor)),
          h('div', { class: 'pix-txt' }, h('strong', {}, x.pagador), h('div', { class: 'peq' }, dt(x.recebido_em), x.cliente ? ' · cliente: ' + x.cliente : ''), h('div', { class: 'peq pix-motivo' }, x.motivo), confirmar),
          rh ? null : h('div', { class: 'pix-acoes' }, selCli, sel,
            botao('Dar baixa', async ev => {
              if (!sel.value) { avisar('Escolha a parcela.', true); return; }
              ev.target.disabled = true;
              try { const res = await api('fin.pixBaixar', { id: x.id, parcela_id: sel.value }); avisar('Baixa feita' + (res.recibo ? ' e recibo gerado.' : '.')); if (res.recibo) mostrarRecibo(res.recibo); rota(); }
              catch (e) { ev.target.disabled = false; avisar(e.message, true); }
            }, 'mini'),
            // 8.37.3: PIX de cliente sem parcela em aberto → vira parcela paga (com recibo) no honorário dele
            x.cliente_id && !(x.abertas && x.abertas.length) ? botao('＋ Lançar como recebimento deste cliente', async ev => {
              const obs = prompt(`Lançar ${valorTxt(x.valor)} como recebimento de ${x.cliente}?\n\nVira uma parcela paga (com recibo) no honorário mais recente dele (ou num honorário "Recebimentos avulsos").\n\nObservação (opcional, ex.: "entrada do contrato"):`, '');
              if (obs === null) return;
              ev.target.disabled = true;
              try { const res = await api('fin.pixAvulso', { id: x.id, cliente_id: x.cliente_id, obs }); avisar('Lançado como recebimento' + (res.recibo ? ' e recibo gerado.' : '.')); if (res.recibo) mostrarRecibo(res.recibo); rota(); }
              catch (e) { ev.target.disabled = false; avisar(e.message, true); }
            }, 'mini sec') : null,
            (() => { // 8.7.0: "não é honorário" com o motivo; o robô aprende o pagador
              const cat = h('select', { 'aria-label': 'O que é este PIX', class: 'mini' }, h('option', { value: '' }, 'Não é honorário: o que é?'),
                ['Reembolso de custas/despesa do cliente', 'Transferência entre contas do escritório', 'Pessoal', 'Aluguel/Edifício Future', 'Outro'].map(c => h('option', { value: c }, c)));
              cat.addEventListener('change', async () => { if (!cat.value) return; cat.disabled = true;
                try { await api('fin.pixIgnorar', { id: x.id, categoria: cat.value }); avisar('Marcado: ' + cat.value + '. PIX deste pagador vão direto para cá.'); rota(); } catch (e) { cat.disabled = false; avisar(e.message, true); } });
              return cat; })()));
      };
      caixa.replaceChildren(...[
        h('div', { class: 'pix-cab' }, h('div', {}, h('h2', {}, '⚡ PIX recebidos (Banco Inter)'),
          h('p', { class: 'peq' }, 'O robô lê os e-mails do Inter de hora em hora. Mesmo nome do cliente + parcela em aberto com o mesmo valor = baixa sozinho, com recibo. O resto fica aqui para conferir.',
            r.ultima ? ' Última leitura: ' + r.ultima.replace(/^(\S+)/, iso => quando(iso)) + '.' : '')),
          rh ? null : botao('Ler o Gmail agora', async ev => {
            ev.target.disabled = true; ev.target.textContent = 'Lendo…';
            try { const x = await api('fin.pixLer'); avisar(`${x.lidos} PIX novo(s): ${x.baixados} baixa(s) automática(s), ${x.conferir} para conferir.`); rota(); }
            catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = 'Ler o Gmail agora'; }
          }, 'sec mini')),
        conferir.length ? h('div', {}, h('h3', { class: 'pix-sub' }, `Para conferir (${conferir.length})`), h('ul', { class: 'pix-lista' }, conferir.map(linhaConferir)))
          : h('p', { class: 'pix-ok' }, '✓ Nenhum PIX para conferir.'),
        baixados.length ? h('details', { class: 'pix-feitos', open: baixados.some(x => Date.now() - Date.parse(x.atualizado_em || x.recebido_em) < 86400000) },
          h('summary', {}, `Baixas automáticas e feitas (${baixados.length})`),
          h('ul', { class: 'pix-lista' }, baixados.map(x => h('li', { class: 'pix-item ok' }, h('div', { class: 'pix-valor' }, valorTxt(x.valor)),
            h('div', { class: 'pix-txt' }, h('strong', {}, x.cliente || x.pagador), x.cliente && x.pagador && semAcentoG(x.pagador) !== semAcentoG(x.cliente) ? h('span', { class: 'peq' }, ' · pago por ' + x.pagador) : null,
              h('div', { class: 'peq' }, dt(x.recebido_em), (x.parcelas || []).length ? ' · ' + x.parcelas.map(q => `${q.numero ? q.numero + 'ª' : 'parcela'} (venc. ${dataBR(q.vencimento)})`).join(', ') : '', ' · ', x.motivo)),
            rh ? null : h('div', { class: 'pix-acoes' }, botaoReciboWhats(x), ...(x.recibos || []).map((u, i) => h('a', { class: 'btn mini sec', href: u, target: '_blank', rel: 'noopener noreferrer' }, x.recibos.length > 1 ? 'Recibo ' + (i + 1) : 'Abrir recibo'))))))) : null,
        rh || !sessao.usuario.pode.usuarios ? null : (() => {
          const inp = h('input', { type: 'number', min: 0, max: 30, step: 1, value: String(r.tolerancia), 'aria-label': 'Tolerância de juros (%)' });
          return h('details', { class: 'pix-cfg' }, h('summary', {}, `Ajustes do robô · aceita até ${r.tolerancia}% a mais em parcela vencida (multa/juros)`),
            h('div', { class: 'barra' }, h('label', {}, 'Parcela vencida paga com até ', inp, ' % a mais dá baixa sozinha (0 = desliga).'),
              botao('Salvar', async () => { try { await api('fin.pixConfig', { tolerancia: inp.value }); avisar('Salvo.'); rota(); } catch (e) { avisar(e.message, true); } }, 'sec mini')),
            h('p', { class: 'peq' }, 'O robô também dá baixa quando o PIX é a soma de parcelas em aberto (ex.: pagou duas de uma vez) e reconhece quem já pagou por um cliente antes (depois de uma baixa feita à mão).'));
        })()].filter(Boolean));
    };
    api('fin.pix', {}).then(desenhar, e => caixa.replaceChildren(h('p', { class: 'peq' }, /Ação desconhecida|desconhecid/.test(e.message) ? 'O robô do PIX precisa do Code.gs novo no Google.' : e.message)));
    return caixa;
  }

  /* 8.24 (pedido da usuária: "cobrança poluída, sem base de nada"): COBRANÇAS no modelo dos bancos digitais e do Asaas —
     3 números, uma lista com 4 abas e UM botão por linha (o resto no ⋯); clicar na linha abre a cobrança na lateral.
     Ferramentas (honorários, ação de cobrança, PIX, alvarás, recibos, conferir, sistema antigo, boleto/Pix, entradas e saídas)
     ficam no botão "Ferramentas"; cada uma abre com "← Cobranças". */
  const FERRAMENTAS_FIN = [['honorarios', 'Honorários (todos os contratos)'], ['fatura', 'Fatura do cliente (honorários + horas + despesas)'], ['comissoes', 'Comissões de indicação'], ['pix', 'PIX recebidos'], ['levantar', 'Alvarás e RPV a levantar'],
    ['recibos', 'Recibos'], ['conferir', 'Conferir cobranças'], ['antigos', 'Do sistema antigo'], ['asaas', 'Boleto e Pix automático', 'usuarios'], ['painel', 'Entradas e saídas do mês', 'usuarios']];
  async function telaFinanceiro(params) {
    carregando();
    const busca = params.get('busca') || '';
    const ver0 = params.get('ver') || '';
    const ver = { atraso: 'atrasadas', proximas: 'mes' }[ver0] || ver0 || '';
    const ehFerramenta = FERRAMENTAS_FIN.some(f => f[0] === ver);
    const [r, hons, px, lev] = await Promise.all([api('fin.resumo'), ver === 'honorarios' ? api('fin.honorarios', { busca }) : Promise.resolve([]), api('fin.pix', {}).catch(() => null), ver === 'levantar' ? api('fin.alevantar', {}).catch(() => []) : Promise.resolve([])]);
    const t = r.totais, rh = sessao.usuario.pode.ocultarValores, admin = sessao.usuario.pode.usuarios;
    ASAAS_LIGADO = !!r.asaas;
    const nPix = px ? px.conferir : 0;
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) q.set(k, v); else q.delete(k); }); location.hash = '#/financeiro' + (q.toString() ? '?' + q : ''); };
    const recarregar = () => telaFinanceiro(params);
    const form = h('form', { class: 'busca-grande', role: 'search' },
      h('span', { class: 'busca-ico', 'aria-hidden': 'true' }, '⌕'),
      h('input', { type: 'search', name: 'busca', value: busca, placeholder: 'Buscar honorário por cliente', 'aria-label': 'Buscar honorários' }),
      h('button', { type: 'submit', class: 'btn' }, 'Buscar'));
    form.addEventListener('submit', ev => { ev.preventDefault(); ir({ busca: form.busca.value.trim(), ver: 'honorarios' }); });
    const ferramenta = () => ver === 'fatura' ? blocoFatura(params) : ver === 'comissoes' ? blocoComissoes() : ver === 'conferir' ? blocoConferencia()
      : ver === 'asaas' ? blocoAsaas()
      : ver === 'pix' ? blocoPix()
      : ver === 'antigos' ? blocoLevantamento()
      : ver === 'recibos' ? (() => { const box = h('div', {}, h('p', { class: 'peq' }, 'Carregando os recibos…')); G().blocoRecibos(params).then(el => box.replaceChildren(el)).catch(e => box.replaceChildren(h('p', { class: 'erro' }, e.message))); return box; })()
      : ver === 'levantar' ? h('div', {}, h('p', { class: 'peq fin-dica' }, 'O robô acha alvará, RPV e precatório nas intimações e cria a tarefa para quem cuida do processo. Depois de levantar, abra o honorário e use "Lançar alvará ou depósito": a tarefa fecha sozinha.'),
        tabela(['Cliente', 'Processo', 'Tipo', 'Valor citado', 'Honorário previsto', 'Com quem', ''], lev, x => [
          h('td', { 'data-r': 'Cliente' }, h('strong', {}, x.cliente || '—')),
          h('td', { 'data-r': 'Processo' }, x.numero || '—'),
          h('td', { 'data-r': 'Tipo' }, h('span', { class: 'tag atencao' }, x.tipo)),
          h('td', { class: 'num', 'data-r': 'Valor citado' }, x.valor ? reais(x.valor) : h('span', { class: 'peq' }, 'conferir no processo')),
          h('td', { class: 'num', 'data-r': 'Honorário previsto' }, x.valor_previsto ? h('strong', {}, reais(x.valor_previsto)) : x.honorario_id ? h('span', { class: 'peq' }, x.percentual ? x.percentual + '% do valor' : '—') : h('span', { class: 'peq' }, 'sem honorário de êxito')),
          h('td', { 'data-r': 'Com quem' }, x.responsavel || '—'),
          h('td', {}, x.honorario_id ? h('a', { class: 'btn mini', href: '#/honorario/' + x.honorario_id, onclick: ev => ev.stopPropagation() }, 'Lançar') : h('a', { class: 'btn mini sec', href: '#/honorario/novo', onclick: ev => ev.stopPropagation() }, 'Criar honorário'))
        ], x => { location.hash = '#/tarefas?q=' + encodeURIComponent(x.cliente || x.numero || ''); }, 'Nenhum alvará ou RPV esperando levantamento.'))
      : ver === 'painel' ? (() => { const box = h('div', {}, h('p', { class: 'peq' }, 'Montando…')); if (window.GESTAO) window.GESTAO.blocoPainelFinanceiro().then(el => box.replaceChildren(el || h('p', { class: 'peq' }, 'Sem dados.'))).catch(e => box.replaceChildren(h('p', { class: 'erro' }, e.message))); return box; })()
      : h('div', {}, r.aConferir ? h('p', { class: 'nota' }, `${r.aConferir} honorário(s) importado(s) do GEA para conferir.`) : null, form,
        tabela(['Cliente', 'Tipo', 'Contratado', 'Recebido', 'Em atraso', 'Situação'], hons, x => [
          h('td', { 'data-r': 'Cliente' }, h('strong', {}, x.cliente), x.descricao ? h('div', { class: 'peq' }, x.descricao) : null),
          h('td', { 'data-r': 'Tipo' }, TIPOS_HON[x.tipo] || x.tipo, x.tipo === 'exito' && x.percentual ? ` · ${x.percentual}%` : '', x.tipo === 'mensal' && x.valor_mensal ? ` · ${reais(x.valor_mensal)}/mês` : ''),
          h('td', { class: 'num', 'data-r': 'Contratado' }, x.valor_total ? reais(x.valor_total) : reais(x.resumo.total)),
          h('td', { class: 'num', 'data-r': 'Recebido' }, reais(x.resumo.pago)),
          h('td', { class: 'num', 'data-r': 'Em atraso' }, x.resumo.atrasado ? h('span', { class: 'tag urgente' }, reais(x.resumo.atrasado)) : '—'),
          h('td', { 'data-r': 'Situação' }, h('span', { class: 'tag ' + (x.situacao === 'ativo' ? 'ok' : x.situacao === 'encerrado' ? '' : 'atencao') }, x.situacao))
        ], x => { location.hash = '#/honorario/' + x.id; }, 'Nenhum honorário cadastrado.'));

    // menu "Ferramentas"
    const menuF = h('details', { class: 'cb-ferr' }, h('summary', { class: 'btn sec' }, 'Ferramentas ▾'),
      h('div', { class: 'cb-ferr-menu', role: 'menu' },
        FERRAMENTAS_FIN.filter(f => !f[2] || sessao.usuario.pode[f[2]]).filter(f => !(rh && f[0] === 'painel')).map(f => h('a', { href: '#/financeiro?ver=' + f[0], role: 'menuitem' }, f[1], f[0] === 'pix' && nPix ? h('span', { class: 'cb-n' }, String(nPix)) : null)),
        h('hr'),
        rh ? null : h('a', { href: '#/financeiro/receber', role: 'menuitem' }, 'A receber por cliente'),
        h('a', { href: '#/financeiro/caixa', role: 'menuitem' }, 'Caixa e contas a pagar')));
    const cab = h('header', { class: 'cb-cab' },
      h('div', {}, h('h1', {}, ehFerramenta ? (FERRAMENTAS_FIN.find(f => f[0] === ver) || [])[1] : 'Cobranças'),
        ehFerramenta ? h('a', { class: 'cb-voltar', href: '#/financeiro' }, '← Cobranças') : h('p', {}, rh ? 'Você lança, dá baixa e cobra. Os totais ficam com a administração.' : 'Quem pagou, quem falta pagar e quem está atrasado.')),
      h('div', { class: 'cb-cab-acoes' }, menuF, h('a', { class: 'btn', href: '#/honorario/novo' }, '+ Novo honorário')));
    if (ehFerramenta) { mostrar(cab, h('section', { class: 'caixa cb-ferr-corpo' }, ferramenta())); return; }

    // as 4 listas
    const hoje = hojeISO(), fimMes = hoje.slice(0, 8) + String(new Date(+hoje.slice(0, 4), +hoje.slice(5, 7), 0).getDate()).padStart(2, '0');
    const emAcao = r.emAcao || { clientes: 0, parcelas: 0, valor: 0 };
    const listas = { atrasadas: r.atrasadas, acao: { length: emAcao.clientes }, mes: r.proximas.filter(p => p.vencimento <= fimMes), proximas: r.proximas.filter(p => p.vencimento > fimMes), pagas: r.recebidas || [] };
    const aba = ver && listas[ver] ? ver : (listas.atrasadas.length ? 'atrasadas' : 'mes');
    const nomeMes = new Date(hoje + 'T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long' });
    const m = r.mes || {};
    const numero = (rot, valor, cls, alvo) => h('a', { class: 'cb-num ' + (cls || ''), href: '#/financeiro?ver=' + alvo }, h('small', {}, rot), h('b', {}, valor));
    const numeros = h('section', { class: 'cb-nums' },
      numero('Recebido em ' + nomeMes, rh ? `${listas.pagas.length} parcela(s)` : reais(t.recebidoMes), 'ok', 'pagas'),
      numero('Falta receber em ' + nomeMes, rh ? `${listas.mes.length} parcela(s)` : reais(m.falta != null ? m.falta : listas.mes.reduce((a, p) => a + (+p.saldo || +p.valor || 0), 0)), '', 'mes'),
      numero('Em atraso', rh ? `${t.parcelasAtrasadas} parcela(s)` : reais(t.atrasado), t.atrasado || t.parcelasAtrasadas ? 'ruim' : '', 'atrasadas'));
    const avisoPix = nPix ? h('a', { class: 'cb-aviso', href: '#/financeiro?ver=pix' }, `${nPix} PIX ${nPix > 1 ? 'chegaram e precisam' : 'chegou e precisa'} de você · conferir →`) : null;
    const abas = h('div', { class: 'cb-abas', role: 'tablist' }, [['atrasadas', 'Atrasadas'], ['acao', '⚖ Ação de cobrança'], ['mes', 'Este mês'], ['proximas', 'Próximas'], ['pagas', 'Pagas no mês']].map(([id, rot]) =>
      h('button', { type: 'button', role: 'tab', class: 'cb-aba' + (aba === id ? ' on' : ''), 'aria-selected': String(aba === id), onclick: () => ir({ ver: id }) }, rot, listas[id].length ? h('span', { class: 'cb-n' }, String(listas[id].length)) : null)));
    const VAZIO = { atrasadas: 'Ninguém atrasado. 🎉', mes: 'Nada mais vence neste mês.', proximas: 'Nada vencendo nos próximos 30 dias.', pagas: 'Nada recebido neste mês ainda.' };
    // 8.37 (pedido da usuária: "mais futurista, com percentual e gráficos, como o Asaas, sem exagero"): painel do mês para quem vê valores
    const painelCob = rh ? numeros : (() => {
      const prev = +m.previsto || 0, rec = +t.recebidoMes || 0, falta = +(m.falta != null ? m.falta : 0), atr = +t.atrasado || 0;
      const pct = prev ? Math.min(100, Math.round(rec * 100 / prev)) : (rec ? 100 : 0);
      const barra = (v, cls) => { const b = h('span', { class: 'cbx-barra' }, h('i', { class: cls || '' })); b.firstChild.style.setProperty('width', Math.max(0, Math.min(100, v)) + '%'); return b; };
      const kpi = (rot, val, sub, cls, alvo, extra) => h('a', { class: 'cbx-kpi ' + (cls || ''), href: '#/financeiro?ver=' + alvo }, h('small', {}, rot), h('b', {}, val), sub ? h('span', {}, sub) : null, extra || null);
      const inad = h('span', {}, `${t.clientesAtrasados || 0} cliente(s)`);
      const kpis = h('div', { class: 'cbx-kpis' },
        kpi('Recebido em ' + nomeMes, reais(rec), `${pct}% do previsto (${reais(prev)})`, 'ok', 'pagas'),
        kpi('Falta receber em ' + nomeMes, reais(falta), `${Math.max(0, (m.qtd || 0) - (m.pagas || 0))} parcela(s) em aberto no mês`, '', 'mes'),
        kpi('Em atraso', reais(atr), emAcao.clientes ? `+ ${reais(+emAcao.valor || 0)} em ação de cobrança (${emAcao.clientes} cliente(s))` : null, atr ? 'ruim' : '', 'atrasadas', inad),
        kpi('Próximos 30 dias', reais(+t.aReceber30 || 0), `${r.proximas.length} parcela(s)`, '', 'proximas'));
      // 8.68 (aprovado pela usuária): um cartão claro só — 4 números e uma barra do mês; os gráficos de meses e de atraso ficam em Relatórios
      const tot = rec + falta + atr;
      const seg = h('div', { class: 'cbx-seg', role: 'img', 'aria-label': `Recebido ${reais(rec)}, a receber ${reais(falta)}, em atraso ${reais(atr)}` },
        h('i', { class: 'ok' }), h('i', { class: 'falta' }), h('i', { class: 'atr' }));
      [rec, falta, atr].forEach((v, k) => seg.children[k].style.setProperty('width', (tot ? v * 100 / tot : 0) + '%'));
      api('fin.painel', {}).then(fp => { if (fp && fp.kpis) inad.textContent = `${t.clientesAtrasados || 0} cliente(s) · inadimplência ${fp.kpis.inadimplencia || 0}%`; }).catch(() => null);
      return h('section', { class: 'cbx cbx-claro' }, kpis, seg,
        h('div', { class: 'cbx-leg' }, h('span', { class: 'ok' }, 'recebido'), h('span', { class: 'falta' }, 'a receber'), h('span', { class: 'atr' }, 'em atraso'),
          h('a', { href: '#/relatorios', class: 'cbx-rel' }, 'Gráficos de meses e de atraso em Relatórios →')));
    })();
    mostrar(cab, painelCob, avisoPix, h('section', { class: 'cb-corpo' }, abas, aba === 'acao' ? blocoAcaoCobranca(recarregar) : linhasCobranca(listas[aba], recarregar, VAZIO[aba])));
  }

  /** 8.24: uma linha por parcela — nome, parcela, vencimento, situação, valor, UM botão e o ⋯. */
  function linhasCobranca(lista, depois, vazio) {
    if (!lista.length) return h('div', { class: 'cb-vazio' }, vazio);
    const rh = sessao.usuario.pode.ocultarValores;
    return h('ul', { class: 'cb-linhas' }, lista.map(p => {
      const paga = p.situacao === 'paga', wa = linkWhats(p);
      const principal = paga
        ? (p.recibo_url ? h('a', { class: 'btn mini sec', href: p.recibo_url, target: '_blank', rel: 'noopener noreferrer' }, 'Recibo') : null)
        : wa ? h('a', { class: 'btn mini wa', href: wa, target: '_blank', rel: 'noopener noreferrer', title: 'Abre o WhatsApp com a mensagem pronta' + (p.asaas_link ? ' (com o link do boleto/Pix)' : ''),
            onclick: () => { if (p.situacao === 'atrasada') api('fin.parcela.cobranca', { id: p.id, etapa: 'mensagem' }).catch(() => {}); } }, p.situacao === 'atrasada' ? 'Cobrar' : 'Lembrar')
          : h('span', { class: 'peq cb-semtel', title: 'Sem telefone no cadastro' }, 'sem telefone');
      const mais = h('details', { class: 'cb-mais' }, h('summary', { 'aria-label': 'Mais ações desta parcela', title: 'Pago, boleto/Pix, ação de cobrança…' }, '⋯'),
        h('div', { class: 'cb-mais-menu' }, acoesParcela(p, depois, true), h('a', { class: 'btn mini sec', href: '#/honorario/' + p.honorario_id }, 'Abrir o honorário')));
      const li = h('li', { class: 'cb-linha' + (p.situacao === 'atrasada' ? ' atrasada' : paga ? ' paga' : ''), tabindex: 0 },
        h('div', { class: 'cb-quem' }, h('b', {}, p.cliente || '—'),
          h('span', { class: 'peq' }, [p.numero ? p.numero + 'ª parcela' : 'parcela', p.honorario, p.qtdAtrasadas > 1 ? p.qtdAtrasadas + ' em atraso' : ''].filter(Boolean).join(' · '))),
        h('span', { class: 'cb-data num' }, dataBR(paga ? p.pago_em : p.vencimento).slice(0, 5)),
        h('span', { class: 'cb-sit' }, chipVenc(p)),
        h('b', { class: 'cb-val num' }, rh && p.valor === null ? '•••' : reais(paga ? (p.valor_pago || p.valor) : (p.saldo || p.valor))),
        h('span', { class: 'cb-bts' }, principal, mais));
      const abrir = ev => { if (ev.target.closest('a,button,details,input,select,form')) return; gavetaCobranca(p, depois); };
      li.addEventListener('click', abrir); li.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target === li) gavetaCobranca(p, depois); });
      return li;
    }));
  }

  /** 8.24: a cobrança aberta na LATERAL (sem trocar de tela): situação, contato, todas as parcelas do honorário. */
  async function gavetaCobranca(p, depois) {
    let g = document.getElementById('cb-gaveta');
    if (!g) { g = h('aside', { id: 'cb-gaveta', class: 'cb-gaveta', role: 'dialog', 'aria-label': 'Cobrança' }); document.body.append(g, h('div', { id: 'cb-gaveta-fundo', class: 'cb-gaveta-fundo', onclick: () => fecharGaveta() })); }
    const fundo = document.getElementById('cb-gaveta-fundo');
    const fechar = h('button', { type: 'button', class: 'fechar', 'aria-label': 'Fechar', onclick: () => fecharGaveta() }, '×');
    const rh = sessao.usuario.pode.ocultarValores;
    g.replaceChildren(fechar, h('span', { class: 'carteira-kicker' }, 'Cobrança'), h('h2', {}, p.cliente || '—'), h('p', { class: 'peq' }, p.honorario || ''),
      h('div', { class: 'cb-g-linha' }, chipVenc(p), etiquetaCobranca(p)),
      h('dl', { class: 'cb-g-dados' },
        h('dt', {}, 'Parcela'), h('dd', {}, p.numero ? p.numero + 'ª' : '—'),
        h('dt', {}, 'Vencimento'), h('dd', {}, dataBR(p.vencimento)),
        h('dt', {}, 'Valor'), h('dd', {}, rh && p.valor === null ? '•••' : reais(p.saldo || p.valor)),
        h('dt', {}, 'Telefone'), h('dd', {}, p.telefone || 'sem telefone'),
        p.asaas_link ? [h('dt', {}, 'Boleto/Pix'), h('dd', {}, h('a', { href: p.asaas_link, target: '_blank', rel: 'noopener noreferrer' }, 'abrir a página de pagamento'))] : null),
      h('div', { class: 'cb-g-acoes' }, acoesParcela(p, async () => { await depois(); fecharGaveta(); })),
      h('h3', {}, 'Todas as parcelas deste honorário'), h('div', { class: 'cb-g-parc' }, h('p', { class: 'peq' }, 'Carregando…')),
      h('a', { class: 'btn sec', href: '#/honorario/' + p.honorario_id, onclick: () => fecharGaveta() }, 'Abrir o honorário completo'));
    g.classList.add('aberta'); fundo.hidden = false; document.body.classList.add('gaveta-aberta');
    fechar.focus();
    try {
      const d = await api('fin.honorario', { id: p.honorario_id });
      const caixa = g.querySelector('.cb-g-parc'); if (!caixa) return;
      caixa.replaceChildren(h('ul', { class: 'cb-g-lista' }, (d.parcelas || []).map(q => h('li', { class: q.pago_em ? 'paga' : q.vencimento < hojeISO() ? 'atrasada' : '' },
        h('span', {}, (q.numero ? q.numero + 'ª' : '—') + ' · ' + dataBR(q.vencimento)),
        h('span', { class: 'num' }, rh && q.valor === null ? '•••' : reais(q.valor)),
        h('span', { class: 'peq' }, q.pago_em ? 'paga ' + dataBR(q.pago_em).slice(0, 5) : q.vencimento < hojeISO() ? 'atrasada' : 'a vencer')))));
    } catch (e) { const caixa = g.querySelector('.cb-g-parc'); if (caixa) caixa.replaceChildren(h('p', { class: 'erro' }, e.message)); }
  }
  function fecharGaveta() {
    const g = document.getElementById('cb-gaveta'), f = document.getElementById('cb-gaveta-fundo');
    if (g) g.classList.remove('aberta'); if (f) f.hidden = true; document.body.classList.remove('gaveta-aberta');
  }
  window.addEventListener('hashchange', () => fecharGaveta());
  // menus ⋯ e Ferramentas: um clique fora fecha
  document.addEventListener('click', ev => { document.querySelectorAll('details.cb-mais[open],details.cb-ferr[open],details.px-filtros[open]').forEach(d => { if (!d.contains(ev.target)) d.open = false; }); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape') fecharGaveta(); });

  /** 8.22: cobrança automática com boleto e Pix (Asaas). A chave vai só para as Propriedades do servidor. */
  function blocoAsaas() {
    const caixa = h('div', {}, h('p', { class: 'peq' }, 'Carregando…'));
    const desenhar = r => {
      const f = h('form', { class: 'caixa', novalidate: true },
        h('div', { class: 'campos' },
          campo('chave', r.ligado ? 'Chave da API (já cadastrada — deixe vazio para manter)' : 'Chave da API da plataforma de cobrança', '', { tipo: 'password', dica: 'começa com $aact_ · Integrações › Chave de API' }),
          campo('ambiente', 'Conta', r.ambiente, { opcoes: [['producao', 'Produção (cobranças de verdade)'], ['sandbox', 'Teste (sandbox)']] }),
          campo('auto', 'Gerar sozinho', r.auto ? 'sim' : 'nao', { opcoes: [['nao', 'Não — só quando eu apertar "Gerar boleto/Pix"'], ['sim', 'Sim — o robô gera antes do vencimento']] }),
          campo('dias', 'Quantos dias antes do vencimento', String(r.dias), { modo: 'numeric' }),
          campo('multa', 'Multa por atraso (%)', String(r.multa), { modo: 'decimal' }),
          campo('juros', 'Juros ao mês (%)', String(r.juros), { modo: 'decimal' })),
        h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar'),
          botao('Testar a conexão', async () => desenhar(await api('fin.asaas.config', { testar: true })), 'sec'),
          r.ligado ? botao('Conferir pagamentos agora', async () => { const x = await api('fin.asaas.config', { sincronizar: true }); avisar(`${x.sincronizados || 0} ação(ões) feitas (baixas e cobranças geradas).`); desenhar(x); }, 'sec') : null),
        h('p', { class: 'erro' }));
      aoEnviar(f, async fd => {
        const d = Object.fromEntries(fd.entries()); if (!d.chave) delete d.chave;
        desenhar(await api('fin.asaas.config', Object.assign(d, { testar: true }))); avisar('Configuração salva.');
      });
      caixa.replaceChildren(
        h('div', { class: 'nota' + (r.ligado ? ' ok' : '') }, h('strong', {}, r.ligado ? `Ligado (${r.ambiente === 'sandbox' ? 'conta de teste' : 'produção'})` : 'Desligado'),
          r.teste ? ' · ' + r.teste : '', r.ultima ? h('div', { class: 'peq' }, 'Última conferência: ' + new Date(r.ultima.split(' · ')[0]).toLocaleString('pt-BR') + ' · ' + (r.ultima.split(' · ')[1] || '')) : null),
        h('p', { class: 'peq fin-dica' }, 'Como funciona: cada parcela ganha uma página de pagamento (boleto, Pix ou cartão — o cliente escolhe). O link vai junto na mensagem de cobrança do WhatsApp e aparece no Acompanhe do cliente. Quando o cliente paga, o robô dá baixa sozinho na parcela (de hora em hora) e o recibo sai. Com "Gerar sozinho", o robô cria as cobranças das parcelas que vencem nos próximos dias (clientes com CPF; atrasadas só pelo botão). Lembretes por e-mail/SMS são configurados na própria plataforma de cobrança (Configurações › Notificações de lá).'),
        h('details', { class: 'reneg' }, h('summary', {}, 'Passo a passo para ligar'),
          h('ol', {}, h('li', {}, 'Crie a conta da plataforma de cobrança (asaas.com) com o CNPJ do escritório e conclua a validação.'),
            h('li', {}, 'Lá dentro: Integrações › Chave de API › Gerar chave. Copie (começa com $aact_).'),
            h('li', {}, 'Cole aqui em "Chave da API", escolha "Produção" e Salvar. Deve aparecer "Conectado".'),
            h('li', {}, 'Teste numa parcela: "Gerar boleto/Pix" → abra o link. Depois ligue "Gerar sozinho", se quiser.'),
            h('li', {}, 'As taxas (por boleto/Pix pago) são cobradas pela própria plataforma de cobrança, conforme o plano da conta.'))),
        f);
    };
    api('fin.asaas.config', {}).then(desenhar).catch(e => caixa.replaceChildren(h('p', { class: 'erro' }, e.message)));
    return caixa;
  }
  /** 8.21: conferência das cobranças — o que pode estar errado ou faltando (só aponta; o conserto é no honorário). */
  function blocoConferencia() {
    const caixa = h('div', {}, h('p', { class: 'peq' }, 'Conferindo todos os honorários e parcelas…'));
    apiFresco('fin.conferencia', {}).then(r => {
      const NIV = { erro: ['Corrigir', 'urgente'], aviso: ['Conferir', 'conferir'], info: ['Ver', ''] };
      let filtro = '';
      const tipos = [...new Set(r.itens.map(x => x.titulo))];
      const desenhar = () => caixa.replaceChildren(
        h('p', { class: 'peq fin-dica' }, `Conferi ${r.honorarios} honorário(s) e ${r.parcelas} parcela(s). ${r.total ? r.total + ' ponto(s) para olhar' : 'Nada fora do lugar. 👏'}. Nada é mudado sozinho: abra cada item e corrija (Retirar honorário, editar a parcela, lançar o que falta).`),
        h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip-filtro' + (!filtro ? ' ativo' : ''), onclick: () => { filtro = ''; desenhar(); } }, 'Todos ' + r.total),
          tipos.map(t => h('button', { type: 'button', class: 'chip-filtro' + (filtro === t ? ' ativo' : ''), onclick: () => { filtro = t; desenhar(); } }, t + ' · ' + r.itens.filter(x => x.titulo === t).length))),
        h('ul', { class: 'acoes-lista' }, r.itens.filter(x => !filtro || x.titulo === filtro).map(x => h('li', { class: 'acao-' + (x.nivel === 'erro' ? 'risco' : x.nivel === 'aviso' ? 'conferir' : 'aviso'), tabindex: 0, onclick: () => { location.hash = x.link; } },
          h('span', { class: 'acao-nivel' }, NIV[x.nivel][0]), h('strong', {}, x.cliente || '(sem cliente)'), ' — ', x.titulo, x.sub ? h('div', { class: 'peq' }, x.sub) : null))));
      desenhar();
    }).catch(e => caixa.replaceChildren(h('p', { class: 'erro' }, e.message)));
    return caixa;
  }
  /** 8.37 (pedido da usuária): aba "Ação de cobrança" em Cobranças. Em cima, a TABELA de quem foi mandado para a ação (saiu de
   *  "Atrasadas"); embaixo, quem pode ir (mais de 60 dias de atraso), com a etapa sugerida e a prescrição. */
  function blocoAcaoCobranca(depoisFora) {
    const caixa = h('div', {}, h('p', { class: 'peq' }, 'Montando a lista…'));
    const rh = sessao.usuario.pode.ocultarValores;
    const ETAPA = { whatsapp: ['1 · Cobrar no WhatsApp', 'atencao'], aguardando: ['Avisado — aguardando resposta', ''], notificacao: ['2 · Notificação extrajudicial', 'conferir'], acao: ['3 · Entrar com a ação', 'urgente'] };
    const desenhar = async (todos) => {
      const r = await apiFresco('fin.acaoCobranca', { todos: !!todos });
      const marcar = (g, acao, msg) => api('fin.acaoCobranca.marcar', { cliente_id: g.cliente_id, acao }).then(() => { avisar(msg); if (depoisFora && (acao === 'acao' || acao === 'limpar')) depoisFora(); else desenhar(todos); }).catch(e => avisar(e.message, true));
      const msgCob = g => { const nome = nomeProprioJS(String(g.cliente).split(' ')[0]);
        return `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Consta em aberto ${g.parcelas.length === 1 ? 'uma parcela' : g.parcelas.length + ' parcelas'} dos honorários${rh ? '' : ', no total de ' + reais(g.total)}, a mais antiga vencida em ${dataBR(g.mais_antiga)}. Precisamos regularizar: podemos combinar o pagamento ou um parcelamento. Se já pagou, por favor nos envie o comprovante. Obrigado!`; };
      const zap = g => { const tel = telefoneWhats(g.telefone || '');
        return tel ? botaoAvisar('https://wa.me/' + (tel.length <= 11 ? '55' + tel : tel) + '?text=' + encodeURIComponent(msgCob(g)), 'WhatsApp', g.ultimo_aviso === hojeISO() ? { em: new Date().toISOString() } : null,
          () => api('fin.acaoCobranca.marcar', { cliente_id: g.cliente_id, acao: 'avisado' }).catch(() => {})) : h('span', { class: 'peq' }, 'sem telefone'); };
      const falta = g => !g.cpf || !g.endereco ? h('span', { class: 'tag conferir' }, 'falta ' + [!g.cpf ? 'CPF' : '', !g.endereco ? 'endereço' : ''].filter(Boolean).join(' e ')) : h('span', { class: 'tag ok' }, 'dados ok');
      const marcados = r.lista.filter(g => g.marcado_acao), sugestoes = r.lista.filter(g => !g.marcado_acao);
      // 8.37.1 (pedido da usuária: "é muito importante saber se foi feita ou não"): as 3 etapas da cobrança, cada uma ✓ com data e quem fez
      const etapasCob = g => {
        const passo = (n, rot, feito, acaoFaz, acaoDesfaz) => feito
          ? h('button', { type: 'button', class: 'cob-et ok', title: rot + ' · ' + quandoAvisado(feito.em, feito.por).replace(' · clique para mandar de novo', '') + ' · clique para desfazer',
              onclick: ev => { ev.stopPropagation(); if (acaoDesfaz && confirm('Desfazer "' + rot + '"?')) marcar(g, acaoDesfaz, 'Desfeito.'); } }, '✓ ' + n + ' ' + rot, h('small', {}, dataBR(String(feito.em).slice(0, 10))))
          : h('button', { type: 'button', class: 'cob-et', title: 'Ainda não feito · clique para marcar como feito',
              onclick: ev => { ev.stopPropagation(); if (acaoFaz) marcar(g, acaoFaz, 'Marcado: ' + rot + '.'); } }, n + ' ' + rot, h('small', {}, 'não feito'));
        return h('div', { class: 'cob-etapas' },
          passo('1', 'WhatsApp', g.ultimo_aviso ? { em: g.ultimo_aviso, por: '' } : null, 'avisado', null),
          passo('2', 'Notificação', g.notificacao, 'notificacao', 'desfazer_notificacao'),
          passo('3', 'Ação ajuizada', g.ajuizada, 'ajuizada', 'desfazer_ajuizada'));
      };
      const tabelaAcao = marcados.length ? tabela(['Cliente', 'Etapa da cobrança', 'Parcelas', rh ? null : 'Total', 'Mais antiga', 'Prescreve em', 'Para a ação', ''].filter(Boolean), marcados, g => [
        h('td', { 'data-r': 'Cliente' }, h('a', { href: '#/cliente/' + g.cliente_id, onclick: ev => ev.stopPropagation() }, h('strong', {}, g.cliente || 'cliente sem nome')),
          h('div', { class: 'peq' }, g.honorarios.map(x => x.descricao).filter(Boolean).join(' · ') + (g.promissoria ? ' · tem nota promissória' : ''))),
        h('td', { 'data-r': 'Etapa da cobrança', onclick: ev => ev.stopPropagation() }, etapasCob(g),
          h('div', { class: 'peq' }, g.ultimo_aviso ? 'último aviso ' + dataBR(g.ultimo_aviso) : 'nunca avisado')),
        h('td', { 'data-r': 'Parcelas' }, String(g.parcelas.length)),
        rh ? null : h('td', { class: 'num', 'data-r': 'Total' }, h('strong', {}, reais(g.total))),
        h('td', { 'data-r': 'Mais antiga' }, dataBR(g.mais_antiga), h('div', { class: 'peq' }, g.dias + ' dias')),
        h('td', { 'data-r': 'Prescreve em' }, h('b', { class: g.dias_prescricao < 180 ? 'txt-vermelho' : '' }, dataBR(g.prescreve_em)), g.dias_prescricao < 180 ? h('div', { class: 'peq txt-vermelho' }, 'faltam ' + g.dias_prescricao + ' dias') : null),
        h('td', { 'data-r': 'Para a ação' }, falta(g)),
        h('td', { class: 'mini-acoes', onclick: ev => ev.stopPropagation() }, zap(g),
          h('a', { class: 'btn mini sec', href: '#/modelos?cliente=' + g.cliente_id + '&docs=cobranca', onclick: ev => ev.stopPropagation() }, '📄 Notificação'),
          h('a', { class: 'btn mini sec', href: '#/modelos?cliente=' + g.cliente_id + '&docs=execucao', onclick: ev => ev.stopPropagation(), title: 'Petição inicial de execução do contrato de honorários' }, '⚖ Execução'),
          g.honorarios[0] ? h('a', { class: 'btn mini sec', href: '#/honorario/' + g.honorarios[0].id, onclick: ev => ev.stopPropagation() }, 'Honorário') : null,
          h('button', { type: 'button', class: 'btn mini sec', onclick: ev => { ev.stopPropagation(); if (confirm('Tirar ' + g.cliente + ' da ação de cobrança? As parcelas voltam para "Atrasadas".')) marcar(g, 'limpar', 'Voltou para "Atrasadas".'); } }, '↩ Voltar para atrasadas'))
      ], g => { location.hash = '#/cliente/' + g.cliente_id; }) : h('div', { class: 'cb-vazio' }, 'Ninguém em ação de cobrança. Para mandar alguém: em "Atrasadas", clique em ⋯ › "⚖ Ação de cobrança", ou use o botão na lista abaixo.');
      const cartao = g => { const [rot, cls] = ETAPA[g.etapa] || ['', ''];
        return h('article', { class: 'cob-cartao' },
          h('div', { class: 'cob-cab' },
            h('div', {}, h('a', { href: '#/cliente/' + g.cliente_id }, h('strong', {}, g.cliente || 'cliente sem nome')),
              h('div', { class: 'peq' }, `${g.parcelas.length} parcela(s) atrasada(s) · a mais antiga em ${dataBR(g.mais_antiga)} (${g.dias} dias)` + (g.ultimo_aviso ? ` · último aviso ${dataBR(g.ultimo_aviso)}` : ' · nunca avisado'))),
            h('div', { class: 'cob-dir' }, rh ? null : h('b', { class: 'cob-total' }, reais(g.total)), h('span', { class: 'tag ' + cls }, rot))),
          h('div', { class: 'g-acoes' }, zap(g),
            h('a', { class: 'btn mini sec', href: '#/modelos?cliente=' + g.cliente_id + '&docs=cobranca' }, '📄 Notificação de cobrança'),
            h('a', { class: 'btn mini sec', href: '#/modelos?cliente=' + g.cliente_id + '&docs=execucao', title: 'Petição inicial de execução do contrato de honorários, com as parcelas e o demonstrativo do débito' }, '⚖ Petição de execução'),
            botao('⚖ Mandar para a ação de cobrança', () => marcar(g, 'acao', 'Foi para a ação de cobrança.'), 'mini'),
            g.ignorado ? botao('Voltar para a lista', () => marcar(g, 'voltar', 'Voltou para a lista.'), 'mini sec') : botao('Não cobrar', () => { if (confirm('Tirar ' + g.cliente + ' desta lista de sugestões? (as parcelas continuam em atraso; para tirar o honorário use "Retirar honorário")')) marcar(g, 'ignorar', 'Tirado da lista.'); }, 'mini sec'))); };
      caixa.replaceChildren(
        h('h3', { class: 'cob-tit' }, `Em ação de cobrança · ${marcados.length} cliente(s)` + (rh || !marcados.length ? '' : ' · ' + reais(marcados.reduce((a, g) => a + g.total, 0)))),
        h('p', { class: 'peq fin-dica' }, 'Estes clientes saíram de "Atrasadas". Caminho: notificação extrajudicial → ação de cobrança/execução (contrato de honorários assinado é título executivo, art. 24 do EAOAB). Prescreve em 5 anos do vencimento (art. 25 do EAOAB).'),
        tabelaAcao,
        h('details', { class: 'cob-sugestoes', open: !marcados.length },
          h('summary', {}, `Podem ir para a ação: atraso de mais de 60 dias · ${sugestoes.length} cliente(s)`),
          h('div', { class: 'chips' }, r.ignorados ? h('button', { type: 'button', class: 'chip-filtro', onclick: () => desenhar(!todos) }, todos ? 'esconder os tirados' : `ver os ${r.ignorados} tirado(s) da lista`) : null),
          sugestoes.length ? h('div', { class: 'cob-lista' }, sugestoes.map(cartao)) : h('p', { class: 'vazio' }, 'Ninguém com mais de 60 dias de atraso fora da ação. 👏')));
    };
    desenhar(false).catch(e => caixa.replaceChildren(h('p', { class: 'erro' }, e.message)));
    return caixa;
  }

  /** 8.11: honorários que estão nos contratos/promissórias/GEA (planilha do levantamento) e ainda não estão no painel. Nada é lançado sozinho. */
  function blocoLevantamento() {
    const caixa = h('div', {}, h('p', { class: 'peq' }, 'Lendo a planilha do levantamento (contratos, promissórias, GEA)…'));
    let mostrarTodos = false;
    const desenhar = r => {
      const pend = r.lista.filter(x => !x.ignorado), ign = r.lista.filter(x => x.ignorado);
      const exitoAtivos = pend.filter(x => x.ativo && x.fontes.some(f => f.percentual > 0));
      const resumoF = f => f.aba === 'Contrato' ? `Contrato: ${f.percentual ? f.percentual + '% de êxito' : ''}${f.valor ? ' ' + reais(f.valor) : ''}${f.parcelas ? ' em ' + f.parcelas + 'x' : ''}${!f.percentual && !f.valor ? (f.modalidade || 'condição a conferir') : ''}${/não verificada/i.test(f.assinatura || '') ? ' (assinatura não conferida)' : ''}`
        : f.aba === 'Mensalista' ? `Mensalista: ${reais(f.mensal)}/mês${f.parcelas ? ' · ' + f.parcelas + ' meses' : ''}`
        : f.aba === 'Cobrança' ? `Cobrança do sistema antigo (nada em aberto no painel): ${f.valor ? reais(f.valor) + ' · ' : ''}${f.situacao}`
        : f.aba === 'Agenda GEA' ? `Agenda do GEA (nada em aberto no painel): faltariam ${f.parcelas} × ${reais(f.valor)} — ${f.obs}`
        : `Promissórias: ${f.parcelas || '?'} × ${f.valor ? reais(f.valor) : '?'}${f.primeiro ? ' desde ' + dataBR(f.primeiro) : ''}`;
      const linkNovo = (x, f) => {
        const q = new URLSearchParams({ cliente: x.cliente_id });
        if (f.aba === 'Mensalista') { q.set('tipo', 'mensal'); q.set('mensal', String(f.mensal)); if (f.inicio) q.set('inicio', f.inicio); }
        else if (f.percentual && !f.valor) { q.set('tipo', 'exito'); q.set('pct', String(f.percentual)); }
        else { q.set('tipo', 'parcelado'); const n = f.parcelas || 1; if ((f.aba === 'Promissórias' || f.aba === 'Agenda GEA') && f.valor) q.set('valor', String(Math.round(f.valor * n * 100) / 100)); else if (f.valor) q.set('valor', String(f.valor)); q.set('parcelas', String(n)); if (f.primeiro) q.set('venc', f.primeiro); }
        q.set('obs', 'Do levantamento (' + f.aba + ')' + (f.link ? ': ' + f.link : ''));
        return '#/honorario/novo?' + q;
      };
      const linha = x => h('li', { class: 'lev-item' + (x.ativo ? ' ativo' : '') },
        h('div', { class: 'lev-txt' }, h('a', { href: '#/cliente/' + x.cliente_id }, h('strong', {}, x.nome)), x.ativo ? h('span', { class: 'tag ok' }, 'processo ativo') : h('span', { class: 'tag' }, 'sem processo ativo'),
          h('ul', { class: 'lev-fontes' }, x.fontes.map(f => h('li', {}, resumoF(f), ' ', f.link ? h('a', { href: f.link, target: '_blank', rel: 'noopener noreferrer' }, 'ver') : null, ' ',
            h('a', { class: 'btn mini', href: linkNovo(x, f) }, 'Lançar'))))),
        h('div', { class: 'lev-bts' }, x.ignorado ? botao('Voltar para a lista', async ev => { ev.target.disabled = true; await api('fin.levantamento', { acao: 'voltar', cliente_id: x.cliente_id }); carregar(); }, 'mini sec')
          : botao('Não lançar', async ev => { ev.target.disabled = true; await api('fin.levantamento', { acao: 'ignorar', cliente_id: x.cliente_id }); ev.target.closest('li').remove(); }, 'mini sec')));
      const visiveis = mostrarTodos ? pend : pend.slice(0, 60);
      caixa.replaceChildren(
        h('p', { class: 'peq fin-dica' }, `${pend.length} cliente(s) têm honorário ou dívida nos contratos, promissórias, planilhas de cobrança ou agenda do GEA e isso não está no painel. Os dados vieram da leitura dos PDFs: confira antes de lançar. "Lançar" abre o honorário já preenchido.`),
        exitoAtivos.length ? h('div', { class: 'nota' }, `${exitoAtivos.length} são de êxito (percentual) com processo ativo. `,
          botao(`Lançar os ${exitoAtivos.length} de êxito (ficam "Importado — conferir")`, async ev => {
            if (!confirm(`Lançar ${exitoAtivos.length} honorários de êxito, cada um com o percentual do contrato, como "Importado — conferir"? Não cria parcelas.`)) return;
            ev.target.disabled = true;
            const itens = exitoAtivos.map(x => { const f = x.fontes.find(f => f.percentual > 0); return { cliente_id: x.cliente_id, processo_id: x.processo_id, percentual: f.percentual, fonte: f.link || '' }; });
            const r2 = await api('fin.levantamento', { acao: 'lancar_exito', itens }); avisar(`${r2.feitos} honorário(s) de êxito lançado(s).`); carregar();
          }, 'mini')) : null,
        h('ul', { class: 'lev-lista' }, visiveis.map(linha)),
        pend.length > visiveis.length ? botao(`Mostrar todos (${pend.length})`, () => { mostrarTodos = true; desenhar(r); }, 'sec') : null,
        ign.length ? h('details', {}, h('summary', {}, `Marcados "não lançar" (${ign.length})`), h('ul', { class: 'lev-lista' }, ign.map(linha))) : null);
    };
    const carregar = () => api('fin.levantamento', {}).then(desenhar).catch(e => caixa.replaceChildren(h('p', { class: 'erro' }, e.message)));
    carregar();
    return caixa;
  }

  /** A receber: quem deve ao escritório, por cliente e honorário (para conferir, cobrar e imprimir). */
  async function telaAReceber(params) {
    carregando();
    const r = await api('fin.areceber', {});
    const ver = params.get('ver') || 'todos';
    const busca = (params.get('busca') || '').trim();
    const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) q.set(k, v); else q.delete(k); }); location.hash = '#/financeiro/receber' + (q.toString() ? '?' + q : ''); };
    let lista = r.lista;
    if (ver === 'atraso') lista = lista.filter(g => g.atrasado > 0);
    if (ver === 'dia') lista = lista.filter(g => !g.atrasado);
    if (busca) lista = lista.filter(g => norm(g.cliente + ' ' + g.descricao).includes(norm(busca)));
    const t = r.totais;
    const somaSaldo = lista.reduce((a, g) => a + g.saldo, 0), somaAtraso = lista.reduce((a, g) => a + g.atrasado, 0);
    const form = h('form', { class: 'barra nao-imprimir', role: 'search' },
      h('input', { type: 'search', name: 'busca', value: busca, placeholder: 'Buscar cliente', 'aria-label': 'Buscar cliente' }),
      h('button', { type: 'submit', class: 'btn sec' }, 'Buscar'));
    form.addEventListener('submit', ev => { ev.preventDefault(); ir({ busca: form.busca.value.trim() }); });
    const wa = g => linkWhats({ telefone: g.telefone, cliente: g.cliente, honorario: g.descricao, qtdAtrasadas: g.atrasadas,
      numero: g.atrasado ? '' : (g.proxima ? g.proxima.numero : ''), saldo: g.atrasado || (g.proxima ? g.proxima.valor : g.saldo),
      vencimento: g.atrasado ? g.desde : (g.proxima ? g.proxima.vencimento : hojeISO()) });
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'A receber'),
        h('p', {}, `${t.clientes} cliente(s) com valores a receber · ${t.devendo} com parcela atrasada · posição em ${dataBR(r.hoje)}`)),
        h('div', { class: 'barra nao-imprimir' }, h('a', { class: 'btn sec', href: '#/financeiro' }, '← Financeiro'), botao('Imprimir lista', () => window.print()))),
      h('div', { class: 'numeros' },
        h('div', { class: 'numero' }, h('b', {}, reais(t.saldo)), h('span', {}, 'falta receber (todas as parcelas em aberto)')),
        h('div', { class: 'numero' + (t.atrasado ? ' destaque' : '') }, h('b', {}, reais(t.atrasado)), h('span', {}, 'já vencido e não pago')),
        h('div', { class: 'numero' }, h('b', {}, reais(t.recebido)), h('span', {}, 'já recebido desses contratos')),
        h('div', { class: 'numero' }, h('b', {}, reais(t.total)), h('span', {}, 'valor total contratado'))),
      h('div', { class: 'barra-filtros nao-imprimir' },
        h('div', { class: 'chips' }, [['todos', 'Todos'], ['atraso', 'Com parcela atrasada'], ['dia', 'Em dia']].map(([v, rot]) =>
          h('button', { type: 'button', class: 'chip-filtro' + (ver === v ? ' ativo' : ''), onclick: () => ir({ ver: v === 'todos' ? '' : v }) }, rot))),
        form),
      compacta(tabela(['Cliente', 'Honorário', 'Parcelas', 'Valor total', 'Recebido', 'Falta receber', 'Atrasado', 'Próxima parcela', ''], lista, g => [
        h('td', { 'data-r': 'Cliente' }, h('strong', {}, g.cliente || '(sem cliente)'), g.telefone ? h('div', { class: 'peq' }, g.telefone) : null),
        h('td', { 'data-r': 'Honorário' }, g.descricao || '—', g.tipo === 'mensal' ? h('div', { class: 'peq' }, 'mensalidade') : null),
        h('td', { class: 'num', 'data-r': 'Parcelas' }, `${g.pagas} de ${g.parcelas} pagas`, h('div', { class: 'peq' }, `faltam ${g.parcelas - g.pagas}` + (g.ultima ? ` · última ${dataBR(g.ultima)}` : ''))),
        h('td', { class: 'num', 'data-r': 'Valor total' }, reais(g.total)),
        h('td', { class: 'num', 'data-r': 'Recebido' }, reais(g.recebido)),
        h('td', { class: 'num', 'data-r': 'Falta receber' }, h('strong', {}, reais(g.saldo))),
        h('td', { class: 'num', 'data-r': 'Atrasado' }, g.atrasado ? h('div', {}, h('span', { class: 'tag urgente' }, reais(g.atrasado)), h('div', { class: 'peq' }, `${g.atrasadas} parcela(s) · ${g.dias_atraso} dia(s)`)) : h('span', { class: 'tag ok' }, 'em dia')),
        h('td', { class: 'num', 'data-r': 'Próxima' }, g.proxima ? h('div', {}, dataBR(g.proxima.vencimento), h('div', { class: 'peq' }, `${g.proxima.numero}ª · ${reais(g.proxima.valor)}`)) : '—'),
        h('td', { class: 'nao-imprimir' }, wa(g) ? h('a', { class: 'btn mini sec wa', href: wa(g), target: '_blank', rel: 'noopener noreferrer', onclick: ev => ev.stopPropagation() }, g.atrasado ? 'Cobrar' : 'Lembrar') : h('span', { class: 'peq' }, 'sem telefone'))
      ], g => { location.hash = '#/honorario/' + g.honorario_id; }, busca || ver !== 'todos' ? 'Ninguém neste filtro.' : 'Ninguém devendo ao escritório. 🎉')),
      lista.length ? h('p', { class: 'total-lista' }, h('strong', {}, `Total desta lista: ${reais(somaSaldo)} a receber`), somaAtraso ? ` · ${reais(somaAtraso)} em atraso` : '') : null);
  }

  async function telaHonorario(id, params) {
    carregando();
    const novo = id === 'novo';
    const [clientes, procs, dados] = await Promise.all([api('clientes.listar', {}), api('processos.listar', {}), novo ? null : api('fin.honorario', { id })]);
    // 8.11: "Lançar" do levantamento chega com os dados no endereço (tipo, valor, parcelas, vencimento, %, mensalidade, observação)
    const x = novo ? { cliente_id: params.get('cliente') || '', tipo: ['parcelado', 'exito', 'mensal'].includes(params.get('tipo')) ? params.get('tipo') : 'parcelado', situacao: params.get('obs') ? 'importado — conferir' : 'ativo',
      valor_total: params.get('valor') || '', percentual: params.get('pct') || '', valor_mensal: params.get('mensal') || '', inicio: params.get('inicio') || '', observacoes: params.get('obs') || '' } : dados.honorario;
    const recarregar = () => telaHonorario(id, params);
    if (dados) ASAAS_LIGADO = !!dados.asaas;
    const opCli = [['', '— escolha o cliente —']].concat(clientes.map(c => [c.id, c.nome]));
    const opProc = [['', '— sem processo —']].concat(procs.filter(p => p.numero).map(p => [p.id, p.numero + ' · ' + (p.cliente_nome || '')]));
    const so = (tipos, el) => { el.dataset.tipos = tipos; return el; };
    const form = h('form', { class: 'caixa', novalidate: true },
      h('div', { class: 'campos' },
        campo('cliente_id', 'Cliente', x.cliente_id, { opcoes: opCli }),
        campo('processo_id', 'Processo (opcional)', x.processo_id, { opcoes: opProc }),
        campo('tipo', 'Tipo', x.tipo, { opcoes: Object.entries(TIPOS_HON) }),
        campo('descricao', 'Descrição', x.descricao, { max: 200, dica: 'Ex.: Ação trabalhista, Divórcio, Assessoria mensal' }),
        so('parcelado', campo('valor_total', 'Valor total (R$)', x.valor_total ? String(x.valor_total).replace('.', ',') : '', { modo: 'decimal' })),
        novo ? so('parcelado', campo('parcelas', 'Número de parcelas', params.get('parcelas') || '1', { modo: 'numeric', max: 3 })) : null,
        novo ? so('parcelado', campo('primeiro_vencimento', '1º vencimento', params.get('venc') || hojeISO(), { tipo: 'date' })) : null,
        novo ? so('parcelado', campo('dia_demais', 'Demais parcelas: todo dia', '', { modo: 'numeric', max: 2, dica: 'Vazio = mesmo dia da 1ª' })) : null,
        so('exito', campo('percentual', 'Percentual do êxito (%)', x.percentual, { modo: 'decimal', max: 6 })),
        so('mensal', campo('valor_mensal', 'Mensalidade (R$)', x.valor_mensal ? String(x.valor_mensal).replace('.', ',') : '', { modo: 'decimal' })),
        so('mensal', campo('dia_vencimento', 'Dia do vencimento', x.dia_vencimento, { modo: 'numeric', max: 2 })),
        so('mensal', campo('inicio', 'Início da assessoria', x.inicio || hojeISO(), { tipo: 'date' })),
        campo('situacao', 'Situação', x.situacao, { opcoes: [['ativo', 'Ativo'], ['encerrado', 'Encerrado'], ['importado — conferir', 'Importado — conferir']].concat(/^(retirado|cancelado)/.test(x.situacao || '') ? [[x.situacao, x.situacao.charAt(0).toUpperCase() + x.situacao.slice(1)]] : []) }),
        campo('observacoes', 'Observações', x.observacoes, { area: true, largo: true })),
      h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, novo ? 'Cadastrar honorário' : 'Salvar'), h('a', { class: 'btn sec', href: '#/financeiro' }, 'Voltar')),
      h('p', { class: 'erro' }));
    const ajustar = () => form.querySelectorAll('[data-tipos]').forEach(el => { el.hidden = !el.dataset.tipos.split(',').includes(form.tipo.value); });
    form.tipo.addEventListener('change', ajustar); ajustar();
    aoEnviar(form, async fd => {
      const d = Object.fromEntries(fd.entries());
      if (!novo) d.id = x.id;
      const r = await api('fin.honorario.salvar', { honorario: d });
      avisar(novo ? 'Honorário cadastrado.' : 'Alterações salvas.');
      if (novo) location.hash = '#/honorario/' + r.id; else recarregar();
    });
    let extras = [];
    if (!novo) {
      const nova = h('form', { class: 'barra', novalidate: true },
        h('input', { type: 'date', name: 'vencimento', value: hojeISO(), 'aria-label': 'Vencimento' }),
        h('input', { name: 'valor', placeholder: 'Valor (R$)', inputmode: 'decimal', 'aria-label': 'Valor' }),
        h('button', { type: 'submit', class: 'btn sec' }, 'Acrescentar parcela'), h('p', { class: 'erro' }));
      aoEnviar(nova, async fd => { await api('fin.parcela.salvar', { parcela: { honorario_id: x.id, ...Object.fromEntries(fd.entries()) } }); avisar('Parcela acrescentada.'); recarregar(); });
      extras.push(h('h2', { class: 'mt' }, 'Parcelas'), tabelaParcelas(dados.parcelas.map(p => ({ ...p, telefone: x.telefone, cliente: x.cliente })), recarregar, 'Nenhuma parcela.', false), nova);
      // 8.21 (pedido da usuária): mudar o dia de pagamento de todas as parcelas em aberto e retirar o honorário (só administração e RH)
      const abertasH = dados.parcelas.filter(p => !p.pago_em);
      if (abertasH.length) {
        const fDia = h('form', { class: 'barra', novalidate: true },
          h('label', {}, 'Mudar o dia de pagamento para todo dia ', h('input', { name: 'dia', inputmode: 'numeric', maxlength: 2, size: 3, 'aria-label': 'Dia', value: (abertasH[0].vencimento || '').slice(8, 10) })),
          h('label', {}, ' a partir de ', h('input', { type: 'date', name: 'desde', value: abertasH.map(p => p.vencimento).sort()[0] || hojeISO(), 'aria-label': 'A partir de' })),
          h('button', { type: 'submit', class: 'btn sec' }, 'Mudar o dia'), h('p', { class: 'erro' }));
        aoEnviar(fDia, async fd => { const r = await api('fin.honorario.dia', { id: x.id, dia: fd.get('dia'), desde: fd.get('desde') }); avisar(`${r.parcelas} parcela(s) passaram para o dia ${fd.get('dia')}.`); recarregar(); });
        extras.push(h('div', { class: 'caixa' }, h('h3', {}, '📝 Notas promissórias'), h('p', { class: 'peq' }, `Gera uma nota por parcela em aberto (${abertasH.length}), duas por folha, para o cliente assinar. Vão para a pasta do cliente › DOCUMENTOS PARA ASSINAR.`),
          h('a', { class: 'btn sec', href: '#/modelos?cliente=' + x.cliente_id + '&docs=promissoria&honorario=' + x.id }, 'Gerar as notas promissórias')));
        // 8.36.1 (pedido da usuária: "quero editar as parcelas"): valor e vencimento de cada parcela em aberto, ou o mesmo valor para todas
        const linhasEd = abertasH.map(p => ({ p, venc: h('input', { type: 'date', value: p.vencimento || '', 'aria-label': 'Vencimento da parcela ' + p.numero }),
          valor: h('input', { inputmode: 'decimal', 'data-moeda': '1', value: formatarMoeda(p.valor), placeholder: '0,00', 'aria-label': 'Valor da parcela ' + p.numero, size: 10 }) }));
        const todas = h('input', { inputmode: 'decimal', 'data-moeda': '1', placeholder: '0,00', 'aria-label': 'Mesmo valor para todas', size: 10 });
        const salvarEd = botao('Salvar as parcelas', async ev => {
          const mud = linhasEd.filter(l => l.venc.value !== (l.p.vencimento || '') || Math.abs((parseFloat(l.valor.value.replace(/\./g, '').replace(',', '.')) || 0) - (+l.p.valor || 0)) > 0.004);
          if (!mud.length) { avisar('Nada mudou.'); return; }
          if (mud.some(l => !(parseFloat(l.valor.value.replace(/\./g, '').replace(',', '.')) > 0) || !l.venc.value)) { avisar('Confira: toda parcela precisa de vencimento e valor.', true); return; }
          ev.target.disabled = true;
          try {
            for (const l of mud) await api('fin.parcela.salvar', { parcela: { id: l.p.id, vencimento: l.venc.value, valor: l.valor.value } });
            const soma = dados.parcelas.reduce((t, p) => { const l = linhasEd.find(z => z.p.id === p.id); return t + (l ? parseFloat(l.valor.value.replace(/\./g, '').replace(',', '.')) || 0 : +p.valor || 0); }, 0);
            if (x.tipo === 'parcelado') await api('fin.honorario.salvar', { honorario: { id: x.id, cliente_id: x.cliente_id, processo_id: x.processo_id, tipo: x.tipo, descricao: x.descricao, valor_total: soma.toFixed(2), percentual: x.percentual, valor_mensal: x.valor_mensal, dia_vencimento: x.dia_vencimento, inicio: x.inicio, situacao: x.situacao, observacoes: x.observacoes } });
            avisar(`${mud.length} parcela(s) corrigida(s).` + (x.tipo === 'parcelado' ? ' Total do honorário: ' + soma.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) + '.' : '')); recarregar();
          } catch (e) { avisar(e.message, true); ev.target.disabled = false; }
        });
        extras.push(h('div', { class: 'caixa ed-parcelas' }, h('h3', {}, '✎ Corrigir parcelas em aberto'),
          h('p', { class: 'peq' }, 'Mude o valor ou o vencimento e aperte "Salvar as parcelas". O total do honorário é atualizado sozinho. Os valores entram pelos centavos: digitar 40000 vira 400,00.'),
          h('div', { class: 'barra' }, h('label', {}, 'Mesmo valor para todas: ', todas), botao('Aplicar', () => { if (!todas.value) return; linhasEd.forEach(l => { l.valor.value = todas.value; }); }, 'sec mini')),
          h('table', { class: 'tabela compacta' }, h('thead', {}, h('tr', {}, h('th', {}, 'Parcela'), h('th', {}, 'Vencimento'), h('th', {}, 'Valor (R$)'))),
            h('tbody', {}, linhasEd.map(l => h('tr', {}, h('td', {}, (l.p.numero || '') + 'ª'), h('td', {}, l.venc), h('td', {}, l.valor))))),
          h('div', { class: 'acoes' }, salvarEd)));
        extras.push(h('div', { class: 'caixa' }, h('h3', {}, '📅 Dia de pagamento'), h('p', { class: 'peq' }, `${abertasH.length} parcela(s) em aberto. Mês sem o dia (ex.: 31 em fevereiro) fica no último dia do mês.`), fDia));
      }
      if (!/^(retirado|cancelado)/.test(x.situacao || '')) extras.push(h('details', { class: 'reneg' }, h('summary', {}, '🗑 Retirar este honorário da cobrança'),
        (() => { const f = h('form', { class: 'caixa', novalidate: true },
          h('p', { class: 'peq' }, `O honorário sai das cobranças e NÃO vira saldo devedor: as ${abertasH.length} parcela(s) em aberto são apagadas; as pagas ficam como histórico. Use para lançamento errado, em duplicidade, quitado por acordo ou que não deve ser cobrado.`),
          campo('motivo', 'Motivo (obrigatório)', '', { largo: true, max: 300 }),
          h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn perigo' }, 'Retirar honorário')), h('p', { class: 'erro' }));
          aoEnviar(f, async fd => { if (!confirm('Retirar este honorário? As parcelas em aberto serão apagadas.')) return; const r = await api('fin.honorario.retirar', { id: x.id, motivo: fd.get('motivo') }); avisar(`Honorário retirado (${r.parcelas} parcela(s) em aberto apagadas).`); recarregar(); });
          return f; })()));
      // 8.11.2: renegociar — o que falta pagar (abertas + resto das pagas em parte) vira novas parcelas
      const emAberto = dados.parcelas.filter(p => !p.pago_em || (p.valor_pago && +p.valor_pago < +p.valor));
      if (emAberto.length && !sessao.usuario.pode.ocultarValores) {
        const saldo = emAberto.reduce((t, p) => t + (+p.valor || 0) - (p.pago_em ? (+p.valor_pago || 0) : 0), 0);
        const reneg = h('form', { class: 'caixa', novalidate: true },
          h('h3', {}, `Renegociar (em aberto: ${reais(saldo)} em ${emAberto.length} parcela${emAberto.length === 1 ? '' : 's'})`),
          h('p', { class: 'peq' }, 'As parcelas em aberto saem e o saldo vira parcelas novas. Pagamento parcial: a parcela fica com o que foi pago e o resto entra na renegociação.'),
          h('div', { class: 'campos' },
            campo('parcelas', 'Em quantas parcelas', '1', { modo: 'numeric', max: 3 }),
            campo('primeiro_vencimento', '1º vencimento', hojeISO(), { tipo: 'date' }),
            campo('dia_demais', 'Demais: todo dia', '', { modo: 'numeric', max: 2, dica: 'vazio = mesmo dia' }),
            campo('acrescimo', 'Juros/multa combinados (R$)', '', { modo: 'decimal' }),
            campo('desconto', 'Desconto (R$)', '', { modo: 'decimal' }),
            campo('motivo', 'Motivo / combinado', '', { largo: true, max: 200 })),
          h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Renegociar')), h('p', { class: 'erro' }));
        aoEnviar(reneg, async fd => {
          if (!confirm(`Renegociar ${reais(saldo)} em ${fd.get('parcelas')} parcela(s)?`)) return;
          const r = await api('fin.renegociar', { honorario_id: x.id, ...Object.fromEntries(fd.entries()) });
          avisar(`Renegociado: ${reais(r.saldo)} em ${r.parcelas}x.`); recarregar();
        });
        extras.push(h('details', { class: 'reneg' }, h('summary', {}, '↻ Renegociar a dívida'), reneg));
      }
      if (x.tipo === 'exito') {
        const alv = h('form', { class: 'caixa', novalidate: true },
          h('h3', {}, 'Lançar alvará ou depósito'),
          h('div', { class: 'campos' },
            campo('valor_bruto', 'Valor recebido no processo (R$)', '', { modo: 'decimal' }),
            campo('percentual', 'Percentual (%)', x.percentual, { modo: 'decimal' }),
            campo('data', 'Data', hojeISO(), { tipo: 'date' })),
          h('div', { class: 'acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular e lançar')), h('p', { class: 'erro' }));
        aoEnviar(alv, async fd => {
          const r = await api('fin.recebimento.salvar', { honorario_id: x.id, ...Object.fromEntries(fd.entries()) });
          avisar(`Honorários ${reais(r.honorarios)} · repasse ao cliente ${reais(r.repasse_cliente)}.`); recarregar();
        });
        extras.push(alv, dados.recebimentos.length ? tabela(['Data', 'Recebido no processo', '%', 'Escritório', 'Repasse ao cliente'], dados.recebimentos, r => [
          h('td', { class: 'num' }, dataBR(r.data)), h('td', { class: 'num' }, reais(r.valor_bruto)), h('td', {}, r.percentual + '%'),
          h('td', { class: 'num' }, reais(r.honorarios)), h('td', { class: 'num' }, h('strong', {}, reais(r.repasse_cliente)))], () => {}, '') : null);
      }
    }
    mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, novo ? 'Novo honorário' : (x.cliente || 'Honorário')),
      novo ? null : h('p', {}, (TIPOS_HON[x.tipo] || x.tipo) + (x.origem ? ' · origem: ' + x.origem : '')))),
      x.situacao === 'importado — conferir' ? h('div', { class: 'nota alerta' }, 'Importado da planilha de levantamento. Confira valores e vencimentos com os comprovantes e mude a situação para Ativo ou Encerrado.') : null,
      form, ...extras);
  }

  /* ---------- modelos ---------- */

  async function telaModelos(params) {
    // 8.25 (pedido da usuária: "muita informação logo de cara"): a tela abre com 3 escolhas grandes; o formulário vem depois
    if (![...params.keys()].length) {
      const escolha = (ico, tit, txt, acao) => h(typeof acao === 'string' ? 'a' : 'button', Object.assign({ class: 'doc-escolha-cartao' }, typeof acao === 'string' ? { href: acao } : { type: 'button', onclick: acao }),
        h('span', { class: 'doc-esc-ico', 'aria-hidden': 'true' }, ico), h('b', {}, tit), h('span', {}, txt));
      mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Documentos'), h('p', {}, 'O que você quer fazer agora?'))),
        h('div', { class: 'doc-escolhas' },
          escolha('✍', 'Documentos para um cliente', 'Procuração, contrato de honorários, declarações, notas promissórias. Sai preenchido com o cadastro.', '#/modelos?passo=gerar'),
          // 8.36 (pedido da usuária: "em vez de 'proposta de honorário', editar honorário"): um cartão de HONORÁRIOS com as duas saídas
          (() => { const el = h('div', { class: 'doc-escolha-cartao doc-hon' },
            h('span', { class: 'doc-esc-ico', 'aria-hidden': 'true' }, '💼'), h('b', {}, 'Honorários'),
            h('span', {}, 'Editar o honorário de um cliente (valores, parcelas, dia de pagamento) ou fazer uma proposta em PDF.'),
            h('div', { class: 'doc-hon-bts' },
              sessao.usuario.pode.financeiro ? h('a', { class: 'btn mini', href: '#/financeiro?ver=honorarios' }, '✎ Editar honorário') : null,
              h('button', { type: 'button', class: 'btn mini sec', onclick: () => G().dialogoProposta(null, null) }, 'Fazer proposta'))); return el; })(),
          escolha('⚖', 'Petição simples', 'Ciência, dilação de prazo, impulso, juntada, novo endereço, rol de testemunhas… precisa do nº do processo.', '#/modelos?passo=gerar&abrir=peticoes')),
        h('p', { class: 'peq doc-escolhas-rodape' }, 'Calcular rescisão, prazo ou correção? ', h('a', { href: '#/calculadoras' }, 'Calculadoras'), ' · Gravar uma conversa com o cliente? ', h('a', { href: '#/transcricao' }, 'Gravar e resumir')));
      return;
    }
    carregando();
    let [info, clientes] = await Promise.all([carregarModelos(), api('clientes.listar', {})]);
    if (params.get('cliente') && !clientes.some(c => c.id === params.get('cliente'))) clientes = await apiFresco('clientes.listar', {}); // cliente recém-cadastrado
    const pode = sessao.usuario.pode;
    const grupos = {};
    info.modelos.forEach(m => { (grupos[m.grupo] = grupos[m.grupo] || []).push(m); });

    const advs = h('div', {},
      h('p', { class: 'peq' }, 'Quem aparece como outorgado(a) na procuração e como responsável nos contratos. O(a) marcado(a) como padrão vem escolhido primeiro.'),
      h('ul', { class: 'lista-int' }, info.advogados.map(a => h('li', {}, h('strong', {}, a.nome), ` — OAB/${a.uf} ${a.oab}`, a.padrao === 'sim' ? h('span', { class: 'tag info' }, 'padrão') : null,
        a.email ? h('div', { class: 'peq' }, [a.email, a.telefone].filter(Boolean).join(' · ')) : null))));
    if (pode.usuarios) {
      const f = h('form', { class: 'campos mt-p', novalidate: true },
        campo('nome', 'Nome completo', '', { max: 120 }),
        campo('oab', 'Nº da OAB', '', { max: 12, dica: 'Ex.: 54.832' }),
        campo('uf', 'UF da OAB', 'SC', { max: 2 }),
        campo('tratamento', 'Tratamento', 'advogada', { opcoes: [['advogada', 'Advogada'], ['advogado', 'Advogado']] }),
        campo('email', 'E-mail', '', { tipo: 'email', max: 120 }),
        campo('telefone', 'Telefone', '', { tipo: 'tel', max: 30 }),
        h('label', { class: 'marcar largo' }, h('input', { type: 'checkbox', name: 'padrao', value: 'sim' }), 'Usar como padrão'),
        h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn sec' }, 'Cadastrar advogado(a)')),
        h('p', { class: 'erro largo' }));
      aoEnviar(f, async fd => {
        await api('advogados.salvar', { advogado: Object.fromEntries(fd.entries()) });
        avisar('Advogado(a) cadastrado(a).');
        rota();
      });
      advs.append(h('details', { class: 'sub' }, h('summary', {}, 'Cadastrar outro(a) advogado(a)'), f));
    }

    const novoCli = params.get('novo') === '1' && clientes.find(c => c.id === params.get('cliente'));
    const assinTopo = h('div');
    // 8.6.0 (pedido da usuária): "Aguardando assinatura" fica só em Clientes; em Modelos não aparece mais
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Documentos e propostas'),
        h('p', {}, 'Escolha o cliente, o(a) advogado(a), o tipo de ação e os documentos. O painel preenche com o cadastro e salva na pasta do cliente em PDF e Google Docs.')),
        h('div', { class: 'barra' }, botao('📄 Proposta de honorários', () => G().dialogoProposta(null, null), 'dourado'), h('a', { class: 'btn sec', href: '#/calculadoras' }, 'Calculadoras'), botao('📋 Copiar o padrão de petições (para IA)', async ev => {
          // 8.11: o comando do escritório para qualquer IA (formatação, estrutura, artigos, jurisprudência, cálculos, pedidos)
          try {
            const t = await (await fetch('/painel/padrao-peticoes.md?v=' + VERSAO_PAINEL, { cache: 'no-cache' })).text();
            const corpo = t.split(/\n---\n/).slice(1).join('\n---\n').replace(/^#+\s*/gm, '').trim();
            await navigator.clipboard.writeText(corpo);
            avisar('Padrão copiado. Cole na IA e acrescente o relato do caso e os documentos (de preferência com o PDF de referência).');
          } catch (e) { avisar('Não consegui copiar. Abra docs/PADRAO-PETICOES.md no repositório.', true); }
        }, 'sec'))),
      assinTopo,
      novoCli ? h('div', { class: 'passo-ok' }, h('strong', {}, `✓ ${novoCli.nome} cadastrado(a).`), ' Agora escolha o tipo de ação e gere a procuração e o contrato.') : null,
      h('section', { class: 'caixa' + (novoCli ? ' destaque-caixa' : '') }, h('h2', {}, 'Gerar para um cliente'),
        formGerar(info, { clientes, clienteInicial: params.get('cliente') || '', docs: params.get('docs') || '', honorario: params.get('honorario') || '', abrirCat: params.get('abrir') || '' })),
      secao('Modelos do escritório', () => h('div', {},
        info.pastaEscritorio ? h('p', {}, h('a', { class: 'btn sec', href: info.pastaEscritorio, target: '_blank', rel: 'noopener noreferrer' }, 'Abrir a pasta de modelos no Drive'),
          h('span', { class: 'peq' }, '  Todo Google Docs colocado nessa pasta aparece sozinho aqui. Campos entre colchetes, como [NOME DA PARTE], [VARA] e [CIDADE/UF], são preenchidos.')) : null,
        blocoLiberarModelos(),
        h('p', { class: 'peq' }, 'Para mudar o texto, abra o modelo no Google Docs e edite. Mantenha os campos entre chaves duplas, como {{nome}}, {{qualificacao_resto}}, {{advogado_nome}}, {{numero_processo}}, {{objeto}} e {{clausula_honorarios}}; o painel preenche sozinho. Padrão visual: EB Garamond 12, justificado, logo no topo e rodapé do escritório.'),
        h('div', { class: 'modelos-grade' }, Object.keys(grupos).map(g => h('div', {}, h('h4', {}, g),
          h('ul', { class: 'lista-int' }, grupos[g].map(m => h('li', {}, m.nome, ' · ', m.url ? h('a', { href: m.url, target: '_blank', rel: 'noopener noreferrer', onclick: ev => { if (!confirm('ATENÇÃO: este é o MODELO usado para TODOS os clientes.\n\nNão coloque nome, CPF ou dados de nenhum cliente aqui — só mude o texto geral e mantenha os campos entre chaves, como {{nome}}.\n\nPara mudar o documento de um cliente, abra o arquivo gerado na pasta dele.\n\nAbrir o modelo mesmo assim?')) ev.preventDefault(); } }, 'editar o MODELO (vale para todos)') : h('span', { class: 'peq' }, 'montado pelo painel a partir das parcelas (não tem modelo para editar)')))))))), false),
      secao('Tipos de ação', () => h('div', {},
        h('p', { class: 'peq' }, 'Cada tipo preenche a finalidade da procuração e acrescenta os poderes específicos daquela ação (por exemplo, perícias e Meu INSS na previdenciária, prisão civil na pensão alimentícia, art. 44 do CPP na queixa-crime).'),
        h('div', { class: 'chips' }, info.tipos.map(t => h('span', { class: 'chip-filtro' }, t.nome)))), false),
      secao('Advogados (outorgados)', advs, false),
      h('p', { class: 'peq' }, 'Os textos iniciais foram redigidos pelo Claude a partir do modelo de juntada do escritório. A Dra. Júlian deve revisá-los antes do primeiro uso.'));
  }

  /** 8.10: liberar a EDIÇÃO dos modelos (Google Docs) para a equipe — sem isso o Google pede "solicitar acesso" a quem não é a dona. */
  function blocoLiberarModelos() {
    if (!sessao.usuario.pode.usuarios) return h('p', { class: 'nota' }, 'Ao abrir um modelo, o Google pediu "Solicitar acesso"? Peça à administração para apertar "Liberar a edição dos modelos para a equipe" aqui em Modelos (é preciso ter o seu e-mail Google cadastrado em Usuários).');
    const campoEm = h('input', { type: 'text', placeholder: 'outros e-mails Google, separados por vírgula (opcional)', 'aria-label': 'Outros e-mails' });
    const saida = h('div', { class: 'peq' });
    return h('div', { class: 'nota liberar-modelos' },
      h('p', {}, h('strong', {}, 'A equipe toda pode editar os modelos. '), 'O painel dá permissão de edição nos modelos (e na pasta de modelos do escritório) para o e-mail Google de cada pessoa cadastrada em Usuários. Pastas de clientes não são tocadas.'),
      h('div', { class: 'barra' }, campoEm, botao('Liberar a edição dos modelos para a equipe', async ev => {
        const b = ev.currentTarget; b.disabled = true; b.textContent = 'Liberando…';
        try {
          const r = await api('modelos.liberarEdicao', { emails: campoEm.value });
          saida.replaceChildren(h('p', {}, `✓ Edição liberada para: ${r.emails.join(', ')} (${r.arquivos} modelo(s)/pasta).`),
            r.semEmail.length ? h('p', {}, `Sem e-mail Google em Usuários: ${r.semEmail.join(', ')} — cadastre o e-mail e aperte de novo.`) : null,
            r.erros.length ? h('p', { class: 'erro' }, 'Não deu em: ' + r.erros.join(' · ')) : null);
        } catch (e) { avisar(e.message, true); }
        b.disabled = false; b.textContent = 'Liberar a edição dos modelos para a equipe';
      }, 'sec')), saida);
  }

  /* ---------- gráficos (SVG feito aqui mesmo: a segurança do painel não deixa carregar bibliotecas de fora) ---------- */

  const SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, ...filhos) {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) el.setAttribute(k, String(v));
    for (const f of filhos.flat(Infinity)) if (f !== null && f !== undefined && f !== false) el.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return el;
  }
  const MES_CURTO = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '');
  const curto = v => Math.abs(v) >= 1000 ? (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : String(Math.round(v));
  /** Colunas por mês. series: [{ nome, valores, cor }]. */
  function grafColunas(meses, series, opc) {
    opc = opc || {};
    const L = 480, A = 220, mE = 44, mB = 26, mT = 14, larg = L - mE - 8, alt = A - mB - mT;
    const max = Math.max(1, ...series.flatMap(x => x.valores));
    const passo = larg / meses.length, barra = Math.max(4, Math.min(22, (passo - 8) / series.length));
    const y = v => mT + alt - (v / max) * alt;
    const marcas = max >= 4 || opc.dinheiro ? [0, 0.5, 1] : [0, 1];
    const linhas = marcas.map(f => s('g', {}, s('line', { x1: mE, x2: L - 8, y1: y(max * f), y2: y(max * f), class: 'gf-grade' }),
      s('text', { x: mE - 6, y: y(max * f) + 4, 'text-anchor': 'end', class: 'gf-eixo' }, opc.dinheiro ? curto(max * f) : Math.round(max * f))));
    const barras = meses.map((m, i) => {
      const x0 = mE + i * passo + (passo - barra * series.length) / 2;
      return s('g', {}, series.map((sr, j) => {
        const v = sr.valores[i] || 0;
        return s('rect', { x: x0 + j * barra, y: y(v), width: barra - 1, height: Math.max(0, mT + alt - y(v)), rx: 2, class: 'gf-barra ' + (sr.cor || '') },
          s('title', {}, `${sr.nome} · ${MES_CURTO(m)}/${m.slice(2, 4)}: ${opc.dinheiro ? reais(v) : v}`));
      }), s('text', { x: mE + i * passo + passo / 2, y: A - 8, 'text-anchor': 'middle', class: 'gf-eixo' }, MES_CURTO(m)));
    });
    return h('figure', { class: 'grafico' },
      s('svg', { viewBox: `0 0 ${L} ${A}`, role: 'img', 'aria-label': opc.titulo || 'gráfico' }, linhas, barras),
      series.length > 1 ? h('figcaption', { class: 'gf-legenda' }, series.map(sr => h('span', {}, h('i', { class: 'gf-ponto ' + (sr.cor || '') }), sr.nome))) : null);
  }
  /** Barras deitadas (ex.: processos por área). */
  /** Gráfico de rosca (redondo) com legenda clicável. itens: [{ nome, valor, cor?, ir? }] */
  const CORES_FASE = { contratado: '#7a4fc0', protocolar: '#c07a1f', ajuizado: '#2f6fd0', conciliacao: '#2a9fd6', andamento: '#1d8a8a', pericia: '#8a6a37', instrucao: '#1d5fa8',
    sentenca: '#c98a12', acordo: '#e0a23a', homologacao: '#b08d57', recurso: '#d0602d', execucao: '#1f8a4c', extinto: '#9aa0aa' };
  const CORES_GRAF = ['#2A2622', '#C9A46A', '#3D6B8C', '#4F7F6A', '#8C5A7A', '#B5653C', '#6E7F3A', '#8A6A38', '#5A6B8C', '#9aa0aa'];
  function grafRosca(itens, opc) {
    opc = opc || {};
    const lista = itens.filter(x => x.valor > 0);
    const total = lista.reduce((t, x) => t + x.valor, 0);
    const R = 62, C = 2 * Math.PI * R;
    let acum = 0;
    const segs = lista.map((x, i) => {
      const cor = x.cor || CORES_GRAF[i % CORES_GRAF.length];
      const parte = total ? x.valor / total * C : 0;
      const seg = s('circle', { cx: 80, cy: 80, r: R, fill: 'none', stroke: cor, 'stroke-width': 22, 'stroke-dasharray': `${Math.max(0, parte - (lista.length > 1 ? 2 : 0))} ${C}`,
        'stroke-dashoffset': String(-acum), transform: 'rotate(-90 80 80)', class: 'rosca-seg' + (x.ir ? ' clicavel' : '') },
        s('title', {}, `${x.nome}: ${opc.dinheiro ? reais(x.valor) : x.valor} (${total ? Math.round(x.valor * 100 / total) : 0}%)`));
      if (x.ir) seg.addEventListener('click', x.ir);
      acum += parte; x._cor = cor; return seg;
    });
    const centro = opc.centro !== undefined ? opc.centro : (opc.dinheiro ? reais(total) : String(total));
    return h('figure', { class: 'rosca' },
      s('svg', { viewBox: '0 0 160 160', role: 'img', 'aria-label': opc.titulo || 'gráfico' },
        s('circle', { cx: 80, cy: 80, r: R, fill: 'none', class: 'rosca-fundo', 'stroke-width': 22 }), segs,
        s('text', { x: 80, y: 78, 'text-anchor': 'middle', class: 'rosca-num' + (String(centro).length > 7 ? ' longo' : '') }, centro),
        s('text', { x: 80, y: 98, 'text-anchor': 'middle', class: 'rosca-rot' }, opc.rotulo || 'total')),
      lista.length ? h('ul', { class: 'rosca-leg' }, lista.map(x => h('li', { class: x.ir ? 'clicavel' : '', onclick: x.ir || null, tabindex: x.ir ? 0 : null, onkeydown: x.ir ? (e => { if (e.key === 'Enter') x.ir(); }) : null },
        (() => { const i = h('i', {}); i.style.background = x._cor; return i; })(), h('span', { class: 'rosca-nome' }, x.nome),
        h('b', {}, opc.dinheiro ? reais(x.valor) : String(x.valor)), h('small', {}, total ? Math.round(x.valor * 100 / total) + '%' : '')))) : h('p', { class: 'peq' }, opc.vazio || 'Sem dados ainda.'));
  }

  /** 8.37 (pedido da usuária: "use também gráfico de colunas"): colunas em HTML (sem biblioteca; cor pelo CSSOM, a CSP bloqueia style="…").
      itens = [{ nome, valor, cor?, ir?, extra? }]; opc = { dinheiro, alto (px) }. */
  function grafCols(itens, opc) {
    opc = opc || {};
    const max = Math.max(1, ...itens.map(x => +x.valor || 0));
    const fmt = v => opc.dinheiro ? reais(v).replace(/,\d\d$/, '') : String(v);
    const el = h('div', { class: 'gcol' + (itens.length > 8 ? ' muitas' : '') }, itens.map((x, i) => {
      const c = h(x.ir ? 'button' : 'div', Object.assign({ class: 'gcol-c' + (x.ativo ? ' ativo' : ''), title: `${x.nome}: ${opc.dinheiro ? reais(+x.valor || 0) : x.valor}${x.extra ? ' · ' + x.extra : ''}` }, x.ir ? { type: 'button', onclick: x.ir } : {}),
        h('span', { class: 'gcol-v' }, fmt(+x.valor || 0)), h('span', { class: 'gcol-b' }, h('i')), h('span', { class: 'gcol-n' }, x.nome));
      const b = c.querySelector('i'); b.style.setProperty('height', Math.max(3, (+x.valor || 0) * 100 / max) + '%');
      if (x.cor) b.style.setProperty('background', x.cor);
      return c; }));
    if (opc.alto) el.style.setProperty('height', opc.alto + 'px');
    return el;
  }

  function grafBarras(itens, opc) {
    opc = opc || {};
    const max = Math.max(1, ...itens.map(x => x.valor));
    return h('ul', { class: 'gf-deitado' }, itens.map(x => h('li', {},
      h('span', { class: 'gf-rot' }, x.nome),
      h('span', { class: 'gf-trilho' }, (() => { const e = h('span', { class: 'gf-enche ' + (x.cor || '') }); e.style.width = Math.max(2, x.valor * 100 / max) + '%'; return e; })()),
      h('b', {}, opc.dinheiro ? reais(x.valor) : String(x.valor)), x.extra ? h('span', { class: 'peq' }, x.extra) : null)));
  }

  /* ---------- tarefas da equipe (quadro) ---------- */

  const NOME_ATO = { conciliacao: 'Audiência de conciliação', instrucao: 'Audiência de instrução', pericia: 'Perícia' };
  /** Mensagem pronta para lembrar o cliente da audiência ou perícia (tarefa criada pelo robô 2 dias úteis antes). */
  /** 8.21: mensagem do aviso de audiência/perícia conforme o momento (semana | vespera | dia), o tipo e se é online ou presencial.
      Conciliação explica que é uma tentativa de acordo; instrução pede as testemunhas (nome completo, CPF e telefone). */
  function textoAvisoAto(x) {
    const nome = nomeProprioJS(String(x.cliente || '').split(' ')[0]) || 'tudo bem';
    const ato = x.ato || {}, tipo = ato.tipo || 'conciliacao';
    const quando = x.quando || ato.quando || (ato.hoje || x.hoje ? 'dia' : 'semana');
    const dt = new Date(ato.data + 'T12:00:00Z');
    const diaSem = dt.toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long' }), dm = dt.toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
    const hora = ato.hora ? ', às ' + ato.hora : '';
    const proc = x.numero ? ' do processo nº ' + x.numero : '';
    const nomeAto = (NOME_ATO[tipo] || 'audiência').toLowerCase();
    const sua = tipo === 'pericia' ? 'sua perícia' : 'sua ' + nomeAto;
    const modo = x.modo || '';
    // 8.51.1: a "sala" do PJe é a sala virtual da vara (não vai para o cliente); audiência = online, salvo se a ficha disser presencial,
    // e o escritório oferece que o cliente participe daqui
    const onde = tipo === 'pericia' ? (ato.local && !/sala|videoconf|virtual/i.test(ato.local) ? ` Local: ${ato.local}.` : '')
      : modo === 'presencial' ? ` Será PRESENCIAL, ${x.forum ? 'no ' + x.forum + (x.sala ? ', sala ' + x.sala : '') : ato.local && !/sala|videoconf|virtual/i.test(ato.local) ? 'em ' + ato.local : 'no fórum'}.`
      : modo === 'hibrido' ? ` Será HÍBRIDA: você pode ir ao fórum${x.forum ? ' (' + x.forum + (x.sala ? ', sala ' + x.sala : '') + ')' : ''} ou participar por vídeo${x.link ? ', neste link: ' + x.link : ' (mandamos o link antes)'}. Se preferir, pode participar aqui do nosso escritório.`
      : ` Será ONLINE (por vídeo)${x.link ? ', neste link: ' + x.link : '; mandamos o link antes'}. Se preferir, você pode participar aqui do nosso escritório: é só nos avisar.`;
    const perguntaModo = !modo && tipo !== 'pericia' ? '\n\nPara participar de casa, você vai precisar de celular ou computador com internet e câmera.' : '';
    const explica = {
      conciliacao: 'A audiência de conciliação é uma TENTATIVA DE ACORDO entre você e a outra parte, com a ajuda de um conciliador. Ainda não é o julgamento. Se surgir uma proposta, vamos conversar antes de você decidir.',
      instrucao: 'A audiência de instrução é a fase das PROVAS: o juiz ouve você, a outra parte e as testemunhas. É muito importante comparecer.',
      pericia: 'A perícia é o exame feito por um perito nomeado pelo juiz. Leve documento com foto e todos os exames, laudos, receitas e atestados que tiver.'
    }[tipo] || '';
    const testem = tipo === 'instrucao' ? '\n\nVocê tem TESTEMUNHAS? Se tiver, mande para nós, de cada uma: nome completo, CPF e telefone. Combine com elas a data: precisam ir com documento com foto.' : '';
    const levar = tipo === 'pericia' ? '' : modo === 'presencial' ? ' Leve documento com foto e chegue 30 minutos antes.' : ' Tenha em mãos um documento com foto e entre no link 15 minutos antes.';
    // 8.83 (pedido da usuária): 1 semana antes pergunta se está tudo certo, as testemunhas e o valor do acordo; na véspera confirma tudo
    const acordoQ = tipo === 'pericia' ? '' : '\n\nSobre o ACORDO: qual o valor mínimo que você aceitaria e se aceita receber parcelado? Vamos combinar isso com calma antes da audiência.';
    const tudoCerto = tipo === 'pericia' ? '\n\nEstá tudo certo para a perícia? Separe os exames e documentos.' : '\n\nEstá tudo certo para você participar?';
    let msg;
    if (quando === 'dia') msg = `Bom dia, ${nome}! Aqui é do escritório ${NOME_ESC()}. Lembrete: HOJE é a ${sua}${proc}${hora}.${onde}${levar}${tipo === 'instrucao' ? ' Confirme com as suas testemunhas.' : ''}\n\nPor favor, responda confirmando que vai. Qualquer imprevisto, avise a gente na hora.`;
    else if (quando === 'vespera') {
      const amanha = (dt - new Date(hojeISO() + 'T12:00:00Z')) / 86400000 === 1 ? 'amanhã (' + diaSem + ', ' + dm + ')' : 'na ' + diaSem + ' (' + dm + ')';
      const confTest = tipo === 'instrucao' ? ' As suas testemunhas confirmaram que vão?' : '';
      msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Passando para lembrar: ${amanha}${hora} é a ${sua}${proc}.${onde}${levar}\n\nEstá tudo certo?${confTest}${tipo === 'conciliacao' ? ' Se surgir proposta de acordo na hora, conversamos com você antes de aceitar.' : ''}\n\nPor favor, confirme respondendo esta mensagem. No dia, mandamos outro lembrete.`;
    } else if (quando === 'nova') msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. O juízo marcou a ${sua}${proc} para ${diaSem}, ${dm}${hora}.${onde}\n\n${explica}${levar}${perguntaModo}${testem}\n\n${tipo === 'pericia' ? '' : '\n\nUma semana antes vamos conversar sobre ' + (tipo === 'instrucao' ? 'as testemunhas e ' : '') + 'o valor de um possível acordo.'}\n\nPor favor, confirme que recebeu respondendo esta mensagem. Vamos lembrar você de novo 1 semana antes, na véspera e no dia.`;
    else msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Falta uma semana: a ${sua}${proc} está marcada para ${diaSem}, ${dm}${hora}.${onde}\n\n${explica}${levar}${perguntaModo}${tudoCerto}${testem}${acordoQ}\n\nPor favor, responda esta mensagem. Vamos lembrar você de novo na véspera e no dia.`;
    return msg;
  }
  function whatsAto(x) {
    let tel = telefoneWhats(x.telefone || '');
    if (!tel || !x.ato) return null;
    if (tel.length <= 11) tel = '55' + tel;
    return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(textoAvisoAto(x));
  }
  /* Tarefas dos robôs do escritório: mensagem pronta conforme o tipo ([wa:tipo] na tarefa). */
  let LINK_AVAL = 'https://www.google.com/maps/search/?api=1&query=Ara%C3%BAjo%20Advocacia%2C%20Tubar%C3%A3o%20-%20SC';
  const MOTIVO_WA = { retomar: 'retomar contato', assinar: 'cobrar assinatura', avaliacao: 'pedido de avaliação', valor: 'aviso de alvará/RPV', inicial: 'petição inicial para o cliente aprovar', protocolo: 'processo protocolado' };
  function whatsTarefa(x) {
    let tel = telefoneWhats(x.telefone || '');
    if (!tel || !x.wa) return null;
    if (tel.length <= 11) tel = '55' + tel;
    const nome = nomeProprioJS(primeiroNome(x.cliente)) || 'tudo bem';
    const ola = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}.`;
    const msg = {
      retomar: `${ola} Passando para saber se ficou alguma dúvida depois do nosso atendimento e se podemos ajudar no próximo passo do seu caso. Estamos à disposição!`,
      assinar: `${ola} Os documentos do seu caso já estão prontos e aguardam a sua assinatura. Qual o melhor dia e horário para você passar no escritório para assinar? Se preferir, combinamos outro jeito.`,
      avaliacao: `${ola} Foi uma satisfação acompanhar o seu processo. Se puder, deixe a sua avaliação sobre o nosso atendimento no Google — leva menos de um minuto e ajuda outras pessoas a nos encontrarem:\n${LINK_AVAL}\n\nMuito obrigada pela confiança!`,
      valor: `${ola} Houve uma movimentação sobre a liberação de valores no seu processo${x.numero ? ' nº ' + x.numero : ''}. Já estamos conferindo e, em breve, entramos em contato com os detalhes.`,
      inicial: `${ola} Sua petição inicial ficou pronta e vou te enviar o arquivo logo abaixo para você ler com calma. Veja se está tudo certo, se ficou alguma informação de fora ou se você quer mudar alguma coisa. Assim que você aprovar, damos entrada no processo e te mandamos o número para acompanhar pelo site: https://araujoadvocaciasc.com.br/acompanhe/`
    }[x.wa];
    return msg ? 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg) : null;
  }
  function botaoWhatsTarefa(x) {
    if (!x.wa || !MOTIVO_WA[x.wa]) return null;
    // 8.37.3: aviso do protocolo abre a tela do processo com a mensagem (número + link + código do Acompanhe)
    if (x.wa === 'protocolo') return x.processo_id ? h('a', { class: 'btn mini wa', href: '#/processo/' + x.processo_id + '?avisar=1', onclick: ev => ev.stopPropagation() }, '📣 Mandar nº e código ao cliente') : null;
    const l = whatsTarefa(x);
    return l ? botaoAvisar(l, x.wa === 'avaliacao' ? '⭐ Pedir avaliação' : x.wa === 'assinar' ? 'Cobrar assinatura' : x.wa === 'inicial' ? '📄 Mandar a inicial ao cliente' : 'WhatsApp ao cliente', x.avisado_em ? { em: x.avisado_em, por: x.avisado_por } : null,
      () => { registrarWhats({ numero: x.numero, cliente: x.cliente }, MOTIVO_WA[x.wa], x.id ? 'tarefa:' + x.id : ''); if (x.id) x.avisado_em = new Date().toISOString(); })
      : h('span', { class: 'peq' }, 'Cliente sem telefone');
  }
  function botaoWhatsAto(x) {
    const l = whatsAto(x);
    return l ? botaoAvisar(l, 'WhatsApp ao cliente', x.avisado_em ? { em: x.avisado_em, por: x.avisado_por } : null,
      () => { registrarWhats({ numero: x.numero, cliente: x.cliente }, 'lembrete de audiência', x.id && x.tipo === 'tarefa' ? 'tarefa:' + x.id : ''); if (x.id) x.avisado_em = new Date().toISOString();
        if (x.ato && x.ato.lembrete) api('agenda.avisado', { lembrete: x.ato.lembrete, quando: x.ato.quando, numero: x.numero, data: x.ato.data, hora: x.ato.hora, tipo: x.ato.tipo }).catch(() => {}); })
      : h('span', { class: 'peq' }, 'Cliente sem telefone');
  }

  const PRIORIDADES = [['urgente', 'Urgente'], ['alta', 'Alta'], ['normal', 'Normal'], ['baixa', 'Baixa']];
  const NOME_PRI = Object.fromEntries(PRIORIDADES);
  const ORD_PRI = { urgente: 0, alta: 1, normal: 2, baixa: 3 };

  /* 8.53 (pedido da usuária: "copiar as tarefas do ADVBOX; às vezes é falar com cliente, protocolo, procuração, petição, extrajudicial"):
     TIPO de cada tarefa, com ícone e cor. O servidor reconhece o tipo das tarefas do robô (categoriaTarefa_). */
  const TIPOS_T = [
    ['cliente', '📞', 'Falar com o cliente', 'Ligar / WhatsApp para '],
    ['peticao', '📝', 'Petição', 'Fazer petição: '],
    ['protocolo', '📤', 'Protocolo', 'Protocolar '],
    ['documentos', '🖋', 'Procuração / documentos', 'Preparar procuração e contrato — '],
    ['audiencia', '⚖', 'Audiência / perícia', 'Preparar audiência — '],
    ['prazo', '⏱', 'Prazo / intimação', ''],
    ['extrajudicial', '🤝', 'Extrajudicial', 'Extrajudicial: '],
    ['financeiro', '💰', 'Financeiro', ''],
    ['administrativo', '🗂', 'Administrativo', ''],
    ['outro', '•', 'Outro', '']];
  const TIPO_T = Object.fromEntries(TIPOS_T.map(t => [t[0], t]));
  const chipTipo = (cat, curto) => { const t = TIPO_T[cat] || TIPO_T.outro; return h('span', { class: 'tt-chip tt-' + t[0], title: t[2] }, t[1], curto ? null : ' ' + t[2]); };
  const adivinharTipo = txt => { const x = String(txt || '');
    return /\b(lig(ar|ue)|whats|avisar|falar com|retornar|mandar mensagem|cliente)\b/i.test(x) ? 'cliente' : /protocol/i.test(x) ? 'protocolo'
      : /procura[cç][aã]o|contrato|assinatura|documento|declara[cç]/i.test(x) ? 'documentos' : /audi[eê]ncia|per[ií]cia|testemunha/i.test(x) ? 'audiencia'
      : /peti[cç][aã]o|recurso|contesta|r[eé]plica|manifesta|embargos|inicial|c[aá]lculo/i.test(x) ? 'peticao'
      : /extrajudicial|notifica|cart[oó]rio|inss|acordo|negocia/i.test(x) ? 'extrajudicial' : /alvar|rpv|pagamento|cobran|honor/i.test(x) ? 'financeiro' : ''; };
  async function telaTarefas(params) {
    carregando();
    const r = await api('tarefas.listar', {});
    if (r.link_avaliacao) LINK_AVAL = r.link_avaliacao;
    const eu = sessao.usuario.usuario, pode = sessao.usuario.pode;
    const quem = r.todos === false ? 'todos' : (params.get('quem') || (localStorageGet('tarefas_quem') || 'eu'));
    const tipo = params.get('tipo') || '';
    const so = params.get('so') || '';
    const pri = params.get('pri') || '';
    const cat = params.get('cat') || '';
    const busca = params.get('q') || '';
    const visao = ['lista', 'quadro', 'dia'].includes(params.get('ver')) ? params.get('ver') : (localStorageGet('tarefas_visao86') || 'dia');
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) q.set(k, v); else q.delete(k); }); location.hash = '#/tarefas' + (q.toString() ? '?' + q : ''); };
    const nomeDe = u => (r.usuarios.find(x => x.usuario === u) || {}).nome || u;
    const qn = semAcentoG(busca);
    const hoje = r.hoje;
    const passa = x => (quem === 'todos' || (quem === 'eu' ? x.responsavel === eu : quem === 'ninguem' ? !x.responsavel : x.responsavel === quem)) &&
      (!tipo || x.tipo === tipo) && (so !== 'atrasadas' || x.atrasada) && (so !== 'hoje' || x.vence_em === hoje) &&
      (so !== 'semana' || (x.vence_em && x.vence_em <= isoSoma(hoje, 7))) &&
      (!pri || (x.prioridade || 'normal') === pri) && (!cat || (x.categoria || 'outro') === cat) && (!qn || semAcentoG([x.titulo, x.cliente, x.numero, x.descricao].join(' ')).includes(qn));
    const itens = r.itens.filter(passa);
    const abertos = itens.filter(x => !/protocolado|concluido/.test(x.etapa));
    const atrasadas = abertos.filter(x => x.atrasada).length;
    const mudarQuem = v => { localStorageSet('tarefas_quem', v); ir({ quem: v }); };
    const mover = async (x, etapa, alvo) => {
      if (alvo) alvo.classList.add('movendo');
      try { await api('tarefas.mover', { tipo: x.tipo, id: x.id, etapa }); avisar(x.tipo === 'prazo' && /protocolado/.test(etapa) ? 'Prazo feito e marcado como cumprido.' : 'Movido para "' + r.etapas.find(e => e.id === etapa).nome + '".'); rota(); }
      catch (e) { avisar(e.message, true); if (alvo) alvo.classList.remove('movendo'); }
    };
    const idx = e => r.etapas.findIndex(x => x.id === e);
    const progresso = x => { const c = x.checklist || []; if (!c.length) return null; const f = c.filter(i => i.ok).length;
      const el = h('span', { class: 'ct-check' + (f === c.length ? ' completo' : '') }, h('span', { class: 'ct-check-barra' }, h('span', { 'data-w': String(Math.round(f * 100 / c.length)) })), `${f}/${c.length}`);
      el.querySelector('[data-w]').style.width = el.querySelector('[data-w]').dataset.w + '%'; return el; };
    const nComent = x => (String(x.historico || '').match(/💬/g) || []).length;
    const abrir = x => { if (x.tipo === 'prazo') location.hash = '#/prazo/' + x.id; else editarTarefa(x, r); };
    const acoesItem = x => {
      const fim = /protocolado|concluido/.test(x.etapa);
      if (!fim) return botaoConferido(x.tipo === 'prazo' ? 'prazo' : 'tarefa', x.id, 'Quem fez?');
      if (x.etapa === 'concluido') return h('span', { class: 'tag mini-tag ok' }, '✓ OK' + (x.ok_por ? ' de ' + x.ok_por : ''));
      return pode.usuarios ? h('span', { class: 'ct-ok' }, botoesOk(x.tipo === 'prazo' ? 'prazo' : (x.inicial ? 'tarefa' : 'tarefa'), x.id)) : h('span', { class: 'tag mini-tag atencao' }, 'aguarda OK');
    };
    const cartao = x => {
      const i = idx(x.etapa);
      const sel = h('select', { class: 'resp-sel', 'aria-label': 'Responsável', onclick: ev => ev.stopPropagation(), onchange: async ev => {
        try { await api('tarefas.atribuir', { tipo: x.tipo, id: x.id, responsavel: ev.target.value }); avisar('Responsável: ' + (ev.target.value ? nomeDe(ev.target.value) : 'ninguém')); rota(); } catch (e) { avisar(e.message, true); }
      } }, h('option', { value: '' }, '— sem responsável —'), r.usuarios.map(u => h('option', { value: u.usuario, selected: u.usuario === x.responsavel }, u.nome)));
      const el = h('article', { class: 'cartao-t pri-borda-' + (x.prioridade || 'normal') + (x.atrasada ? ' atrasada' : '') + (x.tipo === 'prazo' ? ' de-prazo' : ''), draggable: 'true', tabindex: 0,
        ondragstart: ev => { ev.dataTransfer.setData('text/plain', x.tipo + '|' + x.id); el.classList.add('arrastando'); },
        ondragend: () => el.classList.remove('arrastando'),
        onclick: () => abrir(x), onkeydown: ev => { if (ev.key === 'Enter') el.click(); } },
        h('div', { class: 'ct-topo' }, chipTipo(x.categoria),
          x.prioridade && x.prioridade !== 'normal' ? h('span', { class: 'tag mini-tag pri-' + x.prioridade }, NOME_PRI[x.prioridade]) : null,
          x.provisorio ? h('span', { class: 'tag atencao' }, 'provisório') : null,
          x.repetir ? h('span', { class: 'tag mini-tag', title: 'Repete ' + x.repetir }, '↻ ' + x.repetir) : null,
          x.vence_em ? h('span', { class: 'ct-data' }, dataBR(x.vence_em), ' ', /protocolado|concluido/.test(x.etapa) ? (x.no_prazo ? h('span', { class: 'tag ok' }, 'no prazo') : h('span', { class: 'tag urgente' }, 'atrasou')) : etiquetaContagem(x.vence_em)) : null),
        h('div', { class: 'ct-tit' }, x.titulo),
        x.cliente || x.numero ? h('div', { class: 'peq' }, [x.cliente, x.numero].filter(Boolean).join(' · ')) : null,
        x.resumo_ia ? h('div', { class: 'peq ia-txt', title: x.resumo_ia }, x.resumo_ia) : null,
        x.ato ? h('div', { class: 'ct-ato', onclick: ev => ev.stopPropagation() }, h('span', {}, (x.ato.tipo === 'pericia' ? '🩺 ' : '⚖ ') + dataBR(x.ato.data) + (x.ato.hora ? ' ' + x.ato.hora : '')), botaoWhatsAto(x)) : null,
        x.wa && MOTIVO_WA[x.wa] ? h('div', { class: 'ct-ato', onclick: ev => ev.stopPropagation() }, botaoWhatsTarefa(x)) : null,
        x.tipo === 'tarefa' && (x.checklist || []).length || nComent(x) ? h('div', { class: 'ct-meta' }, progresso(x), nComent(x) ? h('span', { class: 'peq' }, '💬 ' + nComent(x)) : null) : null,
        h('div', { class: 'ct-pe' }, sel,
          h('span', { class: 'ct-mover' },
            i > 0 && !/concluido/.test(x.etapa) ? h('button', { type: 'button', class: 'btn mini sec', title: 'Voltar para ' + r.etapas[i - 1].nome, onclick: ev => { ev.stopPropagation(); mover(x, r.etapas[i - 1].id, el); } }, '←') : null,
            i < idx('revisar') ? h('button', { type: 'button', class: 'btn mini sec', title: 'Passar para ' + r.etapas[i + 1].nome, onclick: ev => { ev.stopPropagation(); mover(x, r.etapas[i + 1].id, el); } }, '→') : null)),
        h('div', { class: 'ct-final', onclick: ev => ev.stopPropagation() }, acoesItem(x)));
      return el;
    };
    const ordenar = l => l.slice().sort((a, b) => (b.atrasada - a.atrasada) || (ORD_PRI[a.prioridade || 'normal'] - ORD_PRI[b.prioridade || 'normal']) || ((a.vence_em || '9999') < (b.vence_em || '9999') ? -1 : 1));
    const colunas = r.etapas.map(e => {
      const daEtapa = itens.filter(x => x.etapa === e.id);
      const fim = /protocolado|concluido/.test(e.id);
      const lista = fim ? daEtapa.slice().sort((a, b) => a.concluida_em < b.concluida_em ? 1 : -1) : ordenar(daEtapa);
      const mostra = lista.slice(0, fim ? 20 : 80);
      const col = h('section', { class: 'coluna-t', 'data-etapa': e.id,
        ondragover: ev => { ev.preventDefault(); col.classList.add('sobre'); }, ondragleave: () => col.classList.remove('sobre'),
        ondrop: ev => { ev.preventDefault(); col.classList.remove('sobre'); const [tp, id] = (ev.dataTransfer.getData('text/plain') || '').split('|'); const x = r.itens.find(y => y.id === id && y.tipo === tp); if (x && x.etapa !== e.id) mover(x, e.id); } },
        h('h2', {}, e.nome, h('span', { class: 'seg-n' }, String(daEtapa.length))),
        mostra.length ? mostra.map(cartao) : h('p', { class: 'peq vazio-t' }, fim ? 'Nada nos últimos 30 dias.' : 'Nada aqui.'),
        lista.length > mostra.length ? h('p', { class: 'peq' }, `+ ${lista.length - mostra.length} mais antigas`) : null);
      return col;
    });
    const tabelaLista = () => {
      const l = ordenar(abertos).concat(itens.filter(x => /protocolado|concluido/.test(x.etapa)).sort((a, b) => a.concluida_em < b.concluida_em ? 1 : -1).slice(0, 30));
      return l.length ? h('div', { class: 'rolar' }, h('table', { class: 'tabela tab-tarefas' },
        h('thead', {}, h('tr', {}, ['', 'Tarefa', 'Cliente / processo', 'Responsável', 'Entregar até', 'Etapa', ''].map(t => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, l.map(x => h('tr', { class: (x.atrasada ? 'atrasada ' : '') + 'pri-linha-' + (x.prioridade || 'normal'), onclick: () => abrir(x) },
          h('td', { 'data-r': 'Prioridade' }, h('span', { class: 'pri-ponto pri-' + (x.prioridade || 'normal'), title: NOME_PRI[x.prioridade || 'normal'] })),
          h('td', { 'data-r': 'Tarefa' }, h('strong', {}, x.titulo), h('div', { class: 'peq' }, chipTipo(x.categoria), x.repetir ? ' · ↻ ' + x.repetir : ''), progresso(x)),
          h('td', { 'data-r': 'Cliente' }, [x.cliente, x.numero].filter(Boolean).join(' · ') || '—'),
          h('td', { 'data-r': 'Responsável' }, x.responsavel ? nomeDe(x.responsavel) : h('span', { class: 'peq' }, 'ninguém')),
          h('td', { 'data-r': 'Entregar até' }, x.vence_em ? dataBR(x.vence_em) : '—', ' ', x.vence_em && !/protocolado|concluido/.test(x.etapa) ? etiquetaContagem(x.vence_em) : null),
          h('td', { 'data-r': 'Etapa' }, h('span', { class: 'tag mini-tag' }, (r.etapas.find(e => e.id === x.etapa) || {}).nome || x.etapa)),
          h('td', { onclick: ev => ev.stopPropagation() }, acoesItem(x))))))) : h('p', { class: 'caixa peq' }, 'Nenhuma tarefa neste filtro.');
    };
    // ----- 8.6.0 (pedido da usuária: "quase não usamos"): LISTA DO DIA, simples como um caderno -----
    const listaDia = () => {
      const amanha = isoSoma(hoje, 1), semana = isoSoma(hoje, 7);
      const grupos = [
        ['⚠ Atrasadas', x => x.vence_em && x.vence_em < hoje, 'td-atras'],
        ['Hoje', x => x.vence_em === hoje, 'td-hoje'],
        ['Amanhã', x => x.vence_em === amanha, ''],
        ['Próximos 7 dias', x => x.vence_em > amanha && x.vence_em <= semana, ''],
        ['Depois', x => x.vence_em > semana, ''],
        ['Sem data', x => !x.vence_em, '']];
      const feitoRapido = async (x, el) => {
        if (x.tipo === 'prazo') return; // prazo usa o "✓ Conferido" (pergunta quem fez)
        el.classList.add('movendo');
        try { await api('tarefas.mover', { tipo: x.tipo, id: x.id, etapa: 'protocolado' }); el.classList.add('feita'); avisar('Feito! ✓'); await apiFresco('tarefas.listar', {}).catch(() => null); rota(); }
        catch (e) { el.classList.remove('movendo'); avisar(e.message, true); }
      };
      const linha = x => {
        const el = h('li', { class: 'td-item pri-borda-' + (x.prioridade || 'normal') + (x.atrasada ? ' atrasada' : ''), tabindex: 0, onclick: () => abrir(x), onkeydown: ev => { if (ev.key === 'Enter') abrir(x); } });
        const check = x.tipo === 'prazo' ? h('span', { class: 'td-check-wrap', onclick: ev => ev.stopPropagation() }, botaoConferido('prazo', x.id, 'Quem fez este prazo?', null, '✓'))
          : h('button', { type: 'button', class: 'td-check', title: 'Marcar como feito', 'aria-label': 'Marcar como feito: ' + x.titulo, onclick: ev => { ev.stopPropagation(); feitoRapido(x, el); } }, '');
        el.append(check,
          h('div', { class: 'td-txt' },
            h('div', { class: 'td-tit' }, chipTipo(x.categoria, true), ' ', x.titulo, x.prioridade === 'urgente' ? h('span', { class: 'tag mini-tag pri-urgente' }, 'Urgente') : null),
            h('div', { class: 'peq' }, [x.cliente, x.numero, quem !== 'eu' && x.responsavel ? '👤 ' + nomeDe(x.responsavel) : '', (x.checklist || []).length ? `☑ ${(x.checklist || []).filter(i => i.ok).length}/${x.checklist.length}` : ''].filter(Boolean).join(' · '))),
          h('div', { class: 'td-lado', onclick: ev => ev.stopPropagation() },
            x.ato ? botaoWhatsAto(x) : x.wa && MOTIVO_WA[x.wa] ? botaoWhatsTarefa(x) : null,
            x.vence_em ? h('span', { class: 'td-data' }, x.vence_em === hoje ? 'hoje' : dataBR(x.vence_em).slice(0, 5)) : null));
        return el;
      };
      // anotar rápido: o que, para quem, quando
      let tipoMexido = false;
      const selTipo = h('select', { name: 'categoria', 'aria-label': 'Tipo da tarefa', class: 'td-tipo', onchange: () => { tipoMexido = true; } },
        TIPOS_T.filter(t => t[0] !== 'prazo').map(t => h('option', { value: t[0] }, t[1] + ' ' + t[2])));
      selTipo.value = 'outro';
      const fAdd = h('form', { class: 'td-add', novalidate: true },
        h('input', { name: 'titulo', placeholder: 'O que precisa ser feito? (ex.: ligar para a Maria sobre os documentos)', maxlength: 200, 'aria-label': 'Nova tarefa', required: true,
          oninput: ev => { if (!tipoMexido) { const g = adivinharTipo(ev.target.value); if (g) selTipo.value = g; } } }),
        selTipo,
        h('select', { name: 'responsavel', 'aria-label': 'Para quem' }, r.usuarios.map(u => h('option', { value: u.usuario, selected: u.usuario === (quem !== 'eu' && quem !== 'todos' && quem !== 'ninguem' ? quem : eu) }, u.usuario === eu ? 'Para mim' : 'Para ' + u.nome))),
        h('select', { name: 'quando', 'aria-label': 'Quando' }, [['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['semana', 'Esta semana'], ['', 'Sem data']].map(([v, t]) => h('option', { value: v }, t))),
        h('button', { type: 'submit', class: 'btn' }, '+ Anotar'));
      fAdd.addEventListener('submit', async ev => {
        ev.preventDefault();
        const titulo = fAdd.titulo.value.trim(); if (!titulo) { fAdd.titulo.focus(); return; }
        const q = fAdd.quando.value, vence = q === 'hoje' ? hoje : q === 'amanha' ? amanha : q === 'semana' ? isoSoma(hoje, 4) : '';
        fAdd.querySelector('button').disabled = true;
        try { await api('tarefas.salvar', { tarefa: { titulo, categoria: selTipo.value, responsavel: fAdd.responsavel.value, vence_em: vence, prioridade: 'normal', peso: 1 } }); avisar('Anotado ✓'); await apiFresco('tarefas.listar', {}).catch(() => null); rota(); }
        catch (e) { avisar(e.message, true); fAdd.querySelector('button').disabled = false; }
      });
      const blocos = grupos.map(([nome, f, cls], gi) => {
        const l = ordenar(abertos.filter(f));
        if (!l.length) return null;
        if (gi >= 3) { // 8.68: "Próximos 7 dias", "Depois" e "Sem data" ficam recolhidos (abre no clique)
          const d = h('details', { class: 'td-grupo td-recolhido ' + cls }, h('summary', {}, h('h2', {}, nome, h('span', { class: 'seg-n' }, String(l.length)), h('span', { class: 'td-mostrar' }, 'mostrar'))));
          d.addEventListener('toggle', () => { if (d.open && !d.dataset.ok) { d.dataset.ok = '1'; d.append(h('ul', { class: 'td-lista' }, l.slice(0, 60).map(linha))); } });
          return d;
        }
        return h('section', { class: 'td-grupo ' + cls }, h('h2', {}, nome, h('span', { class: 'seg-n' }, String(l.length))), h('ul', { class: 'td-lista' }, l.slice(0, 60).map(linha)));
      }).filter(Boolean);
      const feitasHoje = itens.filter(x => /protocolado|concluido/.test(x.etapa) && diaLocal(x.concluida_em) === hoje);
      const modelos = h('div', { class: 'td-modelos', 'aria-label': 'Modelos de tarefa' }, h('span', { class: 'peq' }, 'Começar por:'),
        TIPOS_T.filter(t => t[3]).map(t => h('button', { type: 'button', class: 'tt-chip tt-' + t[0] + ' tt-bt', onclick: () => { fAdd.titulo.value = t[3]; selTipo.value = t[0]; tipoMexido = true; fAdd.titulo.focus(); } }, t[1] + ' ' + t[2])));
      return h('div', { class: 'td-dia' }, h('section', { class: 'caixa td-anotar' }, fAdd, h('details', { class: 'td-mod' }, h('summary', {}, 'modelos de tarefa'), modelos)),
        blocos.length ? blocos : h('div', { class: 'caixa vazio-t' }, 'Nada pendente aqui. 🎉 Use o campo acima para anotar o que precisa ser feito.'),
        feitasHoje.length ? h('details', { class: 'td-feitas' }, h('summary', {}, `✓ ${feitasHoje.length} feita(s) hoje`), h('ul', { class: 'td-lista' }, feitasHoje.map(x => h('li', { class: 'td-item feita' }, h('span', { class: 'td-check marcado' }, '✓'), h('div', { class: 'td-txt' }, h('div', { class: 'td-tit' }, x.titulo), h('div', { class: 'peq' }, x.concluida_por ? 'feito por ' + nomeDe(x.concluida_por) : '')))))) : null);
    };
    const placar = h('section', { class: 'caixa' }, h('h2', {}, r.todos === false ? 'Meus pontos · últimos 30 dias' : 'Placar da equipe · últimos 30 dias'),
      h('p', { class: 'peq' }, `Cada tarefa entregue no prazo vale os pontos dela; um prazo processual feito até o dia fatal vale ${3}. Entregue atrasada não pontua.`),
      r.pontos.length ? h('div', { class: 'rolar' }, h('table', { class: 'mini-tab placar' }, h('thead', {}, h('tr', {}, ['Pessoa', 'Pontos', 'Entregues', 'No prazo', 'Atrasadas', 'Em aberto', 'Vencidas agora'].map(t => h('th', {}, t)))),
        h('tbody', {}, r.pontos.map(p => h('tr', { onclick: () => mudarQuem(p.usuario) }, h('th', { scope: 'row' }, p.nome), h('td', {}, h('b', {}, String(p.pontos))),
          h('td', {}, String(p.entregues)), h('td', {}, String(p.no_prazo)), h('td', {}, p.atrasadas ? h('span', { class: 'tag urgente' }, String(p.atrasadas)) : '0'),
          h('td', {}, String(p.abertas)), h('td', {}, p.vencidas ? h('span', { class: 'tag urgente' }, String(p.vencidas)) : '0')))))) : h('p', { class: 'peq' }, 'Ainda não há entregas no período.'));
    let cfg = null;
    if (pode.usuarios) {
      const f = h('form', { class: 'campos', novalidate: true },
        campo('pje', 'Prazos novos do PJe (trabalhista) vão para', r.responsaveis.pje, { opcoes: [['', '— ninguém —']].concat(r.usuarios.map(u => [u.usuario, u.nome])) }),
        campo('eproc', 'Prazos novos do eproc (cível e federal) vão para', r.responsaveis.eproc, { opcoes: [['', '— ninguém —']].concat(r.usuarios.map(u => [u.usuario, u.nome])) }),
        campo('inicial', 'Petições iniciais (cliente novo com ação) vão para', r.responsaveis.inicial || '', { opcoes: [['', '— ninguém —']].concat(r.usuarios.map(u => [u.usuario, u.nome])) }),
        campo('secretaria', 'Secretaria (cobrar assinaturas, retomar contato, pedir avaliação)', r.responsaveis.secretaria || '', { opcoes: [['', '— automático: ' + ((r.usuarios.find(u => u.usuario === r.responsaveis.secretaria_auto) || {}).nome || 'ninguém') + ' —']].concat(r.usuarios.map(u => [u.usuario, u.nome])) }),
        campo('avaliacao', 'Link "Pedir avaliações" do perfil do Google', r.responsaveis.avaliacao || '', { tipo: 'url', largo: true, dica: 'No perfil do Google, clique em "Pedir avaliações" e cole aqui o link (g.page/r/…). Sem ele, a mensagem leva o link do mapa.' }),
        h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn sec' }, 'Salvar e distribuir os prazos sem responsável')), h('p', { class: 'erro largo' }));
      aoEnviar(f, async fd => { const x = await api('tarefas.config', { salvar: true, pje: fd.get('pje'), eproc: fd.get('eproc'), inicial: fd.get('inicial'), secretaria: fd.get('secretaria'), avaliacao: fd.get('avaliacao'), padrao: '' }); avisar(`Salvo. ${x.distribuidos} prazo(s) ganharam responsável.`); rota(); });
      cfg = secao('Responsáveis automáticos', () => h('div', {}, h('p', { class: 'peq' }, 'Quando o robô lê uma intimação nova, o prazo já entra no quadro de quem cuida daquele sistema. Cliente que contrata vai para Processos › Petição inicial e a tarefa vai para quem faz as iniciais.'), f), !r.responsaveis.pje && !r.responsaveis.eproc);
    }
    const opQuem = [['eu', 'Minhas'], ['todos', 'Toda a equipe'], ['ninguem', 'Sem responsável']].concat(r.usuarios.filter(u => u.usuario !== eu).map(u => [u.usuario, u.nome]));
    const buscaF = h('form', { class: 'busca-tarefas', role: 'search' }, h('input', { type: 'search', name: 'q', value: busca, placeholder: 'Buscar tarefa, cliente ou nº', 'aria-label': 'Buscar tarefa' }));
    buscaF.addEventListener('submit', ev => { ev.preventDefault(); ir({ q: buscaF.q.value.trim() }); });
    const nHoje = abertos.filter(x => x.vence_em === hoje).length;
    const nFiltros = [tipo, so, pri, cat, busca].filter(Boolean).length + (visao !== 'dia' ? 1 : 0);
    const filtrosAbertos = nFiltros > 0;
    mostrar(
      h('header', { class: 'cab tf-cab' },
        h('div', { class: 'tf-tit' }, h('h1', {}, quem === 'eu' || r.todos === false ? 'Minhas tarefas' : quem === 'todos' ? 'Tarefas da equipe' : quem === 'ninguem' ? 'Tarefas sem responsável' : 'Tarefas de ' + nomeDe(quem)),
          h('span', { class: 'tf-sub' }, `${abertos.length} aberta${abertos.length === 1 ? '' : 's'}`, atrasadas ? ` · ${atrasadas} atrasada${atrasadas === 1 ? '' : 's'}` : '', nHoje ? ` · ${nHoje} para hoje` : '')),
        h('div', { class: 'barra' },
          r.todos === false ? null : h('select', { 'aria-label': 'De quem', class: 'tf-quem', onchange: ev => mudarQuem(ev.target.value) }, opQuem.map(([v, rot]) => h('option', { value: v, selected: quem === v }, rot))),
          h('button', { type: 'button', class: 'btn sec', onclick: () => editarTarefa({ id: '', titulo: '', responsavel: quem === 'eu' || quem === 'todos' || quem === 'ninguem' ? eu : quem, peso: 1, prioridade: 'normal', checklist: [] }, r) }, '+ Tarefa completa'))),
      h('details', { class: 'tf-filtros-d', open: filtrosAbertos }, h('summary', { class: 'btn sec mini' }, 'Filtros' + (nFiltros ? ' (' + nFiltros + ')' : '')),
      h('section', { class: 'painel-busca tarefas-filtros' },
        h('div', { class: 'tf-linha' },
          h('div', { class: 'visoes', role: 'tablist' },
            [['dia', 'Lista do dia'], ['quadro', 'Quadro'], ['lista', 'Tabela']].map(([v, rot]) => h('button', { type: 'button', class: 'visao-bt' + (visao === v ? ' ativo' : ''), onclick: () => { localStorageSet('tarefas_visao86', v); ir({ ver: v }); } }, rot))),
          r.todos === false ? h('span', { class: 'peq' }, 'Aqui ficam só as suas.') : h('div', { class: 'seg-sistema', role: 'group', 'aria-label': 'De quem' },
            opQuem.slice(0, 3).map(([v, rot]) => h('button', { type: 'button', class: 'seg' + (quem === v ? ' ativo' : ''), 'aria-pressed': String(quem === v), onclick: () => mudarQuem(v) }, rot)),
            opQuem.length > 3 ? h('select', { 'aria-label': 'Pessoa', class: 'seg-sel', onchange: ev => mudarQuem(ev.target.value || 'todos') },
              h('option', { value: '' }, 'Pessoa…'), opQuem.slice(3).map(([v, rot]) => h('option', { value: v, selected: quem === v }, rot))) : null),
          buscaF),
        h('div', { class: 'chips' },
          [['', 'Tudo'], ['prazo', 'Só prazos'], ['tarefa', 'Só tarefas']].map(([v, rot]) => h('button', { type: 'button', class: 'chip-filtro' + (tipo === v ? ' ativo' : ''), onclick: () => ir({ tipo: v }) }, rot)),
          [['atrasadas', 'Atrasadas'], ['hoje', 'Para hoje'], ['semana', 'Próximos 7 dias']].map(([v, rot]) => h('button', { type: 'button', class: 'chip-filtro' + (so === v ? ' ativo' : ''), onclick: () => ir({ so: so === v ? '' : v }) }, rot)),
          PRIORIDADES.slice(0, 2).map(([v, rot]) => h('button', { type: 'button', class: 'chip-filtro pri-chip-' + v + (pri === v ? ' ativo' : ''), onclick: () => ir({ pri: pri === v ? '' : v }) }, '⚑ ' + rot))),
        h('div', { class: 'chips tt-filtros' }, h('span', { class: 'peq' }, 'Tipo:'),
          TIPOS_T.map(t => { const n = r.itens.filter(x => !/protocolado|concluido/.test(x.etapa) && (x.categoria || 'outro') === t[0] && (quem === 'todos' || (quem === 'eu' ? x.responsavel === eu : quem === 'ninguem' ? !x.responsavel : x.responsavel === quem))).length;
            return n || cat === t[0] ? h('button', { type: 'button', class: 'tt-chip tt-' + t[0] + ' tt-bt' + (cat === t[0] ? ' ativo' : ''), 'aria-pressed': String(cat === t[0]), onclick: () => ir({ cat: cat === t[0] ? '' : t[0] }) }, t[1] + ' ' + t[2] + ' ', h('b', {}, String(n))) : null; })))),
      visao === 'dia' ? listaDia() : visao === 'lista' ? tabelaLista() : comSetas(h('div', { class: 'quadro-t' }, colunas)),
      visao === 'dia' ? null : placar, cfg);
  }
  function localStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function localStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navegação privada */ } }

  async function editarTarefa(x, r) {
    const novo = !x.id;
    const [clientes, procs] = await Promise.all([api('clientes.listar', {}).catch(() => []), api('processos.listar', {}).catch(() => [])]);
    const caixa = h('dialog', { class: 'dialogo dialogo-tarefa' });
    const rotCli = c => c.nome + (c.cpf_cnpj ? ' · ' + c.cpf_cnpj : '');
    const cliAtual = clientes.find(c => c.id === x.cliente_id);
    const inCli = h('input', { id: 'f-t-cliente', list: 'dl-t-clientes', autocomplete: 'off', placeholder: 'Digite o nome e escolha', value: cliAtual ? rotCli(cliAtual) : '' });
    const inProc = h('input', { id: 'f-t-numero', name: 'numero', list: 'dl-t-procs', autocomplete: 'off', inputmode: 'numeric', placeholder: '0000000-00.0000.0.00.0000', value: x.numero || '' });
    const listaChk = (x.checklist || []).slice();
    const chkLista = h('ul', { class: 'chk-lista' });
    const desenharChk = () => chkLista.replaceChildren(...listaChk.map((c, i) => h('li', { class: c.ok ? 'feito' : '' },
      h('label', {}, h('input', { type: 'checkbox', checked: c.ok, onchange: async ev => {
        c.ok = ev.target.checked; desenharChk();
        if (!novo) { try { await api('tarefas.check', { id: x.id, i, ok: c.ok }); } catch (e) { avisar(e.message, true); } }
      } }), h('span', {}, c.t)),
      h('button', { type: 'button', class: 'link', 'aria-label': 'Tirar item', onclick: () => { listaChk.splice(i, 1); desenharChk(); } }, '×'))));
    desenharChk();
    const inChk = h('input', { placeholder: '+ acrescentar item do checklist (Enter)', 'aria-label': 'Novo item do checklist', maxlength: 140,
      onkeydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); const t = ev.target.value.trim(); if (t) { listaChk.push({ t, ok: false }); ev.target.value = ''; desenharChk(); } } } });
    const historico = h('pre', {}, x.historico || '');
    const inComent = h('input', { placeholder: 'Escreva um comentário para a equipe…', 'aria-label': 'Comentário', maxlength: 600 });
    const form = h('form', { class: 'campos', novalidate: true },
      h('h2', { class: 'largo' }, novo ? 'Nova tarefa' : 'Tarefa'),
      campo('titulo', 'O que precisa ser feito', x.titulo, { obrigatorio: true, largo: true, dica: 'Ex.: Pedir documentos para a cliente, protocolar juntada…' }),
      campo('categoria', 'Tipo da tarefa', x.categoria && x.categoria !== 'prazo' ? x.categoria : (adivinharTipo(x.titulo) || 'outro'), { opcoes: TIPOS_T.filter(t => t[0] !== 'prazo').map(t => [t[0], t[1] + ' ' + t[2]]) }),
      campo('responsavel', 'Responsável', x.responsavel || (novo ? sessao.usuario.usuario : ''), { opcoes: (novo ? [] : [['', '— ninguém —']]).concat(r.usuarios.map(u => [u.usuario, u.nome])), dica: novo ? 'Toda tarefa fica com alguém: escolha quem vai fazer.' : '' }),
      campo('vence_em', 'Entregar até', x.vence_em, { tipo: 'date' }),
      campo('prioridade', 'Prioridade', x.prioridade || 'normal', { opcoes: PRIORIDADES }),
      campo('repetir', 'Repetir', x.repetir || '', { opcoes: [['', 'Não repete'], ['semanal', 'Toda semana'], ['mensal', 'Todo mês']] }),
      h('div', {}, h('label', { for: 'f-t-cliente' }, 'Cliente (opcional)'), inCli, h('datalist', { id: 'dl-t-clientes' }, clientes.map(c => h('option', { value: rotCli(c) })))),
      h('div', {}, h('label', { for: 'f-t-numero' }, 'Processo (opcional)'), inProc, h('datalist', { id: 'dl-t-procs' }, procs.filter(p => p.numero).map(p => h('option', { value: p.numero }, p.cliente_nome || '')))),
      campo('peso', 'Pontos', String(x.peso || 1), { opcoes: [['1', '1 (simples)'], ['2', '2'], ['3', '3 (como um prazo)'], ['5', '5 (peça grande)']] }),
      x.ato ? h('div', { class: 'largo ato-caixa' }, h('span', { class: 'ato-ico' }, x.ato.tipo === 'pericia' ? '🩺' : '⚖'),
        h('div', {}, h('strong', {}, (NOME_ATO[x.ato.tipo] || 'Audiência') + ' em ' + dataBR(x.ato.data) + (x.ato.hora ? ' às ' + x.ato.hora : '')),
          h('div', { class: 'peq' }, [x.cliente, x.numero, x.ato.local].filter(Boolean).join(' · '))),
        botaoWhatsAto(x)) : null,
      x.wa && MOTIVO_WA[x.wa] ? h('div', { class: 'largo' }, botaoWhatsTarefa(x)) : null,
      campo('descricao', 'Detalhes', String(x.descricao || '').replace(/\n?\[(rep|inicial|intim|ato|lembrete|agenda|valor|parado|retomar|assinar|avaliacao|wa|google):[^\]]*\]/g, '').trim(), { area: true, largo: true }),
      h('div', { class: 'largo chk-caixa' }, h('label', {}, 'Checklist'), chkLista, inChk),
      novo ? null : h('div', { class: 'largo coment-caixa' }, h('label', {}, 'Comentários e histórico'),
        h('div', { class: 'barra' }, inComent, botao('Comentar', async () => {
          if (!inComent.value.trim()) return;
          try { const rr = await api('tarefas.comentar', { id: x.id, texto: inComent.value }); historico.textContent = rr.historico; inComent.value = ''; }
          catch (e) { avisar(e.message, true); }
        }, 'sec mini')), historico),
      h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, novo ? 'Criar tarefa' : 'Salvar'),
        !novo && !/protocolado|concluido/.test(x.etapa) ? botaoConferido('tarefa', x.id, 'Quem fez esta tarefa?') : null,
        !novo ? botao('Cancelar a tarefa', async () => { if (!confirm('Cancelar esta tarefa?')) return; await api('tarefas.salvar', { tarefa: { id: x.id, titulo: x.titulo, cancelar: true } }); caixa.close(); avisar('Tarefa cancelada.'); rota(); }, 'sec') : null,
        botao('Fechar', () => caixa.close(), 'sec')),
      h('p', { class: 'erro largo' }));
    aoEnviar(form, async fd => {
      const d = Object.fromEntries(fd.entries());
      const c = clientes.find(c => rotCli(c) === inCli.value);
      d.id = x.id; d.cliente_id = c ? c.id : ''; d.checklist = listaChk;
      if (inChk.value.trim()) d.checklist = listaChk.concat([{ t: inChk.value.trim(), ok: false }]);
      await api('tarefas.salvar', { tarefa: d }); caixa.close(); avisar(novo ? 'Tarefa criada.' : 'Tarefa salva.'); rota();
    });
    caixa.append(form);
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa);
    caixa.showModal();
  }


  /* ---------- caixa e contas a pagar ---------- */

  async function telaCaixa(params) {
    carregando();
    const mes = params.get('mes') || '';
    const r = await api('fin.caixa', { mes });
    const clientes = await api('clientes.listar', {}).catch(() => []);
    const t = r.totais;
    const ir = m => { location.hash = '#/financeiro/caixa' + (m ? '?mes=' + m : ''); };
    const mudaMes = n => { const [a, m] = r.mes.split('-').map(Number); const d = new Date(Date.UTC(a, m - 1 + n, 15)); ir(d.toISOString().slice(0, 7)); };
    const acao = async (d, msg) => { try { await api('fin.despesa.acao', d); avisar(msg); rota(); } catch (e) { avisar(e.message, true); } };
    const SIT = { paga: 'ok', atrasada: 'urgente', 'a pagar': 'atencao' };
    const tabDesp = (lista, vazio) => compacta(tabela(['Vencimento', 'Despesa', 'Categoria', 'Valor', 'Situação', ''], lista, x => [
      h('td', { class: 'num', 'data-r': 'Vencimento' }, dataBR(x.vencimento)),
      h('td', { 'data-r': 'Despesa' }, h('strong', {}, x.descricao), x.recorrente ? h('span', { class: 'tag info' }, 'mensal') : null,
        x.cliente ? h('div', { class: 'peq' }, (x.reembolsavel === 'sim' ? 'cobrar de ' : '') + x.cliente + (x.reembolsado_em ? ' · reembolsado em ' + dataBR(x.reembolsado_em) : '')) : null),
      h('td', { 'data-r': 'Categoria' }, x.categoria === 'A classificar'
        ? (() => { const sc = h('select', { class: 'mini', 'aria-label': 'Categoria', onclick: ev => ev.stopPropagation() }, h('option', { value: '' }, '⚠ classificar…'), r.categorias.filter(c => c !== 'A classificar').map(c => h('option', { value: c }, c)));
            sc.addEventListener('change', async () => { if (!sc.value) return; sc.disabled = true; try { await api('fin.despesa.categoria', { id: x.id, categoria: sc.value }); avisar('Categoria salva. Os próximos PIX para o mesmo nome já entram nela.'); rota(); } catch (e) { sc.disabled = false; avisar(e.message, true); } });
            return sc; })()
        : x.categoria),
      h('td', { class: 'num', 'data-r': 'Valor' }, reais(x.valor_pago || x.valor)),
      h('td', { 'data-r': 'Situação' }, h('span', { class: 'tag ' + (SIT[x.situacao_conta] || '') }, x.situacao_conta), x.pago_em ? h('div', { class: 'peq' }, 'paga em ' + dataBR(x.pago_em)) : null),
      h('td', {}, h('div', { class: 'mini-acoes' },
        !x.pago_em ? h('button', { type: 'button', class: 'btn mini', onclick: ev => { ev.stopPropagation(); acao({ id: x.id, acao: 'pagar' }, 'Despesa paga hoje.'); } }, 'Paguei hoje')
          : h('button', { type: 'button', class: 'btn mini sec', onclick: ev => { ev.stopPropagation(); acao({ id: x.id, acao: 'estornar' }, 'Pagamento desfeito.'); } }, 'Desfazer'),
        x.recorrente && !x.pago_em ? h('button', { type: 'button', class: 'btn mini sec', title: 'Para de lançar esta despesa todo mês', onclick: ev => { ev.stopPropagation(); if (confirm('Encerrar esta despesa mensal (as próximas não pagas somem)?')) acao({ id: x.id, acao: 'cancelar', serie: true }, 'Despesa mensal encerrada.'); } }, 'Encerrar mensal')
          : !x.pago_em ? h('button', { type: 'button', class: 'btn mini sec', onclick: ev => { ev.stopPropagation(); if (confirm('Cancelar esta despesa?')) acao({ id: x.id, acao: 'cancelar' }, 'Despesa cancelada.'); } }, 'Cancelar') : null))
    ], x => editarDespesa(x, r, clientes), vazio));
    const ult = r.fluxo[r.fluxo.length - 1];
    const saldo12 = r.fluxo.reduce((a, f) => a + f.saldo, 0);
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Caixa e contas a pagar'), h('p', {}, 'Entradas (parcelas recebidas) e saídas (despesas pagas) do escritório.')),
        h('div', { class: 'barra' }, h('a', { class: 'btn sec', href: '#/financeiro' }, '← Financeiro'), botao('+ Nova despesa', () => editarDespesa({}, r, clientes)))),
      h('div', { class: 'numeros' },
        h('div', { class: 'numero' }, h('b', {}, reais(ult.entradas)), h('span', {}, 'entrou neste mês')),
        h('div', { class: 'numero' }, h('b', {}, reais(ult.saidas)), h('span', {}, 'saiu neste mês')),
        h('div', { class: 'numero' + (ult.saldo < 0 ? ' destaque' : '') }, h('b', {}, reais(ult.saldo)), h('span', {}, 'saldo do mês')),
        h('div', { class: 'numero' + (t.atrasado ? ' destaque' : '') }, h('b', {}, reais(t.atrasado)), h('span', {}, `contas atrasadas (${r.atrasadas.length})`)),
        h('div', { class: 'numero' }, h('b', {}, reais(t.proximos30)), h('span', {}, 'contas a pagar em 30 dias'))),
      h('section', { class: 'caixa' }, h('h2', {}, 'Últimos 12 meses'), h('p', { class: 'peq' }, `Saldo somado no período: ${reais(saldo12)}.`),
        grafColunas(r.fluxo.map(f => f.mes), [{ nome: 'Entradas', valores: r.fluxo.map(f => f.entradas), cor: 'c-verde' }, { nome: 'Saídas', valores: r.fluxo.map(f => f.saidas), cor: 'c-vermelho' }], { dinheiro: true, titulo: 'Entradas e saídas por mês' }),
        h('h3', { class: 'mt' }, 'Previsão dos próximos 3 meses'),
        h('table', { class: 'mini-tab' }, h('thead', {}, h('tr', {}, ['Mês', 'A receber (parcelas)', 'A pagar (contas)', 'Saldo previsto'].map(x => h('th', {}, x)))),
          h('tbody', {}, r.previsao.map(p => h('tr', {}, h('th', { scope: 'row' }, MES_CURTO(p.mes) + '/' + p.mes.slice(0, 4)), h('td', {}, reais(p.entradas)), h('td', {}, reais(p.saidas)),
            h('td', {}, h('b', { class: p.saldo < 0 ? 'txt-vermelho' : '' }, reais(p.saldo)))))))),
      r.atrasadas.length ? h('div', {}, h('h2', { class: 'mt' }, 'Contas atrasadas'), tabDesp(r.atrasadas, '')) : null,
      h('h2', { class: 'mt' }, 'A pagar nos próximos 30 dias'), tabDesp(r.proximas, 'Nenhuma conta a pagar nos próximos 30 dias.'),
      h('div', { class: 'cab mt' }, h('h2', {}, `Despesas de ${MES_CURTO(r.mes)}/${r.mes.slice(0, 4)}`),
        h('div', { class: 'barra' }, botao('← mês anterior', () => mudaMes(-1), 'sec mini'), botao('próximo mês →', () => mudaMes(1), 'sec mini'))),
      r.porCategoria.length ? grafBarras(r.porCategoria.map(c => ({ nome: c.categoria, valor: c.valor })), { dinheiro: true }) : null,
      tabDesp(r.doMes, 'Nenhuma despesa neste mês.'),
      h('section', { class: 'caixa mt' }, h('h2', {}, 'Custas adiantadas a cobrar dos clientes'),
        h('p', { class: 'peq' }, 'Despesas pagas pelo escritório marcadas "cobrar do cliente" (custas, perícias, diligências) que ainda não voltaram.'),
        r.reembolsar.length ? h('table', { class: 'mini-tab' }, h('tbody', {}, r.reembolsar.map(g => h('tr', {},
          h('th', { scope: 'row' }, g.cliente || 'cliente'), h('td', {}, reais(g.total)), h('td', { class: 'peq' }, g.itens.map(x => x.descricao + ' (' + dataBR(x.pago_em) + ')').join('; ')),
          h('td', {}, h('button', { type: 'button', class: 'btn mini sec', onclick: async () => { for (const x of g.itens) await api('fin.despesa.acao', { id: x.id, acao: 'reembolsado' }); avisar('Marcado como reembolsado.'); rota(); } }, 'Cliente devolveu')))))) : h('p', { class: 'peq' }, 'Nada a cobrar de clientes.')));
  }

  function editarDespesa(x, r, clientes) {
    const novo = !x.id;
    const caixa = h('dialog', { class: 'dialogo' });
    const form = h('form', { class: 'campos', novalidate: true },
      h('h2', { class: 'largo' }, novo ? 'Nova despesa' : 'Despesa'),
      campo('descricao', 'Descrição', x.descricao, { obrigatorio: true, largo: true, dica: 'Ex.: Aluguel da sala, custas iniciais, contador' }),
      campo('categoria', 'Categoria', x.categoria || 'Outros', { opcoes: r.categorias.map(c => [c, c]) }),
      campo('valor', 'Valor (R$)', x.valor ? String(x.valor).replace('.', ',') : '', { obrigatorio: true, modo: 'decimal' }),
      campo('vencimento', 'Vencimento', x.vencimento || hojeISO(), { tipo: 'date', obrigatorio: true }),
      novo ? campo('recorrente', 'Repete', '', { opcoes: [['', 'Só esta vez'], ['mensal', 'Todo mês (despesa fixa)']] }) : null,
      campo('pago_em', 'Paga em (deixe vazio se ainda não pagou)', x.pago_em || '', { tipo: 'date' }),
      campo('forma', 'Forma de pagamento', x.forma || '', { opcoes: [['', '—'], ['Pix', 'Pix'], ['Boleto', 'Boleto'], ['Cartão', 'Cartão'], ['Débito automático', 'Débito automático'], ['Dinheiro', 'Dinheiro'], ['Transferência', 'Transferência']] }),
      campo('reembolsavel', 'Cobrar do cliente depois?', x.reembolsavel || 'nao', { opcoes: [['nao', 'Não, é do escritório'], ['sim', 'Sim (custas/perícia adiantadas)']] }),
      campo('cliente_id', 'Cliente', x.cliente_id || '', { opcoes: [['', '—']].concat(clientes.map(c => [c.id, c.nome])), largo: true }),
      campo('observacoes', 'Observações', x.observacoes, { area: true, largo: true }),
      h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, novo ? 'Lançar despesa' : 'Salvar'), botao('Fechar', () => caixa.close(), 'sec')),
      h('p', { class: 'erro largo' }));
    aoEnviar(form, async fd => {
      const d = Object.fromEntries(fd.entries());
      if (!novo) d.id = x.id;
      await api('fin.despesa.salvar', { despesa: d }); caixa.close(); avisar(novo ? 'Despesa lançada.' : 'Despesa salva.'); rota();
    });
    caixa.append(form);
    caixa.addEventListener('close', () => caixa.remove());
    document.body.append(caixa);
    caixa.showModal();
  }

  /* ---------- relatórios (administração) ---------- */

  /* Cores e ícones de cada tipo de trabalho no relatório da equipe */
  const CAT_EQUIPE = {
    intimacoes: ['📨', '#2f6fd0'], prazos: ['⏱', '#1f8a4c'], iniciais: ['⚖', '#7a4fc0'], whatsapp: ['💬', '#25a35a'],
    tarefas: ['✓', '#c98a12'], conferidos: ['📅', '#1d8a8a'], prazos_novos: ['✎', '#8a8f99'], agenda: ['🗓', '#d0602d'],
    clientes: ['👤', '#b08d57'], processos: ['📁', '#2e5f8a'], documentos: ['📄', '#8a6a37'], financeiro: ['💰', '#4a7a2a'], oks: ['✔', '#16171a']
  };
  const corCat = id => (CAT_EQUIPE[id] || ['•', '#9aa0aa'])[1];
  const icoCat = id => (CAT_EQUIPE[id] || ['•'])[0];
  const CORES_PESSOA = ['#7a4fc0', '#2f6fd0', '#1d8a8a', '#c98a12', '#d0602d', '#1f8a4c', '#b0457a', '#2e5f8a'];

  /** Painel da equipe: o que cada colaborador fez na semana ou no mês. */
  function blocoSemana(sem, per) {
    const caixa = h('section', { class: 'equipe-painel' });
    caixa.append(h('p', { class: 'peq' }, 'Carregando o painel da equipe…'));
    (async () => {
      let r;
      try { r = await api('relatorio.semana', { inicio: sem || '', periodo: per }); }
      catch (e) { caixa.replaceChildren(h('p', { class: 'erro' }, e.message)); return; }
      const nomeCat = Object.fromEntries(r.categorias.map(c => [c.id, c.nome]));
      const ir = mud => { const q = new URLSearchParams({ semana: sem || '', per: per || '', ...mud }); [...q.keys()].forEach(k => { if (!q.get(k)) q.delete(k); }); location.hash = '#/relatorios' + (q.toString() ? '?' + q : ''); };
      const mes = r.periodo === 'mes', dia = r.periodo === 'dia';
      const titPer = dia ? new Date(r.inicio + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }) : mes ? new Date(r.inicio + 'T12:00:00Z').toLocaleDateString('pt-BR', { timeZone: 'UTC', month: 'long', year: 'numeric' }) : `${dataBR(r.inicio)} a ${dataBR(r.fim)}`;
      const soma = id => r.pessoas.reduce((t, p) => t + (p.grupos[id] || 0), 0);
      const total = r.pessoas.reduce((t, p) => t + p.total, 0);
      const maior = Math.max(1, ...r.pessoas.map(p => p.total));
      const catsUsadas = r.categorias.filter(c => soma(c.id));
      const kpi = (id, rot) => h('div', { class: 'eq-kpi' }, h('span', { class: 'eq-kpi-ico', 'data-cor': corCat(id) }, icoCat(id)), h('b', {}, String(soma(id))), h('span', {}, rot));
      const pinta = el => { el.querySelectorAll('[data-cor]').forEach(x => { x.style.setProperty('--c', x.dataset.cor); }); el.querySelectorAll('[data-w]').forEach(x => { x.style.width = x.dataset.w + '%'; }); return el; };
      const barra = p => h('div', { class: 'eq-barra' }, r.categorias.filter(c => p.grupos[c.id]).map(c => h('span', { class: 'eq-seg', 'data-cor': corCat(c.id), 'data-w': String(p.grupos[c.id] * 100 / maior), title: `${c.nome}: ${p.grupos[c.id]}` })));
      const ranking = h('div', { class: 'eq-ranking' }, r.pessoas.map((p, i) => h('div', { class: 'eq-rank-linha' },
        h('span', { class: 'eq-pos' }, p.total ? String(i + 1) + 'º' : '—'),
        h('span', { class: 'eq-av', 'data-cor': CORES_PESSOA[i % CORES_PESSOA.length] }, iniciais(p.nome)),
        h('span', { class: 'eq-rank-nome' }, p.nome),
        barra(p), h('b', { class: 'eq-rank-n' }, String(p.total)))));
      const porDia = itens => { const g = {}; itens.forEach(x => { const d = new Date(x.quando).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }); (g[d] = g[d] || []).push(x); }); return Object.entries(g); };
      const cartao = (p, i) => h('article', { class: 'eq-card' + (p.total ? '' : ' parado') },
        h('header', { class: 'eq-card-cab', 'data-cor': CORES_PESSOA[i % CORES_PESSOA.length] },
          h('span', { class: 'eq-av grande', 'data-cor': CORES_PESSOA[i % CORES_PESSOA.length] }, iniciais(p.nome)),
          h('div', {}, h('strong', {}, p.nome), h('div', { class: 'peq' }, p.perfil || '')),
          h('div', { class: 'eq-card-total' }, h('b', {}, String(p.total)), h('span', {}, 'ações'))),
        p.total ? h('div', { class: 'eq-tiles' }, r.categorias.filter(c => p.grupos[c.id]).map(c => h('div', { class: 'eq-tile', 'data-cor': corCat(c.id) },
          h('span', { class: 'eq-tile-ico' }, icoCat(c.id)), h('b', {}, String(p.grupos[c.id])), h('span', {}, c.nome))))
          : h('p', { class: 'peq eq-nada' }, 'Nada registrado neste período.'),
        p.itens.length ? h('details', { class: 'eq-linha-tempo' }, h('summary', {}, `Ver tudo o que fez (${p.itens.length})`),
          porDia(p.itens).map(([dia, xs]) => h('div', { class: 'eq-dia' }, h('div', { class: 'eq-dia-tit' }, dia),
            h('ul', {}, xs.map(x => h('li', {}, h('time', {}, new Date(x.quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })),
              h('span', { class: 'eq-ponto', 'data-cor': corCat(x.cat) }), h('span', { class: 'eq-item-cat' }, nomeCat[x.cat] || x.acao), h('span', { class: 'eq-item-txt' }, x.texto))))))) : null);
      caixa.replaceChildren(pinta(h('div', {},
        h('div', { class: 'eq-topo' },
          h('div', {}, h('span', { class: 'carteira-kicker' }, 'Equipe'), h('h2', {}, 'O que cada colaborador fez'), h('p', {}, titPer + ' · tudo o que foi conferido, avisado e cadastrado no painel')),
          h('div', { class: 'eq-controles' },
            h('div', { class: 'visoes' }, h('button', { type: 'button', class: 'visao-bt' + (dia ? ' ativo' : ''), onclick: () => ir({ per: 'dia', semana: '' }) }, 'Dia'), h('button', { type: 'button', class: 'visao-bt' + (!mes && !dia ? ' ativo' : ''), onclick: () => ir({ per: '', semana: '' }) }, 'Semana'),
              h('button', { type: 'button', class: 'visao-bt' + (mes ? ' ativo' : ''), onclick: () => ir({ per: 'mes', semana: '' }) }, 'Mês')),
            h('div', { class: 'barra' }, botao('◀', () => ir({ semana: r.anterior }), 'sec mini'), r.proxima ? botao('▶', () => ir({ semana: r.proxima }), 'sec mini') : null,
              sem ? botao(dia ? 'Hoje' : mes ? 'Este mês' : 'Esta semana', () => ir({ semana: '' }), 'sec mini') : null))),
        h('div', { class: 'eq-kpis' },
          h('div', { class: 'eq-kpi total' }, h('b', {}, String(total)), h('span', {}, 'ações da equipe')),
          kpi('intimacoes', 'intimações conferidas'), kpi('prazos', 'prazos feitos'), kpi('iniciais', 'petições iniciais'), kpi('whatsapp', 'clientes avisados'),
          r.aguardando ? h('a', { class: 'eq-kpi alerta', href: '#/prazos' }, h('b', {}, String(r.aguardando)), h('span', {}, 'esperando o seu OK')) : null),
        // 8.62: números do próprio trabalho de cada pessoa (intimações e tempo para resolver, prazos e tarefas dentro do prazo, horas)
        r.pessoas.some(p => p.metricas) ? h('div', { class: 'eq-bloco eq-numeros' }, h('h3', {}, 'Números de cada pessoa'),
          h('div', { class: 'mini-tab-wrap' }, h('table', { class: 'tabela compacta mini-tab' },
            h('thead', {}, h('tr', {}, ['Pessoa', 'Intimações resolvidas', 'Tempo médio até resolver', 'Prazos cumpridos', 'Tarefas feitas', 'Horas lançadas'].map(t => h('th', {}, t)))),
            h('tbody', {}, r.pessoas.filter(p => p.metricas).map(p => { const m = p.metricas, pc = (a, t) => t ? Math.round(a * 100 / t) + '% no prazo' : '';
              const tm = m.tempo_medio_h === null ? '—' : m.tempo_medio_h < 24 ? m.tempo_medio_h.toFixed(1).replace('.', ',') + ' h' : (m.tempo_medio_h / 24).toFixed(1).replace('.', ',') + ' dias';
              return h('tr', {}, h('td', {}, h('b', {}, p.nome)), h('td', { class: 'num' }, String(m.intimacoes)), h('td', { class: 'num' }, tm),
                h('td', { class: 'num' }, String(m.prazos), m.prazos ? h('small', { class: 'peq' }, ' · ' + pc(m.prazos_no_prazo, m.prazos)) : null),
                h('td', { class: 'num' }, String(m.tarefas), m.tarefas ? h('small', { class: 'peq' }, ' · ' + pc(m.tarefas_no_prazo, m.tarefas)) : null),
                h('td', { class: 'num' }, m.horas_min ? Math.floor(m.horas_min / 60) + 'h' + String(m.horas_min % 60).padStart(2, '0') : '—')); }))))) : null,
        total ? h('div', { class: 'eq-bloco' }, h('h3', {}, 'Ranking do período'), ranking,
          h('div', { class: 'eq-legenda' }, catsUsadas.map(c => h('span', {}, h('span', { class: 'eq-ponto', 'data-cor': corCat(c.id) }), c.nome)))) : null,
        h('div', { class: 'eq-cards' }, r.pessoas.map(cartao)))));
    })();
    return caixa;
  }

  /** 8.22: indicadores de produtividade — mês × mês anterior, escritório e por pessoa, e a situação de hoje. */
  function blocoIndicadores(mesSel) {
    const box = h('section', { class: 'caixa ind-caixa' }, h('p', { class: 'peq' }, 'Calculando os indicadores…'));
    api('indicadores.mes', mesSel ? { mes: mesSel } : {}).then(r => {
      const a = r.agora, b = r.antes, hj = r.hoje;
      const pc = (x, t) => t ? Math.round(x * 100 / t) : null;
      const seta = (v, w, melhorMaior = true) => { if (v === null || w === null || v === w) return h('span', { class: 'ind-var' }, '='); const sobe = v > w; return h('span', { class: 'ind-var ' + (sobe === melhorMaior ? 'bom' : 'ruim') }, (sobe ? '▲ ' : '▼ ') + Math.abs(Math.round((v - w) * 10) / 10)); };
      const kpi = (rot, v, w, suf, melhorMaior, dica) => h('div', { class: 'ind-kpi', title: dica || '' }, h('span', { class: 'ind-rot' }, rot), h('b', {}, v === null ? '—' : v + (suf || '')), seta(v, w, melhorMaior), h('span', { class: 'ind-ant' }, 'mês anterior: ' + (w === null ? '—' : w + (suf || ''))));
      const nomeMes = m => new Date(m + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      box.replaceChildren(
        h('h2', {}, '📊 Indicadores de ' + nomeMes(r.mes)),
        h('div', { class: 'ind-grade' },
          kpi('Prazos cumpridos', a.prazos, b.prazos, '', true),
          kpi('Prazos no prazo', pc(a.prazosNoPrazo, a.prazos), pc(b.prazosNoPrazo, b.prazos), '%', true, 'Cumpridos até a data fatal'),
          kpi('Folga média antes do fatal', a.folgaMedia, b.folgaMedia, ' dias', true),
          kpi('Tarefas feitas', a.tarefas, b.tarefas, '', true),
          kpi('Tarefas no prazo', pc(a.tarefasNoPrazo, a.tarefas), pc(b.tarefasNoPrazo, b.tarefas), '%', true),
          kpi('Intimações tratadas', a.intimacoesFeitas, b.intimacoesFeitas, '', true),
          kpi('Dias até tratar a intimação', a.diasIntimacao, b.diasIntimacao, '', false, 'Do recebimento ao "Conferido"'),
          kpi('Clientes novos', a.clientesNovos, b.clientesNovos, '', true),
          kpi('Contratos assinados', a.contratos, b.contratos, '', true),
          sessao.usuario.pode.ocultarValores ? null : kpi('Recebido', Math.round(a.recebido), Math.round(b.recebido), '', true)),
        h('h3', {}, 'Agora'),
        h('div', { class: 'ind-grade ind-hoje' },
          h('a', { class: 'ind-kpi' + (hj.prazosVencidos ? ' alerta' : ''), href: '#/prazos' }, h('span', { class: 'ind-rot' }, 'Prazos vencidos em aberto'), h('b', {}, String(hj.prazosVencidos))),
          h('a', { class: 'ind-kpi' + (hj.prazosSemResp ? ' alerta' : ''), href: '#/prazos' }, h('span', { class: 'ind-rot' }, 'Prazos sem responsável'), h('b', {}, String(hj.prazosSemResp))),
          h('a', { class: 'ind-kpi' + (hj.prazosConferir ? ' alerta' : ''), href: '#/prazos?fila=conferir' }, h('span', { class: 'ind-rot' }, 'Prazos para conferir no tribunal'), h('b', {}, String(hj.prazosConferir))),
          h('a', { class: 'ind-kpi', href: '#/processos' }, h('span', { class: 'ind-rot' }, 'Processos ativos'), h('b', {}, String(hj.processosAtivos)), h('span', { class: 'ind-ant' }, hj.processosParados + ' parados há 60+ dias')),
          sessao.usuario.pode.ocultarValores ? null : h('a', { class: 'ind-kpi' + (hj.inadimplencia > 20 ? ' alerta' : ''), href: '#/financeiro?ver=atraso' }, h('span', { class: 'ind-rot' }, 'Inadimplência'), h('b', {}, hj.inadimplencia + '%'), h('span', { class: 'ind-ant' }, 'vencido ÷ (vencido + 30 dias)'))),
        a.pessoas.length ? h('div', {}, h('h3', {}, 'Por pessoa'), tabela(['Pessoa', 'Prazos', 'No prazo', 'Tarefas', 'No prazo', 'Intimações', 'Tarefas atrasadas agora'], a.pessoas, p => {
          const atr = (hj.tarefasAtrasadas.find(x => x.nome === p.nome) || {}).n || 0;
          return [h('td', {}, h('strong', {}, p.nome)), h('td', { class: 'num' }, String(p.prazos)), h('td', { class: 'num' }, p.prazos ? pc(p.prazos_no_prazo, p.prazos) + '%' : '—'),
            h('td', { class: 'num' }, String(p.tarefas)), h('td', { class: 'num' }, p.tarefas ? pc(p.tarefas_no_prazo, p.tarefas) + '%' : '—'), h('td', { class: 'num' }, String(p.intimacoes)),
            h('td', { class: 'num' }, atr ? h('span', { class: 'tag urgente' }, String(atr)) : '0')];
        }, () => {}, '')) : null);
    }).catch(e => box.replaceChildren(h('p', { class: 'erro' }, e.message)));
    return box;
  }
  const pode_usuarios = () => !!(sessao && sessao.usuario.pode.usuarios);
  async function telaRelatorios(params) {
    carregando();
    const mesSel = params && /^\d{4}-\d{2}$/.test(params.get('mes') || '') ? params.get('mes') : '';
    const r = await api('relatorio.geral', mesSel ? { mes: mesSel } : {});
    const sem = params && /^\d{4}-\d{2}-\d{2}$/.test(params.get('semana') || '') ? params.get('semana') : '';
    const per = params && /^(mes|dia)$/.test(params.get('per') || '') ? params.get('per') : '';
    const soma = a => a.reduce((x, y) => x + y, 0);
    const pct = r.percentualNoPrazo;
    const cartaoG = (titulo, sub, corpo) => h('section', { class: 'caixa rel-cartao' }, h('h2', {}, titulo), sub ? h('p', { class: 'peq' }, sub) : null, corpo);
    const pctMes = r.prazosEntregues.map((n, i) => n ? Math.round(r.prazosNoPrazo[i] * 100 / n) : 0);
    const produtividade = () => h('section', { class: 'caixa' }, h('h2', {}, `Produtividade por pessoa · últimos ${r.diasProdutividade} dias`),
        r.produtividade.length ? h('div', { class: 'rolar' }, h('table', { class: 'mini-tab placar' }, h('thead', {}, h('tr', {}, ['Pessoa', 'Pontos', 'Entregues', 'No prazo', 'Atrasadas', 'Em aberto', 'Vencidas agora'].map(t => h('th', {}, t)))),
          h('tbody', {}, r.produtividade.map(p => h('tr', {}, h('th', { scope: 'row' }, p.nome), h('td', {}, h('b', {}, String(p.pontos))), h('td', {}, String(p.entregues)),
            h('td', {}, String(p.no_prazo) + (p.entregues ? ` (${Math.round(p.no_prazo * 100 / p.entregues)}%)` : '')), h('td', {}, String(p.atrasadas)), h('td', {}, String(p.abertas)), h('td', {}, String(p.vencidas)))))))
          : h('p', { class: 'peq' }, 'Ainda não há tarefas ou prazos entregues no período.'));
    // 8.24 (pedido da usuária: "relatório com muita informação"): EQUIPE fica numa página própria (menu do nome › Equipe)
    if (params && params.get('ver') === 'equipe') {
      mostrar(h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Equipe'), h('p', {}, 'O que cada pessoa fez: conferidos, prazos, tarefas, avisos ao cliente, documentos.'))),
        blocoSemana(sem, per), produtividade());
      return;
    }
    const iMes = mesSel && r.meses.includes(mesSel) ? r.meses.indexOf(mesSel) : r.meses.length - 1;
    const mesRef = r.meses[iMes], nomeMes0 = new Date(mesRef + '-15T12:00:00Z').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), nomeMes = nomeMes0.charAt(0).toUpperCase() + nomeMes0.slice(1);
    const irMes = d => { const i = iMes + d; if (i < 0 || i >= r.meses.length) return null; return '#/relatorios?mes=' + r.meses[i]; };
    const ativos = soma(r.porArea.map(a => a.ativos || 0));
    const resultado = (r.entradas[iMes] || 0) - (r.saidas[iMes] || 0);
    const n = (rot, valor, sub, cls) => h('div', { class: 'rel-n ' + (cls || '') }, h('small', {}, rot), h('b', {}, valor), sub ? h('span', {}, sub) : null);
    const ant = i => (i > 0 ? i - 1 : null);
    const comp = (arr, fmt) => ant(iMes) === null ? '' : 'mês anterior: ' + (fmt ? fmt(arr[iMes - 1] || 0) : String(arr[iMes - 1] || 0));
    const detalhes = h('details', { class: 'caixa rel-detalhes' }, h('summary', {}, 'Ver todos os gráficos e indicadores'),
      blocoIndicadores(mesSel), blocoResultados(r),
      h('div', { class: 'rel-grade' },
        r.contratosFechados ? cartaoG('Contratos fechados (assinados) por mês', 'Procuração/contrato marcados "✓ Assinado".', grafColunas(r.meses, [{ nome: 'Contratos fechados', valores: r.contratosFechados, cor: 'c-verde' }])) : null,
        r.processosFinalizados ? cartaoG('Processos finalizados por mês', 'Arquivados / encerrados (pela última movimentação).', grafColunas(r.meses, [{ nome: 'Finalizados', valores: r.processosFinalizados, cor: 'c-tinta' }])) : null,
        cartaoG('Clientes novos por mês', null, grafColunas(r.meses, [{ nome: 'Clientes novos', valores: r.clientesNovos, cor: 'c-azul' }])),
        cartaoG('Processos novos por mês', r.areasNovas.length ? 'Por área: ' + r.areasNovas.map(a => `${a.area} ${a.n}`).join(' · ') : null, grafColunas(r.meses, [{ nome: 'Processos novos', valores: r.processosNovos, cor: 'c-tinta' }])),
        cartaoG('Receita × despesas', 'Parcelas recebidas e despesas pagas.', grafColunas(r.meses, [{ nome: 'Entradas', valores: r.entradas, cor: 'c-verde' }, { nome: 'Saídas', valores: r.saidas, cor: 'c-vermelho' }], { dinheiro: true })),
        cartaoG('Prazos entregues e % no prazo', pctMes.some(Boolean) ? '% no prazo por mês: ' + r.meses.map((m, i) => r.prazosEntregues[i] ? `${MES_CURTO(m)} ${pctMes[i]}%` : null).filter(Boolean).join(' · ') : null,
          grafColunas(r.meses, [{ nome: 'Entregues', valores: r.prazosEntregues, cor: 'c-tinta' }, { nome: 'No prazo', valores: r.prazosNoPrazo, cor: 'c-verde' }])),
        cartaoG('Intimações recebidas por mês', null, grafColunas(r.meses, [{ nome: 'Intimações', valores: r.intimacoes, cor: 'c-azul' }])),
        cartaoG('Processos por área', 'Processos ativos; passe o mouse para ver a porcentagem.', grafRosca(r.porArea.slice(0, 10).map(a => ({ nome: a.area, valor: a.ativos })), { rotulo: 'ativos', titulo: 'Processos por área' })),
        r.porFase ? cartaoG('Processos por fase', 'Ativos. Clique para abrir em Processos.', grafRosca(Object.keys(FASES).map(f => ({ nome: FASES[f], valor: r.porFase[f] || 0, cor: CORES_FASE[f], ir: () => { location.hash = '#/processos?fase=' + f; } })), { rotulo: 'ativos', titulo: 'Processos por fase' })) : null,
        r.porTribunal ? cartaoG('Processos por tribunal', 'Ativos.', grafRosca(r.porTribunal.slice(0, 8).map(t => ({ nome: t.tribunal, valor: t.n, ir: () => { location.hash = '#/processos?trib=' + encodeURIComponent(t.tribunal); } })), { rotulo: 'ativos', titulo: 'Processos por tribunal' })) : null,
        cartaoG('Arquivados por área', null, grafRosca(r.porArea.slice(0, 10).map(a => ({ nome: a.area, valor: a.arquivados })), { rotulo: 'arquivados', titulo: 'Arquivados por área', vazio: 'Nenhum arquivado.' }))));
    mostrar(
      h('div', { class: 'cab rel-cab' }, h('div', {}, h('h1', {}, 'Relatórios'), h('p', {}, 'Clientes e processos importados (GEA, Gmail antigo) não contam como novos.')),
        h('div', { class: 'rel-mes' }, irMes(-1) ? h('a', { class: 'btn sec mini', href: irMes(-1), 'aria-label': 'Mês anterior' }, '‹') : null, h('b', {}, nomeMes), irMes(1) ? h('a', { class: 'btn sec mini', href: irMes(1), 'aria-label': 'Próximo mês' }, '›') : null)),
      h('section', { class: 'rel-nums' },
        n('Recebido', reais(r.entradas[iMes] || 0), comp(r.entradas, reais), 'ok'),
        n('Resultado (entradas − saídas)', reais(resultado), 'saídas: ' + reais(r.saidas[iMes] || 0), resultado < 0 ? 'ruim' : ''),
        n('Clientes novos', String(r.clientesNovos[iMes] || 0), comp(r.clientesNovos)),
        n('Contratos fechados', String((r.contratosFechados || [])[iMes] || 0), r.contratosFechados ? comp(r.contratosFechados) : ''),
        n('Prazos cumpridos no prazo', r.prazosEntregues[iMes] ? pctMes[iMes] + '%' : '—', `${r.prazosEntregues[iMes] || 0} entregue(s)` + (r.prazosVencidosAbertos ? ` · ${r.prazosVencidosAbertos} vencido(s) sem baixa` : ''), r.prazosEntregues[iMes] && pctMes[iMes] < 90 ? 'ruim' : ''),
        n('Processos ativos', String(ativos), `${soma(r.processosNovos)} novos em 12 meses`)),
      // 8.37 (pedido da usuária: "desempenho de cada pessoa, recebido do mês, funil"): equipe do mês e funil do CRM, em gráficos
      (() => {
        const box = h('div', { class: 'rel-grade rel-dois' });
        const eq = cartaoG('Desempenho de cada pessoa', 'Mês atual · o que cada um registrou (conferidos, prazos, tarefas, avisos, documentos).', h('p', { class: 'peq' }, 'Carregando…'));
        const fu = cartaoG('Funil do CRM', 'Onde estão os contatos agora · entraram e fecharam no mês.', h('p', { class: 'peq' }, 'Carregando…'));
        box.append(eq, fu);
        api('relatorio.semana', { per: 'mes' }).then(rs => {
          const ps = (rs.pessoas || []).filter(x => x.total).slice(0, 10);
          const cat = id => ((rs.categorias || []).find(c => c.id === id) || {}).nome || id;
          eq.replaceChildren(h('h2', {}, 'Desempenho de cada pessoa'), h('p', { class: 'peq' }, 'Mês atual · o que cada um registrou no painel.'),
            ps.length ? grafCols(ps.map(x => ({ nome: primeiroNome(x.nome), valor: x.total, extra: Object.entries(x.grupos).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${v} ${cat(k)}`.toLowerCase()).join(' · ') })))
              : h('p', { class: 'peq' }, 'Ninguém registrou trabalho neste mês ainda.'),
            h('a', { class: 'md-mais', href: '#/relatorios?ver=equipe' }, 'ver por semana e por dia →'));
        }).catch(() => eq.remove());
        api('crm.listar', {}).then(cr => {
          const leads = cr.leads || [], et = cr.etapas || [], mesA = hojeISO().slice(0, 7);
          const conta = {}; leads.forEach(l => { conta[l.etapa] = (conta[l.etapa] || 0) + 1; });
          const novos = leads.filter(l => String(l.criado_em || '').slice(0, 7) === mesA).length;
          const ganhos = leads.filter(l => l.etapa === 'ganho' && String(l.atualizado_em || '').slice(0, 7) === mesA).length;
          const max = Math.max(1, ...et.map(e => conta[e[0]] || 0));
          fu.replaceChildren(h('h2', {}, 'Funil do CRM'),
            h('div', { class: 'rel-funil-nums' }, h('span', {}, h('b', {}, String(novos)), ' contatos novos no mês'), h('span', {}, h('b', {}, String(ganhos)), ' contratos fechados no mês'),
              cr.metricas && cr.metricas.conversao != null ? h('span', {}, h('b', {}, cr.metricas.conversao + '%'), ' de fechamento (180 dias)') : null),
            h('ul', { class: 'rel-funil' }, et.map(([id, nome]) => { const li = h('li', {}, h('span', {}, nome), h('i', {}, h('em')), h('b', {}, String(conta[id] || 0)));
              li.querySelector('em').style.setProperty('width', Math.max(2, (conta[id] || 0) * 100 / max) + '%'); li.querySelector('em').style.setProperty('background', id === 'ganho' ? '#3D7A55' : id === 'perdido' ? '#B9B1A4' : '#C9A46A'); return li; })),
            h('a', { class: 'md-mais', href: '#/crm' }, 'abrir o CRM →'));
        }).catch(() => fu.remove());
        return pode_usuarios() ? box : null;
      })(),
      h('div', { class: 'rel-grade rel-dois' },
        cartaoG('Entradas × saídas', 'Últimos 12 meses.', grafColunas(r.meses, [{ nome: 'Entradas', valores: r.entradas, cor: 'c-verde' }, { nome: 'Saídas', valores: r.saidas, cor: 'c-vermelho' }], { dinheiro: true })),
        cartaoG('Clientes novos e contratos fechados', 'Últimos 12 meses.', grafColunas(r.meses, [{ nome: 'Clientes novos', valores: r.clientesNovos, cor: 'c-azul' }].concat(r.contratosFechados ? [{ nome: 'Contratos fechados', valores: r.contratosFechados, cor: 'c-verde' }] : [])))),
      detalhes);
  }

  /* ---------- Organizar cadastros (8.7.0): processos sem cliente e cadastros para completar ---------- */
  async function telaOrganizar(params) {
    carregando();
    const ver = ['cadastros', 'lado'].includes(params.get('ver')) ? params.get('ver') : 'processos';
    const q = semAcentoG(params.get('q') || '');
    const [r, clis] = await Promise.all([api('organizar.listar', {}), api('clientes.listar', {})]);
    const ir = mud => { const u = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => { if (v) u.set(k, v); else u.delete(k); }); location.hash = '#/organizar?' + u; };
    const ligar = async (el, dados, msg) => { el.querySelectorAll('button,select,input').forEach(b => { b.disabled = true; });
      try { await api('organizar.ligar', dados); el.classList.add('feita'); el.replaceChildren(h('span', { class: 'tag ok' }, '✓ ' + msg)); } catch (e) { avisar(e.message, true); el.querySelectorAll('button,select,input').forEach(b => { b.disabled = false; }); } };
    const linhaProc = x => {
      const el = h('li', { class: 'org-item' });
      const busca = h('input', { type: 'search', placeholder: 'Procurar outro cliente…', list: 'org-clis', 'aria-label': 'Procurar cliente' });
      el.append(h('div', { class: 'org-txt' }, h('a', { href: '#/processo/' + x.id }, h('strong', {}, x.numero)), h('div', { class: 'peq' }, [x.area, x.orgao, x.contra ? 'contra ' + x.contra : ''].filter(Boolean).join(' · ')),
          x.nome ? h('div', {}, 'Nome no aviso do tribunal: ', h('b', {}, x.nome)) : h('div', { class: 'peq' }, x.sigilo ? 'Processo em sigilo: abra no tribunal para ver o nome.' : 'O aviso não trouxe o nome do cliente.')),
        h('div', { class: 'org-acoes' },
          x.sugestoes.map(c => h('button', { type: 'button', class: 'btn mini', title: c.motivo, onclick: () => ligar(el, { processo_id: x.id, cliente_id: c.id }, 'ligado a ' + c.nome) }, 'Ligar a ' + c.nome + (c.motivo === 'nome parecido' ? ' (parecido)' : ''))),
          x.nome && !x.sugestoes.some(c => c.motivo === 'mesmo nome') ? h('button', { type: 'button', class: 'btn mini sec', onclick: () => ligar(el, { processo_id: x.id, criar: true, nome: x.nome }, 'cadastro criado: ' + x.nome) }, '+ Criar cadastro "' + x.nome + '"') : null,
          h('span', { class: 'org-busca' }, busca, h('button', { type: 'button', class: 'btn mini sec', onclick: () => { const c = clis.find(y => y.nome === busca.value); if (!c) { avisar('Escolha um cliente da lista.', true); return; } ligar(el, { processo_id: x.id, cliente_id: c.id }, 'ligado a ' + c.nome); } }, 'Ligar'))));
      return el;
    };
    const pedirDados = x => { let tel = telefoneWhats(x.telefone || ''); if (!tel) return null; if (tel.length <= 11) tel = '55' + tel;
      const nome = nomeProprioJS(primeiroNome(x.nome));
      const msg = `Olá, ${nome}! Aqui é do escritório ${NOME_ESC()}. Estamos atualizando os cadastros para manter você sempre informado(a) sobre o seu processo. Pode nos enviar, por favor: ${x.falta.filter(f => f !== 'telefone').join(', ')}? Obrigado!`;
      return 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg); };
    const linhaCad = x => h('li', { class: 'org-item' },
      h('div', { class: 'org-txt' }, h('a', { href: '#/cliente/' + x.id }, h('strong', {}, x.nome)), h('div', { class: 'peq' }, 'Falta: ' + x.falta.join(', ') + (x.processos ? ` · ${x.processos} processo(s) ativo(s)` : ''))),
      h('div', { class: 'org-acoes' }, pedirDados(x) && x.falta.some(f => f !== 'telefone') ? h('a', { class: 'btn mini wa', href: pedirDados(x), target: '_blank', rel: 'noopener noreferrer', onclick: () => registrarWhats({ cliente: x.nome }, 'pedir dados do cadastro') }, 'Pedir no WhatsApp')
        : !x.telefone ? h('span', { class: 'tag atencao' }, 'sem telefone: procure no processo ou na pasta') : null,
        h('a', { class: 'btn mini sec', href: '#/cliente/' + x.id }, 'Completar')));
    // 8.82: a Dra. é advogada de OUTRA parte (levantamento dos procuradores): trocar o cliente ou dizer que está certo
    const linhaLado = x => {
      const el = h('li', { class: 'org-item' });
      const polo = /ativo/.test(x.polo) ? 'ativo' : /passivo/.test(x.polo) ? 'passivo' : '';
      const sug = (x.sugestoes || []).find(c => c.motivo === 'mesmo nome') || (x.sugestoes || [])[0];
      const ok = async () => { el.querySelectorAll('button').forEach(b => { b.disabled = true; });
        try { await api('organizar.ladoOk', { numero: x.numero }); el.classList.add('feita'); el.replaceChildren(h('span', { class: 'tag ok' }, '✓ ' + x.numero + ': o cadastro está certo')); } catch (e) { avisar(e.message, true); el.querySelectorAll('button').forEach(b => { b.disabled = false; }); } };
      el.append(h('div', { class: 'org-txt' }, h('a', { href: '#/processo/' + x.id }, h('strong', {}, x.numero)), h('div', { class: 'peq' }, [x.area, x.orgao].filter(Boolean).join(' · ')),
          h('div', {}, 'O tribunal mostra a Dra. como advogada de ', h('b', {}, x.nossa), x.papel ? ' (' + x.papel + ')' : '', x.outras && x.outras.length ? ' e de ' + x.outras.join(', ') : ''),
          h('div', { class: 'peq' }, 'No painel o cliente é ', h('b', {}, x.cliente), '. Fonte: ' + (x.fonte || 'texto do tribunal') + '.')),
        h('div', { class: 'org-acoes' },
          sug ? h('button', { type: 'button', class: 'btn mini', onclick: () => ligar(el, { processo_id: x.id, cliente_id: sug.id, polo }, 'cliente trocado para ' + sug.nome) }, 'Trocar para ' + sug.nome + (sug.motivo === 'nome parecido' ? ' (parecido)' : ''))
            : h('button', { type: 'button', class: 'btn mini', onclick: () => ligar(el, { processo_id: x.id, criar: true, nome: x.nossa, polo }, 'cadastro criado: ' + x.nossa) }, '+ Criar "' + x.nossa + '" e trocar'),
          h('button', { type: 'button', class: 'btn mini sec', onclick: ok }, 'Está certo')));
      return el;
    };
    const lados = (r.lado || []).filter(x => !q || semAcentoG([x.numero, x.nossa, x.cliente].join(' ')).includes(q));
    const procs = r.semCliente.filter(x => !q || semAcentoG([x.numero, x.nome, x.contra, x.orgao].join(' ')).includes(q));
    const cads = r.incompletos.filter(x => !q || semAcentoG([x.nome, x.falta.join(' ')].join(' ')).includes(q));
    const bq = h('form', { class: 'busca-tarefas', role: 'search' }, h('input', { type: 'search', name: 'q', value: params.get('q') || '', placeholder: 'Buscar nome ou nº', 'aria-label': 'Buscar' }));
    bq.addEventListener('submit', ev => { ev.preventDefault(); ir({ q: bq.q.value.trim() }); });
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, '🔧 Organizar cadastros'), h('p', {}, 'Processo sem cliente não recebe aviso de audiência nem WhatsApp. Cadastro completo evita retrabalho.')),
        h('a', { class: 'btn sec', href: '#/clientes' }, 'Voltar')),
      h('div', { class: 'tf-linha' }, h('div', { class: 'visoes', role: 'tablist' },
        h('button', { type: 'button', class: 'visao-bt' + (ver === 'processos' ? ' ativo' : ''), onclick: () => ir({ ver: '' }) }, `Processos sem cliente (${r.totalSemCliente})`),
        h('button', { type: 'button', class: 'visao-bt' + (ver === 'cadastros' ? ' ativo' : ''), onclick: () => ir({ ver: 'cadastros' }) }, `Cadastros para completar (${r.totalIncompletos})`),
        r.totalLado ? h('button', { type: 'button', class: 'visao-bt' + (ver === 'lado' ? ' ativo' : ''), onclick: () => ir({ ver: 'lado' }) }, `Cliente do lado errado? (${r.totalLado})`) : null), bq),
      h('datalist', { id: 'org-clis' }, clis.slice(0, 3000).map(c => h('option', { value: c.nome }))),
      ver === 'lado'
        ? h('section', { class: 'caixa' }, h('p', { class: 'peq' }, 'Nestes processos o tribunal mostra a Dra. como advogada de uma parte e o painel tem OUTRA pessoa como cliente. As publicações do DJEN já são lidas pelo lado certo (a parte com a Dra. como advogada); acerte o cadastro para os avisos ao cliente e o WhatsApp irem para a pessoa certa. Confira no processo antes de trocar.'),
            lados.length ? h('ul', { class: 'org-lista' }, lados.slice(0, 150).map(linhaLado)) : h('p', {}, 'Nenhum. 👏'))
        : ver === 'processos'
        ? h('section', { class: 'caixa' }, h('p', { class: 'peq' }, 'Primeiro os que têm sugestão: confira o nome e aperte "Ligar". Se o cliente não tem cadastro, "Criar cadastro" usa o nome que veio do tribunal (sem pasta nova). Dica: Usuários › Revisão geral faz isso em lote para os nomes iguais.'),
            procs.length ? h('ul', { class: 'org-lista' }, procs.slice(0, 150).map(linhaProc)) : h('p', {}, 'Nenhum processo ativo sem cliente. 👏'), procs.length > 150 ? h('p', { class: 'peq' }, `Mostrando 150 de ${procs.length}. Use a busca.`) : null)
        : h('section', { class: 'caixa' }, h('p', { class: 'peq' }, 'Clientes com processo ativo. Primeiro os sem telefone (sem telefone não há aviso de audiência). "Pedir no WhatsApp" manda a mensagem pedindo só o que falta.'),
            cads.length ? h('ul', { class: 'org-lista' }, cads.slice(0, 200).map(linhaCad)) : h('p', {}, 'Todos os cadastros estão completos. 👏'), cads.length > 200 ? h('p', { class: 'peq' }, `Mostrando 200 de ${cads.length}. Use a busca.`) : null));
  }

  /* ---------- Marketing (8.6.0): o site e o Google Ads dão retorno? Por área, bem explícito ---------- */
  async function telaMarketing(params) {
    carregando();
    const nMeses = ['3', '6', '12'].includes(params.get('meses')) ? params.get('meses') : '6';
    const r = await api('marketing.resumo', { meses: nMeses });
    const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
    const veredito = a => {
      const inv = a.investimento, volta = Math.max(a.contratado_ads, a.recebido_ads);
      if (!inv) return a.cliques_ads || a.clientes_ads ? { cls: 'neutro', txt: 'Lance quanto foi investido nesta área para o painel calcular o retorno.' } : null;
      if (!a.clientes_ads && a.sem_origem) return { cls: 'neutro', txt: `RETORNO NÃO MEDIDO: investimos ${reais(inv)}, mas ${a.sem_origem} cliente(s) novo(s) estão sem "Como nos conheceu?". Preencha nos cadastros (Clientes › Editar cadastro) para o painel dizer se o anúncio se paga.` };
      if (!a.clientes_ads) return { cls: 'ruim', txt: `Investimos ${reais(inv)} e nenhum cliente disse que veio do anúncio${a.cliques_ads ? ` (houve ${a.cliques_ads} clique(s) no WhatsApp vindos do anúncio)` : ''}. Hoje NÃO está dando retorno — ou falta marcar "Como nos conheceu?" nos clientes novos.` };
      const x = volta / inv;
      const custo = inv / a.clientes_ads;
      return x >= 1
        ? { cls: 'bom', txt: `DÁ RETORNO: cada R$ 1,00 investido trouxe ${reais(x)} em honorários contratados. Custo de ${reais(custo)} por cliente vindo do anúncio (${a.clientes_ads} cliente(s), ${a.contratos_ads} contrato(s) assinado(s)).` }
        : { cls: 'ruim', txt: `AINDA NÃO SE PAGOU: cada R$ 1,00 investido voltou ${reais(x)} em honorários contratados. Custo de ${reais(custo)} por cliente (${a.clientes_ads} cliente(s)). ${a.exito_ads ? a.exito_ads + ' contrato(s) de êxito ainda podem render no fim do processo.' : ''}` };
    };
    const t = r.total, vt = veredito(t);
    const cartaoArea = a => {
      const v = veredito(a);
      if (!a.investimento && !a.cliques_ads && !a.cliques_site && !a.contatos && !a.clientes) return null;
      return h('section', { class: 'caixa mkt-area ' + (v ? v.cls : '') },
        h('h2', {}, a.area === 'Geral' ? 'Geral / sem área' : a.area),
        v ? h('p', { class: 'mkt-veredito' }, v.txt) : null,
        h('dl', { class: 'mkt-num' },
          h('div', {}, h('dt', {}, 'Investido'), h('dd', {}, reais(a.investimento))),
          h('div', {}, h('dt', {}, 'Cliques no WhatsApp do site'), h('dd', {}, `${a.cliques_ads} do anúncio · ${a.cliques_site} sem anúncio`)),
          h('div', {}, h('dt', {}, 'Pedidos "ligue para mim"'), h('dd', {}, `${a.contatos} (${a.contatos_ads} do anúncio)`)),
          h('div', {}, h('dt', {}, 'Clientes novos'), h('dd', {}, `${a.clientes} · ${a.clientes_ads} vieram do anúncio · ${a.clientes_google} do Google/site`)),
          h('div', {}, h('dt', {}, 'Contratos assinados'), h('dd', {}, `${a.contratos} (${a.contratos_ads} do anúncio)`)),
          h('div', {}, h('dt', {}, 'Honorários contratados'), h('dd', {}, `${reais(a.contratado)} (${reais(a.contratado_ads)} do anúncio)`)),
          h('div', {}, h('dt', {}, 'Já recebido'), h('dd', {}, `${reais(a.recebido)} (${reais(a.recebido_ads)} do anúncio)`)),
          a.investimento && a.cliques_ads ? h('div', {}, h('dt', {}, 'Custo por clique no WhatsApp'), h('dd', {}, reais(a.investimento / a.cliques_ads))) : null));
    };
    // lançar investimento do mês
    const mesAtual = hojeISO().slice(0, 7);
    const f = h('form', { class: 'campos', novalidate: true },
      campo('mes', 'Mês', mesAtual, { tipo: 'month' }),
      campo('canal', 'Onde', 'Google Ads', { opcoes: [['Google Ads', 'Google Ads'], ['Instagram/Facebook', 'Instagram / Facebook'], ['Site (manutenção)', 'Site (manutenção)'], ['Outro', 'Outro']] }),
      campo('area', 'Área da campanha', 'Trabalhista', { opcoes: r.areas.map(a => [a, a]).concat([['Geral', 'Geral / várias áreas']]) }),
      campo('campanha', 'Nome da campanha (opcional)', '', { max: 80 }),
      campo('investimento', 'Investido no mês (R$)', '', { modo: 'decimal', max: 15 }),
      campo('cliques', 'Cliques no anúncio (opcional)', '', { modo: 'numeric', max: 7 }),
      campo('impressoes', 'Impressões (opcional)', '', { modo: 'numeric', max: 9 }),
      campo('conversoes', 'Conversões no Google (opcional)', '', { modo: 'numeric', max: 6 }),
      h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn' }, 'Lançar investimento')), h('p', { class: 'erro largo' }));
    aoEnviar(f, async fd => { await api('marketing.salvar', { item: Object.fromEntries(fd.entries()) }); avisar('Investimento lançado.'); await apiFresco('marketing.resumo', { meses: nMeses }).catch(() => null); rota(); });
    const tabMes = h('div', { class: 'rolar' }, h('table', { class: 'mini-tab' },
      h('thead', {}, h('tr', {}, ['Mês', 'Investido', 'Cliques (anúncio)', 'Cliques (sem anúncio)', 'Pedidos de contato', 'Clientes novos', 'Do anúncio', 'Contratos', 'Contratado (anúncio)'].map(x => h('th', {}, x)))),
      h('tbody', {}, r.porMes.slice().reverse().map(m => h('tr', {}, h('th', { scope: 'row' }, MES_CURTO(m.mes) + '/' + m.mes.slice(2, 4)), h('td', {}, reais(m.investimento)), h('td', {}, String(m.cliques_ads)), h('td', {}, String(m.cliques_site)),
        h('td', {}, String(m.contatos)), h('td', {}, String(m.clientes)), h('td', {}, String(m.clientes_ads)), h('td', {}, String(m.contratos)), h('td', {}, reais(m.contratado_ads)))))));
    const tabCamp = r.campanhas.length ? h('div', { class: 'rolar' }, h('table', { class: 'mini-tab' },
      h('thead', {}, h('tr', {}, ['Mês', 'Onde', 'Área', 'Campanha', 'Investido', 'Cliques', ''].map(x => h('th', {}, x)))),
      h('tbody', {}, r.campanhas.map(c => h('tr', {}, h('td', {}, c.mes), h('td', {}, c.canal + (c.auto ? ' ⚡' : '')), h('td', {}, c.area), h('td', {}, c.campanha || '—'), h('td', {}, reais(c.investimento)), h('td', {}, c.cliques || '—'),
        h('td', {}, h('button', { type: 'button', class: 'btn mini sec', onclick: async () => { if (!confirm('Apagar este lançamento?')) return; await api('marketing.salvar', { excluir: c.id }); await apiFresco('marketing.resumo', { meses: nMeses }).catch(() => null); rota(); } }, 'Apagar'))))))) : h('p', { class: 'peq' }, 'Nenhum investimento lançado ainda.');
    mostrar(
      h('div', { class: 'cab' }, h('div', {}, h('h1', {}, 'Marketing: o site e o Google dão retorno?'),
        h('p', {}, `Últimos ${nMeses} meses. Junta o que foi investido, os cliques no WhatsApp do site, os pedidos de contato, os clientes novos ("Como nos conheceu?") e o que foi contratado.`)),
        h('div', { class: 'seg-sistema' }, ['3', '6', '12'].map(n => h('button', { type: 'button', class: 'seg' + (n === nMeses ? ' ativo' : ''), onclick: () => { location.hash = '#/marketing?meses=' + n; } }, n + ' meses')))),
      vt ? h('div', { class: 'nota mkt-geral ' + vt.cls }, h('strong', {}, 'No total: '), vt.txt) : h('div', { class: 'nota' }, 'Lance abaixo quanto foi investido por mês no Google Ads (e em qual área) para o painel mostrar se está dando retorno.'),
      r.semMarcacao ? h('div', { class: 'nota alerta' }, `${r.semMarcacao} cliente(s) novo(s) sem "Como nos conheceu?". Sem isso o painel não sabe se veio do anúncio: pergunte ao cliente e marque no cadastro.`) : null,
      h('div', { class: 'mkt-grade' }, r.porArea.map(cartaoArea).filter(Boolean).length ? r.porArea.map(cartaoArea).filter(Boolean) : h('p', { class: 'caixa peq' }, 'Ainda não há dados no período.')),
      h('section', { class: 'caixa' }, h('h2', {}, 'Mês a mês'), tabMes),
      caixaGoogleAds(r),
      caixaPalavrasAds(),
      caixaFunilPaginas(),
      caixaBlogGoogle(),
      h('section', { class: 'caixa' }, h('h2', {}, 'Lançar o investimento do mês (à mão)'),
        h('p', { class: 'peq' }, 'No Google Ads: Campanhas › escolha o mês › copie o "Custo" de cada campanha (uma por área). Faça uma vez por mês. Para outras áreas, crie uma campanha por área: assim o painel compara cada uma.'), f),
      h('section', { class: 'caixa' }, h('h2', {}, 'Investimentos lançados'), tabCamp),
      h('p', { class: 'peq' }, 'Como o painel sabe: o site marca cada clique no WhatsApp (sem dado pessoal) e se a pessoa chegou por um anúncio do Google. O cliente novo conta como "do anúncio" quando o cadastro diz "Como nos conheceu? → Google Ads". Honorários de êxito só entram quando houver valor.'));
  }

  /** 8.10: funil por página — cliques (automático) → conversas iniciadas → consultas agendadas (a equipe lança os totais do mês). */
  function caixaFunilPaginas() {
    const corpo = h('div', {}, h('p', { class: 'peq' }, 'Carregando…'));
    const NOME = p => ({ '/': 'Início', '/trabalhista/': 'Trabalhista', '/previdenciario/': 'Previdenciário', '/familia/': 'Família', '/civil/': 'Civil e consumidor',
      '/empresarial/': 'Empresarial', '/criminal/': 'Criminal', '/contato/': 'Contato', '/escritorio/': 'O escritório', '/calculadoras/': 'Calculadoras', '/blog/': 'Blog', '/atuacao/': 'Atuação' }[p] || (/^\/blog\//.test(p) ? 'Blog: ' + p.split('/')[2].replace(/-/g, ' ').slice(0, 40) : p));
    const pct = (a, b) => b ? Math.round(a * 100 / b) + '%' : '—';
    const montar = async (mes, salvar) => {
      try {
        const r = await api('marketing.funil', salvar ? { mes, salvar: true, linhas: salvar } : { mes });
        const inputs = [];
        const linhas = r.paginas.length ? r.paginas : [{ pagina: '/', whatsapp: 0, telefone: 0, anuncio: 0, conversas: 0, consultas: 0 }];
        const tab = h('table', { class: 'tabela funil-tab' },
          h('thead', {}, h('tr', {}, ['Página do site', 'Cliques (WhatsApp / telefone)', 'Conversas iniciadas', 'Consultas agendadas', 'De clique a consulta'].map(t => h('th', {}, t)))),
          h('tbody', {}, linhas.map(x => {
            const ic = h('input', { type: 'number', min: 0, value: x.conversas || '', class: 'num-mini', 'aria-label': 'Conversas ' + NOME(x.pagina) });
            const iq = h('input', { type: 'number', min: 0, value: x.consultas || '', class: 'num-mini', 'aria-label': 'Consultas ' + NOME(x.pagina) });
            inputs.push({ pagina: x.pagina, ic, iq });
            const cliques = x.whatsapp + x.telefone;
            return h('tr', {}, h('td', {}, NOME(x.pagina), h('div', { class: 'peq' }, x.pagina)),
              h('td', {}, String(cliques), h('div', { class: 'peq' }, `${x.whatsapp} WhatsApp · ${x.telefone} telefone${x.anuncio ? ' · ' + x.anuncio + ' do anúncio' : ''}`)),
              h('td', {}, ic), h('td', {}, iq), h('td', {}, pct(x.consultas, cliques)));
          })));
        const [a, m] = r.mes.split('-').map(Number), outro = d => new Date(Date.UTC(a, m - 1 + d, 15)).toISOString().slice(0, 7);
        corpo.replaceChildren(
          h('div', { class: 'barra' }, h('button', { type: 'button', class: 'link', onclick: () => montar(outro(-1)) }, '‹ mês anterior'),
            h('strong', {}, new Date(Date.UTC(a, m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })),
            h('button', { type: 'button', class: 'link', onclick: () => montar(outro(1)) }, 'próximo mês ›')),
          h('div', { class: 'tabela-rolagem' }, tab),
          h('div', { class: 'acoes' }, botao('Salvar os totais do mês', async ev => { ev.target.disabled = true; await montar(r.mes, inputs.map(i => ({ pagina: i.pagina, conversas: i.ic.value, consultas: i.iq.value }))); avisar('Totais salvos.'); }, '')),
          h('p', { class: 'peq' }, 'Os cliques o site conta sozinho, sem identificar ninguém. Conversas iniciadas e consultas agendadas: a equipe lança só os TOTAIS do mês por página (sem nome nem detalhe do caso). Assim dá para ver quais temas trazem atendimento de verdade e onde vale investir no Google Ads.'));
      } catch (e) { corpo.replaceChildren(h('p', { class: 'erro' }, e.message), botao('Tentar de novo', () => montar(mes), 'sec')); }
    };
    montar(new Date().toISOString().slice(0, 7));
    return h('section', { class: 'caixa' }, h('h2', {}, '📊 Quais páginas trazem consultas (funil por página)'), corpo);
  }

  /** 8.9.0: blog no perfil do Google sozinho — passo a passo, testar e ligar (API do Perfil da Empresa). */
  function caixaBlogGoogle() {
    const raw = 'https://raw.githubusercontent.com/advogadajulianaraujo/site-araujo-advocacia/main/painel-backend/appsscript.json';
    const corpo = h('div', {}, h('p', { class: 'peq' }, 'Carregando…'));
    const quando = t => { const d = new Date(String(t).split(' · ')[0]); return isNaN(d) ? '' : d.toLocaleString('pt-BR'); };
    const desenhar = st => {
      const res = st.resultado;
      const msg = res ? (res.ok
        ? h('p', { class: 'gbp-ok' }, res.titulo ? `✓ Postado no perfil do Google: "${res.titulo}".` : res.local ? `✓ Ligação OK: perfil "${res.titulo || res.local}".` : '✓ Feito.')
        : h('p', { class: 'gbp-erro' }, '✗ Ainda não deu: ' + res.erro + '.')) : null;
      const acao = (rot, a, cls, conf) => botao(rot, async ev => {
        if (conf && !confirm(conf)) return;
        ev.target.disabled = true; ev.target.textContent = 'Aguarde…';
        try { desenhar(await api('marketing.gbp', { acao: a })); } catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = rot; }
      }, cls);
      corpo.replaceChildren(
        h('div', { class: 'gbp-zap' },
          h('p', {}, st.zapier
            ? ['✓ ', h('b', {}, 'O Zapier está postando o blog no perfil.'), ' A secretaria recebe só a tarefa do Instagram.']
            : ['Jeito mais rápido (sem esperar o Google): o Zapier lê o blog e posta sozinho. Feed do blog para colar no Zapier: ', h('code', {}, 'https://araujoadvocaciasc.com.br/blog/feed.xml')]),
          st.zapier ? acao('O Zapier parou (voltar a tarefa da secretaria)', 'semzapier', 'sec') : acao('✓ Já liguei o Zapier', 'zapier', 'sec')),
        h('p', {}, st.auto
          ? ['✓ ', h('b', {}, 'Ligado.'), ` Toda segunda-feira o texto novo do blog vai sozinho para o perfil "${st.nome || 'do escritório'}", com a imagem e o botão "Saiba mais". A secretaria recebe só a tarefa do Instagram.`]
          : 'Desligado. Enquanto estiver assim, toda segunda a secretaria recebe a tarefa "Postar no Google e no Instagram" com o texto pronto (como hoje).'),
        st.ultimo ? h('p', { class: 'peq' }, 'Última tentativa: ' + quando(st.ultimo) + ' — ' + (st.ultimo.split(' · ')[1] || '')) : null,
        msg,
        h('div', { class: 'acoes' },
          acao('1. Testar a ligação com o Google', 'conectar', 'sec'),
          st.auto ? acao('Desligar', 'desligar', 'sec') : acao('2. Ligar a postagem automática', 'ligar'),
          acao('Postar agora o texto mais recente', 'postar', 'sec', 'Postar agora no perfil do Google o texto mais recente do blog?')),
        h('details', { class: 'gbp-passos', open: !st.local },
          h('summary', {}, 'Passo a passo (uma vez só, depois que o Google aprovar)'),
          h('ol', {},
            h('li', {}, h('b', {}, 'Aprovação: '), 'espere o e-mail do Google aprovando o "Basic API Access". Para conferir: console.cloud.google.com › projeto "Araujo Advocacia Painel" › APIs e serviços › ', h('b', {}, 'Cotas'), ' — com "0 por minuto" ainda não foi aprovado.'),
            h('li', {}, h('b', {}, 'Ligar o painel ao projeto: '), 'no Google Cloud, menu ☰ › APIs e serviços › ', h('b', {}, 'Tela de consentimento OAuth'), ' › Externo › nome "Painel Araújo", seu e-mail › salvar e, no fim, ', h('b', {}, 'Publicar o app'), ' ("Em produção"). Depois, no Apps Script do painel › ⚙ Configurações do projeto › ', h('b', {}, 'Projeto do Google Cloud'), ' › Alterar projeto › cole o NÚMERO do projeto.'),
            h('li', {}, h('b', {}, 'Ativar 3 APIs: '), 'no Google Cloud › APIs e serviços › ', h('b', {}, 'Biblioteca'), ', procure e clique em Ativar: "My Business Account Management API", "My Business Business Information API" e "Google My Business API".'),
            h('li', {}, h('b', {}, 'Permissão no Apps Script: '), '⚙ Configurações do projeto › marque "Mostrar o arquivo appsscript.json". Abra o arquivo appsscript.json, apague tudo e cole o deste link: ', h('a', { href: raw, target: '_blank', rel: 'noopener' }, 'appsscript.json'), '. Salve, escolha a função ', h('b', {}, 'configurar'), ' e clique em Executar → Autorizar (se aparecer "app não verificado": Avançado › Acessar). Por fim, Implantar › Gerenciar implantações › lápis › Nova versão.'),
            h('li', {}, h('b', {}, 'Aqui no painel: '), 'aperte "1. Testar a ligação". Deu ✓ → aperte "2. Ligar a postagem automática". Se der ✗, a mensagem diz qual passo falta.'))));
    };
    api('marketing.gbp', {}).then(desenhar).catch(e => corpo.replaceChildren(h('p', { class: 'peq' }, 'Atualize o Code.gs do Google para usar este quadro (' + e.message + ').')));
    return h('section', { class: 'caixa' }, h('h2', {}, '📣 Blog no perfil do Google (automático)'), h('p', { class: 'peq' }, 'Abaixo: Zapier (funciona hoje) ou a ligação direta (depois da aprovação do Google). Use só um dos dois.'), corpo);
  }

  /** 8.64 (pedido da usuária): palavras-chave do Google Ads com ↑/↓ lance e pausar, e as SUGESTÕES do robô (só aplicam depois de aprovadas). */
  function caixaPalavrasAds() {
    const corpo = h('div', {}, h('p', { class: 'peq' }, 'Carregando…'));
    const NOME = { lance_mais: '↑ subir o lance', lance_menos: '↓ baixar o lance', pausar: '⏸ pausar', ativar: '▶ ativar' };
    const SIT = { sugerida: 'sugestão do robô', aprovada: 'aprovada — o script aplica na próxima rodada', aplicada: '✓ aplicada no Google Ads', erro: '✕ não aplicada', recusada: 'recusada', cancelada: 'cancelada' };
    const ordem = async (dados, ok) => { try { await api('marketing.adsComando', dados); avisar(ok); carregar(); } catch (e) { avisar(e.message, true); } };
    async function carregar() {
      let r; try { r = await api('marketing.adsPalavras', {}); } catch (e) { corpo.replaceChildren(h('p', { class: 'peq' }, 'Atualize o Code.gs do Google para usar este quadro (' + e.message + ').')); return; }
      if (!r.palavras.length) { corpo.replaceChildren(h('p', { class: 'peq' }, 'Nenhuma palavra-chave chegou ainda. Cole o script NOVO (quadro acima) no Google Ads e rode uma vez.')); return; }
      const aberta = {}; r.comandos.forEach(c => { if (/sugerida|aprovada/.test(c.situacao)) aberta[c.palavra_id] = c; });
      const sugest = r.comandos.filter(c => c.situacao === 'sugerida');
      const reais2 = v => 'R$ ' + (+v || 0).toFixed(2).replace('.', ',');
      corpo.replaceChildren(
        sugest.length ? h('div', { class: 'ads-sug' }, h('h3', {}, '🤖 Sugestões do robô (' + sugest.length + ') — nada muda no Google Ads sem o seu "Aprovar"'),
          ...sugest.map(c => h('div', { class: 'ads-sug-l' }, h('div', {}, h('b', {}, NOME[c.acao] + (c.pct ? ' ' + c.pct + '%' : '') + (c.lance_novo ? ' → ' + reais2(c.lance_novo) : '')), ' · "', c.palavra, '" ', h('span', { class: 'peq' }, '(' + c.campanha + ')'), h('br'), h('span', { class: 'peq' }, c.motivo)),
            h('div', { class: 'mini-acoes' }, botao('Aprovar', () => ordem({ id: c.id, decisao: 'aprovar' }, 'Aprovada: o script aplica na próxima rodada.'), 'mini'), botao('Recusar', () => ordem({ id: c.id, decisao: 'recusar' }, 'Recusada.'), 'mini sec'))))) : h('p', { class: 'peq' }, '🤖 Nenhuma sugestão do robô agora.'),
        h('div', { class: 'mini-tab-wrap' }, h('table', { class: 'tabela compacta mini-tab' },
          h('thead', {}, h('tr', {}, ...['Palavra-chave', 'Campanha', 'Situação', 'Lance', 'Cliques', 'Custo 30 d', 'Conversões', 'Custo/conv.', 'Qualidade', ''].map(t => h('th', {}, t)))),
          h('tbody', {}, ...r.palavras.slice(0, 200).map(p => {
            const a = aberta[p.id], cpa = p.conversoes ? p.custo / p.conversoes : 0;
            return h('tr', {}, h('td', {}, h('b', {}, p.palavra), h('br'), h('span', { class: 'peq' }, (p.corresp || '').toLowerCase())), h('td', { class: 'peq' }, p.campanha),
              h('td', {}, p.status === 'ENABLED' ? 'ativa' : p.status === 'PAUSED' ? 'pausada' : p.status), h('td', {}, p.auto_lance ? h('span', { class: 'peq', title: 'A campanha usa lance automático do Google' }, 'automático') : reais2(p.lance)),
              h('td', { class: 'num' }, String(p.cliques)), h('td', { class: 'num' }, reais2(p.custo)), h('td', { class: 'num' }, String(p.conversoes)), h('td', { class: 'num' }, cpa ? reais2(cpa) : '—'),
              h('td', { class: 'num' }, p.qualidade ? p.qualidade + '/10' : '—'),
              h('td', {}, a ? h('span', { class: 'peq' }, NOME[a.acao] + ' · ' + SIT[a.situacao]) : h('div', { class: 'mini-acoes' },
                p.auto_lance ? null : botao('↑ 10%', () => ordem({ palavra_id: p.id, acao: 'lance_mais', pct: 10 }, 'Ordem criada: subir o lance 10%.'), 'mini sec'),
                p.auto_lance ? null : botao('↓ 10%', () => ordem({ palavra_id: p.id, acao: 'lance_menos', pct: 10 }, 'Ordem criada: baixar o lance 10%.'), 'mini sec'),
                p.status === 'ENABLED' ? botao('⏸', () => ordem({ palavra_id: p.id, acao: 'pausar' }, 'Ordem criada: pausar.'), 'mini sec') : botao('▶', () => ordem({ palavra_id: p.id, acao: 'ativar' }, 'Ordem criada: ativar.'), 'mini sec'))));
          })))),
        h('details', {}, h('summary', {}, 'Ordens e o que já foi aplicado (' + r.comandos.length + ')'),
          h('ul', { class: 'res-lista' }, ...r.comandos.map(c => h('li', {}, h('b', {}, NOME[c.acao] + (c.pct ? ' ' + c.pct + '%' : '')), ' "', c.palavra, '" — ', SIT[c.situacao] || c.situacao,
            c.resultado ? ' (' + c.resultado + ')' : '', h('span', { class: 'peq' }, ' · ' + (c.origem === 'robô' ? 'robô' : c.criado_por) + (c.aprovado_por ? ', aprovado por ' + c.aprovado_por : '')),
            c.situacao === 'aprovada' ? botao('cancelar', () => ordem({ id: c.id, decisao: 'cancelar' }, 'Ordem cancelada.'), 'link') : null)))),
        h('p', { class: 'peq' }, 'Última leitura: ' + (r.ultima ? new Date(r.ultima.split(' · ')[0]).toLocaleString('pt-BR') + ' (' + r.ultima.split(' · ')[1] + ')' : '—') +
          '. O robô sugere pausar a palavra que gastou ' + reais2(r.pausar_custo) + ' ou mais em 30 dias sem conversão, subir o lance da que converte mais barato que a média da campanha e baixar o da que tem qualidade 3 ou menos.'));
    }
    carregar();
    return h('section', { class: 'caixa' }, h('h2', {}, '🔑 Palavras-chave do Google Ads'), corpo);
  }

  /** 8.7.0: Google Ads automático — script pronto (com a chave secreta) para colar em Google Ads › Ferramentas › Scripts. */
  function caixaGoogleAds(r) {
    const corpo = h('div', {});
    const montar = async nova => {
      const c = await api('marketing.adsConfig', nova ? { nova: true } : {});
      const script = `// ${NOME_ESC()} — manda ao painel o custo do Google Ads e as palavras-chave, e aplica as ordens APROVADAS no painel (roda todo dia)
// Não mexa nestas duas linhas:
var PAINEL = '${window.PAINEL_API_URL}';
var CHAVE = '${c.chave}';

function enviar(dados) {
  dados.chave = CHAVE;
  var r = UrlFetchApp.fetch(PAINEL, { method: 'post', contentType: 'text/plain', muteHttpExceptions: true, payload: JSON.stringify({ acao: 'marketing.ads', dados: dados }) });
  try { var j = JSON.parse(r.getContentText()); return j.dados || j; } catch (e) { Logger.log('Resposta do painel: ' + r.getContentText().slice(0, 300)); return {}; }
}

function main() {
  var fuso = AdsApp.currentAccount().getTimeZone();
  var hoje = new Date(), ini = new Date(hoje.getFullYear(), hoje.getMonth() - 11, 1);
  var de = Utilities.formatDate(ini, fuso, 'yyyy-MM-dd'), ate = Utilities.formatDate(hoje, fuso, 'yyyy-MM-dd');
  // 1) custo por campanha e mês (12 meses)
  var linhas = [], it = AdsApp.search('SELECT campaign.name, segments.month, metrics.cost_micros, metrics.clicks, metrics.impressions, metrics.conversions ' +
    'FROM campaign WHERE segments.date BETWEEN "' + de + '" AND "' + ate + '"');
  while (it.hasNext()) { var r = it.next();
    linhas.push({ mes: String(r.segments.month).slice(0, 7), campanha: r.campaign.name, custo: Number(r.metrics.costMicros || 0) / 1e6,
      cliques: Number(r.metrics.clicks || 0), impressoes: Number(r.metrics.impressions || 0), conversoes: Number(r.metrics.conversions || 0) }); }
  // 2) palavras-chave dos últimos 30 dias (as 700 de maior custo)
  var palavras = [], kw = AdsApp.search('SELECT campaign.name, campaign.bidding_strategy_type, ad_group.id, ad_group.name, ad_group_criterion.criterion_id, ' +
    'ad_group_criterion.keyword.text, ad_group_criterion.keyword.match_type, ad_group_criterion.status, ad_group_criterion.effective_cpc_bid_micros, ' +
    'ad_group_criterion.quality_info.quality_score, metrics.clicks, metrics.impressions, metrics.cost_micros, metrics.conversions ' +
    'FROM keyword_view WHERE segments.date DURING LAST_30_DAYS AND ad_group_criterion.status != "REMOVED" ORDER BY metrics.cost_micros DESC LIMIT 700');
  while (kw.hasNext()) { var k = kw.next(), c = k.adGroupCriterion;
    palavras.push({ campanha: k.campaign.name, grupo: k.adGroup.name, grupo_id: String(k.adGroup.id), criterio_id: String(c.criterionId), palavra: c.keyword.text,
      corresp: c.keyword.matchType, status: c.status, lance: Number(c.effectiveCpcBidMicros || 0) / 1e6, qualidade: c.qualityInfo ? c.qualityInfo.qualityScore : '',
      auto_lance: !/MANUAL_CPC|ENHANCED_CPC/.test(String(k.campaign.biddingStrategyType)),
      cliques: Number(k.metrics.clicks || 0), impressoes: Number(k.metrics.impressions || 0), custo: Number(k.metrics.costMicros || 0) / 1e6, conversoes: Number(k.metrics.conversions || 0) }); }
  var resp = enviar({ linhas: linhas, palavras: palavras });
  Logger.log(linhas.length + ' linha(s) e ' + palavras.length + ' palavra(s) enviadas; ' + (resp.sugestoes || 0) + ' sugestão(ões) nova(s) do robô no painel.');
  // 3) aplica SÓ as ordens aprovadas por uma pessoa no painel
  var resultados = [];
  (resp.comandos || []).forEach(function (o) {
    try {
      var sel = AdsApp.keywords().withIds([[Number(o.grupo_id), Number(o.criterio_id)]]).get();
      if (!sel.hasNext()) { resultados.push({ id: o.id, ok: false, msg: 'palavra-chave não encontrada no Google Ads' }); return; }
      var p = sel.next();
      if (o.acao === 'pausar') p.pause();
      else if (o.acao === 'ativar') p.enable();
      else { var atual = p.bidding().getCpc() || 0, novo = o.lance_novo || Math.round(atual * (1 + (o.acao === 'lance_mais' ? 1 : -1) * o.pct / 100) * 100) / 100;
        p.bidding().setCpc(novo); }
      resultados.push({ id: o.id, ok: true, msg: o.acao === 'pausar' ? 'pausada' : o.acao === 'ativar' ? 'ativada' : 'lance agora R$ ' + (p.bidding().getCpc() || 0).toFixed(2) });
    } catch (e) { resultados.push({ id: o.id, ok: false, msg: String(e.message || e).slice(0, 200) }); }
  });
  if (resultados.length) { enviar({ resultados: resultados }); Logger.log(resultados.length + ' ordem(ns) aplicada(s).'); }
}`;
      const ta = h('textarea', { class: 'ads-script', readonly: true, rows: 12, 'aria-label': 'Script do Google Ads' }, script);
      corpo.replaceChildren(
        h('ol', { class: 'ads-passos' },
          h('li', {}, 'Entre no Google Ads › ', h('b', {}, 'Ferramentas'), ' (ícone de chave) › ', h('b', {}, 'Ações em massa'), ' › ', h('b', {}, 'Scripts'), ' › botão ', h('b', {}, '+'), '.'),
          h('li', {}, 'Apague o que vier escrito, cole o texto abaixo e dê o nome "Painel Araújo".'),
          h('li', {}, 'Clique em ', h('b', {}, 'Autorizar'), ' (o Google pede permissão para ler as campanhas e enviar ao painel) e depois em ', h('b', {}, 'Visualizar'), ' para testar.'),
          h('li', {}, 'Volte à lista de scripts e, em ', h('b', {}, 'Frequência'), ', escolha ', h('b', {}, 'Diariamente'), ' (ou "De hora em hora", para as ordens saírem mais rápido). Pronto: o investimento e as palavras-chave entram sozinhos aqui, e as ordens que vocês aprovarem são aplicadas no Google Ads.'),
          h('li', {}, 'Dica: coloque a ÁREA no nome de cada campanha (ex.: "Trabalhista — Tubarão", "Família", "Previdenciário"), para o painel separar o retorno por área.')),
        ta,
        h('div', { class: 'acoes' }, botao('Copiar o script', async () => { try { await navigator.clipboard.writeText(script); avisar('Script copiado.'); } catch (e) { ta.select(); document.execCommand('copy'); avisar('Script copiado.'); } }),
          botao('Trocar a chave secreta', async () => { if (!confirm('Trocar a chave? O script antigo para de funcionar até você colar o novo no Google Ads.')) return; await montar(true); avisar('Chave trocada: cole o script novo no Google Ads.'); }, 'sec')),
        h('p', { class: 'peq' }, 'A chave secreta só serve para o Google Ads mandar os números de investimento; ela não dá acesso a nada do painel. Não mande este texto para outras pessoas.'));
    };
    return h('section', { class: 'caixa' }, h('h2', {}, '⚡ Ligar o Google Ads (automático)'),
      h('p', {}, r.adsUltima ? ['✓ Ligado. Último envio: ', h('b', {}, new Date(r.adsUltima.split(' · ')[0]).toLocaleString('pt-BR')), ' (' + (r.adsUltima.split(' · ')[1] || '') + ').'] : 'Ainda não ligado. Com o script, o custo, os cliques e as conversões de cada campanha entram aqui todos os dias, sem digitar nada.'),
      corpo.childNodes.length ? corpo : h('div', {}, botao(r.adsUltima ? 'Ver o script de novo' : 'Mostrar o script e o passo a passo', async ev => { ev.target.remove(); try { await montar(false); } catch (e) { avisar(e.message, true); } }, r.adsUltima ? 'sec' : ''), corpo));
  }

  /** 8.6.0: resultados do mês — contratos fechados, clientes novos e processos finalizados, com os nomes. */
  function blocoResultados(r) {
    const dm = r.doMes; if (!dm) return null;
    const [ano, m] = dm.mes.split('-').map(Number);
    const mesNome = new Date(Date.UTC(ano, m - 1, 15)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const outro = d => { const x = new Date(Date.UTC(ano, m - 1 + d, 15)); return x.toISOString().slice(0, 7); };
    const lista = (itens, linha, vazio) => itens.length ? h('ul', { class: 'res-lista' }, itens.slice(0, 40).map(linha), itens.length > 40 ? h('li', { class: 'peq' }, `+ ${itens.length - 40}`) : null) : h('p', { class: 'peq' }, vazio);
    const col = (ico, titulo, n, corpo) => h('div', { class: 'res-col' }, h('div', { class: 'res-num' }, h('span', {}, ico), h('b', {}, String(n)), h('span', {}, titulo)), corpo);
    return h('section', { class: 'caixa res-mes' },
      h('div', { class: 'bloco-cab' }, h('h2', {}, 'Resultados de ' + mesNome),
        h('div', {}, h('a', { href: '#/relatorios?mes=' + outro(-1) }, '‹ mês anterior'), dm.mes < r.hoje.slice(0, 7) ? [' · ', h('a', { href: '#/relatorios?mes=' + outro(1) }, 'próximo mês ›')] : null)),
      h('div', { class: 'res-grade' },
        col('✍', 'contratos fechados', dm.contratos.length, lista(dm.contratos, x => h('li', {}, h('a', { href: '#/cliente/' + x.cliente_id }, x.nome), h('span', { class: 'peq' }, ` · ${dataBR(x.quando).slice(0, 5)}${x.tipo_acao ? ' · ' + x.tipo_acao : ''}${x.por ? ' · marcou ' + x.por : ''}`)), 'Nenhum contrato marcado como assinado neste mês.')),
        col('🙋', 'clientes novos', dm.clientes.length, lista(dm.clientes, x => h('li', {}, h('a', { href: '#/cliente/' + x.id }, x.nome), h('span', { class: 'peq' }, ` · ${dataBR(x.quando).slice(0, 5)}${x.area ? ' · ' + x.area : ''}`)), 'Nenhum cliente cadastrado neste mês.')),
        col('🏁', 'processos finalizados', dm.finalizados.length, lista(dm.finalizados, x => h('li', {}, h('a', { href: '#/processo/' + x.id }, x.cliente || x.numero), h('span', { class: 'peq' }, ` · ${dataBR(x.quando).slice(0, 5)}${x.area ? ' · ' + x.area : ''}`)), 'Nenhum processo finalizado neste mês.'))));
  }

  /* ---------- andamentos do processo (DataJud) ---------- */

  /** 8.7.0: "Resumir o processo com IA" — texto simples para o cliente (com WhatsApp) e nota para a equipe. */
  function blocoResumoIA(p) {
    const corpo = h('div', {});
    const bt = botao('✨ Resumir o processo com IA', async ev => {
      ev.target.disabled = true; ev.target.textContent = 'Lendo o processo…';
      try {
        const r = await api('ia.resumirProcesso', { id: p.id });
        let tel = telefoneWhats(r.telefone || ''); if (tel && tel.length <= 11) tel = '55' + tel;
        const msg = `Olá, ${nomeProprioJS(primeiroNome(r.nome)) || 'tudo bem'}! Aqui é do escritório ${NOME_ESC()}. Atualização do seu processo:\n\n${r.cliente}\n\nQualquer dúvida, estamos à disposição.`;
        corpo.replaceChildren(
          h('div', { class: 'ia-caixa' }, h('p', {}, h('strong', {}, 'Para o cliente: '), r.cliente || '—'),
            tel && r.cliente ? h('a', { class: 'btn mini wa', href: 'https://wa.me/' + tel + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener noreferrer', onclick: () => registrarWhats({ numero: p.numero, cliente: r.nome }, 'atualização do processo') }, 'Mandar ao cliente no WhatsApp') : null),
          r.equipe ? h('div', { class: 'ia-caixa ia-estimativa' }, h('p', {}, h('strong', {}, 'Para a equipe: '), r.equipe)) : '',
          h('p', { class: 'peq' }, 'Resumo automático (Gemini, sem nomes nem documentos). Confira antes de mandar; a IA não muda prazo.'));
        ev.target.textContent = 'Resumir de novo';
      } catch (e) { avisar(e.message, true); ev.target.textContent = '✨ Resumir o processo com IA'; }
      ev.target.disabled = false;
    }, 'sec');
    const atalhos = h('div', { class: 'ia-atalhos' },
      h('a', { class: 'btn mini sec', href: '#/transcricao?tipo=audiencia&processo=' + p.id }, '🎙 Transcrever / resumir audiência'));
    return h('section', { class: 'caixa' }, h('div', { class: 'bloco-cab' }, h('h2', {}, 'Como está o processo?'), bt), atalhos, corpo);
  }
  /** 8.7.0: linha do tempo — andamentos, intimações, prazos, audiências, tarefas e documentos numa lista só. */
  function blocoLinhaTempo(p) {
    const ICO = { andamento: '📄', intimacao: '📨', prazo: '⏱', ato: '⚖', tarefa: '☑', documento: '🖋' };
    const NOME = { andamento: 'Andamento', intimacao: 'Intimação', prazo: 'Prazo', ato: 'Audiência/perícia', tarefa: 'Tarefa', documento: 'Documento/WhatsApp' };
    const lista = h('div', {}, h('p', { class: 'peq' }, 'Abra para ver tudo o que aconteceu neste processo.'));
    let carregou = false;
    const det = h('details', { class: 'caixa linha-tempo', ontoggle: async () => {
      if (!det.open || carregou) return; carregou = true;
      lista.replaceChildren(h('p', { class: 'peq' }, 'Carregando…'));
      try {
        const r = await api('processos.linhaTempo', { id: p.id });
        lista.replaceChildren(r.itens.length ? h('ol', { class: 'lt-lista' }, r.itens.map(x => h('li', { class: 'lt-' + x.tipo },
          h('span', { class: 'lt-ico', title: NOME[x.tipo] }, ICO[x.tipo] || '•'),
          h('div', {}, h('div', { class: 'peq' }, new Date(x.quando).toLocaleDateString('pt-BR') + ' · ' + (NOME[x.tipo] || x.tipo)),
            x.link ? h('a', { href: x.link }, x.titulo) : h('strong', {}, x.titulo), x.detalhe ? h('div', { class: 'peq' }, x.detalhe) : null)))) : h('p', {}, 'Nada registrado ainda.'),
          r.total > r.itens.length ? h('p', { class: 'peq' }, `Mostrando os ${r.itens.length} mais recentes de ${r.total}.`) : '');
      } catch (e) { lista.replaceChildren(h('p', { class: 'erro' }, e.message)); carregou = false; }
    } }, h('summary', {}, h('strong', {}, '🕑 Linha do tempo do processo')), lista);
    return det;
  }

  function blocoAndamentos(p) {
    const caixa = h('section', { class: 'caixa andamentos' }, h('div', { class: 'cab' }, h('h2', {}, 'Andamentos'),
      h('span', { class: 'peq' }, 'Base pública do CNJ (DataJud). Atualiza sozinho; pode atrasar alguns dias e não mostra processos em segredo de justiça.')));
    const corpo = h('div', {}, h('p', { class: 'peq' }, 'Carregando andamentos…'));
    caixa.append(corpo);
    const desenhar = (r, btn) => {
      const lista = r.lista || [];
      corpo.replaceChildren(...[
        r.erro ? h('p', { class: 'erro' }, r.erro) : null,
        !r.noDatajud ? h('p', { class: 'peq' }, 'Este tribunal não está no DataJud. Veja os andamentos no sistema do tribunal.')
          : r.naoEncontrado ? h('p', { class: 'peq' }, 'O DataJud não tem este processo (pode estar em segredo de justiça ou ainda não ter sido enviado ao CNJ).')
          : !lista.length ? h('p', { class: 'peq' }, r.em ? 'Sem andamentos no DataJud.' : 'Ainda não consultado. Clique em "Buscar andamentos agora".') : null,
        lista.length ? h('ol', { class: 'linha-tempo' }, lista.map(m => h('li', {}, h('time', {}, new Date(m.d).toLocaleDateString('pt-BR')), ' ', m.n, m.g && m.g !== 'G1' ? h('span', { class: 'tag' }, m.g === 'G2' ? '2º grau' : m.g) : null))) : null,
        h('div', { class: 'barra mt' }, r.classe ? h('span', { class: 'peq' }, 'Classe: ' + r.classe) : null,
          r.em ? h('span', { class: 'peq' }, 'Consultado em ' + new Date(r.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })) : null,
          r.noDatajud ? btn : null)].filter(Boolean));
    };
    const btn = botao('Buscar andamentos agora', async ev => {
      ev.target.disabled = true; ev.target.textContent = 'Consultando o CNJ…';
      try { desenhar(await api('processos.andamentos', { id: p.id, atualizar: true }), btn); avisar('Andamentos atualizados.'); }
      catch (e) { avisar(e.message, true); }
      btn.disabled = false; btn.textContent = 'Buscar andamentos agora';
    }, 'sec mini');
    api('processos.andamentos', { id: p.id }).then(r => desenhar(r, btn), e => corpo.replaceChildren(h('p', { class: 'erro' }, e.message)));
    return caixa;
  }

  /* ---------- integrações: IA (Gemini) e resumo por e-mail ---------- */

  function caixaIA() {
    const corpo = h('div', {});
    const desenhar = c => {
      const f = h('form', { class: 'campos', novalidate: true },
        campo('chave', c.temChave ? 'Chave do Gemini (já cadastrada; cole outra para trocar)' : 'Chave do Gemini (Google AI Studio)', '', { tipo: 'password', auto: 'off', dica: c.temChave ? '••••••••' : 'cole a chave copiada' }),
        campo('modelo', 'Modelo', c.modelo, { opcoes: [['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite (mais barato)'], ['gemini-3.5-flash', 'gemini-3.5-flash (melhor)']].concat(/^gemini-3\.5-flash(-lite)?$/.test(c.modelo) ? [] : [[c.modelo, c.modelo + ' (escolhido sozinho)']]) }),
        campo('ligada', 'Situação', c.ligada ? 'sim' : 'nao', { opcoes: [['sim', 'Ligada (resume no robô de 6 em 6 h)'], ['nao', 'Desligada']] }),
        h('div', { class: 'acoes largo' }, h('button', { type: 'submit', class: 'btn sec' }, 'Salvar'),
          c.temChave ? botao('Testar', async ev => { ev.target.disabled = true; try { const x = await api('ia.config', { testar: true }); avisar('Funcionou: ' + x.teste); } catch (e) { avisar(e.message, true); } ev.target.disabled = false; }, 'sec') : null,
          c.temChave ? botao('Resumir agora', async ev => { ev.target.disabled = true; ev.target.textContent = 'Resumindo…'; try { const x = await api('ia.config', { rodar: true }); avisar(`${x.rodada.feitas || 0} intimação(ões) resumida(s).` + (x.rodada.erro ? ' Problema: ' + x.rodada.erro : '')); desenhar(x); } catch (e) { avisar(e.message, true); ev.target.disabled = false; } }, 'sec') : null,
          c.temChave ? botao('Apagar a chave', async () => { if (!confirm('Apagar a chave e desligar a IA?')) return; desenhar(await api('ia.config', { chave: '' })); avisar('Chave apagada.'); }, 'sec') : null),
        h('p', { class: 'erro largo' }));
      aoEnviar(f, async fd => {
        const d = { modelo: fd.get('modelo'), ligada: fd.get('ligada') === 'sim' };
        if (fd.get('chave')) d.chave = fd.get('chave');
        desenhar(await api('ia.config', d)); avisar('Configuração da IA salva.');
      });
      corpo.replaceChildren(
        h('p', {}, 'O robô manda o texto das intimações novas (principalmente as do DJEN, que vêm com o teor) para o Gemini, do Google, e guarda um resumo de 2 frases com a providência. ',
          h('strong', {}, 'A IA nunca muda prazos: '), 'o resumo aparece ao lado do prazo para a advogada conferir.'),
        h('p', { class: 'peq' }, 'Antes de enviar, o painel troca o nome das partes por [PARTE] e o número por [PROCESSO], e tira CPF, CNPJ, RG, telefones, e-mails, CEP e dados bancários. Funciona no plano gratuito (o Google pode usar os textos, já sem nomes); no plano pago ele não usa. Avisos do PJe que dizem só "documento sigiloso" não têm o que resumir.'),
        h('ul', { class: 'lista-seg' },
          h('li', { class: c.temChave && c.ligada ? 'ok' : 'alerta' }, h('strong', {}, 'Situação: '), c.temChave ? (c.ligada ? 'ligada' : 'desligada') : 'sem chave cadastrada'),
          c.ultima ? h('li', { class: 'ok' }, h('strong', {}, 'Última rodada: '), c.ultima.replace(/^(\S+)/, iso => new Date(iso).toLocaleString('pt-BR'))) : null,
          c.erro ? h('li', { class: 'alerta' }, h('strong', {}, 'Último problema: '), c.erro) : null),
        f);
    };
    const det = secao('Resumo das intimações por IA (Gemini)', () => { api('ia.config', {}).then(desenhar, e => corpo.replaceChildren(h('p', { class: 'erro' }, e.message))); return corpo; }, false);
    return det;
  }

  function caixaEmailDiario(lista) {
    const comEmail = lista.filter(u => u.ativo === 'sim' && u.email && u.resumo_email !== 'nao');
    return h('section', { class: 'caixa' }, h('h2', {}, 'Resumo do dia por e-mail'),
      h('p', {}, 'Em todo dia útil, por volta das 7h, cada pessoa com e-mail cadastrado recebe: prazos vencidos, prazos de hoje e de amanhã, audiências e perícias do dia e as tarefas dela. A administração recebe também as parcelas e contas do dia.'),
      h('p', { class: 'peq' }, comEmail.length ? 'Recebem hoje: ' + comEmail.map(u => `${u.nome} (${u.email})`).join(', ') + '.' : 'Ninguém recebe ainda: clique num usuário abaixo e preencha o e-mail.'),
      h('div', { class: 'barra' }, botao('Mandar um teste para mim agora', async ev => {
        ev.target.disabled = true;
        try { const r = await api('resumo.email.testar', {}); avisar('Enviado para ' + r.enviado + '. Confira a caixa de entrada.'); } catch (e) { avisar(e.message, true); }
        ev.target.disabled = false;
      }, 'sec')));
  }

  /* ---------- rotas ---------- */

  async function rota() {
    const [caminho, qs] = (location.hash.slice(2) || '').replace(/[.,;\s]+$/, '').split('?');
    const params = new URLSearchParams(qs || '');
    const [tela, id] = caminho.split('/');
    if (!sessao) {
      if (tela === 'primeiro-acesso') telaPrimeiroAcesso(); else telaLogin();
      return;
    }
    if (!!montarTopo.modo !== (!!sessao.usuario.pode.future && modoFuture())) montarTopo();
    if (tela !== 'chat') rota.anterior = location.hash;
    const aba = { cliente: 'clientes', processo: 'processos', prazo: 'prazos', intimacao: 'prazos', compromisso: 'agenda', honorario: 'financeiro', inss: 'processos' }[tela] || tela || 'inicio';
    marcarAba(aba);
    if (!rota.adiantou) { rota.adiantou = true; setTimeout(() => ['inicio', 'clientes', 'prazos', 'tarefas'].forEach(preBuscar), 1200); }
    sujo = false;
    const detAg = document.getElementById('ag-detalhe'); if (detAg) detAg.hidden = true;
    document.querySelectorAll('dialog.g-dialogo[open]').forEach(d => d.close()); // 8.12: janela aberta não fica por cima da tela nova
    window.scrollTo(0, 0);
    const n = ++rotaN;
    vezAtual = n;
    queueMicrotask(() => { if (vezAtual === n) vezAtual = 0; });
    try {
      switch (tela) {
        case 'clientes': await telaClientes(params); break;
        case 'cliente': await telaCliente(id, params); break;
        case 'modelos': await telaModelos(params); break;
        case 'processos': if (params.get('visao') || params.get('semcliente') || params.get('busca')) await telaProcessos(params); else await telaProcessosB(params); break;
        case 'processo': await telaProcesso(id, params); break;
        case 'usuarios': await telaUsuarios(); if (params.get('ver') === 'banco') setTimeout(() => { const t = [...document.querySelectorAll('.app h2')].find(x => /Banco novo/.test(x.textContent)); if (t) t.scrollIntoView({ behavior: 'smooth' }); }, 1800); break;
        case 'distribuicao': await telaDistribuicao(); break;
        case 'configuracoes': telaConfiguracoes(); break;
        case 'senha': telaSenha(); break;
        case 'agenda': await telaAgenda(params); break;
        case 'audiencias': await telaAudiencias(params); break;
        case 'chat': await telaChat(params); break;
        case 'compromisso': await telaCompromisso(params); break;
        case 'central': location.replace('#/prazos'); break;
        case 'prazos': await telaPrazos(params); break;
        case 'prazo': await telaPrazo(id, params); break;
        case 'intimacao': await telaIntimacao(decodeURIComponent(id || '')); break;
        case 'ia': await telaIA(params); break;
        case 'inss': if (id) await telaInssPedido(id); else await telaInss(params); break;
        case 'horas': await telaHoras(params); break;
        case 'juridico': await telaJuridico(params); break;
        case 'financeiro': if (id === 'receber') await telaAReceber(params); else if (id === 'caixa') await telaCaixa(params); else await telaFinanceiro(params); break;
        case 'tarefas': await telaTarefas(params); break;
        case 'relatorios': await telaRelatorios(params); break;
        case 'marketing': await telaMarketing(params); break;
        case 'organizar': await telaOrganizar(params); break;
        case 'crm': if (!sessao.usuario.pode.usuarios) { mostrar(h('div', { class: 'nota alerta' }, 'O CRM / Funil é só da administração.')); break; } await G().telaCrm(params); break;
        case 'conversas': if (!sessao.usuario.pode.usuarios) { mostrar(h('div', { class: 'nota alerta' }, 'As conversas do WhatsApp são só da administração.')); break; } await G().telaConversas(params); break;
        case 'calculadoras': await G().telaCalculadoras(params); break;
        case 'transcricao': await G().telaTranscricao(params); break;
        case 'padroes': await G().telaPadroes(params); break;
        case 'recibos': location.replace('#/financeiro?ver=recibos'); return;
        case 'pecas': case 'prompts': location.replace('#/transcricao'); return;
        case 'honorario': await telaHonorario(id, params); break;
        case 'future':
          if (!sessao.usuario.pode.future) { mostrar(h('div', { class: 'nota alerta' }, 'Você não tem acesso ao painel do Edifício Future.')); break; }
          if (!window.FUTURE) { mostrar(h('div', { class: 'nota alerta' }, 'Atualize a página (F5) para abrir o painel do Edifício Future.')); break; }
          await window.FUTURE.tela(caminho.split('/').slice(1).map(decodeURIComponent), params); break;
        default: await telaInicio(); extrasDoInicio(n);
      }
    } catch (e) {
      if (e && e.obsoleto) return;
      if (sessao) mostrar(h('div', { class: 'nota alerta' }, h('p', {}, e.message), botao('Tentar de novo', () => rota())));
    }
  }

  /* 8.12.2: depois do Início: aviso do funil (só administração) e, bem discreto no fim, o guia para quem chegou agora. */
  function extrasDoInicio(n) {
    if (n !== rotaN || !sessao) return;
    const fim = h('p', { class: 'ini-guia' }, h('a', { href: '#/padroes' }, '📘 Chegou agora no escritório? Veja os padrões operacionais (como trabalhamos)'));
    app.append(fim);
    if (sessao.usuario.pode.usuarios && window.GESTAO) api('whats.conversas', {}).then(r => {
      if (n !== rotaN || !r || !r.itens) return;
      const esperando = r.itens.filter(c => +c.nao_lidas && c.estado === 'humano');
      if (!esperando.length) return;
      const lst = app.querySelector('.oqf-lista');
      if (lst) { lst.append(linhaOQF('WhatsApp', '', `${esperando.length} conversa${esperando.length === 1 ? '' : 's'} esperando a equipe`, esperando.slice(0, 3).map(c => (c.nome || c.telefone).split(' ')[0]).join(', '), 'Responder', '#/conversas')); const v = app.querySelector('.oqf-vazio'); if (v) v.classList.add('oculto'); return; }
      const faixa = h('a', { class: 'ini-crm ini-wz', href: '#/conversas' }, h('strong', {}, `💬 WhatsApp: ${esperando.length} conversa${esperando.length === 1 ? '' : 's'} esperando a equipe`),
        h('span', {}, ' · ' + esperando.slice(0, 3).map(c => (c.nome || c.telefone).split(' ')[0]).join(', ')));
      const topo = app.querySelector('.ini-topo'); if (topo) topo.after(faixa); else app.prepend(faixa);
    }).catch(() => {});
    if (sessao.usuario.pode.usuarios && window.GESTAO) api('crm.listar', {}).then(r => {
      if (n !== rotaN) return;
      const hoje = hojeISO();
      const abertos = r.leads.filter(l => !['ganho', 'perdido'].includes(l.etapa));
      const responder = abertos.filter(l => l.etapa === 'novo' || (l.proxima_data && l.proxima_data <= hoje));
      if (!responder.length) return;
      const lst = app.querySelector('.oqf-lista');
      if (lst) { lst.append(linhaOQF('CRM', '', `${responder.length} contato${responder.length === 1 ? '' : 's'} novo${responder.length === 1 ? '' : 's'} para responder`, responder.slice(0, 3).map(l => l.nome.split(' ')[0]).join(', '), 'Responder', '#/crm')); const v = app.querySelector('.oqf-vazio'); if (v) v.classList.add('oculto'); return; }
      const faixa = h('a', { class: 'ini-crm', href: '#/crm' }, h('strong', {}, `📈 Funil: ${responder.length} contato${responder.length === 1 ? '' : 's'} para responder hoje`),
        h('span', {}, ' · ' + responder.slice(0, 3).map(l => l.nome.split(' ')[0]).join(', ') + (responder.length > 3 ? '…' : '') + ' — abrir o CRM'));
      const topo = app.querySelector('.ini-topo'); if (topo) topo.after(faixa); else app.prepend(faixa);
    }).catch(() => {});
  }

  /* 8.12.2 (pedido da usuária): ao entrar numa aba o menu da esquerda recolhe (só os ícones) e a tela fica maior.
     Passar o mouse no menu abre por cima; o botão ☰ do topo do menu fixa aberto/fechado. */
  // 8.13.1 (pedido da usuária: "não quero que abra e feche sozinho"): só o botão ☰ do topo abre/fecha; a escolha fica no computador
  (() => {
    const lat = document.getElementById('lateral'); if (!lat) return;
    let rec = false; try { rec = localStorage.getItem('menu_recolhido') === '1'; } catch (e) { /* ok */ }
    document.body.classList.toggle('menu-recolhido', rec);
    const bt = h('button', { type: 'button', class: 'menu-alternar', 'aria-label': 'Abrir ou fechar o menu', title: 'Abrir / fechar o menu', onclick: () => {
      const r = document.body.classList.toggle('menu-recolhido'); try { localStorage.setItem('menu_recolhido', r ? '1' : '0'); } catch (e) { /* ok */ }
    } }, h('span'), h('span'), h('span'));
    lat.prepend(bt);
  })();

  /* 8.12: telas de gestão (gestao.js). Sem o arquivo (cache velho), pede para atualizar. */
  function G() { if (!window.GESTAO) throw new Error('Atualize a página (F5) para abrir esta tela.'); return window.GESTAO; }
  /* Ferramentas do painel para o módulo do Edifício Future (future.js) e as telas de gestão (gestao.js) */
  window.PAINEL_KIT = { ditado, h, s, api, apiFresco, mostrar, avisar, carregando, campo, aoEnviar, botao, tabela, reais, dataBR, hojeISO, secao, telefoneWhats, grafRosca, grafBarras, grafCols, comSetas,
    nomeProprioJS, primeiroNome, icone, get sessao() { return sessao; }, rota: () => rota() };

  window.addEventListener('hashchange', rota);

  // Segurança: o painel nunca abre dentro de outro site (evita golpe de "clique escondido")
  if (window.top !== window.self) { document.body.replaceChildren(); window.top.location = window.self.location.href; }

  // Segurança: 1 hora sem mexer no painel encerra a sessão
  const INATIVO_MS = 60 * 60 * 1000; // 8.21 (pedido da usuária): 1 hora parado
  let ultimoUso = Date.now();
  ['click', 'keydown', 'mousemove', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, () => { ultimoUso = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (sessao && Date.now() - ultimoUso > INATIVO_MS) { sair(false); avisar('Você ficou 1 hora sem usar o painel. Por segurança, entre de novo.', true); }
  }, 60 * 1000);

  // Início e Intimações se atualizam sozinhos a cada 10 minutos (o robô lê de 6 em 6 horas)
  setInterval(() => {
    if (!sessao || sujo || document.hidden) return;
    if (!/^#\/(prazos|inicio)?(\?|$)/.test(location.hash || '#/')) return;
    const y = window.scrollY;
    rota().then(() => window.scrollTo(0, y));
  }, 10 * 60 * 1000);

  sessao = ler('painel_sessao');
  if (sessao) recuperarMemoria();
  if (sessao) montarTopo(); else document.body.classList.add('sem-sessao');
  rota().then(() => { if (sessao) preaquecer(); });
})();
