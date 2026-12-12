// 8.93: IA mais inteligente — escolhe o modelo Pro sozinho, pesquisa no Google com as fontes e cai para o Flash no plano gratuito.
// O Google é simulado (nenhum pedido sai daqui). Dados inventados.
const T = require('./teste.js'); const { C, assert } = T;
const admin = { usuario: 'admin', nome: 'Admin Teste', perfil: 'administrador' };
const P = C.PropertiesService.getScriptProperties();
P.setProperty('GEMINI_CHAVE', 'chave-de-teste-123456789012345');
const orig = C.UrlFetchApp;
let plano = 'gratuito', pedidos = [];
const resp = (c, o) => ({ getResponseCode: () => c, getContentText: () => typeof o === 'string' ? o : JSON.stringify(o) });
C.UrlFetchApp = Object.assign({}, orig, { fetch: (url, op) => {
  if (!/generativelanguage/.test(url)) return orig.fetch(url, op);
  if (/\/models\?/.test(url)) return resp(200, { models: ['gemini-2.5-pro', 'gemini-3.1-pro-preview', 'gemini-3.5-pro', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-embedding-001']
    .map(n => ({ name: 'models/' + n, supportedGenerationMethods: n.includes('embedding') ? ['embedContent'] : ['generateContent'] })) });
  const modelo = decodeURIComponent(/models\/([^:]+):/.exec(url)[1]), corpo = JSON.parse(op.payload);
  pedidos.push({ modelo, busca: !!corpo.tools, temp: corpo.generationConfig.temperature, pensar: (corpo.generationConfig.thinkingConfig || {}).thinkingLevel, sis: (corpo.systemInstruction || { parts: [{}] }).parts[0].text || '' });
  if (plano === 'gratuito' && (/-pro/.test(modelo) || corpo.tools)) return resp(429, { error: { code: 429, message: 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, model: ' + modelo, status: 'RESOURCE_EXHAUSTED' } });
  const c0 = { content: { parts: [{ text: 'pensando…', thought: true }, { text: '**Em resumo:** resposta de ' + modelo + '.\n## Fundamento legal\n- art. 3º da CLT' }] }, finishReason: 'STOP' };
  if (corpo.tools) c0.groundingMetadata = { webSearchQueries: ['súmula 331 tst'], groundingChunks: [{ web: { uri: 'https://vertexaisearch.example/redirect/1', title: 'tst.jus.br' } }, { web: { uri: 'https://vertexaisearch.example/redirect/2', title: 'planalto.gov.br' } }, { web: { uri: 'https://vertexaisearch.example/redirect/3', title: 'tst.jus.br' } }] };
  return resp(200, { candidates: [c0] });
} });
// 1) descobre os modelos: o Pro mais novo e estável, o Flash e o Lite
const m = C.modelosGemini_();
assert(m.pro === 'gemini-3.5-pro' && m.flash === 'gemini-3.5-flash' && m.lite === 'gemini-3.5-flash-lite', 'descobre sozinho o Pro mais novo (estável antes do preview), o Flash e o Lite: ' + JSON.stringify(m));
// 2) plano GRATUITO: Pro e pesquisa recusados → responde com o Flash, sem pesquisa, e avisa
pedidos = [];
let out = C.assistenteIA_({ pergunta: 'quais os requisitos do vínculo de emprego?', modo: 'juridico' }, admin);
assert(out.juridico && /resposta de gemini-3\.5-flash\b/.test(out.texto) && !/pensando/.test(out.texto), 'plano gratuito: responde pelo Flash (sem mostrar o "pensamento"): ' + out.texto.slice(0, 60));
assert(pedidos[0].modelo === 'gemini-3.5-pro' && pedidos[0].busca, 'tenta primeiro o Pro com a pesquisa no Google');
assert(out.ia && !out.ia.avancado && !out.ia.buscou && out.ia.aviso === 'plano_gratuito', 'a resposta diz que saiu no modo básico (plano gratuito)');
assert(P.getProperty('IA_PRO_SEMCOTA') && P.getProperty('IA_BUSCA_SEMCOTA'), 'anota que o Pro e a pesquisa não têm cota');
pedidos = [];
C.assistenteIA_({ pergunta: 'o que é litispendência?', modo: 'juridico' }, admin);
assert(pedidos.length === 1 && pedidos[0].modelo === 'gemini-3.5-flash' && !pedidos[0].busca, 'na pergunta seguinte já vai direto ao Flash (não perde tempo com o Pro recusado)');
// 3) plano PAGO: o teste do modo avançado limpa a anotação e confirma; a resposta vem do Pro com as fontes
plano = 'pago';
const cfg = C.configIA_({ testarAvancado: true }, admin);
assert(cfg.testeAvancado && cfg.testeAvancado.avancado && cfg.testeAvancado.buscou && cfg.testeAvancado.fontes === 2, 'Configurações › Testar o modo avançado: Pro + pesquisa ✓ ' + JSON.stringify(cfg.testeAvancado));
assert(cfg.juridico && cfg.juridico.usando === 'gemini-3.5-pro' && cfg.juridico.avancado && !cfg.juridico.semCotaPro, 'Configurações mostram o modelo avançado em uso');
pedidos = [];
out = C.assistenteIA_({ pergunta: 'quais os requisitos do vínculo de emprego?', modo: 'juridico' }, admin);
assert(/resposta de gemini-3\.5-pro/.test(out.texto) && out.ia.avancado && out.ia.buscou, 'plano pago: responde pelo Pro, pesquisando no Google');
assert(out.ia.fontes.length === 2 && out.ia.fontes[0].titulo === 'tst.jus.br' && /^https:/.test(out.ia.fontes[0].url), 'devolve as fontes consultadas (sem repetir)');
assert(pedidos[0].temp === undefined && pedidos[0].pensar === 'low', 'modelo 3+: sem temperatura fixa e com raciocínio "low"');
assert(/Só cite julgado que você encontrou na pesquisa/.test(pedidos[0].sis) && /nunca invente número de processo/i.test(pedidos[0].sis), 'com pesquisa: só cita julgado achado; a regra de nunca inventar continua');
pedidos = [];
C.assistenteIA_({ pergunta: 'quais os requisitos do vínculo de emprego?', modo: 'juridico', profundo: true }, admin);
assert(pedidos[0].pensar === 'high', '"Pensar com mais cuidado" pede raciocínio "high"');
// 4) desligar a pesquisa no Google
C.configIA_({ busca: false }, admin); pedidos = [];
out = C.assistenteIA_({ pergunta: 'o que é litispendência?', modo: 'juridico' }, admin);
assert(!pedidos[0].busca && out.ia.avancado && !out.ia.buscou, 'pesquisa desligada: Pro sem pesquisar');
C.configIA_({ busca: true }, admin);
// 5) os resumos de intimações continuam no modelo barato
pedidos = [];
const r = C.geminiTexto_([{ text: 'teste' }], { max: 100 });
assert(pedidos[0].modelo === C.modeloIA_() && !pedidos[0].busca, 'resumos e o resto continuam no modelo padrão (' + C.modeloIA_() + '), sem pesquisa');
// 6) Pro demorou demais (erro de tempo) → resposta pelo Flash
const f0 = C.UrlFetchApp.fetch; let vez = 0;
C.UrlFetchApp = Object.assign({}, C.UrlFetchApp, { fetch: (u, o) => { if (/-pro:/.test(u) && !vez++) throw new Error('Timeout: tempo esgotado'); return f0(u, o); } });
out = C.assistenteIA_({ pergunta: 'quais os requisitos do vínculo de emprego?', modo: 'juridico' }, admin);
assert(/resposta de gemini-3\.5-flash\b/.test(out.texto) && P.getProperty('IA_PRO_LENTO'), 'Pro demorou demais: responde pelo Flash e evita o Pro por 1 h');
console.log(process.exitCode ? 'COM FALHAS' : 'tudo certo');
