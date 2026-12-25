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
};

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

    const fn = ACTIONS[req.action];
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

function saveDay_(p) {
  const row = diarioRow_(p.data);
  const sh = sheet_(ABA.diario);
  sh.getRange(row, 3).setValue(cell_(p.peso));
  sh.getRange(row, 6).setValue(cell_(p.kcal));
  sh.getRange(row, 8, 1, 2).setValues([[cell_(p.proteina), cell_(p.passos)]]);
  sh.getRange(row, 11, 1, 6).setValues([[p.treino || '', cell_(p.agua), cell_(p.sono), p.plano === true, p.obs || '', cell_(p.doses)]]);
  SpreadsheetApp.flush();
  gravarMarcas_(p.data, p.marca);
  const r = sh.getRange(row, 1, 1, 15).getValues()[0];
  return { data: p.data, media: num_(r[3]), metaPeso: num_(r[4]) };
}

/**
 * Registro rápido: soma ou define só alguns campos do dia, sem mexer no resto.
 * p = { data, op, somar: {agua, kcal, proteina, doses}, definir: {peso, sono, passos, kcal, treino, plano…},
 *       marca: {almoco: 745}, desmarca: ['almoco'], usou: 'Omelete rápido' }
 */
function addDay_(p) {
  const COL = { peso: 3, kcal: 6, proteina: 8, passos: 9, treino: 11, agua: 12, sono: 13, plano: 14, doses: 16 };
  const row = diarioRow_(p.data);
  const sh = sheet_(ABA.diario);
  const cache = CacheService.getScriptCache();
  const repetido = p.op && cache.get('op:' + p.op); // reenvio da fila: não soma de novo
  if (!repetido) {
    const somar = p.somar || {};
    ['agua', 'kcal', 'proteina', 'doses'].forEach((c) => {
      const n = Number(somar[c]);
      if (!n) return;
      const cel = sh.getRange(row, COL[c]);
      cel.setValue(Math.max(0, Math.round(((num_(cel.getValue()) || 0) + n) * 100) / 100));
    });
    const definir = p.definir || {};
    ['peso', 'sono', 'passos', 'kcal', 'proteina', 'agua', 'doses'].forEach((c) => { if (c in definir) sh.getRange(row, COL[c]).setValue(cell_(definir[c])); });
    if ('treino' in definir) sh.getRange(row, COL.treino).setValue(definir.treino || '');
    if ('plano' in definir) sh.getRange(row, COL.plano).setValue(definir.plano === true);
    gravarMarcas_(p.data, p.marca, p.desmarca);
    if (p.usou) {
      const usos = prop_('USOS', {});
      usos[p.usou] = (usos[p.usou] || 0) + 1;
      setProp_('USOS', usos);
    }
    if (p.op) cache.put('op:' + p.op, '1', 21600);
    SpreadsheetApp.flush();
  }
  const r = sh.getRange(row, 1, 1, 16).getValues()[0];
  return {
    data: p.data, peso: num_(r[2]), media: num_(r[3]), kcal: num_(r[5]), proteina: num_(r[7]), passos: num_(r[8]),
    treino: r[10] || '', agua: num_(r[11]), sono: num_(r[12]), plano: r[13] === true, doses: num_(r[15]),
  };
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
  return String(s || '').replace(/[;\n]/g, ' ').replace(/^[=+\-@\s]+/, '').trim().slice(0, 80);
}

function gravarNome_(aba, valores) {
  if (!valores[0]) throw new Error('Informe o nome.');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(aba);
  if (!sh) {
    sh = ss.insertSheet(aba, ss.getSheets().length);
    sh.getRange(1, 1, 1, CABECALHO[aba].length).setValues([CABECALHO[aba]]);
    sh.setFrozenRows(1);
  }
  const row = linhaDoNome_(sh, valores[0]) || lastRowIn_(sh, 1) + 1;
  if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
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

function inscricoes_() {
  const todas = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(todas).filter((k) => k.indexOf('INSC_') === 0).map((k) => JSON.parse(todas[k]));
}

function chaveInscricao_(endpoint) {
  const h = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(endpoint));
  return 'INSC_' + Utilities.base64EncodeWebSafe(h).slice(0, 24);
}

function readEstado_() {
  return { rotina: prop_('ROTINA', {}), marcas: prop_('MARCAS', {}), usos: prop_('USOS', {}), aparelhos: inscricoes_().length };
}

/** Guarda a que horas cada coisa foi feita, para o app aprender os seus horários (últimos 30 dias). */
function gravarMarcas_(data, marca, desmarca) {
  if (!marca && !(desmarca && desmarca.length)) return;
  const m = prop_('MARCAS', {});
  const d = m[data] || {};
  Object.keys(marca || {}).forEach((k) => { if (!(k in d)) d[k] = Number(marca[k]); });
  (desmarca || []).forEach((k) => { delete d[k]; });
  m[data] = d;
  Object.keys(m).sort().slice(0, -30).forEach((k) => { delete m[k]; });
  setProp_('MARCAS', m);
}

function salvarRotina_(p) {
  setProp_('ROTINA', p.rotina || {});
  return { rotina: p.rotina || {} };
}

function salvarInscricao_(p) {
  if (!p.inscricao || !p.inscricao.endpoint) throw new Error('Inscrição de avisos inválida.');
  const props = PropertiesService.getScriptProperties();
  props.setProperty(chaveInscricao_(p.inscricao.endpoint), JSON.stringify(p.inscricao));
  if (/^https:\/\//.test(p.appUrl || '')) props.setProperty('APP_URL', p.appUrl);
  ligarGatilho_();
  return { aparelhos: inscricoes_().length };
}

function removerInscricao_(p) {
  PropertiesService.getScriptProperties().deleteProperty(chaveInscricao_(p.endpoint));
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
  const lista = inscricoes_();
  if (!url || !lista.length) return;

  const resp = UrlFetchApp.fetch(url + '/api/avisos', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + props.getProperty('API_TOKEN') },
    payload: JSON.stringify({
      dados: {
        config: readConfig_(), plano: readPlano_(), diario: readDiario_(), desafios: readDesafios_(),
        fds: readFds_(), cardapio: readCardapio_(), estado: readEstado_(),
      },
      inscricoes: lista,
      enviados: prop_('ENVIADOS', {}),
    }),
    muteHttpExceptions: true,
  });
  if (resp.getResponseCode() !== 200) throw new Error('A Vercel respondeu ' + resp.getResponseCode() + ': ' + resp.getContentText().slice(0, 200));

  const r = JSON.parse(resp.getContentText()).data;
  const antes = prop_('ENVIADOS', {});
  const ids = antes.data === r.data ? antes.ids : [];
  if (r.enviados.length) setProp_('ENVIADOS', { data: r.data, ids: ids.concat(r.enviados) });
  r.mortas.forEach((endpoint) => removerInscricao_({ endpoint: endpoint }));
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
}
