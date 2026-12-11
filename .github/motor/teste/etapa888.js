// 8.88: petição inicial protocolada sai de "Petição inicial" sozinha, também quando a ação tem VÁRIOS autores e o robô tinha ligado o
// processo com número ao primeiro da lista. Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const agora = new Date().toISOString(), hoje = C.hojeSP_();
const tC = C.tabela_('Clientes'), tP = C.tabela_('Processos'), tI = C.tabela_('Intimacoes'), tT = C.tabela_('Tarefas');
C.inserirLinha_(tC, { id: 'Cmaria888', tipo: 'PF', nome: 'Maria Teste Bordaleira', origem: 'painel', criado_em: '2026-11-20T10:00:00Z' });
C.inserirLinha_(tP, { id: 'Pini888', cliente_id: 'Cmaria888', numero: '', fase: 'contratado', status: 'ativo', area: 'Cível', origem: 'documentos', responsavel: 'Davi', criado_em: '2026-11-20T10:00:00Z' });
C.inserirLinha_(tT, { id: 'Tini888', titulo: 'Petição inicial — Maria', descricao: '[inicial:Pini888]', etapa: 'fazendo', responsavel: 'Davi', criado_em: '2026-11-20T10:00:00Z' });
// o robô criou o processo e um cadastro para o PRIMEIRO autor
C.inserirLinha_(tC, { id: 'Cjoao888', tipo: 'PF', nome: 'JOAO COAUTOR TESTE', origem: 'processo (identificado pelo robô)', criado_em: agora });
const num = '5099999-11.2026.8.24.0075';
C.inserirLinha_(tP, { id: 'Pnum888', cliente_id: 'Cjoao888', numero: num, fase: 'ajuizado', status: 'ativo', area: '', origem: 'robô', criado_em: agora });
const texto = 'Número do Processo: ' + num + '\nNome: JULIAN MARCELINO ARAUJO\nEvento: Distribuído por sorteio\n\nNome da(s) Parte(s):\nJOAO COAUTOR TESTE - *AUTOR*\nMARIA TESTE BORDALEIRA - *AUTOR*\nX\nEMPRESA RE TESTE LTDA - *RÉU*\n\nÓrgão Julgador: Juizado';
C.inserirLinha_(tI, { id: 'Iprot888', numero: num, movimento: 'Processo protocolado (peticionamento eletrônico)', fonte: 'e-mail TJSC', recebido_em: hoje + 'T12:00:00Z', texto: '', processo_id: 'Pnum888' });
// sem texto guardado: o robô busca o e-mail do protocolo no Gmail
let buscas = 0;
C.GmailApp = { search: (q) => { buscas++; return q.indexOf(num) >= 0 ? [{ getMessages: () => [{ getPlainBody: () => texto, getBody: () => texto }] }] : []; } };
C.chatRobo_ = () => {};
// inicial trabalhista de outro cliente com processo do TJ do mesmo cliente: NÃO junta (área não cabe na Justiça Estadual)
C.inserirLinha_(tC, { id: 'Cana888', tipo: 'PF', nome: 'Ana Outra Teste', origem: 'painel', criado_em: '2026-11-20T10:00:00Z' });
C.inserirLinha_(tP, { id: 'Pana888', cliente_id: 'Cana888', numero: '', fase: 'contratado', status: 'ativo', area: 'Trabalhista', origem: 'documentos', criado_em: '2026-11-20T10:00:00Z' });
const num2 = '5088888-22.2026.8.24.0075';
C.inserirLinha_(tP, { id: 'Pana2', cliente_id: '', cliente_nome: 'ANA OUTRA TESTE', numero: num2, fase: 'ajuizado', status: 'ativo', area: '', origem: 'robô', criado_em: agora });
C.inserirLinha_(tI, { id: 'Iana888', numero: num2, movimento: 'Processo protocolado (peticionamento eletrônico)', fonte: 'e-mail TJSC', recebido_em: hoje + 'T12:00:00Z',
  texto: 'Número do Processo: ' + num2 + '\nNome da(s) Parte(s):\nANA OUTRA TESTE - *AUTOR*\nX\nFULANO RE - *RÉU*\nÓrgão Julgador: Vara' });

const n = C.iniciaisProtocoladas862_();
const P2 = C.tabela_('Processos'), T2 = C.tabela_('Tarefas'), I2 = C.tabela_('Intimacoes');
const ini = P2.linhas.find(x => x.id === 'Pini888'), pn = P2.linhas.find(x => x.id === 'Pnum888');
assert(n === 1, 'uma inicial juntada (' + n + ')');
assert(ini.status === 'arquivado' && /Inicial protocolada como 5099999/.test(ini.observacoes), 'a inicial sem número sai do quadro (arquivada com a anotação)');
assert(pn.cliente_id === 'Cmaria888' && /JOAO COAUTOR TESTE continua no processo como coautor/.test(pn.observacoes) && pn.coautores === 'Cjoao888', 'o processo com número passa para a cliente da inicial; o outro autor fica como coautor');
assert(pn.area === 'Cível' && pn.responsavel === 'Davi', 'área e responsável vêm da inicial');
assert(T2.linhas.find(x => x.id === 'Tini888').etapa === 'protocolado', 'a tarefa da inicial fecha como protocolado');
assert(T2.linhas.some(x => /\[protocolo:Pnum888\]/.test(x.descricao || '')), 'nasce o "Avisar o cliente: processo protocolado"');
assert(/MARIA TESTE BORDALEIRA/.test(I2.linhas.find(x => x.id === 'Iprot888').texto), 'o texto das partes fica guardado na intimação (não precisa do Gmail de novo)');
assert(P2.linhas.find(x => x.id === 'Pana888').status !== 'arquivado', 'inicial TRABALHISTA achada pelo nome não é juntada a processo da Justiça Estadual');
const b = buscas; C.iniciaisProtocoladas862_();
assert(buscas === b, 'o mesmo número não é buscado no Gmail de novo na rodada seguinte');
// identificarPartes_: com o e-mail de vários autores, vale quem já é cliente
assert(C.partesProtocolo888_(texto, num, true).length === 2 && C.partesProtocolo888_(texto, num).length === 3, 'lê os dois autores (e o réu só na lista completa)');
// aviso genérico guarda o bloco das partes
const msg = { getSubject: () => 'Peticionamento Eletrônico - Envio de Processo Finalizado', getPlainBody: () => texto, getDate: () => new Date() };
const it = C.lerAvisoGenerico_(msg);
assert(it.length === 1 && /MARIA TESTE BORDALEIRA/.test(it[0].texto), 'o e-mail do peticionamento guarda a lista das partes no texto');
T.fim && T.fim('8.88');
