// 8.81: audiências e perícias — e-mail do perito, DJEN com códigos de acento, ato que já passou, "a ser designada", remarcação entre
// avisos diferentes, horário que chega depois, tarefas "sem data" revistas, busca no DJEN pelo número e TRT12 desligado. Dados INVENTADOS.
const T = require('./teste.js'); const { C, assert, add, dia } = T;
const agora = new Date().toISOString(), ano = +dia(0).slice(0, 4) + 1;
const N = k => '000' + k + '881-22.' + (ano - 1) + '.5.12.0041';
add('Clientes', [{ id: 'C881', nome: 'JOANA FICTICIA PEREIRA', criado_em: agora }]);
add('Processos', [1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ id: 'P881' + k, numero: N(k), tribunal: 'TRT12', sistema: 'PJe', status: 'ativo', area: 'Trabalhista',
  cliente_id: 'C881', cliente_nome: 'JOANA FICTICIA PEREIRA', polo: 'reclamante', criado_em: agora })));

// --- leitura do texto ---
let a = C.acharAto_('ATO ORDINAT&Oacute;RIO Ficam as partes intimadas. LINK PARA AUDI&Ecirc;NCIA CONCILIAT&Oacute;RIA: https://exemplo.invalido ' + 'texto do ato '.repeat(60) +
  ' No dia e hor&aacute;rio da realiza&ccedil;&atilde;o da audi&ecirc;ncia, qual seja, 14/12/' + ano + ' 16:40:00, dever&atilde;o as partes acessar o link.');
assert(a && a.data === ano + '-12-14' && a.hora === '16:40', '1. DJEN do TJSC com códigos de acento e hora 16:40:00: ' + JSON.stringify(a));
a = C.acharAto_('INTIMAÇÃO DE AUDIÊNCIA INICIAL Audiência por videoconferência: 03/11/2025 10:15 Fica V. Sa. intimada de que a AUDIÊNCIA INICIAL foi designada para a data e hora acima indicadas.');
assert(!a, '2. audiência que JÁ ACONTECEU não vira "designada sem data": ' + JSON.stringify(a));
a = C.acharAto_('DETERMINO o encaminhamento dos autos ao CEJUSC para designação de audiência telepresencial. A citação da ré para comparecimento à audiência a ser designada.');
assert(!a || !a.semData, '3. "audiência a ser designada" não é designação: ' + JSON.stringify(a));
a = C.acharAto_('Ante as certidões, retirem-se os autos de pauta. Apresentadas as informações, redesigne-se a audiência, oportunamente.');
assert(!a || !a.semData, '3b. "redesigne-se oportunamente" não é designação: ' + JSON.stringify(a));
a = C.acharAto_('ATO ORDINATÓRIO Citadas/intimadas todas as partes, aguarde-se no CEJUSC a audiência designada.');
assert(a && a.semData, '4. "aguarde-se a audiência designada" continua sem data (vai para a busca): ' + JSON.stringify(a));
a = C.acharAto_('Fica V. Sa. intimado de que fora designada a realização de perícia, conforme informado nos autos pelo(a) perito(a). Data, horário, local e diretrizes da perícia deverão ser consultados no #id:abc1234. TUBARAO/SC, 25 de outubro de 2025. SERVIDOR');
assert(a && a.semData && a.ehPericia, '4b. perícia designada pelo perito (data no documento) continua "sem data", mesmo com a data da assinatura: ' + JSON.stringify(a));

// --- e-mail do perito ---
const procs = C.tabela_('Processos').linhas;
let x = C.peritoDoEmail_('Agendamento de perícia técnica', 'Agendamento de perícia\nPROCESSO Nº ' + N(1) + '\nPROCESSO : ' + N(1) + '\nDATA : 27 de janeiro de ' + ano + ' (quarta feira ).\nHORÁRIO: 14:30 horas.\nLOCAL : Rodovia Ficticia, 3066, Sala 01, Tubarão/SC.\n\nTubarão, 26/11/' + (ano - 1) + '\nEng. Perito', procs);
assert(x && x.numero === N(1) && x.data === ano + '-01-27' && x.hora === '14:30' && /Rodovia Ficticia/.test(x.local || '') && x.tipo === 'perícia técnica', '5. e-mail de perito (formato DATA/HORÁRIO/LOCAL): ' + JSON.stringify(x));
x = C.peritoDoEmail_('Marcação perícia processo 2881-22 de ' + (ano - 1), 'Informo que estarei realizando a perícia do processo no dia 16 de setembro de ' + ano + ', às 16:00 horas, na sede da empresa.', procs);
assert(x && x.numero === N(2) && x.data === ano + '-09-16' && x.hora === '16:00', '5b. número curto no assunto ("2881-22 de ano") vira o número completo: ' + JSON.stringify(x));
x = C.peritoDoEmail_('Re: Perícia médica', 'Número do Processo: ' + N(3) + '\nmédico do trabalho, CRM, vem solicitar agendamento para realização de perícia médica no dia 26/1/' + ano + ' às 14h30min na sala de avaliações\n\nEm sex., 6 de nov. de ' + (ano - 1) + ' às 09:30, Perito escreveu:\n> perícia médica no dia 26/1/' + (ano - 1) + ' às 14h30min', procs);
assert(x && x.data === ano + '-01-26' && x.hora === '14:30' && x.tipo === 'perícia médica', '5c. resposta com a data corrigida: vale a do e-mail novo (o texto citado é ignorado): ' + JSON.stringify(x));
x = C.peritoDoEmail_('Re: Marcação de pericia', 'Prezados, por solicitação da reclamada estamos suspendendo a pericia, para realização em data futura. Processo ' + N(4), procs);
assert(x && x.cancelada, '5d. perito suspendeu a perícia: ' + JSON.stringify(x));
x = C.peritoDoEmail_('Convite: imersão sobre laudo pericial', 'Evento da OAB sobre perícias no dia 10/12/' + ano + ' às 19h.', procs);
assert(!x, '5e. e-mail sem número de processo do escritório não vira perícia');

// --- remarcação entre avisos diferentes e horário que chega depois ---
const ctx = C.contextoRobo_(); ctx.eventos = C.tabela_('Eventos'); ctx.tarefas = C.tabela_('Tarefas');
const p5 = ctx.porNumero[N(5)];
const marca = (data, hora, recebido, tipo, perito) => C.marcarAto_(ctx, { ehPericia: /per/.test(tipo || ''), tipo: tipo || 'audiência de instrução', agenda: /per/.test(tipo || '') ? 'PERÍCIAS' : 'AUDIÊNCIA INSTRUÇÃO', data, hora },
  { numero: N(5), fonte: 'teste', movimento: '', ciencia: dia(0), recebido, perito }, p5);
assert(marca(ano + '-03-10', '14:00', dia(-10) + 'T12:00:00Z'), '6. instrução marcada (aviso de 10 dias atrás)');
assert(marca(ano + '-04-20', '09:30', dia(-2) + 'T12:00:00Z'), '6b. aviso NOVO com outra data marca a nova');
let ev5 = ctx.eventos.linhas.filter(e => e.numero === N(5));
assert(ev5.some(e => e.data === ano + '-03-10' && /^apagado \(audiência\/perícia remarcada para 20\/04/.test(e.evento_id || '')), '6c. a data antiga saiu da agenda com o motivo: ' + JSON.stringify(ev5.map(e => [e.data, e.evento_id])));
assert(!marca(ano + '-03-10', '14:00', dia(-12) + 'T12:00:00Z') && !marca(ano + '-05-05', '10:00', dia(-20) + 'T12:00:00Z'), '6d. aviso MAIS ANTIGO não traz de volta nem marca data velha');
ev5 = ctx.eventos.linhas.filter(e => e.numero === N(5) && !/^apagado/.test(e.evento_id || ''));
assert(ev5.length === 1 && ev5[0].data === ano + '-04-20', '6e. fica só a data nova: ' + JSON.stringify(ev5.map(e => e.data)));
assert(marca(ano + '-02-02', '13:00', dia(-1) + 'T12:00:00Z', 'audiência de conciliação'), '7. conciliação (outro ato) não tira a instrução');
assert(ctx.eventos.linhas.some(e => e.numero === N(5) && e.data === ano + '-04-20' && !/^apagado/.test(e.evento_id || '')), '7b. a instrução continua');
// perícias: dois peritos diferentes = duas perícias; o mesmo perito com outra data = remarcação
assert(marca(ano + '-06-01', '08:00', dia(-5) + 'T12:00:00Z', 'perícia médica', 'perito.a@exemplo.invalido'), '8. perícia médica (perito A)');
assert(marca(ano + '-06-15', '10:00', dia(-4) + 'T12:00:00Z', 'perícia técnica', 'perito.b@exemplo.invalido'), '8b. perícia técnica (perito B)');
assert(marca(ano + '-06-08', '08:00', dia(-1) + 'T12:00:00Z', 'perícia médica', 'perito.a@exemplo.invalido'), '8c. perito A remarcou');
const per = ctx.eventos.linhas.filter(e => e.numero === N(5) && /per/.test(e.tipo) && !/^apagado/.test(e.evento_id || '')).map(e => e.data).sort();
assert(JSON.stringify(per) === JSON.stringify([ano + '-06-08', ano + '-06-15']), '8d. ficou a nova do perito A e a do perito B: ' + JSON.stringify(per));
// tipo desconhecido de um lado: não troca sozinho, cria tarefa para conferir
const p6 = ctx.porNumero[N(6)];
C.marcarAto_(ctx, { ehPericia: false, tipo: 'audiência (tipo a conferir no processo)', agenda: 'AUDIÊNCIA CONCILIAÇÃO', data: ano + '-07-01', hora: '' }, { numero: N(6), fonte: 'próximo ato', fraco: true, recebido: dia(-30) + 'T12:00:00Z' }, p6);
C.marcarAto_(ctx, { ehPericia: false, tipo: 'audiência de instrução', agenda: 'AUDIÊNCIA INSTRUÇÃO', data: ano + '-08-01', hora: '09:00' }, { numero: N(6), fonte: 'DJEN', recebido: dia(-1) + 'T12:00:00Z' }, p6);
const ev6 = ctx.eventos.linhas.filter(e => e.numero === N(6) && !/^apagado/.test(e.evento_id || ''));
assert(ev6.length === 2, '9. tipo desconhecido: as duas datas ficam: ' + JSON.stringify(ev6.map(e => e.data)));
assert(ctx.tarefas.linhas.some(t => (t.descricao || '').indexOf('[duasdatas:' + N(6)) >= 0 && t.prioridade === 'urgente'), '9b. e a equipe recebe "conferir: duas datas"');
// horário que chega depois (DJEN sem hora + e-mail com hora)
const p7 = ctx.porNumero[N(7)];
C.marcarAto_(ctx, { ehPericia: false, tipo: 'audiência de conciliação', agenda: 'AUDIÊNCIA CONCILIAÇÃO', data: ano + '-09-09', hora: '' }, { numero: N(7), fonte: 'DJEN', recebido: dia(-3) + 'T12:00:00Z' }, p7);
const e7 = ctx.eventos.linhas.find(e => e.numero === N(7));
e7.evento_id = 'idTeste7'; // como se o Google tivesse criado o evento
C.agendas_ = () => ({ 'AUDIÊNCIA CONCILIAÇÃO': 'x' }); C.CalendarApp = { getCalendarById: () => ({ getEventById: () => ({ setTime() {}, setTitle() {}, getTitle: () => 'Audiência (conferir horário)', setDescription() {}, getDescription: () => '' }) }) };
C.marcarAto_(ctx, { ehPericia: false, tipo: 'audiência de conciliação', agenda: 'AUDIÊNCIA CONCILIAÇÃO', data: ano + '-09-09', hora: '15:20' }, { numero: N(7), fonte: 'e-mail do PJe', recebido: dia(-1) + 'T12:00:00Z' }, p7);
assert(e7.hora === '15:20' && String(e7.chave).split('|')[4] === '15:20', '10. o horário do 2º aviso completou o evento sem hora: ' + JSON.stringify([e7.hora, e7.chave]));
assert(ctx.eventos.linhas.filter(e => e.numero === N(7)).length === 1, '10b. sem duplicar');

// --- tarefas "sem data" revistas ---
add('Intimacoes', [{ id: 'I881a', numero: N(8), fonte: 'DJEN', recebido_em: dia(-40) + 'T12:00:00Z', movimento: 'Intimação', texto: 'INTIMAÇÃO DE AUDIÊNCIA INICIAL Audiência por videoconferência: 03/11/2025 10:15 foi designada para a data e hora acima indicadas.' }]);
add('Tarefas', [{ id: 'T881a', titulo: 'Audiência designada — abrir o processo e lançar na agenda (' + N(8) + ')', numero: N(8), descricao: 'x\n[agenda:' + N(8) + ':I:I881a]\n[atosd:audiencia]', etapa: 'afazer', situacao: 'ativa', criado_em: dia(-30) + 'T12:00:00Z' },
  { id: 'T881b', titulo: 'Perícia designada — abrir o processo e lançar na agenda (' + N(1) + ')', numero: N(1), descricao: 'x\n[agenda:' + N(1) + ':I:I881zz]\n[atosd:pericia]', etapa: 'afazer', situacao: 'ativa', criado_em: dia(-30) + 'T12:00:00Z' }]);
add('AgendaEventos', [{ id: 'g1', agenda: 'PERÍCIAS', ev_id: 'g1', titulo: 'PERÍCIA – JOANA – ' + N(1), inicio: dia(-2) + 'T13:00', fim: dia(-2) + 'T14:00' }]);
C.revisarAtosSemData881_();
const tA = C.tabela_('Tarefas').linhas.find(t => t.id === 'T881a'), tB = C.tabela_('Tarefas').linhas.find(t => t.id === 'T881b');
assert(tA.situacao === 'cancelada' && /regra nova/.test(tA.historico || ''), '11. alarme falso (audiência que já passou) cancelado com o motivo');
assert(tB.etapa === 'concluido' && /lançada no Google Agenda/.test(tB.historico || ''), '11b. perícia lançada à mão no Google Agenda fecha a tarefa: ' + tB.historico);

// --- busca no DJEN pelo número (só agenda) ---
const nInt = C.tabela_('Intimacoes').linhas.length, nPz = C.tabela_('Prazos').linhas.filter(z => !/^ato:/.test(z.observacoes || '')).length;
const r = C.djenBuscaAplicar_({ busca: N(8), itens: [{ data_disponibilizacao: dia(-60), tipoComunicacao: 'Intimação', texto: 'Audiência de instrução designada para 22/10/' + ano + ' às 13h30, presencial.' }] });
assert(r.marcados === 1, '12. busca pelo número marcou a audiência: ' + JSON.stringify(r));
assert(C.tabela_('Intimacoes').linhas.length === nInt && C.tabela_('Prazos').linhas.filter(z => !/^ato:/.test(z.observacoes || '')).length === nPz, '12b. a busca não cria intimação nem prazo');
assert(C.tabela_('Eventos').linhas.some(e => e.numero === N(8) && e.data === ano + '-10-22' && e.hora === '13:30'), '12c. com data e hora');

// --- 8.81: o prazo lido no CORPO do despacho (PJe da JT: "fica V. Sa. intimado para tomar ciência do despacho") ---
const cab = (aut, reu) => 'PODER JUDICIÁRIO JUSTIÇA DO TRABALHO TRIBUNAL REGIONAL DO TRABALHO DA 12ª REGIÃO 2ª VARA DO TRABALHO DE TUBARÃO ATSum ' + N(9) + ' RECLAMANTE: ' + aut + ' RECLAMADO: ' + reu + ' INTIMAÇÃO Fica V. Sa. intimado para tomar ciência do Despacho ID abc1234 proferido nos autos. ';
const fim = nome => ' TUBARAO/SC, 30 de novembro de ' + (ano - 1) + '. FULANA FICTICIA Juiz(a) do Trabalho Titular Intimado(s) / Citado(s) - ' + nome;
const pr9 = { numero: N(9), tribunal: 'TRT12', cliente_nome: 'JOANA FICTICIA ROCHA', polo: 'ativo' };
const sp = (txt, pr) => C.sugerirPrazo_(txt, pr || pr9, 'TRT12', false, true);
let q = sp(cab('JOANA FICTICIA ROCHA', 'EMPRESA EXEMPLO LTDA') + 'DESPACHO Determino a citação da ré/réus para apresentar resposta, no prazo de 15 (quinze) dias, advertido(a) das cominações da revelia. No prazo para defesa, a parte ré poderá se manifestar quanto ao Juízo 100% Digital. Transcorrido o prazo conferido à ré/rés, intime-se o/a autora para em 15 (quinze) dias, manifestar-se acerca da defesa e dos documentos a ela acostados. As partes poderão apresentar proposta de conciliação a qualquer tempo.' + fim('JOANA FICTICIA ROCHA'));
assert(q.soCiencia && !q.dias, '14. citação da ré + réplica futura = só ciência para o reclamante: ' + JSON.stringify(q));
q = sp(cab('JOANA FICTICIA ROCHA', 'EMPRESA EXEMPLO LTDA') + 'Despacho Incumbe ao autor apontar em face de quem pretende demandar. Ante o exposto, determino que o autor diligencie e aponte, precisamente, em face de quem pretende demandar, informando o nome completo e ou o CPF dos réus denominados de "FULANO" no prazo de 15 dias. Em idêntico prazo, determino a regularização da representação processual, sob pena de extinção do feito.' + fim('JOANA FICTICIA ROCHA'));
assert(+q.dias === 15 && !q.soCiencia, '14b. "determino que o autor… no prazo de 15 dias" = 15 dias: ' + JSON.stringify(q));
q = sp(cab('JOANA FICTICIA ROCHA', 'EMPRESA EXEMPLO LTDA') + 'DESPACHO Conclusos. Defiro o requerimento da empresa ré e concedo o prazo adicional de 10 dias, contados da ciência deste despacho, para apresentação da documentação suplementar. Apresentado, intime-se a perita engenheira para apresentação do laudo, no prazo de 20 dias.' + fim('JOANA FICTICIA ROCHA'));
assert(q.soCiencia, '14c. prazo para a empresa ré e para a perita = só ciência: ' + JSON.stringify(q));
q = sp('PODER JUDICIÁRIO JUSTIÇA DO TRABALHO ATSum ' + N(9) + ' RECLAMANTE: JOANA FICTICIA ROCHA RECLAMADO: EMPRESA EXEMPLO LTDA INTIMAÇÃO - Processo PJe-JT Destinatário: JOANA FICTICIA ROCHA Fica V. Sa. intimado(a) para ciência da resposta do INSS (IDs 0000001), relativa ao ofício de ID 0000002. Prazo: 30 dias para regularizar a representação processual. TUBARAO/SC. Assessor' + fim('JOANA FICTICIA ROCHA'), { numero: N(9), tribunal: 'TRT12' });
assert(+q.dias === 30, '14d. "Prazo: 30 dias para regularizar" = 30 dias: ' + JSON.stringify(q));
q = sp(cab('JOANA FICTICIA ROCHA', 'EMPRESA EXEMPLO LTDA') + 'DESPACHO Vistos. DESIGNO audiência de conciliação por videoconferência para o dia 16/12/' + ano + ' 09:00. Caso não tenham interesse na realização do ato, deverão informar expressamente nos autos, no prazo de 48 (quarenta e oito) horas. Havendo necessidade de intérprete de LIBRAS, o requerimento deverá ser protocolado com antecedência mínima de 5 (cinco) dias.' + fim('JOANA FICTICIA ROCHA'));
assert(/audiência/.test(q.descricao) && /48 horas/.test(q.descricao), '14e. designação de audiência com desinteresse opcional em 48 h: ' + JSON.stringify(q));
q = sp('PODER JUDICIÁRIO JUSTIÇA DO TRABALHO ConPag ' + N(9) + ' AUTOR: EMPRESA EXEMPLO LTDA RÉU: JOANA FICTICIA ROCHA INTIMAÇÃO Fica V. Sa. intimado para tomar ciência da Sentença ID d0000 proferida nos autos, cujo dispositivo consta a seguir: S E N T E N Ç A ' + 'Fundamentação do caso. '.repeat(20) + 'Quanto aos 30% restantes, mantenho-os reservados e determino a intimação do procurador da consignada para juntar o contrato de honorários advocatícios, no prazo de 5 dias, para apreciação do pedido de destaque. Custas pela consignante. Intimem-se.' + fim('JOANA FICTICIA ROCHA'), { numero: N(9), tribunal: 'TRT12' });
assert(+q.dias === 5 && q.extra && +q.extra.dias === 8, '14f. sentença + juntar contrato em 5 dias = 5 dias e o recurso (8) como prazo extra: ' + JSON.stringify(q));

q = sp('PODER JUDICIÁRIO JUSTIÇA DO TRABALHO ATOrd ' + N(9) + ' RECLAMANTE: JOANA FICTICIA ROCHA RECLAMADO: CONDOMINIO EXEMPLO INTIMAÇÃO Destinatário(a): JOANA FICTICIA ROCHA INTIMAÇÃO: Fica Vossa Senhoria intimado(a) a apresentar manifestação, querendo, acerca da contestação, bem como sobre os documentos que a acompanham, no prazo de dez dias contados da ciência. IMBITUBA/SC. Servidor' + fim('JOANA FICTICIA ROCHA'), { numero: N(9), tribunal: 'TRT12', polo: 'ativo' });
assert(+q.dias === 10 && !q.outraParte, '14g. "Fica Vossa Senhoria intimado(a) a apresentar manifestação… dez dias" = nosso (réplica em 10 dias): ' + JSON.stringify(q));
q = sp(cab('JOANA FICTICIA ROCHA', 'EMPRESA EXEMPLO LTDA') + 'DESPACHO Os autos vêm conclusos em razão do decurso do prazo. A parte autora foi intimada para complementar a petição inicial no prazo de dez dias. O prazo decorreu sem manifestação. Assim, INDEFIRO a inclusão do terceiro no polo passivo e determino a citação por edital da ré.' + fim('JOANA FICTICIA ROCHA'));
assert(+q.dias !== 10, '14h. "a parte autora FOI intimada… dez dias" (o que já passou) não é prazo novo: ' + JSON.stringify(q));

// --- TRT12 desligado ---
assert(C.extPjeSessao_({}, { usuario: 'robo' }).pular, '13. o robô do escritório não recebe sessão do TRT12');
T.logar && T.logar('etapa881');
console.log('fim 881');
