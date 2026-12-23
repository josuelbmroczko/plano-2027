// Peças da tela Hoje: o céu do dia, os medidores e as folhas de registro rápido.
import { dia, planoDoMes } from './rules.js';
import { agora, eventos, horarios, relogio, modoDoDia, MODOS, REFEICOES, sugerirRefeicoes, proximoTreino } from './rotina.js';
import { num, int, esc } from './util.js';
import { correr, calmo } from './efeitos.js';

const ARCO = { x0: 26, x1: 334, y: 126, alt: 92 };
const ponto = (t) => [ARCO.x0 + (ARCO.x1 - ARCO.x0) * t, ARCO.y - Math.sin(Math.PI * t) * ARCO.alt];

export function fase(min) {
  if (min >= 300 && min < 480) return 'manha';
  if (min >= 480 && min < 1020) return 'dia';
  if (min >= 1020 && min < 1140) return 'tarde';
  return 'noite';
}

/** O dia desenhado como o caminho do sol, de acordar a dormir. Cada ponto é algo a fazer. */
export function ceu(D, E, data, min) {
  const h = horarios(E, data);
  const pos = (m) => Math.max(0, Math.min(1, (m - h.acordar) / Math.max(60, h.dormir - h.acordar)));
  const ev = eventos(D, E, data);
  const a = agora(D, E, data, min);
  const curva = Array.from({ length: 41 }, (_, i) => ponto(i / 40).map((n) => n.toFixed(1)).join(',')).join(' ');
  const t = pos(min);
  const [sx, sy] = ponto(t);
  const feitos = ev.filter((x) => x.feito).length;
  return `<section class="ceu">
    <svg viewBox="0 0 360 150" class="arco">
      <polyline class="trilha" points="${curva}"/>
      <g class="astro" data-t="${t}" transform="translate(${sx.toFixed(1)} ${sy.toFixed(1)})"><circle r="21" class="halo"/><circle r="12"/></g>
      ${ev.map((x) => {
        const [cx, cy] = ponto(pos(x.hora));
        const estado = x.feito ? 'feito' : x.hora < min - 150 ? 'passou' : '';
        return `<g class="marco ${estado}" data-act="fazer" data-id="${x.id}" role="button" tabindex="0" aria-label="${esc(x.nome)}, ${relogio(x.hora)}${x.feito ? ', feito' : ''}" transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">
          <circle r="17" class="toque"/><circle r="8"/>${x.feito ? '<path d="M-3.6 .2 -1 2.8 3.8 -2.6"/>' : ''}</g>`;
      }).join('')}
      <path class="morro" d="M0 151V134Q90 112 190 130T360 124V151Z"/>
    </svg>
    <div class="chao">
      <h2>${esc(a.titulo)}</h2>
      <p>${esc(a.texto)}</p>
      ${a.botao ? `<button class="btn claro" data-act="fazer" data-id="${a.id}">${esc(a.botao)}</button>` : ''}
      <details class="agenda"><summary>${feitos} de ${ev.length} feitos hoje</summary>
        <ul>${ev.map((x) => `<li class="${x.feito ? 'feito' : ''}"><time>${relogio(x.hora)}</time><button data-act="fazer" data-id="${x.id}">${esc(x.nome)}</button></li>`).join('')}</ul></details>
    </div>
  </section>`;
}

let tAntes = null;
/** Na primeira vez o sol sobe do começo do dia até agora; depois só anda o que faltou. */
export function animarCeu(raiz) {
  const g = raiz.querySelector('.astro');
  if (!g) return;
  const t = Number(g.dataset.t), de = tAntes ?? 0;
  tAntes = t;
  if (calmo() || Math.abs(t - de) < 0.002) return;
  correr(de === 0 ? 1100 : 500, (k) => g.setAttribute('transform', `translate(${ponto(de + (t - de) * k).map((n) => n.toFixed(1)).join(' ')})`));
}

export function modos(E, data) {
  const m = modoDoDia(E, data);
  return `<section class="modos"><h3 id="t-modo">Como está seu dia?</h3>
    <div class="chips" role="group" aria-labelledby="t-modo">${Object.entries(MODOS).map(([id, x]) => `<button data-act="modo" data-id="${id}" aria-pressed="${id === m}">${x.nome}</button>`).join('')}</div>
    <p class="muted">${MODOS[m].texto}</p></section>`;
}

export function medidores(D, E, data) {
  const d = dia(D, data);
  const p = planoDoMes(D, data);
  const linha = (id, nome, v, meta, un, teto) => {
    const passou = teto && v > meta;
    return `<div class="medidor ${passou ? 'passou' : v >= meta && !teto ? 'cheio' : ''}"><span>${nome}</span>
      <b><span data-conta="${v || 0}" data-id="${data}${id}">${int(v || 0)}</span> <small>de ${int(meta)}${un}</small></b>
      <div class="trilho"><i data-barra="${Math.min(1, (v || 0) / (meta || 1)).toFixed(3)}" data-id="${data}${id}"></i></div></div>`;
  };
  const agua = d.agua || 0;
  const copos = Math.min(10, Math.ceil(E.rotina.metaAgua / 0.5));
  const cheios = Math.floor(agua / 0.5 + 0.01);
  return `<section class="card medidores">
    ${linha('kcal', 'Calorias', d.kcal, d.metaKcal, '', true)}
    ${linha('prot', 'Proteína', d.proteina, p.proteina, ' g')}
    ${linha('passos', 'Passos', d.passos, d.metaPassos, '')}
    <div class="agua"><span>Água</span><b>${num(agua)} <small>de ${num(E.rotina.metaAgua)} L</small></b>
      <div class="copos">${Array.from({ length: copos }, (_, i) => `<button data-act="copo" data-i="${i}" class="${i < cheios ? 'cheio' : ''}" aria-label="${i < cheios ? 'Copo cheio' : 'Encher copo'} ${i + 1}, 500 ml"><svg viewBox="0 0 28 34"><path class="nivel" d="M5 10H23L21 30H7Z"/><path class="vidro" d="M3 3H25L22 31H6Z"/></svg></button>`).join('')}</div></div>
    <div class="acoes"><button class="btn sec" data-act="fazer" data-id="refeicao">Registrar refeição</button><button class="btn sec" data-act="fazer" data-id="passos">Passos</button><a class="btn sec" href="#/alimentos/prato">Montar prato</a></div>
  </section>`;
}

/* ---------- Folhas de registro rápido ---------- */

const passo = (nome, valor, inc, casas, rot, un) => `<label class="passo">${rot}<span>
  <button type="button" data-act="passo" data-n="${-inc}" data-casas="${casas}" aria-label="Diminuir">−</button>
  <input name="${nome}" inputmode="decimal" value="${valor}" autocomplete="off">
  <button type="button" data-act="passo" data-n="${inc}" data-casas="${casas}" aria-label="Aumentar">+</button></span><small>${un}</small></label>`;

export function folhaPeso(D, data) {
  const d = dia(D, data);
  const ult = [...D.diario].reverse().find((x) => x.data <= data && x.peso !== null);
  return `<h2>Peso de hoje</h2><form data-form="r-peso">
    ${passo('peso', num(d.peso ?? ult?.peso ?? D.config.pesoInicial), 0.1, 1, 'Peso', 'kg')}
    ${passo('sono', d.sono === null ? '' : num(d.sono), 0.5, 1, 'Quanto dormiu? (opcional)', 'horas')}
    <button class="btn largo">Salvar peso</button></form>`;
}

export function folhaPassos(D, data) {
  const d = dia(D, data);
  return `<h2>Passos de hoje</h2><form data-form="r-passos">${passo('passos', d.passos ?? '', 500, 0, 'Total até agora', `meta ${int(d.metaPassos)}`)}
    <button class="btn largo">Salvar passos</button></form>`;
}

export function folhaTreino(D, E, data) {
  const sug = proximoTreino(D, E, data);
  const op = [sug, ...['Treino A', 'Treino B', 'Caminhada', 'Outro exercício', 'Descanso'].filter((x) => x !== sug)];
  return `<h2>O que você fez?</h2><div class="opcoes">${op.map((x, i) => `<button data-act="r-treino" data-v="${x}" class="${i ? '' : 'sugerida'}"><b>${x}</b>${i ? '' : '<small>Previsto para hoje</small>'}</button>`).join('')}</div>`;
}

export function folhaRefeicao(D, E, data, tipo) {
  const s = sugerirRefeicoes(D, E, data, tipo);
  const item = (c, i) => `<button data-act="r-refeicao" data-tipo="${tipo}" data-nome="${esc(c.opcao)}" data-kcal="${c.kcal}" data-prot="${c.proteina}" class="${i === 0 ? 'sugerida' : ''}">
    <b>${esc(c.opcao)}</b><span>${c.kcal} kcal, ${c.proteina} g</span><small>${esc(c.comer)}</small></button>`;
  return `<h2>O que você comeu?</h2>
    <div class="chips">${Object.entries(REFEICOES).map(([id, n]) => `<button data-act="tipo-refeicao" data-id="${id}" aria-pressed="${id === tipo}">${n}</button>`).join('')}</div>
    <p class="muted">Cabem umas ${s.alvo} kcal e ${s.alvoProt} g de proteína. A primeira opção é a que melhor encaixa agora.</p>
    ${D.pratos?.length ? `<h3>Meus pratos</h3><div class="opcoes">${D.pratos.map((p) => item({ opcao: p.nome, kcal: Math.round(p.kcal), proteina: Math.round(p.proteina), comer: p.itens.map((x) => x[0]).join(', ') }, 1)).join('')}</div><h3>Do cardápio</h3>` : ''}
    <div class="opcoes">${s.opcoes.slice(0, 3).map(item).join('')}</div>
    ${s.opcoes.length > 3 ? `<details><summary>Ver mais ${s.opcoes.length - 3} opções</summary><div class="opcoes">${s.opcoes.slice(3).map((c) => item(c, 1)).join('')}</div></details>` : ''}
    <a class="btn sec largo-t" href="#/alimentos/prato/${tipo}" data-act="ir-prato">Montar pela tabela de alimentos</a>
    <form data-form="r-outra" data-tipo="${tipo}" class="grade"><h3 class="largo">Comi outra coisa</h3>
      <label>Calorias<input name="kcal" inputmode="numeric" required placeholder="ex.: 600"></label>
      <label>Proteína (g)<input name="proteina" inputmode="numeric" placeholder="ex.: 30"></label>
      <button class="btn sec largo">Somar no dia</button></form>
    <button class="link" data-act="r-pulei" data-tipo="${tipo}">Pulei esta refeição</button>`;
}

export function folhaFechar(D, data) {
  const d = dia(D, data);
  const naMeta = d.kcal !== null && d.kcal <= d.metaKcal;
  return `<h2>Fechar o dia</h2><form data-form="r-fechar">
    ${passo('passos', d.passos ?? '', 500, 0, 'Passos', `meta ${int(d.metaPassos)}`)}
    ${passo('kcal', d.kcal ?? '', 50, 0, 'Calorias', `meta ${int(d.metaKcal)}`)}
    <label class="check grande"><input type="checkbox" name="plano" ${d.plano || naMeta ? 'checked' : ''}> Segui o plano hoje</label>
    <button class="btn largo">Fechar o dia</button></form>`;
}
