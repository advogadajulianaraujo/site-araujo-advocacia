// 8.99: caso de conferência mandado pela usuária (dados de uma pessoa trocados por um caso genérico; só datas e valores)
// node .github/motor/teste/rescisao899.js
require('../../../assets/rescisao-motor.js');
const R = globalThis.RESCISAO, d = s => { const [a, m, x] = s.split('-').map(Number); return new Date(Date.UTC(a, m - 1, x)); };
let falhas = 0; const ok = (c, m) => { if (!c) { falhas++; console.log('✗', m); } else console.log('✓', m); };
const base = { salario: 2392, admissao: d('2016-09-01'), ruptura: d('2026-12-18'), motivo: 'sem_justa', aviso: 'misto', avisoDiasTrab: 30, avisoDiasInd: 30,
  feriasSit: [...Array(9).fill('prazo'), 'nao'], decimoAnterior: 'confirmar', fgtsDep: 'nao', fgtsOutroPedido: true, fgtsBaseExtrato: 22333.65, multaFgts: true };
const r = R.calcular(base);
const v = id => (r.verbas.find(x => x.id === id) || {}).valor;
console.log(r.verbas.map(x => `${x.rot}: ${x.valor}${x.fgts ? ' | FGTS ' + x.fgts : ''}`).join('\n'));
console.log(r.resumo.map(x => x.join(' · ')).join('\n'), '\nSoma', r.total);
ok(r.avisoTotal === 60 && r.avisoTrab === 30 && r.diasAv === 30, 'aviso de 60 dias: 30 trabalhados + 30 indenizados');
ok(r.fim.toISOString().slice(0, 10) === '2027-01-17', 'projeção só pelos indenizados: 17/01/2027');
ok(v('saldo') === 1435.2, 'saldo 18 dias 1.435,20');
ok(v('aviso') === 2392, 'aviso indenizado 30 dias 2.392,00');
ok(v('13') === 2392 && /^13º salário de 2026/.test(r.verbas.find(x => x.id === '13').rot), '13º de 2026 12/12 na linha própria');
ok(v('av13n') === 199.33 && /^13º salário de 2027/.test(r.verbas.find(x => x.id === 'av13n').rot), '13º de 2027 1/12 em linha separada');
ok(!r.verbas.some(x => x.id === 'av13'), 'sem 13º de 2026 duplicado pela projeção');
ok(v('fv9') === 2392 && v('fvt9') === 797.33 && /simples/.test(r.verbas.find(x => x.id === 'fv9').rot), 'uma férias integral simples + 1/3');
ok(!r.verbas.some(x => /^fv[0-8]$/.test(x.id)), 'férias gozadas no prazo não entram');
ok(v('fp') === 797.33 && v('fpt') === 265.78 && v('avfer') === 199.33 && v('avterco') === 66.44, 'férias proporcionais 4/12 + 1/12 da projeção (5/12) + 1/3');
ok(r.subtotal === 10936.74, 'verbas brutas 10.936,74 → ' + r.subtotal);
ok(r.fgtsVerbas === 513.49, 'FGTS rescisório 513,49 → ' + r.fgtsVerbas);
ok(r.indenizacao === 8933.46 && r.baseMulta === 22333.65, 'indenização de 40% sobre o extrato 8.933,46 → ' + r.indenizacao);
ok(r.total === 20383.69, 'soma estimada 20.383,69 → ' + r.total);
ok(r.subAnt === 0 && r.anteriores.every(x => x.ref), '13º de 2025 a confirmar fica fora do total');
ok(r.difMensal === 0 && r.fgts.some(x => x.id === 'naodep' && x.fora), 'FGTS mensal em atraso em outro pedido: não soma');
const soma = r.resumo.filter(x => x[2] === 'sub' || /^Descontos/.test(x[0])).reduce((t, x) => t + x[1], 0);
ok(Math.round(soma * 100) / 100 === r.total, 'a soma estimada é a soma das rubricas mostradas');
ok(!r.resumo.some(x => /líquido/i.test(x[0])), 'nada chamado de líquido');
const multa = r.fgts.find(x => x.id === 'multa');
ok(/Tema 255/.test(multa.conta) && !/\+ aviso/.test(multa.conta), 'indenização sem o FGTS do aviso (Tema 255)');
// 13º de 2025 pago → igual; em aberto → soma
ok(R.calcular(Object.assign({}, base, { decimoAnterior: 'pago' })).total === 20383.69, '13º de 2025 pago: mesmo total');
const ab = R.calcular(Object.assign({}, base, { decimoAnterior: 'nao_pago', fgtsOutroPedido: false, fgtsDep: 'sim' }));
ok(ab.subAnt === 2392 && ab.anteriores[0].fgts === 191.36, '13º de 2025 em aberto soma 2.392,00 (+ FGTS)');
const ab2 = R.calcular(Object.assign({}, base, { decimoAnterior: 'nao_pago', decimoAntRem: 2200, decimoAntRecebido: 1100, fgtsDep: 'sim', fgtsOutroPedido: false }));
ok(ab2.subAnt === 2200 && ab2.deducoes.some(x => /2025 já recebido/.test(x.rot) && x.valor === 1100), '13º de 2025 com a remuneração do ano e o já recebido');
// depósitos finais ainda fora do extrato
const s2 = R.calcular(Object.assign({}, base, { somarSaldo: true, somar13: true }));
ok(s2.baseMulta === 22639.83 && s2.indenizacao === 9055.93, 'somar à base o FGTS do saldo e do 13º: 22.639,83 → ' + s2.baseMulta);
// sem extrato: estimativa, sem o aviso
const s3 = R.calcular(Object.assign({}, base, { fgtsBaseExtrato: 0, fgtsDep: 'sim', fgtsOutroPedido: false }));
ok(s3.baseMulta === Math.round((s3.fgtsMensal + 114.82 + 191.36) * 100) / 100, 'sem extrato: FGTS do contrato + saldo + 13º, sem o aviso');
// férias gozadas fora do prazo: só a dobra; não gozada com concessivo vencido: em dobro
const f = R.calcular(Object.assign({}, base, { feriasSit: [...Array(7).fill('prazo'), 'fora', 'nao', 'nao'] }));
const fv = id => f.verbas.find(x => x.id === id);
ok(fv('fv7').valor === 2392 && /dobra/.test(fv('fv7').rot), 'gozada fora do prazo: a dobra (1 salário + 1/3)');
ok(fv('fv8').valor === 4784 && /EM DOBRO/.test(fv('fv8').rot), 'não gozada com o concessivo vencido: em dobro');
ok(fv('fv9').valor === 2392 && /simples/.test(fv('fv9').rot), 'não gozada no prazo ainda aberto: simples');
// projeção que fica no mesmo ano: 13º sobre o aviso do mesmo ano numa linha só
const m = R.calcular({ salario: 3000, admissao: d('2020-03-10'), ruptura: d('2026-09-20'), motivo: 'sem_justa', aviso: 'indenizado', feriasSit: Array(6).fill('prazo'), multaFgts: true, fgtsDep: 'sim' });
ok(m.verbas.some(x => x.id === 'av13' && /^13º salário de 2026 sobre o aviso/.test(x.rot)) && !m.verbas.some(x => x.id === 'av13n'), 'projeção no mesmo ano: uma linha de 13º de 2026 sobre o aviso');
// aviso trabalhado + indenizado com dias que não batem: avisa
const n = R.calcular(Object.assign({}, base, { avisoDiasTrab: 30, avisoDiasInd: 20 }));
ok(n.notas.some(x => /Confira os dias/.test(x)) && n.fim.toISOString().slice(0, 10) === '2027-01-07', 'dias do aviso que não batem com a lei: avisa e projeta pelos informados');
console.log(falhas ? `${falhas} falha(s)` : 'fim rescisão 8.99');
process.exit(falhas ? 1 : 0);
