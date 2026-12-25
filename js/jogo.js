// Regras do jogo: cada hábito vale metros de subida. Usado no celular e no servidor (api/).
// Peso perdido nunca vale nada, e comer de menos também não: só hábito conta.
import { START } from './data.js';
import { addDays, diffDays, parse } from './util.js';

const REFEICOES = ['cafe', 'almoco', 'lanche', 'jantar'];
const COM_HORA = ['peso', ...REFEICOES, 'treino', 'fechar'];
export const TOLERANCIA = 45; // minutos de diferença que ainda contam como "no horário"
const MINIMO_DIA = 30; // metros para o dia contar na sequência
const BAU = 20;
const MISSAO = 10;

/** Sorteio que dá sempre o mesmo resultado para o mesmo texto, no celular e no servidor. */
export function sorte(txt) {
  let h = 2166136261;
  for (const c of txt) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

// O resumo percorre o ano inteiro a cada toque: contas de data ficam guardadas
const datas = new Map();
function somar(data, n) {
  const k = data + n;
  if (!datas.has(k)) datas.set(k, addDays(data, n));
  return datas.get(k);
}
const segundas = new Map();
export function segunda(data) {
  if (!segundas.has(data)) segundas.set(data, addDays(data, -((parse(data).getDay() + 6) % 7)));
  return segundas.get(data);
}

const parte = (v, meta) => (meta > 0 ? Math.max(0, Math.min(1, (v || 0) / meta)) : 0);
const comeu = (d, id) => d.marcas[id] !== undefined && !d.marcas[`pulou_${id}`];
const refeicoes = (d) => REFEICOES.filter((id) => comeu(d, id)).length;
const noHorario = (d) => COM_HORA.filter((id) => d.marcas[`ok_${id}`] && !d.marcas[`pulou_${id}`]);
const milhar = (n) => Math.round(n).toLocaleString('pt-BR');
const litros = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

/* ---------- Dia: o que cada pessoa fez, no formato que o jogo entende ---------- */

/** Converte os dados do app de uma pessoa na lista de dias do jogo. */
export function diasDe(D, rotina) {
  const marcas = D.estado?.marcas || {};
  return D.diario.map((d) => ({
    data: d.data, pesou: d.peso !== null, kcal: d.kcal, metaKcal: d.metaKcal, proteina: d.proteina,
    metaProt: D.plano[parse(d.data).getMonth()]?.proteina, passos: d.passos, metaPassos: d.metaPassos, treino: d.treino || '',
    agua: d.agua, sono: d.sono, marcas: marcas[d.data] || {}, metaAgua: marcas[d.data]?.metaAgua || rotina.metaAgua,
  })).filter((d) => d.pesou || d.treino || d.kcal !== null || d.proteina !== null || d.passos !== null || d.agua !== null || d.sono !== null || Object.keys(d.marcas).length);
}

/** Metas de um dia ainda sem registro. */
export function metasDe(D, rotina, data = START) {
  const d = D.diario.find((x) => x.data === data) || D.diario[0];
  return { metaKcal: d.metaKcal, metaPassos: d.metaPassos, metaProt: D.plano[parse(d.data).getMonth()].proteina, metaAgua: rotina.metaAgua };
}

const VAZIO = { pesou: false, kcal: null, proteina: null, passos: null, treino: '', agua: null, sono: null, marcas: {} };

/** De onde vieram os metros do dia. `fechado`: o dia acabou, então as calorias já podem ser julgadas. */
export function partes(d, fechado) {
  const r = d.kcal !== null && d.metaKcal ? d.kcal / d.metaKcal : null;
  const naFaixa = r !== null && r >= 0.8 && r <= 1.05;
  const fim = fechado || d.marcas.fechar !== undefined;
  return [
    { id: 'peso', nome: 'Subir na balança', m: d.pesou ? 10 : 0, max: 10 },
    { id: 'refeicoes', nome: 'Refeições registradas', m: refeicoes(d) * 6, max: 24 },
    { id: 'horario', nome: 'Fazer no horário', m: noHorario(d).length * 3, max: 21 },
    { id: 'agua', nome: 'Água', m: Math.floor(15 * parte(d.agua, d.metaAgua)), max: 15 },
    { id: 'proteina', nome: 'Proteína', m: Math.floor(10 * parte(d.proteina, d.metaProt)), max: 10 },
    { id: 'passos', nome: 'Passos', m: Math.floor(15 * parte(d.passos, d.metaPassos)), max: 15 },
    { id: 'treino', nome: 'Treino ou caminhada', m: !d.treino ? 0 : d.treino === 'Descanso' ? 5 : 15, max: 15 },
    { id: 'kcal', nome: 'Calorias na faixa', m: !fim || r === null || r < 0.8 ? 0 : naFaixa ? 15 : 5, max: 15 },
    { id: 'sono', nome: 'Dormir 7 horas', m: d.sono >= 7 ? 5 : 0, max: 5 },
    { id: 'fechar', nome: 'Fechar o dia', m: d.marcas.fechar !== undefined ? 10 : 0, max: 10 },
  ];
}

/* ---------- Missões: três por dia, escolhidas pelo que a pessoa anda fazendo ---------- */

const MISSOES = {
  agua: { feita: (d) => parte(d.agua, d.metaAgua) >= 1, cria: (d, _, leve) => { const n = Math.round((d.metaAgua || 2) * (leve ? 0.6 : 1) * 4) / 4; return { texto: `Beber ${litros(n)} L de água`, k: parte(d.agua, n), acao: 'agua' }; } },
  refeicoes: { feita: (d) => refeicoes(d) >= 3, cria: (d, _, leve) => { const n = leve ? 2 : 3; return { texto: `Registrar ${n} refeições`, k: parte(refeicoes(d), n), acao: 'refeicao' }; } },
  horario: { feita: (d) => noHorario(d).length >= 3, cria: (d) => ({ texto: 'Fazer 3 coisas no horário', k: parte(noHorario(d).length, 3), acao: '' }) },
  proteina: { feita: (d) => parte(d.proteina, d.metaProt) >= 0.9, cria: (d) => { const n = Math.round((d.metaProt * 0.9) / 5) * 5; return { texto: `Comer ${n} g de proteína`, k: parte(d.proteina, n), acao: 'refeicao' }; } },
  passos: { feita: (d) => parte(d.passos, d.metaPassos) >= 0.8, cria: (d, hist) => { const n = alvoPassos(d, hist); return { texto: `Dar ${milhar(n)} passos`, k: parte(d.passos, n), acao: 'passos' }; } },
  treino: { feita: (d) => !!d.treino && d.treino !== 'Descanso', cria: (d) => ({ texto: 'Treinar ou caminhar', k: d.treino && d.treino !== 'Descanso' ? 1 : 0, acao: 'treino' }) },
  peso: { feita: (d) => d.pesou, cria: (d) => ({ texto: 'Subir na balança', k: d.pesou ? 1 : 0, acao: 'peso' }) },
  fechar: { feita: (d) => d.marcas.fechar !== undefined, cria: (d) => ({ texto: 'Fechar o dia', k: d.marcas.fechar !== undefined ? 1 : 0, acao: 'fechar' }) },
};

/** Um pouco acima do que a pessoa já anda, sem passar da meta do plano. */
function alvoPassos(d, hist) {
  const v = hist.map((x) => x.passos).filter((x) => x > 0);
  const meta = d.metaPassos || 6000;
  const base = v.length ? (v.reduce((a, b) => a + b, 0) / v.length) * 1.1 : 4000;
  return Math.round(Math.min(meta, Math.max(2000, base)) / 500) * 500;
}

export function missoes(mapa, data, id, base) {
  const d = mapa.get(data) || base;
  const hist = [];
  // Ontem fica de fora: completar o registro de ontem não pode trocar as missões de hoje
  for (let i = 2; i <= 15; i++) { const x = mapa.get(somar(data, -i)); if (x) hist.push(x); }
  let ids;
  if (d.marcas.leve) ids = ['agua', 'refeicoes', 'fechar'];
  else if (hist.length < 3) ids = ['agua', 'refeicoes', ['passos', 'treino', 'fechar'][sorte(id + data) % 3]];
  else {
    const l = Object.keys(MISSOES).map((k) => ({ k, f: hist.filter(MISSOES[k].feita).length / hist.length, s: sorte(id + data + k) }))
      .sort((a, b) => a.f - b.f || a.s - b.s);
    const fraca = l[sorte(data + id) % 3]; // uma das três que mais faltam
    const resto = l.filter((x) => x !== fraca);
    const forte = resto.slice(-3)[sorte(id + data) % 3]; // uma que já costuma sair
    const livre = resto.filter((x) => x !== forte).sort((a, b) => a.s - b.s)[0];
    ids = [forte, livre, fraca].map((x) => x.k);
  }
  return ids.map((k) => { const x = MISSOES[k].cria(d, hist, !!d.marcas.leve); return { id: k, ...x, feita: x.k >= 1 }; });
}

/* ---------- Altitude, achados e medalhas ---------- */

export const PICOS = [
  ['Pão de Açúcar', 396], ['Corcovado', 710], ['Pedra da Gávea', 844], ['Pico do Jaraguá', 1135], ['Pedra do Baú', 1950],
  ['Agulhas Negras', 2791], ['Pico da Bandeira', 2891], ['Pico da Neblina', 2995], ['Monte Fuji', 3776], ['Mont Blanc', 4806],
  ['Kilimanjaro', 5895], ['Aconcágua', 6961], ['K2', 8611], ['Everest', 8849], ['Altura de um avião', 11000],
  ['Estratosfera', 15000], ['Monte Olimpo, em Marte', 21900], ['Balão no limite do céu', 30000], ['Topo da estratosfera', 50000],
];

export function altitude(total) {
  const i = PICOS.findIndex(([, m]) => m > total);
  const n = i < 0 ? PICOS.length : i;
  const de = n ? PICOS[n - 1][1] : 0, prox = PICOS[n] || null;
  return { nivel: n, nome: n ? PICOS[n - 1][0] : 'Pé da serra', proximo: prox && prox[0], falta: prox ? prox[1] - total : 0, k: prox ? (total - de) / (prox[1] - de) : 1 };
}

export const ACHADOS = [
  ...[['🥾', 'Bota de trilha'], ['🧭', 'Bússola'], ['🔦', 'Lanterna'], ['🎒', 'Mochila'], ['⛺', 'Barraca'], ['🥥', 'Coco gelado'], ['🍌', 'Banana do mato'], ['🌵', 'Mandacaru'],
    ['🍄', 'Cogumelo'], ['🐢', 'Jabuti'], ['🦎', 'Lagarto'], ['🐸', 'Perereca'], ['🐝', 'Abelha jataí'], ['🌻', 'Girassol']].map((x) => [...x, 'comum']),
  ...[['🦜', 'Arara'], ['🐒', 'Mico'], ['🦥', 'Preguiça'], ['🦋', 'Borboleta azul'], ['🦉', 'Coruja'], ['🌺', 'Bromélia'], ['🪁', 'Pipa perdida'], ['🌈', 'Arco-íris']].map((x) => [...x, 'raro']),
  ...[['🐆', 'Onça-pintada'], ['💎', 'Diamante'], ['☄️', 'Meteorito'], ['👑', 'Coroa do cume']].map((x) => [...x, 'lendário']),
].map(([icone, nome, tipo]) => ({ icone, nome, tipo }));

function achar(id, data, tem) {
  const n = sorte(`${data}bau${id}`) % 100;
  const tipo = n < 62 ? 'comum' : n < 92 ? 'raro' : 'lendário';
  const falta = (l) => l.filter((x) => !tem.includes(x));
  const novos = falta(ACHADOS.filter((x) => x.tipo === tipo));
  const l = novos.length ? novos : falta(ACHADOS).length ? falta(ACHADOS) : ACHADOS;
  return l[sorte(`${id}${data}`) % l.length];
}

const MEDALHAS = [
  ['fogo', '🔥', 'Dias seguidos', 'sequencia', [3, 7, 14, 30, 60, 100, 200]],
  ['bau', '🎁', 'Dias com as 3 missões', 'baus', [1, 7, 20, 50, 100]],
  ['agua', '💧', 'Dias com a água completa', 'agua', [3, 10, 30, 100]],
  ['treino', '💪', 'Treinos e caminhadas', 'treinos', [3, 12, 40, 100]],
  ['hora', '⏰', 'Coisas feitas no horário', 'pontual', [10, 50, 200, 600]],
  ['trofeu', '🏆', 'Semanas vencidas', 'trofeus', [1, 4, 10, 25]],
];

export function medalhas(r) {
  return MEDALHAS.map(([id, icone, nome, campo, degraus]) => {
    const v = r[campo] || 0, nivel = degraus.filter((x) => v >= x).length;
    return { id, icone, nome, v, nivel, prox: degraus[nivel] || null, k: degraus[nivel] ? v / degraus[nivel] : 1 };
  });
}

/* ---------- Resumo de uma pessoa ---------- */

/** `dias` vem de diasDe. `metas` são os valores de um dia ainda sem registro. */
export function resumo(dias, hoje, id, metas = {}) {
  const mapa = new Map(dias.filter((d) => d.data <= hoje).map((d) => [d.data, d]));
  const base = { ...VAZIO, ...metas };
  const r = { total: 0, hoje: 0, semanas: {}, sequencia: 0, atual: 0, cordas: 1, baus: 0, agua: 0, treinos: 0, pontual: 0, achados: [], feitos: [], partes: partes(base), missoes: [] };
  const inicio = [...mapa.keys()].sort()[0];
  if (hoje < START) return r;
  for (let data = inicio || hoje; data <= hoje; data = somar(data, 1)) {
    const d = mapa.get(data) || base, ehHoje = data === hoje;
    let m = 0;
    if (mapa.has(data) || ehHoje) {
      const p = partes(d, !ehHoje), ms = missoes(mapa, data, id, base);
      const feitas = ms.filter((x) => x.feita).length;
      m = p.reduce((s, x) => s + x.m, 0) + feitas * MISSAO + (feitas === 3 ? BAU : 0);
      if (ehHoje) Object.assign(r, { partes: p, missoes: ms, hoje: m });
      if (feitas === 3) {
        r.baus++;
        const a = achar(id, data, r.achados.map((x) => x.item));
        if (!ehHoje || d.marcas.bau !== undefined) r.achados.push({ data, item: a });
        r.feitos.push({ data, tipo: 'bau', texto: 'fechou as 3 missões do dia' });
      }
      if (parte(d.agua, d.metaAgua) >= 1) r.agua++;
      if (MISSOES.treino.feita(d)) r.treinos++;
      r.pontual += noHorario(d).length;
    }
    const antes = altitude(r.total);
    r.total += m;
    const depois = altitude(r.total);
    if (depois.nivel > antes.nivel) r.feitos.push({ data, tipo: 'pico', texto: `passou da altura de ${depois.nome}` });
    const s = segunda(data);
    r.semanas[s] = (r.semanas[s] || 0) + m;
    if (m >= MINIMO_DIA) {
      r.atual++;
      if (r.atual % 7 === 0) r.cordas = Math.min(2, r.cordas + 1);
      if ([7, 14, 30, 60, 100, 200, 300].includes(r.atual)) r.feitos.push({ data, tipo: 'fogo', texto: `chegou a ${r.atual} dias seguidos` });
    } else if (!ehHoje && r.atual) {
      // Um dia perdido gasta uma corda. Sem corda, a sequência recomeça.
      if (r.cordas) { r.cordas--; r.feitos.push({ data, tipo: 'corda', texto: 'usou uma corda e manteve a sequência' }); } else r.atual = 0;
    }
    r.sequencia = Math.max(r.sequencia, r.atual);
  }
  r.semana = r.semanas[segunda(hoje)] || 0;
  r.garantido = r.hoje >= MINIMO_DIA; // o dia de hoje já conta na sequência
  r.bauPronto = r.missoes.length === 3 && r.missoes.every((x) => x.feita) && mapa.get(hoje)?.marcas.bau === undefined;
  return r;
}

/* ---------- Disputa ---------- */

/** O que os outros podem ver: metros e conquistas. Peso, comida e medidas nunca entram aqui. */
function publico(j, r) {
  const a = altitude(r.total);
  return { id: j.id, nome: j.nome, avatar: j.avatar, total: r.total, semana: r.semana || 0, hoje: r.hoje, sequencia: r.atual, nivel: a.nivel, pico: a.nome,
    missoes: r.missoes.filter((x) => x.feita).length, achados: r.achados.length, semanas: r.semanas, feitos: r.feitos.slice(-6) };
}

/** Campeões das semanas que já acabaram. Só vale semana com duas pessoas ou mais na trilha. */
export function campeoes(jogadores, hoje) {
  const l = [];
  for (let s = segunda(START); s < segunda(hoje); s = addDays(s, 7)) {
    const v = jogadores.map((j) => ({ id: j.id, nome: j.nome, avatar: j.avatar, m: j.semanas[s] || 0 })).filter((x) => x.m > 0);
    if (v.length < 2) continue;
    const m = Math.max(...v.map((x) => x.m));
    l.push({ semana: s, m, quem: v.filter((x) => x.m === m) });
  }
  return l;
}

/** Placar a partir dos dias de cada um: sala = [{ id, nome, avatar, dias, metas }]. */
export function placar(sala, hoje) {
  return { hoje, jogadores: sala.map((j) => publico(j, resumo(j.dias, hoje, j.id, j.metas))) };
}

/** Junta o placar guardado com o que esta pessoa acabou de fazer neste aparelho. */
export function vivo(P, eu, r, hoje) {
  const outros = (P?.jogadores || []).filter((j) => j.id !== eu.id).map((j) => (P.hoje === hoje ? j
    : { ...j, hoje: 0, missoes: 0, semana: j.semanas[segunda(hoje)] || 0 })); // placar de outro dia: zera o que é "de hoje"
  const jogadores = [...outros, publico(eu, r)].sort((a, b) => b.semana - a.semana || b.total - a.total);
  jogadores.forEach((j) => { j.pos = 1 + jogadores.filter((x) => x.semana > j.semana).length; });
  const cs = campeoes(jogadores, hoje);
  jogadores.forEach((j) => { j.trofeus = cs.filter((c) => c.quem.some((x) => x.id === j.id)).length; });
  const mural = jogadores.flatMap((j) => j.feitos.map((f) => ({ ...f, id: j.id, nome: j.nome, avatar: j.avatar })))
    .concat(cs.map((c) => ({ data: addDays(c.semana, 6), tipo: 'trofeu', nome: c.quem.map((x) => x.nome).join(' e '), avatar: '🏆', texto: `${c.quem.length > 1 ? 'venceram' : 'venceu'} a semana com ${milhar(c.m)} m` })))
    .filter((f) => diffDays(hoje, f.data) <= 14).sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 12);
  return { hoje, jogadores, eu: jogadores.find((j) => j.id === eu.id), campeoes: cs.reverse(), mural };
}

/** Resultado da semana que acabou, do primeiro ao último. Só existe quando dois ou mais subiram. */
export function podio(jogadores, hoje) {
  const semana = addDays(segunda(hoje), -7);
  const l = jogadores.map((j) => ({ id: j.id, nome: j.nome, avatar: j.avatar, m: j.semanas[semana] || 0 })).filter((x) => x.m > 0).sort((a, b) => b.m - a.m);
  l.forEach((x) => { x.pos = 1 + l.filter((y) => y.m > x.m).length; });
  return l.length > 1 ? { semana, lugares: l } : null;
}

/**
 * Meta que a turma cumpre somando os metros de todos. Não vale pontos: acende a fogueira na montanha.
 * Conta quem subiu na semana passada: quem parou de jogar não pesa, e a meta não muda no meio da semana.
 */
export const METROS_FOGUEIRA = 600;
export function fogueira({ jogadores, hoje }) {
  const passada = addDays(segunda(hoje), -7), ativos = jogadores.filter((j) => j.semanas[passada] > 0).length;
  const meta = METROS_FOGUEIRA * Math.max(2, ativos || jogadores.length), m = jogadores.reduce((s, j) => s + j.semana, 0);
  return { m, meta, k: Math.min(1, m / meta), acesa: m >= meta };
}

/* ---------- Avisos do jogo ---------- */

export const CUTUCOES = {
  agua: ['💧', 'Bora beber água', 'Um copo agora já vale metros.'],
  treino: ['💪', 'Bora se mexer', 'Uma caminhada curta já conta.'],
  valeu: ['👏', 'Mandou bem', 'Alguém viu a sua subida e gostou.'],
  passei: ['🏁', 'Tô chegando', 'A diferença entre vocês está caindo.'],
};

/** Aviso do fim da tarde: o que falta para o baú ou para não perder a sequência. */
export function avisoMissoes(r) {
  const falta = r.missoes.filter((x) => !x.feita);
  if (r.atual >= 3 && !r.garantido) return { titulo: `${r.atual} dias seguidos: falta o de hoje`, corpo: `Faltam ${MINIMO_DIA - r.hoje} m. Registre uma refeição e um copo de água.` };
  if (falta.length && falta.length <= 2) return { titulo: falta.length === 1 ? 'Falta 1 missão para abrir o baú' : 'Faltam 2 missões para abrir o baú', corpo: `${falta.map((x) => x.texto).join(' e ')}.` };
  return null;
}

/** Quem passou quem desde a última conferência, e o resultado da semana na segunda-feira. */
export function avisosDaDisputa(antes, P, id, data, min) {
  const L = [], eu = P.jogadores.find((j) => j.id === id);
  if (!eu || P.jogadores.length < 2) return L;
  const url = '/#/jogo', s = segunda(data);
  if (data === s && min >= 540 && min <= 660) {
    const c = campeoes(P.jogadores, data).find((x) => x.semana === addDays(s, -7));
    if (c) {
      const venci = c.quem.some((x) => x.id === id);
      L.push({ id: 'semana', titulo: venci ? 'Você venceu a semana' : `${c.quem.map((x) => x.nome).join(' e ')}: vitória na semana`, corpo: venci ? `${milhar(c.m)} m de subida. Hoje todo mundo volta para o pé da serra.` : 'Hoje todo mundo volta para o pé da serra. É a sua chance.', url });
    }
  }
  if (antes?.semana === s) {
    const q = P.jogadores.filter((j) => j.id !== id && (antes.m[j.id] || 0) <= (antes.m[id] || 0) && j.semana > eu.semana).sort((a, b) => b.semana - a.semana)[0];
    if (q) L.push({ id: 'passou', titulo: `${q.nome} passou você`, corpo: `São ${milhar(q.semana - eu.semana)} m de diferença nesta semana. Ainda dá para buscar.`, url });
  }
  return L;
}
