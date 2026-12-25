// Regras do sistema: estatísticas, alertas automáticos e análise do mercado.
// Cada alerta aponta para um artigo da Ajuda (help.js) que diz o que fazer.
import { START, FDS } from './data.js';
import { addDays, diffDays, avg, parse, daysInMonth } from './util.js';

export const FIM = '2027-12-31';

/** Primeiro dia da pessoa no plano: 1º de janeiro, ou quando a conta do amigo foi criada. */
export function inicioDe(D) {
  return D.perfil?.desde > START ? D.perfil.desde : START;
}

export function dia(D, data) {
  const i = diffDays(data, START);
  return i >= 0 && i < D.diario.length ? D.diario[i] : null;
}

export function registrado(d) {
  return !!d && (d.peso !== null || d.kcal !== null || d.passos !== null || d.proteina !== null);
}

/** A pessoa usou o app neste dia? Vale qualquer registro, mesmo só água, treino, sono ou o horário de uma refeição. */
export function presente(D, d) {
  if (!d) return false;
  const marcas = D.estado?.marcas?.[d.data] || {};
  return registrado(d) || d.agua > 0 || d.sono > 0 || !!d.treino || Object.keys(marcas).some((k) => k !== 'metaAgua');
}

export function planoDoMes(D, data) {
  const m = data < START ? 0 : data > FIM ? 11 : parse(data).getMonth();
  return D.plano[m];
}

function ultimos(D, hoje, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = dia(D, addDays(hoje, -i));
    if (d) out.push(d);
  }
  return out;
}

/* ---------- Estatísticas ---------- */

export function stats(D, hoje) {
  const cfg = D.config;
  const comPeso = D.diario.filter((d) => d.peso !== null && d.data <= hoje);
  const ult = comPeso[comPeso.length - 1];
  const media = ult ? ult.media ?? ult.peso : cfg.pesoInicial;
  const perdido = cfg.pesoInicial - media;
  const total = cfg.pesoInicial - cfg.metaAno;

  let seq = 0;
  let cur = registrado(dia(D, hoje)) ? hoje : addDays(hoje, -1);
  while (registrado(dia(D, cur))) { seq++; cur = addDays(cur, -1); }

  const semana = ultimos(D, hoje, 7);
  return {
    pesoAtual: ult ? ult.peso : cfg.pesoInicial,
    dataPeso: ult ? ult.data : null,
    media,
    perdido,
    falta: media - cfg.metaAno,
    progresso: Math.max(0, Math.min(1, total ? perdido / total : 0)),
    imc: media / (cfg.altura * cfg.altura),
    sequencia: seq,
    diasRegistrados: D.diario.filter((d) => d.data <= hoje && registrado(d)).length,
    diasNoPlano: D.diario.filter((d) => d.data <= hoje && d.plano).length,
    treinosMusc: D.diario.filter((d) => d.data <= hoje && /^Treino/.test(d.treino)).length,
    semana: {
      kcal: avg(semana.map((d) => d.kcal)),
      proteina: avg(semana.map((d) => d.proteina)),
      passos: avg(semana.map((d) => d.passos)),
      sono: avg(semana.map((d) => d.sono)),
      agua: avg(semana.map((d) => d.agua)),
      treinos: semana.filter((d) => /^Treino/.test(d.treino)).length,
    },
  };
}

export function classeImc(imc) {
  if (imc < 18.5) return 'Abaixo do peso';
  if (imc < 25) return 'Peso normal';
  if (imc < 30) return 'Sobrepeso';
  if (imc < 35) return 'Obesidade grau I';
  if (imc < 40) return 'Obesidade grau II';
  return 'Obesidade grau III';
}

export function desafioDaSemana(D, hoje) {
  if (hoje < START || hoje > FIM) return D.desafios[0];
  const m = parse(hoje).getMonth();
  const d = parse(hoje).getDate();
  const semana = d <= 7 ? 0 : d <= 14 ? 1 : d <= 21 ? 2 : 3;
  return D.desafios[m * 4 + semana];
}

/* ---------- Alertas ---------- */
// nivel: perigo | atencao | info | bom

export function alertas(D, hoje) {
  const A = [];
  const add = (nivel, titulo, texto, help) => A.push({ nivel, titulo, texto, help });
  const p = planoDoMes(D, hoje);

  if (hoje >= START && hoje <= FIM) {
    const ontem = addDays(hoje, -1);
    const ultimoReg = [...D.diario].reverse().find((d) => d.data <= hoje && presente(D, d));
    const semRegistro = ultimoReg ? diffDays(hoje, ultimoReg.data) : diffDays(hoje, inicioDe(D)) + 1;
    if (semRegistro >= 3) add('perigo', `${semRegistro} dias sem registrar`, 'Não precisa preencher os dias que passaram. Comece pelo de hoje.', 'sumi');
    else if (semRegistro === 2) add('atencao', 'Ontem ficou sem registro', 'Regra: nunca falhar dois dias seguidos. Registre hoje, nem que seja só o peso.', 'sumi');

    // Dois dias seguidos acima das calorias
    const h = dia(D, hoje), o = dia(D, ontem), a = dia(D, addDays(hoje, -2));
    const acima = (d) => d && d.kcal !== null && d.metaKcal && d.kcal > d.metaKcal + 200;
    if ((acima(h) && acima(o)) || (acima(o) && acima(a))) add('atencao', 'Dois dias seguidos acima das calorias', 'Não compense passando fome. Volte para as refeições padrão na próxima refeição.', 'chutei');

    // Tendência de peso
    const mHoje = mediaAte(D, hoje);
    const m7 = mediaAte(D, addDays(hoje, -7));
    const m21 = mediaAte(D, addDays(hoje, -21));
    const diasDesdeInicio = diffDays(hoje, inicioDe(D));
    if (mHoje && m7 && mHoje.media - m7.media >= 0.5) add('atencao', 'A média de peso subiu esta semana', `Subiu ${(mHoje.media - m7.media).toFixed(1).replace('.', ',')} kg em 7 dias. Pode ser água ou sal; confira o que mudou.`, 'subiu');
    if (diasDesdeInicio >= 35 && mHoje && m7 && m7.media - mHoje.media > 1.5) add('perigo', 'Perdendo peso rápido demais', 'Mais de 1,5 kg em uma semana depois do primeiro mês. Coma até a meta de calorias e procure a UBS se continuar.', 'rapido');
    if (diasDesdeInicio >= 28 && mHoje && m21 && m21.media - mHoje.media < 0.3) {
      const pesagens = ultimos(D, hoje, 21).filter((d) => d.peso !== null).length;
      if (pesagens >= 12) add('atencao', 'Peso parado há 3 semanas', 'Hora do ajuste: tire 150 kcal por dia ou some 2.000 passos.', 'travou');
    }
    const meta = dia(D, hoje);
    if (mHoje && meta && mHoje.media > meta.metaPeso + 1.5) add('atencao', 'Atrás da meta do dia', `Média ${fmt(mHoje.media)} kg, meta de hoje ${fmt(meta.metaPeso)} kg. Não corte mais calorias: revise as porções.`, 'atrasado');
    if (mHoje && meta && mHoje.media <= meta.metaPeso) add('bom', 'Dentro da meta', `Média ${fmt(mHoje.media)} kg, abaixo da meta de hoje (${fmt(meta.metaPeso)} kg).`, null);

    // Fim de semana: bebida e besteira
    const f = D.amigo ? { dosesFds: 0 } : fimDeSemana(D, hoje);
    if (f.ehFds && f.dosesHoje > f.limiteDia) add('perigo', 'Passou do limite de doses hoje', `${fmtN(f.dosesHoje)} doses; o combinado é até ${f.limiteDia} por dia. Daqui pra frente, só água ou cerveja zero.`, 'bebida');
    else if (f.ehFds && f.dosesFds > f.limiteFds) add('atencao', 'Fim de semana acima do limite de doses', `${fmtN(f.dosesFds)} doses desde sexta; o limite é ${f.limiteFds}.`, 'bebida');
    const w = parse(hoje).getDay();
    if ((w === 1 || w === 2) && f.dosesFds > f.limiteFds) add('atencao', 'O fim de semana passou do combinado', `${fmtN(f.dosesFds)} doses (limite ${f.limiteFds}). Hoje é dia normal: sem compensar com fome.`, 'fds');
    if (w === 1) {
      const seg = dia(D, hoje), sex = dia(D, addDays(hoje, -3));
      if (seg?.peso && sex?.peso && seg.peso - sex.peso >= 0.8) add('info', 'Peso de segunda subiu', `+${fmt(seg.peso - sex.peso)} kg desde sexta. É quase tudo água e sal do fim de semana; some em 2 a 3 dias.`, 'fds');
    }

    // Hábitos da última semana
    const sem = ultimos(D, hoje, 7).filter(registrado);
    if (sem.length >= 4) {
      const prot = avg(sem.map((d) => d.proteina));
      if (prot !== null && prot < p.proteina * 0.8) add('atencao', 'Proteína abaixo da meta', `Média de ${Math.round(prot)} g; a meta do mês é ${p.proteina} g.`, 'proteina');
      const passos = avg(sem.map((d) => d.passos));
      if (passos !== null && passos < p.passos * 0.7) add('info', 'Passos abaixo da meta', `Média de ${Math.round(passos).toLocaleString('pt-BR')} passos; a meta é ${p.passos.toLocaleString('pt-BR')}.`, 'passos');
      const sono = avg(sem.map((d) => d.sono));
      if (sono !== null && sono < 6.5) add('info', 'Pouco sono esta semana', `Média de ${sono.toFixed(1).replace('.', ',')} h. Sono curto aumenta a fome.`, 'sono');
    }
    if (p.musculacao > 0 && diasDesdeInicio >= 7) {
      const treinos = ultimos(D, hoje, 7).filter((d) => /^Treino/.test(d.treino)).length;
      if (treinos < p.musculacao) add('info', 'Faltam treinos esta semana', `${treinos} de ${p.musculacao} treinos de musculação nos últimos 7 dias.`, 'treino');
    }

    // Desafio da semana perto do fim
    const des = desafioDaSemana(D, hoje);
    const d = parse(hoje).getDate();
    const fimSemana = [7, 14, 21, daysInMonth(hoje)].includes(d) || [6, 13, 20].includes(d);
    if (des && !des.feito && fimSemana) add('info', 'Desafio da semana acabando', des.texto, 'desafio');

    // Medidas no fim do mês
    if (d >= daysInMonth(hoje) - 1) {
      const med = D.medidas.find((x) => x.data === `${hoje.slice(0, 8)}${String(daysInMonth(hoje)).padStart(2, '0')}`);
      if (med && med.cintura === null) add('info', 'Dia de tirar as medidas', 'Cintura, quadril e a foto do mês. Leva 5 minutos.', 'medidas');
    }

    // Reforço positivo
    const st = stats(D, hoje);
    if (st.sequencia >= 7 && st.sequencia % 7 === 0) add('bom', `${st.sequencia} dias seguidos registrando`, 'Essa constância é o que faz o resultado aparecer.', null);
  } else if (hoje < START) {
    add('info', `Faltam ${diffDays(START, hoje)} dias para começar`, 'Use esse tempo para preparar: UBS, compras e a foto do "antes".', 'comecar');
  }

  // Orçamento
  const o = orcamentoMes(D, hoje);
  if (o.mensal > 0) {
    if (o.gasto > o.mensal) add('perigo', 'Orçamento do mês estourou', `Gasto de ${brl(o.gasto)} para um orçamento de ${brl(o.mensal)}.`, 'orcamento');
    else if (o.gasto > o.esperado * (1 + o.tolerancia) && o.gasto > 0) add('atencao', 'Gastando rápido demais', `Gasto de ${brl(o.gasto)}; o esperado até hoje era ${brl(o.esperado)}. No ritmo atual o mês fecha em ${brl(o.projecao)}.`, 'orcamento');
  }

  // Item que subiu de preço na última compra
  precoStats(D).forEach((s) => {
    if (s.compras >= 2 && s.ultimo.precoUnid > s.menor.precoUnid * 1.15 && diffDays(hoje, s.ultimo.data) <= 7) {
      add('info', `${s.item} mais caro`, `Você pagou ${brl(s.ultimo.precoUnid)}/${s.unidade}; o menor foi ${brl(s.menor.precoUnid)} em ${s.menor.mercado || 'outro lugar'}.${s.troca ? ' Troca sugerida: ' + s.troca + '.' : ''}`, 'caro');
    }
  });

  const ordem = { perigo: 0, atencao: 1, info: 2, bom: 3 };
  return A.sort((x, y) => ordem[x.nivel] - ordem[y.nivel]);
}

/** Fim de semana (sex a dom) do dia informado, ou o último que passou. */
export function fimDeSemana(D, data) {
  const cfg = D.fds || FDS;
  const w = parse(data).getDay();
  const ehFds = w === 5 || w === 6 || w === 0;
  const sexta = addDays(data, -((w + 2) % 7)); // sexta da semana (ou a última sexta)
  const dias = [sexta, addDays(sexta, 1), addDays(sexta, 2)].filter((x) => x <= data);
  const doses = (x) => Number(dia(D, x)?.doses) || 0;
  const ajuste = w >= 1 && w <= 4 ? -cfg.guardar : (w === 0 || w === 6) ? cfg.extra : 0;
  return {
    ehFds, ajuste, dias, cfg,
    dosesHoje: doses(data),
    dosesFds: dias.reduce((s, x) => s + doses(x), 0),
    limiteDia: cfg.limiteDia, limiteFds: cfg.limiteFds,
  };
}

function fmtN(n) {
  return String(Math.round(n * 10) / 10).replace('.', ',');
}

function mediaAte(D, data) {
  for (let i = 0; i < 4; i++) {
    const d = dia(D, addDays(data, -i));
    if (d && d.media !== null) return d;
  }
  return null;
}

function fmt(n) {
  return Number(n).toFixed(1).replace('.', ',');
}
function brl(v) {
  return Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/* ---------- Mercado ---------- */

export function itemInfo(D, nome) {
  return D.itens.find((i) => i.item.toLowerCase() === String(nome || '').toLowerCase().trim()) || null;
}

export function precoStats(D) {
  const porItem = {};
  D.precos.forEach((c) => {
    if (!c.qtd) return;
    const pu = c.precoUnid ?? c.preco / c.qtd;
    (porItem[c.item] ||= []).push({ ...c, precoUnid: pu });
  });
  return Object.entries(porItem).map(([item, compras]) => {
    compras.sort((a, b) => (a.data < b.data ? -1 : 1));
    const info = itemInfo(D, item) || {};
    const menor = compras.reduce((m, c) => (c.precoUnid < m.precoUnid ? c : m), compras[0]);
    const ultimo = compras[compras.length - 1];
    const prot = info.proteina > 0 ? (ultimo.precoUnid / info.proteina) * 100 : null;
    const mercados = {};
    compras.forEach((c) => { if (c.mercado) (mercados[c.mercado] ||= []).push(c.precoUnid); });
    return {
      item, unidade: info.unidade || ultimo.unidade || 'un', categoria: info.categoria || 'Outros',
      troca: info.troca || '', porque: info.porque || '', compras: compras.length,
      ultimo, menor, media: avg(compras.map((c) => c.precoUnid)), custoProt: prot,
      gastoTotal: compras.reduce((s, c) => s + c.preco, 0),
      mercados: Object.entries(mercados).map(([m, v]) => ({ mercado: m, media: avg(v), menor: Math.min(...v) })).sort((a, b) => a.media - b.media),
    };
  }).sort((a, b) => a.item.localeCompare(b.item));
}

export function analisarCompra(D, { item, qtd, preco }) {
  const info = itemInfo(D, item);
  const out = { msgs: [], info };
  if (!(qtd > 0) || !(preco >= 0)) return out;
  out.precoUnid = preco / qtd;
  out.unidade = info?.unidade || 'unidade';
  if (info?.proteina > 0) out.custoProt = (out.precoUnid / info.proteina) * 100;

  const st = precoStats(D).find((s) => s.item.toLowerCase() === String(item).toLowerCase());
  if (st) {
    if (out.precoUnid > st.menor.precoUnid * 1.15) out.msgs.push({ nivel: 'atencao', texto: `Mais caro que o menor preço que você já pagou: ${brl(st.menor.precoUnid)}/${st.unidade} em ${st.menor.mercado || '?'} (${st.menor.data.split('-').reverse().join('/')}).` });
    else if (out.precoUnid < st.menor.precoUnid) out.msgs.push({ nivel: 'bom', texto: 'Menor preço que você já registrou para este item.' });
    else out.msgs.push({ nivel: 'info', texto: `Dentro do normal. Média que você paga: ${brl(st.media)}/${st.unidade}.` });
  }
  if (info?.troca) {
    const t = precoStats(D).find((s) => s.item.toLowerCase() === info.troca.toLowerCase());
    const tInfo = itemInfo(D, info.troca);
    let txt = `Troca mais barata: ${info.troca}.`;
    if (t && out.custoProt && t.custoProt) {
      const eco = 1 - t.custoProt / out.custoProt;
      if (eco > 0.05) txt += ` A proteína dela sai ${Math.round(eco * 100)}% mais barata pelos seus registros.`;
    }
    if (info.porque) txt += ' ' + info.porque;
    else if (tInfo?.porque) txt += ' ' + tInfo.porque;
    out.msgs.push({ nivel: 'info', texto: txt });
  }
  return out;
}

export function rankingProteina(D) {
  return precoStats(D).filter((s) => s.custoProt && s.categoria === 'Proteínas').sort((a, b) => a.custoProt - b.custoProt);
}

export function orcamentoMes(D, hoje) {
  const mes = hoje.slice(0, 7);
  const doMes = D.precos.filter((c) => c.data && c.data.slice(0, 7) === mes);
  const gasto = doMes.reduce((s, c) => s + (c.preco || 0), 0);
  const mensal = D.orcamento.mensal || 0;
  const diaN = parse(hoje).getDate();
  const total = daysInMonth(hoje);
  const porCategoria = {};
  doMes.forEach((c) => {
    const cat = itemInfo(D, c.item)?.categoria || 'Outros';
    porCategoria[cat] = (porCategoria[cat] || 0) + c.preco;
  });
  return {
    mes, gasto, mensal, tolerancia: D.orcamento.tolerancia ?? 0.1,
    esperado: (mensal * diaN) / total,
    saldo: mensal - gasto,
    projecao: diaN ? (gasto / diaN) * total : gasto,
    porCategoria,
    compras: doMes,
  };
}

// Onde economizar: itens com mais gasto no mês que têm troca mais barata
export function sugestoesEconomia(D, hoje) {
  const o = orcamentoMes(D, hoje);
  const porItem = {};
  o.compras.forEach((c) => { porItem[c.item] = (porItem[c.item] || 0) + c.preco; });
  const stats = precoStats(D);
  return Object.entries(porItem)
    .map(([item, gasto]) => {
      const info = itemInfo(D, item);
      if (!info?.troca) return null;
      const a = stats.find((s) => s.item === item);
      const b = stats.find((s) => s.item.toLowerCase() === info.troca.toLowerCase());
      let economia = null;
      if (a?.custoProt && b?.custoProt && b.custoProt < a.custoProt) economia = gasto * (1 - b.custoProt / a.custoProt);
      return { item, gasto, troca: info.troca, porque: info.porque, economia };
    })
    .filter(Boolean)
    .sort((x, y) => (y.economia ?? y.gasto * 0.2) - (x.economia ?? x.gasto * 0.2));
}
