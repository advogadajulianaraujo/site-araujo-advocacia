// 8.83: audiência — quem faz (só advogado), aviso de 1 semana com testemunhas + acordo, véspera confirma, e a tarefa "Preparar a audiência"
// para a assistente (abre na semana, fecha sozinha quando testemunhas e acordo estão anotados). Dados INVENTADOS.
const T = require('./teste.js'); const { C, assert, add } = T;
const agora = new Date().toISOString(), hoje = C.hojeSP_(), ano = +hoje.slice(0, 4);
const N1 = '0001883-11.' + ano + '.5.12.0041', N2 = '0002883-22.' + ano + '.5.12.0041';
add('Clientes', [{ id: 'C883', nome: 'MARIA FICTICIA DE TESTE', telefone: '48999990000', criado_em: agora }]);
add('Processos', [{ id: 'P883a', numero: N1, tribunal: 'TRT12', status: 'ativo', area: 'Trabalhista', cliente_id: 'C883', responsavel: 'assistente1', criado_em: agora },
  { id: 'P883b', numero: N2, tribunal: 'TRT12', status: 'ativo', area: 'Trabalhista', cliente_id: 'C883', responsavel: 'assistente1', criado_em: agora }]);

// 1) quem faz: só advogado; padrão Dra. Júlian
assert(C.advogadosAudiencia_().join() === 'Dra. Júlian' && C.quemFazAudiencia_() === 'Dra. Júlian', '1. quem faz a audiência: padrão Dra. Júlian (única advogada)');

// 2) textos do aviso automático
const aI = { tipo: 'instrucao', data: C.somarDias_(hoje, 7), hora: '10:00' }, aC = { tipo: 'conciliacao', data: C.somarDias_(hoje, 7), hora: '09:00' };
let p = C.paramsAvisoAto_(aI, 'semana', 'MARIA FICTICIA DE TESTE', null)[3];
assert(/TESTEMUNHAS/.test(p) && /valor mínimo/.test(p) && /tudo certo/.test(p), '2. 1 semana antes (instrução): pergunta testemunhas, acordo e se está tudo certo');
p = C.paramsAvisoAto_(aC, 'semana', 'MARIA FICTICIA DE TESTE', null)[3];
assert(/ACORDO/.test(p) && /valor mínimo/.test(p) && !/TESTEMUNHAS/.test(p), '2b. 1 semana antes (conciliação): acordo, sem pedir testemunhas');
p = C.paramsAvisoAto_(aI, 'vespera', 'MARIA FICTICIA DE TESTE', null)[3];
assert(/tudo certo/.test(p) && /testemunhas confirmaram/.test(p), '2c. véspera: confirma se está tudo certo e as testemunhas');
p = C.paramsAvisoAto_(aI, 'nova', 'MARIA FICTICIA DE TESTE', null)[3];
assert(/TESTEMUNHAS/.test(p) && /Uma semana antes/.test(p), '2d. audiência nova: já pede as testemunhas e avisa que o acordo é combinado 1 semana antes');

// 3) tarefa "Preparar a audiência"
const ctx = C.contextoRobo_(), tabT = C.tabela_('Tarefas'), fichas = C.fichasAtos_(), fer = C.mapaFeriados_();
const porNumero = {}; ctx.procs.linhas.forEach(x => { if (x.numero) porNumero[x.numero] = x; });
const dPerto = C.somarDias_(hoje, 4), dLonge = C.somarDias_(hoje, 25);
const aPerto = { chave: 'ato|' + N1 + '|instrucao|' + dPerto + '|10:00', numero: N1, tipo: 'instrucao', data: dPerto, hora: '10:00' };
const aLonge = { chave: 'ato|' + N2 + '|conciliacao|' + dLonge + '|09:00', numero: N2, tipo: 'conciliacao', data: dLonge, hora: '09:00' };
let prep = C.mapaPreparoAto_(tabT);
let n = C.prepararAto_(ctx, aPerto, tabT, fichas, porNumero, hoje, fer, prep, agora) + C.prepararAto_(ctx, aLonge, tabT, fichas, porNumero, hoje, fer, prep, agora);
const t = C.mapaPreparoAto_(C.tabela_('Tarefas'))[aPerto.chave];
assert(n === 1 && t && t.responsavel === 'assistente1' && /testemunhas e acordo/.test(t.titulo) && /faz a audiência: Dra\. Júlian/.test(t.descricao),
  '3. na semana da instrução a assistente ganha "Preparar a audiência" (testemunhas e acordo, faz a Dra. Júlian); a de daqui a 25 dias ainda não');
assert(C.prepararAto_(ctx, aPerto, tabT, fichas, porNumero, hoje, fer, C.mapaPreparoAto_(tabT), agora) === 0, '3b. não repete a tarefa');
// anota só o acordo: ainda falta testemunha
const u = { usuario: 'assistente1', nome: 'Assistente Um', perfil: 'advogada' };
C.salvarFichaAto_({ lembrete: aPerto.chave, numero: N1, data: dPerto, hora: '10:00', tipo: 'instrucao', acordo: { pedir: '5.000,00' } }, u);
let t2 = C.mapaPreparoAto_(C.tabela_('Tarefas'))[aPerto.chave];
assert(!t2.concluida_em, '3c. só o acordo anotado: na instrução ainda faltam as testemunhas (a tarefa continua)');
C.salvarFichaAto_({ lembrete: aPerto.chave, numero: N1, data: dPerto, hora: '10:00', tipo: 'instrucao', testemunhas: [{ nome: 'JOSE TESTEMUNHA FICTICIA', cpf: '', telefone: '48988887777' }], preparo: { tem: 'sim' } }, u);
t2 = C.mapaPreparoAto_(C.tabela_('Tarefas'))[aPerto.chave];
assert(t2.concluida_em && t2.etapa === 'protocolado', '3d. testemunhas e acordo anotados: a tarefa fecha na hora');
// quem faz gravado na ficha
C.salvarFichaAto_({ lembrete: aPerto.chave, numero: N1, tipo: 'instrucao', quem_faz: 'Dra. Júlian' }, u);
assert(C.fichasAtos_().porChave[aPerto.chave].quem_faz === 'Dra. Júlian', '4. "Quem faz" fica gravado na ficha da audiência');
const aSes = { chave: 'ato|' + N2 + '|instrucao|' + dPerto + '|13:02', numero: N2, tipo: 'instrucao', data: dPerto, hora: '13:02', titulo: 'Sessão de julgamento | MARIA FICTICIA' };
assert(C.prepararAto_(ctx, aSes, C.tabela_('Tarefas'), C.fichasAtos_(), porNumero, hoje, fer, C.mapaPreparoAto_(C.tabela_('Tarefas')), agora) === 0, '5. sessão de julgamento (recurso) não ganha tarefa de testemunhas e acordo');
console.log('fim 883');
