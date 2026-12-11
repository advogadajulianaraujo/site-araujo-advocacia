// 8.86: cadastro com o mesmo nome completo não é criado; ação nova ganha a subpasta "PROCESSO <ÁREA>" dentro da pasta do cliente
// (sem criar outra pasta de cliente). Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const admin = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };

// --- nome repetido ---
const base = { tipo: 'PF', nome: 'Fulano Repetido da Silva', cpf_cnpj: '52998224725', profissao: 'pedreiro', endereco: 'Rua A, 1', cidade: 'Tubarão' };
const r1 = C.salvarCliente_({ cliente: base }, admin);
assert(r1 && r1.id, 'primeiro cadastro entra');
let erro = '';
C.inserirLinha_(C.tabela_('Clientes'), { id: 'Cantigo886', tipo: 'PF', nome: 'Ciclana Antiga de Souza', cpf_cnpj: '', origem: 'GEA', criado_em: new Date().toISOString() });
try { C.salvarCliente_({ cliente: Object.assign({}, base, { nome: 'CICLANA ANTIGA DE SOUZA', cpf_cnpj: '86288366757' }) }, admin); } catch (e) { erro = e.message; }
assert(/Já existe cliente com esse nome: Ciclana/.test(erro), 'mesmo nome completo de um cadastro antigo sem CPF não deixa criar outro (abre a ficha que já existe)');
erro = '';
try { C.salvarCliente_({ cliente: Object.assign({}, base, { nome: 'Fulano Repetido da Silva' }) }, admin); } catch (e) { erro = e.message; }
assert(/CPF\/CNPJ/.test(erro), 'mesmo CPF continua bloqueado');
const r2 = C.salvarCliente_({ cliente: Object.assign({}, base, { cpf_cnpj: '11144477735' }) }, admin);
assert(r2 && r2.id && r2.id !== r1.id, 'mesmo nome com OUTRO CPF entra (é outra pessoa)');
const r3 = C.salvarCliente_({ cliente: Object.assign({}, base, { id: r1.id, profissao: 'mestre de obras' }) }, admin);
assert(r3 && r3.id === r1.id, 'editar o próprio cadastro não é barrado');

// --- subpasta do processo ---
const pastas = {};
let seq = 0;
function pasta(nome, pai) {
  const id = 'F' + (++seq), f = { id, nome, filhos: [], getId: () => id, getUrl: () => 'https://drive.google.com/drive/folders/' + id, getName: () => nome,
    getFolders() { let i = 0; const l = f.filhos.slice(); return { hasNext: () => i < l.length, next: () => l[i++] }; },
    createFolder(n) { const x = pasta(n, f); f.filhos.push(x); return x; } };
  pastas[id] = f; return f;
}
const raizCli = pasta('FULANO REPETIDO DA SILVA');
raizCli.createFolder('DOCUMENTOS PARA ASSINAR');
const velha = raizCli.createFolder('PROCESSO CÍVEL');
C.DriveApp = { getFolderById: id => { if (!pastas[id]) throw new Error('não existe'); return pastas[id]; } };
const tC = C.tabela_('Clientes');
C.atualizarLinha_(tC, tC.linhas.find(x => x.id === r1.id), { pasta_id: raizCli.getId(), pasta_url: raizCli.getUrl() });
const nPastasCli = Object.keys(pastas).length;

const a1 = C.abrirAcaoCliente_({ id: r1.id, area: 'Trabalhista' }, admin);
const p1 = C.tabela_('Processos').linhas.find(x => x.id === a1.id);
const sub = raizCli.filhos.find(f => f.nome === 'PROCESSO TRABALHISTA');
assert(sub && p1.pasta_url === sub.getUrl(), 'ação trabalhista nova cria "PROCESSO TRABALHISTA" dentro da pasta do cliente e guarda o link no processo');
const a2 = C.abrirAcaoCliente_({ id: r1.id, area: 'Cível' }, admin);
const p2 = C.tabela_('Processos').linhas.find(x => x.id === a2.id);
assert(p2.pasta_url === velha.getUrl() && !raizCli.filhos.some(f => f.nome === 'PROCESSO CÍVEL (2)'), 'subpasta "PROCESSO CÍVEL" que já existia e ninguém usa é reaproveitada');
const a3 = C.abrirAcaoCliente_({ id: r1.id, area: 'Trabalhista', nova: true }, admin);
const p3 = C.tabela_('Processos').linhas.find(x => x.id === a3.id);
assert(p3.pasta_url && p3.pasta_url !== p1.pasta_url && raizCli.filhos.some(f => f.nome === 'PROCESSO TRABALHISTA (2)'), 'segunda ação trabalhista ganha "PROCESSO TRABALHISTA (2)"');
assert(Object.keys(pastas).length === nPastasCli + 2 && !Object.values(pastas).some(f => f !== raizCli && f.nome === raizCli.nome), 'nenhuma pasta de cliente nova foi criada (só as subpastas)');

const semPasta = C.salvarCliente_({ cliente: Object.assign({}, base, { nome: 'Beltrana Sem Pasta', cpf_cnpj: '39053344705' }) }, admin);
const a4 = C.abrirAcaoCliente_({ id: semPasta.id, area: 'Família' }, admin);
assert(C.tabela_('Processos').linhas.find(x => x.id === a4.id).pasta_url === '', 'cliente sem pasta: o processo abre normalmente, sem criar pasta nenhuma');
T.fim && T.fim('8.86');
