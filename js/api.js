// Fala com a planilha (Apps Script) ou com o modo demonstração.
import { CARDAPIO, CONFIG, PLANO, MESES, DESAFIOS, ITENS, START, FDS, ajusteFds } from './data.js';
import { ymd, parse, addDays, daysInMonth } from './util.js';
import { abrirSala, montar, recalcMedias } from './amigo.js';
import { placar, sorte } from './jogo.js';

const K = { cfg: 'p27_cfg', cache: 'p27_cache', outbox: 'p27_outbox', demo: 'p27_demo', modo: 'p27_modo', quem: 'p27_quem' };

export class ApiError extends Error {
  constructor(msg, code) {
    super(msg);
    this.code = code;
  }
}

export function getCfg() {
  try { return JSON.parse(localStorage.getItem(K.cfg)) || {}; } catch { return {}; }
}
export function setCfg(c) {
  localStorage.setItem(K.cfg, JSON.stringify(c));
}

/* ---------- De onde vêm os dados ----------
   servidor: a Vercel tem as variáveis de ambiente e fala com a planilha (o normal)
   direto:   URL e token digitados neste aparelho (jeito antigo, ainda funciona)
   demo:     dados de exemplo */

export const sessao = { configurado: false, logado: false, jogador: null, push: null, faltando: [], planilha: '' };

export function modo() {
  if (localStorage.getItem(K.modo) === 'servidor') return 'servidor';
  const c = getCfg();
  return c.url && c.token ? 'direto' : 'demo';
}
export function isDemo() {
  return modo() === 'demo';
}
export function precisaEntrar() {
  return sessao.configurado && !sessao.logado;
}

/** Pergunta ao servidor como ele está. Devolve true se a origem dos dados mudou. */
export async function verSessao() {
  const antes = modo() + conta();
  let res;
  try { res = await fetch('/api/sessao', { cache: 'no-store' }); } catch { return false; } // sem internet: segue como estava
  if (res.status === 404) localStorage.removeItem(K.modo); // site sem servidor (só os arquivos)
  if (!res.ok) return modo() + conta() !== antes;
  let s;
  try { s = await res.json(); } catch { return false; }
  Object.assign(sessao, s);
  if (s.configurado) localStorage.setItem(K.modo, 'servidor');
  else localStorage.removeItem(K.modo);
  if (s.logado) localStorage.setItem(K.quem, s.jogador);
  if (s.logado) setCfg({ planilha: s.planilha || getCfg().planilha }); // o token não precisa mais ficar neste aparelho
  return modo() + conta() !== antes;
}

/** Conta usada por último neste aparelho. */
function conta() {
  return localStorage.getItem(K.quem) || 'dono';
}

async function pedir(url, method, corpo) {
  let res;
  try {
    res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
  } catch {
    throw new ApiError('Sem internet.', 'REDE');
  }
  let j;
  try { j = await res.json(); } catch { throw new ApiError(`O servidor respondeu com erro ${res.status}.`, 'HTTP'); }
  if (j.code === 'LOGIN') sessao.logado = false;
  if (!j.ok) throw new ApiError(j.error || 'Erro desconhecido.', j.code || (res.ok ? 'API' : 'HTTP'));
  return j.data;
}

export async function entrar(usuario, senha) {
  await pedir('/api/sessao', 'POST', { usuario, senha });
  if (await verSessao()) clearCache(); // entrou outra pessoa: os dados guardados são de quem saiu
}
export async function jogo(corpo) {
  if (modo() !== 'servidor') throw new ApiError('Isso funciona com a planilha conectada pela Vercel.', 'API');
  return pedir('/api/jogo', 'POST', corpo);
}
export async function aceitarConvite(p) {
  await pedir('/api/jogo', 'POST', { acao: 'aceitar', ...p });
  clearCache();
  await verSessao();
}
export async function sair() {
  await pedir('/api/sessao', 'DELETE');
  sessao.logado = false;
}
export function push(acao, inscricao) {
  return pedir('/api/push', 'POST', { acao, inscricao });
}

export function hoje() {
  return isDemo() ? '2027-02-10' : ymd();
}

/* ---------- Cache local (para abrir rápido e funcionar sem internet) ---------- */

export function getCache() {
  try { return JSON.parse(localStorage.getItem(K.cache)); } catch { return null; }
}
export function setCache(d) {
  try { localStorage.setItem(K.cache, JSON.stringify(d)); } catch { /* sem espaço: segue sem cache */ }
}
export function clearCache() {
  localStorage.removeItem(K.cache);
}

/* ---------- Fila de envios feitos sem internet ---------- */

// Cada conta tem a sua fila: registro de uma pessoa nunca é enviado como se fosse de outra
const filaDe = () => (conta() === 'dono' ? K.outbox : `${K.outbox}:${conta()}`);

const ENFILERAVEIS = ['saveDay', 'addDay', 'salvarRotina', 'salvarAlimento', 'removerAlimento', 'salvarPrato', 'removerPrato', 'addPrice', 'setChallenge', 'setMonthChallenge', 'saveMeasures', 'setBudget'];

export function outbox() {
  try { return JSON.parse(localStorage.getItem(filaDe())) || []; } catch { return []; }
}
function setOutbox(list) {
  localStorage.setItem(filaDe(), JSON.stringify(list));
}

let enviando = null;
/** Envia a fila em ordem. Só tira um registro da fila quando a planilha respondeu sobre ele. */
export function flushOutbox() {
  enviando ||= enviarFila().finally(() => { enviando = null; });
  return enviando;
}
async function enviarFila() {
  const r = { enviados: 0, recusados: [] };
  if (isDemo()) return r;
  while (outbox().length) {
    const job = outbox()[0];
    try {
      await remote(job.action, job.payload);
      r.enviados++;
    } catch (e) {
      if (e.code !== 'API') break; // rede, senha ou servidor: tenta de novo depois
      r.recusados.push(e.message); // a planilha recusou o conteúdo: não adianta insistir
    }
    setOutbox(outbox().slice(1));
  }
  return r;
}

/* ---------- Chamada principal ---------- */

export async function call(action, payload = {}) {
  if (action === 'bootstrap') return ajeitar(await (isDemo() ? demo : remote)(action, payload));
  if (isDemo()) return demo(action, payload);
  // Com coisa na fila, entra atrás dela para a ordem não trocar
  if (outbox().length && ENFILERAVEIS.includes(action)) await flushOutbox();
  try {
    if (outbox().length && ENFILERAVEIS.includes(action)) throw new ApiError('Fila pendente.', 'REDE');
    return await remote(action, payload);
  } catch (e) {
    if (e.code === 'REDE' && ENFILERAVEIS.includes(action)) {
      const fila = outbox();
      fila.push({ action, payload, em: new Date().toISOString() });
      setOutbox(fila);
      return { naFila: true };
    }
    throw e;
  }
}

/** Conta de amigo chega resumida e é montada aqui. Sem a Vercel no meio, o placar também. */
function ajeitar(D) {
  if (D.sala) { D.placar = placar(abrirSala(D.sala), hoje()); delete D.sala; }
  return D.amigo ? montar(D) : D;
}

async function remote(action, payload) {
  if (modo() === 'servidor') return pedir('/api/planilha', 'POST', { action, payload });
  return direto(action, payload);
}

async function direto(action, payload) {
  const c = getCfg();
  let res;
  try {
    res = await fetch(c.url, {
      method: 'POST',
      body: JSON.stringify({ token: c.token, action, payload }),
      redirect: 'follow',
    });
  } catch {
    throw new ApiError('Sem conexão com a planilha.', 'REDE');
  }
  if (!res.ok) throw new ApiError(`A planilha respondeu com erro ${res.status}.`, 'HTTP');
  let j;
  try {
    j = await res.json();
  } catch {
    throw new ApiError('A resposta da planilha não veio em JSON. Confira se a URL termina em /exec e se a implantação está para "Qualquer pessoa".', 'URL');
  }
  if (!j.ok) throw new ApiError(j.error || 'Erro desconhecido na planilha.', j.code || 'API');
  return j.data;
}

export async function testarConexao(url, token) {
  const antigo = getCfg();
  setCfg({ ...antigo, url, token });
  try {
    return await direto('ping', {});
  } finally {
    setCfg(antigo);
  }
}

/** Listas em que o nome identifica a linha (alimentos e pratos próprios). */
export const semNome = (l, nome) => (l || []).filter((x) => x.nome.toLowerCase() !== nome.toLowerCase());
export const comNome = (l, x) => [...semNome(l, x.nome), x];

/* ---------- Registro rápido: a mesma conta que a planilha faz, para a tela responder na hora ---------- */

export function aplicarNoDia(d, p) {
  Object.entries(p.somar || {}).forEach(([c, n]) => { d[c] = Math.max(0, Math.round(((d[c] || 0) + n) * 100) / 100); });
  Object.assign(d, p.definir || {});
}
export function aplicarMarcas(estado, p) {
  estado.marcas ||= {};
  estado.usos ||= {};
  const m = (estado.marcas[p.data] ||= {});
  Object.entries(p.marca || {}).forEach(([k, v]) => { if (k === 'metaAgua') m[k] = v; else m[k] ??= v; });
  (p.desmarca || []).forEach((k) => delete m[k]);
  if (p.usou) estado.usos[p.usou] = (estado.usos[p.usou] || 0) + 1;
}

/* ---------- Modo demonstração: simula a planilha no próprio celular ---------- */

function demoState() {
  try {
    const s = JSON.parse(localStorage.getItem(K.demo));
    if (s) return s;
  } catch { /* recria */ }
  const s = seedDemo();
  saveDemo(s);
  return s;
}
function saveDemo(s) {
  try { localStorage.setItem(K.demo, JSON.stringify(s)); } catch { /* fotos grandes demais: ignora */ }
}
export function resetDemo() {
  localStorage.removeItem(K.demo);
}

function seedDemo() {
  const plano = PLANO.map((p, i) => ({
    mes: i + 1, fase: p[0], pesoInicio: i === 0 ? CONFIG.pesoInicial : PLANO[i - 1][1], meta: p[1], kcal: p[2],
    proteina: p[3], passos: p[4], musculacao: p[5], foco: p[6], desafio: p[7], pesoReal: null, desafioFeito: false,
  }));
  const diario = [];
  for (let i = 0; i < 365; i++) {
    const data = addDays(START, i);
    const m = parse(data).getMonth();
    const dia = parse(data).getDate();
    const p = plano[m];
    diario.push({
      data, peso: null, media: null,
      metaPeso: Math.round((p.pesoInicio + (p.meta - p.pesoInicio) * dia / daysInMonth(data)) * 10) / 10,
      kcal: null, metaKcal: (m === 6 && dia <= 14 ? CONFIG.kcalPausa : p.kcal) + ajusteFds(data), doses: null,
      proteina: null, passos: null, metaPassos: p.passos, treino: '', agua: null, sono: null, plano: false, obs: '',
    });
  }
  // 40 dias de exemplo (01/01 a 09/02) com um pouco de variação
  let peso = 118.4;
  for (let i = 0; i < 40; i++) {
    const d = diario[i];
    peso -= 0.14 + Math.sin(i * 1.7) * 0.25;
    d.peso = Math.round(peso * 10) / 10;
    d.kcal = 1900 + Math.round(Math.sin(i * 2.3) * 250);
    d.proteina = 115 + Math.round(Math.cos(i) * 25);
    d.passos = 4500 + Math.round(Math.sin(i * 0.9) * 2000 + i * 60);
    d.agua = 2 + Math.round(Math.sin(i) * 5) / 10;
    d.sono = 6.5 + Math.round(Math.cos(i * 1.3) * 10) / 10;
    d.treino = i % 3 === 0 ? 'Caminhada' : '';
    const w = parse(d.data).getDay();
    if (w === 5 || w === 6) { d.doses = [3, 5, 4, 2, 6, 3][i % 6]; d.kcal += d.doses * 130; }
    d.plano = d.kcal <= d.metaKcal;
  }
  recalcMedias(diario);

  const desafios = DESAFIOS.map((texto, i) => ({
    row: i + 2, mes: MESES[Math.floor(i / 4)], semana: (i % 4) + 1,
    dias: ['1 a 7', '8 a 14', '15 a 21', '22 ao fim'][i % 4], texto, feito: i < 4,
  }));
  const medidas = Array.from({ length: 13 }, (_, i) => ({
    idx: i, data: i === 0 ? START : ymd(new Date(2027, i, 0)), peso: null, cintura: i === 0 ? 128 : null,
    quadril: null, peito: null, braco: null, coxa: null, foto: i === 0, obs: '',
  }));
  const itens = ITENS.map(([item, categoria, unidade, proteina, troca]) => ({ item, categoria, unidade, proteina, troca, porque: '' }));
  const precos = [];
  const compra = (data, item, mercado, qtd, preco) => precos.push({ data, item, mercado, qtd, preco, obs: '' });
  compra('2027-01-04', 'Peito de frango', 'Mercado A', 2, 39.8);
  compra('2027-01-04', 'Ovos', 'Mercado A', 2.5, 27.5);
  compra('2027-01-04', 'Arroz', 'Mercado A', 5, 29.9);
  compra('2027-01-11', 'Peito de frango', 'Mercado B', 2, 35.8);
  compra('2027-01-11', 'Whey protein', 'Loja online', 0.9, 119.9);
  compra('2027-02-02', 'Peito de frango', 'Mercado A', 2, 44.9);
  compra('2027-02-02', 'Ovos', 'Mercado B', 2.5, 24.9);
  compra('2027-02-02', 'Iogurte natural', 'Mercado A', 7, 27.3);
  compra('2027-02-08', 'Patinho moído', 'Açougue', 1, 46.9);
  compra('2027-02-08', 'Feijão', 'Mercado A', 1, 8.9);
  compra('2027-02-09', 'Diversos (hortifruti)', 'Feira', 1, 210);
  const s = {
    config: { ...CONFIG }, plano, diario, desafios, medidas, itens, precos: [],
    orcamento: { mensal: 800, tolerancia: 0.1 }, fotos: [], nextRow: 2, fds: FDS, cardapio: CARDAPIO, estado: { rotina: {}, marcas: marcasDemo(), usos: {} },
    eu: { id: 'dono', nome: 'Você', avatar: '🦊' }, historico: [],
  };
  precos.forEach((p) => addPriceDemo(s, p));
  return s;
}

function marcasDemo() {
  const m = {};
  for (let i = 0; i < 40; i++) {
    const data = addDays(START, i), n = sorte(data);
    const x = { cafe: 455, almoco: 750 + (n % 40), ok_cafe: 1, ok_almoco: 1 };
    if (n % 3) Object.assign(x, { jantar: 1205, ok_jantar: 1, fechar: 1320, ok_fechar: 1 });
    m[data] = x;
  }
  return m;
}

/** Dois adversários de mentira para a demonstração. */
function salaDemo() {
  const alvo = { metaKcal: 1900, metaProt: 110, metaPassos: 7000, metaAgua: 2.25 };
  return [['demo1', 'Bia', '🐸', 78], ['demo2', 'Rafa', '🐯', 64]].map(([id, nome, avatar, garra]) => ({ id, nome, avatar, metas: alvo,
    dias: Array.from({ length: 41 }, (_, i) => {
      const data = addDays(START, i), fez = (k) => sorte(id + data + k) % 100 < garra;
      const marcas = { cafe: 460, almoco: 750, ...(fez('h') ? { ok_cafe: 1, ok_almoco: 1 } : {}), ...(fez('j') ? { jantar: 1200, fechar: 1310 } : {}) };
      return { data, ...alvo, pesou: fez('p'), kcal: 1800, proteina: fez('g') ? 112 : 70, passos: fez('c') ? 7400 : 3500, treino: fez('t') ? 'Caminhada' : '', agua: fez('a') ? 2.25 : 1.25, sono: 7, marcas };
    }) }));
}

function recalcPlano(s) {
  s.plano.forEach((p, i) => {
    const fim = ymd(new Date(2027, i + 1, 0));
    const ini = addDays(fim, -6);
    const pesos = s.diario.filter((d) => d.data >= ini && d.data <= fim && d.peso !== null).map((d) => d.peso);
    p.pesoReal = pesos.length ? Math.round((pesos.reduce((a, b) => a + b, 0) / pesos.length) * 10) / 10 : null;
  });
  s.medidas.forEach((m) => {
    const d = s.diario.find((x) => x.data === m.data);
    m.peso = d ? d.media : null;
  });
}

function addPriceDemo(s, p) {
  let it = s.itens.find((i) => i.item.toLowerCase() === p.item.toLowerCase());
  if (!it) {
    it = { item: p.item, categoria: p.categoria || 'Outros', unidade: p.unidade || 'unidade', proteina: Number(p.proteina) || 0, troca: '', porque: '' };
    s.itens.push(it);
  }
  const precoUnid = p.preco / p.qtd;
  const row = { row: s.nextRow++, data: p.data, item: it.item, mercado: p.mercado || '', qtd: Number(p.qtd), unidade: it.unidade,
    preco: Number(p.preco), precoUnid, custoProt: it.proteina > 0 ? (precoUnid / it.proteina) * 100 : null, obs: p.obs || '' };
  s.precos.push(row);
  return row;
}

async function demo(action, p) {
  await new Promise((r) => setTimeout(r, 120));
  const s = demoState();
  s.estado ||= { rotina: {}, marcas: {}, usos: {} };
  const pronto = (x) => { recalcPlano(s); saveDemo(s); return x; };
  switch (action) {
    case 'ping': return { pong: true, demo: true };
    case 'bootstrap':
      recalcPlano(s);
      return JSON.parse(JSON.stringify({ fds: FDS, cardapio: CARDAPIO, placar: placar(salaDemo(), hoje()), ...s, fotos: s.fotos.map(({ dataUrl, ...f }) => f), lidoEm: new Date().toISOString() }));
    case 'saveDay': {
      const d = s.diario.find((x) => x.data === p.data);
      if (!d) throw new ApiError('O diário vai de 01/01/2027 a 31/12/2027.');
      Object.assign(d, { peso: p.peso, kcal: p.kcal, proteina: p.proteina, passos: p.passos, treino: p.treino || '', agua: p.agua, sono: p.sono, plano: !!p.plano, obs: p.obs || '', doses: p.doses ?? null });
      recalcMedias(s.diario);
      aplicarMarcas(s.estado, p);
      return pronto({ data: d.data, media: d.media, metaPeso: d.metaPeso });
    }
    case 'addDay': {
      const d = s.diario.find((x) => x.data === p.data);
      if (!d) throw new ApiError('O diário vai de 01/01/2027 a 31/12/2027.');
      aplicarNoDia(d, p);
      recalcMedias(s.diario);
      aplicarMarcas(s.estado, p);
      return pronto({ ...d });
    }
    case 'salvarAlimento': s.alimentos = comNome(s.alimentos, p); return pronto({});
    case 'removerAlimento': s.alimentos = semNome(s.alimentos, p.nome); return pronto({});
    case 'salvarPrato': s.pratos = comNome(s.pratos, p); return pronto({});
    case 'removerPrato': s.pratos = semNome(s.pratos, p.nome); return pronto({});
    case 'salvarPerfil': Object.assign(s.eu, { nome: p.nome, avatar: p.avatar }); return pronto({});
    case 'registrarAjuste':
      s.estado.vistos = p.vistos;
      if (p.texto) (s.historico ||= []).unshift({ quando: new Date().toISOString(), oque: 'O app se ajustou a você', detalhe: p.texto });
      return pronto({});
    case 'criarConvite': case 'removerJogador': throw new ApiError('Isso funciona com a planilha conectada.', 'API');
    case 'salvarRotina': s.estado.rotina = p.rotina; return pronto({});
    case 'addPrice': return pronto(addPriceDemo(s, p));
    case 'deletePrice': s.precos = s.precos.filter((x) => x.row !== p.row); return pronto({ removido: p.row });
    case 'saveItem': {
      const it = s.itens.find((i) => i.item === p.item);
      if (it) Object.assign(it, p); else s.itens.push({ troca: '', porque: '', proteina: 0, ...p });
      return pronto({});
    }
    case 'setChallenge': s.desafios.find((x) => x.row === p.row).feito = !!p.feito; return pronto({});
    case 'setMonthChallenge': s.plano[p.mes - 1].desafioFeito = !!p.feito; return pronto({});
    case 'setBudget': Object.assign(s.orcamento, { mensal: p.mensal ?? s.orcamento.mensal, tolerancia: p.tolerancia ?? s.orcamento.tolerancia }); return pronto(s.orcamento);
    case 'saveMeasures': Object.assign(s.medidas[p.idx], p); return pronto(s.medidas[p.idx]);
    case 'uploadPhoto': {
      const f = { row: s.nextRow++, fileId: 'demo-' + Date.now(), data: p.data, tipo: p.tipo, peso: p.peso, obs: p.obs || '', dataUrl: 'data:image/jpeg;base64,' + p.base64 };
      s.fotos.push(f);
      return pronto({ ...f, dataUrl: undefined });
    }
    case 'getPhoto': {
      const f = s.fotos.find((x) => x.fileId === p.fileId);
      if (!f) throw new ApiError('Foto não encontrada.');
      return { fileId: f.fileId, dataUrl: f.dataUrl };
    }
    case 'salvarAnalise': {
      const f = s.fotos.find((x) => x.fileId === p.fileId);
      if (!f) throw new ApiError('Foto não encontrada.');
      f.analise = p.analise;
      return pronto({});
    }
    case 'deletePhoto': s.fotos = s.fotos.filter((x) => x.fileId !== p.fileId); return pronto({});
    default: throw new ApiError('Ação desconhecida: ' + action);
  }
}
