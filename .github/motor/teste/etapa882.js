// 8.82: DJEN como base — eproc "aguardando abertura" pela publicação no DJEN, destinatário escrito na publicação (a lista do CNJ traz todas
// as partes), terceiros (MP/perito), acordo homologado sem recurso, prazo sem dono, aviso no chat, suspensão do TJSC, cliente do lado errado.
// Dados INVENTADOS.
const T = require('./teste.js'); const { C, assert, add, dia } = T;
const agora = new Date().toISOString(), ano = +dia(0).slice(0, 4) + 1;
const fer = () => C.mapaFeriados_();
const S = k => '50' + k + '8821-11.' + (ano - 1) + '.8.24.0075', TR = k => '000' + k + '882-33.' + (ano - 1) + '.5.12.0041';
add('Clientes', [{ id: 'C882a', nome: 'JOANA FICTICIA ROCHA', criado_em: agora }, { id: 'C882b', nome: 'PEDRO INVENTADO SOUZA', criado_em: agora }]);
add('Processos', [
  { id: 'P882s1', numero: S(1), tribunal: 'TJSC', sistema: 'eproc', status: 'ativo', area: 'Cível', cliente_id: 'C882b', cliente_nome: 'PEDRO INVENTADO SOUZA', responsavel: 'ana', criado_em: agora },
  { id: 'P882s2', numero: S(2), tribunal: 'TJSC', sistema: 'eproc', status: 'ativo', area: 'Cível', cliente_id: 'C882b', cliente_nome: 'PEDRO INVENTADO SOUZA', criado_em: agora },
  { id: 'P882t1', numero: TR(1), tribunal: 'TRT12', sistema: 'PJe', status: 'ativo', area: 'Trabalhista', cliente_id: 'C882a', cliente_nome: 'JOANA FICTICIA ROCHA', polo: 'ativo', responsavel: 'maria', criado_em: agora },
  { id: 'P882t2', numero: TR(2), tribunal: 'TRT12', sistema: 'PJe', status: 'ativo', area: 'Trabalhista', cliente_id: 'C882a', cliente_nome: 'JOANA FICTICIA ROCHA', polo: 'ativo', criado_em: agora },
  { id: 'P882t3', numero: TR(3), tribunal: 'TRT12', sistema: 'PJe', status: 'ativo', area: 'Trabalhista', cliente_id: 'C882a', cliente_nome: 'JOANA FICTICIA ROCHA', criado_em: agora }]);

// ---------- 1) eproc aguardando abertura: a ciência é a PUBLICAÇÃO no DJEN ----------
const envio = ano + '-03-01'; // segunda-feira
const ctxA = { intim: { linhas: [] }, feriados: fer() };
let c = C.cienciaEprocPeloDjen_(ctxA, S(1), envio, 'TJSC', ano + '-03-02');
assert(c.ciencia === ano + '-03-03' && !c.exata && /estimada/.test(c.tipo), '1. sem DJEN ainda (1 dia depois do envio): publicação ESTIMADA no 2º dia útil (' + c.ciencia + ')');
ctxA.intim.linhas.push({ numero: S(1), fonte: 'DJEN', recebido_em: ano + '-03-02T12:00:00Z' });
c = C.cienciaEprocPeloDjen_(ctxA, S(1), envio, 'TJSC', ano + '-03-10');
assert(c.ciencia === ano + '-03-03' && c.exata && /publicação no DJEN em/.test(c.tipo), '1b. com a publicação no DJEN: data exata (' + c.ciencia + ')');
c = C.cienciaEprocPeloDjen_({ intim: { linhas: [{ numero: S(1), fonte: 'DJEN', recebido_em: ano + '-03-02T12:00:00Z', terminada_por: 'robô (para a outra parte: X)' }] }, feriados: fer() }, S(1), envio, 'TJSC', ano + '-03-10');
assert(c.tacita && c.ciencia === ano + '-03-11', '1c. publicação para a OUTRA parte não conta; passou o tempo sem DJEN: ciência tácita (envio + 10 = ' + c.ciencia + ')');
c = C.cienciaEprocPeloDjen_({ intim: { linhas: [{ numero: S(2), fonte: 'DJEN', recebido_em: ano + '-03-02T12:00:00Z' }] }, feriados: fer() }, S(1), envio, 'TJSC', ano + '-03-10');
assert(c.tacita, '1d. publicação de OUTRO processo não conta');
// prazo antigo contado pela tácita é recalculado; o conferido por uma pessoa e o que já tem a data final do portal ficam
add('Intimacoes', [{ id: 'I882d', chave: 'djen|882d', fonte: 'DJEN', numero: S(1), recebido_em: ano + '-03-02T12:00:00Z', movimento: 'Intimação', texto: 'Fica a parte intimada.', criado_em: agora }]);
add('Prazos', [
  { id: 'Z882a', processo_id: 'P882s1', numero: S(1), descricao: 'Prazo do eproc: Despacho — 5 dias (aguardando abertura; ciência tácita)', dias: '5', contagem: 'uteis', ciencia: ano + '-03-11',
    ciencia_tipo: 'tácita: 10 dias após o envio no eproc (01/03/' + ano + ')', fatal: ano + '-03-18', situacao: 'conferido', conferido_por: 'robô', origem: 'vinculado ao eproc (painel do advogado)', responsavel: 'ana', criado_em: agora },
  { id: 'Z882b', processo_id: 'P882s1', numero: S(1), descricao: 'Prazo do eproc: Despacho — 5 dias (aguardando abertura; ciência tácita)', dias: '5', contagem: 'uteis', ciencia: ano + '-03-11',
    ciencia_tipo: 'tácita: 10 dias após o envio no eproc (01/03/' + ano + ')', fatal: ano + '-03-18', situacao: 'conferido', conferido_por: 'ana', origem: 'vinculado ao eproc (painel do advogado)', responsavel: 'ana', criado_em: agora },
  { id: 'Z882c', processo_id: 'P882s1', numero: S(1), descricao: 'Prazo do eproc: Despacho — 5 dias', dias: '5', contagem: 'uteis', ciencia: ano + '-03-11',
    ciencia_tipo: 'tácita: 10 dias após o envio no eproc (01/03/' + ano + ')', fatal: ano + '-03-19', situacao: 'conferido', conferido_por: 'robô', observacoes: 'eproc: prazo em aberto, fim 19/03/' + ano, origem: 'vinculado ao eproc (painel do advogado)', responsavel: 'ana', criado_em: agora }]);
let ctx = C.contextoRobo_();
let ag = C.aguardandoTodos882_(ctx);
const za = ctx.prazos.linhas.find(z => z.id === 'Z882a'), zb = ctx.prazos.linhas.find(z => z.id === 'Z882b'), zc = ctx.prazos.linhas.find(z => z.id === 'Z882c');
assert(za.ciencia === ano + '-03-03' && za.fatal === ano + '-03-10' && /conta da publicação no DJEN/.test(za.descricao) && /antes 18\/03/.test(za.observacoes),
  '2. prazo do eproc pela tácita passa para a PUBLICAÇÃO no DJEN: 18/03 → ' + za.fatal + ' (5 úteis a partir de 04/03)');
assert(zb.fatal === ano + '-03-18' && zc.fatal === ano + '-03-19', '2b. conferido por uma PESSOA e o que já tem a data final do portal não mudam');
assert(ag.length === 1 && C.aguardandoTodos882_(ctx).length === 0, '2c. roda de novo sem mudar nada (idempotente)');

// ---------- 2) DJEN: para quem é a publicação ----------
const cab = 'PODER JUDICIÁRIO JUSTIÇA DO TRABALHO ATOrd ' + TR(1) + ' RECLAMANTE: JOANA FICTICIA ROCHA ADVOGADO: JULIAN MARCELINO EXEMPLO RECLAMADO: EMPRESA EXEMPLO TRANSPORTES LTDA ADVOGADO: FULANO ADVOGADO ';
const cnjTodas = [{ nome: 'JOANA FICTICIA ROCHA', polo: 'A' }, { nome: 'EMPRESA EXEMPLO TRANSPORTES LTDA', polo: 'P' }];
const p1 = ctx.porNumero[TR(1)];
let o = C.outraParteDjen_(cab + 'INTIMAÇÃO Destinatário: EMPRESA EXEMPLO TRANSPORTES LTDA Fica V. Sa. intimado para recolher as custas, no prazo de 5 dias.', p1, cnjTodas);
assert(/EMPRESA EXEMPLO/.test(o), '3. publicação ESCRITA para a reclamada (custas) é da outra parte, mesmo com o nome da cliente na lista do CNJ: ' + o);
o = C.outraParteDjen_(cab + 'INTIMAÇÃO Destinatário: JOANA FICTICIA ROCHA Fica V. Sa. intimado para se manifestar no prazo de 5 dias.', p1, cnjTodas);
assert(o === '', '3b. destinatária = a cliente: é nossa');
o = C.outraParteDjen_(cab + 'Fica V. Sa. intimado para se manifestar no prazo de 5 dias. Intimado(s) / Citado(s) - MINISTÉRIO PÚBLICO DO TRABALHO', p1, cnjTodas);
assert(/MINIST/.test(o), '3c. destinatário = Ministério Público (terceiro) não é nosso: ' + o);
o = C.outraParteDjen_(cab + 'Fica V. Sa. intimado para se manifestar no prazo de 5 dias.', p1, cnjTodas);
assert(o === '', '3d. sem destinatário escrito e a cliente na lista do CNJ: na dúvida, o prazo fica');
o = C.outraParteDjen_('PODER JUDICIÁRIO ATOrd ' + TR(3) + ' INTIMAÇÃO Destinatário: EMPRESA DESCONHECIDA LTDA Fica intimado para se manifestar.', ctx.porNumero[TR(3)], []);
assert(o === '', '3e. sem saber de que lado está a cliente (sem polo, sem cabeçalho): na dúvida, o prazo fica');
// a Dra. como ADVOGADA vale mais que o cadastro: defendemos a EMPRESA, mas o cadastro diz a trabalhadora
const cab2 = 'PODER JUDICIÁRIO ATOrd ' + TR(2) + ' RECLAMANTE: JOANA FICTICIA ROCHA ADVOGADO: OUTRO ADVOGADO RECLAMADO: INDUSTRIA MODELO LTDA ADVOGADO: JULIAN MARCELINO EXEMPLO ';
o = C.outraParteDjen_(cab2 + 'INTIMAÇÃO Destinatário: JOANA FICTICIA ROCHA Fica intimada para se manifestar sobre a defesa em 10 dias.', ctx.porNumero[TR(2)], [{ nome: 'JOANA FICTICIA ROCHA', polo: 'A' }, { nome: 'INDUSTRIA MODELO LTDA', polo: 'P' }]);
assert(o === '', '3f. destinatário com o nome do cadastro fica (a troca de cliente é só pela lista "cliente do lado errado")');
o = C.outraParteDjen_(cab2 + 'INTIMAÇÃO Destinatário: INDUSTRIA MODELO LTDA Fica intimada para juntar documentos em 5 dias.', ctx.porNumero[TR(2)], [{ nome: 'JOANA FICTICIA ROCHA', polo: 'A' }, { nome: 'INDUSTRIA MODELO LTDA', polo: 'P' }]);
assert(o === '', '3g. destinatária = a parte que tem a Dra. como advogada: é nossa');

// prazo do robô aberto só por uma publicação da outra parte é cancelado; a intimação sai das abertas
add('Intimacoes', [{ id: 'I882o', chave: 'djen|882o', fonte: 'DJEN', numero: TR(1), processo_id: 'P882t1', prazo_id: 'Z882o', recebido_em: dia(-2) + 'T12:00:00Z', movimento: 'Intimação',
  texto: cab + 'INTIMAÇÃO Destinatário: EMPRESA EXEMPLO TRANSPORTES LTDA Fica V. Sa. intimado para recolher as custas, no prazo de 5 dias.', djen: JSON.stringify({ destinatarios: cnjTodas }), criado_em: agora },
  { id: 'I882p', chave: 'djen|882p', fonte: 'DJEN', numero: TR(1), processo_id: 'P882t1', prazo_id: 'Z882p', recebido_em: dia(-2) + 'T12:00:00Z', movimento: 'Intimação',
  texto: cab + 'INTIMAÇÃO Destinatário: EMPRESA EXEMPLO TRANSPORTES LTDA Fica V. Sa. intimado para recolher as custas, no prazo de 5 dias.', criado_em: agora }]);
add('Prazos', [{ id: 'Z882o', processo_id: 'P882t1', numero: TR(1), intimacao_id: 'I882o', descricao: 'Manifestação', dias: '5', contagem: 'uteis', ciencia: dia(-1), fatal: dia(6), situacao: 'calculado', origem: 'robô', responsavel: 'maria', criado_em: agora },
  { id: 'Z882p', processo_id: 'P882t1', numero: TR(1), intimacao_id: 'I882p', descricao: 'Manifestação', dias: '5', contagem: 'uteis', ciencia: dia(-1), fatal: dia(6), situacao: 'calculado', origem: 'robô', etapa: 'fazendo', responsavel: 'maria', criado_em: agora }]);
ctx = C.contextoRobo_();
const op = C.outraParte882_(ctx);
const zo = ctx.prazos.linhas.find(z => z.id === 'Z882o'), zp = ctx.prazos.linhas.find(z => z.id === 'Z882p'), io = ctx.intim.linhas.find(i => i.id === 'I882o');
assert(zo.situacao === 'cancelado' && /outra parte/.test(zo.observacoes) && /reabra/.test(zo.observacoes), '4. prazo aberto só pela publicação da outra parte: cancelado com o motivo');
assert(/outra parte/.test(io.terminada_por), '4b. a intimação sai das abertas');
assert(zp.situacao === 'calculado', '4c. prazo que alguém já começou ("fazendo") não é mexido');

// ---------- 3) acordo homologado: sem recurso ----------
const homol = 'PODER JUDICIÁRIO JUSTIÇA DO TRABALHO ATSum ' + TR(3) + ' RECLAMANTE: JOANA FICTICIA ROCHA RECLAMADO: EMPRESA EXEMPLO LTDA INTIMAÇÃO Fica V. Sa. intimado para tomar ciência da Sentença ID abc proferida nos autos. SENTENÇA ' + 'Relatório do caso. '.repeat(15) +
  'As partes celebraram acordo. HOMOLOGO, para que produza seus jurídicos e legais efeitos, o acordo entabulado entre as partes, nos termos da petição de ID 0001. Custas pela reclamada, dispensadas. Intimem-se.';
let q = C.sugerirPrazo_(homol, { numero: TR(3), tribunal: 'TRT12', cliente_nome: 'JOANA FICTICIA ROCHA' }, 'TRT12', false, true);
assert((q.semPrazo || q.soCiencia) && !(+q.dias), '5. sentença que só homologa o acordo (TRT): sem prazo de recurso — ' + JSON.stringify(q));
q = C.sugerirPrazo_(homol.replace('Custas pela reclamada, dispensadas.', 'Determino que a reclamante junte os dados bancários no prazo de 5 dias.'), { numero: TR(3), tribunal: 'TRT12', cliente_nome: 'JOANA FICTICIA ROCHA', polo: 'ativo' }, 'TRT12', false, true);
assert(+q.dias === 5, '5b. homologação + ordem para a cliente fazer algo agora: fica o prazo da ordem (' + q.dias + ')');
add('Intimacoes', [{ id: 'I882h', chave: 'djen|882h', fonte: 'DJEN', numero: TR(3), processo_id: 'P882t3', prazo_id: 'Z882h', recebido_em: dia(-1) + 'T12:00:00Z', texto: homol, criado_em: agora }]);
add('Prazos', [{ id: 'Z882h', processo_id: 'P882t3', numero: TR(3), intimacao_id: 'I882h', descricao: 'Sentença: recurso ordinário — 8 dias', dias: '8', contagem: 'uteis', ciencia: dia(0), fatal: dia(12), situacao: 'calculado', origem: 'robô', criado_em: agora }]);
ctx = C.contextoRobo_();
C.homologacao882_(ctx);
assert(ctx.prazos.linhas.find(z => z.id === 'Z882h').situacao === 'cancelado', '5c. prazo de recurso que o robô abriu antes da regra nova é cancelado (art. 831 da CLT)');

// ---------- 4) prazo sem dono ----------
add('Prazos', [{ id: 'Z882g', processo_id: 'P882t1', numero: TR(1), descricao: 'Réplica', dias: '10', contagem: 'uteis', ciencia: dia(0), fatal: dia(14), situacao: 'calculado', origem: 'robô', responsavel: 'Advogado', criado_em: agora },
  { id: 'Z882v', processo_id: 'P882t2', numero: TR(2), descricao: 'Réplica', dias: '10', contagem: 'uteis', ciencia: dia(0), fatal: dia(14), situacao: 'calculado', origem: 'robô', responsavel: '', criado_em: agora }]);
add('Tarefas', [{ id: 'T882g', titulo: 'Avisar o cliente da audiência', descricao: '[lembrete:x]', responsavel: 'Advogado', situacao: 'ativa', etapa: 'afazer', processo_id: 'P882t1', criado_em: agora }]);
ctx = C.contextoRobo_();
const nDono = C.semDono882_(ctx);
const zg = ctx.prazos.linhas.find(z => z.id === 'Z882g'), zv = ctx.prazos.linhas.find(z => z.id === 'Z882v');
assert(zg.responsavel === 'maria' && /não aparecia na lista de ninguém/.test(zg.observacoes), '6. prazo com o usuário genérico "Advogado" vai para quem cuida do processo (' + zg.responsavel + ')');
assert(zv.responsavel && zv.responsavel !== 'Advogado', '6b. prazo sem responsável ganha um (' + zv.responsavel + ')');
assert(C.tabela_('Tarefas').linhas.find(t => t.id === 'T882g').responsavel !== 'Advogado', '6c. tarefa do genérico também passa');
assert(C.responsavelPadrao_ ? C.GENERICOS_DIST.indexOf(C.responsavelPadrao_({ sistema: 'PJe', tribunal: 'TRT12', area: 'Trabalhista' }) || '') < 0 : true, '6d. o responsável padrão nunca é o genérico');

// ---------- 5) aviso no chat ----------
const msgs = []; const chatOrig = C.chatRobo_; C.chatRobo_ = t => msgs.push(t);
const fmt = C.Utilities.formatDate; C.Utilities.formatDate = (d, tz, f) => f === 'H' ? '9' : fmt(d, tz, f);
const utilOrig = C.ehUtil_; C.ehUtil_ = (d, ...r) => d === C.hojeSP_() ? true : utilOrig(d, ...r);
add('Prazos', [{ id: 'Z882hj', processo_id: 'P882t1', numero: TR(1), descricao: 'Manifestação', dias: '5', contagem: 'uteis', ciencia: dia(-7), fatal: dia(0), situacao: 'conferido', origem: 'robô', responsavel: 'maria', criado_em: agora },
  { id: 'Z882vc', processo_id: 'P882t1', numero: TR(1), descricao: 'Manifestação', dias: '5', contagem: 'uteis', ciencia: dia(-12), fatal: dia(-3), situacao: 'calculado', origem: 'robô', responsavel: 'maria', criado_em: agora }]);
const nAl = C.alertaPrazos882_();
assert(nAl >= 2 && msgs.some(m => /Prazos de HOJE/.test(m) && /Maria Teste/.test(m) && /Venceram e ainda estão sem "Feito"/.test(m)), '7. de manhã: prazos de HOJE por pessoa + vencidos sem "Feito" no chat');
assert(C.alertaPrazos882_() === 0, '7b. uma vez por turno');
C.chatRobo_ = chatOrig; C.Utilities.formatDate = fmt; C.ehUtil_ = utilOrig;

// ---------- 6) suspensão do TJSC ----------
assert(C.feriados882_() === 2 && C.feriados882_() === 0, '8. suspensão do TJSC (4 e 7/12/2026) entra uma vez no calendário');
const f2 = C.mapaFeriados_();
assert(!C.ehUtil_('2026-12-04', 'TJSC', f2, false) && !C.ehUtil_('2026-12-07', 'TJSC', f2, false) && !C.ehUtil_('2026-12-08', 'TJSC', f2, false), '8b. 4, 7 e 8/12/2026 não são dias úteis no TJSC');
assert(C.ehUtil_('2026-12-07', 'TRT12', f2, false), '8c. no TRT12 o 7/12 é dia útil');

// ---------- 7) cliente do lado errado (só sugere) ----------
add('Procuradores', [{ id: TR(2), numero: TR(2), papel: 'reclamado', nome: 'INDUSTRIA MODELO LTDA', polo: 'passivo', fonte: 'DJEN', em: agora }]);
const org = C.organizarListar_({}, { usuario: 'admin', perfil: 'administrador' });
const lado = (org.lado || []).find(x => x.numero === TR(2));
assert(lado && /INDUSTRIA MODELO/.test(JSON.stringify(lado)), '9. "cliente do lado errado": o processo em que a Dra. defende a EMPRESA e o cadastro diz a trabalhadora aparece para conferir');
C.organizarLadoOk_({ numero: TR(2) }, { usuario: 'admin', nome: 'Admin Teste' });
assert(!(C.organizarListar_({}, { usuario: 'admin', perfil: 'administrador' }).lado || []).some(x => x.numero === TR(2)), '9b. "Está certo" tira da lista');
console.log('fim 882');
