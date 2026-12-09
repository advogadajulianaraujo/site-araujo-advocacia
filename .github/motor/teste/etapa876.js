// 8.76: a intimação do PORTAL ganha o texto do DJEN do mesmo processo (que sai depois), a IA lê de novo e o prazo mostra o ato — a DATA
// continua a do portal. Dados INVENTADOS (o repositório é público).
const T = require('./teste.js'); const { C, assert, add, dia } = T;
const N = k => '50076' + k + '0-11.2026.8.24.0075';
const agora = new Date().toISOString();
add('Processos', [1, 2, 3].map(k => ({ id: 'P876' + k, numero: N(k), tribunal: 'TJSC', sistema: 'eproc', status: 'ativo', area: 'Cível', responsavel: 'ana', criado_em: agora })));
add('Prazos', [
  { id: 'Z8761', processo_id: 'P8761', numero: N(1), intimacao_id: 'I8761', descricao: 'Prazo do eproc: intimação eletrônica - Despacho/Decisão — 15 dias', dias: '15', contagem: 'uteis', ciencia: dia(-3), fatal: dia(18), situacao: 'conferido', origem: 'vinculado ao eproc (painel do advogado)', observacoes: 'eproc TJSC [eprocp:x]', criado_em: agora },
  { id: 'Z8762', processo_id: 'P8762', numero: N(2), intimacao_id: 'I8762', descricao: 'Intimação do eproc: intimação eletrônica — 5 dias (aguardando abertura; ciência tácita)', dias: '5', contagem: 'uteis', ciencia: dia(8), fatal: dia(15), situacao: 'conferido', origem: 'robô', observacoes: 'eproc', criado_em: agora }]);
const djen1 = 'Processo ' + N(1) + '. DESPACHO. Juntado o laudo pericial, fica a parte autora intimada para, no prazo de 10 (dez) dias, manifestar-se sobre o laudo pericial e os esclarecimentos do perito. Após, conclusos. Tubarão, data da assinatura eletrônica. Juiz de Direito.';
const djen2 = 'Processo ' + N(2) + '. Destinatário: EMPRESA FICTÍCIA LTDA. Fica a parte ré intimada para apresentar contrarrazões ao recurso no prazo de 15 dias, nos termos do art. 1.010 do CPC. Tubarão, data da assinatura eletrônica. Juiz de Direito.';
add('Intimacoes', [
  { id: 'I8761', chave: 'eproc-painel|' + N(1), fonte: 'eproc TJSC (painel do advogado)', recebido_em: dia(-2) + 'T12:00:00.000Z', numero: N(1), movimento: 'intimação eletrônica - Despacho/Decisão — 15 dias', texto: 'Intimação lida no Painel do Advogado do eproc TJSC. Ato: intimação eletrônica - Despacho/Decisão. Prazo: 15 dias úteis.', processo_id: 'P8761', prazo_id: 'Z8761', resumo_ia: 'resumo antigo genérico', ia_dados: '{"ato":"despacho"}', criado_em: agora },
  { id: 'D8761', chave: 'djen|1', fonte: 'DJEN', recebido_em: dia(-1) + 'T12:00:00.000Z', numero: N(1), movimento: 'Publicação', texto: djen1, processo_id: 'P8761', terminada_por: 'robô (o prazo vem do portal: eproc TJSC)', criado_em: agora },
  { id: 'I8762', chave: 'eproc-painel|' + N(2), fonte: 'eproc TJSC (painel do advogado)', recebido_em: dia(-2) + 'T12:00:00.000Z', numero: N(2), movimento: 'intimação eletrônica — 5 dias', texto: 'Intimação lida no Painel do Advogado do eproc TJSC. Prazo: 5 dias úteis.', processo_id: 'P8762', prazo_id: 'Z8762', resumo_ia: 'resumo antigo', criado_em: agora },
  { id: 'D8762', chave: 'djen|2', fonte: 'DJEN', recebido_em: dia(-1) + 'T12:00:00.000Z', numero: N(2), movimento: 'Publicação', texto: djen2, processo_id: 'P8762', terminada_por: 'robô (para a outra parte: EMPRESA FICTÍCIA LTDA)', criado_em: agora }]);

const ctx = C.contextoRobo_();
const n = C.juntarDjenPortal876_(ctx);
const I = id => ctx.intim.linhas.find(i => i.id === id), Z = id => ctx.prazos.linhas.find(z => z.id === id);
const i1 = I('I8761'), z1 = Z('Z8761');
assert(/— Do DJEN \(publicação de/.test(i1.texto) && /manifestar-se sobre o laudo/.test(i1.texto), 'a intimação do portal ganhou o texto do DJEN que saiu um dia depois');
assert(!i1.resumo_ia && !i1.ia_dados, 'a IA vai ler de novo (resumo antigo apagado)');
assert(z1.fatal === dia(18) && z1.dias === '15', 'a data e os dias continuam os do portal');
assert(/· pelo DJEN: "Juntado o laudo pericial, fica a parte autora intimada para, no prazo de 10 \(dez\) dias, manifestar-se sobre o laudo/.test(z1.descricao), 'a descrição do prazo mostra o ato do DJEN com acentos e maiúsculas: ' + z1.descricao);
assert(/o DJEN fala em 10 dias; vale a data do portal \(15 dias/.test(z1.observacoes), 'a diferença de dias fica anotada (vale o portal)');
assert(C.atoDaIntimacao_(i1, z1, {}, ctx.porNumero[N(1)]) === 'laudo', 'o rótulo do ato lê o texto do DJEN juntado (Impugnar o laudo)');
const i2 = I('I8762');
assert(!/— Do DJEN/.test(i2.texto) && i2.resumo_ia === 'resumo antigo', 'publicação para a OUTRA parte não é juntada');
const n2 = C.juntarDjenPortal876_(ctx);
assert(n >= 1 && n2 === 0, 'na rodada seguinte não faz de novo (n=' + n + ', n2=' + n2 + ')');
T.fim && T.fim();
