/* GERADO por .github/motor/gerar.mjs a partir de painel-backend/Code.gs 8.102.0 — NÃO EDITE À MÃO.
   O navegador faz as mesmas contas do Apps Script com os dados lidos do Supabase. Gravar, serviços do Google ou tabela não
   liberada param a conta e a tela volta a ser pedida ao Apps Script (painel/banco.js). */
(function () {
var MOTOR_VERSAO = '8.102.0';
var AMB = null; // ambiente da vez (banco.js): { tabela(nome), config(chave), parar(motivo) }
function foraDoNavegador_(o) { var e = new Error('fora do navegador: ' + o); e.motor = true; if (AMB) AMB.parar(o); throw e; }
function servico_(nome) { return new Proxy({}, { get: function (_, p) { if (nome === 'Utilities' && UTIL_[p]) return UTIL_[p]; if (nome === 'Logger') return function () {}; return foraDoNavegador_(nome + '.' + String(p)); } }); }
var UTIL_ = {
  formatDate: function (d, tz, fmt) { return formatarData_(d, tz, fmt); },
  DigestAlgorithm: {}, Charset: {}
};
var SpreadsheetApp = servico_('SpreadsheetApp');
var DriveApp = servico_('DriveApp');
var CalendarApp = servico_('CalendarApp');
var GmailApp = servico_('GmailApp');
var MailApp = servico_('MailApp');
var UrlFetchApp = servico_('UrlFetchApp');
var DocumentApp = servico_('DocumentApp');
var LockService = servico_('LockService');
var ScriptApp = servico_('ScriptApp');
var PropertiesService = servico_('PropertiesService');
var CacheService = servico_('CacheService');
var Utilities = servico_('Utilities');
var Session = servico_('Session');
var ContentService = servico_('ContentService');
var HtmlService = servico_('HtmlService');
var Logger = servico_('Logger');
var Drive = servico_('Drive');
var Calendar = servico_('Calendar');
var XmlService = servico_('XmlService');
var Charts = servico_('Charts');
var DIAS_SEMANA_ = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
var MESES_ = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/* 8.72 velocidade: criar um Intl.DateTimeFormat é caro (era um por data: 250 ms só na tela de Intimações). Agora um formatador por
   fuso, guardado, e as partes de cada instante lembradas (até 20 mil). */
var FMT_DATA_ = {}, PARTES_DATA_ = new Map();
function partesData_(d, tz) {
  tz = tz || 'America/Sao_Paulo';
  var k = tz + '|' + d.getTime(), p = PARTES_DATA_.get(k);
  if (p) return p;
  var f = FMT_DATA_[tz] || (FMT_DATA_[tz] = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' }));
  p = {}; f.formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
  if (PARTES_DATA_.size > 20000) PARTES_DATA_.clear();
  PARTES_DATA_.set(k, p);
  return p;
}
function formatarData_(d, tz, fmt) {
  d = d instanceof Date ? d : new Date(d);
  var p = partesData_(d, tz);
  var dow = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  return String(fmt).replace(/'([^']*)'|yyyy|yy|MMMM|MM|M|dd|d|HH|H|mm|ss|EEEE|EEE|E|u|Z|X+/g, function (t, lit) {
    if (lit !== undefined) return lit;
    switch (t) {
      case 'yyyy': return p.year; case 'yy': return p.year.slice(2); case 'MMMM': return MESES_[+p.month - 1]; case 'MM': return p.month; case 'M': return String(+p.month);
      case 'dd': return p.day; case 'd': return String(+p.day); case 'HH': return p.hour; case 'H': return String(+p.hour); case 'mm': return p.minute; case 'ss': return p.second;
      case 'EEEE': return DIAS_SEMANA_[dow]; case 'EEE': case 'E': return DIAS_SEMANA_[dow].slice(0, 3); case 'u': return String(dow === 0 ? 7 : dow);
      default: return foraDoNavegador_('formato de data ' + t);
    }
  });
}
// leitura (Supabase, via banco.js) e gravação (proibida aqui)
function tabela_(nome) { return AMB.tabela(nome); }
function lerTabela_(nome) { return AMB.tabela(nome); }
// leitura direta de uma aba (ex.: o Log no relatório da semana): planilha "de mentira" montada com as linhas do banco, só para ler
function aba_(nome) {
  var t = AMB.tabela(nome), porN = {}, ult = 1;
  t.linhas.forEach(function (l) { porN[l._linha] = l; if (l._linha > ult) ult = l._linha; });
  var soLer = function (o, nomeObj) { return new Proxy(o, { get: function (x, p) { return p in x ? x[p] : foraDoNavegador_(nomeObj + '.' + String(p)); } }); };
  return soLer({
    getName: function () { return nome; }, getLastRow: function () { return ult; },
    getRange: function (r, c, nr, nc) {
      nr = nr || 1; nc = nc || 1;
      var ler = function () { var o = []; for (var i = 0; i < nr; i++) { var l = porN[r + i], x = []; for (var j = 0; j < nc; j++) { var k = t.cab[c - 1 + j]; x.push(r + i === 1 ? (k || '') : l && k ? l[k] : ''); } o.push(x); } return o; };
      return soLer({ getDisplayValues: ler, getValues: ler }, 'planilha');
    }
  }, 'planilha');
}
function config_(chave) { return AMB.config(chave); }
function inserirLinha_() { return foraDoNavegador_('gravar'); }
function atualizarLinha_(tab, linha, mud) { if (linha && linha._novo) return; return foraDoNavegador_('gravar'); }
function apagarLinha_() { return foraDoNavegador_('gravar'); }
function gravarLote_() { return foraDoNavegador_('gravar'); }
function regravarMudadas_() { return foraDoNavegador_('gravar'); }
function gravarVarias_() { return foraDoNavegador_('gravar'); }
function setConfig_() { return foraDoNavegador_('gravar'); }
function marcarMudanca_() { return foraDoNavegador_('gravar'); }
function comTrava_(fn) { return fn(); } // só leitura passa; se a função tentar gravar, os helpers acima param a conta
function registrar_() { /* o registro é só do servidor */ }
function asaasChave_() { return AMB.asaas ? 'ligado' : ''; }
function semGoogle_() { return true; } // 8.35: a agenda vem da cópia (AgendaEventos)
function ultimasLinhasLog_(n) { var sh = aba_('Log'), ult = sh.getLastRow(), q = Math.min(Math.max(ult - 1, 0), n); return q ? sh.getRange(ult - q + 1, 1, q, 4).getDisplayValues() : []; }
var MEMO_LEITURA = null;
var VERSAO = '8.102.0';

var PERFIS = {
  administrador: { nome: 'Administrador', financeiro: true, usuarios: true, conferePrazos: true },
  advogada: { nome: 'Advogada', financeiro: false, usuarios: false, conferePrazos: true },
  secretario: { nome: 'Secretário', financeiro: false, usuarios: false, conferePrazos: false },
  estagiario: { nome: 'Estagiário', financeiro: false, usuarios: false, conferePrazos: false },
  // RH: vê tudo, menos Usuários; entra no Financeiro, mas os valores chegam apagados (o servidor nem envia)
  // RH (8.4.6, pedido da usuária): usa tudo, inclusive o Financeiro (lança, dá baixa, PIX, despesas, contratos); não vê Relatórios,
  // Usuários nem os TOTAIS "a receber" (os números do topo do Financeiro e a tela "A receber por cliente").
  rh: { nome: 'RH', financeiro: true, usuarios: false, conferePrazos: false, ocultarValores: true }
};

/* Campos de dinheiro que o perfil RH não recebe. */
var CAMPOS_VALOR = /^(valor|valor_[a-z_]+|total|totais_valor|recebido|saldo|atrasado|honorarios|repasse_cliente|valor_bruto|aReceber30|recebidoMes|entradas|saidas|saldo_previsto|mesEntradas|mesSaidas|proximos30|pago|percentual)$/;
function semValores_(x) {
  if (Array.isArray(x)) return x.map(semValores_);
  if (x && typeof x === 'object') {
    var o = {};
    Object.keys(x).forEach(function (k) {
      if (CAMPOS_VALOR.test(k) && (typeof x[k] === 'number' || typeof x[k] === 'string' || x[k] === null)) o[k] = null;
      else if ((k === 'entradas' || k === 'saidas') && Array.isArray(x[k])) o[k] = x[k].map(function () { return null; });
      else o[k] = semValores_(x[k]);
    });
    return o;
  }
  return x;
}
/** O que o RH não vê: só os totais a receber. Cada parcela, honorário, PIX e despesa continua visível para ele trabalhar. */
function valoresDoPerfil_(acao, res, perfil) {
  if (!PERFIS[perfil] || !PERFIS[perfil].ocultarValores || !res || typeof res !== 'object') return res;
  if (acao === 'fin.areceber' || acao === 'fin.painel') return semValores_(res);
  if (acao === 'fin.resumo') { var o = Object.assign({}, res); o.totais = semValores_(res.totais); o.faixas = semValores_(res.faixas); o.mes = null; if (res.emAcao) o.emAcao = { clientes: res.emAcao.clientes, parcelas: res.emAcao.parcelas, valor: null, ids: res.emAcao.ids || [] }; o.agenda = (res.agenda || []).map(function (a) { return { dia: a.dia, qtd: a.qtd, valor: null }; }); return o; }
  return res;
}
var ESQUEMA = {
  Config: ['chave', 'valor', 'descricao'],
  // 8.55: pedidos administrativos no INSS, comissões de indicação, explicações ao cliente (IA) e horas trabalhadas
  Inss: ['id', 'cliente_id', 'cliente_nome', 'beneficio', 'protocolo', 'der', 'nb', 'etapa', 'etapa_em', 'responsavel', 'pericia_data', 'pericia_hora', 'pericia_local', 'exigencia', 'exigencia_prazo',
    'resultado_em', 'motivo', 'valor_beneficio', 'dib', 'recurso_prazo', 'processo_id', 'honorario_id', 'assinatura_id', 'historico', 'observacoes', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por'],
  Comissoes: ['id', 'cliente_id', 'cliente_nome', 'indicador', 'parcela_id', 'honorario_id', 'base', 'pct', 'valor', 'situacao', 'gerada_em', 'paga_em', 'paga_por', 'despesa_id', 'observacoes'],
  Explicacoes: ['id', 'chave', 'cliente_id', 'processo_id', 'numero', 'andamento', 'dia', 'texto', 'situacao', 'criado_em', 'criado_por', 'enviado_em', 'enviado_por', 'canal'],
  ModelosTexto: ['id', 'nome', 'doc_id', 'atualizado', 'lido_em', 'linhas'], // 8.95: texto dos modelos do Google Docs para a prévia da Biblioteca (id = chave do modelo)
  Procuradores: ['id', 'numero', 'papel', 'nome', 'polo', 'partes', 'fonte', 'em'], // 8.74: de qual parte a Dra. é a advogada em cada processo (id = número)
  ResumosIA: ['id', 'processo_id', 'numero', 'cliente_id', 'texto', 'base', 'criado_em', 'por'], // 8.62: "A IA explica" de cada processo (id = processo)
  Horas: ['id', 'usuario', 'inicio', 'fim', 'minutos', 'dia', 'cliente_id', 'processo_id', 'numero', 'descricao', 'faturavel', 'valor_hora', 'faturado_em', 'fatura_id', 'criado_em'],
  Usuarios: ['id', 'usuario', 'nome', 'perfil', 'hash', 'salt', 'ativo', 'tentativas', 'bloqueado_ate', 'criado_em', 'ultimo_acesso', 'sessao_versao', 'email', 'resumo_email', 'avisos'],
  ObsArquivo: ['id', 'cliente_id', 'texto', 'arquivado_em'],
  Clientes: ['id', 'tipo', 'nome', 'cpf_cnpj', 'rg', 'nascimento', 'estado_civil', 'profissao', 'representante',
    'cep', 'endereco', 'cidade', 'uf', 'telefone', 'email', 'origem', 'area', 'pasta_id', 'pasta_url',
    'observacoes', 'situacao', 'criado_em', 'atualizado_em', 'atualizado_por', 'tipo_acao', 'resumo_caso', 'providencias', 'genero',
    'acesso_hash', 'acesso_criado_em', 'como_conheceu', 'asaas_id', 'bairro',
    'indicado_por', 'indicacao_pct', 'indicacao_base', 'indicacao_em', 'ctps', 'pis', 'cnh', 'nome_pai', 'nome_mae', 'naturalidade', 'banco', 'agencia', 'conta', 'pix', 'falecido', 'obito_em'], // 8.53: bairro em coluna própria (PJe pede)
  Processos: ['id', 'cliente_id', 'cliente_nome', 'numero', 'tribunal', 'sistema', 'orgao', 'area', 'polo',
    'parte_contraria', 'proximo_ato', 'proximo_ato_data', 'status', 'observacoes', 'origem', 'criado_em',
    'atualizado_em', 'atualizado_por', 'ultimo_movimento', 'ultimo_movimento_em', 'classe', 'andamentos', 'datajud_em', 'fase', 'fase_auto', 'responsavel', 'avisado_mov_em', 'fluxo_fase', 'inicial_feita_em', 'inicial_feita_por', 'inicial_enviada_em', 'docs_ok', 'docs_ok_em', 'docs_ok_por', 'acordo_tent', 'acordo_tent_em', 'acordo_tent_por', 'pasta_url', 'coautores', 'encerrado_como', 'aguarda', 'aguarda_em', 'aguarda_por'],
  Intimacoes: ['id', 'chave', 'fonte', 'recebido_em', 'numero', 'tribunal', 'movimento', 'evento', 'texto',
    'partes_cliente', 'processo_id', 'prazo_id', 'criado_em', 'resumo_ia', 'terminada_por', 'terminada_em', 'ok_por', 'ok_em',
    'ia_dados', 'ia_tentativas', 'ia_erro', 'ia_proxima', 'gmail_id', 'gmail_lido_em', 'gmail_apagado_em', 'tratada_em', 'tratada_por', 'tratamento', 'djen'], // 8.80: campos do DJEN (destinatários, advogados, link, classe, situação) // 8.55: caixa de entrada (tratar/descartar) // 8.48: aviso aberto/apagado no Gmail; 8.42: fila persistente da IA (dados estruturados, tentativas, erro, próxima tentativa)
  Prazos: ['id', 'processo_id', 'numero', 'intimacao_id', 'descricao', 'dias', 'contagem', 'ciencia', 'ciencia_tipo',
    'fatal', 'situacao', 'conferido_por', 'conferido_em', 'origem', 'observacoes', 'criado_em', 'atualizado_em', 'atualizado_por',
    'cumprido_por', 'cumprido_em', 'responsavel', 'etapa', 'resumo_ia', 'ok_por', 'ok_em', 'agenda_id', 'agenda_data', 'conferido_fonte', 'alerta_dias', 'etiqueta'], // 8.55: alerta X dias antes + etiqueta
  Honorarios: ['id', 'cliente_id', 'processo_id', 'tipo', 'descricao', 'valor_total', 'percentual', 'valor_mensal',
    'dia_vencimento', 'inicio', 'situacao', 'observacoes', 'origem', 'criado_em', 'atualizado_em', 'atualizado_por'],
  Parcelas: ['id', 'honorario_id', 'cliente_id', 'numero', 'vencimento', 'valor', 'pago_em', 'valor_pago', 'forma',
    'cobranca', 'mensagem_em', 'acao_processo_id', 'observacoes', 'criado_em', 'atualizado_em', 'atualizado_por', 'recibo_url', 'asaas_id', 'asaas_link', 'asaas_status'],
  Recebimentos: ['id', 'honorario_id', 'processo_id', 'data', 'valor_bruto', 'percentual', 'honorarios', 'repasse_cliente',
    'repassado_em', 'observacoes', 'criado_em', 'criado_por'],
  Audiencias: ['chave', 'numero', 'data', 'hora', 'tipo', 'modo', 'link', 'testemunhas', 'obs', 'ciente_em', 'ciente_por', 'aviso_semana_em', 'aviso_semana_por',
    'aviso_vespera_em', 'aviso_vespera_por', 'aviso_dia_em', 'aviso_dia_por', 'criado_em', 'atualizado_em', 'atualizado_por', 'visto_em', 'aviso_nova_em', 'aviso_nova_por', 'acordo', 'preparo', 'forum', 'sala', 'quem_faz'],
  Eventos: ['chave', 'tipo', 'numero', 'data', 'hora', 'agenda', 'evento_id', 'prazo_id', 'criado_em', 'avisado_em', 'avisado_por', 'avisado_dia_em', 'avisado_dia_por'],
  Feriados: ['data', 'descricao', 'abrangencia'],
  Log: ['quando', 'usuario', 'acao', 'detalhe'],
  LogArquivo: ['quando', 'usuario', 'acao', 'detalhe'],
  Leads: ['id', 'criado_em', 'nome', 'telefone', 'email', 'area', 'assunto', 'canal', 'etapa', 'valor_estimado', 'responsavel', 'proxima_acao', 'proxima_data',
    'temperatura', 'consulta_em', 'indicado_por', 'observacoes', 'motivo_perda', 'cliente_id', 'contato_id', 'proposta_url', 'historico', 'primeiro_contato_em',
    'ganho_em', 'perdido_em', 'criado_por', 'atualizado_em', 'atualizado_por', 'cadastro_token', 'cadastro_ate', 'cadastro_em'],
  Transcricoes: ['id', 'criado_em', 'criado_por', 'tipo', 'titulo', 'cliente_id', 'processo_id', 'data_ato', 'fonte', 'doc_url', 'resumo_cliente', 'resumo_equipe',
    'documentos', 'publicado', 'publicado_em'],
  Padroes: ['id', 'grupo', 'titulo', 'texto', 'ordem', 'atualizado_em', 'atualizado_por'],
  Conversas: ['id', 'telefone', 'nome', 'cliente_id', 'lead_id', 'estado', 'ultima_em', 'ultima_msg', 'nao_lidas', 'atendente', 'pausado_ate', 'criado_em', 'resumo', 'dados', 'ultima_cliente_em'],
  Avisos: ['chave', 'tipo', 'ref', 'em', 'por'],
  IaAprendizado: ['chave', 'ato', 'titulo', 'aceitas', 'rejeitadas', 'atualizado_em'], // 8.55: 👍/👎 nas sugestões de tratamento
  Chat: ['id', 'sala', 'de', 'texto', 'em', 'apagado', 'tipo', 'arquivo', 'arquivo_nome', 'arquivo_tam', 'arquivo_tipo', 'duracao', 'resposta'], // 8.53: áudio/anexo (Storage 'chat') e resposta // 8.39: chat da equipe (sala "geral" ou "dm:<usuário>|<usuário>")
  ChatLidos: ['id', 'usuario', 'sala', 'em'],          // até onde cada pessoa leu cada sala (id = usuário|sala)
  AgendaEventos: ['id', 'mes', 'agenda', 'ev_id', 'titulo', 'local', 'descricao', 'dia_todo', 'inicio', 'fim', 'dia'], // 8.35: cópia do Google Agenda
  Mensagens: ['id', 'conversa_id', 'quando', 'direcao', 'tipo', 'texto', 'wa_id', 'autor'],
  Assinaturas: ['id', 'cliente_id', 'cliente_nome', 'documentos', 'tipo_acao', 'parte_contraria', 'gerado_em', 'gerado_por', 'situacao', 'assinado_em', 'assinado_por',
    'processo_id', 'lembretes', 'lembrete_em', 'pasta_url', 'honorarios', 'honorarios_lancados'],
  PastasConferir: ['pasta', 'pasta_url', 'motivo', 'clientes_possiveis'],
  Advogados: ['id', 'nome', 'oab', 'uf', 'tratamento', 'email', 'telefone', 'ativo', 'padrao', 'criado_em'],
  Tarefas: ['id', 'titulo', 'descricao', 'responsavel', 'processo_id', 'numero', 'cliente_id', 'vence_em', 'etapa', 'peso', 'situacao',
    'concluida_por', 'concluida_em', 'historico', 'criado_em', 'criado_por', 'atualizado_em', 'atualizado_por',
    'prioridade', 'checklist', 'repetir', 'ok_por', 'ok_em', 'categoria', 'revisor'], // 8.53: tipo da tarefa (como no ADVBOX) // 8.92: quem revisa antes de concluir
  Contatos: ['id', 'criado_em', 'nome', 'telefone', 'assunto', 'horario', 'pagina', 'situacao', 'tarefa_id', 'observacoes', 'origem', 'campanha'],
  Marketing: ['id', 'mes', 'canal', 'campanha', 'area', 'investimento', 'cliques', 'impressoes', 'conversoes', 'obs', 'criado_em', 'criado_por'],
  // 8.64 Google Ads: palavras-chave (últimos 30 dias, mandadas pelo script) e as ordens (↑/↓ lance, pausar/ativar) que o script aplica
  AdsPalavras: ['id', 'campanha', 'grupo', 'grupo_id', 'criterio_id', 'palavra', 'corresp', 'status', 'lance', 'auto_lance', 'cliques', 'impressoes', 'custo', 'conversoes', 'qualidade', 'atualizado_em'],
  AdsComandos: ['id', 'palavra_id', 'campanha', 'grupo_id', 'criterio_id', 'palavra', 'acao', 'pct', 'lance_novo', 'situacao', 'origem', 'motivo', 'criado_em', 'criado_por',
    'aprovado_em', 'aprovado_por', 'aplicado_em', 'resultado'],
  SiteCliques: ['quando', 'pagina', 'area', 'origem', 'campanha', 'canal'],
  MktFunil: ['mes', 'pagina', 'conversas', 'consultas', 'atualizado_em', 'atualizado_por'],
  Pix: ['id', 'recebido_em', 'valor', 'pagador', 'situacao', 'cliente_id', 'parcela_id', 'motivo', 'criado_em', 'atualizado_em', 'atualizado_por', 'recibo', 'sugestao', 'categoria'],
  FutUnidades: ['id', 'tipo', 'andar', 'ordem', 'aluguel', 'taxas', 'situacao', 'locatario', 'telefone', 'entrada', 'saida', 'garantia', 'caucao',
    'energia_resp', 'kit', 'uc', 'medidor', 'uc_antiga', 'obs', 'atualizado_em', 'atualizado_por', 'pagador', 'pasta_url', 'cobra_energia', 'moeda', 'modalidade', 'conta_receb', 'dia_venc'],
  FutPessoas: ['id', 'nome', 'telefone', 'cpf', 'unidade', 'entrada', 'saida', 'garantia', 'caucao', 'situacao', 'obs', 'origem', 'criado_em', 'pasta_url', 'arquivos', 'contrato_url', 'rg', 'qualificacao', 'genero', 'laudo_url', 'email'],
  FutLanc: ['id', 'data', 'competencia', 'tipo', 'categoria', 'unidade', 'pessoa', 'valor', 'forma', 'responsavel', 'descricao', 'origem', 'chave', 'criado_em', 'criado_por'],
  FutCobrancas: ['id', 'unidade', 'pessoa', 'competencia', 'vencimento', 'aluguel', 'taxas', 'energia', 'outros', 'total', 'pago_em', 'valor_pago', 'forma', 'lanc_id',
    'situacao', 'obs', 'criado_em', 'atualizado_em', 'atualizado_por', 'pagador', 'enviado_em', 'enviado_por', 'detalhe', 'lavanderia', 'lembrete5_em', 'lembrete10_em'],
  FutContratos: ['id', 'criado_em', 'criado_por', 'unidade', 'pessoa_id', 'nome', 'cpf', 'telefone', 'prazo_meses', 'inicio', 'fim', 'aluguel', 'garantia', 'caucao',
    'doc_url', 'pdf_url', 'laudo_doc', 'laudo_pdf', 'pasta_url', 'situacao', 'tipo', 'dias', 'valor_total', 'email', 'video_url', 'enviado_em', 'enviado_por', 'assinado_em', 'assinado_por'],
  FutEnergia: ['id', 'competencia', 'unidade', 'valor', 'kwh', 'origem', 'criado_em'],
  FutLavagens: ['id', 'data', 'competencia', 'unidade', 'pessoa', 'quantidade', 'valor', 'obs', 'criado_em', 'criado_por', 'situacao', 'tipo', 'chave'],
  Despesas: ['id', 'descricao', 'categoria', 'valor', 'vencimento', 'pago_em', 'valor_pago', 'forma', 'cliente_id', 'processo_id',
    'reembolsavel', 'reembolsado_em', 'recorrente', 'serie_id', 'situacao', 'observacoes', 'criado_em', 'atualizado_em', 'atualizado_por']
};

function falha_(msg, sessao) {
  var e = new Error(msg);
  e.publico = true;
  e.sessao = !!sessao;
  return e;
}

function publicoUsuario_(u) {
  var p = PERFIS[u.perfil];
  return { id: u.id, usuario: u.usuario, nome: u.nome, perfil: u.perfil, perfilNome: p.nome, pode: { financeiro: p.financeiro, usuarios: p.usuarios, conferePrazos: p.conferePrazos, ocultarValores: !!p.ocultarValores, future: podeFuture_(u) }, avisos_off: String(u.avisos || '') };
}

function clientesDoProc_(p) { return [p.cliente_id].concat(String(p.coautores || '').split(',')).map(function (x) { return String(x || '').trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
function doCliente_(p, cid) { return !!cid && clientesDoProc_(p).indexOf(cid) >= 0; }
function listarClientes_(d) {
  var busca = normalizar_(d.busca || '');
  var procs = tabela_('Processos').linhas;
  var porCliente = {};
  procs.forEach(function (p) { clientesDoProc_(p).forEach(function (cid) { porCliente[cid] = (porCliente[cid] || 0) + 1; }); });
  // 8.11.1: parcelas que faltam pagar por cliente (etiqueta vermelha no cartão)
  var canc = {}, parc = {}, hojeL = hojeSP_();
  tabela_('Honorarios').linhas.forEach(function (h) { if (/cancelad|encerrad/.test(h.situacao || '')) canc[h.id] = 1; });
  tabela_('Parcelas').linhas.forEach(function (p) {
    if (p.pago_em || canc[p.honorario_id] || !p.cliente_id) return;
    var x = parc[p.cliente_id] = parc[p.cliente_id] || [0, 0]; x[0]++; if (p.vencimento && p.vencimento < hojeL) x[1]++;
  });
  var jor = jornadasClientes_();
  // 8.87 (tela nova de Clientes, aprovada pela usuária): processos em andamento por área e com quem está cada um
  var nomeU = {}; usuarios_().forEach(function (x) { nomeU[x.usuario] = x.nome || x.usuario; });
  var pa = {};
  procs.forEach(function (p) {
    clientesDoProc_(p).forEach(function (cid) {
      var x = pa[cid] = pa[cid] || { n: 0, arq: 0, areas: {}, resp: {} };
      if (p.status === 'arquivado' || p.fase === 'extinto') { x.arq++; return; }
      x.n++; var ar = p.area || 'Sem área'; x.areas[ar] = (x.areas[ar] || 0) + 1;
      if (p.responsavel) { var rn = nomeU[p.responsavel] || p.responsavel; x.resp[rn] = (x.resp[rn] || 0) + 1; }
    });
  });
  var pares = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; }); };
  var importado = /hist|GEA|carga|levantamento|planilha|importa|processo|revis|organizar|rob[oô]|funil|djen|gmail/i;
  return tabela_('Clientes').linhas
    .filter(function (c) {
      if (!busca) return true;
      return normalizar_([c.nome, c.cpf_cnpj, c.telefone, c.email, c.cidade].join(' ')).indexOf(busca) >= 0 ||
        (c.cpf_cnpj && busca.replace(/\D/g, '') && String(c.cpf_cnpj).replace(/\D/g, '').indexOf(busca.replace(/\D/g, '')) >= 0);
    })
    .map(function (c) {
      return { id: c.id, tipo: c.tipo, nome: c.nome, cpf_cnpj: c.cpf_cnpj, telefone: c.telefone, cidade: c.cidade,
        area: c.area, situacao: c.situacao, pasta_url: c.pasta_url, processos: porCliente[c.id] || 0,
        obs: String(c.observacoes || '').split('\n')[0].slice(0, 160), n_obs: c.observacoes ? String(c.observacoes).split('\n').length : 0,
        parc_abertas: parc[c.id] ? parc[c.id][0] : 0, parc_atrasadas: parc[c.id] ? parc[c.id][1] : 0, jornada: jor[c.id] || 'sem',
        criado: String(c.criado_em || '').slice(0, 10), novo: !!(c.criado_em && !importado.test(c.origem || '') && c.situacao !== 'importado — conferir'),
        proc_ativos: pa[c.id] ? pa[c.id].n : 0, proc_arq: pa[c.id] ? pa[c.id].arq : 0, proc_areas: pa[c.id] ? pares(pa[c.id].areas) : [], resp: pa[c.id] ? pares(pa[c.id].resp) : [] };
    })
    .sort(function (a, b) { return normalizar_(a.nome) < normalizar_(b.nome) ? -1 : 1; });
}

function obterCliente_(d, u) {
  var c = tabela_('Clientes').linhas.filter(function (r) { return r.id === d.id; })[0];
  if (!c) throw falha_('Cliente não encontrado.');
  var procs = tabela_('Processos').linhas.filter(function (p) { return doCliente_(p, c.id); });
  var cli = limpar_(c); cli.acesso_ativo = !!c.acesso_hash; delete cli.acesso_hash;
  try { // 8.11.1: observações antigas que passaram do tamanho da célula (a mais nova primeiro)
    cli.obs_antigas = tabela_('ObsArquivo').linhas.filter(function (x) { return x.cliente_id === c.id; }).map(function (x) { return x.texto; }).reverse().join('\n');
  } catch (e) { cli.obs_antigas = ''; }
  var lead = null;
  if (u && PERFIS[u.perfil] && PERFIS[u.perfil].usuarios) try { var l = tabela_('Leads').linhas.filter(function (x) { return x.cliente_id === c.id; }).pop(); if (l) lead = { id: l.id, etapa: l.etapa, canal: l.canal, proposta_url: l.proposta_url, criado_em: l.criado_em }; } catch (e) { /* aba nova */ }
  var j = jornadasClientes_()[c.id] || 'sem';
  // 8.28: os andamentos do DataJud não vão na ficha (a tela do processo busca pela rota processos.andamentos)
  cli.qualificacao = qualificacaoTexto_(c);
  // 8.89: processo com mais de um cliente nosso (coautores): diz com quem a ação é dividida
  var nomesC = {}; if (procs.some(function (p) { return p.coautores; })) tabela_('Clientes').linhas.forEach(function (x) { nomesC[x.id] = x.nome; });
  return { cliente: cli, processos: procs.map(function (p) { var x = limpar_(p); delete x.andamentos;
    var outros = clientesDoProc_(p).filter(function (id) { return id !== c.id; }); if (outros.length) x.junto = outros.map(function (id) { return { id: id, nome: nomesC[id] || '', principal: id === p.cliente_id }; });
    return x; }), parcelas: parcelasAbertasCliente_(c.id), lead: lead, jornada: j, jornada_nome: JORNADA[j] };
}

/** 8.11.1 (pedido da usuária): quantas parcelas o cliente ainda deve (em vermelho na ficha e no cartão). Ignora honorário cancelado/encerrado. */
function parcelasAbertasCliente_(cid, parcelas, hons) {
  var hoje = hojeSP_(), canc = {};
  (hons || tabela_('Honorarios').linhas).forEach(function (h) { if (/cancelad|encerrad/.test(h.situacao || '')) canc[h.id] = 1; });
  var ab = (parcelas || tabela_('Parcelas').linhas).filter(function (p) { return p.cliente_id === cid && !p.pago_em && !canc[p.honorario_id]; })
    .sort(function (a, b) { return (a.vencimento || '') < (b.vencimento || '') ? -1 : 1; });
  var atras = ab.filter(function (p) { return p.vencimento && p.vencimento < hoje; });
  var soma = function (l) { return Math.round(l.reduce(function (t, p) { return t + (dinheiro_(p.valor) - dinheiro_(p.valor_pago)); }, 0) * 100) / 100; };
  return { abertas: ab.length, atrasadas: atras.length, valor: soma(ab), valor_atrasado: soma(atras), proxima: ab[0] ? { vencimento: ab[0].vencimento, valor: dinheiro_(ab[0].valor) } : null };
}

function listarProcessos_(d) {
  var busca = normalizar_(d.busca || '');
  var nomes = {}, tels = {};
  tabela_('Clientes').linhas.forEach(function (c) { nomes[c.id] = c.nome; tels[c.id] = c.telefone; });
  return tabela_('Processos').linhas
    .map(function (p) { var x = limpar_(p); x.cliente_nome = nomes[p.cliente_id] || p.cliente_nome || ''; x.tem_andamentos = !!p.andamentos && p.andamentos !== '-'; delete x.andamentos; x.fase = faseDe_(p);
      if (x.fase === 'contratado' && p.inicial_feita_em) x.cliente_tel = tels[p.cliente_id] || ''; // 8.47: botão "mandar a inicial ao cliente" no quadro
      if (p.coautores) x.coautores_nomes = clientesDoProc_(p).slice(1).map(function (id) { return nomes[id] || ''; }).filter(Boolean).join(', '); // 8.89
      return x; })
    .filter(function (p) {
      if (d.semCliente && p.cliente_id) return false;
      if (!busca) return true;
      return normalizar_([p.numero, p.cliente_nome, p.coautores_nomes, p.parte_contraria, p.orgao, p.tribunal, p.area].join(' ')).indexOf(busca) >= 0;
    })
    .sort(function (a, b) {
      var x = a.proximo_ato_data || '9999', y = b.proximo_ato_data || '9999';
      return x < y ? -1 : x > y ? 1 : 0;
    });
}

var ACORDO_MSG_PADRAO_ = 'Prezados, aqui é do escritório Araújo Advocacia, que representa [CLIENTE] no processo nº [NÚMERO], ajuizado contra [EMPRESA] na [VARA]. ' +
  'Antes da audiência, estamos abertos a conversar sobre um acordo. Caso tenham interesse, respondam por aqui.';
function acordoMsg_(d, u) {
  if (d.texto !== undefined) {
    if (!(PERFIS[u.perfil] || {}).usuarios) throw falha_('Só a administração muda a mensagem.');
    var t = String(d.texto || '').trim().slice(0, 1500);
    setConfig_('ACORDO_MSG', t, 'Mensagem da tentativa de acordo (Processos › Petição inicial). Marcas: [CLIENTE] [NÚMERO] [EMPRESA] [VARA]');
    return { ok: true, texto: t || ACORDO_MSG_PADRAO_ };
  }
  return { texto: config_('ACORDO_MSG') || ACORDO_MSG_PADRAO_, padrao: ACORDO_MSG_PADRAO_ };
}
function tribunalDoNumero_(n) {
  var m = /\.(\d)\.(\d{2})\.\d{4}$/.exec(n);
  if (!m) return '';
  var j = m[1], tr = m[2];
  if (j === '5') return +tr === 0 ? 'TST' : 'TRT' + parseInt(tr, 10);
  if (j === '8') return (ESTADUAIS_DATAJUD[+tr] || 'TJ').toUpperCase();
  if (j === '4') return 'TRF' + parseInt(tr, 10);
  if (j === '3') return 'STJ';
  return '';
}

/* Todos os tribunais: o robô lê qualquer aviso de um endereço ".jus.br". */
function resumo_(d, u) {
  var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var limite = Utilities.formatDate(new Date(Date.now() + 14 * 86400000), 'America/Sao_Paulo', 'yyyy-MM-dd');
  var clientes = tabela_('Clientes').linhas;
  var nomes = {};
  clientes.forEach(function (c) { nomes[c.id] = c.nome; });
  var procs = tabela_('Processos').linhas;
  var proximos = procs
    .filter(function (p) { return p.status !== 'arquivado' && p.proximo_ato_data && p.proximo_ato_data >= hoje && p.proximo_ato_data <= limite; })
    .sort(function (a, b) { return a.proximo_ato_data < b.proximo_ato_data ? -1 : 1; })
    .map(function (p) {
      return { id: p.id, numero: p.numero, cliente: nomes[p.cliente_id] || p.cliente_nome || '', orgao: p.orgao,
        proximo_ato: p.proximo_ato, proximo_ato_data: p.proximo_ato_data, cliente_id: p.cliente_id };
    });
  return {
    hoje: hoje,
    usuario: publicoUsuario_(u),
    totais: {
      clientes: clientes.length,
      processos: procs.filter(function (p) { return p.status !== 'arquivado'; }).length,
      clientesConferir: clientes.filter(function (c) { return c.situacao !== 'completo'; }).length,
      processosSemCliente: procs.filter(function (p) { return !p.cliente_id; }).length
    },
    proximos: proximos,
    clientesNovos: clientes.filter(function (c) { return (c.criado_em || '').slice(0, 10) >= somarDias_(hoje, -30) && !/levantamento|planilha|GEA/.test(c.origem || ''); })
      .sort(function (a, b) { return a.criado_em < b.criado_em ? 1 : -1; }).slice(0, 8)
      .map(function (c) { return { id: c.id, nome: c.nome, area: c.area, criado_em: c.criado_em, situacao: c.situacao }; }),
    prazos: resumoPrazos_(),
    robo: estadoRobo_(),
    tarefas: minhasTarefas_(u)
  };
}

/* ------------------------------------------------------------------ */
/* Planilha: leitura e escrita                                         */
/* ------------------------------------------------------------------ */

function limpar_(o) {
  var r = {};
  Object.keys(o).forEach(function (k) { if (k.charAt(0) !== '_') r[k] = o[k]; });
  return r;
}

function usuarios_() {
  try { return tabela_('Usuarios').linhas; } catch (e) { return []; }
}

function novoId_(prefixo) {
  return prefixo + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
}

function normalizar_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

var NOMES_AGENDAS = ['ATENDIMENTOS', 'AUDIÊNCIA CONCILIAÇÃO', 'AUDIÊNCIA INSTRUÇÃO', 'PERÍCIAS'];
var SITUACOES_ABERTAS = ['a definir', 'calculado', 'conferido'];
var TZ = 'America/Sao_Paulo';

/* ---------- Datas (sempre texto aaaa-mm-dd, fuso de Brasília) ---------- */

/** Dia (aaaa-mm-dd) no horário de Brasília de uma data ISO gravada em UTC (entrega às 22h de Brasília continua no mesmo dia). */
function diaSP_(iso) {
  if (!iso) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  var d = new Date(iso);
  return isNaN(d.getTime()) ? String(iso).slice(0, 10) : Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}
function hojeSP_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function somarDias_(iso, n) {
  var p = iso.split('-');
  var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
  return d.toISOString().slice(0, 10);
}

function diaSemana_(iso) { return new Date(iso + 'T12:00:00Z').getUTCDay(); }

function noRecesso_(iso) {
  var md = iso.slice(5);
  return md >= '12-20' || md <= '01-20'; // CPC art. 220 e CLT art. 775-A
}

/** Feriados nacionais e forenses calculados para qualquer ano (Páscoa pelo algoritmo de Meeus): nunca falta o ano que vem. */
function feriadosDoAno_(ano) {
  var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  var pascoa = ano + '-' + ('0' + mes).slice(-2) + '-' + ('0' + dia).slice(-2);
  var fixo = function (md) { return ano + '-' + md; };
  return [[fixo('01-01'), 'todos'], [somarDias_(pascoa, -48), 'todos'], [somarDias_(pascoa, -47), 'todos'], [somarDias_(pascoa, -4), 'JF/JT'],
    [somarDias_(pascoa, -3), 'todos'], [somarDias_(pascoa, -2), 'todos'], [fixo('04-21'), 'todos'], [fixo('05-01'), 'todos'], [somarDias_(pascoa, 60), 'todos'],
    [fixo('08-11'), 'JF/JT'], [fixo('09-07'), 'todos'], [fixo('10-12'), 'todos'], [fixo('11-02'), 'todos'], [fixo('11-15'), 'todos'],
    [fixo('11-20'), 'todos'], [fixo('12-08'), 'JF/JT'], [fixo('12-08'), 'TJSC'], [fixo('12-25'), 'todos']]; // 8.82: 8/12 (Dia da Justiça) também no TJSC — o eproc não conta
}

function mapaFeriados_() {
  var m = {}, anoAtual = +hojeSP_().slice(0, 4);
  [anoAtual - 1, anoAtual, anoAtual + 1, anoAtual + 2].forEach(function (ano) {
    feriadosDoAno_(ano).forEach(function (fe) { var l = m[fe[0]] = m[fe[0]] || []; if (l.indexOf(fe[1]) < 0) l.push(fe[1]); });
  });
  tabela_('Feriados').linhas.forEach(function (f) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data)) return;
    (m[f.data] = m[f.data] || []).push(f.abrangencia || 'todos');
  });
  return m;
}

function feriadoVale_(abr, tribunal) {
  if (!abr || abr === 'todos') return true;
  if (abr === 'JF/JT') return /^(TRT|TRF)/.test(tribunal || '');
  return String(tribunal || '').indexOf(abr) === 0;
}

function ehUtil_(iso, tribunal, feriados, ignorarRecesso) {
  var ds = diaSemana_(iso);
  if (ds === 0 || ds === 6) return false;
  if (!ignorarRecesso && noRecesso_(iso)) return false;
  var f = feriados[iso];
  return !(f && f.some(function (a) { return feriadoVale_(a, tribunal); }));
}

function proximoUtil_(iso, tribunal, feriados, ignorarRecesso) {
  var d = iso;
  for (var i = 0; i < 400; i++) {
    d = somarDias_(d, 1);
    if (ehUtil_(d, tribunal, feriados, ignorarRecesso)) return d;
  }
  throw new Error('Não achei dia útil depois de ' + iso);
}

/**
 * Data fatal a partir da ciência (o prazo começa no primeiro dia útil seguinte).
 * Dias úteis: pula fins de semana, feriados e o recesso de 20/12 a 20/01.
 * Dias corridos (ex.: criminal): soma os dias e, se cair em dia sem expediente, vai para o próximo útil.
 */
function calcularFatal_(ciencia, dias, contagem, tribunal, feriados) {
  dias = parseInt(dias, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ciencia || '') || !(dias > 0)) return '';
  feriados = feriados || mapaFeriados_();
  // 8.23: ciência em sábado, domingo, feriado ou recesso vale no 1º dia útil seguinte (como o PJe/eproc)
  ciencia = cienciaEfetiva_(ciencia, tribunal, feriados, contagem === 'corridos');
  if (contagem === 'corridos') {
    var f = somarDias_(ciencia, dias);
    return ehUtil_(f, tribunal, feriados, true) ? f : proximoUtil_(f, tribunal, feriados, true);
  }
  var d = ciencia;
  for (var i = 0; i < dias; i++) d = proximoUtil_(d, tribunal, feriados, false);
  return d;
}

/* ================================================================== */
/* 8.23 Motor de prazos (pedido da usuária: "um robô que calcule a data como o próprio PJe faz")
 * 1) Ciência efetiva: se a intimação/publicação cai em sábado, domingo, feriado ou no recesso (20/12 a 20/01, CPC art. 220 e CLT art. 775-A),
 *    considera-se feita no PRIMEIRO DIA ÚTIL seguinte (Lei 11.419/2006, art. 4º, § 3º e art. 5º, §§ 2º e 3º).
 * 2) Contagem em dias úteis começa no dia útil SEGUINTE à ciência (CPC arts. 219 e 224); em dias corridos (criminal), começa no dia seguinte e,
 *    terminando em dia sem expediente, vai para o próximo dia útil (CPP art. 798).
 * 3) A tela do prazo mostra a conta inteira ("🧮 Como o painel contou"), dia a dia, com o nome de cada feriado pulado.
 * ================================================================== */
function cienciaEfetiva_(iso, tribunal, feriados, corridos) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return iso;
  var d = iso;
  for (var i = 0; i < 60 && !ehUtil_(d, tribunal, feriados, !!corridos); i++) d = somarDias_(d, 1);
  return d;
}
function nomesFeriados_() {
  var nomes = {}, ano = +hojeSP_().slice(0, 4);
  var rot = ['Confraternização Universal', 'Carnaval', 'Carnaval', 'Quarta-feira Santa (Lei 5.010/66)', 'Quinta-feira Santa', 'Sexta-feira da Paixão', 'Tiradentes', 'Dia do Trabalho', 'Corpus Christi',
    'Fundação dos cursos jurídicos (Lei 5.010/66)', 'Independência', 'Nossa Senhora Aparecida', 'Finados', 'Proclamação da República', 'Consciência Negra', 'Dia da Justiça (Lei 5.010/66)', 'Natal'];
  [ano - 1, ano, ano + 1, ano + 2].forEach(function (a) { feriadosDoAno_(a).forEach(function (f, i) { nomes[f[0]] = rot[i] || 'feriado'; }); });
  try { tabela_('Feriados').linhas.forEach(function (f) { if (f.data) nomes[f.data] = f.descricao || 'feriado'; }); } catch (e) { /* segue */ }
  return nomes;
}
function motivoSemExpediente_(iso, nomes) {
  var w = new Date(iso + 'T12:00:00Z').getUTCDay();
  return nomes[iso] || (w === 0 ? 'domingo' : w === 6 ? 'sábado' : (iso.slice(5) >= '12-20' || iso.slice(5) <= '01-20') ? 'recesso forense (20/12 a 20/01)' : 'sem expediente');
}
/** Memória de cálculo de um prazo: passo a passo, como no PJe. */
function memoriaPrazo_(d) {
  var z = d.id ? tabela_('Prazos').linhas.filter(function (x) { return x.id === d.id; })[0] : null;
  var p = z ? (tabela_('Processos').linhas.filter(function (x) { return x.id === z.processo_id; })[0] || {}) : {};
  var ciencia = z ? z.ciencia : d.ciencia, dias = parseInt(z ? z.dias : d.dias, 10), cont = (z ? z.contagem : d.contagem) === 'corridos' ? 'corridos' : 'uteis';
  var trib = (z ? (p.tribunal || tribunalDoNumero_(z.numero)) : d.tribunal) || '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ciencia || '') || !(dias > 0)) return { passos: [{ t: 'Sem data de ciência ou sem número de dias: o prazo precisa ser conferido no sistema do tribunal.' }] };
  var fer = mapaFeriados_(), nomes = nomesFeriados_(), passos = [], corr = cont === 'corridos';
  if (z && z.ciencia_tipo) passos.push({ t: 'Como a intimação chegou: ' + z.ciencia_tipo + '.' });
  var ef = cienciaEfetiva_(ciencia, trib, fer, corr);
  passos.push({ t: 'Ciência: ' + dataBR_(ciencia) + (ef !== ciencia ? ' — ' + motivoSemExpediente_(ciencia, nomes) + ', vale o 1º dia útil seguinte: ' + dataBR_(ef) : '') + '.' });
  var dia = ef, n = 0, contados = [], pulados = [];
  if (corr) {
    var fim = somarDias_(ef, dias);
    passos.push({ t: dias + ' dias corridos a partir do dia seguinte (' + dataBR_(somarDias_(ef, 1)) + '): termina em ' + dataBR_(fim) + '.' });
    if (!ehUtil_(fim, trib, fer, true)) { var fu = cienciaEfetiva_(fim, trib, fer, true); passos.push({ t: dataBR_(fim) + ' é ' + motivoSemExpediente_(fim, nomes) + ': vai para o próximo dia útil, ' + dataBR_(fu) + '.' }); fim = fu; }
    return { fatal: fim, calculado: fim, gravado: z ? z.fatal : '', confere: !z || z.fatal === fim, passos: passos, tribunal: trib };
  }
  while (n < dias && contados.length < 400) {
    dia = somarDias_(dia, 1);
    if (ehUtil_(dia, trib, fer, false)) { n++; contados.push(dia); } else pulados.push({ data: dia, motivo: motivoSemExpediente_(dia, nomes) });
  }
  passos.push({ t: 'Começa a contar no dia útil seguinte: ' + dataBR_(contados[0]) + ' (dia 1).' });
  var feriadosPulados = pulados.filter(function (x) { return !/sábado|domingo/.test(x.motivo); });
  if (feriadosPulados.length) passos.push({ t: 'Dias sem expediente pulados (fora sábados e domingos): ' + feriadosPulados.map(function (x) { return dataBR_(x.data) + ' (' + x.motivo + ')'; }).join('; ') + '.' });
  passos.push({ t: 'Dia ' + dias + ' (último): ' + dataBR_(dia) + '.' });
  return { fatal: dia, calculado: dia, gravado: z ? z.fatal : '', confere: !z || z.fatal === dia, passos: passos, tribunal: trib,
    dias: contados.map(function (x, i) { return { n: i + 1, data: x }; }), pulados: pulados };
}

/**
 * 8.23 Revisão dos prazos (pedido da usuária: "tem prazos que não fazem sentido; os vencidos que já foram feitos, dê baixa").
 * Categorias: repetidos (mesmo processo/intimação, mesma descrição e data), Vista ao Ministério Público (não é prazo do escritório),
 * intimação de audiência quando a audiência já está na agenda (fica com o controle de Audiências e os 3 avisos), data diferente do
 * motor novo (recalcula) e vencidos ainda abertos (baixa como feito, com marca — dá para reabrir).
 */
/* ---------- 8.54 (pedido da usuária, 21/11/2026: "data certa, sem conflito, sem repetido, sem prazo a mais") ----------
   Achados nos 144 prazos abertos de 21/11: (1) o e-mail do eproc avisa "Confirmada a intimação eletrônica" de QUALQUER parte (o MP confirma a
   vista dele em 3 dias) e o robô abria um prazo PROVISÓRIO novo para nós — 10 de 10 eram confirmação de intimação já tratada ou do MP;
   (2) o PJe avisa "Expedido(a) intimação a(o) X" também quando X é a outra parte, e "Mandado de intimação" (oficial de justiça) virava prazo;
   (3) nos prazos do eproc o DJEN publicou o mesmo ato ~10 dias antes da ciência tácita: duas datas para o mesmo prazo. Desde 16/05/2025
   (Res. CNJ 569/2024; cartilha do TJSC sobre o eproc) o prazo do advogado conta da PUBLICAÇÃO no DJEN — e na dúvida vale a mais curta. */
var FERIADOS_BASE = [
  ['2026-01-01', 'Confraternização Universal', 'todos'], ['2026-02-16', 'Carnaval', 'todos'],
  ['2026-02-17', 'Carnaval', 'todos'], ['2026-04-01', 'Quarta-feira Santa (Lei 5.010/66)', 'JF/JT'],
  ['2026-04-02', 'Quinta-feira Santa', 'todos'], ['2026-04-03', 'Sexta-feira da Paixão', 'todos'],
  ['2026-04-21', 'Tiradentes', 'todos'], ['2026-05-01', 'Dia do Trabalho', 'todos'],
  ['2026-06-04', 'Corpus Christi', 'todos'], ['2026-08-11', 'Fundação dos cursos jurídicos (Lei 5.010/66)', 'JF/JT'],
  ['2026-09-07', 'Independência', 'todos'], ['2026-10-12', 'Nossa Senhora Aparecida', 'todos'],
  ['2026-11-02', 'Finados', 'todos'], ['2026-11-20', 'Consciência Negra', 'todos'],
  ['2026-12-08', 'Nossa Senhora da Conceição (Lei 5.010/66)', 'JF/JT'], ['2026-12-25', 'Natal', 'todos'],
  ['2027-01-01', 'Confraternização Universal', 'todos'], ['2027-02-08', 'Carnaval', 'todos'],
  ['2027-02-09', 'Carnaval', 'todos'], ['2027-03-24', 'Quarta-feira Santa (Lei 5.010/66)', 'JF/JT'],
  ['2027-03-25', 'Quinta-feira Santa', 'todos'], ['2027-03-26', 'Sexta-feira da Paixão', 'todos'],
  ['2027-04-21', 'Tiradentes', 'todos'], ['2027-05-27', 'Corpus Christi', 'todos'],
  ['2027-08-11', 'Fundação dos cursos jurídicos (Lei 5.010/66)', 'JF/JT'], ['2027-09-07', 'Independência', 'todos'],
  ['2027-10-12', 'Nossa Senhora Aparecida', 'todos'], ['2027-11-01', 'Todos os Santos (Lei 5.010/66)', 'JF/JT'],
  ['2027-11-02', 'Finados', 'todos'], ['2027-11-15', 'Proclamação da República', 'todos'],
  ['2027-12-08', 'Nossa Senhora da Conceição (Lei 5.010/66)', 'JF/JT'], ['2027-12-24', 'Véspera de Natal (sem expediente)', 'todos'],
  ['2027-12-31', 'Véspera de Ano-Novo (sem expediente)', 'todos']
];

function semEntidades_(s) {
  return String(s || '').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&([a-z])(acute|grave|circ|tilde|cedil|uml);/gi, '$1').replace(/&[a-z]+;/gi, ' ');
}
var NUM_EXTENSO_ = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13,
  quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, sessenta: 60, noventa: 90 };
/** 8.43: todos os "prazo (improrrogável/comum/…) de N (por extenso) dias/horas (úteis/corridos)" do texto normalizado. */
function prazosNoTexto_(t, naFrase) {
  var ext = Object.keys(NUM_EXTENSO_).sort(function (a, b) { return b.length - a.length; }).join('|');
  var num = '(\\d{1,3}|(?:(?:vinte|trinta|quarenta) e )?(?:' + ext + '))';
  var re = new RegExp('prazo(?:\\s*:)?(?:\\s+(?:comum|improrrogavel|sucessivo|legal|maximo|derradeiro|ultimo|adicional|suplementar|igual|novo|peremptorio|de ate|ate))*\\s+(?:de\\s+)?' + num + '\\s*(?:\\([^)]{0,30}\\)\\s*)?(dias?|horas?)(\\s+(?:uteis|corridos))?', 'g');
  var out = [], m;
  while ((m = re.exec(String(t || '')))) {
    var n = /^\d/.test(m[1]) ? +m[1] : m[1].split(' e ').reduce(function (a, w) { return a + (NUM_EXTENSO_[w] || 0); }, 0);
    if (!n || n > 365) continue;
    if (/hora/.test(m[2])) out.push({ dias: Math.max(1, Math.ceil(n / 24)), horas: n });
    else out.push({ dias: n, corridos: /corridos/.test(m[3] || '') });
  }
  if (naFrase) { // dentro da frase da intimação vale também "para, em 15 (quinze) dias, manifestar-se" e "dentro de 5 dias"
    var re2 = new RegExp('(?:\\bem|dentro de|ate)\\s+' + num + '\\s*(?:\\([^)]{0,30}\\)\\s*)?(dias?|horas?)(\\s+(?:uteis|corridos))?', 'g');
    while ((m = re2.exec(String(t || '')))) {
      var n2 = /^\d/.test(m[1]) ? +m[1] : m[1].split(' e ').reduce(function (a, w) { return a + (NUM_EXTENSO_[w] || 0); }, 0);
      if (!n2 || n2 > 365) continue;
      if (/hora/.test(m[2])) out.push({ dias: Math.max(1, Math.ceil(n2 / 24)), horas: n2 }); else out.push({ dias: n2, corridos: /corridos/.test(m[3] || '') });
    }
  }
  return out;
}
/** 8.80: frases de intimação do texto normalizado: "fica(m) X intimado(a) para …" (parte ANTES) e "intime-se X para …" (parte DEPOIS).
 *  Devolve [{ frase, sujeito, depois, i }] na ordem do texto. */
function fraseIntimado_(t) {
  var m = /intimad[oa]s?(?:\s*\(\s*a\s*\)\s*(?:\(\s*s\s*\))?)?(?:,[^,]{0,80},)?\s+(?:(?:apenas|somente|tao somente|unicamente|exclusivamente)\s+)?(?:a|para|de que|acerca)\s/.exec(t);
  if (!m) return '';
  return fraseIntimadoEm_(t, m.index, m[0].length);
}
function fraseIntimadoEm_(t, ini, tam) {
  var i = ini + tam, fim = Math.min(t.length, ini + 700);
  for (; i < fim; i++) {
    if (t.charAt(i) !== '.' || !/\s/.test(t.charAt(i + 1) || ' ')) continue;
    var antes = t.slice(Math.max(ini, i - 6), i).split(' ').pop();
    if (/^(art|arts|id|v|sa|sr|sra|fls|fl|n|no|nº|inc|cpc|clt|ltda|me|s\/a|dr|dra|prov|res|ed)$/.test(antes) || /^\d+$/.test(antes)) continue;
    fim = i; break;
  }
  return t.slice(ini, fim);
}

/** 8.43: robô que IDENTIFICA o ato dos prazos "ATO NÃO IDENTIFICADO" (aviso do PJe/eproc sem texto). Procura, nesta ordem: 1) publicação com
 *  texto do MESMO processo até 5 dias da ciência (DJEN); 2) nome do ato nas movimentações do DataJud (sentença/acórdão/laudo) até 10 dias antes.
 *  Duas leituras diferentes → fica a MAIS CURTA. Não toca em prazo conferido, de audiência/perícia ou lançado à mão. Fica tudo anotado. */
var RE_JUNTADA_ = /juntad[ao]s?\s+(a\s+|de\s+)?(peti[cç][aã]o|manifesta|quesitos|contrarraz|recurso|embargos|r[ée]plica|impugna|c[áa]lculos|rol|documento)|apresenta[cç][aã]o de quesitos|protocolad[ao] peti/i;
var RE_ENCERROU_ = /homologa[cç][aã]o de acordo|suspenso o processo por homologa|extinta a execu|extin[cç][aã]o (do processo|da execu)|arquivad[oa]s? definitiv|baixa definitiva|tr[aâ]nsito em julgado/i;
var RE_FAZER_ = /manifest|apresent|junt|indic|comprov|deposit|recolh|cumpr|pagar|pague|emend|inform|requer|especific|impugn|regulariz|juntar|fornec/;
/* 8.44.2: prazo vencido que o robô ainda deve retirar. Se alguém REABRIU um prazo que o robô (ou a baixa em lote) já tinha retirado, ele fica
   aberto: a pessoa disse que não foi feito, e o robô não passa por cima. */
var RE_JA_RETIRADO_ = /saiu da lista em|baixa autom[aá]tica:|sem prazo: .*\(rob[oô],|baixa em lote em/;
function vencidoParaRetirar_(z, hoje) {
  if (SITUACOES_ABERTAS.indexOf(z.situacao) < 0 || !z.fatal || z.fatal >= hoje) return false;
  // 8.54: quem reabriu foi o PRÓPRIO robô (correção 8.48/8.49: "saiu antes do fim do prazo no tribunal") e ninguém mexeu depois → pode sair de novo,
  // agora só com a margem de 10 dias úteis, o "Decorrido o prazo" do PJe ou a petição juntada (antes ficavam vencidos para sempre na lista)
  var reabertoPeloRobo = /8\.48: reaberto em/.test(z.observacoes || '') && /^robô/.test(z.atualizado_por || '') && z.situacao !== 'conferido';
  if (RE_JA_RETIRADO_.test(z.observacoes || '') && !reabertoPeloRobo) return false;
  return /^ato:/.test(z.observacoes || '') || !!z.ciencia; // 8.44.3: audiência/perícia que já aconteceu também sai
}
/* 8.44.2 (pedido da usuária): também no robô de 10 em 10 min. Lê só os Prazos; as outras tabelas só quando há vencido para retirar. */
/* 8.48 (achado no print do PJe da usuária, 18/11/2026): o painel conta o prazo pela regra MAIS CURTA (ex.: 5 dias) e o PJe/eproc às vezes dá
 * mais tempo (o "Prazo final" do expediente: 19/11 quando o painel dizia 17/11). Retirar um vencido "sem comprovação" ou "só ciência" logo no
 * dia seguinte tirava da lista prazos que AINDA estavam correndo no tribunal. Agora só sai sozinho depois de 10 dias úteis da data do painel
 * (ou antes, se a data foi conferida no tribunal). Petição juntada, acordo/extinção e audiência/perícia que já aconteceu continuam na hora. */
function alemDaMargem_(z, hoje) {
  if (z.situacao === 'conferido' || /vinculado ao (PJe|eproc)/i.test(z.origem || '')) return true;
  try { return calcularFatal_(z.fatal, 10, 'uteis', tribunalDoNumero_(z.numero)) < hoje; } catch (e) { return somarDias_(z.fatal, 16) < hoje; }
}
var RE_RETOMOU_ = /revogad|encerrad[ao] a suspens|desarquiv|prosseguimento do feito|retomad/i;
function baixarVencidos844_() {
  var hoje = hojeSP_(), tabZ = tabela_('Prazos'), tabI = tabela_('Intimacoes'), procs = {}, porNum = {}, porId = {}, agora = new Date().toISOString(), n = { feito: 0, ciencia: 0, sem: 0 };
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  tabI.linhas.forEach(function (i) { porId[i.id] = i; (porNum[i.numero] = porNum[i.numero] || []).push(i); });
  tabZ.linhas.forEach(function (z) {
    if (!vencidoParaRetirar_(z, hoje)) return;
    if (/^ato:/.test(z.observacoes || '')) { // 8.44.3 (pedido da usuária: "o que aconteceu ontem, como audiência, não preciso; só as novas")
      atualizarLinha_(tabZ, z, { situacao: 'cumprido', cumprido_por: 'robô (o ato já aconteceu)', cumprido_em: agora, etapa: 'protocolado', ok_por: 'robô', ok_em: agora,
        observacoes: z.observacoes + ' | ato de ' + dataBR_(z.fatal) + ' já aconteceu: saiu da lista em ' + dataBR_(hoje), atualizado_em: agora, atualizado_por: 'robô' });
      intimacoesDoPrazo_(tabI, z).forEach(function (i) { if (!i.terminada_por) atualizarLinha_(tabI, i, { terminada_por: 'robô', terminada_em: agora, ok_por: 'sem prazo', ok_em: agora }); });
      n.atos = (n.atos || 0) + 1; return;
    }
    var aviso = String((porId[z.intimacao_id] || {}).recebido_em || '').slice(0, 10) || somarDias_(z.ciencia, -3);
    var movs = (porNum[z.numero] || []).map(function (i) { return { d: String(i.recebido_em || '').slice(0, 10), n: String(i.movimento || ''), i: i }; });
    var p = procs[z.processo_id] || {};
    if (p.andamentos && p.andamentos.charAt(0) === '[') { try { JSON.parse(p.andamentos).forEach(function (m) { movs.push({ d: String(m.d || '').slice(0, 10), n: String(m.n || '') }); }); } catch (e) { /* segue */ } }
    var depois = movs.filter(function (m) { return m.d && m.d >= aviso && m.d <= hoje; });
    var junt = depois.filter(function (m) { return m.d > aviso && RE_JUNTADA_.test(m.n); }).sort(function (a, b) { return a.d < b.d ? 1 : -1; })[0]; // a mais recente
    var fim = movs.filter(function (m) { return m.d && m.d >= somarDias_(aviso, -5) && RE_ENCERROU_.test(m.n); })[0];
    // 8.48: acordo/suspensão que depois foi revogada (ex.: "Revogada a suspensão", "Encerrada a suspensão") não encerra o prazo
    if (fim && movs.some(function (m) { return m.d && m.d >= fim.d && RE_RETOMOU_.test(m.n); })) fim = null;
    // o ato era só para ciência? (frase "fica intimado para ciência…" sem nada a fazer, audiência/perícia marcada, processo novo)
    var soCiencia = /^(Perícia marcada|Intimação de audiência|Distribuição)/.test(z.descricao || '');
    if (!soCiencia && /Notificação com documento anexado/.test(z.observacoes || '') && movs.some(function (m) { return /distribu[ií]do/i.test(m.n) && Math.abs(diffDias_(m.d, aviso)) <= 5; })) soCiencia = true;
    if (!soCiencia) (porNum[z.numero] || []).forEach(function (i) {
      var dia = String(i.recebido_em || '').slice(0, 10); if (!i.texto || Math.abs(diffDias_(dia, aviso)) > 4) return;
      var f = fraseIntimado_(normalizar_(semEntidades_(i.texto)));
      if (f && /ciencia/.test(f) && !prazosNoTexto_(f, true).length && !RE_FAZER_.test(f.replace(/tomar ciencia|para ciencia|a ciencia|da ciencia/g, ''))) soCiencia = true;
    });
    var obs = (z.observacoes ? z.observacoes + ' | ' : '');
    if (fim) junt = null; // acordo/extinção explica melhor que a petição
    // 8.54: o PJe registrou "Decorrido o prazo de <nosso cliente> em dd/mm/aaaa" na nossa data ou depois → o prazo acabou no tribunal com certeza:
    // não precisa esperar a margem de 10 dias úteis (ela existe porque o tribunal pode ter dado mais prazo)
    var cliN = clienteDoProcesso_(p), limDec = (function () { try { return calcularFatal_(z.fatal, 10, 'uteis', tribunalDoNumero_(z.numero)); } catch (e) { return somarDias_(z.fatal, 16); } })();
    var dec = movs.map(function (m) { var x = /^Decorrido o prazo de (.+?) em (\d{2})\/(\d{2})\/(\d{4})/i.exec(m.n); return x ? { d: x[4] + '-' + x[3] + '-' + x[2], quem: x[1] } : null; })
      .filter(function (x) { return x && x.d >= z.fatal && x.d <= limDec && (z.ciencia || '') <= x.d && (/JULIAN\s+MARCELINO/i.test(x.quem) || (cliN && (nomeBateTexto_(cliN, x.quem) || nomeBateTexto_(x.quem, cliN)))); })
      .sort(function (a, b) { return a.d < b.d ? -1 : 1; })[0];
    if (!junt && !fim && !alemDaMargem_(z, hoje) && !dec) return; // 8.48: "só ciência"/"sem comprovação" esperam 10 dias úteis (o tribunal pode ter dado mais prazo)
    if (junt) {
      atualizarLinha_(tabZ, z, { situacao: 'cumprido', cumprido_por: 'robô (petição juntada em ' + dataBR_(junt.d) + ')', cumprido_em: agora, etapa: 'protocolado',
        observacoes: obs + 'baixa automática: "' + junt.n.slice(0, 70) + '" em ' + dataBR_(junt.d) + ' — conferir se foi do escritório', atualizado_em: agora, atualizado_por: 'robô' });
      n.feito++;
    } else if (fim || soCiencia) {
      atualizarLinha_(tabZ, z, { situacao: 'cancelado', observacoes: obs + 'sem prazo: ' + (fim ? '"' + fim.n.slice(0, 60) + '" em ' + dataBR_(fim.d) : 'o ato era só para ciência') + ' (robô, ' + dataBR_(hoje) + ')',
        atualizado_em: agora, atualizado_por: 'robô' });
      n.ciencia++;
    } else {
      atualizarLinha_(tabZ, z, { situacao: 'cumprido', cumprido_por: 'robô (vencido sem comprovação)', cumprido_em: agora, etapa: 'protocolado', ok_por: 'robô (sem comprovação — conferir)', ok_em: agora,
        observacoes: obs + 'vencido sem comprovação' + (dec ? ' — o PJe registrou "Decorrido o prazo de ' + dec.quem.slice(0, 50) + ' em ' + dataBR_(dec.d) + '" (prazo encerrado no tribunal)' : '') + ': saiu da lista em ' + dataBR_(hoje) + '; se NÃO foi feito, reabra', atualizado_em: agora, atualizado_por: 'robô' });
      n.sem++;
    }
    if (junt || fim || soCiencia) intimacoesDoPrazo_(tabI, z).forEach(function (i) { if (!i.terminada_por) atualizarLinha_(tabI, i, { terminada_por: 'robô', terminada_em: agora, ok_por: junt ? '' : 'sem prazo', ok_em: junt ? '' : agora }); });
  });
  if (n.feito + n.ciencia + n.sem + (n.atos || 0)) registrar_('robô', 'vencidos retirados', n.feito + ' feitos (petição juntada), ' + n.ciencia + ' só ciência, ' + n.sem + ' sem comprovação, ' + (n.atos || 0) + ' audiência(s)/perícia(s) que já aconteceram');
  return n;
}

/** 8.48, UMA vez (Config FIX_REABRIR_848): reabre os prazos que o robô (ou a baixa em lote) tirou da lista cedo demais — data do painel há menos
 *  de 10 dias úteis, sem petição juntada depois do aviso e sem acordo/extinção que continue valendo. Ficam com a marca, para não saírem de novo
 *  sozinhos; a equipe confere no PJe/eproc e marca Feito (ou usa "📌 Data do PJe/eproc"). */
var FASES = { contratado: 'Petição inicial (a ajuizar)', ajuizado: 'Ajuizado (citação)', conciliacao: 'Audiência de conciliação',
  andamento: 'Em andamento (defesa e réplica)', pericia: 'Perícia', instrucao: 'Audiência de instrução', sentenca: 'Sentença',
  acordo: 'Acordo', homologacao: 'Homologação', recurso: 'Recurso', execucao: 'Execução / cumprimento', extinto: 'Encerrado / arquivado' };
var ORDEM_FASE = { contratado: 1, ajuizado: 2, conciliacao: 3, andamento: 4, pericia: 5, instrucao: 6, sentenca: 7, acordo: 7, homologacao: 8, recurso: 8, execucao: 9, extinto: 10 };
/** A etapa nova vale? Só para a frente (acordo, execução e encerramento podem vir a qualquer hora). */
function avancaFase_(atual, nova) {
  if (!nova || nova === atual) return false;
  if (!atual || !ORDEM_FASE[atual]) return true;
  if (/^(acordo|homologacao|execucao|extinto)$/.test(nova)) return true;
  if (atual === 'extinto') return false; // reabrir arquivado só com "desarquivamento" (atualizarMovimento_)
  if (nova === 'conciliacao') return ORDEM_FASE[atual] <= ORDEM_FASE.andamento; // audiência marcada no meio do andamento: volta a ser a etapa atual
  return ORDEM_FASE[nova] > ORDEM_FASE[atual];
}
/** Fase guardada ou, nos processos antigos sem fase, a calculada pela situação e pela última movimentação. */
function faseDe_(p) {
  if (p.fase && FASES[p.fase]) return p.fase;
  if (p.status === 'arquivado') return 'extinto';
  if (!p.numero) return 'contratado';
  return faseDoMovimento_(p.ultimo_movimento) || 'andamento';
}

/* 8.102 (pergunta da usuária, 17/12/2026: "os clientes do Acompanhe estão na fase certa? está sendo atualizado?"). Três falhas achadas nos dados:
   1) qualquer movimentação comum ("Documento sigiloso", "Juntada"…) vale "Em andamento", que vem DEPOIS de "Audiência de conciliação" na ordem:
      a audiência marcada era apagada da etapa no dia seguinte (o processo some da coluna da conciliação e o cliente vê "Em andamento");
   2) o DataJud chega com dias/semanas de atraso e só a ÚLTIMA movimentação dele era olhada, e só se fosse mais nova que o último e-mail
      (quase nunca é): sentença, arquivamento definitivo, execução extinta… não mudavam a etapa;
   3) o texto da intimação (DJEN, e-mail, portal) nunca mudava a etapa: "tomar ciência da Sentença", "perícia designada", "Cumprimento de
      Sentença" ficavam em "Em andamento". */
/** Audiência de conciliação / mediação / inicial ainda por vir: o processo fica nessa etapa até ela acontecer (varrerAgenda_ passa adiante). */
function faseDoMovimento_(mov) {
  var t = normalizar_(mov || '');
  if (!t) return '';
  if (/desarquiv/.test(t)) return 'andamento';
  // 8.5.0: "conclusão para julgamento", pauta, audiência "de instrução e julgamento", "a depender do julgamento" NÃO são sentença
  var semJulg = /conclus|para julgamento|pauta|diligencia|a depender|instrucao e julgamento|de julgamento \(/.test(t);
  if (/^definitivo\b/.test(t)) return 'extinto'; // 8.102: o DataJud chama o arquivamento definitivo só de "Definitivo"
  if (/extincao da execucao|extinta a execucao|extinto o cumprimento|arquivad|arquivamento|baixa definitiva|remetidos? os autos .*arquivo/.test(t) || (/\bextint[oa]\b/.test(t) && !/execucao|cumprimento/.test(t))) return 'extinto';
  if (/juiz leigo/.test(t)) return 'sentenca';
  if (/homologa/.test(t)) return 'homologacao';
  if (/\bacordo\b/.test(t) && !/acordao/.test(t)) return 'acordo';
  if (/cumprimento de sentenca|execucao|penhora|sisbajud|bacenjud|renajud|alvara|requisicao de pequeno valor|\brpv\b|precatorio/.test(t)) return 'execucao';
  if (/\brecursos?\b|apelac|agravo|acordao|embargos de declaracao|contrarraz|remetidos? os autos .*(tribunal|instancia|turma|tst|stj)|remessa \(em grau|2o grau|\(2º grau\)/.test(t) && !/^conclus|sobrestamento|suspens|anulac/.test(t)) return 'recurso';
  if (/audiencia/.test(t) && /instrucao/.test(t) && !/realizada|cancelad/.test(t)) return 'instrucao';
  if (/(pericia|perito|pericial)/.test(t) && /(designad|nomead|agendad|marcad|data)/.test(t)) return 'pericia';
  if ((/audiencia/.test(t) && /(conciliacao|mediacao|inicial|\buna\b)/.test(t) || /cejusc/.test(t)) && /(designad|redesignad|marcad|agendad|pauta)/.test(t)) return 'conciliacao';
  if (!semJulg && /sentenca|julgad[oa] (im)?procedente|procedencia|improcedencia|julgamento/.test(t)) return 'sentenca';
  if (/distribuid|peticionamento|protocolad|\bcitacao|citad[oa]\b|mandado de citacao/.test(t)) return 'ajuizado';
  return 'andamento';
}

function estadoRobo_() {
  var ultima = config_('ROBO_ULTIMA_EXECUCAO');
  var r = { ultima: ultima, resultado: config_('ROBO_ULTIMO_RESULTADO'), proxima: '', atrasado: false,
    djen: { ultima: config_('DJEN_NAVEGADOR_ULTIMA') || '', erro: config_('DJEN_NAVEGADOR_ERRO') || '' } };
  try { var ex = estadoExtras_(); r.datajud = ex.datajud; r.ia = ex.ia; r.email = ex.email; r.alertas = ex.alertas; r.versao = ex.versao; r.agenda = ex.agenda; } catch (e) { /* segue */ }
  if (ultima) {
    var t = Date.parse(ultima);
    r.proxima = new Date(t + 3600000).toISOString();
    r.atrasado = Date.now() - t > 2.5 * 3600000;
  }
  return r;
}

function cancelarEventoAto_(e, motivo, ctx) {
  var tabE = (ctx && ctx.eventos) || tabela_('Eventos');
  try { var cal = CalendarApp.getCalendarById(agendas_()[e.agenda || (/per[ií]cia/.test(e.tipo || '') ? 'PERÍCIAS' : 'AUDIÊNCIA CONCILIAÇÃO')]), ce = cal && e.evento_id && cal.getEventById(String(e.evento_id)); if (ce) { mudouAgenda_(); ce.deleteEvent(); } } catch (err) { /* segue */ }
  atualizarLinha_(tabE, e, { evento_id: 'apagado (' + String(motivo).slice(0, 80) + ')' });
  var agora = new Date().toISOString(), tabZ = (ctx && ctx.prazos) || tabela_('Prazos'), tabT = (ctx && ctx.tarefas) || tabela_('Tarefas');
  tabZ.linhas.filter(function (z) { return z.id === e.prazo_id && SITUACOES_ABERTAS.indexOf(z.situacao) >= 0; }).forEach(function (z) {
    atualizarLinha_(tabZ, z, { situacao: 'cancelado', atualizado_em: agora, atualizado_por: 'robô', observacoes: (z.observacoes || '') + ' | ' + motivo + ' (robô, ' + dataBR_(hojeSP_()) + ')' }); });
  var marca = '[horaato:' + e.numero + ':' + e.data + ']';
  tabT.linhas.filter(function (t) { return (t.descricao || '').indexOf(marca) >= 0 && !t.concluida_em && t.situacao !== 'cancelada'; }).forEach(function (t) {
    atualizarLinha_(tabT, t, { situacao: 'cancelada', atualizado_em: agora, atualizado_por: 'robô', historico: ((t.historico || '') + '\n' + motivo).trim() }); });
}
/** 8.62 (pedido da usuária: indicações da Dra. Juliana Cachoeira — "nem todos que estão na lista estão no sistema; os que fecharem,
 *  coloque que foi indicação"): Config INDICACOES_PENDENTES = [{tel, nome, indicadora, pct, base}] (só na planilha/banco, nunca no código).
 *  Cliente cadastrado com um desses telefones (8 últimos dígitos de qualquer número do cadastro) ganha a indicação e sai da lista. */
function hashCurto_(t) { var h1 = 5381, h2 = 52711; t = String(t || ''); for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h1 = (h1 * 33) ^ c; h2 = (h2 * 33) ^ c; h1 |= 0; h2 |= 0; } return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36); }
function nomeBateTexto_(nome, texto) {
  var ws = nomeComparavel_(nome).split(' ').filter(function (w) { return w.length > 2 && !/\d/.test(w); });
  if (!ws.length) return false;
  var t = ' ' + nomeComparavel_(texto) + ' ';
  if (t.indexOf(' ' + ws[0] + ' ') < 0) return false;
  return ws.length === 1 || ws.slice(1).some(function (w) { return t.indexOf(' ' + w + ' ') >= 0; });
}
function clienteDoProcesso_(proc) {
  if (!proc) return '';
  var n = proc.cliente_nome || '';
  if ((!n || /a identificar/i.test(n)) && proc.cliente_id) { var c = tabela_('Clientes').linhas.filter(function (x) { return x.id === proc.cliente_id; })[0]; if (c) n = c.nome || ''; }
  return /a identificar|sigilo|segredo/i.test(n) || n.length < 5 ? '' : n;
}
function diffDias_(a, b) {
  return Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 86400000);
}

/* ---------- Leitura do Gmail (eproc TJSC/JFSC e PJe TRT) ---------- */

var RE_CNJ = /(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})/;

/** Confere o dígito verificador do número CNJ (módulo 97). Número com dígito errado não é achado no PJe/eproc nem no DataJud. */
function mascaraCnj_(n) {
  n = String(n).replace(/\D/g, '');
  if (n.length !== 20) return '';
  return n.slice(0, 7) + '-' + n.slice(7, 9) + '.' + n.slice(9, 13) + '.' + n.slice(13, 14) + '.' + n.slice(14, 16) + '.' + n.slice(16);
}

function dataBR_(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : ''; }

/* ---------- Prazos: leitura e edição pelo painel ---------- */

/** 8.19: prazos do robô no PJe lançados pela regra antiga (ciência tácita 10 dias depois da expedição) passam a contar da publicação
 *  no DJEN (dia útil seguinte à expedição, ou a data exata se o DJEN do mesmo processo já chegou). Não mexe em conferido, vinculado
 *  nem em audiência/perícia. Roda uma vez sozinho (Config FIX_PRAZOS_819) e pelo botão em Intimações e prazos (prévia + aplicar). */
function inicioAcoes_(d, u) {
  var hoje = hojeSP_(), em3 = somarDias_(hoje, 3), em7 = somarDias_(hoje, 7), itens = [];
  var procs = {}, nomes = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  tabela_('Clientes').linhas.forEach(function (c) { nomes[c.id] = c.nome; });
  var usuarios = {}; usuarios_().forEach(function (x) { usuarios[x.usuario] = x.nome || x.usuario; });
  var nomeDe = function (us) { return us ? (usuarios[us] || us) : ''; };
  var cli = function (z) { var p = procs[z.processo_id] || {}; return nomes[p.cliente_id] || p.cliente_nome || 'cliente a identificar'; };
  var prazos = tabela_('Prazos').linhas, porId = {};
  prazos.forEach(function (z) {
    porId[z.id] = z;
    var fila = filaPrazo_(z); if (!fila) return;
    var base = { id: z.id, link: '#/prazo/' + z.id, fatal: z.fatal || '', quem: nomeDe(z.responsavel), quem_us: z.responsavel || '', sub: cli(z) + ' · ' + z.numero };
    if (fila === 'conferir' && /⚠ ATENÇÃO/.test(z.resumo_ia || ''))
      itens.push(Object.assign(base, { tipo: 'divergencia', nivel: 'conferir', ordem: 1, titulo: 'A IA achou outro prazo: ' + (z.descricao || 'prazo').slice(0, 90), acao: 'Abrir no tribunal, conferir os dias e confirmar a data' }));
    else if (fila === 'conferir' && (!z.fatal || z.fatal <= em3))
      itens.push(Object.assign(base, { tipo: 'provisorio', nivel: 'conferir', ordem: 2, titulo: (z.fatal ? 'Provisório vence ' + dataBR_(z.fatal) : 'Prazo sem data') + ': ' + (z.descricao || '').replace(/PROVISÓRIO:?\s*/i, '').slice(0, 80), acao: 'Conferir no tribunal hoje' }));
    else if (fila !== 'conferir' && z.fatal && z.fatal <= somarDias_(hoje, 2) && !z.responsavel)
      itens.push(Object.assign(base, { tipo: 'semresp', nivel: 'risco', ordem: 0, titulo: 'Vence ' + (z.fatal === hoje ? 'HOJE' : dataBR_(z.fatal)) + ' e ninguém assumiu: ' + (z.descricao || '').replace(/PROVISÓRIO:?\s*/i, '').slice(0, 80), acao: 'Definir quem faz ("Eu faço" / "Passar para")' }));
  });
  // intimações a fazer sem ninguém cuidando (só a conta: a lista completa fica em Intimações e prazos)
  var comTarefa = {};
  tabela_('Tarefas').linhas.forEach(function (t) { var m = /\[intim:([^\]]+)\]/.exec(t.descricao || ''); if (m && t.situacao !== 'cancelada') comTarefa[m[1]] = 1; });
  var semResp = 0, semRespRecentes = 0, limite30 = somarDias_(hoje, -30);
  tabela_('Intimacoes').linhas.forEach(function (i) {
    if (i.terminada_por) return;
    var z = porId[i.prazo_id];
    if (z && (z.situacao === 'cumprido' || z.situacao === 'cancelado')) return;
    if ((z && z.responsavel) || comTarefa[i.id]) return;
    semResp++; if (String(i.recebido_em || '').slice(0, 10) >= limite30) semRespRecentes++;
  });
  // audiências e perícias dos próximos 7 dias: sem horário ou cliente ainda não avisado
  var sec = respSecretaria_(), porNumero = {};
  Object.keys(procs).forEach(function (k) { if (procs[k].numero) porNumero[procs[k].numero] = procs[k]; });
  // 8.21: os três avisos (1 semana, véspera útil, no dia) — o que está na hora e ninguém fez aparece aqui
  audienciasLista_(7).forEach(function (e) {
    var quem = nomeDe(sec), sub = (e.cliente ? e.cliente + ' · ' : '') + (e.numero || e.titulo || '');
    var tit = e.nome.charAt(0).toUpperCase() + e.nome.slice(1) + ' em ' + dataBR_(e.data) + (e.hora ? ' às ' + e.hora : '');
    if (!e.hora) itens.push({ tipo: 'semhora', nivel: 'aviso', ordem: 3, titulo: tit + ' — sem horário', sub: sub, quem: quem, quem_us: sec || '', acao: 'Abrir o processo e lançar o horário na agenda', link: '#/audiencias', fatal: e.data });
    if (e.devido) itens.push({ tipo: 'aviso', nivel: e.devido === 'semana' ? 'aviso' : 'risco', ordem: e.devido === 'semana' ? 4 : 1, titulo: tit + ' — falta o aviso ' + NOME_AVISO_ATO[e.devido], sub: sub, quem: quem, quem_us: sec || '', acao: 'Avisar o cliente no WhatsApp (Audiências)', link: '#/audiencias', fatal: e.data });
    if (e.tipo === 'instrucao' && !e.testemunhas.length) itens.push({ tipo: 'testemunhas', nivel: 'aviso', ordem: 4, titulo: tit + ' — testemunhas não anotadas', sub: sub, quem: quem, quem_us: sec || '', acao: 'Perguntar ao cliente e anotar nome, CPF e telefone (Audiências)', link: '#/audiencias', fatal: e.data });
  });
  // 8.55 (caso da Joyce): audiência/perícia designada sem data no painel = risco (vermelho), com quem cuida e há quantos dias
  atosSemDataAbertos_().forEach(function (x) {
    itens.push({ tipo: 'semdata', nivel: 'risco', ordem: 0, titulo: (x.pericia ? 'Perícia' : 'Audiência') + ' designada SEM DATA no painel' + (x.dias ? ' — há ' + x.dias + ' dia' + (x.dias > 1 ? 's' : '') : ''),
      sub: x.numero, quem: nomeDe(x.responsavel), quem_us: x.responsavel, acao: 'Abrir no PJe/eproc e lançar a data em Audiências', link: '#/audiencias' });
  });
  itens.sort(function (a, b) { return (a.ordem - b.ordem) || ((a.fatal || '9') < (b.fatal || '9') ? -1 : (a.fatal || '9') > (b.fatal || '9') ? 1 : 0); });
  return { itens: itens.slice(0, 40), total: itens.length, intimSemResp: semResp, intimSemRespRecentes: semRespRecentes };
}

/** 8.53.3 (pedido da usuária: "arrumar a IA"): o aviso "⚠ ATENÇÃO: o texto fala em N dias" só vale se (1) N está ESCRITO no texto do ato
 *  (a IA chegou a citar "15 dias (art. 6º do CPC)" num texto que só dizia "no prazo estabelecido") e (2) N ainda é diferente do prazo ATUAL
 *  (o prazo foi corrigido para 10 dias e o aviso "o painel calculou 5" ficava lá). Sem o texto inteiro à mão, confere só o (2). */
var EXTENSO_DIAS_ = { 2: 'dois', 3: 'tr[eê]s', 5: 'cinco', 8: 'oito', 10: 'dez', 15: 'quinze', 20: 'vinte', 30: 'trinta', 48: 'quarenta e oito', 60: 'sessenta' };
function prazoNoTexto_(texto, n) {
  var t = String(texto || '');
  if (new RegExp('(^|[^0-9])0?' + n + '\\s*(\\([^)]{0,25}\\)\\s*)?(dias|horas)', 'i').test(t)) return true;
  return !!EXTENSO_DIAS_[n] && new RegExp('\\b' + EXTENSO_DIAS_[n] + '\\)?\\s*(dias|horas)', 'i').test(t);
}
function resumoIaLimpo_(resumo, z, texto) {
  var r = String(resumo || ''); if (!r) return r;
  var m = /⚠ ATENÇÃO: o texto fala em (\d+) dias e o painel calculou (\d+)[^·]*/.exec(r);
  var cit = /Prazo citado no texto: (\d+) dias?( \([^)]*\))?/.exec(r);
  var n = m ? +m[1] : cit ? +cit[1] : 0;
  var inventado = n && texto && String(texto).length < 1490 && !/pela publica[cç][aã]o/i.test(r) && !prazoNoTexto_(texto, n);
  if (m && (inventado || (z && +z.dias === n))) r = r.replace(m[0], '').replace(/\s*·\s*$/, '').replace(/·\s*·/g, '·');
  if (cit && inventado) r = r.replace(cit[0], 'Prazo: o texto não diz o número de dias').replace(/·\s*·/g, '·');
  return r.trim();
}
function prazoPublico_(z, procs, nomes) {
  var p = procs[z.processo_id] || {};
  var x = limpar_(z);
  x.resumo_ia = resumoIaLimpo_(z.resumo_ia, z, ((prazoPublico_.intims || {})[z.intimacao_id] || {}).texto); // 8.53.3
  x.cliente = nomes[p.cliente_id] || p.cliente_nome || '';
  x.cliente_id = p.cliente_id || '';
  x.telefone = (prazoPublico_.tel || {})[p.cliente_id] || '';
  x.tribunal = p.tribunal || tribunalDoNumero_(z.numero);
  x.orgao = p.orgao || '';
  x.sistema = p.sistema || '';
  x.fila = filaPrazo_(z);
  x.avisar_cliente = avisoClienteDe_(z, (prazoPublico_.intims || {})[z.intimacao_id]);
  x.gmail = ((prazoPublico_.intims || {})[z.intimacao_id] || {}).gmail || ''; // 8.48: o aviso do tribunal foi aberto/apagado no Gmail?
  x.divergencia = SITUACOES_ABERTAS.indexOf(z.situacao) >= 0 && z.situacao !== 'conferido' && /⚠ ATENÇÃO/.test(x.resumo_ia || '');
  // 8.37.3 (pedido da usuária: "quero que sempre veja se está no prazo"): se a IA leu outro nº de dias no texto do ato, mostra a data
  // final POR ESSE TEXTO ao lado da do painel (a do painel continua valendo: na dúvida, a mais curta). Só informa; nunca muda o prazo.
  if (x.divergencia && z.ciencia) {
    var mT = /Prazo citado no texto:\s*(\d{1,3})\s*dias?/i.exec(x.resumo_ia || '');
    if (mT && +mT[1] !== +z.dias) { try { x.fatal_texto = calcularFatal_(z.ciencia, mT[1], /corrid/i.test(z.resumo_ia) ? 'corridos' : (z.contagem || 'uteis'), x.tribunal); x.dias_texto = +mT[1]; } catch (eT) { /* só informa */ } }
  }
  // 8.53.3: prazo contado pela intimação do EPROC (tácita/confirmada) e o DJEN publicou o mesmo ato antes → mostra a data pela publicação.
  // 8.54: a revisão do robô passa a data do prazo para a publicação (a mais curta); este aviso só aparece até a próxima rodada ou num prazo conferido.
  if (SITUACOES_ABERTAS.indexOf(z.situacao) >= 0 && z.dias && /tácita|confirmada/i.test(z.ciencia_tipo || '') && (prazoPublico_.djen || {})[z.numero] && !portaisLidos_()[x.tribunal || tribunalDoNumero_(z.numero)]) {
    var mE = /\((\d{2})\/(\d{2})\/(\d{4})\)/.exec(z.ciencia_tipo || ''), exped = mE ? mE[3] + '-' + mE[2] + '-' + mE[1] : (/confirmada/i.test(z.ciencia_tipo || '') ? z.ciencia : '');
    var disp = exped && prazoPublico_.djen[z.numero].filter(function (dd) { var k = diffDias_(dd, exped); return k >= -2 && k <= 4; }).sort()[0];
    if (disp) {
      try {
        if (!prazoPublico_.feriados) prazoPublico_.feriados = mapaFeriados_();
        var pub = proximoUtil_(disp, x.tribunal, prazoPublico_.feriados, true), fd = calcularFatal_(pub, z.dias, z.contagem, x.tribunal, prazoPublico_.feriados);
        if (fd && z.fatal && fd < z.fatal) { x.fatal_djen = fd; x.djen_pub = pub; }
      } catch (eD) { /* só informa */ }
    }
  }
  return x;
}
/** 8.10: fila do prazo — 'conferir' (provisório, a definir ou IA divergente: abrir no tribunal), 'calculado' (robô calculou, falta
    confirmar a data), 'confirmado' (alguém conferiu). Fechados = ''. */
function filaPrazo_(z) {
  if (SITUACOES_ABERTAS.indexOf(z.situacao) < 0) return '';
  if (z.situacao === 'conferido') return 'confirmado';
  if (z.situacao === 'a definir' || /PROVISÓRIO/i.test(z.descricao || '') || /⚠ ATENÇÃO/.test(resumoIaLimpo_(z.resumo_ia, z) || '')) return 'conferir';
  return 'calculado';
}

function listarPrazos_(d) {
  var procs = {}, nomes = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  var tel = {};
  tabela_('Clientes').linhas.forEach(function (c) { nomes[c.id] = c.nome; tel[c.id] = c.telefone; });
  prazoPublico_.tel = tel;
  var intims = {}; try { tabela_('Intimacoes').linhas.forEach(function (i) { intims[i.id] = { movimento: i.movimento, texto: String(i.texto || '').slice(0, 1500), gmail: i.gmail_apagado_em ? 'apagado' : i.gmail_lido_em ? 'aberto' : i.gmail_id ? 'nao' : '' }; }); } catch (e) { /* segue */ }
  prazoPublico_.intims = intims;
  // 8.53.3: publicações do DJEN por processo (para mostrar, nos prazos contados pelo eproc, a data pela publicação — que costuma ser ~10 dias antes)
  var djenPorNum = {}; try { tabela_('Intimacoes').linhas.forEach(function (i) { if (i.fonte === 'DJEN' && i.numero) (djenPorNum[i.numero] = djenPorNum[i.numero] || []).push(String(i.recebido_em || '').slice(0, 10)); }); } catch (e) { /* segue */ }
  prazoPublico_.djen = djenPorNum; prazoPublico_.feriados = null;
  var limiteFechados = somarDias_(hojeSP_(), -30);
  return tabela_('Prazos').linhas
    .filter(function (z) {
      if (d.processo_id && z.processo_id !== d.processo_id) return false;
      return SITUACOES_ABERTAS.indexOf(z.situacao) >= 0 || (d.encerrados && (z.atualizado_em || '').slice(0, 10) >= limiteFechados);
    })
    .map(function (z) { return prazoPublico_(z, procs, nomes); })
    .sort(function (a, b) { return (a.fatal || '0000') < (b.fatal || '0000') ? -1 : 1; });
}

function listarIntimacoes_(d) {
  var lim = Math.min(parseInt(d.limite, 10) || 50, 300);
  var q = normalizar_(d.busca || '');
  var prazos = {}, atos = {};
  tabela_('Prazos').linhas.forEach(function (z) {
    prazos[z.id] = z;
    if (/^ato:/.test(z.observacoes || '') && z.intimacao_id) atos[z.intimacao_id] = { tipo: String(z.observacoes).slice(4).split(' | ')[0], data: z.fatal, prazo_id: z.id };
  });
  var procs = {}, clis = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  var respIntim = {};
  tabela_('Tarefas').linhas.forEach(function (t) { var m = /\[intim:([^\]]+)\]/.exec(t.descricao || ''); if (m && t.situacao !== 'cancelada') respIntim[m[1]] = t.responsavel; });
  var lista = tabela_('Intimacoes').linhas;
  if (d.abertas) lista = lista.filter(function (i) {
    if (i.terminada_por || movimentoPuro_(i)) return false; // 8.53: movimentação sem prazo não é intimação para fazer
    var z = prazos[i.prazo_id];
    return !(z && (z.situacao === 'cumprido' || z.situacao === 'cancelado'));
  });
  if (q) lista = lista.filter(function (i) { return normalizar_([i.numero, i.movimento, i.partes_cliente, i.fonte, i.texto].join(' ')).indexOf(q) >= 0; });
  var total = lista.length;
  return { total: total, lista: lista.slice()
    .sort(function (a, b) { return a.recebido_em < b.recebido_em ? 1 : -1; })
    .slice(0, lim)
    .map(function (i) {
      var x = limpar_(i); x.texto = String(x.texto || '').slice(0, 600);
      var z = prazos[i.prazo_id];
      if (z) x.prazo = { id: z.id, fatal: z.fatal, situacao: z.situacao, descricao: String(z.descricao || '').slice(0, 120), responsavel: z.responsavel || '' };
      x.responsavel = (z && z.responsavel) || respIntim[i.id] || '';
      if (atos[i.id]) x.ato = atos[i.id];
      var c = clis[(procs[i.processo_id] || {}).cliente_id];
      if (c) { x.cliente = c.nome; x.telefone = c.telefone || ''; }
      return x;
    }) };
}

/* ================================================================== */
/* 8.55 Caixa de entrada das intimações (pedido da usuária, 22/11/2026: "faça todas essas diferenças do Astrea")      */
/* Cada intimação que chega fica "não tratada" até alguém TRATAR (prazo, audiência, tarefa, evento, histórico),       */
/* CONCLUIR (só ciência) ou DESCARTAR. O robô continua criando o prazo sozinho (regra "nunca sem data"); a caixa      */
/* mostra o que chegou hoje, o que já foi tratado e sugere o prazo + as tarefas de preparação (IA ou modelo por ato). */
/* 👎 numa sugestão ensina: a tarefa recusada 2 vezes (mais recusada que aceita) para de ser sugerida para aquele ato. */
/* ================================================================== */
var CAIXA_DESDE_PADRAO = '2026-11-16'; // a caixa começa uma semana antes de ser ligada (o que veio antes já foi tratado no fluxo antigo)
function caixaDesde_() { return config_('CAIXA_DESDE') || CAIXA_DESDE_PADRAO; }
/** Situação da intimação na caixa: nao | tratada | descartada | robo (o robô já resolveu: outra parte, só movimentação, confirmação…). */
var HOJE_CAIXA_ = { em: 0, dia: '' };
function hojeCaixa_() { if (Date.now() - HOJE_CAIXA_.em > 60000) { HOJE_CAIXA_ = { em: Date.now(), dia: hojeSP_() }; } return HOJE_CAIXA_.dia; }
function statusCaixa_(i, prazos) {
  if (i.tratamento === 'descartada') return 'descartada';
  if (i.tratamento === 'nao_feita') return 'nao_feita';
  if (i.tratada_em) return 'tratada';
  if (i.terminada_por) return /^robô/.test(i.terminada_por) ? 'robo' : 'tratada';
  var z = prazos && i.prazo_id ? prazos[i.prazo_id] : null; // o prazo ligado já foi cumprido/cancelado = já foi tratada no fluxo antigo
  if (z && (z.situacao === 'cumprido' || z.situacao === 'cancelado')) return 'tratada';
  // 8.57 (pedido da usuária: "tire as vencidas do dia passado"): prazo do painel já venceu e ninguém resolveu = "Não foi feita" NA HORA
  // (o robô grava a baixa em seguida, baixarCaixaVencida_). Audiência/perícia ("ato:") não entra aqui.
  if (z && z.fatal && !/^ato:/.test(z.observacoes || '') && z.fatal < hojeCaixa_()) return 'nao_feita';
  return 'nao';
}
/** Entra na caixa o que é INTIMAÇÃO para o escritório: publicação no DJEN, aviso com prazo, ou expedição/confirmação de intimação, citação ou
 *  notificação. Movimentação comum (distribuição, juntada, conclusão…) não entra: vai para "Andamentos importantes" quando importa. */
var RE_INTIM_CAIXA_ = /(expedid|confirmad|certificad)[^|]{0,40}(intima|cita[çc]|notifica)|notifica[çc][ãa]o com documento/i;
function naCaixa_(i, desde, prazos) {
  var z = i.prazo_id && prazos ? prazos[i.prazo_id] : null;
  var zAberto = !!(z && SITUACOES_ABERTAS.indexOf(z.situacao) >= 0 && !/^ato:/.test(z.observacoes || ''));
  // 8.70 (pedido da usuária, 30/11: "no eproc tem mais de 1, por que só tem 1 aqui"): prazo EM ABERTO entra em "Para resolver" mesmo que a
  // intimação tenha chegado antes do início da caixa (CAIXA_DESDE) — antes os prazos de intimações de outubro/início de novembro sumiam da lista.
  if ((String(i.recebido_em || '').slice(0, 10) < desde && !zAberto) || statusCaixa_(i, prazos) === 'robo' || movimentoPuro_(i)) return false;
  // 8.70: o portal manda — DJEN/e-mail SEM prazo de tribunal com portal lido (pauta, lista de distribuição…) é só registro (o portal já trouxe)
  if (!i.prazo_id && !/painel do advogado|\(portal\)/.test(i.fonte || '') && portalCobre_(i.tribunal || tribunalDoNumero_(i.numero), i.numero)) return false;
  return !!i.prazo_id || i.fonte === 'DJEN' || RE_INTIM_CAIXA_.test(i.movimento || '');
}
/* 8.56 (pedido da usuária, 24/11/2026: "as intimações que não foram feitas, coloque que não foi feito, porém dê baixa, pois já não serve; quero que
 * apareçam a do dia e as dos próximos dias no Para resolver, não as antigas"): intimação ainda "para resolver" cujo prazo do painel JÁ VENCEU, ou
 * sem prazo e recebida há mais de 5 dias, sai da fila como "Não feita" (com o motivo). Nada é apagado: fica no filtro "Não feitas". O PRAZO em si
 * segue a regra dele (baixarVencidos844_: só sai depois de 10 dias úteis, porque o PJe às vezes dá mais dias). Robôs do escritório + aquecedor. */
var ROTULO_ATO = { pericia: 'Quesitos / perícia', laudo: 'Impugnar o laudo', audiencia: 'Audiência', instrucao: 'Audiência de instrução', sentenca: 'Recurso? (sentença)',
  acordao: 'Recurso? (acórdão)', contrarrazoes: 'Contrarrazões', contestacao: 'Contestação', replica: 'Réplica', emenda: 'Emendar a inicial', calculos: 'Conferir cálculos',
  valores: 'Levantar valores', embargos: 'Responder embargos', acordo: 'Acordo', manifestacao: 'Manifestação', ciencia: 'Só ciência', nada: 'Nada a fazer' };
// quem: resp (quem cuida do prazo) | sec (secretaria). antes: dias úteis antes da data final; 'ja' = no próximo dia útil.
var TAREFAS_ATO = {
  pericia: [['Avisar o cliente sobre a perícia (data, local, o que levar)', 'cliente', 'sec', 'ja', 'alta'], ['Analisar o objeto da perícia', 'prazo', 'resp', 4, 'normal'],
    ['Elaborar os quesitos e indicar assistente técnico', 'peticao', 'resp', 2, 'alta'], ['Protocolar quesitos e assistente técnico', 'protocolo', 'resp', 1, 'alta'],
    ['Conferir a data da perícia na agenda', 'audiencia', 'sec', 'ja', 'normal']],
  laudo: [['Mandar o laudo ao cliente (e ao assistente técnico)', 'cliente', 'sec', 'ja', 'normal'], ['Analisar o laudo pericial', 'prazo', 'resp', 3, 'alta'],
    ['Elaborar a manifestação / impugnação ao laudo', 'peticao', 'resp', 2, 'alta'], ['Protocolar a manifestação sobre o laudo', 'protocolo', 'resp', 1, 'alta']],
  audiencia: [['Avisar o cliente da audiência (é tentativa de acordo)', 'cliente', 'sec', 'ja', 'alta'], ['Combinar com o cliente o valor de acordo', 'cliente', 'resp', 5, 'alta'],
    ['Preparar a audiência (resumo do caso e proposta)', 'audiencia', 'resp', 2, 'normal'], ['Conferir o link / modalidade da audiência', 'audiencia', 'sec', 1, 'normal']],
  instrucao: [['Avisar o cliente da audiência de instrução', 'cliente', 'sec', 'ja', 'alta'], ['Pedir as testemunhas ao cliente (nome, CPF, telefone)', 'cliente', 'sec', 10, 'alta'],
    ['Orientar o cliente sobre o depoimento', 'cliente', 'resp', 3, 'alta'], ['Separar documentos e provas para a audiência', 'documentos', 'resp', 3, 'normal'],
    ['Preparar as perguntas da audiência', 'audiencia', 'resp', 2, 'normal']],
  sentenca: [['Avisar o cliente da sentença', 'cliente', 'resp', 'ja', 'alta'], ['Analisar a sentença', 'prazo', 'resp', 4, 'alta'],
    ['Decidir: recurso, embargos ou cumprimento', 'prazo', 'resp', 3, 'alta'], ['Elaborar o recurso / embargos (se for o caso)', 'peticao', 'resp', 2, 'alta'],
    ['Conferir preparo e custas', 'financeiro', 'resp', 2, 'normal'], ['Protocolar', 'protocolo', 'resp', 1, 'alta']],
  acordao: [['Avisar o cliente do acórdão', 'cliente', 'resp', 'ja', 'alta'], ['Analisar o acórdão', 'prazo', 'resp', 4, 'alta'],
    ['Decidir: recurso ou embargos de declaração', 'prazo', 'resp', 3, 'alta'], ['Elaborar o recurso (se for o caso)', 'peticao', 'resp', 2, 'alta'], ['Protocolar', 'protocolo', 'resp', 1, 'alta']],
  contrarrazoes: [['Ler o recurso da outra parte', 'prazo', 'resp', 4, 'normal'], ['Elaborar as contrarrazões', 'peticao', 'resp', 2, 'alta'],
    ['Protocolar as contrarrazões', 'protocolo', 'resp', 1, 'alta'], ['Avisar o cliente que a outra parte recorreu', 'cliente', 'sec', 'ja', 'normal']],
  contestacao: [['Avisar o cliente e pedir os documentos', 'cliente', 'sec', 'ja', 'alta'], ['Elaborar a contestação / defesa', 'peticao', 'resp', 3, 'alta'],
    ['Protocolar a defesa', 'protocolo', 'resp', 1, 'alta']],
  replica: [['Ler a contestação e os documentos', 'prazo', 'resp', 4, 'normal'], ['Pedir documentos ao cliente (se precisar)', 'documentos', 'sec', 'ja', 'normal'],
    ['Elaborar a réplica', 'peticao', 'resp', 2, 'alta'], ['Protocolar a réplica', 'protocolo', 'resp', 1, 'alta']],
  emenda: [['Ver o que o juiz pediu na emenda', 'prazo', 'resp', 3, 'alta'], ['Pedir os documentos ao cliente', 'documentos', 'sec', 'ja', 'alta'],
    ['Elaborar a emenda à inicial', 'peticao', 'resp', 2, 'alta'], ['Protocolar a emenda', 'protocolo', 'resp', 1, 'alta']],
  calculos: [['Conferir os cálculos', 'prazo', 'resp', 3, 'alta'], ['Elaborar a manifestação sobre os cálculos', 'peticao', 'resp', 2, 'alta'], ['Protocolar', 'protocolo', 'resp', 1, 'alta']],
  valores: [['Conferir o valor liberado', 'financeiro', 'resp', 'ja', 'alta'], ['Pedir os dados bancários ao cliente', 'cliente', 'sec', 'ja', 'normal'],
    ['Peticionar o levantamento / alvará', 'peticao', 'resp', 2, 'alta'], ['Lançar o valor no financeiro', 'financeiro', 'resp', 1, 'normal']],
  embargos: [['Analisar os embargos', 'prazo', 'resp', 3, 'normal'], ['Elaborar a resposta aos embargos', 'peticao', 'resp', 2, 'alta'], ['Protocolar', 'protocolo', 'resp', 1, 'alta']],
  acordo: [['Avisar o cliente do acordo', 'cliente', 'sec', 'ja', 'alta'], ['Lançar o acordo e os honorários no financeiro', 'financeiro', 'resp', 'ja', 'alta'],
    ['Acompanhar os pagamentos do acordo', 'financeiro', 'sec', 'ja', 'normal']],
  manifestacao: [['Ler o despacho / decisão e ver o que fazer', 'prazo', 'resp', 3, 'normal'], ['Elaborar a manifestação', 'peticao', 'resp', 2, 'alta'],
    ['Protocolar a manifestação', 'protocolo', 'resp', 1, 'alta']],
  ciencia: []
};
var CAT_IA_ = { falar_cliente: 'cliente', cliente: 'cliente', peticao: 'peticao', protocolo: 'protocolo', documentos: 'documentos', audiencia: 'audiencia', prazo: 'prazo',
  extrajudicial: 'extrajudicial', financeiro: 'financeiro', administrativo: 'administrativo' };
function iaDados_(i) { try { var o = JSON.parse(i.ia_dados || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
/* 8.58.7 (pedido da usuária, caso do Sávio): o PJe manda "Notificação com documento anexado" logo depois que NÓS distribuímos a ação — é a
 * notificação inicial da RECLAMADA, não é para nós. Regra: aviso em PDF do PJe + o nosso cliente é o polo ativo (ou o processo nasceu da nossa
 * petição inicial) + processo cadastrado há no máximo 30 dias + é o primeiro aviso daquele número = nada a fazer (sem prazo). */
var RE_NOTIF_PDF_ = /^Notificação com documento anexado/;
function poloAtivo_(proc) {
  if (!proc) return false;
  if (proc.polo) return /ativo|autor|requerente|reclamante|exequente|impetrante/.test(normalizar_(proc.polo));
  return !!(proc.inicial_feita_em || proc.origem === 'documentos');
}
function notifInicialNossa_(i, proc, primeiraDoNum) {
  if (!RE_NOTIF_PDF_.test(i.movimento || '') || !proc || !proc.id || !poloAtivo_(proc)) return false;
  var rec = String(i.recebido_em || '').slice(0, 10), cri = String(proc.criado_em || '').slice(0, 10);
  if (!cri || !rec) return false;
  var d = diffDias_(rec, cri); if (d < -1 || d > 30) return false;
  return !primeiraDoNum || primeiraDoNum >= rec;
}
/** Robôs do escritório: tira da caixa e cancela o prazo provisório das notificações iniciais da outra parte (processo distribuído por nós). */
function atoDaIntimacao_(i, z, ia, proc) {
  ia = ia || iaDados_(i);
  var djT = String(i.texto || '').split(/— Do (?:DJEN|e-mail)[^:]*:/)[1] || ''; // 8.76: o texto do DJEN juntado à intimação do portal também conta
  var t = normalizar_([z ? z.descricao : '', ia.ato || '', ia.providencia || '', ia.pericia || '', ia.audiencia || '', String(i.movimento || '').replace(/\(PDF no e-mail[^)]*\)/, ''), String(i.texto || '').slice(0, 1500), djT.slice(0, 1500)].join(' '));
  if (/^ato:/.test((z && z.observacoes) || '')) return /per[ií]cia/.test(normalizar_(z.observacoes)) ? 'pericia' : (/instru/.test(normalizar_(z.observacoes)) ? 'instrucao' : 'audiencia');
  if (/manifestar_laudo|laudo_apresentado|laudo pericial|sobre o laudo|esclarecimentos do perito/.test(t)) return 'laudo';
  if (/quesitos|nomeacao_perito|pericia|perito/.test(t)) return 'pericia';
  if (/audiencia/.test(t) && /(designad|redesignad|designo|pauta|intimad|comparec)/.test(t)) return /instrucao|prosseguimento|una\b/.test(t) ? 'instrucao' : 'audiencia';
  if (/homologa\w* (o |do )?acordo|acordo homologado|termo de acordo/.test(t)) return 'acordo';
  if (/contrarraz/.test(t)) return 'contrarrazoes';
  if (/alvara|rpv|precatorio|requisicao de pagamento|levantamento/.test(t)) return 'valores';
  if (/acordao/.test(t)) return 'acordao';
  if (/sentenc/.test(t) && !/cumprimento de sentenc/.test(t)) return 'sentenca';
  if (/embargos de declaracao opostos|contrarrazoes aos embargos|manifestar sobre os embargos/.test(t)) return 'embargos';
  if (/emenda|emendar/.test(t)) return 'emenda';
  if (/calculos|liquidacao/.test(t)) return 'calculos';
  if (/replica|sobre a contestacao|sobre a defesa/.test(t)) return 'replica';
  // 8.58.7: quem contesta é o réu/reclamado — se o nosso cliente é o polo ativo, citação/defesa é da OUTRA parte (só ciência)
  if (/contestac|apresentar defesa|citad|citacao/.test(t)) return poloAtivo_(proc) && proc.polo ? 'ciencia' : 'contestacao';
  if (z && SITUACOES_ABERTAS.indexOf(z.situacao) >= 0) return 'manifestacao';
  return z ? 'manifestacao' : 'ciencia';
}
/* ---- Aprendizado (👍/👎) ---- */
function chaveApr_(ato, titulo) { return (ato || 'geral') + '|' + nomeComparavel_(titulo).slice(0, 80); }
function aprendizado_() {
  var m = {}; try { tabela_('IaAprendizado').linhas.forEach(function (r) { if (r.chave) m[r.chave] = r; }); } catch (e) { /* aba nova */ }
  return m;
}
function recusada_(apr, ato, titulo) {
  var r = apr[chaveApr_(ato, titulo)]; if (!r) return false;
  var rej = +r.rejeitadas || 0, ac = +r.aceitas || 0;
  return rej >= 2 && rej > ac;
}
function venceTarefa_(antes, fatal, hoje, fer) {
  var amanha = somarDias_(hoje, 1);
  try { amanha = proximoUtil_(hoje, 'todos', fer, true) || amanha; } catch (e) { /* segue */ }
  if (antes === 'ja' || !fatal) return fatal && amanha > fatal ? (fatal < hoje ? hoje : fatal) : amanha;
  var d = fatal; for (var k = 0; k < +antes; k++) d = utilAntes_(d, fer);
  if (d < hoje) d = hoje;
  return d > fatal ? fatal : d;
}
/** O que o painel sugere para tratar a intimação: o prazo (do robô) + as tarefas de preparação, com responsável e data. */
function sugestaoTratamento_(i, z, proc, ctx) {
  ctx = ctx || {};
  var ia = iaDados_(i), ato = atoDaIntimacao_(i, z, ia, proc), hoje = hojeSP_(), fer = ctx.fer || (ctx.fer = mapaFeriados_());
  var apr = ctx.apr || (ctx.apr = aprendizado_());
  proc = proc || {};
  var outra = /outra parte/.test(i.terminada_por || '');
  if (!ctx.primeira) { ctx.primeira = {}; tabela_('Intimacoes').linhas.forEach(function (x) { var d = String(x.recebido_em || '').slice(0, 10); if (x.numero && d && (!ctx.primeira[x.numero] || d < ctx.primeira[x.numero])) ctx.primeira[x.numero] = d; }); }
  var nada = notifInicialNossa_(i, proc, ctx.primeira[i.numero]);
  if (nada) { ato = 'nada'; outra = true; }
  var resp = (z && z.responsavel) || proc.responsavel || quemDa_('prazo', proc.area, i.numero) || '';
  var sec = ctx.sec !== undefined ? ctx.sec : (ctx.sec = respSecretaria_() || '');
  var fonte = 'modelo', modelo = TAREFAS_ATO[ato] || [];
  var iaT = Array.isArray(ia.tarefas) ? ia.tarefas.filter(function (x) { return x && x.titulo; }).slice(0, 6) : [];
  if (iaT.length) { fonte = 'ia'; modelo = iaT.map(function (x) { return [String(x.titulo).slice(0, 140), CAT_IA_[x.tipo] || 'outro', x.quem === 'secretaria' ? 'sec' : 'resp', /^\d+$/.test(String(x.dias_antes)) ? +x.dias_antes : 'ja', 'normal']; }); }
  var fatal = z && z.fatal && SITUACOES_ABERTAS.indexOf(z.situacao) >= 0 ? z.fatal : '';
  if (ato === 'contestacao' && poloAtivo_(proc) && proc.polo) modelo = [];
  // 8.60.1: o robô já criou o checklist desta intimação ([prep:ID]) — a tela mostra "checklist já criado" e não repete
  if (!ctx.prep) { ctx.prep = {}; try { tabela_('Tarefas').linhas.forEach(function (t) { var mp = /\[prep:([^\]]+)\]/.exec(t.descricao || ''); if (mp && t.situacao !== 'cancelada') ctx.prep[mp[1]] = (ctx.prep[mp[1]] || 0) + 1; }); } catch (eP) { /* sem tarefas */ } }
  var jaCriadas = ctx.prep[i.id] || 0;
  if (jaCriadas) modelo = [];
  var tarefas = outra || ato === 'nada' ? [] : modelo.filter(function (m) { return !recusada_(apr, ato, m[0]); }).map(function (m, n) {
    return { n: n, titulo: m[0], categoria: m[1], quem: m[2], responsavel: m[2] === 'sec' ? (sec || resp) : resp, vence_em: venceTarefa_(m[3], fatal, hoje, fer), prioridade: m[4] };
  });
  // confiança: o ato veio do texto da publicação / IA segura = alta; prazo provisório (sem o texto) = baixa; 👎 no prazo deste ato baixa a confiança
  var conf = !z ? 60 : /PROVIS/i.test(z.descricao || '') ? 35 : ia.confiabilidade === 'alta' ? 92 : ia.confiabilidade === 'baixa' ? 55 : /identificado pelo texto|indicado na intima/.test(z.descricao || '') ? 85 : 75;
  var rp = apr[chaveApr_(ato, '__prazo__')]; if (rp && (+rp.rejeitadas || 0) > (+rp.aceitas || 0)) conf = Math.max(20, conf - 20);
  return {
    ato: ato, rotulo: ROTULO_ATO[ato] || ato, fonte: fonte, confianca: conf, outra_parte: outra, so_historico: outra || ato === 'ciencia' || ato === 'nada',
    nada: nada ? 'Notificação inicial da outra parte: o processo foi distribuído por nós (o cliente é o reclamante). Não há prazo para o escritório.' : '',
    providencia: ia.providencia || '', resumo: ia.resumo || '', checklist_criado: jaCriadas,
    prazo: z ? { id: z.id, descricao: z.descricao, fatal: z.fatal, dias: z.dias, contagem: z.contagem, situacao: z.situacao, responsavel: z.responsavel || resp,
      fila: filaPrazo_(z), ato: /^ato:/.test(z.observacoes || '') } : null,
    tarefas: tarefas
  };
}
function itemCaixa_(i, ctx) {
  var z = ctx.prazos[i.prazo_id], p = ctx.procs[i.processo_id] || ctx.procsNum[i.numero] || {}, c = ctx.clis[p.cliente_id] || {};
  var s = sugestaoTratamento_(i, z, p, ctx);
  return { id: i.id, recebido_em: i.recebido_em, fonte: i.fonte, numero: i.numero, tribunal: i.tribunal || p.tribunal || '', movimento: String(i.movimento || '').slice(0, 200),
    texto: String(i.texto || '').slice(0, 280), resumo_ia: String(i.resumo_ia || '').slice(0, 300), processo_id: p.id || '', cliente: c.nome || p.cliente_nome || '', cliente_id: c.id || '',
    responsavel: (z && z.responsavel) || p.responsavel || '', responsavel_nome: ctx.nomes[(z && z.responsavel) || p.responsavel] || '', status: statusCaixa_(i, ctx.prazos), tratamento: i.tratamento || '', tratada_por: i.tratada_por || i.terminada_por || '',
    tratada_em: i.tratada_em || i.terminada_em || '', ok_em: i.ok_em || '', ok_por: i.ok_por || '', gmail: i.gmail_apagado_em ? 'apagado' : i.gmail_lido_em ? 'aberto' : i.gmail_id ? 'nao' : '',
    sug: { ato: s.ato, rotulo: s.rotulo, fonte: s.fonte, confianca: s.confianca, outra_parte: s.outra_parte, so_historico: s.so_historico, n_tarefas: s.tarefas.length,
      prazo: s.prazo ? { id: s.prazo.id, fatal: s.prazo.fatal, descricao: String(s.prazo.descricao || '').slice(0, 120), situacao: s.prazo.situacao, fila: s.prazo.fila, ato: s.prazo.ato,
        // 8.77 (tela de Intimações nova): etapa "fazendo", quem cuida e de onde veio a data (portal × DJEN × cálculo)
        etapa: (z && z.etapa) || '', responsavel: (z && z.responsavel) || '', dias: s.prazo.dias || '', contagem: s.prazo.contagem || '', ciencia: (z && z.ciencia) || '',
        origem: String((z && z.origem) || '').slice(0, 80) } : null },
    so_prazo: !!i._soPrazo, prazo_id: i.prazo_id || '' };
}
function ctxCaixa_() {
  var ctx = { prazos: {}, procs: {}, procsNum: {}, clis: {}, nomes: {} };
  usuarios_().forEach(function (q) { ctx.nomes[q.usuario] = q.nome || q.usuario; });
  tabela_('Prazos').linhas.forEach(function (z) { ctx.prazos[z.id] = z; });
  tabela_('Processos').linhas.forEach(function (p) { ctx.procs[p.id] = p; if (p.numero && !ctx.procsNum[p.numero]) ctx.procsNum[p.numero] = p; });
  tabela_('Clientes').linhas.forEach(function (c) { ctx.clis[c.id] = c; });
  return ctx;
}
/** Rota intimacoes.caixa: placar do dia + gráfico da semana + lista (status nao|tratadas|descartadas|todas). */
function caixaIntimacoes_(d, u) {
  var hoje = hojeSP_(), desde = caixaDesde_(), ctx = ctxCaixa_(), status = d.status || 'nao', q = normalizar_(d.busca || '');
  var dia = function (iso) { return iso ? diaSP_(String(iso)) : ''; };
  var tudoI = tabela_('Intimacoes').linhas, prim = {};
  tudoI.forEach(function (x) { var d0 = String(x.recebido_em || '').slice(0, 10); if (x.numero && d0 && (!prim[x.numero] || d0 < prim[x.numero])) prim[x.numero] = d0; });
  ctx.primeira = prim;
  // 8.58.7: notificação inicial da outra parte (processo que nós distribuímos) não entra na caixa nem antes de o robô passar
  var todas = tudoI.filter(function (i) { return naCaixa_(i, desde, ctx.prazos) && !notifInicialNossa_(i, ctx.procs[i.processo_id] || ctx.procsNum[i.numero], prim[i.numero]); });
  // 8.70: todo prazo EM ABERTO aparece em "Para resolver" no dia dele, mesmo sem intimação na caixa (prazo criado à mão ou pela conferência)
  var cobertos = {}; todas.forEach(function (i) { if (i.prazo_id) cobertos[i.prazo_id] = 1; });
  var limiteV = somarDias_(hoje, -7);
  Object.keys(ctx.prazos).forEach(function (k) {
    var z = ctx.prazos[k];
    if (cobertos[z.id] || SITUACOES_ABERTAS.indexOf(z.situacao) < 0 || /^ato:/.test(z.observacoes || '') || !z.fatal || z.fatal < limiteV) return;
    todas.push({ id: 'Z:' + z.id, numero: z.numero, recebido_em: z.criado_em || (z.ciencia + 'T12:00:00.000Z'), fonte: /eproc|PJe/i.test(z.origem || '') ? String(z.origem).replace(/^vinculado ao /, '') : 'prazo do painel',
      tribunal: tribunalDoNumero_(z.numero), movimento: z.descricao || 'Prazo', texto: '', resumo_ia: z.resumo_ia || '', processo_id: z.processo_id || '', prazo_id: z.id, _soPrazo: true });
  });
  // 8.70 (pedido da usuária: sem repetido): várias intimações do MESMO prazo (DJEN + e-mail do PJe + portal) = UMA linha em "Para resolver";
  // fica a do portal, senão a do tribunal, senão a mais nova. Resolver/concluir/descartar uma fecha as outras do mesmo prazo (marcarTratada_).
  var peso = function (i) { return (/painel do advogado|\(portal\)/.test(i.fonte || '') ? 4 : /^(PJe|eproc)/.test(i.fonte || '') ? 2 : 0) + (i.texto ? 1 : 0); };
  var melhor = {};
  todas.forEach(function (i) { if (!i.prazo_id || statusCaixa_(i, ctx.prazos) !== 'nao') return; var m = melhor[i.prazo_id];
    if (!m || peso(i) > peso(m) || (peso(i) === peso(m) && String(i.recebido_em) > String(m.recebido_em))) melhor[i.prazo_id] = i; });
  todas = todas.filter(function (i) { return !i.prazo_id || statusCaixa_(i, ctx.prazos) !== 'nao' || melhor[i.prazo_id] === i; });
  var stOf = function (i) { return statusCaixa_(i, ctx.prazos); };
  var placar = { nao_hoje: 0, tratadas_hoje: 0, descartadas_hoje: 0, nao: 0, nao_feitas: 0, hoje: 0, proximos: 0, aguardando_ok: 0, descartadas7: 0 }, semana = [];
  // 8.58.6: o dia de FAZER = a data do prazo do painel (sem prazo, ou audiência/perícia = hoje). Resolver hoje = até hoje; Próximos dias = depois.
  var diaFazer = function (i) { var z = ctx.prazos[i.prazo_id]; return z && z.fatal && !/^ato:/.test(z.observacoes || '') && z.fatal > hoje ? z.fatal : hoje; };
  var esperaOk = function (i, st) { return st === 'tratada' && !i.ok_em && !!(i.tratada_em || i.terminada_por) && dia(i.tratada_em || i.terminada_em) >= somarDias_(hoje, -30); };
  var corte7 = somarDias_(hoje, -7);
  for (var k = 6; k >= 0; k--) semana.push({ dia: somarDias_(hoje, -k), recebidas: 0, tratadas: 0 });
  var idx = {}; semana.forEach(function (s, n) { idx[s.dia] = n; });
  todas.forEach(function (i) {
    var st = stOf(i), rec = String(i.recebido_em).slice(0, 10), tr = dia(i.tratada_em || i.terminada_em);
    if (st === 'nao') { placar.nao++; if (rec === hoje) placar.nao_hoje++; }
    if (st === 'tratada' && tr === hoje) placar.tratadas_hoje++;
    if (st === 'descartada' && tr === hoje) placar.descartadas_hoje++;
    if (st === 'nao_feita' && tr >= somarDias_(hoje, -30)) placar.nao_feitas++;
    if (st === 'nao') { if (diaFazer(i) > hoje) placar.proximos++; else placar.hoje++; }
    if (esperaOk(i, st)) placar.aguardando_ok++;
    if ((st === 'descartada' || st === 'nao_feita') && (tr || hoje) >= corte7) placar.descartadas7++;
    if (idx[rec] !== undefined) semana[idx[rec]].recebidas++;
    if (st !== 'nao' && idx[tr] !== undefined) semana[idx[tr]].tratadas++;
  });
  var dias = Math.min(+d.dias || 7, 90), corte = somarDias_(hoje, -dias);
  var lista = todas.filter(function (i) {
    var st = stOf(i);
    if (status === 'nao' && st !== 'nao') return false;
    if (status === 'hoje' && (st !== 'nao' || diaFazer(i) > hoje)) return false;
    if (status === 'proximos' && (st !== 'nao' || diaFazer(i) <= hoje)) return false;
    if (status === 'aguardando_ok' && !esperaOk(i, st)) return false;
    if (status === 'descartadas_todas' && (!(st === 'descartada' || st === 'nao_feita') || (dia(i.tratada_em || i.terminada_em) || hoje) < corte)) return false;
    if (status === 'nao_hoje' && (st !== 'nao' || String(i.recebido_em).slice(0, 10) !== hoje)) return false;
    if (status === 'tratadas' && (st !== 'tratada' || dia(i.tratada_em || i.terminada_em) < corte)) return false;
    if (status === 'tratadas_hoje' && (st !== 'tratada' || dia(i.tratada_em || i.terminada_em) !== hoje)) return false;
    if (status === 'descartadas' && (st !== 'descartada' || dia(i.tratada_em) < corte)) return false;
    if (status === 'descartadas_hoje' && (st !== 'descartada' || dia(i.tratada_em) !== hoje)) return false;
    if (status === 'nao_feitas' && (st !== 'nao_feita' || dia(i.tratada_em) < corte)) return false;
    if (status === 'todas' && String(i.recebido_em).slice(0, 10) < corte) return false;
    if (q && normalizar_([i.numero, i.movimento, i.partes_cliente, i.fonte, i.texto, (ctx.clis[(ctx.procs[i.processo_id] || {}).cliente_id] || {}).nome].join(' ')).indexOf(q) < 0) return false;
    return true;
  }).sort(function (a, b) {
    if ((/^nao/.test(status) && status !== 'nao_feitas') || status === 'hoje' || status === 'proximos') { var fa = ((ctx.prazos[a.prazo_id] || {}).fatal) || '9', fb = ((ctx.prazos[b.prazo_id] || {}).fatal) || '9'; if (fa !== fb) return fa < fb ? -1 : 1; }
    return a.recebido_em < b.recebido_em ? 1 : -1; }).slice(0, Math.min(+d.limite || 200, 400)).map(function (i) { return itemCaixa_(i, ctx); });
  if (d.minhas) lista = lista.filter(function (x) { return x.responsavel === u.usuario; });
  var portais = []; try { portais = portaisInfo_(); } catch (eP) { /* só informa */ }
  return { placar: placar, semana: semana, lista: lista, desde: desde, portais: portais };
}
/** Rota intimacoes.obter: a intimação inteira + o processo, o cliente, as atividades pendentes, os andamentos e a sugestão de tratamento. */
function intimacaoObter_(d, u) {
  var i = tabela_('Intimacoes').linhas.filter(function (x) { return x.id === d.id; })[0];
  if (!i) throw falha_('Intimação não encontrada.');
  var ctx = ctxCaixa_(), z = ctx.prazos[i.prazo_id], p = ctx.procs[i.processo_id] || ctx.procsNum[i.numero] || {}, c = ctx.clis[p.cliente_id] || {};
  var s = sugestaoTratamento_(i, z, p, ctx);
  var x = limpar_(i); x.texto = String(i.texto || ''); x.status = statusCaixa_(i, ctx.prazos);
  var pend = [];
  Object.keys(ctx.prazos).forEach(function (k) { var w = ctx.prazos[k]; if (w.numero === i.numero && SITUACOES_ABERTAS.indexOf(w.situacao) >= 0) pend.push({ tipo: /^ato:/.test(w.observacoes || '') ? 'ato' : 'prazo', id: w.id, titulo: w.descricao, data: w.fatal, responsavel: w.responsavel || '' }); });
  // título só das tarefas da própria pessoa (ou para a administração): as dos colegas aparecem como "tarefa de Fulano" (o navegador não recebe o título delas)
  var adm = !!(PERFIS[u.perfil] || {}).usuarios;
  tabela_('Tarefas').linhas.forEach(function (t) { if (t.processo_id && t.processo_id !== p.id && t.numero !== i.numero) return; if ((t.numero === i.numero || (p.id && t.processo_id === p.id)) && abertaT_(t) && t.situacao !== 'cancelada')
    pend.push({ tipo: 'tarefa', id: t.id, titulo: adm || t.responsavel === u.usuario || t.criado_por === u.usuario ? t.titulo : 'Tarefa de ' + (t.responsavel || 'alguém da equipe'), data: t.vence_em, responsavel: t.responsavel || '' }); });
  pend.sort(function (a, b) { return (a.data || '9') < (b.data || '9') ? -1 : 1; });
  var movs = [];
  if (p.andamentos && p.andamentos.charAt(0) === '[') { try { JSON.parse(p.andamentos).slice(0, 8).forEach(function (m) { movs.push({ d: String(m.d || m.data || '').slice(0, 10), n: String(m.n || m.nome || '').slice(0, 160), de: 'DataJud' }); }); } catch (e) { /* segue */ } }
  var outras = tabela_('Intimacoes').linhas.filter(function (o) { return o.numero === i.numero && o.id !== i.id && !movimentoPuro_(o); })
    .sort(function (a, b) { return a.recebido_em < b.recebido_em ? 1 : -1; }).slice(0, 6)
    .map(function (o) { return { id: o.id, recebido_em: o.recebido_em, fonte: o.fonte, movimento: String(o.movimento || '').slice(0, 140), status: statusCaixa_(o, ctx.prazos) }; });
  var equipe = usuarios_().filter(function (q) { return q.ativo === 'sim'; }).map(function (q) { return { usuario: q.usuario, nome: q.nome || q.usuario }; });
  return { intimacao: x, sugestao: s, processo: { id: p.id || '', numero: p.numero || i.numero, tribunal: p.tribunal || i.tribunal || '', orgao: p.orgao || '', area: p.area || '', fase: p.fase || '',
      responsavel: p.responsavel || '', parte_contraria: p.parte_contraria || '', status: p.status || '' },
    cliente: c.id ? { id: c.id, nome: c.nome, telefone: c.telefone || '' } : null, pendentes: pend.slice(0, 15), andamentos: movs, outras: outras, equipe: equipe };
}
var INSS_ETAPAS = [
  ['assinado', 'Contrato assinado', 'Pedir ao cliente os documentos e laudos'],
  ['documentos', 'Aguardando documentos e laudos', 'Quando chegar tudo, fazer o pedido no Meu INSS'],
  ['protocolado', 'Pedido feito no INSS', 'Acompanhar no Meu INSS'],
  ['analise', 'Em análise no INSS', 'Acompanhar: exigência, perícia ou resultado'],
  ['exigencia', 'Exigência: falta documento', 'Cumprir a exigência dentro do prazo'],
  ['pericia', 'Perícia marcada', 'Avisar o cliente e preparar os laudos'],
  ['resultado', 'Aguardando o resultado', 'Acompanhar o resultado no Meu INSS'],
  ['deferido', 'Aprovado', 'Benefício concedido: honorário no Financeiro'],
  ['indeferido', 'Indeferido', 'Decidir: recurso ordinário ou ação na Justiça'],
  ['recurso', 'Recurso ordinário', 'Acompanhar o recurso (Junta de Recursos / CRPS)'],
  ['recurso_negado', 'Recurso negado', 'Ajuizar a ação na Justiça'],
  ['judicial', 'Foi para a Justiça', 'Segue em Processos'],
  ['arquivado', 'Arquivado / desistiu', '']];
var INSS_NOME = {}; INSS_ETAPAS.forEach(function (e) { INSS_NOME[e[0]] = e[1]; });
// para onde cada etapa pode ir (o painel mostra só esses botões)
var INSS_PROXIMAS = {
  assinado: ['documentos', 'protocolado'], documentos: ['protocolado'], protocolado: ['analise', 'exigencia', 'pericia', 'deferido', 'indeferido'],
  analise: ['exigencia', 'pericia', 'deferido', 'indeferido'], exigencia: ['analise', 'pericia', 'deferido', 'indeferido'], pericia: ['resultado', 'deferido', 'indeferido'],
  resultado: ['deferido', 'indeferido', 'exigencia'], indeferido: ['recurso', 'judicial'], recurso: ['deferido', 'recurso_negado', 'exigencia', 'pericia'],
  recurso_negado: ['judicial'], deferido: [], judicial: [], arquivado: ['assinado']
};
var INSS_BENEFICIOS = ['Auxílio por incapacidade temporária (auxílio-doença)', 'Aposentadoria por incapacidade permanente', 'Aposentadoria por idade',
  'Aposentadoria por tempo de contribuição', 'Aposentadoria especial', 'Aposentadoria da pessoa com deficiência', 'BPC/LOAS — idoso', 'BPC/LOAS — pessoa com deficiência',
  'Pensão por morte', 'Salário-maternidade', 'Auxílio-acidente', 'Auxílio-reclusão', 'Revisão de benefício', 'Outro'];
// prazo do recurso ordinário: 30 dias da ciência da decisão (Decreto 3.048/99, art. 305, § 1º); da exigência: 30 dias (padrão do INSS)
function inssItem_(r, clis, nomes, hoje) {
  var c = clis[r.cliente_id] || {}, prox = '', tipoProx = '';
  if (r.etapa === 'pericia' && r.pericia_data) { prox = r.pericia_data; tipoProx = 'perícia'; }
  else if (r.etapa === 'exigencia' && r.exigencia_prazo) { prox = r.exigencia_prazo; tipoProx = 'prazo da exigência'; }
  else if (r.etapa === 'indeferido' && r.recurso_prazo) { prox = r.recurso_prazo; tipoProx = 'prazo do recurso'; }
  var dias = r.etapa_em ? Math.max(0, Math.round((Date.parse(hoje) - Date.parse(String(r.etapa_em).slice(0, 10))) / 864e5)) : 0;
  return { id: r.id, cliente_id: r.cliente_id, cliente: c.nome || r.cliente_nome || '', telefone: c.telefone || '', beneficio: r.beneficio || '', protocolo: r.protocolo || '', der: r.der || '',
    nb: r.nb || '', etapa: r.etapa || 'assinado', etapa_nome: INSS_NOME[r.etapa] || r.etapa, etapa_em: r.etapa_em || '', dias_etapa: dias, responsavel: r.responsavel || '',
    responsavel_nome: nomes[r.responsavel] || r.responsavel || '', proxima_data: prox, proxima_tipo: tipoProx, atrasado: !!(prox && prox < hoje && /prazo/.test(tipoProx)),
    pericia_data: r.pericia_data || '', pericia_hora: r.pericia_hora || '', pericia_local: r.pericia_local || '', exigencia: r.exigencia || '', exigencia_prazo: r.exigencia_prazo || '',
    motivo: r.motivo || '', recurso_prazo: r.recurso_prazo || '', valor_beneficio: r.valor_beneficio || '', dib: r.dib || '', processo_id: r.processo_id || '',
    honorario_id: r.honorario_id || '', observacoes: r.observacoes || '', criado_em: r.criado_em || '' };
}
/** Rota inss.listar: todos os pedidos no INSS (quadro por etapa) + as petições iniciais previdenciárias sem número (para trazer para cá). */
function inssListar_(d, u) {
  var hoje = hojeSP_(), clis = {}, nomes = {};
  tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  usuarios_().forEach(function (q) { nomes[q.usuario] = q.nome || q.usuario; });
  var lista = tabela_('Inss').linhas.filter(function (r) { return r.id; }).map(function (r) { return inssItem_(r, clis, nomes, hoje); });
  if (d.minhas) lista = lista.filter(function (x) { return x.responsavel === u.usuario; });
  var iniciais = tabela_('Processos').linhas.filter(function (p) { return !p.numero && p.status !== 'arquivado' && p.fase === 'contratado' && /previd/i.test(p.area || ''); })
    .map(function (p) { var c = clis[p.cliente_id] || {}; return { id: p.id, cliente: c.nome || p.cliente_nome || '', cliente_id: p.cliente_id, criado_em: p.criado_em || '', responsavel: p.responsavel || '' }; })
    .filter(function (p) { return !lista.some(function (x) { return x.cliente_id === p.cliente_id && ['judicial', 'arquivado', 'deferido'].indexOf(x.etapa) < 0; }); });
  return { etapas: INSS_ETAPAS.map(function (e) { return { id: e[0], nome: e[1], proximo: e[2], vai: INSS_PROXIMAS[e[0]] || [] }; }), beneficios: INSS_BENEFICIOS, lista: lista, iniciais: iniciais,
    equipe: usuarios_().filter(function (q) { return q.ativo === 'sim'; }).map(function (q) { return { usuario: q.usuario, nome: q.nome || q.usuario }; }) };
}
function inssHistorico_(r) { try { var h = JSON.parse(r.historico || '[]'); return Array.isArray(h) ? h : []; } catch (e) { return []; } }
/** Rota inss.obter: o pedido + a linha do tempo + as tarefas abertas dele. */
function inssObter_(d, u) {
  var r = tabela_('Inss').linhas.filter(function (x) { return x.id === d.id; })[0];
  if (!r) throw falha_('Pedido do INSS não encontrado.');
  var clis = {}, nomes = {}; tabela_('Clientes').linhas.forEach(function (c) { if (c.id === r.cliente_id) clis[c.id] = c; });
  usuarios_().forEach(function (q) { nomes[q.usuario] = q.nome || q.usuario; });
  var adm = !!(PERFIS[u.perfil] || {}).usuarios;
  var tarefas = tabela_('Tarefas').linhas.filter(function (t) { return String(t.descricao || '').indexOf('[inss:' + r.id + ']') >= 0 && t.situacao !== 'cancelada'; })
    .map(function (t) { var meu = adm || t.responsavel === u.usuario || t.criado_por === u.usuario;
      return { id: t.id, titulo: meu ? t.titulo : 'Tarefa de ' + (nomes[t.responsavel] || t.responsavel || 'alguém da equipe'), vence_em: t.vence_em || '', responsavel: nomes[t.responsavel] || t.responsavel || '', feita: !abertaT_(t) }; });
  var x = inssItem_(r, clis, nomes, hojeSP_());
  x.historico = inssHistorico_(r);
  var c = clis[r.cliente_id] || {};
  x.cliente_info = c.id ? { id: c.id, nome: c.nome, telefone: c.telefone || '', cpf: c.cpf_cnpj || '', nascimento: c.nascimento || '' } : null;
  return { pedido: x, tarefas: tarefas, etapas: INSS_ETAPAS.map(function (e) { return { id: e[0], nome: e[1], proximo: e[2], vai: INSS_PROXIMAS[e[0]] || [] }; }), beneficios: INSS_BENEFICIOS,
    equipe: usuarios_().filter(function (q) { return q.ativo === 'sim'; }).map(function (q) { return { usuario: q.usuario, nome: q.nome || q.usuario }; }) };
}
/** Tarefa ligada ao pedido do INSS (não repete a mesma tarefa aberta). */
function comissoesListar_(d, u) {
  var lista = tabela_('Comissoes').linhas.filter(function (x) { return x.id; }).map(function (x) { return limpar_(x); })
    .sort(function (a, b) { return a.gerada_em < b.gerada_em ? 1 : -1; });
  var porInd = {};
  lista.forEach(function (x) { if (x.situacao === 'cancelada') return; var k = x.indicador || '—'; var o = porInd[k] = porInd[k] || { indicador: k, a_pagar: 0, pago: 0, n: 0, clientes: {} };
    if (x.situacao === 'a pagar') o.a_pagar += dinheiro_(x.valor) || 0; else if (x.situacao === 'paga') o.pago += dinheiro_(x.valor) || 0; o.n++; o.clientes[x.cliente_nome] = 1; });
  var indicados = tabela_('Clientes').linhas.filter(function (c) { return String(c.indicado_por || '').trim(); })
    .map(function (c) { return { id: c.id, nome: c.nome, indicado_por: c.indicado_por, pct: c.indicacao_pct || '', base: c.indicacao_base || 'exito', desde: c.indicacao_em || '' }; })
    .sort(function (a, b) { return String(a.indicado_por).localeCompare(String(b.indicado_por)); });
  return { lista: lista.slice(0, 500), indicadores: Object.keys(porInd).map(function (k) { var o = porInd[k]; o.clientes = Object.keys(o.clientes).length; o.a_pagar = Math.round(o.a_pagar * 100) / 100; o.pago = Math.round(o.pago * 100) / 100; return o; })
    .sort(function (a, b) { return b.a_pagar - a.a_pagar; }), indicados: indicados };
}
/** Rota comissoes.pagar: marca como paga(s) e lança UMA despesa paga no Caixa por indicador. */
function minutosEntre_(a, b) { return Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 60000)); }
function horasItem_(x, nomes, clis) {
  var rodando = !!(x.inicio && !x.fim);
  return { id: x.id, usuario: x.usuario, nome: nomes[x.usuario] || x.usuario, inicio: x.inicio || '', fim: x.fim || '', rodando: rodando,
    minutos: rodando ? minutosEntre_(x.inicio, new Date().toISOString()) : (+x.minutos || 0), dia: x.dia || String(x.inicio || '').slice(0, 10),
    cliente_id: x.cliente_id || '', cliente: (clis[x.cliente_id] || {}).nome || '', processo_id: x.processo_id || '', numero: x.numero || '', descricao: x.descricao || '',
    faturavel: x.faturavel !== 'nao', valor_hora: x.valor_hora || '', faturado_em: x.faturado_em || '', fatura_id: x.fatura_id || '' };
}
/** Rota horas.listar: as horas da pessoa (a administração escolhe a pessoa ou vê todas) num período, com totais e o cronômetro rodando. */
function horasListar_(d, u) {
  var adm = !!(PERFIS[u.perfil] || {}).usuarios, quem = adm ? (d.usuario || '') : u.usuario;
  var hoje = hojeSP_(), de = /^\d{4}-\d{2}-\d{2}$/.test(d.de || '') ? d.de : somarDias_(hoje, -30), ate = /^\d{4}-\d{2}-\d{2}$/.test(d.ate || '') ? d.ate : hoje;
  var nomes = {}, clis = {}; usuarios_().forEach(function (q) { nomes[q.usuario] = q.nome || q.usuario; }); tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  var todas = tabela_('Horas').linhas.filter(function (x) { return x.id; });
  var meu = todas.filter(function (x) { return x.usuario === u.usuario && x.inicio && !x.fim; })[0];
  var lista = todas.filter(function (x) { var dia = x.dia || String(x.inicio || '').slice(0, 10); return (!quem || x.usuario === quem) && dia >= de && dia <= ate && (!d.cliente_id || x.cliente_id === d.cliente_id); })
    .map(function (x) { return horasItem_(x, nomes, clis); }).sort(function (a, b) { return (a.inicio || a.dia) < (b.inicio || b.dia) ? 1 : -1; });
  var tot = { minutos: 0, faturavel: 0, porCliente: {}, porPessoa: {} };
  lista.forEach(function (x) { tot.minutos += x.minutos; if (x.faturavel) tot.faturavel += x.minutos; var k = x.cliente || 'Sem cliente'; tot.porCliente[k] = (tot.porCliente[k] || 0) + x.minutos; tot.porPessoa[x.nome] = (tot.porPessoa[x.nome] || 0) + x.minutos; });
  return { lista: lista.slice(0, 500), totais: tot, rodando: meu ? horasItem_(meu, nomes, clis) : null, de: de, ate: ate, valor_hora: config_('VALOR_HORA') || '',
    equipe: adm ? usuarios_().filter(function (q) { return q.ativo === 'sim'; }).map(function (q) { return { usuario: q.usuario, nome: q.nome || q.usuario }; }) : [] };
}
function faturaPrevia_(d, u) {
  var c = tabela_('Clientes').linhas.filter(function (x) { return x.id === d.cliente_id; })[0];
  if (!c) throw falha_('Escolha o cliente.');
  var hoje = hojeSP_(), ate = /^\d{4}-\d{2}-\d{2}$/.test(d.ate || '') ? d.ate : somarDias_(hoje, 30), de = /^\d{4}-\d{2}-\d{2}$/.test(d.de || '') ? d.de : '';
  var vh = dinheiro_(d.valor_hora || config_('VALOR_HORA')) || 0;
  var hons = {}; tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var parcelas = tabela_('Parcelas').linhas.filter(function (p) { var h = hons[p.honorario_id] || {}; return p.cliente_id === c.id && !p.pago_em && p.vencimento && p.vencimento <= ate && (!de || p.vencimento >= de) && !/retirad|cancel/.test(h.situacao || ''); })
    .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; })
    .map(function (p) { var h = hons[p.honorario_id] || {}; return { id: p.id, descricao: (h.descricao || 'Honorários') + (p.numero ? ' — parcela ' + p.numero : ''), vencimento: p.vencimento, valor: dinheiro_(p.valor) || 0, atrasada: p.vencimento < hoje }; });
  var horas = tabela_('Horas').linhas.filter(function (x) { var dia = x.dia || String(x.inicio || '').slice(0, 10); return x.cliente_id === c.id && !(x.inicio && !x.fim) && +x.minutos > 0 && x.faturavel !== 'nao' && !x.faturado_em && dia <= ate && (!de || dia >= de); })
    .map(function (x) { var v = dinheiro_(x.valor_hora) || vh, min = +x.minutos || 0; return { id: x.id, dia: x.dia || String(x.inicio).slice(0, 10), descricao: x.descricao || 'Trabalho', minutos: min, valor_hora: v, valor: Math.round(v * min / 60 * 100) / 100 }; });
  var despesas = tabela_('Despesas').linhas.filter(function (x) { return x.cliente_id === c.id && x.reembolsavel === 'sim' && !x.reembolsado_em && (x.pago_em || x.situacao === 'paga'); })
    .map(function (x) { return { id: x.id, descricao: x.descricao, dia: x.pago_em || x.vencimento, valor: dinheiro_(x.valor_pago || x.valor) || 0 }; });
  var soma = function (l) { return Math.round(l.reduce(function (s, x) { return s + (x.valor || 0); }, 0) * 100) / 100; };
  var t = { honorarios: soma(parcelas), horas: soma(horas), despesas: soma(despesas) }; t.total = Math.round((t.honorarios + t.horas + t.despesas) * 100) / 100;
  return { cliente: { id: c.id, nome: c.nome, cpf: c.cpf_cnpj || '', email: c.email || '', telefone: c.telefone || '' }, de: de, ate: ate, valor_hora: vh, parcelas: parcelas, horas: horas, despesas: despesas, totais: t };
}
/** Rota fin.fatura.gerar (Google Docs): gera a fatura em Doc + PDF na pasta do cliente e marca as horas como faturadas. */
var CANAL_DO_CONHECEU_ = { 'Google Ads (anúncio)': 'Google Ads (anúncio)', 'Google (pesquisa ou mapa)': 'Google (pesquisa ou mapa)', 'Site': 'Site (formulário)', 'Instagram / Facebook': 'Instagram / Facebook',
  'Indicação': 'Indicação', 'Já era cliente': 'Já era cliente', 'Outro': 'Outro' };
function crmDadosCliente_(clienteId) {
  var t = tabela_('Leads'), clis = {};
  tabela_('Clientes').linhas.forEach(function (c) { if (!clienteId || c.id === clienteId) clis[c.id] = c; });
  var mud = [];
  t.linhas.forEach(function (l) {
    var c = l.cliente_id && clis[l.cliente_id]; if (!c) return;
    var tipo = c.tipo_acao ? (TIPOS_ACAO[c.tipo_acao] || null) : null, m = {};
    var area = c.area || (tipo && tipo.area) || '';
    if (area && l.area !== area) m.area = area;
    if (c.telefone && !l.telefone) m.telefone = c.telefone;
    if (c.email && !l.email) m.email = c.email;
    var canal = CANAL_DO_CONHECEU_[c.como_conheceu] || '';
    if (canal && l.canal !== canal && (!l.canal || l.canal === 'Outro' || l.canal === 'Presencial')) m.canal = canal;
    var assunto = tipo ? tipo.nome : (c.tipo_acao || '');
    if (assunto && !l.assunto) m.assunto = assunto;
    var ind = String(c.indicado_por || '').trim() || (c.como_conheceu === 'Indicação' ? String(c.origem || '').trim() : '');
    if (ind && l.indicado_por !== ind) m.indicado_por = ind.slice(0, 120);
    if (c.nome && /^\+?\d[\d\s()\-]{6,}$/.test(l.nome || '')) m.nome = c.nome;
    if (Object.keys(m).length) mud.push([l, m]);
  });
  if (!mud.length) return 0;
  comTrava_(function () { var agora = new Date().toISOString(); mud.forEach(function (x) { atualizarLinha_(t, x[0], Object.assign(x[1], { atualizado_em: agora, atualizado_por: 'cadastro do cliente' })); }); });
  return mud.length;
}

/* ================================================================== */
/* 8.55 Audiência ou perícia designada SEM data no painel (caso da Joyce, 23/11/2026: a perícia era hoje e a tarefa "abrir o processo e     */
/* lançar na agenda" estava parada desde 30/10). Agora: a tarefa vira URGENTE no dia seguinte, aparece em vermelho no "Precisa de ação     */
/* agora" de todos e o robô manda no chat da equipe, uma vez por dia, a lista com quem cuida.                                               */
/* ================================================================== */
function atosSemDataAbertos_() {
  // pela marca [agenda:nº:ref] da descrição — o título fica escondido no navegador para quem não é da administração
  var hoje = hojeSP_();
  return tabela_('Tarefas').linhas.filter(function (t) { return /\[agenda:/.test(t.descricao || '') && abertaT_(t) && t.situacao !== 'cancelada'; })
    .map(function (t) { var dias = Math.max(0, Math.round((Date.parse(hoje) - Date.parse(String(t.criado_em || t.vence_em || hoje).slice(0, 10))) / 864e5));
      return { id: t.id, numero: t.numero || ((/\[agenda:([^:\]]+)/.exec(t.descricao || '') || [])[1] || ''), responsavel: t.responsavel || '', dias: dias,
        pericia: /\[atosd:pericia\]|indica per[ií]cia/i.test(t.descricao || ''), tarefa: t }; });
}
function baseSituacao_(pa, ints, fichas) {
  var mv = ''; try { var a = JSON.parse(pa.andamentos || '[]'); mv = String((a[0] || {}).d || (a[0] || {}).data || ''); } catch (e) { mv = ''; }
  var ui = ints.filter(function (i) { return i.processo_id === pa.id || (pa.numero && i.numero === pa.numero); }).map(function (i) { return String(i.recebido_em || ''); }).sort().pop() || '';
  var ac = (fichas || []).filter(function (f) { return f.numero === pa.numero; }).map(function (f) { return String(f.atualizado_em || ''); }).sort().pop() || '';
  return [mv.slice(0, 16), ui.slice(0, 16), ac.slice(0, 16), pa.fase || '', pa.status || ''].join('|');
}
function situacaoGuardada_(id) {
  var r = tabela_('ResumosIA').linhas.filter(function (x) { return x.id === id; })[0];
  var pa = tabela_('Processos').linhas.filter(function (x) { return x.id === id; })[0];
  var velho = !r || (pa && r.base !== baseSituacao_(pa, tabela_('Intimacoes').linhas, tabela_('Audiencias').linhas));
  return r ? { texto: r.texto, em: r.criado_em, por: r.por, velho: velho } : { texto: '', em: '', velho: true };
}
var RE_IMPORTANTE_ = /senten[çc]|ac[oó]rd[aã]o|julgad[oa]s? (procedente|improcedente)|proced[eê]ncia|improced|homologa|alvar[aá]|\brpv\b|precat[oó]rio|requisi[çc][ãa]o de pagamento|tutela|liminar|audi[eê]ncia[^|]{0,60}designad|per[ií]cia[^|]{0,60}designad|designad[ao][^|]{0,40}(audi[eê]ncia|per[ií]cia)|laudo|tr[aâ]nsito em julgado|penhora|bloqueio|sisbajud|bacenjud|renajud|(?<![a-z])cita[çc][ãa]o|extin[çc][ãa]o|levantamento|dep[oó]sito judicial|deferid|indeferid|acordo/i;
var RE_NAO_IMPORTANTE_ = /conclus[oa]s|remetid|juntad[ao]s? (a |de |o )|disponibiliz|decorrid|documento sigiloso|expedi[çc][ãa]o de (certid|of[ií]cio)|ato ordinat|mero expediente|recebid[oa]s? os autos|habilita[çc]|documento anexado/i;
function rotuloImportante_(n) {
  var t = normalizar_(n);
  if (/extin/.test(t)) return 'Extinção'; if (/senten/.test(t)) return 'Sentença'; if (/acordao/.test(t)) return 'Acórdão'; if (/alvara|rpv|precatorio|requisicao de pagamento|levantamento|deposito judicial/.test(t)) return 'Valores';
  if (/audiencia/.test(t)) return 'Audiência'; if (/pericia|laudo/.test(t)) return 'Perícia'; if (/transito em julgado/.test(t)) return 'Trânsito em julgado';
  if (/penhora|bloqueio|sisbajud|bacenjud|renajud/.test(t)) return 'Penhora / bloqueio'; if (/tutela|liminar/.test(t)) return 'Tutela / liminar';
  if (/homologa|acordo/.test(t)) return 'Acordo'; if (/(^|[^a-z])citacao/.test(t)) return 'Citação'; if (/extincao/.test(t)) return 'Extinção';
  return 'Decisão';
}
/** Rota andamentos.importantes: o que mudou de importante nos processos ativos (DataJud + avisos dos tribunais), sem repetir. */
function andamentosImportantes_(d, u) {
  var hoje = hojeSP_(), desde = somarDias_(hoje, -Math.min(+d.dias || 15, 60)), vistos = avisosMapa_(), clis = {}, porNum = {}, itens = {}, n = 0, nomes = {};
  usuarios_().forEach(function (q) { nomes[q.usuario] = q.nome || q.usuario; });
  tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  var procs = tabela_('Processos').linhas.filter(function (p) { return p.numero && p.status !== 'arquivado'; });
  procs.forEach(function (p) { porNum[p.numero] = p; });
  var add = function (p, dia, texto, de) {
    if (!dia || dia < desde || dia > hoje || !RE_IMPORTANTE_.test(texto)) return;
    if (RE_NAO_IMPORTANTE_.test(texto) && !/alvar|senten|ac[oó]rd|laudo|audi[eê]ncia|per[ií]cia/i.test(texto)) return;
    var chave = 'imp:' + hashCurto_(p.numero + '|' + dia + '|' + nomeComparavel_(texto).slice(0, 60));
    if (itens[chave]) return;
    var c = clis[p.cliente_id] || {};
    itens[chave] = { chave: chave, numero: p.numero, processo_id: p.id, cliente: c.nome || p.cliente_nome || '', cliente_id: c.id || '', responsavel: p.responsavel || '', responsavel_nome: nomes[p.responsavel] || '',
      dia: dia, texto: String(texto).slice(0, 200), de: de, rotulo: rotuloImportante_(texto), visto_em: (vistos[chave] || {}).em || '', visto_por: (vistos[chave] || {}).por || '' };
  };
  procs.forEach(function (p) {
    if (!p.andamentos || p.andamentos.charAt(0) !== '[') return;
    try { JSON.parse(p.andamentos).forEach(function (m) { add(p, String(m.d || m.data || '').slice(0, 10), String(m.n || m.nome || ''), 'DataJud'); }); } catch (e) { /* segue */ }
  });
  tabela_('Intimacoes').linhas.forEach(function (i) {
    var p = porNum[i.numero]; if (!p) return;
    add(p, diaSP_(i.recebido_em), String(i.movimento || '').replace(/\s+—\s+.*$/, ''), i.fonte || '');
  });
  var lista = Object.keys(itens).map(function (k) { return itens[k]; });
  var expl = {}; try { tabela_('Explicacoes').linhas.forEach(function (e) { if (e.chave) expl[e.chave] = e.situacao; }); } catch (eX) { /* aba nova */ }
  lista.forEach(function (x) { x.explicacao = expl[x.chave] || ''; });
  if (d.minhas) lista = lista.filter(function (x) { return x.responsavel === u.usuario; });
  lista.sort(function (a, b) { return a.dia < b.dia ? 1 : a.dia > b.dia ? -1 : 0; });
  return { lista: lista.slice(0, 300), nao_vistos: lista.filter(function (x) { return !x.visto_em; }).length };
}
function resumoPrazos_() {
  var lista = listarPrazos_({});
  var hoje = hojeSP_();
  var em5 = somarDias_(hoje, 5);
  return {
    abertos: lista.length,
    aDefinir: lista.filter(function (z) { return z.situacao === 'a definir'; }).length,
    aConferir: lista.filter(function (z) { return z.situacao === 'calculado'; }).length,
    vencendo: lista.filter(function (z) { return z.fatal && z.fatal >= hoje && z.fatal <= em5; }).length,
    vencidos: lista.filter(function (z) { return z.fatal && z.fatal < hoje; }).length,
    atrasados: lista.filter(function (z) { return z.fatal && z.fatal < hoje; }).slice(0, 6),
    proximos: lista.filter(function (z) { return z.fatal && z.fatal >= hoje; }).slice(0, 25)
      .concat(lista.filter(function (z) { return z.situacao === 'a definir'; }).slice(0, 4))
  };
}

/* ---------- Agenda (Google Agenda) ---------- */

function agendas_() {
  var ids = {};
  try { ids = JSON.parse(config_('AGENDAS') || '{}'); } catch (e) { ids = {}; }
  var faltou = false;
  NOMES_AGENDAS.forEach(function (n) {
    if (ids[n]) return;
    var c = CalendarApp.getCalendarsByName(n)[0];
    if (!c && n === 'PERÍCIAS') { try { c = CalendarApp.createCalendar('PERÍCIAS', { color: CalendarApp.Color.PURPLE }); } catch (e) { c = CalendarApp.createCalendar('PERÍCIAS'); } }
    if (c) { ids[n] = c.getId(); faltou = true; }
  });
  if (faltou) setConfig_('AGENDAS', JSON.stringify(ids), 'Agendas do Google usadas pelo painel');
  return ids;
}

/* 8.25 (pedido da usuária: "a agenda trava muito"): os eventos do Google ficam guardados por MÊS na memória do servidor (10 min);
   o aquecedor deixa prontos o mês passado, o atual e o próximo. Mudança feita pelo painel (compromisso, ato, prazo, WhatsApp) troca a
   versão (`mudouAgenda_`) e a próxima leitura vai ao Google; mudança feita direto no Google aparece em até 10 min. */
function mudouAgenda_() {
  try { CacheService.getScriptCache().put('versao_agenda', String(Date.now()) + Math.random().toString(36).slice(2, 6), 21600); } catch (e) { /* segue */ }
  try { if (config_('AGENDA_COPIA')) setConfig_('AGENDA_COPIA', '', 'Cópia da Agenda do Google para o banco (o painel lê daqui)'); } catch (e2) { /* segue */ } // 8.35: até refazer, as telas leem do Google
}
function versaoAgenda_() {
  var c = CacheService.getScriptCache(), v = c.get('versao_agenda');
  if (!v) { v = String(Date.now()); c.put('versao_agenda', v, 21600); }
  return v;
}
function eventosDoMes_(mes, forcar) {
  if (semGoogle_()) return eventosDaCopia_(mes, forcar); // 8.35: no navegador e no Supabase, a cópia da agenda (AgendaEventos)
  var cache = CacheService.getScriptCache(), k = 'agm' + versaoAgenda_().slice(-12) + mes;
  if (!forcar) {
    try {
      var n = cache.get(k + ':n');
      if (n) {
        var tudo = cache.getAll(Array.apply(null, Array(+n)).map(function (_, i) { return k + ':' + i; })), partes = [];
        for (var i = 0; i < +n; i++) { if (!tudo[k + ':' + i]) { partes = null; break; } partes.push(tudo[k + ':' + i]); }
        if (partes) return JSON.parse(partes.join(''));
      }
    } catch (e) { /* lê de novo */ }
  }
  var ini = new Date(mes + '-01T00:00:00-03:00');
  var prox = Utilities.formatDate(new Date(ini.getTime() + 32 * 864e5), TZ, 'yyyy-MM') + '-01';
  var fim = new Date(prox + 'T00:00:00-03:00');
  var ids = agendas_(), eventos = [], avisos = [];
  NOMES_AGENDAS.forEach(function (nome) {
    if (!ids[nome]) { avisos.push('Agenda "' + nome + '" não encontrada.'); return; }
    var cal = CalendarApp.getCalendarById(ids[nome]);
    if (!cal) { avisos.push('Sem acesso à agenda "' + nome + '".'); return; }
    cal.getEvents(ini, fim).forEach(function (ev) {
      eventos.push({
        id: ev.getId(), agenda: nome, titulo: ev.getTitle(), local: ev.getLocation() || '',
        descricao: String(ev.getDescription() || '').replace(/<[^>]+>/g, ' ').slice(0, 500),
        diaTodo: ev.isAllDayEvent(), inicio: dataHora_(ev.getStartTime()), fim: dataHora_(ev.getEndTime()), dia: diaDoEvento_(ev, cal)
      });
    });
  });
  var r = { eventos: eventos, avisos: avisos };
  try {
    var txt = JSON.stringify(r), TAM = 90000, obj = {}, q = Math.ceil(txt.length / TAM);
    if (q <= 30) { for (var j = 0; j < q; j++) obj[k + ':' + j] = txt.slice(j * TAM, (j + 1) * TAM); obj[k + ':n'] = String(q); cache.putAll(obj, 600); }
  } catch (e2) { /* grande demais */ }
  return r;
}
function mesDepois_(m) { var a = +m.slice(0, 4), n = +m.slice(5, 7); return n === 12 ? (a + 1) + '-01' : a + '-' + ('0' + (n + 1)).slice(-2); }
function eventosDaCopia_(mes, forcar) {
  var c = null; try { c = JSON.parse(config_('AGENDA_COPIA') || 'null'); } catch (e) { c = null; }
  if (forcar || !c || (c.meses || []).indexOf(mes) < 0 || !(Date.now() - Date.parse(c.em) < 3 * 3600000)) return CalendarApp.getDefaultCalendar(); // (nos motores, isto devolve a tela ao Google)
  var ini = mes + '-01T00:00', prox = mesDepois_(mes) + '-01T00:00', ordem = {};
  NOMES_AGENDAS.forEach(function (n, i) { ordem[n] = i; });
  var eventos = tabela_('AgendaEventos').linhas.filter(function (r) { return r.id && r.inicio < prox && (r.fim > ini || (r.fim === r.inicio && r.inicio >= ini)); })
    .sort(function (a, b) { return (ordem[a.agenda] - ordem[b.agenda]) || (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0); })
    .map(function (r) { return { id: r.ev_id, agenda: r.agenda, titulo: r.titulo, local: r.local, descricao: r.descricao, diaTodo: r.dia_todo === 'sim', inicio: r.inicio, fim: r.fim, dia: r.dia }; });
  return { eventos: eventos, avisos: c.avisos || [] };
}

function listarAgenda_(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.inicio || '') || !/^\d{4}-\d{2}-\d{2}$/.test(d.fim || '')) throw falha_('Período inválido.');
  if (diffDias_(d.fim, d.inicio) > 45) throw falha_('Período longo demais.');
  var meses = [], m = d.inicio.slice(0, 7);
  while (m <= d.fim.slice(0, 7) && meses.length < 3) { meses.push(m); m = Utilities.formatDate(new Date(new Date(m + '-01T12:00:00-03:00').getTime() + 35 * 864e5), TZ, 'yyyy-MM'); }
  var eventos = [], avisos = [], vistos = {};
  meses.forEach(function (mes) {
    var x = eventosDoMes_(mes, !!d.atualizar);
    x.avisos.forEach(function (a) { if (avisos.indexOf(a) < 0) avisos.push(a); });
    x.eventos.forEach(function (ev) {
      var dia = ev.inicio.slice(0, 10), diaFim = ev.fim.slice(0, 10);
      if (diaFim < d.inicio || dia > d.fim) return;
      var chave = ev.agenda + '|' + ev.id + '|' + ev.inicio; if (vistos[chave]) return; vistos[chave] = 1;
      eventos.push(ev);
    });
  });
  var prazos = listarPrazos_({}).filter(function (z) { return z.fatal && z.fatal >= d.inicio && z.fatal <= d.fim; });
  return { eventos: eventos, prazos: prazos, agendas: NOMES_AGENDAS, avisos: avisos };
}

function dataHora_(d) {
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd') + 'T' + Utilities.formatDate(d, TZ, 'HH:mm');
}

var TIPOS_HONORARIO = { parcelado: 'Parcelado', exito: 'Êxito', mensal: 'Mensal (assessoria)' };

function dinheiro_(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return Math.round(v * 100) / 100;
  var t = String(v).replace(/[R$\s]/g, '');
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,56
  else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // 8.36.1: "3.200" é três mil e duzentos (antes virava 3,2 → parcelas de R$ 0,40)
  var n = parseFloat(t);
  return isNaN(n) ? 0 : Math.round(n * 100) / 100;
}
function txtDinheiro_(n) { return (Math.round(n * 100) / 100).toFixed(2); }

/** Situação da parcela no dia de hoje. */
function situacaoParcela_(p, hoje) {
  if (p.pago_em) return dinheiro_(p.valor_pago) && dinheiro_(p.valor_pago) < dinheiro_(p.valor) ? 'paga em parte' : 'paga';
  if (p.vencimento && p.vencimento < hoje) return 'atrasada';
  return 'a vencer';
}

function mapaClientes_() {
  var m = {};
  tabela_('Clientes').linhas.forEach(function (c) { m[c.id] = c; });
  return m;
}

function parcelaPublica_(p, hoje, clientes, hons) {
  var x = limpar_(p);
  var c = clientes[p.cliente_id] || {};
  var h = hons[p.honorario_id] || {};
  x.situacao = situacaoParcela_(p, hoje);
  x.dias_atraso = x.situacao === 'atrasada' ? diffDias_(hoje, p.vencimento) : 0;
  x.cliente = c.nome || '';
  x.telefone = c.telefone || '';
  x.honorario = h.descricao || TIPOS_HONORARIO[h.tipo] || '';
  x.saldo = x.situacao === 'paga' ? 0 : dinheiro_(p.valor) - dinheiro_(p.valor_pago);
  if (/\[acordo:/.test(h.observacoes || '')) { x.acordo = true; var pgd = /\[pagador:([^\]]+)\]/.exec(h.observacoes || ''); if (pgd) x.pagador = pgd[1]; } // 8.94
  return x;
}

/**
 * Lista "A receber": por cliente e honorário, quantas parcelas, quantas pagas, valor total, recebido,
 * quanto falta, quanto está atrasado e a próxima parcela. Só quem ainda deve alguma coisa.
 */
function aReceber_() {
  var hoje = hojeSP_(), clientes = mapaClientes_(), hons = {};
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var grupos = {};
  tabela_('Parcelas').linhas.forEach(function (p) {
    var h = hons[p.honorario_id] || {};
    if (['cancelado', 'encerrado', 'quitado'].indexOf(h.situacao) >= 0) return;
    var x = parcelaPublica_(p, hoje, clientes, hons);
    var g = grupos[p.honorario_id];
    if (!g) g = grupos[p.honorario_id] = { honorario_id: p.honorario_id, cliente_id: p.cliente_id, cliente: x.cliente, telefone: x.telefone,
      descricao: x.honorario, tipo: h.tipo || '', total: 0, recebido: 0, saldo: 0, parcelas: 0, pagas: 0, atrasadas: 0, atrasado: 0, proxima: null, ultima: '' };
    var valor = dinheiro_(p.valor);
    g.parcelas++; g.total += valor; g.recebido += dinheiro_(p.valor_pago);
    if (p.vencimento > g.ultima) g.ultima = p.vencimento;
    if (x.situacao === 'paga') { g.pagas++; return; }
    g.saldo += x.saldo;
    if (x.situacao === 'atrasada') { g.atrasadas++; g.atrasado += x.saldo; if (!g.desde || p.vencimento < g.desde) g.desde = p.vencimento; }
    else if (!g.proxima || p.vencimento < g.proxima.vencimento) g.proxima = { vencimento: p.vencimento, valor: x.saldo, numero: p.numero };
  });
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var lista = Object.keys(grupos).map(function (k) { return grupos[k]; }).filter(function (g) { return g.saldo > 0.005; })
    .map(function (g) { g.total = r2(g.total); g.recebido = r2(g.recebido); g.saldo = r2(g.saldo); g.atrasado = r2(g.atrasado); g.dias_atraso = g.desde ? diffDias_(hoje, g.desde) : 0; return g; })
    .sort(function (a, b) { return (b.atrasado > 0) - (a.atrasado > 0) || b.atrasado - a.atrasado || b.saldo - a.saldo; });
  var soma = function (f) { return r2(lista.reduce(function (t, g) { return t + g[f]; }, 0)); };
  var clientesSet = {};
  lista.forEach(function (g) { clientesSet[g.cliente_id] = 1; });
  return { lista: lista, totais: { saldo: soma('saldo'), atrasado: soma('atrasado'), recebido: soma('recebido'), total: soma('total'),
    clientes: Object.keys(clientesSet).length, devendo: lista.filter(function (g) { return g.atrasado > 0; }).length }, hoje: hoje };
}

/** Mensalistas: mantém as mensalidades geradas até 2 meses à frente. */
function estenderMensais_() {
  var hons = tabela_('Honorarios').linhas.filter(function (h) { return h.tipo === 'mensal' && h.situacao === 'ativo' && dinheiro_(h.valor_mensal); });
  if (!hons.length) return;
  var tab = tabela_('Parcelas');
  var limite = somarDias_(hojeSP_(), 62);
  hons.forEach(function (h) {
    var ps = tab.linhas.filter(function (p) { return p.honorario_id === h.id; });
    var ultimo = ps.reduce(function (m, p) { return p.vencimento > m ? p.vencimento : m; }, '');
    var prox = ultimo ? mesSeguinte_(ultimo, h.dia_vencimento) : primeiroVencimento_(h.inicio || hojeSP_(), h.dia_vencimento);
    var n = ps.length;
    for (var i = 0; i < 24 && prox <= limite; i++) {
      n++;
      inserirLinha_(tab, novaParcela_(h, n, prox, dinheiro_(h.valor_mensal), 'sistema'));
      prox = mesSeguinte_(prox, h.dia_vencimento);
    }
  });
}

function diaValido_(ano, mes, dia) {
  var ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return Math.min(dia, ultimo);
}
function mesSeguinte_(iso, dia) {
  var a = +iso.slice(0, 4), m = +iso.slice(5, 7) + 1;
  if (m > 12) { m = 1; a++; }
  var d = diaValido_(a, m, parseInt(dia, 10) || +iso.slice(8, 10));
  return a + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2);
}
function primeiroVencimento_(inicio, dia) {
  dia = parseInt(dia, 10) || +inicio.slice(8, 10);
  var a = +inicio.slice(0, 4), m = +inicio.slice(5, 7);
  var v = a + '-' + ('0' + m).slice(-2) + '-' + ('0' + diaValido_(a, m, dia)).slice(-2);
  return v >= inicio ? v : mesSeguinte_(v, dia);
}

function novaParcela_(h, numero, vencimento, valor, quem) {
  var agora = new Date().toISOString();
  return { id: novoId_('Q'), honorario_id: h.id, cliente_id: h.cliente_id, numero: String(numero), vencimento: vencimento,
    valor: txtDinheiro_(valor), pago_em: '', valor_pago: '', forma: '', cobranca: '', mensagem_em: '', acao_processo_id: '',
    observacoes: '', criado_em: agora, atualizado_em: agora, atualizado_por: quem };
}

/* ================================================================== */
/* 8.22 Cobrança automática com boleto e Pix (Asaas) — pedido da usuária ("igual ao Asaas")
 * A chave da API fica SÓ nas Propriedades do script (ASAAS_CHAVE), nunca na planilha nem no repositório.
 * Gera a cobrança (boleto + Pix + cartão: o cliente escolhe) de cada parcela, manda o link pelo WhatsApp e, quando o cliente paga,
 * o robô dá baixa sozinho na parcela (com recibo). O Asaas também manda os lembretes por e-mail/SMS que estiverem ligados na conta.
 * ================================================================== */
var HON_FORA = /^(retirado|cancelado)/;
/** "Retirar honorário": sai da cobrança SEM virar saldo. As parcelas NÃO pagas somem; as pagas ficam como histórico. Só administração e RH. */
function clientesEmAcao_(hoje) {
  var r = {};
  tabela_('Parcelas').linhas.forEach(function (p) { if (p.cobranca === 'acao' && !p.pago_em && p.vencimento && p.vencimento < hoje && p.cliente_id) r[p.cliente_id] = 1; });
  return r;
}
function acaoCobranca_(d) {
  var hoje = hojeSP_(), clientes = mapaClientes_(), hons = {}, porCli = {};
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var ignorados = {}; String(config_('ACAO_COB_IGNORADOS') || '').split(',').forEach(function (x) { if (x) ignorados[x] = 1; });
  tabela_('Parcelas').linhas.forEach(function (p) {
    var h = hons[p.honorario_id] || {};
    if (HON_FORA.test(h.situacao || '') || /encerrado/.test(h.situacao || '')) return;
    if (situacaoParcela_(p, hoje) !== 'atrasada') return;
    var dias = diffDias_(hoje, p.vencimento);
    var g = porCli[p.cliente_id] = porCli[p.cliente_id] || { cliente_id: p.cliente_id, parcelas: [], total: 0, mais_antiga: '', ultimo_aviso: '', marcado_acao: false, honorarios: {}, promissoria: false };
    var saldo = dinheiro_(p.valor) - dinheiro_(p.valor_pago);
    g.parcelas.push({ id: p.id, numero: p.numero, vencimento: p.vencimento, valor: saldo, dias: dias, cobranca: p.cobranca || '', mensagem_em: p.mensagem_em || '' });
    g.total += saldo;
    if (!g.mais_antiga || p.vencimento < g.mais_antiga) g.mais_antiga = p.vencimento;
    if ((p.mensagem_em || '') > g.ultimo_aviso) g.ultimo_aviso = p.mensagem_em;
    if (p.cobranca === 'acao') g.marcado_acao = true;
    g.honorarios[h.id] = h.descricao || TIPOS_HONORARIO[h.tipo] || '';
    if (/promiss/i.test((h.observacoes || '') + ' ' + (h.descricao || '') + ' ' + (p.observacoes || ''))) g.promissoria = true;
  });
  var avs = avisosMapa_();
  var lista = Object.keys(porCli).map(function (k) {
    var g = porCli[k], c = clientes[k] || {}, dias = diffDias_(hoje, g.mais_antiga);
    // 8.37.1: etapas da cobrança (WhatsApp → notificação → ação ajuizada), cada uma com quem fez e quando
    g.notificacao = avs['acaocob:' + k + ':notificacao'] && avs['acaocob:' + k + ':notificacao'].em ? avs['acaocob:' + k + ':notificacao'] : null;
    g.ajuizada = avs['acaocob:' + k + ':ajuizada'] && avs['acaocob:' + k + ':ajuizada'].em ? avs['acaocob:' + k + ':ajuizada'] : null;
    var prescreve = somarDias_(g.mais_antiga, 0).replace(/^(\d{4})/, function (a) { return String(+a + 5); });
    g.cliente = c.nome || ''; g.telefone = c.telefone || ''; g.cpf = c.cpf_cnpj ? 'sim' : ''; g.endereco = c.endereco ? 'sim' : '';
    g.dias = dias; g.total = Math.round(g.total * 100) / 100; g.prescreve_em = prescreve; g.dias_prescricao = diffDias_(prescreve, hoje);
    g.honorarios = Object.keys(g.honorarios).map(function (id) { return { id: id, descricao: g.honorarios[id] }; });
    g.etapa = g.marcado_acao ? 'acao' : !g.ultimo_aviso ? 'whatsapp' : diffDias_(hoje, g.ultimo_aviso) >= 15 ? (dias >= 90 ? 'notificacao' : 'whatsapp') : 'aguardando';
    g.ignorado = !!ignorados[k];
    return g;
  }).filter(function (g) { return g.marcado_acao || g.dias > 60; })
    .sort(function (a, b) { return (b.marcado_acao - a.marcado_acao) || (a.dias_prescricao - b.dias_prescricao) || (b.total - a.total); });
  return { hoje: hoje, lista: lista.filter(function (g) { return !g.ignorado || d.todos; }), ignorados: lista.filter(function (g) { return g.ignorado; }).length };
}
function conferenciaCobrancas_() {
  var hoje = hojeSP_(), clientes = mapaClientes_(), hons = {}, porHon = {}, itens = [];
  var add = function (tipo, nivel, titulo, sub, link, cliente_id) { itens.push({ tipo: tipo, nivel: nivel, titulo: titulo, sub: sub || '', link: link || '', cliente: (clientes[cliente_id] || {}).nome || '', cliente_id: cliente_id || '' }); };
  var honsL = tabela_('Honorarios').linhas;
  honsL.forEach(function (h) { hons[h.id] = h; porHon[h.id] = []; });
  var parcs = tabela_('Parcelas').linhas.filter(function (p) { return p.id; });
  parcs.forEach(function (p) {
    if (!hons[p.honorario_id]) { add('orfa', 'erro', 'Parcela sem honorário', 'parcela ' + (p.numero || '') + ' · venc. ' + dataBR_(p.vencimento) + ' · ' + reaisTxt_(dinheiro_(p.valor)), '#/cliente/' + p.cliente_id, p.cliente_id); return; }
    porHon[p.honorario_id].push(p);
    if (!(dinheiro_(p.valor) > 0)) add('semvalor', 'erro', 'Parcela sem valor', 'parcela ' + (p.numero || '') + ' · venc. ' + dataBR_(p.vencimento), '#/honorario/' + p.honorario_id, p.cliente_id);
    if (!p.vencimento) add('semvenc', 'erro', 'Parcela sem vencimento', 'parcela ' + (p.numero || ''), '#/honorario/' + p.honorario_id, p.cliente_id);
    if (p.pago_em && p.pago_em.slice(0, 10) > hoje) add('futuro', 'aviso', 'Pagamento com data no futuro', 'pago em ' + dataBR_(p.pago_em.slice(0, 10)), '#/honorario/' + p.honorario_id, p.cliente_id);
    if (!p.pago_em && p.vencimento && diffDias_(hoje, p.vencimento) > 5 * 365 && !HON_FORA.test(hons[p.honorario_id].situacao || ''))
      add('prescrita', 'aviso', 'Dívida com mais de 5 anos (pode ter prescrito — art. 25 do EAOAB)', 'venc. ' + dataBR_(p.vencimento) + ' · ' + reaisTxt_(dinheiro_(p.valor)) + ' · decidir: cobrar (se houve interrupção) ou retirar', '#/honorario/' + p.honorario_id, p.cliente_id);
    if (p.pago_em && p.cliente_id && hons[p.honorario_id].cliente_id && p.cliente_id !== hons[p.honorario_id].cliente_id) add('cliente', 'erro', 'Parcela ligada a outro cliente que não o do honorário', '', '#/honorario/' + p.honorario_id, p.cliente_id);
  });
  // parcelas repetidas no mesmo honorário (mesmo vencimento e valor, as duas em aberto)
  Object.keys(porHon).forEach(function (hid) {
    var vistos = {};
    porHon[hid].forEach(function (p) {
      if (p.pago_em) return;
      var k = p.vencimento + '|' + dinheiro_(p.valor);
      if (vistos[k]) add('dupparc', 'erro', 'Parcela repetida no mesmo honorário', 'venc. ' + dataBR_(p.vencimento) + ' · ' + reaisTxt_(dinheiro_(p.valor)) + ' (2 vezes em aberto)', '#/honorario/' + hid, p.cliente_id);
      vistos[k] = 1;
    });
  });
  // honorários repetidos (mesmo cliente, tipo, valor/percentual; os dois ativos) e honorário sem parcelas
  var chH = {};
  honsL.forEach(function (h) {
    if (!h.id || HON_FORA.test(h.situacao || '') || /encerrado/.test(h.situacao || '')) return;
    var k = h.cliente_id + '|' + h.tipo + '|' + dinheiro_(h.valor_total) + '|' + dinheiro_(h.percentual) + '|' + dinheiro_(h.valor_mensal);
    if (chH[k]) add('duphon', 'erro', 'Honorário em duplicidade', (TIPOS_HONORARIO[h.tipo] || h.tipo) + (h.valor_total ? ' · ' + reaisTxt_(dinheiro_(h.valor_total)) : '') + (h.percentual ? ' · ' + h.percentual + '%' : '') + ' — confira e use "Retirar honorário" no repetido', '#/honorario/' + h.id, h.cliente_id);
    chH[k] = 1;
    if ((h.tipo === 'parcelado' || h.tipo === 'mensal') && !porHon[h.id].length) add('semparc', 'aviso', 'Honorário ' + (TIPOS_HONORARIO[h.tipo] || h.tipo).toLowerCase() + ' sem nenhuma parcela', h.descricao || '', '#/honorario/' + h.id, h.cliente_id);
    if (h.tipo === 'parcelado' && porHon[h.id].length && dinheiro_(h.valor_total) > 0) {
      var soma = porHon[h.id].reduce(function (t, p) { return t + dinheiro_(p.valor); }, 0);
      if (Math.abs(soma - dinheiro_(h.valor_total)) > 1) add('soma', 'aviso', 'Soma das parcelas diferente do valor do contrato', 'contrato ' + reaisTxt_(dinheiro_(h.valor_total)) + ' · parcelas ' + reaisTxt_(soma) + ' (renegociação ou desconto? confira)', '#/honorario/' + h.id, h.cliente_id);
    }
    if (h.situacao === 'importado — conferir') add('importado', 'info', 'Honorário importado ainda não conferido', (TIPOS_HONORARIO[h.tipo] || h.tipo) + (h.descricao ? ' · ' + h.descricao : ''), '#/honorario/' + h.id, h.cliente_id);
  });
  // cliente com processo ativo e SEM honorário nenhum (pode ter ficado de fora)
  var comHon = {}; honsL.forEach(function (h) { if (h.cliente_id) comHon[h.cliente_id] = 1; });
  var semHon = {};
  tabela_('Processos').linhas.forEach(function (p) {
    if (!p.cliente_id || comHon[p.cliente_id] || semHon[p.cliente_id]) return;
    if (/arquiv|baixad|encerr/i.test(p.status || '') || p.fase === 'extinto') return;
    semHon[p.cliente_id] = 1;
    add('semhon', 'info', 'Cliente com processo ativo e sem honorário no painel', (p.numero || 'sem número') + (p.area ? ' · ' + p.area : '') + ' — lance o honorário ou confira no GEA/contrato', '#/cliente/' + p.cliente_id, p.cliente_id);
  });
  var ordem = { erro: 0, aviso: 1, info: 2 };
  itens.sort(function (a, b) { return ordem[a.nivel] - ordem[b.nivel] || (a.cliente < b.cliente ? -1 : 1); });
  var cont = {}; itens.forEach(function (x) { cont[x.tipo] = (cont[x.tipo] || 0) + 1; });
  return { itens: itens.slice(0, 600), total: itens.length, contagem: cont, parcelas: parcs.length, honorarios: honsL.length };
}

function resumoFinanceiro_(d) {
  comTrava_(estenderMensais_);
  var hoje = hojeSP_();
  var clientes = mapaClientes_();
  var hons = {};
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var parcelas = tabela_('Parcelas').linhas.filter(function (p) { return !HON_FORA.test((hons[p.honorario_id] || {}).situacao || ''); }).map(function (p) { return parcelaPublica_(p, hoje, clientes, hons); });
  // 8.37 (pedido da usuária): cliente mandado para a AÇÃO DE COBRANÇA sai de "Atrasadas" e vai para a aba "Ação de cobrança"
  var emAcao = clientesEmAcao_(hoje);
  var todasAtrasadas = parcelas.filter(function (p) { return p.situacao === 'atrasada'; });
  var naAcao = todasAtrasadas.filter(function (p) { return emAcao[p.cliente_id]; });
  var atrasadas = todasAtrasadas.filter(function (p) { return !emAcao[p.cliente_id]; })
    .sort(function (a, b) { return b.dias_atraso - a.dias_atraso; });
  var em30 = somarDias_(hoje, 30);
  var proximas = parcelas.filter(function (p) { return p.situacao === 'a vencer' && p.vencimento <= em30; })
    .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  var mes = d && /^\d{4}-\d{2}$/.test(d.mes || '') && d.mes <= hoje.slice(0, 7) ? d.mes : hoje.slice(0, 7); // 8.94: Cobranças › ‹ mês › (o mês e as recebidas)
  var soma = function (l, f) { return Math.round(l.reduce(function (t, p) { return t + f(p); }, 0) * 100) / 100; };
  var faixa = function (min, max) { return atrasadas.filter(function (p) { return p.dias_atraso >= min && p.dias_atraso <= max; }); };
  var recebMes = tabela_('Parcelas').linhas.filter(function (p) { return (p.pago_em || '').slice(0, 7) === mes; });
  var recebidas = parcelas.filter(function (q) { return (q.pago_em || '').slice(0, 7) === mes; }).sort(function (a, b) { return a.pago_em < b.pago_em ? 1 : -1; }).slice(0, 100);
  var cidsReg = {}; atrasadas.slice(0, 200).concat(proximas.slice(0, 100), recebidas).forEach(function (p) { if (p.cliente_id) cidsReg[p.cliente_id] = 1; });
  return {
    hoje: hoje,
    regua: reguaCobranca894_(cidsReg), // 8.94: avisos mandados e "cliente respondeu", por cliente
    totais: {
      atrasado: soma(atrasadas, function (p) { return p.saldo; }), parcelasAtrasadas: atrasadas.length,
      clientesAtrasados: Object.keys(atrasadas.reduce(function (m, p) { m[p.cliente_id] = 1; return m; }, {})).length,
      aReceber30: soma(proximas, function (p) { return p.saldo; }),
      recebidoMes: soma(recebMes, function (p) { return dinheiro_(p.valor_pago) || dinheiro_(p.valor); })
    },
    faixas: [
      { nome: 'até 30 dias', valor: soma(faixa(1, 30), function (p) { return p.saldo; }), qtd: faixa(1, 30).length },
      { nome: '31 a 90 dias', valor: soma(faixa(31, 90), function (p) { return p.saldo; }), qtd: faixa(31, 90).length },
      { nome: 'mais de 90 dias', valor: soma(faixa(91, 100000), function (p) { return p.saldo; }), qtd: faixa(91, 100000).length }
    ],
    atrasadas: atrasadas.slice(0, 200),
    emAcao: { clientes: Object.keys(emAcao).length, parcelas: naAcao.length, valor: soma(naAcao, function (p) { return p.saldo; }), ids: Object.keys(emAcao) },
    proximas: proximas.slice(0, 100), asaas: !!asaasChave_(),
    // 8.23 layout novo: meta do mês (tudo que vence no mês) × recebido, agenda dos próximos 14 dias e os recebidos do mês
    mes: (function () {
      var previsto = parcelas.filter(function (q) { return (q.vencimento || '').slice(0, 7) === mes; });
      var prev = soma(previsto, function (q) { return dinheiro_(q.valor); }), receb = soma(recebMes, function (q) { return dinheiro_(q.valor_pago) || dinheiro_(q.valor); });
      return { mes: mes, previsto: prev, recebido: receb, falta: soma(previsto.filter(function (q) { return q.situacao !== 'paga'; }), function (q) { return q.saldo; }), qtd: previsto.length, pagas: previsto.filter(function (q) { return q.situacao === 'paga'; }).length };
    })(),
    agenda: (function () {
      var r = [];
      for (var i = 0; i < 14; i++) {
        var dia = somarDias_(hoje, i), doDia = parcelas.filter(function (q) { return q.vencimento === dia && q.situacao !== 'paga'; });
        r.push({ dia: dia, valor: soma(doDia, function (q) { return q.saldo; }), qtd: doDia.length });
      }
      return r;
    })(),
    recebidas: recebidas,
    aConferir: tabela_('Honorarios').linhas.filter(function (h) { return h.situacao === 'importado — conferir'; }).length
  };
}

function listarHonorarios_(d) {
  var hoje = hojeSP_();
  var clientes = mapaClientes_();
  var busca = normalizar_(d.busca || '');
  var porHon = {};
  tabela_('Parcelas').linhas.forEach(function (p) {
    var r = porHon[p.honorario_id] = porHon[p.honorario_id] || { total: 0, pago: 0, atrasado: 0, parcelas: 0 };
    var sit = situacaoParcela_(p, hoje);
    r.parcelas++;
    r.total += dinheiro_(p.valor);
    if (p.pago_em) r.pago += dinheiro_(p.valor_pago) || dinheiro_(p.valor);
    if (sit === 'atrasada') r.atrasado += dinheiro_(p.valor) - dinheiro_(p.valor_pago);
  });
  return tabela_('Honorarios').linhas
    .filter(function (h) { return !d.cliente_id || h.cliente_id === d.cliente_id; })
    .map(function (h) {
      var x = limpar_(h);
      var c = clientes[h.cliente_id] || {};
      x.cliente = c.nome || '';
      x.resumo = porHon[h.id] || { total: 0, pago: 0, atrasado: 0, parcelas: 0 };
      return x;
    })
    .filter(function (h) { return !busca || normalizar_(h.cliente + ' ' + h.descricao + ' ' + h.observacoes).indexOf(busca) >= 0; })
    .sort(function (a, b) { return b.resumo.atrasado - a.resumo.atrasado || (normalizar_(a.cliente) < normalizar_(b.cliente) ? -1 : 1); });
}

function obterHonorario_(d) {
  var h = tabela_('Honorarios').linhas.filter(function (r) { return r.id === d.id; })[0];
  if (!h) throw falha_('Honorário não encontrado.');
  var hoje = hojeSP_();
  var clientes = mapaClientes_();
  var hons = {}; hons[h.id] = h;
  var x = limpar_(h);
  x.cliente = (clientes[h.cliente_id] || {}).nome || '';
  x.telefone = (clientes[h.cliente_id] || {}).telefone || '';
  return {
    honorario: x,
    parcelas: tabela_('Parcelas').linhas.filter(function (p) { return p.honorario_id === h.id; })
      .map(function (p) { return parcelaPublica_(p, hoje, clientes, hons); })
      .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; }),
    asaas: !!asaasChave_(), recebimentos: tabela_('Recebimentos').linhas.filter(function (r) { return r.honorario_id === h.id; }).map(limpar_)
  };
}

/**
 * Cria ou altera um honorário. Ao criar um parcelado, gera as parcelas (n, primeiro vencimento);
 * ao criar um mensal, gera as mensalidades até 2 meses à frente.
 */
function detectarAudienciaPericia_(ctx, d, proc, intim, semTarefa) {
  var ato = acharAto_([d.movimento, d.texto].join(' '));
  if (!ato) return false;
  var info = { numero: d.numero, fonte: d.fonte, movimento: d.movimento, ciencia: d.ciencia, intimacao_id: intim ? intim.id : '', recebido: d.recebido || d.recebido_em || (intim && intim.recebido_em) || '' };
  if (ato.cancelada) { desfazerAtoDoTexto_(ctx, d.numero, ato, 'cancelada (' + (d.fonte || 'intimação') + ')', proc); return false; }
  if (ato.semData) { if (!semTarefa) tarefaAtoSemData_(ctx, ato, info, proc, intim ? 'I:' + intim.id : ''); return false; }
  var r = marcarAto_(ctx, ato, info, proc);
  if (ato.antiga) desfazerAtoDoTexto_(ctx, d.numero, { data: ato.antiga.data, hora: ato.antiga.hora, ehPericia: ato.ehPericia, tipo: ato.tipo },
    'redesignada para ' + dataBR_(ato.data) + (ato.hora ? ' às ' + ato.hora : '') + ' (' + (d.fonte || 'intimação') + ')', proc);
  return r;
}
/** 8.80: o texto diz que o ato foi CANCELADO ou REMARCADO: o evento daquela data (mesmo processo, mesmo tipo, mesma hora se houver) sai da
 *  agenda com o motivo (nada é apagado da aba Eventos: fica "apagado (motivo)"). Evento lançado à mão no Google (sem linha em Eventos) não é
 *  mexido: vira tarefa "conferir na agenda". Só datas de hoje em diante. */
function desfazerAtoDoTexto_(ctx, numero, ato, motivo, proc) {
  if (!ato || !ato.data || ato.data < hojeSP_()) return 0;
  ctx.eventos = ctx.eventos || tabela_('Eventos');
  var n = 0;
  ctx.eventos.linhas.filter(function (e) {
    var dChave = String(e.chave || '').split('|')[3] || '';
    return e.numero === numero && (e.data === ato.data || dChave === ato.data) && /per[ií]cia/.test(e.tipo || '') === !!ato.ehPericia &&
      (!ato.hora || !e.hora || e.hora === ato.hora) && !/^apagado/.test(e.evento_id || '');
  }).forEach(function (e) { cancelarEventoAto_(e, 'audiência/perícia ' + motivo, ctx); n++; });
  if (!n && proc) {
    var nomeCli = clienteDoProcesso_(proc), evG = '';
    try { evG = eventoGoogleDoAto_(numero, ato.data, ato.hora, nomeCli); } catch (e) { evG = ''; }
    if (evG) {
      var tabT = ctx.tarefas || tabela_('Tarefas'), marca = '[cancato:' + numero + ':' + ato.data + ']', agora = new Date().toISOString();
      if (!tabT.linhas.some(function (x) { return (x.descricao || '').indexOf(marca) >= 0; }))
        inserirLinha_(tabT, { id: novoId_('T'), titulo: '⚖ Conferir na agenda: ' + (ato.ehPericia ? 'perícia' : 'audiência') + ' de ' + dataBR_(ato.data) + (ato.hora ? ' ' + ato.hora : '') + ' — ' + motivo.split(' (')[0],
          descricao: 'O texto da intimação diz que o ato de ' + dataBR_(ato.data) + ' foi ' + motivo + '. Ele está no Google Agenda lançado à mão: confira e tire/mude. ' + marca,
          responsavel: proc.responsavel || respSecretaria_() || '', processo_id: proc.id, numero: numero, cliente_id: proc.cliente_id || '', vence_em: hojeSP_(), etapa: 'afazer', peso: '2', situacao: 'ativa',
          concluida_por: '', concluida_em: '', historico: Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + ' robô (8.80)', criado_em: agora, criado_por: 'robô', atualizado_em: agora, atualizado_por: 'robô', prioridade: 'urgente' });
    }
  }
  if (n && proc && proc.proximo_ato_data === ato.data) { try { atualizarLinha_(ctx.procs || tabela_('Processos'), proc, { proximo_ato: '', proximo_ato_data: '' }); } catch (e) { /* segue */ } }
  if (n) registrar_('robô', 'agenda: ato desfeito', numero + ' ' + dataBR_(ato.data) + ' ' + (ato.hora || '') + ' — ' + motivo);
  return n;
}

var MESES_ATO = { janeiro: 1, fevereiro: 2, marco: 3, abril: 4, maio: 5, junho: 6, julho: 7, agosto: 8, setembro: 9, outubro: 10, novembro: 11, dezembro: 12 };

/** 8.19: tipo da audiência pelo trecho junto da palavra (normalizado): instrucao | una | mediacao | inicial | conciliacao | '' (não diz). */
function tipoAudiencia_(j) {
  j = String(j || '');
  if (/audiencias?\s+(\w+\s+){0,3}?(de\s+|do tipo\s+)?instrucao|instrucao e julgamento|audiencia de prosseguimento|encerramento da instrucao/.test(j)) return 'instrucao';
  if (/audiencias?\s+(\w+\s+){0,3}?una\b|\bpauta una\b/.test(j)) return 'una';
  if (/mediacao|cejusc/.test(j)) return 'mediacao';
  if (/audiencias?\s+(\w+\s+){0,3}?inicial/.test(j)) return 'inicial';
  if (/conciliacao|conciliatoria|tentativa de acordo/.test(j)) return 'conciliacao';
  return '';
}
/** Lê o texto e devolve { ehPericia, tipo, agenda, data, hora } ou { semData: true, ... } (designado, mas sem a data no texto) ou null. */
function acharAto_(texto) {
  // 8.81: o DJEN do TJSC vem com "audi&ecirc;ncia" e "concilia&ccedil;&atilde;o" — sem decodificar, o robô não via a audiência (era a do dia 10/12 16h40)
  var t = normalizar_(semEntidades_(texto));
  if (!t) return null;
  var ehPericia = /pericia|perito/.test(t) && /(designad|designo|marcad|agendad|realizar|realizacao|comparecer|data|dia|local)/.test(t);
  var ehAudiencia = /audiencia|sessao de (conciliacao|mediacao)|cejusc/.test(t) &&
    /(designad|redesignad|designo|designe|marcad|agendad|pauta|comparecer|comparecimento|para o dia|realizar|realizacao|intimad|intimacao|cancelad|remarcad)/.test(t);
  if (!ehPericia && !ehAudiencia) return null;
  if (ehPericia && ehAudiencia) ehPericia = t.search(/pericia|perito/) < t.search(/audiencia|sessao de|cejusc/);
  // 8.80 (diagnóstico de 09/12/2026): "Fica cancelada a audiência designada para 10/12 às 14h30" era lida como audiência MARCADA (o "designada
  // para" do cancelamento enganava). Agora: cancelamento sem nova data → { cancelada, data, hora } (tira da agenda); remarcação → a data NOVA
  // (a que vem depois de "redesignada/remarcada para") + { antiga } (a de antes sai da agenda).
  var redesig = /redesignad|remarcad|reagendad|transferid[ao] para|adiad[ao] para|antecipad[ao] para|designo nov|nova data|nova audiencia|nova pericia|designad[ao] nova/.test(t);
  var cancel = /cancelad|cancelo\b|retirad[ao] d[ae] pauta|desmarcad|torno sem efeito|fica sem efeito|tornada sem efeito/.test(t);
  if (!cancel && /nao realizada|adiada sem|audiencia realizada|pericia realizada|termo de audiencia|ata de audiencia/.test(t) && !redesig && !/designo|designad[ao] (para|o dia|a data)/.test(t)) return null;
  // 8.62 (audiência perdida de 26/11): "Intimado em audiência" = a parte foi intimada NA audiência que JÁ ACONTECEU (o prazo corre dela); não é audiência nova.
  // O robô lia a data do prazo ("de 26/11 até 17/12") como data de audiência. Também "prazo … de dd/mm até dd/mm" nunca é data de ato.
  if (/intimad[oa]s? em audiencia|intimacao em audiencia|ciente[s]? em audiencia|saem? as partes intimad/.test(t) && !/redesignad|designo|designad[ao] (para|o dia|a data)|(nova|proxima) audiencia/.test(t)) return null;
  var pos = t.search(ehPericia ? /pericia|perito/ : /audiencia|sessao de|cejusc/);
  // 8.19 (pedido da usuária: "audiências marcadas como instrução sem ser"): o tipo vem SÓ do que está escrito junto da palavra audiência
  // (antes, qualquer "instrução" em qualquer lugar do texto virava audiência de instrução)
  var kind = ehPericia ? 'pericia' : tipoAudiencia_(t.slice(Math.max(0, pos - 40), pos + 160));
  var tipo = { pericia: 'perícia', instrucao: 'audiência de instrução', una: 'audiência una (conciliação e instrução)', mediacao: 'audiência de mediação',
    inicial: 'audiência inicial', conciliacao: 'audiência de conciliação', '': 'audiência (tipo a conferir no processo)' }[kind];
  var agenda = ehPericia ? 'PERÍCIAS' : (kind === 'instrucao' || kind === 'una') ? 'AUDIÊNCIA INSTRUÇÃO' : 'AUDIÊNCIA CONCILIAÇÃO';
  // 8.6.0: números de processo ("…2026.5.12.0041") e de documentos não são data (o robô tinha lido 05/12/2041)
  var prep = function (s) {
    s = s.replace(/\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}/g, ' [processo] ');
    s = s.replace(/prazo:?[^.]{0,40}?de \d{1,2}\/\d{1,2}\/\d{4} ate \d{1,2}\/\d{1,2}\/\d{4}/g, ' [prazo] ');
    // 8.75 (09/12/2026): a data do PRÓPRIO aviso (ciência tácita, envio, publicação, disponibilização) nunca é data de ato. O texto do eproc
    // "intimação eletrônica - Audiência … a ciência é tácita em 06/12/2026" virou audiência em 06/12 (domingo) e em 17/12.
    return s.replace(/(tacita em|ciencia (tacita )?em|enviad[ao] pelo eproc em|enviad[ao] em|expedid[ao] em|disponibilizad[ao] (no djen )?em|disponibilizacao (no djen )?em|publicacao (no djen )?(de|em)|publicad[ao] (no djen )?em|certificad[ao] em|confirmad[ao] em|lido no painel)[^0-9]{0,12}\d{1,2}\/\d{1,2}\/\d{2,4}/g, ' [data do aviso] ');
  };
  var trecho = prep(t.slice(Math.max(0, pos), pos + 600));
  var hoje = hojeSP_(), achada = null, anoMax = +hoje.slice(0, 4) + 3;
  var datas = datasDoAto_(trecho, hoje, anoMax);
  var futuras = datas.filter(function (x) { return x.data >= hoje; });
  var r = { ehPericia: ehPericia, tipo: tipo, agenda: agenda };
  if (redesig) {
    var marca = trecho.search(/redesignad[ao]|remarcad[ao]|reagendad[ao]|transferid[ao]|adiad[ao]|antecipad[ao]|designo nov[ao]|nova data|nova audiencia|nova pericia|designad[ao] nova/);
    var nova = futuras.filter(function (x) { return x.i > marca; })[0];
    var velha = datas.filter(function (x) { return x.i < marca; }).pop();
    if (nova) { r.data = nova.data; r.hora = nova.hora; if (velha && velha.data + velha.hora !== nova.data + nova.hora) r.antiga = { data: velha.data, hora: velha.hora }; return r; }
  } else if (cancel) {
    // cancelamento: a data cancelada é a que está JUNTO da palavra (até 80 letras depois, ou antes: "a audiência de 10/12 fica cancelada");
    // se o mesmo texto DESIGNA outra data (aviso do PJe com "cancelada (19/11)" e "designada (15/03)"), é remarcação: vale a nova, a velha sai.
    var RC = /(cancelad|cancelo\b|retirad[ao] d[ae] pauta|desmarcad|sem efeito)/g, cms = [], c;
    while ((c = RC.exec(trecho))) cms.push(c.index);
    var cAntes = RC.test(t.slice(Math.max(0, t.lastIndexOf('. ', pos)), pos)); RC.lastIndex = 0;
    var canceladas = futuras.filter(function (x) {
      if (cAntes && x.i < 120 && futuras[0] === x) return true;
      return cms.some(function (ci) { return (x.i > ci && x.i - ci < 80 && !/audiencia|pericia|designad|designo/.test(trecho.slice(ci, x.i))) || (x.i < ci && ci - x.i < 80 && !/designad|designo|marcad|agendad|audiencia|pericia/.test(trecho.slice(x.i, ci))); });
    });
    var designadas = futuras.filter(function (x) { return canceladas.indexOf(x) < 0 && /designad|designo|marcad[ao] para|agendad|pauta|redesignad|nova/.test(trecho.slice(Math.max(0, x.i - 80), x.i)); });
    if (designadas.length) { r.data = designadas[0].data; r.hora = designadas[0].hora; if (canceladas.length) r.antiga = { data: canceladas[0].data, hora: canceladas[0].hora }; return r; }
    if (!canceladas.length) return null;
    r.cancelada = true; r.data = canceladas[0].data; r.hora = canceladas[0].hora; return r;
  }
  achada = futuras[0];
  // 8.81 (TJSC: "No dia e horário da realização da audiência, qual seja, 10/12/2026 16:40:00" vinha 700 letras depois da 1ª "audiência"):
  // sem data nos 600 primeiros, procura logo depois de cada outra menção ao ato no texto
  if (!achada && !redesig && !cancel) {
    var reAto = ehPericia ? /pericia|perito/g : /audiencia|sessao de|cejusc/g, k, voltas = 0;
    while (!achada && (k = reAto.exec(t)) && voltas++ < 12) {
      if (k.index < pos + 500) continue;
      var outras = datasDoAto_(prep(t.slice(k.index, k.index + 320)), hoje, anoMax);
      outras.filter(function (x) { return x.data < hoje; }).forEach(function (x) { datas.push(x); });
      achada = outras.filter(function (x) { return x.data >= hoje; })[0];
    }
  }
  if (achada) { r.data = achada.data; r.hora = achada.hora; return r; }
  // 8.81 (tarefas "sem data" das audiências de 03/11 e 10/11 criadas DEPOIS que elas aconteceram): a data do ato está no texto, só que já
  // passou → é ato passado, não designação sem data
  if (datas.some(function (x) { return x.data < hoje && x.doAto; }) && !redesig && !cancel) return null;
  if (designadoSemData_(t)) { r.semData = true; return r; }
  return null;
}
/** 8.81: datas (e horas) de um trecho já normalizado. doAto = a data vem logo depois de "designada para", "dia", "qual seja", "videoconferência:"…
 *  (não é a data da assinatura "TUBARAO/SC, 25 de outubro de 2026"). */
function datasDoAto_(trecho, hoje, anoMax) {
  var datas = [], m;
  var re = /(?<![\d.\/-])(\d{1,2})\s*(?:\/|\.|-)\s*(\d{1,2})\s*(?:\/|\.|-)\s*(\d{4}|\d{2})(?!\d)|(\d{1,2})(?:º|o)?\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+(\d{4})/g;
  while ((m = re.exec(trecho))) {
    var dia = +(m[1] || m[4]), mes = m[2] ? +m[2] : MESES_ATO[m[5]], ano = +(m[3] || m[6]);
    if (ano < 100) ano += 2000;
    if (!(dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12 && ano >= 2000 && ano <= anoMax)) continue;
    if (!dataExiste_(ano, mes, dia)) continue; // 8.80: 31/02, 31/04… não existem
    var data = ano + '-' + ('0' + mes).slice(-2) + '-' + ('0' + dia).slice(-2);
    if (new Date(data + 'T12:00:00-03:00').getDay() === 0) continue; // 8.75: domingo não tem audiência nem perícia
    var depois = trecho.slice(m.index + m[0].length, m.index + m[0].length + 45);
    var hm = /^[^\d]{0,30}?(\d{1,2})\s*(?:h|:|horas?)\s*(\d{2})?/.exec(depois);
    var hora = hm && +hm[1] <= 23 && (!hm[2] || +hm[2] <= 59) ? ('0' + hm[1]).slice(-2) + ':' + (hm[2] || '00') : '';
    var antes = trecho.slice(Math.max(0, m.index - 70), m.index);
    var assinatura = /[a-z]{3,}(\/[a-z]{2})?\s*,\s*$/.test(antes) && !/(dia|data|para|seja)\s*,?\s*$/.test(antes);
    var doAto = !assinatura && /(designad|marcad|agendad|para o dia|no dia|o dia|dia\s*$|qual seja|realizad|data\s*:?\s*$|:\s*$|\(\s*$|para\s*$|em\s*$)/.test(antes);
    datas.push({ data: data, hora: hora, i: m.index, doAto: doAto });
  }
  return datas;
}
/** 8.81: o texto DESIGNA o ato (sem dizer a data)? "audiência designada", "designo perícia", "aguarde-se a audiência designada".
 *  Não conta: "audiência a ser designada", "para designação de audiência", "redesigne-se oportunamente", "será designada". */
function designadoSemData_(t) {
  var re = /(audiencia|pericia|sessao de (?:conciliacao|mediacao))[^.;]{0,100}?(designad|redesignad|marcad|agendad|incluid[ao] em pauta)|(designo|designad[ao]|redesigno|marcad[ao]|agendad[ao]|incluid[ao] em pauta)[^.;]{0,60}?(audiencia|pericia|sessao)/g, m;
  var FUT = /(a ser|sera |serao |oportunamente|posteriormente|futuramente|para (a )?designacao|aguardando (a )?designacao|aguarde-se a designacao|a designar|redesigne-se|designe-se|apos (o|a) .{0,30}designa)/;
  while ((m = re.exec(t))) {
    var antes = t.slice(Math.max(0, m.index - 40), m.index);
    if (!FUT.test(m[0]) && !FUT.test(antes) && !/a ser$|sera$/.test(antes.trim())) return true;
  }
  return false;
}

/** 8.80: a data existe no calendário? (31/02 não) */
function dataExiste_(ano, mes, dia) { var x = new Date(Date.UTC(ano, mes - 1, dia)); return x.getUTCFullYear() === ano && x.getUTCMonth() === mes - 1 && x.getUTCDate() === dia; }

/** Cria o evento no Google Agenda. Devolve o id do evento ou "erro: …". */
function criarEventoAto_(agenda, titulo, data, hora, descricao, local) {
  mudouAgenda_();
  try {
    var ids = agendas_();
    var cal = ids[agenda] && CalendarApp.getCalendarById(ids[agenda]);
    if (!cal) return 'erro: agenda ' + agenda + ' não encontrada';
    var ev = hora
      ? cal.createEvent(titulo, new Date(data + 'T' + hora + ':00-03:00'), new Date(new Date(data + 'T' + hora + ':00-03:00').getTime() + 60 * 60000), local ? { description: descricao, location: String(local).slice(0, 200) } : { description: descricao })
      : cal.createAllDayEvent(titulo + ' (conferir horário)', new Date(data + 'T12:00:00-03:00'), { description: descricao + ' Horário não encontrado: conferir no processo.' });
    return ev.getId();
  } catch (e) { return 'erro: ' + (e.message || e); }
}

function tituloAto_(ctx, tipo, numero, proc) {
  var cliente = proc && proc.cliente_id ? ((ctx.clientes.linhas.filter(function (c) { return c.id === proc.cliente_id; })[0] || {}).nome) : ((proc && proc.cliente_nome) || '');
  if (cliente === 'a identificar') cliente = '';
  return (tipo.charAt(0).toUpperCase() + tipo.slice(1)) + (cliente ? ' — ' + cliente : '') + ' — ' + numero;
}

var AGENDAS_ATO = { 'AUDIÊNCIA CONCILIAÇÃO': 1, 'AUDIÊNCIA INSTRUÇÃO': 1, 'PERÍCIAS': 1 };
/** Evento já existente no Google Agenda (agendas de audiência/perícia) com o mesmo nº de processo no mesmo dia (e mesma hora, se houver). */
/** 8.48: o título do evento tem o nome do cliente? (1º nome + mais um nome, sem "de/da/dos"; ignora acento e maiúsculas) */
function nomeNoTitulo_(titulo, nome) {
  var t = ' ' + normalizar_(titulo).replace(/[^a-z0-9 ]/g, ' ') + ' ', ps = normalizar_(nome).replace(/[^a-z ]/g, ' ').split(' ').filter(function (x) { return x.length >= 3 && !/^(das|dos|del|der)$/.test(x); });
  if (ps.length < 2) return false;
  if (t.indexOf(' ' + ps[0] + ' ') < 0) return false;
  return ps.slice(1).some(function (x) { return t.indexOf(' ' + x + ' ') >= 0; });
}
function eventoGoogleDoAto_(numero, data, hora, nomeCliente) {
  if (!numero || !data) return '';
  try {
    var achado = '';
    eventosDoMes_(data.slice(0, 7), true).eventos.forEach(function (ev) {
      if (achado || !AGENDAS_ATO[ev.agenda]) return;
      var dia = ev.dia || String(ev.inicio).slice(0, 10), h = ev.diaTodo ? '' : String(ev.inicio).slice(11, 16);
      if (dia !== data || (hora && h && h !== hora)) return;
      var txt = String(ev.titulo + ' ' + (ev.descricao || ''));
      if (txt.indexOf(numero) >= 0) achado = String(ev.id);
      // 8.48 (caso "2 João"): evento lançado à mão SEM o número, mas com o nome do cliente no mesmo dia (e hora) → é o mesmo ato
      else if (nomeCliente && !RE_CNJ.test(txt) && nomeNoTitulo_(ev.titulo, nomeCliente)) achado = String(ev.id);
    });
    return achado;
  } catch (e) { if (e && e.motor) throw e; return ''; }
}
/** 8.37.2, UMA vez (Config FIX_ATOS_DUP_837): evento que o ROBÔ criou e que tem um gêmeo lançado à mão (mesmo processo, dia e hora, mesma
 *  agenda) → apaga o do robô e liga a aba Eventos ao gêmeo (era o caso "Audiência de conciliação | JOÃO … | 0001180-53…" duas vezes). */
function eventoDoAto_(ctx, numero, data, ehPericia, hora) {
  ctx.eventos = ctx.eventos || tabela_('Eventos');
  // 8.6.0: confere também a data ORIGINAL guardada na chave ("ato|nº|tipo|data|hora"): se alguém mudou o dia no Google Agenda,
  // o robô não marca de novo a data antiga (era o que criava dezenas de cópias).
  // 8.80: dois atos do mesmo processo no MESMO dia em horas diferentes (9h e 15h) são dois atos; sem hora de um dos lados = o mesmo (não duplica).
  return ctx.eventos.linhas.filter(function (e) {
    var pc = String(e.chave || '').split('|'), dataChave = pc[3] || '', horaChave = pc[4] || '';
    if (!(e.numero === numero && (e.data === data || dataChave === data) && (/per[ií]cia/.test(e.tipo) === !!ehPericia))) return false;
    var hs = [e.hora, horaChave].filter(Boolean);
    return !hora || !hs.length || hs.indexOf(hora) >= 0;
  })[0] || null;
}
/** 8.81: grupo do ato para saber se um aviso novo REMARCA o anterior: P = perícia, C = conciliação/inicial/mediação, I = instrução/una, ? = não sabe. */
function grupoAto_(tipo) { var t = normalizar_(tipo); return /pericia/.test(t) ? 'P' : /instru|\buna\b/.test(t) ? 'I' : /concilia|inicial|media|cejusc/.test(t) ? 'C' : '?'; }
/** 8.81 (pedido da usuária: "a audiência foi marcada e uma semana depois remarcada: faça a troca"): aviso NOVO com outra data para o MESMO ato
 *  (mesmo processo e mesmo grupo: conciliação, instrução; perícia só quando é o mesmo perito) → a data antiga sai da agenda com o motivo.
 *  Aviso MAIS ANTIGO que o da data que está na agenda não troca nada (a data dele já foi substituída). Tipo desconhecido ("a conferir") de um
 *  dos lados: não troca sozinho; cria a tarefa urgente "conferir: duas datas". Devolve 'antigo' quando o aviso é velho (não marcar). */
function remarcacaoDoAto_(ctx, ato, info, proc) {
  var hoje = hojeSP_(), g2 = grupoAto_(ato.tipo), novo = String(info.recebido || new Date().toISOString());
  var outros = ctx.eventos.linhas.filter(function (e) {
    if (e.numero !== info.numero || (e.data || '') < hoje || /^apagado/.test(e.evento_id || '')) return false;
    if (e.data === ato.data) return false; // 8.80: mesmo dia em outra hora = outro ato
    return /per[ií]cia/.test(e.tipo || '') === !!ato.ehPericia;
  });
  var res = '';
  outros.forEach(function (e) {
    var pc = String(e.chave || '').split('|'), velho = pc[5] || e.criado_em || '', g1 = grupoAto_(e.tipo);
    var mesmo = g1 === 'P' ? !!(info.perito && pc[6] && pc[6] === info.perito) : (g1 === g2 && g1 !== '?');
    var motivo = 'remarcada para ' + dataBR_(ato.data) + (ato.hora ? ' às ' + ato.hora : '') + ' (' + String(info.fonte || 'aviso').slice(0, 60) + ')';
    if (mesmo) {
      if (novo < velho) { res = 'antigo'; return; }
      cancelarEventoAto_(e, 'audiência/perícia ' + motivo, ctx);
      registrar_('robô', 'agenda: remarcação', info.numero + ' ' + e.tipo + ' ' + dataBR_(e.data) + ' → ' + dataBR_(ato.data) + (ato.hora ? ' ' + ato.hora : ''));
      try { chatRobo_('🔁 ' + (e.tipo.charAt(0).toUpperCase() + e.tipo.slice(1)) + ' REMARCADA — ' + tituloAto_(ctx, '', info.numero, proc).replace(/^ — /, '') + ': era ' + dataBR_(e.data) + (e.hora ? ' ' + e.hora : '') + ', agora ' + dataBR_(ato.data) + (ato.hora ? ' às ' + ato.hora : '') + '. A agenda já foi trocada (' + String(info.fonte || '').slice(0, 60) + ').'); } catch (eC) { /* segue */ }
      return;
    }
    if (novo < velho || g1 === 'I' && g2 === 'C' || g1 === 'C' && g2 === 'I') return; // conciliação e instrução são atos diferentes
    // um dos lados sem tipo, ou duas perícias: pode ser remarcação ou outro ato → a equipe confere (uma tarefa só por par de datas)
    ctx.tarefas = ctx.tarefas || tabela_('Tarefas');
    var marca = '[duasdatas:' + info.numero + ':' + e.data + ':' + ato.data + ']';
    if (ctx.tarefas.linhas.some(function (x) { return (x.descricao || '').indexOf(marca) >= 0; })) return;
    var agora = new Date().toISOString();
    inserirLinha_(ctx.tarefas, { id: novoId_('T'), titulo: '⚖ Conferir: ' + (ato.ehPericia ? 'perícia' : 'audiência') + ' em ' + dataBR_(e.data) + ' e outra em ' + dataBR_(ato.data) + ' — ' + info.numero,
      descricao: 'Chegou ' + (ato.tipo || 'ato') + ' para ' + dataBR_(ato.data) + (ato.hora ? ' às ' + ato.hora : '') + ' (' + String(info.fonte || '') + '). Na agenda já havia ' + e.tipo + ' em ' + dataBR_(e.data) + (e.hora ? ' às ' + e.hora : '') +
        '. Confira no processo se é REMARCAÇÃO (apague a antiga no Google Agenda) ou se são dois atos diferentes.\n' + marca,
      responsavel: responsavelPadrao_(proc, info.numero), processo_id: proc.id, numero: info.numero, cliente_id: proc.cliente_id || '', vence_em: hoje, etapa: 'afazer', peso: '2', situacao: 'ativa',
      concluida_por: '', concluida_em: '', historico: '', criado_em: agora, criado_por: 'robô', atualizado_em: agora, atualizado_por: 'robô', prioridade: 'urgente', checklist: '', repetir: '', ok_por: '', ok_em: '' });
  });
  return res;
}
/** 8.81 ("no DJEN está a intimação e no Gmail saiu a audiência — junte"): o ato já está na agenda SEM horário e este aviso traz a hora → completa
 *  o evento do Google (passa de dia inteiro para o horário), a aba Eventos, o lembrete e fecha a tarefa "conferir o horário". */
function completarHoraAto_(ctx, e, ato, info) {
  if (!ato.hora || e.hora || /^apagado/.test(e.evento_id || '')) return false;
  var okGoogle = /^erro/.test(e.evento_id || '') || !e.evento_id; // evento ainda não criado no Google: o robô cria de novo já com a hora
  try {
    var cal = !okGoogle && CalendarApp.getCalendarById(agendas_()[e.agenda || ato.agenda]), ce = cal && cal.getEventById(String(e.evento_id));
    if (ce) {
      okGoogle = true;
      mudouAgenda_();
      var ini = new Date(e.data + 'T' + ato.hora + ':00-03:00');
      ce.setTime(ini, new Date(ini.getTime() + 60 * 60000));
      ce.setTitle(String(ce.getTitle()).replace(/\s*\(conferir horário\)/, ''));
      ce.setDescription((String(ce.getDescription() || '').replace(/\s*Horário não encontrado: conferir no processo\./, '') + '\nHorário ' + ato.hora + ' lido em: ' + String(info.fonte || '')).trim());
    }
  } catch (err) { okGoogle = false; }
  var pc = String(e.chave || '').split('|'); pc[4] = ato.hora;
  atualizarLinha_(ctx.eventos, e, { hora: ato.hora, chave: pc.join('|') });
  var agora = new Date().toISOString();
  (ctx.prazos || tabela_('Prazos')).linhas.filter(function (z) { return z.id === e.prazo_id && SITUACOES_ABERTAS.indexOf(z.situacao) >= 0; }).forEach(function (z) {
    atualizarLinha_(ctx.prazos, z, { descricao: String(z.descricao || '').replace(' em ' + dataBR_(e.data) + ':', ' em ' + dataBR_(e.data) + ' às ' + ato.hora + ':'), atualizado_em: agora, atualizado_por: 'robô' }); });
  ctx.tarefas = ctx.tarefas || tabela_('Tarefas');
  var marca = '[horaato:' + e.numero + ':' + e.data + ']';
  // a tarefa "conferir o horário" só fecha se o Google Agenda também ficou com a hora (senão a equipe ainda precisa acertar lá)
  if (okGoogle) ctx.tarefas.linhas.filter(function (t) { return (t.descricao || '').indexOf(marca) >= 0 && !t.concluida_em && t.situacao !== 'cancelada'; }).forEach(function (t) {
    atualizarLinha_(ctx.tarefas, t, { etapa: 'concluido', concluida_por: 'robô', concluida_em: agora, ok_por: 'robô', ok_em: agora, atualizado_em: agora, atualizado_por: 'robô',
      historico: ((t.historico || '') + '\n' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + ' robô: horário ' + ato.hora + ' achado em ' + String(info.fonte || '')).trim() }); });
  registrar_('robô', 'agenda: horário completado', e.numero + ' ' + dataBR_(e.data) + ' ' + ato.hora + ' (' + String(info.fonte || '').slice(0, 60) + ')');
  return true;
}

/** Marca o ato na agenda e cria o lembrete com a data do ato (nunca apaga nem muda o prazo da intimação). */
function marcarAto_(ctx, ato, info, proc) {
  ctx.eventos = ctx.eventos || tabela_('Eventos');
  var jaTem = eventoDoAto_(ctx, info.numero, ato.data, ato.ehPericia, ato.hora);
  if (jaTem) { completarHoraAto_(ctx, jaTem, ato, info); return false; }
  if (!info.fraco && ato.data >= hojeSP_() && remarcacaoDoAto_(ctx, ato, info, proc) === 'antigo') return false;
  var titulo = tituloAto_(ctx, ato.tipo, info.numero, proc);
  // 8.37.2 (pedido da usuária: "são as duas mesmas pessoas, mesmo processo"): se já há no Google Agenda um evento deste processo neste dia
  // (lançado à mão), o robô usa ESSE evento em vez de criar outro igual
  var cliAto = proc && proc.cliente_id ? ((ctx.clientes || tabela_('Clientes')).linhas.filter(function (c) { return c.id === proc.cliente_id; })[0] || {}).nome : '';
  var evId = eventoGoogleDoAto_(info.numero, ato.data, ato.hora, cliAto || (proc && proc.cliente_nome !== 'a identificar' ? proc.cliente_nome : '')) ||
    criarEventoAto_(ato.agenda, titulo, ato.data, ato.hora, 'Marcado ' + (info.por ? 'por ' + info.por : 'pelo robô') + ' a partir de: ' + info.fonte + '. ' + String(info.movimento || '').slice(0, 300) + (ato.local ? '\nLocal: ' + ato.local : ''), ato.local);
  var agora = new Date().toISOString();
  var prazo = {
    id: novoId_('Z'), processo_id: proc.id, numero: info.numero, intimacao_id: info.intimacao_id || '',
    descricao: (ato.ehPericia ? 'Perícia' : 'Audiência') + ' em ' + dataBR_(ato.data) + (ato.hora ? ' às ' + ato.hora : '') + ': ' +
      (ato.ehPericia ? 'avisar o cliente e preparar quesitos/documentos' : 'preparar audiência, cliente e testemunhas'),
    dias: '', contagem: 'corridos', ciencia: info.ciencia || hojeSP_(), ciencia_tipo: 'data do ato marcada pelo juízo', fatal: ato.data,
    situacao: info.por ? 'conferido' : 'calculado', conferido_por: info.por || '', conferido_em: info.por ? agora : '',
    origem: info.por ? 'painel' : 'robô', observacoes: 'ato:' + ato.tipo + ' | ' + info.fonte,
    criado_em: agora, atualizado_em: agora, atualizado_por: info.por || 'robô', cumprido_por: '', cumprido_em: ''
  };
  inserirLinha_(ctx.prazos, prazo);
  inserirLinha_(ctx.eventos, { chave: 'ato|' + info.numero + '|' + ato.tipo + '|' + ato.data + '|' + (ato.hora || '') + '|' + String(info.recebido || new Date().toISOString()).slice(0, 19) + '|' + (info.perito || ''), tipo: ato.tipo, numero: info.numero,
    data: ato.data, hora: ato.hora || '', agenda: ato.agenda, evento_id: evId, prazo_id: prazo.id, criado_em: agora });
  if (!proc.proximo_ato_data || proc.proximo_ato_data < hojeSP_() || ato.data < proc.proximo_ato_data) {
    atualizarLinha_(ctx.procs, proc, { proximo_ato: ato.tipo.charAt(0).toUpperCase() + ato.tipo.slice(1) + (ato.hora ? ' ' + ato.hora : ''), proximo_ato_data: ato.data });
  }
  // audiência ou perícia marcada: o processo vai para essa etapa
  var faseAto = ato.ehPericia ? 'pericia' : /instru/.test(ato.tipo) ? 'instrucao' : 'conciliacao';
  if (proc.fase_auto !== 'nao' && avancaFase_(proc.fase, faseAto)) atualizarLinha_(ctx.procs, proc, { fase: faseAto });
  return true;
}

/* 8.48 (pedido da usuária: "a audiência da Márcia de hoje não estava nem na agenda nem nas audiências — NÃO podemos perder audiência"):
 * CAUSA: a data estava só no "próximo ato" do processo (veio da importação do sistema antigo: "Instrução 18/11"); a Agenda e a tela Audiências
 * leem só o Google Agenda e os atos que o robô tira das intimações. Em 18/11 eram 34 processos assim (3 entre hoje e amanhã).
 * AGORA: todo processo ativo com "próximo ato" de audiência/perícia (texto + data) que não está na agenda vira o ato na hora: evento no
 * Google Agenda certo (de dia inteiro se não tem horário), lembrete, os 4 avisos ao cliente e, sem horário, a tarefa "conferir o horário".
 * Roda no robô de 10 em 10 min e no de hora em hora; também quando alguém salva o processo com um próximo ato desses. */
function tarefaAtoSemData_(ctx, ato, info, proc, ref) {
  ctx.tarefas = ctx.tarefas || tabela_('Tarefas');
  var marca = '[agenda:' + info.numero + ':' + (ref || '') + ']';
  var hoje = hojeSP_();
  // já tem ato futuro do mesmo tipo na agenda, ou tarefa igual aberta/recente: não repete
  ctx.eventos = ctx.eventos || tabela_('Eventos');
  if (ctx.eventos.linhas.some(function (e) { return e.numero === info.numero && e.data >= hoje && /per[ií]cia/.test(e.tipo) === !!ato.ehPericia; })) return false;
  var desde = new Date(Date.now() - 20 * 86400000).toISOString();
  if (ctx.tarefas.linhas.some(function (x) {
    return x.numero === info.numero && /lançar na agenda/.test(x.titulo || '') &&
      ((x.descricao || '').indexOf(marca) >= 0 || (x.situacao === 'ativa' && !x.concluida_em) || (x.criado_em || '') >= desde);
  })) return false;
  var agora = new Date().toISOString();
  inserirLinha_(ctx.tarefas, { id: novoId_('T'),
    titulo: (ato.ehPericia ? 'Perícia' : 'Audiência') + ' designada — abrir o processo e lançar na agenda (' + info.numero + ')',
    descricao: 'O ' + (info.fonte || 'aviso') + ' indica ' + ato.tipo + ' designada, mas sem a data no texto. ' +
      (ato.ehPericia ? 'O perito costuma avisar a data por e-mail: quando o e-mail chegar, o painel lança sozinho e esta tarefa fecha. Se o e-mail não vier, abra o processo, veja a petição do perito (data, hora e local) e use "Marcar na agenda". '
        : 'O painel procura a data no DJEN e nos e-mails do tribunal; achando, lança sozinho e esta tarefa fecha. Se não achar, abra o processo no sistema do tribunal, veja a data e o horário e use "Marcar na agenda". ') +
      'O prazo da intimação continua na lista.\n' +
      'Movimento: ' + String(info.movimento || '').slice(0, 200) + '\n' + marca + '\n[atosd:' + (ato.ehPericia ? 'pericia' : 'audiencia') + ']',
    responsavel: responsavelPadrao_(proc, info.numero), processo_id: proc.id, numero: info.numero, cliente_id: proc.cliente_id || '',
    vence_em: hoje, etapa: 'afazer', peso: '2', situacao: 'ativa', concluida_por: '', concluida_em: '',
    historico: Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + ' robô: ato designado sem data', criado_em: agora, criado_por: 'robô', atualizado_em: agora, atualizado_por: 'robô' });
  return true;
}

/* ===================================================================================================================================
   8.81 (pedido da usuária, 10/12/2026: "olhe bem os despachos para a gente não perder as audiências"). Achados nos dados reais:
   - a data da PERÍCIA quase nunca está no DJEN ("Data, horário e local … deverão ser consultados no #id" do perito), mas o PERITO manda e-mail
     ao advogado com data, hora e local (o juiz manda: art. 474 CPC). O robô lia só e-mail de tribunal (from:jus.br) → agora lê os dos peritos.
   - tarefas "sem data" que eram alarme falso (audiência que já tinha acontecido, "a ser designada", edital) ou que o Google Agenda já tinha
     (lançada à mão) ficavam abertas → revisarAtosSemData881_ fecha/cancela com o motivo.
   =================================================================================================================================== */
/** Lê um e-mail de perito: { numero, data, hora, local, tipo, cancelada }. numero pode vir curto ("0690-37 de 2026") → resolvido pelo cadastro. */
function revisarAtosSemData881_() {
  var tabT = tabela_('Tarefas'), abertas = tabT.linhas.filter(function (t) { return /\[agenda:/.test(t.descricao || '') && abertaT_(t) && t.situacao !== 'cancelada'; });
  if (!abertas.length) return 0;
  var ev = tabela_('Eventos').linhas, intim = {}, copia = [];
  tabela_('Intimacoes').linhas.forEach(function (i) { intim[i.id] = i; });
  try { copia = tabela_('AgendaEventos').linhas; } catch (e) { copia = []; }
  var agora = new Date().toISOString(), n = 0, hist = function (t, txt) { return ((t.historico || '') + '\n' + Utilities.formatDate(new Date(), TZ, 'dd/MM HH:mm') + ' robô: ' + txt).trim(); };
  abertas.forEach(function (t) {
    var peri = /\[atosd:pericia\]/.test(t.descricao || '') || /^Perícia/.test(t.titulo || ''), desde = somarDias_(String(t.criado_em || '').slice(0, 10) || hojeSP_(), -3);
    var naAgenda = ev.filter(function (e) { return e.numero === t.numero && (e.data || '') >= desde && /per[ií]cia/.test(e.tipo || '') === peri && !/^apagado|^erro/.test(e.evento_id || ''); })[0];
    var achado = naAgenda ? dataBR_(naAgenda.data) + (naAgenda.hora ? ' às ' + naAgenda.hora : '') : '';
    if (!achado) {
      var g = copia.filter(function (x) { return AGENDAS_ATO[x.agenda] && (x.agenda === 'PERÍCIAS') === peri && String(x.titulo || '').indexOf(t.numero) >= 0 && String(x.inicio || '').slice(0, 10) >= desde; })[0];
      if (g) achado = dataBR_(String(g.inicio).slice(0, 10)) + (/T00:00/.test(g.inicio) ? '' : ' às ' + String(g.inicio).slice(11, 16)) + ' (lançada no Google Agenda)';
    }
    if (achado) {
      atualizarLinha_(tabT, t, { etapa: 'concluido', concluida_por: 'robô', concluida_em: agora, ok_por: 'robô', ok_em: agora, atualizado_em: agora, atualizado_por: 'robô', historico: hist(t, 'a data já está na agenda — ' + achado) });
      n++; return;
    }
    var ref = (/\[agenda:[^:]+:I:(I[0-9a-f]+)\]/.exec(t.descricao || '') || [])[1], i = ref && intim[ref];
    if (!i) return;
    var a = acharAto_([i.movimento, i.texto].join(' '));
    if (a && (a.semData || a.data)) return;
    atualizarLinha_(tabT, t, { situacao: 'cancelada', atualizado_em: agora, atualizado_por: 'robô',
      historico: hist(t, 'relido com a regra nova (8.81): o aviso não designa ato sem data (ato que já passou, "a ser designada" ou edital). Se houver audiência/perícia marcada, lance em "Marcar na agenda".') });
    n++;
  });
  if (n) registrar_('robô', 'agenda: tarefas sem data revistas', n + ' tarefa(s) "lançar na agenda" fechada(s) ou cancelada(s)');
  return n;
}

/**
 * Agenda sempre em dia (toda rodada do robô): relê as intimações dos últimos 180 dias e as movimentações do DataJud
 * à procura de audiência ou perícia ainda não marcada, e refaz no Google Agenda o que tinha falhado.
 */
function varrerAgenda_(ctx, limiteMs) {
  var t0 = Date.now(), hoje = hojeSP_(), marcados = 0, tarefas = 0, refeitos = 0;
  var desde = new Date(Date.now() - 180 * 86400000).toISOString();
  var recente = new Date(Date.now() - 15 * 86400000).toISOString();
  var porId = {};
  ctx.procs.linhas.forEach(function (p) { porId[p.id] = p; });
  var nT = (ctx.tarefas || tabela_('Tarefas')).linhas.length;
  ctx.intim.linhas.forEach(function (i) {
    if (Date.now() - t0 > (limiteMs || 60000) || (i.recebido_em || '') < desde) return;
    var p = porId[i.processo_id] || ctx.porNumero[i.numero];
    if (!p) return;
    if (detectarAudienciaPericia_(ctx, { numero: i.numero, fonte: i.fonte, movimento: i.movimento, texto: i.texto, ciencia: (i.recebido_em || '').slice(0, 10), recebido: i.recebido_em }, p, i, (i.recebido_em || '') < recente)) marcados++;
  });
  ctx.procs.linhas.forEach(function (p) {
    if (Date.now() - t0 > (limiteMs || 60000) || !p.andamentos || p.andamentos === '-' || p.status === 'arquivado') return;
    var movs; try { movs = JSON.parse(p.andamentos); } catch (e) { return; }
    (movs || []).forEach(function (mv) {
      if (!mv || !mv.n || (mv.d || '') < desde.slice(0, 10)) return;
      var ato = acharAto_(mv.n);
      if (!ato) return;
      var info = { numero: p.numero, fonte: 'DataJud (movimentação de ' + dataBR_(String(mv.d).slice(0, 10)) + ')', movimento: mv.n, ciencia: String(mv.d).slice(0, 10), recebido: String(mv.d) };
      if (ato.cancelada) { desfazerAtoDoTexto_(ctx, p.numero, ato, 'cancelada (' + info.fonte + ')', p); return; }
      if (ato.antiga) desfazerAtoDoTexto_(ctx, p.numero, { data: ato.antiga.data, hora: ato.antiga.hora, ehPericia: ato.ehPericia }, 'redesignada para ' + dataBR_(ato.data || '') + ' (' + info.fonte + ')', p);
      if (ato.semData) { if ((mv.d || '') >= recente.slice(0, 10) && tarefaAtoSemData_(ctx, ato, info, p, 'D:' + String(mv.d).slice(0, 10))) tarefas++; }
      else if (marcarAto_(ctx, ato, info, p)) marcados++;
    });
  });
  // passou a audiência de conciliação (e não há outra marcada): segue para "Em andamento (defesa e réplica)"
  ctx.eventos = ctx.eventos || tabela_('Eventos');
  ctx.procs.linhas.forEach(function (p) {
    if (p.fase !== 'conciliacao' || p.fase_auto === 'nao') return;
    var ev = ctx.eventos.linhas.filter(function (e) { return e.numero === p.numero && !/per[ií]cia|instru/.test(e.tipo); });
    if (ev.length && !ev.some(function (e) { return e.data >= hoje; })) atualizarLinha_(ctx.procs, p, { fase: 'andamento' });
  });
  // eventos que não foram para o Google Agenda (agenda sem acesso, erro do Google): tenta de novo
  ctx.eventos = ctx.eventos || tabela_('Eventos');
  ctx.eventos.linhas.filter(function (e) { return e.data >= hoje && (!e.evento_id || /^erro/.test(e.evento_id)); }).slice(0, 15).forEach(function (e) {
    if (Date.now() - t0 > (limiteMs || 60000)) return;
    var p = ctx.porNumero[e.numero];
    var id = criarEventoAto_(e.agenda, tituloAto_(ctx, e.tipo, e.numero, p), e.data, e.hora, 'Marcado pelo robô (nova tentativa).');
    if (!/^erro/.test(id)) { atualizarLinha_(ctx.eventos, e, { evento_id: id }); refeitos++; }
  });
  tarefas += (ctx.tarefas ? ctx.tarefas.linhas.length : nT) - nT;
  if (marcados || tarefas || refeitos) registrar_('robô', 'agenda', marcados + ' ato(s) marcado(s), ' + tarefas + ' tarefa(s) "lançar na agenda", ' + refeitos + ' evento(s) refeito(s)');
  return { marcados: marcados, tarefas: tarefas, refeitos: refeitos };
}

/** Painel: "Marcar na agenda" a partir de uma intimação, de um prazo ou de um processo. O prazo da intimação continua. */
function nomeComparavel_(n) {
  return normalizar_(n).replace(/[^a-z0-9 ]/g, ' ').split(' ')
    .filter(function (w) { return w && ['de', 'da', 'do', 'dos', 'das', 'e', 'ltda', 'me', 'epp', 'eireli', 'sa', 's', 'a'].indexOf(w) < 0; }).join(' ');
}

/** Acha o cliente pelo nome de quem pagou. Só aceita nome igual (o mesmo nome completo) ou um único cliente com as mesmas palavras. */
function listarPix_(d) {
  var dias = Math.min(parseInt(d.dias, 10) || 60, 365), desde = new Date(Date.now() - dias * 86400000).toISOString();
  var clientes = {}, tabParc = tabela_('Parcelas'), parc = {};
  tabela_('Clientes').linhas.forEach(function (c) { clientes[c.id] = c; });
  tabParc.linhas.forEach(function (p) { parc[p.id] = p; });
  var abertasPor = {};
  tabParc.linhas.forEach(function (p) { if (!p.pago_em) (abertasPor[p.cliente_id] = abertasPor[p.cliente_id] || []).push(p); });
  var lista = tabela_('Pix').linhas.filter(function (x) { return (x.recebido_em || '') >= desde; })
    .sort(function (a, b) { return a.recebido_em < b.recebido_em ? 1 : -1; })
    .map(function (x) {
      var o = limpar_(x), c = clientes[x.cliente_id];
      var ps = String(x.parcela_id || '').split(',').map(function (id) { return parc[id]; }).filter(Boolean);
      o.cliente = c ? c.nome : ''; o.telefone = c ? (c.telefone || '') : '';
      o.recibos = String(x.recibo || '').split(' ').filter(String);
      if (ps.length) { o.parcela = { numero: ps[0].numero, vencimento: ps[0].vencimento, valor: ps[0].valor }; o.parcelas = ps.map(function (q) { return { numero: q.numero, vencimento: q.vencimento, valor: q.valor_pago || q.valor }; }); }
      var sg = x.situacao === 'a conferir' && parc[x.sugestao];
      if (sg) o.sugestao = { id: sg.id, numero: sg.numero, vencimento: sg.vencimento, valor: sg.valor, cliente: (clientes[sg.cliente_id] || {}).nome || '' };
      if (x.situacao === 'a conferir' && c) o.abertas = (abertasPor[c.id] || []).sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; }).slice(0, 12)
        .map(function (q) { return { id: q.id, numero: q.numero, vencimento: q.vencimento, valor: q.valor }; });
      return o;
    });
  var abertas = {};
  Object.keys(abertasPor).forEach(function (k) { abertas[k] = abertasPor[k].sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; }).slice(0, 12).map(function (q) { return { id: q.id, numero: q.numero, vencimento: q.vencimento, valor: q.valor }; }); });
  var tc = config_('PIX_TOLERANCIA_JUROS');
  return { lista: lista, abertas: abertas, ultima: config_('PIX_ULTIMA') || '', tolerancia: tc === '' || tc == null ? 10 : +tc, conferir: lista.filter(function (x) { return x.situacao === 'a conferir'; }).length,
    clientes: Object.keys(abertasPor).map(function (k) { return clientes[k] ? { id: k, nome: clientes[k].nome } : null; }).filter(Boolean).sort(function (a, b) { return a.nome < b.nome ? -1 : 1; }) };
}

/** Dar baixa à mão de um PIX "a conferir" numa parcela escolhida (gera o recibo). */
function diaDoEvento_(ev, cal) {
  if (ev.isAllDayEvent()) {
    var fuso = TZ; try { fuso = (cal && cal.getTimeZone()) || TZ; } catch (e) { /* fuso padrão */ }
    return Utilities.formatDate(ev.getAllDayStartDate(), fuso, 'yyyy-MM-dd');
  }
  return Utilities.formatDate(ev.getStartTime(), TZ, 'yyyy-MM-dd');
}

/* ---------- Robô: lembrete de audiência e perícia (2 dias úteis antes) ---------- */

function tipoAtoDe_(t) { t = normalizar_(t); return /peri/.test(t) ? 'pericia' : /instru/.test(t) ? 'instrucao' : 'conciliacao'; }

/** Dia em que o lembrete aparece: 2 dias úteis antes do ato. */
function atosDaAgenda_(hoje, ate, eventos, fresco) {
  var atos = [];
  eventos.linhas.forEach(function (e) {
    if (!e.data || e.data < hoje || e.data > ate || /^apagado/.test(e.evento_id || '')) return;
    atos.push({ chave: 'E:' + e.numero + ':' + e.data + ':' + tipoAtoDe_(e.tipo), tipo: tipoAtoDe_(e.tipo), nome: e.tipo, data: e.data, hora: e.hora || '', numero: e.numero, local: '', ev: e });
  });
  try {
    // 8.35: pelos eventos de cada mês (eventosDoMes_: Google com memória de 10 min; nos motores, a cópia AgendaEventos)
    var TIPO_AG = { 'AUDIÊNCIA CONCILIAÇÃO': 'conciliacao', 'AUDIÊNCIA INSTRUÇÃO': 'instrucao', 'PERÍCIAS': 'pericia' }, ORDEM_AG = { conciliacao: 0, instrucao: 1, pericia: 2 };
    var lista = [], vistos = {};
    for (var mes = hoje.slice(0, 7), q = 0; mes <= ate.slice(0, 7) && q < 13; mes = mesDepois_(mes), q++) {
      eventosDoMes_(mes, !!fresco).eventos.forEach(function (ev) {
        var k = ev.agenda + '|' + ev.id + '|' + ev.inicio;
        if (TIPO_AG[ev.agenda] && !vistos[k]) { vistos[k] = 1; lista.push(ev); }
      });
    }
    lista.sort(function (a, b) { return (ORDEM_AG[TIPO_AG[a.agenda]] - ORDEM_AG[TIPO_AG[b.agenda]]) || (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : 0); });
    var nomeDoNum = null; // 8.48: nº do processo → nome do cliente (só se precisar)
    var nomeNum = function (num) {
      if (!nomeDoNum) { nomeDoNum = {}; var cl = {}; tabela_('Clientes').linhas.forEach(function (c) { cl[c.id] = c.nome; });
        tabela_('Processos').linhas.forEach(function (p) { if (p.numero) nomeDoNum[p.numero] = cl[p.cliente_id] || (p.cliente_nome !== 'a identificar' ? p.cliente_nome : '') || ''; }); }
      return nomeDoNum[num] || '';
    };
    lista.forEach(function (ev) {
      var txt = ev.titulo + ' ' + (ev.descricao || '');
      var num = (RE_CNJ.exec(txt) || [])[1] || '';
      var data = ev.dia || String(ev.inicio).slice(0, 10);
      if (data < hoje || data > ate) return;
      var tipo = TIPO_AG[ev.agenda], evId = String(ev.id);
      if (atos.some(function (a) { return (a.ev && a.ev.evento_id === evId) || (num && a.numero === num && a.data === data && a.tipo === tipo); })) return;
      var horaEv = ev.diaTodo ? '' : String(ev.inicio).slice(11, 16);
      if (!num && atos.some(function (a) { return a.data === data && (!a.hora || !horaEv || a.hora === horaEv) && a.numero && nomeNoTitulo_(ev.titulo, nomeNum(a.numero)); })) return;
      atos.push({ chave: 'G:' + evId.slice(0, 40) + ':' + data, tipo: tipo, nome: tipo === 'pericia' ? 'perícia' : tipo === 'instrucao' ? 'audiência de instrução' : 'audiência de conciliação',
        data: data, hora: ev.diaTodo ? '' : String(ev.inicio).slice(11, 16), numero: num, local: ev.local || '', titulo: ev.titulo });
    });
  } catch (e) { if (e && e.motor) throw e; /* sem acesso à agenda: segue com a aba Eventos */ }
  return atos.sort(function (a, b) { return (a.data + a.hora) < (b.data + b.hora) ? -1 : 1; });
}

/* ---------- 8.21 Audiências: TRÊS avisos ao cliente + ficha (pedido da usuária: "NUNCA deixe de avisar") ----------
 * 1 semana antes (se o dia cair em sábado, domingo ou feriado → o dia útil ANTERIOR), na véspera útil (audiência na segunda → avisa
 * na sexta) e NO DIA. Cada aviso vira tarefa da secretaria com o WhatsApp pronto; a tela Audiências (#/audiencias) mostra os três
 * checks, a ciência da equipe, se é online ou presencial e as testemunhas (nome, CPF, telefone) da instrução. */
var NOME_AVISO_ATO = { nova: 'audiência nova', semana: '1 semana antes', vespera: 'véspera', dia: 'no dia' };
function utilAteh_(iso, fer) { var d = iso; for (var i = 0; i < 15 && !ehUtil_(d, 'todos', fer, true); i++) d = somarDias_(d, -1); return d; }
function utilAntes_(iso, fer) { return utilAteh_(somarDias_(iso, -1), fer); }
/** Dias em que cada aviso deve sair. */
function diasDosAvisos_(data, fer) {
  var vespera = utilAntes_(data, fer), semana = utilAteh_(somarDias_(data, -7), fer);
  return { semana: semana < vespera ? semana : vespera, vespera: vespera, dia: data };
}
/** Qual aviso está na hora (o mais urgente que ainda falta). */
function avisoDevido_(data, hoje, feitos, fer, nova) {
  var d = diasDosAvisos_(data, fer);
  if (hoje === data) return feitos.dia ? '' : 'dia';
  if (hoje > data) return '';
  if (hoje >= d.vespera) return feitos.vespera ? '' : 'vespera';
  if (hoje >= d.semana) return feitos.semana ? '' : 'semana';
  // 8.37.2 (pedido da usuária: "quando sair a audiência, uma semana antes, um dia antes e no dia"): o 1º aviso é assim que a audiência aparece
  if (nova && !feitos.nova) return 'nova';
  return '';
}
/** O ato apareceu depois que o aviso "audiência nova" foi ligado (Config AVISO_NOVA_DESDE)? Os que já existiam não geram aviso. */
function atoNovo_(a, fichas) {
  var desde = config_('AVISO_NOVA_DESDE'); if (!desde) return false;
  var visto = (a.ev && a.ev.criado_em) || (fichas.porChave[a.chave] || {}).visto_em || '';
  return !!visto && visto >= desde;
}
function fichasAtos_() {
  var r = {}, tab = tabela_('Audiencias');
  tab.linhas.forEach(function (f) { if (f.chave) r[f.chave] = f; });
  return { tab: tab, porChave: r };
}
/** Ficha de um ato (se a audiência mudou de dia, herda testemunhas/modo da ficha anterior do mesmo processo e tipo). */
function fichaDoAto_(fichas, a) {
  var f = fichas.porChave[a.chave];
  if (f) return f;
  var ant = fichas.tab.linhas.filter(function (x) { return a.numero && x.numero === a.numero && x.tipo === a.tipo; }).sort(function (x, y) { return x.data < y.data ? 1 : -1; })[0];
  return ant ? { chave: '', herdada: true, modo: ant.modo, link: ant.link, testemunhas: ant.testemunhas, obs: ant.obs } : null;
}
/** Estado dos três avisos de um ato: Eventos (antigo) + ficha + tarefas do robô concluídas. */
function estadoAvisosAto_(a, tarefasAviso, fichas) {
  var f = fichas.porChave[a.chave] || {}, e = a.ev || {}, r = {};
  var tS = tarefasAviso[a.chave] || {}, tV = tarefasAviso[a.chave + '|vespera'] || {}, tD = tarefasAviso[a.chave + '|dia'] || {}, tN = tarefasAviso[a.chave + '|nova'] || {};
  r.nova = { em: f.aviso_nova_em || (tN.feita ? tN.em : ''), por: f.aviso_nova_por || tN.por || '' };
  r.semana = { em: f.aviso_semana_em || e.avisado_em || (tS.feita ? tS.em : ''), por: f.aviso_semana_por || e.avisado_por || tS.por || '' };
  r.vespera = { em: f.aviso_vespera_em || (tV.feita ? tV.em : ''), por: f.aviso_vespera_por || tV.por || '' };
  r.dia = { em: f.aviso_dia_em || e.avisado_dia_em || (tD.feita ? tD.em : ''), por: f.aviso_dia_por || e.avisado_dia_por || tD.por || '' };
  return r;
}
function tarefasDeAviso_(tabT) {
  var r = {};
  tabT.linhas.forEach(function (t) {
    var re = /\[lembrete:([^\]]+)\]/g, m;
    while ((m = re.exec(t.descricao || ''))) r[m[1]] = { feita: !abertaT_(t) && t.situacao !== 'cancelada', aberta: abertaT_(t), por: t.concluida_por || '', em: t.concluida_em || '', id: t.id };
  });
  return r;
}
function testemunhasDe_(f) { try { var l = JSON.parse((f && f.testemunhas) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }

/** 8.83 (pedido da usuária): quem FAZ a audiência. Só quem é advogado(a) (Config AUD_ADVOGADOS, nomes separados por ";"); hoje só a Dra. Júlian.
 *  A assistente prepara (cliente avisado, testemunhas, acordo), mas não faz a audiência. */
function advogadosAudiencia_() { var l = String(config_('AUD_ADVOGADOS') || '').split(';').map(function (x) { return x.trim(); }).filter(String); return l.length ? l : ['Dra. Júlian']; }
function quemFazAudiencia_() { return config_('AUD_QUEM_FAZ') || advogadosAudiencia_()[0]; }

/** Lista para a tela Audiências e para o Início: atos de hoje até +dias, com cliente, avisos, ficha e o aviso devido agora. */
function audienciasLista_(dias, passados, comFin) {
  var hoje = hojeSP_(), ate = somarDias_(hoje, Math.min(120, Math.max(1, +dias || 60))), fer = mapaFeriados_();
  var clis = {}, procs = {}, exito = {};
  tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  tabela_('Processos').linhas.forEach(function (p) { if (p.numero) procs[p.numero] = p; });
  // 8.46: percentual do honorário de êxito do cliente (sugestão ao lançar o acordo; sem nenhum, a tela sugere 30%)
  if (passados && comFin) tabela_('Honorarios').linhas.forEach(function (x) { if (x.tipo === 'exito' && !/cancel|retirad|encerrad/.test(x.situacao || '') && dinheiro_(x.percentual) > 0) exito[x.cliente_id] = dinheiro_(x.percentual); });
  var tAv = tarefasDeAviso_(tabela_('Tarefas')), fichas = fichasAtos_();
  // 8.46: com `passados` a lista também traz as audiências dos últimos N dias que ainda não têm o resultado anotado ("o que aconteceu?")
  var desde = passados ? somarDias_(hoje, -passados) : hoje;
  return atosDaAgenda_(desde, ate, tabela_('Eventos')).filter(function (a) {
    if (a.data >= hoje) return true;
    var f = fichaDoAto_(fichas, a) || {}, r = jsonAto_(a.tipo === 'instrucao' ? f.preparo : f.acordo).resultado || (a.tipo === 'instrucao' ? jsonAto_(f.acordo).resultado : '');
    return a.tipo !== 'pericia' && !r;
  }).slice(0, 170).map(function (a) {
    var p = procs[a.numero] || {}, c = clis[p.cliente_id] || {}, e = a.ev || {}, f = fichaDoAto_(fichas, a) || {};
    var av = estadoAvisosAto_(a, tAv, fichas), feitos = { nova: !!av.nova.em, semana: !!av.semana.em, vespera: !!av.vespera.em, dia: !!av.dia.em }, novo = atoNovo_(a, fichas);
    return { chave: e.chave || a.chave, lembrete: a.chave, tipo: a.tipo, nome: a.nome, data: a.data, hora: a.hora || '', numero: a.numero, local: a.local || p.orgao || '',
      titulo: a.titulo || '', cliente: c.nome || (p.cliente_nome !== 'a identificar' ? p.cliente_nome : '') || '', cliente_id: c.id || '', telefone: c.telefone || '', processo_id: p.id || '',
      contra: p.parte_contraria || '', orgao: p.orgao || '', // 8.96: a pauta mostra "Cliente × outra parte" e a vara
      avisos: av, dias_aviso: diasDosAvisos_(a.data, fer), devido: avisoDevido_(a.data, hoje, feitos, fer, novo), nova: novo,
      modo: f.modo || '', link: f.link || '', forum: f.forum || '', sala: f.sala || '', testemunhas: testemunhasDe_(f), obs: f.obs || '', ciente_em: f.ciente_em || '', ciente_por: f.ciente_por || '',
      quem_faz: f.quem_faz || quemFazAudiencia_(), advogados: advogadosAudiencia_(),
      acordo: jsonAto_(f.acordo), preparo: jsonAto_(f.preparo), passou: a.data < hoje, pct_exito: exito[c.id] || '', obs_cliente: passados ? String(c.observacoes || '').split(/\n/).filter(String).slice(-3).join('\n').slice(0, 1500) : '',
      // compatibilidade com o Início antigo
      avisado_em: av.semana.em, avisado_por: av.semana.por, avisado_dia_em: av.dia.em, avisado_dia_por: av.dia.por };
  });
}

/** 8.49 (pedido da usuária: "em cada cliente, uma aba de audiência: o valor, a instrução, as testemunhas — deixe sempre os registros"):
 *  TODAS as audiências e perícias dos processos do cliente — as próximas (com os avisos, igual à tela Audiências) e o HISTÓRICO inteiro
 *  (fichas da aba Audiencias + atos da aba Eventos), com valor combinado, resultado e testemunhas. Nada é apagado. */
function audienciasDoCliente_(clienteId, comFin) {
  if (!clienteId) return [];
  var nums = {}; tabela_('Processos').linhas.forEach(function (p) { if (p.cliente_id === clienteId && p.numero) nums[p.numero] = p; });
  if (!Object.keys(nums).length) return [];
  var atual = [];
  try { atual = audienciasLista_(85, 30, comFin).filter(function (a) { return nums[a.numero]; }); } catch (e) { atual = []; }
  var vistos = {}; atual.forEach(function (a) { vistos[a.numero + '|' + a.data + '|' + (a.tipo === 'pericia' ? 'p' : 'a')] = 1; });
  var c = tabela_('Clientes').linhas.filter(function (x) { return x.id === clienteId; })[0] || {}, hoje = hojeSP_(), hist = [];
  var tipoN = function (t) { t = normalizar_(t || ''); return /pericia/.test(t) ? 'pericia' : /instru|\buna\b|unica/.test(t) ? 'instrucao' : 'conciliacao'; };
  var add = function (o) {
    var k = o.numero + '|' + o.data + '|' + (o.tipo === 'pericia' ? 'p' : 'a');
    if (!o.data || vistos[k]) return; vistos[k] = 1;
    var p = nums[o.numero] || {}, f = o.f || {};
    hist.push({ chave: o.chave, lembrete: o.chave, tipo: o.tipo, nome: o.nome || '', data: o.data, hora: o.hora || '', numero: o.numero, local: p.orgao || '', titulo: '',
      cliente: c.nome || '', cliente_id: c.id || '', telefone: c.telefone || '', processo_id: p.id || '', avisos: {}, dias_aviso: {}, devido: '', nova: false,
      modo: f.modo || '', link: f.link || '', forum: f.forum || '', sala: f.sala || '', testemunhas: testemunhasDe_(f), obs: f.obs || '', ciente_em: f.ciente_em || '', ciente_por: f.ciente_por || '',
      acordo: jsonAto_(f.acordo), preparo: jsonAto_(f.preparo), passou: o.data < hoje, historico: true, pct_exito: '', obs_cliente: '' });
  };
  tabela_('Audiencias').linhas.forEach(function (f) { if (nums[f.numero]) add({ chave: f.chave, tipo: tipoN(f.tipo), data: f.data, hora: f.hora, numero: f.numero, f: f }); });
  tabela_('Eventos').linhas.forEach(function (e) { if (nums[e.numero]) add({ chave: 'E:' + e.numero + ':' + e.data + ':' + tipoAtoDe_(e.tipo), tipo: tipoN(e.tipo), nome: e.tipo, data: e.data, hora: e.hora, numero: e.numero }); });
  return atual.concat(hist).sort(function (a, b) { return (b.data + (b.hora || '')) < (a.data + (a.hora || '')) ? -1 : 1; });
}
/** 8.42 (pedido da usuária: "nas anotações dos clientes, falando sobre as testemunhas"): cada audiência de INSTRUÇÃO (e a una) dos próximos
 *  90 dias vira uma anotação na ficha do cliente com as testemunhas cadastradas na ficha da audiência — ou o aviso de que ainda faltam
 *  (pedir nome, CPF e telefone). Mudou a lista de testemunhas → anotação nova. Nunca repete a mesma anotação. */
function atosSemData_() {
  var clis = {}, procs = {};
  tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; if (p.numero) procs[p.numero] = p; });
  // pela marca [agenda:nº:ref] da descrição (o título fica escondido no navegador para quem não é da administração)
  return tabela_('Tarefas').linhas.filter(function (t) { return /\[agenda:/.test(t.descricao || '') && abertaT_(t) && t.situacao !== 'cancelada'; })
    .map(function (t) { var p = procs[t.processo_id] || procs[t.numero] || {}, c = clis[p.cliente_id] || {};
      return { tarefa_id: t.id, tipo: /\[atosd:pericia\]|indica per[ií]cia/i.test(t.descricao || '') ? 'pericia' : 'audiencia', numero: t.numero || p.numero || '', processo_id: p.id || '', cliente: c.nome || (p.cliente_nome !== 'a identificar' ? p.cliente_nome : '') || '',
        cliente_id: c.id || '', telefone: c.telefone || '', desde: String(t.criado_em || '').slice(0, 10), responsavel: t.responsavel || '', orgao: p.orgao || '' }; })
    .sort(function (a, b) { return a.desde < b.desde ? 1 : -1; });
}

/* 8.45 (pedido da usuária: "página de audiência separada em conciliação e instrução; na conciliação o valor do acordo combinado com o
   cliente; na instrução as testemunhas, se tem ou não"): campos novos da ficha, guardados em JSON nas colunas `acordo` e `preparo`. */
function jsonAto_(v) { if (!v) return {}; try { var o = JSON.parse(v); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
var FLUXOS = {
  Trabalhista: {
    contratado: ['Conferir procuração, contrato e declaração de hipossuficiência assinados', 'Reunir CTPS, contracheques, TRCT, extrato do FGTS e registros de ponto',
      'Pedir ao cliente os nomes e telefones de possíveis testemunhas', 'Calcular os pedidos (planilha de cálculos)', 'Redigir a petição inicial',
      'Mandar a inicial ao cliente aprovar', 'Protocolar e lançar o número no painel'],
    ajuizado: ['Mandar ao cliente o código do Acompanhe', 'Conferir a notificação da reclamada', 'Conferir no PJe a data da audiência'],
    conciliacao: ['Combinar com o cliente o valor mínimo para acordo', 'Conferir se a audiência é online ou presencial (Audiências)', 'Preparar proposta e contraproposta',
      'Conferir que os 3 avisos ao cliente saíram (1 semana, véspera, no dia)'],
    andamento: ['Ler a contestação e os documentos da reclamada', 'Fazer a réplica no prazo', 'Avisar o cliente sobre a defesa da empresa', 'Avaliar se precisa de perícia'],
    pericia: ['Indicar assistente técnico e quesitos', 'Avisar o cliente da data, do local e do que levar', 'Manifestar sobre o laudo no prazo'],
    instrucao: ['Anotar as testemunhas (nome, CPF, telefone) em Audiências', 'Preparar o roteiro de perguntas', 'Preparar o cliente para o depoimento',
      'Conferir se o juízo pediu rol de testemunhas'],
    sentenca: ['Ler a sentença e explicar ao cliente', 'Avaliar embargos de declaração (5 dias) e recurso ordinário (8 dias)', 'Lançar no Financeiro o êxito, se houver valor'],
    acordo: ['Conferir o termo do acordo (valores, datas, multa)', 'Lançar as parcelas do acordo e os honorários de êxito no Financeiro', 'Acompanhar cada pagamento e avisar o cliente'],
    recurso: ['Recurso ou contrarrazões no prazo', 'Avisar o cliente', 'Acompanhar a pauta de julgamento'],
    execucao: ['Conferir ou impugnar os cálculos de liquidação', 'Pedir bloqueio (SISBAJUD) se não pagar', 'Lançar o alvará e os honorários quando sair', 'Repassar ao cliente com recibo'],
    extinto: ['Repassar os valores e dar quitação', 'Devolver os documentos originais', 'Arquivar a pasta do cliente']
  },
  'Previdenciário': {
    contratado: ['Conferir procuração, contrato previdenciário e declaração de hipossuficiência assinados', 'Reunir CNIS, carta do INSS (indeferimento), laudos, atestados e PPP',
      'Pegar o acesso ao Meu INSS do cliente', 'Conferir tempo de contribuição e carência', 'Redigir o requerimento ou a petição inicial', 'Protocolar e lançar o número no painel'],
    ajuizado: ['Mandar ao cliente o código do Acompanhe', 'Conferir a citação do INSS'],
    pericia: ['Avisar o cliente da data, do local e dos exames que deve levar', 'Apresentar quesitos', 'Manifestar sobre o laudo no prazo'],
    andamento: ['Ler a contestação do INSS', 'Réplica no prazo', 'Avisar o cliente'],
    sentenca: ['Ler a sentença e explicar ao cliente', 'Avaliar recurso no prazo', 'Acompanhar a implantação do benefício'],
    recurso: ['Recurso ou contrarrazões no prazo', 'Avisar o cliente'],
    execucao: ['Conferir o cálculo dos atrasados', 'Acompanhar RPV/precatório', 'Lançar os honorários (2 primeiras parcelas / percentual) no Financeiro', 'Repassar ao cliente com recibo'],
    extinto: ['Dar quitação ao cliente', 'Arquivar a pasta']
  },
  'Família': {
    contratado: ['Conferir procuração e contrato assinados', 'Reunir certidões (casamento, nascimento), documentos dos filhos e comprovantes de renda',
      'Relacionar os bens (se houver partilha)', 'Redigir a petição inicial', 'Protocolar e lançar o número no painel'],
    conciliacao: ['Combinar com o cliente o que aceita em acordo (pensão, guarda, visitas, bens)', 'Conferir se a audiência é online ou presencial', 'Conferir os 3 avisos ao cliente'],
    andamento: ['Ler a contestação', 'Réplica no prazo', 'Avisar o cliente'],
    sentenca: ['Explicar a sentença ao cliente', 'Avaliar recurso no prazo'],
    acordo: ['Conferir o termo do acordo', 'Explicar ao cliente o que foi combinado'],
    extinto: ['Entregar cópia da sentença/acordo ao cliente', 'Arquivar a pasta']
  },
  'Cível': {
    contratado: ['Conferir procuração e contrato assinados', 'Reunir contratos, comprovantes, conversas e prints', 'Redigir a petição inicial', 'Protocolar e lançar o número no painel'],
    conciliacao: ['Combinar com o cliente o valor mínimo para acordo', 'Conferir se a audiência é online ou presencial', 'Conferir os 3 avisos ao cliente'],
    andamento: ['Ler a contestação', 'Réplica no prazo', 'Especificar provas'],
    sentenca: ['Explicar a sentença ao cliente', 'Avaliar recurso no prazo'],
    execucao: ['Pedir o cumprimento de sentença', 'Lançar o valor e os honorários quando sair', 'Repassar ao cliente com recibo'],
    extinto: ['Dar quitação ao cliente', 'Arquivar a pasta']
  },
  Criminal: {
    contratado: ['Conferir procuração e contrato assinados', 'Pedir cópia do inquérito/processo', 'Conversar com o cliente sobre a versão dos fatos', 'Relacionar testemunhas de defesa'],
    andamento: ['Resposta à acusação no prazo (10 dias)', 'Avisar o cliente'],
    instrucao: ['Anotar as testemunhas de defesa em Audiências', 'Preparar o cliente para o interrogatório', 'Preparar o roteiro de perguntas'],
    sentenca: ['Explicar a sentença ao cliente', 'Avaliar apelação (5 dias)'],
    recurso: ['Razões ou contrarrazões no prazo', 'Avisar o cliente'],
    extinto: ['Arquivar a pasta']
  },
  geral: {
    contratado: ['Conferir procuração e contrato assinados', 'Reunir os documentos do caso', 'Redigir a petição inicial', 'Protocolar e lançar o número no painel'],
    ajuizado: ['Mandar ao cliente o código do Acompanhe'],
    conciliacao: ['Combinar com o cliente o que aceita em acordo', 'Conferir os 3 avisos ao cliente'],
    andamento: ['Ler a defesa da outra parte', 'Réplica no prazo', 'Avisar o cliente'],
    pericia: ['Quesitos e assistente técnico', 'Avisar o cliente', 'Manifestar sobre o laudo'],
    instrucao: ['Anotar as testemunhas em Audiências', 'Preparar o cliente'],
    sentenca: ['Explicar a sentença ao cliente', 'Avaliar recurso no prazo'],
    acordo: ['Conferir o termo do acordo', 'Lançar os valores no Financeiro'],
    recurso: ['Recurso ou contrarrazões no prazo', 'Avisar o cliente'],
    execucao: ['Cumprimento de sentença / cálculos', 'Lançar o valor e os honorários quando sair', 'Repassar ao cliente'],
    extinto: ['Dar quitação ao cliente', 'Arquivar a pasta']
  }
};
function fluxoDe_(area, fase) {
  var a = String(area || '');
  var chave = /trabalh/i.test(a) ? 'Trabalhista' : /previd/i.test(a) ? 'Previdenciário' : /fam[ií]l/i.test(a) ? 'Família' : /c[ií]vel|consum|banc/i.test(a) ? 'Cível' : /crim|penal/i.test(a) ? 'Criminal' : 'geral';
  return { area: chave, itens: (FLUXOS[chave] && FLUXOS[chave][fase]) || FLUXOS.geral[fase] || [] };
}
/** Tela do processo: checklist da etapa atual e a tarefa do fluxo (se já existe). */
function fluxoProcesso_(d) {
  var p = tabela_('Processos').linhas.filter(function (x) { return x.id === d.id; })[0];
  if (!p) throw falha_('Processo não encontrado.');
  var fase = faseDe_(p), f = fluxoDe_(p.area, fase), chave = p.id + '|' + fase;
  var t = tabela_('Tarefas').linhas.filter(function (x) { return String(x.descricao || '').indexOf('[fluxo:' + chave + ']') >= 0; })[0];
  return { fase: fase, fase_nome: FASES[fase] || fase, area: f.area, itens: f.itens, tarefa: t ? { id: t.id, titulo: t.titulo, checklist: lerChecklist_(t.checklist), feita: !abertaT_(t) } : null };
}
function indicadores_(d) {
  var hoje = hojeSP_(), mes = /^\d{4}-\d{2}$/.test(d.mes || '') ? d.mes : hoje.slice(0, 7);
  var ant = (function () { var a = +mes.slice(0, 4), m = +mes.slice(5, 7) - 1; if (!m) { a--; m = 12; } return a + '-' + ('0' + m).slice(-2); })();
  var nomes = nomesUsuarios_ ? nomesUsuarios_() : {};
  var quem = function (x) { x = String(x || '').trim(); return nomes[x] || x || '(sem nome)'; };
  var dia = function (iso) { return String(iso || '').slice(0, 10); };
  var prazos = tabela_('Prazos').linhas, tarefas = tabela_('Tarefas').linhas, intims = tabela_('Intimacoes').linhas;
  var calc = function (m) {
    var r = { pessoas: {} }, P = function (n) { n = quem(n); return r.pessoas[n] = r.pessoas[n] || { nome: n, prazos: 0, prazos_no_prazo: 0, folga: 0, tarefas: 0, tarefas_no_prazo: 0, intimacoes: 0 }; };
    var cump = prazos.filter(function (z) { return z.situacao === 'cumprido' && dia(z.cumprido_em || z.atualizado_em).slice(0, 7) === m; });
    r.prazos = cump.length; r.prazosNoPrazo = 0; var folgas = [];
    cump.forEach(function (z) { var dc = dia(z.cumprido_em || z.atualizado_em), ok = !z.fatal || dc <= z.fatal, p = P(z.cumprido_por || z.responsavel);
      p.prazos++; if (ok) { p.prazos_no_prazo++; r.prazosNoPrazo++; } if (z.fatal) { var f = diffDias_(z.fatal, dc); folgas.push(f); p.folga += f; } });
    r.folgaMedia = folgas.length ? Math.round(folgas.reduce(function (a, b) { return a + b; }, 0) / folgas.length * 10) / 10 : null;
    var tf = tarefas.filter(function (t) { return t.concluida_em && dia(t.concluida_em).slice(0, 7) === m && t.situacao !== 'cancelada'; });
    r.tarefas = tf.length; r.tarefasNoPrazo = 0;
    tf.forEach(function (t) { var ok = !t.vence_em || dia(t.concluida_em) <= t.vence_em, p = P(t.concluida_por || t.responsavel); p.tarefas++; if (ok) { p.tarefas_no_prazo++; r.tarefasNoPrazo++; } });
    var im = intims.filter(function (i) { return i.terminada_em && dia(i.terminada_em).slice(0, 7) === m && !/^rob/.test(i.terminada_por || ''); });
    r.intimacoesFeitas = im.length; var tempos = [];
    im.forEach(function (i) { P(i.terminada_por).intimacoes++; if (i.recebido_em) tempos.push(diffDias_(dia(i.terminada_em), dia(i.recebido_em))); });
    r.diasIntimacao = tempos.length ? Math.round(tempos.reduce(function (a, b) { return a + b; }, 0) / tempos.length * 10) / 10 : null;
    r.intimacoesRecebidas = intims.filter(function (i) { return dia(i.recebido_em).slice(0, 7) === m; }).length;
    r.clientesNovos = tabela_('Clientes').linhas.filter(function (c) { return dia(c.criado_em).slice(0, 7) === m && !/hist|GEA|carga|levant|importa|revis|organizar|rob|djen|gmail/i.test(c.origem || ''); }).length;
    r.contratos = tabela_('Assinaturas').linhas.filter(function (a) { return a.situacao === 'assinado' && dia(a.assinado_em).slice(0, 7) === m; }).length;
    r.recebido = tabela_('Parcelas').linhas.filter(function (q) { return dia(q.pago_em).slice(0, 7) === m; }).reduce(function (a, q) { return a + (dinheiro_(q.valor_pago) || dinheiro_(q.valor)); }, 0);
    r.pessoas = Object.keys(r.pessoas).map(function (k) { return r.pessoas[k]; }).filter(function (p) { return p.nome !== '(sem nome)' && !/^rob/i.test(p.nome); })
      .sort(function (a, b) { return (b.prazos + b.tarefas + b.intimacoes) - (a.prazos + a.tarefas + a.intimacoes); });
    return r;
  };
  var agora = calc(mes), antes = calc(ant);
  // situação de hoje (não depende do mês)
  var abertos = prazos.filter(function (z) { return SITUACOES_ABERTAS.indexOf(z.situacao) >= 0; });
  var porResp = {};
  tarefas.filter(abertaT_).forEach(function (t) { if (t.vence_em && t.vence_em < hoje) { var n = quem(t.responsavel); porResp[n] = (porResp[n] || 0) + 1; } });
  var procs = tabela_('Processos').linhas.filter(function (p) { return p.status !== 'arquivado' && faseDe_(p) !== 'extinto'; });
  var limiteParado = somarDias_(hoje, -60);
  var hons = {}; tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var abertasP = tabela_('Parcelas').linhas.filter(function (q) { var h = hons[q.honorario_id] || {}; return !q.pago_em && !/^(retirado|cancelado)/.test(h.situacao || ''); });
  var vencido = abertasP.filter(function (q) { return q.vencimento && q.vencimento < hoje; }).reduce(function (a, q) { return a + dinheiro_(q.valor) - dinheiro_(q.valor_pago); }, 0);
  var aVencer = abertasP.filter(function (q) { return q.vencimento && q.vencimento >= hoje && q.vencimento <= somarDias_(hoje, 30); }).reduce(function (a, q) { return a + dinheiro_(q.valor) - dinheiro_(q.valor_pago); }, 0);
  var hojeR = {
    prazosVencidos: abertos.filter(function (z) { return z.fatal && z.fatal < hoje; }).length,
    prazosSemResp: abertos.filter(function (z) { return !z.responsavel; }).length,
    prazosConferir: abertos.filter(function (z) { return /PROVIS/i.test(z.descricao || '') || z.situacao === 'a definir'; }).length,
    tarefasAtrasadas: Object.keys(porResp).map(function (k) { return { nome: k, n: porResp[k] }; }).sort(function (a, b) { return b.n - a.n; }),
    processosAtivos: procs.length,
    processosParados: procs.filter(function (p) { return p.numero && (p.ultimo_movimento_em || p.criado_em || '') < limiteParado; }).length,
    inadimplencia: vencido + aVencer > 0 ? Math.round(vencido / (vencido + aVencer) * 100) : 0, vencido: vencido
  };
  return { mes: mes, anterior: ant, agora: agora, antes: antes, hoje: hojeR };
}

/* ---------- Robôs do escritório (7.7.0) ----------
 * 1) Alvará / RPV / precatório nas intimações → tarefa "levantar o valor" + lista "A levantar" no Financeiro
 * 2) Processo parado há 60 dias → tarefa "verificar andamento / pedir impulso" (até 10 por dia)
 * 3) Cliente em atendimento há 7 dias sem contrato → tarefa "retomar contato" com WhatsApp pronto (secretaria)
 * 4) Documentos para assinar ainda na pasta 1 dia depois → tarefa "cobrar assinatura" (secretaria); some sozinha quando a pasta esvazia
 * 5) Processo encerrado → tarefa "pedir avaliação no Google" com WhatsApp pronto (secretaria)
 */
var LINK_AVALIACAO_PADRAO = 'https://www.google.com/maps/search/?api=1&query=Ara%C3%BAjo%20Advocacia%2C%20Rua%20Silvino%20Moreira%20Lima%20Sobrinho%2C%20888%2C%20Tubar%C3%A3o%20-%20SC';

/* ---------- 8.36 Distribuição automática: "Quem faz o quê" (pedido da usuária) ----------
   Config DISTRIBUICAO (JSON) = { prazo: { trabalhista: [usuarios], civel: [...], familia, previdenciario, criminal, outros },
   inicial: { mesmas áreas }, secretaria: [usuarios] }. Com 2+ pessoas na mesma área, vai para quem tem MENOS coisa aberta
   (prazos abertos + tarefas ativas). Sem ninguém marcado, valem as regras antigas (RESP_PJE/RESP_EPROC/RESP_INICIAL/RESP_SECRETARIA). */
function areaDist_(area, numero) {
  var a = normalizar_(area || '');
  if (/trabalh/.test(a) || (!a && /\.5\.\d{2}\.\d{4}$/.test(numero || ''))) return 'trabalhista';
  if (/previd|inss/.test(a)) return 'previdenciario';
  if (/famil|divorc|alimento|guarda|invent/.test(a)) return 'familia';
  if (/crim|penal/.test(a)) return 'criminal';
  if (/civ|consum|empresa|banc|imobil|tribut|saude/.test(a)) return 'civel';
  if (!a && /\.4\.\d{2}\.\d{4}$/.test(numero || '')) return 'previdenciario';
  return a ? 'outros' : 'outros';
}
function distribuicao_() { try { var d = JSON.parse(config_('DISTRIBUICAO') || 'null'); return d && typeof d === 'object' ? d : null; } catch (e) { return null; } }
var CARGAS_ = null, CARGAS_EM_ = 0; // vale só alguns segundos (no Supabase a memória fica entre um pedido e outro)
function cargas_() {
  if (CARGAS_ && Date.now() - CARGAS_EM_ < 5000) return CARGAS_;
  CARGAS_EM_ = Date.now();
  var c = {};
  try { tabela_('Prazos').linhas.forEach(function (z) { if (z.responsavel && SITUACOES_ABERTAS.indexOf(z.situacao) >= 0) c[z.responsavel] = (c[z.responsavel] || 0) + 1; }); } catch (e) { /* segue */ }
  try { tabela_('Tarefas').linhas.forEach(function (t) { if (t.responsavel && t.situacao === 'ativa' && !/feito|concluid|protocolad/.test(t.etapa || '')) c[t.responsavel] = (c[t.responsavel] || 0) + 1; }); } catch (e) { /* segue */ }
  CARGAS_ = c; return c;
}
/** Quem recebe: tipo = 'prazo' | 'inicial' | 'secretaria'. '' = ninguém marcado (usa a regra antiga). */
function quemDa_(tipo, area, numero) {
  var d = distribuicao_(); if (!d) return '';
  var lista = tipo === 'secretaria' ? (d.secretaria || []) : (((d[tipo] || {})[areaDist_(area, numero)]) || ((d[tipo] || {}).outros) || []);
  var ativos = {}; usuarios_().forEach(function (x) { if (x.ativo === 'sim') ativos[x.usuario] = true; });
  lista = lista.filter(function (x) { return ativos[x]; });
  if (!lista.length) return '';
  if (lista.length === 1) return lista[0];
  var c = cargas_();
  var r = lista.slice().sort(function (a, b) { return (c[a] || 0) - (c[b] || 0); })[0];
  c[r] = (c[r] || 0) + 1; // o próximo da mesma rodada já conta este
  return r;
}
var GENERICOS_DIST = ['Advogado'];
function respSecretaria_() {
  var q = quemDa_('secretaria'); if (q) return q;
  var r = config_('RESP_SECRETARIA');
  if (r) return r;
  var s = usuarios_().filter(function (x) { return x.ativo === 'sim' && x.perfil === 'secretario'; })[0];
  return s ? s.usuario : (config_('RESP_PADRAO') || '');
}

var abertaT_ = function (t) { return !t.concluida_em && t.situacao !== 'cancelada' && !/protocolado|concluido/.test(t.etapa || ''); };
function checklistEtapa_(t) { var d = String(t.descricao || ''); return d.indexOf('[fluxo:') >= 0 && d.indexOf('[inicial:') < 0; }
/** 8.66 Faxina das tarefas (pedido da usuária, 30/11/2026: "a lista de tarefas morreu de excesso"): toda rodada, a tarefa do robô que perdeu a
 *  razão de existir é CANCELADA com o motivo no histórico (nada é apagado; dá para reabrir):
 *  checklist de etapa que o processo já passou (ou processo encerrado); aviso/lembrete de audiência cujo dia já passou; "conferir o horário" de ato
 *  que já passou; "processo parado" de processo que andou (ou encerrado) e o excesso acima de PARADOS_ABERTOS; postagem do Google com mais de 8 dias. */
function diasAvisoCobranca885_() {
  var m = {}, pc = {}, porNome = {};
  tabela_('Parcelas').linhas.forEach(function (q) { pc[q.id] = q.cliente_id; });
  var cl = mapaClientes_(); Object.keys(cl).forEach(function (id) { var n = normalizar_(cl[id].nome || '').trim(); if (n) porNome[n] = id; });
  tabela_('Log').linhas.forEach(function (l) {
    var cid = '';
    if (/^cobran[çc]a: mensagem$/i.test(l.acao || '')) cid = pc[String(l.detalhe || '').trim()] || '';
    else if (/^whatsapp ao cliente$/i.test(l.acao || '')) { var k = /^(.*) · cobrança/.exec(l.detalhe || ''); if (k) cid = porNome[normalizar_(k[1]).trim()] || ''; }
    var dia = diaSP_(l.quando || ''); if (!cid || !dia) return;
    (m[cid] = m[cid] || {})[dia] = 1;
  });
  tabela_('Avisos').linhas.forEach(function (a) { var k = /^cobav:([^:]+):(\d{4}-\d{2}-\d{2})$/.exec(a.chave || ''); if (k && a.em && (a.tipo || 'cobrança') === 'cobrança') (m[k[1]] = m[k[1]] || {})[k[2]] = 1; }); // 8.94
  return m;
}
function reguaCobranca894_(cids) {
  var m = {}, dia = function (v) { return diaSP_(v) || String(v || '').slice(0, 10); };
  tabela_('Avisos').linhas.forEach(function (a) {
    if (!a.em) return;
    var k = /^cobav:([^:]+):(\d{4}-\d{2}-\d{2})$/.exec(a.chave || '');
    if (k) { if (cids[k[1]]) (m[k[1]] = m[k[1]] || { avisos: [] }).avisos.push([k[2], a.por || '', a.tipo || 'cobrança']); return; }
    var r = /^cobresp:(.+)$/.exec(a.chave || '');
    if (r) { if (cids[r[1]]) (m[r[1]] = m[r[1]] || { avisos: [] }).respondeu = { em: dia(a.em), ate: a.ref || '', obs: a.tipo || '', por: a.por || '' }; return; }
    var v = /^acaocob:([^:]+):respondeu$/.exec(a.chave || '');
    if (v && cids[v[1]]) { var g = m[v[1]] = m[v[1]] || { avisos: [] }; if (!g.respondeu) g.respondeu = { em: dia(a.em), ate: '', obs: '', por: a.por || '' }; }
  });
  Object.keys(m).forEach(function (k) { m[k].avisos.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; }); m[k].avisos = m[k].avisos.slice(-15); });
  return m;
}
/** Uma vez (Config FIX_COBAV_894): os avisos de cobrança que só estavam no Log (400 dias) entram na régua, com quem mandou. */
var COBRE_PORTAL_ = { TJSC: ['TJSC'], JFSC: ['TRF4'] };
var PORTAIS_LIDOS_ = null, PORTAIS_LIDOS_T_ = 0; // 8.71: guarda só 2 min (no navegador e na função do Supabase o motor fica carregado)
/** Tribunais cujo portal (eproc/PJe pelo login) foi lido COM SUCESSO nas últimas 30 h → { 'TJSC': 'eproc TJSC', 'TRT6': 'PJe TRT6', … }. */
function portaisLidos_() {
  if (PORTAIS_LIDOS_ && Date.now() - PORTAIS_LIDOS_T_ < 120000) return PORTAIS_LIDOS_;
  PORTAIS_LIDOS_T_ = Date.now(); ACERVO_PORTAL_ = null;
  var out = {}, lim = Date.now() - 30 * 3600e3;
  [[config_('EPROC_PAINEL'), 'eproc'], [config_('PJE_PAINEL'), 'PJe'], [config_('PJE_EXT'), 'PJe']].forEach(function (k) {
    var st; try { st = JSON.parse(k[0] || '{}'); } catch (e) { st = {}; }
    if (!st.em || Date.parse(st.em) < lim) return;
    (st.contas || []).forEach(function (c) { if (!c.ok || !c.sigla) return; (COBRE_PORTAL_[c.sigla] || [c.sigla]).forEach(function (t) { out[t] = k[1] + ' ' + c.sigla; }); });
  });
  return (PORTAIS_LIDOS_ = out);
}
/** 8.77 (tela de Intimações): cada portal ligado, quando foi lido pela última vez e se deu certo → a faixa "Portais lidos hoje às 7h30". */
function portaisInfo_() {
  var out = [];
  [[config_('EPROC_PAINEL'), 'eproc', ''], [config_('PJE_PAINEL'), 'PJe', ''], [config_('PJE_EXT'), 'PJe', ' (computador do escritório)']].forEach(function (k) {
    var st; try { st = JSON.parse(k[0] || '{}'); } catch (e) { st = {}; }
    if (!st.em) return;
    (st.contas || []).forEach(function (c) { if (!c.sigla) return;
      out.push({ sigla: c.sigla, nome: k[1] + ' ' + (c.sigla === 'JFSC' ? 'Federal' : c.sigla) + k[2], cobre: COBRE_PORTAL_[c.sigla] || [c.sigla], em: st.em, ok: !!c.ok }); });
  });
  return out;
}
/** 8.71: o portal "manda" neste processo? Tribunal lido nas últimas 30 h e, quando a leitura traz o ACERVO (PJe: só os processos do login
 *  lido — a Dra.), o processo tem de estar nele. Processo de outra advogada no mesmo tribunal continua pelo e-mail/DJEN. */
var ACERVO_PORTAL_ = null;
function portalCobre_(trib, numero) {
  var nome = portaisLidos_()[trib]; if (!nome) return '';
  if (!ACERVO_PORTAL_) { ACERVO_PORTAL_ = {};
    [config_('PJE_PAINEL'), config_('PJE_EXT')].forEach(function (v) { var st; try { st = JSON.parse(v || '{}'); } catch (e) { st = {}; }
      if (!st.em || Date.parse(st.em) < Date.now() - 30 * 3600e3) return;
      (st.contas || []).forEach(function (c) { if (!c.ok || !c.sigla || !Array.isArray(c.acervo)) return; var m = ACERVO_PORTAL_[c.sigla] = ACERVO_PORTAL_[c.sigla] || {};
        c.acervo.forEach(function (n) { m[mascaraCnj_(String(n).replace(/\D/g, ''))] = 1; }); }); }); }
  var ac = ACERVO_PORTAL_[trib]; if (!ac) return nome;
  return ac[mascaraCnj_(String(numero || '').replace(/\D/g, ''))] ? nome : '';
}
/** 8.65.15 (uma vez, Config FIX_PORTAL_8615; aprovado pela Dra. Júlian em 30/11/2026): conferência dos prazos abertos × eproc/PJe de 30/11. */
function aLevantar_(d, u) {
  var tabT = tabela_('Tarefas'), hons = tabela_('Honorarios').linhas, nomes = nomesUsuarios_(), cli = {};
  tabela_('Clientes').linhas.forEach(function (c) { cli[c.id] = c; });
  var lista = [];
  tabT.linhas.forEach(function (t) {
    var m = /\[valor:([^|\]]*)\|([^|\]]*)\|([^\]]*)\]/.exec(t.descricao || '');
    if (!m || !abertaT_(t)) return;
    var mv = /Valor citado no texto: R\$ ([\d.]+,\d{2})/.exec(t.descricao || '');
    var valor = mv ? dinheiro_(mv[1]) : 0;
    var h = hons.filter(function (x) { return x.cliente_id === t.cliente_id && x.tipo === 'exito' && x.situacao !== 'encerrado' && (!m[1] || !x.processo_id || x.processo_id === m[1]); })
      .sort(function (a, b) { return (b.processo_id === m[1]) - (a.processo_id === m[1]); })[0];
    var pct = h ? dinheiro_(h.percentual) : 0;
    lista.push({ tarefa_id: t.id, tipo: m[2], cliente: (cli[t.cliente_id] || {}).nome || '', cliente_id: t.cliente_id || '', telefone: (cli[t.cliente_id] || {}).telefone || '',
      numero: t.numero || '', processo_id: t.processo_id || '', responsavel: nomes[t.responsavel] || t.responsavel || '', criado_em: t.criado_em, vence_em: t.vence_em,
      valor: valor || null, honorario_id: h ? h.id : '', percentual: pct || null, valor_previsto: valor && pct ? Math.round(valor * pct) / 100 : null });
  });
  lista.sort(function (a, b) { return a.criado_em < b.criado_em ? 1 : -1; });
  return lista;
}
/** Lançou o alvará no honorário: fecha a tarefa "levantar o valor" daquele cliente/processo. */
function assinaturasAntigas_() {
  if (config_('ASSIN_ANTIGAS')) return;
  var tabA = tabela_('Assinaturas'), tem = {}, agora = new Date().toISOString(), cli = {};
  tabA.linhas.forEach(function (a) { tem[a.cliente_id] = 1; });
  tabela_('Clientes').linhas.forEach(function (c) { cli[c.id] = c; });
  tabela_('Processos').linhas.forEach(function (p) {
    if (p.fase !== 'contratado' || p.numero || p.status === 'arquivado' || p.origem !== 'documentos' || !p.cliente_id || tem[p.cliente_id] || !cli[p.cliente_id]) return;
    tem[p.cliente_id] = 1;
    inserirLinha_(tabA, { id: novoId_('AS'), cliente_id: p.cliente_id, cliente_nome: cli[p.cliente_id].nome, documentos: 'Procuração e contrato (gerados antes do controle de assinatura)',
      tipo_acao: '', parte_contraria: p.parte_contraria || '', gerado_em: p.criado_em || agora, gerado_por: '', situacao: 'aguardando', assinado_em: '', assinado_por: '',
      processo_id: p.id, lembretes: '0', lembrete_em: agora, pasta_url: cli[p.cliente_id].pasta_url || '' });
  });
  setConfig_('ASSIN_ANTIGAS', agora, 'Petições iniciais antigas entraram em "aguardando assinatura"');
}
function listarAssinaturas_(d) {
  try { assinaturasAntigas_(); } catch (e) { /* segue */ }
  var hoje = hojeSP_(), tels = {}, avs = avisosMapa_(); // 8.68: telefone e "já avisado" para o Início da secretaria lembrar o cliente
  tabela_('Clientes').linhas.forEach(function (c) { tels[c.id] = c.telefone || ''; });
  return tabela_('Assinaturas').linhas.filter(function (a) { return d.todas ? true : a.situacao === 'aguardando'; })
    .filter(function (a) { return !d.cliente_id || a.cliente_id === d.cliente_id; })
    .sort(function (a, b) { return a.gerado_em < b.gerado_em ? -1 : 1; })
    .map(function (a) { return { id: a.id, cliente_id: a.cliente_id, cliente: a.cliente_nome, documentos: a.documentos, tipo_acao: (TIPOS_ACAO[a.tipo_acao] || {}).nome || '', gerado_em: a.gerado_em,
      gerado_por: a.gerado_por, situacao: a.situacao, dias: diffDias_(hoje, diaSP_(a.gerado_em)), assinado_em: a.assinado_em, processo_id: a.processo_id,
      honorario: a.honorarios && !a.honorarios_lancados ? (function () { try { return JSON.parse(a.honorarios).resumo || 'honorário combinado'; } catch (e) { return 'honorário combinado'; } })() : '',
      tem_honorarios: !!a.honorarios, honorarios_lancados: a.honorarios_lancados || '', telefone: tels[a.cliente_id] || '', chave: 'assin:' + a.id,
      avisado_em: (avs['assin:' + a.id] || {}).em || '', avisado_por: (avs['assin:' + a.id] || {}).por || '' }; });
}
/** "✓ Assinado" (abre a petição inicial), "Não vai assinar" (arquiva) ou "Voltar a aguardar". */
function relatorioCumpridos_(d) {
  var dias = Math.min(parseInt(d.dias, 10) || 30, 365);
  var desde = somarDias_(hojeSP_(), -dias);
  var procs = {}, nomes = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  tabela_('Clientes').linhas.forEach(function (c) { nomes[c.id] = c.nome; });
  var lista = tabela_('Prazos').linhas
    .filter(function (z) { return z.situacao === 'cumprido' && (z.cumprido_em || z.atualizado_em || '').slice(0, 10) >= desde; })
    .map(function (z) {
      var p = procs[z.processo_id] || {};
      return { id: z.id, numero: z.numero, descricao: z.descricao, fatal: z.fatal, cliente: nomes[p.cliente_id] || p.cliente_nome || '',
        quem: z.cumprido_por || z.atualizado_por || '', quando: z.cumprido_em || z.atualizado_em || '',
        noPrazo: !z.fatal || diaSP_(z.cumprido_em || z.atualizado_em) <= z.fatal };
    })
    .sort(function (a, b) { return a.quando < b.quando ? 1 : -1; });
  var porPessoa = {};
  lista.forEach(function (x) { var r = porPessoa[x.quem] = porPessoa[x.quem] || { quem: x.quem, total: 0, noPrazo: 0 }; r.total++; if (x.noPrazo) r.noPrazo++; });
  return { dias: dias, lista: lista, porPessoa: Object.keys(porPessoa).map(function (k) { return porPessoa[k]; }) };
}

/* ---------- Documentos na pasta do cliente ---------- */

var ESCRITORIO_PADRAO = {
  nome: 'ARAÚJO SOCIEDADE INDIVIDUAL DE ADVOCACIA',
  endereco: 'Rua Silvino Moreira Lima Sobrinho, nº 888, Sala 04, Humaitá, Tubarão/SC, CEP 88704-225',
  email: '', // 8.72: fora do código (o repositório é público e o painel é para vender): Config ESCRITORIO_EMAIL ou a conta dona do painel
  telefone: '(48) 3626-2556',
  cidade: 'Tubarão/SC',
  foro: 'Tubarão/SC',
  cnpj: '46.000.441/0001-94',
  oab: '7551',
  pix: 'PIX CNPJ 46.000.441/0001-94 — Banco Inter (077), agência 0001, conta 21184914-6',
  rodape: ['Rua Silvino Moreira Lima, nº 888, Humaitá, Tubarão/SC.', 'Fone: (48) 36262556', 'CNPJ nº 46.000.441/0001-94', 'OAB/SC nº 7551']
};
function emailEscritorio_() {
  var c = config_('ESCRITORIO_EMAIL'); if (c) return c;
  if (semGoogle_()) return '';
  try { return Session.getEffectiveUser().getEmail() || ''; } catch (e) { return ''; }
}
function escritorio_() {
  return {
    nome: config_('ESCRITORIO_NOME') || ESCRITORIO_PADRAO.nome,
    endereco: config_('ESCRITORIO_ENDERECO') || ESCRITORIO_PADRAO.endereco,
    email: emailEscritorio_(),
    telefone: config_('ESCRITORIO_TELEFONE') || ESCRITORIO_PADRAO.telefone,
    cidade: config_('ESCRITORIO_CIDADE') || ESCRITORIO_PADRAO.cidade,
    foro: config_('ESCRITORIO_FORO') || ESCRITORIO_PADRAO.foro,
    cnpj: config_('ESCRITORIO_CNPJ') || ESCRITORIO_PADRAO.cnpj,
    oab: config_('ESCRITORIO_OAB') || ESCRITORIO_PADRAO.oab,
    pix: config_('ESCRITORIO_PIX') || ESCRITORIO_PADRAO.pix,
    rodape: ESCRITORIO_PADRAO.rodape
  };
}

/** Tipos de ação: preenchem a finalidade da procuração e os poderes específicos. {{contra}} vira " em face de Fulano". */
var TIPOS_ACAO = {
  trabalhista: { nome: 'Ação trabalhista (reclamatória)', area: 'Trabalhista', ambito: 'perante a Justiça do Trabalho (Varas do Trabalho, Tribunais Regionais do Trabalho e Tribunal Superior do Trabalho), as Comissões de Conciliação Prévia, o Ministério do Trabalho e Emprego e o Ministério Público do Trabalho',
    objeto: 'propor e acompanhar reclamatória trabalhista{{contra}}, em todas as fases, inclusive execução e recursos',
    poderes: 'Poderes especiais para firmar acordos perante a Justiça do Trabalho e as Comissões de Conciliação Prévia e para receber e dar quitação de valores, levantar depósitos recursais e alvarás, e requerer a habilitação de créditos.' },
  defesa_trabalhista: { nome: 'Defesa trabalhista (empresa reclamada)', area: 'Trabalhista', ambito: 'perante a Justiça do Trabalho (Varas do Trabalho, Tribunais Regionais do Trabalho e Tribunal Superior do Trabalho), o Ministério do Trabalho e Emprego e o Ministério Público do Trabalho',
    objeto: 'apresentar defesa e acompanhar reclamatória trabalhista{{contra}}, em todas as fases, inclusive execução e recursos',
    poderes: 'Poderes especiais para firmar acordos, indicar preposto, oferecer bens à penhora e efetuar depósitos recursais.' },
  previdenciaria: { nome: 'Previdenciária / INSS (benefícios)', area: 'Previdenciário', ambito: 'perante o Instituto Nacional do Seguro Social (INSS), o Conselho de Recursos da Previdência Social, a Justiça Federal e os Juizados Especiais Federais e, na competência delegada, a Justiça Estadual',
    objeto: 'requerer, acompanhar e recorrer de benefícios previdenciários e assistenciais perante o Instituto Nacional do Seguro Social – INSS e propor as ações judiciais cabíveis{{contra}}',
    poderes: 'Poderes especiais para representar {{c:o|a}} OUTORGANTE perante o INSS em qualquer de suas agências e no Meu INSS, requerer benefícios, agendar e acompanhar perícias, cumprir exigências, ter vista e obter cópias de processos administrativos, requerer certidões e extratos (CNIS), recorrer ao Conselho de Recursos da Previdência Social e receber valores atrasados.' },
  civel: { nome: 'Ação cível (indenização, obrigação, cobrança)', area: 'Cível', ambito: 'perante a Justiça Estadual, os Juizados Especiais Cíveis e os Tribunais',
    objeto: 'propor e acompanhar ação cível{{contra}}, em todas as fases e instâncias',
    poderes: 'Poderes especiais para firmar acordos, receber e dar quitação, levantar alvarás e depósitos judiciais, indicar bens à penhora e requerer o cumprimento de sentença.' },
  defesa_civel: { nome: 'Defesa cível (cliente é o réu)', area: 'Cível', ambito: 'perante a Justiça Estadual, os Juizados Especiais Cíveis e os Tribunais',
    objeto: 'apresentar defesa, reconvenção e recursos e acompanhar a ação cível movida{{contra_por}} contra {{c:o|a}} OUTORGANTE, em todas as fases e instâncias',
    poderes: 'Poderes especiais para firmar acordos, oferecer bens à penhora, efetuar depósitos judiciais, receber citação e dar quitação.' },
  consumidor: { nome: 'Direito do consumidor', area: 'Consumidor', ambito: 'perante a Justiça Estadual, os Juizados Especiais Cíveis, o PROCON, o Banco Central (Registrato), a plataforma consumidor.gov.br e as instituições financeiras e fornecedores',
    objeto: 'propor e acompanhar ação de natureza consumerista{{contra}}, inclusive perante o PROCON e os Juizados Especiais',
    poderes: 'Poderes especiais para registrar reclamações no PROCON e no consumidor.gov.br, solicitar extratos, contratos e gravações a bancos e fornecedores, firmar acordos, receber e dar quitação e levantar alvarás.' },
  alimentos: { nome: 'Pensão alimentícia (alimentos, revisão, execução)', area: 'Família', ambito: 'perante as Varas de Família, os Centros Judiciários de Solução de Conflitos (CEJUSC), o Ministério Público e os empregadores e fontes pagadoras',
    objeto: 'propor e acompanhar ação de alimentos, revisional, de exoneração ou de execução de alimentos{{contra}}',
    poderes: 'Poderes especiais para requerer a prisão civil do devedor de alimentos, o desconto em folha de pagamento, a penhora de bens e valores e o protesto do título judicial.' },
  divorcio: { nome: 'Divórcio / união estável', area: 'Família', ambito: 'perante as Varas de Família, os CEJUSCs, os tabelionatos de notas e os registros civis e de imóveis',
    objeto: 'propor e acompanhar ação de divórcio ou de reconhecimento e dissolução de união estável{{contra}}, consensual ou litigiosa, com partilha de bens, guarda, convivência e alimentos',
    poderes: 'Poderes especiais para concordar com a partilha de bens, transigir sobre guarda, convivência e alimentos e assinar escritura pública de divórcio ou de dissolução de união estável perante tabelionato de notas.' },
  guarda: { nome: 'Guarda, convivência e visitas', area: 'Família', ambito: 'perante as Varas de Família e da Infância e Juventude, os CEJUSCs, o Conselho Tutelar e o Ministério Público',
    objeto: 'propor e acompanhar ação de guarda, regulamentação de convivência ou modificação de guarda{{contra}}',
    poderes: 'Poderes especiais para transigir sobre guarda, convivência e alimentos.' },
  inventario: { nome: 'Inventário e partilha', area: 'Família', ambito: 'perante as Varas de Família e Sucessões, os tabelionatos de notas, os registros de imóveis, a Receita Federal e as Fazendas Estadual e Municipal',
    objeto: 'requerer a abertura e acompanhar inventário, arrolamento e partilha, judicial ou extrajudicial, dos bens deixados pelo autor da herança{{contra_de}}',
    poderes: 'Poderes especiais para prestar compromisso de inventariante, apresentar primeiras e últimas declarações, concordar com avaliações, cálculos e partilha, requerer alvarás, receber e dar quitação e assinar escritura pública de inventário e partilha.' },
  criminal: { nome: 'Defesa criminal', area: 'Criminal', criminal: true,
    objeto: 'promover a defesa d{{c:o|a}} OUTORGANTE em inquérito policial, termo circunstanciado, ação penal e execução penal{{contra}}, em qualquer juízo ou tribunal',
    poderes: 'Poderes para requerer liberdade provisória, relaxamento de prisão e revogação de medidas cautelares, impetrar habeas corpus, apresentar resposta à acusação, alegações finais e recursos, propor e aceitar transação penal, suspensão condicional do processo e acordo de não persecução penal, e acompanhar audiências de custódia.' },
  queixa: { nome: 'Queixa-crime (ofendido)', area: 'Criminal', criminal: true,
    objeto: 'oferecer e acompanhar queixa-crime{{contra}} pelos fatos de ________ (descreva o fato e o crime, art. 44 do Código de Processo Penal)',
    poderes: 'Poderes especiais para oferecer queixa-crime, nos termos do art. 44 do Código de Processo Penal, representar criminalmente, habilitar-se como assistente de acusação e aceitar ou recusar retratação e perdão.' },
  execucao: { nome: 'Execução / cobrança de dívida', area: 'Cível', ambito: 'perante a Justiça Estadual, os Juizados Especiais Cíveis, os cartórios de protesto e os registros de imóveis e de veículos',
    objeto: 'propor e acompanhar ação de execução, monitória ou de cobrança{{contra}}',
    poderes: 'Poderes especiais para indicar bens à penhora, requerer adjudicação, arrematar, receber e dar quitação.' },
  imovel: { nome: 'Imóveis (usucapião, despejo, posse)', area: 'Cível', ambito: 'perante a Justiça Estadual, os registros de imóveis, os tabelionatos de notas e as prefeituras',
    objeto: 'propor e acompanhar ação de usucapião, despejo, possessória ou outra relativa a imóvel{{contra}}',
    poderes: 'Poderes especiais para representar {{c:o|a}} OUTORGANTE perante cartórios de registro de imóveis e tabelionatos, inclusive em usucapião extrajudicial.' },
  administrativo: { nome: 'Órgãos públicos / procedimento administrativo', area: 'Cível', ambito: 'perante órgãos e repartições públicas federais, estaduais e municipais, autarquias, concessionárias e instituições financeiras',
    objeto: 'representar {{c:o|a}} OUTORGANTE perante órgãos e repartições públicas federais, estaduais e municipais, autarquias, concessionárias e instituições financeiras{{contra}}',
    poderes: 'Poderes para protocolar requerimentos, recursos e defesas administrativas, ter vista de processos e obter cópias e certidões.' },
  outro: { nome: 'Outro (descreva em "Detalhes")', area: '', ambito: '', objeto: '', poderes: '' }
};

/**
 * Poderes gerais da procuração conforme a área: na esfera criminal, com base no CPP (sem os poderes de transigir/confessar
 * do art. 105 do CPC); nas demais, o foro em geral do art. 105 do CPC com o âmbito de atuação da área.
 */
function poderesGeraisProcuracao_(tipo, menor) {
  var quem = menor ? 'a parte OUTORGANTE' : '{{c:o|a}} OUTORGANTE', la = menor ? 'la' : 'l{{c:o|a}}';
  if (tipo && tipo.criminal) {
    return 'pelo presente instrumento, ' + quem + ' confere {{adv:ao|à}} OUTORGAD{{adv:O|A}} amplos poderes para o foro em geral, com a cláusula ad judicia et extra, para representá-' + la +
      ' perante delegacias de polícia, o Ministério Público, os juízos e tribunais criminais, os juizados especiais criminais e as varas de execução penal, podendo acompanhar inquéritos e termos circunstanciados, ter vista e extrair cópias de autos, requerer diligências e perícias, apresentar defesas, memoriais, recursos e revisão criminal, impetrar habeas corpus e mandado de segurança e substabelecer, com ou sem reserva de poderes (arts. 266 e seguintes do Código de Processo Penal e art. 5º da Lei nº 8.906/1994).';
  }
  var onde = tipo && tipo.ambito ? tipo.ambito + ', bem como em qualquer outro juízo, instância ou tribunal' : 'em qualquer juízo, instância ou tribunal e perante órgãos públicos, autarquias e instituições financeiras';
  return 'pelo presente instrumento, ' + quem + ' confere {{adv:ao|à}} OUTORGAD{{adv:O|A}} amplos poderes para o foro em geral, com a cláusula ad judicia et extra, para representá-' + la + ' ' + onde +
    ', podendo propor as ações competentes, defendê-' + la + ' nas contrárias e interpor recursos, com poderes especiais para confessar, reconhecer a procedência do pedido, transigir, desistir, renunciar ao direito sobre o qual se funda a ação, receber e dar quitação, firmar compromisso, levantar alvarás e valores, requerer a gratuidade da justiça, firmar declaração de hipossuficiência e substabelecer, com ou sem reserva de poderes (art. 105 do Código de Processo Civil).';
}

/*
 * Linhas dos modelos:  ['t', título centralizado em negrito]  ['h', subtítulo em negrito]  ['p', parágrafo justificado]
 * ['c', parágrafo centralizado]  ['l', linha à esquerda sem recuo (cabeçalho de petição)]  ['a', assinatura do cliente]
 * ['adv'] assinatura do(a) advogado(a): nome em negrito e OAB embaixo.
 * Trechos entre **asteriscos** saem em negrito (o painel tira os asteriscos ao criar o modelo).
 * Padrão visual do escritório (modelo de juntada): EB Garamond 12, justificado, espaço depois do parágrafo,
 * logo no topo com linha e rodapé com endereço, telefone, CNPJ e OAB da sociedade.
 */
var MODELOS = {
  procuracao: { assinaCliente: true, nome: 'Procuração ad judicia et extra', grupo: 'Procuração e declarações', config: 'MODELO8_PROCURACAO_ID', antigo: ['MODELO6_PROCURACAO_ID', 'MODELO5_PROCURACAO_ID', 'MODELO4_PROCURACAO_ID', 'MODELO3_PROCURACAO_ID', 'MODELO2_PROCURACAO_ID', 'MODELO_PROCURACAO_ID'], umaFolha: true },
  procuracao_menor: { assinaCliente: true, nome: 'Procuração de filhos menores (representados pelo pai ou pela mãe)', grupo: 'Procuração e declarações', menores: true, umaFolha: true, config: 'MODELO8_PROCURACAO_MENOR_ID', antigo: ['MODELO6_PROCURACAO_MENOR_ID', 'MODELO5_PROCURACAO_MENOR_ID'] },
  hipossuficiencia: { assinaCliente: true, nome: 'Declaração de hipossuficiência (justiça gratuita)', grupo: 'Procuração e declarações', config: 'MODELO6_HIPOSSUFICIENCIA_ID', antigo: ['MODELO5_HIPOSSUFICIENCIA_ID', 'MODELO4_HIPOSSUFICIENCIA_ID', 'MODELO3_HIPOSSUFICIENCIA_ID', 'MODELO2_HIPOSSUFICIENCIA_ID'], umaFolha: true },
  residencia: { assinaCliente: true, nome: 'Declaração de residência', grupo: 'Procuração e declarações', config: 'MODELO6_RESIDENCIA_ID', antigo: ['MODELO5_RESIDENCIA_ID', 'MODELO4_RESIDENCIA_ID', 'MODELO3_RESIDENCIA_ID', 'MODELO2_RESIDENCIA_ID'], umaFolha: true },
  lgpd: { assinaCliente: true, nome: 'Termo de consentimento – dados pessoais (LGPD)', grupo: 'Procuração e declarações', config: 'MODELO6_LGPD_ID', antigo: ['MODELO5_LGPD_ID', 'MODELO4_LGPD_ID', 'MODELO3_LGPD_ID', 'MODELO2_LGPD_ID'] },
  juntada: { nome: 'Petição de juntada de documentos', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO6_JUNTADA_ID', antigo: ['MODELO5_JUNTADA_ID', 'MODELO4_JUNTADA_ID', 'MODELO3_JUNTADA_ID'] },
  habilitacao: { nome: 'Petição de juntada de procuração (habilitação)', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO6_HABILITACAO_ID', antigo: ['MODELO5_HABILITACAO_ID', 'MODELO4_HABILITACAO_ID', 'MODELO3_HABILITACAO_ID'] },
  ciencia: { nome: 'Petição genérica — ciência e prosseguimento', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_CIENCIA_ID' },
  dilacao: { nome: 'Petição genérica — pedido de mais prazo (dilação)', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_DILACAO_ID' },
  impulso: { nome: 'Petição genérica — pedido de andamento (processo parado)', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_IMPULSO_ID' },
  laudo: { nome: 'Petição genérica — manifestação sobre o laudo pericial', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_LAUDO_ID' },
  calculos: { nome: 'Petição genérica — concordância com os cálculos', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_CALCULOS_ID' },
  alvara: { nome: 'Petição genérica — expedição de alvará / levantamento de valores', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_ALVARA_ID' },
  endereco: { nome: 'Petição genérica — informa novo endereço / telefone da parte', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_ENDERECO_ID' },
  testemunhas: { nome: 'Petição genérica — rol de testemunhas', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_TESTEMUNHAS_ID' },
  video: { nome: 'Petição genérica — participação na audiência por videoconferência', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_VIDEO_ID' },
  manifestacao: { nome: 'Petição genérica — manifestação (texto livre)', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO9_MANIFESTACAO_ID' },
  substabelecimento: { nome: 'Substabelecimento com reserva de poderes', grupo: 'Petições (precisam do nº do processo)', processo: true, config: 'MODELO6_SUBSTABELECIMENTO_ID', antigo: ['MODELO5_SUBSTABELECIMENTO_ID', 'MODELO4_SUBSTABELECIMENTO_ID', 'MODELO3_SUBSTABELECIMENTO_ID'] },
  contrato: { assinaCliente: true, nome: 'Contrato de honorários advocatícios', grupo: 'Contratos, recibos e cobrança', financeiro: true, honorarios: true, umaFolha: 'mini', config: 'MODELO10_CONTRATO_ID', antigo: ['MODELO9_CONTRATO_ID', 'MODELO8_CONTRATO_ID', 'MODELO7_CONTRATO_ID', 'MODELO6_CONTRATO_ID', 'MODELO5_CONTRATO_ID', 'MODELO4_CONTRATO_ID', 'MODELO3_CONTRATO_ID', 'MODELO2_CONTRATO_ID', 'MODELO_CONTRATO_ID'] },
  prestacao: { assinaCliente: true, nome: 'Contrato de prestação de serviços advocatícios (extrajudicial)', grupo: 'Contratos, recibos e cobrança', financeiro: true, honorarios: true, config: 'MODELO9_PRESTACAO_ID', antigo: ['MODELO8_PRESTACAO_ID', 'MODELO6_PRESTACAO_ID', 'MODELO5_PRESTACAO_ID', 'MODELO4_PRESTACAO_ID', 'MODELO3_PRESTACAO_ID', 'MODELO2_PRESTACAO_ID'] },
  assessoria: { assinaCliente: true, nome: 'Contrato de assessoria jurídica (mensal)', grupo: 'Contratos, recibos e cobrança', financeiro: true, mensal: true, config: 'MODELO9_ASSESSORIA_ID', antigo: ['MODELO8_ASSESSORIA_ID', 'MODELO6_ASSESSORIA_ID', 'MODELO5_ASSESSORIA_ID', 'MODELO4_ASSESSORIA_ID', 'MODELO3_ASSESSORIA_ID', 'MODELO2_ASSESSORIA_ID'] },
  recibo: { nome: 'Recibo de honorários', grupo: 'Contratos, recibos e cobrança', financeiro: true, recibo: true, config: 'MODELO6_RECIBO_ID', antigo: ['MODELO5_RECIBO_ID', 'MODELO4_RECIBO_ID', 'MODELO3_RECIBO_ID', 'MODELO2_RECIBO_ID'] },
  // 8.64 (pedido da usuária): petição inicial de EXECUÇÃO do contrato de honorários (exequente = a sociedade; executado = o cliente)
  execucao: { nome: 'Execução de título extrajudicial — honorários em atraso (petição inicial)', grupo: 'Contratos, recibos e cobrança', financeiro: true, cobranca: true, execucao: true, config: 'MODELO12_EXECUCAO_ID' },
  cobranca: { nome: 'Notificação de cobrança de honorários em atraso', grupo: 'Contratos, recibos e cobrança', financeiro: true, cobranca: true, config: 'MODELO6_COBRANCA_ID', antigo: ['MODELO5_COBRANCA_ID', 'MODELO4_COBRANCA_ID', 'MODELO3_COBRANCA_ID'] },
  promissoria: { assinaCliente: true, nome: 'Notas promissórias das parcelas', grupo: 'Contratos, recibos e cobrança', financeiro: true, honorarios: true, gerado: true },
  procuracao_inventario: { assinaCliente: true, nome: 'Procuração para inventário e partilha (judicial ou em cartório)', grupo: 'Procuração e declarações', umaFolha: true, config: 'MODELO7_PROC_INVENTARIO_ID' },
  isencao_irpf: { assinaCliente: true, nome: 'Requerimento de isenção do imposto de renda (doença grave)', grupo: 'Procuração e declarações', config: 'MODELO7_ISENCAO_IRPF_ID' },
  comparecimento: { nome: 'Declaração de comparecimento ao escritório', grupo: 'Procuração e declarações', umaFolha: true, config: 'MODELO7_COMPARECIMENTO_ID' },
  notificacao: { nome: 'Notificação extrajudicial (em nome do cliente)', grupo: 'Petições e notificações', config: 'MODELO7_NOTIFICACAO_ID' },
  contrato_previdenciario: { assinaCliente: true, nome: 'Contrato de honorários previdenciário (INSS — 30% / benefícios)', grupo: 'Contratos, recibos e cobrança', financeiro: true, umaFolha: 'mini', config: 'MODELO11_CONTRATO_PREV_ID', antigo: ['MODELO10_CONTRATO_PREV_ID', 'MODELO9_CONTRATO_PREV_ID', 'MODELO8_CONTRATO_PREV_ID', 'MODELO7_CONTRATO_PREV_ID'] }
};

var CABECALHO_PETICAO = [
  ['t', '{{juizo}}'],
  ['l', 'Processo nº {{numero_processo}}'],
  ['l', '{{rotulo_ativo}}: {{parte_ativa}}'],
  ['l', '{{rotulo_passivo}}: {{parte_passiva}}']
];

var TEXTO_MODELOS = {
  procuracao: [
    ['t', 'PROCURAÇÃO AD JUDICIA ET EXTRA'],
    ['p', '**OUTORGANTE:** **{{nome}}**, {{qualificacao_curta}}.'],
    ['p', '**OUTORGAD{{adv:O|A}}:** **{{advogado_nome}}**, {{advogado_qualificacao}}.'],
    ['p', '**FINALIDADE:** {{objeto}}.'],
    ['p', '**PODERES:** {{poderes_gerais}}'],
    ['p', '**PODERES ESPECÍFICOS DESTA ÁREA:** {{poderes_especificos}}'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}']
  ],
  procuracao_menor: [
    ['t', 'PROCURAÇÃO AD JUDICIA ET EXTRA'],
    ['p', '**{{rotulo_outorgantes}}:** {{menores_qualificacao}}, {{menores_representacao}} **{{nome}}**, {{qualificacao_curta}}.'],
    ['p', '**OUTORGAD{{adv:O|A}}:** **{{advogado_nome}}**, {{advogado_qualificacao}}.'],
    ['p', '**FINALIDADE:** {{objeto}}.'],
    ['p', '**PODERES:** {{poderes_gerais_menor}}'],
    ['p', '**PODERES ESPECÍFICOS DESTA ÁREA:** {{poderes_especificos}}'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}'],
    ['c', '{{menores_assinatura}}']
  ],
  hipossuficiencia: [
    ['t', 'DECLARAÇÃO DE HIPOSSUFICIÊNCIA ECONÔMICA'],
    ['p', '**{{nome}}**, {{qualificacao_curta}}, **DECLARA**, sob as penas da lei e para os fins dos arts. 98 e 99, § 3º, do Código de Processo Civil e do art. 5º, LXXIV, da Constituição Federal, que não possui condições de arcar com as custas e despesas processuais e com os honorários advocatícios sem prejuízo do próprio sustento e do de sua família, razão pela qual requer a concessão dos benefícios da gratuidade da justiça.'],
    ['p', 'Declara, ainda, estar ciente de que a falsidade desta declaração sujeita {{c:o|a}} declarante às sanções civis, administrativas e criminais cabíveis, inclusive ao pagamento de multa de até o décuplo das despesas processuais (art. 100, parágrafo único, do Código de Processo Civil).'],
    ['p', 'Por ser expressão da verdade, firma a presente declaração.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}']
  ],
  residencia: [
    ['t', 'DECLARAÇÃO DE RESIDÊNCIA'],
    ['p', '**{{nome}}**, {{qualificacao_resto_sem_endereco}}, **DECLARA**, para os devidos fins de direito e sob as penas da lei (art. 299 do Código Penal), que reside e é domiciliad{{c:o|a}} {{endereco_com_prep}}.'],
    ['p', 'Por ser expressão da verdade, firma a presente declaração.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}']
  ],
  lgpd: [
    ['t', 'TERMO DE CONSENTIMENTO PARA TRATAMENTO DE DADOS PESSOAIS'],
    ['p', '**{{nome}}**, {{qualificacao_resto}}, na qualidade de TITULAR dos dados, autoriza **{{escritorio}}**, {{escritorio_qualificacao}}, a tratar os seus dados pessoais, inclusive dados pessoais sensíveis (como dados de saúde, quando necessários à causa), nos termos da Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais).'],
    ['h', '1. Finalidade'],
    ['p', 'Os dados serão utilizados exclusivamente para a prestação dos serviços advocatícios contratados, incluindo a elaboração de documentos, o ajuizamento e o acompanhamento de processos judiciais e administrativos, o contato com {{c:o|a}} TITULAR e o cumprimento de obrigações legais e regulatórias.'],
    ['h', '2. Compartilhamento'],
    ['p', 'Os dados poderão ser compartilhados com o Poder Judiciário, órgãos públicos, peritos, cartórios e demais entidades quando necessário à defesa dos interesses d{{c:o|a}} TITULAR, sendo vedado o seu uso para quaisquer outras finalidades.'],
    ['h', '3. Guarda e segurança'],
    ['p', 'Os dados serão armazenados com medidas de segurança adequadas pelo tempo necessário à prestação dos serviços e ao cumprimento dos prazos legais, inclusive de guarda de documentos profissionais.'],
    ['h', '4. Direitos do titular dos dados'],
    ['p', '{{c:O|A}} TITULAR poderá, a qualquer tempo, solicitar o acesso, a correção, a portabilidade ou a eliminação dos dados e revogar este consentimento pelo e-mail {{escritorio_email}}, ressalvadas as hipóteses legais de conservação.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}']
  ],
  juntada: CABECALHO_PETICAO.concat([
    ['t', 'JUNTADA DE DOCUMENTOS'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência requerer a **JUNTADA DOS DOCUMENTOS** anexos, para que passem a integrar os autos e sejam apreciados por este Juízo.'],
    ['p', 'Diante do exposto, requer:'],
    ['p', 'a) o recebimento da presente manifestação e a juntada aos autos dos documentos que a acompanham;'],
    ['p', 'b) a apreciação dos documentos apresentados, com a intimação da parte contrária, quando cabível, em observância ao contraditório;'],
    ['p', 'c) o regular prosseguimento do feito.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  habilitacao: CABECALHO_PETICAO.concat([
    ['t', 'JUNTADA DE PROCURAÇÃO'],
    ['p', '**{{nome}}**, {{qualificacao_resto}}, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência requerer a **JUNTADA DO INSTRUMENTO DE MANDATO** anexo e a habilitação de **{{advogado_nome}}**, {{advogado_oab}}, nos autos do processo em epígrafe.'],
    ['p', 'Requer, ainda, que todas as intimações e publicações relativas ao presente feito sejam realizadas exclusivamente em nome de **{{advogado_nome}}**, {{advogado_oab}}, sob pena de nulidade (art. 272, § 5º, do Código de Processo Civil).'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  ciencia: CABECALHO_PETICAO.concat([
    ['t', 'MANIFESTAÇÃO'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência manifestar **CIÊNCIA** {{detalhes_ou_ato}} e requerer o regular prosseguimento do feito.'],
    ['p', 'Nada mais havendo a requerer neste momento, aguarda as próximas determinações deste Juízo.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  dilacao: CABECALHO_PETICAO.concat([
    ['t', 'PEDIDO DE DILAÇÃO DE PRAZO'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência requerer a **DILAÇÃO DO PRAZO** concedido, pelos motivos a seguir expostos.'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'O pedido é feito de boa-fé, dentro do prazo em curso, e não traz prejuízo à parte contrária nem ao andamento do processo (art. 139, VI, do Código de Processo Civil).'],
    ['p', 'Diante do exposto, requer a prorrogação do prazo por mais [COMPLETAR: número] dias, contados do fim do prazo atual.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  impulso: CABECALHO_PETICAO.concat([
    ['t', 'PEDIDO DE ANDAMENTO'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência expor e requerer o que segue.'],
    ['p', 'O processo encontra-se sem movimentação relevante desde [COMPLETAR: data da última movimentação], sem que haja providência pendente a cargo da parte.'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'Em atenção ao princípio da duração razoável do processo (art. 5º, LXXVIII, da Constituição Federal, e art. 4º do Código de Processo Civil), requer o regular impulso do feito, com a adoção das providências cabíveis para o seu prosseguimento.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  laudo: CABECALHO_PETICAO.concat([
    ['t', 'MANIFESTAÇÃO SOBRE O LAUDO PERICIAL'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência manifestar-se sobre o **LAUDO PERICIAL** juntado aos autos, nos termos a seguir.'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'Diante do exposto, requer:'],
    ['p', 'a) o recebimento da presente manifestação;'],
    ['p', 'b) [COMPLETAR: a homologação do laudo / a intimação do(a) perito(a) para responder aos quesitos complementares / a realização de nova perícia];'],
    ['p', 'c) o regular prosseguimento do feito.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  calculos: CABECALHO_PETICAO.concat([
    ['t', 'MANIFESTAÇÃO SOBRE OS CÁLCULOS'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência manifestar **CONCORDÂNCIA** com os cálculos apresentados {{detalhes_ou_calculos}}.'],
    ['p', 'Diante do exposto, requer a homologação dos cálculos e o prosseguimento da execução, com a expedição do alvará ou da requisição de pagamento em favor da parte autora, depois de cumpridas as formalidades legais.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  alvara: CABECALHO_PETICAO.concat([
    ['t', 'PEDIDO DE EXPEDIÇÃO DE ALVARÁ'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência requerer a **EXPEDIÇÃO DE ALVARÁ** para o levantamento dos valores depositados nos autos.'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'Requer que o alvará seja expedido em favor de **{{nome}}** e/ou de {{adv:seu|sua}} {{adv:procurador|procuradora}}, **{{advogado_nome}}**, {{advogado_oab}}, que tem poderes para receber e dar quitação, com transferência para a conta: [COMPLETAR: banco, agência, conta e titular].'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  endereco: CABECALHO_PETICAO.concat([
    ['t', 'INFORMAÇÃO DE NOVO ENDEREÇO'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência informar que a parte passou a ter o seguinte endereço e contato, para fins de intimação: {{endereco_atual}}{{telefone_atual}}.'],
    ['p', 'Requer a atualização dos dados nos autos e no sistema, para que as próximas comunicações sejam feitas no endereço informado.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  testemunhas: CABECALHO_PETICAO.concat([
    ['t', 'ROL DE TESTEMUNHAS'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência apresentar o **ROL DE TESTEMUNHAS**, que comparecerão à audiência [COMPLETAR: independentemente de intimação / mediante intimação]:'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'Requer a juntada do presente rol e, sendo o caso, a intimação das testemunhas nos endereços indicados.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  video: CABECALHO_PETICAO.concat([
    ['t', 'REQUERIMENTO DE PARTICIPAÇÃO POR VIDEOCONFERÊNCIA'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência requerer que a parte e {{adv:seu|sua}} {{adv:procurador|procuradora}} participem da audiência designada **POR VIDEOCONFERÊNCIA**.'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'Requer, para tanto, o envio do link de acesso aos endereços eletrônicos cadastrados nos autos ou a indicação da sala virtual.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  manifestacao: CABECALHO_PETICAO.concat([
    ['t', 'MANIFESTAÇÃO'],
    ['p', '**{{nome}}**, já qualificad{{c:o|a}} nos autos do processo em epígrafe, por {{adv:seu|sua}} {{adv:procurador|procuradora}} que esta subscreve, vem, respeitosamente, à presença de Vossa Excelência manifestar-se nos seguintes termos.'],
    ['p', '{{detalhes_peticao}}'],
    ['p', 'Diante do exposto, requer o recebimento da presente manifestação e o regular prosseguimento do feito.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]),
  substabelecimento: [
    ['t', 'SUBSTABELECIMENTO COM RESERVA DE PODERES'],
    ['p', '**{{substabelecente_nome}}**, {{substabelecente_qualificacao}}, **SUBSTABELECE, COM RESERVA DE IGUAIS PODERES**, em favor de **{{advogado_nome}}**, {{advogado_qualificacao}}, os poderes que lhe foram conferidos por **{{nome}}**, {{qualificacao_resto_sem_endereco}}, para atuar nos autos do processo nº {{numero_processo}}.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['c', '**{{substabelecente_nome}}**'],
    ['c', '{{substabelecente_oab}}']
  ],
  contrato: [ // 8.10: mesmas 11 cláusulas, texto enxuto para caber em UMA folha (pedido da usuária)
    ['t', 'CONTRATO DE HONORÁRIOS ADVOCATÍCIOS'],
    ['p', '**CONTRATANTE:** **{{nome}}**, {{qualificacao_resto}}.'],
    ['p', '**CONTRATADA:** **{{escritorio}}**, {{escritorio_qualificacao}}, representada por **{{advogado_nome}}**, {{advogado_oab_qualif}}.'],
    ['p', '**CLÁUSULA 1ª – OBJETO.** A CONTRATADA prestará {{c:ao|à}} CONTRATANTE os serviços advocatícios de: {{objeto}}. Não estão incluídos outros processos, incidentes autônomos, ações rescisórias, sustentação oral, nem recursos ou contrarrazões à TNU, aos Tribunais Superiores e ao STF, que dependerão de ajuste próprio.'],
    ['p', '**CLÁUSULA 2ª – HONORÁRIOS.** {{clausula_honorarios}} § 1º O pagamento será feito por PIX ou depósito ({{escritorio_pix}}), valendo o comprovante como recibo. § 2º Os honorários de sucumbência pertencem integralmente à CONTRATADA (arts. 22 e 23 da Lei nº 8.906/1994). § 3º Havendo alvará, RPV, precatório, acordo ou depósito judicial, a CONTRATADA poderá reter os seus honorários, repassando o saldo {{c:ao|à}} CONTRATANTE com prestação de contas.'],
    ['p', '{{clausula_promissoria_contrato}}'],
    ['p', '**CLÁUSULA 3ª – DESPESAS.** Custas, perícias, emolumentos, cópias, certidões, diligências fora da comarca e deslocamentos acima de 100 km da sede da CONTRATADA não estão incluídos nos honorários e correm por conta d{{c:o|a}} CONTRATANTE.'],
    ['p', '**CLÁUSULA 4ª – OBRIGAÇÕES D{{c:O|A}} CONTRATANTE.** Entregar os documentos e as informações pedidos, de forma verdadeira e completa; avisar mudança de telefone, endereço ou e-mail; e comparecer às audiências, perícias e atos para os quais for intimad{{c:o|a}} ou convocad{{c:o|a}}. A CONTRATADA não responde por prejuízo causado pela falta ou inexatidão dessas informações.'],
    ['p', '**CLÁUSULA 5ª – ACORDOS.** É vedado {{c:ao|à}} CONTRATANTE fazer acordo ou receber valores do litígio sem a anuência da CONTRATADA; se o fizer, os honorários serão devidos integralmente.'],
    ['p', '**CLÁUSULA 6ª – OBRIGAÇÃO DE MEIO.** A CONTRATADA empregará todo o zelo e a técnica profissional na defesa d{{c:o|a}} CONTRATANTE, sem garantir o resultado.'],
    ['p', '**CLÁUSULA 7ª – ATRASO.** A parcela em atraso terá multa de 2%, juros de 1% ao mês e correção pelo INPC. O atraso superior a 30 dias antecipa o vencimento das demais parcelas e autoriza a CONTRATADA a suspender os serviços não urgentes e, persistindo, a renunciar ao mandato com aviso de 10 dias (art. 5º, § 3º, da Lei nº 8.906/1994 e art. 112 do CPC), sem prejuízo dos honorários vencidos e dos proporcionais ao trabalho realizado.'],
    ['p', '**CLÁUSULA 8ª – DESISTÊNCIA E AUSÊNCIA.** {{c:O|A}} CONTRATANTE pagará multa de 2 (dois) salários mínimos se desistir da ação ou da contratação ou se faltar sem justificativa a audiência ou perícia para a qual tenha sido intimad{{c:o|a}} ou avisad{{c:o|a}}, vencível em 10 dias, sem prejuízo dos honorários vencidos, dos proporcionais e do êxito obtido com o trabalho da CONTRATADA.'],
    ['p', '**CLÁUSULA 9ª – DESCUMPRIMENTO.** A parte que descumprir este contrato pagará multa de 5% sobre o seu valor total, além das perdas e danos.'],
    ['p', '**CLÁUSULA 10ª – SIGILO E DADOS.** A CONTRATADA manterá sigilo e usará os dados d{{c:o|a}} CONTRATANTE apenas para executar este contrato e cumprir a lei (Estatuto da Advocacia e Lei nº 13.709/2018 – LGPD).'],
    ['p', '**CLÁUSULA 11ª – TÍTULO EXECUTIVO E FORO.** Este contrato é título executivo extrajudicial (art. 24 da Lei nº 8.906/1994 e art. 784, XII, do CPC). Fica eleito o foro da Comarca de {{foro}}.'],
    ['p', 'E, por estar de acordo, {{c:o|a}} CONTRATANTE assina o presente instrumento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}|CONTRATANTE']
  ],
  prestacao: [
    ['t', 'CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS'],
    ['p', 'Contrato de prestação de serviços advocatícios de natureza extrajudicial que fazem entre si as partes abaixo qualificadas, nas condições a seguir especificadas:'],
    ['p', '**CONTRATANTE:** **{{nome}}**, {{qualificacao_resto}}.'],
    ['p', '**CONTRATADA:** **{{escritorio}}**, {{escritorio_qualificacao}}, neste ato representada por **{{advogado_nome}}**, {{advogado_oab_qualif}}.'],
    ['h', 'CLÁUSULA 1ª – DO OBJETO'],
    ['p', 'A CONTRATADA obriga-se a prestar {{c:ao|à}} CONTRATANTE os seguintes serviços advocatícios de natureza extrajudicial e consultiva: {{objeto}}.'],
    ['p', 'Parágrafo único. Caso seja necessária a propositura de ação judicial ou a defesa em processo judicial, as partes firmarão contrato próprio.'],
    ['h', 'CLÁUSULA 2ª – DO PRAZO'],
    ['p', 'Os serviços serão prestados a partir da assinatura deste instrumento e se encerrarão com a conclusão do objeto descrito na cláusula 1ª.'],
    ['h', 'CLÁUSULA 3ª – DOS HONORÁRIOS E DO PAGAMENTO'],
    ['p', '{{clausula_honorarios}}'],
    ['p', 'Parágrafo primeiro. Os pagamentos serão feitos por PIX ou depósito em favor da CONTRATADA ({{escritorio_pix}}), valendo o comprovante como recibo.'],
    ['p', '{{clausula_promissoria}}'],
    ['h', 'CLÁUSULA 4ª – DAS DESPESAS'],
    ['p', 'Taxas, emolumentos, certidões, deslocamentos e demais despesas necessárias à execução dos serviços correrão por conta d{{c:o|a}} CONTRATANTE, mediante prévia comunicação.'],
    ['h', 'CLÁUSULA 5ª – DAS OBRIGAÇÕES D{{c:O|A}} CONTRATANTE'],
    ['p', '{{c:O|A}} CONTRATANTE obriga-se a providenciar todos os documentos e informações solicitados pela CONTRATADA, de forma verdadeira e completa, e a informar qualquer mudança de telefone, endereço ou e-mail, não se responsabilizando a CONTRATADA por prejuízos decorrentes da omissão ou da inexatidão dessas informações.'],
    ['h', 'CLÁUSULA 6ª – DA NATUREZA DA OBRIGAÇÃO'],
    ['p', 'A obrigação assumida pela CONTRATADA é de meio, e não de resultado, não se obrigando a garantir o resultado eventualmente esperado pel{{c:o|a}} CONTRATANTE.'],
    ['h', 'CLÁUSULA 7ª – DO ATRASO, DA SUSPENSÃO DOS SERVIÇOS E DA DESISTÊNCIA'],
    ['p', 'O atraso no pagamento sujeitará {{c:o|a}} CONTRATANTE à multa de 2% (dois por cento), a juros de 1% (um por cento) ao mês e à correção monetária, servindo este instrumento como título executivo extrajudicial (art. 24 da Lei nº 8.906/1994).'],
    ['p', 'Parágrafo primeiro. O atraso superior a 30 (trinta) dias no pagamento de qualquer parcela autoriza a CONTRATADA, independentemente de outras medidas, a suspender a prestação dos serviços não urgentes até a regularização e, persistindo a inadimplência, a renunciar ao mandato, mediante notificação {{c:ao|à}} CONTRATANTE com 10 (dez) dias de antecedência, período em que continuará a representá-l{{c:o|a}} para evitar prejuízo (art. 5º, § 3º, da Lei nº 8.906/1994 e art. 112 do Código de Processo Civil), cabendo {{c:ao|à}} CONTRATANTE constituir novo advogado. A suspensão ou a renúncia não afasta o dever de pagar os honorários vencidos e os proporcionais ao trabalho já realizado.'],
    ['p', 'Parágrafo segundo. Em caso de desistência, {{c:o|a}} CONTRATANTE pagará à CONTRATADA multa equivalente a 2 (dois) salários mínimos vigentes, além dos honorários proporcionais ao trabalho já realizado, podendo a multa ser cobrada judicialmente com base neste contrato.'],
    ['h', 'CLÁUSULA 8ª – DO SIGILO E DOS DADOS PESSOAIS'],
    ['p', 'A CONTRATADA manterá sigilo sobre as informações recebidas e tratará os dados pessoais d{{c:o|a}} CONTRATANTE apenas para a execução deste contrato, nos termos do Estatuto da Advocacia e da Lei nº 13.709/2018 (LGPD).'],
    ['h', 'CLÁUSULA 9ª – DO FORO'],
    ['p', 'Fica eleito o foro da Comarca de {{foro}} para dirimir quaisquer dúvidas oriundas deste contrato.'],
    ['p', 'E, por estar de acordo, {{c:o|a}} CONTRATANTE assina o presente instrumento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}|CONTRATANTE']
  ],
  assessoria: [
    ['t', 'CONTRATO DE ASSESSORIA JURÍDICA'],
    ['p', '**CONTRATANTE:** **{{nome}}**, {{qualificacao_resto}}.'],
    ['p', '**CONTRATADA:** **{{escritorio}}**, {{escritorio_qualificacao}}, neste ato representada por **{{advogado_nome}}**, {{advogado_oab_qualif}}.'],
    ['p', 'As partes acima identificadas têm entre si justo e contratado o presente contrato de assessoria jurídica, que se regerá pelas cláusulas seguintes e pela Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB).'],
    ['h', 'CLÁUSULA 1ª – DO OBJETO'],
    ['p', 'A CONTRATADA prestará {{c:ao|à}} CONTRATANTE assessoria jurídica contínua, compreendendo: consultas e orientações verbais e por escrito; análise e elaboração de contratos, notificações e documentos; acompanhamento de questões administrativas; e participação em reuniões, quando solicitada.'],
    ['p', 'Parágrafo único. Ações judiciais, defesas em processos já existentes e procedimentos complexos não estão incluídos na mensalidade e serão objeto de contrato próprio, com condições diferenciadas {{c:ao|à}} CONTRATANTE.'],
    ['h', 'CLÁUSULA 2ª – DOS HONORÁRIOS'],
    ['p', '{{clausula_honorarios}}'],
    ['p', 'Parágrafo primeiro. Os pagamentos serão feitos por PIX ou depósito em favor da CONTRATADA ({{escritorio_pix}}), valendo o comprovante como recibo.'],
    ['p', 'Parágrafo segundo. O valor da mensalidade será reajustado anualmente pelo INPC ou, na sua falta, por outro índice oficial que o substitua.'],
    ['h', 'CLÁUSULA 3ª – DAS OBRIGAÇÕES D{{c:O|A}} CONTRATANTE'],
    ['p', '{{c:O|A}} CONTRATANTE obriga-se a providenciar todos os documentos e informações solicitados pela CONTRATADA, de forma verdadeira e completa, e a informar qualquer mudança de telefone, endereço ou e-mail.'],
    ['h', 'CLÁUSULA 4ª – DO PRAZO E DA RESCISÃO'],
    ['p', 'O presente contrato vigorará por 12 (doze) meses a contar da sua assinatura, renovando-se automaticamente por iguais períodos, e poderá ser rescindido por qualquer das partes mediante aviso prévio, por escrito, de 30 (trinta) dias, sem multa.'],
    ['h', 'CLÁUSULA 5ª – DO ATRASO'],
    ['p', 'O atraso no pagamento sujeitará {{c:o|a}} CONTRATANTE à multa de 2% (dois por cento), a juros de 1% (um por cento) ao mês e à correção monetária, valendo este contrato como título executivo extrajudicial (art. 24 da Lei nº 8.906/1994).'],
    ['p', 'Parágrafo único. O atraso superior a 30 (trinta) dias no pagamento de qualquer parcela autoriza a CONTRATADA, independentemente de outras medidas, a suspender a prestação dos serviços não urgentes até a regularização e, persistindo a inadimplência, a renunciar ao mandato, mediante notificação {{c:ao|à}} CONTRATANTE com 10 (dez) dias de antecedência, período em que continuará a representá-l{{c:o|a}} para evitar prejuízo (art. 5º, § 3º, da Lei nº 8.906/1994 e art. 112 do Código de Processo Civil), cabendo {{c:ao|à}} CONTRATANTE constituir novo advogado. A suspensão ou a renúncia não afasta o dever de pagar os honorários vencidos e os proporcionais ao trabalho já realizado.'],
    ['h', 'CLÁUSULA 6ª – DO SIGILO'],
    ['p', 'A CONTRATADA manterá sigilo sobre todas as informações recebidas em razão deste contrato, nos termos do Estatuto da Advocacia e da Lei Geral de Proteção de Dados Pessoais.'],
    ['h', 'CLÁUSULA 7ª – DO FORO'],
    ['p', 'Fica eleito o foro da Comarca de {{foro}} para dirimir quaisquer dúvidas oriundas deste contrato.'],
    ['p', 'E, por estar de acordo, {{c:o|a}} CONTRATANTE assina o presente instrumento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}|CONTRATANTE']
  ],
  recibo: [
    ['t', 'RECIBO DE HONORÁRIOS ADVOCATÍCIOS'],
    ['t', '{{valor}}'],
    ['p', '**{{escritorio}}**, {{escritorio_qualificacao}}, declara que **RECEBEU** de **{{nome}}**, {{qualificacao_resto}}, a importância de **{{valor}}** ({{valor_extenso}}), referente a {{referente}}.'],
    ['p', 'Pelo que dá plena, geral e irrevogável quitação do valor acima.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ],
  procuracao_inventario: [
    ['t', 'PROCURAÇÃO — INVENTÁRIO E PARTILHA'],
    ['p', '**OUTORGANTE:** **{{nome}}**, {{qualificacao_curta}}.'],
    ['p', '**OUTORGAD{{adv:O|A}}:** **{{advogado_nome}}**, {{advogado_qualificacao}}.'],
    ['p', '**PODERES:** pelo presente instrumento, {{c:o|a}} OUTORGANTE confere {{adv:ao|à}} OUTORGAD{{adv:O|A}} poderes para representá-l{{c:o|a}} no inventário e na partilha dos bens deixados por [NOME DO(A) FALECIDO(A)], falecid{{c:o|a}} em [DATA DO ÓBITO], pela via judicial ou extrajudicial (escritura pública, art. 610 do Código de Processo Civil), podendo requerer a abertura do inventário ou do arrolamento, requerer e aceitar a nomeação de inventariante, prestar compromisso, primeiras e últimas declarações, apresentar e concordar com o plano de partilha, assinar a escritura pública de inventário e partilha e demais documentos perante tabelionatos e registros de imóveis, representar {{c:o|a}} OUTORGANTE perante a Receita Federal, as Fazendas Estadual e Municipal (inclusive para declarar e recolher o ITCMD), prefeituras, DETRAN, bancos e demais instituições, requerer certidões e alvarás, levantar valores, receber e dar quitação, com os poderes da cláusula ad judicia et extra para o foro em geral e os especiais do art. 105 do Código de Processo Civil, inclusive para transigir, desistir e substabelecer, com ou sem reserva de poderes.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}']
  ],
  isencao_irpf: [
    ['t', 'REQUERIMENTO DE ISENÇÃO DO IMPOSTO DE RENDA'],
    ['l', 'À fonte pagadora: [INSS / ÓRGÃO OU ENTIDADE PAGADORA]'],
    ['l', 'Benefício / matrícula nº [NÚMERO]'],
    ['p', '**{{nome}}**, {{qualificacao_curta}}, vem, respeitosamente, **REQUERER** a isenção do imposto de renda sobre os proventos de aposentadoria, reforma ou pensão que recebe, com fundamento no art. 6º, inciso XIV, da Lei nº 7.713/1988, por ser portador{{c:|a}} de [DOENÇA] (CID [CID]), conforme laudo pericial emitido por serviço médico oficial, nos termos do art. 30 da Lei nº 9.250/1995.'],
    ['p', 'Requer, ainda, que a isenção seja aplicada a partir da data do diagnóstico indicada no laudo, com a cessação imediata da retenção na fonte e a restituição dos valores indevidamente retidos.'],
    ['p', 'Junta: laudo pericial oficial, documento de identidade, CPF e comprovante do benefício.'],
    ['c', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}']
  ],
  comparecimento: [
    ['t', 'DECLARAÇÃO DE COMPARECIMENTO'],
    ['p', '**{{escritorio}}**, {{escritorio_qualificacao}}, **DECLARA**, para os devidos fins, que **{{nome}}**, {{qualificacao_curta}}, compareceu a este escritório em {{data_extenso}}, das [HH:MM] às [HH:MM], para atendimento jurídico.'],
    ['p', 'Por ser verdade, firma a presente declaração.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ],
  notificacao: [
    ['t', 'NOTIFICAÇÃO EXTRAJUDICIAL'],
    ['p', '**NOTIFICANTE:** **{{nome}}**, {{qualificacao_resto}}, por {{adv:seu|sua}} advogad{{adv:o|a}} **{{advogado_nome}}**, {{advogado_oab_qualif}}.'],
    ['p', '**NOTIFICADO(A):** [NOME DO(A) NOTIFICADO(A)], [QUALIFICAÇÃO E ENDEREÇO].'],
    ['p', 'Pela presente, fica Vossa Senhoria **NOTIFICADA** do seguinte: [DESCREVER OS FATOS].'],
    ['p', 'Diante disso, solicita-se que, no prazo de [PRAZO] dias contados do recebimento desta notificação, Vossa Senhoria [DESCREVER O QUE SE PEDE], ou entre em contato com o escritório para uma solução amigável.'],
    ['p', 'O não atendimento no prazo indicado autoriza a adoção das medidas judiciais cabíveis, servindo esta notificação como prova da tentativa de solução extrajudicial e para os fins dos arts. 397 e 405 do Código Civil.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ],
  contrato_previdenciario: [ // 8.36.7 (pedido da usuária: "muito grande, às vezes fica 1 página e meia"): mesmas regras, em UMA folha
    ['t', 'CONTRATO DE HONORÁRIOS ADVOCATÍCIOS — PREVIDENCIÁRIO'],
    ['p', '**CONTRATANTE:** **{{nome}}**, {{qualificacao_resto}}.'],
    ['p', '**CONTRATADA:** **{{escritorio}}**, {{escritorio_qualificacao}}, representada por **{{advogado_nome}}**, {{advogado_oab_qualif}}.'],
    ['p', '**CLÁUSULA 1ª – OBJETO.** A CONTRATADA atuará em favor d{{c:o|a}} CONTRATANTE em processo administrativo e/ou judicial contra o Instituto Nacional do Seguro Social (INSS){{objeto_prev}}.'],
    ['p', '**CLÁUSULA 2ª – HONORÁRIOS (SOMENTE EM CASO DE ÊXITO).** a) Nas CONCESSÕES, {{c:o|a}} CONTRATANTE pagará {{prev_concessao}}; b) nas REVISÕES, 30% (trinta por cento) dos valores brutos recebidos judicial e/ou administrativamente até a implantação da revisão, não inferiores ao mínimo da tabela da OAB/SC. § 1º Havendo implantação por tutela antecipada, cautelar ou de ofício, o percentual incide também sobre o período de manutenção da medida. § 2º Valores recebidos administrativamente ou descontados do benefício durante o processo não são abatidos dos atrasados para o cálculo. § 3º Na procedência parcial, é devido, no mínimo, o valor da tabela da OAB/SC. § 4º Os honorários de sucumbência pertencem integralmente à CONTRATADA (arts. 22 e 23 da Lei nº 8.906/1994); havendo RPV, precatório ou alvará, a CONTRATADA poderá reter os seus honorários, repassando o saldo com prestação de contas. § 5º Pagamento por PIX ou depósito ({{escritorio_pix}}), valendo o comprovante como recibo.'],
    ['p', '**CLÁUSULA 3ª – DESPESAS.** Perícias, custas, certidões e diligências correm por conta d{{c:o|a}} CONTRATANTE; sustentação oral e recursos aos Tribunais Superiores dependem de ajuste próprio.'],
    ['p', '**CLÁUSULA 4ª – OBRIGAÇÕES D{{c:O|A}} CONTRATANTE.** Entregar os documentos pedidos, avisar mudança de telefone e endereço e comparecer às perícias médicas, avaliações sociais e audiências para as quais for convocad{{c:o|a}}.'],
    ['p', '**CLÁUSULA 5ª – MULTAS E ATRASO.** {{c:O|A}} CONTRATANTE pagará multa de 2 (dois) salários mínimos vigentes na data do pagamento se desistir ou se faltar sem justificativa a perícia, avaliação social ou audiência para a qual tenha sido convocad{{c:o|a}} ou avisad{{c:o|a}}, sem prejuízo dos honorários. O atraso superior a 30 dias autoriza a CONTRATADA a suspender os serviços não urgentes e, persistindo, a renunciar ao mandato com aviso de 10 dias (art. 5º, § 3º, da Lei nº 8.906/1994 e art. 112 do CPC), sem prejuízo dos honorários vencidos e dos proporcionais ao trabalho realizado.'],
    ['p', '**CLÁUSULA 6ª – FALECIMENTO.** Os sucessores d{{c:o|a}} CONTRATANTE cumprirão este contrato, com honorários adicionais de 5% (cinco por cento) pela habilitação dos herdeiros.'],
    ['p', '**CLÁUSULA 7ª – OBRIGAÇÃO DE MEIO E SIGILO.** A obrigação da CONTRATADA é de meio, não de resultado. Os dados d{{c:o|a}} CONTRATANTE são sigilosos e usados apenas para executar este contrato (Lei nº 13.709/2018 – LGPD).'],
    ['p', '**CLÁUSULA 8ª – TÍTULO EXECUTIVO E FORO.** Este contrato é título executivo extrajudicial (art. 24 da Lei nº 8.906/1994 e art. 784, XII, do CPC). Fica eleito o foro da Comarca de {{foro}}.'],
    ['p', 'E, por estar de acordo, {{c:o|a}} CONTRATANTE assina o presente instrumento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['a', '{{nome}}|CONTRATANTE']
  ],
  execucao: [
    ['t', '{{exec_juizo}}'],
    ['p', '**{{escritorio_maiusc}}**, {{escritorio_qualificacao}}, endereço eletrônico {{escritorio_email}}, neste ato representada por {{adv:seu sócio e advogado|sua sócia e advogada}} **{{advogado_nome}}**, {{advogado_oab}}, que subscreve em causa própria (art. 103, parágrafo único, do Código de Processo Civil), vem, respeitosamente, à presença de Vossa Excelência, propor a presente'],
    ['t', 'AÇÃO DE EXECUÇÃO DE TÍTULO EXTRAJUDICIAL'],
    ['p', 'em face de **{{nome}}**, {{qualificacao_resto}}, pelos fatos e fundamentos a seguir expostos.'],
    ['h', 'I – DO TÍTULO EXECUTIVO'],
    ['p', 'A exequente e {{c:o|a}} executad{{c:o|a}} firmaram contrato de prestação de serviços advocatícios{{exec_data_contrato}}{{referente_processo}}, em que {{c:o|a}} executad{{c:o|a}} se obrigou ao pagamento dos honorários nas condições ali ajustadas (documento anexo).'],
    ['p', 'O contrato escrito de honorários é título executivo extrajudicial, nos termos do art. 24 da Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB) e do art. 784, XII, do Código de Processo Civil, e a obrigação nele prevista é certa, líquida e exigível (art. 783 do CPC): o valor e os vencimentos estão fixados no próprio instrumento, e as parcelas abaixo venceram sem pagamento.'],
    ['h', 'II – DO DÉBITO'],
    ['p', 'Encontram-se vencidas e não pagas as seguintes parcelas: {{exec_parcelas}}'],
    ['p', '{{exec_antecipadas}}'],
    ['h', 'III – DOS ENCARGOS E DO DEMONSTRATIVO (ART. 798, I, "b", DO CPC)'],
    ['p', '{{exec_encargos}}'],
    ['p', '{{exec_demonstrativo}}'],
    ['p', 'O débito atualizado até {{exec_data_calculo}} soma **{{exec_total}}** ({{exec_total_extenso}}), sem prejuízo da atualização até o efetivo pagamento.'],
    ['h', 'IV – DA COMPETÊNCIA'],
    ['p', 'As partes elegeram no contrato o foro da Comarca de {{foro}} (art. 63 do CPC), que é também o lugar do pagamento.'],
    ['h', 'V – DOS PEDIDOS'],
    ['p', 'Diante do exposto, a exequente requer:'],
    ['p', 'a) a citação d{{c:o|a}} executad{{c:o|a}}, por meio eletrônico ou pelo correio (arts. 246 e 247 do CPC), para que pague o débito de {{exec_total}} no prazo de 3 (três) dias, acrescido de honorários advocatícios de 10% (dez por cento) sobre o valor da execução, reduzidos pela metade em caso de pagamento integral no prazo (art. 827, caput e § 1º, e art. 829 do CPC), e das custas processuais;'],
    ['p', 'b) não havendo pagamento no prazo, a penhora e a avaliação de tantos bens quantos bastem para a satisfação do crédito (art. 829, § 1º, do CPC), preferencialmente em dinheiro, por meio do sistema SISBAJUD (arts. 835, I, e 854 do CPC), e, sendo infrutífera, a pesquisa de veículos (RENAJUD) e de bens pelos sistemas conveniados ao Juízo;'],
    ['p', 'c) a expedição de certidão de que a execução foi admitida, para averbação no registro de imóveis, de veículos ou de outros bens sujeitos a penhora (art. 828 do CPC);'],
    ['p', 'd) a atualização do débito até o efetivo pagamento, com os encargos do contrato, e a condenação d{{c:o|a}} executad{{c:o|a}} nas custas e nos honorários advocatícios.'],
    ['p', 'Dá-se à causa o valor de {{exec_total}} ({{exec_total_extenso}}), nos termos do art. 292, I, do CPC.'],
    ['p', 'Documentos anexos: contrato de honorários; demonstrativo do débito; {{exec_doc_notificacao}}atos constitutivos da sociedade de advogados.'],
    ['p', 'Nestes termos, pede deferimento.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ],
  cobranca: [
    ['t', 'NOTIFICAÇÃO EXTRAJUDICIAL'],
    ['t', 'COBRANÇA DE HONORÁRIOS ADVOCATÍCIOS'],
    ['p', '**NOTIFICANTE:** **{{escritorio}}**, {{escritorio_qualificacao}}.'],
    ['p', '**NOTIFICAD{{c:O|A}}:** **{{nome}}**, {{qualificacao_resto}}.'],
    ['p', 'Prezad{{c:o|a}} cliente, consta em aberto, referente aos honorários advocatícios contratados{{referente_processo}}, o pagamento das seguintes parcelas:'],
    ['p', '{{parcelas_atrasadas}}'],
    ['p', 'O valor total em atraso é de **{{total_atraso}}** ({{total_atraso_extenso}}), sem prejuízo da multa, dos juros e da correção monetária previstos no contrato.'],
    ['p', 'Fica Vossa Senhoria **NOTIFICAD{{c:O|A}}** a efetuar o pagamento no prazo de **5 (cinco) dias**, contados do recebimento desta notificação, por PIX, depósito ou diretamente no escritório, ou a entrar em contato para negociar o débito.'],
    ['p', 'Decorrido o prazo sem pagamento ou acordo, o escritório adotará as medidas cabíveis para a cobrança, inclusive judicial, valendo o contrato de honorários como título executivo extrajudicial (art. 24 da Lei nº 8.906/1994).'],
    ['p', 'Caso o pagamento já tenha sido efetuado, por favor desconsidere esta notificação e nos envie o comprovante.'],
    ['c', '{{cidade_assinatura}}, {{data_extenso}}.'],
    ['adv']
  ]
};

/* ---------- 8.64 Execução do contrato de honorários: parcelas, vencimento antecipado e demonstrativo (cláusula 7ª: multa 2%, juros 1% a.m., INPC) ---------- */
/** Fatores do INPC (Banco Central, série 188) por mês "aaaa-mm" → variação %. Sem resposta do BC: {} (o demonstrativo avisa). */
function inpcMeses_(de, ate) {
  try { var r = calcIndices_({ serie: 'inpc', de: de, ate: ate }); var m = {}; (r.itens || []).forEach(function (x) { m[x.mes] = x.valor; }); return m; } catch (e) { return {}; }
}
/** Correção pelo INPC do mês SEGUINTE ao vencimento até o último índice publicado; juros de 1% ao mês pro rata dia; multa de 2% sobre o corrigido.
 *  `inpc` = { 'aaaa-mm': % }. Devolve { corrigido, correcao, juros, multa, total, dias, ultimo }. Valores arredondados a 2 casas, cada parcela. */
function encargosParcela_(valor, venc, hoje, inpc) {
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var meses = Object.keys(inpc).sort(), f = 1, ultimo = '';
  meses.forEach(function (m) { if (m > venc.slice(0, 7) && m <= hoje.slice(0, 7)) { f *= 1 + (+inpc[m] || 0) / 100; ultimo = m; } });
  var corrigido = r2(valor * f), dias = Math.max(0, diffDias_(hoje, venc));
  var juros = r2(corrigido * 0.01 * dias / 30), multa = r2(corrigido * 0.02);
  return { corrigido: corrigido, correcao: r2(corrigido - valor), juros: juros, multa: multa, total: r2(corrigido + juros + multa), dias: dias, ultimo: ultimo };
}
function execucaoCalculo_(c, inpcForcado) {
  var hoje = hojeSP_(), honsOk = {}, honorarios = tabela_('Honorarios').linhas.filter(function (h) { return h.cliente_id === c.id && !/^(retirado|cancelado)/.test(h.situacao || ''); });
  honorarios.forEach(function (h) { honsOk[h.id] = h; });
  var abertas = tabela_('Parcelas').linhas.filter(function (q) { return q.cliente_id === c.id && !q.pago_em && q.vencimento && (!q.honorario_id || honsOk[q.honorario_id]) && dinheiro_(q.valor) - dinheiro_(q.valor_pago) > 0; })
    .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  var vencidas = abertas.filter(function (q) { return q.vencimento < hoje; }), vincendas = abertas.filter(function (q) { return q.vencimento >= hoje; });
  if (!vencidas.length) throw falha_('Este cliente não tem parcelas vencidas no Financeiro: não há o que executar.');
  // cláusula 7ª: o atraso de mais de 30 dias antecipa o vencimento das demais parcelas
  var antecipa = diffDias_(hoje, vencidas[0].vencimento) > 30 && vincendas.length > 0;
  var inpc = inpcForcado || inpcMeses_(vencidas[0].vencimento.slice(0, 7), hoje.slice(0, 7));
  var semIndice = !Object.keys(inpc).length, total = 0, linhas = [], ultimo = '';
  var saldo = function (q) { return Math.round((dinheiro_(q.valor) - dinheiro_(q.valor_pago)) * 100) / 100; };
  vencidas.forEach(function (q) {
    var e = encargosParcela_(saldo(q), q.vencimento, hoje, inpc); total += e.total; if (e.ultimo > ultimo) ultimo = e.ultimo;
    linhas.push((q.numero ? q.numero + 'ª parcela' : 'Parcela') + ' (vencida em ' + dataBR_(q.vencimento) + '): principal ' + reaisTxt_(saldo(q)) +
      (semIndice ? '' : ' + correção ' + reaisTxt_(e.correcao)) + ' + juros de ' + e.dias + ' dias ' + reaisTxt_(e.juros) + ' + multa ' + reaisTxt_(e.multa) + ' = ' + reaisTxt_(e.total));
  });
  if (antecipa) vincendas.forEach(function (q) { total += saldo(q); linhas.push((q.numero ? q.numero + 'ª parcela' : 'Parcela') + ' (vencimento antecipado; vencia em ' + dataBR_(q.vencimento) + '): ' + reaisTxt_(saldo(q))); });
  total = Math.round(total * 100) / 100;
  var ultTxt = ultimo ? ' (índice publicado até ' + ultimo.slice(5) + '/' + ultimo.slice(0, 4) + ')' : '';
  var dc = honorarios.filter(function (h) { return vencidas.some(function (q) { return q.honorario_id === h.id; }); }).map(function (h) { return String(h.inicio || h.criado_em || '').slice(0, 10); }).filter(Boolean).sort()[0] || '';
  var notificado = false;
  try { notificado = tabela_('Avisos').linhas.some(function (a) { return a.chave === 'acaocob:' + c.id + ':notificacao'; }); } catch (eN) { /* aba nova */ }
  return {
    hoje: hoje, total: total, dataContrato: dc, notificado: notificado, vencidas: vencidas.length, antecipadas: antecipa ? vincendas.length : 0,
    parcelasTxt: vencidas.map(function (q) { return (q.numero ? q.numero + 'ª parcela, ' : '') + 'vencida em ' + dataBR_(q.vencimento) + ', no valor de ' + reaisTxt_(saldo(q)); }).join('; ') + '.',
    antecipadasTxt: antecipa ? 'Como o atraso supera 30 (trinta) dias, a cláusula 7ª do contrato antecipa o vencimento das parcelas seguintes, que também são exigíveis: ' +
      vincendas.map(function (q) { return (q.numero ? q.numero + 'ª parcela, ' : '') + 'que venceria em ' + dataBR_(q.vencimento) + ', no valor de ' + reaisTxt_(saldo(q)); }).join('; ') + '.' : '',
    encargosTxt: 'Nos termos da cláusula 7ª do contrato, a parcela em atraso tem multa de 2% (dois por cento), juros de mora de 1% (um por cento) ao mês e correção monetária pelo INPC. ' +
      (semIndice ? 'A correção pelo INPC será apurada até a data do pagamento [COMPLETAR: o Banco Central não respondeu ao gerar; conferir a correção].' : 'A correção foi calculada pelo INPC (IBGE) do mês seguinte a cada vencimento' + ultTxt + '; os juros, pro rata dia, desde o vencimento; e a multa, sobre o valor corrigido.') +
      (antecipa ? ' As parcelas de vencimento antecipado entram pelo valor nominal.' : ''),
    demonstrativoTxt: 'Demonstrativo: ' + linhas.join('; ') + '.'
  };
}

/* ---------- Advogados (outorgados) ---------- */

function advogados_() {
  var lista = [];
  try { lista = tabela_('Advogados').linhas.filter(function (a) { return a.ativo !== 'não'; }).map(limpar_); } catch (e) { /* aba nova */ }
  if (!lista.length) lista = [{ id: 'A-julian', nome: 'Júlian Marcelino Araújo', oab: '54.832', uf: 'SC', tratamento: 'advogada', email: emailEscritorio_(), telefone: ESCRITORIO_PADRAO.telefone, ativo: 'sim', padrao: 'sim' }];
  return lista;
}

function qualificacaoAdvogadoResto_(a) {
  return qualificacaoAdvogado_(a).replace(/^[^,]+,\s*/, '');
}

/** "54.832" + "SC" → "OAB/SC 54.832". */
function oabTexto_(a) { return 'OAB/' + (a.uf || 'SC') + ' ' + a.oab; }

/** Nome como a pessoa escreve: "Júlian Marcelino Araújo". */
function nomeAssinatura_(nome) { return nomeProprio_(String(nome || '').toUpperCase()); }

/** Juízo para o cabeçalho da petição, a partir do órgão cadastrado no processo. */
function juizoDoProcesso_(p, numero) {
  var tribunal = (p && p.tribunal) || tribunalDoNumero_(numero);
  var orgao = String((p && p.orgao) || '').trim();
  if (/\.0000$/.test(numero || '') || /2º grau/i.test(orgao)) return 'EXCELENTÍSSIMO(A) SENHOR(A) DESEMBARGADOR(A) RELATOR(A)';
  if (orgao) {
    var o = orgao.replace(/\bVT\b/i, 'VARA DO TRABALHO DE').replace(/\bJEC\b/i, 'JUIZADO ESPECIAL CÍVEL DE').replace(/\bJEF\b/i, 'JUIZADO ESPECIAL FEDERAL DE');
    return 'AO JUÍZO DA ' + o.toUpperCase() + (/\/[A-Z]{2}$/.test(o) ? '' : '/SC');
  }
  if (/^TRT/.test(tribunal)) return 'AO JUÍZO DA ___ VARA DO TRABALHO DE __________/SC';
  if (/^TRF/.test(tribunal)) return 'AO JUÍZO DA ___ VARA FEDERAL DE __________/SC';
  return 'AO JUÍZO DA ___ VARA DA COMARCA DE __________/SC';
}

/** Juízo do cabeçalho: usa vara e comarca do formulário (ou do cadastro do processo). */
function juizoTexto_(j, p, numero) {
  if (!j || (!j.vara && !j.comarca)) return juizoDoProcesso_(p, numero);
  if (/\.0000$/.test(numero || '')) return juizoDoProcesso_(p, numero);
  var vara = String(j.vara || '___ VARA').toUpperCase(), com = String(j.comarca || '__________/SC').toUpperCase();
  if (/TRABALHO|FEDERAL|CEJUSC/.test(vara)) return 'AO JUÍZO DA ' + vara + ' DE ' + com;
  return 'AO JUÍZO DA ' + vara + ' DA COMARCA DE ' + com;
}

function qualificacaoAdvogado_(a) {
  var esc = escritorio_();
  var nac = a.tratamento === 'advogado' ? 'brasileiro, advogado inscrito' : 'brasileira, advogada inscrita';
  var txt = String(a.nome).toUpperCase() + ', ' + nac + ' na OAB/' + (a.uf || 'SC') + ' sob o nº ' + a.oab +
    ', com escritório profissional na ' + esc.endereco;
  if (a.email) txt += ', e-mail ' + a.email;
  if (a.telefone) txt += ', telefone ' + a.telefone;
  return txt;
}

/* ---------- Modelos do escritório na pasta do Drive ---------- */

// Pasta com os modelos-base do escritório ("01. Declaração de residência", "05. Emenda à petição inicial"...).
// Todo Google Docs colocado nela aparece sozinho na aba Modelos.
function modeloDrivePrecisaProcesso_(nome) {
  return /pesquisa de endere|emenda|juntada|manifesta|contrarraz|impugna|embargos|recurso|r[eé]plica|alega[cç]|habilita/i.test(nomeModeloDrive_(nome));
}

function nomeModeloDrive_(nome) {
  return String(nome).replace(/^\d+\s*[.)-]\s*/, '').replace(/\s*[—-]\s*Araújo Advocacia\s*$/i, '').trim();
}

/** "2ª VT Tubarão" → { numero: '2ª', vara: '2ª Vara do Trabalho', cidade: 'Tubarão/SC' }. */
function orgaoPartes_(orgao) {
  var o = String(orgao || '').trim();
  if (!o) return { numero: '', vara: '', cidade: '' };
  var num = (/(\d+)\s*[ªaº]?/.exec(o) || [])[1];
  var numero = num ? num + 'ª' : '';
  var tipo = /\bVT\b|trabalho/i.test(o) ? 'Vara do Trabalho' : /federal|JEF/i.test(o) ? 'Vara Federal' : /JEC|juizado/i.test(o) ? 'Juizado Especial Cível'
    : /fam[ií]lia/i.test(o) ? 'Vara da Família' : /criminal/i.test(o) ? 'Vara Criminal' : /c[ií]vel/i.test(o) ? 'Vara Cível' : /CEJUSC/i.test(o) ? 'CEJUSC' : 'Vara';
  var cidade = o.replace(/\d+\s*[ªaº]?/, '').replace(/\b(VT|Vara|Varas|do|da|de|dos|Trabalho|C[ií]vel|Federal|Criminal|Fam[ií]lia|JEC|JEF|Juizado|Especial|CEJUSC|Unidade|Regional|Única|Unica|-|JT)\b/gi, ' ')
    .replace(/[\/-]\s*[A-Z]{2}\s*$/, '').replace(/\s+/g, ' ').trim();
  return { numero: numero, vara: (numero ? numero + ' ' : '') + tipo, cidade: cidade ? cidade + '/SC' : '' };
}

/** Campos entre colchetes dos modelos do Drive ([NOME], [CPF], [VARA]…): os mesmos para gerar e para a prévia. */
function ctxColchetes_(c, X, hoje) {
  var juizoInfo = X.juizoInfo, numProc = X.numProc, ativo = X.ativo, nomeCli = X.nomeCli, contra = X.contra, outra = X.outra, esc = X.esc;
  var hojeIso = hojeSP_();
  var mesesX = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return {
    vara: juizoInfo.vara.toUpperCase(), varaNumero: juizoInfo.numero, comarca: juizoInfo.comarca.toUpperCase(), numero: numProc,
    ativo: ativo ? nomeCli : (contra ? outra : ''), passivo: ativo ? (contra ? outra : '') : nomeCli,
    cidadeAss: esc.cidade, dataExtenso: porExtensoData_(hojeIso), dia: String(+hojeIso.slice(8, 10)), mes: mesesX[+hojeIso.slice(5, 7) - 1], ano: hojeIso.slice(0, 4),
    nome: nomeCli, qualificacao: qualificacaoResto_(c),
    qualificacaoBasica: (function () {
      var g = generoCliente_(c), x = function (m, f) { return g === 'F' ? f : g === 'M' ? m : m + '(' + f.slice(-1) + ')'; };
      return [x('brasileiro', 'brasileira'), estadoCivilGenero_(c.estado_civil, g), c.profissao, c.rg ? x('portador', 'portadora') + ' do RG nº ' + c.rg : ''].filter(String).join(', ');
    })(),
    nacionalidade: (function () { var g = generoCliente_(c); return g === 'F' ? 'brasileira' : g === 'M' ? 'brasileiro' : 'brasileiro(a)'; })(),
    estadoCivil: estadoCivilGenero_(c.estado_civil, generoCliente_(c)) || '', profissao: c.profissao || '', cpf: c.cpf_cnpj || '', rg: c.rg || '', email: c.email || '',
    telefone: c.telefone || '', endereco: enderecoCompleto_(c)
  };
}

/**
 * Preenche os campos entre colchetes dos modelos do escritório, olhando o contexto de cada parágrafo:
 * "AO JUÍZO DA [VARA] DA COMARCA DE [CIDADE/UF]", "Processo nº [NÚMERO]", "Reclamante: [NOME]",
 * "[NOME DA PARTE]", CPF, RG, endereço e a linha "[CIDADE/UF], [DATA]". O resto fica para a advogada.
 */
var RE_NOME_CLIENTE = /\[NOME (COMPLETO )?(DA PARTE( RECLAMANTE| AUTORA| REQUERENTE| EXEQUENTE)?|DO\(A\) (RECLAMANTE|DECLARANTE|RESIDENTE|TITULAR DO CRÉDITO|AUTOR\(A\)|REQUERENTE|EXEQUENTE|CLIENTE|OUTORGANTE|CONTRATANTE|APELANTE))\]/g;
function preencherColchetes_(corpo, x) {
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var todas = function (par, alvo, valor) { if (valor) par.editAsText().replaceText(esc(alvo), String(valor).replace(/\$/g, '\\$')); };
  var primeira = function (par, alvo, valor) {
    if (!valor) return;
    var r = par.findText(esc(alvo));
    if (!r) return;
    var el = r.getElement().asText();
    el.deleteText(r.getStartOffset(), r.getEndOffsetInclusive());
    el.insertText(r.getStartOffset(), String(valor));
  };
  var n = 0;
  corpo.getParagraphs().forEach(function (par) {
    var t = par.getText();
    if (t.indexOf('[') < 0) return;
    var nt = normalizar_(t);
    if (/ao juizo|excelentissim|egregio/.test(nt)) {
      todas(par, '[VARA CÍVEL]', x.vara); todas(par, '[VARA]', x.vara); todas(par, '[NÚMERO]', x.varaNumero); todas(par, '[CIDADE/UF]', x.comarca);
      n++; return;
    }
    if (/^processo n/.test(nt)) { todas(par, '[NÚMERO]', x.numero); n++; return; }
    if (/^(autor|reclamante|requerente|exequente|apelante|agravante|embargante|impetrante|recorrente|querelante)/.test(nt)) { todas(par, '[NOME]', x.ativo); todas(par, '[NOME(S)]', x.ativo); n++; return; }
    if (/^(reu|re\(|reclamad|requerid|executad|apelad|agravad|embargad|impetrad|recorrid|querelad)/.test(nt)) { todas(par, '[NOME]', x.passivo); todas(par, '[NOME(S)]', x.passivo); n++; return; }
    if (/^\[cidade\/uf\], \[(data|dia)\]/.test(nt)) {
      todas(par, '[CIDADE/UF]', x.cidadeAss); todas(par, '[DATA]', x.dataExtenso); todas(par, '[DIA]', x.dia); todas(par, '[MÊS]', x.mes); todas(par, '[ANO]', x.ano);
      n++; return;
    }
    var nomes = t.match(RE_NOME_CLIENTE) || [];
    var doCliente = nomes.length || /^(cpf:|contato do\(a\) declarante)/.test(nt);
    nomes.forEach(function (m) { todas(par, m, x.nome); });
    if (!doCliente) { todas(par, '[NOME DA PARTE]', x.nome); return; }
    n++;
    primeira(par, '[QUALIFICAÇÃO COMPLETA, CPF/CNPJ, E-MAIL E ENDEREÇO]', x.qualificacao);
    primeira(par, '[QUALIFICAÇÃO COMPLETA]', x.qualificacaoBasica);
    todas(par, '[NACIONALIDADE]', x.nacionalidade || 'brasileiro(a)'); todas(par, '[ESTADO CIVIL]', x.estadoCivil); todas(par, '[PROFISSÃO]', x.profissao);
    todas(par, '[CPF]', x.cpf); todas(par, '[RG/ÓRGÃO EXPEDIDOR]', x.rg); todas(par, '[RG]', x.rg);
    // 8.52 (pedido da usuária: "quando não tiver RG, não coloque COMPLETAR; sempre use as informações que tem"): o que falta no cadastro sai
    if (!x.rg) { var tr = par.editAsText(); tr.replaceText(',?\\s*(portador|portadora|portador\\(a\\))?[^,\\[]{0,45}RG[^,\\[]{0,25}\\[RG[^\\]]*\\]', ''); tr.replaceText(',?\\s*\\[RG[^\\]]*\\]', ''); }
    if (!x.estadoCivil) par.editAsText().replaceText(',?\\s*\\[ESTADO CIVIL\\]', '');
    if (!x.profissao) par.editAsText().replaceText(',?\\s*\\[PROFISSÃO\\]', '');
    if (!x.email) par.editAsText().replaceText(',?\\s*(e-mail|email)?:?\\s*\\[E-MAIL\\]', '');
    primeira(par, 'CPF nº [NÚMERO]', x.cpf ? 'CPF nº ' + x.cpf : '');
    primeira(par, '[E-MAIL]', x.email); primeira(par, '[ENDEREÇO COMPLETO]', x.endereco);
    todas(par, '[LOGRADOURO, NÚMERO, COMPLEMENTO, BAIRRO, CIDADE/UF E CEP]', x.endereco);
    todas(par, '[TELEFONE OU E-MAIL]', x.telefone || x.email);
  });
  return n;
}

/* ---------- Pasta e Google Docs dos modelos ---------- */

function enderecoCompleto_(c) {
  return [c.endereco, c.cidade && c.uf ? c.cidade + '/' + c.uf : c.cidade, c.cep ? 'CEP ' + c.cep : ''].filter(String).join(', ');
}

/** 8.52 (pedido da usuária: botão "Qualificação" na ficha): o parágrafo pronto para colar em petição/contrato, no formato do escritório
 *  ("NOME, brasileiro, solteiro, mecânico, inscrito no CPF de n° …, portador do RG de n° …, residente e domiciliado na …, Cidade/UF, CEP …").
 *  Usa SÓ o que está no cadastro: o que falta simplesmente não aparece (nunca "[COMPLETAR]"). */
function qualificacaoTexto_(c) {
  if (!c || !c.nome) return '';
  var g = generoCliente_(c), x = function (m, f) { return g === 'F' ? f : g === 'M' ? m : m + '(' + f.slice(-1) + ')'; };
  var cep = String(c.cep || '').replace(/\D/g, ''); cep = cep.length === 8 ? cep.slice(0, 5) + '-' + cep.slice(5) : String(c.cep || '').trim();
  var local = [String(c.endereco || '').trim().replace(/[\s,]+$/, ''), c.cidade && c.uf ? c.cidade + '/' + c.uf : (c.cidade || ''), cep ? 'CEP ' + cep : ''].filter(Boolean).join(', ');
  var p = [String(c.nome).trim().toUpperCase()];
  if (c.tipo === 'PJ') {
    p.push('pessoa jurídica de direito privado');
    if (c.cpf_cnpj) p.push('inscrita no CNPJ de n° ' + String(c.cpf_cnpj).trim());
    if (local) p.push('com sede ' + comPreposicao_(local));
    if (c.representante) p.push('neste ato representada por ' + String(c.representante).trim());
  } else {
    p.push(x('brasileiro', 'brasileira'));
    if (c.estado_civil) p.push(estadoCivilGenero_(c.estado_civil, g).toLowerCase());
    if (c.profissao) p.push(String(c.profissao).trim().toLowerCase());
    if (c.cpf_cnpj) p.push(x('inscrito', 'inscrita') + ' no CPF de n° ' + String(c.cpf_cnpj).trim());
    if (c.rg) p.push(x('portador', 'portadora') + ' do RG de n° ' + String(c.rg).trim());
    if (local) p.push('residente e ' + x('domiciliado', 'domiciliada') + ' ' + comPreposicao_(local));
  }
  return p.join(', ');
}
function qualificacao_(c, semEndereco, semContato) {
  var partes = [];
  var end = enderecoCompleto_(c);
  var g = generoCliente_(c);
  var x = function (m, f) { return g === 'F' ? f : g === 'M' ? m : m + '(' + f.slice(-1) + ')'; };
  if (c.tipo === 'PJ') {
    partes.push(String(c.nome).toUpperCase() + ', pessoa jurídica de direito privado');
    if (c.cpf_cnpj) partes.push('inscrita no CNPJ sob o nº ' + c.cpf_cnpj);
    if (end && !semEndereco) partes.push('com sede ' + comPreposicao_(end));
    if (c.representante) partes.push('neste ato representada por ' + c.representante);
  } else {
    partes.push(String(c.nome).toUpperCase());
    partes.push(x('brasileiro', 'brasileira'));
    if (c.estado_civil) partes.push(estadoCivilGenero_(c.estado_civil, g));
    if (c.profissao) partes.push(String(c.profissao).trim());
    if (c.nascimento) partes.push(x('nascido', 'nascida') + ' em ' + dataBR_(c.nascimento));
    if (c.rg) partes.push(x('portador', 'portadora') + ' da cédula de identidade RG nº ' + c.rg);
    if (c.cpf_cnpj) partes.push(x('inscrito', 'inscrita') + ' no CPF sob o nº ' + c.cpf_cnpj);
    if (end && !semEndereco) partes.push('residente e ' + x('domiciliado', 'domiciliada') + ' ' + comPreposicao_(end));
  }
  if (!semEndereco && !semContato) {
    if (c.telefone) partes.push('telefone ' + c.telefone);
    if (c.email) partes.push('e-mail ' + c.email);
  }
  return partes.join(', ');
}

/** "Rua das Flores, 10" → "na Rua das Flores, 10"; "Loteamento X" → "no Loteamento X"; senão "em ...". */
function comPreposicao_(end) {
  var t = String(end || '').trim();
  if (/^(rua|r\.|avenida|av\.?|travessa|tv\.|rodovia|rod\.|estrada|servid[aã]o|alameda|pra[cç]a|linha|vila|localidade|comunidade|marginal|via)\b/i.test(t)) return 'na ' + t;
  if (/^(loteamento|beco|largo|s[ií]tio|condom[ií]nio|conjunto|bairro|residencial|parque|jardim|caminho)\b/i.test(t)) return 'no ' + t;
  return 'em ' + t;
}

/** "casado(a)" → "casado"/"casada" conforme o gênero; sem gênero fica como está. */
function estadoCivilGenero_(ec, g) {
  var t = String(ec || '').trim();
  if (/^uni[aã]o est[aá]vel$/i.test(t)) return 'convivente em união estável';
  if (!g) return t;
  return t.replace(/(\w+)o\(a\)/gi, function (m, raiz) { return raiz + (g === 'F' ? 'a' : 'o'); });
}

function idadeEm_(nasc, hoje) {
  var a = +hoje.slice(0, 4) - +nasc.slice(0, 4);
  if (hoje.slice(5) < nasc.slice(5)) a--;
  return a;
}

/**
 * Filhos menores: qualificação de cada um, quem representa (menos de 16 anos) ou assiste (16 e 17 anos)
 * e a linha de baixo da assinatura.
 */
function menoresTexto_(menores, c, gResp, relacao) {
  var hoje = hojeSP_();
  var x = function (g, m, f) { return g === 'F' ? f : g === 'M' ? m : m + '(' + f.slice(-1) + ')'; };
  var reps = 0, assist = 0, femininos = 0;
  var qualif = menores.map(function (m) {
    var g = /^f/i.test(m.genero) ? 'F' : /^m/i.test(m.genero) ? 'M' : generoPeloNome_(m.nome);
    if (g === 'F') femininos++;
    var idade = idadeEm_(m.nascimento, hoje);
    if (idade >= 18) throw falha_(m.nome + ' já tem 18 anos ou mais: use a procuração comum.');
    if (idade >= 16) assist++; else reps++;
    m._cond = idade >= 16 ? x(g, 'assistido', 'assistida') : x(g, 'representado', 'representada');
    return m.nome.toUpperCase() + ', ' + x(g, 'brasileiro', 'brasileira') + ', ' + (idade >= 16 ? 'menor púbere' : 'menor impúbere') + ', ' +
      x(g, 'nascido', 'nascida') + ' em ' + dataBR_(m.nascimento) + (m.cpf ? ', ' + x(g, 'inscrito', 'inscrita') + ' no CPF sob o nº ' + m.cpf : '');
  });
  if (reps && assist) qualif = qualif.map(function (q, i) { return q + ', ' + menores[i]._cond; });
  var lista = qualif.length > 1 ? qualif.slice(0, -1).join('; ') + '; e ' + qualif[qualif.length - 1] : qualif[0];
  var plural = menores.length > 1, todasF = femininos === menores.length;
  var fim = function (base) { return base + (todasF ? 'a' : 'o') + (plural ? 's' : ''); };
  var acao = reps && assist ? '' : assist ? fim('assistid') + ' ' : fim('representad') + ' ';
  var papel = { genitor: x(gResp, 'seu genitor', 'sua genitora'), tutor: x(gResp, 'seu tutor', 'sua tutora'), guardiao: x(gResp, 'seu guardião', 'sua guardiã') }[relacao] || x(gResp, 'seu genitor', 'sua genitora');
  if (plural && relacao === 'genitor') papel = x(gResp, 'seu genitor', 'sua genitora');
  var nomes = menores.map(function (m) { return m.nome.toUpperCase(); });
  return {
    qualificacao: lista,
    representacao: 'neste ato ' + acao + 'por ' + papel,
    assinatura: 'Representante legal de ' + (nomes.length > 1 ? nomes.slice(0, -1).join(', ') + ' e ' + nomes[nomes.length - 1] : nomes[0])
  };
}

/** Coloca em negrito cada nome indicado (nome das partes, padrão do escritório). */
function linhasPromissorias_(notas, c, esc, tipo, numProc) {
  var nome = String(c.nome).toUpperCase();
  var doc = c.cpf_cnpj ? (c.tipo === 'PJ' ? 'CNPJ' : 'CPF') + ' nº ' + c.cpf_cnpj : 'CPF nº ____________';
  var end = enderecoCompleto_(c);
  var ref = numProc ? ' do processo nº ' + numProc : tipo ? ' (' + tipo.nome.toLowerCase() + ')' : '';
  var linhas = [];
  notas.forEach(function (n, i) {
    if (i > 0 && i % 2 === 0) linhas.push(['pb']);
    linhas.push(['t', 'NOTA PROMISSÓRIA Nº ' + n.numero + '/' + n.total]);
    linhas.push(['c', '**Vencimento:** ' + dataBR_(n.vencimento) + '          **Valor:** ' + reaisTxt_(n.valor)]);
    linhas.push(['p', 'No dia ' + porExtensoData_(n.vencimento) + ', pagarei por esta única via de **NOTA PROMISSÓRIA** a **' + esc.nome + '**, inscrita no CNPJ sob o nº ' + esc.cnpj +
      ', ou à sua ordem, a quantia de **' + reaisTxt_(n.valor) + '** (' + extenso_(n.valor) + '), em moeda corrente nacional, pagável em ' + esc.cidade + '.']);
    linhas.push(['p', '**Emitente:** **' + nome + '**, ' + doc + (end ? ', ' + (c.tipo === 'PJ' ? 'com sede ' : 'residente e domiciliad{{c:o|a}} ') + comPreposicao_(end) : '') +
      '. Referente à ' + n.numero + 'ª parcela dos honorários advocatícios contratados' + ref + '.']);
    linhas.push(['l', 'Local e data da emissão: ' + cidadeAssinatura_({}, c, esc) + ', ' + porExtensoData_(hojeSP_()) + '.']);
    linhas.push(['a', nome + ' — Emitente']);
  });
  return linhas;
}

/** Gênero do cliente: o informado no cadastro; senão, pelo primeiro nome (só quando é bem claro). PJ é feminino ("a empresa"). */
function generoCliente_(c) {
  if (!c) return '';
  if (c.tipo === 'PJ') return 'F';
  var gi = normalizar_(c.genero || '');
  if (/^f/.test(gi)) return 'F';
  if (/^m/.test(gi)) return 'M';
  return generoPeloNome_(c.nome);
}

function generoPeloNome_(nome) {
  var n = normalizar_(String(nome || '').trim().split(/\s+/)[0] || '');
  if (!n) return '';
  var fem = ['raquel', 'isabel', 'beatriz', 'ester', 'esther', 'rute', 'ruth', 'carmen', 'lourdes', 'ines', 'miriam', 'mirian', 'ingrid', 'liz', 'luz',
    'nicole', 'kelly', 'keli', 'shirley', 'sueli', 'suely', 'luci', 'lucy', 'deise', 'joice', 'joyce', 'edite', 'ivete', 'marlene', 'darlene', 'rose',
    'rosane', 'irene', 'alice', 'denise', 'elaine', 'solange', 'ivone', 'yasmin', 'jasmin', 'evelin', 'evelyn', 'thais', 'tais', 'lais', 'maite', 'sarah',
    'ana', 'mel', 'cleo', 'nely', 'neli', 'arlete', 'leonor', 'dulce', 'clarice', 'heloise', 'louise', 'monique', 'janete', 'ires', 'aimee', 'gleice', 'graziele'];
  var masc = ['luca', 'nikita', 'joshua', 'jonatha', 'josue', 'jose', 'henrique', 'jorge', 'felipe', 'filipe', 'andre', 'alexandre', 'guilherme', 'vicente',
    'cleberson', 'davi', 'levi', 'luis', 'luiz', 'cristian', 'christian', 'jean', 'jhonatan', 'william', 'wesley', 'noe', 'moises', 'elias', 'matias', 'lucas', 'thomas', 'tomas',
    'nicolas', 'jonas', 'douglas', 'marcos', 'mateus', 'matheus', 'carlos', 'juliano', 'adriano', 'reinaldo', 'gilmar', 'ademir', 'valmir', 'jaime', 'iure', 'dante', 'cesar'];
  if (fem.indexOf(n) >= 0) return 'F';
  if (masc.indexOf(n) >= 0) return 'M';
  if (/(a|ane|ene|ele|elle|ine|ise|iane|ete|ely|eli)$/.test(n)) return 'F';
  if (/(o|son|el|or|ir|er|ar|ur|os|us|is|an|on|im|um|iz|ael|uel|ilo|ton|ius|ard|ino|io|eu|au)$/.test(n)) return 'M';
  return '';
}

/**
 * Escolhe as palavras pelo gênero: {{c:o|a}} do cliente, {{adv:o|a}} do(a) advogado(a), {{sub:o|a}} de quem substabelece.
 * Sem gênero conhecido sai "o(a)". Um terceiro valor ({{c:ele|ela|ele(a)}}) define o texto quando não se sabe.
 */
function resolverGenero_(corpo, generos) {
  var texto = corpo.getText(), visto = {}, m;
  var re = /\{\{(c|adv|sub):([^|{}]*)\|([^|{}]*)(?:\|([^{}]*))?\}\}/g;
  while ((m = re.exec(texto))) {
    if (visto[m[0]]) continue;
    visto[m[0]] = 1;
    var g = generos[m[1]];
    var v = g === 'M' ? m[2] : g === 'F' ? m[3] : (m[4] !== undefined ? m[4] : m[2] + '(' + m[3] + ')');
    corpo.replaceText(m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), v.replace(/\$/g, '\\$'));
  }
}

/** Qualificação sem o nome do cliente (o nome vai em negrito no modelo). */
function qualificacaoResto_(c, semEndereco, semContato) {
  return qualificacao_(c, semEndereco, semContato).replace(/^[^,]+,\s*/, '');
}

function porExtensoData_(iso) {
  var meses = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  return (+iso.slice(8, 10)) + ' de ' + meses[+iso.slice(5, 7) - 1] + ' de ' + iso.slice(0, 4);
}

function reaisTxt_(v) {
  var n = dinheiro_(v);
  var s = n.toFixed(2).split('.');
  return 'R$ ' + s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + s[1];
}

/** Contrato previdenciário — o que se paga nas concessões (escolha no gerador, pedido da usuária). */
function textoPrevConcessao_(p) {
  var pc = Math.round(dinheiro_(p.percentual) || 30), pcTxt = pc + '% (' + extenso_(pc).replace(/\s+(?:real|reais)$/, '') + ' por cento)';
  if (p.forma === 'duas_retro') return 'o equivalente às 2 (duas) primeiras parcelas do benefício concedido, acrescido de ' + pcTxt + ' dos valores retroativos (atrasados) recebidos judicial e/ou administrativamente até a data da efetiva implantação do benefício';
  if (p.forma === 'duas') return 'o equivalente às 2 (duas) primeiras parcelas do benefício concedido, sem incidência de percentual sobre os valores retroativos (atrasados)';
  return 'o equivalente a 2 (dois) benefícios ou ' + pcTxt + ' dos valores brutos recebidos judicial e/ou administrativamente até a data da efetiva implantação do benefício, o que for maior, não podendo esta quantia ser inferior a 3 (três) vezes o valor do benefício, ainda que opte por não recebê-lo';
}

/** 1234.5 → "mil, duzentos e trinta e quatro reais e cinquenta centavos". */
function extenso_(valor) {
  var un = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze',
    'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  var dz = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  var ct = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  var ate999 = function (n) {
    if (n === 0) return '';
    if (n === 100) return 'cem';
    var c = Math.floor(n / 100), r = n % 100, p = [];
    if (c) p.push(ct[c]);
    if (r) p.push(r < 20 ? un[r] : dz[Math.floor(r / 10)] + (r % 10 ? ' e ' + un[r % 10] : ''));
    return p.join(' e ');
  };
  var inteiro = Math.floor(Math.round(valor * 100) / 100), cent = Math.round((valor - inteiro) * 100);
  var grupos = [], n = inteiro;
  while (n > 0) { grupos.push(n % 1000); n = Math.floor(n / 1000); }
  var nomes = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões']];
  var partes = [];
  for (var i = grupos.length - 1; i >= 0; i--) {
    var g = grupos[i];
    if (!g) continue;
    partes.push({ g: g, txt: (i === 1 && g === 1) ? 'mil' : ate999(g) + (i ? ' ' + nomes[i][g === 1 ? 0 : 1] : '') });
  }
  var reais = '';
  partes.forEach(function (p, j) {
    if (!j) { reais = p.txt; return; }
    var ultimo = j === partes.length - 1;
    reais += (ultimo && (p.g < 100 || p.g % 100 === 0) ? ' e ' : ' ') + p.txt;
  });
  if (reais) reais += (inteiro >= 1000000 && grupos[0] === 0 && grupos[1] === 0 ? ' de' : '') + (inteiro === 1 ? ' real' : ' reais');
  var cents = cent ? ate999(cent) + (cent === 1 ? ' centavo' : ' centavos') : '';
  return reais && cents ? reais + ' e ' + cents : reais || cents || 'zero real';
}

function valorComExtenso_(v) { var n = dinheiro_(v); return reaisTxt_(n) + ' (' + extenso_(n) + ')'; }

/** Datas das parcelas mensais a partir da 1ª. */
function datasParcelas_(primeiro, n, diaDemais) {
  var out = [], venc = primeiro, dia = parseInt(diaDemais, 10) || +primeiro.slice(8, 10);
  for (var i = 0; i < n; i++) { out.push(venc); venc = mesSeguinte_(venc, dia); }
  return out;
}

function valoresParcelas_(total, n) {
  var base = Math.floor(total / n * 100) / 100, out = [];
  for (var i = 1; i <= n; i++) out.push(i === n ? Math.round((total - base * (n - 1)) * 100) / 100 : base);
  return out;
}

/**
 * Cláusula de honorários a partir do formulário.
 * forma: percentual | avista | parcelado | misto | mensal | cadastrado
 */
function clausulaHonorariosForm_(f, hCadastrado, parcelasCadastradas) {
  var C = 'Pelos serviços contratados, {{c:o|a}} CONTRATANTE pagará à CONTRATADA ';
  var pct = function () {
    var p = dinheiro_(f.percentual);
    if (!(p > 0)) throw falha_('Informe o percentual dos honorários (ex.: 30).');
    return 'honorários de êxito correspondentes a ' + String(p).replace('.', ',') + '% (' + extenso_(p).replace(/ rea(l|is)( e .*)?$/, '') +
      ' por cento) sobre todo o proveito econômico obtido, inclusive valores recebidos em acordo, alvará, RPV, precatório ou depósito judicial, devidos no momento do recebimento';
  };
  var fixo = function (prefixo) {
    var total = dinheiro_(f.valor_total);
    if (!(total > 0)) throw falha_('Informe o valor dos honorários.');
    var n = Math.max(1, parseInt(f.parcelas, 10) || 1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.primeiro_vencimento || '')) throw falha_('Informe a data do (1º) vencimento.');
    if (n === 1) return prefixo + 'valor de ' + valorComExtenso_(total) + ', a ser pago à vista até ' + dataBR_(f.primeiro_vencimento);
    var datas = datasParcelas_(f.primeiro_vencimento, n, f.dia_demais), vals = valoresParcelas_(total, n);
    var diaD = parseInt(f.dia_demais, 10);
    var iguais = vals.every(function (v) { return v === vals[0]; });
    return prefixo + 'valor total de ' + valorComExtenso_(total) + ', dividido em ' + n + ' (' + extenso_(n).replace(/ rea(l|is)$/, '') + ') parcelas mensais' +
      (iguais ? ' de ' + valorComExtenso_(vals[0]) : '') + ', vencendo a primeira em ' + dataBR_(datas[0]) + (diaD && diaD !== +f.primeiro_vencimento.slice(8, 10) ? ' e as demais todo dia ' + diaD + ' dos meses seguintes' : ' e as demais no mesmo dia dos meses seguintes') + ', conforme o quadro: ' +
      datas.map(function (d, i) { return (i + 1) + 'ª parcela – ' + dataBR_(d) + ' – ' + reaisTxt_(vals[i]); }).join('; ');
  };
  switch (f.forma) {
    case 'percentual': return C + pct() + ', ficando a CONTRATADA autorizada a reter o seu percentual quando o valor transitar por sua conta.';
    case 'avista': f.parcelas = 1; return C + fixo('o ') + '.';
    case 'parcelado': return C + fixo('o ') + '.';
    case 'misto': return C + fixo('honorários iniciais fixos no ') + ', e, ainda, ' + pct() + '.';
    case 'mensal': {
      var m = dinheiro_(f.valor_mensal);
      if (!(m > 0)) throw falha_('Informe o valor da mensalidade.');
      var dia = parseInt(f.dia_vencimento, 10) || 10;
      return C + 'honorários mensais de ' + valorComExtenso_(m) + ', com vencimento todo dia ' + dia + ' de cada mês' +
        (f.primeiro_vencimento ? ', a partir de ' + dataBR_(f.primeiro_vencimento) : '') + ', mediante PIX, depósito ou boleto.';
    }
    default: return clausulaHonorarios_(hCadastrado, parcelasCadastradas);
  }
}

function clausulaHonorarios_(h, parcelas) {
  if (!h) return 'Pelos serviços contratados, {{c:o|a}} CONTRATANTE pagará à CONTRATADA honorários de __________________, na forma e nos vencimentos a seguir: __________________.';
  if (h.tipo === 'exito') {
    return 'Pelos serviços contratados, {{c:o|a}} CONTRATANTE pagará à CONTRATADA honorários de êxito correspondentes a ' + h.percentual +
      '% (por cento) sobre todo o proveito econômico obtido, inclusive valores recebidos em acordo, alvará ou depósito judicial, devidos no momento do recebimento, ficando a CONTRATADA autorizada a reter o seu percentual quando o valor transitar por sua conta.';
  }
  if (h.tipo === 'mensal') {
    return 'Pelos serviços contratados, {{c:o|a}} CONTRATANTE pagará à CONTRATADA honorários mensais de ' + reaisTxt_(h.valor_mensal) +
      ', com vencimento todo dia ' + (h.dia_vencimento || '__') + ' de cada mês' + (h.inicio ? ', a partir de ' + dataBR_(h.inicio) : '') + '.';
  }
  var ps = (parcelas || []).slice().sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  var txt = 'Pelos serviços contratados, {{c:o|a}} CONTRATANTE pagará à CONTRATADA honorários no valor total de ' + reaisTxt_(h.valor_total);
  if (ps.length > 1) txt += ', em ' + ps.length + ' parcelas, com vencimentos em ' + ps.map(function (p) { return dataBR_(p.vencimento) + ' (' + reaisTxt_(p.valor) + ')'; }).join(', ');
  else if (ps.length === 1) txt += ', com vencimento em ' + dataBR_(ps[0].vencimento);
  return txt + '.';
}

/** Texto curto do honorário combinado no formulário ("Parcelado: R$ 3.000,00 em 3x"). */
function cidadeAssinatura_(d, c, esc) {
  var inf = String(d.cidade_assinatura || '').trim();
  if (inf) return inf;
  if (c && c.cidade) return String(c.cidade).trim() + (c.uf ? '/' + String(c.uf).trim().toUpperCase() : '');
  return esc.cidade;
}
/* ===================================================================================================================================
   8.95.0 BIBLIOTECA (pedido da usuária, 14/12/2026: "a folha bem bonita no meio, o cliente à direita"): a prévia do documento.
   documentos.previa monta a folha com o MESMO preenchimento do "Gerar" (docContexto_) e devolve as linhas já trocadas, com marcas
   nos trechos preenchidos (c = do cadastro do cliente, x = das escolhas da tela, v = falta escolher o cliente). O texto vem da cópia
   dos modelos do Google Docs (aba ModelosTexto, lida pelo robô quando o modelo muda) — assim a prévia bate com o PDF mesmo se alguém
   editar o modelo no Drive; sem a cópia, usa o texto do painel (TEXTO_MODELOS). Nada é gravado; roda no navegador (motor).
   =================================================================================================================================== */
var PREVIA_M_ = ['', '', '', ''];
function marcaPrevia_(cat, rotulo, v) {
  if (v === null || v === undefined || v === '' || v === '§§REMOVER§§') return v;
  return PREVIA_M_[0] + cat + PREVIA_M_[1] + rotulo + PREVIA_M_[2] + v + PREVIA_M_[3];
}
var PREVIA_CLI_ = { '{{nome}}': 'nome', '{{qualificacao_resto}}': 'qualificação', '{{qualificacao_curta}}': 'qualificação', '{{qualificacao_resto_sem_endereco}}': 'qualificação',
  '{{qualificacao}}': 'nome e qualificação', '{{qualificacao_sem_endereco}}': 'nome e qualificação', '{{cpf_cnpj}}': 'CPF', '{{rg}}': 'RG', '{{endereco_completo}}': 'endereço',
  '{{endereco_com_prep}}': 'endereço', '{{endereco_atual}}': 'endereço', '{{endereco}}': 'endereço', '{{cidade}}': 'cidade', '{{uf}}': 'UF', '{{cep}}': 'CEP',
  '{{telefone}}': 'telefone', '{{email}}': 'e-mail', '{{estado_civil}}': 'estado civil', '{{profissao}}': 'profissão', '{{representante}}': 'representante', '{{nascimento}}': 'nascimento' };
var PREVIA_VAZIO_ = { '{{nome}}': '[NOME DO CLIENTE]', '{{qualificacao_resto}}': '[qualificação do cliente: nacionalidade, estado civil, profissão, RG, CPF e endereço]',
  '{{qualificacao_curta}}': '[qualificação do cliente: nacionalidade, estado civil, profissão, RG e CPF]', '{{qualificacao_resto_sem_endereco}}': '[qualificação do cliente]',
  '{{qualificacao}}': '[NOME E QUALIFICAÇÃO DO CLIENTE]', '{{qualificacao_sem_endereco}}': '[NOME E QUALIFICAÇÃO DO CLIENTE]', '{{cpf_cnpj}}': '[CPF]',
  '{{endereco_completo}}': '[endereço do cliente]', '{{endereco_com_prep}}': '[na Rua…, nº…, bairro, cidade/UF]', '{{endereco_atual}}': '[endereço do cliente]' };
var PREVIA_ESCOLHA_ = { '{{objeto}}': 'tipo de ação', '{{poderes_especificos}}': 'tipo de ação', '{{clausula_honorarios}}': 'honorários', '{{prev_concessao}}': 'honorários previdenciários',
  '{{valor}}': 'recibo', '{{valor_extenso}}': 'recibo', '{{referente}}': 'recibo', '{{numero_processo}}': 'processo', '{{juizo}}': 'processo', '{{parte_contraria}}': 'processo',
  '{{parcelas_atrasadas}}': 'Financeiro', '{{total_atraso}}': 'Financeiro', '{{menores_qualificacao}}': 'filhos menores', '{{detalhes_peticao}}': 'detalhes', '{{objeto_prev}}': 'processo' };
function marcarValoresPrevia_(v, o) {
  var cliAtivo = o.ativo ? '{{parte_ativa}}' : '{{parte_passiva}}', outraP = o.ativo ? '{{parte_passiva}}' : '{{parte_ativa}}';
  Object.keys(PREVIA_CLI_).forEach(function (k) {
    if (o.semCli) v[k] = PREVIA_VAZIO_[k] ? marcaPrevia_('v', 'Entra quando escolher o cliente', PREVIA_VAZIO_[k]) : '';
    else v[k] = marcaPrevia_('c', 'Do cadastro do cliente: ' + PREVIA_CLI_[k], v[k]);
  });
  v['{{telefone_atual}}'] = o.semCli ? '' : marcaPrevia_('c', 'Do cadastro do cliente: telefone', v['{{telefone_atual}}']);
  v[cliAtivo] = o.semCli ? marcaPrevia_('v', 'Entra quando escolher o cliente', '[NOME DO CLIENTE]') : marcaPrevia_('c', 'Do cadastro do cliente: nome', v[cliAtivo]);
  v[outraP] = marcaPrevia_('x', 'Do processo: parte contrária', v[outraP]);
  Object.keys(PREVIA_ESCOLHA_).forEach(function (k) { v[k] = marcaPrevia_('x', 'Das escolhas ao lado: ' + PREVIA_ESCOLHA_[k], v[k]); });
  if (!v['{{numero_processo}}']) v['{{numero_processo}}'] = marcaPrevia_('v', 'Escolha o processo', '[nº do processo]');
  if (!v['{{juizo}}']) v['{{juizo}}'] = marcaPrevia_('v', 'Escolha o processo', '[JUÍZO DO PROCESSO]');
  if (!o.semCli) v['{{cidade_assinatura}}'] = marcaPrevia_(o.cidadeEscolhida ? 'x' : 'c', o.cidadeEscolhida ? 'Das escolhas ao lado: cidade' : 'Do cadastro do cliente: cidade', v['{{cidade_assinatura}}']);
  if (o.exec) ['{{exec_parcelas}}', '{{exec_encargos}}', '{{exec_demonstrativo}}', '{{exec_total}}'].forEach(function (k) {
    if (!v[k]) v[k] = marcaPrevia_('v', 'Calculado ao gerar', '[calculado ao gerar: parcelas vencidas do Financeiro, multa, juros e correção]');
  });
}
/** {{c:o|a}}, {{adv:o|a}}, {{sub:o|a}} num texto (a mesma regra do resolverGenero_ do Google Docs). */
function generoTexto_(t, g) {
  return String(t).replace(/\{\{(c|adv|sub):([^|{}]*)\|([^|{}]*)(?:\|([^{}]*))?\}\}/g, function (m0, q, a, b, cc) {
    var x = g[q]; return x === 'M' ? a : x === 'F' ? b : (cc !== undefined ? cc : a + '(' + b + ')');
  });
}
/** Os colchetes dos modelos do Drive num texto (a mesma regra do preencherColchetes_, que mexe no Google Docs). Mudou um? Mude o outro. */
function colchetesTexto_(t, x) {
  t = String(t);
  if (t.indexOf('[') < 0) return t;
  var todas = function (alvo, valor) { if (valor) t = t.split(alvo).join(String(valor)); };
  var primeira = function (alvo, valor) { if (!valor) return; var i = t.indexOf(alvo); if (i >= 0) t = t.slice(0, i) + String(valor) + t.slice(i + alvo.length); };
  var nt = normalizar_(t);
  if (/ao juizo|excelentissim|egregio/.test(nt)) { todas('[VARA CÍVEL]', x.vara); todas('[VARA]', x.vara); todas('[NÚMERO]', x.varaNumero); todas('[CIDADE/UF]', x.comarca); return t; }
  if (/^processo n/.test(nt)) { todas('[NÚMERO]', x.numero); return t; }
  if (/^(autor|reclamante|requerente|exequente|apelante|agravante|embargante|impetrante|recorrente|querelante)/.test(nt)) { todas('[NOME]', x.ativo); todas('[NOME(S)]', x.ativo); return t; }
  if (/^(reu|re\(|reclamad|requerid|executad|apelad|agravad|embargad|impetrad|recorrid|querelad)/.test(nt)) { todas('[NOME]', x.passivo); todas('[NOME(S)]', x.passivo); return t; }
  if (/^\[cidade\/uf\], \[(data|dia)\]/.test(nt)) {
    todas('[CIDADE/UF]', x.cidadeAss); todas('[DATA]', x.dataExtenso); todas('[DIA]', x.dia); todas('[MÊS]', x.mes); todas('[ANO]', x.ano); return t;
  }
  var nomes = t.match(RE_NOME_CLIENTE) || [];
  var doCliente = nomes.length || /^(cpf:|contato do\(a\) declarante)/.test(nt);
  nomes.forEach(function (m) { todas(m, x.nome); });
  if (!doCliente) { todas('[NOME DA PARTE]', x.nome); return t; }
  primeira('[QUALIFICAÇÃO COMPLETA, CPF/CNPJ, E-MAIL E ENDEREÇO]', x.qualificacao);
  primeira('[QUALIFICAÇÃO COMPLETA]', x.qualificacaoBasica);
  todas('[NACIONALIDADE]', x.nacionalidade || 'brasileiro(a)'); todas('[ESTADO CIVIL]', x.estadoCivil); todas('[PROFISSÃO]', x.profissao);
  todas('[CPF]', x.cpf); todas('[RG/ÓRGÃO EXPEDIDOR]', x.rg); todas('[RG]', x.rg);
  if (!x.rg) { t = t.replace(/,?\s*(portador|portadora|portador\(a\))?[^,\[]{0,45}RG[^,\[]{0,25}\[RG[^\]]*\]/g, ''); t = t.replace(/,?\s*\[RG[^\]]*\]/g, ''); }
  if (!x.estadoCivil) t = t.replace(/,?\s*\[ESTADO CIVIL\]/g, '');
  if (!x.profissao) t = t.replace(/,?\s*\[PROFISSÃO\]/g, '');
  if (!x.email) t = t.replace(/,?\s*(e-mail|email)?:?\s*\[E-MAIL\]/g, '');
  primeira('CPF nº [NÚMERO]', x.cpf ? 'CPF nº ' + x.cpf : '');
  primeira('[E-MAIL]', x.email); primeira('[ENDEREÇO COMPLETO]', x.endereco);
  todas('[LOGRADOURO, NÚMERO, COMPLEMENTO, BAIRRO, CIDADE/UF E CEP]', x.endereco);
  todas('[TELEFONE OU E-MAIL]', x.telefone || x.email);
  return t;
}
function ctxColchetesPrevia_(X) {
  var x = ctxColchetes_(X.c, X, X.hoje);
  var cli = { nome: 'nome', qualificacao: 'qualificação', qualificacaoBasica: 'qualificação', estadoCivil: 'estado civil', profissao: 'profissão', cpf: 'CPF', rg: 'RG',
    email: 'e-mail', telefone: 'telefone', endereco: 'endereço' };
  Object.keys(cli).forEach(function (k) {
    if (X.semCli) x[k] = k === 'nome' ? marcaPrevia_('v', 'Entra quando escolher o cliente', '[NOME DO CLIENTE]') : '';
    else x[k] = marcaPrevia_('c', 'Do cadastro do cliente: ' + cli[k], x[k]);
  });
  if (X.semCli) { if (X.ativo) x.ativo = x.nome; else x.passivo = x.nome; }
  ['vara', 'varaNumero', 'comarca', 'numero'].forEach(function (k) { x[k] = marcaPrevia_('x', 'Do processo', x[k]); });
  return x;
}
/** Rota documentos.previa: { cliente_id?, modelos: [...], tipo_acao, advogado_id, numero_processo, vara, comarca, cidade_assinatura, objeto,
 *  honorarios, prev, recibo, menores, representacao, formato_contrato, honorario_id } → { docs: { chave: { nome, linhas, fonte… } }, faltando, avisos }. */
function previaDocumento_(d, u) {
  var pedidos = (d.modelos && d.modelos.length ? d.modelos : [d.modelo]).filter(Boolean).map(String).slice(0, 12);
  if (!pedidos.length) return { docs: {}, faltando: [], avisos: [] };
  var txt = {};
  try { tabela_('ModelosTexto').linhas.forEach(function (r) { txt[r.id] = r; }); } catch (e) { /* aba nova */ }
  var M = function (k) { return MODELOS[k] || (txt[k] ? { processo: modeloDrivePrecisaProcesso_(txt[k].nome || '') } : {}); };
  var quais = pedidos.filter(function (k) { return MODELOS[k] || txt[k]; });
  var X = docContexto_(d, u, quais, M, true);
  var ctxC = null;
  var trocar = function (t) {
    for (var i = 0; i < 2; i++) t = String(t).replace(/\{\{[a-z_]+\}\}/g, function (m) { return X.valores[m] !== undefined ? String(X.valores[m]) : m; });
    return generoTexto_(t, X.generos);
  };
  var docs = {};
  pedidos.forEach(function (k) {
    var m = MODELOS[k], row = txt[k], linhas = null, fonte = 'painel';
    if (!m && !row) { docs[k] = { nome: '', sem_texto: true, linhas: [] }; return; }
    if (k === 'promissoria') {
      linhas = X.notasP.length ? linhasPromissorias_(X.notasP.slice(0, 4), X.c, X.esc, X.tipo, X.numProc)
        : [['p', 'As notas promissórias saem das parcelas: escolha "À vista", "Parcelado" ou "Fixo + êxito" nos honorários, ou o painel usa as parcelas em aberto do cliente no Financeiro.']];
      if (X.notasP.length > 4) linhas = linhas.concat([['pb'], ['c', '… e mais ' + (X.notasP.length - 4) + ' nota(s), uma por parcela (duas por folha).']]);
    } else if (row && row.linhas) { try { linhas = JSON.parse(row.linhas); fonte = 'google'; } catch (eJ) { linhas = null; } }
    if (!linhas) linhas = m ? (TEXTO_MODELOS[k] || []) : [];
    var out = [];
    linhas.forEach(function (l) {
      var tp = l[0], t = l[1] || '';
      if (tp === 'pb' || tp === 'linha') { out.push([tp, '']); return; }
      if (tp === 'adv') { out.push(['adv', trocar('**{{advogado_assinatura}}**|{{advogado_oab}}')]); return; }
      t = trocar(t);
      if (!m) { if (!ctxC) ctxC = ctxColchetesPrevia_(X); t = colchetesTexto_(t, ctxC); }
      if (t.indexOf(X.REMOVER) >= 0) return;
      out.push([tp, t]);
    });
    docs[k] = { nome: m ? m.nome : nomeModeloDrive_(row.nome || ''), linhas: out, fonte: fonte, lido_em: row ? row.lido_em || '' : '', assina: !!(m && m.assinaCliente),
      processo: !!M(k).processo, drive: !m, uma_folha: m && m.umaFolha ? (m.umaFolha === 'mini' ? (d.formato_contrato === 'padrao' ? '' : 'mini') : 'sim') : '' };
  });
  return { docs: docs, faltando: X.semCli ? [] : X.faltando, avisos: X.avisos, cliente: X.semCli ? null : { id: X.c.id, nome: X.c.nome }, rodape: X.esc.rodape || [] };
}

/** Lê um Google Docs (corpo) em linhas no formato dos modelos: t (título), h, p (justificado), c (centralizado), l, linha (assinatura), pb. */
function docContexto_(d, u, quais, M, previa) {
  var avisos = [];
  var falhar = function (msg) { if (!previa) throw falha_(msg); avisos.push(msg); };
  var c = d.cliente_id ? tabela_('Clientes').linhas.filter(function (r) { return r.id === d.cliente_id; })[0] : null;
  if (!c && !previa) throw falha_('Escolha o cliente.');
  var semCli = !c;
  if (semCli) c = { id: '', tipo: 'PF', nome: '[NOME DO CLIENTE]' };
  var adv = advogados_().filter(function (a) { return a.id === d.advogado_id; })[0] ||
    advogados_().filter(function (a) { return a.padrao === 'sim'; })[0] || advogados_()[0];
  var tipo = TIPOS_ACAO[d.tipo_acao] || null;
  if ((quais.indexOf('procuracao') >= 0 || quais.indexOf('procuracao_menor') >= 0) && (!tipo || (d.tipo_acao === 'outro' && !String(d.objeto || '').trim()))) {
    falhar('Escolha o tipo de ação: a procuração sai com os poderes específicos daquela área (trabalhista, cível, criminal…). Se for "Outro", descreva em "Detalhes".');
  }
  var numProc = String(d.numero_processo || '').trim();
  if (numProc && !/^\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}$/.test(numProc)) falhar('Número do processo fora do padrão (0000000-00.0000.0.00.0000).');
  if (!numProc && quais.some(function (k) { return M(k).processo; })) falhar('Informe o número do processo: as petições e o substabelecimento precisam dele.');
  var proc = numProc ? tabela_('Processos').linhas.filter(function (x) { return x.numero === numProc; })[0] || { numero: numProc } : null;
  var contra = String(d.parte_contraria || (proc && proc.parte_contraria) || '').trim();
  var detalhes = String(d.objeto || '').trim();
  var objeto = tipo && tipo.objeto ? tipo.objeto.replace('{{contra}}', contra ? ' em face de ' + contra : '').replace('{{contra_de}}', contra ? ' ' + contra : '').replace('{{contra_por}}', contra ? ' por ' + contra : '') : '';
  if (detalhes) objeto = objeto ? objeto + ' — ' + detalhes : detalhes;
  if (numProc && objeto) objeto += ', nos autos do processo nº ' + numProc;
  if (!objeto) objeto = c.tipo_acao || 'atuação em favor d{{c:o|a}} outorgante/contratante em ' + (c.area || 'matéria a definir');

  var faltando = [];
  if (!semCli) {
  if (!c.cpf_cnpj) faltando.push('CPF/CNPJ');
  if (!c.endereco) faltando.push('endereço');
  if (c.tipo !== 'PJ' && !c.rg) faltando.push('RG');
  if (c.tipo !== 'PJ' && !c.profissao) faltando.push('profissão');
  }

  var f = d.honorarios || {};
  var clausula = '';
  if (quais.some(function (k) { return M(k).honorarios || M(k).mensal; })) {
    if (quais.indexOf('assessoria') >= 0 && f.forma !== 'mensal' && !quais.some(function (k) { return M(k).honorarios; })) f.forma = 'mensal';
    var h = null, parcelas = [];
    if (!f.forma || f.forma === 'cadastrado') {
      var hons = semCli ? [] : tabela_('Honorarios').linhas.filter(function (x) { return x.cliente_id === c.id; });
      // 8.21: sem honorário escolhido → o que tem MAIS parcelas em aberto (antes pegava o último "ativo", às vezes um êxito sem parcelas,
      // e as notas promissórias falhavam)
      var abertasDe = function (hh) { return tabela_('Parcelas').linhas.filter(function (p) { return p.honorario_id === hh.id && !p.pago_em; }).length; };
      var validos = hons.filter(function (x) { return !/^(retirado|cancelado|encerrado)/.test(x.situacao || ''); });
      h = hons.filter(function (x) { return x.id === d.honorario_id; })[0] ||
        validos.slice().sort(function (a, b) { return abertasDe(b) - abertasDe(a); }).filter(function (x) { return abertasDe(x) > 0; })[0] ||
        hons.filter(function (x) { return x.situacao === 'ativo'; }).pop() || null;
      if (h) parcelas = tabela_('Parcelas').linhas.filter(function (p) { return p.honorario_id === h.id; });
      if (!h) faltando.push('forma dos honorários (a cláusula saiu em branco)');
    }
    if (!previa) clausula = clausulaHonorariosForm_(f, h, parcelas); // valida antes de criar qualquer arquivo
    else { try { clausula = clausulaHonorariosForm_(JSON.parse(JSON.stringify(f)), h, parcelas); } catch (eCl) { clausula = '[honorários: ' + eCl.message + ']'; avisos.push(eCl.message); } }
  }
  var temParcelasFixas = ['avista', 'parcelado', 'misto'].indexOf(f.forma) >= 0 || !!(h && h.tipo === 'parcelado');
  var notasP = [];
  if (quais.indexOf('promissoria') >= 0) {
    if (['avista', 'parcelado', 'misto'].indexOf(f.forma) >= 0) {
      var nP = f.forma === 'avista' ? 1 : Math.max(1, parseInt(f.parcelas, 10) || 1);
      var valsP = valoresParcelas_(dinheiro_(f.valor_total), nP);
      notasP = datasParcelas_(f.primeiro_vencimento, nP, f.dia_demais).map(function (dt, i) { return { numero: i + 1, total: nP, vencimento: dt, valor: valsP[i] }; });
    } else {
      // honorário já cadastrado: as parcelas em aberto dele (qualquer tipo); sem nenhuma, as parcelas em aberto de todos os honorários do cliente
      var abertasP = parcelas.filter(function (q) { return !q.pago_em; });
      var totalP = parcelas.length;
      if (!abertasP.length) {
        var honsOk = {}; if (!semCli) tabela_('Honorarios').linhas.forEach(function (x) { if (x.cliente_id === c.id && !/^(retirado|cancelado)/.test(x.situacao || '')) honsOk[x.id] = 1; });
        var todasP = tabela_('Parcelas').linhas.filter(function (q) { return honsOk[q.honorario_id]; });
        abertasP = todasP.filter(function (q) { return !q.pago_em; }); totalP = todasP.length;
      }
      abertasP.sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
      notasP = abertasP.map(function (q) { return { numero: +q.numero || 1, total: totalP, vencimento: q.vencimento, valor: dinheiro_(q.valor) - dinheiro_(q.valor_pago) }; }).filter(function (n) { return n.valor > 0; });
    }
    if (!notasP.length) falhar('Não achei parcelas para as notas promissórias. Escolha "Valor fixo à vista" ou "Valor fixo parcelado" e informe valor e vencimento, ou cadastre o honorário parcelado do cliente no Financeiro (as notas saem das parcelas em aberto).');
  }
  var menores = [];
  if (quais.indexOf('procuracao_menor') >= 0) {
    menores = (d.menores || []).map(function (m) {
      var nasc = String(m.nascimento || '').trim(), br = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nasc);
      if (br) nasc = br[3] + '-' + br[2] + '-' + br[1];
      return { nome: String(m.nome || '').trim().replace(/\s+/g, ' '), cpf: String(m.cpf || '').trim(), nascimento: nasc, genero: m.genero || '' };
    }).filter(function (m) { return m.nome; });
    if (!menores.length) falhar('Informe o nome e a data de nascimento de cada filho(a) menor.');
    menores.forEach(function (m) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(m.nascimento)) falhar('Informe a data de nascimento de ' + m.nome + ' (para saber se é representado ou assistido).');
    });
  }
  var rec = d.recibo || {};
  if (quais.indexOf('recibo') >= 0 && !(dinheiro_(rec.valor) > 0)) falhar('Informe o valor recebido para o recibo.');
  var atrasadas = [], totalAtraso = 0;
  var exec = null;
  if (quais.indexOf('execucao') >= 0 && !previa) exec = execucaoCalculo_(c); // a prévia não busca o INPC (o cálculo sai na hora de gerar)
  if (quais.indexOf('cobranca') >= 0) {
    var hojeC = hojeSP_();
    atrasadas = semCli ? [] : tabela_('Parcelas').linhas.filter(function (q) { return q.cliente_id === c.id && !q.pago_em && q.vencimento && q.vencimento < hojeC; })
      .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
    if (!atrasadas.length && !semCli) falhar('Este cliente não tem parcelas em atraso no Financeiro.');
    atrasadas.forEach(function (q) { totalAtraso += dinheiro_(q.valor); });
  }
  var subst = null;
  if (quais.indexOf('substabelecimento') >= 0) {
    subst = advogados_().filter(function (a) { return a.padrao === 'sim'; })[0] || advogados_()[0];
    if (subst.id === adv.id) falhar('No substabelecimento, escolha como advogado(a) quem vai RECEBER os poderes (não pode ser o(a) mesmo(a) advogado(a) padrão).');
  }
  var ativo = !proc || !proc.polo || /ativo|autor|requerente|exequente|reclamante|apelante|agravante|impetrante|embargante|recorrente|querelante/.test(normalizar_(proc.polo));
  var trabalhista = proc && /^TRT/.test(proc.tribunal || tribunalDoNumero_(numProc));

  var esc = escritorio_();
  var hoje = hojeSP_();
  var poderes = tipo && tipo.poderes ? tipo.poderes : '';
  var poderesGerais = poderesGeraisProcuracao_(tipo, false), poderesGeraisMenor = poderesGeraisProcuracao_(tipo, true);
  var nomeCli = String(c.nome).toUpperCase();
  var partesOrg = orgaoPartes_(proc && proc.orgao);
  var juizoInfo = { vara: String(d.vara || '').trim() || partesOrg.vara, comarca: String(d.comarca || '').trim() || partesOrg.cidade };
  juizoInfo.numero = (/(\d+)\s*[ªaº]?/.exec(juizoInfo.vara) || [])[1] ? (/(\d+)/.exec(juizoInfo.vara)[1] + 'ª') : '';
  var outra = contra ? contra.split(';')[0].trim().toUpperCase() : '__________';
  var valores = {
    '{{qualificacao_resto}}': qualificacaoResto_(c), '{{qualificacao_curta}}': qualificacaoResto_(c, false, true), '{{qualificacao_resto_sem_endereco}}': qualificacaoResto_(c, true), '{{advogado_qualificacao}}': qualificacaoAdvogadoResto_(adv), '{{advogado_oab_qualif}}': (adv.tratamento === 'advogado' ? 'advogado inscrito' : 'advogada inscrita') + ' na OAB/' + (adv.uf || 'SC') + ' sob o nº ' + adv.oab,
    '{{advogado_assinatura}}': nomeAssinatura_(adv.nome),
    '{{escritorio_qualificacao}}': 'sociedade de advogados inscrita no CNPJ sob o nº ' + esc.cnpj + ' e registrada na OAB/SC sob o nº ' + esc.oab + ', com sede na ' + esc.endereco,
    '{{juizo}}': numProc ? juizoTexto_(juizoInfo, proc, numProc) : '', '{{numero_processo}}': numProc,
    '{{rotulo_ativo}}': trabalhista ? 'Reclamante' : 'Requerente', '{{rotulo_passivo}}': trabalhista ? 'Reclamada' : 'Requerida',
    '{{parte_ativa}}': ativo ? nomeCli : outra, '{{parte_passiva}}': ativo ? outra : nomeCli,
    '{{procurador_tratamento}}': adv.tratamento === 'advogado' ? 'seu procurador' : 'sua procuradora',
    '{{substabelecente_nome}}': subst ? String(subst.nome).toUpperCase() : '', '{{substabelecente_qualificacao}}': subst ? qualificacaoAdvogadoResto_(subst) : '',
    '{{substabelecente_oab}}': subst ? oabTexto_(subst) : '',
    '{{referente_processo}}': numProc ? ' no processo nº ' + numProc : (tipo ? ' (' + tipo.nome.toLowerCase() + ')' : ''),
    '{{parcelas_atrasadas}}': atrasadas.map(function (q) { return (q.numero ? q.numero + 'ª parcela, ' : '') + 'vencida em ' + dataBR_(q.vencimento) + ', no valor de ' + reaisTxt_(q.valor); }).join('; ') + (atrasadas.length ? '.' : ''),
    '{{total_atraso}}': reaisTxt_(totalAtraso), '{{total_atraso_extenso}}': extenso_(totalAtraso),
    '{{escritorio_maiusc}}': String(esc.nome || '').toUpperCase(),
    '{{exec_juizo}}': 'AO JUÍZO DE DIREITO DA ___ VARA CÍVEL DA COMARCA DE ' + String(esc.foro || 'Tubarão/SC').toUpperCase(),
    '{{exec_data_contrato}}': exec && exec.dataContrato ? ' em ' + dataBR_(exec.dataContrato) : '',
    '{{exec_parcelas}}': exec ? exec.parcelasTxt : '', '{{exec_antecipadas}}': exec && exec.antecipadasTxt ? exec.antecipadasTxt : '§§REMOVER§§',
    '{{exec_encargos}}': exec ? exec.encargosTxt : '', '{{exec_demonstrativo}}': exec ? exec.demonstrativoTxt : '',
    '{{exec_data_calculo}}': exec ? dataBR_(exec.hoje) : '', '{{exec_total}}': exec ? reaisTxt_(exec.total) : '', '{{exec_total_extenso}}': exec ? extenso_(exec.total) : '',
    '{{exec_doc_notificacao}}': exec && exec.notificado ? 'comprovante da notificação de cobrança; ' : '',
    '{{qualificacao}}': qualificacao_(c), '{{qualificacao_sem_endereco}}': qualificacao_(c, true), '{{nome}}': String(c.nome).toUpperCase(),
    '{{prev_concessao}}': textoPrevConcessao_(d.prev || {}),
    '{{detalhes_peticao}}': detalhes || '[COMPLETAR: descreva aqui os fatos e o pedido específico deste caso]',
    '{{detalhes_ou_ato}}': detalhes ? 'de ' + detalhes : 'do(a) [COMPLETAR: despacho / decisão / documento] de [COMPLETAR: data/ID]',
    '{{detalhes_ou_calculos}}': detalhes ? '(' + detalhes + ')' : 'pelo [COMPLETAR: contador do Juízo / perito / parte contrária], no valor de R$ [COMPLETAR]',
    '{{endereco_atual}}': c.endereco ? [c.endereco, c.cidade && c.uf ? c.cidade + '/' + c.uf : c.cidade, c.cep ? 'CEP ' + c.cep : ''].filter(Boolean).join(', ') : '[COMPLETAR: endereço]',
    '{{telefone_atual}}': c.telefone ? ', telefone ' + c.telefone : '',
    '{{objeto}}': objeto, '{{objeto_prev}}': detalhes ? ', visando ' + detalhes : (numProc ? ', nos autos do processo nº ' + numProc : ''), '{{objeto_assessoria}}': detalhes ? 'Inclui ainda: ' + detalhes + '.' : '',
    '{{tipo_acao}}': tipo ? tipo.nome : '', '{{parte_contraria}}': contra, '{{poderes_especificos}}': poderes,
    '{{poderes_gerais}}': poderesGerais, '{{poderes_gerais_menor}}': poderesGeraisMenor,
    '{{clausula_honorarios}}': clausula, '{{advogado}}': qualificacaoAdvogado_(adv), '{{advogado_nome}}': String(adv.nome).toUpperCase(),
    '{{advogado_oab}}': oabTexto_(adv), '{{escritorio}}': esc.nome, '{{escritorio_endereco}}': esc.endereco,
    '{{escritorio_email}}': esc.email, '{{escritorio_telefone}}': esc.telefone, '{{foro}}': esc.foro,
    '{{cidade_assinatura}}': cidadeAssinatura_(d, c, esc), '{{data_extenso}}': porExtensoData_(hoje), '{{endereco_completo}}': enderecoCompleto_(c), '{{endereco_com_prep}}': comPreposicao_(enderecoCompleto_(c)),
    '{{valor}}': rec.valor ? reaisTxt_(rec.valor) : '', '{{valor_extenso}}': rec.valor ? extenso_(dinheiro_(rec.valor)) : '',
    '{{referente}}': String(rec.referente || '').trim() || 'honorários advocatícios',
    '{{cpf_cnpj}}': c.cpf_cnpj || '', '{{rg}}': c.rg || '', '{{endereco}}': c.endereco || '', '{{cidade}}': c.cidade || '', '{{uf}}': c.uf || '',
    '{{cep}}': c.cep || '', '{{telefone}}': c.telefone || '', '{{email}}': c.email || '', '{{estado_civil}}': c.estado_civil || '',
    '{{profissao}}': c.profissao || '', '{{representante}}': c.representante || '', '{{nascimento}}': dataBR_(c.nascimento || '')
  };
  var generos = { c: generoCliente_(c), adv: adv.tratamento === 'advogado' ? 'M' : 'F', sub: subst ? (subst.tratamento === 'advogado' ? 'M' : 'F') : '' };
  if (!semCli && c.tipo !== 'PJ' && !generos.c) faltando.push('sexo do cliente (os documentos saíram com "o(a)"; informe no cadastro)');
  var REMOVER = '§§REMOVER§§';
  var textoMenores = menores.length ? menoresTexto_(menores, c, generoCliente_(c), String(d.representacao || 'genitor')) : null;
  valores['{{escritorio_pix}}'] = esc.pix;
  valores['{{clausula_promissoria}}'] = temParcelasFixas
    ? 'Parágrafo segundo. O pagamento das parcelas é garantido por nota(s) promissória(s) emitida(s) pel{{c:o|a}} CONTRATANTE em favor da CONTRATADA, no valor e com o vencimento de cada parcela, as quais perderão a validade e serão devolvidas à medida que as parcelas forem quitadas.'
    : REMOVER;
  if (!valores['{{poderes_especificos}}']) valores['{{poderes_especificos}}'] = REMOVER;
  valores['{{clausula_promissoria_contrato}}'] = temParcelasFixas ? valores['{{clausula_promissoria}}'].replace('Parágrafo segundo. O pagamento das parcelas é garantido', '§ 4º As parcelas são garantidas').replace('as quais perderão a validade e serão devolvidas à medida que as parcelas forem quitadas', 'devolvidas à medida que forem quitadas') : REMOVER;
  if (textoMenores) {
    valores['{{rotulo_outorgantes}}'] = menores.length > 1 ? 'OUTORGANTES' : 'OUTORGANTE';
    valores['{{menores_qualificacao}}'] = textoMenores.qualificacao;
    valores['{{menores_representacao}}'] = textoMenores.representacao;
    valores['{{menores_assinatura}}'] = textoMenores.assinatura;
  }
  if (previa) marcarValoresPrevia_(valores, { semCli: semCli, cidadeEscolhida: !!String(d.cidade_assinatura || '').trim(), ativo: ativo, exec: quais.indexOf('execucao') >= 0, REMOVER: REMOVER });
  if (semCli) generos.c = '';
  return { c: c, semCli: semCli, adv: adv, tipo: tipo, numProc: numProc, proc: proc, contra: contra, f: f, faltando: faltando, avisos: avisos, notasP: notasP, menores: menores,
    esc: esc, hoje: hoje, nomeCli: nomeCli, juizoInfo: juizoInfo, outra: outra, ativo: ativo, valores: valores, generos: generos, REMOVER: REMOVER };
}

var SIGLAS_NOME = { ltda: 'LTDA', me: 'ME', epp: 'EPP', eireli: 'EIRELI', 'sa': 'SA', 's/a': 'S/A', 'mei': 'MEI', 'cia': 'Cia' };
var MINUSCULAS_NOME = { da: 1, de: 1, do: 1, das: 1, dos: 1, e: 1, di: 1, du: 1 };
function nomeProprio_(nome) {
  var t = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!t || t !== t.toUpperCase()) return t; // já veio com maiúsculas e minúsculas
  return t.toLowerCase().split(' ').map(function (w, i) {
    if (SIGLAS_NOME[w]) return SIGLAS_NOME[w];
    if (i > 0 && MINUSCULAS_NOME[w]) return w;
    return w.replace(/(^|[-'])(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
  }).join(' ');
}

var ETAPAS_TAREFA = ['afazer', 'fazendo', 'aguardando', 'revisar', 'protocolado', 'concluido']; // 8.11.2: "Aguardando cliente" (documento, assinatura, resposta)
var NOMES_ETAPA = { afazer: 'A fazer', fazendo: 'Fazendo', aguardando: 'Aguardando cliente', revisar: 'Pronto para revisar', protocolado: 'Feito / protocolado', concluido: 'OK da administração' };
var PESO_PRAZO = 6; // 8.92: pontos de um prazo processual entregue no prazo (antes 3)
/** 8.92 (modelo aprovado pela usuária em 12/12/2026, "como o Taskscore do ADVBOX"): cada TIPO de tarefa vale pontos (mais tempo e mais
 *  complexidade = mais pontos). Só conta a entrega no prazo; a tarefa que tem revisão só conta depois de aprovada. */
var PONTOS_TIPO = { peticao: 8, prazo: 6, audiencia: 5, extrajudicial: 4, protocolo: 3, documentos: 3, cliente: 2, financeiro: 2, administrativo: 1, outro: 1 };

function etapaDoPrazo_(z) {
  if (z.situacao === 'cumprido') return z.etapa === 'concluido' ? 'concluido' : 'protocolado';
  var e = z.etapa || 'afazer';
  return e === 'protocolado' || e === 'concluido' ? 'afazer' : e; // reaberto volta para "a fazer"
}

function nomesUsuarios_() {
  var m = {};
  usuarios_().forEach(function (u) { m[u.usuario] = u.nome || u.usuario; });
  return m;
}

/** Quem cuida do prazo quando ninguém foi escolhido: PJe (trabalhista) e eproc (cível/federal) têm cada um o seu responsável. */
/** 8.87 (pedido da usuária, 11/12/2026: "com quem está o processo" em Clientes): todo processo EM ANDAMENTO tem responsável. Sem um
 *  válido (vazio, o genérico "Advogado" ou pessoa desligada) → quem cuidou do último prazo do processo (advogada/administração ativa),
 *  senão "Quem faz o quê" da área (com 2+ pessoas, quem tem menos coisa aberta). Roda em toda rodada dos robôs do escritório. */
function responsavelPadrao_(proc, numero) {
  var sis = normalizar_((proc && proc.sistema) || '');
  var trib = (proc && proc.tribunal) || tribunalDoNumero_(numero);
  var pje = /pje/.test(sis) || (!/eproc/.test(sis) && (/^TRT|^TST/.test(trib || '') || /\.5\.\d{2}\.\d{4}$/.test(numero || '')));
  var r = quemDa_('prazo', proc && proc.area, numero) || config_(pje ? 'RESP_PJE' : 'RESP_EPROC') || config_('RESP_PADRAO') || '';
  return GENERICOS_DIST.indexOf(r) >= 0 ? (quemDa_('prazo', 'outros', numero) || '') : r; // 8.82: o usuário genérico não aparece para ninguém
}

function itemPrazo_(z, procs, nomesCli, hoje) {
  var p = procs[z.processo_id] || {};
  var etapa = etapaDoPrazo_(z);
  var fim = /protocolado|concluido/.test(etapa);
  var entregue = diaSP_(z.cumprido_em);
  return { tipo: 'prazo', id: z.id, titulo: z.descricao || 'Prazo', numero: z.numero, processo_id: z.processo_id,
    cliente: nomesCli[p.cliente_id] || p.cliente_nome || '', cliente_id: p.cliente_id || '', responsavel: z.responsavel || '',
    vence_em: z.fatal || '', etapa: etapa, peso: /^ato:/.test(z.observacoes || '') ? PONTOS_TIPO.audiencia : PESO_PRAZO, provisorio: /PROVISÓRIO/i.test(z.descricao || ''), categoria: /^ato:/.test(z.observacoes || '') ? 'audiencia' : 'prazo',
    atrasada: !fim && !!z.fatal && z.fatal < hoje, concluida_em: z.cumprido_em || '', concluida_por: z.cumprido_por || '',
    no_prazo: fim ? (!z.fatal || !entregue || entregue <= z.fatal) : null, situacao_prazo: z.situacao, resumo_ia: z.resumo_ia || '' };
}

function itemTarefa_(t, nomesCli, hoje, telCli) {
  var fim = /protocolado|concluido/.test(t.etapa);
  var entregue = diaSP_(t.concluida_em);
  var naRevisao = t.etapa === 'revisar' && !!t.concluida_em; // 8.92: feita e esperando quem revisa (não está atrasada para quem fez)
  var cat = categoriaTarefa_(t);
  return { tipo: 'tarefa', id: t.id, titulo: t.titulo, descricao: t.descricao, numero: t.numero, processo_id: t.processo_id,
    cliente: nomesCli[t.cliente_id] || '', cliente_id: t.cliente_id || '', responsavel: t.responsavel || '', vence_em: t.vence_em || '',
    etapa: t.etapa || 'afazer', peso: PONTOS_TIPO[cat] || 1, atrasada: !fim && !naRevisao && !!t.vence_em && t.vence_em < hoje,
    concluida_em: t.concluida_em || '', concluida_por: t.concluida_por || '', criado_por: t.criado_por || '', revisor: t.revisor || '',
    no_prazo: fim || naRevisao ? (!t.vence_em || !entregue || entregue <= t.vence_em) : null, historico: t.historico || '',
    prioridade: t.prioridade || 'normal', checklist: lerChecklist_(t.checklist), repetir: t.repetir || '', ok_por: t.ok_por || '', categoria: cat,
    inicial: /\[inicial:/.test(t.descricao || ''), ato: atoDaTarefa_(t.descricao), telefone: (telCli || {})[t.cliente_id] || '',
    acordo_proc: ((/\[acordotent:([^\]]+)\]/.exec(t.descricao || '') || [])[1]) || '',
    wa: ((/\[wa:([a-z]+)\]/.exec(t.descricao || '') || [])[1]) || (/\[inicial:/.test(t.descricao || '') ? 'inicial' : /\[protocolo:/.test(t.descricao || '') ? 'protocolo' : '') };
}
function atoDaTarefa_(desc) {
  var m = /\[ato:([a-z]+)\|(\d{4}-\d{2}-\d{2})\|([^|\]]*)\|([^\]]*)\]/.exec(desc || '');
  return m ? { tipo: m[1], data: m[2], hora: m[3], local: m[4].trim(), hoje: /\[avisodia\]/.test(desc || ''),
    quando: /\[avisodia\]/.test(desc || '') ? 'dia' : /\[avisovespera\]/.test(desc || '') ? 'vespera' : /\[avisonova\]/.test(desc || '') ? 'nova' : 'semana', lembrete: ((/\[lembrete:([^\]|]+)/.exec(desc || '') || [])[1]) || '' } : null;
}

function lerChecklist_(txt) {
  try { var a = JSON.parse(txt || '[]'); return Array.isArray(a) ? a.slice(0, 30).map(function (x) { return { t: String(x.t || '').slice(0, 140), ok: !!x.ok }; }) : []; } catch (e) { return []; }
}
var CATEGORIAS_TAREFA = ['cliente', 'peticao', 'protocolo', 'documentos', 'audiencia', 'prazo', 'extrajudicial', 'financeiro', 'administrativo', 'outro'];
function categoriaTarefa_(t) {
  if (CATEGORIAS_TAREFA.indexOf(t.categoria) >= 0) return t.categoria;
  var d = String(t.descricao || ''), x = String(t.titulo || '') + ' ' + d;
  if (/\[inicial:/.test(d)) return 'peticao';
  if (/^\s*protocol|\bprotocolar\b/i.test(String(t.titulo || ''))) return 'protocolo';
  if (/\[(lembrete|retomar|avaliacao|protocolo|wa):/.test(d) || /\b(avisar|ligar|whats|falar com|retornar|cliente: |lembrar o cliente|pedir avalia)/i.test(x)) return 'cliente';
  if (/\[(ato|agenda|horaato):/.test(d) || /audi[eê]ncia|per[ií]cia|testemunha/i.test(x)) return 'audiencia';
  if (/\[intim:/.test(d) || /intima[cç][aã]o|prazo/i.test(x)) return 'prazo';
  if (/\[(assinatura|assinar):/.test(d) || /procura[cç][aã]o|contrato|assinatura|documento|cadastro/i.test(x)) return 'documentos';
  if (/\[(valor|repasse|pix):/.test(d) || /alvar[aá]|rpv|precat|levantar|repassar|honor[aá]rio|cobran|pagamento|boleto/i.test(x)) return 'financeiro';
  if (/\[parado:/.test(d) || /peti[cç][aã]o|recurso|contesta|r[eé]plica|manifesta|impulso|embargos|c[aá]lculos?\b|quesitos/i.test(x)) return 'peticao';
  if (/protocol/i.test(x)) return 'protocolo';
  if (/extrajudicial|notifica[cç][aã]o|cart[oó]rio|inss|requerimento administrativo|acordo extra|negocia/i.test(x)) return 'extrajudicial';
  if (/\[google:|instagram|perfil do google|blog|sistema|planilha/i.test(x)) return 'administrativo';
  return 'outro';
}

/** Pontos e entregas por pessoa (tarefas e prazos concluídos no período). */
function pontosPorPessoa_(itens, desde, nomesU) {
  var porNome = {};
  Object.keys(nomesU).forEach(function (k) { porNome[normalizar_(nomesU[k])] = k; });
  var r = {};
  itens.forEach(function (x) {
    if (!x.concluida_em || x.concluida_em.slice(0, 10) < desde || x.etapa === 'revisar') return; // 8.92: na revisão ainda não pontua
    var quem = x.tipo === 'tarefa' ? (x.concluida_por || x.responsavel) : (x.responsavel || porNome[normalizar_(x.concluida_por)] || x.concluida_por);
    if (!quem) quem = '(sem responsável)';
    var p = r[quem] = r[quem] || { usuario: quem, nome: nomesU[quem] || quem, entregues: 0, no_prazo: 0, atrasadas: 0, pontos: 0, abertas: 0, vencidas: 0 };
    p.entregues++;
    if (x.no_prazo) { p.no_prazo++; p.pontos += x.peso; } else p.atrasadas++;
  });
  itens.forEach(function (x) {
    if (/protocolado|concluido/.test(x.etapa) || !x.responsavel) return;
    var p = r[x.responsavel] = r[x.responsavel] || { usuario: x.responsavel, nome: nomesU[x.responsavel] || x.responsavel, entregues: 0, no_prazo: 0, atrasadas: 0, pontos: 0, abertas: 0, vencidas: 0 };
    p.abertas++; if (x.atrasada) p.vencidas++;
  });
  return Object.keys(r).map(function (k) { return r[k]; }).sort(function (a, b) { return b.pontos - a.pontos || b.entregues - a.entregues; });
}

/** Para o Início: quantas tarefas e prazos estão com a pessoa e quantos atrasaram. */
function minhasTarefas_(u) {
  var hoje = hojeSP_(), r = { abertas: 0, atrasadas: 0 };
  try {
    tabela_('Prazos').linhas.forEach(function (z) {
      if (z.responsavel !== u.usuario || SITUACOES_ABERTAS.indexOf(z.situacao) < 0) return;
      r.abertas++; if (z.fatal && z.fatal < hoje) r.atrasadas++;
    });
    tabela_('Tarefas').linhas.forEach(function (t) {
      if (t.responsavel !== u.usuario || t.situacao === 'cancelada' || /protocolado|concluido/.test(t.etapa)) return;
      r.abertas++; if (t.vence_em && t.vence_em < hoje) r.atrasadas++;
    });
  } catch (e) { /* aba nova ainda não criada */ }
  return r;
}

function listarTarefas_(d, u) {
  var hoje = hojeSP_(), dias = Math.min(parseInt(d.dias, 10) || 30, 365), desde = somarDias_(hoje, -dias);
  var procs = {}, nomesCli = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  var telCli = {};
  tabela_('Clientes').linhas.forEach(function (c) { nomesCli[c.id] = c.nome; telCli[c.id] = c.telefone; });
  var itens = [];
  tabela_('Prazos').linhas.forEach(function (z) {
    if (z.situacao === 'cancelado') return;
    if (z.situacao === 'cumprido' && (z.cumprido_em || z.atualizado_em || '').slice(0, 10) < desde) return;
    if (SITUACOES_ABERTAS.indexOf(z.situacao) < 0 && z.situacao !== 'cumprido') return;
    itens.push(itemPrazo_(z, procs, nomesCli, hoje));
  });
  tabela_('Tarefas').linhas.forEach(function (t) {
    if (t.situacao === 'cancelada') return;
    if (checklistEtapa_(t) && !d.checklists) return; // 8.66: o checklist da etapa fica dentro do processo, não na lista de tarefas
    if (/protocolado|concluido/.test(t.etapa) && (t.concluida_em || '').slice(0, 10) < desde) return;
    itens.push(itemTarefa_(t, nomesCli, hoje, telCli));
  });
  itens.sort(function (a, b) { return (a.vence_em || '9999') < (b.vence_em || '9999') ? -1 : (a.vence_em || '9999') > (b.vence_em || '9999') ? 1 : 0; });
  var todos = !u.usuario || (PERFIS[u.perfil] && PERFIS[u.perfil].usuarios);
  // colaborador vê só o que é dele (o que pegou com "Eu faço" ou o que passaram para ele); a administração vê tudo
  // 8.92: e também o que a pessoa MANDOU para alguém ("Que eu mandei") e o que espera a revisão dela ("Para eu revisar")
  if (!todos) itens = itens.filter(function (x) { return x.responsavel === u.usuario || (x.tipo === 'tarefa' && (x.criado_por === u.usuario || x.revisor === u.usuario)); });
  var nomesU = nomesUsuarios_(), avisos = avisosMapa_();
  itens.forEach(function (x) { var av = x.tipo === 'tarefa' && avisos['tarefa:' + x.id]; if (av) { x.avisado_em = av.em; x.avisado_por = av.por; } });
  return {
    hoje: hoje, dias: dias, eu: u.usuario, etapas: ETAPAS_TAREFA.map(function (e) { return { id: e, nome: NOMES_ETAPA[e] }; }),
    usuarios: equipeTarefas_(), pontos_tipo: PONTOS_TIPO,
    itens: itens, todos: todos, pontos: pontosPorPessoa_(itens, desde, nomesU).filter(function (p) { return todos || p.usuario === u.usuario; }),
    responsaveis: { pje: config_('RESP_PJE') || '', eproc: config_('RESP_EPROC') || '', padrao: config_('RESP_PADRAO') || '', inicial: config_('RESP_INICIAL') || '',
      secretaria: config_('RESP_SECRETARIA') || '', secretaria_auto: respSecretaria_(), avaliacao: config_('LINK_AVALIACAO') || '' },
    link_avaliacao: config_('LINK_AVALIACAO') || LINK_AVALIACAO_PADRAO
  };
}

/** 8.92: a equipe para o quadro de Tarefas — perfil, se é da administração e a função lida em "Quem faz o quê" (áreas). */
function equipeTarefas_() {
  var dist = distribuicao_() || {}, areas = {}, secr = {};
  var NOME_AREA = { trabalhista: 'trabalhista', civel: 'cível', familia: 'família', previdenciario: 'previdenciário', criminal: 'criminal', outros: 'outras áreas' };
  ['prazo', 'inicial'].forEach(function (k) { var m = dist[k] || {}; Object.keys(m).forEach(function (a) { (m[a] || []).forEach(function (us) { (areas[us] = areas[us] || {})[NOME_AREA[a] || a] = 1; }); }); });
  (dist.secretaria || []).forEach(function (us) { secr[us] = 1; });
  return usuarios_().filter(function (x) { return x.ativo === 'sim' && GENERICOS_DIST.indexOf(x.usuario) < 0; }).map(function (x) {
    var p = PERFIS[x.perfil] || {}, ar = Object.keys(areas[x.usuario] || {});
    var funcao = p.usuarios ? 'Administração' : x.perfil === 'rh' ? 'RH · cobranças' : x.perfil === 'secretario' || secr[x.usuario] ? 'Secretaria' : (p.nome || 'Equipe');
    if (ar.length && !p.usuarios && x.perfil !== 'rh') funcao += ' · ' + ar.slice(0, 3).join(', ');
    return { usuario: x.usuario, nome: x.nome || x.usuario, perfil: x.perfil, adm: !!p.usuarios, funcao: funcao };
  });
}
/** 8.92: aviso de tarefa no chat da equipe, na conversa a dois (quem fez a ação → quem precisa saber). Nunca derruba a ação. */
var CATEGORIAS_DESPESA = ['Aluguel e condomínio', 'Salários e pró-labore', 'Impostos e taxas', 'Contador', 'Sistemas, internet e telefone',
  'Energia e água', 'Material de escritório', 'Marketing', 'OAB e anuidades', 'Custas processuais (adiantadas)', 'Perícias e diligências',
  'Deslocamento', 'Retirada / transferência para conta própria', 'A classificar', 'Outros'];

/* ---------- Organizar cadastros (8.7.0): processos sem cliente e cadastros para completar ---------- */
function organizarListar_(d) {
  var clientes = tabela_('Clientes').linhas, procs = tabela_('Processos').linhas, porNome = {};
  clientes.forEach(function (c) { var k = nomeComparavel_(c.nome); (porNome[k] = porNome[k] || []).push(c); });
  var partes = {};
  tabela_('Intimacoes').linhas.forEach(function (i) { if (i.partes_cliente && i.numero) (partes[i.numero] = partes[i.numero] || {})[i.partes_cliente.split(';')[0].trim()] = 1; });
  var sugestoesDe = function (nome) {
    var k = nomeComparavel_(nome), out = [], vistos = {};
    (porNome[k] || []).forEach(function (c) { if (!vistos[c.id]) { vistos[c.id] = 1; out.push({ id: c.id, nome: c.nome, motivo: 'mesmo nome' }); } });
    var p = k.split(' ').filter(function (w) { return w.length > 2; });
    if (p.length >= 2 && out.length < 3) clientes.forEach(function (c) {
      if (vistos[c.id] || out.length >= 4) return;
      var n = nomeComparavel_(c.nome).split(' ');
      var iguais = p.filter(function (w) { return n.indexOf(w) >= 0; }).length;
      if (n[0] === p[0] && iguais >= 2) { vistos[c.id] = 1; out.push({ id: c.id, nome: c.nome, motivo: 'nome parecido' }); }
    });
    return out;
  };
  var semCliente = procs.filter(function (p) { return !p.cliente_id && p.status !== 'arquivado'; }).map(function (p) {
    var nome = p.cliente_nome && !/a identificar|sigil|segredo/i.test(p.cliente_nome) ? p.cliente_nome : (Object.keys(partes[p.numero] || {})[0] || '');
    return { id: p.id, numero: p.numero, orgao: p.orgao || '', area: p.area || '', contra: p.parte_contraria || '', nome: nome, sigilo: /sigil|segredo/i.test(p.cliente_nome || ''),
      sugestoes: nome ? sugestoesDe(nome) : [] };
  }).sort(function (a, b) { return (b.sugestoes.length ? 1 : 0) - (a.sugestoes.length ? 1 : 0) || (b.nome ? 1 : 0) - (a.nome ? 1 : 0); });
  var ativos = {};
  procs.forEach(function (p) { if (p.cliente_id && p.status !== 'arquivado') ativos[p.cliente_id] = (ativos[p.cliente_id] || 0) + 1; });
  var CAMPOS = [['telefone', 'telefone'], ['cpf_cnpj', 'CPF'], ['endereco', 'endereço'], ['nascimento', 'data de nascimento'], ['email', 'e-mail']];
  var incompletos = clientes.filter(function (c) { return ativos[c.id] || /painel/.test(c.origem || ''); }).map(function (c) {
    var falta = CAMPOS.filter(function (f) { return !String(c[f[0]] || '').trim() && !(c.tipo === 'PJ' && f[0] === 'nascimento'); }).map(function (f) { return f[1]; });
    return falta.length ? { id: c.id, nome: c.nome, telefone: c.telefone || '', falta: falta, processos: ativos[c.id] || 0 } : null;
  }).filter(Boolean).sort(function (a, b) { return (a.telefone ? 1 : 0) - (b.telefone ? 1 : 0) || b.falta.length - a.falta.length || b.processos - a.processos; });
  // 8.82: "cliente do lado errado" — o levantamento dos procuradores (de qual parte a Dra. é ADVOGADA, lido nos textos e e-mails do tribunal)
  // não bate com o cliente do cadastro. Nada é trocado sozinho: a equipe confere e aperta "Trocar" ou "Está certo".
  var procur = {}; try { tabela_('Procuradores').linhas.forEach(function (x) { if (x.numero) procur[x.numero] = x; }); } catch (e) { procur = {}; }
  var cliId = {}; clientes.forEach(function (c) { cliId[c.id] = c; });
  var ok = {}; try { JSON.parse(config_('LADO_CONFERIDOS') || '[]').forEach(function (n) { ok[n] = 1; }); } catch (e) { ok = {}; }
  var bateN = function (a, b) { return nomeBateTexto_(a, b) || nomeBateTexto_(b, a); };
  var lado = procs.filter(function (p) { return p.status !== 'arquivado' && p.numero && procur[p.numero] && p.cliente_id && !ok[p.numero]; }).map(function (p) {
    var pr = procur[p.numero], c = cliId[p.cliente_id]; if (!c) return null;
    var nossos = String(pr.nome || '').split(' | ').filter(function (n) { return n && !/JULIAN MARCELINO|ARA[UÚ]JO (SOCIEDADE|ADVOCACIA)/i.test(n); });
    if (!nossos.length || nossos.some(function (n) { return bateN(c.nome, n); })) return null;
    return { id: p.id, numero: p.numero, area: p.area || '', orgao: p.orgao || '', cliente: c.nome, cliente_id: c.id, nossa: nossos[0], outras: nossos.slice(1), papel: pr.papel || '', polo: pr.polo || '',
      fonte: pr.fonte || '', sugestoes: sugestoesDe(nossos[0]) };
  }).filter(Boolean);
  return { semCliente: semCliente.slice(0, 400), totalSemCliente: semCliente.length, incompletos: incompletos.slice(0, 600), totalIncompletos: incompletos.length, lado: lado.slice(0, 300), totalLado: lado.length };
}
/** 8.82: "Está certo" — o cadastro está certo para este processo (não aparece mais em "cliente do lado errado"). */
function despesaPublica_(x, hoje, clientes) {
  var o = limpar_(x);
  o.valor_num = dinheiro_(x.valor);
  o.situacao_conta = x.situacao === 'cancelada' ? 'cancelada' : x.pago_em ? 'paga' : (x.vencimento && x.vencimento < hoje ? 'atrasada' : 'a pagar');
  o.cliente = (clientes[x.cliente_id] || {}).nome || '';
  return o;
}

/** Despesas mensais fixas: mantém as próximas geradas até 2 meses à frente. */
function estenderDespesas_() {
  var tab = tabela_('Despesas'), limite = somarDias_(hojeSP_(), 62), series = {};
  tab.linhas.forEach(function (x) {
    if (x.recorrente !== 'mensal' || !x.serie_id || x.situacao === 'cancelada') return;
    if (!series[x.serie_id] || x.vencimento > series[x.serie_id].vencimento) series[x.serie_id] = x;
  });
  var n = 0;
  Object.keys(series).forEach(function (k) {
    var ult = series[k], prox = mesSeguinte_(ult.vencimento, +ult.vencimento.slice(8, 10));
    for (var i = 0; i < 24 && prox <= limite; i++) {
      var agora = new Date().toISOString();
      inserirLinha_(tab, { id: novoId_('D'), descricao: ult.descricao, categoria: ult.categoria, valor: ult.valor, vencimento: prox, pago_em: '', valor_pago: '',
        forma: '', cliente_id: '', processo_id: '', reembolsavel: 'nao', reembolsado_em: '', recorrente: 'mensal', serie_id: k, situacao: 'ativa',
        observacoes: '', criado_em: agora, atualizado_em: agora, atualizado_por: 'sistema' });
      prox = mesSeguinte_(prox, +ult.vencimento.slice(8, 10)); n++;
    }
  });
  return n;
}

function mesesAtras_(hoje, n) {
  var a = +hoje.slice(0, 4), m = +hoje.slice(5, 7), r = [];
  for (var i = n - 1; i >= 0; i--) {
    var mm = m - i, aa = a;
    while (mm < 1) { mm += 12; aa--; }
    r.push(aa + '-' + ('0' + mm).slice(-2));
  }
  return r;
}
function mesesAFrente_(hoje, n) {
  var a = +hoje.slice(0, 4), m = +hoje.slice(5, 7), r = [];
  for (var i = 0; i < n; i++) {
    var mm = m + i, aa = a;
    while (mm > 12) { mm -= 12; aa++; }
    r.push(aa + '-' + ('0' + mm).slice(-2));
  }
  return r;
}

/** Entradas (parcelas recebidas) e saídas (despesas pagas) mês a mês. */
function fluxoMensal_(meses) {
  var r = {};
  meses.forEach(function (m) { r[m] = { mes: m, entradas: 0, saidas: 0, saldo: 0 }; });
  tabela_('Parcelas').linhas.forEach(function (p) {
    var k = (p.pago_em || '').slice(0, 7);
    if (r[k]) r[k].entradas += dinheiro_(p.valor_pago) || dinheiro_(p.valor);
  });
  tabela_('Despesas').linhas.forEach(function (x) {
    var k = (x.pago_em || '').slice(0, 7);
    if (r[k] && x.situacao !== 'cancelada') r[k].saidas += dinheiro_(x.valor_pago) || dinheiro_(x.valor);
  });
  return meses.map(function (m) {
    var o = r[m]; o.entradas = Math.round(o.entradas * 100) / 100; o.saidas = Math.round(o.saidas * 100) / 100;
    o.saldo = Math.round((o.entradas - o.saidas) * 100) / 100; return o;
  });
}

function caixa_(d) {
  comTrava_(function () { estenderDespesas_(); estenderMensais_(); });
  var hoje = hojeSP_(), clientes = mapaClientes_();
  var mes = /^\d{4}-\d{2}$/.test(d.mes || '') ? d.mes : hoje.slice(0, 7);
  var desp = tabela_('Despesas').linhas.filter(function (x) { return x.situacao !== 'cancelada'; }).map(function (x) { return despesaPublica_(x, hoje, clientes); });
  var em30 = somarDias_(hoje, 30);
  var abertas = desp.filter(function (x) { return !x.pago_em; });
  var futuro = mesesAFrente_(hoje, 3), prev = {};
  futuro.forEach(function (m) { prev[m] = { mes: m, entradas: 0, saidas: 0 }; });
  var hons = {};
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  tabela_('Parcelas').linhas.forEach(function (p) {
    var h = hons[p.honorario_id] || {};
    if (p.pago_em || ['cancelado', 'encerrado', 'quitado'].indexOf(h.situacao) >= 0) return;
    var k = (p.vencimento || '').slice(0, 7);
    if (prev[k]) prev[k].entradas += dinheiro_(p.valor) - dinheiro_(p.valor_pago);
  });
  abertas.forEach(function (x) { var k = x.vencimento.slice(0, 7); if (prev[k]) prev[k].saidas += x.valor_num; });
  var reemb = {};
  desp.forEach(function (x) {
    if (x.reembolsavel !== 'sim' || !x.pago_em || x.reembolsado_em) return;
    var g = reemb[x.cliente_id] = reemb[x.cliente_id] || { cliente_id: x.cliente_id, cliente: x.cliente, total: 0, itens: [] };
    g.total = Math.round((g.total + (dinheiro_(x.valor_pago) || x.valor_num)) * 100) / 100; g.itens.push(x);
  });
  var r2 = function (v) { return Math.round(v * 100) / 100; };
  var soma = function (l) { return r2(l.reduce(function (t, x) { return t + x.valor_num; }, 0)); };
  var atrasadas = abertas.filter(function (x) { return x.vencimento < hoje; }).sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  var proximas = abertas.filter(function (x) { return x.vencimento >= hoje && x.vencimento <= em30; }).sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  var doMes = desp.filter(function (x) { return x.vencimento.slice(0, 7) === mes || (x.pago_em || '').slice(0, 7) === mes; })
    .sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  var porCat = {};
  doMes.forEach(function (x) { porCat[x.categoria] = r2((porCat[x.categoria] || 0) + x.valor_num); });
  var fluxo = fluxoMensal_(mesesAtras_(hoje, 12));
  return {
    hoje: hoje, mes: mes, categorias: CATEGORIAS_DESPESA, fluxo: fluxo,
    previsao: futuro.map(function (m) { var o = prev[m]; o.entradas = r2(o.entradas); o.saidas = r2(o.saidas); o.saldo = r2(o.entradas - o.saidas); return o; }),
    atrasadas: atrasadas, proximas: proximas, doMes: doMes,
    porCategoria: Object.keys(porCat).map(function (k) { return { categoria: k, valor: porCat[k] }; }).sort(function (a, b) { return b.valor - a.valor; }),
    reembolsar: Object.keys(reemb).map(function (k) { return reemb[k]; }).sort(function (a, b) { return b.total - a.total; }),
    totais: { atrasado: soma(atrasadas), proximos30: soma(proximas), mesEntradas: (fluxo.filter(function (f) { return f.mes === mes; })[0] || {}).entradas || 0,
      mesSaidas: (fluxo.filter(function (f) { return f.mes === mes; })[0] || {}).saidas || 0 }
  };
}

/* ---------- Relatórios (administração) ---------- */

function relatorioGeral_(d) {
  var hoje = hojeSP_(), meses = mesesAtras_(hoje, 12), idx = {};
  meses.forEach(function (m, i) { idx[m] = i; });
  var serie = function () { return meses.map(function () { return 0; }); };
  var importado = /hist|GEA|carga|levantamento|planilha|importa/i;
  var clientesNovos = serie(), processosNovos = serie(), intimacoes = serie(), prazosEntregues = serie(), prazosNoPrazo = serie();
  var areasNovas = {};
  tabela_('Clientes').linhas.forEach(function (c) {
    var k = (c.criado_em || '').slice(0, 7);
    if (idx[k] !== undefined && !importado.test(c.origem || '') && !importado.test(c.atualizado_por || '')) clientesNovos[idx[k]]++;
  });
  var porArea = {}, porFase = {}, porTribunal = {};
  tabela_('Processos').linhas.forEach(function (p) {
    if (p.status !== 'arquivado') { porFase[p.fase || 'andamento'] = (porFase[p.fase || 'andamento'] || 0) + 1; var tb = p.tribunal || '—'; porTribunal[tb] = (porTribunal[tb] || 0) + 1; }
    var a = p.area || 'Sem área';
    var o = porArea[a] = porArea[a] || { area: a, ativos: 0, arquivados: 0 };
    if (p.status === 'arquivado') o.arquivados++; else o.ativos++;
    var k = (p.criado_em || '').slice(0, 7);
    if (idx[k] !== undefined && !importado.test(p.origem || '')) { processosNovos[idx[k]]++; areasNovas[a] = (areasNovas[a] || 0) + 1; }
  });
  tabela_('Intimacoes').linhas.forEach(function (i) { var k = (i.recebido_em || '').slice(0, 7); if (idx[k] !== undefined) intimacoes[idx[k]]++; });
  var abertosVencidos = 0;
  tabela_('Prazos').linhas.forEach(function (z) {
    if (z.situacao === 'cumprido') {
      var q = diaSP_(z.cumprido_em || z.atualizado_em), k = q.slice(0, 7);
      if (idx[k] !== undefined) { prazosEntregues[idx[k]]++; if (!z.fatal || q <= z.fatal) prazosNoPrazo[idx[k]]++; }
    } else if (SITUACOES_ABERTAS.indexOf(z.situacao) >= 0 && z.fatal && z.fatal < hoje) abertosVencidos++;
  });
  // 8.6.0 (pedido da usuária): o que fechamos (contrato assinado), clientes novos e processos finalizados — por mês e o do mês escolhido
  var mesSel = /^\d{4}-\d{2}$/.test(d.mes || '') ? d.mes : hoje.slice(0, 7);
  var nomes = {}, contratosFechados = serie(), processosFinalizados = serie(), doMes = { mes: mesSel, contratos: [], clientes: [], finalizados: [] };
  tabela_('Clientes').linhas.forEach(function (c) {
    nomes[c.id] = c.nome;
    if ((c.criado_em || '').slice(0, 7) === mesSel && !importado.test(c.origem || '') && !importado.test(c.atualizado_por || '') && !/revisão geral|processo \(/.test(c.origem || ''))
      doMes.clientes.push({ id: c.id, nome: c.nome, quando: diaSP_(c.criado_em), area: c.area || '', origem: c.origem || '' });
  });
  tabela_('Assinaturas').linhas.forEach(function (a) {
    if (a.situacao !== 'assinado' || !a.assinado_em) return;
    var k = diaSP_(a.assinado_em).slice(0, 7);
    if (idx[k] !== undefined) contratosFechados[idx[k]]++;
    if (k === mesSel) doMes.contratos.push({ cliente_id: a.cliente_id, nome: a.cliente_nome, quando: diaSP_(a.assinado_em), documentos: a.documentos, tipo_acao: (TIPOS_ACAO[a.tipo_acao] || {}).nome || '', por: a.assinado_por || '', processo_id: a.processo_id || '' });
  });
  tabela_('Processos').linhas.forEach(function (p) {
    if (p.status !== 'arquivado' && p.fase !== 'extinto') return;
    var q = diaSP_(p.ultimo_movimento_em || p.atualizado_em || ''), k = q.slice(0, 7);
    if (idx[k] !== undefined) processosFinalizados[idx[k]]++;
    if (k === mesSel) doMes.finalizados.push({ id: p.id, numero: p.numero, cliente: nomes[p.cliente_id] || (p.cliente_nome !== 'a identificar' ? p.cliente_nome : '') || '', area: p.area || '', quando: q, motivo: String(p.ultimo_movimento || '').slice(0, 80) });
  });
  ['contratos', 'clientes', 'finalizados'].forEach(function (k) { doMes[k].sort(function (a, b) { return a.quando < b.quando ? 1 : -1; }); });
  var ent = prazosEntregues.reduce(function (a, b) { return a + b; }, 0), np = prazosNoPrazo.reduce(function (a, b) { return a + b; }, 0);
  var t = listarTarefas_({ dias: Math.min(parseInt(d.dias, 10) || 90, 365) }, { usuario: '' });
  var fluxo = fluxoMensal_(meses);
  return {
    hoje: hoje, meses: meses, clientesNovos: clientesNovos, processosNovos: processosNovos, intimacoes: intimacoes,
    contratosFechados: contratosFechados, processosFinalizados: processosFinalizados, doMes: doMes,
    prazosEntregues: prazosEntregues, prazosNoPrazo: prazosNoPrazo, percentualNoPrazo: ent ? Math.round(np * 100 / ent) : null, prazosVencidosAbertos: abertosVencidos,
    porArea: Object.keys(porArea).map(function (k) { return porArea[k]; }).sort(function (a, b) { return b.ativos - a.ativos; }),
    porFase: porFase,
    porTribunal: Object.keys(porTribunal).map(function (k) { return { tribunal: k, n: porTribunal[k] }; }).sort(function (a, b) { return b.n - a.n; }),
    areasNovas: Object.keys(areasNovas).map(function (k) { return { area: k, n: areasNovas[k] }; }).sort(function (a, b) { return b.n - a.n; }),
    entradas: fluxo.map(function (f) { return f.entradas; }), saidas: fluxo.map(function (f) { return f.saidas; }),
    produtividade: t.pontos, diasProdutividade: t.dias
  };
}

/** Marca ou desmarca um item do checklist da tarefa. */
function meuPainel_(d, u) {
  var t = listarTarefas_({ dias: 7 }, u), hoje = hojeSP_();
  var minhas = t.itens.filter(function (x) { return x.responsavel === u.usuario && !/protocolado|concluido/.test(x.etapa); });
  var semana = relatorioSemana_({});
  var eu = semana.pessoas.filter(function (p) { return p.usuario === u.usuario; })[0] || { total: 0, grupos: {}, itens: [] };
  var posicao = semana.pessoas.filter(function (p) { return p.total; }).map(function (p) { return p.usuario; }).indexOf(u.usuario) + 1;
  var esperando = 0;
  try { var nomeEu = u.nome || u.usuario; esperando = aguardandoOk_().filter(function (x) { return x.por === nomeEu || x.por === u.usuario; }).length; } catch (e) { /* segue */ }
  var iniciais = tabela_('Processos').linhas.filter(function (p) { return p.fase === 'contratado' && p.status !== 'arquivado' && p.responsavel === u.usuario; }).length;
  return {
    minhas: minhas.slice(0, 150), abertas: minhas.length, atrasadas: minhas.filter(function (x) { return x.atrasada; }).length,
    hoje: minhas.filter(function (x) { return x.vence_em === hoje; }).length, iniciais: iniciais,
    semana: { inicio: semana.inicio, fim: semana.fim, total: eu.total, grupos: eu.grupos, itens: eu.itens.slice(0, 12), posicao: posicao, equipe: semana.pessoas.filter(function (p) { return p.total; }).length },
    categorias: semana.categorias, esperando: esperando
  };
}

/** "Eu faço": a pessoa pega o prazo, a intimação ou a petição inicial; aparece nas Tarefas dela. */
var RE_MOV_PURO_ = /documento sigiloso|juntad[ao]|disponibilizad|publicad[oa](\(a\))? o\(a\) intima|publica[cç][aã]o|decorrid[oa] (o )?prazo|decurso|mandado|dispon[ií]vel para download|conclus[oa]|remetid|remessa|recebid[oa]s? os autos|arquivad|desarquiv|redistribu|certid[aã]o|transitad|tr[aâ]nsito em julgado|baixa definitiva|retificad|alterad[ao] o (tipo|assunto|valor)|habilita[cç][aã]o|substabelec|guia|custas|dep[oó]sito|alvar[aá] (expedido|assinado)|devolvid[oa]s? (os autos|o mandado)/i;
function movimentoPuro_(i) {
  var t = String(i.movimento || '') + ' ' + String(i.evento || '');
  return !i.prazo_id && RE_MOV_PURO_.test(t) && !/audi[eê]ncia|per[ií]cia|intima[cç][aã]o (expedida|eletr[oô]nica)|expedid[oa]\(a\) intima|cita[cç][aã]o/i.test(t);
}
function roboExtrasAtualizar_() {
  var g = { tempoRobo: (function () { try { return tempoRoboHoje_(); } catch (e) { return null; } })(), alertas: (function () { try { return vigiaRobo_(false); } catch (e) { return []; } })(),
    ia: (function () { try { return !!chaveIA_(); } catch (e) { return false; } })() };
  var txt = JSON.stringify(g);
  try { if (txt !== config_('ROBO_EXTRAS')) setConfig_('ROBO_EXTRAS', txt, 'Estado do robô para as telas (atualizado sozinho de 10 em 10 min)'); } catch (eS) { /* tenta na próxima */ }
  return g;
}
/** 8.59: teste SEM senha — os endereços do PJe que listam os expedientes respondem aos servidores do Google? (do Supabase/Amazon dá
 *  "Request blocked" do CloudFront). Grava em Config PJE_ALCANCE: para cada endereço, o código HTTP e se veio a página de bloqueio. */
function tempoRoboHoje_() {
  try { var j = JSON.parse(PropertiesService.getScriptProperties().getProperty('TEMPO_ROBO') || '{}'); var porMin = function (o) { var r = {}; Object.keys(o || {}).forEach(function (k) { r[k] = Math.round(o[k] / 6000) / 10; }); return r; };
    return j.dia === hojeSP_() ? { min: Math.round(j.ms / 60000), vezes: j.n, ontem: j.ontem, por: porMin(j.por), porOntem: porMin(j.porOntem) } : { min: 0, vezes: 0, ontem: j.dia ? Math.round((j.ms || 0) / 60000) : null }; }
  catch (e) { return { min: 0, vezes: 0 }; }
}

/* 8.12: a aba Log guarda os últimos 180 dias; o resto vai para LogArquivo (nada se perde; a linha do tempo do processo lê as duas).
   Uma vez por dia, só quando o Log passa de 4.000 linhas. Assim os Relatórios não ficam lentos com o tempo. */
function diaMesNasc_(v) {
  v = String(v || '').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v); if (m) return m[2] + '-' + m[3];
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(v); if (m) return ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

/* ===================================================================================================================================
   8.85.0 Início do ADMINISTRADOR (protótipo v3 aprovado pela usuária em 11/12/2026): financeiro, equipe e rendimento, prazos.
   Só leitura (roda também no motor do navegador). Faixa de resumo, "Corrigir agora", dinheiro do mês, clientes e contratos
   (hoje/semana/mês), equipe por pessoa (prazos, petições iniciais, atendimentos, contratos, último acesso, com a lista de cada número).
   =================================================================================================================================== */
function inicioAdm_() {
  var hoje = hojeSP_(), mes = hoje.slice(0, 7), dow = new Date(hoje + 'T12:00:00Z').getUTCDay();
  var seg = somarDias_(hoje, -((dow + 6) % 7)), ontem = somarDias_(hoje, -1), sem7 = somarDias_(hoje, 7);
  var dia = function (iso) { return iso ? (/T/.test(iso) ? diaSP_(iso) : String(iso).slice(0, 10)) : ''; };
  var hora = function (iso) { return /T/.test(iso || '') ? Utilities.formatDate(new Date(iso), 'America/Sao_Paulo', 'dd/MM HH:mm') : dataBR_(String(iso || '').slice(0, 10)).slice(0, 5); };
  var periodo = function (d) { return { hoje: d === hoje, ontem: d === ontem, semana: d >= seg && d <= hoje, mes: d.slice(0, 7) === mes }; };
  var clientes = mapaClientes_(), procs = {}, hons = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var nomeCli = function (id) { return (clientes[id] || {}).nome || ''; };

  // ----- dinheiro -----
  var emAcao = clientesEmAcao_(hoje), din = { recebido: 0, previsto_aberto: 0, falta: 0, atraso: 0, atraso_clientes: 0, pix_entrou: 0, pix_conferir_mes: 0, pix_conferir: 0 }, cliAtr = {};
  tabela_('Parcelas').linhas.forEach(function (q) {
    var h = hons[q.honorario_id] || {};
    if (q.pago_em) { if (dia(q.pago_em).slice(0, 7) === mes) din.recebido += dinheiro_(q.valor_pago) || dinheiro_(q.valor); return; }
    if (HON_FORA.test(h.situacao || '') || /encerrado/.test(h.situacao || '')) return;
    var saldo = dinheiro_(q.valor) - dinheiro_(q.valor_pago);
    if (q.vencimento && q.vencimento.slice(0, 7) === mes) { din.previsto_aberto += saldo; if (q.vencimento >= hoje) din.falta += saldo; }
    if (situacaoParcela_(q, hoje) === 'atrasada' && !emAcao[q.cliente_id]) { din.atraso += saldo; cliAtr[q.cliente_id] = 1; }
  });
  din.atraso_clientes = Object.keys(cliAtr).length;
  tabela_('Pix').linhas.forEach(function (x) {
    var d = dia(x.recebido_em), v = dinheiro_(x.valor);
    if (d.slice(0, 7) === mes) { din.pix_entrou += v; if (x.situacao === 'a conferir') din.pix_conferir_mes += v; }
    if (x.situacao === 'a conferir') din.pix_conferir++;
  });
  ['recebido', 'previsto_aberto', 'falta', 'atraso', 'pix_entrou', 'pix_conferir_mes'].forEach(function (k) { din[k] = Math.round(din[k] * 100) / 100; });
  din.previsto = Math.round((din.recebido + din.previsto_aberto) * 100) / 100;

  // ----- clientes novos (cadastrados pelo painel) e contratos -----
  var importado = /hist|GEA|carga|levantamento|planilha|importa|processo|revis|organizar|rob[oô]|funil|djen|gmail/i;
  var cli = { hoje: 0, ontem: 0, semana: 0, mes: 0 }, ctr = { hoje: 0, ontem: 0, semana: 0, mes: 0, aguardando: 0, mes_chegaram_mes: 0, mes_antes: 0 }, novosMes = {};
  Object.keys(clientes).forEach(function (id) {
    var c = clientes[id]; if (!c.criado_em || importado.test(c.origem || '') || c.situacao === 'importado — conferir') return;
    var pr = periodo(dia(c.criado_em)); Object.keys(cli).forEach(function (k) { if (pr[k]) cli[k]++; });
    if (pr.mes) novosMes[id] = 1;
  });
  var assinouMes = {}, nao = { hoje: 0, ontem: 0, semana: 0, mes: 0 };
  tabela_('Assinaturas').linhas.forEach(function (a) {
    if (a.situacao === 'aguardando') { ctr.aguardando++; return; }
    if (/^(desistiu|não assinou)$/.test(a.situacao) && a.assinado_em) { var pn = periodo(dia(a.assinado_em)); Object.keys(nao).forEach(function (k) { if (pn[k]) nao[k]++; }); return; }
    if (a.situacao !== 'assinado' || !a.assinado_em) return;
    var pr = periodo(dia(a.assinado_em)); Object.keys(cli).forEach(function (k) { if (pr[k]) ctr[k]++; });
    if (pr.mes) { if (novosMes[a.cliente_id]) { ctr.mes_chegaram_mes++; assinouMes[a.cliente_id] = 1; } else ctr.mes_antes++; }
  });
  cli.mes_ja_assinaram = Object.keys(assinouMes).length; ctr.nao = nao;

  // ----- equipe -----
  var usuarios = tabela_('Usuarios').linhas.filter(function (x) { return x.ativo === 'sim' && x.perfil !== 'administrador' && GENERICOS_DIST.indexOf(x.usuario) < 0; });
  var ehDe = function (u, v) { v = normalizar_(v || '').trim(); return v && (v === normalizar_(u.usuario) || v === normalizar_(u.nome || '')); };
  var prazos = tabela_('Prazos').linhas, eq = {};
  usuarios.forEach(function (u) { eq[u.usuario] = { usuario: u.usuario, nome: u.nome || u.usuario, perfil: u.perfil, ultimo_acesso: u.ultimo_acesso || '',
    pz_abertos: 0, pz_vencidos: 0, pz_feitos: 0, pz_lista: [], ini_feitas: 0, ini_lista: [], ini_andamento: [], at: 0, at_lista: [], ctr: 0, ctr_lista: [] }; });
  var dono = function (v) { for (var k in eq) if (ehDe(usuarios.filter(function (u) { return u.usuario === k; })[0], v)) return eq[k]; return null; };
  var pz = { abertos: 0, hoje: 0, semana: 0, vencidos: 0, cumpridos_mes: 0, divergentes: 0 }, vencPor = {}, hojeSem = [];
  prazos.forEach(function (z) {
    var ato = /^ato:/i.test(z.observacoes || '');
    if (SITUACOES_ABERTAS.indexOf(z.situacao) >= 0) {
      if (ato) return;
      pz.abertos++;
      if (z.fatal === hoje) pz.hoje++;
      if (z.fatal && z.fatal >= hoje && z.fatal <= sem7) pz.semana++;
      if (filaPrazo_(z) === 'conferir' && /⚠ ATENÇÃO/.test(z.resumo_ia || '')) pz.divergentes++;
      var e = dono(z.responsavel);
      if (z.fatal && z.fatal < hoje) { pz.vencidos++; var r = (e && e.nome) || z.responsavel || 'sem responsável'; vencPor[r] = (vencPor[r] || 0) + 1; }
      if (e) { e.pz_abertos++; if (z.fatal && z.fatal < hoje) e.pz_vencidos++; }
      if (z.fatal && z.fatal <= somarDias_(hoje, 1) && z.fatal >= hoje) hojeSem.push(z);
      return;
    }
    if (z.situacao !== 'cumprido' || dia(z.cumprido_em).slice(0, 7) !== mes || ato) return;
    if (/vencido sem comprova|já aconteceu/i.test(z.cumprido_por || '')) return;
    pz.cumpridos_mes++;
    var d = dono(z.responsavel);
    if (d) { d.pz_feitos++; d.pz_lista.push({ quando: dia(z.cumprido_em), o_que: (z.numero ? z.numero.slice(0, 10) + ' · ' : '') + String(z.descricao || '').replace(/^ATO NÃO IDENTIFICADO \(PROVISÓRIO\):?\s*/i, '').slice(0, 60),
      quem: /^robô/i.test(z.cumprido_por || '') ? 'robô: ' + String(z.cumprido_por).replace(/^robô\s*\(?/i, '').replace(/\)$/, '').slice(0, 40) : ehDe(usuarios.filter(function (u) { return u.usuario === d.usuario; })[0], z.cumprido_por) ? '' : 'feito por ' + (z.cumprido_por || '') }); }
  });
  var iniMes = 0;
  Object.keys(procs).forEach(function (id) {
    var p = procs[id];
    if (p.inicial_feita_em && dia(p.inicial_feita_em).slice(0, 7) === mes) {
      iniMes++;
      var e = dono(p.inicial_feita_por);
      if (e) { e.ini_feitas++; e.ini_lista.push({ quando: hora(p.inicial_feita_em), o_que: p.cliente_nome || nomeCli(p.cliente_id) || 'cliente', quem: p.numero ? 'protocolada · ' + p.numero.slice(0, 12) : 'feita · falta protocolar' }); }
    }
    if (p.fase === 'contratado' && !p.numero && !p.inicial_feita_em && p.status !== 'arquivado') { var r = dono(p.responsavel); if (r) r.ini_andamento.push(p.cliente_nome || nomeCli(p.cliente_id) || 'cliente'); }
  });
  tabela_('Leads').linhas.forEach(function (l) {
    if (dia(l.criado_em).slice(0, 7) !== mes) return;
    var e = dono(l.responsavel); if (!e) return;
    e.at++; e.at_lista.push({ quando: hora(l.criado_em), o_que: l.nome || 'contato', quem: ((ETAPAS_CRM.filter(function (x) { return x[0] === l.etapa; })[0] || [])[1] || l.etapa || '') });
  });
  tabela_('Assinaturas').linhas.forEach(function (a) {
    if (a.situacao !== 'assinado' || dia(a.assinado_em).slice(0, 7) !== mes) return;
    var e = dono(a.gerado_por); if (!e) return;
    e.ctr++; e.ctr_lista.push({ quando: dia(a.assinado_em), o_que: a.cliente_nome || nomeCli(a.cliente_id) || 'cliente', quem: a.tipo_acao || '' });
  });
  var equipe = Object.keys(eq).map(function (k) { var e = eq[k];
    ['pz_lista', 'ini_lista', 'at_lista', 'ctr_lista'].forEach(function (c) { e[c].sort(function (a, b) { return a.quando < b.quando ? 1 : -1; }); e[c] = e[c].slice(0, 15); });
    e.ini_andamento = e.ini_andamento.slice(0, 15); return e; })
    .sort(function (a, b) { return (b.pz_abertos + b.at + b.ctr) - (a.pz_abertos + a.at + a.ctr); });

  // ----- audiências feitas no mês (agendas do Google de conciliação e instrução, pela cópia no banco) -----
  var aud = 0, vistos = {};
  tabela_('AgendaEventos').linhas.forEach(function (ev) {
    if (!/AUDI[ÊE]NCIA (CONCILIA|INSTRU)/i.test(ev.agenda || '')) return;
    var d = ev.dia || dia(ev.inicio); if (!d || d.slice(0, 7) !== mes || d > hoje) return;
    var k = (ev.ev_id || ev.titulo) + '|' + d; if (vistos[k]) return; vistos[k] = 1; aud++;
  });
  // ----- corrigir agora -----
  var corrigir = [], acesso = {};
  tabela_('Usuarios').linhas.forEach(function (x) { acesso[normalizar_(x.usuario)] = x; acesso[normalizar_(x.nome || '')] = x; });
  Object.keys(vencPor).sort(function (a, b) { return vencPor[b] - vencPor[a]; }).forEach(function (r) {
    corrigir.push({ tipo: 'prazo', titulo: vencPor[r] + ' prazo' + (vencPor[r] > 1 ? 's' : '') + ' vencido' + (vencPor[r] > 1 ? 's' : '') + ' sem "Feito" — ' + r,
      sub: 'Confira no tribunal se foi feito. Feito → "✓ Feito"; não precisa → "Não há prazo".', href: '#/prazos?ver=venc', botao: 'Ver os ' + vencPor[r] }); });
  if (pz.divergentes) corrigir.push({ tipo: 'prazo', titulo: pz.divergentes + ' prazo' + (pz.divergentes > 1 ? 's' : '') + ' em que a IA leu outro prazo', sub: 'O painel usa o mais curto. Confira no tribunal qual é a data certa.', href: '#/prazos?parte=conferir', botao: 'Conferir' });
  hojeSem.forEach(function (z) {
    var u = acesso[normalizar_(z.responsavel || '')], dias = u && u.ultimo_acesso ? Math.floor((Date.now() - new Date(u.ultimo_acesso).getTime()) / 86400000) : 99;
    if (z.responsavel && dias < 7) return;
    corrigir.push({ tipo: 'prazo', titulo: 'Prazo ' + (z.fatal === hoje ? 'de hoje' : 'de amanhã') + (z.responsavel ? ' com quem não entra no painel' : ' sem responsável'),
      sub: String(z.descricao || '').slice(0, 70) + (z.numero ? ' (' + z.numero.slice(0, 10) + ')' : '') + (z.responsavel ? ' — está com ' + z.responsavel + ', sem acesso há ' + dias + ' dias.' : ''), href: '#/prazo/' + z.id, botao: 'Abrir' });
  });
  var fechou = {}; tabela_('Assinaturas').linhas.forEach(function (a) { if (a.situacao === 'assinado' || /^(desistiu|não assinou)$/.test(a.situacao)) fechou[a.cliente_id] = 1; });
  var crmParado = tabela_('Leads').linhas.filter(function (l) { return l.cliente_id && fechou[l.cliente_id] && l.etapa !== 'ganho' && l.etapa !== 'perdido'; }).length;
  if (crmParado) corrigir.push({ tipo: 'sistema', titulo: 'CRM: ' + crmParado + ' cartão(ões) que já fecharam ou não fecharam e continuam no meio do funil', sub: 'O robô acerta a etapa na próxima rodada.', href: '#/crm', botao: 'Ver' });

  return { hoje: hoje, dinheiro: din, clientes: cli, contratos: ctr, equipe: equipe, prazos: pz, audiencias_mes: aud, iniciais_mes: iniMes, corrigir: corrigir.slice(0, 8) };
}

/* 8.85.0 Início do RH (cobranças), protótipo aprovado pela usuária em 11/12/2026: antes de cobrar (PIX que podem ser a parcela), vencem hoje,
   venceram ontem, atrasadas com os avisos já mandados (3 avisos sem resposta e sem pagamento → ação), ação de cobrança, lembrar antes,
   quem pagou no mês e PIX para conferir. Só leitura; valores por parcela (o RH não vê totais). */
function inicioRh_() {
  var hoje = hojeSP_(), ontem = somarDias_(hoje, -1), mes = hoje.slice(0, 7), ate = somarDias_(hoje, 7);
  var clientes = mapaClientes_(), hons = {}, emAcao = clientesEmAcao_(hoje), avisos = diasAvisoCobranca885_(), avs = avisosMapa_();
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var porH = {}; tabela_('Parcelas').linhas.forEach(function (q) { porH[q.honorario_id] = (porH[q.honorario_id] || 0) + 1; });
  var pagoDepois = {}, antiga = {};
  var parcelas = tabela_('Parcelas').linhas;
  parcelas.forEach(function (q) {
    if (q.pago_em) { var dp = diaSP_(q.pago_em) || String(q.pago_em).slice(0, 10); if (!pagoDepois[q.cliente_id] || dp > pagoDepois[q.cliente_id]) pagoDepois[q.cliente_id] = dp; return; }
    if (q.vencimento && q.vencimento < hoje && (!antiga[q.cliente_id] || q.vencimento < antiga[q.cliente_id])) antiga[q.cliente_id] = q.vencimento;
  });
  var avisosDe = function (cid) {
    var dias = Object.keys(avisos[cid] || {}).filter(function (d) { return !antiga[cid] || d >= antiga[cid]; }).sort();
    var resp = avs['acaocob:' + cid + ':respondeu'];
    return { n: dias.length, ultimo: dias[dias.length - 1] || '', pagou: !!(dias.length && pagoDepois[cid] && pagoDepois[cid] >= dias[0]), respondeu: resp && resp.em ? diaSP_(resp.em) : '' };
  };
  var out = { hoje: hoje, ontem: ontem, vencem_hoje: [], venceram_ontem: [], atrasadas: [], acao: [], proximas: [], pagos: [], pix: [] }, acaoCli = {};
  parcelas.forEach(function (q) {
    var h = hons[q.honorario_id] || {}, c = clientes[q.cliente_id] || {};
    var base = { id: q.id, cliente_id: q.cliente_id, cliente: c.nome || '', telefone: c.telefone || '', numero: q.numero, de: porH[q.honorario_id] || '', vencimento: q.vencimento, chave: 'cob:' + q.id,
      avisado_em: (avs['cob:' + q.id] || {}).em || '', avisado_por: (avs['cob:' + q.id] || {}).por || '' };
    if (q.pago_em) {
      if ((diaSP_(q.pago_em) || String(q.pago_em).slice(0, 10)).slice(0, 7) === mes) out.pagos.push(Object.assign(base, { valor: dinheiro_(q.valor_pago) || dinheiro_(q.valor), pago_em: diaSP_(q.pago_em) || String(q.pago_em).slice(0, 10), forma: q.forma || '', recibo: q.recibo_url || '' }));
      return;
    }
    if (HON_FORA.test(h.situacao || '') || /encerrado/.test(h.situacao || '') || !q.vencimento) return;
    base.valor = Math.round((dinheiro_(q.valor) - dinheiro_(q.valor_pago)) * 100) / 100;
    base.dias = q.vencimento < hoje ? diffDias_(hoje, q.vencimento) : 0;
    if (q.vencimento === hoje) out.vencem_hoje.push(base);
    else if (q.vencimento > hoje && q.vencimento <= ate) out.proximas.push(base);
    else if (q.vencimento < hoje) {
      if (emAcao[q.cliente_id]) { var g = acaoCli[q.cliente_id] = acaoCli[q.cliente_id] || { cliente_id: q.cliente_id, cliente: c.nome || '', telefone: c.telefone || '', parcelas: 0, valor: 0, mais_antiga: q.vencimento };
        g.parcelas++; g.valor = Math.round((g.valor + base.valor) * 100) / 100; if (q.vencimento < g.mais_antiga) g.mais_antiga = q.vencimento; return; }
      Object.assign(base, { avisos: avisosDe(q.cliente_id) });
      if (q.vencimento === ontem) out.venceram_ontem.push(base); else out.atrasadas.push(base);
    }
  });
  out.acao = Object.keys(acaoCli).map(function (k) { var g = acaoCli[k]; g.avisos = avisosDe(k); g.dias = diffDias_(hoje, g.mais_antiga); return g; }).sort(function (a, b) { return b.dias - a.dias; });
  out.atrasadas.sort(function (a, b) { return (b.avisos.n - a.avisos.n) || (b.dias - a.dias); });
  out.proximas.sort(function (a, b) { return a.vencimento < b.vencimento ? -1 : 1; });
  out.pagos.sort(function (a, b) { return a.pago_em < b.pago_em ? 1 : -1; }); out.pagos = out.pagos.slice(0, 30);
  var pq = {}; parcelas.forEach(function (q) { pq[q.id] = q; });
  tabela_('Pix').linhas.forEach(function (x) {
    if (x.situacao !== 'a conferir') return;
    var sq = x.sugestao && pq[x.sugestao], c = clientes[(sq && sq.cliente_id) || x.cliente_id] || {};
    out.pix.push({ id: x.id, recebido_em: diaSP_(x.recebido_em) || String(x.recebido_em).slice(0, 10), valor: dinheiro_(x.valor), pagador: x.pagador || '', motivo: x.motivo || '',
      cliente_id: c.id || '', cliente: c.nome || '', sugestao: sq && !sq.pago_em ? { id: sq.id, numero: sq.numero, valor: dinheiro_(sq.valor), vencimento: sq.vencimento } : null });
  });
  out.pix.sort(function (a, b) { return (!!b.sugestao - !!a.sugestao) || (a.recebido_em < b.recebido_em ? 1 : -1); });
  return out;
}

function inicioExtras_(d, u) {
  var hoje = hojeSP_(), ate = somarDias_(hoje, 7), pf = PERFIS[u.perfil];
  var clis = {}, procs = {};
  tabela_('Clientes').linhas.forEach(function (c) { clis[c.id] = c; });
  tabela_('Processos').linhas.forEach(function (p) { if (p.numero) procs[p.numero] = p; });
  // audiências e perícias de hoje e dos próximos 7 dias: os três avisos (1 semana, véspera, dia) — 8.21
  var audLonge = audienciasLista_(90), audiencias = audLonge.filter(function (a) { return a.data <= ate; }).slice(0, 40);
  var audNovas = audLonge.filter(function (a) { return a.devido === 'nova'; }).slice(0, 30), audSemData = atosSemData_().slice(0, 30);
  // aniversariantes de hoje
  var dm = hoje.slice(5), avisos = avisosMapa_();
  var aniversarios = Object.keys(clis).map(function (k) { return clis[k]; })
    .filter(function (c) { return diaMesNasc_(c.nascimento) === dm; })
    .map(function (c) { var a = /^(\d{4})/.exec(String(c.nascimento)) || /(\d{4})$/.exec(String(c.nascimento)), ch = 'niver:' + c.id + ':' + hoje.slice(0, 4), av = avisos[ch] || {};
      return { id: c.id, nome: c.nome, telefone: c.telefone || '', idade: a ? (+hoje.slice(0, 4) - +a[1]) : null, chave: ch, avisado_em: av.em || '', avisado_por: av.por || '' }; });
  // cobranças do dia: parcelas que vencem hoje e as atrasadas (até 30), para a secretaria cobrar no WhatsApp
  var cobrancas = [];
  if (pf.financeiro || u.perfil === 'secretario') {
    var hons = {};
    tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
    var verValor = !!pf.financeiro;
    var emAcaoIni = clientesEmAcao_(hoje);
    cobrancas = tabela_('Parcelas').linhas.filter(function (q) { return !q.pago_em && q.vencimento && q.vencimento <= hoje && !emAcaoIni[q.cliente_id] && !HON_FORA.test((hons[q.honorario_id] || {}).situacao || ''); })
      .sort(function (a, b) { return a.vencimento < b.vencimento ? 1 : -1; })
      .map(function (q) { var c = clis[q.cliente_id] || {}, h = hons[q.honorario_id] || {};
        return { id: q.id, cliente_id: q.cliente_id, cliente: c.nome || '', telefone: c.telefone || '', vencimento: q.vencimento, numero: q.numero, honorario: h.descricao || '',
          dias: diffDias_(hoje, q.vencimento), valor: verValor ? q.valor : null, mensagem_em: q.mensagem_em || '',
          chave: 'cob:' + q.id, avisado_em: (avisos['cob:' + q.id] || {}).em || '', avisado_por: (avisos['cob:' + q.id] || {}).por || '' }; })
      .filter(function (x) { return x.cliente && x.dias <= 90; })
      .sort(function (a, b) { return (a.dias === 0 ? -1 : 0) - (b.dias === 0 ? -1 : 0) || a.dias - b.dias; }).slice(0, 30);
  }
  var audRes = []; try { audRes = audienciasResultados_(hoje, 14, clis, procs); } catch (eR) { audRes = []; }
  return { audiencias: audiencias, audNovas: audNovas, audSemData: audSemData, aniversarios: aniversarios, cobrancas: cobrancas, hoje: hoje, esperando: esperandoMuito_(hoje, clis), audResultados: audRes };
}
/** 8.62 (pedido da usuária: "quando tiver audiência, deixar no Início FIXO se fechou ou não — principalmente no perfil da secretaria e do RH"):
 *  audiências (conciliação e instrução) de HOJE e dos últimos N dias com o resultado anotado: acordo fechado (valor, parcelas, quem paga),
 *  sem acordo (proposta), redesignada, não aconteceu — ou "falta anotar". Perícias ficam de fora. */
function audienciasResultados_(hoje, dias, clis, procs) {
  var fichas = fichasAtos_(), nomes = { acordo: 'Fechou acordo', sem_acordo: 'Não fechou acordo', redesignada: 'Redesignada', nao_houve: 'Não aconteceu', realizada: 'Realizada', ok_auto: 'OK (sem anotação em 5 dias)' };
  return atosDaAgenda_(somarDias_(hoje, -dias), hoje, tabela_('Eventos')).filter(function (a) { return a.tipo !== 'pericia'; }).map(function (a) {
    var f = fichaDoAto_(fichas, a) || {}, ac = jsonAto_(f.acordo), pr = jsonAto_(f.preparo), p = procs[a.numero] || {}, c = clis[p.cliente_id] || {};
    var r = ac.resultado || pr.resultado || '';
    return { data: a.data, hora: a.hora || '', tipo: a.tipo, numero: a.numero, cliente: c.nome || (p.cliente_nome !== 'a identificar' ? p.cliente_nome : '') || '', cliente_id: c.id || '', processo_id: p.id || '',
      resultado: r, resultado_nome: r ? nomes[r] || r : '', valor: ac.valor_fechado || '', parcelas: ac.parcelas_acordo || '', primeiro: ac.primeiro || '', empresa: ac.empresa || p.parte_contraria || '',
      proposta: ac.proposta || '', obs: String(ac.resultado_obs || pr.resultado_obs || '').slice(0, 200), pedir: ac.pedir || '' };
  }).sort(function (x, y) { return (y.data + y.hora) < (x.data + x.hora) ? -1 : 1; }).slice(0, 30);
}
/** 8.42 (pedido da usuária: "quem ainda não fechou e já faz tempo, ou está com a petição há muito tempo sem fazer — no Início de todos"):
 *  (1) procuração/contrato enviados e AINDA aguardando assinatura há 7+ dias; (2) petição inicial sem número há 10+ dias (processo ativo
 *  na etapa Petição inicial). Mais antigos primeiro. Só nomes, dias e quem cuida (nada de valores). */
var ESPERA_ASSIN_DIAS = 7, ESPERA_INICIAL_DIAS = 10;
function esperandoMuito_(hoje, clis) {
  var dias = function (iso) { return iso ? diffDias_(hoje, diaSP_(iso)) : 0; }, assin = [], iniciais = [];
  tabela_('Assinaturas').linhas.forEach(function (a) {
    if (a.situacao !== 'aguardando' || !a.gerado_em) return;
    var n = dias(a.gerado_em); if (n < ESPERA_ASSIN_DIAS) return;
    var c = clis[a.cliente_id] || {};
    assin.push({ cliente_id: a.cliente_id, cliente: c.nome || a.cliente_nome || '', telefone: c.telefone || '', dias: n, desde: String(a.gerado_em).slice(0, 10), por: a.gerado_por || '', documentos: String(a.documentos || '').slice(0, 90) });
  });
  var tarefasIni = {};
  tabela_('Tarefas').linhas.forEach(function (t) { var m = /\[inicial:([^\]]+)\]/.exec(t.descricao || ''); if (m && abertaT_(t)) tarefasIni[m[1]] = t; });
  var semDocs = [];
  tabela_('Processos').linhas.forEach(function (p) {
    if (p.numero || p.status === 'arquivado' || p.fase !== 'contratado') return;
    if (p.docs_ok !== 'sim' && !p.inicial_feita_em) { var cd = clis[p.cliente_id] || {}; semDocs.push({ processo_id: p.id, cliente_id: p.cliente_id, cliente: cd.nome || p.cliente_nome || '', telefone: cd.telefone || '', area: p.area || '', dias: dias(p.criado_em), desde: String(p.criado_em || '').slice(0, 10), marcado: p.docs_ok === 'nao', responsavel: p.responsavel || '' }); }
    var n = dias(p.criado_em); if (n < ESPERA_INICIAL_DIAS) return;
    var c = clis[p.cliente_id] || {}, t = tarefasIni[p.id];
    iniciais.push({ processo_id: p.id, cliente_id: p.cliente_id, cliente: c.nome || p.cliente_nome || '', area: p.area || '', dias: n, desde: String(p.criado_em).slice(0, 10),
      responsavel: p.responsavel || (t && t.responsavel) || '', tarefa_id: t ? t.id : '' });
  });
  var ord = function (a, b) { return b.dias - a.dias; };
  return { assinatura: assin.sort(ord).slice(0, 40), iniciais: iniciais.sort(ord).slice(0, 40), semDocs: semDocs.sort(ord).slice(0, 40), assinDias: ESPERA_ASSIN_DIAS, inicialDias: ESPERA_INICIAL_DIAS };
}

/** "Avisei o cliente" da audiência (quando = semana | vespera | dia): fica marcado na ficha (e em Eventos) e fecha a tarefa do aviso. */
function intimacoesDoPrazo_(tabI, z) {
  return tabI.linhas.filter(function (i) { return (z.intimacao_id && i.id === z.intimacao_id) || (i.prazo_id && i.prazo_id === z.id); });
}

/** Quem trabalha no escritório (para escolher quem fez). */
function listarEquipe_() {
  return usuarios_().filter(function (x) { return x.ativo === 'sim'; })
    .map(function (x) { return { usuario: x.usuario, nome: x.nome || x.usuario, perfil: x.perfil }; })
    .sort(function (a, b) { return a.nome < b.nome ? -1 : 1; });
}

/* ---------- 8.39 Chat da equipe (pedido da usuária: "tipo um WhatsApp, só que mais fácil") ----------
   Aba Chat: sala "geral" (todo mundo) ou "dm:<usuário>|<usuário>" (conversa a dois, nomes em ordem). Cada um só vê a geral e as
   conversas de que participa (conferido no servidor). ChatLidos guarda até onde cada pessoa leu cada sala (não lidas = mensagens dos
   outros depois disso). O navegador pergunta de 15 em 15 s ao banco se há novidade (painel_chat_ping, consulta pequena) e só então
   busca as mensagens. Nada vai para a IA nem para fora do painel. */
function chatRobo_(texto) {
  try { inserirLinha_(tabela_('Chat'), { id: 'M' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), sala: 'geral', de: 'robô', texto: String(texto).slice(0, 1200), em: new Date().toISOString(), apagado: '' }); return true; }
  catch (e) { return false; }
}
function aguardandoOk_() {
  var procs = {}, nomes = {};
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  tabela_('Clientes').linhas.forEach(function (c) { nomes[c.id] = c.nome; });
  var cliDe = function (pid, numero) { var p = procs[pid] || {}; return nomes[p.cliente_id] || (p.cliente_nome && p.cliente_nome !== 'a identificar' ? p.cliente_nome : '') || ''; };
  var desde = new Date(Date.now() - 90 * 86400000).toISOString(), itens = [], prazoAguarda = {};
  tabela_('Prazos').linhas.forEach(function (z) {
    if (z.situacao !== 'cumprido' || z.ok_em || z.etapa === 'concluido' || (z.cumprido_em || '') < desde) return;
    prazoAguarda[z.id] = 1;
    itens.push({ tipo: 'prazo', id: z.id, titulo: z.descricao || 'Prazo', numero: z.numero, cliente: cliDe(z.processo_id), por: z.cumprido_por, em: z.cumprido_em, fatal: z.fatal,
      no_prazo: !z.fatal || diaSP_(z.cumprido_em) <= z.fatal, link: '#/prazo/' + z.id });
  });
  tabela_('Intimacoes').linhas.forEach(function (i) {
    if (!i.terminada_por || i.ok_em || (i.terminada_em || '') < desde || prazoAguarda[i.prazo_id]) return;
    itens.push({ tipo: 'intimacao', id: i.id, titulo: i.movimento || 'Intimação', numero: i.numero, cliente: cliDe(i.processo_id), por: i.terminada_por, em: i.terminada_em, link: '#/prazos#intimacoes' });
  });
  var us = {}, admUs = {}; usuarios_().forEach(function (x) { us[x.usuario] = x.nome || x.usuario; if ((PERFIS[x.perfil] || {}).usuarios) admUs[x.usuario] = 1; });
  tabela_('Tarefas').linhas.forEach(function (t) {
    var m = /\[inicial:([^\]]+)\]/.exec(t.descricao || '');
    // 8.92: tarefa feita esperando a revisão da administração (ou sem revisor)
    if (!m && t.etapa === 'revisar' && t.concluida_em && !t.ok_em && t.situacao !== 'cancelada' && (!t.revisor || admUs[t.revisor]) && (t.concluida_em || '') >= desde) {
      itens.push({ tipo: 'tarefa', id: t.id, titulo: t.titulo, numero: t.numero || '', cliente: nomes[t.cliente_id] || '', por: us[t.concluida_por] || t.concluida_por, em: t.concluida_em,
        fatal: t.vence_em, no_prazo: !t.vence_em || diaSP_(t.concluida_em) <= t.vence_em, link: '#/tarefas?aba=revisar', revisor: us[t.revisor] || '' });
      return;
    }
    if (!m && /\[intim:/.test(t.descricao || '')) return; // conta pela própria intimação
    if (!m && t.concluida_em && t.etapa === 'protocolado' && !t.ok_em && t.situacao !== 'cancelada' && (t.concluida_em || '') >= desde) {
      itens.push({ tipo: 'tarefa', id: t.id, titulo: t.titulo, numero: t.numero || '', cliente: nomes[t.cliente_id] || '', por: us[t.concluida_por] || t.concluida_por, em: t.concluida_em,
        fatal: t.vence_em, no_prazo: !t.vence_em || diaSP_(t.concluida_em) <= t.vence_em, link: '#/tarefas?quem=todos' });
      return;
    }
    if (!m || !t.concluida_em || t.etapa === 'concluido' || (t.concluida_em || '') < desde) return;
    var p = procs[m[1]] || {};
    itens.push({ tipo: 'inicial', id: m[1], tarefa_id: t.id, titulo: t.titulo, numero: p.numero || '', cliente: nomes[p.cliente_id] || '', por: us[t.concluida_por] || t.concluida_por, em: t.concluida_em, link: '#/processo/' + m[1] });
  });
  return itens.sort(function (a, b) { return a.em < b.em ? 1 : -1; });
}

/** OK final da administração. */
function linhaDoTempo_(d, u) {
  var p = tabela_('Processos').linhas.filter(function (x) { return x.id === d.id; })[0];
  if (!p) throw falha_('Processo não encontrado.');
  var itens = [], add = function (quando, tipo, titulo, detalhe, link) { if (quando) itens.push({ quando: String(quando), tipo: tipo, titulo: String(titulo || '').slice(0, 200), detalhe: String(detalhe || '').slice(0, 300), link: link || '' }); };
  try { (JSON.parse(p.andamentos || '[]') || []).forEach(function (a) { add(a.d, 'andamento', a.n, a.c || '', ''); }); } catch (e) { /* "-" */ }
  tabela_('Intimacoes').linhas.forEach(function (i) {
    if (i.processo_id !== p.id && (!p.numero || i.numero !== p.numero)) return;
    add(i.recebido_em, 'intimacao', i.movimento, i.resumo_ia || '', '#/prazos#intimacoes');
  });
  tabela_('Prazos').linhas.forEach(function (z) {
    if (z.processo_id !== p.id && (!p.numero || z.numero !== p.numero)) return;
    var ato = /^ato:/.test(z.observacoes || '');
    add(ato ? z.fatal + 'T12:00:00.000Z' : z.criado_em, ato ? 'ato' : 'prazo', z.descricao, (ato ? '' : 'fatal ' + dataBR_(z.fatal) + ' · ') + z.situacao + (z.cumprido_por ? ' por ' + z.cumprido_por : ''), '#/prazo/' + z.id);
  });
  tabela_('Tarefas').linhas.forEach(function (t) {
    if (t.processo_id !== p.id) return;
    add(t.concluida_em || t.criado_em, 'tarefa', t.titulo, t.concluida_em ? 'feita' + (t.concluida_por ? ' por ' + t.concluida_por : '') : 'em aberto', '#/tarefas');
  });
  if (p.cliente_id) tabela_('Log').linhas.concat(tabela_('LogArquivo').linhas).forEach(function (l) {
    if (/documentos gerados|documentos assinados|whatsapp ao cliente/.test(l.acao) && String(l.detalhe || '').indexOf(p.cliente_id) >= 0) add(l.quando, 'documento', l.acao, String(l.detalhe || '').replace(p.cliente_id, '').trim(), '');
  });
  itens.sort(function (a, b) { return a.quando < b.quando ? 1 : -1; });
  return { itens: itens.slice(0, 200), total: itens.length };
}

/** 8.7.0: "Resumir o processo com IA" — como está o caso, em linguagem simples (para o cliente) e o que fazer (para a equipe). Nunca muda prazo. */
function avisosMapa_() {
  var m = {};
  tabela_('Avisos').linhas.forEach(function (r) { if (r.chave) m[r.chave] = { em: r.em, por: r.por, ref: r.ref || '', tipo: r.tipo || '' }; });
  return m;
}

var CATEGORIAS_LOG = [
  ['intimacoes', 'Intimações conferidas', /^intimação terminada$/],
  ['prazos', 'Prazos conferidos (feitos)', /^prazo (cumprido)$|^prazo: (Protocolado|Conferido e concluído)/],
  ['conferidos', 'Datas de prazo confirmadas', /^prazo conferido$/],
  ['prazos_novos', 'Prazos lançados ou corrigidos', /^prazo (criado|alterado)$/],
  ['iniciais', 'Petições iniciais feitas', /^petição inicial feita$/],
  ['tarefas', 'Tarefas feitas', /^tarefa: /],
  ['oks', 'OK do administrador', /^ok do administrador$/],
  ['whatsapp', 'Clientes avisados no WhatsApp', /^whatsapp ao cliente$/],
  ['agenda', 'Audiências, perícias e compromissos na agenda', /^(ato na agenda|compromisso criado)$/],
  ['clientes', 'Clientes cadastrados ou atualizados', /^(cliente criado|cliente alterado|observação no cliente)$/],
  ['processos', 'Processos cadastrados, atualizados ou que mudaram de etapa', /^(processo criado|processo alterado|processo etapa)$/],
  ['documentos', 'Documentos gerados', /^documentos gerados$/],
  ['financeiro', 'Financeiro (parcelas, honorários, despesas)', /^(parcela paga|parcela criada|parcela alterada|honorário criado|honorário alterado|despesa lançada|despesa alterada|alvará lançado|cobrança: )/]
];

/** Relatório da semana (segunda a domingo): o que cada usuário fez, pelo registro do painel. */
function relatorioSemana_(d) {
  var hoje = hojeSP_();
  var ref = /^\d{4}-\d{2}-\d{2}$/.test(d.inicio || '') ? d.inicio : hoje;
  var mes = d.periodo === 'mes', diaSo = d.periodo === 'dia'; // 8.42: relatório DIÁRIO (pedido da usuária), além de semana e mês
  var dow = new Date(ref + 'T12:00:00Z').getUTCDay();
  var ini = diaSo ? ref : mes ? ref.slice(0, 8) + '01' : somarDias_(ref, -((dow + 6) % 7));
  var fim = diaSo ? ref : mes ? somarDias_(somarDias_(ini, 32).slice(0, 8) + '01', -1) : somarDias_(ini, 6);
  var usuarios = {};
  usuarios_().forEach(function (x) { usuarios[x.usuario] = x; });
  var pessoas = {};
  var vals = ultimasLinhasLog_(30000); // 8.31: da planilha ou do banco
  vals.forEach(function (v) {
    var dia = diaSP_(v[0]);
    if (!dia || dia < ini || dia > fim) return;
    var quem = v[1], acao = v[2];
    if (!usuarios[quem]) return; // robô, sistema, site
    var cat = null;
    CATEGORIAS_LOG.some(function (c) { if (c[2].test(acao)) { cat = c; return true; } return false; });
    if (!cat) return;
    var pss = pessoas[quem] = pessoas[quem] || { usuario: quem, nome: usuarios[quem].nome || quem, perfil: usuarios[quem].perfil, total: 0, grupos: {}, itens: [] };
    pss.total++;
    pss.grupos[cat[0]] = (pss.grupos[cat[0]] || 0) + 1;
    var det = String(v[3] || '').replace(/\b[A-Z][0-9a-f]{10}\b\s*/g, '').trim();
    if (pss.itens.length < 300) pss.itens.push({ quando: v[0], cat: cat[0], acao: acao, texto: det.slice(0, 160) });
  });
  // quem não fez nada também aparece (ativos)
  Object.keys(usuarios).forEach(function (k) {
    var x = usuarios[k];
    if (x.ativo === 'sim' && !pessoas[k]) pessoas[k] = { usuario: k, nome: x.nome || k, perfil: x.perfil, total: 0, grupos: {}, itens: [] };
  });
  var lista = Object.keys(pessoas).map(function (k) { var x = pessoas[k]; x.itens.sort(function (a, b) { return a.quando < b.quando ? 1 : -1; }); return x; })
    .sort(function (a, b) { return b.total - a.total || (a.nome < b.nome ? -1 : 1); });
  var ant = diaSo ? somarDias_(ini, -1) : mes ? somarDias_(ini, -1).slice(0, 8) + '01' : somarDias_(ini, -7), prox = diaSo ? somarDias_(ini, 1) : mes ? somarDias_(fim, 1) : somarDias_(ini, 7);
  var aguardando = 0;
  try { aguardando = aguardandoOk_().length; } catch (e) { /* segue */ }
  // 8.62 (pedido da usuária: "relatórios mais completos, para ver o que cada pessoa está fazendo"): números tirados do próprio trabalho
  try { metricasPessoas_(lista, ini, fim); } catch (eM) { /* o relatório sai sem os números novos */ }
  return { inicio: ini, fim: fim, hoje: hoje, periodo: diaSo ? 'dia' : mes ? 'mes' : 'semana', anterior: ant, proxima: prox <= hoje ? prox : '', aguardando: aguardando,
    categorias: CATEGORIAS_LOG.map(function (c) { return { id: c[0], nome: c[1] }; }), pessoas: lista };
}

/** 8.62: por pessoa no período — intimações resolvidas (e o tempo médio entre chegar e resolver), prazos cumpridos dentro/fora do prazo,
 *  tarefas concluídas (no prazo/atrasadas) e horas lançadas. "Quem" é reconhecido pelo usuário, pelo nome ou pelo primeiro nome. */
function metricasPessoas_(lista, ini, fim) {
  var dentro = function (iso) { var d = diaSP_(iso); return d && d >= ini && d <= fim; };
  var chaves = lista.map(function (x) { return { x: x, k: [normalizar_(x.usuario), normalizar_(x.nome), normalizar_(String(x.nome || '').split(' ')[0])].filter(String) }; });
  var dono = function (quem) { var q = normalizar_(String(quem || '').replace(/^robô.*$/, '')); if (!q) return null;
    var c = chaves.filter(function (c) { return c.k.indexOf(q) >= 0; })[0] || chaves.filter(function (c) { return c.k[2] && q.split(' ')[0] === c.k[2]; })[0]; return c ? c.x : null; };
  lista.forEach(function (x) { x.metricas = { intimacoes: 0, tempo_medio_h: null, prazos: 0, prazos_no_prazo: 0, tarefas: 0, tarefas_no_prazo: 0, horas_min: 0, _t: [] }; });
  tabela_('Intimacoes').linhas.forEach(function (i) {
    if (!i.tratada_em || !dentro(i.tratada_em) || i.tratamento === 'nao_feita' || i.tratamento === 'descartada') return;
    var x = dono(i.tratada_por); if (!x) return; x.metricas.intimacoes++;
    var h = (Date.parse(i.tratada_em) - Date.parse(i.recebido_em)) / 3600000; if (h >= 0 && h < 24 * 60) x.metricas._t.push(h);
  });
  tabela_('Prazos').linhas.forEach(function (z) {
    if (z.situacao !== 'cumprido' || !z.cumprido_em || !dentro(z.cumprido_em)) return;
    var x = dono(z.cumprido_por); if (!x) return; x.metricas.prazos++; if (!z.fatal || diaSP_(z.cumprido_em) <= z.fatal) x.metricas.prazos_no_prazo++;
  });
  tabela_('Tarefas').linhas.forEach(function (t) {
    if (!t.concluida_em || !dentro(t.concluida_em)) return;
    var x = dono(t.concluida_por); if (!x) return; x.metricas.tarefas++; if (!t.vence_em || diaSP_(t.concluida_em) <= t.vence_em) x.metricas.tarefas_no_prazo++;
  });
  try { tabela_('Horas').linhas.forEach(function (hh) { if (!hh.dia || hh.dia < ini || hh.dia > fim) return; var x = dono(hh.usuario); if (x) x.metricas.horas_min += +hh.minutos || 0; }); } catch (eH) { /* sem horas */ }
  lista.forEach(function (x) { var t = x.metricas._t; x.metricas.tempo_medio_h = t.length ? Math.round(t.reduce(function (a, b) { return a + b; }, 0) / t.length * 10) / 10 : null; delete x.metricas._t; });
}
/* ---------- Resumo do dia por e-mail (7h) ---------- */

var AVISAR_CLIENTE = [
  ['perícia', /per[ií]cia|laudo|perito/i], ['contestação', /contesta[çc][ãa]o|r[ée]plica/i],
  ['audiência', /audi[êe]ncia|designo .{0,40}(dia|data)/i], ['sentença', /senten[çc]a|ac[óo]rd[ãa]o|julg(o|ou) (im)?procedente|julgamento/i],
  ['acordo', /acordo|homolog/i]];
function avisoClienteDe_(z, intim) {
  var t = [z.descricao, z.observacoes, z.resumo_ia, intim && intim.movimento, intim && String(intim.texto || '').slice(0, 3000)].join(' ');
  if (/^ato:/.test(z.observacoes || '')) return /per[ií]cia/i.test(t) ? 'perícia' : 'audiência';
  for (var i = 0; i < AVISAR_CLIENTE.length; i++) if (AVISAR_CLIENTE[i][1].test(t)) return AVISAR_CLIENTE[i][0];
  return '';
}
function chaveIA_() { return PropertiesService.getScriptProperties().getProperty('GEMINI_CHAVE') || ''; }

var ESTADUAIS_DATAJUD = ['', 'tjac', 'tjal', 'tjap', 'tjam', 'tjba', 'tjce', 'tjdft', 'tjes', 'tjgo', 'tjma', 'tjmt', 'tjms', 'tjmg', 'tjpa', 'tjpb', 'tjpr',
  'tjpe', 'tjpi', 'tjrj', 'tjrn', 'tjrs', 'tjro', 'tjrr', 'tjsc', 'tjse', 'tjsp', 'tjto'];
function estadoExtras_() {
  // 8.33 velocidade: o que só o Google sabe (tempo de robô do dia, alertas do vigia, chave da IA) vem da "foto" que o Apps Script
  // guarda em Config ROBO_EXTRAS de 10 em 10 min (roboExtrasAtualizar_). Assim o Início abre pelo Supabase, sem esperar o Google.
  var g = null; try { g = JSON.parse(config_('ROBO_EXTRAS') || 'null'); } catch (eJ) { g = null; }
  if (!g) g = roboExtrasAtualizar_();
  return { tempoRobo: g.tempoRobo || null, alertas: g.alertas || [], datajud: { ultima: config_('DATAJUD_ULTIMA'), erro: config_('DATAJUD_ERRO'), ok: config_('DATAJUD_OK') || '' },
    ia: { ligada: !!g.ia && config_('IA_LIGADA') !== 'nao', ultima: config_('IA_ULTIMA'), erro: config_('IA_ERRO') },
    email: { ultimo: config_('RESUMO_EMAIL_DIA') }, versao: VERSAO, agenda: config_('AGENDA_SINC') || '' };
}


/* ---------- Site: "Prefere que a gente ligue?" ---------- */

var AREAS_MKT = ['Trabalhista', 'Previdenciário', 'Família', 'Cível', 'Criminal', 'Empresarial'];
var CANAIS_CONHECEU = ['Google Ads (anúncio)', 'Google (pesquisa ou mapa)', 'Site', 'Instagram / Facebook', 'Indicação', 'Já era cliente', 'Outro'];
function areaMkt_(t) {
  t = normalizar_(t || '');
  if (/trabalh/.test(t)) return 'Trabalhista';
  if (/previd|inss|aposent/.test(t)) return 'Previdenciário';
  if (/famil|divorc|pensao|guarda|invent/.test(t)) return 'Família';
  if (/crimin|penal/.test(t)) return 'Criminal';
  if (/empres|assessoria/.test(t)) return 'Empresarial';
  if (/civel|civil|banco|consumidor|contrato|compra/.test(t)) return 'Cível';
  return 'Geral';
}

/** Público (site): um clique no WhatsApp ou no telefone, sem nenhum dado pessoal (página, área e se veio de anúncio). */
function adsPalavras_(d, u) {
  var pal = tabela_('AdsPalavras').linhas.filter(function (p) { return p.status !== 'REMOVIDA'; }).map(function (p) {
    return { id: p.id, campanha: p.campanha, grupo: p.grupo, palavra: p.palavra, corresp: p.corresp, status: p.status, lance: +p.lance || 0, auto_lance: p.auto_lance === 'sim',
      cliques: +p.cliques || 0, impressoes: +p.impressoes || 0, custo: +p.custo || 0, conversoes: +p.conversoes || 0, qualidade: +p.qualidade || 0 }; })
    .sort(function (a, b) { return b.custo - a.custo; });
  var cmds = tabela_('AdsComandos').linhas.slice().sort(function (a, b) { return a.criado_em < b.criado_em ? 1 : -1; }).slice(0, 120).map(function (c) {
    return { id: c.id, palavra_id: c.palavra_id, palavra: c.palavra, campanha: c.campanha, acao: c.acao, pct: +c.pct || 0, lance_novo: +c.lance_novo || 0, situacao: c.situacao, origem: c.origem,
      motivo: c.motivo, criado_em: c.criado_em, criado_por: c.criado_por, aprovado_por: c.aprovado_por || '', aplicado_em: c.aplicado_em || '', resultado: c.resultado || '' }; });
  return { palavras: pal, comandos: cmds, ultima: config_('ADS_PALAVRAS_ULTIMA') || '', pausar_custo: dinheiro_(config_('ADS_PAUSAR_CUSTO')) || 60 };
}
/** Ordem da pessoa: nova (palavra_id + acao lance_mais|lance_menos|pausar|ativar, pct) já APROVADA; ou aprovar/recusar/cancelar uma existente. */
function marketingResumo_(d) {
  var hoje = hojeSP_(), nMeses = Math.min(Math.max(parseInt(d.meses, 10) || 6, 1), 24);
  var meses = mesesAtras_(hoje, nMeses), de = meses[0], idx = {};
  meses.forEach(function (m, i) { idx[m] = i; });
  var areas = ['Geral'].concat(AREAS_MKT), vazio = function () {
    return { investimento: 0, cliques_ads: 0, cliques_site: 0, contatos: 0, contatos_ads: 0, clientes: 0, clientes_ads: 0, clientes_google: 0, sem_origem: 0, contratos: 0, contratos_ads: 0, contratado: 0, contratado_ads: 0, recebido: 0, recebido_ads: 0, exito_ads: 0 };
  };
  var porArea = {}, porMes = meses.map(function (m) { var o = vazio(); o.mes = m; return o; }), total = vazio();
  areas.forEach(function (a) { porArea[a] = vazio(); porArea[a].area = a; });
  var soma = function (area, mes, campo, v) { if (idx[mes] === undefined) return; porArea[area][campo] += v; porMes[idx[mes]][campo] += v; total[campo] += v; };
  var campanhas = [], auto = {};
  tabela_('Marketing').linhas.forEach(function (r) { if (r.obs === 'auto') auto[r.mes + '|' + r.area] = 1; });
  tabela_('Marketing').linhas.forEach(function (r) {
    if (idx[r.mes] === undefined) return;
    if (r.obs !== 'auto' && /google ads/i.test(r.canal) && auto[r.mes + '|' + (r.area || 'Geral')]) return; // o automático já trouxe
    var v = +r.investimento || 0; soma(r.area || 'Geral', r.mes, 'investimento', v);
    campanhas.push({ id: r.id, mes: r.mes, canal: r.canal, campanha: r.campanha, area: r.area, investimento: v, cliques: r.cliques, impressoes: r.impressoes, conversoes: r.conversoes, obs: r.obs, auto: r.obs === 'auto' });
  });
  try {
    tabela_('SiteCliques').linhas.forEach(function (c) {
      var mes = diaSP_(c.quando).slice(0, 7);
      soma(areas.indexOf(c.area) >= 0 ? c.area : 'Geral', mes, c.origem === 'ads' ? 'cliques_ads' : 'cliques_site', 1);
    });
  } catch (e) { /* aba nova */ }
  tabela_('Contatos').linhas.forEach(function (c) {
    var mes = diaSP_(c.criado_em).slice(0, 7), a = areaMkt_(c.assunto + ' ' + c.pagina);
    soma(a, mes, 'contatos', 1); if (c.origem === 'ads') soma(a, mes, 'contatos_ads', 1);
  });
  var importado = /hist|GEA|carga|levantamento|planilha|importa|revisão geral|processo \(/i, novos = {};
  tabela_('Clientes').linhas.forEach(function (c) {
    var mes = diaSP_(c.criado_em).slice(0, 7);
    if (idx[mes] === undefined || importado.test(c.origem || '') || importado.test(c.atualizado_por || '')) return;
    var a = areaMkt_(c.area + ' ' + c.tipo_acao), ads = /ads|anuncio|anúncio/i.test(c.como_conheceu || ''), google = /google|site/i.test(c.como_conheceu || '');
    novos[c.id] = { area: a, ads: ads, google: google || ads, mes: mes };
    soma(a, mes, 'clientes', 1); if (ads) soma(a, mes, 'clientes_ads', 1); if (google || ads) soma(a, mes, 'clientes_google', 1);
    if (!String(c.como_conheceu || '').trim()) soma(a, mes, 'sem_origem', 1); // 8.11: sem origem = retorno NÃO MEDIDO
  });
  tabela_('Assinaturas').linhas.forEach(function (x) {
    var n = novos[x.cliente_id]; if (!n || x.situacao !== 'assinado') return;
    var mes = diaSP_(x.assinado_em).slice(0, 7); soma(n.area, idx[mes] === undefined ? n.mes : mes, 'contratos', 1); if (n.ads) soma(n.area, idx[mes] === undefined ? n.mes : mes, 'contratos_ads', 1);
  });
  var honCli = {};
  tabela_('Honorarios').linhas.forEach(function (h) {
    var n = novos[h.cliente_id]; if (!n || /cancelad/.test(h.situacao || '')) return;
    honCli[h.id] = n;
    var v = h.tipo === 'mensal' ? (+h.valor_mensal || 0) * 12 : (+h.valor_total || 0);
    soma(n.area, n.mes, 'contratado', v); if (n.ads) { soma(n.area, n.mes, 'contratado_ads', v); if (h.tipo === 'exito' || +h.percentual) soma(n.area, n.mes, 'exito_ads', 1); }
  });
  tabela_('Parcelas').linhas.forEach(function (q) {
    var n = honCli[q.honorario_id]; if (!n || !q.pago_em) return;
    var v = +q.valor_pago || +q.valor || 0; soma(n.area, n.mes, 'recebido', v); if (n.ads) soma(n.area, n.mes, 'recebido_ads', v);
  });
  return { adsUltima: config_('MARKETING_ADS_ULTIMA') || '', meses: meses, de: de, porArea: areas.map(function (a) { return porArea[a]; }), porMes: porMes, total: total,
    campanhas: campanhas.sort(function (a, b) { return a.mes < b.mes ? 1 : -1; }), areas: AREAS_MKT, canais: CANAIS_CONHECEU,
    semMarcacao: Object.keys(novos).filter(function (k) { var c = tabela_('Clientes').linhas.filter(function (x) { return x.id === k; })[0]; return c && !c.como_conheceu; }).length };
}

/* ---------- Robô de hora em hora e vigia (para nunca perder prazo) ---------- */

/** De hora em hora: lê os avisos novos do Gmail (e o DJEN, se o navegador não leu), recalcula prazos e confere se algo está parado. */
function vigiaRobo_(avisar) {
  var agora = Date.now(), alertas = [];
  var gm = config_('ROBO_GMAIL_OK');
  if (!gm || agora - Date.parse(gm) > 6 * 3600000) alertas.push('O robô não consegue ler o Gmail desde ' + (gm ? Utilities.formatDate(new Date(gm), TZ, 'dd/MM HH:mm') : 'a instalação') + '. Abra o painel › Intimações › "Atualizar agora" e veja o aviso; confira as intimações direto no eproc e no PJe.');
  var dj = config_('DJEN_NAVEGADOR_ULTIMA');
  var dsem = new Date(hojeSP_() + 'T12:00:00Z').getUTCDay();
  if (dsem >= 1 && dsem <= 5 && (!dj || agora - Date.parse(dj) > 26 * 3600000)) alertas.push('O DJEN não é lido desde ' + (dj ? Utilities.formatDate(new Date(dj), TZ, 'dd/MM HH:mm') : 'nunca') + '. O CNJ só deixa ler pelo computador do escritório: deixe o painel aberto lá (ele lê de 2 em 2 horas).');
  var auErro = config_('AUTO_ATUALIZAR_ERRO'); // 8.34
  if (auErro) alertas.push('A atualização automática do painel parou: ' + auErro + '. Gerenciar acessos › Banco novo › "Atualizar agora" tenta de novo.');
  var pend = 0, diverg = [];
  try {
    tabela_('Prazos').linhas.forEach(function (z) {
      if (SITUACOES_ABERTAS.indexOf(z.situacao) < 0) return;
      if (!z.fatal) pend++;
      if (/⚠/.test(z.resumo_ia || '')) diverg.push(z.numero);
    });
  } catch (e) { /* segue */ }
  if (pend) alertas.push(pend + ' prazo(s) aberto(s) sem data fatal. Abra Intimações › "A definir".');
  var ultRobo = config_('ROBO_ULTIMA_EXECUCAO');
  if (ultRobo && agora - Date.parse(ultRobo) > 3 * 3600000) alertas.push('O robô não roda desde ' + Utilities.formatDate(new Date(ultRobo), TZ, 'dd/MM HH:mm') + ' (deveria rodar de hora em hora). O Google pode ter parado os robôs pelo limite diário: abra script.google.com › Execuções. Enquanto isso, confira as intimações direto no eproc e no PJe.');
  var tr = tempoRoboHoje_();
  if (tr.min >= 70) alertas.push('Os robôs já usaram ' + tr.min + ' min hoje (o Google para tudo em 90 min por dia na conta gratuita). Se continuar assim, avise para espaçar os robôs.');
  if (diverg.length) alertas.push('A IA encontrou prazo diferente do calculado em ' + diverg.length + ' processo(s): ' + diverg.slice(0, 8).join(', ') + '. Confira no sistema do tribunal.');
  if (avisar && alertas.length) {
    var ult = config_('ALERTA_ROBO_EM');
    if (!ult || agora - Date.parse(ult) > 12 * 3600000) {
      var dest = usuarios_().filter(function (u) { return u.ativo === 'sim' && u.email && (u.perfil === 'administrador' || u.perfil === 'advogada'); });
      if (!dest.length) { try { var dono = Session.getEffectiveUser().getEmail(); if (dono) dest = [{ email: dono }]; } catch (eD) { /* sem e-mail */ } }
      dest.forEach(function (u) {
        try { GmailApp.sendEmail(u.email, '⚠ Painel: atenção com os prazos', 'O painel encontrou situações que podem fazer perder prazo:\n\n- ' + alertas.join('\n- ') + '\n\nhttps://araujoadvocaciasc.com.br/painel/', { name: 'Painel ' + nomeEscritorio_() }); } catch (e) { /* segue */ }
      });
      setConfig_('ALERTA_ROBO_EM', new Date().toISOString(), 'Último alerta do vigia do robô');
    }
  }
  return alertas;
}


/**
 * Baixa em lote (feita uma vez, a pedido da administração): todo prazo aberto com data fatal ANTES de hoje vira "cancelado",
 * com a observação da baixa. Prazos de hoje em diante não são tocados. Cada um pode ser reaberto no painel.
 */
function podeFuture_(u) {
  if (!u) return false;
  var lista = String(config_('FUTURE_USUARIOS') || '').split(/[,;\s]+/).filter(String);
  if (lista.length) return lista.indexOf(u.usuario) >= 0;
  return u.perfil === 'administrador'; // pedido do Luiz: todos os administradores veem
}

var ETAPAS_CRM = [['novo', 'Novo contato'], ['contato', 'Em conversa'], ['cadastro', 'Cadastro enviado'], ['cliente', 'Cadastro preenchido'],
  ['atendido', 'Consulta feita'], ['proposta', 'Procuração e contrato enviados'], ['ganho', 'Contrato assinado'], ['perdido', 'Não fechou']];

/** 8.15 (pedido da usuária: "qualifique todos os clientes"): em que ponto CADA cliente está, inclusive os antigos. Calculado na hora
 *  com o funil, a assinatura e os processos, então muda sozinho em tudo: assinou → "Em atendimento". */
// 8.52.2 (pedido da usuária): "Em atendimento" só ANTES do contrato assinado; assinou = "Contrato assinado · petição inicial"; com número = "Processo em andamento"
var JORNADA = { contato: 'Em atendimento · em conversa', cadastro: 'Em atendimento · cadastro enviado', cliente: 'Em atendimento · cadastro preenchido', atendido: 'Em atendimento · consulta feita',
  proposta: 'Em atendimento · procuração e contrato enviados', inicial: 'Contrato assinado · petição inicial', andamento: 'Processo em andamento',
  encerrado: 'Caso encerrado', perdido: 'Não fechou', sem: 'Sem caso aberto' };
function jornadasClientes_() {
  var procs = {}, ass = {}, leads = {}, r = {};
  tabela_('Processos').linhas.forEach(function (p) {
    var f = faseDe_(p);
    clientesDoProc_(p).forEach(function (cid) {
      var x = procs[cid] = procs[cid] || { and: 0, ini: 0, fim: 0 };
      if (p.status === 'arquivado' || f === 'extinto') x.fim++; else if (f === 'contratado' || !p.numero) x.ini++; else x.and++;
    });
  });
  try { tabela_('Assinaturas').linhas.forEach(function (a) { if (a.cliente_id) ass[a.cliente_id] = a; }); } catch (e) { /* aba nova */ }
  try { tabela_('Leads').linhas.forEach(function (l) { if (l.cliente_id) leads[l.cliente_id] = l; }); } catch (e) { /* aba nova */ }
  tabela_('Clientes').linhas.forEach(function (c) {
    var p = procs[c.id] || {}, a = ass[c.id], l = leads[c.id], e;
    if (p.and) e = 'andamento';
    else if (p.ini) e = 'inicial';
    else if (a && a.situacao === 'aguardando') e = 'proposta';
    else if ((a && a.situacao === 'assinado') || (l && l.etapa === 'ganho')) e = 'inicial';
    else if (l && ['novo', 'contato', 'cadastro', 'cliente', 'atendido', 'proposta'].indexOf(l.etapa) >= 0) e = l.etapa === 'novo' ? 'contato' : l.etapa;
    else if (p.fim) e = 'encerrado';
    else if ((a && /^(desistiu|não assinou)$/.test(a.situacao)) || (l && l.etapa === 'perdido')) e = 'perdido';
    else e = 'sem';
    r[c.id] = e;
  });
  return r;
}
var ORDEM_CRM = { novo: 1, contato: 2, cadastro: 3, cliente: 4, atendido: 5, proposta: 6, ganho: 7, perdido: 7 };
/** Só anda para a frente (e nunca mexe em quem já fechou ou desistiu). */
function etapaAFrente_(atual, nova) {
  if (atual === 'ganho' || atual === 'perdido') return atual;
  return (ORDEM_CRM[nova] || 0) > (ORDEM_CRM[atual] || 0) ? nova : atual;
}
var CANAIS_CRM = ['Site (formulário)', 'WhatsApp', 'Telefone', 'Indicação', 'Google Ads (anúncio)', 'Google (pesquisa ou mapa)', 'Instagram / Facebook', 'Presencial', 'Já era cliente', 'Outro'];
var MOTIVOS_PERDA = ['Preço / honorários', 'Escolheu outro escritório', 'Não tinha direito / caso inviável', 'Desistiu / sem interesse', 'Não respondeu', 'Fora da área ou da região', 'Outro'];
function canalDoContato_(o) { return { ads: 'Google Ads (anúncio)', organico: 'Google (pesquisa ou mapa)', google: 'Google (pesquisa ou mapa)', social: 'Instagram / Facebook' }[o] || 'Site (formulário)'; }
function linhaHist_(u, txt) { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') + ' · ' + (u ? (u.nome || u.usuario) : 'sistema') + ': ' + txt; }

/** Contatos do site que ainda não viraram lead e leads cujo contrato foi assinado (ou desistido) no painel. Só grava se mudou. */
/** 8.21 (pedido da usuária: "no CRM tem cliente com o número do WhatsApp e não o nome"): cartão sem nome de verdade ganha o nome do
 *  cadastro ligado, do cliente com o mesmo telefone (e passa a ficar ligado a ele) ou o nome do perfil do WhatsApp da conversa.
 *  Sem nenhum desses, fica como está e o painel mostra "nome a confirmar" (a equipe pergunta o nome). */
function nomeEhNumero_(n) { n = String(n || '').trim(); return !n || /^[\s+\d().\-]{6,}$/.test(n) || /^WhatsApp\s*[\d+]/i.test(n) || /^\+?\d[\d\s-]{5,}$/.test(n); }
function crmNomes_() {
  var t = tabela_('Leads'), faltam = t.linhas.filter(function (l) { return l.id && nomeEhNumero_(l.nome); });
  if (!faltam.length) return 0;
  var d8 = function (x) { x = String(x || '').replace(/\D/g, ''); return x.length >= 8 ? x.slice(-8) : ''; };
  var clis = {}, porTel = {}, conv = {};
  tabela_('Clientes').linhas.forEach(function (c) { if (!c.nome || nomeEhNumero_(c.nome)) return; clis[c.id] = c; String(c.telefone || '').split(/\/|,|;| ou | e /).forEach(function (tt) { var k = d8(tt); if (k) porTel[k] = porTel[k] === undefined ? c : null; }); });
  tabela_('Conversas').linhas.forEach(function (c) { var k = d8(c.telefone); if (k && c.nome && !nomeEhNumero_(c.nome)) conv[k] = c.nome; });
  var n = 0, agora = new Date().toISOString();
  comTrava_(function () {
    faltam.forEach(function (l) {
      var k = d8(l.telefone || l.nome), c = (l.cliente_id && clis[l.cliente_id]) || (k && porTel[k]) || null, m = null;
      if (c) m = { nome: c.nome, cliente_id: l.cliente_id || c.id };
      else if (k && conv[k]) m = { nome: conv[k] };
      if (!m) return;
      m.telefone = l.telefone || (/\d{8}/.test(String(l.nome).replace(/\D/g, '')) ? l.nome : '');
      m.historico = (l.historico ? l.historico + '\n' : '') + linhaHist_(null, 'nome acertado pelo robô (estava "' + String(l.nome || '').slice(0, 30) + '")');
      m.atualizado_em = agora; m.atualizado_por = 'robô';
      atualizarLinha_(t, l, m); n++;
    });
  });
  return n;
}
/** 8.21: procuração/contrato gerado com o tipo de ação (ex.: trabalhista) → o cartão do funil ganha a ÁREA (etiqueta) e o assunto. */
function crmAreas_() {
  var assin = {}, t = tabela_('Leads');
  tabela_('Assinaturas').linhas.forEach(function (a) { if (a.cliente_id && a.tipo_acao) assin[a.cliente_id] = a; });
  var mud = t.linhas.filter(function (l) { var a = l.cliente_id && assin[l.cliente_id]; return a && (!l.area || !l.assunto); });
  if (!mud.length) return 0;
  comTrava_(function () {
    mud.forEach(function (l) {
      var a = assin[l.cliente_id], tipo = TIPOS_ACAO[a.tipo_acao] || null, nomeT = tipo ? tipo.nome : a.tipo_acao, m = { atualizado_em: new Date().toISOString(), atualizado_por: 'robô' };
      if (!l.area) m.area = (tipo && tipo.area) || areaMkt_(nomeT).replace('Geral', '');
      if (!l.assunto) m.assunto = nomeT + (a.parte_contraria ? ' — contra ' + a.parte_contraria : '');
      atualizarLinha_(t, l, m);
    });
  });
  return mud.length;
}
function crmSincronizar_() {
  if (!config_('CRM_ETAPAS_814')) comTrava_(function () {
    var tm = tabela_('Leads'); tm.adiar = true;
    tm.linhas.forEach(function (l) { var n = { consulta: 'contato', negociacao: 'proposta' }[l.etapa]; if (n) atualizarLinha_(tm, l, { etapa: n }); });
    regravarMudadas_(tm); setConfig_('CRM_ETAPAS_814', new Date().toISOString(), 'Etapas antigas do funil (consulta, negociação) passadas para as novas');
  });
  try { crmNomes_(); } catch (e) { /* segue */ }
  try { crmAreas_(); } catch (e) { /* segue */ }
  try { crmDadosCliente_(); } catch (e) { /* segue */ }
  var tabL = tabela_('Leads'), porContato = {}, mud = false;
  tabL.linhas.forEach(function (l) { if (l.contato_id) porContato[l.contato_id] = l; });
  var desde = new Date(Date.now() - 120 * 86400000).toISOString(), agora = new Date().toISOString();
  var novos = tabela_('Contatos').linhas.filter(function (c) { return c.nome && c.criado_em >= desde && !porContato[c.id]; });
  var assin = {};
  tabela_('Assinaturas').linhas.forEach(function (a) { if (a.cliente_id) assin[a.cliente_id] = a; });
  // 8.95.1 (caso de 14/12): marcado "Não vai assinar" e depois assinou (procuração/contrato gerados de novo) → o cartão volta a "Contrato assinado"
  var reabre = function (l, a) { return l.etapa === 'perdido' && a.situacao === 'assinado' && String(a.assinado_em || '') > String(l.perdido_em || ''); };
  var fechar = tabL.linhas.filter(function (l) {
    var a = l.cliente_id && assin[l.cliente_id];
    return a && (reabre(l, a) || ['ganho', 'perdido'].indexOf(l.etapa) < 0 && (a.situacao === 'assinado' || /^(desistiu|não assinou)$/.test(a.situacao) || (a.situacao === 'aguardando' && etapaAFrente_(l.etapa, 'proposta') !== l.etapa)));
  });
  // 8.12.1 (pedido da usuária): todo cliente NOVO cadastrado pelo painel entra no funil (os importados do GEA, do histórico e da revisão, não)
  var dig8 = function (t) { var x = String(t || '').replace(/\D/g, ''); return x.length >= 8 ? x.slice(-8) : ''; };
  var porCli = {}, porTel = {};
  tabL.linhas.forEach(function (l) { if (l.cliente_id) porCli[l.cliente_id] = l; var k = dig8(l.telefone); if (k && !l.cliente_id) porTel[k] = l; });
  var desdeCli = config_('CRM_CLIENTES_DESDE');
  if (!desdeCli) { desdeCli = new Date(Date.now() - 60 * 86400000).toISOString(); setConfig_('CRM_CLIENTES_DESDE', desdeCli, 'Clientes cadastrados pelo painel a partir desta data entram sozinhos no CRM / Funil'); }
  var importado = /hist|GEA|carga|levantamento|planilha|importa|processo|revis|organizar|rob[oô]|funil|djen|gmail/i;
  var clientesNovos = tabela_('Clientes').linhas.filter(function (c) {
    if (!c.nome || porCli[c.id]) return false;
    // 8.49 (pedido da usuária: "fechou, vai para o CRM também"): cliente ANTIGO (importado) que gerou procuração/contrato agora também entra
    var a = assin[c.id]; if (a && String(a.gerado_em || a.assinado_em || '') >= desdeCli) return true;
    return c.criado_em >= desdeCli && !importado.test(c.origem || '') && !/importa/i.test(c.atualizado_por || '') && c.situacao !== 'importado — conferir';
  });
  if (!novos.length && !fechar.length && !clientesNovos.length) return 0;
  comTrava_(function () {
    var t = tabela_('Leads');
    novos.forEach(function (c) {
      var nl = { id: novoId_('L'), criado_em: c.criado_em || agora, nome: c.nome, telefone: c.telefone, email: '', area: areaMkt_(c.assunto + ' ' + c.pagina) === 'Geral' ? '' : areaMkt_(c.assunto + ' ' + c.pagina),
        assunto: c.assunto, canal: canalDoContato_(c.origem), etapa: c.situacao && c.situacao !== 'novo' ? 'contato' : 'novo', valor_estimado: '', responsavel: config_('RESP_SITE') || '',
        proxima_acao: 'Ligar / chamar no WhatsApp (pediu retorno pelo site · ' + (c.horario || 'qualquer horário') + ')', proxima_data: String(c.criado_em || agora).slice(0, 10),
        temperatura: 'morno', contato_id: c.id, historico: linhaHist_(null, 'pedido de retorno pelo site (' + (c.pagina || '') + ')'), criado_por: 'site', atualizado_em: agora, atualizado_por: 'site' };
      inserirLinha_(t, nl);
      var kn = dig8(nl.telefone); if (kn && !porTel[kn]) porTel[kn] = nl; // o cliente cadastrado com o mesmo telefone liga a este cartão
    });
    var mapaCanal = { 'Site': 'Site (formulário)' };
    clientesNovos.forEach(function (c) {
      var k = dig8(c.telefone), l = k && porTel[k];
      if (l) { // o contato já estava no funil (ex.: veio pelo site): só liga ao cadastro
        atualizarLinha_(t, l, { cliente_id: c.id, etapa: etapaAFrente_(l.etapa, 'cliente'), primeiro_contato_em: l.primeiro_contato_em || agora, historico: (l.historico ? l.historico + '\n' : '') + linhaHist_(null, 'cadastro de cliente criado no painel'), atualizado_em: agora, atualizado_por: 'robô' });
        delete porTel[k]; return;
      }
      var a = assin[c.id], etapa = a && a.situacao === 'assinado' ? 'ganho' : a && /^(desistiu|não assinou)$/.test(a.situacao) ? 'perdido' : a ? 'proposta' : 'cliente';
      inserirLinha_(t, { id: novoId_('L'), criado_em: c.criado_em || agora, nome: c.nome, telefone: c.telefone || '', email: c.email || '', area: c.area || areaMkt_(c.tipo_acao || '').replace('Geral', ''),
        assunto: String(c.tipo_acao || c.resumo_caso || '').slice(0, 200), canal: mapaCanal[c.como_conheceu] || c.como_conheceu || '', etapa: etapa, valor_estimado: '',
        responsavel: c.atualizado_por || '', proxima_acao: etapa === 'cliente' ? 'Marcar o atendimento' : '', proxima_data: etapa === 'cliente' ? somarDias_(hojeSP_(), 2) : '',
        temperatura: 'morno', cliente_id: c.id, ganho_em: etapa === 'ganho' ? (a.assinado_em || agora) : '', perdido_em: etapa === 'perdido' ? agora : '', motivo_perda: etapa === 'perdido' ? 'Desistiu / sem interesse' : '',
        historico: linhaHist_(null, 'entrou no funil pelo cadastro de cliente no painel'), criado_por: 'painel', atualizado_em: agora, atualizado_por: 'robô' });
    });
    t.linhas.forEach(function (l) {
      var a = l.cliente_id && assin[l.cliente_id];
      if (a && reabre(l, a)) return atualizarLinha_(t, l, { etapa: 'ganho', ganho_em: a.assinado_em || agora, perdido_em: '', motivo_perda: '', historico: (l.historico ? l.historico + '\n' : '') + linhaHist_(null, 'contrato assinado depois do "Não vai assinar"'), atualizado_em: agora, atualizado_por: 'robô' });
      if (!a || ['ganho', 'perdido'].indexOf(l.etapa) >= 0) return;
      if (a.situacao === 'aguardando') { if (etapaAFrente_(l.etapa, 'proposta') !== l.etapa) atualizarLinha_(t, l, { etapa: 'proposta', historico: (l.historico ? l.historico + '\n' : '') + linhaHist_(null, 'contrato e procuração gerados: aguardando assinatura'), atualizado_em: agora, atualizado_por: 'robô' }); return; }
      if (a.situacao === 'assinado') atualizarLinha_(t, l, { etapa: 'ganho', ganho_em: a.assinado_em || agora, historico: (l.historico ? l.historico + '\n' : '') + linhaHist_(null, 'contrato assinado (Clientes › Aguardando assinatura)'), atualizado_em: agora, atualizado_por: 'robô' });
      else if (/^(desistiu|não assinou)$/.test(a.situacao)) atualizarLinha_(t, l, { etapa: 'perdido', perdido_em: agora, motivo_perda: 'Desistiu / sem interesse', historico: (l.historico ? l.historico + '\n' : '') + linhaHist_(null, 'marcado "Não vai assinar"'), atualizado_em: agora, atualizado_por: 'robô' });
    });
  });
  return novos.length + fechar.length + clientesNovos.length;
}

function crmListar_(d, u) {
  // 8.72: no navegador (motor) a lista só LÊ — a sincronização grava e roda no Apps Script (ao salvar cliente e nos robôs de hora em hora)
  if (!semGoogle_()) { try { crmSincronizar_(); } catch (e) { /* a lista abre mesmo assim */ } }
  var hoje = hojeSP_(), agora = Date.now();
  // 8.58.4 (pedido da usuária: "CRM mais integrado a tudo"): cada cartão com cliente mostra o processo dele (etapa) e se já tem honorário
  var procCli = {}, ordemF = function (p) { return p.status === 'arquivado' ? 0 : p.numero ? 2 : 1; };
  tabela_('Processos').linhas.forEach(function (p) { if (!p.cliente_id) return; var a = procCli[p.cliente_id]; if (!a || ordemF(p) > ordemF(a)) procCli[p.cliente_id] = p; });
  var nProc = {}; tabela_('Processos').linhas.forEach(function (p) { if (p.cliente_id && p.status !== 'arquivado') nProc[p.cliente_id] = (nProc[p.cliente_id] || 0) + 1; });
  var leads = tabela_('Leads').linhas.map(function (l) {
    var o = limpar_(l);
    delete o.cadastro_token; // 8.72: o código (só o resumo embaralhado) do link de cadastro nunca vai ao navegador — a tela não usa
    var pp = l.cliente_id ? procCli[l.cliente_id] : null;
    if (pp) o.processo = { id: pp.id, numero: pp.numero || '', etapa: pp.status === 'arquivado' ? 'Arquivado' : (FASES[faseDe_(pp)] || ''), protocolar: !pp.numero && !!pp.inicial_feita_em, total: nProc[l.cliente_id] || 0 };
    o.dias_parado = Math.floor((agora - Date.parse(l.atualizado_em || l.criado_em || new Date().toISOString())) / 86400000);
    o.atrasado = !!(l.proxima_data && l.proxima_data < hoje && ['ganho', 'perdido'].indexOf(l.etapa) < 0);
    return o;
  }).sort(function (a, b) { return a.criado_em < b.criado_em ? 1 : -1; });
  var dentro = function (iso, dias) { return iso && agora - Date.parse(iso) <= dias * 86400000; };
  var abertos = leads.filter(function (l) { return ['ganho', 'perdido'].indexOf(l.etapa) < 0; });
  var porEtapa = {}; ETAPAS_CRM.forEach(function (e) { porEtapa[e[0]] = { n: 0, valor: 0 }; });
  leads.forEach(function (l) { var p = porEtapa[l.etapa] || porEtapa.novo; p.n++; p.valor += dinheiro_(l.valor_estimado); });
  var recentes = leads.filter(function (l) { return dentro(l.criado_em, 180); });
  var fechados = recentes.filter(function (l) { return l.etapa === 'ganho' || l.etapa === 'perdido'; });
  var ganhos = recentes.filter(function (l) { return l.etapa === 'ganho'; });
  var porCanal = {};
  recentes.forEach(function (l) { var k = l.canal || 'Não informado'; var c = porCanal[k] = porCanal[k] || { canal: k, leads: 0, ganhos: 0, perdidos: 0 }; c.leads++; if (l.etapa === 'ganho') c.ganhos++; if (l.etapa === 'perdido') c.perdidos++; });
  var motivos = {};
  recentes.forEach(function (l) { if (l.etapa === 'perdido') motivos[l.motivo_perda || 'Não informado'] = (motivos[l.motivo_perda || 'Não informado'] || 0) + 1; });
  var tempos = ganhos.filter(function (l) { return l.ganho_em; }).map(function (l) { return (Date.parse(l.ganho_em) - Date.parse(l.criado_em)) / 86400000; });
  var resp = recentes.filter(function (l) { return l.primeiro_contato_em; }).map(function (l) { return (Date.parse(l.primeiro_contato_em) - Date.parse(l.criado_em)) / 3600000; }).sort(function (a, b) { return a - b; });
  var mes = hoje.slice(0, 7);
  return {
    etapas: ETAPAS_CRM, canais: CANAIS_CRM, motivos: MOTIVOS_PERDA, areas: AREAS_MKT, leads: leads,
    metricas: {
      abertos: abertos.length, valorAberto: Math.round(abertos.reduce(function (t, l) { return t + dinheiro_(l.valor_estimado); }, 0) * 100) / 100,
      novosMes: leads.filter(function (l) { return String(l.criado_em).slice(0, 7) === mes; }).length,
      ganhosMes: leads.filter(function (l) { return l.etapa === 'ganho' && String(l.ganho_em).slice(0, 7) === mes; }).length,
      conversao: fechados.length ? Math.round(ganhos.length / fechados.length * 100) : null,
      diasParaFechar: tempos.length ? Math.round(tempos.reduce(function (a, b) { return a + b; }, 0) / tempos.length) : null,
      respostaHoras: resp.length ? Math.round(resp[Math.floor(resp.length / 2)] * 10) / 10 : null,
      atrasados: abertos.filter(function (l) { return l.atrasado; }).length,
      parados: abertos.filter(function (l) { return l.dias_parado >= 7; }).length,
      porEtapa: porEtapa,
      porCanal: Object.keys(porCanal).map(function (k) { var c = porCanal[k]; c.taxa = c.ganhos + c.perdidos ? Math.round(c.ganhos / (c.ganhos + c.perdidos) * 100) : null; return c; }).sort(function (a, b) { return b.leads - a.leads; }),
      motivos: Object.keys(motivos).map(function (k) { return { motivo: k, n: motivos[k] }; }).sort(function (a, b) { return b.n - a.n; })
    }
  };
}

function transcricoesListar_(d) {
  var cli = {}; tabela_('Clientes').linhas.forEach(function (c) { cli[c.id] = c.nome; });
  var proc = {}; tabela_('Processos').linhas.forEach(function (p) { proc[p.id] = p.numero; });
  return { itens: tabela_('Transcricoes').linhas.filter(function (x) { return (!d.cliente_id || x.cliente_id === d.cliente_id) && (!d.processo_id || x.processo_id === d.processo_id); })
    .map(function (x) { var o = limpar_(x); o.cliente = cli[x.cliente_id] || ''; o.numero = proc[x.processo_id] || ''; delete o.resumo_equipe; return o; })
    .sort(function (a, b) { return a.criado_em < b.criado_em ? 1 : -1; }).slice(0, 200) };
}
/** Publicar (ou tirar) o resumo no Acompanhe do cliente. O texto pode ser corrigido antes. */
function recibosListar_(d) {
  var cli = mapaClientes_(), hons = {};
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  var busca = normalizar_(d.busca || ''), mes = /^\d{4}-\d{2}$/.test(d.mes || '') ? d.mes : '';
  var itens = tabela_('Parcelas').linhas.filter(function (p) { return p.pago_em && (!mes || p.pago_em.slice(0, 7) === mes); }).map(function (p) {
    var c = cli[p.cliente_id] || {};
    return { id: p.id, cliente_id: p.cliente_id, cliente: c.nome || '', telefone: c.telefone || '', numero: p.numero, pago_em: p.pago_em.slice(0, 10),
      valor: dinheiro_(p.valor_pago) || dinheiro_(p.valor), forma: p.forma || '', honorario: (hons[p.honorario_id] || {}).descricao || '', recibo_url: p.recibo_url || '' };
  }).filter(function (x) { return !busca || normalizar_(x.cliente + ' ' + x.honorario).indexOf(busca) >= 0; })
    .sort(function (a, b) { return a.pago_em < b.pago_em ? 1 : -1; });
  return { itens: itens.slice(0, 400), total: itens.length, soma: Math.round(itens.reduce(function (t, x) { return t + x.valor; }, 0) * 100) / 100 };
}
function painelFinanceiro_(d) {
  var hoje = hojeSP_(), mes = hoje.slice(0, 7), meses = mesesAtras_(hoje, 12);
  var fluxo = fluxoMensal_(meses), r2 = function (v) { return Math.round(v * 100) / 100; };
  var hons = {}, procs = {}, clis = mapaClientes_();
  tabela_('Honorarios').linhas.forEach(function (h) { hons[h.id] = h; });
  tabela_('Processos').linhas.forEach(function (p) { procs[p.id] = p; });
  var porArea = {}, venc90 = 0, pago90 = 0, devedores = {}, aberto = 0, previsto = {};
  var em90 = somarDias_(hoje, -90), fut = mesesAFrente_(hoje, 3);
  fut.forEach(function (m) { previsto[m] = 0; });
  tabela_('Parcelas').linhas.forEach(function (p) {
    var h = hons[p.honorario_id] || {};
    if (['cancelado'].indexOf(h.situacao) >= 0) return;
    var v = dinheiro_(p.valor), pg = dinheiro_(p.valor_pago);
    if (p.pago_em && p.pago_em.slice(0, 10) >= somarDias_(hoje, -365)) {
      var area = (procs[h.processo_id] || {}).area || (clis[p.cliente_id] || {}).area || 'Sem área';
      porArea[area] = r2((porArea[area] || 0) + (pg || v));
    }
    if (p.vencimento >= em90 && p.vencimento < hoje) { venc90 += v; if (p.pago_em) pago90 += Math.min(v, pg || v); }
    if (!p.pago_em && ['encerrado', 'quitado'].indexOf(h.situacao) < 0) {
      var saldo = v - pg; aberto += saldo;
      if (p.vencimento < hoje) { var dv = devedores[p.cliente_id] = devedores[p.cliente_id] || { cliente_id: p.cliente_id, cliente: (clis[p.cliente_id] || {}).nome || '', valor: 0, parcelas: 0, desde: p.vencimento }; dv.valor = r2(dv.valor + saldo); dv.parcelas++; if (p.vencimento < dv.desde) dv.desde = p.vencimento; }
      var k = (p.vencimento || '').slice(0, 7); if (previsto[k] !== undefined) previsto[k] = r2(previsto[k] + saldo);
    }
  });
  var atual = fluxo.filter(function (f) { return f.mes === mes; })[0] || { entradas: 0, saidas: 0 };
  var anterior = fluxo[fluxo.length - 2] || { entradas: 0 };
  var ult3 = fluxo.slice(-4, -1), media3 = ult3.length ? r2(ult3.reduce(function (t, f) { return t + f.entradas; }, 0) / ult3.length) : 0;
  var resumo = resumoFinanceiro_();
  var contratosMes = tabela_('Assinaturas').linhas.filter(function (a) { return a.situacao === 'assinado' && String(a.assinado_em).slice(0, 7) === mes; }).length;
  var exitos = tabela_('Honorarios').linhas.filter(function (h) { return h.tipo === 'exito' && ['cancelado', 'encerrado', 'quitado'].indexOf(h.situacao) < 0; }).length;
  return {
    hoje: hoje, mes: mes, fluxo: fluxo,
    kpis: { recebidoMes: atual.entradas, recebidoAnterior: anterior.entradas, media3: media3, despesasMes: atual.saidas, saldoMes: r2(atual.entradas - atual.saidas),
      aReceber30: resumo.totais.aReceber30, atrasado: resumo.totais.atrasado, clientesAtrasados: resumo.totais.clientesAtrasados, totalAberto: r2(aberto),
      inadimplencia: venc90 ? Math.max(0, Math.min(100, Math.round((1 - pago90 / venc90) * 100))) : 0, contratosMes: contratosMes, exitosAbertos: exitos },
    previsao: fut.map(function (m) { return { mes: m, valor: previsto[m] }; }),
    porArea: Object.keys(porArea).map(function (k) { return { area: k, valor: porArea[k] }; }).sort(function (a, b) { return b.valor - a.valor; }),
    devedores: Object.keys(devedores).map(function (k) { return devedores[k]; }).sort(function (a, b) { return b.valor - a.valor; }).slice(0, 8),
    faixas: resumo.faixas
  };
}

/* ================================================================== */
/* Calculadoras (servidor: prazo com feriados e índices do Banco Central) */
/* ================================================================== */
function calcPrazo_(d) {
  var ini = String(d.inicio || ''), dias = parseInt(d.dias, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ini) || !(dias > 0 && dias <= 3650)) throw falha_('Informe a data da intimação/ciência e o número de dias.');
  var fer = mapaFeriados_(), trib = String(d.tribunal || '');
  var fatal = calcularFatal_(ini, dias, d.contagem === 'corridos' ? 'corridos' : 'uteis', trib, fer);
  var pulados = [], dia = ini;
  while (dia < fatal && pulados.length < 60) { dia = somarDias_(dia, 1); if (!ehUtil_(dia, trib, fer, d.contagem === 'corridos')) pulados.push(dia); }
  var nomes = {};
  try { tabela_('Feriados').linhas.forEach(function (f) { nomes[f.data] = f.descricao; }); } catch (e) { /* segue */ }
  FERIADOS_BASE.forEach(function (f) { nomes[f[0]] = nomes[f[0]] || f[1]; });
  return { fatal: fatal, pulados: pulados.map(function (x) { var w = new Date(x + 'T12:00:00Z').getUTCDay(); return { data: x, motivo: nomes[x] || (w === 0 ? 'domingo' : w === 6 ? 'sábado' : (x.slice(5) >= '12-20' || x.slice(5) <= '01-20' ? 'recesso forense (20/12 a 20/01)' : 'sem expediente')) }; }) };
}
var SERIES_BCB = { ipca: 433, inpc: 188, ipcae: 10764, selic: 4390, igpm: 189 };
function calcIndices_(d) {
  var serie = SERIES_BCB[d.serie];
  if (!serie) throw falha_('Índice inválido.');
  var de = String(d.de || ''), ate = String(d.ate || '');
  if (!/^\d{4}-\d{2}$/.test(de) || !/^\d{4}-\d{2}$/.test(ate) || de > ate) throw falha_('Informe o mês inicial e o final.');
  var k = 'bcb_' + serie + '_' + de + '_' + ate, cache = CacheService.getScriptCache(), c = cache.get(k);
  if (c) return JSON.parse(c);
  var url = 'https://api.bcb.gov.br/dados/serie/bcdata.sgs.' + serie + '/dados?formato=json&dataInicial=01/' + de.slice(5) + '/' + de.slice(0, 4) + '&dataFinal=28/' + ate.slice(5) + '/' + ate.slice(0, 4);
  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { Accept: 'application/json' } });
  if (r.getResponseCode() !== 200) throw falha_('O Banco Central não respondeu agora (código ' + r.getResponseCode() + '). Tente de novo em alguns minutos.');
  var lista = [];
  try { lista = JSON.parse(r.getContentText()).map(function (x) { var p = String(x.data).split('/'); return { mes: p[2] + '-' + p[1], valor: parseFloat(String(x.valor).replace(',', '.')) }; }); } catch (e) { throw falha_('Resposta estranha do Banco Central.'); }
  var res = { serie: d.serie, itens: lista };
  try { cache.put(k, JSON.stringify(res), 21600); } catch (e2) { /* segue */ }
  return res;
}


/* ================================================================== */
/* 8.13 — Chatbot do WhatsApp (API oficial do Meta / WhatsApp Cloud)   */
/* ================================================================== */
/*
 * Caminho de uma mensagem: cliente → WhatsApp (Meta) → "ponte" na Cloudflare (chatbot/worker.js: confere a assinatura do Meta e
 * responde 200 na hora) → rota pública whats.webhook (confere a chave da ponte) → aqui. A resposta sai pela API do Meta (UrlFetchApp).
 * Tudo fica nas abas Conversas e Mensagens; o contato entra no CRM / Funil. O robô NUNCA dá parecer, preço de causa nem prazo:
 * informa, faz a triagem, marca a consulta (a equipe confirma) e passa para uma pessoa quando é urgente ou quando pedem.
 * Chaves só nas Propriedades do script: WHATS_TOKEN (token do Meta) e WHATS_PONTE_CHAVE (segredo entre a ponte e o painel).
 */
var ROTAS_MOTOR = {
  'resumo': { fn: resumo_ },
  'clientes.listar': { fn: listarClientes_ },
  'clientes.obter': { fn: obterCliente_ },
  'processos.listar': { fn: listarProcessos_ },
  'prazos.listar': { fn: listarPrazos_ },
  'intimacoes.listar': { fn: listarIntimacoes_ },
  'tarefas.listar': { fn: listarTarefas_ },
  'feriados.listar': { fn: function () { return tabela_('Feriados').linhas.map(limpar_); } },
  'equipe.listar': { fn: listarEquipe_ },
  'trabalho.aguardando': { permissao: 'usuarios', fn: aguardandoOk_ },
  'inicio.acoes': { fn: inicioAcoes_ },
  'audiencias.listar': { fn: function (d, u) { return { lista: audienciasLista_(d.dias || 60, d.passados ? 30 : 0, !!(u && (PERFIS[u.perfil] || {}).financeiro)), semData: atosSemData_(), hoje: hojeSP_() }; } },
  'audiencias.cliente': { fn: function (d, u) { return { lista: audienciasDoCliente_(d.cliente_id, !!(u && (PERFIS[u.perfil] || {}).financeiro)), semData: [], hoje: hojeSP_() }; } },
  'eu.painel': { fn: meuPainel_ },
  'documentos.assinaturas': { fn: listarAssinaturas_ },
  'fluxos.processo': { fn: fluxoProcesso_ },
  'prazos.memoria': { fn: memoriaPrazo_ },
  'fin.resumo': { permissao: 'financeiro', fn: resumoFinanceiro_ },
  'fin.honorarios': { permissao: 'financeiro', fn: listarHonorarios_ },
  'fin.honorario': { permissao: 'financeiro', fn: obterHonorario_ },
  'fin.areceber': { permissao: 'financeiro', fn: aReceber_ },
  'fin.pix': { permissao: 'financeiro', fn: listarPix_ },
  'fin.acaoCobranca': { permissao: 'financeiro', fn: acaoCobranca_ },
  'fin.conferencia': { permissao: 'financeiro', fn: conferenciaCobrancas_ },
  'indicadores.mes': { permissao: 'usuarios', fn: indicadores_ },
  'relatorio.semana': { permissao: 'usuarios', fn: relatorioSemana_ },
  'relatorio.cumpridos': { permissao: 'usuarios', fn: relatorioCumpridos_ },
  'agenda.listar': { fn: listarAgenda_ },
  'inicio.extras': { fn: inicioExtras_ },
  'fin.painel': { permissao: 'financeiro', fn: painelFinanceiro_ },
  'relatorio.geral': { permissao: 'usuarios', fn: relatorioGeral_ },
  'intimacoes.caixa': { fn: caixaIntimacoes_ },
  'intimacoes.obter': { fn: intimacaoObter_ },
  'andamentos.importantes': { fn: andamentosImportantes_ },
  'inss.listar': { fn: inssListar_ },
  'inss.obter': { fn: inssObter_ },
  'horas.listar': { fn: horasListar_ },
  'comissoes.listar': { permissao: 'financeiro', fn: comissoesListar_ },
  'fin.fatura': { permissao: 'financeiro', fn: faturaPrevia_ },
  'processos.acordoMsg': { fn: acordoMsg_ },
  'ia.situacao': { fn: function (d) { return situacaoGuardada_(d.id); } },
  'crm.listar': { permissao: 'usuarios', fn: crmListar_ },
  'fin.caixa': { permissao: 'financeiro', fn: caixa_ },
  'organizar.listar': { fn: organizarListar_ },
  'fin.alevantar': { permissao: 'financeiro', fn: aLevantar_ },
  'calc.prazo': { fn: calcPrazo_ },
  'processos.linhaTempo': { fn: linhaDoTempo_ },
  'fin.recibos': { permissao: 'financeiro', fn: recibosListar_ },
  'marketing.resumo': { permissao: 'usuarios', fn: marketingResumo_ },
  'ia.transcricoes': { fn: transcricoesListar_ },
  'marketing.adsPalavras': { permissao: 'usuarios', fn: adsPalavras_ },
  'inicio.adm': { permissao: 'usuarios', fn: inicioAdm_ },
  'inicio.rh': { permissao: 'financeiro', fn: inicioRh_ },
  'documentos.previa': { fn: previaDocumento_ }
};
window.PAINEL_MOTOR = {
  versao: MOTOR_VERSAO,
  esquema: ESQUEMA,
  configLivre: ["ACAO_COB_IGNORADOS","ACORDO_MSG","ADS_PALAVRAS_ULTIMA","ADS_PAUSAR_CUSTO","AGENDAS","AGENDA_COPIA","AGENDA_SINC","ALERTA_ROBO_EM","ASSIN_ANTIGAS","AUD_ADVOGADOS","AUD_QUEM_FAZ","AUTO_ATUALIZAR_ERRO","AVISO_NOVA_DESDE","CAIXA_DESDE","CRM_CLIENTES_DESDE","CRM_ETAPAS_814","DATAJUD_ERRO","DATAJUD_OK","DATAJUD_ULTIMA","DISTRIBUICAO","DJEN_NAVEGADOR_ERRO","DJEN_NAVEGADOR_ULTIMA","EPROC_PAINEL","ESCRITORIO_CIDADE","ESCRITORIO_CNPJ","ESCRITORIO_EMAIL","ESCRITORIO_ENDERECO","ESCRITORIO_FORO","ESCRITORIO_NOME","ESCRITORIO_OAB","ESCRITORIO_PIX","ESCRITORIO_TELEFONE","FUTURE_USUARIOS","IA_ERRO","IA_LIGADA","IA_ULTIMA","LADO_CONFERIDOS","LINK_AVALIACAO","MARKETING_ADS_ULTIMA","PIX_TOLERANCIA_JUROS","PIX_ULTIMA","PJE_EXT","PJE_PAINEL","RESP_EPROC","RESP_INICIAL","RESP_PADRAO","RESP_PJE","RESP_SECRETARIA","RESP_SITE","RESUMO_EMAIL_DIA","ROBO_EXTRAS","ROBO_GMAIL_OK","ROBO_ULTIMA_EXECUCAO","ROBO_ULTIMO_RESULTADO","VALOR_HORA"],
  tabelasDaRota: {"resumo":["Clientes","Feriados","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"clientes.listar":["AgendaEventos","Assinaturas","Chat","Clientes","Eventos","Honorarios","Intimacoes","Leads","Parcelas","Prazos","Processos","Tarefas","Usuarios"],"clientes.obter":["AgendaEventos","Assinaturas","Chat","Clientes","Eventos","Honorarios","Intimacoes","Leads","ObsArquivo","Parcelas","Prazos","Processos","Tarefas","Usuarios"],"processos.listar":["AgendaEventos","Chat","Clientes","Eventos","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"prazos.listar":["Clientes","Feriados","Intimacoes","Prazos","Processos","Usuarios"],"intimacoes.listar":["Clientes","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"tarefas.listar":["Avisos","Clientes","Prazos","Processos","Tarefas","Usuarios"],"feriados.listar":["Usuarios"],"equipe.listar":["Usuarios"],"trabalho.aguardando":["Clientes","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"inicio.acoes":["AgendaEventos","Audiencias","Clientes","Eventos","Feriados","Honorarios","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"audiencias.listar":["AgendaEventos","Audiencias","Clientes","Eventos","Feriados","Honorarios","Processos","Tarefas","Usuarios"],"audiencias.cliente":["AgendaEventos","Audiencias","Clientes","Eventos","Feriados","Honorarios","Processos","Tarefas","Usuarios"],"eu.painel":["Avisos","Clientes","Horas","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"documentos.assinaturas":["Assinaturas","Avisos","Clientes","Processos","Usuarios"],"fluxos.processo":["AgendaEventos","Chat","Clientes","Eventos","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"prazos.memoria":["Feriados","Prazos","Processos","Usuarios"],"fin.resumo":["Avisos","Clientes","Honorarios","Parcelas","Usuarios"],"fin.honorarios":["Clientes","Honorarios","Parcelas","Usuarios"],"fin.honorario":["Clientes","Honorarios","Parcelas","Recebimentos","Usuarios"],"fin.areceber":["Clientes","Honorarios","Parcelas","Usuarios"],"fin.pix":["Clientes","Parcelas","Pix","Usuarios"],"fin.acaoCobranca":["Avisos","Clientes","Honorarios","Parcelas","Usuarios"],"fin.conferencia":["Clientes","Honorarios","Parcelas","Processos","Usuarios"],"indicadores.mes":["AgendaEventos","Assinaturas","Chat","Clientes","Eventos","Honorarios","Intimacoes","Parcelas","Prazos","Processos","Tarefas","Usuarios"],"relatorio.semana":["Clientes","Horas","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"relatorio.cumpridos":["Clientes","Prazos","Processos","Usuarios"],"agenda.listar":["AgendaEventos","Clientes","Feriados","Intimacoes","Prazos","Processos","Usuarios"],"inicio.extras":["AgendaEventos","Assinaturas","Audiencias","Avisos","Clientes","Eventos","Feriados","Honorarios","Parcelas","Processos","Tarefas","Usuarios"],"fin.painel":["Assinaturas","Avisos","Clientes","Despesas","Honorarios","Parcelas","Processos","Usuarios"],"relatorio.geral":["Assinaturas","Avisos","Clientes","Despesas","Intimacoes","Parcelas","Prazos","Processos","Tarefas","Usuarios"],"intimacoes.caixa":["Clientes","Feriados","IaAprendizado","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"intimacoes.obter":["Clientes","Feriados","IaAprendizado","Intimacoes","Prazos","Processos","Tarefas","Usuarios"],"andamentos.importantes":["Avisos","Clientes","Explicacoes","Intimacoes","Processos","Usuarios"],"inss.listar":["Clientes","Inss","Processos","Usuarios"],"inss.obter":["Clientes","Inss","Tarefas","Usuarios"],"horas.listar":["Clientes","Horas","Usuarios"],"comissoes.listar":["Clientes","Comissoes","Usuarios"],"fin.fatura":["Clientes","Despesas","Honorarios","Horas","Parcelas","Usuarios"],"processos.acordoMsg":["Usuarios"],"ia.situacao":["Audiencias","Intimacoes","Processos","ResumosIA","Usuarios"],"crm.listar":["AgendaEventos","Assinaturas","Chat","Clientes","Contatos","Conversas","Eventos","Intimacoes","Leads","Prazos","Processos","Tarefas","Usuarios"],"fin.caixa":["Clientes","Despesas","Honorarios","Parcelas","Usuarios"],"organizar.listar":["Clientes","Intimacoes","Processos","Procuradores","Usuarios"],"fin.alevantar":["Clientes","Honorarios","Tarefas","Usuarios"],"calc.prazo":["Feriados","Usuarios"],"processos.linhaTempo":["Intimacoes","Log","LogArquivo","Prazos","Processos","Tarefas","Usuarios"],"fin.recibos":["Clientes","Honorarios","Parcelas","Usuarios"],"marketing.resumo":["Assinaturas","Clientes","Contatos","Honorarios","Marketing","Parcelas","SiteCliques","Usuarios"],"ia.transcricoes":["Clientes","Processos","Transcricoes","Usuarios"],"marketing.adsPalavras":["AdsComandos","AdsPalavras","Usuarios"],"inicio.adm":["AgendaEventos","Assinaturas","Clientes","Honorarios","Leads","Parcelas","Pix","Prazos","Processos","Usuarios"],"inicio.rh":["Avisos","Clientes","Honorarios","Log","Parcelas","Pix","Usuarios"],"documentos.previa":["Advogados","Avisos","Clientes","Honorarios","ModelosTexto","Parcelas","Processos","Usuarios"]},
  google: ["agenda.criar","agenda.marcarAto","banco.conferir","banco.config","calc.indices","clientes.abrirAcao","clientes.criarPasta","clientes.documentos","clientes.portal","clientes.salvar","clientes.whatsapp","consulta.baixar","consulta.enviar","consulta.processos","crm.consulta","crm.proposta","djen.robo","documentos.assinatura","documentos.gerar","documentos.modelosReler","explicacoes.enviar","ext.analisar","ext.pjePainel","ext.pjeSessao","fin.asaas.cancelar","fin.asaas.config","fin.asaas.gerar","fin.fatura.gerar","fin.levantamento","fin.parcela.pagar","fin.pixLer","fin.recibo.gerar","future.contrato.aditivo","future.contrato.distrato","future.contrato.gerar","future.drive","future.importar","future.importarPasta","future.pessoa.pasta","future.vistoria.enviar","ia.assistente","ia.audioParte","ia.config","ia.explicarAndamento","ia.jurisprudencia","ia.organizarNota","ia.peca","ia.resumirPrazo","ia.resumirProcesso","ia.situacaoRefazer","ia.textoCliente","ia.transcrever","ia.transcricaoResumo","inss.agenda","inss.etapa","inss.trazer","intimacoes.agendar","marketing.gbp","modelos.liberarEdicao","modelos.listar","padroes.guia","prazos.baixarVencidos","processos.apagar","processos.protocolarInss","resumo.email.testar","robo.consertar","robo.rodar","seguranca","site.contato","whats.acao","whats.config","whats.webhook","whatsapp.entrada"],
  tem: function (acao) { return !!ROTAS_MOTOR[acao]; },
  /** Roda a rota como o Apps Script faria (rotear_): permissão do perfil, a conta e os valores escondidos do RH. */
  rodar: function (acao, dados, u, amb) {
    var rota = ROTAS_MOTOR[acao];
    if (!rota) throw new Error('rota fora do motor');
    if (rota.permissao && !(PERFIS[u.perfil] || {})[rota.permissao]) return foraDoNavegador_('permissão');
    AMB = amb; MEMO_LEITURA = {};
    try {
      var res = rota.fn(dados || {}, u, '');
      return PERFIS[u.perfil] && PERFIS[u.perfil].ocultarValores ? valoresDoPerfil_(acao, res, u.perfil) : res;
    } finally { AMB = null; MEMO_LEITURA = null; }
  }
};
})();
