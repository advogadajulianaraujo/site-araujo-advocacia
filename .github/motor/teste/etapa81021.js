// 8.102.1: foto pronta das tabelas inteiras (painel_fotos) — o banco só monta a tabela inteira de novo quando ela mudou.
// Confere: a foto é igual à tabela montada na hora; mudança, linha apagada, linha nova, coluna nova e gravação que termina "atrasada"
// (com _em mais antigo que a última mudança) fazem montar de novo; tabela pequena não é guardada; abas aprendidas por rota. Dados inventados.
const { execFileSync } = require('child_process');
const PSQL = ['-h', process.env.PGHOST || '/var/tmp/pgteste', '-p', process.env.PGPORT || '5499', '-U', process.env.PGUSER || 'postgres', '-qtAX', '-v', 'ON_ERROR_STOP=1', '-d', process.env.PGDATABASE || 'postgres'];
const sql = q => execFileSync('psql', PSQL.concat(['-c', q]), { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
let ok = 0, falhas = 0;
const assert = (c, m) => { if (c) { ok++; console.log('✓ ' + m); } else { falhas++; process.exitCode = 1; console.log('✗ ' + m); } };

const ESC = 'a8103000-0000-4000-8000-000000008103';
sql(`delete from painel_fotos where escritorio_id = '${ESC}'; delete from clientes where escritorio_id = '${ESC}'; delete from feriados where escritorio_id = '${ESC}';
     delete from painel_estado where escritorio_id = '${ESC}'; delete from escritorios where id = '${ESC}';
     insert into escritorios (id, nome) values ('${ESC}', 'Escritório de teste 8103');
     insert into clientes (escritorio_id, _n, id, nome, cidade, _sinc) select '${ESC}', g + 1, 'C' || g, 'Pessoa Inventada ' || g, 'Cidade ' || (g % 7), '2026-12-18T00:00:00Z' from generate_series(1, 420) g;
     insert into feriados (escritorio_id, _n, data, descricao) select '${ESC}', g + 1, '2026-12-' || lpad(g::text, 2, '0'), 'Feriado inventado ' || g from generate_series(1, 5) g;`);

const ler = (tipo) => tipo === 's'
  ? JSON.parse(sql(`select painel_tabelas_desde('${ESC}', array['clientes'], '{}'::jsonb)`)).clientes
  : JSON.parse(sql(`select painel_tabela_desde('clientes', '${ESC}', null)`));
// a tabela montada na hora, sem foto (igual ao que as funções devolviam antes da 8.102.1)
const naHora = (tipo) => { sql(`delete from painel_fotos where escritorio_id = '${ESC}'`); const x = ler(tipo); return x; };
const estragar = () => sql(`update painel_fotos set foto = replace(foto, 'Pessoa Inventada 7"', 'FOTO VELHA"') where escritorio_id = '${ESC}' and tabela = 'clientes'`);
const daFoto = x => JSON.stringify(x).includes('FOTO VELHA');

for (const tipo of ['s', 'g']) {
  const a = naHora(tipo);
  const nReal = +sql(`select count(*) from clientes where escritorio_id = '${ESC}'`), maxReal = +sql(`select max(_n) from clientes where escritorio_id = '${ESC}'`);
  assert(a.linhas.length === nReal && a.n === nReal && a.max_n === maxReal && a.parcial === false && a.em, tipo + ': tabela inteira com cols, linhas, n, max_n, em, parcial');
  assert((tipo === 's') === a.cols.includes('_sinc') && !a.cols.includes('_em') && !a.cols.includes('escritorio_id'), tipo + ': colunas certas (_sinc só na função painel)');
  assert(sql(`select count(*) from painel_fotos where escritorio_id = '${ESC}' and tabela = 'clientes' and tipo = '${tipo}'`) === '1', tipo + ': foto guardada');
  const b = ler(tipo);
  assert(JSON.stringify(a) === JSON.stringify(b), tipo + ': 2ª leitura (da foto) = igual à montada na hora');
  estragar(); assert(daFoto(ler(tipo)), tipo + ': sem mudança, devolve a foto guardada (não monta de novo)');
  // mudança comum
  sql(`update clientes set cidade = 'Mudou ${tipo}' where escritorio_id = '${ESC}' and id = 'C10'`);
  const c = ler(tipo); assert(!daFoto(c) && JSON.stringify(c).includes('Mudou ' + tipo), tipo + ': linha mudada → monta de novo');
  assert(JSON.stringify(c) === JSON.stringify(naHora(tipo)), tipo + ': nova foto = igual à montada na hora');
  ler(tipo); estragar();
  // gravação que terminou depois da foto, com _em MAIS ANTIGO que a última mudança (n, maior _n e última mudança iguais)
  sql(`set session_replication_role = replica; update clientes set nome = 'Atrasada ${tipo}', _em = (select max(_em) from clientes where escritorio_id = '${ESC}') - interval '5 seconds'
        where escritorio_id = '${ESC}' and id = 'C20'; set session_replication_role = origin;`);
  const d = ler(tipo); assert(!daFoto(d) && JSON.stringify(d).includes('Atrasada ' + tipo), tipo + ': gravação atrasada (mesmo n, _n e última mudança) → a marca percebe e monta de novo');
  ler(tipo); estragar();
  // linha apagada
  sql(`delete from clientes where escritorio_id = '${ESC}' and id = 'C3' || '${tipo === 's' ? 0 : 1}'`);
  const e = ler(tipo); assert(!daFoto(e) && !JSON.stringify(e).includes('"C3' + (tipo === 's' ? 0 : 1) + '"') && JSON.stringify(e) === JSON.stringify(naHora(tipo)), tipo + ': linha apagada → monta de novo (' + e.n + ' linhas)');
  ler(tipo); estragar();
  // linha nova
  sql(`insert into clientes (escritorio_id, _n, id, nome) values ('${ESC}', 900 + ${tipo === 's' ? 1 : 2}, 'CN${tipo}', 'Nova ${tipo}')`);
  const f = ler(tipo); assert(!daFoto(f) && JSON.stringify(f).includes('Nova ' + tipo), tipo + ': linha nova → monta de novo');
}
// coluna nova = foto nova (com a coluna)
ler('s'); estragar();
sql(`alter table clientes add column if not exists teste_8103 text`);
const h = ler('s'); assert(!daFoto(h) && h.cols.includes('teste_8103'), 'coluna nova → monta de novo com a coluna');
sql(`alter table clientes drop column teste_8103`);
const h2 = ler('s'); assert(!h2.cols.includes('teste_8103'), 'coluna tirada → monta de novo sem a coluna');
// várias tabelas numa ida, inteira + parcial juntas
const v = JSON.parse(sql(`select painel_tabelas_desde('${ESC}', array['clientes', 'feriados'], jsonb_build_object('feriados', now() - interval '1 hour'))`));
assert(v.clientes.parcial === false && v.feriados.parcial === true && v.feriados.linhas.length === 5, 'várias tabelas: inteira (foto) e parcial na mesma resposta');
// tabela pequena não é guardada (montar é rápido)
sql(`select painel_tabelas_desde('${ESC}', array['feriados'], '{}'::jsonb)`);
assert(sql(`select count(*) from painel_fotos where escritorio_id = '${ESC}' and tabela = 'feriados'`) === '0', 'tabela pequena (< 300 linhas) não vira foto');
// painel_tabela (Google, antiga) também usa a foto e continua com cols/linhas/n/max_n
const pt = JSON.parse(sql(`select painel_tabela('clientes', '${ESC}')`));
assert(pt.cols && pt.linhas.length === pt.n && pt.max_n && !pt.cols.includes('_sinc'), 'painel_tabela: mesmo formato (cols, linhas, n, max_n)');
const pts = JSON.parse(sql(`select painel_tabelas('${ESC}', array['clientes'])`)).clientes;
assert(pts.cols.includes('_sinc') && pts.linhas.length === pts.n, 'painel_tabelas: com _sinc');
// tabela vazia
sql(`delete from painel_fotos where escritorio_id = '${ESC}'`);
const vz = JSON.parse(sql(`select painel_tabelas_desde('${ESC}', array['tarefas'], '{}'::jsonb)`)).tarefas;
assert(vz.linhas.length === 0 && vz.n === 0 && vz.em === null, 'tabela vazia: linhas [] e em null');
// abas aprendidas por rota
sql(`select painel_abas_rota('${ESC}', 'tarefas.salvar', array['tarefas', 'clientes']); select painel_abas_rota('${ESC}', 'tarefas.salvar', array['log', 'tarefas']);
     select painel_abas_rota('${ESC}', 'x; drop', array['tarefas']); select painel_abas_rota('${ESC}', 'prazos.listar', array['prazos', 'Mal Nome', 'x'' or 1=1']);`);
const ab = JSON.parse(sql(`select valor from painel_estado where escritorio_id = '${ESC}' and chave = 'abas_rotas'`));
assert(JSON.stringify(ab['tarefas.salvar']) === '["clientes","log","tarefas"]', 'abas da rota somadas e em ordem');
assert(!ab['x; drop'] && JSON.stringify(ab['prazos.listar']) === '["prazos"]', 'nome de rota/aba inválido é ignorado');
// ninguém de fora lê a foto
assert(sql(`select has_table_privilege('anon', 'painel_fotos', 'select')::text || has_function_privilege('anon', 'painel_foto_(text, uuid, text, text, json)', 'execute')::text`) === 'falsefalse', 'chave pública não lê painel_fotos nem a função da foto');
sql(`delete from painel_fotos where escritorio_id = '${ESC}'; delete from clientes where escritorio_id = '${ESC}'; delete from feriados where escritorio_id = '${ESC}';
     delete from painel_estado where escritorio_id = '${ESC}'; delete from escritorios where id = '${ESC}';`);
console.log(falhas ? 'FALHOU (' + falhas + ')' : 'ok etapa81021 (' + ok + ')');
