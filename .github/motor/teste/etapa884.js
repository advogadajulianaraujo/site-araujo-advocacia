// 8.84: conferência com o eproc — prazo que saiu da lista do eproc antes do fim vai para "Feito" (OK da administração),
// a data do eproc vale sobre as outras regras e leitura pela metade não tira nada. Dados INVENTADOS (o repositório é público).
const T = require('./teste.js'); const { C, assert, add, dia } = T;
const N = k => '50088' + k + '4-11.2026.8.24.0075';
const antes = new Date(Date.now() - 3 * 86400000).toISOString();
add('Processos', ['a', 'b', 'c', 'd', 'e'].map((k, i) => ({ id: 'P884' + k, numero: N(i + 1), tribunal: 'TJSC', sistema: 'eproc', status: 'ativo', area: 'Cível', responsavel: 'ana', criado_em: antes })));
add('Intimacoes', [
  { id: 'I884a', chave: 'k884a', fonte: 'eproc TJSC (painel do advogado)', recebido_em: dia(-6) + 'T12:00:00.000Z', numero: N(1), movimento: 'Expedida/certificada a intimação eletrônica', processo_id: 'P884a', prazo_id: 'Z884a' },
  { id: 'I884j', chave: 'k884j', fonte: 'eproc TJSC', recebido_em: dia(-1) + 'T10:00:00.000Z', numero: N(1), movimento: 'Juntada de Petição', evento: '45', processo_id: 'P884a', terminada_por: 'robô (só movimentação)' }]);
add('Prazos', [
  { id: 'Z884a', processo_id: 'P884a', numero: N(1), intimacao_id: 'I884a', descricao: 'Prazo do eproc: intimação — 5 dias', dias: '5', contagem: 'uteis', ciencia: dia(-3), fatal: dia(4), situacao: 'conferido', origem: 'vinculado ao eproc (painel do advogado)',
    observacoes: 'eproc TJSC (1º grau): intimação, 5 dias [eprocp:' + N(1) + '|' + dia(-6) + ' 14:00]', criado_em: antes, responsavel: 'ana' },
  { id: 'Z884b', processo_id: 'P884b', numero: N(2), descricao: 'Prazo do eproc: decisão — 15 dias', dias: '15', contagem: 'uteis', ciencia: dia(-2), fatal: dia(12), situacao: 'conferido', origem: 'vinculado ao eproc (painel do advogado)',
    observacoes: 'eproc [eprocp:' + N(2) + '|' + dia(-5) + ' 10:00]', criado_em: antes, responsavel: 'ana' },
  { id: 'Z884c', processo_id: 'P884c', numero: N(3), descricao: 'Prazo do eproc: vencido', dias: '5', contagem: 'uteis', ciencia: dia(-10), fatal: dia(-2), situacao: 'conferido', origem: 'vinculado ao eproc (painel do advogado)',
    observacoes: 'eproc [eprocp:' + N(3) + '|' + dia(-12) + ' 10:00]', criado_em: antes, responsavel: 'ana' },
  { id: 'Z884d', processo_id: 'P884d', numero: N(4), descricao: 'Prazo do eproc: novo', dias: '5', contagem: 'uteis', ciencia: dia(0), fatal: dia(7), situacao: 'conferido', origem: 'vinculado ao eproc (painel do advogado)',
    observacoes: 'eproc [eprocp:' + N(4) + '|' + dia(0) + ' 10:00]', criado_em: new Date().toISOString(), responsavel: 'ana' },
  { id: 'Z884e', processo_id: 'P884e', numero: N(5), descricao: 'Manifestação', dias: '5', contagem: 'uteis', ciencia: dia(-1), fatal: dia(6), situacao: 'calculado', origem: 'robô',
    observacoes: 'DJEN', criado_em: antes, responsavel: 'ana' }]);
add('Tarefas', [{ id: 'T884a', titulo: 'Protocolar a manifestação', responsavel: 'ana', etapa: 'afazer', situacao: 'ativa', vence_em: dia(3), descricao: 'Checklist automático [prep:I884a]', criado_em: antes }]);

const conta = { chave: 'ssotjsc', sigla: 'TJSC', ok: true, avisos: [],
  contagens: { '1º grau': { prazos_em_aberto: 1, aguardando_abertura: 0 } },
  prazos: [{ numero: N(2), grau: '1º grau', evento: 'Expedida/certificada a intimação eletrônica - Despacho/Decisão', dias: 15, corridos: false, envio: dia(-5) + ' 10:00', inicio: dia(-2), fim: dia(10), cliente: '' }],
  pendentes: [], pauta: [], audiencias: [] };
const ctx = C.contextoRobo_(), nov = [];
const Z = id => ctx.prazos.linhas.find(z => z.id === id);

// leitura pela metade (contagem diz 3, lista tem 1): nada é tirado
const meia = Object.assign({}, conta, { contagens: { '1º grau': { prazos_em_aberto: 3, aguardando_abertura: 0 } } });
const r0 = C.conferirComPortal884_(ctx, meia, []);
assert(!r0.completa && r0.feitos === 0 && Z('Z884a').situacao === 'conferido', 'leitura pela metade do eproc: nenhum prazo é tirado');

C.aplicarPainelEproc_(ctx, conta, { intimacoes: 0, prazos: 0, ajustados: 0, audiencias: 0 }, nov);
const r = C.conferirComPortal884_(ctx, conta, nov);
const za = Z('Z884a');
assert(r.completa && za.situacao === 'cumprido' && /o eproc fechou o prazo; petição juntada em/.test(za.cumprido_por) && !za.ok_por,
  'prazo que saiu do eproc antes do fim vai para Feito (com a petição juntada) e espera o OK: ' + za.cumprido_por);
assert(ctx.intim.linhas.find(i => i.id === 'I884a').terminada_por && C.tabela_('Tarefas').linhas.find(t => t.id === 'T884a').etapa === 'protocolado',
  'a intimação e os passos do checklist desse prazo fecham junto');
assert(Z('Z884b').fatal === dia(10) && Z('Z884b').situacao === 'conferido', 'prazo que continua no eproc fica com a data final do eproc');
assert(Z('Z884c').situacao === 'conferido', 'prazo VENCIDO que saiu do eproc fica com a regra dos vencidos (não é mexido aqui)');
assert(Z('Z884d').situacao === 'conferido', 'prazo criado há poucas horas não é tirado (espera a próxima leitura)');
assert(!/fechou o prazo/.test(Z('Z884e').cumprido_por || ''), 'prazo que não veio do eproc (DJEN) não é tirado por esta conferência (fica com a regra 8.65 "fora do portal")');
assert(nov.some(x => /já feito\(s\) no eproc/.test(x)), 'o chat da equipe recebe "N prazo(s) já feito(s) no eproc → foram para o OK"');

// outra regra do painel mexe na data → volta para a do eproc
C.atualizarLinha_(ctx.prazos, Z('Z884b'), { fatal: dia(14), atualizado_por: 'regra qualquer' });
const n = C.portalManda884_();
assert(n === 1 && C.tabela_('Prazos').linhas.find(z => z.id === 'Z884b').fatal === dia(10), 'a data do eproc vale: outra regra mudou para outra data e voltou (' + n + ')');

// o eproc volta a mostrar o prazo (ex.: a petição não respondia ao evento) → a próxima leitura reabre sozinha
const ctx2 = C.contextoRobo_();
const volta = Object.assign({}, conta, { contagens: { '1º grau': { prazos_em_aberto: 2, aguardando_abertura: 0 } },
  prazos: conta.prazos.concat([{ numero: N(1), grau: '1º grau', evento: 'Expedida/certificada a intimação eletrônica', dias: 5, corridos: false, envio: dia(-6) + ' 14:00', inicio: dia(-3), fim: dia(4), cliente: '' }]) });
C.aplicarPainelEproc_(ctx2, volta, { intimacoes: 0, prazos: 0, ajustados: 0, audiencias: 0 }, []);
const za2 = ctx2.prazos.linhas.find(z => z.id === 'Z884a');
assert(za2.situacao === 'conferido' && /reaberto pelo eproc/.test(za2.observacoes), 'se o eproc volta a mostrar o prazo, a próxima leitura reabre sozinha');

// prazo que vence depois do último prazo da lista do eproc: a lista pode ser só de uma janela → não tira
const ctx3 = C.contextoRobo_();
const zl = { id: 'Z884L', processo_id: 'P884e', numero: N(5), descricao: 'Prazo do eproc: longo', dias: '30', contagem: 'uteis', ciencia: dia(-2), fatal: dia(60), situacao: 'conferido', origem: 'vinculado ao eproc (painel do advogado)',
  observacoes: 'eproc [eprocp:' + N(5) + '|' + dia(-4) + ' 10:00]', criado_em: new Date(Date.now() - 3 * 86400000).toISOString(), responsavel: 'ana' };
C.inserirLinha_(ctx3.prazos, zl);
C.conferirComPortal884_(ctx3, conta, []);
assert(ctx3.prazos.linhas.find(z => z.id === 'Z884L').situacao === 'conferido', 'prazo que vence depois do período que a lista do eproc mostra não é tirado');

// horário da madrugada
assert(C.HORARIOS_PORTAIS_.indexOf('01:30') >= 0, 'o eproc também é lido às 01h30 (conferência geral da madrugada)');
