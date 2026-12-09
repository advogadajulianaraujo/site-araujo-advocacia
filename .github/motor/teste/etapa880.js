// 8.80: os 8 erros do diagnóstico (ciência sem providência, ordem para a outra parte, cancelamento/remarcação de audiência,
// data impossível, dois atos no mesmo dia, campos do DJEN e texto cortado). Dados INVENTADOS (o repositório é público).
const T = require('./teste.js'); const { C, assert, add, dia } = T;
const agora = new Date().toISOString();
const ano = +dia(0).slice(0, 4) + 1; // datas no ano que vem (sempre futuras)
const N = k => '000' + k + '880-11.' + (ano - 1) + '.5.12.0041';
add('Clientes', [{ id: 'C880', nome: 'MARIA FICTICIA DE SOUZA', criado_em: agora }]);
add('Processos', [1, 2, 3, 4, 5].map(k => ({ id: 'P880' + k, numero: N(k), tribunal: 'TRT12', sistema: 'PJe', status: 'ativo', area: 'Trabalhista',
  cliente_id: 'C880', cliente_nome: 'MARIA FICTICIA DE SOUZA', polo: 'reclamante', criado_em: agora })));
const longo = s => s + ' ' + 'Considerando os elementos dos autos e o andamento regular do feito, passo a deliberar. '.repeat(4);
const proc1 = { id: 'P8801', numero: N(1), tribunal: 'TRT12', cliente_id: 'C880', cliente_nome: 'MARIA FICTICIA DE SOUZA', polo: 'reclamante' };

// 1. ciência sem providência
let s = C.sugerirPrazo_(longo('Fica a parte autora intimada apenas para ciência da juntada, sem determinação de manifestação ou prazo para providência.'), proc1, 'TRT12', false, true);
assert(s.semPrazo || s.soCiencia, '1. ciência sem providência não abre prazo de 5 dias: ' + JSON.stringify(s));
// 1b. ciência de SENTENÇA continua abrindo o prazo do recurso
s = C.sugerirPrazo_(longo('SENTENÇA. Julgo procedentes os pedidos. Ficam as partes intimadas para ciência da sentença.'), proc1, 'TRT12', false, true);
assert(!s.semPrazo && +s.dias === 8, '1b. ciência da sentença no TRT = 8 dias (recurso): ' + JSON.stringify(s));

// 2. ordem para a outra parte (sem cabeçalho)
const t2 = longo('DESPACHO. Fica a parte reclamada intimada para juntar documentos no prazo de 15 dias, sob pena de preclusão.');
const op = C.outraParteDjen_(t2, proc1);
s = C.sugerirPrazo_(t2, proc1, 'TRT12', false, true);
assert(op || s.outraParte || s.semPrazo, '2. ordem para a parte reclamada (cliente reclamante) não é prazo nosso: op=' + op + ' s=' + JSON.stringify(s));
// 2b. ordem para a parte reclamante continua sendo nossa
const t2b = longo('DESPACHO. Fica a parte reclamante intimada para juntar documentos no prazo de 15 dias, sob pena de preclusão.');
s = C.sugerirPrazo_(t2b, proc1, 'TRT12', false, true);
assert(!C.outraParteDjen_(t2b, proc1) && +s.dias === 15 && !s.outraParte, '2b. ordem para o reclamante (nosso cliente) = 15 dias: ' + JSON.stringify(s));
// 2c. "ficam as partes intimadas" = ambas = nossa
const t2c = longo('Ficam as partes intimadas para, no prazo de 5 dias, manifestarem-se sobre os cálculos.');
s = C.sugerirPrazo_(t2c, proc1, 'TRT12', false, true);
assert(!s.outraParte && +s.dias === 5, '2c. "as partes" inclui o nosso cliente: ' + JSON.stringify(s));

// 3. cancelamento
let a = C.acharAto_('Fica cancelada a audiência designada para 10/12/' + ano + ' às 14h30.');
assert(!a || a.cancelada, '3. cancelamento não vira audiência marcada: ' + JSON.stringify(a));
assert(a && a.cancelada && a.data === ano + '-12-10' && a.hora === '14:30', '3b. cancelamento devolve a data cancelada (para tirar da agenda): ' + JSON.stringify(a));
// 4. redesignação
a = C.acharAto_('A audiência do dia 10/12/' + ano + ' às 14h30 fica redesignada para 15/12/' + ano + ' às 16h00.');
assert(a && a.data === ano + '-12-15' && a.hora === '16:00', '4. redesignada: vale a data NOVA: ' + JSON.stringify(a));
assert(a && a.antiga && a.antiga.data === ano + '-12-10' && a.antiga.hora === '14:30', '4b. e diz qual era a antiga: ' + JSON.stringify(a));
a = C.acharAto_('Audiência de instrução redesignada para 20/11/' + ano + ', às 09:00, em razão da pauta. A audiência anterior, de 05/11/' + ano + ', fica sem efeito.');
assert(a && a.data === ano + '-11-20' && a.hora === '09:00', '4c. "redesignada para" primeiro: ' + JSON.stringify(a));
// 5. data impossível
a = C.acharAto_('Audiência designada para 31/02/' + ano + ' às 14h00.');
assert(!a || !a.data, '5. 31/02 não é data: ' + JSON.stringify(a));
a = C.acharAto_('Audiência de conciliação designada para 03/02/' + ano + ' às 14h00.');
assert(a && a.data === ano + '-02-03' && a.hora === '14:00', '5b. data válida continua: ' + JSON.stringify(a));

// 6. dois atos no mesmo processo e dia, horas diferentes
add('Eventos', [{ chave: 'ato|' + N(2) + '|audiência de conciliação|' + ano + '-03-10|09:00', tipo: 'audiência de conciliação', numero: N(2), data: ano + '-03-10', hora: '09:00', criado_em: agora }]);
const ctx6 = { eventos: C.tabela_('Eventos') };
assert(C.atoJaMarcado_(ctx6, N(2), ano + '-03-10', false, '09:00'), '6. mesmo dia e hora = já marcado');
assert(!C.atoJaMarcado_(ctx6, N(2), ano + '-03-10', false, '15:00'), '6b. 15h no mesmo dia é OUTRO ato');
assert(C.atoJaMarcado_(ctx6, N(2), ano + '-03-10', false, ''), '6c. sem hora no texto: não duplica');

// 7 e 8. DJEN: campos estruturados e texto inteiro
const ctx = C.contextoRobo_();
const textoLongo = 'Processo ' + N(3) + '. DESPACHO. ' + 'Relatório extenso do processo com muitos detalhes. '.repeat(100) + ' Fica a parte reclamante intimada para, no prazo de 10 dias, apresentar réplica.';
assert(textoLongo.length > 5000, 'texto de teste longo');
const it = { id: 'djen880', numeroprocessocommascara: N(3), data_disponibilizacao: dia(-1), siglaTribunal: 'TRT12', tipoComunicacao: 'Intimação',
  nomeOrgao: '1ª Vara do Trabalho de Tubarão', texto: textoLongo, link: 'https://exemplo.invalido/doc/1',
  destinatarios: [{ nome: 'MARIA FICTICIA DE SOUZA', polo: 'A' }], destinatarioadvogados: [{ advogado: { nome: 'ADVOGADA FICTICIA', numero_oab: '1', uf_oab: 'SC' } }],
  nomeClasse: 'Ação Trabalhista - Rito Ordinário', situacao: 'P' };
C.registrarItemDjen_(ctx, it, dia(0));
const i7 = ctx.intim.linhas.find(i => i.chave === 'djen|djen880');
assert(i7, '7. a publicação entrou');
assert(i7 && i7.texto.length >= textoLongo.length - 5, '8. o texto inteiro foi guardado (' + (i7 && i7.texto.length) + ' de ' + textoLongo.length + ')');
assert(i7 && /apresentar réplica/.test(i7.texto), '8b. a ordem do fim do texto não se perdeu');
let dj = {}; try { dj = JSON.parse(i7.djen || '{}'); } catch (e) { }
assert(dj.destinatarios && /MARIA FICTICIA/.test(JSON.stringify(dj.destinatarios)) && dj.link && dj.classe, '7b. destinatários, link e classe guardados: ' + (i7 && i7.djen));
const z7 = ctx.prazos.linhas.find(z => z.intimacao_id === (i7 && i7.id));
assert(z7 && +z7.dias === 10, '7c. o prazo veio da ordem do fim do texto (10 dias): ' + JSON.stringify(z7 && { d: z7.descricao, dias: z7.dias }));

// --- casos a mais (não quebrar o que funcionava) ---
const procSemPolo = { id: 'P8805', numero: N(5), tribunal: 'TRT12', cliente_id: 'C880', cliente_nome: 'MARIA FICTICIA DE SOUZA' };
s = C.sugerirPrazo_(t2, procSemPolo, 'TRT12', false, true);
assert(!s.outraParte && +s.dias === 15, 'x1. sem saber o lado do cliente, "a reclamada intimada" continua prazo (na dúvida não some): ' + JSON.stringify(s));
s = C.sugerirPrazo_(longo('DESPACHO. Fica intimada a parte ré a juntar os cartões de ponto no prazo de 10 dias.'), proc1, 'TRT12', false, true);
assert(s.outraParte, 'x2. "intimada a parte ré a juntar" = outra parte: ' + JSON.stringify(s));
s = C.sugerirPrazo_(longo('Ficam intimados para, no prazo de 5 dias, manifestarem-se sobre a contestação da reclamada.'), proc1, 'TRT12', false, true);
assert(!s.outraParte && +s.dias === 5, 'x3. "ficam intimados … contestação da reclamada" = nosso: ' + JSON.stringify(s));
s = C.sugerirPrazo_(longo('Fica o perito intimado para apresentar o laudo em 30 dias. Ficam as partes intimadas para apresentar quesitos em 5 dias.'), proc1, 'TRT12', false, true);
assert(!s.outraParte && +s.dias === 5, 'x4. perito × partes: vale o das partes (5 dias): ' + JSON.stringify(s));
s = C.sugerirPrazo_(longo('Fica a reclamada intimada para juntar documentos em 15 dias. Após, fica a parte reclamante intimada para manifestação em 5 dias.'), proc1, 'TRT12', false, true);
assert(!s.outraParte && +s.dias === 5, 'x5. duas ordens: vale a do nosso cliente (5 dias): ' + JSON.stringify(s));
const procEmpresa = Object.assign({}, proc1, { polo: 'reclamado' });
s = C.sugerirPrazo_(t2, procEmpresa, 'TRT12', false, true);
assert(!s.outraParte && +s.dias === 15, 'x6. defendendo a empresa (reclamada), a ordem é nossa: ' + JSON.stringify(s));
s = C.sugerirPrazo_(longo('Ficam as partes intimadas para ciência do laudo pericial.'), proc1, 'TRT12', false, true);
assert(!s.semPrazo && +s.dias === 5, 'x7. ciência do LAUDO continua prazo (impugnar): ' + JSON.stringify(s));
a = C.acharAto_('Audiência de conciliação designada para 10/02/' + ano + ' às 14h. A perícia anteriormente agendada fica cancelada.');
assert(a && !a.cancelada && a.data === ano + '-02-10' && a.hora === '14:00', 'x8. cancelamento de OUTRO ato em outra frase não apaga a audiência: ' + JSON.stringify(a));
a = C.acharAto_('Audiência de instrução por videoconferência cancelada (19/11/' + ano + ' 14:00 Sala 1) Audiência de instrução por videoconferência designada (15/03/' + ano + ' 13:30 Sala 1)');
assert(a && a.data === ano + '-03-15' && a.hora === '13:30' && a.antiga && a.antiga.data === ano + '-11-19', 'x9. aviso do PJe cancelada + designada = remarcação: ' + JSON.stringify(a));
a = C.acharAto_('Audiência de instrução designada (15/03/' + ano + ' 13:30 Sala 1) Audiência de conciliação cancelada (19/11/' + ano + ' 14:00 Sala 1)');
assert(a && a.data === ano + '-03-15' && a.antiga && a.antiga.data === ano + '-11-19', 'x10. ordem invertida no aviso: ' + JSON.stringify(a));
a = C.acharAto_('Audiência de conciliação cancelada (19/11/' + ano + ' 14:00 Sala 1)');
assert(a && a.cancelada && a.data === ano + '-11-19' && a.hora === '14:00', 'x11. aviso do PJe só cancelada: ' + JSON.stringify(a));
a = C.acharAto_('Designo audiência de instrução para o dia 26 de novembro de ' + ano + ', às 14h30.');
assert(a && a.data === ano + '-11-26' && a.hora === '14:30' && !a.cancelada, 'x12. por extenso continua: ' + JSON.stringify(a));
// robô: cancelada tira da agenda; remarcada marca a nova e tira a velha
const ctx2 = C.contextoRobo_();
const p4 = ctx2.procs.linhas.find(p => p.id === 'P8804');
C.marcarAto_(ctx2, { ehPericia: false, tipo: 'audiência de conciliação', agenda: 'AUDIÊNCIA CONCILIAÇÃO', data: ano + '-12-10', hora: '14:30' }, { numero: N(4), fonte: 'teste' }, p4);
assert(C.atoJaMarcado_(ctx2, N(4), ano + '-12-10', false, '14:30'), 'r1. audiência marcada');
C.detectarAudienciaPericia_(ctx2, { numero: N(4), fonte: 'DJEN', movimento: 'Intimação', texto: 'A audiência do dia 10/12/' + ano + ' às 14h30 fica redesignada para 15/12/' + ano + ' às 16h00.', ciencia: dia(0) }, p4, null);
const ev = ctx2.eventos.linhas.filter(e => e.numero === N(4));
assert(ev.some(e => e.data === ano + '-12-15' && e.hora === '16:00' && !/^apagado/.test(e.evento_id || '')), 'r2. a nova data está na agenda: ' + JSON.stringify(ev.map(e => [e.data, e.hora, e.evento_id])));
assert(ev.some(e => e.data === ano + '-12-10' && /^apagado \(audiência\/perícia redesignada para 15\/12/.test(e.evento_id || '')), 'r3. a data velha saiu (com o motivo): ' + JSON.stringify(ev.map(e => [e.data, e.evento_id])));
C.detectarAudienciaPericia_(ctx2, { numero: N(4), fonte: 'DJEN', movimento: 'Intimação', texto: 'Fica cancelada a audiência designada para 15/12/' + ano + ' às 16h00.', ciencia: dia(0) }, p4, null);
assert(ctx2.eventos.linhas.some(e => e.numero === N(4) && e.data === ano + '-12-15' && /^apagado \(audiência\/perícia cancelada/.test(e.evento_id || '')), 'r4. cancelada saiu da agenda');
const zAto = ctx2.prazos.linhas.filter(z => z.numero === N(4) && /^ato:/.test(z.observacoes || ''));
assert(zAto.length === 2 && zAto.every(z => z.situacao === 'cancelado'), 'r5. os lembretes das duas datas foram cancelados: ' + JSON.stringify(zAto.map(z => [z.fatal, z.situacao])));

// revisão única 8.80 nos dados que já existiam
add('Intimacoes', [{ id: 'I8806', chave: 'djen|r880', fonte: 'DJEN', recebido_em: dia(-2) + 'T12:00:00.000Z', numero: N(1), movimento: 'Intimação', texto: t2, processo_id: 'P8801', prazo_id: 'Z8806', criado_em: agora },
  { id: 'I8807', chave: 'djen|r880b', fonte: 'DJEN', recebido_em: dia(-2) + 'T12:00:00.000Z', numero: N(1), movimento: 'Intimação', texto: t2b, processo_id: 'P8801', prazo_id: 'Z8807', criado_em: agora }]);
add('Prazos', [{ id: 'Z8806', processo_id: 'P8801', numero: N(1), intimacao_id: 'I8806', descricao: 'Prazo de 15 dias', dias: '15', contagem: 'uteis', ciencia: dia(-1), fatal: dia(20), situacao: 'calculado', origem: 'robô', observacoes: 'DJEN', criado_em: agora },
  { id: 'Z8807', processo_id: 'P8801', numero: N(1), intimacao_id: 'I8807', descricao: 'Prazo de 15 dias', dias: '15', contagem: 'uteis', ciencia: dia(-1), fatal: dia(20), situacao: 'calculado', origem: 'robô', observacoes: 'DJEN', criado_em: agora }]);
const ctx3 = C.contextoRobo_();
const nr = C.revisao880_(ctx3);
const zr = id => ctx3.prazos.linhas.find(z => z.id === id);
assert(zr('Z8806').situacao === 'cancelado' && /outra parte/.test(zr('Z8806').observacoes), 'v1. prazo da outra parte saiu na revisão (com o motivo)');
assert(zr('Z8807').situacao === 'calculado', 'v2. prazo do nosso cliente ficou');
assert(C.revisao880_(ctx3) === 0, 'v3. a revisão roda uma vez só (n=' + nr + ')');
T.fim && T.fim();
