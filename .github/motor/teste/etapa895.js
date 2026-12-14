// 8.95: Biblioteca — prévia do documento (documentos.previa) com o MESMO preenchimento do "Gerar" (docContexto_), sem gravar nada.
// Dados INVENTADOS (o repositório é público).
const T = require('./teste.js'); const { C, assert } = T;
const admin = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };
const MARCA = /([cxv])([^]*)([^]*)/g;
const limpo = s => String(s).replace(MARCA, '$3');
const textoDe = doc => doc.linhas.map(l => l[1]).join('\n');

C.inserirLinha_(C.tabela_('Clientes'), { id: 'Cprev895', tipo: 'PF', nome: 'Joana Inventada da Silva', sexo: 'F', cpf_cnpj: '529.982.247-25', rg: '1.234.567',
  profissao: 'costureira', estado_civil: 'solteira', endereco: 'Rua das Flores, 10, Centro', cidade: 'Laguna', uf: 'SC', cep: '88790-000', telefone: '48 99999-0000',
  criado_em: new Date().toISOString() });

// 1) cliente + trabalhista + honorários percentuais: procuração, contrato, hipossuficiência, recibo
const pedido = { cliente_id: 'Cprev895', tipo_acao: 'trabalhista', modelos: ['procuracao', 'contrato', 'hipossuficiencia', 'recibo', 'contrato_previdenciario'],
  honorarios: { forma: 'percentual', percentual: '30' }, recibo: { valor: '1.500,00', referente: 'consulta' } };
const r = C.previaDocumento_(pedido, admin);
['procuracao', 'contrato', 'hipossuficiencia', 'recibo', 'contrato_previdenciario'].forEach(k => {
  const d = r.docs[k];
  assert(d && d.linhas.length > 3, k + ': a folha tem texto (' + (d && d.linhas.length) + ' linhas)');
  assert(!/\{\{/.test(textoDe(d)), k + ': nenhuma marca {{…}} sobrando');
  assert(!/§§REMOVER§§/.test(textoDe(d)), k + ': parágrafos removidos não aparecem');
});
const proc = textoDe(r.docs.procuracao);
assert(/JOANA INVENTADA DA SILVA/.test(limpo(proc)), 'procuração: nome do cliente');
assert(/cDo cadastro do cliente/.test(proc), 'procuração: o que veio do cadastro vem marcado (dourado na tela)');
assert(/xDas escolhas ao lado: tipo de ação/.test(proc), 'procuração: o tipo de ação vem marcado (azul na tela)');
assert(/Justiça do Trabalho/.test(limpo(proc)), 'procuração: poderes da área trabalhista');
assert(!/\(a\)/.test(limpo(proc).replace(/advogado\(a\)|o\(a\) advogad/gi, '')) || /brasileira/.test(limpo(proc)), 'procuração: gênero resolvido pela cliente (brasileira)');
assert(/30/.test(limpo(textoDe(r.docs.contrato))), 'contrato: cláusula de honorários com o percentual');
assert(/1\.500,00/.test(limpo(textoDe(r.docs.recibo))), 'recibo: valor informado');
assert(r.docs.procuracao.assina === true && r.docs.recibo.assina === false, 'quem o cliente assina vem indicado');
assert(r.docs.contrato.uma_folha === 'mini' && r.docs.procuracao.fonte === 'painel', 'contrato em uma folha; sem a cópia do Google, o texto do painel');
assert(Array.isArray(r.faltando) && r.faltando.length === 0, 'cadastro completo: nada faltando (' + r.faltando.join(', ') + ')');
assert(r.cliente && r.cliente.nome === 'Joana Inventada da Silva', 'devolve o cliente escolhido');

// 2) sem cliente: a folha sai com os lugares do cliente marcados
const s = C.previaDocumento_({ tipo_acao: 'civel', modelos: ['procuracao', 'residencia'] }, admin);
assert(/\[NOME DO CLIENTE\]/.test(limpo(textoDe(s.docs.procuracao))), 'sem cliente: [NOME DO CLIENTE] na folha');
assert(/vEntra quando escolher o cliente/.test(textoDe(s.docs.procuracao)), 'sem cliente: lugar marcado "entra quando escolher"');
assert(!/\{\{/.test(textoDe(s.docs.residencia)), 'sem cliente: nenhuma marca sobrando');
assert(s.cliente === null, 'sem cliente: cliente null');

// 3) o que falta vira aviso na prévia e ERRO no gerar (mesmas mensagens de antes)
const p3 = C.previaDocumento_({ cliente_id: 'Cprev895', modelos: ['procuracao', 'juntada'] }, admin);
assert(p3.avisos.some(a => /tipo de ação/.test(a)) && p3.avisos.some(a => /número do processo/.test(a)), 'prévia: avisos do tipo de ação e do número do processo');
assert(/\[nº do processo\]/.test(limpo(textoDe(p3.docs.juntada))), 'prévia da petição sem número: lugar do número marcado');
const M = k => C.MODELOS[k] || {};
let erro = '';
try { C.docContexto_({ modelos: ['procuracao'] }, admin, ['procuracao'], M, false); } catch (e) { erro = e.message; }
assert(/Escolha o cliente/.test(erro), 'gerar sem cliente: erro "Escolha o cliente"');
erro = '';
try { C.docContexto_({ cliente_id: 'Cprev895' }, admin, ['procuracao'], M, false); } catch (e) { erro = e.message; }
assert(/tipo de ação/.test(erro), 'gerar procuração sem tipo de ação: erro');
erro = '';
try { C.docContexto_({ cliente_id: 'Cprev895', tipo_acao: 'trabalhista' }, admin, ['juntada'], M, false); } catch (e) { erro = e.message; }
assert(/número do processo/.test(erro), 'gerar petição sem número: erro');
erro = '';
try { C.docContexto_({ cliente_id: 'Cprev895' }, admin, ['recibo'], M, false); } catch (e) { erro = e.message; }
assert(/valor recebido/.test(erro), 'gerar recibo sem valor: erro');
const X = C.docContexto_({ cliente_id: 'Cprev895', tipo_acao: 'trabalhista' }, admin, ['procuracao'], M, false);
assert(!//.test(JSON.stringify(X.valores)), 'gerar: valores SEM marcas de prévia (o Google Docs recebe texto limpo)');

// 4) promissórias: parcelado dá notas; texto do Google (ModelosTexto) tem prioridade
const pr = C.previaDocumento_({ cliente_id: 'Cprev895', modelos: ['promissoria'], honorarios: { forma: 'parcelado', valor_total: '3.000,00', parcelas: '6', primeiro_vencimento: '2027-01-10', dia_demais: '10' } }, admin);
assert(/promiss/i.test(limpo(textoDe(pr.docs.promissoria))) && /mais 2 nota/.test(textoDe(pr.docs.promissoria)), 'promissórias: 4 na prévia + "mais 2"');
C.inserirLinha_(C.tabela_('ModelosTexto'), { id: 'procuracao', nome: 'Procuração', doc_id: 'docX', atualizado: '2026-12-01T00:00:00Z', lido_em: '2026-12-14T10:00:00Z',
  linhas: JSON.stringify([['t', 'PROCURAÇÃO DO GOOGLE'], ['p', '**{{nome}}**, {{qualificacao_resto}}, nomeia {{c:o|a}} procurador(a).'], ['adv', '']]) });
const g = C.previaDocumento_({ cliente_id: 'Cprev895', tipo_acao: 'trabalhista', modelos: ['procuracao'] }, admin);
assert(g.docs.procuracao.fonte === 'google' && /PROCURAÇÃO DO GOOGLE/.test(textoDe(g.docs.procuracao)), 'texto da cópia do Google Docs tem prioridade');
assert(/JOANA INVENTADA DA SILVA/.test(limpo(textoDe(g.docs.procuracao))) && /nomeia a procurador/.test(limpo(textoDe(g.docs.procuracao))), 'cópia do Google: marcas e gênero trocados');
assert(g.docs.procuracao.linhas.some(l => l[0] === 'adv' && /\|/.test(l[1])), 'linha de assinatura do(a) advogado(a)');

// 5) modelo do escritório no Drive (colchetes)
C.inserirLinha_(C.tabela_('ModelosTexto'), { id: 'drive:abc', nome: '01. Declaração de teste', doc_id: 'abc', atualizado: 'x', lido_em: 'x',
  linhas: JSON.stringify([['t', 'DECLARAÇÃO'], ['p', 'Eu, [NOME COMPLETO DO(A) DECLARANTE], [NACIONALIDADE], [ESTADO CIVIL], [PROFISSÃO], CPF nº [NÚMERO], declaro.'], ['l', '[CIDADE/UF], [DATA].']]) });
const dv = C.previaDocumento_({ cliente_id: 'Cprev895', modelos: ['drive:abc'] }, admin);
const tdv = limpo(textoDe(dv.docs['drive:abc']));
assert(dv.docs['drive:abc'].drive && /JOANA|Joana/.test(tdv) && /costureira/.test(tdv) && /529\.982\.247-25/.test(tdv), 'modelo do Drive: colchetes do cliente preenchidos (' + tdv.split('\n')[1] + ')');
assert(/Tubarão/.test(tdv) && /de \d{4}\./.test(tdv), 'modelo do Drive: linha cidade e data (igual ao gerar)');

// 6) rota pelo servidor (leitura rápida) e permissão
const tok = T.logar('U2');
const rs = T.rodarServidor('documentos.previa', tok, { cliente_id: 'Cprev895', tipo_acao: 'trabalhista', modelos: ['procuracao'] });
assert(rs.ok !== false && rs.dados && rs.dados.docs && rs.dados.docs.procuracao, 'rota documentos.previa funciona para a equipe (estagiário)');
assert(C.LEITURAS_RAPIDAS['documentos.previa'], 'documentos.previa é leitura rápida (pode ir em lote)');

// 6b) robô copia o texto do Google Docs (linhasDoDoc_) e o e-mail do escritório
const ET = { PARAGRAPH: 'P', LIST_ITEM: 'L', PAGE_BREAK: 'PB', TABLE: 'T', TEXT: 'X' }, HA = { CENTER: 'C', JUSTIFY: 'J', LEFT: 'E' };
const par = (t, al, negritos) => ({ getType: () => ET.PARAGRAPH, asParagraph() { return this; }, getNumChildren: () => 1, getChild: () => ({ getType: () => ET.TEXT }),
  getText: () => t, getAlignment: () => al,
  editAsText: () => { const cortes = [0]; (negritos || []).forEach(([i, f]) => { cortes.push(i, f); }); const idx = [...new Set(cortes.filter(x => x < t.length))].sort((x, y) => x - y);
    return { getTextAttributeIndices: () => idx, isBold: i => (negritos || []).some(([a1, f]) => i >= a1 && i < f) }; } });
const corpoFalso = [par('PROCURAÇÃO', HA.CENTER, [[0, 10]]), par('{{nome}}, {{qualificacao_resto}}, nomeia.', HA.JUSTIFY, [[0, 8]]),
  { getType: () => ET.TABLE }, par('', HA.LEFT), par('________________________', HA.CENTER), par('{{nome}}', HA.CENTER, [[0, 8]]), par('OUTORGANTE', HA.CENTER)];
const docsLidos = [];
C.DocumentApp = { HorizontalAlignment: HA, ElementType: ET, openById: id => { docsLidos.push(id); return { getBody: () => ({ getNumChildren: () => corpoFalso.length, getChild: i => corpoFalso[i] }) }; } };
C.DriveApp = { getFileById: () => ({ getLastUpdated: () => new Date('2026-12-01T10:00:00Z') }) };
const modDriveOrig = C.modelosDrive_;
C.modelosDrive_ = () => { throw new Error('pasta fora do ar'); };
C.comTrava_(() => C.setConfig_('MODELO8_PROCURACAO_ID', 'docP'));
const sinc = C.modelosTextoSinc_(true);
assert(sinc.lidos === 1 && docsLidos[0] === 'docP', 'robô leu o modelo do Google Docs da procuração (' + JSON.stringify(sinc) + ')');
const rowP = C.tabela_('ModelosTexto').linhas.find(x => x.id === 'procuracao');
const ls = JSON.parse(rowP.linhas);
assert(ls[0][0] === 't' && ls[0][1] === 'PROCURAÇÃO' && ls[1][0] === 'p' && ls[1][1].startsWith('**{{nome}}**,') && ls[2][0] === 'linha' && ls[3][0] === 'c', 'linhas do Docs: título, parágrafo com negrito, linha da assinatura e nome centralizado (' + JSON.stringify(ls) + ')');
assert(C.tabela_('ModelosTexto').linhas.some(x => x.id === 'drive:abc' && !x._apagada), 'pasta do escritório fora do ar: a cópia dos modelos do Drive NÃO é apagada');
assert(C.config_('ESCRITORIO_EMAIL') === 'dono@exemplo.test', 'e-mail do escritório guardado na Config (a prévia no navegador usa)');
assert(C.modelosTextoSinc_(false) === 0, 'de novo antes de 6 h: não lê');
docsLidos.length = 0; C.PropertiesService.getScriptProperties().deleteProperty('MODELOS_TEXTO_EM');
const s2 = C.modelosTextoSinc_(false);
assert(s2.lidos === 0 && !docsLidos.length, 'modelo sem mudança no Drive não é lido de novo');
C.modelosDrive_ = modDriveOrig;
C.comTrava_(() => C.atualizarLinha_(C.tabela_('ModelosTexto'), C.tabela_('ModelosTexto').linhas.find(x => x.id === 'procuracao'),
  { linhas: JSON.stringify([['t', 'PROCURAÇÃO DO GOOGLE'], ['p', '**{{nome}}**, {{qualificacao_resto}}, nomeia {{c:o|a}} procurador(a).'], ['adv', '']]) }));

// 7) no navegador (motor) = igual ao Apps Script, para os 4 perfis
const S = T.S;
C.copiarParaSupabase_(240000, true);
(async () => {
  const pedidos = [{ cliente_id: 'Cprev895', tipo_acao: 'trabalhista', modelos: ['procuracao', 'contrato', 'hipossuficiencia', 'drive:abc'], honorarios: { forma: 'percentual', percentual: '30' } },
    { tipo_acao: 'civel', modelos: ['procuracao', 'residencia', 'lgpd'] },
    { cliente_id: 'Cprev895', modelos: ['contrato'], honorarios: { forma: 'cadastrado' } }];
  for (const [uid, ver, nome] of [['U1', '0', 'administrador'], ['U2', '0', 'estagiário'], ['U3', '2', 'RH'], ['U4', '0', 'advogada']]) {
    const tk = T.logar(uid, ver), B = S.criarNavegador();
    B.PAINEL_BANCO.configurar(async (a, d) => { const x = T.rodarServidor(a, tk, d); if (!x.ok) throw new Error(x.erro); return x.dados; });
    await B.PAINEL_BANCO.iniciar();
    let iguais = 0, voltou = 0;
    for (const d of pedidos) {
      const srv = T.rodarServidor('documentos.previa', tk, d);
      let nav = null; try { nav = await B.PAINEL_BANCO.ler('documentos.previa', d); } catch (e) { voltou++; console.log('   ↩', nome, 'volta ao Google:', String(e.message).slice(0, 90)); continue; }
      const a = JSON.stringify(nav), b = JSON.stringify(srv.dados);
      if (a === b) iguais++; else { let i = 0; while (a[i] === b[i]) i++; assert(false, nome + ': prévia no navegador diferente do Apps Script … ' + a.slice(i - 80, i + 120) + ' ×× ' + b.slice(i - 80, i + 120)); }
    }
    assert(iguais + voltou === pedidos.length && iguais >= 2, nome + ': prévia calculada no navegador (' + iguais + ' iguais, ' + voltou + ' no Google)');
  }
  console.log(process.exitCode ? 'FALHOU' : 'etapa895: tudo certo');
})().catch(e => { console.log('ERRO', e); process.exitCode = 1; });
