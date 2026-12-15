/* Motor ÚNICO da conta de rescisão (8.41) — usado pela calculadora do site (assets/calculadoras.js) e pela do painel (painel/gestao.js).
 * Estimativa para conferência: não substitui a análise do caso. Cada parcela é calculada com precisão e arredondada a 2 casas no fim.
 * Rescisão indireta (CLT, art. 483) = mesmas verbas da dispensa sem justa causa, com aviso prévio indenizado (30 + 3 por ano, máx. 90 —
 * Lei 12.506/2011), projeção do contrato para 13º e férias (OJ 82/83 da SDI-1), FGTS mensal já recolhido só para conferência, FGTS rescisório
 * (saldo, 13º com a projeção e aviso) a receber, multa de 40% sobre todo o FGTS do contrato e da rescisão, COM o FGTS do aviso
 * indenizado (decisão da usuária, 15/12/2026, como o FGTS Digital; a nota avisa que o TST, Tema 255, entende diferente).
 * Todas as multas são opcionais e só entram quando explicitamente selecionadas.
 */
(function (raiz) {
  'use strict';
  const DIA = 86400000;
  const r2 = v => Math.round((v + Number.EPSILON) * 100) / 100;
  const data = (a, m, d) => new Date(Date.UTC(a, m, d));
  const somaDias = (d, n) => new Date(d.getTime() + n * DIA);
  const somaAnos = (d, n) => { const x = new Date(d.getTime()); x.setUTCFullYear(x.getUTCFullYear() + n); return x; };
  const somaMes = (d, n) => { const x = new Date(d.getTime()); x.setUTCMonth(x.getUTCMonth() + n); return x; };
  const anosCompletos = (a, b) => { let n = b.getUTCFullYear() - a.getUTCFullYear(); if (b.getUTCMonth() < a.getUTCMonth() || (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())) n--; return Math.max(0, n); };
  const diasAviso = anos => Math.min(90, 30 + 3 * anos);
  // avos: cada mês contado a partir do início vale 1/12; a fração final conta com 15 dias ou mais (Lei 4.090/62; CLT art. 146, parág. único)
  const avos = (ini, fim) => { if (fim < ini) return 0; let n = 0, a = ini; while (n < 12) { const b = somaMes(a, 1); if (somaDias(b, -1) <= fim) { n++; a = b; } else { if ((fim - a) / DIA + 1 >= 15) n++; break; } } return Math.min(12, n); };
  const br = d => d.toISOString().slice(0, 10).split('-').reverse().join('/');
  const reais = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const SALARIO_MINIMO = 1621.00; // 2026 (Decreto do salário mínimo; mesmo valor da 1ª faixa do INSS)

  /** e = { salario, medias, admissao (Date), ruptura (Date), ultimoTrabalho (Date|null), motivo: sem_justa|indireta|pedido|acordo|justa,
   *  aviso: indenizado|trabalhado, diasSaldo (número ou null = automático), saldoPago (R$ comprovado), feriasGozadas (períodos completos já
   *  gozados e pagos) ou feriasPendentes (quantos períodos completos faltam), decimoAnoPago (R$ do 13º do ano da ruptura já pago), decimoAnterior: pago|nao_pago, fgtsDep: sim|nao|parte|naosei,
   *  fgtsMesesNP, fgtsComprovado (R$), fgtsOutroPedido (bool), multaFgts (bool), multa477 (bool), multa467 (bool), baseMulta467 (R$) } */
  /** 8.62 (pedido da usuária: "insalubridade, periculosidade, adicional noturno não têm reflexo? era para começar a ter — mais perto de um perito"):
   *  ad = { divisor (220), sm (salário mínimo), dsr (fração do DSR sobre parcelas variáveis, padrão 1/6),
   *         insal: { grau: 10|20|40, base: 'sm'|'piso', piso, pago }, peric: { pago }, noturno: { horas (relógio/mês), pago },
   *         he: [{ horas, pct (50|100), pago }] }.
   *  Pago na época → só integra a remuneração das verbas rescisórias. NÃO pago → pedido: principal dos meses (até 60, prescrição quinquenal)
   *  + DSR (horas extras e noturno) + reflexos em 13º, férias + 1/3, aviso, FGTS e multa. Insalubridade e periculosidade não se acumulam
   *  (CLT, art. 193, § 2º): fica a mais vantajosa. Insalubridade/periculosidade integram o valor da hora das extras e do noturno. */
  function adicionaisMensais(sal, ad) {
    if (!ad) return null;
    const div = +ad.divisor || 220, sm = +ad.sm || SALARIO_MINIMO, dsrF = ad.dsr === undefined ? 1 / 6 : +ad.dsr, itens = [], notas = [];
    let insal = 0, peric = 0;
    if (ad.insal && +ad.insal.grau) insal = (+ad.insal.grau / 100) * (ad.insal.base === 'piso' && +ad.insal.piso ? +ad.insal.piso : sm);
    if (ad.peric && ad.peric.on !== false && ad.peric.ativo) peric = 0.30 * sal;
    let fixo = null;
    if (insal && peric) { notas.push('Insalubridade e periculosidade não se acumulam (CLT, art. 193, § 2º): entrou só a mais vantajosa.'); if (peric >= insal) insal = 0; else peric = 0; }
    if (insal) fixo = { id: 'insal', rot: `Adicional de insalubridade (${+ad.insal.grau}%)`, conta: `${+ad.insal.grau}% × ${reais(ad.insal.base === 'piso' && +ad.insal.piso ? +ad.insal.piso : sm)} (${ad.insal.base === 'piso' ? 'piso da categoria' : 'salário mínimo — Súmula Vinculante 4'})`, mensal: insal, variavel: false, pago: !!ad.insal.pago };
    if (peric) fixo = { id: 'peric', rot: 'Adicional de periculosidade (30%)', conta: `30% × ${reais(sal)} (CLT, art. 193, § 1º)`, mensal: peric, variavel: false, pago: !!ad.peric.pago };
    if (fixo) itens.push(fixo);
    const vHora = (sal + (fixo ? fixo.mensal : 0)) / div;
    if (ad.noturno && +ad.noturno.horas > 0) { const fict = +ad.noturno.horas * 60 / 52.5;
      itens.push({ id: 'noturno', rot: 'Adicional noturno (20%)', conta: `${reais(vHora)}/h × 20% × ${fict.toFixed(1).replace('.', ',')} h (${+ad.noturno.horas} h de relógio com a hora reduzida de 52min30s — CLT, art. 73)`, mensal: vHora * 0.2 * fict, variavel: true, pago: !!ad.noturno.pago }); }
    (Array.isArray(ad.he) ? ad.he : []).forEach((x, k) => { if (!(+x.horas > 0)) return; const pc = +x.pct || 50;
      itens.push({ id: 'he' + k, rot: `Horas extras (${pc}%)`, conta: `${reais(vHora)}/h × ${(1 + pc / 100).toFixed(2).replace('.', ',')} × ${+x.horas} h/mês (divisor ${div}${fixo ? ', hora já com o adicional — Súmulas 132 e 139 do TST' : ''})`, mensal: vHora * (1 + pc / 100) * +x.horas, variavel: true, pago: !!x.pago }); });
    itens.forEach(x => { x.dsrMensal = x.variavel ? x.mensal * dsrF : 0; });
    return { itens, notas, dsrF, vHora, div };
  }
  // 8.97: 13º conta por MÊS CIVIL — fração de 15 dias ou mais no mês vale 1/12 (Lei 4.090/62, art. 1º, § 2º; Decreto 57.155/65, art. 1º, parág. único)
  const avos13 = (ini, fim) => { if (fim < ini) return 0; let n = 0, y = ini.getUTCFullYear(), m = ini.getUTCMonth();
    for (;;) { const a = data(y, m, 1), b = data(y, m + 1, 0); if (a > fim) break; const x = ini > a ? ini : a, z = fim < b ? fim : b; if ((z - x) / DIA + 1 >= 15) n++; m++; if (m > 11) { m = 0; y++; } }
    return Math.min(12, n); };
  // dias do mês da admissão pelo mês comercial de 30 (admitido no dia 11 = 20 dias; no dia 1 = mês cheio)
  const diasComerciais = d => d.getUTCDate() === 1 ? 30 : Math.max(1, 31 - d.getUTCDate());
  const tempoDeCasa = (a, b) => { const fimX = somaDias(b, 1), anos = anosCompletos(a, b), x = somaAnos(a, anos); let meses = 0; while (meses < 12 && somaMes(x, meses + 1) <= fimX) meses++;
    return { anos, meses, dias: Math.max(0, Math.round((fimX - somaMes(x, meses)) / DIA)) }; };
  const MOTIVOS = { sem_justa: 'Dispensa sem justa causa', indireta: 'Rescisão indireta (CLT, art. 483)', pedido: 'Pedido de demissão', acordo: 'Acordo (CLT, art. 484-A)', justa: 'Dispensa por justa causa' };
  const INSS_FAIXAS = [[1621.00, 0.075], [2902.84, 0.09], [4354.27, 0.12], [8475.55, 0.14]]; // 2026 (Portaria MPS/MF nº 13/2026)
  const inss = v => { let t = 0, ant = 0; for (const [lim, a] of INSS_FAIXAS) { if (v > ant) t += (Math.min(v, lim) - ant) * a; ant = lim; } return r2(t); };

  /** 8.97 (pedido da usuária, 15/12/2026: "a calculadora está muito falha", com o modelo de cálculo dela):
   *  - cada verba numa linha com o FGTS ao lado (Valor | FGTS), como os cálculos trabalhistas: o que vem do aviso prévio (13º, férias e 1/3
   *    sobre o aviso) fica em linhas próprias logo abaixo do aviso;
   *  - corrigido: quando a projeção do aviso passava para o ano seguinte, o 13º do ano da saída sumia (ficava "13º de 2027 (0/12)");
   *  - 13º por mês civil; FGTS do contrato pelos dias trabalhados (mês da admissão pelo mês comercial) e com o 1/3 das férias gozadas;
   *  - o que já foi pago (salário do mês, adiantamento do 13º, aviso não cumprido no pedido de demissão, outros, INSS se pedido) vai para DEDUÇÕES;
   *  - 8.98.1 (decisão da usuária, 15/12/2026): a multa de 40%/20% inclui o FGTS do aviso indenizado e do 13º sobre o aviso, como o FGTS
   *    Digital e o cálculo modelo dela. A nota avisa que o TST (Tema 255, OJ 42, II) entende que não incide — a empresa pode contestar. */
  function calcular(e) {
    const sal0 = +e.salario || 0;
    const ADM = adicionaisMensais(sal0, e.adicionais);
    // adicionais pagos na época integram a remuneração das verbas rescisórias (com o DSR das parcelas variáveis)
    const integra = ADM ? ADM.itens.filter(x => x.pago).reduce((t, x) => t + x.mensal + x.dsrMensal, 0) : 0;
    const sal = sal0, med = (+e.medias || 0) + integra, rem = sal + med;
    const adm = e.admissao, rup = e.ruptura, motivo = e.motivo;
    if (!(sal > 0) || !adm || !rup || rup < adm) throw new Error('Confira o salário e as datas de admissão e de demissão.');
    const indireta = motivo === 'indireta', semJusta = motivo === 'sem_justa' || indireta, justa = motivo === 'justa', pedido = motivo === 'pedido';
    const anos = anosCompletos(adm, rup);
    let diasAv = 0, avisoTrab = 0, diasAvValor = 0;
    const avisoTotal = diasAviso(anos);
    if (indireta || (motivo === 'sem_justa' && e.aviso !== 'trabalhado')) diasAv = avisoTotal;
    // 8.98: aviso TRABALHADO com mais de 30 dias (Lei 12.506): a empresa só pode exigir 30 dias de trabalho; os dias a mais são indenizados (TST)
    if (motivo === 'sem_justa' && e.aviso === 'trabalhado' && avisoTotal > 30) { avisoTrab = 30; diasAv = avisoTotal - 30; }
    diasAvValor = diasAv;
    // acordo: metade do VALOR do aviso (45 dias → 22,5 dias); a projeção usa os dias inteiros (CLT, art. 484-A, I, "a")
    if (motivo === 'acordo') { diasAv = Math.floor(avisoTotal / 2); diasAvValor = avisoTotal / 2; }
    const fim = diasAv ? somaDias(rup, diasAv) : rup; // término projetado (o aviso indenizado conta como tempo de serviço — OJ 82 e 83 da SDI-1)
    const L = [], X = [], F = [], C = [], D = [], notas = [];
    const r8 = v => r2(v * 0.08);
    const linha = (lista, rot, conta, valor, extra) => { const o = Object.assign({ rot, conta, valor: r2(valor) }, extra || {}); if (o.fgts === true) o.fgts = r8(o.valor); lista.push(o); return o; };

    // 1) Saldo de salário: dias do mês da saída (mês comercial de 30; saiu no último dia do mês = salário cheio)
    const ult = data(rup.getUTCFullYear(), rup.getUTCMonth() + 1, 0).getUTCDate();
    const mesmoMes = adm.getUTCFullYear() === rup.getUTCFullYear() && adm.getUTCMonth() === rup.getUTCMonth();
    let dsAuto = rup.getUTCDate() === ult ? 30 : Math.min(30, rup.getUTCDate());
    if (mesmoMes) dsAuto = Math.min(dsAuto, rup.getUTCDate() === ult && adm.getUTCDate() === 1 ? 30 : rup.getUTCDate() - adm.getUTCDate() + 1);
    const ds = e.diasSaldo === null || e.diasSaldo === undefined || e.diasSaldo === '' ? dsAuto : Math.max(0, Math.min(30, +e.diasSaldo));
    const oSaldo = ds > 0 ? linha(L, `Saldo de salário (${ds} dia${ds === 1 ? '' : 's'})`, `${reais(rem)} ÷ 30 × ${ds} dia${ds === 1 ? '' : 's'} trabalhado${ds === 1 ? '' : 's'} no mês da saída`, rem / 30 * ds, { id: 'saldo', fgts: true }) : null;

    // 2) 13º e férias: o que é devido até a saída (S) e o que a projeção do aviso acrescenta (P − S)
    const anoR = rup.getUTCFullYear(), dez = data(anoR, 11, 31), ini13 = adm > data(anoR, 0, 1) ? adm : data(anoR, 0, 1);
    const a13S = justa ? 0 : avos13(ini13, rup);
    const a13P = justa ? 0 : avos13(ini13, fim < dez ? fim : dez);
    const a13N = justa || fim <= dez ? 0 : avos13(data(anoR + 1, 0, 1), fim); // projeção que entra no ano seguinte
    const extra13 = a13P - a13S + a13N;
    const perS = anosCompletos(adm, rup), perP = anosCompletos(adm, fim);
    const iniIncS = somaAnos(adm, perS), afS = justa ? 0 : avos(iniIncS, rup);
    const afP = justa ? 0 : avos(somaAnos(adm, perP), fim);
    const extraF = justa ? 0 : Math.max(0, (12 * perP + afP) - (12 * perS + afS));

    // aviso prévio indenizado e o que ele projeta (linhas próprias, logo abaixo do aviso)
    if (diasAv) {
      const dTxt = String(diasAvValor).replace('.', ',');
      if (avisoTrab) linha(L, `Aviso prévio proporcional — ${diasAv} dias além dos 30 trabalhados (indenizados)`, `${reais(rem)} ÷ 30 × ${diasAv} dias · o aviso é de ${avisoTotal} dias (30 + 3 por ano completo de casa — Lei 12.506/2011); a empresa só pode exigir 30 dias de trabalho, os dias a mais são indenizados (TST) · o contrato é projetado até ${br(fim)}`, rem / 30 * diasAv, { id: 'aviso', fgts: true });
      else linha(L, `Aviso prévio indenizado (${dTxt} dias${motivo === 'acordo' ? ` — metade de ${avisoTotal}, art. 484-A` : ''})`, `${reais(rem)} ÷ 30 × ${dTxt} dias (30 + 3 por ano completo de casa — Lei 12.506/2011${motivo === 'acordo' ? `: ${avisoTotal} dias, metade no acordo` : ''}) · o contrato é projetado até ${br(fim)}`, rem / 30 * diasAvValor, { id: 'aviso', fgts: true });
      if (extra13 > 0) linha(L, `13º salário sobre o aviso (${extra13}/12 avos)`, `${reais(rem)} ÷ 12 × ${extra13}` + (a13N ? ` (${a13P - a13S ? `${a13P - a13S}/12 de ${anoR} e ` : ''}${a13N}/12 de ${anoR + 1}, pela projeção até ${br(fim)})` : ` (meses acrescentados pela projeção até ${br(fim)})`), rem / 12 * extra13, { id: 'av13', sub: true, fgts: true });
      if (extraF > 0) {
        linha(L, `Férias sobre o aviso (${extraF}/12 avos)`, `${reais(rem)} ÷ 12 × ${extraF} (meses acrescentados pela projeção até ${br(fim)}) · férias indenizadas não têm FGTS (OJ 195 da SDI-1)`, rem / 12 * extraF, { id: 'avfer', sub: true });
        linha(L, '1/3 de férias sobre o aviso', `${reais(rem / 12 * extraF)} ÷ 3`, rem / 12 * extraF / 3, { id: 'avterco', sub: true });
      }
    }
    // 13º salário do ano da saída
    const o13 = a13S > 0 ? linha(L, `13º salário de ${br(ini13)} a ${br(rup)} (${a13S}/12 avos)`, `${reais(rem)} ÷ 12 × ${a13S} (conta 1/12 cada mês civil com 15 dias ou mais de trabalho)`, rem / 12 * a13S, { id: '13', fgts: true }) : null;
    // férias de cada período aquisitivo COMPLETO não pago (em dobro se o prazo de concessão acabou antes da saída — CLT, art. 137)
    const pend = e.feriasPendentes === undefined || e.feriasPendentes === null || e.feriasPendentes === '' ? null : Math.max(0, Math.min(perS, parseInt(e.feriasPendentes, 10) || 0));
    const gozadas = pend !== null ? perS - pend : Math.max(0, Math.min(perS, parseInt(e.feriasGozadas, 10) || 0));
    // 8.49 (pedido da usuária: "foi paga a 1ª férias? a 2ª?"): feriasPagas = [true|false por período completo, na ordem]; sem a lista, vale o número
    const pagas = Array.isArray(e.feriasPagas) ? e.feriasPagas : null;
    const pagaK = k => pagas ? !!pagas[k] : k < gozadas;
    for (let k = 0; k < perS; k++) {
      if (pagaK(k)) continue;
      const ini = somaAnos(adm, k), fimP = somaDias(somaAnos(adm, k + 1), -1), fimConc = somaDias(somaAnos(adm, k + 2), -1);
      const dobro = fimConc < rup, f = dobro ? 2 : 1;
      linha(L, `Férias de ${br(ini)} a ${br(fimP)} (12/12 avos)${dobro ? ' — EM DOBRO' : ''}`, `${reais(rem)}${dobro ? ` × 2 (o prazo para dar as férias acabou em ${br(fimConc)} — CLT, art. 137)` : ' (período completo não pago)'}`, rem * f, { id: 'fv' + k });
      linha(L, `1/3 de férias de ${br(ini)} a ${br(fimP)}${dobro ? ' — em dobro' : ''}`, `${reais(rem)} ÷ 3${dobro ? ' × 2' : ''}`, rem / 3 * f, { id: 'fvt' + k, sub: true });
    }
    // férias proporcionais do período incompleto (justa causa: não há — Súmula 171 do TST; pedido de demissão: há — Súmula 261)
    if (afS > 0) {
      linha(L, `Férias de ${br(iniIncS)} a ${br(rup)} (${afS}/12 avos)`, `${reais(rem)} ÷ 12 × ${afS} (conta 1/12 cada mês do período aquisitivo com mais de 14 dias — CLT, art. 146)`, rem / 12 * afS, { id: 'fp' });
      linha(L, `1/3 de férias de ${br(iniIncS)} a ${br(rup)}`, `${reais(rem / 12 * afS)} ÷ 3`, rem / 12 * afS / 3, { id: 'fpt', sub: true });
    }
    const subtotal = r2(L.reduce((t, x) => t + x.valor, 0));

    // 3) parcelas anteriores não pagas (13º do ano passado), fora do subtotal das verbas rescisórias
    const anoAnt = anoR - 1;
    let o13ant = null;
    if (e.decimoAnterior === 'nao_pago' && adm <= data(anoAnt, 11, 31)) {
      const ini = adm > data(anoAnt, 0, 1) ? adm : data(anoAnt, 0, 1), a = avos13(ini, data(anoAnt, 11, 31));
      if (a) o13ant = linha(X, `13º salário de ${anoAnt} não pago — de ${br(ini)} a 31/12/${anoAnt} (${a}/12 avos)`, `${reais(rem)} ÷ 12 × ${a}` + (e.fgtsOutroPedido ? ' · FGTS já calculado em outro pedido (não soma)' : ''), rem / 12 * a, { fgts: true, fgtsFora: !!e.fgtsOutroPedido });
    }

    // 4) FGTS do contrato (meses ANTES do mês da saída; o mês da saída é o saldo de salário)
    const mesR = rup.getUTCMonth(), iniMesR = data(anoR, mesR, 1);
    const mesesAte = desde => desde >= iniMesR ? 0 : diasComerciais(desde) / 30 + ((anoR * 12 + mesR) - (desde.getUTCFullYear() * 12 + desde.getUTCMonth()) - 1);
    const baseDesde = desde => { // salários + 13ºs de anos anteriores pagos + 1/3 das férias gozadas, a partir de 'desde'
      const m = mesesAte(desde); let b13 = 0;
      for (let y = desde.getUTCFullYear(); y < anoR; y++) { if (y === anoAnt && o13ant) continue; b13 += rem / 12 * avos13(desde > data(y, 0, 1) ? desde : data(y, 0, 1), data(y, 11, 31)); }
      let nF = 0; for (let k = 0; k < perS; k++) if (pagaK(k) && somaDias(somaAnos(adm, k + 1), -1) >= desde) nF++;
      return { m, b13, nF, base: rem * m + b13 + rem / 3 * nF };
    };
    const bTot = baseDesde(adm), cinco = somaAnos(rup, -5), corta = adm < cinco, b5 = corta ? baseDesde(cinco) : bTot;
    const fgtsMensal = r2(bTot.base * 0.08), fgtsMensal5 = r2(b5.base * 0.08);
    const nM = v => v.toFixed(2).replace('.', ',').replace(/,00$/, '');
    const contaBase = b => `8% × (${reais(rem)} × ${nM(b.m)} ${b.m === 1 ? 'mês' : 'meses'}` + (b.b13 ? ` + 13ºs ${reais(b.b13)}` : '') + (b.nF ? ` + 1/3 de ${b.nF} férias gozada${b.nF > 1 ? 's' : ''}` : '') + ')' + (adm.getUTCDate() > 1 && b === bTot ? ` · mês da admissão com ${diasComerciais(adm)} dias` : '');
    const dep = e.fgtsDep || 'naosei', comprovado = +e.fgtsComprovado || 0;
    let aDepositar = 0, contaDep = contaBase(b5);
    if (dep === 'nao') aDepositar = fgtsMensal5 - comprovado;
    else if (dep === 'parte') {
      const mNP = Math.max(0, Math.min(Math.ceil(bTot.m), parseInt(e.fgtsMesesNP, 10) || 0));
      if (comprovado > 0) aDepositar = fgtsMensal5 - comprovado;
      else { aDepositar = rem * 0.08 * mNP * (1 + 1 / 12); contaDep = `8% × ${reais(rem)} × ${mNP} meses sem depósito × (1 + 1/12 do 13º)`; }
    } else if (comprovado > 0) aDepositar = fgtsMensal5 - comprovado;
    if (comprovado > 0) contaDep += ` − ${reais(comprovado)} já depositados (extrato)`;
    aDepositar = r2(Math.max(0, aDepositar));
    if (aDepositar > 0) linha(F, 'FGTS do contrato não depositado (estimativa sobre os salários)', contaDep + (corta ? ' · só os últimos 5 anos (STF, Tema 608)' : ''), aDepositar, { id: 'naodep', fora: !!e.fgtsOutroPedido });
    else if (fgtsMensal > 0) linha(C, 'FGTS do contrato — já depositado: conferir no extrato (não soma)', contaBase(bTot) + ' · entra na base da multa', fgtsMensal, { id: 'conf' });

    // 5) multa de 40% (20% no acordo) — só quando selecionada. Base = todo o FGTS do contrato + 8% do saldo + 8% do aviso indenizado
    //    + 8% do 13º sobre o aviso + 8% do 13º do ano (8.98.1, decisão da usuária: como o FGTS Digital; o TST, Tema 255, entende que o aviso não entra)
    const fS = oSaldo ? oSaldo.fgts : 0, f13 = o13 ? o13.fgts : 0, f13a = o13ant ? o13ant.fgts : 0;
    const oAv = L.find(x => x.id === 'aviso'), oAv13 = L.find(x => x.id === 'av13');
    const fAv = oAv && oAv.fgts ? oAv.fgts : 0, fAv13 = oAv13 && oAv13.fgts ? oAv13.fgts : 0;
    const fgtsContratual = r2(fgtsMensal + fS + fAv + fAv13 + f13 + f13a);
    const pct = semJusta ? 0.4 : motivo === 'acordo' ? 0.2 : 0;
    if (pct && e.multaFgts === true) linha(F, `Multa de ${pct * 100}% sobre o FGTS (${indireta ? 'rescisão indireta' : motivo === 'acordo' ? 'acordo' : 'dispensa sem justa causa'})`,
      `${pct * 100}% × ${reais(fgtsContratual)} (FGTS do contrato ${reais(fgtsMensal)}` + (fS ? ` + saldo ${reais(fS)}` : '') + (fAv ? ` + aviso ${reais(fAv)}` : '') + (fAv13 ? ` + 13º sobre o aviso ${reais(fAv13)}` : '') + (f13 ? ` + 13º ${reais(f13)}` : '') + (f13a ? ` + 13º de ${anoAnt} ${reais(f13a)}` : '') + ')' + (fAv || fAv13 ? '. Inclui o FGTS do aviso indenizado, como o FGTS Digital; o TST (Tema 255, OJ 42, II) entende que não incide — a empresa pode contestar' : ''), fgtsContratual * pct, { id: 'multa' });
    if (e.fgtsOutroPedido && aDepositar) notas.push(`FGTS do contrato não depositado (${reais(aDepositar)}) já está em outro pedido: aparece para conferência e NÃO entra no total.`);
    if (corta && (dep === 'nao' || dep === 'parte')) notas.push(`FGTS não depositado: só os últimos 5 anos antes da saída (desde ${br(cinco)}) — STF, Tema 608. A multa de 40% conta sobre o FGTS do contrato inteiro.`);

    // 6) 8.62 adicionais NÃO pagos: principal + DSR + reflexos (13º, férias + 1/3, aviso, FGTS e multa); FGTS e multa vão na coluna FGTS
    const A = [];
    if (ADM) {
      ADM.notas.forEach(n => notas.push(n));
      if (integra) notas.push(`Adicionais pagos na época (${ADM.itens.filter(x => x.pago).map(x => x.rot.replace(/ \(.*\)$/, '')).join(', ')}): ${reais(integra)}/mês entraram na remuneração das verbas rescisórias.`);
      const mesesContrato = Math.max(0, (rup - adm) / DIA / (365.25 / 12)), meses = Math.min(60, mesesContrato);
      const naoPagos = ADM.itens.filter(x => !x.pago);
      if (naoPagos.length) {
        const mTxt = meses.toFixed(1).replace('.', ',') + ' meses' + (mesesContrato > 60 ? ' (últimos 5 anos — prescrição quinquenal)' : '');
        naoPagos.forEach(x => {
          const princ = linha(A, `${x.rot} — não pago (${mTxt})`, `${x.conta} = ${reais(x.mensal)}/mês × ${mTxt}`, x.mensal * meses).valor;
          const dsr = x.variavel ? linha(A, `   reflexo no DSR`, `${reais(princ)} × ${(ADM.dsrF * 100).toFixed(2).replace('.', ',')}% (domingos e feriados — Súmula 172 do TST)`, princ * ADM.dsrF, { sub: true }).valor : 0;
          const base = princ + dsr, mensalC = x.mensal + x.dsrMensal;
          const r13 = linha(A, `   reflexo no 13º salário`, `${reais(base)} ÷ 12`, base / 12, { sub: true }).valor;
          linha(A, `   reflexo nas férias + 1/3`, `${reais(base)} ÷ 12 × 4/3`, base / 12 * 4 / 3, { sub: true });
          const rAv = diasAv ? linha(A, `   reflexo no aviso prévio (${String(diasAvValor).replace('.', ',')} dias)`, `${reais(mensalC)} ÷ 30 × ${String(diasAvValor).replace('.', ',')}`, mensalC / 30 * diasAvValor, { sub: true }).valor : 0;
          const bF = princ + dsr + r13 + rAv;
          linha(A, `   reflexo no FGTS (8%)`, `8% × ${reais(bF)} (principal + DSR + 13º + aviso; férias indenizadas não têm FGTS — OJ 195 da SDI-1)`, bF * 0.08, { sub: true, col: 'fgts' });
          if (pct && e.multaFgts === true) linha(A, `   reflexo na multa de ${pct * 100}% do FGTS`, `${pct * 100}% × 8% × ${reais(bF)} (principal + DSR + 13º + aviso)`, bF * 0.08 * pct, { sub: true, col: 'fgts' });
        });
        notas.push('Adicionais não pagos: valor mensal estimado pelo que foi informado (horas por mês, grau, base), multiplicado pelos meses do contrato até 5 anos. Um perito confere mês a mês (afastamentos, férias gozadas, variação das horas e reajustes).');
      }
    }
    const subAdic = r2(A.filter(x => x.col !== 'fgts').reduce((t, x) => t + x.valor, 0));
    const subAdicFgts = r2(A.filter(x => x.col === 'fgts').reduce((t, x) => t + x.valor, 0));

    // 7) multas dos arts. 477 e 467 da CLT — só se marcadas (dependem de pressupostos)
    const M = [];
    if (e.multa477 === true) M.push({ rot: 'Multa do art. 477, § 8º, da CLT (1 salário)', conta: '1 × ' + reais(sal) + ' — inclusão selecionada', valor: r2(sal), incluir: true });
    if (e.multa467 === true) {
      const base467 = Number(e.baseMulta467);
      if (!Number.isFinite(base467) || base467 <= 0) throw new Error('Informe a base das verbas rescisórias incontroversas para incluir a multa do art. 467.');
      M.push({ rot: 'Multa do art. 467 da CLT (50% da base incontroversa informada)', conta: '50% × ' + reais(base467) + ' — base informada, sem presumir o subtotal inteiro', valor: r2(base467 * 0.5), incluir: true });
    }
    const subMultas = r2(M.reduce((t, x) => t + x.valor, 0));
    const subAnt = r2(X.reduce((t, x) => t + x.valor, 0));

    // 8) DEDUÇÕES: só o que foi informado como pago/descontável
    const saldoPago = +e.saldoPago || 0, pago13 = +e.decimoAnoPago || 0, outros = +e.outrosDescontos || 0;
    if (saldoPago > 0) linha(D, 'Salário do mês da saída já pago', 'informado (pagamento comprovado)', saldoPago);
    if (pago13 > 0) linha(D, `Adiantamento do 13º salário de ${anoR} já pago`, 'informado · o FGTS dessa parte já foi depositado quando ele foi pago', pago13, { fgts: true });
    if (pedido && e.aviso === 'nao_cumprido') linha(D, 'Aviso prévio não cumprido pelo empregado (30 dias)', `${reais(rem)} ÷ 30 × 30 — a empresa pode descontar (CLT, art. 487, § 2º)`, rem);
    if (outros > 0) linha(D, 'Outros descontos informados', 'informado', outros);
    const somaInss = r2((oSaldo ? oSaldo.valor : 0)), b13Inss = r2((o13 ? o13.valor : 0) + (L.find(x => x.id === 'av13') || { valor: 0 }).valor);
    const inssConferencia = r2(inss(somaInss) + inss(b13Inss));
    if (e.inss === true) {
      if (somaInss) linha(D, 'INSS do empregado sobre o saldo de salário', `tabela progressiva de 2026 sobre ${reais(somaInss)}`, inss(somaInss));
      if (b13Inss) linha(D, 'INSS do empregado sobre o 13º salário', `tabela progressiva de 2026 sobre ${reais(b13Inss)} (o 13º é tributado à parte)`, inss(b13Inss));
    }
    const subDed = r2(D.reduce((t, x) => t + x.valor, 0)), subDedFgts = r2(D.reduce((t, x) => t + (x.fgts || 0), 0));
    const semInss = r2(D.filter(x => !/^INSS/.test(x.rot)).reduce((t, x) => t + x.valor, 0));
    if (semInss > rem + 0.005) notas.push(`Descontos acima de 1 mês de remuneração (${reais(rem)}): na rescisão a compensação fica limitada a esse valor (CLT, art. 477, § 5º).`);

    // 9) totais
    const fgtsVerbas = r2(L.reduce((t, x) => t + (x.fgts || 0), 0) + X.reduce((t, x) => t + (x.fgts && !x.fgtsFora ? x.fgts : 0), 0));
    const fgtsBruto = r2(fgtsVerbas + F.filter(x => !x.fora).reduce((t, x) => t + x.valor, 0) + subAdicFgts);
    const subFgts = r2(fgtsBruto - subDedFgts);
    const total = r2(subtotal + subAnt + subAdic + fgtsBruto + subMultas - subDed - subDedFgts);
    const temMulta = F.some(x => x.id === 'multa');
    const resumo = [['Verbas rescisórias', subtotal]];
    if (X.length) resumo.push([`13º salário de ${anoAnt} não pago`, subAnt]);
    if (A.length) resumo.push(['Adicionais e horas extras, com reflexos', subAdic]);
    resumo.push([temMulta ? `FGTS + multa de ${pct * 100}%` : 'FGTS', fgtsBruto]);
    if (M.length) resumo.push(['Multas dos arts. 477/467 da CLT', subMultas]);
    resumo.push(['Deduções', -r2(subDed + subDedFgts)]);
    return { indireta, motivo, motivoNome: MOTIVOS[motivo] || motivo, anos, tempo: tempoDeCasa(adm, rup), diasAv, diasAvValor, avisoTrab, avisoTotal, fim, rem, sal, med, admissao: adm, ruptura: rup,
      verbas: L, subtotal, fgtsVerbas, anteriores: X, subAnt, contratual: C, fgts: F, fgtsBruto, subFgts, multas: M, subMultas, adicionais: A, subAdic, subAdicFgts,
      deducoes: D, subDed, subDedFgts, resumo, total, fgtsContratual, fgtsMensal, pctMulta: pct, notas, inssConferencia, inssDescontado: e.inss === true, saldo: oSaldo ? oSaldo.valor : 0 };
  }
  /** períodos aquisitivos COMPLETOS até a saída (8.97: sem a projeção do aviso — o que a projeção completa entra em "férias sobre o aviso")
   *  — para a tela perguntar "foi paga?" de cada um. */
  function periodosFerias(e) {
    const adm = e.admissao, rup = e.ruptura;
    if (!adm || !rup || rup < adm) return [];
    const n = anosCompletos(adm, rup), out = [];
    for (let k = 0; k < n; k++) out.push({ ini: br(somaAnos(adm, k)), fim: br(somaDias(somaAnos(adm, k + 1), -1)) });
    return out;
  }
  raiz.RESCISAO = { calcular, periodosFerias, avos, avos13, diasAviso, anosCompletos, r2, adicionaisMensais, inss, SALARIO_MINIMO, MOTIVOS };
})(typeof window !== 'undefined' ? window : globalThis);
