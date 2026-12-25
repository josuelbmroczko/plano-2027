// Telas do jogo: a montanha da semana, missões, baú, conquistas, convites e perfil.
import { altitude, medalhas, ACHADOS, CUTUCOES, fogueira } from './jogo.js';
import { AVATARES, OBJETIVOS } from './amigo.js';
import { START } from './data.js';
import { int, esc, brCurto, diffDays } from './util.js';
import { calmo, correr } from './efeitos.js';

const TRILHA = [[34, 236], [150, 214], [82, 184], [214, 164], [130, 136], [240, 116], [168, 88], [228, 68], [200, 36]];
const COMPR = TRILHA.slice(1).map(([x, y], i) => Math.hypot(x - TRILHA[i][0], y - TRILHA[i][1]));
const TOTAL = COMPR.reduce((a, b) => a + b, 0);

function pontoTrilha(k) {
  let resta = Math.max(0, Math.min(1, k)) * TOTAL, i = 0;
  while (i < COMPR.length - 1 && resta > COMPR[i]) resta -= COMPR[i++];
  const t = resta / COMPR[i], [a, b] = [TRILHA[i], TRILHA[i + 1]];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Disputa apertada ou empate: abre espaço entre os jogadores para um não cobrir o nome do outro. Vem do primeiro ao último. */
function afastar(pos) {
  const ESPACO = 29, y = pos.map((p) => pontoTrilha(p.k)[1]);
  for (let i = 1; i < y.length; i++) y[i] = Math.max(y[i], y[i - 1] + ESPACO);
  y[y.length - 1] = Math.min(y[y.length - 1], pontoTrilha(0.02)[1]);
  for (let i = y.length - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] - ESPACO);
  pos.forEach((p, i) => {
    let a = 0, b = 1; // a trilha só sobe, então cada altura corresponde a um único ponto dela
    for (let n = 0; n < 20; n++) { const m = (a + b) / 2; if (pontoTrilha(m)[1] > y[i]) a = m; else b = m; }
    p.k = a;
  });
}

const curto = (s) => (s.length > 11 ? `${s.slice(0, 10)}…` : s);

/** Todo mundo na mesma montanha, na altura que subiu nesta semana. */
function montanha(v) {
  const topo = Math.max(700, Math.ceil((v.jogadores[0].semana * 1.12) / 100) * 100);
  const pos = v.jogadores.map((j) => ({ j, k: 0.02 + (j.semana / topo) * 0.96 }));
  afastar(pos);
  return `<svg viewBox="0 0 360 262" class="montanha" role="img" aria-label="Montanha da semana: ${esc(v.jogadores.map((j) => `${j.nome}, ${j.semana} metros`).join('; '))}">
    <g class="estrelas">${[[30, 34], [66, 70], [98, 22], [132, 58], [286, 28], [318, 64], [340, 22], [252, 52], [22, 96]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.8}"/>`).join('')}</g>
    <circle class="astro-m" cx="306" cy="50" r="15"/>
    <g class="nuvens"><path d="M0 74q3-12 15-10q5-13 19-8q12-6 17 6q13-1 13 12z"/><path d="M236 104q2-9 12-8q5-10 15-6q10-4 13 5q10 0 10 9z"/></g>
    <path class="longe" d="M0 190 60 120 104 160 150 96 210 170 268 104 312 146 360 110V262H0Z"/>
    <path class="pedra" d="M-10 262 60 176 92 150 128 112 158 74 200 26 232 62 250 100 296 150 330 206 372 262Z"/>
    <path class="neve" d="M200 26 232 62 222 70 210 60 200 72 188 58 176 66 166 65Z"/>
    <path class="chao-m" d="M0 262V240Q80 222 170 236T360 226V262Z"/>
    <path class="mata" d="M18 240l8-22 8 22zM38 246l7-19 7 19zM304 236l8-22 8 22zM324 242l9-25 9 25zM286 244l6-16 6 16z"/>
    ${fogueira(v).acesa ? '<g class="fogueira" transform="translate(262 240)"><circle class="brilho" r="26"/><path class="lenha" d="M-9 3 9-2M-9-2 9 3"/><path class="chama" d="M0-19Q9-8 6-1 0 4-6-1-9-7-3-11-2-8 0-19Z"/></g>' : ''}
    <polyline class="caminho" points="${TRILHA.map((p) => p.join(',')).join(' ')}"/>
    <polyline class="subido" pathLength="1" style="stroke-dasharray:${pos.find((p) => p.j.id === v.eu.id).k.toFixed(3)} 2" points="${TRILHA.map((p) => p.join(',')).join(' ')}"/>
    <g class="cume" transform="translate(200 26)"><path d="M0 0V-20"/><path class="pano" d="M0-20 17-15 0-10Z"/><text x="22" y="-10">${int(topo)} m</text></g>
    ${[...pos].reverse().map(({ j, k }) => {
      const [x, y] = pontoTrilha(k), dir = x < 190;
      return `<g class="alpinista ${j.id === v.eu.id ? 'eu' : ''}" data-act="ficha" data-k="${k.toFixed(3)}" data-id="${esc(j.id)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
        <circle r="14"/><text class="bicho" y="1">${esc(j.avatar)}</text><text class="quem" x="${dir ? 19 : -19}" y="0" text-anchor="${dir ? 'start' : 'end'}">${esc(curto(j.nome))}<tspan x="${dir ? 19 : -19}" dy="11">${int(j.semana)} m</tspan></text></g>`;
    }).join('')}
  </svg>`;
}

const kAntes = new Map();
/** Cada um sobe de onde estava até onde chegou. */
export function animarTrilha(raiz) {
  raiz.querySelectorAll('.alpinista').forEach((g) => {
    const k = Number(g.dataset.k), de = kAntes.get(g.dataset.id) ?? 0;
    kAntes.set(g.dataset.id, k);
    if (calmo() || Math.abs(k - de) < 0.004) return;
    const meu = g.classList.contains('eu') && raiz.querySelector('.subido');
    correr(de ? 900 : 1500, (t) => { // sobe em pulinhos, e a trilha fica dourada por onde você passa
      const agora = de + (k - de) * t, [x, y] = pontoTrilha(agora);
      g.setAttribute('transform', `translate(${x.toFixed(1)} ${(y - Math.abs(Math.sin(t * Math.PI * 5)) * 7 * (1 - t)).toFixed(1)})`);
      if (meu) meu.style.strokeDasharray = `${agora.toFixed(3)} 2`;
    });
  });
}

const fogo = (r) => `<span class="fogo ${r.garantido ? 'aceso' : ''}" title="Dias seguidos">🔥 ${r.atual}</span>`;
const cordas = (n) => `${n} ${n === 1 ? 'corda' : 'cordas'}`;

export function listaMissoes(r) {
  return `<ul class="missoes">${r.missoes.map((x) => `<li class="${x.feita ? 'feita' : ''}">
      <button ${x.acao && !x.feita ? `data-act="fazer" data-id="${x.acao}"` : 'disabled'}><i style="--k:${x.k.toFixed(2)}"></i><span>${esc(x.texto)}</span><b>${x.feita ? 'feita' : '+10 m'}</b></button></li>`).join('')}</ul>
    ${r.bauPronto ? '<button class="btn bau-pronto" data-act="bau">🎁 Abrir o baú</button>'
      : r.missoes.every((x) => x.feita) ? '<p class="muted">Baú aberto. Amanhã tem outro.</p>' : '<p class="muted">Faça as três e abra o baú: +20 m e um achado para a coleção.</p>'}`;
}

/** Resumo do jogo na tela Hoje. */
export function faixaHoje({ r, v }) {
  const eu = v.eu, n = v.jogadores.length;
  return `<section class="card jogo-hoje">
    <a href="#/jogo" class="placar-hoje"><div><b><span data-conta="${r.hoje}" data-id="metros">${int(r.hoje)}</span> m</b><small>subidos hoje</small></div>
      <div><b>${r.garantido ? '🔥' : '🕯️'} ${r.atual}</b><small>${r.atual === 1 ? 'dia seguido' : 'dias seguidos'}</small></div>
      <div><b>${n > 1 ? `${eu.pos}º` : esc(eu.avatar)}</b><small>${n > 1 ? `de ${n} na semana` : 'chamar amigos'}</small></div></a>
    ${listaMissoes(r)}</section>`;
}

function diferenca(v) {
  const eu = v.eu, i = v.jogadores.indexOf(eu), n = v.jogadores.length;
  if (n < 2) return 'Chame um amigo para subir junto.';
  if (!v.jogadores[0].semana) return 'Ninguém saiu do pé da serra ainda. Quem registra primeiro sai na frente.';
  const frente = v.jogadores.slice(0, i).reverse().find((j) => j.semana > eu.semana);
  if (frente) return `Faltam ${int(frente.semana - eu.semana + 1)} m para passar ${frente.nome}.`;
  const atras = v.jogadores.find((j) => j !== eu && j.semana <= eu.semana);
  return atras.semana === eu.semana ? `Empate com ${atras.nome}. O próximo registro desempata.` : `Você está na frente, com ${int(eu.semana - atras.semana)} m de folga sobre ${atras.nome}.`;
}

export function viewJogo({ r, v, h }, { dono, som, partidaDoDia, novo }) {
  const alt = altitude(r.total), antes = h < START;
  const outros = v.jogadores.filter((j) => j.id !== v.eu.id);
  const resta = 7 - ((new Date(`${h}T12:00:00`).getDay() + 6) % 7);
  const tem = new Map();
  r.achados.forEach((x) => tem.set(x.item, (tem.get(x.item) || 0) + 1));
  return `<section class="serra">${montanha(v)}
    <div class="chao"><h2>${antes ? `A subida começa em ${diffDays(START, h)} dias` : esc(diferenca(v))}</h2>
      <p>${antes ? 'Chame os amigos agora, para todo mundo sair junto do pé da serra em 1º de janeiro.' : `${resta === 1 ? 'Hoje é o último dia' : `Faltam ${resta} dias`} para fechar a semana. Na segunda, todos voltam para o pé da serra.`}</p>
      ${dono ? '<button class="btn claro" data-act="convidar">Convidar amigo</button>' : ''}</div></section>
  ${novo ? `<section class="card"><h3>Como seus amigos vão te ver</h3>${formNome({ ...v.eu, novo }, 'Entrar na subida')}</section>` : ''}
  ${outros.length ? `<section class="card"><h3>Semana</h3><ol class="placar">${v.jogadores.map((j) => `<li class="${j.id === v.eu.id ? 'eu' : ''}">
      <span class="pos">${j.pos}º</span><span class="avatar">${esc(j.avatar)}</span>
      <div><b>${esc(j.nome)}</b><small>${j.sequencia ? `🔥 ${j.sequencia}  ` : ''}${j.trofeus ? `🏆 ${j.trofeus}  ` : ''}${esc(j.pico)}</small></div>
      <div class="m"><b>${int(j.semana)} m</b><small>hoje ${int(j.hoje)} m</small></div>
      ${j.id === v.eu.id ? '' : `<button class="mini-btn" data-act="cutucar" data-id="${esc(j.id)}" data-nome="${esc(j.nome)}" aria-label="Chamar ${esc(j.nome)}">Chamar</button>`}</li>`).join('')}</ol>
    <p class="muted">Os outros veem só seus metros e conquistas. Peso, refeições e medidas não aparecem para ninguém aqui.</p></section>` : ''}
  ${outros.length && !antes ? cardFogueira(v) : ''}
  ${antes ? '' : `<section class="card"><h3>Missões de hoje</h3>${listaMissoes(r)}</section>
  <section class="card"><div class="linha-titulo"><h3>Seus dias seguidos</h3>${fogo(r)}</div>
    <p>${r.garantido ? 'O dia de hoje já conta.' : `Faça ${30 - r.hoje} m hoje para contar mais um dia.`} Você tem ${cordas(r.cordas)}: se um dia não der, uma corda segura a sequência. A cada 7 dias seguidos você ganha outra, até 2.</p></section>
  <section class="card"><h3>De onde vieram seus metros hoje</h3><ul class="origem">${partidaDoDia.map((x) => `<li class="${x.m ? '' : 'zero'}"><span>${x.nome}</span><i style="--k:${(x.m / x.max).toFixed(2)}"></i><b>${x.m} de ${x.max}</b></li>`).join('')}</ul>
    <p class="muted">Peso perdido não dá metros, e comer menos que 80% da meta também não. Vale cumprir o plano, não passar fome.</p></section>`}
  <section class="card"><h3>Altitude total: ${int(r.total)} m</h3>
    <div class="trilho alto"><i style="transform:scaleX(${alt.k.toFixed(3)})"></i></div>
    <p>${alt.nivel ? `Você já passou da altura de <b>${esc(alt.nome)}</b>. ` : ''}${alt.proximo ? `Faltam ${int(alt.falta)} m para ${esc(alt.proximo)}.` : 'Não há mais nada acima de você.'}</p></section>
  <section class="card"><div class="linha-titulo"><h3>Coleção da trilha</h3><span>${tem.size} de ${ACHADOS.length}</span></div>
    <div class="colecao">${ACHADOS.map((a) => `<div class="${tem.has(a) ? a.tipo.replace('á', 'a') : 'falta'}" title="${tem.has(a) ? `${a.nome} (${a.tipo})` : 'Ainda não achou'}"><span>${tem.has(a) ? a.icone : '?'}</span><small>${tem.has(a) ? esc(a.nome) + (tem.get(a) > 1 ? ` ×${tem.get(a)}` : '') : a.tipo}</small></div>`).join('')}</div></section>
  <section class="card"><h3>Medalhas</h3><ul class="medalhas">${medalhas({ ...r, trofeus: v.eu.trofeus }).map((m) => `<li class="${m.nivel ? '' : 'falta'}"><span>${m.icone}</span><div><b>${m.nome}</b><div class="trilho"><i style="transform:scaleX(${Math.min(1, m.k).toFixed(2)})"></i></div><small>${int(m.v)}${m.prox ? ` de ${int(m.prox)}` : ', tudo completo'}${m.nivel ? `, nível ${m.nivel}` : ''}</small></div></li>`).join('')}</ul></section>
  ${v.mural.length ? `<section class="card"><h3>Mural</h3><ul class="mural">${v.mural.map((f) => `<li><span class="avatar">${esc(f.avatar)}</span><p><b>${esc(f.nome)}</b> ${esc(f.texto)}</p><time>${brCurto(f.data)}</time></li>`).join('')}</ul></section>` : ''}
  ${v.campeoes.length ? `<section class="card"><div class="linha-titulo"><h3>Campeões da semana</h3><button class="mini-btn" data-act="podio">Ver o último pódio</button></div><ul class="mural">${v.campeoes.slice(0, 8).map((c) => `<li><span class="avatar">🏆</span><p><b>${esc(c.quem.map((x) => x.nome).join(' e '))}</b> com ${int(c.m)} m</p><time>${brCurto(c.semana)}</time></li>`).join('')}</ul></section>` : ''}
  <section class="card"><h3>Jogo</h3><ul class="menu"><li><a href="#/perfil">Meu nome, avatar${dono ? '' : ' e metas'}</a></li>
    <li><button data-act="som">Sons: ${som ? 'ligados' : 'desligados'}</button></li><li><a href="#/ajuda/jogo">Como o jogo funciona</a></li></ul>
    ${dono && outros.length ? `<h3>Contas dos amigos</h3><ul class="lista">${outros.map((j) => `<li><div>${esc(j.avatar)} ${esc(j.nome)}</div><span><button class="mini-btn" data-act="nova-senha" data-id="${esc(j.id)}">Nova senha</button><button class="mini-btn" data-act="tirar" data-id="${esc(j.id)}" data-nome="${esc(j.nome)}">Tirar do jogo</button></span></li>`).join('')}</ul>` : ''}</section>`;
}

function cardFogueira(v) {
  const f = fogueira(v);
  return `<section class="card turma ${f.acesa ? 'acesa' : ''}"><div class="linha-titulo"><h3>Fogueira da turma</h3><span>${int(f.m)} de ${int(f.meta)} m</span></div>
    <div class="trilho alto"><i style="transform:scaleX(${f.k.toFixed(3)})"></i></div>
    <p>${f.acesa ? 'Vocês acenderam a fogueira. Ela fica acesa na montanha até domingo.' : `Aqui todo mundo joga junto: faltam ${int(f.meta - f.m)} m, somando a subida de todos, para acender a fogueira na montanha.`}</p></section>`;
}

/** Resultado da semana que terminou, mostrado na primeira visita da semana nova. */
export function folhaPodio(p, eu) {
  const venci = p.lugares.filter((x) => x.pos === 1), sou = p.lugares.find((x) => x.id === eu.id);
  const tres = p.lugares.slice(0, 3), ordem = [tres[1], tres[0], tres[2]].filter(Boolean);
  const titulo = sou?.pos === 1 ? (venci.length > 1 ? 'Vitória dividida' : 'A semana é sua') : `${venci.map((x) => esc(x.nome)).join(' e ')} ${venci.length > 1 ? 'venceram' : 'venceu'} a semana`;
  return `<div class="podio"><h2>${titulo}</h2><ol>${ordem.map((x) => `<li class="p${x.pos}"><span class="avatar">${esc(x.avatar)}</span><b>${esc(curto(x.nome))}</b><div><strong>${x.pos}º</strong><small>${int(x.m)} m</small></div></li>`).join('')}</ol>
    ${p.lugares.slice(3).map((x) => `<p>${x.pos}º ${esc(x.nome)}, ${int(x.m)} m</p>`).join('')}
    <p>Todo mundo voltou para o pé da serra. A semana nova está valendo.</p><button class="btn largo" data-act="fechar-folha">Começar a subir</button></div>`;
}

/** Quem é esse na montanha? */
export function folhaFicha(j, eu) {
  const meu = j.id === eu.id, dif = j.semana - eu.semana;
  return `<div class="ficha"><span class="avatar">${esc(j.avatar)}</span><h2>${esc(j.nome)}</h2>
    <p>${meu ? `Você está em ${j.pos}º na semana.` : dif > 0 ? `Está ${int(dif)} m na sua frente nesta semana.` : dif < 0 ? `Está ${int(-dif)} m atrás de você nesta semana.` : 'Está empatado com você nesta semana.'}</p>
    <div class="kpis"><div><span>Hoje</span><b>${int(j.hoje)} m</b></div><div><span>Semana</span><b>${int(j.semana)} m</b></div><div><span>Dias seguidos</span><b>${j.sequencia}</b></div><div><span>Semanas vencidas</span><b>${j.trofeus}</b></div></div>
    <p>Altitude total: ${int(j.total)} m, ${esc(j.pico)}.</p>
    ${meu ? '<a class="btn largo" href="#/perfil" data-act="fechar-folha">Mudar nome ou avatar</a>' : `<button class="btn largo" data-act="cutucar" data-id="${esc(j.id)}" data-nome="${esc(j.nome)}">Chamar ${esc(j.nome)}</button>`}</div>`;
}

/* ---------- Baú, cutucão e convite ---------- */

export const folhaBau = () => `<div class="bau"><h2>As três missões estão feitas</h2><button class="caixa" data-act="bau-abrir" aria-label="Abrir o baú">🎁</button><p>Toque para abrir.</p></div>`;

export function folhaAchado(item, repetido) {
  return `<div class="bau aberto ${item.tipo.replace('á', 'a')}"><div class="achado">${item.icone}</div><h2>${esc(item.nome)}</h2><p>${{ comum: 'Achado comum', raro: 'Achado raro', lendário: 'Achado lendário' }[item.tipo]}${repetido ? ', mais um para a coleção' : ', novo na sua coleção'}. E mais 20 m de subida.</p>
    <a class="btn" href="#/jogo" data-act="fechar-folha">Ver a coleção</a></div>`;
}

export function folhaCutucar(id, nome) {
  return `<h2>Chamar ${esc(nome)}</h2><p class="muted">Chega como aviso no celular. Até 3 por dia.</p><div class="opcoes">${Object.entries(CUTUCOES).map(([k, [i, t]]) => `<button data-act="cutucar-ja" data-id="${esc(id)}" data-tipo="${k}"><b>${i} ${t}</b></button>`).join('')}</div>`;
}

export function folhaConvite(link, nome) {
  return `<h2>${nome ? `Nova senha para ${esc(nome)}` : 'Convite pronto'}</h2>
    <p>${nome ? 'Mande este link. Ao abrir, a pessoa escolhe outra senha.' : 'Mande este link para um amigo. Ao abrir, ele escolhe o nome, o usuário e a senha dele.'} Vale 7 dias e só funciona uma vez.</p>
    <input readonly value="${esc(link)}" aria-label="Link do convite" onfocus="this.select()">
    <button class="btn largo" data-act="mandar-convite" data-link="${esc(link)}">Mandar o link</button>`;
}

const avatares = (atual) => `<fieldset class="largo"><legend>Avatar</legend><div class="avatares">${AVATARES.map((a) => `<label><input type="radio" name="avatar" value="${a}" ${a === atual ? 'checked' : ''} aria-label="${a}"><span>${a}</span></label>`).join('')}</div></fieldset>`;

function formNome(eu, botao) {
  return `<form data-form="nome" class="grade"><label class="largo">Nome<input name="nome" maxlength="20" required value="${eu.novo ? '' : esc(eu.nome)}"></label>${avatares(eu.avatar)}<button class="btn largo">${botao}</button></form>`;
}

export function viewConvite(arg, logado) {
  const [codigo, senha] = arg.split('/');
  if (logado) return '<section class="card"><h2>Este aparelho já está em uma conta</h2><p>Abra o convite em outro aparelho, ou saia desta conta em Mais > Configurações.</p><a class="btn" href="#/hoje">Voltar</a></section>';
  const form = (campos, botao) => `<form data-form="convite" data-codigo="${esc(codigo)}" class="grade">${campos}
      <label class="largo">${senha ? 'Senha nova' : 'Crie uma senha'} (8 caracteres ou mais)<input type="password" name="senha" autocomplete="new-password" minlength="8" required></label><button class="btn largo">${botao}</button></form>`;
  if (senha) return `<section class="card entrar"><h2>Escolha outra senha</h2>${form('', 'Salvar e entrar')}</section>`;
  return `<section class="card"><h2>Você foi chamado para a subida</h2>
    <p>Cada hábito do dia vale metros: beber água, comer no horário, andar, dormir. Ganha a semana quem subir mais.</p>
    ${form(`<label class="largo">Seu nome no jogo<input name="nome" maxlength="20" autocomplete="nickname" required></label>${avatares(AVATARES[4])}
      <label class="largo">Usuário para entrar<input name="usuario" autocomplete="username" autocapitalize="none" pattern="[a-zA-Z][a-zA-Z0-9._]{2,19}" title="De 3 a 20 letras ou números, sem espaço, começando por letra" required></label>`, 'Entrar no jogo')}
    <p class="muted">Quem te convidou é dono da planilha onde os dados ficam e consegue ver o que você registrar, inclusive o peso. Os outros jogadores veem só seus metros. A senha fica protegida: ninguém consegue ler.</p></section>`;
}

const v = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));

export function viewPerfil(D) {
  const p = D.perfil || {};
  if (!D.amigo) return `<section class="card"><a href="#/jogo">← Jogo</a><h2>Meu perfil</h2>${formNome(D.eu, 'Salvar')}</section>`;
  return `<section class="card">${D.temPlano ? '<a href="#/jogo">← Jogo</a>' : ''}<h2>${D.temPlano ? 'Minhas metas' : `${esc(D.eu.nome)}, vamos calcular suas metas`}</h2>
    ${D.temPlano ? `<div class="kpis"><div><span>Calorias</span><b>${int(p.kcal)}</b></div><div><span>Proteína</span><b>${int(p.proteina)} g</b></div><div><span>Passos</span><b>${int(p.passos)}</b></div><div><span>Objetivo</span><b>${esc(OBJETIVOS[p.objetivo] || '')}</b></div></div>`
      : '<p>Cada pessoa joga contra as próprias metas. Por isso a disputa é justa mesmo entre corpos diferentes.</p>'}
    <form data-form="perfil" class="grade">
      <label>Altura (m)<input name="altura" inputmode="decimal" placeholder="1,70" value="${v(p.altura)}" required></label>
      <label>Peso (kg)<input name="peso" inputmode="decimal" placeholder="80" value="${v(p.peso)}" required></label>
      <label>Idade<input name="idade" inputmode="numeric" value="${v(p.idade)}" required></label>
      <label>Sexo, para a conta<select name="sexo">${[['', 'Prefiro não dizer'], ['f', 'Feminino'], ['m', 'Masculino']].map(([k, n]) => `<option value="${k}" ${p.sexo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Objetivo<select name="objetivo">${Object.entries(OBJETIVOS).map(([k, n]) => `<option value="${k}" ${p.objetivo === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>Peso que quer chegar (opcional)<input name="pesoMeta" inputmode="decimal" value="${p.objetivo === 'perder' ? v(p.pesoMeta) : ''}"></label>
      <button class="btn largo">${D.temPlano ? 'Calcular de novo' : 'Calcular e começar'}</button></form>
    <p class="muted">É uma estimativa para adultos saudáveis. Com gravidez, diabetes, transtorno alimentar ou remédio de uso contínuo, use as metas do seu médico ou nutricionista.</p></section>
  ${D.temPlano ? `<section class="card"><h3>Ajustar à mão</h3><form data-form="metas" class="grade">
      <label>Calorias por dia<input name="kcal" inputmode="numeric" value="${v(p.kcal)}" required></label><label>Proteína (g)<input name="proteina" inputmode="numeric" value="${v(p.proteina)}" required></label>
      <label class="largo">Passos por dia<input name="passos" inputmode="numeric" value="${v(p.passos)}" required></label><button class="btn largo">Salvar metas</button></form>
      <p class="muted">A meta de água fica em <a href="#/rotina">Meu dia e avisos</a>.</p></section>
    <section class="card"><h3>Nome e avatar</h3>${formNome(D.eu, 'Salvar')}</section>` : ''}`;
}

export function viewHistorico(l) {
  const hora = (q) => (q ? new Date(q).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
  return `<section class="card"><a href="#/mais">← Mais</a><h2>O que mudou</h2><p class="muted">Seus registros, as mudanças que você fez e os ajustes que o app fez sozinho.</p>
    ${l?.length ? `<ul class="previa">${l.map((x) => `<li><time>${hora(x.quando)}</time><div><b>${esc(x.oque)}</b><p class="muted">${esc(x.detalhe)}</p></div></li>`).join('')}</ul>` : '<p>Nada ainda. O primeiro registro aparece aqui.</p>'}</section>`;
}

