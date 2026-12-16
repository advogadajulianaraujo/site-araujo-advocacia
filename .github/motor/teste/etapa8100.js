// 8.100: a tentativa de acordo sai do quadro de Processos e vira TAREFA de quem protocolou. Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const agora = new Date().toISOString(), hoje = C.hojeSP_();
const ana = { usuario: 'ana', nome: 'Ana Adv', perfil: 'advogada' }, adm = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };
C.chatRobo_ = () => {};
const marcaDe = id => '[acordotent:' + id + ']';
const tarefasDe = id => C.tabela_('Tarefas').linhas.filter(t => (t.descricao || '').indexOf(marcaDe(id)) >= 0);
let tC = C.tabela_('Clientes'), tP = C.tabela_('Processos'), tT = C.tabela_('Tarefas');

// 1) protocolou: nasce a tarefa para QUEM protocolou, com a mensagem pronta para a outra parte
C.inserirLinha_(tC, { id: 'Cjo810', tipo: 'PF', nome: 'Joana Protocolo Teste', origem: 'painel', criado_em: agora });
C.inserirLinha_(tP, { id: 'Pjo810', cliente_id: 'Cjo810', numero: '0000123-45.2026.5.12.0041', fase: 'ajuizado', status: 'ativo', area: 'Trabalhista',
  parte_contraria: 'EMPRESA EXEMPLO LTDA', orgao: '1ª Vara do Trabalho de Exemplo', responsavel: 'maria', criado_em: agora });
C.inserirLinha_(tT, { id: 'Tjo810', titulo: 'Petição inicial — Joana', descricao: '[inicial:Pjo810]', etapa: 'fazendo', responsavel: 'maria', criado_em: agora });
C.concluirPeticaoInicial_(C.tabela_('Processos').linhas.find(p => p.id === 'Pjo810'), ana);
let pj = C.tabela_('Processos').linhas.find(p => p.id === 'Pjo810');
let ts = tarefasDe('Pjo810');
assert(pj.acordo_tent === 'pendente', 'o processo fica com a tentativa pendente');
assert(ts.length === 1 && ts[0].responsavel === 'ana', 'a tarefa é de quem protocolou (' + (ts[0] && ts[0].responsavel) + ')');
assert(ts[0].vence_em === hoje && ts[0].categoria === 'extrajudicial', 'aparece hoje, tipo Extrajudicial');
assert(/Mensagem pronta:\n[^\n]*Joana Protocolo Teste[^\n]*EMPRESA EXEMPLO LTDA/.test(ts[0].descricao), 'a mensagem pronta já tem o cliente e a empresa');
assert(/× EMPRESA EXEMPLO LTDA \(0000123-45/.test(ts[0].titulo), 'o título diz contra quem');
// a lista de tarefas leva o processo da tentativa (o botão do Início e de Tarefas usa isso)
const lista = C.listarTarefas_({ quem: 'ana' }, ana);
const it = (lista.itens || lista).find(x => x.id === ts[0].id);
assert(it && it.acordo_proc === 'Pjo810', 'tarefas.listar devolve acordo_proc');
// protocolar de novo não repete
C.marcarTentativaAcordo_(pj, 'ana', ana);
assert(tarefasDe('Pjo810').length === 1, 'não cria a tarefa duas vezes');
// editar a tarefa não apaga a marca
C.salvarTarefa_({ tarefa: { id: ts[0].id, titulo: ts[0].titulo, descricao: 'texto mudado à mão', responsavel: 'ana' } }, ana);
assert(tarefasDe('Pjo810').length === 1, 'editar a tarefa mantém a marca [acordotent:]');

// 2) previdenciário, criminal e família não têm tentativa
C.inserirLinha_(C.tabela_('Processos'), { id: 'Ppr810', cliente_id: 'Cjo810', numero: '5000001-11.2026.4.04.7207', fase: 'ajuizado', status: 'ativo', area: 'Previdenciário', criado_em: agora });
C.marcarTentativaAcordo_(C.tabela_('Processos').linhas.find(p => p.id === 'Ppr810'), 'ana', ana);
assert(!tarefasDe('Ppr810').length, 'previdenciário: sem tentativa de acordo');

// 3) "Mandei a mensagem": tarefa concluída (sem ir para o OK), processo anotado
let r = C.acordoTentativa_({ id: 'Pjo810', situacao: 'feito', obs: 'falei com o advogado da empresa' }, ana);
ts = tarefasDe('Pjo810');
assert(r.acordo_tent === 'feito' && ts[0].concluida_em && ts[0].etapa === 'concluido' && ts[0].ok_por === 'robô', 'tarefa concluída com o OK');
assert(/mensagem mandada/.test(ts[0].historico) && /advogado da empresa/.test(ts[0].historico), 'o que aconteceu fica no histórico da tarefa');

// 4) varredura: os pendentes de antes da 8.100 ganham a tarefa (com quem fez a inicial), sem repetir
tP = C.tabela_('Processos'); tT = C.tabela_('Tarefas');
C.inserirLinha_(tP, { id: 'Pan810', cliente_id: 'Cjo810', numero: '0000777-88.2026.5.12.0041', fase: 'ajuizado', status: 'ativo', area: 'Trabalhista',
  parte_contraria: 'OUTRA EMPRESA SA', acordo_tent: 'pendente', acordo_tent_por: 'robô', responsavel: 'admin', criado_em: agora });
C.inserirLinha_(tT, { id: 'Tan810', titulo: 'Petição inicial — antiga', descricao: '[inicial:Pan810]', etapa: 'protocolado', responsavel: 'maria', concluida_em: agora, concluida_por: 'maria', criado_em: agora });
let n = C.tentativasAcordo8100_();
ts = tarefasDe('Pan810');
assert(n >= 1 && ts.length === 1 && ts[0].responsavel === 'maria', 'pendente antigo ganha a tarefa de quem fez a inicial (' + (ts[0] && ts[0].responsavel) + ')');
C.tentativasAcordo8100_();
assert(tarefasDe('Pan810').length === 1, 'a varredura não repete a tarefa');
// concluída pelo ✓ comum → o processo passa a "feito"
C.atualizarLinha_(C.tabela_('Tarefas'), ts[0], { etapa: 'protocolado', concluida_em: agora, concluida_por: 'maria' });
C.tentativasAcordo8100_();
assert(C.tabela_('Processos').linhas.find(p => p.id === 'Pan810').acordo_tent === 'feito', 'tarefa feita pelo ✓ = tentativa feita');
// processo encerrado com a tarefa aberta → a tarefa é cancelada
tP = C.tabela_('Processos');
C.inserirLinha_(tP, { id: 'Pen810', cliente_id: 'Cjo810', numero: '0000555-66.2026.5.12.0041', fase: 'ajuizado', status: 'ativo', area: 'Trabalhista', acordo_tent: 'pendente', responsavel: 'ana', criado_em: agora });
C.tentativasAcordo8100_();
assert(tarefasDe('Pen810').length === 1, 'pendente sem tarefa ganha a tarefa');
C.atualizarLinha_(C.tabela_('Processos'), C.tabela_('Processos').linhas.find(p => p.id === 'Pen810'), { status: 'arquivado', fase: 'extinto' });
C.tentativasAcordo8100_();
const te = tarefasDe('Pen810')[0];
assert(te.situacao === 'cancelada' && C.tabela_('Processos').linhas.find(p => p.id === 'Pen810').acordo_tent === 'nao', 'processo encerrado: a tarefa sai');
// "Não vai tentar" cancela a tarefa
tP = C.tabela_('Processos');
C.inserirLinha_(tP, { id: 'Pnt810', cliente_id: 'Cjo810', numero: '0000444-55.2026.5.12.0041', fase: 'ajuizado', status: 'ativo', area: 'Cível', acordo_tent: 'pendente', responsavel: 'ana', criado_em: agora });
C.tentativasAcordo8100_();
C.acordoTentativa_({ id: 'Pnt810', situacao: 'tirar' }, ana);
assert(tarefasDe('Pnt810')[0].situacao === 'cancelada', '"Não vai tentar" cancela a tarefa');

// 5) fechou acordo depois do protocolo: honorário em Cobranças, etapa Acordo, tarefa da homologação
tC = C.tabela_('Clientes'); tP = C.tabela_('Processos');
C.inserirLinha_(tP, { id: 'Pac810', cliente_id: 'Cjo810', numero: '0000999-00.2026.5.12.0041', fase: 'ajuizado', status: 'ativo', area: 'Trabalhista',
  parte_contraria: 'EMPRESA ACORDO LTDA', acordo_tent: 'pendente', responsavel: 'ana', criado_em: agora });
C.tentativasAcordo8100_();
r = C.acordoExtrajudicial_({ id: 'Pac810', valor: '1.500,00', total: '5.000,00', como: 'parcelado', parcelas: 2, data: C.somarDias_(hoje, 10), pagador: '' }, ana);
const pa = C.tabela_('Processos').linhas.find(p => p.id === 'Pac810');
assert(r.ok && r.honorario_id, 'lança o honorário do acordo');
assert(pa.status === 'ativo' && pa.fase === 'acordo' && pa.acordo_tent === 'feito', 'o processo continua, na etapa Acordo (' + pa.fase + ')');
assert(tarefasDe('Pac810')[0].concluida_em && /FECHOU ACORDO/.test(tarefasDe('Pac810')[0].historico), 'a tentativa fecha com o acordo anotado');
const hom = C.tabela_('Tarefas').linhas.find(t => (t.descricao || '').indexOf('[homologar:Pac810]') >= 0);
assert(hom && hom.responsavel === 'ana' && hom.categoria === 'peticao' && /homologação/.test(hom.titulo), 'nasce a tarefa de pedir a homologação');
const hg = C.tabela_('Honorarios').linhas.find(h => h.id === r.honorario_id);
assert(/\[acordo:5000\|2\|30\]/.test(hg.observacoes) && /\[pagador:EMPRESA ACORDO LTDA\]/.test(hg.observacoes), 'marcas do acordo para o robô do PIX');
assert(C.tabela_('Parcelas').linhas.filter(p => p.honorario_id === r.honorario_id).length === 2, 'parcelado em 2x');
assert(/Processo 0000999-00/.test(C.tabela_('Clientes').linhas.find(c => c.id === 'Cjo810').observacoes || ''), 'anotado na ficha do cliente com o número');
T.fim && T.fim('8100');
