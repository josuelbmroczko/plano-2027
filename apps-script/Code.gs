/**
 * API do app "Plano 2027".
 * Cole este arquivo em Extensões > Apps Script da planilha "Plano de Emagrecimento 2027".
 * Guia completo no README.md do projeto.
 *
 * O app chama esta API com POST (texto JSON): { token, action, payload }.
 * Toda resposta é { ok: true, data } ou { ok: false, error }.
 */

const TZ = 'America/Sao_Paulo';
const START_DATE = new Date(2027, 0, 1);
const PHOTO_FOLDER_NAME = 'Plano 2027 - Fotos';

const ABA = {
  painel: 'Painel',
  diario: 'Diário',
  plano: 'Plano Mensal',
  desafios: 'Desafios',
  medidas: 'Medidas',
  itens: 'Itens',
  precos: 'Preços',
  orcamento: 'Orçamento',
  fotos: 'Fotos',
  fds: 'Fim de Semana',
  cardapio: 'Cardápio',
  alimentos: 'Alimentos', // criada pelo app no primeiro cadastro
  pratos: 'Pratos', // idem
  // Jogo e amigos: o app também cria estas no primeiro uso
  jogadores: 'Jogadores',
  diarioAmigos: 'Diário Amigos',
  dadosAmigos: 'Dados Amigos',
  jogo: 'Jogo',
  historico: 'Histórico',
};

const DONO = 'dono';
const MAX_JOGADORES = 10;
let JOG = DONO; // quem está usando o app neste pedido (quem diz é a Vercel, depois do login)

/* ---------- Entrada ---------- */

function doGet(e) {
  return handle_(e && e.parameter ? e.parameter : {});
}

function doPost(e) {
  let body = {};
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'Corpo da requisição não é JSON.' });
  }
  return handle_(body);
}

function handle_(req) {
  try {
    const token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
    if (!token) throw new Error('A propriedade API_TOKEN não foi configurada no Apps Script.');
    if (req.token !== token) return json_({ ok: false, error: 'Token inválido.', code: 'TOKEN' });

    JOG = req.jogador || DONO;
    if (JOG !== DONO && !jogadores_().some((j) => j.id === JOG)) return json_({ ok: false, code: 'LOGIN', error: 'Esta conta foi removida. Peça um convite novo.' });
    const lista = JOG === DONO ? ACTIONS : ACOES_AMIGO;
    const fn = Object.prototype.hasOwnProperty.call(lista, req.action) && lista[req.action];
    if (!fn) throw new Error('Ação desconhecida: ' + req.action);

    const payload = typeof req.payload === 'string' ? JSON.parse(req.payload) : (req.payload || {});
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      return json_({ ok: true, data: fn(payload) });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Ações ---------- */

const ACTIONS = {
  ping: () => ({ pong: true, hora: Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm') }),
  bootstrap: bootstrap_,
  saveDay: saveDay_,
  addDay: addDay_,
  salvarRotina: salvarRotina_,
  salvarAlimento: salvarAlimento_,
  removerAlimento: (p) => removerNome_(ABA.alimentos, p.nome),
  salvarPrato: salvarPrato_,
  removerPrato: (p) => removerNome_(ABA.pratos, p.nome),
  salvarInscricao: salvarInscricao_,
  removerInscricao: removerInscricao_,
  addPrice: addPrice_,
  deletePrice: deletePrice_,
  saveItem: saveItem_,
  setChallenge: setChallenge_,
  setMonthChallenge: setMonthChallenge_,
  setBudget: setBudget_,
  saveMeasures: saveMeasures_,
  uploadPhoto: uploadPhoto_,
  getPhoto: getPhoto_,
  deletePhoto: deletePhoto_,
  salvarAnalise: salvarAnalise_,
  salvarPerfil: salvarPerfil_,
  registrarAjuste: registrarAjuste_,
  cutucar: cutucar_,
  criarConvite: criarConvite_,
  aceitarConvite: aceitarConvite_,
  credencial: credencial_,
  removerJogador: removerJogador_,
};

/** O que a conta de um amigo pode fazer: só mexer nos próprios registros. */
const ACOES_AMIGO = {
  ping: ACTIONS.ping,
  bootstrap: bootstrapAmigo_,
  saveDay: saveDay_,
  addDay: addDay_,
  salvarRotina: salvarRotina_,
  salvarAlimento: (p) => salvarNaLista_('alimentos', Object.assign({}, p, { nome: texto_(p.nome), medida: texto_(p.medida) })),
  removerAlimento: (p) => tirarDaLista_('alimentos', p.nome),
  salvarPrato: (p) => salvarNaLista_('pratos', Object.assign({}, p, { nome: texto_(p.nome) })),
  removerPrato: (p) => tirarDaLista_('pratos', p.nome),
  salvarInscricao: salvarInscricao_,
  removerInscricao: removerInscricao_,
  saveMeasures: medidasAmigo_,
  salvarPerfil: salvarPerfil_,
  registrarAjuste: registrarAjuste_,
  cutucar: cutucar_,
};

function bootstrap_() {
  return {
    config: readConfig_(),
    plano: readPlano_(),
    diario: readDiario_(),
    desafios: readDesafios_(),
    medidas: readMedidas_(),
    itens: readItens_(),
    precos: readPrecos_(),
    orcamento: readOrcamento_(),
    fotos: readFotos_(),
    fds: readFds_(),
    cardapio: readCardapio_(),
    alimentos: readAlimentos_(),
    pratos: readPratos_(),
    estado: readEstado_(),
    eu: publico_(jogadores_()[0]),
    sala: sala_(),
    historico: readHistorico_(),
    lidoEm: new Date().toISOString(),
  };
}

/* ---------- Leitura ---------- */

function readConfig_() {
  const v = sheet_(ABA.painel).getRange('B7:B10').getValues();
  return { altura: num_(v[0][0]), pesoInicial: num_(v[1][0]), kcalPausa: num_(v[2][0]), metaAno: num_(v[3][0]) };
}

function readPlano_() {
  const v = sheet_(ABA.plano).getRange('A2:O13').getValues();
  return v.map((r, i) => ({
    mes: i + 1,
    fase: r[1],
    pesoInicio: num_(r[2]),
    meta: num_(r[3]),
    kcal: num_(r[5]),
    proteina: num_(r[6]),
    passos: num_(r[7]),
    musculacao: num_(r[8]),
    foco: r[9],
    desafio: r[10],
    pesoReal: num_(r[11]),
    desafioFeito: r[14] === true,
  }));
}

function readDiario_() {
  const v = sheet_(ABA.diario).getRange('A2:P366').getValues();
  return v.map((r) => ({
    data: ymd_(r[0]),
    peso: num_(r[2]),
    media: num_(r[3]),
    metaPeso: num_(r[4]),
    kcal: num_(r[5]),
    metaKcal: num_(r[6]),
    proteina: num_(r[7]),
    passos: num_(r[8]),
    metaPassos: num_(r[9]),
    treino: r[10] || '',
    agua: num_(r[11]),
    sono: num_(r[12]),
    plano: r[13] === true,
    obs: r[14] || '',
    doses: num_(r[15]),
  }));
}

function readDesafios_() {
  const v = sheet_(ABA.desafios).getRange('A2:E49').getValues();
  return v.map((r, i) => ({ row: i + 2, mes: r[0], semana: num_(r[1]), dias: r[2], texto: r[3], feito: r[4] === true }));
}

function readMedidas_() {
  const v = sheet_(ABA.medidas).getRange('A2:J14').getValues();
  return v.map((r, i) => ({
    idx: i,
    data: ymd_(r[0]),
    peso: num_(r[1]),
    cintura: num_(r[2]),
    quadril: num_(r[3]),
    peito: num_(r[4]),
    braco: num_(r[5]),
    coxa: num_(r[6]),
    foto: r[8] === true,
    obs: r[9] || '',
  }));
}

function readItens_() {
  const sh = sheet_(ABA.itens);
  const last = lastRowIn_(sh, 1);
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 6).getValues()
    .filter((r) => r[0] !== '')
    .map((r) => ({ item: r[0], categoria: r[1], unidade: r[2], proteina: num_(r[3]) || 0, troca: r[4] || '', porque: r[5] || '' }));
}

function readPrecos_() {
  const sh = sheet_(ABA.precos);
  const last = lastRowIn_(sh, 1);
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, 9).getValues()
    .map((r, i) => ({
      row: i + 2,
      data: ymd_(r[0]),
      item: r[1],
      mercado: r[2],
      qtd: num_(r[3]),
      unidade: r[4],
      preco: num_(r[5]),
      precoUnid: num_(r[6]),
      custoProt: num_(r[7]),
      obs: r[8] || '',
    }))
    .filter((p) => p.item);
}

function readOrcamento_() {
  const v = sheet_(ABA.orcamento).getRange('B3:B4').getValues();
  return { mensal: num_(v[0][0]) || 0, tolerancia: num_(v[1][0]) || 0.1 };
}

function readFotos_() {
  const sh = sheet_(ABA.fotos);
  const last = lastRowIn_(sh, 1);
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, Math.min(7, sh.getMaxColumns())).getValues()
    .map((r, i) => ({ row: i + 2, data: ymd_(r[0]), tipo: r[1], peso: num_(r[2]), fileId: r[4], obs: r[5] || '', analise: String(r[6] || '') }))
    .filter((f) => f.fileId);
}

function readFds_() {
  const sh = sheet_(ABA.fds);
  const c = sh.getRange('B4:B7').getValues();
  const tabela = sh.getRange('A11:F31').getValues()
    .filter((r) => r[0] !== '')
    .map((r) => ({ item: r[0], porcao: r[1], kcal: num_(r[2]) || 0, doses: num_(r[3]) || 0, troca: r[4] || '', dica: r[5] || '' }));
  return {
    guardar: num_(c[0][0]) || 0,
    extra: num_(c[1][0]) || 0,
    limiteDia: num_(c[2][0]) || 4,
    limiteFds: num_(c[3][0]) || 6,
    tabela: tabela,
  };
}

function readCardapio_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA.cardapio);
  if (!sh) return [];
  return sh.getRange(4, 1, Math.min(60, sh.getMaxRows() - 3), 5).getValues()
    .filter((r) => r[0] && r[1] && num_(r[3]) !== null)
    .map((r) => ({ refeicao: r[0], opcao: r[1], comer: r[2], kcal: num_(r[3]), proteina: num_(r[4]) || 0 }));
}

/* ---------- Escrita ---------- */

const COL_DONO = { peso: 3, kcal: 6, proteina: 8, passos: 9, treino: 11, agua: 12, sono: 13, plano: 14, obs: 15, doses: 16 };
const COL_AMIGO = { peso: 3, kcal: 4, proteina: 5, passos: 6, treino: 7, agua: 8, sono: 9, plano: 10, obs: 11, doses: 12 };
const NUMEROS = ['peso', 'sono', 'passos', 'kcal', 'proteina', 'agua', 'doses'];

/** Onde fica o dia de quem está usando: na aba Diário (dono) ou na Diário Amigos. */
function linhaDia_(data) {
  const row = diarioRow_(data);
  if (JOG === DONO) return { sh: sheet_(ABA.diario), row: row, COL: COL_DONO };
  const sh = abaOuCria_(ABA.diarioAmigos);
  return { sh: sh, row: linhaDoJogador_(sh, data), COL: COL_AMIGO };
}

function saveDay_(p) {
  const l = linhaDia_(p.data);
  const por = (c, v) => l.sh.getRange(l.row, l.COL[c]).setValue(v);
  NUMEROS.forEach((c) => por(c, cell_(p[c])));
  por('treino', texto_(p.treino));
  por('plano', p.plano === true);
  por('obs', semFormula_(p.obs).slice(0, 1000));
  SpreadsheetApp.flush();
  gravarMarcas_(p.data, p.marca);
  registrar_('Registro completo', 'Dia ' + p.data.split('-').reverse().join('/'));
  if (JOG !== DONO) return { data: p.data };
  const r = l.sh.getRange(l.row, 1, 1, 15).getValues()[0];
  return { data: p.data, media: num_(r[3]), metaPeso: num_(r[4]) };
}

/**
 * Registro rápido: soma ou define só alguns campos do dia, sem mexer no resto.
 * p = { data, op, somar: {agua, kcal, proteina, doses}, definir: {peso, sono, passos, kcal, treino, plano…},
 *       marca: {almoco: 745}, desmarca: ['almoco'], usou: 'Omelete rápido' }
 */
function addDay_(p) {
  const l = linhaDia_(p.data);
  const cache = CacheService.getScriptCache();
  const repetido = p.op && cache.get('op:' + p.op); // reenvio da fila: não soma de novo
  if (!repetido) {
    const somar = p.somar || {};
    ['agua', 'kcal', 'proteina', 'doses'].forEach((c) => {
      const n = Number(somar[c]);
      if (!n) return;
      const cel = l.sh.getRange(l.row, l.COL[c]);
      cel.setValue(Math.max(0, Math.round(((num_(cel.getValue()) || 0) + n) * 100) / 100));
    });
    const definir = p.definir || {};
    NUMEROS.forEach((c) => { if (c in definir) l.sh.getRange(l.row, l.COL[c]).setValue(cell_(definir[c])); });
    if ('treino' in definir) l.sh.getRange(l.row, l.COL.treino).setValue(texto_(definir.treino));
    if ('plano' in definir) l.sh.getRange(l.row, l.COL.plano).setValue(definir.plano === true);
    gravarMarcas_(p.data, p.marca, p.desmarca);
    if (p.usou) {
      const usos = prop_(chave_('USOS'), {});
      usos[p.usou] = (usos[p.usou] || 0) + 1;
      setProp_(chave_('USOS'), usos);
    }
    if (p.op) cache.put('op:' + p.op, '1', 21600);
    const t = textoRegistro_(p);
    if (t) registrar_(t[0], t[1]);
    SpreadsheetApp.flush();
  }
  const r = l.sh.getRange(l.row, 1, 1, 16).getValues()[0];
  const v = (c) => r[l.COL[c] - 1];
  const dia = { data: p.data, treino: v('treino') || '', plano: v('plano') === true };
  NUMEROS.forEach((c) => { dia[c] = num_(v(c)); });
  if (JOG === DONO) dia.media = num_(r[3]);
  return dia;
}

function addPrice_(p) {
  if (!p.item) throw new Error('Informe o item.');
  if (!(Number(p.qtd) > 0)) throw new Error('Informe a quantidade.');
  if (!(Number(p.preco) >= 0)) throw new Error('Informe o preço.');

  const itens = readItens_();
  if (!itens.some((i) => i.item.toLowerCase() === String(p.item).toLowerCase())) {
    saveItem_({ item: p.item, categoria: p.categoria || 'Outros', unidade: p.unidade || 'unidade', proteina: p.proteina || 0 });
  }

  const sh = sheet_(ABA.precos);
  const row = lastRowIn_(sh, 1) + 1;
  sh.getRange(row, 1, 1, 4).setValues([[parseYmd_(p.data), p.item, p.mercado || '', Number(p.qtd)]]);
  sh.getRange(row, 6).setValue(Number(p.preco));
  sh.getRange(row, 9).setValue(p.obs || '');
  SpreadsheetApp.flush();
  return readPrecos_().find((x) => x.row === row) || { row };
}

function deletePrice_(p) {
  const sh = sheet_(ABA.precos);
  const row = Number(p.row);
  if (!(row >= 2)) throw new Error('Linha inválida.');
  const item = sh.getRange(row, 2).getValue();
  if (p.item && item !== p.item) throw new Error('A planilha mudou. Atualize o app e tente de novo.');
  sh.deleteRow(row);
  return { removido: row };
}

function saveItem_(p) {
  if (!p.item) throw new Error('Informe o nome do item.');
  const sh = sheet_(ABA.itens);
  const last = lastRowIn_(sh, 1);
  const nomes = last >= 2 ? sh.getRange(2, 1, last - 1, 1).getValues().map((r) => String(r[0]).toLowerCase()) : [];
  const idx = nomes.indexOf(String(p.item).toLowerCase());
  const row = idx >= 0 ? idx + 2 : last + 1;
  const atual = idx >= 0 ? sh.getRange(row, 1, 1, 6).getValues()[0] : ['', '', '', '', '', ''];
  const novo = [
    p.item,
    p.categoria != null ? p.categoria : atual[1],
    p.unidade != null ? p.unidade : atual[2],
    p.proteina != null ? Number(p.proteina) : atual[3],
    p.troca != null ? p.troca : atual[4],
    p.porque != null ? p.porque : atual[5],
  ];
  sh.getRange(row, 1, 1, 6).setValues([novo]);
  return { row };
}

function setChallenge_(p) {
  const row = Number(p.row);
  if (!(row >= 2 && row <= 49)) throw new Error('Desafio inválido.');
  sheet_(ABA.desafios).getRange(row, 5).setValue(p.feito === true);
  return { row, feito: p.feito === true };
}

function setMonthChallenge_(p) {
  const mes = Number(p.mes);
  if (!(mes >= 1 && mes <= 12)) throw new Error('Mês inválido.');
  sheet_(ABA.plano).getRange(mes + 1, 15).setValue(p.feito === true);
  return { mes, feito: p.feito === true };
}

function setBudget_(p) {
  const sh = sheet_(ABA.orcamento);
  if (p.mensal != null) sh.getRange('B3').setValue(Number(p.mensal));
  if (p.tolerancia != null) sh.getRange('B4').setValue(Number(p.tolerancia));
  return readOrcamento_();
}

function saveMeasures_(p) {
  const idx = Number(p.idx);
  if (!(idx >= 0 && idx <= 12)) throw new Error('Mês de medida inválido.');
  const row = idx + 2;
  const sh = sheet_(ABA.medidas);
  sh.getRange(row, 3, 1, 5).setValues([[cell_(p.cintura), cell_(p.quadril), cell_(p.peito), cell_(p.braco), cell_(p.coxa)]]);
  sh.getRange(row, 9, 1, 2).setValues([[p.foto === true, p.obs || '']]);
  return readMedidas_()[idx];
}

/* ---------- Alimentos e pratos próprios ---------- */

const CABECALHO = {
  Alimentos: ['Alimento', 'Grupo', 'Calorias (100 g)', 'Proteína (100 g)', 'Carboidrato (100 g)', 'Gordura (100 g)', 'Fibra (100 g)', 'Medida', 'Gramas da medida'],
  Pratos: ['Prato', 'Itens (alimento: gramas)', 'Calorias', 'Proteína (g)'],
  Jogadores: ['ID', 'Nome', 'Usuário', 'Senha (protegida)', 'Avatar', 'Desde', 'Perfil', 'Ativo'],
  'Diário Amigos': ['ID', 'Data', 'Peso (kg)', 'Calorias', 'Proteína (g)', 'Passos', 'Treino', 'Água (L)', 'Sono (h)', 'Seguiu o plano?', 'Observações', 'Álcool (doses)'],
  'Dados Amigos': ['ID', 'O que é', 'Conteúdo'],
  Jogo: ['ID', 'Data', 'Horários e marcas'],
  Histórico: ['ID', 'Quando', 'Nome', 'O que mudou', 'Detalhe'],
};
const GRUPO_NOME = { prot: 'Proteína', carb: 'Carboidrato', veg: 'Legume', fruta: 'Fruta', outro: 'Outro' };

function linhasDe_(nome) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!sh) return [];
  const last = lastRowIn_(sh, 1);
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, CABECALHO[nome].length).getValues().filter((r) => r[0] !== '');
}

function readAlimentos_() {
  const id = {};
  Object.keys(GRUPO_NOME).forEach((k) => { id[GRUPO_NOME[k].toLowerCase()] = k; });
  return linhasDe_(ABA.alimentos).filter((r) => num_(r[2]) !== null).map((r) => ({
    nome: String(r[0]), grupo: id[String(r[1]).toLowerCase()] || 'outro', kcal: num_(r[2]), proteina: num_(r[3]) || 0, carbo: num_(r[4]) || 0,
    gordura: num_(r[5]) || 0, fibra: num_(r[6]) || 0, medida: String(r[7] || ''), gramas: num_(r[8]) || 100,
  }));
}

function readPratos_() {
  return linhasDe_(ABA.pratos).map((r) => ({
    nome: String(r[0]), kcal: num_(r[2]) || 0, proteina: num_(r[3]) || 0,
    itens: String(r[1]).split(';').map((x) => {
      const i = x.lastIndexOf(':');
      return [x.slice(0, i).trim(), Number(x.slice(i + 1).replace(',', '.'))];
    }).filter((x) => x[0] && x[1] > 0),
  }));
}

/** Texto digitado pela pessoa: sem começar como fórmula e sem os separadores da lista de itens. */
function texto_(s) {
  return semFormula_(String(s || '').replace(/[;\n]/g, ' ')).slice(0, 80);
}

/** Texto que começa com =, + ou - viraria fórmula na planilha. */
function semFormula_(s) {
  return String(s || '').replace(/^[=+\-@\s]+/, '').trim();
}

function abaOuCria_(aba) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(aba);
  if (!sh) {
    sh = ss.insertSheet(aba, ss.getSheets().length);
    sh.getRange(1, 1, 1, CABECALHO[aba].length).setValues([CABECALHO[aba]]);
    sh.setFrozenRows(1);
  }
  return sh;
}

/** Primeira linha livre, aumentando a aba se ela encheu. */
function linhaNova_(sh) {
  const row = lastRowIn_(sh, 1) + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
  return row;
}

function gravarNome_(aba, valores) {
  if (!valores[0]) throw new Error('Informe o nome.');
  const sh = abaOuCria_(aba);
  const row = linhaDoNome_(sh, valores[0]) || linhaNova_(sh);
  sh.getRange(row, 1, 1, valores.length).setValues([valores]);
  return { row: row };
}

function linhaDoNome_(sh, nome) {
  const last = lastRowIn_(sh, 1);
  if (last < 2) return 0;
  const i = sh.getRange(2, 1, last - 1, 1).getValues().map((r) => String(r[0]).toLowerCase()).indexOf(String(nome).toLowerCase());
  return i < 0 ? 0 : i + 2;
}

function removerNome_(aba, nome) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(aba);
  const row = sh && linhaDoNome_(sh, nome);
  if (row) sh.deleteRow(row);
  return { removido: row || 0 };
}

function salvarAlimento_(p) {
  if (num_(p.kcal) === null) throw new Error('Informe as calorias.');
  return gravarNome_(ABA.alimentos, [texto_(p.nome), GRUPO_NOME[p.grupo] || 'Outro', Number(p.kcal), Number(p.proteina) || 0, Number(p.carbo) || 0,
    Number(p.gordura) || 0, Number(p.fibra) || 0, texto_(p.medida), Number(p.gramas) || 100]);
}

function salvarPrato_(p) {
  const itens = (p.itens || []).map((x) => texto_(x[0]) + ': ' + Number(x[1])).join('; ');
  if (!itens) throw new Error('O prato está vazio.');
  return gravarNome_(ABA.pratos, [texto_(p.nome), itens, Number(p.kcal) || 0, Number(p.proteina) || 0]);
}

/* ---------- Rotina, hábitos e avisos (ficam nas propriedades do script, não nas abas) ---------- */

function prop_(nome, padrao) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(nome)) || padrao; } catch (err) { return padrao; }
}

function setProp_(nome, valor) {
  PropertiesService.getScriptProperties().setProperty(nome, JSON.stringify(valor));
}

/** Propriedade de quem está usando. A do dono mantém o nome antigo. */
function chave_(nome) {
  return JOG === DONO ? nome : nome + ':' + JOG;
}

function inscricoes_() {
  const todas = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(todas).filter((k) => k.indexOf('INSC_') === 0).map((k) => JSON.parse(todas[k])).filter((i) => (i.jogador || DONO) === JOG);
}

function chaveInscricao_(endpoint) {
  const h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(endpoint));
  return 'INSC_' + Utilities.base64EncodeWebSafe(h).slice(0, 24);
}

function readEstado_() {
  return { rotina: prop_(chave_('ROTINA'), {}), marcas: readMarcas_()[JOG] || {}, usos: prop_(chave_('USOS'), {}), vistos: prop_(chave_('VISTOS'), {}), aparelhos: inscricoes_().length };
}

/** Marcas de todos: { jogador: { '2027-01-01': { almoco: 745, … } } }. */
function readMarcas_() {
  const m = {};
  linhasDe_(ABA.jogo).forEach((r) => {
    let v = {};
    try { v = JSON.parse(r[2]); } catch (err) { /* linha editada à mão: ignora */ }
    (m[r[0]] = m[r[0]] || {})[ymd_(r[1])] = v;
  });
  return m;
}

/** Linha de quem está usando nesta data; cria se ainda não existe. */
function linhaDoJogador_(sh, data) {
  const last = lastRowIn_(sh, 1);
  if (last >= 2) {
    const i = sh.getRange(2, 1, last - 1, 2).getValues().findIndex((r) => r[0] === JOG && ymd_(r[1]) === data);
    if (i >= 0) return i + 2;
  }
  const row = linhaNova_(sh);
  sh.getRange(row, 1, 1, 2).setValues([[JOG, parseYmd_(data)]]);
  return row;
}

/** Guarda a que horas cada coisa foi feita: serve para aprender os horários e para o jogo. */
function gravarMarcas_(data, marca, desmarca) {
  if (!marca && !(desmarca && desmarca.length)) return;
  const sh = abaOuCria_(ABA.jogo);
  const cel = sh.getRange(linhaDoJogador_(sh, data), 3);
  let d = {};
  try { d = JSON.parse(cel.getValue()) || {}; } catch (err) { /* ainda vazia */ }
  Object.keys(marca || {}).forEach((k) => {
    if (/^[a-zA-Z_]{1,20}$/.test(k) && isFinite(marca[k]) && (k === 'metaAgua' || !(k in d))) d[k] = Number(marca[k]);
  });
  (desmarca || []).forEach((k) => { delete d[k]; });
  cel.setValue(JSON.stringify(d));
}

const NOME_ROTINA = {
  acordar: 'Acordar', cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', treino: 'Treino', jantar: 'Jantar', dormir: 'Dormir', diasTreino: 'Dias de treino',
  atrasoFds: 'Atraso no fim de semana (min)', metaAgua: 'Meta de água (L)', intervaloAgua: 'Lembrar de beber a cada (min)', aprender: 'Aprender meus horários',
};

function salvarRotina_(p) {
  const antes = prop_(chave_('ROTINA'), {}), r = p.rotina || {};
  const txt = (v) => (v === undefined ? 'padrão' : v === true ? 'sim' : v === false ? 'não' : String(v));
  const mudou = Object.keys(NOME_ROTINA).filter((k) => k in r && JSON.stringify(r[k]) !== JSON.stringify(antes[k])).map((k) => NOME_ROTINA[k] + ': ' + txt(antes[k]) + ' → ' + txt(r[k]));
  setProp_(chave_('ROTINA'), r);
  if (Object.keys(antes).length && mudou.length) registrar_('Você mudou a rotina', mudou.join('; '));
  if (r.modo && JSON.stringify(r.modo) !== JSON.stringify(antes.modo)) registrar_('Tipo de dia', texto_(r.modo.id));
  return { rotina: r };
}

/* ---------- Histórico: tudo o que mudou, com data e hora ---------- */

function registrar_(oque, detalhe, quem) {
  const sh = abaOuCria_(ABA.historico);
  const id = quem || JOG;
  const j = jogadores_().filter((x) => x.id === id)[0];
  const row = linhaNova_(sh);
  sh.getRange(row, 1, 1, 5).setValues([[id, new Date(), j ? j.nome : '', oque, semFormula_(detalhe).slice(0, 400)]]);
  sh.getRange(row, 2).setNumberFormat('dd/MM/yyyy HH:mm');
  if (row > 6000) sh.deleteRows(2, 1000);
}

function readHistorico_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA.historico);
  const last = sh ? lastRowIn_(sh, 1) : 0;
  if (last < 2) return [];
  const de = Math.max(2, last - 500);
  return sh.getRange(de, 1, last - de + 1, 5).getValues().filter((r) => r[0] === JOG).slice(-60).reverse()
    .map((r) => ({ quando: r[1] instanceof Date ? r[1].toISOString() : '', oque: String(r[3]), detalhe: String(r[4]) }));
}

/** Resumo de um registro rápido. Marcas do jogo sozinhas não viram histórico. */
function textoRegistro_(p) {
  const s = p.somar || {}, d = p.definir || {}, m = p.marca || {}, br = (n) => (n < 0 ? 'menos ' : '') + String(Math.abs(n)).replace('.', ',');
  const ref = ['cafe', 'almoco', 'lanche', 'jantar'].filter((k) => k in m)[0];
  const l = [];
  if (s.agua) l.push(br(s.agua) + ' L de água');
  if (s.kcal) l.push(br(Math.round(s.kcal)) + ' kcal');
  if (s.proteina) l.push(br(Math.round(s.proteina)) + ' g de proteína');
  if (s.doses) l.push(br(s.doses) + ' dose(s)');
  if (d.peso) l.push('peso ' + br(d.peso) + ' kg');
  if (d.sono) l.push('sono ' + br(d.sono) + ' h');
  if (d.passos) l.push(d.passos + ' passos');
  if (d.treino) l.push(texto_(d.treino));
  if (p.usou) l.push(texto_(p.usou));
  if (!l.length && m.fechar === undefined && !ref) return null;
  const nome = p.desfeito ? 'Desfeito' : m.fechar !== undefined ? 'Dia fechado' : ref ? NOME_ROTINA[ref] : 'Registro';
  return [nome, (ref && m['pulou_' + ref] ? 'refeição pulada' : l.join(', '))];
}

/** O app percebeu um hábito novo e ajustou um horário. p = { vistos, texto } */
function registrarAjuste_(p) {
  setProp_(chave_('VISTOS'), p.vistos || {});
  if (p.texto) registrar_('O app se ajustou a você', p.texto);
  return {};
}

/* ---------- Jogadores e convites ---------- */

/** O dono vem sempre primeiro, mesmo antes de escolher nome e avatar. Contas removidas ficam de fora. */
function jogadores_() {
  const l = linhasDe_(ABA.jogadores).map((r, i) => {
    let perfil = {};
    try { perfil = JSON.parse(r[6]) || {}; } catch (err) { /* sem perfil ainda */ }
    return { row: i + 2, id: String(r[0]), nome: String(r[1]), usuario: String(r[2]), senha: String(r[3]), avatar: String(r[4]), desde: ymd_(r[5]), perfil: perfil, ativo: r[7] === true };
  }).filter((j) => j.ativo);
  const dono = l.filter((j) => j.id === DONO)[0] || { id: DONO, nome: 'Dono do plano', usuario: '', avatar: '🦊', perfil: {}, novo: true };
  return [dono].concat(l.filter((j) => j.id !== DONO));
}

function publico_(j) {
  return { id: j.id, nome: j.nome, avatar: j.avatar, usuario: j.usuario, novo: !!j.novo };
}

function salvarPerfil_(p) {
  const j = jogadores_().filter((x) => x.id === JOG)[0];
  const sh = abaOuCria_(ABA.jogadores);
  if (j.novo) {
    j.row = linhaNova_(sh);
    sh.getRange(j.row, 1, 1, 8).setValues([[DONO, '', '', '', '', new Date(), '{}', true]]);
  }
  const nome = texto_(p.nome || j.nome).slice(0, 20);
  if (!nome) throw new Error('Informe o nome.');
  sh.getRange(j.row, 2).setValue(nome);
  sh.getRange(j.row, 5).setValue(texto_(p.avatar || j.avatar).slice(0, 8));
  if (p.perfil && JOG !== DONO) {
    const limpo = {};
    ['peso', 'altura', 'idade', 'pesoMeta', 'kcal', 'proteina', 'passos', 'agua'].forEach((c) => { limpo[c] = num_(p.perfil[c]); });
    ['sexo', 'objetivo'].forEach((c) => { limpo[c] = texto_(p.perfil[c]).slice(0, 12); });
    if (!(limpo.kcal >= 1200 && limpo.kcal <= 6000)) throw new Error('Calorias fora do normal. Use 1.200 ou mais.');
    limpo.desde = j.perfil.desde || ymd_(new Date());
    sh.getRange(j.row, 7).setValue(JSON.stringify(limpo));
    registrar_('Metas', limpo.kcal + ' kcal, ' + limpo.proteina + ' g de proteína, ' + limpo.passos + ' passos, ' + String(limpo.agua).replace('.', ',') + ' L de água');
    return { nome: nome, avatar: p.avatar || j.avatar, perfil: limpo };
  }
  return { nome: nome, avatar: p.avatar || j.avatar };
}

/** Link de uso único, válido por 7 dias. Com p.jogador, serve para criar uma senha nova. */
function criarConvite_(p) {
  const l = jogadores_();
  if (p.jogador && (p.jogador === DONO || !l.some((j) => j.id === p.jogador))) throw new Error('Jogador não encontrado.');
  if (!p.jogador && l.length >= MAX_JOGADORES) throw new Error('O jogo aceita até ' + MAX_JOGADORES + ' pessoas.');
  const c = prop_('CONVITES', {}), agora = Date.now();
  Object.keys(c).forEach((k) => { if (c[k].exp < agora) delete c[k]; });
  if (Object.keys(c).length >= 20) throw new Error('Há convites demais em aberto. Espere alguns vencerem.');
  const codigo = Utilities.getUuid().replace(/-/g, '');
  c[codigo] = { exp: agora + 7 * 86400000, jogador: p.jogador || '' };
  setProp_('CONVITES', c);
  return { codigo: codigo, nome: p.jogador ? l.filter((j) => j.id === p.jogador)[0].nome : '' };
}

/** A senha já chega protegida (scrypt) da Vercel. Aqui ela nunca aparece aberta. */
function aceitarConvite_(p) {
  const c = prop_('CONVITES', {}), conv = Object.prototype.hasOwnProperty.call(c, p.codigo) ? c[p.codigo] : null;
  if (!conv || conv.exp < Date.now()) throw new Error('Este convite já foi usado ou venceu. Peça outro.');
  if (!/^scrypt:/.test(p.senha || '')) throw new Error('Senha inválida.');
  const l = jogadores_(), sh = abaOuCria_(ABA.jogadores);
  let j;
  if (conv.jogador) {
    j = l.filter((x) => x.id === conv.jogador)[0];
    if (!j) throw new Error('Esta conta foi removida.');
    sh.getRange(j.row, 4).setValue(p.senha);
  } else {
    const nome = texto_(p.nome).slice(0, 20), usuario = String(p.usuario || '').toLowerCase();
    if (!nome) throw new Error('Informe o nome.');
    if (!/^[a-z][a-z0-9._]{2,19}$/.test(usuario)) throw new Error('O usuário precisa ter de 3 a 20 letras ou números, começando por letra.');
    if (['dono', 'admin', 'plano'].indexOf(usuario) >= 0 || l.some((x) => x.usuario === usuario)) throw new Error('Esse usuário já existe. Escolha outro.');
    if (l.length >= MAX_JOGADORES) throw new Error('O jogo já está cheio.');
    j = { id: 'j_' + Utilities.getUuid().replace(/-/g, '').slice(0, 10), usuario: usuario, nome: nome };
    sh.getRange(linhaNova_(sh), 1, 1, 8).setValues([[j.id, nome, usuario, p.senha, texto_(p.avatar || '🐸').slice(0, 8), new Date(), '{}', true]]);
    registrar_('Entrou no jogo', nome, j.id);
  }
  delete c[p.codigo];
  setProp_('CONVITES', c);
  return { id: j.id, usuario: j.usuario };
}

function credencial_(p) {
  const j = jogadores_().filter((x) => x.id !== DONO && x.usuario === String(p.usuario || '').toLowerCase())[0];
  return j ? { id: j.id, senha: j.senha } : { id: '', senha: '' };
}

/** Tira do jogo e desliga os avisos. Os registros continuam na planilha. */
function removerJogador_(p) {
  const j = jogadores_().filter((x) => x.id === p.jogador && x.id !== DONO)[0];
  if (!j) throw new Error('Jogador não encontrado.');
  sheet_(ABA.jogadores).getRange(j.row, 8).setValue(false);
  JOG = j.id;
  inscricoes_().forEach((i) => removerInscricao_({ endpoint: i.endpoint }));
  JOG = DONO;
  return { removido: j.id };
}

/** Devolve os aparelhos de quem vai receber. Só a Vercel chama; até 3 por dia para cada amigo. */
function cutucar_(p) {
  const l = jogadores_(), eu = l.filter((x) => x.id === JOG)[0], alvo = l.filter((x) => x.id === p.para && x.id !== JOG)[0];
  if (!alvo) throw new Error('Jogador não encontrado.');
  const dia = ymd_(new Date()), c = prop_('CUTUCOES', {}), n = c.data === dia ? c.n : {}, k = JOG + '>' + alvo.id;
  if ((n[k] || 0) >= 3) throw new Error('Você já chamou ' + alvo.nome + ' 3 vezes hoje. Amanhã tem mais.');
  JOG = alvo.id;
  const aparelhos = inscricoes_(), avisos = (prop_(chave_('ROTINA'), {}).avisos || {}).jogo !== false;
  JOG = eu.id;
  if (!aparelhos.length || !avisos) throw new Error(alvo.nome + ' não está com os avisos do jogo ligados.');
  n[k] = (n[k] || 0) + 1;
  setProp_('CUTUCOES', { data: dia, n: n });
  return { de: eu.nome, para: alvo.nome, inscricoes: aparelhos };
}

/* ---------- Dados dos amigos ---------- */

function docs_(id) {
  const d = {};
  linhasDe_(ABA.dadosAmigos).filter((r) => r[0] === id).forEach((r) => { try { d[r[1]] = JSON.parse(r[2]); } catch (err) { /* editado à mão */ } });
  return d;
}

function setDoc_(nome, valor) {
  const txt = JSON.stringify(valor);
  if (txt.length > 45000) throw new Error('A lista está cheia. Apague alguns itens.');
  const sh = abaOuCria_(ABA.dadosAmigos), last = lastRowIn_(sh, 1);
  const i = last < 2 ? -1 : sh.getRange(2, 1, last - 1, 2).getValues().findIndex((r) => r[0] === JOG && r[1] === nome);
  sh.getRange(i >= 0 ? i + 2 : linhaNova_(sh), 1, 1, 3).setValues([[JOG, nome, txt]]);
}

function salvarNaLista_(nome, item) {
  if (!item.nome) throw new Error('Informe o nome.');
  const l = (docs_(JOG)[nome] || []).filter((x) => x.nome.toLowerCase() !== item.nome.toLowerCase());
  setDoc_(nome, l.concat([item]));
  return {};
}

function tirarDaLista_(nome, item) {
  setDoc_(nome, (docs_(JOG)[nome] || []).filter((x) => x.nome.toLowerCase() !== String(item).toLowerCase()));
  return {};
}

function medidasAmigo_(p) {
  const idx = Number(p.idx);
  if (!(idx >= 0 && idx <= 12)) throw new Error('Mês de medida inválido.');
  const m = docs_(JOG).medidas || {};
  m[idx] = { cintura: num_(p.cintura), quadril: num_(p.quadril), peito: num_(p.peito), braco: num_(p.braco), coxa: num_(p.coxa), foto: false, obs: texto_(p.obs) };
  setDoc_('medidas', m);
  return m[idx];
}

/** Dias de todos os amigos: { jogador: [dia, …] }. */
function readDiarioAmigos_() {
  const d = {}, C = COL_AMIGO;
  linhasDe_(ABA.diarioAmigos).forEach((r) => {
    const x = { data: ymd_(r[1]), treino: r[C.treino - 1] || '', plano: r[C.plano - 1] === true, obs: r[C.obs - 1] || '' };
    NUMEROS.forEach((c) => { x[c] = num_(r[C[c] - 1]); });
    (d[r[0]] = d[r[0]] || []).push(x);
  });
  return d;
}

/** Dados brutos de quem joga. Vai só até a Vercel, que devolve aos celulares apenas os pontos. */
function sala_() {
  const marcas = readMarcas_(), dias = readDiarioAmigos_();
  return jogadores_().map((j) => {
    const x = { id: j.id, nome: j.nome, avatar: j.avatar, estado: { rotina: prop_(j.id === DONO ? 'ROTINA' : 'ROTINA:' + j.id, {}), marcas: marcas[j.id] || {} } };
    return j.id === DONO ? Object.assign(x, { diario: readDiario_(), plano: readPlano_() }) : Object.assign(x, { amigo: true, perfil: j.perfil, registros: dias[j.id] || [] });
  });
}

function bootstrapAmigo_() {
  const j = jogadores_().filter((x) => x.id === JOG)[0], d = docs_(JOG);
  return {
    amigo: true, eu: publico_(j), perfil: j.perfil, registros: readDiarioAmigos_()[JOG] || [], alimentos: d.alimentos || [], pratos: d.pratos || [], medidas: d.medidas || {},
    cardapio: readCardapio_(), estado: readEstado_(), sala: sala_(), historico: readHistorico_(), lidoEm: new Date().toISOString(),
  };
}

/* ---------- Aparelhos e disparo dos avisos ---------- */

function salvarInscricao_(p) {
  if (!p.inscricao || !p.inscricao.endpoint) throw new Error('Inscrição de avisos inválida.');
  const props = PropertiesService.getScriptProperties();
  props.setProperty(chaveInscricao_(p.inscricao.endpoint), JSON.stringify(Object.assign({}, p.inscricao, { jogador: JOG })));
  if (/^https:\/\//.test(p.appUrl || '')) props.setProperty('APP_URL', p.appUrl);
  ligarGatilho_();
  return { aparelhos: inscricoes_().length };
}

function removerInscricao_(p) {
  const props = PropertiesService.getScriptProperties(), k = chaveInscricao_(p.endpoint);
  const i = JSON.parse(props.getProperty(k) || '{}');
  if ((i.jogador || DONO) === JOG) props.deleteProperty(k);
  return { aparelhos: inscricoes_().length };
}

function ligarGatilho_() {
  const existe = ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'dispararAvisos');
  if (!existe) ScriptApp.newTrigger('dispararAvisos').timeBased().everyMinutes(15).create();
}

/** Roda sozinha a cada 15 minutos: manda os dados para a Vercel, que decide e envia os avisos da hora. */
function dispararAvisos() {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('APP_URL');
  const lista = [];
  jogadores_().forEach((j) => {
    JOG = j.id;
    const aparelhos = inscricoes_();
    if (aparelhos.length) lista.push({ id: j.id, inscricoes: aparelhos, enviados: prop_(chave_('ENVIADOS'), {}) });
  });
  JOG = DONO;
  if (!url || !lista.length) return;

  const resp = UrlFetchApp.fetch(url + '/api/avisos', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + props.getProperty('API_TOKEN') },
    payload: JSON.stringify({
      dono: { config: readConfig_(), desafios: readDesafios_(), fds: readFds_(), cardapio: readCardapio_(), usos: prop_('USOS', {}) },
      sala: sala_(), jogadores: lista, ranking: prop_('RANKING', null),
    }),
    muteHttpExceptions: true,
  });
  if (resp.getResponseCode() !== 200) throw new Error('A Vercel respondeu ' + resp.getResponseCode() + ': ' + resp.getContentText().slice(0, 200));

  const r = JSON.parse(resp.getContentText()).data;
  if (r.ranking) setProp_('RANKING', r.ranking);
  lista.forEach((j) => {
    JOG = j.id;
    const saiu = r.enviados[j.id] || [];
    if (saiu.length) setProp_(chave_('ENVIADOS'), { data: r.data, ids: (j.enviados.data === r.data ? j.enviados.ids : []).concat(saiu) });
    j.inscricoes.filter((i) => r.mortas.indexOf(i.endpoint) >= 0).forEach((i) => removerInscricao_({ endpoint: i.endpoint }));
  });
  JOG = DONO;
}

/* ---------- Fotos (ficam privadas no seu Google Drive) ---------- */

function photoFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PHOTO_FOLDER_ID');
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (err) { /* pasta apagada: cria outra */ }
  }
  const folder = DriveApp.createFolder(PHOTO_FOLDER_NAME);
  props.setProperty('PHOTO_FOLDER_ID', folder.getId());
  return folder;
}

function uploadPhoto_(p) {
  if (!p.base64) throw new Error('Foto vazia.');
  const mime = p.mime || 'image/jpeg';
  const nome = (p.data || ymd_(new Date())) + '_' + (p.tipo || 'foto') + '_' + Date.now() + '.jpg';
  const blob = Utilities.newBlob(Utilities.base64Decode(p.base64), mime, nome);
  const file = photoFolder_().createFile(blob);

  const sh = sheet_(ABA.fotos);
  const row = lastRowIn_(sh, 1) + 1;
  sh.getRange(row, 1, 1, 6).setValues([[parseYmd_(p.data), p.tipo || '', cell_(p.peso), file.getUrl(), file.getId(), p.obs || '']]);
  return { row, fileId: file.getId(), data: p.data, tipo: p.tipo || '', peso: num_(p.peso), obs: p.obs || '' };
}

function getPhoto_(p) {
  const file = DriveApp.getFileById(p.fileId);
  const folderId = photoFolder_().getId();
  const parents = file.getParents();
  let ok = false;
  while (parents.hasNext()) if (parents.next().getId() === folderId) ok = true;
  if (!ok) throw new Error('Essa foto não está na pasta do app.');
  let blob = null;
  if (p.thumb) {
    try { blob = file.getThumbnail(); } catch (err) { blob = null; }
  }
  if (!blob) blob = file.getBlob();
  return { fileId: p.fileId, dataUrl: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
}

/** Texto da análise do físico, na coluna G (criada no primeiro uso). */
function salvarAnalise_(p) {
  const sh = sheet_(ABA.fotos);
  const row = Number(p.row);
  if (!(row >= 2) || sh.getRange(row, 5).getValue() !== p.fileId) throw new Error('A planilha mudou. Atualize o app e tente de novo.');
  if (sh.getMaxColumns() < 7) sh.insertColumnAfter(6);
  sh.getRange(1, 7).setValue('Análise');
  const texto = String(p.analise || '').replace(/^[=+\-@\s]+/, '').trim().slice(0, 4000);
  sh.getRange(row, 7).setValue(texto);
  return { row: row, analise: texto };
}

function deletePhoto_(p) {
  const sh = sheet_(ABA.fotos);
  const row = Number(p.row);
  const id = sh.getRange(row, 5).getValue();
  if (id !== p.fileId) throw new Error('A planilha mudou. Atualize o app e tente de novo.');
  try { DriveApp.getFileById(id).setTrashed(true); } catch (err) { /* já não existe */ }
  sh.deleteRow(row);
  return { removido: row };
}

/* ---------- Utilitários ---------- */

function sheet_(nome) {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(nome);
  if (!sh) throw new Error('A aba "' + nome + '" não existe. Ela foi renomeada ou apagada?');
  return sh;
}

function lastRowIn_(sh, col) {
  const max = sh.getMaxRows();
  const vals = sh.getRange(1, col, max, 1).getValues();
  for (let i = vals.length - 1; i >= 0; i--) if (vals[i][0] !== '' && vals[i][0] !== null) return i + 1;
  return 0;
}

function diarioRow_(ymd) {
  const d = parseYmd_(ymd);
  const dias = Math.round((d.getTime() - START_DATE.getTime()) / 86400000);
  if (dias < 0 || dias > 364) throw new Error('O diário vai de 01/01/2027 a 31/12/2027.');
  return dias + 2;
}

function parseYmd_(s) {
  if (s instanceof Date) return s;
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error('Data inválida: ' + s);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function ymd_(d) {
  if (!(d instanceof Date)) return d ? String(d) : '';
  return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function cell_(v) {
  if (v === '' || v === null || v === undefined) return '';
  const n = Number(v);
  return isNaN(n) ? '' : n;
}

/** Rode esta função uma vez pelo editor para autorizar o acesso ao Drive e testar. */
function testarInstalacao() {
  const token = PropertiesService.getScriptProperties().getProperty('API_TOKEN');
  Logger.log(token ? 'API_TOKEN configurado.' : 'FALTA configurar API_TOKEN em Configurações do projeto > Propriedades do script.');
  Logger.log('Pasta de fotos: ' + photoFolder_().getUrl());
  Logger.log('Dias no diário: ' + readDiario_().length);
  Logger.log('Opções no cardápio: ' + readCardapio_().length);
  Logger.log('Gatilhos ativos: ' + ScriptApp.getProjectTriggers().length);
  Logger.log('Aparelhos com avisos: ' + inscricoes_().length);
  Logger.log('Pessoas no jogo: ' + jogadores_().length);
}
