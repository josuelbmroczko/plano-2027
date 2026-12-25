// Contas dos amigos: metas calculadas para cada um e montagem dos dados no mesmo formato da planilha principal.
import { START, FDS, CARDAPIO } from './data.js';
import { addDays, diffDays, ymd } from './util.js';
import { estadoDe } from './rotina.js';
import { diasDe, metasDe } from './jogo.js';

export const AVATARES = ['🦊', '🐯', '🐻', '🦁', '🐸', '🐙', '🦄', '🐢', '🦅', '🐺', '🐵', '🐼'];

export const OBJETIVOS = { perder: 'Perder peso', manter: 'Manter o peso', habitos: 'Só criar hábitos' };

const arred = (n, p) => Math.round(n / p) * p;

/** Metas de partida pela fórmula de Mifflin-St Jeor. Nunca abaixo do gasto em repouso. */
export function calcularMetas(p) {
  const { peso, altura, idade, sexo } = p;
  if (!(altura >= 1.2 && altura <= 2.3)) throw new Error('Confira a altura, em metros. Exemplo: 1,70.');
  if (!(peso >= 35 && peso <= 300)) throw new Error('Confira o peso, em quilos.');
  if (!(idade >= 12 && idade <= 100)) throw new Error('Confira a idade.');
  const imc = peso / altura ** 2;
  let objetivo = OBJETIVOS[p.objetivo] ? p.objetivo : 'habitos', aviso = '';
  if (objetivo === 'perder' && idade < 18) { objetivo = 'habitos'; aviso = 'Antes dos 18 anos, dieta para perder peso só com profissional de saúde. Seu jogo fica nos hábitos.'; }
  if (objetivo === 'perder' && imc < 22) { objetivo = 'habitos'; aviso = 'Seu peso já está na faixa saudável. Seu jogo fica nos hábitos.'; }
  const repouso = 10 * peso + 625 * altura - 5 * idade + ({ m: 5, f: -161 }[sexo] ?? -78);
  const gasto = repouso * 1.4;
  const piso = Math.max(repouso, { m: 1500, f: 1200 }[sexo] ?? 1350);
  let pesoMeta = peso;
  if (objetivo === 'perder') {
    const minimo = 20 * altura ** 2;
    pesoMeta = p.pesoMeta > 0 ? p.pesoMeta : peso * 0.93;
    if (pesoMeta >= peso) throw new Error('A meta precisa ser menor que o peso atual.');
    if (pesoMeta < minimo) throw new Error(`Essa meta é baixa demais para a sua altura. Use ${String(arred(minimo, 0.5)).replace('.', ',')} kg ou mais.`);
  }
  return {
    peso, altura, idade, sexo, objetivo, aviso, pesoMeta: Math.round(pesoMeta * 10) / 10,
    kcal: Math.ceil((objetivo === 'perder' ? Math.max(piso, gasto - Math.min(500, gasto * 0.2)) : gasto) / 50) * 50,
    proteina: arred(1.6 * Math.min(peso, 25 * altura ** 2), 5),
    passos: 6000,
    agua: Math.max(1.5, Math.min(3.5, arred(peso * 0.035, 0.25))),
  };
}

export function recalcMedias(diario) {
  diario.forEach((d, i) => {
    if (d.peso === null) { d.media = null; return; }
    const janela = diario.slice(Math.max(0, i - 6), i + 1).map((x) => x.peso).filter((x) => x !== null);
    d.media = Math.round((janela.reduce((a, b) => a + b, 0) / janela.length) * 10) / 10;
  });
}

/** Transforma o que a planilha guarda de um amigo nos mesmos dados que o app usa para o dono. */
export function montar(x) {
  const p = x.perfil || {};
  const temPlano = !!p.kcal;
  const peso0 = p.peso || 70, meta = p.pesoMeta || peso0;
  const desde = p.desde > START ? p.desde : START;
  // Ritmo de até 0,6% do peso por semana, sempre chegando na meta e parando nela
  const pesoDia = (data) => Math.max(meta, Math.round((peso0 - Math.max(0, diffDays(data, desde)) * ((peso0 * 0.006) / 7)) * 10) / 10);
  const reg = new Map((x.registros || []).map((r) => [r.data, r]));
  const diario = Array.from({ length: 365 }, (_, i) => {
    const data = addDays(START, i);
    return { peso: null, media: null, kcal: null, proteina: null, passos: null, treino: '', agua: null, sono: null, plano: false, obs: '', doses: null,
      ...reg.get(data), data, metaPeso: pesoDia(data), metaKcal: p.kcal || 2000, metaPassos: p.passos || 6000 };
  });
  recalcMedias(diario);
  const plano = Array.from({ length: 12 }, (_, i) => {
    const fim = ymd(new Date(2027, i + 1, 0));
    const v = diario.filter((d) => d.data > addDays(fim, -7) && d.data <= fim && d.peso !== null);
    return { mes: i + 1, fase: '', kcal: p.kcal || 2000, proteina: p.proteina || 100, passos: p.passos || 6000, musculacao: 0, foco: '', desafio: '', desafioFeito: false,
      pesoInicio: pesoDia(`${fim.slice(0, 8)}01`), meta: pesoDia(fim), pesoReal: v.length ? Math.round((v.reduce((s, d) => s + d.peso, 0) / v.length) * 10) / 10 : null };
  });
  const medidas = Array.from({ length: 13 }, (_, i) => {
    const data = i ? ymd(new Date(2027, i, 0)) : START;
    return { quadril: null, cintura: null, peito: null, braco: null, coxa: null, foto: false, obs: '', ...x.medidas?.[i], idx: i, data, peso: diario[diffDays(data, START)].media };
  });
  return {
    amigo: true, temPlano, perfil: p, eu: x.eu, sala: x.sala, placar: x.placar, historico: x.historico || [], diario, plano, medidas,
    config: { altura: p.altura || 1.7, pesoInicial: peso0, kcalPausa: p.kcal || 2000, metaAno: meta },
    alimentos: x.alimentos || [], pratos: x.pratos || [], cardapio: x.cardapio?.length ? x.cardapio : CARDAPIO,
    desafios: [], itens: [], precos: [], fotos: [], orcamento: { mensal: 0, tolerancia: 0.1 },
    fds: { ...FDS, guardar: 0, extra: 0 },
    estado: { ...x.estado, rotina: { ...(p.agua ? { metaAgua: p.agua } : {}), ...x.estado?.rotina } },
    lidoEm: x.lidoEm,
  };
}

/** Prepara os dados brutos de todos para o cálculo do placar. */
export function abrirSala(sala) {
  return sala.map((j) => {
    const D = j.amigo ? montar(j) : j, { rotina } = estadoDe(D);
    return { id: j.id, nome: j.nome, avatar: j.avatar, dias: diasDe(D, rotina), metas: metasDe(D, rotina) };
  });
}
