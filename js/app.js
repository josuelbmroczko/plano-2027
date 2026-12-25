import * as api from './api.js';
import { START, MESES } from './data.js';
import {
  FIM, dia, stats, classeImc, alertas, planoDoMes, desafioDaSemana,
  precoStats, analisarCompra, rankingProteina, orcamentoMes, sugestoesEconomia, itemInfo, fimDeSemana,
} from './rules.js';
import {
  agora, estadoDe, habito, horarios, relogio, minutos, MODOS, REFEICOES, avisosDoDia, diaDificil, eventos, ajustes, modoDoDia,
} from './rotina.js';
import { altitude, diasDe, metasDe, podio, fogueira, resumo, segunda, vivo, TOLERANCIA } from './jogo.js';
import { calcularMetas, recalcMedias, OBJETIVOS } from './amigo.js';
import * as T from './trilha.js';
import * as H from './hoje.js';
import * as P from './prato.js';
import { acharAlimento, totalPrato, porCem } from './alimentos.js';
import * as avisos from './avisos.js';
import { ehCorpo, viewEvolucao, blocoAnalise, paraComparar, pedido, enviar as enviarAnalise } from './fisico.js';
import { animarMedidores, trocarTela, festejar, vibrar, tocar, subir, conquista, somLigado, mudarSom } from './efeitos.js';
import { AJUDA, GRUPOS, REGRAS } from './help.js';
import { ymd, parse, addDays, diffDays, br, brCurto, diaSemana, num, int, brl, esc, toNum } from './util.js';

const VERSAO = '3.0.0';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');

let D = api.getCache();
let diaSel = null;
let ultimoErro = null;
const fotoCache = new Map();
let sujo = false; // há algo digitado e não salvo na tela
let mudancas = 0; // conta registros feitos, para uma leitura antiga não apagar um registro novo
let pendentes = 0;
let desfazer = null;
let formAberto = false;
let telaAtual = null;
let situacaoAvisos = null;
let lidoEm = 0;
let refeicaoPrato = null;

/* ---------- Utilidades de tela ---------- */

function toast(msg, tipo = '') {
  const t = document.createElement('div');
  t.className = `toast ${tipo}`;
  t.innerHTML = msg;
  document.querySelectorAll('.toast').forEach((x) => x !== t && x.remove());
  (document.querySelector('dialog[open]') || document.body).append(t);
  const ms = t.querySelector('button') ? 6000 : 3200;
  setTimeout(() => t.classList.add('sai'), ms);
  setTimeout(() => t.remove(), ms + 500);
}

function helpDoErro(e) {
  return { TOKEN: 'token', URL: 'url-erro', REDE: 'app-erro', HTTP: 'url-erro' }[e.code] || 'app-erro';
}

function mostrarErro(e) {
  ultimoErro = e.message;
  toast(`${esc(e.message)} <a href="#/ajuda/${helpDoErro(e)}">O que fazer</a>`, 'erro');
}

function val(v) {
  return v === null || v === undefined ? '' : String(v).replace('.', ',');
}

function hojeApp() {
  return api.hoje();
}

function agoraMin() {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function diaPadrao() {
  const h = hojeApp();
  return h < START ? START : h > FIM ? FIM : h;
}

function nivelIcone(n) {
  return { perigo: '!', atencao: '!', info: 'i', bom: '✓' }[n] || 'i';
}

/* ---------- Dados ---------- */

async function atualizar(silencioso = false) {
  if (api.precisaEntrar()) return render();
  try {
    const f = await api.flushOutbox();
    if (f.enviados) toast(`${f.enviados} registro(s) da fila enviados à planilha.`);
    if (f.recusados.length) toast(`A planilha recusou ${f.recusados.length} registro(s): ${esc(f.recusados[0])}`, 'erro');
    const antes = mudancas;
    const novo = await api.call('bootstrap');
    // Se algo foi registrado enquanto a planilha respondia, esta leitura já nasceu velha
    if (antes !== mudancas || pendentes || api.outbox().length) return renderStatus();
    D = novo;
    lidoEm = Date.now();
    api.setCache(D);
    perceberHabito();
    if (!silencioso) toast('Dados atualizados.');
  } catch (e) {
    if (e.code === 'LOGIN') return render();
    if (!D) { app.innerHTML = telaSemDados(e); return; }
    if (!(silencioso && e.code === 'REDE')) mostrarErro(e);
  }
  if (!sujo && !document.querySelector('dialog[open]') && !digitando()) {
    render();
    mostrarPodio();
  }
}

/** Se o horário de algo mudou porque a pessoa mudou de hábito, anota no histórico e conta. */
function perceberHabito() {
  const h = hojeApp();
  if (h < START || h > FIM || !D.eu) return;
  const a = ajustes(estadoDe(D), h);
  if (!a) return;
  D.estado.vistos = a.vistos;
  api.setCache(D);
  api.call('registrarAjuste', a).catch(() => {});
  if (a.texto) toast(`Ajustei seus horários: ${esc(a.texto)}.`);
}

/** Como está o jogo agora, já com o que acabou de ser registrado. */
function partida() {
  if (!D?.eu) return null; // planilha com o Code.gs antigo
  const h = hojeApp(), { rotina } = estadoDe(D);
  const r = resumo(diasDe(D, rotina), h, D.eu.id, metasDe(D, rotina, h));
  return { r, h, v: vivo(D.placar, D.eu, r, h) };
}

/** Mostra o que o registro rendeu: metros, missão, altura nova e quem ficou para trás. */
function comemorar(a, b) {
  const m = b.r.hoje - a.r.hoje;
  if (m <= 0) return;
  subir(m);
  const novas = b.r.missoes.filter((x) => x.feita && !a.r.missoes.find((y) => y.id === x.id)?.feita);
  novas.forEach((x) => conquista('🎯', 'Missão cumprida', x.texto));
  const alt = altitude(b.r.total);
  if (alt.nivel > altitude(a.r.total).nivel) conquista('⛰️', alt.nome, `Sua altitude total chegou a ${int(b.r.total)} m.`);
  const passei = b.v.jogadores.filter((j) => j.id !== b.v.eu.id && j.semana < b.r.semana && j.semana >= a.r.semana && j.semana > 0);
  if (passei.length) conquista('🏁', `Você passou ${passei.map((j) => j.nome).join(' e ')}`, `Agora está em ${b.v.eu.pos}º na semana.`);
  if (!a.r.garantido && b.r.garantido && b.r.atual > 1) conquista('🔥', `${b.r.atual} dias seguidos`, 'O dia de hoje já conta.');
  if (!fogueira(a.v).acesa && fogueira(b.v).acesa && b.v.jogadores.length > 1) conquista('🔥', 'A fogueira acendeu', 'A turma chegou junto à meta da semana.');
  const feitas = Object.keys(estadoDe(D).marcas[b.h] || {}).filter((k) => k.startsWith('ok_') || REFEICOES[k]).length;
  tocar(passei.length ? 'passou' : novas.length ? 'missao' : 'ganho', Math.min(9, feitas)); // cada registro do dia soa um pouco mais alto
  if (b.r.bauPronto && !a.r.bauPronto) { festejar(); if (!document.querySelector('dialog[open]')) folha(T.folhaBau()); }
}

/** Na primeira visita da semana, mostra quem venceu a que acabou. */
function mostrarPodio(sempre = false) {
  const g = partida();
  if (!g || (!sempre && (!['hoje', 'jogo'].includes(rota().nome) || document.querySelector('dialog[open]')))) return;
  const p = podio(g.v.jogadores, g.h), chave = `${g.v.eu.id}:${segunda(g.h)}`;
  if (!p || !p.lugares.some((x) => x.id === g.v.eu.id)) { if (sempre) toast('Ainda não há semana completa com dois jogadores.'); return; }
  if (!sempre && localStorage.getItem('p27_podio') === chave) return;
  localStorage.setItem('p27_podio', chave);
  folha(T.folhaPodio(p, g.v.eu));
  if (p.lugares.find((x) => x.id === g.v.eu.id).pos === 1) { festejar(); tocar('bau'); }
}

function digitando() {
  return document.activeElement?.matches('#app input, #app textarea, #app select');
}

function telaSemDados(e) {
  return `<section class="card"><h2>Não consegui carregar os dados</h2><p>${esc(e.message)}</p>
    <p><a class="btn" href="#/config">Abrir configurações</a> <a class="btn sec" href="#/ajuda/${helpDoErro(e)}">O que fazer</a></p></section>`;
}

/* ---------- Roteamento ---------- */

const ROTAS = {
  hoje: viewHoje, progresso: viewProgresso, mercado: viewMercado, item: viewItem, fotos: viewFotos,
  mais: viewMais, desafios: viewDesafios, plano: viewPlano, ajuda: viewAjuda, config: viewConfig, rotina: viewRotina, alimentos: viewAlimentos,
  jogo: viewJogo, perfil: () => (D.eu ? T.viewPerfil(D) : semJogo()), historico: () => T.viewHistorico(D.historico), convite: (arg) => T.viewConvite(arg, api.sessao.logado),
};
const SO_DONO = ['mercado', 'item', 'fotos', 'desafios', 'plano']; // telas do plano do dono da planilha

const semJogo = () => `<section class="card"><h2>Falta atualizar a planilha</h2><p>O jogo precisa do Code.gs novo no Apps Script, publicado como nova versão.</p><a href="#/ajuda/avisos">Como fazer</a></section>`;

function viewJogo() {
  const g = partida();
  return g ? T.viewJogo(g, { dono: !D.amigo, som: somLigado(), partidaDoDia: g.r.partes, novo: D.eu.novo }) : semJogo();
}

function rota() {
  const [, nome = 'hoje', ...resto] = location.hash.split('/');
  let n = Object.hasOwn(ROTAS, nome) ? nome : 'hoje';
  if (D?.amigo && SO_DONO.includes(n)) n = 'hoje';
  if (D?.amigo && !D.temPlano && !['ajuda', 'config', 'convite'].includes(n)) n = 'perfil'; // primeiro as metas, depois o jogo
  return { nome: n, arg: resto.map(decodeURIComponent).join('/') };
}

const ORDEM = ['hoje', 'jogo', 'progresso', 'mercado', 'mais'];
function abaDe(nome) {
  if (nome === 'item' || (nome === 'alimentos' && D?.amigo)) return 'mercado'; // na conta de amigo, essa aba é a de alimentos
  if (nome === 'perfil') return 'jogo';
  return ORDEM.includes(nome) ? nome : 'mais';
}

function render() {
  const { nome, arg } = rota();
  const chave = `${nome}/${nome === 'hoje' ? '' : arg}`;
  if (chave === telaAtual || !telaAtual) return desenhar(nome, arg, chave);
  const de = ORDEM.indexOf(abaDe(telaAtual.split('/')[0])), para = ORDEM.indexOf(abaDe(nome));
  trocarTela(para < de ? 'volta' : 'vai', () => desenhar(nome, arg, chave));
}

function desenhar(nome, arg, chave) {
  const nova = chave !== telaAtual;
  telaAtual = chave;
  // Redesenhar a mesma tela não pode apagar o que está sendo digitado
  const digitado = nova || !sujo ? [] : [...app.querySelectorAll('[data-sujo]')].map((x) => [x.form.dataset.form, x.name, x.value, x.checked]);
  sujo = digitado.length > 0;
  const aba = ORDEM.indexOf(abaDe(nome));
  document.querySelector('nav').style.setProperty('--aba', aba);
  document.querySelectorAll('nav a').forEach((a, i) => {
    a.classList.toggle('ativo', i === aba);
    if (i === aba) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const aba4 = document.querySelector('nav a:nth-of-type(4)');
  aba4.href = D?.amigo ? '#/alimentos' : '#/mercado';
  aba4.lastChild.textContent = D?.amigo ? 'Alimentos' : 'Mercado';
  const entrar = api.precisaEntrar() && !['ajuda', 'convite'].includes(nome);
  document.body.dataset.tela = entrar ? 'entrar' : nome;
  document.body.dataset.fase = H.fase(agoraMin());
  renderStatus();
  if (entrar) app.innerHTML = viewEntrar();
  else if (!D && !['config', 'ajuda', 'convite'].includes(nome)) app.innerHTML = '<div class="espera" aria-label="Carregando"><i></i><i></i><i></i></div>';
  else app.innerHTML = ROTAS[nome](arg);
  digitado.forEach(([form, nome2, valor, marcado]) => {
    const x = app.querySelector(`form[data-form="${form}"]`)?.elements[nome2];
    if (x && 'value' in x) { x.value = valor; x.checked = marcado; x.dataset.sujo = '1'; }
  });
  if (nova) window.scrollTo(0, 0);
  if (entrar || !D) return;
  animarMedidores(app);
  if (nome === 'jogo') T.animarTrilha(app);
  if (nome === 'mercado') atualizarAnalise();
  if (nome === 'fotos') carregarMiniaturas();
  if (nome === 'rotina') verAvisos();
  if (nome === 'hoje') {
    H.animarCeu(app);
    if (arg) { // veio de um aviso, por exemplo #/hoje/almoco
      history.replaceState(null, '', '#/hoje');
      fazer(arg);
    }
  }
}

function viewEntrar() {
  return `<section class="card entrar"><h2>Entrar na subida</h2><p>Este aparelho fica conectado por 6 meses.</p>
    <form data-form="entrar" class="grade"><label class="largo">Usuário<input name="usuario" autocomplete="username" autocapitalize="none" placeholder="O dono do plano deixa em branco"></label>
      <label class="largo">Senha<input type="password" name="senha" autocomplete="current-password" required></label>
      <button class="btn largo">Entrar</button></form></section>`;
}

function renderStatus() {
  const s = $('#status');
  const partes = [];
  if (api.isDemo()) partes.push('<a href="#/config">Dados de exemplo. Conectar a planilha</a>');
  if (!navigator.onLine) partes.push('Sem internet, mas pode registrar');
  const fila = api.outbox().length;
  if (fila) partes.push(`${fila} registro(s) esperando envio`);
  s.innerHTML = partes.join(' · ');
  s.hidden = !partes.length;
}

window.addEventListener('hashchange', render);
window.addEventListener('online', () => atualizar(true));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (diaSel && diaSel < diaPadrao() && !sujo) diaSel = null; // virou o dia com o app aberto
  if (Date.now() - lidoEm > 120000) atualizar(true);
});
setInterval(() => {
  if (!document.hidden && rota().nome === 'hoje' && !sujo && !document.querySelector('dialog[open]') && !app.contains(document.activeElement)) render();
}, 60000);
navigator.serviceWorker?.addEventListener('message', (e) => {
  if (e.data?.abrir) location.hash = e.data.abrir.replace(/^\/?#?/, '#');
  if (e.data?.atualizar) atualizar(true);
});
window.addEventListener('offline', renderStatus);

/* ---------- Hoje ---------- */

function viewHoje() {
  const h = hojeApp();
  if (!diaSel) diaSel = diaPadrao();
  const d = dia(D, diaSel);
  const p = planoDoMes(D, diaSel);
  const E = estadoDe(D);
  const al = alertas(D, h).filter((a) => a.help !== 'comecar'); // a contagem já está no topo
  const des = desafioDaSemana(D, diaSel);
  const st = stats(D, h);
  const ehHoje = diaSel === h;

  let html = '';
  if (ehHoje) {
    const g = partida();
    html += H.ceu(D, E, h, agoraMin()) + (g ? T.faixaHoje(g) : '') + H.modos(E, h) + H.medidores(D, E, h) + (D.amigo ? '' : cardFds(h));
  }
  else if (h < START) {
    html += `<section class="ceu"><div class="chao so"><h2>Faltam ${diffDays(START, h)} dias</h2><p>O plano começa em 01/01/2027. Ligue os avisos e ajuste seus horários antes.</p>
      <div class="acoes"><a class="btn claro" href="#/rotina">Ajustar meu dia</a> <a class="btn claro" href="#/jogo">${D.amigo ? 'Ver a turma' : 'Chamar amigos'}</a></div></div></section>
      <section class="card" ${D.amigo ? 'hidden' : ''}><h3>Para chegar pronto</h3><ul>${AJUDA.comecar.passos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  }

  if (al.length) {
    html += `<section class="alertas">${al.slice(0, 3).map(alertaHtml).join('')}
      ${al.length > 3 ? `<details><summary>Ver mais ${al.length - 3} aviso(s)</summary>${al.slice(3).map(alertaHtml).join('')}</details>` : ''}</section>`;
  }

  if (des) html += `<section class="card">
    <h3>Desafio da semana</h3>
    <label class="check grande"><input type="checkbox" data-act="desafio" data-row="${des.row}" ${des.feito ? 'checked' : ''}> ${esc(des.texto)}</label>
    <p class="muted">Dias ${esc(des.dias)} de ${esc(des.mes)}</p>
    <p><b>Foco do mês:</b> ${esc(p.foco)}</p>
    <p class="muted">${st.sequencia} dia(s) seguidos registrando. ${num(Math.max(0, st.perdido))} kg a menos desde o início.</p>
  </section>`;

  html += `<section class="card"><details data-guarda="form" ${formAberto || !ehHoje ? 'open' : ''}><summary><b>Registro completo do dia</b></summary>
    <div class="datanav">
      <button data-act="dia" data-n="-1" aria-label="Dia anterior">‹</button>
      <div><strong>${ehHoje ? 'Hoje' : esc(diaSemana(diaSel))}</strong><span>${br(diaSel)}, meta ${num(d?.metaPeso)} kg</span></div>
      <button data-act="dia" data-n="1" aria-label="Próximo dia">›</button>
    </div>
    <form data-form="dia" class="grade">
      <label>Peso (kg)<input name="peso" inputmode="decimal" placeholder="ex.: 117,4" value="${val(d?.peso)}"></label>
      <label>Calorias<input name="kcal" inputmode="numeric" placeholder="ex.: 1950" value="${val(d?.kcal)}"></label>
      <label>Proteína (g)<input name="proteina" inputmode="numeric" placeholder="ex.: 140" value="${val(d?.proteina)}"></label>
      <label>Passos<input name="passos" inputmode="numeric" placeholder="ex.: 6500" value="${val(d?.passos)}"></label>
      <label>Treino<select name="treino">${['', 'Treino A', 'Treino B', 'Caminhada', 'Outro exercício', 'Descanso'].map((t) => `<option ${d?.treino === t ? 'selected' : ''} value="${t}">${t || '—'}</option>`).join('')}</select></label>
      <label>Água (litros)<input name="agua" inputmode="decimal" placeholder="ex.: 2,5" value="${val(d?.agua)}"></label>
      <label>Sono (horas)<input name="sono" inputmode="decimal" placeholder="ex.: 7,5" value="${val(d?.sono)}"></label>
      <label ${D.amigo ? 'hidden' : ''}>Álcool (doses)<input name="doses" inputmode="decimal" placeholder="0" value="${val(d?.doses)}"></label>
      <label class="check largo"><input type="checkbox" name="plano" ${d?.plano ? 'checked' : ''}> Segui o plano hoje</label>
      <label class="largo">Observação<textarea name="obs" rows="2" placeholder="O que aconteceu, como foi a fome, humor…">${esc(d?.obs || '')}</textarea></label>
      <button class="btn largo" type="submit">Salvar o dia</button>
    </form>
    ${d?.media ? `<p class="muted">Média de 7 dias: <b>${num(d.media)} kg</b></p>` : ''}
  </details></section>`;
  return html;
}

/* ---------- Registro rápido ---------- */

function folha(html) {
  document.querySelector('dialog.folha')?.remove();
  const f = document.createElement('dialog');
  f.className = 'folha';
  f.innerHTML = `<button class="fechar" data-act="fechar-folha" aria-label="Fechar">×</button>${html}`;
  document.body.append(f);
  f.addEventListener('click', (e) => { if (e.target === f) f.close(); });
  f.addEventListener('close', () => f.remove());
  f.showModal();
}
function fecharFolha() {
  document.querySelector('dialog.folha')?.close();
}

function refeicaoDaVez() {
  const ev = eventos(D, estadoDe(D), diaSel).filter((x) => REFEICOES[x.id]);
  const m = agoraMin();
  return (ev.filter((x) => !x.feito && x.hora <= m + 90).pop() || ev.find((x) => !x.feito) || ev[ev.length - 1]).id;
}

function fazer(id) {
  if (diaSel !== hojeApp()) return;
  if (id === 'agua') {
    const n = agora(D, estadoDe(D), diaSel, agoraMin())?.agua || 0.5;
    registrar({ somar: { agua: n } }, `${Math.round(n * 1000)} ml de água.`);
  }
  else if (id === 'peso') folha(H.folhaPeso(D, diaSel));
  else if (id === 'passos') folha(H.folhaPassos(D, diaSel));
  else if (id === 'treino') folha(H.folhaTreino(D, estadoDe(D), diaSel));
  else if (id === 'fechar') folha(H.folhaFechar(D, diaSel));
  else if (id === 'refeicao' || REFEICOES[id]) folha(H.folhaRefeicao(D, estadoDe(D), diaSel, REFEICOES[id] ? id : refeicaoDaVez()));
}

/** Mostra na hora, manda para a planilha em seguida e volta atrás se ela recusar. */
async function registrar(p, msg, volta = true) {
  const d = dia(D, diaSel);
  const antes = { ...d };
  const marcas = { ...estadoDe(D).marcas[diaSel] };
  const meta = { agua: estadoDe(D).rotina.metaAgua, proteina: planoDoMes(D, diaSel).proteina, passos: d.metaPassos };
  const payload = { ...p, data: diaSel, op: crypto.randomUUID() };
  const g = partida();
  if (g && diaSel === g.h && p.marca) {
    // No horário vale mais. Guarda também a meta de água do dia, para mudar a meta depois não mexer nos dias passados.
    const hs = horarios(estadoDe(D), diaSel), ok = {};
    Object.keys(p.marca).forEach((k) => { if (k in hs && !(k in marcas) && !p.marca[`pulou_${k}`] && Math.abs(p.marca[k] - hs[k]) <= TOLERANCIA) ok[`ok_${k}`] = 1; });
    payload.marca = { ...p.marca, ...ok };
  }
  if (g && volta) payload.marca = { ...payload.marca, metaAgua: meta.agua };
  D.estado ||= {};
  api.aplicarNoDia(d, payload);
  if (D.amigo) recalcMedias(D.diario);
  api.aplicarMarcas(D.estado, payload);
  mudancas++;
  pendentes++;
  api.setCache(D);
  render();
  vibrar();
  if (volta) {
    const campos = [...Object.keys(p.somar || {}), ...Object.keys(p.definir || {})];
    const somar = {}, definir = {};
    campos.forEach((c) => { if (c in (p.somar || {})) somar[c] = Math.round(((antes[c] || 0) - d[c]) * 100) / 100; else definir[c] = antes[c]; });
    desfazer = { data: diaSel, p: { somar, definir, desmarca: Object.keys(payload.marca || {}).filter((k) => !(k in marcas) && k !== 'metaAgua'), desfeito: true } };
    if (msg) toast(`${esc(msg)} <button data-act="desfazer">Desfazer</button>`);
  } else if (msg) toast(esc(msg));
  if (g && diaSel === g.h && !p.desfeito) comemorar(g, partida());
  if (volta && (p.marca?.fechar !== undefined || Object.entries(meta).some(([c, m]) => (antes[c] || 0) < m && (d[c] || 0) >= m))) festejar();
  try {
    const r = await api.call('addDay', payload);
    if (r.naFila) toast('Sem internet: guardei e envio depois.');
    else if (pendentes === 1) { Object.assign(d, r); if (D.amigo) recalcMedias(D.diario); api.setCache(D); }
  } catch (e) {
    Object.assign(d, antes);
    if (D.estado.marcas) D.estado.marcas[payload.data] = marcas;
    api.setCache(D);
    if (/Ação desconhecida/.test(e.message)) e = new Error('A planilha está com o Code.gs antigo. Cole o novo e publique uma nova versão.');
    mostrarErro(e);
  } finally {
    pendentes--;
  }
  if (!pendentes && !sujo && !document.querySelector('dialog[open]')) render();
}

const marcaDe = (id) => ({ [id]: agoraMin() });

function somarRefeicao(tipo, kcal, proteina, nome) {
  fecharFolha();
  return registrar({ somar: { kcal, proteina }, marca: marcaDe(tipo), desmarca: [`pulou_${tipo}`], ...(nome ? { usou: nome } : {}) }, `${nome || REFEICOES[tipo]}: ${kcal} kcal.`);
}

async function mudarRotina(mudar, msg) {
  const antes = D.estado?.rotina;
  const rotina = structuredClone(estadoDe(D).rotina);
  mudar(rotina);
  D.estado = { ...D.estado, rotina, vistos: {} }; // horário mudado à mão não é hábito novo: recomeça a comparação
  mudancas++;
  pendentes++;
  api.setCache(D);
  render();
  try {
    await api.call('salvarRotina', { rotina });
    if (msg) toast(msg);
  } catch (e) {
    D.estado.rotina = antes;
    api.setCache(D);
    render();
    throw /Ação desconhecida/.test(e.message) ? new Error('A planilha está com o Code.gs antigo. Cole o novo e publique uma nova versão.') : e;
  } finally {
    pendentes--;
  }
}

function cardFds(data) {
  const f = fimDeSemana(D, data);
  const d = dia(D, data);
  if (!f.ehFds) {
    return `<section class="card mini fds"><span>Banco do fim de semana: hoje você guarda <b>${f.cfg.guardar} kcal</b> (meta ${int(d?.metaKcal)})</span>
      <a href="#/ajuda/bebida">Como funciona</a></section>`;
  }
  const atalhos = ['Cerveja lata', 'Cachaça', 'Amendoim torrado', 'Cerveja zero'].map((n) => f.cfg.tabela.find((t) => t.item === n)).filter(Boolean);
  const nivel = f.dosesHoje > f.limiteDia || f.dosesFds > f.limiteFds ? 'perigo' : f.dosesHoje >= f.limiteDia - 1 ? 'atencao' : 'bom';
  return `<section class="card fds">
    <h3>Fim de semana</h3>
    <p class="muted">${f.ajuste > 0 ? `Hoje tem <b>+${f.ajuste} kcal</b> do banco da semana (meta ${int(d?.metaKcal)}).` : `Sexta: meta normal (${int(d?.metaKcal)} kcal). O extra vem no sábado e no domingo.`}</p>
    <div class="doses ${nivel}">
      <div><span>Doses hoje</span><b>${num(f.dosesHoje, f.dosesHoje % 1 ? 1 : 0)} / ${f.limiteDia}</b></div>
      <div><span>Desde sexta</span><b>${num(f.dosesFds, f.dosesFds % 1 ? 1 : 0)} / ${f.limiteFds}</b></div>
    </div>
    <div class="atalhos">${atalhos.map((t) => `<button type="button" data-act="fds-add" data-item="${esc(t.item)}">+ ${esc(t.item)}<small>${t.kcal} kcal${t.doses ? ` · ${num(t.doses, t.doses % 1 ? 1 : 0)} dose` : ''}</small></button>`).join('')}</div>
    <div class="grade">
      <label class="largo">Outro item<select data-fds-sel>${f.cfg.tabela.map((t) => `<option value="${esc(t.item)}">${esc(t.item)} (${esc(t.porcao)}, ${t.kcal} kcal)</option>`).join('')}</select></label>
      <button type="button" class="btn sec largo" data-act="fds-add-sel">Somar no dia</button>
    </div>
    <p class="muted">Soma nas calorias e nas doses do dia e já salva.  <a href="#/ajuda/bebida">Regras</a></p>
  </section>`;
}

async function somarFds(nome) {
  const t = fimDeSemana(D, diaSel).cfg.tabela.find((x) => x.item === nome);
  if (!t) return;
  await registrar({ somar: { kcal: t.kcal, ...(t.doses ? { doses: t.doses } : {}) } }, `${t.item}: ${t.kcal} kcal.${t.troca ? ` Mais leve: ${t.troca.toLowerCase()}.` : ''}`);
}

function alertaHtml(a) {
  return `<div class="alerta ${a.nivel}"><span class="ico">${nivelIcone(a.nivel)}</span><div><b>${esc(a.titulo)}</b><p>${esc(a.texto)}</p>
    ${a.help ? `<a href="#/ajuda/${a.help}">O que fazer →</a>` : ''}</div></div>`;
}

/* ---------- Progresso ---------- */

function viewProgresso() {
  const h = hojeApp();
  const st = stats(D, h);
  const idxMed = medidaAtual(h);
  const m = D.medidas[idxMed];
  return `
  <section class="card">
    <div class="linha-titulo"><h2>Progresso</h2>${D.amigo ? '' : '<a href="#/fotos">Fotos</a>'}</div>
    <div class="kpis">
      <div><span>Média 7 dias</span><b>${num(st.media)} kg</b></div>
      <div><span>Perdido</span><b>${num(st.perdido)} kg</b></div>
      <div><span>Falta</span><b>${num(st.falta)} kg</b></div>
      <div><span>IMC</span><b>${num(st.imc)}</b><small>${classeImc(st.imc)}</small></div>
    </div>
    <div class="barra" title="Progresso até a meta do ano"><i style="width:${Math.round(st.progresso * 100)}%"></i></div>
    <p class="muted">${Math.round(st.progresso * 100)}% do caminho até ${num(D.config.metaAno)} kg</p>
    ${grafico(h)}
    ${previsao(h)}
  </section>
  ${cardSemana(h)}
  <section class="card">
    <h3>Última semana</h3>
    <div class="kpis">
      <div><span>Calorias</span><b>${int(st.semana.kcal)}</b></div>
      <div><span>Proteína</span><b>${int(st.semana.proteina)} g</b></div>
      <div><span>Passos</span><b>${int(st.semana.passos)}</b></div>
      <div><span>Sono</span><b>${num(st.semana.sono)} h</b></div>
    </div>
    <p class="muted">${st.diasRegistrados} dias registrados · ${st.diasNoPlano} no plano · ${st.treinosMusc} treinos de musculação</p>
  </section>
  <section class="card">
    <h3>Mês a mês</h3>
    <table class="tabela"><thead><tr><th>Mês</th><th>Meta</th><th>Real</th>${D.amigo ? '' : '<th>Desafio</th>'}</tr></thead><tbody>
    ${D.plano.map((p) => `<tr class="${p.pesoReal ? (p.pesoReal <= p.meta ? 'ok' : 'acima') : ''}">
      <td>${MESES[p.mes - 1]}</td><td>${num(p.meta)}</td><td>${num(p.pesoReal)}</td>
      ${D.amigo ? '' : `<td><input type="checkbox" data-act="desafio-mes" data-mes="${p.mes}" ${p.desafioFeito ? 'checked' : ''} aria-label="Desafio de ${MESES[p.mes - 1]} cumprido"></td>`}</tr>`).join('')}
    </tbody></table>
  </section>
  <section class="card">
    <h3>Medidas</h3>
    <form data-form="medidas" class="grade">
      <label class="largo">Data<select name="idx">${D.medidas.map((x, i) => `<option value="${i}" ${i === idxMed ? 'selected' : ''}>${br(x.data)}${i === 0 ? ' (início)' : ''}</option>`).join('')}</select></label>
      ${['cintura', 'quadril', 'peito', 'braco', 'coxa'].map((c) => `<label>${{ braco: 'Braço' }[c] || c[0].toUpperCase() + c.slice(1)} (cm)<input name="${c}" inputmode="decimal" value="${val(m[c])}"></label>`).join('')}
      <label class="check"><input type="checkbox" name="foto" ${m.foto ? 'checked' : ''}> Tirei a foto</label>
      <label class="largo">Observação<input name="obs" value="${esc(m.obs)}"></label>
      <button class="btn largo">Salvar medidas</button>
    </form>
    ${medidasHist()}
    <p class="muted"><a href="#/ajuda/medidas">Como medir</a></p>
  </section>`;
}

/** Para onde vai o peso no ritmo das últimas 4 semanas. */
function previsao(h) {
  const v = D.diario.filter((d) => d.data <= h && d.data > addDays(h, -28) && d.media !== null);
  if (v.length < 14) return '';
  const ritmo = (v[0].media - v[v.length - 1].media) / Math.max(1, diffDays(v[v.length - 1].data, v[0].data));
  if (ritmo * 7 < 0.1) return '<p class="muted">Nas últimas 4 semanas o peso ficou estável. <a href="#/ajuda/travou">O que fazer</a></p>';
  const prox = D.plano.find((p) => p.meta < v[v.length - 1].media);
  if (!prox) return '';
  const quando = addDays(h, Math.ceil((v[v.length - 1].media - prox.meta) / ritmo));
  return `<p class="previsao">Você perde cerca de <b>${num(ritmo * 7)} kg por semana</b>. Nesse ritmo, chega a ${num(prox.meta)} kg por volta de ${brCurto(quando)}.</p>`;
}

/** Média de calorias por dia da semana comparada com a meta. */
function cardSemana(h) {
  const dias = [1, 2, 3, 4, 5, 6, 0].map((w) => {
    const v = D.diario.filter((d) => d.data < h && d.data >= addDays(h, -56) && d.kcal !== null && d.metaKcal && parse(d.data).getDay() === w);
    return { w, n: v.length, dif: v.length ? v.reduce((s, d) => s + d.kcal - d.metaKcal, 0) / v.length : 0 };
  });
  if (dias.filter((x) => x.n >= 2).length < 5) return '';
  const max = Math.max(200, ...dias.map((x) => Math.abs(x.dif)));
  const dd = diaDificil(D, h);
  return `<section class="card"><h3>Como vai cada dia da semana</h3>
    <div class="dias7">${dias.map((x) => `<div><b class="${x.dif > 0 ? 'cima' : 'baixo'}"><i style="height:${Math.max(4, Math.round((Math.abs(x.dif) / max) * 46))}px"></i></b><span>${['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][x.w]}</span><small>${x.dif > 0 ? '+' : '−'}${int(Math.abs(x.dif))}</small></div>`).join('')}</div>
    <p class="muted">Calorias acima (+) ou abaixo (−) da meta, em média, nas últimas 8 semanas.${dd ? ` O app vai te chamar mais cedo ${dd.w === 0 || dd.w === 6 ? 'no' : 'na'} ${dd.nome}, seu dia mais difícil.` : ''}</p></section>`;
}

function medidaAtual(h) {
  if (h < START) return 0;
  const i = D.medidas.findIndex((m, k) => k > 0 && m.data >= h);
  return i === -1 ? 12 : i;
}

function medidasHist() {
  const com = D.medidas.filter((m) => m.cintura !== null);
  if (!com.length) return '';
  return `<table class="tabela"><thead><tr><th>Data</th><th>Cintura</th><th>Cint. ÷ alt.</th></tr></thead><tbody>
    ${com.map((m) => `<tr><td>${brCurto(m.data)}</td><td>${num(m.cintura)}</td><td class="${m.cintura / (D.config.altura * 100) < 0.5 ? 'ok' : ''}">${num(m.cintura / (D.config.altura * 100), 2)}</td></tr>`).join('')}
  </tbody></table>`;
}

function grafico(h) {
  const comPeso = D.diario.filter((d) => d.media !== null);
  const ultimo = comPeso.length ? comPeso[comPeso.length - 1].data : START;
  let fim = [h, ultimo].sort()[1];
  if (fim < START) return '<p class="muted">O gráfico aparece depois dos primeiros registros de 2027.</p>';
  fim = fim > FIM ? FIM : addDays(fim, 7) > FIM ? FIM : addDays(fim, 7);
  const dias = D.diario.filter((d) => d.data <= fim);
  if (comPeso.length < 2) return '<p class="muted">O gráfico aparece depois de 2 pesagens.</p>';
  const W = 340, H = 190, L = 34, R = 8, T = 10, B = 22;
  const vals = dias.flatMap((d) => [d.metaPeso, d.media, d.peso]).filter((v) => v !== null);
  const min = Math.floor(Math.min(...vals) - 0.5), max = Math.ceil(Math.max(...vals) + 0.5);
  const x = (i) => L + (i / Math.max(1, dias.length - 1)) * (W - L - R);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const linha = (campo) => dias.map((d, i) => (d[campo] === null ? null : `${x(i).toFixed(1)},${y(d[campo]).toFixed(1)}`)).filter(Boolean).join(' ');
  const pontos = dias.map((d, i) => (d.peso === null ? '' : `<circle cx="${x(i).toFixed(1)}" cy="${y(d.peso).toFixed(1)}" r="1.6"/>`)).join('');
  const ticks = [min, (min + max) / 2, max].map((v) => `<text x="${L - 4}" y="${y(v) + 3}" text-anchor="end">${Math.round(v)}</text><line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/>`).join('');
  const meses = dias.map((d, i) => (d.data.endsWith('-01') ? `<text x="${x(i)}" y="${H - 6}">${MESES[parse(d.data).getMonth()].slice(0, 3)}</text>` : '')).join('');
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de peso: média de 7 dias e meta">
    <g class="grade">${ticks}</g><g class="eixo">${meses}</g>
    <polyline class="meta" points="${linha('metaPeso')}"/>
    <g class="pts">${pontos}</g>
    <polyline class="media" pathLength="1" points="${linha('media')}"/>
  </svg>
  <p class="legenda"><span class="l-media"></span> Média 7 dias <span class="l-meta"></span> Meta <span class="l-pts"></span> Pesagem</p>`;
}

/* ---------- Mercado ---------- */

function viewMercado() {
  const h = hojeApp();
  const o = orcamentoMes(D, h);
  const pct = o.mensal ? Math.min(100, Math.round((o.gasto / o.mensal) * 100)) : 0;
  const ritmo = o.gasto > o.mensal ? 'perigo' : o.gasto > o.esperado * (1 + o.tolerancia) ? 'atencao' : 'bom';
  const eco = sugestoesEconomia(D, h);
  const rank = rankingProteina(D).slice(0, 8);
  const ps = precoStats(D);
  const mercados = [...new Set(D.precos.map((p) => p.mercado).filter(Boolean))];
  const recentes = [...D.precos].sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 12);

  return `
  <section class="card">
    <h2>Orçamento de ${MESES[parse(h).getMonth()]}</h2>
    <div class="barra ${ritmo}"><i style="width:${pct}%"></i><b class="marca" style="left:${Math.min(100, (o.esperado / (o.mensal || 1)) * 100)}%"></b></div>
    <div class="kpis">
      <div><span>Gasto</span><b>${brl(o.gasto)}</b></div>
      <div><span>Orçamento</span><b>${brl(o.mensal)}</b></div>
      <div><span>Saldo</span><b class="${o.saldo < 0 ? 'neg' : ''}">${brl(o.saldo)}</b></div>
      <div><span>Previsão do mês</span><b>${brl(o.projecao)}</b></div>
    </div>
    <p class="muted">A marca na barra é quanto já era esperado gastar até hoje (${brl(o.esperado)}). <a href="#/config">Mudar orçamento</a></p>
    ${Object.keys(o.porCategoria).length ? `<ul class="lista-cat">${Object.entries(o.porCategoria).sort((a, b) => b[1] - a[1]).map(([c, v]) => `<li><span>${esc(c)}</span><b>${brl(v)}</b></li>`).join('')}</ul>` : ''}
  </section>

  <section class="card">
    <h3>Registrar compra</h3>
    <form data-form="compra" class="grade" autocomplete="off">
      <label>Data<input type="date" name="data" value="${h}" required></label>
      <label>Mercado<input name="mercado" list="dl-mercados" placeholder="ex.: Atacadão"></label>
      <label class="largo">Item<input name="item" list="dl-itens" placeholder="Comece a digitar…" required data-act="analisar"></label>
      <label>Quantidade <small data-unid>(${'unidade'})</small><input name="qtd" inputmode="decimal" placeholder="ex.: 1,5" required data-act="analisar"></label>
      <label>Preço pago (R$)<input name="preco" inputmode="decimal" placeholder="ex.: 32,90" required data-act="analisar"></label>
      <div class="largo novo-item" hidden>
        <p class="muted">Item novo. Diga como ele é vendido:</p>
        <div class="grade">
          <label>Unidade<select name="unidade">${['kg', 'unidade', 'dúzia', 'litro', 'pacote', 'lata', 'pote', 'caixa'].map((u) => `<option>${u}</option>`).join('')}</select></label>
          <label>Categoria<select name="categoria">${['Proteínas', 'Carboidratos', 'Frutas e verduras', 'Fim de semana', 'Outros'].map((c) => `<option>${c}</option>`).join('')}</select></label>
          <label class="largo">Proteína por unidade (g, opcional)<input name="proteina" inputmode="decimal" placeholder="olhe no rótulo"></label>
        </div>
      </div>
      <div class="largo analise" id="analise"></div>
      <label class="largo">Observação<input name="obs" placeholder="promoção, marca…"></label>
      <button class="btn largo">Salvar compra</button>
    </form>
    <datalist id="dl-itens">${D.itens.map((i) => `<option value="${esc(i.item)}">`).join('')}</datalist>
    <datalist id="dl-mercados">${mercados.map((m) => `<option value="${esc(m)}">`).join('')}</datalist>
  </section>

  ${eco.length ? `<section class="card"><h3>Onde economizar este mês</h3><ul class="lista">
    ${eco.slice(0, 5).map((e) => `<li><div><b>${esc(e.item)}</b> → ${esc(e.troca)}<p class="muted">${esc(e.porque || '')}</p></div><span>${brl(e.gasto)}${e.economia ? `<small>economia ~${brl(e.economia)}</small>` : ''}</span></li>`).join('')}
  </ul><p class="muted"><a href="#/ajuda/orcamento">Mais formas de economizar</a></p></section>` : ''}

  ${rank.length ? `<section class="card"><h3>Proteína mais barata</h3><p class="muted">Custo por 100 g de proteína, pelo último preço que você pagou.</p><ol class="lista">
    ${rank.map((r) => `<li><a href="#/item/${encodeURIComponent(r.item)}">${esc(r.item)}</a><span>${brl(r.custoProt)}</span></li>`).join('')}
  </ol></section>` : ''}

  <section class="card"><h3>Preços por item</h3>
    ${ps.length ? `<ul class="lista">${ps.map((s) => `<li><a href="#/item/${encodeURIComponent(s.item)}">${esc(s.item)}</a>
      <span>${brl(s.ultimo.precoUnid)}/${esc(s.unidade)}<small>menor ${brl(s.menor.precoUnid)}${s.menor.mercado ? ' · ' + esc(s.menor.mercado) : ''}</small></span></li>`).join('')}</ul>`
      : '<p class="muted">Registre a primeira compra para começar a comparar.</p>'}
  </section>

  ${recentes.length ? `<section class="card"><h3>Últimas compras</h3><ul class="lista">
    ${recentes.map((c) => `<li><div><b>${esc(c.item)}</b><p class="muted">${brCurto(c.data)} · ${esc(c.mercado || '')} · ${num(c.qtd, c.qtd % 1 ? 2 : 0)} ${esc(c.unidade || '')}</p></div>
      <span>${brl(c.preco)}<button class="mini-btn" data-act="del-preco" data-row="${c.row}" data-item="${esc(c.item)}" aria-label="Apagar compra">apagar</button></span></li>`).join('')}
  </ul></section>` : ''}`;
}

function atualizarAnalise() {
  const f = $('form[data-form="compra"]');
  if (!f) return;
  const item = f.item.value.trim();
  const info = itemInfo(D, item);
  f.querySelector('.novo-item').hidden = !item || !!info;
  f.querySelector('[data-unid]').textContent = `(${info?.unidade || f.unidade.value})`;
  const qtd = toNum(f.qtd.value), preco = toNum(f.preco.value);
  const a = analisarCompra(D, { item, qtd, preco });
  const box = $('#analise');
  if (!item || !a.precoUnid) { box.innerHTML = info?.troca ? `<div class="alerta info"><span class="ico">i</span><div><p>Troca mais barata: <b>${esc(info.troca)}</b>. ${esc(info.porque || '')}</p></div></div>` : ''; return; }
  box.innerHTML = `<p><b>${brl(a.precoUnid)}</b> por ${esc(a.unidade)}${a.custoProt ? ` · <b>${brl(a.custoProt)}</b> por 100 g de proteína` : ''}</p>
    ${a.msgs.map((m) => `<div class="alerta ${m.nivel}"><span class="ico">${nivelIcone(m.nivel)}</span><div><p>${esc(m.texto)}</p></div></div>`).join('')}`;
}

function viewItem(nome) {
  const s = precoStats(D).find((x) => x.item === nome);
  const info = itemInfo(D, nome);
  if (!s) return `<section class="card"><h2>${esc(nome)}</h2><p>Sem compras registradas.</p><a href="#/mercado">Voltar</a></section>`;
  const compras = D.precos.filter((c) => c.item === nome).sort((a, b) => (a.data < b.data ? 1 : -1));
  return `<section class="card"><a href="#/mercado">← Mercado</a><h2>${esc(nome)}</h2>
    <div class="kpis">
      <div><span>Último</span><b>${brl(s.ultimo.precoUnid)}</b><small>por ${esc(s.unidade)}</small></div>
      <div><span>Menor</span><b>${brl(s.menor.precoUnid)}</b><small>${esc(s.menor.mercado || '')} ${brCurto(s.menor.data)}</small></div>
      <div><span>Média</span><b>${brl(s.media)}</b></div>
      <div><span>100 g proteína</span><b>${s.custoProt ? brl(s.custoProt) : '–'}</b></div>
    </div>
    ${info?.troca ? `<div class="alerta info"><span class="ico">i</span><div><b>Troca mais barata: ${esc(info.troca)}</b><p>${esc(info.porque || '')}</p></div></div>` : ''}
    ${s.mercados.length > 1 ? `<h3>Onde é mais barato</h3><ol class="lista">${s.mercados.map((m) => `<li><span>${esc(m.mercado)}</span><span>${brl(m.media)}<small>média</small></span></li>`).join('')}</ol>` : ''}
    <h3>Histórico</h3><ul class="lista">${compras.map((c) => `<li><div>${br(c.data)} · ${esc(c.mercado || '')}<p class="muted">${num(c.qtd, 2)} ${esc(c.unidade || '')} por ${brl(c.preco)}</p></div>
      <span>${brl(c.precoUnid ?? c.preco / c.qtd)}<button class="mini-btn" data-act="del-preco" data-row="${c.row}" data-item="${esc(c.item)}">apagar</button></span></li>`).join('')}</ul>
  </section>`;
}

/* ---------- Fotos ---------- */

function viewFotos() {
  const h = hojeApp();
  const fotos = [...D.fotos].sort((a, b) => (a.data < b.data ? 1 : -1));
  const frentes = D.fotos.filter((f) => f.tipo === 'Frente').sort((a, b) => (a.data < b.data ? -1 : 1));
  const antes = frentes[0], depois = frentes[frentes.length - 1];
  return `
  <section class="card">
    <h2>Fotos</h2>
    <p class="muted">Ficam privadas no seu Google Drive, na pasta "Plano 2027 - Fotos".</p>
    <form data-form="foto" class="grade">
      <label>Data<input type="date" name="data" value="${h}" required></label>
      <label>Tipo<select name="tipo">${['Frente', 'Lado', 'Costas', 'Refeição', 'Outro'].map((t) => `<option>${t}</option>`).join('')}</select></label>
      <label class="largo">Foto<input type="file" name="arquivo" accept="image/*" required></label>
      <label class="largo">Observação<input name="obs"></label>
      <button class="btn largo">Enviar foto</button>
    </form>
  </section>
  ${antes && depois && antes !== depois ? `<section class="card"><h3>Antes e agora</h3><div class="antes-depois">
    <figure><img data-foto="${antes.fileId}" alt="Foto de ${br(antes.data)}"><figcaption>${br(antes.data)}${antes.peso ? ' · ' + num(antes.peso) + ' kg' : ''}</figcaption></figure>
    <figure><img data-foto="${depois.fileId}" alt="Foto de ${br(depois.data)}"><figcaption>${br(depois.data)}${depois.peso ? ' · ' + num(depois.peso) + ' kg' : ''}</figcaption></figure>
  </div></section>` : ''}
  ${viewEvolucao(D)}
  <section class="card"><h3>Galeria</h3>
    ${fotos.length ? `<div class="galeria">${fotos.map((f) => `<button data-act="ver-foto" data-id="${f.fileId}" data-row="${f.row}">
      <img data-foto="${f.fileId}" data-thumb="1" alt="${esc(f.tipo)} ${br(f.data)}"><span>${brCurto(f.data)} · ${esc(f.tipo)}</span></button>`).join('')}</div>`
      : '<p class="muted">Nenhuma foto ainda. Comece pela foto do "antes", de frente e de lado.</p>'}
  </section>`;
}

async function carregarMiniaturas() {
  for (const img of document.querySelectorAll('img[data-foto]')) {
    const id = img.dataset.foto;
    const chave = id + (img.dataset.thumb ? ':t' : '');
    try {
      if (!fotoCache.has(chave)) fotoCache.set(chave, (await api.call('getPhoto', { fileId: id, thumb: !!img.dataset.thumb })).dataUrl);
      img.src = fotoCache.get(chave);
    } catch {
      img.alt = 'Não carregou';
    }
  }
}

async function comprimir(file, max = 1280, q = 0.8) {
  const url = URL.createObjectURL(file);
  const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL('image/jpeg', q).split(',')[1];
}

async function verFoto(id, row) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = '<div class="modal-box"><p>Carregando…</p></div>';
  document.body.appendChild(m);
  m.addEventListener('click', (e) => { if (e.target === m || e.target.dataset.fechar) m.remove(); });
  try {
    const chave = id + ':f';
    if (!fotoCache.has(chave)) fotoCache.set(chave, (await api.call('getPhoto', { fileId: id })).dataUrl);
    const f = D.fotos.find((x) => x.fileId === id);
    m.querySelector('.modal-box').innerHTML = `<img src="${fotoCache.get(chave)}" alt="">
      <p>${br(f.data)} · ${esc(f.tipo)}${f.peso ? ' · ' + num(f.peso) + ' kg' : ''}</p>${f.obs ? `<p class="muted">${esc(f.obs)}</p>` : ''}
      ${ehCorpo(f) ? blocoAnalise(f) : ''}
      <div class="acoes"><button class="btn sec" data-fechar="1">Fechar</button><button class="btn perigo" data-apagar="1">Apagar foto</button></div>`;
    if (ehCorpo(f)) ligarAnalise(m, f);
    m.querySelector('[data-apagar]').onclick = async () => {
      if (!confirm('Apagar esta foto? Ela vai para a lixeira do seu Google Drive.')) return;
      try {
        await api.call('deletePhoto', { fileId: id, row: Number(row) });
        m.remove();
        toast('Foto apagada.');
        atualizar(true);
      } catch (e) { mostrarErro(e); }
    };
  } catch (e) {
    m.remove();
    mostrarErro(e);
  }
}

async function ligarAnalise(m, f) {
  const bt = m.querySelector('[data-enviar]'), dica = m.querySelector('[data-dica]');
  m.querySelector('[data-guardar]').onclick = async () => {
    const analise = m.querySelector('textarea').value.trim();
    try {
      await api.call('salvarAnalise', { fileId: f.fileId, row: f.row, analise });
      m.remove();
      toast(analise ? 'Análise guardada.' : 'Análise apagada.');
      atualizar(true);
    } catch (e) { mostrarErro(e); }
  };
  // As fotos precisam estar prontas antes do toque: o celular só abre o menu de compartilhar na hora do clique
  bt.disabled = true;
  try {
    const fotos = [];
    for (const x of paraComparar(D, f)) {
      const k = x.fileId + ':f';
      if (!fotoCache.has(k)) fotoCache.set(k, (await api.call('getPhoto', { fileId: x.fileId })).dataUrl);
      fotos.push({ ...x, dataUrl: fotoCache.get(k) });
    }
    bt.disabled = false;
    bt.onclick = async () => { dica.textContent = await enviarAnalise(pedido(D, f), fotos); };
  } catch { dica.textContent = 'Não deu para carregar as fotos. Feche e tente de novo.'; }
}

/* ---------- Mais ---------- */

function viewMais() {
  return `<section class="card"><h2>Mais</h2><ul class="menu">
    <li><a href="#/alimentos">Tabela de alimentos</a></li>
    <li><a href="#/alimentos/prato">Montar e comparar pratos</a></li>
    <li><a href="#/rotina">Meu dia e avisos</a></li>
    <li><a href="#/historico">O que mudou: registros e ajustes</a></li>
    ${D?.amigo ? '<li><a href="#/perfil">Minhas metas</a></li>' : '<li><a href="#/fotos">Fotos e evolução do físico</a></li><li><a href="#/desafios">Desafios da semana e do mês</a></li><li><a href="#/plano">Plano do ano</a></li>'}
    <li><a href="#/ajuda">Ajuda e regras: o que fazer quando algo sai do plano</a></li>
    <li><button data-act="resumo">${D?.amigo ? 'Copiar meu resumo' : 'Copiar resumo para o Claude'}</button></li>
    ${api.getCfg().planilha ? `<li><a href="${esc(api.getCfg().planilha)}" target="_blank" rel="noopener">Abrir a planilha</a></li>` : ''}
    <li><a href="#/config">Configurações</a></li>
  </ul></section>`;
}

function viewDesafios() {
  return `<section class="card"><a href="#/mais">← Mais</a><h2>Desafios</h2>
    ${D.plano.map((p) => `<h3>${MESES[p.mes - 1]}</h3>
      <label class="check grande"><input type="checkbox" data-act="desafio-mes" data-mes="${p.mes}" ${p.desafioFeito ? 'checked' : ''}> <b>Do mês:</b> ${esc(p.desafio)}</label>
      ${D.desafios.filter((x) => x.mes === MESES[p.mes - 1]).map((x) => `<label class="check"><input type="checkbox" data-act="desafio" data-row="${x.row}" ${x.feito ? 'checked' : ''}> Semana ${x.semana}: ${esc(x.texto)}</label>`).join('')}`).join('')}
  </section>`;
}

function viewPlano() {
  return `<section class="card"><a href="#/mais">← Mais</a><h2>Plano do ano</h2>
    ${D.plano.map((p) => `<details><summary><b>${MESES[p.mes - 1]}</b> · ${esc(p.fase)} · meta ${num(p.meta)} kg</summary>
      <p>${int(p.kcal)} kcal · ${int(p.proteina)} g de proteína · ${int(p.passos)} passos · musculação ${p.musculacao}x por semana</p>
      <p><b>Foco:</b> ${esc(p.foco)}</p><p><b>Desafio:</b> ${esc(p.desafio)}</p></details>`).join('')}
  </section>`;
}

function viewAjuda(id) {
  if (id && AJUDA[id]) {
    const a = AJUDA[id];
    return `<section class="card"><a href="#/ajuda">← Ajuda</a><h2>${esc(a.titulo)}</h2>
      <p class="regra">${esc(a.regra)}</p><ol class="passos">${a.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></section>`;
  }
  return `<section class="card"><h2>Regras do sistema</h2><ol class="passos">${REGRAS.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></section>
    ${GRUPOS.map((g) => `<section class="card"><h3>${esc(g.nome)}</h3><ul class="menu">
      ${Object.entries(AJUDA).filter(([, a]) => a.grupo === g.id).map(([k, a]) => `<li><a href="#/ajuda/${k}">${esc(a.titulo)}</a></li>`).join('')}
    </ul></section>`).join('')}`;
}

/* ---------- Alimentos e pratos ---------- */

function viewAlimentos(arg) {
  diaSel ||= diaPadrao();
  const [qual, tipo] = arg.split('/');
  if (qual !== 'prato') return P.viewTabela(D);
  if (REFEICOES[tipo]) refeicaoPrato = tipo;
  refeicaoPrato ||= refeicaoDaVez();
  return P.viewPrato(D, estadoDe(D), diaPadrao(), refeicaoPrato, podeSomar());
}

function podeSomar() {
  return hojeApp() >= START && hojeApp() <= FIM;
}

function mudarPrato(mudar) {
  const r = P.rascunho();
  mudar(r, r.p[r.i]);
  P.guardar(r);
  vibrar(6);
  render();
}

function porNoPrato(nome, g) {
  mudarPrato((r, p) => {
    const ja = p.find((x) => x[0] === nome);
    if (ja) ja[1] = Math.round((ja[1] + g) * 10) / 10; else p.push([nome, g]);
  });
}

/** Guarda alimento ou prato na planilha, mostrando na hora e voltando atrás se ela recusar. */
async function guardarLista(campo, acao, payload, msg) {
  const antes = D[campo];
  D[campo] = acao.startsWith('salvar') ? api.comNome(antes, payload) : api.semNome(antes, payload.nome);
  mudancas++;
  pendentes++;
  api.setCache(D);
  render();
  try {
    const r = await api.call(acao, payload);
    toast(r.naFila ? 'Sem internet: guardei e envio depois.' : esc(msg));
  } catch (e) {
    D[campo] = antes;
    api.setCache(D);
    render();
    throw /Ação desconhecida/.test(e.message) ? new Error('A planilha está com o Code.gs antigo. Cole o novo e publique uma nova versão.') : e;
  } finally {
    pendentes--;
  }
}

/** Vários itens ou um só entram no dia como uma refeição. */
function somarItens(tipo, itens, nome) {
  if (!podeSomar()) throw new Error('O diário começa em 01/01/2027.');
  diaSel = hojeApp();
  const t = totalPrato(D, itens);
  return somarRefeicao(tipo, Math.round(t.kcal), Math.round(t.proteina), nome);
}

// Busca, filtros e a quantidade da folha respondem enquanto a pessoa digita
document.addEventListener('input', (e) => {
  const x = e.target;
  if (x.dataset.busca) {
    P.filtro.texto = x.value;
    P.filtro.mais = 0;
    $('#lista-alim').innerHTML = P.linhas(D, x.dataset.busca === 'prato');
  } else if (x.form?.dataset.form === 'r-alimento') {
    const f = x.form;
    if (x.name === 'faixa') f.g.value = x.value; else f.faixa.value = toNum(x.value) || 0;
    $('#nutri').innerHTML = P.quadro(acharAlimento(D, f.dataset.nome), Math.max(0, toNum(f.g.value) || 0));
  }
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.ordem !== undefined) { P.filtro.ordem = e.target.value; P.filtro.mais = 0; render(); }
  if (e.target.dataset.refeicao !== undefined) {
    refeicaoPrato = e.target.value;
    history.replaceState(null, '', '#/alimentos/prato');
    telaAtual = 'alimentos/prato';
    render();
  }
});

/* ---------- Meu dia e avisos ---------- */

const AVISOS = {
  peso: 'Pesar de manhã', refeicoes: 'Refeições', agua: 'Água', treino: 'Treino', fechar: 'Fechar o dia',
  sono: 'Hora de dormir', fds: 'Fim de semana e dias difíceis', desafio: 'Desafios e medidas', jogo: 'Jogo: missões, disputa e amigos chamando',
};

function viewRotina() {
  const E = estadoDe(D), r = E.rotina, h = diaPadrao();
  const aprendidos = ['peso', ...Object.keys(REFEICOES)].map((id) => [id, habito(E, id, h)]).filter(([, m]) => m !== null);
  const lista = avisosDoDia(D, E, h, true);
  const hora = (id, nome) => `<label>${nome}<input type="time" name="${id}" value="${r[id]}" required></label>`;
  return `<section class="card"><a href="#/mais">← Mais</a><h2>Avisos</h2><div id="avisos-estado"><p class="muted">Verificando este aparelho…</p></div></section>
  <section class="card"><h2>Meu dia</h2>
    <form data-form="rotina" class="grade">
      ${hora('acordar', 'Acordo')}${hora('dormir', 'Durmo')}${hora('cafe', 'Café da manhã')}${hora('almoco', 'Almoço')}${hora('lanche', 'Lanche')}${hora('jantar', 'Jantar')}
      <fieldset class="largo"><legend>Dias de treino ou caminhada</legend><div class="chips dias">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x, i) => `<label><input type="checkbox" name="diasTreino" value="${i}" ${r.diasTreino.includes(i) ? 'checked' : ''} aria-label="${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][i]}"><span>${x}</span></label>`).join('')}</div></fieldset>
      ${hora('treino', 'Horário do treino')}
      <label>Água por dia (litros)<input name="metaAgua" inputmode="decimal" value="${val(r.metaAgua)}"></label>
      <label>Lembrar de beber<select name="intervaloAgua">${[60, 90, 120, 180].map((m) => `<option value="${m}" ${Number(r.intervaloAgua) === m ? 'selected' : ''}>a cada ${num(m / 60, m % 60 ? 1 : 0)} h</option>`).join('')}</select></label>
      <p class="muted largo">O aviso diz quanto beber para fechar a meta. Se o seu médico limita líquidos, use o valor que ele passou.</p>
      <label class="largo">No fim de semana, acordo mais tarde<select name="atrasoFds">${[0, 30, 60, 90, 120, 180].map((m) => `<option value="${m}" ${Number(r.atrasoFds) === m ? 'selected' : ''}>${m ? `${num(m / 60, m % 60 ? 1 : 0)} h` : 'Não, mesmo horário'}</option>`).join('')}</select></label>
      <label class="check largo"><input type="checkbox" name="aprender" ${r.aprender ? 'checked' : ''}> Ajustar os horários pelo que eu costumo fazer</label>
      ${aprendidos.length ? `<p class="muted largo">Já aprendi: ${aprendidos.map(([id, m]) => `${id === 'peso' ? 'pesagem' : REFEICOES[id].toLowerCase()} às ${relogio(m)}`).join(', ')}.</p>` : '<p class="muted largo">Depois de 4 registros de cada refeição, os avisos passam a seguir o seu horário real.</p>'}
      <fieldset class="largo"><legend>Quero ser avisado sobre</legend>${Object.entries(AVISOS).map(([id, n]) => `<label class="check"><input type="checkbox" name="av-${id}" ${r.avisos[id] ? 'checked' : ''}> ${n}</label>`).join('')}</fieldset>
      <button class="btn largo">Salvar meu dia</button>
    </form></section>
  <section class="card"><h3>${h === hojeApp() ? 'Avisos que ainda valem hoje' : `Avisos de ${br(h)}`}</h3>
    ${lista.length ? `<ul class="previa">${lista.map((a) => `<li><time>${relogio(a.hora)}</time><div><b>${esc(a.titulo)}</b><p class="muted">${esc(a.corpo)}</p></div></li>`).join('')}</ul>` : '<p class="muted">Nenhum. Tudo feito ou desligado.</p>'}
    <p class="muted">O que você já registrou não vira aviso. Cada um pode chegar até 15 minutos depois da hora.</p></section>`;
}

async function verAvisos() {
  situacaoAvisos = await avisos.situacao();
  const el = $('#avisos-estado');
  if (!el) return;
  el.innerHTML = {
    ligado: '<p>Os avisos estão ligados neste aparelho. Para receber também no notebook ou no celular, entre no app por lá e ligue.</p><div class="acoes"><button class="btn sec" data-act="testar-avisos">Mandar um aviso de teste</button><button class="btn sec" data-act="desligar-avisos">Desligar</button></div>',
    desligado: '<p>O app te chama na hora de pesar, comer, beber água, treinar e fechar o dia.</p><button class="btn" data-act="ligar-avisos">Ligar avisos</button>',
    servidor: '<p>Os avisos funcionam depois que a planilha estiver conectada pela Vercel.</p><a href="#/ajuda/avisos">Como conectar</a>',
    instalar: '<p>No iPhone, instale o app primeiro: no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Depois abra por lá.</p>',
    navegador: '<p>Este navegador não recebe avisos. Use o Chrome ou o Edge.</p>',
    vapid: '<p>Faltam as chaves VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY na Vercel.</p><a href="#/ajuda/avisos">Como criar</a>',
    internet: '<p>Conecte à internet para ligar ou desligar os avisos.</p>',
    bloqueado: '<p>Os avisos estão bloqueados. No celular, libere em Configurações > Notificações. No notebook, clique no ícone ao lado do endereço do site. Depois volte aqui.</p>',
  }[situacaoAvisos];
}

function viewConfig() {
  const c = api.getCfg();
  const o = D?.orcamento || { mensal: '', tolerancia: 0.1 };
  const S = api.sessao, m = api.modo();
  const conexao = m === 'servidor'
    ? `<section class="card"><h2>Planilha</h2><p>${D?.amigo ? `Você está na conta de ${esc(D.eu.nome)}.` : 'Conectada pela Vercel. As chaves ficam no servidor, não neste aparelho.'}</p>
        <div class="acoes"><button class="btn sec" data-act="testar">Testar conexão</button><button class="btn sec" data-act="sair">Sair deste aparelho</button></div></section>`
    : `<section class="card"><h2>Conectar a planilha</h2>
    <p>${m === 'demo' ? 'Você está vendo dados de exemplo.' : 'Conectado só neste aparelho.'} Para conectar em todos os aparelhos e ligar os avisos, crie as variáveis de ambiente na Vercel. <a href="#/ajuda/avisos">Como fazer</a></p>
    ${S.faltando.length ? `<p class="regra">Faltam na Vercel: ${S.faltando.map(esc).join(', ')}</p>` : ''}
    <details ${c.url ? 'open' : ''}><summary>Conectar só este aparelho, sem avisos</summary>
    <form data-form="conexao" class="grade">
      <label class="largo">URL do Apps Script (termina em /exec)<input name="url" value="${esc(c.url || '')}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="largo">Token<input name="token" type="password" value="${esc(c.token || '')}" autocomplete="off"></label>
      <label class="largo">Link da planilha (opcional)<input name="planilha" value="${esc(c.planilha || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
      <button class="btn largo">Testar e salvar</button>
      ${c.url ? '<button class="btn sec largo" type="button" data-act="desconectar">Voltar aos dados de exemplo</button>' : ''}
    </form></details>
  </section>`;
  return `${conexao}
  ${D && !D.amigo ? `<section class="card"><h3>Orçamento do mercado</h3>
    <form data-form="orcamento" class="grade">
      <label>Por mês (R$)<input name="mensal" inputmode="decimal" value="${val(o.mensal)}"></label>
      <label>Tolerância (%)<input name="tolerancia" inputmode="numeric" value="${Math.round((o.tolerancia ?? 0.1) * 100)}"></label>
      <button class="btn largo">Salvar orçamento</button>
    </form></section>` : ''}
  <section class="card"><h3>Manutenção</h3><div class="acoes col">
    <button class="btn sec" data-act="atualizar">Atualizar dados agora</button>
    <button class="btn sec" data-act="limpar">Limpar cache deste aparelho</button>
    ${api.isDemo() ? '<button class="btn sec" data-act="reset-demo">Recomeçar a demonstração</button>' : ''}
  </div>
  <p class="muted">Versão ${VERSAO}${api.outbox().length ? ` · ${api.outbox().length} registro(s) na fila` : ''}${ultimoErro ? ` · último erro: ${esc(ultimoErro)}` : ''}</p></section>`;
}

function resumoClaude() {
  const h = hojeApp();
  const st = stats(D, h);
  const p = planoDoMes(D, h);
  const o = orcamentoMes(D, h);
  const al = alertas(D, h);
  const ult = [];
  for (let i = 6; i >= 0; i--) {
    const d = dia(D, addDays(h, -i));
    if (d) ult.push(`${brCurto(d.data)} (${diaSemana(d.data)}): ${d.doses ? num(d.doses, d.doses % 1 ? 1 : 0) + ' doses de álcool, ' : ''}peso ${num(d.peso)}, média ${num(d.media)}, ${int(d.kcal)} kcal, ${int(d.proteina)} g prot, ${int(d.passos)} passos, treino ${d.treino || '—'}, sono ${num(d.sono)}, plano ${d.plano ? 'sim' : 'não'}${d.obs ? ', obs: ' + d.obs : ''}`);
  }
  return [
    `Resumo do app Plano 2027 em ${br(h)}`,
    `Peso: média ${num(st.media)} kg, perdido ${num(st.perdido)} kg, falta ${num(st.falta)} kg, IMC ${num(st.imc)}.`,
    `Mês: ${MESES[p.mes - 1]} (${p.fase}), meta ${num(p.meta)} kg, ${p.kcal} kcal, ${p.proteina} g proteína, ${p.passos} passos.`,
    `Sequência: ${st.sequencia} dias. Registrados: ${st.diasRegistrados}. No plano: ${st.diasNoPlano}.`,
    `Mercado: gasto ${brl(o.gasto)} de ${brl(o.mensal)} (previsão ${brl(o.projecao)}).`,
    'Últimos 7 dias:', ...ult,
    'Alertas: ' + (al.length ? al.map((a) => a.titulo).join('; ') : 'nenhum'),
    '',
    'Meu pedido: ',
  ].join('\n');
}

/* ---------- Eventos ---------- */

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT' && el.type !== 'checkbox') return;
  const act = el.dataset.act;
  try {
    if (act === 'fazer') fazer(el.dataset.id);
    else if (act === 'fechar-folha') fecharFolha();
    else if (act === 'copo') {
      const tem = dia(D, diaSel).agua || 0, i = Number(el.dataset.i);
      const alvo = (Math.floor(tem / 0.5 + 0.01) === i + 1 ? i : i + 1) * 0.5;
      const n = Math.round((alvo - tem) * 100) / 100;
      await registrar({ somar: { agua: n } }, n > 0 ? 'Água registrada.' : 'Copo retirado.');
    } else if (act === 'desfazer') {
      const x = desfazer;
      desfazer = null;
      el.closest('.toast')?.remove();
      if (x && x.data === diaSel) await registrar(x.p, 'Desfeito.', false);
    } else if (act === 'modo') {
      const id = el.dataset.id;
      vibrar();
      await mudarRotina((r) => { r.modo = { data: hojeApp(), id }; }, `Dia ${MODOS[id].nome.toLowerCase()}. Avisos ajustados.`);
      const leve = ['corrido', 'cansado'].includes(id), h = hojeApp(); // dia leve tem missões mais leves
      if (D.eu && dia(D, h) && leve !== !!estadoDe(D).marcas[h]?.leve) { diaSel = h; await registrar(leve ? { marca: { leve: 1 } } : { desmarca: ['leve'] }, '', false); }
    } else if (act === 'bau') {
      folha(T.folhaBau());
    } else if (act === 'bau-abrir') {
      const envio = registrar({ marca: { bau: agoraMin() } }, '', false);
      const l = partida().r.achados, item = l[l.length - 1].item;
      folha(T.folhaAchado(item, l.filter((x) => x.item === item).length > 1));
      festejar();
      tocar('bau');
      await envio;
    } else if (act === 'som') {
      mudarSom();
      render();
    } else if (act === 'podio') {
      mostrarPodio(true);
    } else if (act === 'ficha') {
      const { v } = partida();
      folha(T.folhaFicha(v.jogadores.find((j) => j.id === el.dataset.id), v.eu));
    } else if (act === 'cutucar') {
      folha(T.folhaCutucar(el.dataset.id, el.dataset.nome));
    } else if (act === 'cutucar-ja') {
      fecharFolha();
      const r = await api.jogo({ acao: 'cutucar', para: el.dataset.id, tipo: el.dataset.tipo });
      toast(`${esc(r.para)} recebeu.`);
    } else if (act === 'convidar' || act === 'nova-senha') {
      el.disabled = true;
      try {
        const r = await api.call('criarConvite', el.dataset.id ? { jogador: el.dataset.id } : {});
        folha(T.folhaConvite(`${location.origin}/#/convite/${r.codigo}${el.dataset.id ? '/senha' : ''}`, r.nome));
      } finally { el.disabled = false; }
    } else if (act === 'mandar-convite') {
      const url = el.dataset.link;
      if (navigator.share) await navigator.share({ title: 'Plano 2027', text: 'Vem subir a montanha comigo. O link vale 7 dias e só funciona uma vez.', url }).catch(() => {});
      else { await navigator.clipboard.writeText(url); toast('Link copiado. Cole na conversa com seu amigo.'); }
    } else if (act === 'tirar') {
      if (!confirm(`Tirar ${el.dataset.nome} do jogo? A conta para de funcionar. Os registros continuam na planilha.`)) return;
      await api.call('removerJogador', { jogador: el.dataset.id });
      toast(`${esc(el.dataset.nome)} saiu do jogo.`);
      await atualizar(true);
    } else if (act === 'passo') {
      const inp = el.parentElement.querySelector('input'), casas = Number(el.dataset.casas);
      const base = toNum(inp.value) ?? (inp.name === 'sono' ? 7 : 0);
      inp.value = Math.max(0, base + Number(el.dataset.n)).toFixed(casas).replace('.', ',');
      vibrar(5);
    } else if (act === 'tipo-refeicao') {
      folha(H.folhaRefeicao(D, estadoDe(D), diaSel, el.dataset.id));
    } else if (act === 'r-refeicao') {
      await somarRefeicao(el.dataset.tipo, Number(el.dataset.kcal), Number(el.dataset.prot), el.dataset.nome);
    } else if (act === 'ir-prato') {
      fecharFolha();
    } else if (act === 'alim-abrir') {
      folha(P.folhaAlimento(D, el.dataset.nome, podeSomar()));
    } else if (act === 'alim-grupo') {
      P.filtro.grupo = el.dataset.id;
      P.filtro.mais = 0;
      render();
    } else if (act === 'alim-mais') {
      P.filtro.mais += 40;
      $('#lista-alim').innerHTML = P.linhas(D, rota().arg.startsWith('prato'));
    } else if (act === 'alim-novo') {
      folha(P.folhaNovo());
    } else if (act === 'alim-medida') {
      const f = el.closest('form');
      f.g.value = val(Number(el.dataset.g));
      f.g.dispatchEvent(new Event('input', { bubbles: true }));
      vibrar(5);
    } else if (act === 'alim-apagar') {
      if (!confirm(`Apagar ${el.dataset.nome} da sua lista?`)) return;
      fecharFolha();
      await guardarLista('alimentos', 'removerAlimento', { nome: el.dataset.nome }, 'Alimento apagado.');
    } else if (act === 'prato-por') {
      P.filtro.texto = '';
      porNoPrato(el.dataset.nome, acharAlimento(D, el.dataset.nome).gramas);
    } else if (act === 'prato-qual') {
      mudarPrato((r) => { r.i = Number(el.dataset.i); });
    } else if (act === 'prato-copiar') {
      mudarPrato((r, p) => {
        const vago = r.p.findIndex((x) => !x.length);
        const para = vago >= 0 ? vago : (r.i + 1) % 3;
        if (vago < 0 && !confirm(`Os três pratos estão em uso. Trocar o prato ${P.LETRAS[para]}?`)) return;
        r.p[para] = structuredClone(p);
        r.i = para;
      });
    } else if (act === 'prato-limpar') {
      mudarPrato((r) => { r.p[r.i] = []; });
    } else if (act === 'prato-mudar') {
      mudarPrato((r, p) => {
        const i = Number(el.dataset.i), m = acharAlimento(D, p[i][0])?.gramas || p[i][1];
        const g = Math.round((p[i][1] + Number(el.dataset.n) * (m >= 50 ? m / 2 : m)) * 10) / 10;
        if (g > 0) p[i][1] = g; else p.splice(i, 1);
      });
    } else if (act === 'prato-ajustar') {
      mudarPrato((r, p) => { if (Number(el.dataset.g) > 0) p[el.dataset.i][1] = Number(el.dataset.g); else p.splice(Number(el.dataset.i), 1); });
    } else if (act === 'prato-item') {
      const r = P.rascunho(), [nome, g] = r.p[r.i][Number(el.dataset.i)];
      if (!acharAlimento(D, nome)) return;
      folha(P.folhaAlimento(D, nome, false, g));
      const b = document.querySelector('dialog [data-destino]');
      b.dataset.item = el.dataset.i;
      b.textContent = 'Mudar quantidade';
    } else if (act === 'prato-somar') {
      const r = P.rascunho();
      await somarItens(el.dataset.tipo, r.p[r.i]);
    } else if (act === 'prato-salvar') {
      const r = P.rascunho();
      folha(P.folhaSalvar(r.p[r.i].slice(0, 2).map((x) => x[0]).join(' com ').slice(0, 60)));
    } else if (act === 'prato-abrir') {
      const p = D.pratos.find((x) => x.nome === el.dataset.nome);
      mudarPrato((r) => {
        const vago = r.p[r.i].length ? r.p.findIndex((x) => !x.length) : r.i;
        if (vago < 0 && !confirm(`Trocar o que está no prato ${P.LETRAS[r.i]}?`)) return;
        if (vago >= 0) r.i = vago;
        r.p[r.i] = structuredClone(p.itens);
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (act === 'prato-apagar') {
      if (!confirm(`Apagar o prato ${el.dataset.nome}?`)) return;
      await guardarLista('pratos', 'removerPrato', { nome: el.dataset.nome }, 'Prato apagado.');
    } else if (act === 'r-pulei') {
      fecharFolha();
      await registrar({ marca: { ...marcaDe(el.dataset.tipo), [`pulou_${el.dataset.tipo}`]: 1 } }, 'Tudo bem. Coma proteína na próxima.');
    } else if (act === 'r-treino') {
      fecharFolha();
      await registrar({ definir: { treino: el.dataset.v }, ...(el.dataset.v === 'Descanso' ? {} : { marca: marcaDe('treino') }) }, `${el.dataset.v} registrado.`);
    } else if (act === 'ligar-avisos') {
      el.disabled = true;
      try { await avisos.ligar(); festejar(); toast('Avisos ligados.'); } finally { await verAvisos(); }
    } else if (act === 'desligar-avisos') {
      await avisos.desligar();
      await verAvisos();
    } else if (act === 'testar-avisos') {
      await avisos.testar();
      toast('Aviso enviado. Deve chegar em segundos.');
    } else if (act === 'testar') {
      const r = await api.call('ping');
      toast(`Funcionando. Hora da planilha: ${esc(r.hora)}.`);
    } else if (act === 'sair') {
      if (api.outbox().length && !confirm('Há registros esperando envio. Sair mesmo assim? Eles ficam guardados neste aparelho e serão enviados quando você entrar de novo.')) return;
      await avisos.desligar().catch(() => {});
      await api.sair();
      api.clearCache();
      fotoCache.clear();
      D = null;
      render();
    } else if (act === 'dia') {
      const novo = addDays(diaSel, Number(el.dataset.n));
      if (novo >= START && novo <= FIM) { diaSel = novo; formAberto = true; sujo = false; render(); }
    } else if (act === 'desafio') {
      await api.call('setChallenge', { row: Number(el.dataset.row), feito: el.checked });
      D.desafios.find((x) => x.row === Number(el.dataset.row)).feito = el.checked;
      api.setCache(D);
      if (el.checked) { festejar(); toast('Desafio cumprido!'); }
    } else if (act === 'desafio-mes') {
      await api.call('setMonthChallenge', { mes: Number(el.dataset.mes), feito: el.checked });
      D.plano[Number(el.dataset.mes) - 1].desafioFeito = el.checked;
      api.setCache(D);
    } else if (act === 'fds-add') {
      await somarFds(el.dataset.item);
    } else if (act === 'fds-add-sel') {
      await somarFds($('[data-fds-sel]').value);
    } else if (act === 'del-preco') {
      if (!confirm(`Apagar a compra de ${el.dataset.item}?`)) return;
      await api.call('deletePrice', { row: Number(el.dataset.row), item: el.dataset.item });
      toast('Compra apagada.');
      await atualizar(true);
    } else if (act === 'ver-foto') {
      verFoto(el.dataset.id, el.dataset.row);
    } else if (act === 'resumo') {
      const txt = resumoClaude();
      try { await navigator.clipboard.writeText(txt); toast(D.amigo ? 'Resumo copiado.' : 'Resumo copiado. Cole na conversa com o Claude.'); }
      catch { prompt('Copie o resumo:', txt); }
    } else if (act === 'atualizar') {
      await atualizar();
    } else if (act === 'limpar') {
      api.clearCache();
      fotoCache.clear();
      toast('Cache limpo. Baixando de novo…');
      await atualizar(true);
    } else if (act === 'reset-demo') {
      api.resetDemo();
      await atualizar();
    } else if (act === 'desconectar') {
      const c = api.getCfg();
      api.setCfg({ planilha: c.planilha });
      api.clearCache();
      D = null;
      diaSel = null;
      await atualizar();
    }
  } catch (err) {
    if (el.type === 'checkbox') el.checked = !el.checked;
    mostrarErro(err);
  }
});

// Marcos do céu também funcionam pelo teclado
document.addEventListener('keydown', (e) => {
  const g = e.target.closest?.('g[data-act]');
  if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fazer(g.dataset.id); }
});
document.addEventListener('toggle', (e) => { if (e.target.dataset?.guarda === 'form') formAberto = e.target.open; }, true);

app.addEventListener('input', (e) => {
  if (e.target.form) { sujo = true; e.target.dataset.sujo = '1'; }
  if (e.target.closest('form[data-form="compra"]')) atualizarAnalise();
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const tipo = f.dataset.form;
  const btn = f.querySelector('button:not([type="button"])');
  if (btn) btn.disabled = true;
  const daTela = app.contains(f);
  if (daTela) sujo = false;
  try {
    if (tipo === 'entrar') {
      await api.entrar(f.usuario.value, f.senha.value);
      D = null;
      diaSel = null;
      telaAtual = null;
      render();
      await atualizar(true);
    }
    if (tipo === 'convite') {
      await api.aceitarConvite({ codigo: f.dataset.codigo, nome: f.nome?.value.trim(), usuario: f.usuario?.value.trim(), avatar: f.avatar?.value, senha: f.senha.value });
      D = null;
      diaSel = null;
      telaAtual = null;
      location.hash = '#/jogo';
      await atualizar(true);
    }
    if (tipo === 'nome') await salvarPerfil({ nome: f.nome.value.trim(), avatar: f.avatar.value }, 'Perfil salvo.');
    if (tipo === 'perfil') {
      const c = calcularMetas({ altura: toNum(f.altura.value), peso: toNum(f.peso.value), idade: toNum(f.idade.value), sexo: f.sexo.value, objetivo: f.objetivo.value, pesoMeta: toNum(f.pesoMeta.value) });
      const primeira = !D.temPlano;
      await salvarPerfil({ nome: D.eu.nome, avatar: D.eu.avatar, perfil: c }, c.aviso || `${OBJETIVOS[c.objetivo]}: ${int(c.kcal)} kcal e ${c.proteina} g de proteína por dia.`);
      if (primeira) location.hash = '#/jogo';
    }
    if (tipo === 'metas') {
      const kcal = toNum(f.kcal.value), proteina = toNum(f.proteina.value), passos = toNum(f.passos.value);
      const minimo = { m: 1500, f: 1200 }[D.perfil.sexo] ?? 1350;
      if (!(kcal >= minimo && kcal <= 6000)) throw new Error(`Use ${int(minimo)} calorias ou mais. Abaixo disso, só com acompanhamento.`);
      if (!(proteina >= 30 && proteina <= 300)) throw new Error('Confira a proteína, em gramas.');
      if (!(passos >= 1000 && passos <= 40000)) throw new Error('Confira os passos.');
      await salvarPerfil({ nome: D.eu.nome, avatar: D.eu.avatar, perfil: { ...D.perfil, kcal, proteina, passos } }, 'Metas salvas.');
    }
    if (tipo === 'rotina') await salvarRotina(f);
    if (tipo === 'r-outra') {
      const kcal = toNum(f.kcal.value);
      if (!(kcal > 0)) throw new Error('Informe as calorias.');
      await somarRefeicao(f.dataset.tipo, kcal, toNum(f.proteina.value) || 0);
    }
    if (tipo === 'r-alimento') {
      const g = toNum(f.g.value), b = e.submitter || f.querySelector('[data-destino]');
      if (!(g > 0 && g <= 3000)) throw new Error('Informe a quantidade em gramas.');
      fecharFolha();
      if (b.dataset.item !== undefined) mudarPrato((r, p) => { p[b.dataset.item][1] = g; });
      else if (b.dataset.destino === 'dia') await somarItens(refeicaoDaVez(), [[f.dataset.nome, g]]);
      else {
        porNoPrato(f.dataset.nome, g);
        toast(`${esc(f.dataset.nome)} no prato ${P.LETRAS[P.rascunho().i]}. <a href="#/alimentos/prato">Ver prato</a>`);
      }
    }
    if (tipo === 'r-novo-alimento') {
      const porcao = toNum(f.gramas.value), v = {};
      ['kcal', 'proteina', 'carbo', 'gordura', 'fibra'].forEach((c) => { v[c] = toNum(f[c].value) || 0; });
      if (!(porcao > 0)) throw new Error('Informe o tamanho da porção.');
      if (toNum(f.kcal.value) === null) throw new Error('Informe as calorias.');
      if (v.proteina + v.carbo + v.gordura > porcao * 1.05) throw new Error('Os nutrientes somam mais que a porção. Confira os números.');
      const nome = f.nome.value.replace(/[;\n]/g, ' ').replace(/^[=+\-@\s]+/, '').trim();
      if (!nome) throw new Error('Informe o nome.');
      const novo = { nome, grupo: f.grupo.value, medida: f.medida.value.trim(), gramas: porcao, ...porCem(porcao, v) };
      fecharFolha();
      P.filtro.texto = '';
      await guardarLista('alimentos', 'salvarAlimento', novo, `${nome} cadastrado.`);
    }
    if (tipo === 'r-salvar-prato') {
      const r = P.rascunho(), itens = r.p[r.i], t = totalPrato(D, itens);
      const nome = f.nome.value.replace(/[;\n]/g, ' ').replace(/^[=+\-@\s]+/, '').trim();
      if (!nome) throw new Error('Informe o nome.');
      fecharFolha();
      await guardarLista('pratos', 'salvarPrato', { nome, itens, kcal: Math.round(t.kcal), proteina: Math.round(t.proteina) }, 'Prato salvo.');
    }
    if (tipo === 'r-peso') await registrarPeso(f);
    if (tipo === 'r-passos') {
      const passos = toNum(f.passos.value);
      if (passos === null) throw new Error('Informe os passos.');
      fecharFolha();
      await registrar({ definir: { passos } }, 'Passos salvos.');
    }
    if (tipo === 'r-fechar') {
      const definir = { plano: f.plano.checked };
      ['passos', 'kcal'].forEach((c) => { if (toNum(f[c].value) !== null) definir[c] = toNum(f[c].value); });
      fecharFolha();
      await registrar({ definir, marca: marcaDe('fechar') }, 'Dia fechado. Bom descanso.');
    }
    if (tipo === 'dia') await salvarDia(f);
    if (tipo === 'compra') await salvarCompra(f);
    if (tipo === 'foto') await enviarFoto(f);
    if (tipo === 'medidas') await salvarMedidas(f);
    if (tipo === 'conexao') await salvarConexao(f);
    if (tipo === 'orcamento') await salvarOrcamento(f);
  } catch (err) {
    if (daTela) sujo = true;
    mostrarErro(err);
  } finally {
    if (btn) btn.disabled = false;
  }
});

async function salvarPerfil(p, msg) {
  await api.call('salvarPerfil', p);
  Object.assign(D.eu, { nome: p.nome, avatar: p.avatar, novo: false });
  await atualizar(true);
  render();
  toast(esc(msg));
}

function conferirPeso(peso) {
  if (peso !== null && !(peso >= 35 && peso <= 300)) throw new Error('Peso fora do normal. Confira o número (use vírgula: 117,4).');
}

async function registrarPeso(f) {
  const peso = toNum(f.peso.value), sono = toNum(f.sono.value);
  if (peso === null) throw new Error('Informe o peso.');
  conferirPeso(peso);
  fecharFolha();
  const envio = registrar({ definir: { peso, ...(sono !== null ? { sono } : {}) }, marca: marcaDe('peso') }, 'Peso salvo.');
  if (sono !== null && sono < 6) toast('Noite curta. Quer um dia mais leve? <button data-act="modo" data-id="cansado">Usar dia cansado</button>');
  await envio;
}

async function salvarRotina(f) {
  await mudarRotina((r) => {
    ['acordar', 'cafe', 'almoco', 'lanche', 'treino', 'jantar', 'dormir'].forEach((c) => { if (minutos(f[c].value) !== null) r[c] = f[c].value; });
    r.diasTreino = [...f.querySelectorAll('[name=diasTreino]:checked')].map((x) => Number(x.value));
    r.metaAgua = Math.max(1, Math.min(5, toNum(f.metaAgua.value) || 2.5));
    r.intervaloAgua = Number(f.intervaloAgua.value);
    r.atrasoFds = Number(f.atrasoFds.value);
    r.aprender = f.aprender.checked;
    Object.keys(AVISOS).forEach((id) => { r.avisos[id] = f[`av-${id}`].checked; });
  }, 'Seu dia foi salvo.');
}

async function salvarDia(f) {
  const payload = {
    data: diaSel, peso: toNum(f.peso.value), kcal: toNum(f.kcal.value), proteina: toNum(f.proteina.value),
    passos: toNum(f.passos.value), treino: f.treino.value, agua: toNum(f.agua.value), sono: toNum(f.sono.value),
    plano: f.plano.checked, obs: f.obs.value.trim(), doses: toNum(f.doses.value),
  };
  conferirPeso(payload.peso);
  if (diaSel === hojeApp() && payload.peso !== null && dia(D, diaSel).peso === null) payload.marca = marcaDe('peso');
  const r = await api.call('saveDay', payload);
  sujo = false;
  mudancas++;
  const { marca, ...campos } = payload;
  D.estado ||= {};
  api.aplicarMarcas(D.estado, { data: diaSel, marca });
  Object.assign(dia(D, diaSel), campos, r.naFila || D.amigo ? {} : { media: r.media });
  if (D.amigo) recalcMedias(D.diario);
  api.setCache(D);
  toast(r.naFila ? 'Sem internet: salvo na fila.' : `Dia salvo.${r.media ? ' Média: ' + num(r.media) + ' kg' : ''}`);
  render();
  if (!r.naFila) atualizar(true);
}

async function salvarCompra(f) {
  const payload = {
    data: f.data.value, item: f.item.value.trim(), mercado: f.mercado.value.trim(),
    qtd: toNum(f.qtd.value), preco: toNum(f.preco.value), obs: f.obs.value.trim(),
  };
  if (!itemInfo(D, payload.item)) Object.assign(payload, { unidade: f.unidade.value, categoria: f.categoria.value, proteina: toNum(f.proteina.value) || 0 });
  if (!(payload.qtd > 0)) throw new Error('Informe a quantidade (ex.: 1,5).');
  if (payload.preco === null) throw new Error('Informe o preço pago.');
  const r = await api.call('addPrice', payload);
  toast(r.naFila ? 'Sem internet: compra salva na fila.' : 'Compra registrada.');
  f.item.value = ''; f.qtd.value = ''; f.preco.value = ''; f.obs.value = '';
  if (!r.naFila) await atualizar(true);
}

async function enviarFoto(f) {
  const file = f.arquivo.files[0];
  if (!file) throw new Error('Escolha uma foto.');
  if (!navigator.onLine && !api.isDemo()) throw new Error('Foto precisa de internet.');
  toast('Enviando foto…');
  const base64 = await comprimir(file, api.isDemo() ? 600 : 1280, api.isDemo() ? 0.6 : 0.8);
  const d = dia(D, f.data.value);
  await api.call('uploadPhoto', { data: f.data.value, tipo: f.tipo.value, obs: f.obs.value.trim(), peso: d?.media ?? d?.peso ?? null, base64, mime: 'image/jpeg' });
  toast('Foto salva.');
  await atualizar(true);
}

async function salvarMedidas(f) {
  const idx = Number(f.idx.value);
  const payload = { idx, foto: f.foto.checked, obs: f.obs.value.trim() };
  ['cintura', 'quadril', 'peito', 'braco', 'coxa'].forEach((c) => { payload[c] = toNum(f[c].value); });
  const r = await api.call('saveMeasures', payload);
  Object.assign(D.medidas[idx], payload);
  api.setCache(D);
  toast(r.naFila ? 'Sem internet: salvo na fila.' : 'Medidas salvas.');
  render();
}

async function salvarConexao(f) {
  const url = f.url.value.trim(), token = f.token.value.trim(), planilha = f.planilha.value.trim();
  if (!url) { api.setCfg({ planilha }); toast('Link salvo.'); return; }
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) throw Object.assign(new Error('A URL precisa começar com https://script.google.com/ e terminar em /exec.'), { code: 'URL' });
  await api.testarConexao(url, token);
  api.setCfg({ url, token, planilha });
  api.clearCache();
  D = null;
  diaSel = null;
  toast('Conectado à planilha!');
  location.hash = '#/hoje';
  await atualizar(true);
}

async function salvarOrcamento(f) {
  const mensal = toNum(f.mensal.value), tol = toNum(f.tolerancia.value);
  const r = await api.call('setBudget', { mensal, tolerancia: tol !== null ? tol / 100 : null });
  if (!r.naFila) D.orcamento = r; else Object.assign(D.orcamento, { mensal, tolerancia: tol / 100 });
  api.setCache(D);
  toast('Orçamento salvo.');
}

/* ---------- Início ---------- */

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

render();
(async () => {
  if (await api.verSessao()) { // saiu dos dados de exemplo (ou voltou para eles): não misturar
    api.clearCache();
    D = null;
    diaSel = null;
  }
  await atualizar(true);
  if (D) avisos.manterEmDia(ymd()).catch(() => {});
})();
