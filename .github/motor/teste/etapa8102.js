// 8.102: a etapa do processo muda sozinha de verdade — conciliação marcada não volta para "Em andamento", o DataJud (que chega com
// atraso) usa a história toda, o texto da intimação (sentença, acórdão, perícia, cumprimento) muda a etapa, "Definitivo" = arquivado,
// e o Acompanhe não mostra rótulos internos. Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const adm = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };
const hoje = C.hojeSP_(), dia = n => C.somarDias_(hoje, n), agora = new Date().toISOString();
const tP = () => C.tabela_('Processos');
const proc = id => tP().linhas.find(p => p.id === id);
const novo = (id, o) => C.inserirLinha_(tP(), Object.assign({ id, cliente_id: 'C8102', numero: '', tribunal: 'TRT12', area: 'Trabalhista', status: 'ativo', fase: 'andamento', criado_em: agora }, o));
C.inserirLinha_(C.tabela_('Clientes'), { id: 'C8102', tipo: 'PF', nome: 'Rita Etapa Teste', cpf_cnpj: '529.982.247-25', origem: 'painel', criado_em: agora });

// 1) "Definitivo" do DataJud = arquivamento definitivo
assert(C.faseDoMovimento_('Definitivo') === 'extinto' && C.statusPeloMovimento_('Definitivo') === 'arquivado', '"Definitivo" (DataJud) = encerrado e arquivado');

// 2) audiência de conciliação marcada segura a etapa
novo('P8102a', { numero: '0009001-11.2026.5.12.0006', fase: 'conciliacao', proximo_ato: 'Audiência de conciliação 14:00', proximo_ato_data: dia(40), ultimo_movimento_em: dia(-3) + 'T12:00:00.000Z' });
C.atualizarMovimento_(tP(), proc('P8102a'), 'Documento sigiloso (ver no PJe) — 1ª VARA DO TRABALHO', dia(-1) + 'T12:00:00.000Z');
assert(proc('P8102a').fase === 'conciliacao', 'movimentação comum não tira o processo da conciliação marcada (antes ia para "Em andamento")');
assert(proc('P8102a').ultimo_movimento === 'Documento sigiloso (ver no PJe) — 1ª VARA DO TRABALHO', 'a movimentação é registrada');
novo('P8102b', { numero: '0009002-11.2026.5.12.0006', fase: 'conciliacao', proximo_ato: 'Audiência de conciliação', proximo_ato_data: dia(-5) });
C.atualizarMovimento_(tP(), proc('P8102b'), 'Juntada de petição', dia(-1) + 'T12:00:00.000Z');
assert(proc('P8102b').fase === 'andamento', 'conciliação que já passou: a etapa segue para "Em andamento"');

// 3) a etapa pelo texto da intimação
const F = C.faseDoTexto_;
assert(F('PODER JUDICIÁRIO ATSum 0009003-11.2026.5.12.0041 RECLAMANTE: X RECLAMADO: Y INTIMAÇÃO Fica V. Sa. intimado para tomar ciência da Sentença ID d0e1f proferida nos autos, cujo dispositivo consta a seguir: julgo procedentes os pedidos.') === 'sentenca', 'DJEN "tomar ciência da Sentença" → Sentença');
assert(F('texto qualquer', JSON.stringify({ documento: 'Acórdão', classe: 'RECURSO ORDINÁRIO' })) === 'recurso', 'documento "Acórdão" no DJEN → Recurso');
assert(F('Fica intimado para tomar ciência da sentença. Homologo o acordo celebrado entre as partes para que produza seus efeitos.') === 'homologacao', 'sentença que homologa o acordo → Homologação');
assert(F('Intimação eletrônica do eproc TJSC (1º grau). Ato: intimação eletrônica. Processo 5009004-11.2025.8.24.0075 — CUMPRIMENTO DE SENTENÇA — assunto: Alimentos. Partes: Exequente A × Executado B.') === 'execucao', 'eproc "Processo N — Cumprimento de Sentença" → Execução / cumprimento');
assert(F('x', JSON.stringify({ classe: 'EMBARGOS À EXECUÇÃO' })) === '', 'embargos à execução não vira execução');
assert(F('ATO ORDINATÓRIO Intimação realizada no sistema eproc. O ato refere-se aos seguintes eventos: Evento 9 - 01/12/2026 - Perícia designada Evento 8 - Ato ordinatório praticado') === 'pericia', 'eproc "Perícia designada" → Perícia');
assert(F('INTIMAÇÃO Fica V. Sa. intimado para tomar ciência do Despacho ID a2b proferido nos autos. Vistos. Designo perícia técnica a cargo do engenheiro Fulano, para averiguação do trabalho insalubre.') === 'pericia', 'despacho que designa perícia → Perícia');
assert(F('Fica V. Sa. intimado para tomar ciência do Despacho ID a2b. Aguarde-se a audiência.') === '', 'despacho comum: nada muda');
assert(F('Perícia a ser designada oportunamente.') === '', 'perícia "a ser designada" não muda a etapa');
assert(F('Fica intimada a parte apelada para, no prazo de 15 (quinze) dias, apresentar Contrarrazões ao recurso de apelação.') === 'recurso', 'intimação para contrarrazões → Recurso');
novo('P8102c', { numero: '0009003-11.2026.5.12.0041', fase: 'andamento' });
C.faseDaIntimacao_(tP(), proc('P8102c'), 'Fica V. Sa. intimado para tomar ciência da Sentença ID d0e1f proferida nos autos.', '');
assert(proc('P8102c').fase === 'sentenca', 'a intimação com a sentença leva o processo para "Sentença"');
C.faseDaIntimacao_(tP(), proc('P8102c'), 'Fica intimado para tomar ciência do despacho. Designo perícia técnica.', '');
assert(proc('P8102c').fase === 'sentenca', 'só para a frente: perícia depois da sentença não volta a etapa');
novo('P8102d', { numero: '0009005-11.2026.5.12.0041', fase: 'andamento', fase_auto: 'nao' });
C.faseDaIntimacao_(tP(), proc('P8102d'), 'Fica V. Sa. intimado para tomar ciência da Sentença ID x.', '');
assert(proc('P8102d').fase === 'andamento', 'etapa escolhida à mão fica fixa');
novo('P8102e', { numero: '0009006-11.2026.5.12.0041', fase: 'execucao' });
C.faseDaIntimacao_(tP(), proc('P8102e'), 'Fica intimado para tomar ciência da sentença. Homologo o acordo.', '');
assert(proc('P8102e').fase === 'execucao', 'na execução, "homologação" não faz a etapa voltar');

// 4) DataJud: a história toda (chega com atraso, mais velho que o último e-mail)
novo('P8102f', { numero: '0009007-11.2025.5.12.0043', fase: 'andamento', ultimo_movimento: 'Disponibilizado — VARA', ultimo_movimento_em: dia(-55) + 'T12:00:00.000Z' });
C.guardarAndamentos_(tP(), proc('P8102f'), { movs: [{ d: dia(-56) + 'T10:00:00.000Z', n: 'Definitivo' }, { d: dia(-56) + 'T09:00:00.000Z', n: 'Publicação' },
  { d: dia(-60) + 'T09:00:00.000Z', n: 'Extinção da execução ou do cumprimento da sentença' }, { d: dia(-70) + 'T09:00:00.000Z', n: 'Liquidação iniciada' }], classe: 'Ação Trabalhista - Rito Ordinário' });
assert(proc('P8102f').fase === 'extinto' && proc('P8102f').status === 'arquivado', 'DataJud mais velho que o último e-mail: execução extinta + "Definitivo" → Encerrado e arquivado');
novo('P8102g', { numero: '0009008-11.2025.5.12.0043', fase: 'andamento', ultimo_movimento: 'Petição', ultimo_movimento_em: dia(-2) + 'T12:00:00.000Z' });
C.guardarAndamentos_(tP(), proc('P8102g'), { movs: [{ d: dia(-80) + 'T10:00:00.000Z', n: 'Definitivo' }, { d: dia(-82) + 'T10:00:00.000Z', n: 'Baixa Definitiva' }], classe: '' });
assert(proc('P8102g').status === 'ativo' && proc('P8102g').fase !== 'extinto', 'arquivado no DataJud mas com aviso novo depois: NÃO arquiva');
novo('P8102h', { numero: '5009009-11.2026.4.04.7207', fase: 'recurso', ultimo_movimento_em: dia(-1) + 'T12:00:00.000Z' });
C.guardarAndamentos_(tP(), proc('P8102h'), { movs: [{ d: dia(-20) + 'T10:00:00.000Z', n: 'Petição' }], classe: 'Cumprimento de Sentença contra a Fazenda Pública' });
assert(proc('P8102h').fase === 'execucao', 'classe "Cumprimento de Sentença" no DataJud → Execução / cumprimento');
novo('P8102i', { numero: '0009010-11.2026.5.12.0041', fase: 'andamento', ultimo_movimento_em: dia(-1) + 'T12:00:00.000Z' });
C.guardarAndamentos_(tP(), proc('P8102i'), { movs: [{ d: dia(-15) + 'T10:00:00.000Z', n: 'Improcedência' }, { d: dia(-16) + 'T10:00:00.000Z', n: 'Conclusão (para julgamento)' }], classe: 'Ação Trabalhista - Rito Sumaríssimo' });
assert(proc('P8102i').fase === 'sentenca', 'sentença no DataJud (mais velha que o último e-mail) → Sentença');

// 5) Acompanhe: nada de rótulo interno; o aviso mais novo entra em cima
assert(C.movimentoParaCliente_('Documento sigiloso (ver no PJe) — 2ª VARA DO TRABALHO DE TUBARÃO') === 'Novo documento juntado ao processo', 'Acompanhe: "Documento sigiloso (ver no PJe)" vira "Novo documento juntado ao processo"');
assert(C.movimentoParaCliente_('Lista de distribuição — CEJUSC-JT/CRI') === 'Processo distribuído', 'Acompanhe: lista de distribuição');
assert(C.movimentoParaCliente_('Juntada de Petição — 1ª Vara') === 'Juntada de Petição', 'Acompanhe: tira o nome da vara do fim');
assert(C.movimentoParaCliente_('Eproc: Processo 5000-00 movimentado') === 'Movimentação no processo', 'Acompanhe: assunto de e-mail do eproc');
novo('P8102j', { numero: '0009011-11.2026.5.12.0041', fase: 'andamento', ultimo_movimento: 'Documento sigiloso (ver no PJe) — 1ª VARA', ultimo_movimento_em: dia(-1) + 'T12:00:00.000Z',
  andamentos: JSON.stringify([{ d: dia(-20) + 'T10:00:00.000Z', n: 'Distribuição (sorteio)' }]) });
const g = C.acessoCliente_({ id: 'C8102', acao: 'gerar' }, adm);
const res = C.consultaCliente_({ cpf: '52998224725', codigo: g.codigo });
const pj = res.processos.find(p => p.numero === '0009011-11.2026.5.12.0041');
assert(pj && pj.andamentos[0].n === 'Novo documento juntado ao processo' && pj.andamentos[0].d === dia(-1), 'Acompanhe: o aviso mais novo aparece em cima, com nome que o cliente entende');
assert(!/sigiloso|ver no PJe/i.test(JSON.stringify(res.processos)), 'Acompanhe: nenhum "Documento sigiloso (ver no PJe)" para o cliente');
assert(res.processos.find(p => p.numero === '0009001-11.2026.5.12.0006').fase === 'conciliacao', 'Acompanhe mostra a conciliação marcada');

// 6) conferência de uma vez (todos os processos)
const sim = C.fases8102_(true);
assert(sim && typeof sim.mudou === 'number', 'conferência: simulação devolve a lista sem gravar');
const antes = proc('P8102a').fase;
novo('P8102k', { numero: '0009012-11.2026.5.12.0006', fase: 'andamento', proximo_ato: 'Audiência de mediação 14:01', proximo_ato_data: dia(30) });
const n = C.fases8102_(false);
assert(n >= 1 && proc('P8102k').fase === 'conciliacao', 'conferência: "Em andamento" com mediação marcada volta para "Audiência de conciliação"');
assert(JSON.parse(C.config_('FIX_FASES_8102')).mudou === n, 'conferência: resultado guardado em Config FIX_FASES_8102');
assert(C.fases8102_(false) === 0 && proc('P8102a').fase === antes, 'conferência: roda uma vez só');
