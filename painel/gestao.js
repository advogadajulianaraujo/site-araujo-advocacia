/* Painel Araújo Advocacia — 8.12: telas de gestão
   CRM / Funil · Propostas · Calculadoras · Transcrição e resumos · Peças com IA · Biblioteca de prompts ·
   Padrões operacionais · Recibos · Painel financeiro.
   Carrega ANTES do painel.js e usa as ferramentas dele (window.PAINEL_KIT), como o future.js. */
(() => {
  'use strict';
  const K = () => window.PAINEL_KIT;
  const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const din = v => v === null || v === undefined ? '•••••' : BRL.format(+v || 0);
  const num = v => { const n = parseFloat(String(v || '').replace(/\s/g, '').replace(/R\$/i, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
  const hojeISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const dataBR = iso => iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
  const mesBR = m => { const n = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return m ? n[+m.slice(5, 7) - 1] + '/' + m.slice(2, 4) : ''; };
  const primeiro = n => { const p = String(n || '').trim().split(/\s+/)[0] || ''; return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase(); };
  const zap = (tel, msg) => { const t = K().telefoneWhats(tel); return t ? `https://wa.me/${t}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`; };
  const copiar = async (txt, ok) => { try { await navigator.clipboard.writeText(txt); K().avisar(ok || 'Copiado.'); } catch (e) { K().avisar('Não consegui copiar: selecione o texto e use Ctrl+C.', true); } };
  const dialogo = (cls, ...filhos) => {
    const { h } = K();
    const d = h('dialog', { class: 'dialogo g-dialogo ' + (cls || '') },
      h('button', { type: 'button', class: 'g-fechar', 'aria-label': 'Fechar', onclick: () => d.close() }, '×'), ...filhos);
    d.addEventListener('close', () => setTimeout(() => d.remove(), 50));
    document.body.append(d); d.showModal(); return d;
  };
  const topo = (kicker, titulo, texto, ...acoes) => {
    const { h } = K();
    return h('header', { class: 'carteira-topo' },
      h('div', { class: 'carteira-tit' }, h('span', { class: 'carteira-kicker' }, kicker), h('h1', {}, titulo), texto ? h('p', {}, texto) : null),
      acoes.length ? h('div', { class: 'carteira-acoes' }, ...acoes) : null);
  };
  const numero = (cls, valor, rotulo, sub) => { const { h } = K(); return h('div', { class: 'fin-num ' + cls }, h('span', { class: 'fin-num-rot' }, rotulo), h('b', {}, valor), sub ? h('span', { class: 'fin-num-sub' }, sub) : null); };
  const iaFaixa = () => { const { h } = K(); return h('div', { class: 'g-ia-faixa' }, h('strong', {}, 'A IA está aqui para nos auxiliar, nunca para nos substituir.'), ' Ela aprimora a escrita e ajuda a enxergar pontos do processo; tudo o que ela escreve é rascunho: confira fatos, artigos e datas antes de usar.'); };
  /** Markdown simples → elementos (títulos, listas, tabelas, negrito). Nada de HTML vindo da IA entra na tela. */
  function mdParaDom(md) {
    const { h } = K();
    const inline = t => { const out = []; String(t).split(/(\*\*[^*]+\*\*)/g).forEach(p => { if (/^\*\*[^*]+\*\*$/.test(p)) out.push(h('strong', {}, p.slice(2, -2))); else if (p) out.push(p); }); return out; };
    const box = h('div', { class: 'g-md' }); const linhas = String(md || '').replace(/\r/g, '').split('\n'); let i = 0, lista = null;
    while (i < linhas.length) {
      const s = linhas[i].trim(); let m;
      if (!s) { lista = null; i++; continue; }
      if (/^\|/.test(s)) {
        const rows = [];
        while (i < linhas.length && /^\s*\|/.test(linhas[i])) { const c = linhas[i].trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()); if (!c.every(x => /^:?-{2,}:?$/.test(x) || !x)) rows.push(c); i++; }
        if (rows.length) box.append(h('div', { class: 'g-md-tab' }, h('table', { class: 'tabela' }, h('thead', {}, h('tr', {}, rows[0].map(c => h('th', {}, inline(c.replace(/\*\*/g, '')))))),
          h('tbody', {}, rows.slice(1).map(r => h('tr', {}, r.map(c => h('td', {}, inline(c)))))))));
        lista = null; continue;
      }
      if ((m = /^(#{1,4})\s+(.*)$/.exec(s))) { box.append(h(m[1].length <= 2 ? 'h3' : 'h4', {}, m[2].replace(/\*\*/g, ''))); lista = null; }
      else if ((m = /^[-*•]\s+(.*)$/.exec(s))) { if (!lista || lista.tagName !== 'UL') { lista = h('ul', {}); box.append(lista); } lista.append(h('li', {}, inline(m[1]))); }
      else if ((m = /^\d+[.)]\s+(.*)$/.exec(s))) { if (!lista || lista.tagName !== 'OL') { lista = h('ol', {}); box.append(lista); } lista.append(h('li', {}, inline(m[1]))); }
      else if ((m = /^>\s?(.*)$/.exec(s))) { box.append(h('blockquote', {}, inline(m[1]))); lista = null; }
      else if (/^---+$/.test(s)) { box.append(h('hr')); lista = null; }
      else { box.append(h('p', {}, inline(s))); lista = null; }
      i++;
    }
    return box;
  }

  /* ================================================================ */
  /* CRM / Funil                                                       */
  /* ================================================================ */
  const COR_ETAPA = { novo: '#2f6fd0', contato: '#5b6ee1', cadastro: '#7a4fc0', cliente: '#a04fb0', atendido: '#1d8a8a', proposta: '#c98a12', ganho: '#1f8a4c', perdido: '#9aa0aa' };
  const ETAPAS_ABERTAS = ['novo', 'contato', 'cadastro', 'cliente', 'atendido', 'proposta'];
  /** A política de segurança do painel bloqueia style="…" no HTML; a cor vai pela propriedade CSS (CSSOM), que é permitida. */
  const cor = (el, c) => { el.style.setProperty('--cor', c); return el; };
  const PROX_ETAPA = { novo: 'contato', contato: 'cadastro', cadastro: 'cliente', cliente: 'atendido', atendido: 'proposta', proposta: 'ganho' };
  const ESCRITORIO_LOCAL = 'no escritório (Rua Silvino Moreira Lima Sobrinho, 888, Sala 04, Humaitá, Tubarão/SC, em frente à nova rodoviária)';
  function msgLead(l) {
    const n = primeiro(l.nome), assunto = l.assunto ? ` sobre ${String(l.assunto).toLowerCase()}` : '';
    const quando = l.consulta_em ? `${dataBR(l.consulta_em.slice(0, 10))}${l.consulta_em.length > 10 ? ' às ' + l.consulta_em.slice(11, 16) : ''}` : '[data e hora]';
    switch (l.etapa) {
      case 'lembrar': return `Olá, ${n}! Confirmando a nossa conversa em ${quando}, ${ESCRITORIO_LOCAL} ou por vídeo, como combinamos. Se puder, traga um documento com foto e os documentos do caso. Qualquer imprevisto, me avise por aqui. ${NOME_ESC()}`;
      case 'cadastro': return `Olá, ${n}! Tudo bem? Conseguiu preencher o cadastro pelo link que mandei? Se tiver qualquer dificuldade, me avise que eu ajudo por aqui. ${NOME_ESC()}`;
      case 'cliente': return `Olá, ${n}! Recebemos o seu cadastro, obrigada. Vamos marcar a nossa conversa sobre o seu caso: qual o melhor dia e horário para você? Pode ser no escritório ou por vídeo. ${NOME_ESC()}`;
      case 'atendido': return `Olá, ${n}! Obrigada pela conversa. Como combinamos, vou te mandar a procuração e o contrato de honorários para você conferir e assinar. Se lembrar de algum documento ou detalhe, pode me mandar por aqui. ${NOME_ESC()}`;
      case 'proposta': return `Olá, ${n}! Tudo bem? Conseguiu ver a procuração e o contrato que enviamos? Se ficou alguma dúvida, estou à disposição para explicar. Depois de assinar, é só me mandar por aqui. ${NOME_ESC()}`;
      case 'propostaH': return `Olá, ${n}! Tudo bem? Conseguiu ver a proposta que enviamos? Se ficou alguma dúvida, estou à disposição para explicar. ${NOME_ESC()}`;
      case 'ganho': return `Olá, ${n}! Seja bem-vindo(a) ao escritório. Vou te mandar o contrato e a procuração para assinatura e um guia rápido de como trabalhamos. Qualquer dúvida, é só chamar. ${NOME_ESC()}`;
      default: return `Olá, ${n}! Aqui é do escritório ${NOME_ESC()}. Recebemos o seu contato${assunto}. Podemos conversar agora? Se preferir, me diga o melhor dia e horário.`;
    }
  }
  /** 8.12.2: mensagens prontas para cada situação do atendimento (escolher no cartão). */
  function mensagensLead(l) {
    const n = primeiro(l.nome);
    return [
      ['Mensagem da etapa', msgLead(l)],
      ['Primeira resposta', `Olá, ${n}! Aqui é do escritório ${NOME_ESC()}, obrigada pelo contato. Para eu entender melhor, pode me contar em poucas palavras o que aconteceu e desde quando? Se preferir, podemos marcar uma conversa no escritório ou por vídeo.`],
      ['Pedir documentos', `Olá, ${n}! Para analisarmos o seu caso, pode me mandar por aqui (foto legível ou PDF) os documentos que tiver: documento com foto, comprovante de residência e o que tiver sobre o caso (contratos, mensagens, comprovantes). Obrigada!`],
      ['Lembrar a consulta', msgLead(Object.assign({}, l, { etapa: 'lembrar' }))],
      ['Lembrar o cadastro', msgLead(Object.assign({}, l, { etapa: 'cadastro' }))],
      ['Mandei a procuração e o contrato', msgLead(Object.assign({}, l, { etapa: 'proposta' }))],
      ['Sem resposta (retomar)', `Olá, ${n}! Tudo bem? Estou retomando o seu contato com o escritório. Ainda precisa de ajuda com ${l.assunto ? String(l.assunto).toLowerCase() : 'o seu caso'}? Se preferir, me diga o melhor dia e horário para conversarmos.`],
      ['Depois da proposta de honorários', msgLead(Object.assign({}, l, { etapa: 'propostaH' }))],
      ['Boas-vindas (fechou)', msgLead(Object.assign({}, l, { etapa: 'ganho' }))]
    ];
  }
  /** 8.14: gera o link do cadastro online (vale 15 dias, uso único) e abre o WhatsApp com a mensagem pronta. */
  async function mandarLinkCadastro(alvo, depois) {
    const { h, api, avisar } = K();
    let r;
    try { r = await api('crm.linkCadastro', alvo.id ? { id: alvo.id } : { cliente_id: alvo.cliente_id }); }
    catch (e) { avisar(e.message, true); return; }
    const copiar = h('button', { type: 'button', class: 'btn sec', onclick: async () => { try { await navigator.clipboard.writeText(r.mensagem); avisar('Mensagem copiada.'); } catch (e) { avisar('Não consegui copiar: selecione o texto.', true); } } }, 'Copiar a mensagem');
    const d = dialogo('', h('h2', {}, '📝 Link do cadastro pronto'),
      h('p', {}, 'Mande ao cliente. Quando ele preencher, o cadastro entra em Clientes sozinho e o cartão do funil passa para "Cadastro preenchido".'),
      h('p', { class: 'crm-msg-prev' }, r.mensagem),
      h('p', { class: 'peq' }, 'O link vale 15 dias e só uma vez. Gerar outro invalida o anterior.'),
      h('div', { class: 'g-acoes' }, r.telefone ? h('a', { class: 'btn wa', href: zap(r.telefone, r.mensagem), target: '_blank', rel: 'noopener' }, 'Mandar no WhatsApp') : null, copiar));
    // a tela só é redesenhada quando a janela fecha (redesenhar antes fecharia a janela com o link)
    if (depois) d.addEventListener('close', () => depois());
  }
  function dialogoConsulta(l, depois) {
    const { h, api, avisar, campo } = K();
    const amanha = new Date(Date.now() + 86400000 - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const form = h('form', { class: 'g-form form-grade' }, h('h2', { class: 'largo' }, '📅 Agendar consulta — ' + l.nome),
      campo('data', 'Dia', (l.consulta_em || '').slice(0, 10) || amanha, { tipo: 'date', obrigatorio: true }),
      campo('hora', 'Hora', (l.consulta_em || '').slice(11, 16) || '14:00', { tipo: 'time', obrigatorio: true }),
      campo('modo', 'Como', 'presencial', { opcoes: [['presencial', 'No escritório'], ['video', 'Por vídeo']] }),
      h('p', { class: 'peq largo' }, 'Entra na agenda ATENDIMENTOS do Google e a próxima ação do cartão vira "confirmar na véspera".'),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Agendar')), h('p', { class: 'erro largo' }));
    const d = dialogo('', form);
    K().aoEnviar(form, async f => {
      const r = await api('crm.consulta', { id: l.id, data: f.get('data'), hora: f.get('hora'), modo: f.get('modo') });
      d.close();
      const l2 = Object.assign({}, l, { etapa: 'lembrar', consulta_em: f.get('data') + 'T' + f.get('hora') });
      dialogo('', h('h2', {}, r.agenda ? '✓ Consulta agendada' : 'Consulta anotada'), r.agenda ? null : h('p', { class: 'nota alerta' }, 'Não consegui pôr no Google Agenda: ' + r.erro),
        h('p', {}, `${l.nome} · ${dataBR(f.get('data'))} às ${f.get('hora')} (${f.get('modo') === 'video' ? 'por vídeo' : 'no escritório'}).`),
        h('div', { class: 'g-acoes' }, l.telefone ? h('a', { class: 'btn wa', href: zap(l.telefone, msgLead(l2).replace(` ${ESCRITORIO_LOCAL} ou por vídeo, como combinamos`, f.get('modo') === 'video' ? ' por vídeo (mando o link pouco antes)' : ' ' + ESCRITORIO_LOCAL)), target: '_blank', rel: 'noopener' }, 'Confirmar no WhatsApp') : null));
      if (depois) depois();
    });
  }
  /* 8.96 (desenho aprovado em 14/12/2026): faixa do período, funil agora, "para fazer hoje", quadro de 8 colunas e o contato na gaveta à direita */
  const COR96 = { novo: '#B8332A', contato: '#A84B0A', cadastro: '#2F5E92', cliente: '#1F7F7A', atendido: '#6B47A0', proposta: '#7A5C26', ganho: '#117A4B', perdido: '#D6CFC3' };
  const ini96 = n => String(n || '').replace(/^Dra?\.\s*/i, '').split(/\s+/).filter(x => x && !/^(d[aeo]s?|e)$/i.test(x)).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '?';
  const semNome96 = l => /^[\s+\d().-]{6,}$|^WhatsApp\s*[\d+]/i.test(String(l.nome || '').trim());
  async function telaCrm(params) {
    const { h, api, apiFresco, mostrar, carregando, avisar, botao, sessao, rota, gaveta96, fecharGaveta96 } = K();
    carregando();
    const [r, equipe] = await Promise.all([api('crm.listar', {}), api('equipe.listar', {}).catch(() => [])]);
    const m = r.metricas, nomeE = Object.fromEntries(r.etapas), rh = sessao.usuario.pode.ocultarValores;
    const nomeP = u => (equipe.find(p => p.usuario === u) || {}).nome || u || '';
    const visao = ['quadro', 'lista', 'metricas'].includes(params.get('ver')) ? params.get('ver') : 'quadro';
    const busca = (params.get('q') || '').trim(), canal = params.get('canal') || '', resp = params.get('resp') || '', f = params.get('f') || '';
    const ir = mud => { const q = new URLSearchParams(params); Object.entries(mud).forEach(([k, v]) => v ? q.set(k, v) : q.delete(k)); location.hash = '#/crm' + (q.toString() ? '?' + q : ''); };
    const norm = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const recarregar = async () => { await apiFresco('crm.listar', {}); fecharGaveta96(); rota(); };
    const hoje = hojeISO(), amanha = new Date(Date.now() + 86400000 - 3 * 3600000).toISOString().slice(0, 10);
    const aberto = l => !['ganho', 'perdido'].includes(l.etapa);
    // "para fazer hoje" (cada um vira um filtro do quadro)
    const FAZER = {
      responder: ['para responder', l => l.etapa === 'novo' && !l.primeiro_contato_em, 'verm'],
      atrasado: ['com a próxima ação atrasada', l => aberto(l) && l.atrasado, 'verm'],
      consulta: ['consulta amanhã — confirmar', l => aberto(l) && String(l.consulta_em || '').slice(0, 10) === amanha, ''],
      parado: ['parados há 3+ dias', l => aberto(l) && (+l.dias_parado || 0) >= 3, 'amb'],
      nome: ['nome a confirmar', l => aberto(l) && semNome96(l), 'amb']
    };
    const filtrados = r.leads.filter(l => (!busca || norm([l.nome, l.telefone, l.assunto, l.area].join(' ')).includes(norm(busca))) && (!canal || l.canal === canal) && (!resp || l.responsavel === resp) && (!FAZER[f] || FAZER[f][1](l)));
    const mover = async (l, etapa) => {
      if (etapa === l.etapa) return;
      if (etapa === 'perdido') return dialogoPerdido(l, recarregar);
      try { await api('crm.etapa', { id: l.id, etapa }); avisar(`${primeiro(l.nome)} → ${nomeE[etapa]}`); if (etapa === 'ganho' && !l.cliente_id) avisar('Fechou! Use "Virou cliente" para criar o cadastro e gerar o contrato.'); recarregar(); }
      catch (e) { avisar(e.message, true); }
    };
    // ----- gaveta do contato -----
    const abrir = (l, el) => {
      const ordem = r.etapas.map(e => e[0]), at = ordem.indexOf(l.etapa);
      const ms = mensagensLead(l);
      const sel = h('select', { class: 'k9-campo', 'aria-label': 'Mensagem pronta' }, ms.map(([t], i) => h('option', { value: i }, t)));
      const txt = h('textarea', { class: 'k9-campo', rows: 5 }); txt.value = ms[0][1];
      const zapBt = l.telefone ? h('a', { class: 'btn mini wa', href: zap(l.telefone, txt.value), target: '_blank', rel: 'noopener' }, 'Abrir no WhatsApp') : h('p', { class: 'k9-peq' }, 'Sem telefone no cartão.');
      sel.addEventListener('change', () => { txt.value = ms[+sel.value][1]; if (zapBt.href !== undefined) zapBt.href = zap(l.telefone, txt.value); });
      txt.addEventListener('input', () => { if (l.telefone) zapBt.href = zap(l.telefone, txt.value); });
      const nomeIn = semNome96(l) ? h('input', { class: 'k9-campo', placeholder: 'Nome do contato', 'aria-label': 'Nome do contato' }) : null;
      const salvarNome = nomeIn ? botao('Salvar o nome', async () => {
        const nome = nomeIn.value.trim(); if (!nome) return avisar('Escreva o nome.', true);
        const lead = { id: l.id }; ['telefone', 'email', 'canal', 'area', 'temperatura', 'assunto', 'proxima_acao', 'proxima_data', 'consulta_em', 'valor_estimado', 'responsavel', 'indicado_por', 'observacoes'].forEach(k => { lead[k] = l[k] || ''; });
        lead.nome = nome;
        try { await api('crm.salvar', { lead, mesmoAssim: true }); avisar('Nome salvo.'); recarregar(); } catch (e) { avisar(e.message, true); }
      }, 'mini') : null;
      const nota = h('textarea', { class: 'k9-campo', rows: 2, placeholder: 'Anotar a conversa (ou dite 🎙)' });
      const falei = h('input', { type: 'checkbox', checked: l.etapa === 'novo' });
      const anotar = botao('Anotar', async () => {
        if (!nota.value.trim()) return avisar('Escreva a anotação.', true);
        try { await api('crm.anotar', { id: l.id, texto: nota.value, contato: falei.checked }); avisar('Anotado.'); recarregar(); } catch (e) { avisar(e.message, true); }
      }, 'mini');
      const hist = String(l.historico || '').split('\n').filter(Boolean).reverse();
      const quandoEntrou = l.criado_em ? dataBR(String(l.criado_em).slice(0, 10)) : '';
      gaveta96([
        h('div', {}, h('span', { class: 'g96-tipo' }, nomeE[l.etapa] || l.etapa), h('h2', {}, l.nome), h('p', { class: 'k9-sub' }, [l.telefone, l.canal, l.area].filter(Boolean).join(' · '))),
        h('div', { class: 'k9-blk' }, h('h4', {}, 'Etapa'), h('div', { class: 'k9-stp' }, r.etapas.map(([k, n], i) => h('button', { type: 'button', class: i < at && k !== 'perdido' && l.etapa !== 'perdido' ? 'ok' : i === at ? 'at' : '', onclick: () => mover(l, k) }, n)))),
        nomeIn ? h('div', { class: 'k9-alerta' }, 'O robô não achou o nome: pergunte e corrija aqui.', nomeIn, salvarNome) : null,
        h('div', { class: 'k9-blk' }, h('h4', {}, 'O caso'), h('p', {}, l.assunto || 'Sem assunto anotado.'),
          h('dl', { class: 'k9-dl k9-dl-crm' },
            h('dt', {}, 'Próxima ação'), h('dd', { class: l.atrasado ? 'k9-verm' : '' }, (l.proxima_acao || '—') + (l.proxima_data ? ' · ' + dataBR(l.proxima_data) : '') + (l.atrasado ? ' (atrasada)' : '')),
            h('dt', {}, 'Com'), h('dd', {}, nomeP(l.responsavel) || 'sem responsável'),
            h('dt', {}, 'Entrou'), h('dd', {}, [quandoEntrou, l.canal].filter(Boolean).join(' · ') || '—'),
            l.consulta_em ? [h('dt', {}, 'Consulta'), h('dd', {}, dataBR(l.consulta_em.slice(0, 10)) + (l.consulta_em.length > 10 ? ' às ' + l.consulta_em.slice(11, 16) : ''))] : null,
            !rh && l.valor_estimado ? [h('dt', {}, 'Honorário estimado'), h('dd', {}, din(l.valor_estimado))] : null,
            l.indicado_por ? [h('dt', {}, 'Indicado por'), h('dd', {}, l.indicado_por)] : null,
            l.etapa === 'perdido' && l.motivo_perda ? [h('dt', {}, 'Não fechou'), h('dd', {}, l.motivo_perda)] : null,
            l.cliente_id ? [h('dt', {}, 'Cliente'), h('dd', {}, h('a', { href: '#/cliente/' + l.cliente_id }, 'abrir a ficha'), l.processo ? [' · ', h('a', { href: '#/processo/' + l.processo.id }, 'processo: ' + (l.processo.protocolar ? 'Protocolar' : l.processo.etapa || 'abrir'))] : null)] : null,
            l.proposta_url ? [h('dt', {}, 'Proposta'), h('dd', {}, h('a', { href: l.proposta_url, target: '_blank', rel: 'noopener' }, 'abrir a proposta'))] : null)),
        h('div', { class: 'k9-blk' }, h('h4', {}, 'Mensagem pronta'), sel, txt, h('div', { class: 'k9-acoes96' }, zapBt, l.telefone ? botao('Copiar', () => copiar(txt.value, 'Mensagem copiada.'), 'mini sec') : null)),
        h('div', { class: 'k9-blk' }, h('h4', {}, 'Conversa'),
          h('div', {}, nota, K().ditado ? K().ditado(nota, l.cliente_id) : null),
          h('div', { class: 'k9-acoes96' }, h('label', { class: 'k9-chk' }, falei, h('span', {}, 'falei com a pessoa')), anotar),
          hist.length ? h('ol', { class: 'k9-hist' }, hist.slice(0, 30).map(x => h('li', {}, x))) : null)
      ], [
        botao(l.consulta_em ? 'Remarcar consulta' : 'Agendar consulta', () => { fecharGaveta96(); dialogoConsulta(l, recarregar); }, ''),
        ['novo', 'contato', 'cadastro'].includes(l.etapa) ? botao('Link do cadastro', () => { fecharGaveta96(); mandarLinkCadastro(l, recarregar); }, 'sec') : null,
        botao('Proposta', () => { fecharGaveta96(); dialogoProposta(l, recarregar); }, 'sec'),
        l.cliente_id ? h('a', { class: 'btn sec', href: '#/cliente/' + l.cliente_id }, 'Ficha do cliente') : botao('Virou cliente', async ev => {
          ev.target.disabled = true;
          try { const x = await api('crm.converter', { id: l.id }); avisar(x.existente ? `Ligado ao cadastro de ${x.nome_existente}.` : 'Cadastro criado. Complete os dados e gere o contrato na Biblioteca.'); location.hash = '#/cliente/' + x.cliente_id; }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; } }, 'sec'),
        l.etapa !== 'perdido' ? botao('Não fechou', () => { fecharGaveta96(); dialogoPerdido(l, recarregar); }, 'sec') : null,
        botao('Editar', () => { fecharGaveta96(); dialogoLead(l, r, equipe, recarregar); }, 'sec')
      ], l.nome);
      if (el) el.classList.add('sel');
    };
    // ----- cartão e quadro -----
    const tag = (t, c) => h('span', { class: 'k9-tag' + (c ? ' ' + c : '') }, t);
    const cartao = l => {
      const parado = +l.dias_parado || 0, resp1 = l.etapa === 'novo' && !l.primeiro_contato_em;
      const desde = l.criado_em ? Math.max(0, Date.now() - Date.parse(l.criado_em)) : 0;
      const ha = desde < 3600000 ? Math.max(1, Math.round(desde / 60000)) + ' min' : desde < 86400000 ? Math.round(desde / 3600000) + ' h' : Math.round(desde / 86400000) + ' d';
      const c = h('article', { class: 'k9-lc', draggable: 'true', tabindex: 0, role: 'button', 'aria-label': l.nome, onclick: () => abrir(l, c), onkeydown: ev => { if (ev.key === 'Enter') abrir(l, c); } },
        h('span', { class: 'n' }, l.nome),
        h('span', { class: 'tags' }, l.area ? tag(l.area) : null, l.canal ? tag(l.canal.replace(/^Robô do WhatsApp$/, 'WhatsApp'), 'ouro') : null, semNome96(l) ? tag('nome a confirmar', 'amb') : null,
          l.cliente_id ? tag('✓ cliente', 'verde') : null, l.processo ? tag(l.processo.protocolar ? 'Protocolar' : l.processo.etapa || 'processo', 'roxo') : null,
          !rh && l.valor_estimado ? tag(din(l.valor_estimado)) : null),
        l.assunto ? h('p', { title: l.assunto }, String(l.assunto).slice(0, 90)) : null,
        l.proxima_acao && aberto(l) ? h('span', { class: 'px' + (l.atrasado ? ' at' : '') }, '→ ' + l.proxima_acao.slice(0, 60) + (l.proxima_data ? ' · ' + dataBR(l.proxima_data).slice(0, 5) : '')) : null,
        l.etapa === 'perdido' && l.motivo_perda ? h('p', {}, 'Motivo: ' + l.motivo_perda) : null,
        h('footer', {}, l.responsavel ? [h('span', { class: 'k9-av' }, ini96(nomeP(l.responsavel))), primeiro(nomeP(l.responsavel)).replace(/^Dra?\.?$/i, nomeP(l.responsavel))] : h('span', {}, 'sem responsável'),
          aberto(l) ? h('span', { class: 'd' + (resp1 ? ' verm' : parado >= 3 ? ' amb' : '') }, resp1 ? 'há ' + ha : parado ? parado + ' d parado' : 'hoje') : null));
      c.addEventListener('dragstart', ev => { ev.dataTransfer.setData('text/plain', l.id); c.classList.add('arrastando'); });
      c.addEventListener('dragend', () => c.classList.remove('arrastando'));
      return c;
    };
    const recente = l => Date.now() - Date.parse(l.ganho_em || l.perdido_em || l.atualizado_em || l.criado_em) < 45 * 86400000;
    const ordCard = (a, b) => (a.atrasado === b.atrasado ? 0 : a.atrasado ? -1 : 1) || String(a.proxima_data || '9999').localeCompare(String(b.proxima_data || '9999'));
    const coluna = (id, nome) => {
      const ls = filtrados.filter(l => l.etapa === id && (aberto(l) || recente(l))).sort(ordCard);
      const col = h('section', { class: 'k9-qc' + (aberto({ etapa: id }) ? '' : ' fim') }, h('header', {}, h('i'), nome, h('em', {}, String(ls.length))),
        ls.length ? ls.map(cartao) : h('p', { class: 'k9-peq k9-qc-v' }, 'Arraste um cartão para cá'));
      col.style.setProperty('--c', COR96[id] || '#C9A46A');
      col.addEventListener('dragover', ev => { ev.preventDefault(); col.classList.add('alvo'); });
      col.addEventListener('dragleave', () => col.classList.remove('alvo'));
      col.addEventListener('drop', ev => { ev.preventDefault(); col.classList.remove('alvo'); const l = r.leads.find(x => x.id === ev.dataTransfer.getData('text/plain')); if (l) mover(l, id); });
      return col;
    };
    // ----- números do período -----
    const per = ['dia', 'semana', 'mes'].includes(params.get('per')) ? params.get('per') : (() => { try { return localStorage.getItem('crm_per') || 'semana'; } catch (e) { return 'semana'; } })();
    try { localStorage.setItem('crm_per', per); } catch (e) { /* ok */ }
    const hojeD = new Date(Date.now() - 3 * 3600000), isoD = d => d.toISOString().slice(0, 10);
    const segunda = d => { const x = new Date(d); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x; };
    const iniPer = per === 'dia' ? isoD(hojeD) : per === 'mes' ? isoD(hojeD).slice(0, 8) + '01' : isoD(segunda(hojeD));
    const iniAnt = per === 'dia' ? isoD(new Date(hojeD.getTime() - 86400000)) : per === 'mes' ? isoD(new Date(Date.UTC(hojeD.getUTCFullYear(), hojeD.getUTCMonth() - 1, 1))) : isoD(new Date(segunda(hojeD).getTime() - 7 * 86400000));
    const noPer = iso => !!iso && String(iso).slice(0, 10) >= iniPer;
    const noAnt = iso => !!iso && String(iso).slice(0, 10) >= iniAnt && String(iso).slice(0, 10) < iniPer;
    const conta = (fn, campo) => r.leads.filter(l => fn(l[campo]) && (campo === 'ganho_em' ? l.etapa === 'ganho' : campo === 'perdido_em' ? l.etapa === 'perdido' : true)).length;
    const nPer = { novos: conta(noPer, 'criado_em'), resp: conta(noPer, 'primeiro_contato_em'), consultas: conta(noPer, 'consulta_em'), ganhos: conta(noPer, 'ganho_em'), perdidos: conta(noPer, 'perdido_em') };
    const nAnt = { novos: conta(noAnt, 'criado_em'), ganhos: conta(noAnt, 'ganho_em') };
    const comp = (a, b) => a === b ? h('em', {}, 'igual ao anterior') : h('em', { class: a > b ? 'up' : 'dn' }, (a > b ? '↑ ' : '↓ ') + Math.abs(a - b) + ' vs. anterior');
    const taxaPer = nPer.ganhos + nPer.perdidos ? Math.round(nPer.ganhos / (nPer.ganhos + nPer.perdidos) * 100) + '%' : '—';
    const tResp = m.respostaHoras === null ? '—' : (m.respostaHoras < 1 ? Math.round(m.respostaHoras * 60) + ' min' : String(m.respostaHoras).replace('.', ',') + ' h');
    const semanas = [];
    for (let k = 7; k >= 0; k--) { const ini = segunda(new Date(hojeD.getTime() - k * 7 * 86400000)), fim = new Date(ini.getTime() + 7 * 86400000), i0 = isoD(ini), i1 = isoD(fim);
      const dentro = iso => iso && String(iso).slice(0, 10) >= i0 && String(iso).slice(0, 10) < i1;
      semanas.push({ nome: k === 0 ? 'esta' : i0.slice(8, 10) + '/' + i0.slice(5, 7), novos: r.leads.filter(l => dentro(l.criado_em)).length, ganhos: r.leads.filter(l => l.etapa === 'ganho' && dentro(l.ganho_em)).length }); }
    const maxS = Math.max(1, ...semanas.map(s => s.novos));
    const barraS = (v, cor) => { const i = h('i'); i.style.setProperty('height', Math.round(v / maxS * 64) + 'px'); i.style.setProperty('background', cor); return i; };
    const contaEt = {}; r.leads.forEach(l => { contaEt[l.etapa] = (contaEt[l.etapa] || 0) + 1; });
    const abertas = r.etapas.filter(([id]) => aberto({ etapa: id }));
    const funilB = h('div', { class: 'k9-funil-b' }, abertas.filter(([id]) => contaEt[id]).map(([id, n]) => { const i = h('i', { title: n + ': ' + contaEt[id] }, String(contaEt[id])); i.style.setProperty('flex', String(contaEt[id])); i.style.setProperty('background', COR96[id]); return i; }));
    const fleg = h('div', { class: 'k9-fleg' }, abertas.map(([id, n]) => { const s = h('span', {}, h('i'), n, h('b', {}, String(contaEt[id] || 0))); s.querySelector('i').style.setProperty('background', COR96[id]); return s; }));
    const melhor = (m.porCanal || []).filter(c => c.ganhos + c.perdidos >= 3 && c.taxa !== null).sort((a, b) => b.taxa - a.taxa)[0];
    const band = h('div', { class: 'k9-crm-band' },
      h('section', { class: 'k9-card' }, h('div', { class: 'k9-ch' }, h('h3', {}, { dia: 'Hoje', semana: 'Esta semana', mes: 'Este mês' }[per]),
        h('span', { class: 'k9-r' }, h('span', { class: 'k9-seg', role: 'group', 'aria-label': 'Período' }, [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(([k, n]) => h('button', { type: 'button', class: per === k ? 'at' : '', onclick: () => ir({ per: k }) }, n))))),
        h('div', { class: 'k9-cn' },
          h('div', {}, h('b', {}, String(nPer.novos)), h('small', {}, 'novos contatos'), comp(nPer.novos, nAnt.novos)),
          h('div', {}, h('b', {}, String(nPer.resp)), h('small', {}, 'respondidos'), h('em', {}, '1ª resposta: ' + tResp)),
          h('div', {}, h('b', {}, String(nPer.consultas)), h('small', {}, 'consultas marcadas')),
          h('div', {}, h('b', {}, String(nPer.ganhos)), h('small', {}, 'fecharam'), comp(nPer.ganhos, nAnt.ganhos)),
          h('div', {}, h('b', {}, String(nPer.perdidos)), h('small', {}, 'não fecharam')),
          h('div', {}, h('b', {}, taxaPer), h('small', {}, 'taxa de fechamento'))),
        h('div', { class: 'k9-sems' }, semanas.map(s => h('div', { title: `${s.novos} novos, ${s.ganhos} fecharam` }, h('span', { class: 'bb' }, barraS(s.novos, '#D6CFC3'), barraS(s.ganhos, '#117A4B')), h('small', {}, s.nome)))),
        h('div', { class: 'k9-leg' }, h('span', {}, (() => { const i = h('i'); i.style.setProperty('background', '#D6CFC3'); return i; })(), 'novos'), h('span', {}, (() => { const i = h('i'); i.style.setProperty('background', '#117A4B'); return i; })(), 'fecharam'), h('span', {}, 'últimas 8 semanas'))),
      h('section', { class: 'k9-card' }, h('div', { class: 'k9-ch' }, h('h3', {}, 'Funil agora'), h('small', {}, m.abertos + ' em aberto' + (!rh && m.valorAberto ? ' · ' + din(m.valorAberto) : ''))),
        h('div', { class: 'k9-cb' }, funilB, fleg,
          h('div', { class: 'k9-dl k9-dl2' }, h('span', { class: 'k9-mudo' }, 'Fechamento (180 dias)'), h('b', {}, m.conversao === null ? '—' : m.conversao + '%'),
            h('span', { class: 'k9-mudo' }, 'Tempo até a 1ª resposta (mediana)'), h('b', {}, tResp),
            melhor ? [h('span', { class: 'k9-mudo' }, 'Canal que mais fecha'), h('b', {}, melhor.canal + ' · ' + melhor.taxa + '%')] : null))));
    const chips = Object.entries(FAZER).map(([k, [rot, fn, c]]) => { const n = r.leads.filter(fn).length; return n || f === k ? h('button', { type: 'button', class: 'k9-hc' + (c ? ' ' + c : '') + (f === k ? ' at' : ''), 'aria-pressed': String(f === k), onclick: () => ir({ f: f === k ? '' : k }) }, h('b', {}, String(n)), rot) : null; }).filter(Boolean);
    const hojeCrm = h('div', { class: 'k9-hoje-crm' }, h('b', {}, 'Para fazer hoje:'), chips.length ? chips : h('span', { class: 'k9-peq' }, 'nada pendente 👏'), f ? h('button', { type: 'button', class: 'btn mini sec', onclick: () => ir({ f: '' }) }, 'mostrar todos') : null);
    const inBusca = h('input', { class: 'k9-campo', type: 'search', value: busca, placeholder: 'Nome, telefone ou assunto', 'aria-label': 'Buscar contatos' });
    inBusca.addEventListener('keydown', ev => { if (ev.key === 'Enter') ir({ q: inBusca.value.trim() }); });
    inBusca.addEventListener('search', () => ir({ q: inBusca.value.trim() }));
    let corpo;
    if (visao === 'lista') {
      corpo = h('div', { class: 'caixa' }, K().tabela(['Contato', 'Etapa', 'Canal', 'Próxima ação', 'Responsável', 'Entrou'], filtrados, l => [
        h('td', { 'data-r': 'Contato' }, h('strong', {}, l.nome), h('div', { class: 'peq' }, [l.telefone, l.area].filter(Boolean).join(' · '))),
        h('td', { 'data-r': 'Etapa' }, cor(h('span', { class: 'tag crm-etapa' }, nomeE[l.etapa] || l.etapa), COR_ETAPA[l.etapa]), l.etapa === 'perdido' && l.motivo_perda ? h('div', { class: 'peq' }, l.motivo_perda) : null),
        h('td', { 'data-r': 'Canal' }, l.canal || '—'),
        h('td', { 'data-r': 'Próxima ação' }, l.proxima_acao || '—', l.proxima_data ? h('div', { class: 'peq' + (l.atrasado ? ' erro' : '') }, dataBR(l.proxima_data)) : null),
        h('td', { 'data-r': 'Responsável' }, nomeP(l.responsavel) || '—'),
        h('td', { 'data-r': 'Entrou' }, dataBR(String(l.criado_em).slice(0, 10)))
      ], l => abrir(l), 'Nenhum contato com esse filtro.'));
    } else if (visao === 'metricas') {
      corpo = blocoMetricasCrm(r, nomeE);
    } else {
      const quadro = h('div', { class: 'k9-quadro' }, r.etapas.map(([id, nome]) => coluna(id, nome)));
      corpo = h('div', {}, quadro, h('p', { class: 'k9-peq k9-nota-ag' }, 'Arraste o cartão para mudar a etapa. "Contrato assinado" e "Não fechou" mostram os últimos 45 dias. O caminho anda sozinho: link do cadastro → cadastro preenchido → procuração e contrato gerados → assinado.'));
    }
    mostrar(h('div', { class: 't96 k9-crm' },
      h('div', { class: 'k9-cab' }, h('div', {}, h('h1', {}, 'Funil de atendimento'), h('p', {}, 'Do primeiro contato ao contrato assinado. Cliente cadastrado pelo painel e pedido do site entram sozinhos.')), h('span', { class: 'k9-esp' }),
        h('div', { class: 'k9-crm-filtros' }, inBusca,
          h('select', { class: 'k9-campo', 'aria-label': 'Responsável', onchange: ev => ir({ resp: ev.target.value }) }, h('option', { value: '' }, 'Toda a equipe'), equipe.map(p => h('option', { value: p.usuario, selected: p.usuario === resp }, p.nome))),
          h('select', { class: 'k9-campo', 'aria-label': 'Canal', onchange: ev => ir({ canal: ev.target.value }) }, h('option', { value: '' }, 'Todos os canais'), (r.canais || []).map(c => h('option', { value: c, selected: c === canal }, c))),
          botao('+ Contato', () => dialogoLead(null, r, equipe, recarregar)), botao('Proposta de honorários', () => dialogoProposta(null, recarregar), 'sec'))),
      band, hojeCrm,
      h('div', { class: 'k9-crm-ver' }, h('div', { class: 'k9-seg', role: 'group', 'aria-label': 'Como ver' }, [['quadro', 'Quadro'], ['lista', 'Lista'], ['metricas', 'Números e motivos']].map(([k, n]) => h('button', { type: 'button', class: visao === k ? 'at' : '', onclick: () => ir({ ver: k === 'quadro' ? '' : k }) }, n))),
        busca || canal || resp || f ? h('span', { class: 'k9-peq' }, `${filtrados.length} de ${r.leads.length} contatos com o filtro`) : null),
      corpo));
    const abrirId = params.get('abrir'); if (abrirId) { const l = r.leads.find(x => x.id === abrirId); if (l) abrir(l); }
  }
  function blocoMetricasCrm(r, nomeE) {
    const { h, grafBarras } = K();
    const m = r.metricas;
    const etapas = ETAPAS_ABERTAS.concat('ganho');
    const tot = etapas.map(e => m.porEtapa[e] ? m.porEtapa[e].n : 0);
    // funil acumulado: quantos chegaram pelo menos até cada etapa (ganhos contam em todas)
    const chegaram = etapas.map((e, i) => tot.slice(i).reduce((a, b) => a + b, 0));
    const max = Math.max(1, chegaram[0]);
    const funil = h('div', { class: 'crm-funil' }, etapas.map((e, i) => {
      const b = h('div', { class: 'crm-funil-barra' }, h('span', {}, nomeE[e]), h('b', {}, String(chegaram[i])), i ? h('em', {}, chegaram[i - 1] ? Math.round(chegaram[i] / chegaram[i - 1] * 100) + '% da etapa anterior' : '') : null);
      b.style.width = Math.max(28, chegaram[i] / max * 100) + '%'; b.style.setProperty('--cor', COR_ETAPA[e]); return b;
    }));
    const piorPasso = etapas.slice(1).map((e, i) => ({ de: nomeE[etapas[i]], para: nomeE[e], taxa: chegaram[i] ? chegaram[i + 1] / chegaram[i] : 1 })).filter(x => x.taxa < 1).sort((a, b) => a.taxa - b.taxa)[0];
    const melhorCanal = m.porCanal.filter(c => c.ganhos + c.perdidos >= 3).sort((a, b) => b.taxa - a.taxa)[0];
    const motivo = m.motivos[0];
    const ideias = [
      piorPasso ? `Onde mais perdemos: de "${piorPasso.de}" para "${piorPasso.para}" (só ${Math.round(piorPasso.taxa * 100)}% passam).` : null,
      melhorCanal ? `Canal que mais fecha: ${melhorCanal.canal} (${melhorCanal.taxa}% de fechamento). Vale investir mais nele.` : null,
      motivo ? `Motivo mais comum de não fechar: ${motivo.motivo} (${motivo.n}).` + (/Preço/.test(motivo.motivo) ? ' Mostre o valor do trabalho antes do preço e ofereça parcelamento.' : /respondeu/.test(motivo.motivo) ? ' Responda mais rápido e faça 3 tentativas de retorno.' : '') : null,
      m.respostaHoras !== null ? (m.respostaHoras > 2 ? `O 1º contato leva ${m.respostaHoras} h (mediana). O ideal é responder em até 15 minutos no horário de atendimento.` : 'Bom tempo de resposta: continue respondendo rápido.') : null,
      m.diasParaFechar !== null ? (m.diasParaFechar < 1 ? 'Em média, os contratos fecham no mesmo dia do primeiro contato.' : `Em média, um contrato fecha ${m.diasParaFechar} dia(s) depois do primeiro contato.`) : null
    ].filter(Boolean);
    return h('div', { class: 'crm-metricas' },
      h('div', { class: 'crm-met-grid' },
        h('div', { class: 'caixa' }, h('h3', {}, 'Funil (todos os contatos)'), funil),
        h('div', { class: 'caixa' }, h('h3', {}, 'O que os números dizem'), ideias.length ? h('ul', { class: 'crm-ideias' }, ideias.map(t => h('li', {}, t))) : h('p', { class: 'peq' }, 'Ainda há poucos contatos para tirar conclusões. Registre todos os contatos no funil: em 1 ou 2 meses os números aparecem.'))),
      h('div', { class: 'crm-met-grid' },
        h('div', { class: 'caixa' }, h('h3', {}, 'Por canal (últimos 180 dias)'),
          K().tabela(['Canal', 'Contatos', 'Fechados', 'Não fechou', 'Fechamento'], m.porCanal, c => [h('td', {}, c.canal), h('td', { class: 'num' }, String(c.leads)), h('td', { class: 'num' }, String(c.ganhos)), h('td', { class: 'num' }, String(c.perdidos)), h('td', { class: 'num' }, c.taxa === null ? '—' : c.taxa + '%')], () => {}, 'Sem contatos nos últimos 180 dias.')),
        h('div', { class: 'caixa' }, h('h3', {}, 'Por que não fechou (180 dias)'), m.motivos.length ? grafBarras(m.motivos.map(x => ({ nome: x.motivo, valor: x.n, cor: 'cinza' }))) : h('p', { class: 'peq' }, 'Nenhum contato marcado como "Não fechou" ainda.'))));
  }
  function dialogoPerdido(l, depois) {
    const { h, api, avisar } = K();
    const motivos = ['Preço / honorários', 'Escolheu outro escritório', 'Não tinha direito / caso inviável', 'Desistiu / sem interesse', 'Não respondeu', 'Fora da área ou da região', 'Outro'];
    const form = h('form', { class: 'g-form' }, h('h2', {}, `${l.nome}: não fechou`), h('p', { class: 'peq' }, 'O motivo mostra onde melhorar (aparece em "Números e motivos").'),
      h('div', { class: 'g-opcoes' }, motivos.map((m, i) => h('label', { class: 'g-opcao' }, h('input', { type: 'radio', name: 'motivo', value: m, required: true, checked: i === 0 }), m))),
      h('label', {}, 'Observação (opcional)'), h('textarea', { name: 'nota', rows: 2 }),
      h('div', { class: 'g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Marcar "Não fechou"')), h('p', { class: 'erro' }));
    const d = dialogo('', form);
    K().aoEnviar(form, async f => { await api('crm.etapa', { id: l.id, etapa: 'perdido', motivo: f.get('motivo'), nota: f.get('nota') }); d.close(); avisar('Anotado.'); depois(); });
  }
  function dialogoLead(l, r, equipe, depois) {
    const { h, api, avisar, campo, sessao } = K();
    const novo = !l; l = l || { etapa: 'novo', temperatura: 'morno', responsavel: sessao.usuario.usuario, proxima_data: hojeISO(), proxima_acao: 'Responder e entender o caso' };
    const nomeE = Object.fromEntries(r.etapas);
    const form = h('form', { class: 'g-form form-grade' },
      h('h2', { class: 'largo' }, novo ? 'Novo contato' : l.nome),
      novo ? null : h('div', { class: 'largo crm-etapas-linha' }, r.etapas.map(([id, nome]) => cor(h('button', { type: 'button', class: 'crm-etapa-bt' + (l.etapa === id ? ' ativa' : ''),
        onclick: async () => { if (id === l.etapa) return; if (id === 'perdido') { d.close(); dialogoPerdido(l, depois); return; } try { await api('crm.etapa', { id: l.id, etapa: id }); d.close(); avisar(`${primeiro(l.nome)} → ${nome}`); depois(); } catch (e) { avisar(e.message, true); } } }, nome), COR_ETAPA[id]))),
      campo('nome', 'Nome', l.nome, { obrigatorio: true, auto: 'off' }),
      campo('telefone', 'WhatsApp / telefone', l.telefone, { modo: 'tel', dica: '(48) 9…' }),
      campo('email', 'E-mail', l.email, { tipo: 'email' }),
      campo('canal', 'Como chegou', l.canal || '', { opcoes: [['', 'Escolha…']].concat(r.canais.map(c => [c, c])) }),
      campo('area', 'Área', l.area || '', { opcoes: [['', '—']].concat(r.areas.map(a => [a, a])) }),
      campo('temperatura', 'Chance de fechar', l.temperatura || 'morno', { opcoes: [['quente', '🔥 Alta'], ['morno', 'Média'], ['frio', '❄ Baixa']] }),
      campo('assunto', 'Assunto / caso', l.assunto, { largo: true, dica: 'Ex.: demitido sem receber a rescisão; aposentadoria negada', max: 300 }),
      campo('proxima_acao', 'Próxima ação', l.proxima_acao, { dica: 'Ex.: ligar para agendar a consulta' }),
      campo('proxima_data', 'Quando', l.proxima_data, { tipo: 'date' }),
      campo('consulta_em', 'Consulta marcada para', l.consulta_em || '', { tipo: 'datetime-local' }),
      campo('valor_estimado', 'Honorário estimado (R$)', l.valor_estimado || '', { modo: 'decimal', dica: 'opcional' }),
      campo('responsavel', 'Responsável', l.responsavel || '', { opcoes: [['', '—']].concat(equipe.map(p => [p.usuario, p.nome])) }),
      campo('indicado_por', 'Indicado por', l.indicado_por || '', { dica: 'se veio por indicação' }),
      h('div', { class: 'largo' }, h('label', { for: 'f-observacoes' }, 'Observações'), h('textarea', { id: 'f-observacoes', name: 'observacoes', rows: 3 }, l.observacoes || '')),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, novo ? 'Cadastrar no funil' : 'Salvar'),
        !novo && l.telefone ? h('a', { class: 'btn sec wa', href: zap(l.telefone, msgLead(l)), target: '_blank', rel: 'noopener' }, 'WhatsApp (mensagem da etapa)') : null),
      h('p', { class: 'erro largo' }));
    const extras = novo ? null : h('div', { class: 'crm-extra' },
      l.telefone ? (() => {
        const ms = mensagensLead(l), sel = h('select', { 'aria-label': 'Mensagem pronta' }, ms.map(([t], i) => h('option', { value: i }, t)));
        const prev = h('p', { class: 'crm-msg-prev' }, ms[0][1]);
        const ir = h('a', { class: 'btn mini wa', href: zap(l.telefone, ms[0][1]), target: '_blank', rel: 'noopener' }, 'Abrir no WhatsApp');
        sel.addEventListener('change', () => { const m = ms[+sel.value][1]; prev.textContent = m; ir.href = zap(l.telefone, m); });
        return h('div', { class: 'crm-msgs' }, h('label', {}, '💬 Mensagem pronta '), sel, ir, prev);
      })() : null,
      h('div', { class: 'crm-extra-acoes' },
        ['novo', 'contato', 'cadastro'].includes(l.etapa) ? h('button', { type: 'button', class: 'btn dourado', onclick: () => { d.close(); mandarLinkCadastro(l, depois); } }, l.etapa === 'cadastro' ? '📝 Mandar o link do cadastro de novo' : '📝 Mandar link do cadastro') : null,
        h('button', { type: 'button', class: 'btn sec', onclick: () => { d.close(); dialogoConsulta(l, depois); } }, l.consulta_em ? '📅 Remarcar a consulta' : '📅 Agendar consulta'),
        h('button', { type: 'button', class: 'btn sec', onclick: () => { d.close(); dialogoProposta(l, depois); } }, l.proposta_url ? 'Gerar nova proposta' : '📄 Gerar proposta de honorários'),
        l.proposta_url ? h('a', { class: 'btn sec', href: l.proposta_url, target: '_blank', rel: 'noopener' }, 'Abrir a proposta') : null,
        l.cliente_id ? h('a', { class: 'btn sec', href: '#/cliente/' + l.cliente_id, onclick: () => d.close() }, 'Abrir a ficha do cliente')
          : h('button', { type: 'button', class: 'btn dourado', onclick: async ev => {
            ev.target.disabled = true;
            try { const x = await api('crm.converter', { id: l.id }); d.close(); avisar(x.existente ? `Ligado ao cadastro de ${x.nome_existente}.` : 'Cadastro criado. Complete os dados e gere o contrato em Documentos e propostas.'); location.hash = '#/cliente/' + x.cliente_id; }
            catch (e) { avisar(e.message, true); ev.target.disabled = false; } } }, '✓ Virou cliente (criar cadastro)'),
        l.etapa !== 'perdido' ? h('button', { type: 'button', class: 'btn sec', onclick: () => { d.close(); dialogoPerdido(l, depois); } }, 'Não fechou') : null),
      (() => {
        const fa = h('form', { class: 'crm-anotar' }, h('label', { for: 'crm-nota' }, 'Anotar conversa'),
          (() => { const ta = h('textarea', { id: 'crm-nota', name: 'texto', rows: 2, placeholder: 'Ex.: liguei, vai mandar os documentos amanhã (ou dite 🎙)' }); return h('div', {}, ta, K().ditado ? K().ditado(ta, l.cliente_id) : null); })(),
          h('div', { class: 'crm-anotar-linha' }, h('label', {}, h('input', { type: 'checkbox', name: 'contato', checked: l.etapa === 'novo' }), ' falei com a pessoa'),
            h('button', { type: 'submit', class: 'btn mini' }, 'Anotar')), h('p', { class: 'erro' }));
        K().aoEnviar(fa, async f => { await api('crm.anotar', { id: l.id, texto: f.get('texto'), contato: f.get('contato') === 'on' }); d.close(); avisar('Anotado.'); depois(); });
        return fa;
      })(),
      h('h3', {}, 'Histórico'), h('ol', { class: 'crm-hist' }, String(l.historico || '').split('\n').filter(Boolean).reverse().map(x => h('li', {}, x))),
      h('p', { class: 'peq' }, `Etapa: ${nomeE[l.etapa] || l.etapa} · entrou em ${dataBR(String(l.criado_em).slice(0, 10))}` + (l.motivo_perda ? ` · não fechou: ${l.motivo_perda}` : '')));
    const d = dialogo('crm-dialogo', form, extras);
    K().aoEnviar(form, async f => {
      const lead = { id: novo ? undefined : l.id };
      ['nome', 'telefone', 'email', 'canal', 'area', 'temperatura', 'assunto', 'proxima_acao', 'proxima_data', 'consulta_em', 'valor_estimado', 'responsavel', 'indicado_por', 'observacoes'].forEach(k => { lead[k] = f.get(k) || ''; });
      if (!lead.telefone && !lead.email) throw new Error('Informe o telefone ou o e-mail.');
      try { await api('crm.salvar', { lead }); }
      catch (e) { if (/Já existe um contato/.test(e.message) && confirm(e.message + '\n\nCadastrar mesmo assim?')) await api('crm.salvar', { lead, mesmoAssim: true }); else throw e; }
      d.close(); avisar(novo ? 'Contato no funil.' : 'Salvo.'); depois();
    });
  }

  /* ---------- Proposta de honorários ---------- */
  function dialogoProposta(l, depois, cli) { // 8.95: cli = { id, nome, area } (Biblioteca: o cliente já escolhido; o PDF vai para a pasta dele)
    const { h, api, avisar, campo } = K();
    const form = h('form', { class: 'g-form form-grade' },
      h('h2', { class: 'largo' }, 'Proposta de honorários'),
      h('p', { class: 'peq largo' }, 'Gera um documento no padrão do escritório (Google Docs + PDF), com o que está incluído, os honorários, como trabalhamos e a validade. ' + (l ? 'O cartão vai para "Proposta enviada".' : '')),
      l ? null : cli ? h('p', { class: 'largo' }, 'Para: ', h('strong', {}, cli.nome)) : campo('nome', 'Para quem', '', { obrigatorio: true }),
      campo('area', 'Área', (l && l.area) || (cli && cli.area) || '', { opcoes: [['', 'Escolha…'], ['Trabalhista', 'Trabalhista'], ['Previdenciário', 'Previdenciário'], ['Família', 'Família'], ['Cível', 'Cível e consumidor'], ['Criminal', 'Criminal'], ['Empresarial', 'Empresarial']] }),
      campo('validade', 'Validade (dias)', '15', { modo: 'numeric' }),
      h('div', { class: 'largo' }, h('label', { for: 'f-objeto' }, 'Objeto (o serviço)'), h('textarea', { id: 'f-objeto', name: 'objeto', rows: 2, required: true, placeholder: 'Ex.: Ajuizamento de reclamação trabalhista contra a ex-empregadora para cobrança das verbas rescisórias, horas extras e FGTS.' }, (l && l.assunto) || '')),
      h('fieldset', { class: 'largo g-campo' }, h('legend', {}, 'Honorários'),
        h('div', { class: 'g-opcoes linha' }, [['fixo', 'Valor fixo'], ['exito', 'Só êxito (%)'], ['misto', 'Fixo + êxito'], ['mensal', 'Mensal (assessoria)']].map(([v, t], i) =>
          h('label', { class: 'g-opcao' }, h('input', { type: 'radio', name: 'forma', value: v, checked: i === 0, onchange: () => mostrarCampos() }), t))),
        h('div', { class: 'form-grade' },
          campo('valor', 'Valor total (R$)', (l && l.valor_estimado) || '', { modo: 'decimal' }),
          campo('entrada', 'Entrada (R$)', '', { modo: 'decimal', dica: 'opcional' }),
          campo('parcelas', 'Parcelas', '1', { modo: 'numeric' }),
          campo('percentual', 'Êxito (%)', '30', { modo: 'decimal' }),
          campo('mensal', 'Valor mensal (R$)', '', { modo: 'decimal' }),
          campo('dia', 'Vencimento (dia)', '10', { modo: 'numeric' }))),
      h('div', { class: 'largo' }, h('label', { for: 'f-inclui' }, 'O que está incluído (deixe em branco para usar o padrão da área; um item por linha)'), h('textarea', { id: 'f-inclui', name: 'inclui', rows: 3 })),
      h('div', { class: 'largo' }, h('label', { for: 'f-obs' }, 'Observações (opcional)'), h('textarea', { id: 'f-obs', name: 'obs', rows: 2 })),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Gerar a proposta')), h('p', { class: 'erro largo' }));
    const mostrarCampos = () => {
      const f = (form.querySelector('[name=forma]:checked') || {}).value;
      const vis = { valor: ['fixo', 'misto'], entrada: ['fixo', 'misto'], parcelas: ['fixo', 'misto'], percentual: ['exito', 'misto'], mensal: ['mensal'], dia: ['mensal'] };
      Object.entries(vis).forEach(([k, fs]) => { const el = form.querySelector('[name=' + k + ']'); if (el) el.closest('div').hidden = !fs.includes(f); });
    };
    mostrarCampos();
    const d = dialogo('', form);
    K().aoEnviar(form, async f => {
      const btn = form.querySelector('button[type=submit]'); btn.textContent = 'Gerando (até 1 min)…';
      try {
        const x = await api('crm.proposta', { lead_id: l ? l.id : '', cliente_id: !l && cli ? cli.id : '', nome: !l && cli ? cli.nome : f.get('nome'), area: f.get('area'), objeto: f.get('objeto'), validade: f.get('validade'), inclui: f.get('inclui'), obs: f.get('obs'),
          honorarios: { forma: f.get('forma'), valor: num(f.get('valor')), entrada: num(f.get('entrada')), parcelas: f.get('parcelas'), percentual: f.get('percentual'), mensal: num(f.get('mensal')), dia: f.get('dia') } });
        d.close();
        dialogo('', h('h2', {}, 'Proposta pronta'), h('p', {}, `Proposta para ${x.nome} salva no Drive.`),
          h('div', { class: 'g-acoes' }, h('a', { class: 'btn', href: x.pdf, target: '_blank', rel: 'noopener' }, 'Abrir o PDF'), h('a', { class: 'btn sec', href: x.doc, target: '_blank', rel: 'noopener' }, 'Editar no Google Docs'),
            h('a', { class: 'btn sec wa', href: zap(x.telefone, x.mensagem), target: '_blank', rel: 'noopener' }, 'Mandar no WhatsApp')),
          h('p', { class: 'peq' }, 'O PDF é anexado à mão no WhatsApp (o arquivo não fica público).'));
        if (depois) depois();
      } finally { btn.textContent = 'Gerar a proposta'; }
    });
  }

  /* ================================================================ */
  /* Calculadoras                                                      */
  /* ================================================================ */
  const lerData = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null; };
  const iso = d => d.toISOString().slice(0, 10);
  const somaDias = (d, n) => new Date(d.getTime() + n * 86400000);
  const somaAnos = (d, n) => { const x = new Date(d.getTime()); x.setUTCFullYear(x.getUTCFullYear() + n); return x; };
  const somaMes = (d, n) => { const x = new Date(d.getTime()); x.setUTCMonth(x.getUTCMonth() + n); return x; };
  const anosCompletos = (a, b) => { let n = b.getUTCFullYear() - a.getUTCFullYear(); if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) n--; return Math.max(0, n); };
  const diasAviso = anos => Math.min(90, 30 + 3 * anos);
  const mesesEntre = (ini, fim) => { let n = 0, a = ini; while (n < 12) { const b = somaMes(a, 1); if (somaDias(b, -1) <= fim) { n++; a = b; } else { if ((fim - a) / 86400000 + 1 >= 15) n++; break; } } return Math.min(12, n); };
  function resultado(linhas, total, notas) {
    const { h } = K();
    return h('div', { class: 'calc-res' }, h('table', { class: 'tabela calc-tab' }, h('tbody', {}, linhas.map(([r, v]) => v === undefined ? h('tr', { class: 'calc-sec' }, h('th', { colspan: 2 }, r)) : h('tr', /^(Total|Líquido|Subtotal|VALOR TOTAL)/.test(r) ? { class: 'calc-total' } : {}, h('th', { scope: 'row' }, r), h('td', { class: 'num' }, typeof v === 'number' ? din(v) : v))),
      total !== null && total !== undefined ? h('tr', { class: 'calc-total' }, h('th', { scope: 'row' }, 'Total'), h('td', { class: 'num' }, typeof total === 'number' ? din(total) : total)) : null)),
      (notas || []).filter(Boolean).map(t => h('p', { class: 'peq' }, t)),
      h('div', { class: 'g-acoes' }, h('button', { type: 'button', class: 'btn mini sec', onclick: () => copiar(linhas.map(([r, v]) => v === undefined ? '\n' + r.toUpperCase() : r + ': ' + (typeof v === 'number' ? din(v) : v)).join('\n') + (total !== null && total !== undefined ? '\nTotal: ' + (typeof total === 'number' ? din(total) : total) : ''), 'Resultado copiado.') }, 'Copiar resultado')));
  }
  const CALCS = [
    ['rescisao', 'Rescisão trabalhista'], ['prescricao', 'Ainda dá tempo? (trabalhista)'], ['prazo', 'Prazo processual'],
    ['correcao', 'Correção e juros'], ['honorarios', 'Honorários e parcelas'], ['datas', 'Entre datas']
  ];
  // INSS 2026 (Portaria MPS/MF nº 13/2026): progressivo por faixa
  const INSS_FAIXAS = [[1621.00, 0.075], [2902.84, 0.09], [4354.27, 0.12], [8475.55, 0.14]];
  const inss = v => { let t = 0, ant = 0; for (const [lim, a] of INSS_FAIXAS) { if (v > ant) t += (Math.min(v, lim) - ant) * a; ant = lim; } return Math.round(t * 100) / 100; };
  // 8.97 (pedido da usuária, com o modelo de cálculo dela): resultado como os cálculos trabalhistas — Dados para o cálculo, Descrição das verbas
  // com Valor | FGTS, o que vem do aviso logo abaixo dele, FGTS do contrato e multa, Deduções e Resumo geral. Clicar na linha mostra a conta.
  const n2 = v => (+v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function tabelaRescisao(r) {
    const { h } = K();
    const br = d => d.toISOString().slice(0, 10).split('-').reverse().join('/');
    const txt = [];
    const t = r.tempo || { anos: r.anos, meses: 0, dias: 0 };
    const tempoTxt = [t.anos ? `${t.anos} ano${t.anos > 1 ? 's' : ''}` : '', t.meses ? `${t.meses} ${t.meses > 1 ? 'meses' : 'mês'}` : '', t.dias ? `${t.dias} dia${t.dias > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' e $1') || 'menos de 1 dia';
    const avisoTxt = r.avisoTrab ? `${r.avisoN || r.avisoTotal} dias: ${r.avisoTrab} trabalhados (até ${br(r.ruptura)}) e ${r.diasAv} indenizados — projeta o contrato até ${br(r.fim)} só pelos indenizados`
      : r.diasAv ? `${String(r.diasAvValor || r.diasAv).replace('.', ',')} dias, indenizado${r.motivo === 'acordo' ? ` (metade de ${r.avisoTotal} — acordo)` : ''} — projeta o contrato até ${br(r.fim)}` : r.motivo === 'justa' ? 'não há (justa causa)' : r.motivo === 'pedido' ? (r.deducoes.some(x => /^Aviso prévio não cumprido/.test(x.rot)) ? 'não cumprido pelo empregado (desconto)' : 'trabalhado ou dispensado pela empresa') : 'trabalhado (sem projeção)';
    const dados = [['Data de admissão', br(r.admissao)], ['Último dia trabalhado', br(r.ruptura)], ['Último salário', n2(r.sal)]];
    if (r.med) dados.push(['Médias e adicionais que integram', n2(r.med)]);
    dados.push(['Motivo da rescisão', r.motivoNome || r.motivo], ['Aviso prévio', avisoTxt], ['Tempo de casa', tempoTxt], ['Prazo para entrar com a ação (2 anos)', `até ${br(new Date(Date.UTC(r.fim.getUTCFullYear() + 2, r.fim.getUTCMonth(), r.fim.getUTCDate())))}`]);
    txt.push('CÁLCULO DE RESCISÃO (estimativa)', ...dados.map(([a, b]) => `${a}: ${b}`), '');
    const corpo = [];
    const cab = (t1, t2, t3) => h('tr', { class: 'rc-cab' }, h('th', { scope: 'col' }, t1), h('th', { scope: 'col', class: 'num' }, t2), h('th', { scope: 'col', class: 'num' }, t3));
    const sec = rot => { corpo.push(h('tr', { class: 'rc-sec' }, h('th', { colspan: 3, scope: 'colgroup' }, rot))); txt.push('', rot.toUpperCase()); };
    const lin = (x, opc) => {
      opc = opc || {};
      const vFgts = opc.soFgts ? x.valor : x.fgts, vVal = opc.soFgts ? null : x.valor;
      const conta = h('tr', { class: 'rc-conta', hidden: true }, h('td', { colspan: 3 }, x.conta || ''));
      const bt = x.conta ? h('button', { type: 'button', class: 'rc-mais', 'aria-expanded': 'false', title: 'Ver como foi calculado', onclick: ev => {
        ev.stopPropagation(); const ab = conta.hidden; conta.hidden = !ab; ev.currentTarget.setAttribute('aria-expanded', String(ab)); ev.currentTarget.textContent = ab ? '−' : '+'; } }, '+') : null;
      const tr = h('tr', { class: ['rc-lin', x.sub ? 'rc-sub' : '', opc.cls || ''].filter(Boolean).join(' ') },
        h('th', { scope: 'row' }, bt, h('span', {}, x.rot.trim())), h('td', { class: 'num' }, vVal === null || vVal === undefined ? '' : n2(vVal)), h('td', { class: 'num rc-f' }, vFgts === null || vFgts === undefined ? '' : n2(vFgts)));
      if (bt) tr.addEventListener('click', () => bt.click());
      corpo.push(tr, conta);
      txt.push(`${x.sub ? '   ' : ''}${x.rot.trim()}: ${vVal === null || vVal === undefined ? '' : n2(vVal)}${vFgts !== null && vFgts !== undefined ? (vVal === null || vVal === undefined ? 'FGTS ' : ' | FGTS ') + n2(vFgts) : ''}${opc.nota ? ' ' + opc.nota : ''}`);
    };
    const tot = (rot, v, f, cls) => { corpo.push(h('tr', { class: 'rc-tot ' + (cls || '') }, h('th', { scope: 'row' }, rot), h('td', { class: 'num' }, v === null ? '' : n2(v)), h('td', { class: 'num rc-f' }, f === null ? '' : n2(f))));
      txt.push(`${rot}: ${v === null ? '' : n2(v)}${f === null ? '' : ' | FGTS ' + n2(f)}`); };
    const fgtsL = Math.round(r.verbas.reduce((s, x) => s + (x.fgts || 0), 0) * 100) / 100;
    corpo.push(cab('Descrição das verbas', 'Valor', 'FGTS'));
    txt.push('DESCRIÇÃO DAS VERBAS (Valor | FGTS)');
    r.verbas.forEach(x => lin(x));
    tot('Total das verbas rescisórias', r.subtotal, fgtsL);
    if (r.anteriores.length) { sec(r.anteriores.some(x => !x.ref) ? 'Parcela anterior em aberto' : 'Parcela anterior — a confirmar');
      r.anteriores.forEach(x => lin(Object.assign({}, x, x.fgtsFora || x.ref ? { fgts: null } : {}), x.ref ? { cls: 'rc-conf', nota: '(a confirmar — não soma)' } : {})); }
    if (r.adicionais && r.adicionais.length) { sec('Adicionais e horas extras não pagos, com reflexos'); r.adicionais.forEach(x => lin(x, x.col === 'fgts' ? { soFgts: true } : {})); }
    if (r.multas.length) { sec('Multas da CLT selecionadas'); r.multas.forEach(x => lin(x)); }
    sec('FGTS do contrato' + (r.fgts.some(x => x.id === 'multa') ? ` e indenização de ${r.pctMulta * 100}%` : ''));
    r.contratual.forEach(x => lin(x, { soFgts: true, cls: 'rc-conf', nota: '(conferência — não soma)' }));
    r.fgts.forEach(x => lin(x.fora ? Object.assign({}, x, { rot: x.rot + ' — já em outro pedido (não soma)' }) : x, { soFgts: true, cls: x.fora ? 'rc-conf' : '' }));
    tot('Total antes dos descontos', r.direto !== undefined ? r.direto : r.subtotal + r.subAnt + r.subAdic + r.subMultas, r.fgtsBruto, 'rc-tot2');
    const tab = h('table', { class: 'rc-tab' }, h('tbody', {}, corpo));
    // deduções
    const ded = [];
    txt.push('', 'DESCONTOS E ABATIMENTOS');
    r.deducoes.forEach(x => { ded.push(h('tr', {}, h('th', { scope: 'row' }, x.rot, x.conta ? h('small', {}, x.conta) : null), h('td', { class: 'num' }, '− ' + n2(x.valor)), h('td', { class: 'num rc-f' }, x.fgts ? '− ' + n2(x.fgts) : ''))); txt.push(`${x.rot}: − ${n2(x.valor)}${x.fgts ? ' | FGTS − ' + n2(x.fgts) : ''}`); });
    ded.push(h('tr', { class: 'rc-tot' }, h('th', { scope: 'row' }, 'Total dos descontos e abatimentos'), h('td', { class: 'num' }, r.subDed ? '− ' + n2(r.subDed) : '0,00'), h('td', { class: 'num rc-f' }, r.subDedFgts ? '− ' + n2(r.subDedFgts) : '')));
    txt.push(`Total dos descontos e abatimentos: ${r.subDed + r.subDedFgts ? '− ' : ''}${n2(r.subDed + r.subDedFgts)}`);
    const tabDed = h('table', { class: 'rc-tab rc-ded' }, h('tbody', {}, ded));
    // resumo geral
    txt.push('', 'RESUMO GERAL');
    const temDed = r.subDed + r.subDedFgts > 0;
    // 8.99: subtotal bruto pago diretamente, depósitos e indenização na conta do FGTS, descontos e "Soma estimada" (nunca "líquido")
    const res = r.resumo.map(([a, v, tipo]) => { txt.push(`${tipo === 'sub' ? '' : '   '}${a}: ${v < 0 ? '− ' + n2(-v) : n2(v)}`); return h('tr', tipo === 'sub' ? { class: 'rc-rsub' } : {}, h('th', { scope: 'row' }, a), h('td', { class: 'num' }, v < 0 ? '− ' + n2(-v) : n2(v))); });
    const rotTotal = 'Soma estimada';
    const obsTotal = r.inssDescontado ? 'com os descontos informados e o INSS do empregado; IR não calculado — não é o valor líquido' : temDed ? 'com os descontos informados; valores brutos, sem INSS e IR' : 'valores brutos, sem INSS e IR';
    res.push(h('tr', { class: 'rc-final' }, h('th', { scope: 'row' }, rotTotal, h('small', {}, obsTotal)), h('td', { class: 'num' }, 'R$ ' + n2(r.total))));
    txt.push(`${rotTotal}: R$ ${n2(r.total)} (${obsTotal})`);
    const el = h('div', { class: 'rc' },
      h('section', { class: 'rc-bloco' }, h('h3', {}, 'Dados para o cálculo'), h('dl', { class: 'rc-dados' }, dados.flatMap(([a, b]) => [h('dt', {}, a), h('dd', {}, b)]))),
      h('section', { class: 'rc-bloco' }, h('div', { class: 'rc-tit' }, h('h3', {}, 'Verbas e FGTS'), h('span', { class: 'peq' }, 'Clique numa linha para ver a conta.')), h('div', { class: 'rc-rola' }, tab)),
      h('section', { class: 'rc-bloco' }, h('h3', {}, 'Descontos e abatimentos'), r.deducoes.length ? null : h('p', { class: 'peq' }, 'Nenhum desconto informado.'), h('div', { class: 'rc-rola' }, tabDed)),
      h('section', { class: 'rc-bloco rc-resumo' }, h('h3', {}, 'Resumo geral'), h('table', { class: 'rc-tab' }, h('tbody', {}, res))));
    return { el, texto: txt.join('\n'), abrirTudo: abrir => { el.querySelectorAll('.rc-conta').forEach(c => { c.hidden = !abrir; }); el.querySelectorAll('.rc-mais').forEach(b => { b.textContent = abrir ? '−' : '+'; b.setAttribute('aria-expanded', String(abrir)); }); } };
  }
  /** 8.49: pergunta em BOTÕES (pedido da usuária: "na calculadora seria melhor que aparecesse só em botões"). Guarda o valor num campo
   *  escondido com o mesmo nome (form.x.value continua funcionando) e avisa o formulário da mudança. */
  function seg(nome, rot, opcoes, valor, extra) {
    const { h } = K();
    const inp = h('input', { type: 'hidden', name: nome, value: valor });
    const bts = opcoes.map(([v, t]) => h('button', { type: 'button', class: 'seg-bt' + (v === valor ? ' ativo' : ''), 'aria-pressed': String(v === valor), onclick: ev => {
      inp.value = v; bts.forEach(b => { const on = b === ev.currentTarget; b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); });
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    } }, t));
    return h('div', { class: 'campo seg-campo' + (extra && extra.largo ? ' largo' : '') }, h('span', {}, rot), h('div', { class: 'seg-grupo', role: 'group', 'aria-label': rot }, bts), inp);
  }
  function calcRescisao(out) {
    const { h, campo } = K();
    const chk = (nome, rot) => h('label', { class: 'g-chk largo' }, h('input', { type: 'checkbox', name: nome }), ' ', rot);
    const feriasBox = h('div', { class: 'largo ferias-periodos' });
    // 8.62 (pedido da usuária: "insalubridade, periculosidade, adicional noturno têm reflexo; mais perto de um perito")
    const simNao = [['nao', 'Não foi pago'], ['sim', 'Era pago no salário']];
    const adicionaisBox = h('details', { class: 'largo calc-adic' }, h('summary', {}, 'Adicionais e horas extras (insalubridade, periculosidade, noturno, extras) — com reflexos'),
      h('div', { class: 'form-grade' },
        seg('ins_grau', 'Insalubridade', [['0', 'Não tem'], ['10', 'Grau mínimo (10%)'], ['20', 'Médio (20%)'], ['40', 'Máximo (40%)']], '0', { largo: true }),
        seg('ins_base', 'Base da insalubridade', [['sm', 'Salário mínimo'], ['piso', 'Piso da categoria']], 'sm'),
        campo('ins_piso', 'Piso da categoria (R$)', '', { modo: 'decimal' }),
        seg('ins_pago', 'A insalubridade…', simNao, 'nao'),
        seg('per', 'Periculosidade (30%)', [['nao', 'Não tem'], ['sim', 'Tem']], 'nao'),
        seg('per_pago', 'A periculosidade…', simNao, 'nao'),
        campo('not_h', 'Adicional noturno: horas por mês entre 22h e 5h', '', { modo: 'numeric', dica: 'horas de relógio; o painel aplica a hora reduzida' }),
        seg('not_pago', 'O adicional noturno…', simNao, 'nao'),
        campo('he50', 'Horas extras a 50% por mês', '', { modo: 'decimal' }),
        seg('he50_pago', 'As horas extras a 50%…', simNao, 'nao'),
        campo('he100', 'Horas extras a 100% por mês (domingos e feriados)', '', { modo: 'decimal' }),
        seg('he100_pago', 'As horas extras a 100%…', simNao, 'nao'),
        campo('divisor', 'Divisor da hora', '220', { opcoes: [['220', '220 (44 h por semana)'], ['200', '200 (40 h por semana)'], ['180', '180 (36 h por semana)']] }),
        h('p', { class: 'peq largo' }, 'Pago na época: entra na remuneração das verbas rescisórias. Não pago: entra o valor dos meses (até 5 anos) com DSR (extras e noturno) e os reflexos em 13º, férias + 1/3, aviso, FGTS e multa. Insalubridade e periculosidade não se acumulam: fica a mais vantajosa.')));
    // 8.98 (pedido da usuária: "olhe de novo a calculadora"): formulário em partes numeradas, na ordem em que se lê a rescisão
    const grupo = (n, tit, expl, ...filhos) => h('fieldset', { class: 'rc-grupo' }, h('legend', {}, h('span', { class: 'rc-n' }, n), tit),
      expl ? h('p', { class: 'peq rc-expl' }, expl) : null, h('div', { class: 'form-grade' }, filhos));
    adicionaisBox.classList.add('rc-grupo');
    // 8.99: aviso misto (trabalhado + indenizado) e depósitos da rescisão que ainda não estão no extrato do FGTS
    const avisoDica = h('p', { class: 'peq largo rc-dica', hidden: true });
    const JA = [['nao', 'Já está nesse valor'], ['sim', 'Ainda não — somar à base']];
    const somarBox = h('div', { class: 'largo rc-somar', hidden: true }, h('span', { class: 'seg-tit' }, 'Depósitos da rescisão — já estão no valor do extrato?'),
      seg('somar_saldo', 'FGTS do saldo de salário (mês da saída)', JA, 'nao'), seg('somar_13', 'FGTS do 13º deste ano', JA, 'nao'),
      h('p', { class: 'peq rc-dica' }, 'Extrato tirado antes de a rescisão ser paga ainda não tem esses depósitos: marque "somar". Diferenças mensais não depositadas e 13º do ano passado em aberto não estão no extrato e entram sozinhos (salvo se já estão em outro pedido).'));
    adicionaisBox.querySelector('summary').replaceChildren(h('span', { class: 'rc-n' }, '5'), 'Adicionais e horas extras ', h('small', {}, '(opcional — insalubridade, periculosidade, noturno, extras, com reflexos)'));
    const form = h('form', { class: 'g-form form-grade rc-form' },
      grupo('1', 'O contrato', null,
        campo('salario', 'Último salário-base (R$)', '', { modo: 'decimal', obrigatorio: true }),
        campo('medias', 'Médias mensais: horas extras, comissões (R$)', '', { modo: 'decimal', dica: 'pagas com habitualidade (opcional)' }),
        campo('admissao', 'Admissão', '', { tipo: 'date', obrigatorio: true }),
        campo('saida', 'Último dia trabalhado', '', { tipo: 'date', obrigatorio: true }),
        campo('motivo', 'Motivo', 'sem_justa', { opcoes: [['sem_justa', 'Dispensa sem justa causa'], ['indireta', 'Rescisão indireta (art. 483)'], ['pedido', 'Pedido de demissão'], ['acordo', 'Acordo (art. 484-A)'], ['justa', 'Justa causa']] }),
        campo('aviso', 'Aviso prévio', 'indenizado', { opcoes: [['indenizado', 'Indenizado'], ['trabalhado', 'Trabalhado']] }),
        campo('av_trab', 'Dias de aviso trabalhados', '', { modo: 'numeric' }),
        campo('av_ind', 'Dias de aviso indenizados', '', { modo: 'numeric' }),
        avisoDica,
        campo('dias_saldo', 'Dias trabalhados no mês da saída', '', { modo: 'numeric', dica: 'vazio = conta pelo último dia trabalhado' })),
      grupo('2', 'Férias e 13º', 'Responda cada pergunta: só entra no cálculo o que NÃO foi pago.',
        feriasBox,
        seg('decimo_ant', '13º do ano passado', [['pago', 'Pago'], ['nao_pago', 'Em aberto'], ['confirmar', 'A confirmar']], 'confirmar', { largo: true }),
        campo('decimo_ant_rem', 'Remuneração daquele ano (R$)', '', { modo: 'decimal', dica: 'vazio = a remuneração atual' }),
        campo('decimo_ant_rec', 'Já recebido desse 13º (R$)', '', { modo: 'decimal', dica: 'parte paga (vai para os descontos)' })),
      grupo('3', 'O que a empresa já pagou', 'Vai para Deduções. Só valores comprovados (holerite, recibo, extrato).',
        campo('saldo_pago', 'Salário do mês da saída já pago (R$)', '', { modo: 'decimal' }),
        campo('decimo_pago', 'Adiantamento do 13º deste ano (R$)', '', { modo: 'decimal' }),
        campo('outros', 'Outros descontos: vale, adiantamento (R$)', '', { modo: 'decimal' })),
      grupo('4', 'FGTS', null,
        seg('fgts_dep', 'A empresa depositou o FGTS todo mês?', [['sim', 'Sim, todos os meses'], ['nao', 'Não depositou'], ['parte', 'Só em parte'], ['outro', 'Os atrasados já estão em outro pedido da inicial'], ['naosei', 'Não sei']], 'naosei', { largo: true }),
        campo('meses_np', 'Meses sem depósito', '', { modo: 'numeric', dica: 'se não tiver o extrato' }),
        campo('fgts', 'Total já depositado — extrato (R$)', '', { modo: 'decimal', dica: 'para achar a diferença' }),
        campo('fgts_base', 'Valor para fins rescisórios do extrato do FGTS (R$)', '', { modo: 'decimal', largo: true, dica: 'base da indenização de 40%' }),
        somarBox,
        h('p', { class: 'peq largo rc-dica' }, 'Indenização de 40%: o FGTS do aviso indenizado e do 13º da projeção não entra na base (TST, Tema 255). Sem o valor do extrato, o painel estima o FGTS do contrato pelos salários.')),
      adicionaisBox,
      grupo('6', 'Multas e INSS', 'Só entram se marcadas.',
        chk('mfgts', 'Indenização (multa) do FGTS: 40% na dispensa sem justa causa e na rescisão indireta; 20% no acordo'),
        chk('m477', 'Multa do art. 477 da CLT (pagamento fora do prazo)'), chk('m467', 'Multa do art. 467 da CLT (verbas incontroversas não pagas na 1ª audiência)'),
        campo('base_m467', 'Base das verbas incontroversas — art. 467 (R$)', '', { modo: 'decimal', largo: true }),
        chk('inss', 'Descontar o INSS do empregado (para conferir o valor líquido do termo de rescisão)')),
      h('div', { class: 'largo g-acoes rc-calcular' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular')));
    const base467 = form.querySelector('[name="base_m467"]');
    // férias: uma pergunta por período aquisitivo completo, refeita quando mudam as datas, o motivo ou o aviso
    // 8.98: nenhuma férias vem marcada (antes vinham todas "não foi paga" e o valor saía inflado): é preciso responder cada uma
    // 8.99: situação de cada período — gozou no prazo | gozou fora do prazo (só se o prazo para conceder já acabou) | não gozou
    let feriasSit = [];
    const marcarBts = (grupoEl, v) => grupoEl.querySelectorAll('.seg-bt').forEach(b => { const on = b.dataset.v === String(v); b.classList.toggle('ativo', on); b.setAttribute('aria-pressed', String(on)); });
    const desenharFerias = () => {
      const adm = lerData(form.admissao.value), sai = lerData(form.saida.value);
      // 13º do ano passado: só pergunta se a admissão foi antes deste ano
      form.decimo_ant.parentElement.hidden = !(adm && sai && adm.getUTCFullYear() < sai.getUTCFullYear());
      if (sai) form.decimo_ant.parentElement.querySelector('span').textContent = `13º de ${sai.getUTCFullYear() - 1}`;
      mostraAnt();
      const ps = window.RESCISAO && window.RESCISAO.periodosFerias ? window.RESCISAO.periodosFerias({ admissao: adm, ruptura: sai }) : [];
      feriasSit = ps.map((p, k) => feriasSit[k] === 'prazo' || feriasSit[k] === 'nao' || (feriasSit[k] === 'fora' && p.vencido) ? feriasSit[k] : null);
      feriasBox.classList.remove('falta');
      if (!ps.length) { feriasBox.replaceChildren(h('p', { class: 'peq' }, adm && sai ? 'Férias: menos de 1 ano completo — entram só as proporcionais (não precisa responder nada aqui).' : 'Férias: informe a admissão e a demissão para perguntar cada ano completo.')); return; }
      const grupos = [];
      const linhaP = (p, k) => {
        const ops = p.vencido ? [['prazo', 'Gozou no prazo'], ['fora', 'Gozou fora do prazo'], ['nao', 'Não gozou']] : [['prazo', 'Gozou'], ['nao', 'Não gozou']];
        const g = h('div', { class: 'seg-grupo', role: 'group', 'aria-label': `${k + 1}º período aquisitivo` }, ops.map(([v, t]) => h('button', { type: 'button', class: 'seg-bt', 'data-v': v, 'aria-pressed': 'false', onclick: () => {
          feriasSit[k] = v; marcarBts(g, v); feriasBox.classList.remove('falta'); form.dispatchEvent(new Event('change')); } }, t)));
        if (feriasSit[k]) marcarBts(g, feriasSit[k]);
        grupos.push(g);
        return h('div', { class: 'seg-campo rc-ferias-lin' }, h('span', {}, `${k + 1}º período aquisitivo: ${p.ini} a ${p.fim}`, h('small', {}, p.vencido ? `prazo para conceder acabou em ${p.conc}` : `prazo para conceder até ${p.conc}`)), g);
      };
      const todas = v => { ps.forEach((_, k) => { feriasSit[k] = typeof v === 'function' ? v(k) : v; marcarBts(grupos[k], feriasSit[k]); }); feriasBox.classList.remove('falta'); form.dispatchEvent(new Event('change')); };
      const atalhos = ps.length > 1 ? h('div', { class: 'rc-atalhos' }, h('span', { class: 'peq' }, 'Responder todas:'),
        h('button', { type: 'button', class: 'btn mini sec', onclick: () => todas('prazo') }, 'Todas gozadas no prazo'),
        h('button', { type: 'button', class: 'btn mini sec', onclick: () => todas(k => k < ps.length - 1 ? 'prazo' : 'nao') }, 'Só a última não foi gozada'),
        h('button', { type: 'button', class: 'btn mini sec', onclick: () => todas('nao') }, 'Nenhuma foi gozada')) : null;
      feriasBox.replaceChildren(h('span', { class: 'seg-tit' }, `Férias de cada período aquisitivo completo (${ps.length})`), atalhos, ...ps.map(linhaP),
        h('p', { class: 'peq rc-dica' }, 'Gozou no prazo = nada a receber. Gozou fora do prazo = recebe a dobra (CLT, art. 137). Não gozou = em dobro só se o prazo para conceder acabou antes da saída; senão, simples.'));
    };
    const mostraAnt = () => { const ab = !form.decimo_ant.parentElement.hidden && form.decimo_ant.value === 'nao_pago';
      form.decimo_ant_rem.parentElement.hidden = !ab; form.decimo_ant_rec.parentElement.hidden = !ab; };
    form.decimo_ant.addEventListener('change', mostraAnt);
    ['admissao', 'saida', 'motivo', 'aviso'].forEach(n => form[n].addEventListener('change', desenharFerias));
    desenharFerias();
    // aviso prévio conforme o motivo (8.97): pedido de demissão tem "não cumpriu" (a empresa pode descontar — CLT, art. 487, § 2º)
    const AVISO_OP = { sem_justa: [['indenizado', 'Indenizado (não trabalhou)'], ['trabalhado', 'Trabalhado (cumpriu todo)'], ['misto', 'Trabalhado + indenizado']],
      pedido: [['trabalhado', 'Cumpriu o aviso (trabalhou)'], ['dispensado', 'A empresa dispensou o cumprimento'], ['nao_cumprido', 'Não cumpriu (a empresa pode descontar)']] };
    let motivoAviso = '';
    const ajustarAviso = () => {
      const m = form.motivo.value, ops = AVISO_OP[m];
      form.aviso.parentElement.hidden = !ops;
      if (m === motivoAviso) return;
      motivoAviso = m;
      if (!ops) return;
      form.aviso.replaceChildren(...ops.map(([v, t]) => h('option', { value: v }, t)));
      form.aviso.value = ops[0][0];
    };
    form.motivo.addEventListener('change', ajustarAviso); ajustarAviso();
    // 8.99: aviso misto — dias trabalhados e indenizados; vazio = 30 trabalhados e o resto indenizado
    const ajustarMisto = () => {
      const on = form.motivo.value === 'sem_justa' && form.aviso.value === 'misto';
      form.av_trab.parentElement.hidden = !on; form.av_ind.parentElement.hidden = !on; avisoDica.hidden = !on;
      if (!on) return;
      const adm = lerData(form.admissao.value), sai = lerData(form.saida.value), tot = adm && sai && sai >= adm ? diasAviso(anosCompletos(adm, sai)) : null;
      const t0 = Math.min(30, tot || 30);
      form.av_trab.placeholder = String(t0); form.av_ind.placeholder = tot ? String(Math.max(0, tot - t0)) : '';
      avisoDica.textContent = (tot ? `Aviso deste contrato: ${tot} dias (30 + 3 por ano completo — Lei 12.506/2011). Vazio = ${t0} trabalhados e ${Math.max(0, tot - t0)} indenizados. ` : '') +
        'O último dia trabalhado é o fim do aviso trabalhado; só os dias indenizados projetam o contrato para o 13º e as férias.';
    };
    ['motivo', 'aviso', 'admissao', 'saida'].forEach(n => form[n].addEventListener('change', ajustarMisto)); ajustarMisto();
    const mostraSomar = () => { somarBox.hidden = !(num(form.fgts_base.value) > 0); };
    form.fgts_base.addEventListener('input', mostraSomar); mostraSomar();
    const mostraNP = () => { const v = form.fgts_dep.value; form.meses_np.parentElement.hidden = v !== 'parte'; form.fgts.parentElement.hidden = v === 'naosei' || v === 'outro'; };
    form.fgts_dep.addEventListener('change', mostraNP); mostraNP();
    const atualizarMultas = () => {
      base467.parentElement.hidden = !form.m467.checked;
      base467.disabled = !form.m467.checked;
      base467.required = form.m467.checked;
      const temMultaFgts = ['sem_justa', 'indireta', 'acordo'].includes(form.motivo.value);
      form.mfgts.disabled = !temMultaFgts;
      if (!temMultaFgts) form.mfgts.checked = false;
    };
    const invalidarResultado = () => {
      atualizarMultas();
      if (out.hasChildNodes()) out.replaceChildren(h('p', { class: 'peq', role: 'status' }, 'Dados alterados. Clique em Calcular para atualizar o resultado.'));
    };
    form.addEventListener('input', invalidarResultado);
    form.addEventListener('change', invalidarResultado);
    atualizarMultas();
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      if (!window.RESCISAO) { out.replaceChildren(h('p', { class: 'erro' }, 'A calculadora não carregou: aperte F5.')); return; }
      if (feriasSit.some(v => v === null)) {
        feriasBox.classList.add('falta');
        out.replaceChildren(h('p', { class: 'erro' }, `Falta responder ${feriasSit.filter(v => v === null).length === 1 ? 'a situação das férias' : 'a situação de cada férias'} (parte 2 · Férias e 13º).`));
        feriasBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
      }
      let r;
      try {
        r = window.RESCISAO.calcular({ salario: num(form.salario.value), medias: num(form.medias.value), admissao: lerData(form.admissao.value), ruptura: lerData(form.saida.value),
          motivo: form.motivo.value, aviso: form.aviso.value, avisoDiasTrab: form.av_trab.value, avisoDiasInd: form.av_ind.value, diasSaldo: form.dias_saldo.value.trim() === '' ? null : +form.dias_saldo.value, saldoPago: num(form.saldo_pago.value),
          feriasSit: feriasSit.slice(), decimoAnoPago: num(form.decimo_pago.value), decimoAnterior: form.decimo_ant.parentElement.hidden ? 'pago' : form.decimo_ant.value,
          decimoAntRem: num(form.decimo_ant_rem.value), decimoAntRecebido: num(form.decimo_ant_rec.value), fgtsDep: form.fgts_dep.value === 'outro' ? 'nao' : form.fgts_dep.value,
          fgtsMesesNP: form.meses_np.value, fgtsComprovado: num(form.fgts.value), fgtsOutroPedido: form.fgts_dep.value === 'outro', multaFgts: form.mfgts.checked,
          fgtsBaseExtrato: num(form.fgts_base.value), somarSaldo: form.somar_saldo.value === 'sim', somar13: form.somar_13.value === 'sim',
          multa477: form.m477.checked, multa467: form.m467.checked, baseMulta467: num(form.base_m467.value), outrosDescontos: num(form.outros.value), inss: form.inss.checked,
          adicionais: (() => { const f = form, he = [];
            if (num(f.he50.value) > 0) he.push({ horas: num(f.he50.value), pct: 50, pago: f.he50_pago.value === 'sim' });
            if (num(f.he100.value) > 0) he.push({ horas: num(f.he100.value), pct: 100, pago: f.he100_pago.value === 'sim' });
            const ad = { divisor: +f.divisor.value || 220, he,
              insal: +f.ins_grau.value ? { grau: +f.ins_grau.value, base: f.ins_base.value, piso: num(f.ins_piso.value), pago: f.ins_pago.value === 'sim' } : null,
              peric: f.per.value === 'sim' ? { ativo: true, pago: f.per_pago.value === 'sim' } : null,
              noturno: num(f.not_h.value) > 0 ? { horas: num(f.not_h.value), pago: f.not_pago.value === 'sim' } : null };
            return ad.insal || ad.peric || ad.noturno || he.length ? ad : null; })() });
      } catch (e) { out.replaceChildren(h('p', { class: 'erro' }, e.message)); return; }
      const t = tabelaRescisao(r);
      const alerta = r.indireta ? h('div', { class: 'calc-alerta' }, h('strong', {}, '⚠ Rescisão indireta (CLT, art. 483): '), 'cálculo para a petição — verbas da dispensa sem justa causa com aviso indenizado, valores BRUTOS, que dependem do reconhecimento pelo juiz. Nada aqui foi pago. Conferir antes de usar.') : null;
      let abertas = false;
      const btContas = h('button', { type: 'button', class: 'btn mini sec', onclick: () => { abertas = !abertas; t.abrirTudo(abertas); btContas.textContent = abertas ? 'Esconder as contas' : 'Mostrar todas as contas'; } }, 'Mostrar todas as contas');
      const imprimir = () => { document.body.classList.add('rc-imprimindo'); const tira = () => { document.body.classList.remove('rc-imprimindo'); window.removeEventListener('afterprint', tira); }; window.addEventListener('afterprint', tira); window.print(); setTimeout(tira, 60000); };
      const notas = [...r.notas,
        r.difMensal ? 'Diferenças mensais de FGTS: entraram no total porque foi informado que a empresa não depositou (ou depositou só em parte).' : r.fgts.some(x => x.id === 'naodep' && x.fora) ? '' : 'FGTS do contrato: a empresa deposita todo mês, por isso aparece em cinza (conferir no extrato do app FGTS) e não soma no total. Marque "Não depositou" (parte 4 · FGTS) se ela não depositou.',
        r.fgts.some(x => x.id === 'multa') ? `Indenização de ${r.pctMulta * 100}%: ${r.extrato ? 'sobre o valor para fins rescisórios informado do extrato do FGTS, mais os depósitos da rescisão marcados como "somar"' : 'sobre o FGTS do contrato estimado pelos salários + o FGTS do saldo e do 13º até a saída (informe o valor para fins rescisórios do extrato para usar o número exato)'}. O FGTS do aviso indenizado e do 13º da projeção não entra na base (TST, Tema 255, tese vinculante; OJ 42, II, da SDI-1).` : '',
        'Resumo: o que a empresa paga direto ao trabalhador (bruto), o que vai para a conta do FGTS (depósitos e indenização) e os descontos informados. A soma estimada é a soma exata dessas linhas; não é o valor líquido (INSS e IR não descontados, salvo se marcado).',
        r.inssDescontado ? 'INSS descontado pela tabela progressiva de 2026, separado no saldo de salário e no 13º. Não há INSS sobre aviso indenizado nem sobre férias indenizadas. IR não calculado.' : `INSS do empregado (só para conferir o termo de rescisão; não foi descontado): ${din(r.inssConferencia)} — sobre o saldo e o 13º. Não há INSS sobre aviso indenizado nem sobre férias indenizadas. IR não calculado.`,
        'Cada linha é arredondada a 2 casas e o total soma exatamente as linhas mostradas. Base: CLT arts. 137, 146, 467, 477, 483, 484-A e 487; Lei 4.090/1962 e Decreto 57.155/1965; Lei 12.506/2011; Lei 8.036/1990; OJ 42, 82, 83 e 195 da SDI-1; Súmulas 171, 261 e 305 do TST. Estimativa: conferir antes de usar.'].filter(Boolean);
      out.replaceChildren(alerta || '', h('div', { class: 'calc-res rc-saida' },
        h('div', { class: 'g-acoes rc-botoes' }, h('button', { type: 'button', class: 'btn mini', onclick: () => copiar(t.texto, 'Resultado copiado.') }, 'Copiar resultado'), h('button', { type: 'button', class: 'btn mini sec', onclick: imprimir }, 'Imprimir / salvar em PDF'), btContas),
        t.el, h('div', { class: 'rc-notas' }, notas.map(x => h('p', { class: 'peq' }, x)))));
      out.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return form;
  }
  function calcPrescricao(out) {
    const { h, campo } = K();
    const form = h('form', { class: 'g-form form-grade' },
      campo('admissao', 'Admissão', '', { tipo: 'date' }), campo('saida', 'Saída', '', { tipo: 'date', obrigatorio: true }),
      campo('aviso', 'Aviso prévio', 'indenizado', { opcoes: [['indenizado', 'Indenizado (projeta)'], ['trabalhado', 'Trabalhado']] }),
      campo('ajuizamento', 'Data do ajuizamento', hojeISO(), { tipo: 'date' }),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular')));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const adm = lerData(form.admissao.value), saida = lerData(form.saida.value), aj = lerData(form.ajuizamento.value) || lerData(hojeISO());
      if (!saida) return;
      const dias = form.aviso.value === 'indenizado' ? diasAviso(adm ? anosCompletos(adm, saida) : 0) : 0;
      const fim = somaDias(saida, dias), limite = somaAnos(fim, 2), alcance = somaAnos(aj, -5);
      const restam = Math.ceil((limite - aj) / 86400000);
      out.replaceChildren(resultado([
        ['Fim do contrato (com projeção do aviso)', dataBR(iso(fim)) + (dias ? ` (+${dias} dias)` : '')],
        ['Prescrição bienal (último dia para ajuizar)', dataBR(iso(limite))],
        ['Situação na data do ajuizamento', restam >= 0 ? `no prazo · faltam ${restam} dias` : `ATENÇÃO: passou ${-restam} dias`],
        ['Prescrição quinquenal: direitos a partir de', dataBR(iso(adm && adm > alcance ? adm : alcance))]
      ], null, ['CF, art. 7º, XXIX; OJ 83 da SDI-1 do TST (aviso indenizado projeta). Verificar causas de interrupção (protesto, ação anterior — Súmula 268 do TST) e de suspensão (menor de idade).']));
    });
    return form;
  }
  function calcPrazo(out) {
    const { h, campo, api } = K();
    const form = h('form', { class: 'g-form form-grade' },
      campo('inicio', 'Ciência / intimação', hojeISO(), { tipo: 'date', obrigatorio: true }),
      campo('dias', 'Prazo (dias)', '15', { modo: 'numeric', obrigatorio: true }),
      campo('contagem', 'Contagem', 'uteis', { opcoes: [['uteis', 'Dias úteis (CPC/CLT)'], ['corridos', 'Dias corridos (penal, material)']] }),
      campo('tribunal', 'Tribunal', 'TJSC', { opcoes: [['TJSC', 'TJSC (Justiça Estadual)'], ['TRT12', 'TRT-12 (Trabalho)'], ['TRF4', 'TRF-4 / JF (Federal)']] }),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular')), h('p', { class: 'erro largo' }));
    K().aoEnviar(form, async f => {
      const r = await api('calc.prazo', { inicio: f.get('inicio'), dias: f.get('dias'), contagem: f.get('contagem'), tribunal: f.get('tribunal') });
      out.replaceChildren(resultado([['Data fatal', h('strong', {}, dataBR(r.fatal))], ['Dias que não contaram', r.pulados.length ? r.pulados.map(p => dataBR(p.data) + ' (' + p.motivo + ')').join(' · ') : 'nenhum além de fins de semana']], null,
        ['Mesmo cálculo do robô (feriados nacionais, forenses, da aba Feriados e recesso de 20/12 a 20/01). A contagem começa no 1º dia útil depois da ciência. Na dúvida, considere o prazo mais curto e confira no sistema do tribunal.']));
    });
    return form;
  }
  function calcCorrecao(out) {
    const { h, campo, api } = K();
    const mesAtual = hojeISO().slice(0, 7);
    const form = h('form', { class: 'g-form form-grade' },
      campo('valor', 'Valor original (R$)', '', { modo: 'decimal', obrigatorio: true }),
      campo('de', 'Desde (mês)', '', { tipo: 'month', obrigatorio: true }),
      campo('ate', 'Até (mês)', mesAtual, { tipo: 'month', obrigatorio: true }),
      campo('indice', 'Correção', 'ipca', { opcoes: [['ipca', 'IPCA (Lei 14.905/2024, cível)'], ['ipcae', 'IPCA-E'], ['inpc', 'INPC'], ['igpm', 'IGP-M'], ['nenhum', 'Sem correção']] }),
      campo('juros', 'Juros', 'legal', { opcoes: [['legal', 'Taxa legal (Selic − IPCA, art. 406 CC)'], ['selic', 'Selic (já inclui correção)'], ['1am', '1% ao mês simples'], ['nenhum', 'Sem juros']] }),
      campo('juros_de', 'Juros desde (mês)', '', { tipo: 'month', dica: 'citação ou vencimento' }),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular')), h('p', { class: 'erro largo' }));
    K().aoEnviar(form, async f => {
      const v = num(f.get('valor')), de = f.get('de'), ate = f.get('ate'), ind = f.get('indice'), jur = f.get('juros'), jde = f.get('juros_de') || de;
      if (!(v > 0)) throw new Error('Informe o valor.');
      const pega = async s => (await api('calc.indices', { serie: s, de, ate })).itens;
      const fator = lista => lista.reduce((t, x) => t * (1 + x.valor / 100), 1);
      let corr = 1, linhas = [['Valor original', v]], ipca = null;
      if (jur === 'selic') {
        const sel = (await pega('selic')).filter(x => x.mes >= jde);
        const fs = fator(sel); linhas.push([`Selic acumulada (${sel.length} meses, desde ${mesBR(jde)})`, ((fs - 1) * 100).toFixed(2).replace('.', ',') + '%']);
        const tot = v * fs; linhas.push(['Valor atualizado (Selic)', tot]);
        out.replaceChildren(resultado(linhas, tot, ['Selic engloba correção e juros (não somar com outro índice). Fonte: Banco Central (SGS 4390). Estimativa: confira com a calculadora do tribunal antes de usar em petição.'])); return;
      }
      if (ind !== 'nenhum') { const l = await pega(ind); corr = fator(l); if (ind === 'ipca') ipca = l; linhas.push([`Correção ${ind.toUpperCase()} (${l.length} meses)`, ((corr - 1) * 100).toFixed(2).replace('.', ',') + '%']); }
      const corrigido = v * corr; linhas.push(['Valor corrigido', corrigido]);
      let juros = 0;
      if (jur === '1am') { const meses = Math.max(0, (+ate.slice(0, 4) - +jde.slice(0, 4)) * 12 + (+ate.slice(5) - +jde.slice(5))); juros = corrigido * 0.01 * meses; linhas.push([`Juros 1% a.m. (${meses} meses)`, juros]); }
      if (jur === 'legal') {
        const sel = (await pega('selic')).filter(x => x.mes >= jde), ip = ipca || await pega('ipca'), mapaI = Object.fromEntries(ip.map(x => [x.mes, x.valor]));
        const taxa = sel.reduce((t, x) => t + Math.max(0, x.valor - (mapaI[x.mes] || 0)), 0);
        juros = corrigido * taxa / 100; linhas.push([`Juros pela taxa legal (${taxa.toFixed(2).replace('.', ',')}% em ${sel.length} meses)`, juros]);
      }
      out.replaceChildren(resultado(linhas, corrigido + juros, ['Fonte dos índices: Banco Central (SGS). Taxa legal = Selic − IPCA do mês, nunca negativa (Lei 14.905/2024; art. 406 do CC). Na Justiça do Trabalho, conferir os critérios da ADC 58 e o cálculo do tribunal. Estimativa: confira antes de usar.']));
    });
    return form;
  }
  function calcHonorarios(out) {
    const { h, campo } = K();
    const form = h('form', { class: 'g-form form-grade' },
      campo('base', 'Valor da causa / do acordo (R$)', '', { modo: 'decimal', obrigatorio: true }),
      campo('pct', 'Êxito (%)', '30', { modo: 'decimal' }),
      campo('sucumb', 'Sucumbência (%)', '10', { modo: 'decimal', dica: 'paga pela outra parte' }),
      campo('fixo', 'Honorário fixo (R$)', '', { modo: 'decimal', dica: 'opcional' }),
      campo('entrada', 'Entrada (R$)', '', { modo: 'decimal', dica: 'opcional' }),
      campo('parcelas', 'Parcelas do fixo', '1', { modo: 'numeric' }),
      campo('venc', '1º vencimento', hojeISO(), { tipo: 'date' }),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular')));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const base = num(form.base.value), pct = num(form.pct.value), suc = num(form.sucumb.value), fixo = num(form.fixo.value), ent = num(form.entrada.value), n = Math.max(1, parseInt(form.parcelas.value, 10) || 1);
      const exito = base * pct / 100, sucV = base * suc / 100;
      const linhas = [['Êxito contratual (' + pct + '%)', exito], ['Sucumbência estimada (' + suc + '%)', sucV], ['Cliente recebe (sem descontar custas)', base - exito]];
      if (fixo) {
        const resto = Math.max(0, fixo - ent), parc = Math.round(resto / (ent ? Math.max(1, n - 1) : n) * 100) / 100, v1 = lerData(form.venc.value) || lerData(hojeISO());
        if (ent) linhas.push(['Entrada', ent]);
        const qtd = ent ? Math.max(1, n - 1) : n;
        for (let i = 0; i < Math.min(qtd, 24); i++) linhas.push([`Parcela ${i + 1}/${qtd} · ${dataBR(iso(somaMes(v1, i + (ent ? 1 : 0))))}`, parc]);
      }
      out.replaceChildren(resultado(linhas, exito + sucV + fixo, ['Total para o escritório = êxito + sucumbência + fixo. Observe a Tabela de Honorários da OAB/SC e o contrato assinado.']));
    });
    return form;
  }
  function calcDatas(out) {
    const { h, campo } = K();
    const form = h('form', { class: 'g-form form-grade' },
      campo('a', 'Data inicial', '', { tipo: 'date', obrigatorio: true }), campo('b', 'Data final', hojeISO(), { tipo: 'date', obrigatorio: true }),
      campo('somar', 'Somar à data inicial', '', { dica: 'ex.: 90 (dias), 6m, 2a' }),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Calcular')));
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const a = lerData(form.a.value), b = lerData(form.b.value); if (!a || !b) return;
      const [x, y] = a <= b ? [a, b] : [b, a];
      let anos = anosCompletos(x, y), d1 = somaAnos(x, anos), meses = 0; while (somaMes(d1, meses + 1) <= y) meses++;
      const dias = Math.round((y - somaMes(d1, meses)) / 86400000), total = Math.round((y - x) / 86400000);
      const linhas = [['Diferença', `${anos} ano(s), ${meses} mês(es) e ${dias} dia(s)`], ['Total em dias', `${total} dias`], ['Idade/tempo em anos', (total / 365.25).toFixed(2).replace('.', ',')]];
      const s = String(form.somar.value || '').trim().toLowerCase(), m = /^(\d+)\s*([dma]?)$/.exec(s);
      if (m) { const n = +m[1], r = m[2] === 'm' ? somaMes(a, n) : m[2] === 'a' ? somaAnos(a, n) : somaDias(a, n); linhas.push([`Data inicial + ${n} ${m[2] === 'm' ? 'meses' : m[2] === 'a' ? 'anos' : 'dias corridos'}`, dataBR(iso(r))]); }
      out.replaceChildren(resultado(linhas, null, []));
    });
    return form;
  }
  async function telaCalculadoras(params) {
    const { h, mostrar } = K();
    const atual = CALCS.some(c => c[0] === params.get('c')) ? params.get('c') : 'rescisao';
    const out = h('div', { class: 'calc-saida', 'aria-live': 'polite' });
    const fn = { rescisao: calcRescisao, prescricao: calcPrescricao, prazo: calcPrazo, correcao: calcCorrecao, honorarios: calcHonorarios, datas: calcDatas }[atual];
    mostrar(topo('Documentos', 'Calculadoras', 'Contas do dia a dia do escritório. São estimativas para orientar: confira sempre com o processo e o cálculo do tribunal.',
      h('a', { class: 'btn sec', href: '#/modelos' }, 'Biblioteca')),
      h('div', { class: 'calc-layout' },
        h('nav', { class: 'calc-menu', 'aria-label': 'Calculadoras' }, CALCS.map(([id, nome]) => h('a', { href: '#/calculadoras?c=' + id, class: id === atual ? 'ativo' : '', 'aria-current': id === atual ? 'page' : null }, nome))),
        h('section', { class: 'caixa calc-corpo' }, h('h2', {}, CALCS.find(c => c[0] === atual)[1]), fn(out), out)));
  }

  /* ================================================================ */
  /* Transcrição e resumos                                             */
  /* ================================================================ */
  const PEDACO = 3 * 1024 * 1024; // 3 MB: múltiplo de 3 (base64 emenda) e de 256 KiB (envio ao Google em partes)
  function b64DeBytes(buf) { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
  async function enviarAudio(blob, nome, progresso) {
    const { api } = K();
    const partes = Math.ceil(blob.size / PEDACO);
    const ini = await api('ia.audioInicio', { tamanho: blob.size, mime: blob.type || 'audio/webm', partes, nome });
    for (let i = 0; i < partes; i++) {
      progresso(`Enviando o áudio… ${Math.round(i / partes * 100)}%`);
      const b64 = b64DeBytes(await blob.slice(i * PEDACO, (i + 1) * PEDACO).arrayBuffer());
      let ok = false, erro;
      for (let t = 0; t < 3 && !ok; t++) { try { await api('ia.audioParte', { id: ini.id, n: i, b64 }); ok = true; } catch (e) { erro = e; await new Promise(r => setTimeout(r, 2000)); } }
      if (!ok) throw erro;
    }
    return ini.id;
  }
  function seletorCasos(clientes, processos) {
    const { h } = K();
    const lista = h('datalist', { id: 'g-clientes' }, clientes.map(c => h('option', { value: c.nome })));
    const inCli = h('input', { name: 'cliente_nome', list: 'g-clientes', placeholder: 'Comece a digitar o nome', autocomplete: 'off' });
    const selProc = h('select', { name: 'processo_id' }, h('option', { value: '' }, 'Sem processo (atendimento)'));
    const achar = () => {
      const c = clientes.find(x => x.nome === inCli.value.trim());
      selProc.replaceChildren(h('option', { value: '' }, c ? 'Sem processo' : 'Escolha o cliente antes'), ...(c ? processos.filter(p => p.cliente_id === c.id).map(p => h('option', { value: p.id }, `${p.numero || 'a ajuizar'} · ${p.area || ''}`)) : []));
      return c;
    };
    inCli.addEventListener('change', achar); inCli.addEventListener('input', () => { if (clientes.some(x => x.nome === inCli.value.trim())) achar(); });
    return { el: h('div', { class: 'form-grade largo' }, h('div', {}, h('label', {}, 'Cliente (opcional — a transcrição vai para as observações dele)'), inCli, lista), h('div', {}, h('label', {}, 'Processo'), selProc)),
      valor: () => { const c = clientes.find(x => x.nome === inCli.value.trim()); return { cliente_id: c ? c.id : '', processo_id: selProc.value }; }, inCli, selProc, achar };
  }
  function mostrarResumo(x, alvo) {
    const { h, api, avisar } = K();
    const txt = h('textarea', { rows: 8, class: 'g-texto-cliente' }, x.cliente || '');
    const wa = () => zap(x.telefone, `Olá, ${primeiro(x.nome) || ''}! Segue o resumo da nossa ${/udi/i.test(x.titulo) ? 'audiência' : 'conversa'}:\n\n${txt.value}\n\nQualquer dúvida, estou à disposição. ${NOME_ESC()}`);
    const a = h('a', { class: 'btn wa', href: wa(), target: '_blank', rel: 'noopener', onclick: () => { a.href = wa(); } }, 'Mandar no WhatsApp');
    alvo.replaceChildren(h('div', { class: 'caixa g-resultado' },
      h('h2', {}, (x.criado_em ? '' : '✓ Resumo pronto: ') + x.titulo + (x.criado_em ? ' · ' + dataBR(x.data_ato) : '')),
      x.nome || x.numero ? h('p', { class: 'peq' }, [x.nome, x.numero].filter(Boolean).join(' · ')) : null,
      h('div', { class: 'g-acoes' }, h('a', { class: 'btn', href: x.doc, target: '_blank', rel: 'noopener' }, 'Abrir o documento completo (Google Docs)')),
      h('h3', {}, 'Para o cliente (pode editar antes de mandar)'), txt,
      x.documentos && x.documentos.length ? h('div', { class: 'g-docs' }, h('h4', {}, 'Documentos para pedir'), h('ul', {}, x.documentos.map(d => h('li', {}, d))),
        h('a', { class: 'btn mini sec wa', target: '_blank', rel: 'noopener', href: zap(x.telefone, `Olá, ${primeiro(x.nome) || ''}! Para darmos andamento, pode me mandar por aqui (foto legível ou PDF):\n\n${x.documentos.map(d => '• ' + d).join('\n')}\n\nSe faltar algum, me avise. Obrigada! ${NOME_ESC()}`) }, 'Pedir os documentos no WhatsApp')) : null,
      h('div', { class: 'g-acoes' }, a, h('button', { type: 'button', class: 'btn sec', onclick: () => copiar(txt.value, 'Texto copiado.') }, 'Copiar'),
        x.publicado === 'sim' ? h('button', { type: 'button', class: 'btn sec', onclick: async ev => {
          ev.target.disabled = true;
          try { await api('ia.transcricaoPublicar', { id: x.id, publicar: false }); avisar('Tirado do Acompanhe.'); ev.target.textContent = 'Fora do Acompanhe'; }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; } } }, 'Tirar do Acompanhe')
        : h('button', { type: 'button', class: 'btn sec', onclick: async ev => {
          ev.target.disabled = true;
          try { await api('ia.transcricaoPublicar', { id: x.id, texto: txt.value, publicar: true }); avisar('Publicado no Acompanhe do cliente (aparece quando ele entra com CPF e código).'); ev.target.textContent = '✓ No Acompanhe'; }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; } } }, 'Publicar no Acompanhe (site)'),
        h('button', { type: 'button', class: 'btn sec', title: 'Tarefa para você com os documentos a pedir e os próximos passos (com checklist)', onclick: async ev => {
          ev.target.disabled = true;
          try { await api('ia.transcricaoTarefa', { id: x.id }); avisar('Tarefa criada em Tarefas, com checklist.'); ev.target.textContent = '✓ Tarefa criada'; }
          catch (e) { avisar(e.message, true); ev.target.disabled = false; } } }, '＋ Tarefa com os próximos passos')),
      h('details', { class: 'g-equipe', open: true }, h('summary', {}, 'Análise para a equipe'), mdParaDom(x.equipe))));
    alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  async function telaTranscricao(params) {
    const { h, api, mostrar, carregando, avisar } = K();
    carregando();
    const [clientes, processos, feitos] = await Promise.all([api('clientes.listar', {}), api('processos.listar', {}).catch(() => []), api('ia.transcricoes', {}).catch(() => ({ itens: [] }))]);
    const modo = params.get('modo') || 'gravar';
    const sel = seletorCasos(clientes, processos);
    if (params.get('cliente')) { const c0 = clientes.find(c => c.id === params.get('cliente')); if (c0) { sel.inCli.value = c0.nome; sel.achar(); } }
    const saida = h('div', { class: 'g-saida' });
    const estado = h('p', { class: 'g-estado', 'aria-live': 'polite' });
    const comum = h('div', { class: 'form-grade g-form' },
      h('fieldset', { class: 'largo g-campo' }, h('legend', {}, 'O que é'), h('div', { class: 'g-opcoes linha' },
        h('label', { class: 'g-opcao' }, h('input', { type: 'radio', name: 'tipo', value: 'atendimento', checked: params.get('tipo') !== 'audiencia' }), 'Atendimento a cliente'),
        h('label', { class: 'g-opcao' }, h('input', { type: 'radio', name: 'tipo', value: 'audiencia', checked: params.get('tipo') === 'audiencia' }), 'Audiência'))),
      h('div', {}, h('label', {}, 'Título'), h('input', { name: 'titulo', placeholder: 'Ex.: 1º atendimento — rescisão', maxlength: 140 })),
      h('div', {}, h('label', {}, 'Data'), h('input', { name: 'data_ato', type: 'date', value: hojeISO() })),
      sel.el,
      h('div', { class: 'largo' }, h('label', {}, 'Quem participa (ajuda a IA a identificar as vozes)'), h('input', { name: 'contexto', placeholder: 'Ex.: Juíza; Dra. Júlian (autora); Dr. X (ré); testemunha Maria; preposto João', maxlength: 1500 })));
    const lerComum = () => ({ tipo: (comum.querySelector('[name=tipo]:checked') || {}).value || 'atendimento', titulo: comum.querySelector('[name=titulo]').value.trim(),
      data_ato: comum.querySelector('[name=data_ato]').value, contexto: comum.querySelector('[name=contexto]').value.trim(), ...sel.valor() });
    const resumir = async (dados, botaoEl) => {
      estado.textContent = 'A IA está lendo e montando os resumos (até 2 minutos)…';
      if (botaoEl) botaoEl.disabled = true;
      try { const x = await api('ia.transcricaoResumo', dados); estado.textContent = ''; mostrarResumo(x, saida); try { localStorage.removeItem('transcricao_rascunho'); } catch (e) { /* ok */ } }
      catch (e) { estado.textContent = ''; avisar(e.message, true); }
      finally { if (botaoEl) botaoEl.disabled = false; }
    };
    let painelModo;
    if (modo === 'gravar') {
      const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const consent = h('label', { class: 'g-consent' }, h('input', { type: 'checkbox', name: 'consent' }), ' Avisei todos que a conversa está sendo gravada e eles concordaram (LGPD e sigilo profissional).');
      const textoAoVivo = h('textarea', { class: 'g-aovivo', rows: 12, placeholder: 'A transcrição ao vivo aparece aqui. Você pode corrigir enquanto grava.' });
      const prov = h('p', { class: 'peq g-provisorio' });
      const tempo = h('span', { class: 'g-tempo' }, '00:00');
      const btGravar = h('button', { type: 'button', class: 'btn g-gravar' }, '● Começar a gravar');
      const btIA = h('button', { type: 'button', class: 'btn sec', hidden: true }, 'Transcrever o áudio com a IA (identifica quem fala)');
      const btResumo = h('button', { type: 'button', class: 'btn', hidden: true }, 'Fazer os resumos com a transcrição ao vivo');
      let rec = null, mr = null, pedacos = [], ligado = false, inicio = 0, relogio = null, audioBlob = null, pausado = false, pausaEm = 0;
      // 8.18: além do microfone, o SOM DO COMPUTADOR (Meet, WhatsApp, Zoom), numa trilha separada (a IA sabe quem é quem)
      let mrSis = null, telaStream = null, pedacosSis = [], audioBlob2 = null, faltamParar = 0;
      const fonteSalva = (() => { try { return localStorage.getItem('transcricao_fonte') || 'computador'; } catch (e) { return 'computador'; } })();
      const fonte = h('fieldset', { class: 'g-campo g-fonte' }, h('legend', {}, 'De onde vem a conversa'),
        h('label', { class: 'g-opcao' }, h('input', { type: 'radio', name: 'fonte', value: 'computador', checked: fonteSalva !== 'mic' }), h('span', {}, h('strong', {}, '🖥 Chamada no computador'), ' (Google Meet, WhatsApp, Zoom): grava você e a outra pessoa')),
        h('label', { class: 'g-opcao' }, h('input', { type: 'radio', name: 'fonte', value: 'mic', checked: fonteSalva === 'mic' }), h('span', {}, h('strong', {}, '🎙 Presencial'), ' (todos na sala): só o microfone')),
        h('p', { class: 'peq g-fonte-dica' }, 'Na chamada, ao clicar em Gravar o Chrome pergunta o que compartilhar: no ', h('strong', {}, 'Google Meet'), ' escolha a aba do Meet e deixe ligado "Compartilhar áudio da guia"; no ',
          h('strong', {}, 'WhatsApp do computador ou Zoom'), ' escolha "Tela inteira" e ligue "Compartilhar áudio do sistema". Ninguém vê a sua tela: só o som é gravado. Com fone de ouvido o som fica mais limpo.'));
      fonte.addEventListener('change', () => { try { localStorage.setItem('transcricao_fonte', fonteEscolhida()); } catch (e) { /* ok */ } });
      const fonteEscolhida = () => (fonte.querySelector('[name=fonte]:checked') || {}).value || 'computador';
      // 8.12.2: o texto ao vivo fica salvo neste computador a cada 10 s (fechou a aba sem querer? volta aqui)
      const CH = 'transcricao_rascunho';
      try { const r0 = localStorage.getItem(CH); if (r0) { const o = JSON.parse(r0); if (o.texto && Date.now() - o.t < 3 * 86400000) textoAoVivo.value = o.texto; } } catch (e) { /* ok */ }
      const salvarRasc = () => { try { if (textoAoVivo.value.trim()) localStorage.setItem(CH, JSON.stringify({ t: Date.now(), texto: textoAoVivo.value.slice(-300000) })); } catch (e) { /* ok */ } };
      const ivR = setInterval(() => { if (!textoAoVivo.isConnected) { clearInterval(ivR); return; } salvarRasc(); }, 10000); textoAoVivo.addEventListener('change', salvarRasc);
      const btPausa = h('button', { type: 'button', class: 'btn sec', hidden: true }, '❚❚ Pausar');
      btPausa.addEventListener('click', () => {
        if (!ligado) return;
        pausado = !pausado;
        if (pausado) { pausaEm = Date.now(); [mr, mrSis].forEach(x => { try { x && x.state === 'recording' && x.pause(); } catch (e) { /* ok */ } }); try { rec && rec.stop(); } catch (e) { /* ok */ } btPausa.textContent = '▶ Continuar'; tempo.classList.add('pausado'); }
        else { inicio += Date.now() - pausaEm; [mr, mrSis].forEach(x => { try { x && x.state === 'paused' && x.resume(); } catch (e) { /* ok */ } }); try { rec && rec.start(); } catch (e) { /* ok */ } btPausa.textContent = '❚❚ Pausar'; tempo.classList.remove('pausado'); }
      });
      const btLimpar = h('button', { type: 'button', class: 'btn mini sec' }, 'Limpar o texto');
      btLimpar.addEventListener('click', () => { if (ligado || !textoAoVivo.value.trim() || !confirm('Apagar o texto da transcrição?')) return; textoAoVivo.value = ''; try { localStorage.removeItem(CH); } catch (e) { /* ok */ } btResumo.hidden = true; });
      const parar = () => {
        ligado = false; pausado = false; clearInterval(relogio); btPausa.hidden = true; tempo.classList.remove('pausado'); salvarRasc();
        try { rec && rec.stop(); } catch (e) { /* ok */ }
        try { mr && mr.state !== 'inactive' && mr.stop(); } catch (e) { /* ok */ }
        try { mrSis && mrSis.state !== 'inactive' && mrSis.stop(); } catch (e) { /* ok */ }
        if (telaStream) { telaStream.getTracks().forEach(t => t.stop()); telaStream = null; }
        btGravar.textContent = '● Gravar de novo'; btGravar.classList.remove('gravando'); btResumo.hidden = !textoAoVivo.value.trim();
      };
      btGravar.addEventListener('click', async () => {
        if (ligado) { parar(); return; }
        if (!consent.querySelector('input').checked) { avisar('Marque que as pessoas autorizaram a gravação.', true); return; }
        const doComputador = fonteEscolhida() === 'computador';
        let somTela = null;
        if (doComputador) {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) { avisar('Este navegador não grava o som do computador. Use o Google Chrome no computador.', true); return; }
          try { telaStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, systemAudio: 'include', selfBrowserSurface: 'exclude', surfaceSwitching: 'include' }); }
          catch (e) { avisar('Você não escolheu o que compartilhar. Clique em Gravar de novo e escolha a aba do Meet (ou a tela inteira, para o WhatsApp).', true); return; }
          const at = telaStream.getAudioTracks();
          if (!at.length) { telaStream.getTracks().forEach(t => t.stop()); telaStream = null; avisar('O som não veio junto: na janela do Chrome, ligue "Compartilhar áudio da guia" (Meet) ou "Compartilhar áudio do sistema" (tela inteira) e tente de novo.', true); return; }
          telaStream.getVideoTracks().forEach(t => t.stop()); // só o som; a imagem não é gravada
          somTela = new MediaStream(at);
          at[0].addEventListener('ended', () => { if (ligado) { avisar('O compartilhamento do som parou: a gravação foi encerrada.'); parar(); } });
        }
        let stream;
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
        catch (e) { if (telaStream) { telaStream.getTracks().forEach(t => t.stop()); telaStream = null; } avisar('O navegador não liberou o microfone. Clique no cadeado ao lado do endereço e permita o microfone.', true); return; }
        pedacos = []; audioBlob = null; pedacosSis = []; audioBlob2 = null; mrSis = null; faltamParar = 0;
        const tipoMR = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
        const terminou = () => { if (--faltamParar > 0) return; btIA.hidden = !(audioBlob && audioBlob.size); if (audioBlob2 && audioBlob2.size && audioBlob && audioBlob.size) { estado.textContent = 'Gravação encerrada. A IA já vai transcrever você e a outra pessoa…'; btIA.click(); } };
        try {
          mr = new MediaRecorder(stream, tipoMR ? { mimeType: tipoMR, audioBitsPerSecond: 24000 } : undefined);
          mr.ondataavailable = ev => { if (ev.data && ev.data.size) pedacos.push(ev.data); };
          mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); audioBlob = new Blob(pedacos, { type: (mr.mimeType || 'audio/webm').replace(/;.*$/, '') }); terminou(); };
          faltamParar++;
          if (somTela) {
            mrSis = new MediaRecorder(somTela, tipoMR ? { mimeType: tipoMR, audioBitsPerSecond: 32000 } : undefined);
            mrSis.ondataavailable = ev => { if (ev.data && ev.data.size) pedacosSis.push(ev.data); };
            mrSis.onstop = () => { audioBlob2 = new Blob(pedacosSis, { type: (mrSis.mimeType || 'audio/webm').replace(/;.*$/, '') }); terminou(); };
            faltamParar++;
            mrSis.start(10000);
          }
          mr.start(10000);
        } catch (e) { mr = null; }
        if (Rec) {
          rec = new Rec(); rec.lang = 'pt-BR'; rec.continuous = true; rec.interimResults = true;
          rec.onresult = ev => {
            let parcial = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
              const t = ev.results[i][0].transcript;
              if (ev.results[i].isFinal) { const ts = Math.floor((Date.now() - inicio) / 1000); textoAoVivo.value += `[${String(Math.floor(ts / 60)).padStart(2, '0')}:${String(ts % 60).padStart(2, '0')}] ${t.trim()}\n`; textoAoVivo.scrollTop = textoAoVivo.scrollHeight; }
              else parcial += t;
            }
            prov.textContent = parcial;
          };
          rec.onerror = ev => { if (ev.error === 'not-allowed') { avisar('Microfone bloqueado para a transcrição ao vivo.', true); parar(); } };
          rec.onend = () => { if (ligado && !pausado) { try { rec.start(); } catch (e) { /* reinicia na próxima */ } } };
          try { rec.start(); } catch (e) { /* segue só gravando */ }
        }
        ligado = true; inicio = Date.now();
        relogio = setInterval(() => { if (pausado) return; const s = Math.floor((Date.now() - inicio) / 1000); tempo.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 1000);
        btGravar.textContent = '■ Parar'; btGravar.classList.add('gravando'); btResumo.hidden = true; btIA.hidden = true; btPausa.hidden = false;
      });
      btResumo.addEventListener('click', () => resumir({ ...lerComum(), texto: textoAoVivo.value }, btResumo));
      btIA.addEventListener('click', async () => {
        if (!audioBlob) return;
        btIA.disabled = true;
        try {
          const id = await enviarAudio(audioBlob, 'gravacao.webm', t => { estado.textContent = audioBlob2 ? t.replace('o áudio', 'a sua voz') : t; });
          const id2 = audioBlob2 && audioBlob2.size ? await enviarAudio(audioBlob2, 'computador.webm', t => { estado.textContent = t.replace('o áudio', 'o som do computador'); }) : '';
          estado.textContent = id2 ? 'A IA está transcrevendo você e a outra pessoa e juntando tudo na ordem (pode levar alguns minutos)…' : 'A IA está transcrevendo e identificando quem fala (pode levar alguns minutos)…';
          const tr = await api('ia.transcrever', { id, id2: id2 || undefined, tipo: lerComum().tipo, contexto: lerComum().contexto });
          textoAoVivo.value = tr.texto; btResumo.hidden = false;
          await resumir({ ...lerComum(), id }, btIA);
        } catch (e) { estado.textContent = ''; avisar(e.message, true); }
        finally { btIA.disabled = false; }
      });
      painelModo = h('div', { class: 'g-gravador' },
        Rec ? null : h('p', { class: 'nota' }, 'Este navegador não faz a transcrição ao vivo (use o Google Chrome). A gravação funciona: ao parar, use "Transcrever o áudio com a IA".'),
        fonte, consent, h('div', { class: 'g-gravador-linha' }, btGravar, btPausa, tempo, h('span', { class: 'peq' }, 'Ao vivo aparece só a sua voz; quando você parar, a IA transcreve tudo, você e a outra pessoa, separando quem falou. O texto fica salvo neste computador enquanto você grava.')),
        textoAoVivo, prov, h('div', { class: 'g-acoes' }, btResumo, btIA, btLimpar));
    } else if (modo === 'arquivo') {
      const inArq = h('input', { type: 'file', accept: 'audio/*,video/mp4,video/webm,.m4a,.mp3,.ogg,.opus,.wav,.webm,.mp4', 'aria-label': 'Arquivo de áudio' });
      const bt = h('button', { type: 'button', class: 'btn' }, 'Transcrever e resumir');
      bt.addEventListener('click', async () => {
        const f = inArq.files && inArq.files[0];
        if (!f) { avisar('Escolha o arquivo.', true); return; }
        if (f.size > 45 * 1048576) { avisar(`O arquivo tem ${Math.round(f.size / 1048576)} MB; o limite é 45 MB. Converta para áudio (mp3/m4a) ou divida.`, true); return; }
        bt.disabled = true;
        try {
          const blob = f.type ? f : new Blob([f], { type: /\.mp3$/i.test(f.name) ? 'audio/mpeg' : /\.m4a$/i.test(f.name) ? 'audio/mp4' : /\.wav$/i.test(f.name) ? 'audio/wav' : 'audio/ogg' });
          const id = await enviarAudio(blob, f.name, t => { estado.textContent = t; });
          estado.textContent = 'A IA está transcrevendo e identificando quem fala (pode levar alguns minutos)…';
          await api('ia.transcrever', { id, tipo: lerComum().tipo, contexto: lerComum().contexto });
          await resumir({ ...lerComum(), id }, bt);
        } catch (e) { estado.textContent = ''; avisar(e.message, true); }
        finally { bt.disabled = false; }
      });
      painelModo = h('div', { class: 'g-arquivo' }, h('p', {}, 'Áudio do celular, gravação do atendimento ou a mídia da audiência (até 45 MB; áudio de 1 hora em mp3 tem uns 30 MB).'),
        inArq, h('div', { class: 'g-acoes' }, bt),
        h('p', { class: 'peq' }, 'Audiência em segredo de justiça: só com autorização. O áudio vai ao Google Gemini (conta do escritório) e é apagado depois; o arquivo temporário do Drive é apagado em até 2 dias.'));
    } else if (modo === 'colar') {
      const ta = h('textarea', { rows: 14, placeholder: 'Cole aqui a transcrição (do Teams, Meet, Zoom, da ata ou do seu aplicativo de gravação).' });
      const bt = h('button', { type: 'button', class: 'btn' }, 'Fazer os resumos');
      bt.addEventListener('click', () => resumir({ ...lerComum(), texto: ta.value }, bt));
      painelModo = h('div', {}, ta, h('div', { class: 'g-acoes' }, bt));
    } else {
      painelModo = K().tabela(['Data', 'Tipo', 'Título', 'Cliente / processo', 'No Acompanhe', ''], feitos.itens, x => [
        h('td', {}, dataBR(x.data_ato)), h('td', {}, x.tipo === 'audiencia' ? 'Audiência' : 'Atendimento'), h('td', {}, h('strong', {}, x.titulo)),
        h('td', {}, x.cliente || '—', x.numero ? h('div', { class: 'peq' }, x.numero) : null),
        h('td', {}, x.publicado === 'sim' ? h('span', { class: 'tag ok' }, 'publicado') : '—'),
        h('td', {}, h('span', { class: 'btn mini' }, 'Ver'), ' ', h('a', { class: 'btn mini sec', href: x.doc_url, target: '_blank', rel: 'noopener', onclick: ev => ev.stopPropagation() }, 'Docs'))
      ], async x => { try { mostrarResumo(await api('ia.transcricao', { id: x.id }), saida); } catch (e) { avisar(e.message, true); } }, 'Nenhum resumo feito ainda.');
    }
    const aba = (id, rot) => h('a', { class: 'visao-bt' + (modo === id ? ' ativo' : ''), href: '#/transcricao?modo=' + id, role: 'tab', 'aria-selected': String(modo === id) }, rot);
    mostrar(topo('Inteligência', 'Transcrição e resumos', 'Grave o atendimento ou envie o áudio da audiência: a IA escreve tudo, separa quem falou e prepara o resumo para o cliente e a análise para a equipe.'),
      iaFaixa(),
      h('section', { class: 'caixa g-corpo' }, h('div', { class: 'visoes', role: 'tablist' }, aba('gravar', '🎙 Gravar agora'), aba('arquivo', '⬆ Enviar áudio'), aba('colar', '📋 Colar texto'), aba('feitos', `Resumos feitos (${feitos.itens.length})`)),
        modo === 'feitos' ? null : comum, painelModo, estado),
      saida);
    const pc = params.get('processo');
    if (pc) { const p = processos.find(x => x.id === pc); const c = p && clientes.find(x => x.id === p.cliente_id); if (c) { sel.inCli.value = c.nome; sel.achar(); sel.selProc.value = pc; } }
  }

  /* ================================================================ */
  /* Padrões operacionais                                              */
  /* ================================================================ */
  async function telaPadroes(params) {
    const { h, api, apiFresco, mostrar, carregando, avisar, sessao, rota } = K();
    carregando();
    const r = await api('padroes.listar', {});
    const grupo = params.get('g') === 'equipe' ? 'equipe' : 'cliente';
    const pode = ['administrador', 'advogada'].includes(sessao.usuario.perfil);
    const itens = r.itens.filter(x => x.grupo === grupo);
    const recarregar = async () => { await apiFresco('padroes.listar', {}); rota(); };
    const editar = x => {
      const form = h('form', { class: 'g-form' }, h('h2', {}, x ? 'Editar' : 'Novo item'),
        h('label', {}, 'Para'), h('select', { name: 'grupo' }, h('option', { value: 'cliente', selected: (x ? x.grupo : grupo) === 'cliente' }, 'Clientes (como funciona o escritório)'), h('option', { value: 'equipe', selected: (x ? x.grupo : grupo) === 'equipe' }, 'Equipe (procedimentos)')),
        h('label', {}, 'Título'), h('input', { name: 'titulo', required: true, value: x ? x.titulo : '', maxlength: 120 }),
        h('label', {}, 'Texto (linhas com "- " viram lista; "1." lista numerada)'), h('textarea', { name: 'texto', rows: 10, required: true }, x ? x.texto : ''),
        h('div', { class: 'g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar'),
          x ? h('button', { type: 'button', class: 'btn sec', onclick: async () => { if (!confirm('Apagar este item?')) return; await api('padroes.salvar', { apagar: x.id }); d.close(); recarregar(); } }, 'Apagar') : null), h('p', { class: 'erro' }));
      const d = dialogo('', form);
      K().aoEnviar(form, async f => { await api('padroes.salvar', { item: { id: x ? x.id : undefined, grupo: f.get('grupo'), titulo: f.get('titulo'), texto: f.get('texto') } }); d.close(); avisar('Salvo.'); recarregar(); });
    };
    const mover = async (x, dir) => {
      const i = itens.indexOf(x), y = itens[i + dir]; if (!y) return;
      await Promise.all([api('padroes.salvar', { item: { id: x.id, grupo: x.grupo, titulo: x.titulo, texto: x.texto, ordem: y.ordem } }), api('padroes.salvar', { item: { id: y.id, grupo: y.grupo, titulo: y.titulo, texto: y.texto, ordem: x.ordem } })]);
      recarregar();
    };
    const textoWhats = () => `Olá! Seja bem-vindo(a) ao escritório ${NOME_ESC()}. Preparamos um resumo de como trabalhamos:\n\n` + itens.slice(1).map(x => `*${x.titulo}*\n${x.texto}`).join('\n\n');
    const gerarGuia = async ev => { const b = ev.currentTarget; b.disabled = true; b.textContent = 'Gerando o PDF…'; try { const x = await api('padroes.guia', { grupo }); window.open(x.pdf, '_blank', 'noopener'); avisar('Guia salvo no Drive (PAINEL — GUIAS E PADRÕES).'); } catch (e) { avisar(e.message, true); } finally { b.disabled = false; b.textContent = 'Gerar o guia em PDF'; } };
    const aba = (id, rot) => h('a', { class: 'visao-bt' + (grupo === id ? ' ativo' : ''), href: '#/padroes?g=' + id, role: 'tab', 'aria-selected': String(grupo === id) }, rot);
    mostrar(topo('Gestão', 'Padrões operacionais', grupo === 'cliente' ? 'Como o escritório funciona, explicado para o cliente novo: mande pelo WhatsApp ou em PDF logo depois de fechar o contrato.' : 'Os procedimentos do escritório, passo a passo. Todo mundo faz do mesmo jeito.',
      h('button', { type: 'button', class: 'btn dourado', onclick: gerarGuia }, 'Gerar o guia em PDF'),
      grupo === 'cliente' ? h('button', { type: 'button', class: 'btn sec', onclick: () => copiar(textoWhats(), 'Texto copiado: cole no WhatsApp do cliente.') }, 'Copiar para o WhatsApp') : null,
      pode ? K().botao('+ Novo item', () => editar(null), 'sec') : null),
      h('div', { class: 'visoes', role: 'tablist' }, aba('cliente', 'Para os clientes'), aba('equipe', 'Para a equipe (POPs)')),
      h('div', { class: 'g-padroes' }, itens.map((x, i) => h('article', { class: 'caixa g-padrao' },
        h('header', {}, h('span', { class: 'g-num' }, String(i + 1)), h('h2', {}, x.titulo),
          pode ? h('span', { class: 'g-padrao-bts' }, i ? h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Subir', onclick: () => mover(x, -1) }, '↑') : null,
            i < itens.length - 1 ? h('button', { type: 'button', class: 'btn mini sec', 'aria-label': 'Descer', onclick: () => mover(x, 1) }, '↓') : null,
            h('button', { type: 'button', class: 'btn mini sec', onclick: () => editar(x) }, 'Editar')) : null),
        mdParaDom(x.texto)))),
      pode ? null : h('p', { class: 'peq' }, 'Só a administração e a advogada editam os padrões.'));
  }

  /* ================================================================ */
  /* Recibos                                                           */
  /* ================================================================ */
  async function blocoRecibos(params) {
    const { h, api, avisar } = K();
    const mes = params.get('mes') || '', busca = params.get('q') || '';
    const r = await api('fin.recibos', { mes, busca });
    const ir = mud => { const q = new URLSearchParams(params); q.set('ver', 'recibos'); Object.entries(mud).forEach(([k, v]) => v ? q.set(k, v) : q.delete(k)); location.hash = '#/financeiro?' + q; };
    const form = h('form', { class: 'crm-filtros', role: 'search' }, h('input', { type: 'search', name: 'q', value: busca, placeholder: 'Buscar cliente' }),
      h('input', { type: 'month', name: 'mes', value: mes, 'aria-label': 'Mês', onchange: ev => ir({ mes: ev.target.value }) }), h('button', { type: 'submit', class: 'btn' }, 'Buscar'));
    form.addEventListener('submit', ev => { ev.preventDefault(); ir({ q: form.q.value.trim() }); });
    const msg = x => `Olá, ${primeiro(x.cliente)}! Recebemos o pagamento${x.numero ? ' da ' + x.numero + 'ª parcela' : ''} de ${din(x.valor)} em ${dataBR(x.pago_em)}. Muito obrigada! Segue o recibo. ${NOME_ESC()}`;
    const linha = x => {
      const cel = h('td', {});
      const pintar = url => cel.replaceChildren(url ? h('a', { class: 'btn mini', href: url, target: '_blank', rel: 'noopener', onclick: ev => ev.stopPropagation() }, 'Abrir recibo')
        : h('button', { type: 'button', class: 'btn mini sec', onclick: async ev => { ev.stopPropagation(); ev.target.disabled = true; ev.target.textContent = 'Gerando…';
          try { const g = await api('fin.recibo.gerar', { id: x.id }); x.recibo_url = g.pdf || g.doc; pintar(x.recibo_url); avisar('Recibo gerado na pasta do cliente.'); } catch (e) { avisar(e.message, true); ev.target.disabled = false; ev.target.textContent = 'Gerar recibo'; } } }, 'Gerar recibo'),
        h('a', { class: 'btn mini sec wa', href: zap(x.telefone, msg(x)), target: '_blank', rel: 'noopener', onclick: ev => ev.stopPropagation() }, 'WhatsApp'));
      pintar(x.recibo_url);
      return [h('td', { 'data-r': 'Pago em' }, dataBR(x.pago_em)), h('td', { 'data-r': 'Cliente' }, h('strong', {}, x.cliente || '—'), x.honorario ? h('div', { class: 'peq' }, x.honorario) : null),
        h('td', { 'data-r': 'Parcela' }, x.numero ? x.numero + 'ª' : '—'), h('td', { class: 'num', 'data-r': 'Valor' }, din(x.valor)), h('td', { 'data-r': 'Forma' }, x.forma || '—'), cel];
    };
    return h('div', {}, h('p', { class: 'peq fin-dica' }, 'Todo pagamento recebido, com o recibo em PDF na pasta do cliente. Recibo que faltou? "Gerar recibo".'),
      form, h('p', { class: 'peq' }, `${r.total} pagamento(s)` + (r.soma !== null ? ` · ${din(r.soma)}` : '') + (r.total > r.itens.length ? ` · mostrando os ${r.itens.length} mais recentes` : '')),
      K().tabela(['Pago em', 'Cliente', 'Parcela', 'Valor', 'Forma', 'Recibo'], r.itens, linha, x => { location.hash = '#/cliente/' + x.cliente_id; }, 'Nenhum pagamento encontrado.'));
  }

  /* ================================================================ */
  /* Painel financeiro (topo do Financeiro)                            */
  /* ================================================================ */
  /* 8.12.2 (pedido da usuária: "o gráfico está muito grande"): só entradas e saídas do mês, sem gráficos */
  async function blocoPainelFinanceiro() {
    const { h, api } = K();
    let r;
    try { r = await api('fin.painel', {}); } catch (e) { return null; }
    if (!r || !r.kpis || r.kpis.recebidoMes === null) return null; // RH: o servidor não manda os totais
    const k = r.kpis;
    const varia = k.recebidoAnterior ? Math.round((k.recebidoMes / k.recebidoAnterior - 1) * 100) : null;
    const ant = (r.fluxo || [])[(r.fluxo || []).length - 2] || { entradas: 0, saidas: 0 };
    return h('div', { class: 'pf-nums pf-enxuto' },
      numero('verde', din(k.recebidoMes), 'Entradas do mês', varia === null ? 'parcelas recebidas' : `${varia >= 0 ? '▲' : '▼'} ${Math.abs(varia)}% sobre o mês passado (${din(ant.entradas)})`),
      numero('vermelho', din(k.despesasMes), 'Saídas do mês', `despesas pagas · mês passado: ${din(ant.saidas)}`),
      numero(k.saldoMes >= 0 ? 'verde' : 'vermelho', din(k.saldoMes), 'Resultado do mês', 'entradas − saídas'),
      numero(k.inadimplencia > 20 ? 'vermelho' : 'azul', k.inadimplencia + '%', 'Inadimplência', 'do que venceu nos últimos 90 dias'));
  }


  /* ================================================================ */
  /* 8.13: Conversas do WhatsApp (chatbot) — só administração          */
  /* ================================================================ */
  const horaCurta = iso => { if (!iso) return ''; const d = new Date(iso), hoje = new Date(); return d.toDateString() === hoje.toDateString() ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }); };
  async function telaConversas(params) {
    const { h, api, apiFresco, mostrar, carregando, avisar, botao, sessao } = K();
    carregando();
    const id = params.get('id') || '';
    const r = await apiFresco('whats.conversas', id ? { id } : {});
    const aberta = r.conversa || null;
    if (aberta && +aberta.nao_lidas) api('whats.acao', { id: aberta.id, acao: 'lida' }).catch(() => {});
    const busca = (params.get('q') || '').toLowerCase();
    const itens = r.itens.filter(c => !busca || (c.nome + ' ' + c.telefone + ' ' + c.ultima_msg).toLowerCase().includes(busca));
    const lista = h('ul', { class: 'wz-lista' }, itens.length ? itens.map(c => h('li', { class: (c.id === id ? 'ativa ' : '') + (+c.nao_lidas ? 'nova' : '') },
      h('a', { href: '#/conversas?id=' + c.id },
        h('div', { class: 'wz-l1' }, h('strong', {}, c.nome || '+' + c.telefone), h('span', { class: 'peq' }, horaCurta(c.ultima_em))),
        h('div', { class: 'wz-l2' }, h('span', {}, String(c.ultima_msg || '').slice(0, 70)),
          +c.nao_lidas ? h('b', { class: 'wz-n' }, c.nao_lidas) : null),
        h('div', { class: 'wz-l3' }, c.estado === 'humano' ? h('span', { class: 'tag atencao' }, 'com a equipe') : h('span', { class: 'tag ok' }, 'robô'),
          c.cliente_id ? h('span', { class: 'tag' }, 'cliente') : null)))) : h('li', { class: 'vazia' }, r.configurado ? 'Nenhuma conversa ainda.' : 'Assim que o WhatsApp for ligado, as conversas aparecem aqui.'));
    let fio = h('div', { class: 'wz-vazio' }, h('p', {}, 'Escolha uma conversa à esquerda.'), h('p', { class: 'peq' }, 'O robô responde sozinho; quando é urgente, quando pedem uma pessoa ou quando você responde por aqui, ele pausa e a conversa fica com a equipe.'));
    if (aberta) {
      const msgs = h('div', { class: 'wz-msgs' }, (r.mensagens || []).map(m => h('div', { class: 'wz-msg ' + (m.direcao === 'entrada' ? 'entrada' : 'saida') + (m.autor === 'robô' ? ' robo' : '') },
        h('div', { class: 'wz-txt' }, m.texto), h('div', { class: 'wz-meta' }, (m.direcao === 'entrada' ? '' : (m.autor === 'robô' ? '🤖 robô · ' : m.autor ? m.autor + ' · ' : '')) + new Date(m.quando).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })))));
      const ta = h('textarea', { rows: 2, placeholder: r.janela ? 'Escreva a resposta… (o robô pausa nesta conversa)' : 'Passaram 24 h da última mensagem do cliente: o WhatsApp só permite responder pelo seu celular ou depois que ele escrever de novo.', disabled: !r.janela });
      const enviar = h('button', { type: 'button', class: 'btn', disabled: !r.janela }, 'Enviar');
      enviar.addEventListener('click', async () => {
        if (!ta.value.trim()) return; enviar.disabled = true;
        try { await api('whats.acao', { id: aberta.id, acao: 'enviar', texto: ta.value }); ta.value = ''; await telaConversas(params); }
        catch (e) { avisar(e.message, true); enviar.disabled = false; }
      });
      ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) enviar.click(); });
      const d = aberta.dados || {};
      fio = h('div', { class: 'wz-fio' },
        h('header', { class: 'wz-cab' },
          h('div', {}, h('strong', {}, aberta.nome || '+' + aberta.telefone), h('div', { class: 'peq' }, '+' + aberta.telefone + (d.cidade ? ' · ' + d.cidade : '') + (d.area ? ' · ' + d.area : ''))),
          h('div', { class: 'wz-bts' },
            aberta.estado === 'humano' ? botao('🤖 Devolver ao robô', async () => { await api('whats.acao', { id: aberta.id, acao: 'robo' }); avisar('O robô volta a responder esta conversa.'); telaConversas(params); }, 'mini sec')
              : botao('✋ Assumir (pausar o robô)', async () => { await api('whats.acao', { id: aberta.id, acao: 'assumir' }); avisar('Conversa com você: o robô não responde mais aqui.'); telaConversas(params); }, 'mini sec'),
            aberta.lead_id ? h('a', { class: 'btn mini sec', href: '#/crm?ver=lista&q=' + encodeURIComponent(aberta.nome || aberta.telefone) }, 'No CRM') : null,
            aberta.cliente_id ? h('a', { class: 'btn mini sec', href: '#/cliente/' + aberta.cliente_id }, 'Ficha do cliente') : null)),
        d.resumo || d.preferencia ? h('div', { class: 'wz-resumo' }, d.resumo ? h('div', {}, h('b', {}, 'Resumo do caso: '), d.resumo) : null, d.preferencia ? h('div', {}, h('b', {}, 'Quer conversar: '), d.preferencia) : null) : null,
        msgs, h('div', { class: 'wz-resp' }, ta, h('div', { class: 'wz-resp-bt' }, enviar, K().ditado ? K().ditado(ta, aberta.cliente_id) : null)));
      setTimeout(() => { msgs.scrollTop = msgs.scrollHeight; }, 30);
    }
    const status = h('span', { class: 'wz-status ' + (r.ligado && r.configurado ? 'on' : 'off') }, r.configurado ? (r.ligado ? '● Robô respondendo' : '● Robô desligado (só guarda as mensagens)') : '● WhatsApp ainda não ligado');
    const fBusca = h('form', { class: 'wz-busca', role: 'search' }, h('input', { type: 'search', name: 'q', value: params.get('q') || '', placeholder: 'Buscar conversa' }));
    fBusca.addEventListener('submit', ev => { ev.preventDefault(); const q = new URLSearchParams(params); if (fBusca.q.value.trim()) q.set('q', fBusca.q.value.trim()); else q.delete('q'); location.hash = '#/conversas?' + q; });
    mostrar(topo('Relacionamento', 'Chatbot do WhatsApp', 'O robô atende 24 h: responde dúvidas, faz a triagem, consulta o processo (com CPF e código) e leva cada contato para o CRM. Urgências vêm direto para a equipe.',
      status, botao('🧪 Testar o robô', () => dialogoTestarRobo(), 'sec'), botao('⚙ Ligar / configurar', () => dialogoWhatsConfig(), 'dourado')),
      r.erro ? h('div', { class: 'nota alerta' }, 'Último problema do WhatsApp: ' + r.erro) : null,
      !r.configurado ? h('div', { class: 'nota' }, 'Falta ligar o WhatsApp: em "⚙ Ligar / configurar" estão os passos (conta do Meta, ponte gratuita na Cloudflare e o token). Enquanto isso, use "🧪 Testar o robô" para ver como ele responde.') : null,
      h('section', { class: 'wz' }, h('aside', { class: 'wz-lado' }, fBusca, lista), fio));
    // atualiza sozinho a cada 20 s enquanto a tela estiver aberta (sem perder o que está sendo digitado)
    const marca = location.hash;
    const iv = setInterval(async () => {
      if (location.hash !== marca || document.hidden) { if (location.hash !== marca) clearInterval(iv); return; }
      const ta = document.querySelector('.wz-resp textarea'); if (ta && ta.value.trim()) return;
      try { const n = await apiFresco('whats.conversas', id ? { id } : {}); if (location.hash === marca && (n.mensagens || []).length !== (r.mensagens || []).length || n.itens.length !== r.itens.length || n.itens.some((x, i) => (r.itens[i] || {}).ultima_em !== x.ultima_em)) { clearInterval(iv); telaConversas(params); } } catch (e) { /* tenta de novo */ }
    }, 20000);
  }
  /** 8.16: conversa de teste com o robô (várias mensagens, como um cliente). Nada é enviado, marcado nem gravado. */
  function dialogoTestarRobo() {
    const { h, api } = K();
    const conversa = h('div', { class: 'wz-sim-conversa', 'aria-live': 'polite' });
    const ta = h('textarea', { rows: 2, placeholder: 'Escreva como se fosse um cliente (Enter manda)' });
    const fase = h('p', { class: 'peq wz-sim-fase' }, 'Comece com "Oi, boa tarde". Depois conte um caso, aceite marcar e escolha um horário.');
    const NOME_FASE = { triagem: 'entendendo o caso', oferta: 'horários oferecidos', agendado: 'atendimento marcado' };
    const balao = (lado, texto, extra) => { const b = h('div', { class: 'wz-msg ' + (lado === 'eu' ? 'entrada' : 'saida robo') }, h('div', { class: 'wz-txt' }, texto), extra || null); conversa.append(b); conversa.scrollTop = conversa.scrollHeight; return b; };
    const mandar = async () => {
      const texto = ta.value.trim(); if (!texto) return;
      ta.value = ''; bt.disabled = true; balao('eu', texto); const pensando = balao('robo', '…');
      try {
        const r = await api('whats.config', { simular: texto }); const s2 = r.simulacao || {};
        pensando.replaceWith(balao('robo', s2.resposta || '—', s2.acoes && s2.acoes.length ? h('ul', { class: 'wz-sim-acoes' }, s2.acoes.map(x => h('li', {}, '⚙ ' + x))) : null));
        fase.textContent = 'Etapa: ' + (NOME_FASE[s2.fase] || s2.fase || '—') + (s2.area ? ' · ' + s2.area : '') + (s2.resumo ? ' · ' + s2.resumo : '') + (s2.pausado ? ' · robô pausado (equipe assumiu)' : '');
      } catch (e) { pensando.replaceWith(balao('robo', '⚠ ' + e.message)); }
      finally { bt.disabled = false; ta.focus(); }
    };
    const bt = h('button', { type: 'button', class: 'btn', onclick: mandar }, 'Mandar');
    ta.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); mandar(); } });
    const recomecar = h('button', { type: 'button', class: 'btn sec', onclick: async () => { await api('whats.config', { reiniciar: true }).catch(() => {}); conversa.replaceChildren(); fase.textContent = 'Conversa nova.'; ta.focus(); } }, 'Recomeçar');
    api('whats.config', { reiniciar: true }).catch(() => {});
    dialogo('wz-sim-dialogo', h('h2', {}, '🧪 Testar o robô'),
      h('p', { class: 'peq' }, 'Converse como se fosse um cliente. Nada é enviado a ninguém e nada é marcado na agenda: as linhas ⚙ mostram o que ele faria de verdade (agenda, cadastro, funil, equipe). Os horários oferecidos são os livres da agenda de verdade. Para fingir que mandou um arquivo, escreva [documento: contracheque] ou [foto: comprovante de pagamento].'),
      conversa, fase, ta, h('div', { class: 'g-acoes' }, bt, recomecar));
    setTimeout(() => ta.focus(), 50);
  }
  async function dialogoWhatsConfig() {
    const { h, api, avisar, campo } = K();
    let c, equipe = [];
    try { [c, equipe] = await Promise.all([api('whats.config', {}), api('equipe.listar', {}).catch(() => [])]); } catch (e) { avisar(e.message, true); return; }
    const copiar1 = (rot, val) => h('div', { class: 'wz-copia' }, h('span', {}, rot), h('code', {}, val), h('button', { type: 'button', class: 'btn mini sec', onclick: () => copiar(val, 'Copiado.') }, 'Copiar'));
    const form = h('form', { class: 'g-form form-grade' },
      h('h2', { class: 'largo' }, '⚙ Ligar o WhatsApp'),
      h('ol', { class: 'largo wz-passos' },
        h('li', {}, 'No Meta (developers.facebook.com › Meus apps › Criar app › Empresa › adicionar o produto WhatsApp), ligue o número do escritório. Se ele continua no aplicativo WhatsApp Business do celular, escolha usar o mesmo número no aplicativo e na API ("coexistência").'),
        h('li', {}, 'Copie do Meta e cole aqui embaixo: o token permanente (Configurações do negócio › Usuários do sistema › Gerar token), o "Phone number ID" (WhatsApp › Configuração da API) e a "Chave secreta do aplicativo" (Configurações do app › Básico). Salve.'),
        h('li', {}, 'No Meta › WhatsApp › Configuração › Webhook › Editar, cole estes dois e clique em "Verificar e salvar"; depois assine o campo "messages" (e "smb_message_echoes" se o número também fica no celular):'),
        h('li', { class: 'wz-copias' },
          c.urlRetorno ? copiar1('URL de retorno', c.urlRetorno) : h('span', { class: 'erro' }, 'Ligue antes o banco novo (Supabase).'),
          c.verifyToken ? copiar1('Token de verificação', c.verifyToken) : null),
        h('li', {}, '"Mandar um teste" para o seu celular, depois "🧪 Testar o robô" e marque "Robô respondendo sozinho".')),
      h('p', { class: 'largo peq ' + (c.ponte && c.ponte.ok && c.temSecret ? 'ok' : 'alerta') },
        c.ponte && c.ponte.ok ? (c.temSecret ? '✓ Ponte do Supabase pronta (não precisa mais da Cloudflare).' : 'Falta a "Chave secreta do aplicativo" para a ponte conferir as mensagens do Meta.')
          : 'Ponte do Supabase: ' + ((c.ponte && c.ponte.motivo) || 'não ligada')),
      campo('token', c.temToken ? 'Token do Meta (já cadastrado; cole outro para trocar)' : 'Token do Meta (permanente)', '', { tipo: 'password', auto: 'off', largo: true }),
      campo('app_secret', c.temSecret ? 'Chave secreta do aplicativo (já cadastrada; cole outra para trocar)' : 'Chave secreta do aplicativo (App Secret)', '', { tipo: 'password', auto: 'off', largo: true }),
      campo('phone_id', 'Phone number ID', c.phone_id, { modo: 'numeric' }),
      campo('resp', 'Quem recebe as tarefas do WhatsApp', c.resp, { opcoes: [['', 'Secretaria / padrão']].concat(equipe.map(p => [p.usuario, p.nome])) }),
      campo('valor', 'Valor da consulta (R$) — trabalhista do empregado e INSS não pagam', String(c.valor || 300), { modo: 'numeric' }),
      h('div', { class: 'largo' }, h('label', { for: 'f-pix' }, 'Dados do Pix que o robô manda (consulta e checagem de documento)'),
        h('textarea', { id: 'f-pix', name: 'pix_txt', rows: 3, placeholder: 'Ex.: PIX (CNPJ): … — ARAÚJO ADVOCACIA — Banco …, agência …, conta …' }, c.pix_txt || ''),
        h('p', { class: 'peq' }, 'Fica guardado só na planilha do painel.')),
      h('label', { class: 'largo g-opcao' }, h('input', { type: 'checkbox', name: 'ligado', checked: c.ligado }), ' Robô respondendo sozinho (desligado, ele só guarda as mensagens para a equipe responder por aqui)'),
      // 8.51: avisos de audiência sem clique
      campo('waba_id', 'ID da conta do WhatsApp Business (só se o painel não achar sozinho: Meta › WhatsApp › Configuração da API)', c.waba || '', { modo: 'numeric', largo: true }),
      h('label', { class: 'largo g-opcao' }, h('input', { type: 'checkbox', name: 'aviso_auto', checked: c.avisoAuto !== false }), ' Mandar sozinho os avisos de audiência ao cliente (1 semana antes, véspera e no dia)'),
      h('p', { class: 'largo peq ' + (/^APPROVED/.test(c.modeloAviso || '') ? 'ok' : 'alerta') },
        /^APPROVED/.test(c.modeloAviso || '') ? '✓ Modelo do aviso aprovado pelo Meta: os avisos saem sozinhos (das 8h às 19h; o do dia a partir das 7h30). Sem telefone válido, a tarefa fica para a secretaria.'
          : /^PENDING/.test(c.modeloAviso || '') ? '⏳ O painel já mandou o modelo do aviso para o Meta aprovar (costuma levar de minutos a 1 dia). Enquanto isso, a secretaria avisa pelo botão.'
          : /^REJECTED/.test(c.modeloAviso || '') ? 'O Meta recusou o modelo do aviso: ' + c.modeloAviso + '. Os avisos continuam pelo botão da secretaria.'
          : /^SEM_CONTA/.test(c.modeloAviso || '') ? 'O painel não achou a conta do WhatsApp Business: ' + c.modeloAviso.replace(/^SEM_CONTA /, '').replace(/ · .*$/, '') + '.'
          : 'Modelo do aviso no Meta: ' + (c.modeloAviso ? c.modeloAviso.replace(/ · .*$/, '') : 'ainda não conferido') + '. O robô cria e confere sozinho.',
        ' ', h('button', { type: 'button', class: 'btn mini sec', onclick: async ev => { ev.target.disabled = true; try { const r = await api('whats.config', { modelo_conferir: true }); avisar('Situação do modelo: ' + String(r.modeloAviso || '—').replace(/ · .*$/, '')); } catch (e) { avisar(e.message, true); } ev.target.disabled = false; } }, 'Conferir agora')),
      c.iaLigada ? null : h('p', { class: 'largo nota alerta' }, 'A IA (chave do Gemini) não está cadastrada: o robô só consegue passar as mensagens para a equipe. Cadastre em Gerenciar acessos › IA.'),
      h('div', { class: 'largo g-acoes' }, h('button', { type: 'submit', class: 'btn' }, 'Salvar'),
        h('button', { type: 'button', class: 'btn sec', onclick: async () => { const n = prompt('Mandar uma mensagem de teste para qual número? (com 55 e DDD, ex.: 5548999998888)'); if (!n) return; try { await api('whats.config', { testar: n }); avisar('Mensagem de teste enviada.'); } catch (e) { avisar(e.message, true); } } }, 'Mandar um teste'),
        h('button', { type: 'button', class: 'btn sec', onclick: async () => { if (!confirm('Gerar uma chave nova da ponte? (Só se a ponte da Cloudflare antiga estiver em uso: troque também o PAINEL_CHAVE lá.)')) return; await api('whats.config', { novaChave: true }); d.close(); dialogoWhatsConfig(); } }, 'Gerar nova chave da ponte')),
      h('details', { class: 'largo peq' }, h('summary', {}, 'Já usava a ponte antiga da Cloudflare?'),
        h('p', {}, 'Não precisa mais dela: troque no Meta a URL de retorno pela de cima. Se quiser mantê-la, as variáveis continuam estas:'),
        copiar1('PAINEL_URL', window.PAINEL_API_URL || c.urlPainel || ''), copiar1('PAINEL_CHAVE', c.chavePonte)),
      c.ultima ? h('p', { class: 'peq largo' }, 'Última mensagem recebida: ' + new Date(c.ultima).toLocaleString('pt-BR')) : null,
      c.erro ? h('p', { class: 'peq largo erro' }, 'Último problema: ' + c.erro) : null, h('p', { class: 'erro largo' }));
    const d = dialogo('wz-config', form);
    K().aoEnviar(form, async f => {
      const dados = { phone_id: f.get('phone_id') || '', resp: f.get('resp') || '', ligado: f.get('ligado') === 'on', aviso_auto: f.get('aviso_auto') === 'on', waba_id: f.get('waba_id') || '', valor: f.get('valor') || '300', pix_txt: f.get('pix_txt') || '' };
      if (f.get('token')) dados.token = f.get('token');
      if (f.get('app_secret')) dados.app_secret = f.get('app_secret');
      await api('whats.config', dados); d.close(); avisar('WhatsApp salvo.'); location.reload();
    });
  }

  window.GESTAO = { mandarLinkCadastro, telaConversas, telaCrm, telaCalculadoras, telaTranscricao, telaPadroes, blocoRecibos, blocoPainelFinanceiro, dialogoProposta };
})();
