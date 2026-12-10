// 8.71: TRT12 pelo computador do escritório — a extensão manda a lista (formato do painel do advogado) e o painel aplica.
// Dados INVENTADOS (o repositório é público).
const T = require('./teste.js'); const { C, assert, add, dia } = T;
const M = k => '0000' + k + '71-11.2026.5.12.0041';
add('Clientes', [{ id: 'C871', nome: 'Rosa Inventada Teste', criado_em: new Date().toISOString() }]);
add('Processos', [{ id: 'P871a', numero: M(1), tribunal: 'TRT12', sistema: 'PJe', status: 'ativo', area: 'Trabalhista', cliente_id: 'C871', responsavel: 'ana', criado_em: new Date().toISOString() }]);
add('Prazos', [{ id: 'Z871a', processo_id: 'P871a', numero: M(1), descricao: 'Despacho/decisão sem prazo fixado no texto: 5 dias', dias: '5', contagem: 'uteis', ciencia: dia(-4), fatal: dia(1), situacao: 'calculado', origem: 'robô', observacoes: 'DJEN', criado_em: new Date(Date.now() - 864e5).toISOString() }]);
// chamadas à função do Supabase (estado_ext / pje_sessao) ficam registradas
const chamadas = [], fetch0 = C.UrlFetchApp.fetch;
C.UrlFetchApp.fetch = (url, op) => {
  if (/functions\/v1\/tribunais/.test(url)) { const b = JSON.parse(op.payload); chamadas.push(b);
    const r = b.acao === 'pje_sessao' ? { ok: true, sessoes: [{ chave: 'pjetrt121g', sigla: 'TRT12', grau: '1g', origem: 'https://pje.trt12.jus.br', id: '9', cookie: 'a=b', xsrf: 'x' }] } : { ok: true };
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify(r) }; }
  return fetch0(url, op);
};
const u = { usuario: 'ext1', nome: 'Chrome do escritório', perfil: 'administrador' };
const conta = { chave: 'pjetrt121g', sigla: 'TRT12', ok: true, grau: '1º grau', mensagem: '1 processo(s)', contagens: { '1º grau': { 'Acervo Geral': 1 } }, avisos: [], processos: 1, acervo: [M(1)],
  prazos: [{ numero: M(1), grau: '1º grau', classe: 'ATOrd', vara: '2ª Vara do Trabalho Inventada', partes: 'ROSA INVENTADA TESTE × EMPRESA FICTÍCIA LTDA', evento: 'Intimação (Sistema)', dias: 8, corridos: false,
    envio: dia(-6) + 'T10:00', inicio: dia(-4), fim: dia(6), destinatario: 'ROSA INVENTADA TESTE', polo: 'ativo', expediente: 901 },
    { numero: M(1), grau: '1º grau', evento: 'Intimação (Sistema)', dias: 8, envio: dia(-6) + 'T10:00', inicio: dia(-4), fim: dia(6), destinatario: 'EMPRESA FICTÍCIA LTDA', polo: 'passivo', expediente: 902 }],
  audiencias: [{ numero: M(1), grau: '1º grau', vara: '2ª Vara do Trabalho Inventada', partes: 'ROSA INVENTADA TESTE × EMPRESA FICTÍCIA LTDA', evento: 'Instrução', situacao: 'Designada', data: dia(20), hora: '14:30', sala: 'Sala 1', obs: '' }] };
const r = C.extPjePainel_({ contas: [conta, { chave: 'x', sigla: 'TJSC' }] }, u);
const z = C.tabela_('Prazos').linhas.find(x => x.id === 'Z871a');
assert(z.fatal === dia(6) && /vinculado ao PJe/.test(z.origem) && z.situacao === 'conferido' && /\[pjep:/.test(z.observacoes), 'TRT12 pela extensão: o prazo do DJEN (5 dias) ganha a data final do PJe');
assert(!C.tabela_('Prazos').linhas.some(x => /\|902\]/.test(x.observacoes || '')), 'expediente da empresa (outra parte) não vira prazo');
assert(C.tabela_('Eventos').linhas.some(e => e.numero === M(1) && e.data === dia(20)), 'audiência do TRT12 vai para a agenda');
const ex = JSON.parse(C.config_('PJE_EXT') || '{}');
assert(ex.contas && ex.contas.length === 1 && ex.contas[0].ok && ex.contas[0].sigla === 'TRT12', 'PJE_EXT guardado (a conta de outro tribunal mandada junto é ignorada)');
C.PORTAIS_LIDOS_ = null;
assert(C.portaisLidos_().TRT12 === 'PJe TRT12', 'o TRT12 passa a contar como portal lido (o portal manda)');
assert(chamadas.some(b => b.acao === 'estado_ext' && b.chave === 'pjetrt121g' && b.ok && /computador do escritório/.test(b.mensagem)), 'a situação do portal é avisada à nuvem (estado_ext)');
// sessão: um computador pede, outro pula; com leitura recente, pula sem forçar
C.setConfig_('TRT12_ROBO', 'sim', 'teste'); const s1 = C.extPjeSessao_({ forcar: true }, u);
assert(s1.sessoes && s1.sessoes.length === 1 && chamadas.some(b => b.acao === 'pje_sessao' && b.chaves.indexOf('pjetrt122g') >= 0), 'sessão entregue (1º e 2º grau pedidos de uma vez)');
const s2 = C.extPjeSessao_({}, u);
assert(s2.pular, 'segundo computador dentro de 10 min: pula');
C.PropertiesService.getScriptProperties().setProperty('PJE_EXT_SESSAO_EM', '0');
assert(C.extPjeSessao_({}, u).pular, 'lido há pouco (< 2h30) e sem forçar: pula');
// resumo dos portais mostra o TRT12 pelo escritório e não o lista como faltando
const txt = C.resumoPortaisChat_(C.contextoRobo_(), { rodou: true, nome: 'eproc', st: { contas: [] } }, { rodou: true, nome: 'PJe', st: { contas: [{ chave: 'pjetrt121g', sigla: 'TRT12', ok: false, etapa: 'bloqueio', mensagem: 'bloqueia a lista' }] } });
assert(/✓ PJe TRT12 \(computador do escritório/.test(txt) && !/⚠ PJe TRT12 \(/.test(txt) && !/Sem leitura direta[^.]*TRT12/.test(txt), 'resumo do chat: ✓ TRT12 pelo computador do escritório');
assert(r.contas[0].aplicado.fora_do_portal === 0, 'processos fora do acervo lido (de outras advogadas) não têm o prazo cancelado');
console.log('fim 871', JSON.stringify(r.contas.map(c => c.aplicado)));
