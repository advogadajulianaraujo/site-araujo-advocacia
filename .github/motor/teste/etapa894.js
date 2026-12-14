// 8.94: Cobranças com a régua de avisos (aviso por dia, "cliente respondeu" com a data combinada, avisos antigos do Log, mês escolhido).
// Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const hoje = C.hojeSP_(), d = n => C.somarDias_(hoje, n), agora = new Date().toISOString();
const u = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' }, urh = { usuario: 'rh', nome: 'RH Teste', perfil: 'rh' };
C.chatRobo_ = () => {};
let tC = C.tabela_('Clientes'), tH = C.tabela_('Honorarios'), tQ = C.tabela_('Parcelas');
C.inserirLinha_(tC, { id: 'Cr94', tipo: 'PF', nome: 'Rita Régua Teste', telefone: '48 99999-0001', criado_em: agora });
C.inserirLinha_(tC, { id: 'Cs94', tipo: 'PF', nome: 'Saulo Acordo Teste', telefone: '48 99999-0002', criado_em: agora });
C.inserirLinha_(tH, { id: 'Hr94', cliente_id: 'Cr94', tipo: 'parcelado', descricao: 'Contrato trabalhista', situacao: 'ativo', criado_em: agora });
C.inserirLinha_(tH, { id: 'Hs94', cliente_id: 'Cs94', tipo: 'parcelado', descricao: 'Acordo na audiência', situacao: 'ativo', observacoes: 'acordo [acordo:9000|3|30] [pagador:Construtora Teste]', criado_em: agora });
C.inserirLinha_(tQ, { id: 'Qr1', honorario_id: 'Hr94', cliente_id: 'Cr94', numero: '1', vencimento: d(-40), valor: '400,00', pago_em: d(-40), valor_pago: '400,00', forma: 'Pix' });
C.inserirLinha_(tQ, { id: 'Qr2', honorario_id: 'Hr94', cliente_id: 'Cr94', numero: '2', vencimento: d(-10), valor: '400,00' });
C.inserirLinha_(tQ, { id: 'Qr3', honorario_id: 'Hr94', cliente_id: 'Cr94', numero: '3', vencimento: d(20), valor: '400,00' });
C.inserirLinha_(tQ, { id: 'Qs1', honorario_id: 'Hs94', cliente_id: 'Cs94', numero: '1', vencimento: d(4), valor: '900,00' });

// 1) a régua começa vazia; parcela de acordo vem marcada
let r = C.resumoFinanceiro_({});
assert(r.regua && !r.regua.Cr94, 'sem aviso ainda, o cliente não tem régua');
assert(r.proximas.find(p => p.id === 'Qs1').acordo === true && r.proximas.find(p => p.id === 'Qs1').pagador === 'Construtora Teste', 'parcela do acordo vem marcada (o PIX dá baixa sozinho)');
assert(Array.isArray(r.emAcao.ids), 'a lista de quem está em ação de cobrança vem junto');

// 2) "Cobrar no WhatsApp" pela régua: um aviso por dia, parcela marcada, entra na conta do 8.85
let x = C.cobrancaAvisar894_({ cliente_id: 'Cr94', tipo: 'cobrança', parcelas: ['Qr2'] }, u);
assert(x.ok && x.parcelas === 1, 'aviso de cobrança registrado (' + x.parcelas + ' parcela)');
C.cobrancaAvisar894_({ cliente_id: 'Cr94', tipo: 'lembrete', parcelas: ['Qr3'] }, u);
let av = C.tabela_('Avisos').linhas.filter(a => a.chave === 'cobav:Cr94:' + hoje);
assert(av.length === 1 && av[0].tipo === 'cobrança' && av[0].por === 'Admin Teste', 'um aviso por dia; "cobrança" não volta a ser "lembrete" no mesmo dia');
assert(C.tabela_('Parcelas').linhas.find(p => p.id === 'Qr2').mensagem_em === hoje, 'a parcela atrasada fica com a data da mensagem');
assert(C.diasAvisoCobranca885_().Cr94[hoje] === 1, 'o aviso conta para a regra dos 3 avisos');
r = C.resumoFinanceiro_({});
assert(r.regua.Cr94 && r.regua.Cr94.avisos.length === 1 && r.regua.Cr94.avisos[0][0] === hoje && r.regua.Cr94.avisos[0][2] === 'cobrança', 'fin.resumo devolve a régua do cliente');

// 3) botão antigo (Início: chave cob:<parcela>) e "Cobrar" antigo também entram na régua
C.marcarAviso_('cob:Qs1', 'cobrança', urh);
assert(C.tabela_('Avisos').linhas.some(a => a.chave === 'cobav:Cs94:' + hoje && a.tipo === 'lembrete' && a.por === 'RH Teste'), 'aviso pelo Início vira lembrete na régua (parcela ainda não venceu)');

// 4) cliente respondeu com data combinada: espera; passou a data sem pagar, contam só os avisos depois dela
C.acaoCobrancaMarcar_({ cliente_id: 'Cr94', acao: 'respondeu', ate: d(3), obs: 'paga quando receber' }, u);
r = C.resumoFinanceiro_({});
assert(r.regua.Cr94.respondeu && r.regua.Cr94.respondeu.ate === d(3) && r.regua.Cr94.respondeu.obs === 'paga quando receber', 'a régua guarda a data combinada e o que o cliente disse');
// três avisos antigos (antes da resposta) não mandam para a ação enquanto a data não passa
const tA = C.tabela_('Avisos');
[-9, -8, -7].forEach(n => C.inserirLinha_(tA, { chave: 'cobav:Cr94:' + d(n), tipo: 'cobrança', ref: 'Cr94', em: d(n) + 'T15:00:00Z', por: 'Admin Teste' }));
assert(C.acaoPorAvisos885_() === 0, 'com a data combinada pela frente, não vai para a ação');
const cr = C.tabela_('Avisos').linhas.find(a => a.chave === 'cobresp:Cr94');
C.atualizarLinha_(C.tabela_('Avisos'), cr, { ref: d(-6) }); // combinou pagar até 6 dias atrás e não pagou
assert(C.acaoPorAvisos885_() === 0, 'passou a data: os avisos de antes dela não contam (só 1 depois)');
const tA2 = C.tabela_('Avisos');
[-4, -2].forEach(n => C.inserirLinha_(tA2, { chave: 'cobav:Cr94:' + d(n), tipo: 'cobrança', ref: 'Cr94', em: d(n) + 'T15:00:00Z', por: 'Admin Teste' }));
const resp = C.tabela_('Avisos').linhas.find(a => a.chave === 'acaocob:Cr94:respondeu');
C.atualizarLinha_(C.tabela_('Avisos'), resp, { em: d(-6) + 'T12:00:00Z' });
assert(C.acaoPorAvisos885_() === 1, 'três cobranças depois da data combinada, sem pagar: vai para a ação');
assert(C.tabela_('Parcelas').linhas.find(p => p.id === 'Qr2').cobranca === 'acao', 'a parcela atrasada foi para a ação');
r = C.resumoFinanceiro_({});
assert(r.emAcao.ids.indexOf('Cr94') >= 0 && !r.atrasadas.some(p => p.cliente_id === 'Cr94'), 'quem está na ação sai de "Em atraso" e o id vem na lista');
assert(C.valoresDoPerfil_('fin.resumo', r, 'rh').emAcao.ids.indexOf('Cr94') >= 0, 'o RH também recebe os ids (sem valores)');

// 5) avisos antigos que só estavam no Log entram na régua uma vez
C.inserirLinha_(tQ = C.tabela_('Parcelas'), { id: 'Qt1', honorario_id: 'Hr94', cliente_id: 'Cs94', numero: '9', vencimento: d(-30), valor: '100,00' });
const tL = C.tabela_('Log');
C.inserirLinha_(tL, { quando: d(-20) + 'T14:00:00Z', usuario: 'rh', acao: 'cobrança: mensagem', detalhe: 'Qt1' });
C.inserirLinha_(tL, { quando: d(-35) + 'T14:00:00Z', usuario: 'rh', acao: 'cobrança: mensagem', detalhe: 'Qt1' });
let n = C.cobavLegado894_();
assert(n === 2, 'copiou os 2 avisos antigos do Log (' + n + ')');
const ant = C.tabela_('Avisos').linhas.filter(a => a.chave === 'cobav:Cs94:' + d(-20) || a.chave === 'cobav:Cs94:' + d(-35));
assert(ant.find(a => a.chave.endsWith(d(-20))).tipo === 'cobrança' && ant.find(a => a.chave.endsWith(d(-35))).tipo === 'lembrete' && ant[0].por === 'RH Teste', 'tipo pela data do vencimento e quem mandou pelo nome');
assert(C.cobavLegado894_() === 0, 'só roda uma vez');

// 6) mês escolhido (‹ mês ›): o mês e as recebidas daquele mês
const mesAnt = C.somarDias_(hoje.slice(0, 8) + '01', -1).slice(0, 7);
C.inserirLinha_(C.tabela_('Parcelas'), { id: 'Qp1', honorario_id: 'Hr94', cliente_id: 'Cr94', numero: '0', vencimento: mesAnt + '-05', valor: '250,00', pago_em: mesAnt + '-06', valor_pago: '250,00', forma: 'Pix' });
r = C.resumoFinanceiro_({ mes: mesAnt });
assert(r.mes.mes === mesAnt && r.recebidas.some(p => p.id === 'Qp1'), 'o mês anterior mostra as recebidas dele');
r = C.resumoFinanceiro_({ mes: '2099-01' });
assert(r.mes.mes === hoje.slice(0, 7), 'mês no futuro não vale (volta para este mês)');
console.log(process.exitCode ? 'FALHOU' : 'tudo certo');
