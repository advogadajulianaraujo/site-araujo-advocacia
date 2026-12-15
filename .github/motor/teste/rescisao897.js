// 8.97: calculadora de rescisão no formato Valor | FGTS — dados inventados (o exemplo de cálculo da usuária, sem nome).
require('../../../assets/rescisao-motor.js');
const R = globalThis.RESCISAO, d = s => new Date(s + 'T00:00:00Z');
let falhas = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ FALHOU: ') + m); if (!c) falhas++; };
const ach = (r, re) => r.verbas.find(x => re.test(x.rot)) || {};
const r2 = R.r2;
const br = x => x.toISOString().slice(0, 10).split('-').reverse().join('/');

// 1) o exemplo de cálculo enviado pela usuária (admissão 11/08/2026, demissão 03/12/2026, R$ 2.718,40, sem justa causa)
const ex = R.calcular({ salario: 2718.40, admissao: d('2026-08-11'), ruptura: d('2026-12-03'), motivo: 'sem_justa', aviso: 'indenizado', fgtsDep: 'nao', multaFgts: true, decimoAnterior: 'pago' });
const esperado = [[/^Saldo/, 271.84, 21.75], [/^Aviso prévio/, 2718.40, 217.47], [/^13º salário de 2026 sobre o aviso/, 226.53, 18.12], [/^Férias proporcionais sobre o aviso/, 226.53, undefined],
  [/^1\/3 constitucional das férias sobre o aviso/, 75.51, undefined], [/^13º salário de 2026 — 11\/08\/2026 a 03\/12\/2026 \(4\/12/, 906.13, 72.49], [/^Férias proporcionais de 11\/08\/2026 a 03\/12\/2026 \(4\/12/, 906.13, undefined], [/^1\/3 constitucional das férias proporcionais/, 302.04, undefined]];
ok(esperado.every(([re, v, f]) => ach(ex, re).valor === v && ach(ex, re).fgts === f), 'exemplo da usuária: as 8 linhas e o FGTS de cada uma iguais ao cálculo dela');
ok(ex.verbas.map(x => x.id).join(',') === 'saldo,aviso,av13,avfer,avterco,13,fp,fpt', 'ordem: saldo, aviso, o que vem do aviso logo abaixo, 13º, férias, 1/3');
ok(ex.fgtsVerbas === 329.83, 'FGTS das verbas = 329,83 (igual)');
ok(ex.fgts.find(x => x.id === 'naodep').valor === 797.40, 'FGTS não depositado = 797,40 (mês da admissão com 20 dias, mês comercial)');
const multa = ex.fgts.find(x => x.id === 'multa');
ok(multa.valor === r2(0.4 * (797.40 + 21.75 + 72.49)) && multa.valor === 356.66, 'indenização de 40% = 40% × (797,40 + 21,75 + 72,49) = 356,66 — sem o FGTS do aviso e do 13º da projeção (TST, Tema 255; 8.99, pedido da usuária)');
ok(!/\+ aviso/.test(multa.conta) && /sem o FGTS do aviso indenizado e do 13º da projeção \(R\$\s235,59\)/.test(multa.conta) && /Tema 255/.test(multa.conta), 'a conta da indenização diz que o aviso e o 13º da projeção (235,59) ficaram fora pelo Tema 255');
ok(ex.subtotal === r2(ex.verbas.reduce((t, x) => t + x.valor, 0)) && ex.subtotal === 5633.11, 'total das verbas soma exatamente as linhas (5.633,11)');
ok(ex.total === r2(5633.11 + 329.83 + 797.40 + 356.66) && ex.total === 7117.00, 'soma = verbas + FGTS + diferenças + indenização = 7.117,00 (o modelo, com o aviso na base, dá 7.211,25)');
ok(ex.tempo.anos === 0 && ex.tempo.meses === 3 && ex.tempo.dias === 23, 'tempo de casa: 3 meses e 23 dias');

// 2) o erro antigo: projeção do aviso passando para o ano seguinte apagava o 13º do ano da saída
const virada = R.calcular({ salario: 3000, admissao: d('2024-02-01'), ruptura: d('2026-12-10'), motivo: 'sem_justa', aviso: 'indenizado', feriasPagas: [true, true], decimoAnterior: 'pago', fgtsDep: 'sim' });
const v13 = ach(virada, /^13º salário de 2026 — 01\/01\/2026/), va13 = ach(virada, /^13º salário de 2026 sobre o aviso/), vn13 = ach(virada, /^13º salário de 2027 pela projeção/);
ok(v13.valor === 2750 && /11\/12/.test(v13.rot), 'aviso que passa do ano: 13º de 2026 até a saída = 11/12 (antes sumia)');
ok(virada.diasAv === 36 && va13.valor === 250 && /\(1\/12 avos\)/.test(va13.rot) && vn13.valor === 250 && /\(1\/12 avos\)/.test(vn13.rot), 'aviso de 36 dias até 15/01/2027: 13º de 2026 sobre o aviso (dezembro) e 13º de 2027 (15 dias de janeiro) em linhas separadas');

// 3) 13º por mês civil (Decreto 57.155/65): admitido em 20/03, saiu em 10/06 → março (12 dias) e junho (10 dias) não contam
const civil = R.calcular({ salario: 2400, admissao: d('2026-03-20'), ruptura: d('2026-06-10'), motivo: 'pedido', aviso: 'trabalhado', fgtsDep: 'sim' });
ok(/\(2\/12 avos\)/.test(ach(civil, /^13º salário de 2026 — 20\/03/).rot), '13º: 2/12 (abril e maio), não 3/12 pela data de aniversário');
ok(/\(3\/12 avos\)/.test(ach(civil, /^Férias proporcionais de 20\/03\/2026/).rot), 'férias: 3/12 pelo período aquisitivo (CLT, art. 146)');

// 4) a projeção completa o período aquisitivo: vai tudo para "férias sobre o aviso", sem linha de férias vencidas
const completa = R.calcular({ salario: 2400, admissao: d('2025-01-10'), ruptura: d('2025-12-20'), motivo: 'sem_justa', aviso: 'indenizado', fgtsDep: 'sim' });
ok(R.periodosFerias({ admissao: d('2025-01-10'), ruptura: d('2025-12-20') }).length === 0 && /11\/12/.test(ach(completa, /^Férias proporcionais de 10\/01\/2025/).rot) && /\(1\/12 avos\)/.test(ach(completa, /^Férias proporcionais sobre o aviso/).rot), 'projeção completa o ano: 11/12 até a saída + 1/12 sobre o aviso');

// 5) férias em dobro, pedido de demissão sem cumprir o aviso, adiantamento do 13º e INSS → deduções
const ded = R.calcular({ salario: 3000, admissao: d('2022-03-20'), ruptura: d('2026-06-10'), motivo: 'pedido', aviso: 'nao_cumprido', feriasPagas: [true, false, false, false], decimoAnterior: 'pago', fgtsDep: 'sim', decimoAnoPago: 500, saldoPago: 0, outrosDescontos: 120, inss: true });
ok(ded.verbas.filter(x => /EM DOBRO/.test(x.rot)).length === 2 && ach(ded, /^Férias integrais de 20\/03\/2023/).valor === 6000 && ach(ded, /^1\/3 constitucional das férias de 20\/03\/2023/).valor === 2000, 'dois períodos em dobro (prazo de concessão vencido), férias e 1/3 separados');
ok(ded.deducoes.some(x => /^Aviso prévio não cumprido/.test(x.rot) && x.valor === 3000), 'pedido sem cumprir o aviso: desconto de 30 dias (CLT, art. 487, § 2º)');
ok(ded.deducoes.some(x => /^Adiantamento do 13º/.test(x.rot) && x.valor === 500 && x.fgts === 40), 'adiantamento do 13º vai para Deduções com o FGTS já depositado');
ok(ded.deducoes.filter(x => /^INSS/.test(x.rot)).length === 2 && ded.inssDescontado, 'INSS só quando pedido, separado no saldo e no 13º');
ok(ded.notas.some(n => /477, § 5º/.test(n)), 'descontos acima de 1 mês: aviso do limite do art. 477, § 5º');
ok(ded.total === r2(ded.subtotal + ded.subAnt + ded.subAdic + ded.fgtsBruto + ded.subMultas - ded.subDed - ded.subDedFgts), 'total = verbas + FGTS − deduções');
ok(ded.fgts.length === 0 && ded.contratual[0].valor === 13068, 'FGTS depositado: só conferência (salários pelo dia + 13ºs + 1/3 das férias gozadas = 13.068,00), não soma');

// 6) justa causa e acordo
const justa = R.calcular({ salario: 2000, admissao: d('2023-05-02'), ruptura: d('2026-04-15'), motivo: 'justa', feriasPagas: [true, false], fgtsDep: 'sim', multaFgts: true });
ok(justa.verbas.every(x => /^Saldo|^Férias integrais de 02\/05\/2024|^1\/3 constitucional das férias de 02\/05\/2024/.test(x.rot)) && !justa.fgts.some(x => x.id === 'multa'), 'justa causa: só saldo e férias vencidas; sem multa');
const acordo = R.calcular({ salario: 2000, admissao: d('2023-05-02'), ruptura: d('2026-04-15'), motivo: 'acordo', feriasPagas: [true, true], fgtsDep: 'sim', multaFgts: true });
ok(acordo.diasAv === 18 && acordo.fgts.find(x => x.id === 'multa').valor === r2(acordo.fgtsContratual * 0.2), 'acordo: metade do aviso (36 → 18 dias) e multa de 20%');

// 7) FGTS não depositado só dos últimos 5 anos; a multa conta o contrato inteiro
const longo = R.calcular({ salario: 2000, admissao: d('2018-01-01'), ruptura: d('2026-01-31'), motivo: 'sem_justa', aviso: 'indenizado', feriasPagas: Array(8).fill(true), fgtsDep: 'nao', multaFgts: true });
ok(longo.fgts.find(x => x.id === 'naodep').valor < longo.fgtsMensal && longo.notas.some(n => /Tema 608/.test(n)), 'FGTS não depositado limitado a 5 anos (Tema 608); multa sobre o contrato inteiro');

// 8) soma sempre fecha (vários casos)
let fecha = true;
for (const [adm, rup, mot] of [['2020-07-31', '2026-02-28', 'sem_justa'], ['2025-12-15', '2026-01-05', 'pedido'], ['2019-02-28', '2026-11-30', 'indireta'], ['2026-01-31', '2026-03-01', 'acordo']]) {
  const r = R.calcular({ salario: 1987.65, medias: 312.4, admissao: d(adm), ruptura: d(rup), motivo: mot, aviso: 'indenizado', fgtsDep: 'parte', fgtsMesesNP: 3, multaFgts: true, decimoAnterior: 'nao_pago', decimoAnoPago: 100 });
  fecha = fecha && r.subtotal === r2(r.verbas.reduce((t, x) => t + x.valor, 0)) && r.total === r2(r.subtotal + r.subAnt + r.subAdic + r.fgtsBruto + r.subMultas - r.subDed - r.subDedFgts) && r.verbas.every(x => x.valor >= 0);
}
ok(fecha, 'em vários contratos o total soma exatamente as linhas mostradas');
// 8.98: acordo = metade do VALOR do aviso (45 dias → 22,5); aviso trabalhado com mais de 30 dias: os dias a mais são indenizados
const ac = R.calcular({ salario: 3000, admissao: d('2021-01-10'), ruptura: d('2026-06-20'), motivo: 'acordo', feriasPagas: [true, true, true, true, true], fgtsDep: 'sim', multaFgts: true });
ok(ach(ac, /^Aviso prévio/).valor === 2250 && /22,5 dias — metade de 45/.test(ach(ac, /^Aviso prévio/).rot) && ac.diasAvValor === 22.5, 'acordo: aviso de 45 dias vira 22,5 dias = R$ 2.250,00 (antes 22 dias = R$ 2.200,00)');
const tb = R.calcular({ salario: 3000, admissao: d('2021-01-10'), ruptura: d('2026-06-20'), motivo: 'sem_justa', aviso: 'trabalhado', feriasPagas: [true, true, true, true, true], fgtsDep: 'sim', multaFgts: true });
ok(tb.avisoTrab === 30 && tb.diasAv === 15 && ach(tb, /^Aviso prévio indenizado \(15 dias/).valor === 1500 && ach(tb, /^Aviso prévio indenizado \(15 dias/).fgts === 120 && br(tb.fim) === '05/07/2026', 'aviso trabalhado de 45 dias: 30 trabalhados e 15 indenizados (R$ 1.500,00 + FGTS), projeta até 05/07/2026');
const tb30 = R.calcular({ salario: 3000, admissao: d('2025-08-10'), ruptura: d('2026-06-20'), motivo: 'sem_justa', aviso: 'trabalhado', fgtsDep: 'sim' });
ok(!tb30.diasAv && !ach(tb30, /^Aviso/).valor, 'aviso trabalhado de 30 dias (menos de 1 ano): nada a indenizar');
const mm = R.calcular({ salario: 2000, admissao: d('2026-11-03'), ruptura: d('2026-11-25'), motivo: 'sem_justa', aviso: 'indenizado', fgtsDep: 'nao' });
ok(!mm.contratual.length && !mm.fgts.length, 'admitido e demitido no mesmo mês: sem a linha "FGTS do contrato já depositado R$ 0,00"');
console.log(falhas ? falhas + ' falha(s)' : 'fim rescisão 8.97');
process.exitCode = falhas ? 1 : 0;
