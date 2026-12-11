// 8.89: processo com dois clientes nossos (coautores) e acordo extrajudicial na petição inicial. Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const agora = new Date().toISOString(), hoje = C.hojeSP_();
const u = { usuario: 'admin', nome: 'Admin Teste', perfil: 'admin' };
C.chatRobo_ = () => {};
let tC = C.tabela_('Clientes'), tP = C.tabela_('Processos'), tI = C.tabela_('Intimacoes'), tT = C.tabela_('Tarefas');

// 1) o e-mail do eproc em HTML (o Gmail às vezes entrega só o HTML): "NOME - <b>AUTOR</b><br />"
const num = '5077777-33.2026.8.24.0075';
const html = '<label>N&uacute;mero do Processo: <span>' + num + '</span></label><br /><label>Evento: <span>Distribuído por sorteio</span></label><br />' +
  '<label>Nome da(s) Parte(s): <span style="font-weight:bold;" ><br />CARLOS PRIMEIRO AUTOR TESTE - <b>AUTOR</b><br />BEATRIZ SEGUNDA AUTORA - <b>AUTOR</b><br />X<br />' +
  'EMPRESA RE - ASSOCIACAO TESTE - <b>RÉU</b><br />FULANA RE TESTE - <b>RÉU</b><br /></span></label><br /><label>&Oacute;rg&atilde;o Julgador: <span>Juizado</span></label>';
assert(JSON.stringify(C.partesProtocolo888_(html, num, true)) === JSON.stringify(['CARLOS PRIMEIRO AUTOR TESTE', 'BEATRIZ SEGUNDA AUTORA']), 'lê os autores do HTML do e-mail');
assert(C.partesProtocolo888_(html, num).indexOf('EMPRESA RE - ASSOCIACAO TESTE') >= 0, 'nome com hífen (réu) fica inteiro');
assert(C.partesProtocolo888_('Nome da(s) Parte(s):\nFULANO SEM ASTERISCO - AUTOR\nX\nRE - REU\nÓrgão Julgador: x', '', true).join() === 'FULANO SEM ASTERISCO', 'lê o texto puro sem asteriscos');

// a cliente da inicial e o outro autor (cadastro criado pelo robô)
C.inserirLinha_(tC, { id: 'Cbia889', tipo: 'PF', nome: 'Beatriz Segunda Autora', origem: 'painel', criado_em: '2026-11-20T10:00:00Z' });
C.inserirLinha_(tP, { id: 'Pini889', cliente_id: 'Cbia889', numero: '', fase: 'contratado', status: 'ativo', area: 'Cível', origem: 'documentos', responsavel: 'Davi', criado_em: '2026-11-20T10:00:00Z' });
C.inserirLinha_(tT, { id: 'Tini889', titulo: 'Petição inicial — Beatriz', descricao: '[inicial:Pini889]', etapa: 'fazendo', responsavel: 'Davi', criado_em: '2026-11-20T10:00:00Z' });
C.inserirLinha_(tC, { id: 'Ccar889', tipo: 'PF', nome: 'CARLOS PRIMEIRO AUTOR TESTE', origem: 'processo (identificado pelo robô)', criado_em: agora });
C.inserirLinha_(tP, { id: 'Pnum889', cliente_id: 'Ccar889', numero: num, fase: 'ajuizado', status: 'ativo', area: '', origem: 'robô', criado_em: agora });
C.inserirLinha_(tI, { id: 'Iprot889', numero: num, movimento: 'Processo protocolado (peticionamento eletrônico)', fonte: 'e-mail TJSC', recebido_em: hoje + 'T12:00:00Z', texto: '', processo_id: 'Pnum889' });

// 2) a busca no Gmail falhou (cota): não marca "já tentei" — tenta de novo na próxima rodada
let buscas = 0, falhar = true;
C.GmailApp = { search: (q) => { buscas++; if (falhar) throw new Error('Service invoked too many times'); return q.indexOf(num) >= 0 ? [{ getMessages: () => [{ getPlainBody: () => '', getBody: () => html }] }] : []; } };
let n = C.iniciaisProtocoladas862_();
assert(n === 0 && buscas === 1, 'Gmail fora: nada juntado nesta rodada');
falhar = false;
n = C.iniciaisProtocoladas862_();
assert(buscas === 2 && n === 1, 'na rodada seguinte busca de novo e junta (' + n + ')');
tP = C.tabela_('Processos'); tT = C.tabela_('Tarefas'); tI = C.tabela_('Intimacoes');
const pn = tP.linhas.find(x => x.id === 'Pnum889'), ini = tP.linhas.find(x => x.id === 'Pini889');
assert(pn.cliente_id === 'Cbia889' && pn.coautores === 'Ccar889', 'o processo fica com a cliente da inicial e o outro autor como coautor (' + pn.cliente_id + ' / ' + pn.coautores + ')');
assert(ini.status === 'arquivado', 'a inicial sem número sai do quadro');
assert(/BEATRIZ SEGUNDA AUTORA/.test(tI.linhas.find(x => x.id === 'Iprot889').texto), 'o texto das partes fica guardado na intimação');

// 3) o processo aparece na ficha dos dois; a lista de clientes conta para os dois
const fb = C.obterCliente_({ id: 'Cbia889' }, u), fc = C.obterCliente_({ id: 'Ccar889' }, u);
assert(fb.processos.some(p => p.id === 'Pnum889') && fc.processos.some(p => p.id === 'Pnum889'), 'o processo aparece na ficha dos dois clientes');
const jc = fc.processos.find(p => p.id === 'Pnum889').junto;
assert(jc && jc[0].id === 'Cbia889' && jc[0].principal, 'a ficha do coautor diz com quem a ação é dividida');
const lc = C.listarClientes_({}, u); const arr = Array.isArray(lc) ? lc : (lc.lista || lc.clientes || []);
const car = arr.find(c => c.id === 'Ccar889');
assert(car && (car.n_proc || car.processos || car.n || 0) !== 0, 'Clientes: o coautor conta o processo');
const lp = C.listarProcessos_({ busca: 'carlos primeiro' });
assert(lp.some(p => p.id === 'Pnum889'), 'busca de processos acha pelo nome do coautor');

// 4) coautor à mão (tela do processo): ligar e tirar
C.inserirLinha_(tC, { id: 'Cdan889', tipo: 'PF', nome: 'Daniel Terceiro Teste', origem: 'painel', criado_em: agora });
let r = C.coautorProcesso_({ id: 'Pnum889', cliente_id: 'Cdan889' }, u);
assert(r.coautores.join() === 'Ccar889,Cdan889', 'liga mais um cliente ao processo');
let erro = ''; try { C.coautorProcesso_({ id: 'Pnum889', cliente_id: 'Cbia889' }, u); } catch (e) { erro = e.message; }
assert(/principal/.test(erro), 'o cliente principal não vira coautor');
r = C.coautorProcesso_({ id: 'Pnum889', cliente_id: 'Cdan889', acao: 'tirar' }, u);
assert(r.coautores.join() === 'Ccar889', 'tira o cliente do processo');

// 5) anotação antiga "também é parte" vira coautor
tP = C.tabela_('Processos'); tC = C.tabela_('Clientes');
C.inserirLinha_(tC, { id: 'Cel889', tipo: 'PF', nome: 'Elisa Quarta Teste', origem: 'painel', criado_em: agora });
C.inserirLinha_(tC, { id: 'Cfa889', tipo: 'PF', nome: 'Fabio Quinto Teste', origem: 'painel', criado_em: agora });
C.inserirLinha_(tP, { id: 'Pant889', cliente_id: 'Cel889', numero: '5066666-44.2026.8.24.0075', fase: 'ajuizado', status: 'ativo', observacoes: 'O robô ligou ao cliente da petição inicial (Elisa); também é parte: FABIO QUINTO TESTE', criado_em: agora });
assert(C.coautoresAnotados889_() === 1, 'converte a anotação antiga');
const pa = C.tabela_('Processos').linhas.find(x => x.id === 'Pant889');
assert(pa.coautores === 'Cfa889' && /continua no processo como coautor/.test(pa.observacoes), 'o outro autor vira coautor');

// 6) acordo extrajudicial: a petição inicial sai sem processo e o valor entra em Cobranças
tC = C.tabela_('Clientes'); tP = C.tabela_('Processos'); tT = C.tabela_('Tarefas');
C.inserirLinha_(tC, { id: 'Cmat889', tipo: 'PF', nome: 'Mateus Acordo Teste', origem: 'painel', criado_em: agora });
C.inserirLinha_(tP, { id: 'Pmat889', cliente_id: 'Cmat889', numero: '', fase: 'contratado', status: 'ativo', area: 'Cível', parte_contraria: 'EMPRESA PAGADORA TESTE', origem: 'documentos', docs_ok: 'sim', criado_em: '2026-11-25T10:00:00Z' });
C.inserirLinha_(tT, { id: 'Tmat889', titulo: 'Petição inicial — Mateus', descricao: '[inicial:Pmat889]', etapa: 'fazendo', responsavel: 'Davi', criado_em: '2026-11-25T10:00:00Z' });
C.inserirLinha_(C.tabela_('Honorarios'), { id: 'Hex889', cliente_id: 'Cmat889', tipo: 'exito', percentual: 30, situacao: 'ativo', criado_em: '2026-11-25T10:00:00Z' });
erro = ''; try { C.acordoExtrajudicial_({ id: 'Pmat889', valor: '' }, u); } catch (e) { erro = e.message; }
assert(/valor/.test(erro), 'sem valor não lança');
erro = ''; try { C.acordoExtrajudicial_({ id: 'Pmat889', valor: '2.000,00', total: '1.000,00' }, u); } catch (e) { erro = e.message; }
assert(/maior/.test(erro), 'valor do escritório maior que o total é recusado');
const dia = C.somarDias_(hoje, 3);
r = C.acordoExtrajudicial_({ id: 'Pmat889', valor: '1.700,00', como: 'receber', data: dia, pagador: '' }, u);
assert(r.ok && r.honorario_id && r.parcela_id, 'lança o honorário com a parcela');
const H = C.tabela_('Honorarios').linhas, Pa = C.tabela_('Parcelas').linhas;
const hon = H.find(x => x.id === r.honorario_id), parc = Pa.filter(x => x.honorario_id === r.honorario_id);
assert(Number(hon.valor_total) === 1700 && parc.length === 1 && Number(parc[0].valor) === 1700 && parc[0].vencimento === dia, 'R$ 1.700,00 a receber na data combinada');
assert(/\[pagador:EMPRESA PAGADORA TESTE\]/.test(hon.observacoes), 'quem paga fica marcado (a parte contrária)');
const pm = C.tabela_('Processos').linhas.find(x => x.id === 'Pmat889');
assert(pm.status === 'arquivado' && pm.fase === 'extinto' && pm.encerrado_como === 'acordo extrajudicial', 'a petição inicial sai de Processos como acordo extrajudicial');
const tm = C.tabela_('Tarefas').linhas.find(x => x.id === 'Tmat889');
assert(tm.concluida_em && /acordo extrajudicial/.test(tm.historico || ''), 'a tarefa da inicial fecha');
assert(/acordo extrajudicial/i.test(C.tabela_('Honorarios').linhas.find(x => x.id === 'Hex889').observacoes || ''), 'o êxito do contrato fica anotado (sem contar duas vezes)');
assert(/ACORDO EXTRAJUDICIAL/.test(C.tabela_('Clientes').linhas.find(x => x.id === 'Cmat889').observacoes || ''), 'anotado na ficha do cliente');
erro = ''; try { C.acordoExtrajudicial_({ id: 'Pmat889', valor: '100' }, u); } catch (e) { erro = e.message; }
assert(/encerrada/.test(erro), 'não lança duas vezes');
erro = ''; try { C.acordoExtrajudicial_({ id: 'Pnum889', valor: '100' }, u); } catch (e) { erro = e.message; }
assert(/já tem número/.test(erro), 'processo com número não usa este botão');

// já recebido + total: parcela paga e marca do acordo para o PIX
tC = C.tabela_('Clientes'); tP = C.tabela_('Processos');
C.inserirLinha_(tC, { id: 'Cgi889', tipo: 'PF', nome: 'Gilda Recebido Teste', origem: 'painel', criado_em: agora });
C.inserirLinha_(tP, { id: 'Pgi889', cliente_id: 'Cgi889', numero: '', fase: 'contratado', status: 'ativo', area: 'Trabalhista', origem: 'documentos', criado_em: agora });
let pagou = null; const pagarOrig = C.pagarParcela_; C.pagarParcela_ = (d) => { pagou = d; return { ok: true }; };
r = C.acordoExtrajudicial_({ id: 'Pgi889', valor: '3.000,00', total: '10.000,00', como: 'recebido', data: hoje, pagador: 'Empresa X' }, u);
C.pagarParcela_ = pagarOrig;
assert(pagou && pagou.id === r.parcela_id && Number(pagou.valor) === 3000, 'já recebido: dá baixa na parcela (com recibo)');
const hg = C.tabela_('Honorarios').linhas.find(x => x.id === r.honorario_id);
assert(/\[acordo:10000\|1\|30\]/.test(hg.observacoes), 'marca do acordo (total, parcelas, %) para o robô do PIX');
// parcelado
tC = C.tabela_('Clientes'); tP = C.tabela_('Processos');
C.inserirLinha_(tC, { id: 'Cpa889', tipo: 'PF', nome: 'Paulo Parcelado Teste', origem: 'painel', criado_em: agora });
C.inserirLinha_(tP, { id: 'Ppa889', cliente_id: 'Cpa889', numero: '', fase: 'contratado', status: 'ativo', area: 'Cível', origem: 'documentos', criado_em: agora });
r = C.acordoExtrajudicial_({ id: 'Ppa889', valor: '900', como: 'parcelado', parcelas: 3, data: hoje }, u);
assert(C.tabela_('Parcelas').linhas.filter(x => x.honorario_id === r.honorario_id).length === 3, 'parcelado em 3x');
T.fim && T.fim('889');
