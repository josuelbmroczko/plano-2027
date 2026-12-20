import * as api from './api.js';
import { START, MESES } from './data.js';
import {
  FIM, dia, stats, classeImc, alertas, planoDoMes, desafioDaSemana,
  precoStats, analisarCompra, rankingProteina, orcamentoMes, sugestoesEconomia, itemInfo, fimDeSemana,
} from './rules.js';
import { AJUDA, GRUPOS, REGRAS } from './help.js';
import { ymd, parse, addDays, diffDays, br, brCurto, diaSemana, num, int, brl, esc, toNum } from './util.js';

const VERSAO = '1.0.0';
const $ = (s, el = document) => el.querySelector(s);
const app = $('#app');

let D = api.getCache();
let diaSel = null;
let ultimoErro = null;
const fotoCache = new Map();

/* ---------- Utilidades de tela ---------- */

function toast(msg, tipo = '') {
  const t = document.createElement('div');
  t.className = `toast ${tipo}`;
  t.innerHTML = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('sai'), 3200);
  setTimeout(() => t.remove(), 3800);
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

function diaPadrao() {
  const h = hojeApp();
  return h < START ? START : h > FIM ? FIM : h;
}

function nivelIcone(n) {
  return { perigo: '!', atencao: '!', info: 'i', bom: '✓' }[n] || 'i';
}

/* ---------- Dados ---------- */

async function atualizar(silencioso = false) {
  try {
    const enviados = await api.flushOutbox();
    if (enviados) toast(`${enviados} registro(s) da fila enviados à planilha.`);
    D = await api.call('bootstrap');
    api.setCache(D);
    if (!silencioso) toast('Dados atualizados.');
  } catch (e) {
    if (!D) app.innerHTML = telaSemDados(e);
    mostrarErro(e);
  }
  render();
}

function telaSemDados(e) {
  return `<section class="card"><h2>Não consegui carregar os dados</h2><p>${esc(e.message)}</p>
    <p><a class="btn" href="#/config">Abrir configurações</a> <a class="btn sec" href="#/ajuda/${helpDoErro(e)}">O que fazer</a></p></section>`;
}

/* ---------- Roteamento ---------- */

const ROTAS = {
  hoje: viewHoje, progresso: viewProgresso, mercado: viewMercado, item: viewItem, fotos: viewFotos,
  mais: viewMais, desafios: viewDesafios, plano: viewPlano, ajuda: viewAjuda, config: viewConfig,
};

function rota() {
  const [, nome = 'hoje', ...resto] = location.hash.split('/');
  return { nome: ROTAS[nome] ? nome : 'hoje', arg: resto.map(decodeURIComponent).join('/') };
}

function render() {
  const { nome, arg } = rota();
  document.querySelectorAll('nav a').forEach((a) => {
    const alvo = a.getAttribute('href').split('/')[1];
    const grupoMais = ['mais', 'desafios', 'plano', 'ajuda', 'config'];
    a.classList.toggle('ativo', alvo === nome || (alvo === 'mais' && grupoMais.includes(nome)) || (alvo === 'mercado' && nome === 'item'));
  });
  renderStatus();
  if (!D) {
    if (nome === 'config' || nome === 'ajuda') app.innerHTML = ROTAS[nome](arg);
    else app.innerHTML = '<section class="card"><p>Carregando…</p></section>';
    return;
  }
  app.innerHTML = ROTAS[nome](arg);
  window.scrollTo(0, 0);
  if (nome === 'mercado') atualizarAnalise();
  if (nome === 'fotos') carregarMiniaturas();
}

function renderStatus() {
  const s = $('#status');
  const partes = [];
  if (api.isDemo()) partes.push('<a href="#/config">Modo demonstração: toque para conectar a planilha</a>');
  if (!navigator.onLine) partes.push('Sem internet: o que você salvar vai para a fila');
  const fila = api.outbox().length;
  if (fila) partes.push(`${fila} registro(s) esperando envio`);
  s.innerHTML = partes.join(' · ');
  s.hidden = !partes.length;
}

window.addEventListener('hashchange', render);
window.addEventListener('online', () => atualizar(true));
window.addEventListener('offline', renderStatus);

/* ---------- Hoje ---------- */

function viewHoje() {
  const h = hojeApp();
  if (!diaSel) diaSel = diaPadrao();
  const d = dia(D, diaSel);
  const p = planoDoMes(D, diaSel);
  const al = alertas(D, h);
  const des = desafioDaSemana(D, diaSel);
  const st = stats(D, h);

  let html = '';
  if (h < START) {
    html += `<section class="card destaque"><h2>Faltam ${diffDays(START, h)} dias</h2>
      <p>O plano começa em 01/01/2027. Até lá:</p><ul>${AJUDA.comecar.passos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  }

  if (al.length) {
    html += `<section class="alertas">${al.slice(0, 4).map(alertaHtml).join('')}
      ${al.length > 4 ? `<details><summary>Ver mais ${al.length - 4} aviso(s)</summary>${al.slice(4).map(alertaHtml).join('')}</details>` : ''}</section>`;
  }

  html += `<section class="card">
    <div class="datanav">
      <button data-act="dia" data-n="-1" aria-label="Dia anterior">‹</button>
      <div><strong>${diaSel === h ? 'Hoje' : esc(diaSemana(diaSel))}</strong><span>${br(diaSel)}</span></div>
      <button data-act="dia" data-n="1" aria-label="Próximo dia">›</button>
    </div>
    <div class="metas">
      <div><span>Meta de peso</span><b>${num(d?.metaPeso)} kg</b></div>
      <div><span>Calorias</span><b>${int(d?.metaKcal)}</b></div>
      <div><span>Proteína</span><b>${int(p.proteina)} g</b></div>
      <div><span>Passos</span><b>${int(d?.metaPassos)}</b></div>
    </div>
    <form data-form="dia" class="grade">
      <label>Peso (kg)<input name="peso" inputmode="decimal" placeholder="ex.: 117,4" value="${val(d?.peso)}"></label>
      <label>Calorias<input name="kcal" inputmode="numeric" placeholder="ex.: 1950" value="${val(d?.kcal)}"></label>
      <label>Proteína (g)<input name="proteina" inputmode="numeric" placeholder="ex.: 140" value="${val(d?.proteina)}"></label>
      <label>Passos<input name="passos" inputmode="numeric" placeholder="ex.: 6500" value="${val(d?.passos)}"></label>
      <label>Treino<select name="treino">${['', 'Treino A', 'Treino B', 'Caminhada', 'Outro exercício', 'Descanso'].map((t) => `<option ${d?.treino === t ? 'selected' : ''} value="${t}">${t || '—'}</option>`).join('')}</select></label>
      <label>Água (litros)<input name="agua" inputmode="decimal" placeholder="ex.: 2,5" value="${val(d?.agua)}"></label>
      <label>Sono (horas)<input name="sono" inputmode="decimal" placeholder="ex.: 7,5" value="${val(d?.sono)}"></label>
      <label>Álcool (doses)<input name="doses" inputmode="decimal" placeholder="0" value="${val(d?.doses)}"></label>
      <label class="check"><input type="checkbox" name="plano" ${d?.plano ? 'checked' : ''}> Segui o plano hoje</label>
      <label class="largo">Observação<textarea name="obs" rows="2" placeholder="O que aconteceu, como foi a fome, humor…">${esc(d?.obs || '')}</textarea></label>
      <button class="btn largo" type="submit">Salvar o dia</button>
    </form>
    ${d?.media ? `<p class="muted">Média de 7 dias: <b>${num(d.media)} kg</b></p>` : ''}
  </section>`;

  html += cardFds(diaSel);

  html += `<section class="card">
    <h3>Desafio da semana</h3>
    <label class="check grande"><input type="checkbox" data-act="desafio" data-row="${des.row}" ${des.feito ? 'checked' : ''}> ${esc(des.texto)}</label>
    <p class="muted">${esc(des.mes)}, semana ${des.semana} (dias ${esc(des.dias)})</p>
    <h3>Foco de ${MESES[p.mes - 1]}</h3><p>${esc(p.foco)}</p>
  </section>`;

  html += `<section class="card mini"><span>Sequência: <b>${st.sequencia}</b> dia(s)</span><span>Perdido: <b>${num(st.perdido)} kg</b></span></section>`;
  return html;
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
    <p class="muted">Soma nas calorias e nas doses do dia e já salva. Errou? Corrija os números no formulário acima. <a href="#/ajuda/bebida">Regras</a></p>
  </section>`;
}

async function somarFds(nome) {
  const f = fimDeSemana(D, diaSel);
  const t = f.cfg.tabela.find((x) => x.item === nome);
  const form = $('form[data-form="dia"]');
  if (!t || !form) return;
  form.kcal.value = val((toNum(form.kcal.value) || 0) + t.kcal);
  if (t.doses) form.doses.value = val(Math.round(((toNum(form.doses.value) || 0) + t.doses) * 10) / 10);
  await salvarDia(form, `+ ${t.item}: ${t.kcal} kcal${t.doses ? `, ${String(t.doses).replace('.', ',')} dose` : ''}.${t.troca ? ' Troca mais leve: ' + t.troca + '.' : ''}`);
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
    <h2>Progresso</h2>
    <div class="kpis">
      <div><span>Média 7 dias</span><b>${num(st.media)} kg</b></div>
      <div><span>Perdido</span><b>${num(st.perdido)} kg</b></div>
      <div><span>Falta</span><b>${num(st.falta)} kg</b></div>
      <div><span>IMC</span><b>${num(st.imc)}</b><small>${classeImc(st.imc)}</small></div>
    </div>
    <div class="barra" title="Progresso até a meta do ano"><i style="width:${Math.round(st.progresso * 100)}%"></i></div>
    <p class="muted">${Math.round(st.progresso * 100)}% do caminho até ${num(D.config.metaAno)} kg</p>
    ${grafico(h)}
  </section>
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
    <table class="tabela"><thead><tr><th>Mês</th><th>Meta</th><th>Real</th><th>Desafio</th></tr></thead><tbody>
    ${D.plano.map((p) => `<tr class="${p.pesoReal ? (p.pesoReal <= p.meta ? 'ok' : 'acima') : ''}">
      <td>${MESES[p.mes - 1]}</td><td>${num(p.meta)}</td><td>${num(p.pesoReal)}</td>
      <td><input type="checkbox" data-act="desafio-mes" data-mes="${p.mes}" ${p.desafioFeito ? 'checked' : ''} aria-label="Desafio de ${MESES[p.mes - 1]} cumprido"></td></tr>`).join('')}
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
    <polyline class="media" points="${linha('media')}"/>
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
      <div class="acoes"><button class="btn sec" data-fechar="1">Fechar</button><button class="btn perigo" data-apagar="1">Apagar foto</button></div>`;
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

/* ---------- Mais ---------- */

function viewMais() {
  return `<section class="card"><h2>Mais</h2><ul class="menu">
    <li><a href="#/desafios">Desafios da semana e do mês</a></li>
    <li><a href="#/plano">Plano do ano</a></li>
    <li><a href="#/ajuda">Ajuda e regras: o que fazer quando algo sai do plano</a></li>
    <li><button data-act="resumo">Copiar resumo para o Claude</button></li>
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

function viewConfig() {
  const c = api.getCfg();
  const o = D?.orcamento || { mensal: '', tolerancia: 0.1 };
  return `<section class="card"><h2>Conectar a planilha</h2>
    <p class="muted">${api.isDemo() ? 'Agora o app está em <b>modo demonstração</b>, com dados de exemplo salvos só neste aparelho.' : 'Conectado à planilha.'}</p>
    <form data-form="conexao" class="grade">
      <label class="largo">URL do Apps Script (termina em /exec)<input name="url" value="${esc(c.url || '')}" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <label class="largo">Token<input name="token" value="${esc(c.token || '')}" autocomplete="off"></label>
      <label class="largo">Link da planilha (opcional)<input name="planilha" value="${esc(c.planilha || '')}" placeholder="https://docs.google.com/spreadsheets/…"></label>
      <button class="btn largo">Testar e salvar</button>
      ${c.url ? '<button class="btn sec largo" type="button" data-act="desconectar">Voltar ao modo demonstração</button>' : ''}
    </form>
    <p class="muted"><a href="#/ajuda/url-erro">Onde acho a URL?</a> · <a href="#/ajuda/token">Onde acho o token?</a></p>
  </section>
  ${D ? `<section class="card"><h3>Orçamento do mercado</h3>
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

app.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'INPUT' && el.type !== 'checkbox') return;
  const act = el.dataset.act;
  try {
    if (act === 'dia') {
      const novo = addDays(diaSel, Number(el.dataset.n));
      if (novo >= START && novo <= FIM) { diaSel = novo; render(); }
    } else if (act === 'desafio') {
      await api.call('setChallenge', { row: Number(el.dataset.row), feito: el.checked });
      D.desafios.find((x) => x.row === Number(el.dataset.row)).feito = el.checked;
      api.setCache(D);
      if (el.checked) toast('Desafio cumprido!');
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
      try { await navigator.clipboard.writeText(txt); toast('Resumo copiado. Cole na conversa com o Claude.'); }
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

app.addEventListener('input', (e) => {
  if (e.target.closest('form[data-form="compra"]')) atualizarAnalise();
});

app.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const tipo = f.dataset.form;
  const btn = f.querySelector('button:not([type="button"])');
  if (btn) btn.disabled = true;
  try {
    if (tipo === 'dia') await salvarDia(f);
    if (tipo === 'compra') await salvarCompra(f);
    if (tipo === 'foto') await enviarFoto(f);
    if (tipo === 'medidas') await salvarMedidas(f);
    if (tipo === 'conexao') await salvarConexao(f);
    if (tipo === 'orcamento') await salvarOrcamento(f);
  } catch (err) {
    mostrarErro(err);
  } finally {
    if (btn) btn.disabled = false;
  }
});

async function salvarDia(f, msg = null) {
  const payload = {
    data: diaSel, peso: toNum(f.peso.value), kcal: toNum(f.kcal.value), proteina: toNum(f.proteina.value),
    passos: toNum(f.passos.value), treino: f.treino.value, agua: toNum(f.agua.value), sono: toNum(f.sono.value),
    plano: f.plano.checked, obs: f.obs.value.trim(), doses: toNum(f.doses.value),
  };
  if (payload.peso !== null && (payload.peso < 40 || payload.peso > 250)) throw new Error('Peso fora do normal. Confira o número (use vírgula: 117,4).');
  const r = await api.call('saveDay', payload);
  Object.assign(dia(D, diaSel), payload, r.naFila ? {} : { media: r.media });
  api.setCache(D);
  toast(r.naFila ? 'Sem internet: salvo na fila.' : msg || `Dia salvo.${r.media ? ' Média: ' + num(r.media) + ' kg' : ''}`);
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
atualizar(true);
