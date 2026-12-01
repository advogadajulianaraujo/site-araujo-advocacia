// 8.73: o Google guarda as tabelas lidas do banco e, quando algo muda, pede SÓ as linhas mudadas (painel_tabela_desde). Dados inventados.
const T = require('./teste.js'); const { S, C, G, assert, logar, rodarServidor } = T;
const tok = logar('U1', '0');
let r = rodarServidor('banco.conferir', tok, { conferir: true, consertar: true }); assert(r.ok, 'conferência');
r = rodarServidor('banco.conferir', tok, { principal: true }); assert(r.ok, 'banco principal');
r = rodarServidor('banco.conferir', tok, { grava: 'supabase' }); assert(r.ok, 'grava primeiro');
// espião: quais funções do banco o Google chamou e com qual p_desde
const U = G.ctx.UrlFetchApp, f1 = U.fetch, fA = U.fetchAll; let log = [];
const nota = (url, op) => { const m = /rpc\/([a-z_]+)/.exec(url); if (m) { const a = JSON.parse(op.payload || '{}'); log.push({ fn: m[1], t: a.p_tabela, desde: a.p_desde }); } };
U.fetch = (url, op) => { nota(url, op || {}); return f1(url, op); };
U.fetchAll = ps => fA(ps); // (o fetchAll do simulador chama o fetch)
const so = fn => log.filter(x => x.fn === fn);
const limparTudo = () => { for (const k of [...G.cache.keys()]) if (!k.startsWith('sessao_') && !k.startsWith('usr_')) G.cache.delete(k); };
limparTudo(); log = [];
const a1 = rodarServidor('clientes.listar', tok, {});
assert(so('painel_tabela_desde').some(x => x.t === 'clientes' && x.desde === null), '1ª leitura: tabela inteira (p_desde vazio)');
log = []; const a2 = rodarServidor('clientes.listar', tok, {});
assert(!so('painel_tabela_desde').length && !so('painel_tabela').length, '2ª leitura sem mudança: nada de tabela pedida (' + log.map(x => x.fn + ':' + x.t).join(',') + ')');
assert(JSON.stringify(a1.dados) === JSON.stringify(a2.dados), 'mesma resposta');
// muda um cliente → só as linhas mudadas
rodarServidor('clientes.salvar', tok, { cliente: { id: 'C5', nome: 'Nome Mudado 873', tipo: 'PF', cidade: 'Tubarão' } });
log = []; const a3 = rodarServidor('clientes.listar', tok, {});
const parc = so('painel_tabela_desde').filter(x => x.t === 'clientes');
assert(parc.length === 1 && parc[0].desde, 'depois de mudar: pediu só o que mudou (p_desde = ' + (parc[0] || {}).desde + ')');
limparTudo(); const a4 = rodarServidor('clientes.listar', tok, {});
assert(JSON.stringify(a3.dados) === JSON.stringify(a4.dados) && JSON.stringify(a3.dados).includes('Nome Mudado 873'), 'juntando as linhas = igual à tabela inteira');
// linha nova + apagada direto no banco → a conta não fecha → tabela inteira
rodarServidor('clientes.listar', tok, {});
S.sql("delete from clientes where id = 'C4'"); S.sql("update clientes set nome = nome where id = 'C3'");
for (const k of [...G.cache.keys()]) if (!/^(sessao_|usr_|sbt)/.test(k)) G.cache.delete(k); // a memória das telas (não a das tabelas)
log = []; const a5 = rodarServidor('clientes.listar', tok, {});
const ps = so('painel_tabela_desde').filter(x => x.t === 'clientes');
assert(ps.length === 2 && ps[0].desde && ps[1].desde === null, 'linha apagada: pediu as mudadas e depois a tabela inteira (' + ps.map(x => x.desde ? 'parcial' : 'inteira').join(',') + ')');
const ids5 = (a5.dados.lista || a5.dados.clientes || a5.dados || []).map(c => c.id); assert(ids5.length && !ids5.includes('C4'), 'linha apagada não aparece (' + ids5.length + ' clientes)');
// cópia banco → planilha também usa a guardada
log = []; C.sbEspelhar_(60000, false, ['Clientes']);
assert(!so('painel_tabela').length && !so('painel_tabela_desde').filter(x => x.desde === null).length, 'cópia para a planilha sem ler a tabela inteira de novo');
console.log(process.exitCode ? 'FALHOU' : 'ok etapa873');
