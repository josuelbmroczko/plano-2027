// O que faz o app se adaptar ao dia: horários, hábitos aprendidos, próxima ação e avisos.
// Usado no celular e no servidor (api/avisos.js). Não pode depender de tela nem de localStorage.
import { START, CARDAPIO } from './data.js';
import { addDays, diffDays, parse, daysInMonth } from './util.js';
import { FIM, dia, inicioDe, presente, planoDoMes, desafioDaSemana, fimDeSemana } from './rules.js';
import { avisoMissoes, diasDe, metasDe, resumo } from './jogo.js';

export const ROTINA_PADRAO = {
  acordar: '07:00', cafe: '07:30', almoco: '12:30', lanche: '16:00', treino: '18:30', jantar: '20:00', dormir: '23:00',
  diasTreino: [1, 3, 5], atrasoFds: 60, metaAgua: 2.5, intervaloAgua: 120, aprender: true,
  avisos: { peso: true, refeicoes: true, agua: true, treino: true, fechar: true, sono: true, fds: true, desafio: true, jogo: true },
  modo: { data: '', id: 'normal' },
};

export const MODOS = {
  normal: { nome: 'Normal', texto: 'Plano completo, com todos os avisos ligados.' },
  corrido: { nome: 'Corrido', texto: 'Só o essencial: refeições e fechar o dia. O treino vira 10 minutos de caminhada.' },
  cansado: { nome: 'Cansado', texto: 'Sem cobrança de treino pesado. Caminhada leve e dormir no horário.' },
  festa: { nome: 'Festa', texto: 'Proteína antes de sair, uma água por dose e o limite combinado.' },
};

export const REFEICOES = { cafe: 'Café da manhã', almoco: 'Almoço', lanche: 'Lanche', jantar: 'Jantar' };
const PESO_REFEICAO = { cafe: 0.21, almoco: 0.32, lanche: 0.14, jantar: 0.33 };
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

export function minutos(h) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(h || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
export function relogio(min) {
  const m = Math.max(0, Math.round(min)) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** Junta o que veio da planilha com os valores padrão. */
export function estadoDe(D) {
  const e = D?.estado || {};
  const r = e.rotina || {};
  return {
    rotina: { ...ROTINA_PADRAO, ...r, avisos: { ...ROTINA_PADRAO.avisos, ...r.avisos } },
    marcas: e.marcas || {}, usos: e.usos || {}, vistos: e.vistos || {},
  };
}

export function modoDoDia(E, data) {
  const m = E.rotina.modo;
  return m && m.data === data && MODOS[m.id] ? m.id : 'normal';
}

function ehFds(data) {
  return [0, 6].includes(parse(data).getDay());
}

/* ---------- Horários: o que você configurou, corrigido pelo que você costuma fazer ---------- */

function mediana(v) {
  const s = [...v].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Horário habitual de uma marca (peso, cafe…), ou null se ainda não há 4 registros parecidos. */
export function habito(E, id, data) {
  const v = Object.entries(E.marcas)
    .filter(([d, m]) => d < data && diffDays(data, d) <= 28 && ehFds(d) === ehFds(data) && Number.isFinite(m[id]))
    .map(([, m]) => m[id]);
  return v.length >= 4 ? mediana(v) : null;
}

export function horarios(E, data) {
  const r = E.rotina;
  const atraso = ehFds(data) ? Number(r.atrasoFds) || 0 : 0;
  const h = {};
  for (const id of ['acordar', 'cafe', 'almoco', 'lanche', 'treino', 'jantar', 'dormir']) {
    let m = minutos(r[id]) ?? minutos(ROTINA_PADRAO[id]);
    if (id === 'dormir' && m < 720) m = 1439; // dorme depois da meia-noite: o dia fecha antes de virar
    else if (['acordar', 'cafe', 'almoco'].includes(id)) m += atraso;
    if (r.aprender && REFEICOES[id]) {
      const real = habito(E, id, data);
      if (real !== null) m += Math.max(-90, Math.min(90, real - m));
    }
    h[id] = Math.min(1439, Math.round(m / 5) * 5);
  }
  h.peso = h.acordar + 10;
  if (r.aprender) {
    const real = habito(E, 'peso', data);
    if (real !== null) h.peso += Math.round(Math.max(-90, Math.min(90, real - h.peso)));
  }
  h.fechar = h.dormir - 60;
  return h;
}

/* ---------- Dia ---------- */

export function proximoTreino(D, E, data) {
  if (modoDoDia(E, data) !== 'normal' || !(planoDoMes(D, data).musculacao > 0)) return 'Caminhada';
  const ult = [...D.diario].reverse().find((d) => d.data < data && /^Treino/.test(d.treino));
  return ult?.treino === 'Treino A' ? 'Treino B' : 'Treino A';
}

export function eventos(D, E, data) {
  const h = horarios(E, data);
  const d = dia(D, data);
  const m = E.marcas[data] || {};
  const fechado = m.fechar !== undefined;
  const lista = [
    { id: 'peso', nome: 'Pesar', feito: !!d && d.peso !== null },
    ...Object.entries(REFEICOES).map(([id, nome]) => ({ id, nome, feito: m[id] !== undefined || fechado })),
    { id: 'fechar', nome: 'Fechar o dia', feito: fechado },
  ];
  if (E.rotina.diasTreino.includes(parse(data).getDay()) || d?.treino) {
    lista.push({ id: 'treino', nome: d?.treino || proximoTreino(D, E, data), feito: !!d?.treino });
  }
  return lista.map((x) => ({ ...x, hora: h[x.id] })).sort((a, b) => a.hora - b.hora);
}

export function aguaEsperada(E, data, min) {
  const h = horarios(E, data);
  const k = (min - h.acordar) / Math.max(60, h.dormir - 60 - h.acordar);
  return E.rotina.metaAgua * Math.max(0, Math.min(1, k));
}

/** Quanto beber agora (em litros) para seguir no ritmo até o próximo aviso. 0 = em dia. */
export function doseAgua(E, data, min, bebido) {
  const falta = aguaEsperada(E, data, min + E.rotina.intervaloAgua / 2) - bebido;
  return falta < 0.15 ? 0 : Math.max(0.25, Math.min(0.75, Math.round(falta * 4) / 4));
}

const ml = (l) => `${Math.round(l * 1000)} ml`;
const copos = (l) => (l === 0.25 ? '1 copo' : `${Math.round(l * 4)} copos`);

/** Horários de água: do começo ao fim do dia, sem cair junto de uma refeição. */
function horasAgua(E, h) {
  const passo = Math.max(60, Number(E.rotina.intervaloAgua) || 120);
  const l = [];
  for (let m = h.acordar + 60; m <= h.dormir - 90; m += passo) {
    const perto = Object.keys(REFEICOES).find((id) => Math.abs(h[id] - m) < 20);
    l.push(perto ? h[perto] + 30 : m);
  }
  return l.filter((m) => m <= h.dormir - 90);
}

/** Opções do cardápio em ordem do que melhor cabe no que resta do dia. */
export function sugerirRefeicoes(D, E, data, tipo) {
  const d = dia(D, data) || {};
  const p = planoDoMes(D, data);
  const ev = eventos(D, E, data);
  const i = ev.findIndex((x) => x.id === tipo);
  const pend = ev.filter((x, k) => PESO_REFEICAO[x.id] && (x.id === tipo || (k > i && !x.feito)));
  const parte = PESO_REFEICAO[tipo] / pend.reduce((s, x) => s + PESO_REFEICAO[x.id], 0);
  // Teto: refeição esquecida no registro não pode virar um jantar de 1.800 kcal
  const teto = (d.metaKcal || p.kcal) * PESO_REFEICAO[tipo] * 1.4;
  const alvo = Math.max(100, Math.min(teto, ((d.metaKcal || p.kcal) - (d.kcal || 0)) * parte));
  const alvoProt = Math.max(0, Math.min(p.proteina * PESO_REFEICAO[tipo] * 1.4, (p.proteina - (d.proteina || 0)) * parte));
  const grupos = { cafe: ['Café da manhã'], almoco: ['Almoço ou jantar'], jantar: ['Almoço ou jantar'], lanche: ['Lanche', 'Extra'] }[tipo];
  const cardapio = D.cardapio?.length ? D.cardapio : CARDAPIO;
  const opcoes = cardapio.filter((c) => grupos.includes(c.refeicao)).map((c) => {
    const passa = Math.max(0, c.kcal - alvo) / alvo;
    const sobra = Math.max(0, alvo - c.kcal) / alvo;
    const faltaProt = alvoProt ? Math.max(0, alvoProt - c.proteina) / alvoProt : 0;
    return { ...c, nota: passa * 1.5 + sobra * 0.4 + faltaProt - Math.min(5, E.usos[c.opcao] || 0) * 0.08 };
  }).sort((a, b) => a.nota - b.nota);
  return { alvo: Math.round(alvo / 10) * 10, alvoProt: Math.round(alvoProt), opcoes };
}

/** Dia da semana em que as calorias mais costumam passar da meta. */
export function diaDificil(D, hoje) {
  const c = Array.from({ length: 7 }, (_, w) => ({ w, total: 0, vezes: 0 }));
  for (let i = 1; i <= 56; i++) {
    const d = dia(D, addDays(hoje, -i));
    if (!d || d.kcal === null || !d.metaKcal) continue;
    const x = c[parse(d.data).getDay()];
    x.total++;
    if (d.kcal > d.metaKcal + 150) x.vezes++;
  }
  const pior = c.filter((x) => x.total >= 3 && x.vezes / x.total >= 0.6).sort((a, b) => b.vezes / b.total - a.vezes / a.total)[0];
  return pior ? { ...pior, nome: DIAS[pior.w] } : null;
}

export function diasSemRegistro(D, hoje) {
  const ult = [...D.diario].reverse().find((d) => d.data < hoje && presente(D, d));
  return ult ? diffDays(hoje, ult.data) - 1 : Math.max(0, diffDays(hoje, inicioDe(D)));
}

const litros2 = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
const litros = (n) => String(Math.round(n * 10) / 10).replace('.', ',');

/** A coisa mais útil a fazer neste momento. */
export function agora(D, E, data, min) {
  const d = dia(D, data);
  if (!d) return null;
  const ev = eventos(D, E, data);
  const h = horarios(E, data);
  const modo = modoDoDia(E, data);
  const pend = ev.filter((x) => !x.feito);
  if (E.marcas[data]?.fechar !== undefined) return { id: 'fim', titulo: 'Dia fechado', texto: 'Tudo registrado. Agora é descansar.', botao: null };
  const parado = diasSemRegistro(D, data);

  if (d.peso === null && min < h.almoco) {
    return { id: 'peso', titulo: parado >= 2 ? 'Bom te ver de volta' : 'Bom dia. Já se pesou?', botao: 'Registrar peso',
      texto: parado >= 2 ? 'Esqueça os dias em branco. Hoje, só o peso já conta.' : 'Depois do banheiro e antes do café, sempre do mesmo jeito.' };
  }
  const daVez = pend.filter((x) => x.id !== 'peso' && x.hora <= min + 30 && (x.id === 'fechar' || min - x.hora < 150)).pop();
  if (daVez) return textoEvento(D, E, data, daVez, modo);

  const falta = aguaEsperada(E, data, min) - (d.agua || 0);
  if (falta >= 0.5 && min < h.dormir - 60) {
    const dose = doseAgua(E, data, min, d.agua || 0);
    return { id: 'agua', titulo: `Beba ${ml(dose)} agora`, texto: `São ${copos(dose)}. Você está ${litros(falta)} L atrás do ritmo de hoje.`, botao: `Bebi ${ml(dose)}`, agua: dose };
  }
  const prox = pend.find((x) => x.hora > min);
  if (prox) return { id: prox.id, titulo: `${prox.nome} às ${relogio(prox.hora)}`, texto: 'Até lá, tudo em dia.', botao: null };
  return { id: 'fim', titulo: 'Dia fechado', texto: 'Tudo registrado. Agora é descansar.', botao: null };
}

function textoEvento(D, E, data, ev, modo) {
  if (REFEICOES[ev.id]) {
    const s = sugerirRefeicoes(D, E, data, ev.id);
    const festa = modo === 'festa' && ev.id === 'jantar';
    return { id: ev.id, titulo: ev.id === 'cafe' ? 'Hora do café da manhã' : `Hora do ${ev.nome.toLowerCase()}`, botao: 'Registrar refeição',
      texto: festa ? 'Coma proteína antes de sair. Beber de estômago vazio puxa a besteira.'
        : `Cabem umas ${s.alvo} kcal${s.opcoes[0] ? `. Boa opção: ${s.opcoes[0].opcao.toLowerCase()}` : ''}.` };
  }
  if (ev.id === 'treino') {
    return ev.nome === 'Caminhada'
      ? { id: 'treino', titulo: 'Hora de caminhar', texto: modo === 'normal' ? '20 minutos já contam.' : '10 minutos bastam em um dia assim.', botao: 'Registrar treino' }
      : { id: 'treino', titulo: `Hoje tem ${ev.nome.toLowerCase()}`, texto: 'Aqueça 5 minutos e siga a ficha da planilha.', botao: 'Registrar treino' };
  }
  return { id: 'fechar', titulo: 'Vamos fechar o dia', texto: 'Confira os passos e as calorias. Leva 20 segundos.', botao: 'Fechar o dia' };
}

/* ---------- Avisos no celular ---------- */
// Os textos aparecem na tela bloqueada: nada de peso ou medidas neles.

const JANELA = 75; // depois disso o aviso perdeu a hora e não é mais enviado

/** `previa`: mostra a lista supondo que cada água avisada foi bebida. */
export function avisosDoDia(D, E, data, previa = false) {
  const L = [];
  const lig = E.rotina.avisos;
  const add = (tipo, id, hora, titulo, corpo, extra = {}) => { if (lig[tipo]) L.push({ id, hora, titulo, corpo, url: '/#/hoje', ...extra }); };

  if (data < START) {
    const f = diffDays(START, data);
    if ([10, 7, 3, 1].includes(f)) add('desafio', 'inicio', 600, f === 1 ? 'Começa amanhã' : `Faltam ${f} dias para começar`, 'Confira a lista de preparação no app.');
    return L;
  }
  const d = dia(D, data);
  if (data > FIM || !d) return L;

  const h = horarios(E, data);
  const modo = modoDoDia(E, data);
  const ev = Object.fromEntries(eventos(D, E, data).map((x) => [x.id, x]));
  const w = parse(data).getDay();
  const n = parse(data).getDate();

  // Sumiu por 2 dias ou mais: um único aviso por dia, sem bronca.
  if (diasSemRegistro(D, data) >= 2 && !presente(D, d)) {
    add('peso', 'retorno', h.almoco + 45, 'Recomeçar é simples', 'Registre só uma coisa hoje. Os dias em branco não importam.');
    return L;
  }

  const completo = modo === 'normal' || modo === 'festa';
  if (!ev.peso.feito) add('peso', 'peso', h.peso, 'Bom dia. Hora da balança', 'Antes do café, do mesmo jeito de sempre.', { url: '/#/hoje/peso' });
  for (const id of Object.keys(REFEICOES)) {
    if (ev[id].feito || (id === 'lanche' && !completo)) continue;
    const t = textoEvento(D, E, data, ev[id], modo);
    add('refeicoes', id, ev[id].hora, t.titulo, t.texto, { url: `/#/hoje/${id}`, fixo: true });
  }
  if (modo !== 'corrido') {
    let bebido = d.agua || 0;
    horasAgua(E, h).forEach((hora, i) => {
      const dose = doseAgua(E, data, hora, bebido);
      if (!dose) return;
      add('agua', `agua${i + 1}`, hora, `Beba ${ml(dose)} de água`, `São ${copos(dose)}. Com isso você chega a ${litros2(bebido + dose)} L de ${litros2(E.rotina.metaAgua)} L hoje.`,
        { agua: dose, acoes: [{ action: 'agua', title: `Bebi ${ml(dose)}` }] });
      if (previa) bebido += dose;
    });
  }
  if (ev.treino && !ev.treino.feito) {
    const t = textoEvento(D, E, data, ev.treino, modo);
    add('treino', 'treino', h.treino - 15, t.titulo, t.texto, { url: '/#/hoje/treino' });
  }
  if (!ev.fechar.feito) add('fechar', 'fechar', h.fechar, 'Vamos fechar o dia', 'Passos, calorias e pronto. Leva 20 segundos.', { url: '/#/hoje/fechar' });
  add('sono', 'sono', h.dormir - 25, 'Hora de largar a tela', 'Dormir bem segura a fome de amanhã.');

  const f = fimDeSemana(D, data);
  if (D.eu && lig.jogo) {
    const a = avisoMissoes(resumo(diasDe(D, E.rotina), data, D.eu.id, metasDe(D, E.rotina, data)));
    if (a) add('jogo', 'missoes', h.fechar - 100, a.titulo, a.corpo, { url: '/#/jogo' });
  }
  if (D.amigo) return arrumar(L); // o resto é do plano do dono: bebida, marmita e desafios do mês
  if (w === 5 || (modo === 'festa' && f.ehFds)) add('fds', 'fds', 1020, 'Decida antes quanto vai beber', `Combinado: até ${f.limiteDia} doses por dia e ${f.limiteFds} no fim de semana.`);
  if (w === 0) add('fds', 'marmita', 1020, 'Prepare a semana', 'Deixar 3 almoços prontos hoje resolve metade da semana.');
  const dd = diaDificil(D, data);
  if (dd && dd.w === w) add('fds', 'dificil', h.lanche + 60, `${dd.nome[0].toUpperCase() + dd.nome.slice(1)} costuma ser difícil`, 'Decida o jantar agora, antes de a fome decidir por você.', { url: '/#/hoje/jantar' });

  if ([1, 8, 15, 22].includes(n)) add('desafio', 'desafio', h.cafe + 60, 'Desafio novo da semana', desafioDaSemana(D, data).texto);
  if (n === daysInMonth(data)) add('desafio', 'medidas', h.cafe + 60, 'Dia das medidas e da foto', 'Leva 5 minutos e mostra o que a balança não mostra.', { url: '/#/progresso' });
  return arrumar(L);
}

function arrumar(L) {
  return L.map((x) => ({ ...x, hora: Math.min(1430, x.hora) })).sort((a, b) => a.hora - b.hora);
}

/** Horários que o app mudou sozinho desde a última vez, para mostrar no histórico. */
export function ajustes(E, data) {
  const tipo = ehFds(data) ? 'fds' : 'util', h = horarios(E, data);
  const antes = E.vistos[tipo], agora = Object.fromEntries(['peso', ...Object.keys(REFEICOES)].map((id) => [id, h[id]]));
  const nome = (id) => REFEICOES[id] || 'Pesagem';
  const mudou = !antes || !E.rotina.aprender ? [] : Object.keys(agora).filter((id) => habito(E, id, data) !== null && Math.abs(agora[id] - antes[id]) >= 10);
  if (antes && !mudou.length) return null;
  return { vistos: { ...E.vistos, [tipo]: antes ? { ...antes, ...Object.fromEntries(mudou.map((id) => [id, agora[id]])) } : agora },
    texto: mudou.map((id) => `${nome(id)} de ${relogio(antes[id])} para ${relogio(agora[id])}`).join(', ') + (mudou.length ? ` ${tipo === 'fds' ? 'no fim de semana' : 'nos dias de semana'}, porque é quando você costuma fazer` : '') };
}

/** Avisos que já deram a hora, ainda estão na janela e não foram enviados hoje. */
export function avisosDevidos(D, E, data, min, enviados = []) {
  const l = avisosDoDia(D, E, data).filter((a) => a.hora <= min && min - a.hora <= JANELA);
  const agua = l.filter((a) => a.agua).pop(); // água atrasada não soma: vale só a mais recente
  return l.filter((a) => (!a.agua || a === agua) && !enviados.includes(a.id));
}
