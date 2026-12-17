// 8.101: Acompanhe — código anterior vale 7 dias, bloqueio visível e liberável, recusas no Log (sem o código), CPF inválido não gera código.
// Dados inventados (CPF e CNPJ de teste públicos, que passam no dígito verificador).
const T = require('./teste.js'); const { C, assert } = T;
const adm = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };
const agora = new Date().toISOString();
const CPF_OK = '52998224725', CPF_RUIM = '12345678900', CPF_OUTRO = '11144477735';
const cache = C.CacheService.getScriptCache();
const tC = C.tabela_('Clientes');
C.inserirLinha_(tC, { id: 'Cac8101', tipo: 'PF', nome: 'Lia Acompanhe Teste', cpf_cnpj: '529.982.247-25', origem: 'painel', criado_em: agora });
C.inserirLinha_(tC, { id: 'Cru8101', tipo: 'PF', nome: 'Rui Cpf Errado Teste', cpf_cnpj: CPF_RUIM, origem: 'painel', criado_em: agora });
const cliente = () => C.tabela_('Clientes').linhas.find(c => c.id === 'Cac8101');
const entra = (cpf, codigo) => { try { return { ok: C.consultaCliente_({ cpf, codigo }) }; } catch (e) { return { erro: e.message }; } };
const logDe = acao => C.ultimasLinhasLog_(4000).filter(l => l[2] === acao);

// 1) validadores
assert(C.docValido_(CPF_OK) && !C.docValido_(CPF_RUIM) && !C.docValido_('11111111111'), 'CPF: confere o dígito verificador');
assert(C.cnpjValido_('11222333000181') && !C.cnpjValido_('11222333000182'), 'CNPJ: confere o dígito verificador');

// 2) CPF inválido no cadastro não gera código
let r; try { C.acessoCliente_({ id: 'Cru8101', acao: 'gerar' }, adm); r = 'gerou'; } catch (e) { r = e.message; }
assert(/não é válido/.test(r), 'CPF inválido no cadastro: não gera código (' + r.slice(0, 60) + ')');
assert(C.acessoSituacao_({ id: 'Cru8101' }).cpf_ok === false, 'a situação mostra o CPF inválido');

// 3) gera, entra; gera de novo: o anterior continua valendo
const g1 = C.acessoCliente_({ id: 'Cac8101', acao: 'gerar' }, adm);
assert(/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/.test(g1.codigo), 'código de 8 letras/números sem O, I, L, 0 e 1');
assert(g1.link_codigo === 'https://araujoadvocaciasc.com.br/acompanhe/#c=' + g1.codigo, 'link com o código depois do # (não vai ao servidor do site)');
r = entra('529.982.247-25', g1.codigo.toLowerCase().replace(/(....)/, '$1 '));
assert(r.ok && r.ok.nome === 'Lia', 'entra com CPF formatado e código minúsculo com espaço');
const g2 = C.acessoCliente_({ id: 'Cac8101', acao: 'gerar' }, adm);
assert(entra(CPF_OK, g2.codigo).ok, 'o código novo vale');
assert(entra(CPF_OK, g1.codigo).ok, 'o código anterior continua valendo (7 dias)');
assert(!/v2\$/.test(JSON.stringify(C.obterCliente_({ id: 'Cac8101' }, adm))), 'a ficha nunca recebe o código embaralhado');
const g3 = C.acessoCliente_({ id: 'Cac8101', acao: 'gerar' }, adm), g4 = C.acessoCliente_({ id: 'Cac8101', acao: 'gerar' }, adm);
assert(entra(CPF_OK, g3.codigo).ok && entra(CPF_OK, g2.codigo).ok, 'valem o atual e os 2 anteriores');
r = entra(CPF_OK, g1.codigo);
assert(r.erro && /incorretos/.test(r.erro), 'o 4º código para trás não vale mais');
assert(C.acessoSituacao_({ id: 'Cac8101' }).codigos_validos === 3, 'situação: 3 códigos valem agora');
// anterior vencido (passou dos 7 dias)
const c0 = cliente(), partes = c0.acesso_hash.split('|');
C.atualizarLinha_(C.tabela_('Clientes'), c0, { acesso_hash: [partes[0], partes[1].split('@')[0] + '@2020-01-01T00:00:00.000Z'].join('|') });
assert(!entra(CPF_OK, g3.codigo).ok && entra(CPF_OK, g4.codigo).ok, 'anterior vencido não vale; o atual vale');
cache.remove('cons_cpf_' + CPF_OK); cache.remove('cons_falhas');

// 4) erros: avisa quantas tentativas restam, registra no Log SEM o código e bloqueia na 8ª
const antes = logDe('consulta recusada').length;
let msgs = [];
for (let i = 0; i < 8; i++) msgs.push(entra(CPF_OK, i === 0 ? 'OOOO0000' : i === 1 ? 'ABC' : 'ZZZZZZZ' + (i + 2)).erro);
assert(/Restam 7 tentativas/.test(msgs[0]) && /restam 3 tentativas/.test(msgs[4]) && /restam 1 tentativa /.test(msgs[6]), 'a mensagem diz quantas tentativas restam');
assert(/bloqueada por 15 minutos/.test(msgs[7]), 'na 8ª errada o CPF bloqueia');
assert(/bloqueada/.test(entra(CPF_OK, g4.codigo).erro), 'bloqueado: nem o código certo entra');
const rec = logDe('consulta recusada').slice(antes);
assert(rec.length === 8 && rec.every(l => l[1] === 'site' && l[3].indexOf('Cac8101 · ') === 0), 'cada recusa vai para o Log com o cliente (a 8ª já diz que bloqueou)');
assert(!rec.some(l => /OOOO0000|ZZZZZZZ|ABC\b/.test(l[3])), 'o código digitado nunca vai para o Log');
assert(/digitou O, I, L, 0 ou 1/.test(rec[0][3]) && /3 letras/.test(rec[1][3]) && /bloqueado por 15 min/.test(rec[7][3]), 'o motivo explica o que aconteceu');
entra(CPF_OK, g4.codigo);
assert(logDe('consulta recusada').slice(antes).length === 8, 'tentar de novo no bloqueio não enche o Log');

// 5) a ficha vê o bloqueio e libera
let s = C.acessoSituacao_({ id: 'Cac8101' });
assert(s.bloqueado && s.tentativas === 8 && s.bloqueado_ate && s.recusas.length === 8, 'situação: bloqueado, até quando, recusas recentes');
C.acessoCliente_({ id: 'Cac8101', acao: 'desbloquear' }, adm);
assert(entra(CPF_OK, g4.codigo).ok, 'Desbloquear: o mesmo código volta a entrar');
s = C.acessoSituacao_({ id: 'Cac8101' });
assert(!s.bloqueado && s.ultima_entrada && s.recusas.length === 0 && s.desbloqueado_em, 'situação depois de entrar: última entrada, sem recusas pendentes');
// gerar código novo também tira o bloqueio
for (let i = 0; i < 8; i++) entra(CPF_OK, 'ZZZZZZZZ');
assert(C.acessoSituacao_({ id: 'Cac8101' }).bloqueado, 'bloqueado de novo');
const g5 = C.acessoCliente_({ id: 'Cac8101', acao: 'gerar' }, adm);
assert(entra(CPF_OK, g5.codigo).ok, 'gerar código novo libera o CPF na hora');

// 6) CPF que não é de cliente: mesma mensagem, nada no Log
const n0 = logDe('consulta recusada').length;
r = entra(CPF_OUTRO, 'ZZZZZZZZ');
assert(/CPF ou código incorretos/.test(r.erro) && logDe('consulta recusada').length === n0, 'CPF de quem não é cliente: mesma mensagem e nada no Log');
assert(/CPF completo/.test(entra('1234', 'ZZZZZZZZ').erro), 'CPF incompleto: pede o CPF completo');

// 7) desativar: nenhum código vale
C.acessoCliente_({ id: 'Cac8101', acao: 'revogar' }, adm);
r = entra(CPF_OK, g5.codigo);
assert(r.erro && /não tem código ativo/.test(logDe('consulta recusada').slice(-1)[0][3]), 'desativado: não entra e o Log diz que o cliente está sem código');
assert(C.acessoSituacao_({ id: 'Cac8101' }).ativo === false, 'situação: sem acesso');

// 8) 8.101.1: "Esperando…" (ex.: termo de rescisão) em destaque na petição inicial + pedido de 17/12 (dados inventados, mesmos ids)
const tP = C.tabela_('Processos');
C.inserirLinha_(tC, { id: 'Ces8101', tipo: 'PF', nome: 'Ana Espera Teste', origem: 'painel', criado_em: agora });
['Pfb490376fd', 'P90ee955b6e', 'P4e2bbbe34d'].forEach(id => C.inserirLinha_(tP, { id, cliente_id: 'Ces8101', fase: 'contratado', status: 'ativo', area: 'Trabalhista', docs_ok: 'sim', criado_em: agora }));
C.inserirLinha_(tP, { id: 'P706c728364', cliente_id: 'Ces8101', fase: 'contratado', status: 'ativo', area: 'Trabalhista', criado_em: agora });
C.inserirLinha_(C.tabela_('Tarefas'), { id: 'Tes8101', titulo: 'Petição inicial — Ana', descricao: '[inicial:P706c728364]', etapa: 'fazer', responsavel: 'ana', criado_em: agora });
const proc = id => C.tabela_('Processos').linhas.find(p => p.id === id);
let ra = C.processoAguarda_({ id: 'Pfb490376fd', oque: '  Termo de rescisão (TRCT) da empresa ' }, adm);
assert(ra.aguarda === 'Termo de rescisão (TRCT) da empresa' && proc('Pfb490376fd').aguarda_em && proc('Pfb490376fd').aguarda_por === 'Admin Teste', 'marca o que a ação está esperando, com quando e quem');
const lista = C.listarProcessos_({}, adm);
assert((lista.lista || lista).some(p => p.id === 'Pfb490376fd' && p.aguarda), 'processos.listar leva o "esperando" para o quadro');
C.processoAguarda_({ id: 'Pfb490376fd', oque: '' }, adm);
assert(!proc('Pfb490376fd').aguarda && /Chegou: Termo de rescisão/.test(proc('Pfb490376fd').observacoes), '"Chegou" tira o destaque e anota no processo');
C.ROTAS['sessao'].fn({}, { usuario: 'maria', nome: 'Maria Teste', perfil: 'estagiario' });
assert(!C.config_('FIX_PEDIDO_8101'), 'a sessão de quem não é da administração não roda o pedido');
C.ROTAS['sessao'].fn({}, adm);
assert(['Pfb490376fd', 'P90ee955b6e', 'P4e2bbbe34d'].every(id => /TRCT/.test(proc(id).aguarda)), 'pedido de 17/12: as três ficam esperando o termo de rescisão');
const pc = proc('P706c728364');
assert(pc.status === 'arquivado' && /não quer mais entrar/.test(pc.observacoes), 'pedido de 17/12: "Não vai fechar" arquiva a inicial sem número');
assert(C.tabela_('Tarefas').linhas.find(t => t.id === 'Tes8101').situacao === 'cancelada', 'a tarefa da inicial é cancelada');
assert(C.config_('FIX_PEDIDO_8101') && C.pedido8101_() === 0, 'roda uma vez só');
