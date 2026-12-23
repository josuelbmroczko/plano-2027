// Telas da tabela nutricional: consulta, montador de prato e comparação.
import { GRUPOS_PRATO, alimentos, acharAlimento, buscar, nutri, totalPrato, ajuste } from './alimentos.js';
import { REFEICOES, sugerirRefeicoes } from './rotina.js';
import { num, int, esc } from './util.js';

const K = 'p27_pratos';
export const LETRAS = ['A', 'B', 'C'];
export const filtro = { texto: '', grupo: '', ordem: 'comuns', mais: 0 };

/** Três pratos de teste, guardados no aparelho. */
export function rascunho() {
  try {
    const r = JSON.parse(localStorage.getItem(K));
    if (r?.p?.length === 3) return r;
  } catch { /* recomeça */ }
  return { i: 0, p: [[], [], []] };
}
export function guardar(r) {
  localStorage.setItem(K, JSON.stringify(r));
}

const g0 = (n) => (n % 1 ? num(n) : int(n));

function barraMacro(n) {
  const e = [['p', n.proteina * 4], ['c', n.carbo * 4], ['g', n.gordura * 9]];
  const s = e.reduce((a, [, v]) => a + v, 0) || 1;
  return `<i class="macro" aria-hidden="true">${e.map(([k, v]) => `<u class="${k}" style="width:${((v / s) * 100).toFixed(1)}%"></u>`).join('')}</i>`;
}

const abas = (qual, n) => `<div class="chips abas"><a href="#/alimentos" ${qual === 'tabela' ? 'aria-current="page"' : ''}>Tabela</a><a href="#/alimentos/prato" ${qual === 'prato' ? 'aria-current="page"' : ''}>Montar prato${n ? ` (${n})` : ''}</a></div>`;

/* ---------- Tabela ---------- */

export function linhas(D, direto = false) {
  const l = buscar(D, filtro);
  const limite = (direto ? 6 : 30) + filtro.mais;
  if (!l.length) return `<p class="vazio">Nada com esse nome. <button class="link" data-act="alim-novo">Cadastrar este alimento</button></p>`;
  return `<ul class="alims">${l.slice(0, limite).map((a) => {
    const n = nutri(a, a.gramas);
    return `<li><button data-act="${direto ? 'prato-por' : 'alim-abrir'}" data-nome="${esc(a.nome)}">
      <span class="cor" style="background:${GRUPOS_PRATO[a.grupo].cor}"></span>
      <span class="nome"><b>${esc(a.nome)}</b><small>${esc(a.medida)}, ${g0(a.gramas)} g${a.fonte === 'meu' ? ', meu' : ''}</small></span>
      <span class="val"><b>${int(n.kcal)}</b> kcal<small>${num(n.proteina)} g prot.</small></span>${barraMacro(n)}</button></li>`;
  }).join('')}</ul>
  ${l.length > limite ? `<button class="btn sec largo-t" data-act="alim-mais">Mostrar mais (${l.length - limite})</button>` : ''}`;
}

function campoBusca(direto) {
  return `<label class="busca"><span class="oculto">Buscar alimento</span><input type="search" data-busca="${direto ? 'prato' : 'tabela'}" value="${esc(filtro.texto)}" placeholder="${direto ? 'Pôr no prato: arroz, frango…' : 'Buscar: arroz, frango, pão…'}" autocomplete="off" enterkeyhint="search"></label>`;
}

export function viewTabela(D) {
  const grupos = [['', 'Todos'], ...Object.entries(GRUPOS_PRATO).map(([id, g]) => [id, { carb: 'Carboidratos', veg: 'Legumes' }[id] || g.nome]), ['meus', 'Meus']];
  return `<div class="titulo-tela"><h2>Alimentos</h2><button class="btn sec" data-act="alim-novo">Cadastrar</button></div>
    ${abas('tabela', rascunho().p[rascunho().i].length)}
    ${campoBusca(false)}
    <div class="chips rolar" role="group" aria-label="Grupo">${grupos.map(([id, n]) => `<button data-act="alim-grupo" data-id="${id}" aria-pressed="${filtro.grupo === id}">${n}</button>`).join('')}</div>
    <label class="ordem">Ordenar por<select data-ordem>${[['comuns', 'Mais comuns'], ['proteina', 'Mais proteína por caloria'], ['leves', 'Menos calorias'], ['fibra', 'Mais fibra']].map(([id, n]) => `<option value="${id}" ${filtro.ordem === id ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <section class="card" id="lista-alim">${linhas(D)}</section>
    <p class="muted">${alimentos(D).length} alimentos. Fonte: Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição, NEPA/Unicamp. As medidas caseiras são aproximadas. Itens de rótulo variam conforme a marca.</p>`;
}

/* ---------- Folha de um alimento ---------- */

export function folhaAlimento(D, nome, podeSomar, g = null) {
  const a = acharAlimento(D, nome);
  const gramas = g ?? a.gramas;
  return `<h2>${esc(a.nome)}</h2><p class="muted">${a.fonte === 'meu' ? 'Da sua planilha' : a.fonte === 'TACO' ? `TACO: ${esc(a.taco)}` : 'Valor típico de rótulo. Confira a sua marca.'}</p>
    <form data-form="r-alimento" data-nome="${esc(a.nome)}">
      <div class="gramas"><input name="g" inputmode="decimal" value="${String(gramas).replace('.', ',')}" aria-label="Gramas"><span>gramas</span></div>
      <input type="range" name="faixa" min="0" max="${Math.max(300, Math.ceil((gramas * 3) / 50) * 50)}" step="5" value="${gramas}" aria-label="Quantidade em gramas">
      <div class="chips">${[0.5, 1, 2, 3].map((m) => `<button type="button" data-act="alim-medida" data-g="${a.gramas * m}">${m === 0.5 ? '½' : m} ${m === 1 ? esc(a.medida) : '×'}</button>`).join('')}</div>
      <div id="nutri">${quadro(a, gramas)}</div>
      <div class="acoes"><button class="btn" data-destino="prato">Pôr no prato</button>${podeSomar ? '<button class="btn sec" data-destino="dia">Somar no dia</button>' : ''}</div>
      ${a.fonte === 'meu' ? `<button type="button" class="link" data-act="alim-apagar" data-nome="${esc(a.nome)}">Apagar da minha lista</button>` : ''}
    </form>`;
}

export function quadro(a, g) {
  const n = nutri(a, g);
  return `<div class="grande-kcal"><b>${int(n.kcal)}</b> kcal</div>${barraMacro(n)}
    <dl class="nutri"><div class="p"><dt>Proteína</dt><dd>${num(n.proteina)} g</dd></div><div class="c"><dt>Carboidrato</dt><dd>${num(n.carbo)} g</dd></div>
      <div class="g"><dt>Gordura</dt><dd>${num(n.gordura)} g</dd></div><div><dt>Fibra</dt><dd>${num(n.fibra)} g</dd></div></dl>`;
}

export function folhaNovo() {
  const campo = (n, r, ex, obrig) => `<label>${r}<input name="${n}" inputmode="decimal" placeholder="${ex}" ${obrig ? 'required' : ''}></label>`;
  return `<h2>Cadastrar alimento</h2><p class="muted">Copie do rótulo. Ele fica salvo na aba Alimentos da sua planilha.</p>
    <form data-form="r-novo-alimento" class="grade">
      <label class="largo">Nome<input name="nome" required maxlength="60" value="${esc(filtro.texto)}" placeholder="ex.: Iogurte proteico da marca X"></label>
      ${campo('gramas', 'Porção do rótulo (g ou ml)', 'ex.: 30', true)}
      <label>Como você mede<input name="medida" maxlength="30" placeholder="ex.: pote, fatia"></label>
      ${campo('kcal', 'Calorias', 'ex.: 120', true)}${campo('proteina', 'Proteína (g)', 'ex.: 15')}${campo('carbo', 'Carboidrato (g)', 'ex.: 8')}${campo('gordura', 'Gordura (g)', 'ex.: 2,5')}${campo('fibra', 'Fibra (g)', '0')}
      <label>Grupo<select name="grupo">${Object.entries(GRUPOS_PRATO).map(([id, g]) => `<option value="${id}">${g.nome}</option>`).join('')}</select></label>
      <button class="btn largo">Salvar alimento</button></form>`;
}

/* ---------- Montador ---------- */

/** O prato visto de cima: cada fatia é o espaço que o grupo ocupa, em gramas. */
export function desenhoPrato(t) {
  const total = t.gramas || 1;
  let ang = -Math.PI / 2;
  const fatias = Object.keys(GRUPOS_PRATO).filter((id) => t.grupos[id] > 0).map((id) => {
    const f = t.grupos[id] / total;
    const cor = GRUPOS_PRATO[id].cor;
    if (f > 0.999) return `<circle cx="100" cy="100" r="68" fill="${cor}"/>`;
    const de = ang, ate = (ang += f * Math.PI * 2);
    const p = (x) => `${(100 + 68 * Math.cos(x)).toFixed(2)} ${(100 + 68 * Math.sin(x)).toFixed(2)}`;
    return `<path d="M100 100L${p(de)}A68 68 0 ${f > 0.5 ? 1 : 0} 1 ${p(ate)}Z" fill="${cor}"/>`;
  }).join('');
  return `<svg class="prato" viewBox="0 0 200 200" role="img" aria-label="${esc(Object.entries(t.grupos).map(([id, g]) => `${GRUPOS_PRATO[id].nome} ${Math.round((g / total) * 100)}%`).join(', ') || 'Prato vazio')}">
    <circle class="louca" cx="100" cy="100" r="96"/><circle class="fundo" cx="100" cy="100" r="74"/><g class="fatias">${fatias}</g></svg>`;
}

export function viewPrato(D, E, data, tipo, podeSomar) {
  const r = rascunho();
  const itens = r.p[r.i];
  const t = totalPrato(D, itens);
  const s = sugerirRefeicoes(D, E, data, tipo);
  const aj = ajuste(D, itens, s.alvo, s.alvoProt);
  const passou = t.kcal > s.alvo * 1.05;
  const medida = (id, nome, v, meta, un, teto) => `<div class="medidor ${teto && passou ? 'passou' : !teto && v >= meta && meta ? 'cheio' : ''}"><span>${nome}</span>
    <b><span data-conta="${Math.round(v)}" data-id="prato${id}">${int(v)}</span> <small>de ${int(meta)}${un}</small></b>
    <div class="trilho"><i data-barra="${Math.min(1, v / (meta || 1)).toFixed(3)}" data-id="prato${id}"></i></div></div>`;
  return `<div class="titulo-tela"><h2>Montar prato</h2>${itens.length ? '<button class="link" data-act="prato-limpar">Esvaziar</button>' : ''}</div>
    ${abas('prato', itens.length)}
    <section class="card montador">
      <div class="topo-prato">
        ${desenhoPrato(t)}
        <div class="testes"><div class="chips" role="group" aria-label="Prato de teste">${LETRAS.map((l, i) => `<button data-act="prato-qual" data-i="${i}" aria-pressed="${i === r.i}" aria-label="Prato ${l}">${l}</button>`).join('')}</div>
          <label>Para<select data-refeicao>${Object.entries(REFEICOES).map(([id, n]) => `<option value="${id}" ${id === tipo ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          ${itens.length ? '<button class="link" data-act="prato-copiar">Copiar para testar outro</button>' : ''}</div>
      </div>
      ${itens.length ? `<p class="legenda-prato">${Object.entries(GRUPOS_PRATO).filter(([id]) => t.grupos[id]).map(([id, g]) => `<span><i style="background:${g.cor}"></i>${g.nome} ${Math.round((t.grupos[id] / t.gramas) * 100)}%</span>`).join('')}</p>` : '<p class="muted">Procure abaixo e toque para pôr no prato. Dá para montar até três e comparar.</p>'}
      ${medida('k', 'Calorias', t.kcal, s.alvo, '', true)}${medida('p', 'Proteína', t.proteina, s.alvoProt, ' g')}
      ${itens.length ? `<p class="linha-macro"><span class="c">Carboidrato <b>${int(t.carbo)} g</b></span><span class="g">Gordura <b>${int(t.gordura)} g</b></span><span>Fibra <b>${int(t.fibra)} g</b></span></p>` : ''}
      ${aj ? `<div class="alerta ${passou ? 'atencao' : 'info'}"><div><p>${esc(aj.texto)}</p>${aj.i !== undefined ? `<button class="link" data-act="prato-ajustar" data-i="${aj.i}" data-g="${aj.g}">Ajustar para mim</button>` : ''}</div></div>`
        : itens.length ? '<div class="alerta bom"><div><p>Este prato cabe na sua refeição.</p></div></div>' : ''}
      ${campoBusca(true)}<div id="lista-alim">${filtro.texto || !itens.length ? linhas(D, true) : ''}</div>
      ${itens.length ? `<ul class="itens">${itens.map(([nome, g], i) => {
        const a = acharAlimento(D, nome);
        return `<li><button class="nome" data-act="prato-item" data-i="${i}"><b>${esc(nome)}</b><small>${a ? `${int(nutri(a, g).kcal)} kcal, ${num(nutri(a, g).proteina)} g de proteína` : 'Não está mais na tabela'}</small></button>
          <span class="qtd"><button data-act="prato-mudar" data-i="${i}" data-n="-1" aria-label="Menos ${esc(nome)}">−</button><b>${g0(g)} g</b><button data-act="prato-mudar" data-i="${i}" data-n="1" aria-label="Mais ${esc(nome)}">+</button></span></li>`;
      }).join('')}</ul>
      <div class="acoes">${podeSomar ? `<button class="btn" data-act="prato-somar" data-tipo="${tipo}">Somar no ${tipo === 'cafe' ? 'café' : REFEICOES[tipo].toLowerCase()}</button>` : ''}<button class="btn sec" data-act="prato-salvar">Salvar prato</button></div>
      ${podeSomar ? '' : '<p class="muted">Somar no dia libera em 01/01/2027. Até lá, teste e salve seus pratos.</p>'}` : ''}
    </section>
    ${comparacao(D, r, s)}
    ${salvos(D)}`;
}

function comparacao(D, r, s) {
  const cheios = r.p.map((p, i) => ({ i, t: totalPrato(D, p), n: p.length })).filter((x) => x.n);
  if (cheios.length < 2) return '';
  const linha = (nome, c, un, melhor) => {
    const v = cheios.map((x) => x.t[c]);
    const alvo = melhor === 'menor' ? Math.min(...v) : melhor === 'maior' ? Math.max(...v) : null;
    return `<tr><th scope="row">${nome}</th>${v.map((x) => `<td class="${x === alvo ? 'ok' : ''}">${int(x)}${un}</td>`).join('')}</tr>`;
  };
  return `<section class="card"><h3>Lado a lado</h3><table class="tabela"><thead><tr><th></th>${cheios.map((x) => `<th scope="col">Prato ${LETRAS[x.i]}</th>`).join('')}</tr></thead><tbody>
    ${linha('Calorias', 'kcal', '', 'menor')}${linha('Proteína', 'proteina', ' g', 'maior')}${linha('Carboidrato', 'carbo', ' g')}${linha('Gordura', 'gordura', ' g')}${linha('Fibra', 'fibra', ' g', 'maior')}${linha('Comida no prato', 'gramas', ' g', 'maior')}
    <tr><th scope="row">Cabe na refeição?</th>${cheios.map((x) => `<td>${x.t.kcal <= s.alvo * 1.05 ? 'Sim' : `Passa ${int(x.t.kcal - s.alvo)}`}</td>`).join('')}</tr></tbody></table></section>`;
}

function salvos(D) {
  const l = D.pratos || [];
  if (!l.length) return '';
  return `<section class="card"><h3>Meus pratos</h3><ul class="lista">${l.map((p) => `<li><div><b>${esc(p.nome)}</b><p class="muted">${int(p.kcal)} kcal, ${int(p.proteina)} g de proteína</p></div>
    <span><button class="mini-btn" data-act="prato-abrir" data-nome="${esc(p.nome)}">abrir</button><button class="mini-btn" data-act="prato-apagar" data-nome="${esc(p.nome)}">apagar</button></span></li>`).join('')}</ul></section>`;
}

export function folhaSalvar(sugestao) {
  return `<h2>Salvar prato</h2><p class="muted">Ele fica na sua planilha e aparece quando você registrar uma refeição.</p><form data-form="r-salvar-prato">
    <label>Nome<input name="nome" required maxlength="60" value="${esc(sugestao)}"></label><button class="btn largo">Salvar prato</button></form>`;
}
