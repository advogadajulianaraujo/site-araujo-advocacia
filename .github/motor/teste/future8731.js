// 8.73.1: quem mudou de apartamento no meio do mês não ganha 2 cobranças do mesmo mês (dados inventados).
const T = require('./teste.js'); const { C, assert } = T;
C.setConfig_('FUTURE_ENERGIA_SEMEADA', 'sim', 'teste'); C.setConfig_('FUTURE_REF_MIGRADO', 'sim', 'teste'); C.setConfig_('FUTURE_CAUCAO_821', 'sim', 'teste');
const un = C.tabela_('FutUnidades'), co = C.tabela_('FutCobrancas');
C.inserirLinha_(un, { id: 'AP 901', situacao: 'alugado', locatario: 'PESSOA QUE MUDOU', aluguel: '1000.00', taxas: '100.00', entrada: '2026-09-01' });
C.inserirLinha_(un, { id: 'AP 902', situacao: 'reforma', locatario: '', aluguel: '1000.00', taxas: '100.00', entrada: '2026-09-01' });
C.inserirLinha_(un, { id: 'AP 903', situacao: 'alugado', locatario: 'OUTRA PESSOA', aluguel: '900.00', taxas: '100.00', entrada: '2026-09-01' });
// a cobrança de novembro (vence 10/12) ficou no apartamento de antes
C.inserirLinha_(co, { id: 'FC1', unidade: 'AP 902', pessoa: 'PESSOA QUE MUDOU', competencia: '2026-12', vencimento: '2026-12-10', aluguel: '1000.00', taxas: '100.00', total: '1100.00', situacao: 'aberta', atualizado_por: 'Luis' });
const n = C.futureGerarCobrancas_('2026-12');
const doMes = C.tabela_('FutCobrancas').linhas.filter(c => c.competencia === '2026-12');
assert(!doMes.some(c => c.unidade === 'AP 901'), 'quem mudou no mês não ganha cobrança repetida no apartamento novo');
assert(doMes.some(c => c.unidade === 'AP 903'), 'os outros apartamentos continuam com a cobrança (' + n + ' nova)');
C.futureGerarCobrancas_('2027-01');
assert(C.tabela_('FutCobrancas').linhas.some(c => c.competencia === '2027-01' && c.unidade === 'AP 901'), 'no mês seguinte a cobrança sai no apartamento novo');
// 8.73.2: vencimento próprio do apartamento (dia 15)
C.inserirLinha_(un, { id: 'AP 904', situacao: 'alugado', locatario: 'PAGA DIA 15', aluguel: '1000.00', taxas: '100.00', entrada: '2026-09-01', dia_venc: '15' });
C.futureGerarCobrancas_('2027-02');
const c904 = C.tabela_('FutCobrancas').linhas.find(c => c.unidade === 'AP 904' && c.competencia === '2027-02');
assert(c904 && c904.vencimento === '2027-02-15', 'apartamento com dia 15: cobrança vence dia 15 (' + (c904 || {}).vencimento + ')');
assert(C.tabela_('FutCobrancas').linhas.find(c => c.unidade === 'AP 903' && c.competencia === '2027-02').vencimento === '2027-02-10', 'os outros continuam no dia do prédio');
// trocar o dia na ficha leva junto a cobrança em aberto
const adm = { usuario: 'admin', perfil: 'administrador', nome: 'Admin' };
C.futureSalvarUnidade_({ id: 'AP 903', dia_venc: '20' }, adm);
const c903 = C.tabela_('FutCobrancas').linhas.filter(c => c.unidade === 'AP 903' && !c.pago_em).map(c => c.vencimento);
assert(c903.every(v => v.slice(8) === '20' || v < '2026-12-01'), 'mudar o dia na ficha muda o vencimento das cobranças em aberto (' + c903.join(',') + ')');
console.log(process.exitCode ? 'FALHOU' : 'ok future8731');
