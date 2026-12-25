import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, PLANO, START, FDS, DESAFIOS, CARDAPIO } from '../js/data.js';
import { addDays, parse } from '../js/util.js';
import { avisosDoDia, avisosDevidos, estadoDe, horarios, agora, sugerirRefeicoes, eventos, diaDificil } from '../js/rotina.js';
import { alertas } from '../js/rules.js';

function dados(ate = '2027-02-10') {
  const plano = PLANO.map((p, i) => ({ mes: i + 1, meta: p[1], kcal: p[2], proteina: p[3], passos: p[4], musculacao: p[5] }));
  const diario = Array.from({ length: 365 }, (_, i) => {
    const data = addDays(START, i), p = plano[parse(data).getMonth()];
    const d = { data, peso: null, media: null, metaPeso: 110, kcal: null, metaKcal: p.kcal, proteina: null, passos: null, metaPassos: p.passos, treino: '', agua: null, sono: null, plano: false, obs: '', doses: null };
    return data < ate ? { ...d, peso: 112, media: 112, kcal: 1900, proteina: 130 } : d;
  });
  return { config: CONFIG, plano, diario, fds: FDS, cardapio: CARDAPIO, medidas: [], itens: [], precos: [], orcamento: { mensal: 0 },
    desafios: DESAFIOS.map((texto, i) => ({ row: i + 2, texto, feito: false })), estado: { rotina: {}, marcas: {}, usos: {} } };
}
const ids = (l) => l.map((a) => a.id);
const D0 = '2027-02-10'; // quarta

test('dia normal tem pesagem, refeições, água, treino e fechamento', () => {
  const D = dados();
  const l = ids(avisosDoDia(D, estadoDe(D), D0));
  for (const id of ['peso', 'cafe', 'almoco', 'lanche', 'jantar', 'agua1', 'treino', 'fechar', 'sono']) assert.ok(l.includes(id), id);
});

test('o que já foi feito não vira aviso, e enviado não repete', () => {
  const D = dados();
  D.diario.find((d) => d.data === D0).peso = 111;
  D.estado.marcas[D0] = { almoco: 740 };
  const E = estadoDe(D);
  assert.ok(!ids(avisosDoDia(D, E, D0)).some((x) => ['peso', 'almoco'].includes(x)));
  assert.deepEqual(ids(avisosDevidos(D, E, D0, 455)), ['cafe']);
  assert.deepEqual(avisosDevidos(D, E, D0, 455, ['cafe']), []);
  assert.ok(!ids(avisosDevidos(D, E, D0, 450 + 76)).includes('cafe'), 'passou da janela');
});

test('dia corrido corta água e lanche; vale só no próprio dia', () => {
  const D = dados();
  D.estado.rotina = { modo: { data: D0, id: 'corrido' } };
  const E = estadoDe(D);
  const l = ids(avisosDoDia(D, E, D0));
  assert.ok(!l.includes('agua1') && !l.includes('lanche') && l.includes('almoco'));
  assert.equal(eventos(D, E, D0).find((x) => x.id === 'treino').nome, 'Caminhada');
});

test('água diz a quantidade e, seguindo os avisos, fecha a meta', () => {
  const D = dados();
  for (const intervaloAgua of [60, 90, 120, 180]) for (const metaAgua of [2, 2.5, 3.5]) {
    D.estado.rotina = { intervaloAgua, metaAgua };
    const E = estadoDe(D), l = avisosDoDia(D, E, D0, true).filter((a) => a.agua);
    const total = l.reduce((s, a) => s + a.agua, 0);
    assert.ok(Math.abs(total - metaAgua) <= 0.35, `${intervaloAgua}/${metaAgua}: ${total}`);
    l.forEach((a) => { assert.match(a.titulo, /^Beba (250|500|750) ml/); assert.equal(a.acoes[0].title, `Bebi ${a.agua * 1000} ml`); });
  }
});

test('água atrasada não acumula e quem já bebeu não é avisado', () => {
  const D = dados();
  D.estado.rotina = { intervaloAgua: 60 };
  const E = estadoDe(D);
  assert.equal(avisosDevidos(D, E, D0, 665).filter((a) => a.agua).length, 1);
  const ult = avisosDevidos(D, E, D0, 665).find((a) => a.agua).id;
  assert.equal(avisosDevidos(D, E, D0, 665, [ult]).filter((a) => a.agua).length, 0);
  D.diario.find((x) => x.data === D0).agua = 2.5;
  assert.ok(!avisosDoDia(D, E, D0).some((a) => a.agua));
});

test('quem sumiu recebe um aviso só', () => {
  const D = dados('2027-02-07');
  assert.deepEqual(ids(avisosDoDia(D, estadoDe(D), D0)), ['retorno']);
});

test('quem só anota água, treino ou horário não sumiu: avisos de comida e água continuam', () => {
  const casos = [(D) => { D.diario.find((d) => d.data === '2027-02-09').agua = 1; }, (D) => { D.diario.find((d) => d.data === '2027-02-09').treino = 'Caminhada'; }, (D) => { D.estado.marcas = { '2027-02-09': { almoco: 750 } }; }];
  casos.forEach((usar) => {
    const D = dados('2027-02-06');
    assert.deepEqual(ids(avisosDoDia(D, estadoDe(D), D0)), ['retorno']);
    usar(D);
    const l = ids(avisosDoDia(D, estadoDe(D), D0));
    assert.ok(l.includes('almoco') && l.some((x) => x.startsWith('agua')), l.join());
  });
});

test('aprende o horário real depois de 4 registros, com limite de 90 min', () => {
  const D = dados();
  const set = (n, m) => { D.estado.marcas = {}; ['2027-02-09', '2027-02-08', '2027-02-05', '2027-02-04'].slice(0, n).forEach((d) => { D.estado.marcas[d] = { almoco: m }; }); return horarios(estadoDe(D), D0).almoco; };
  assert.equal(set(3, 800), 750);
  assert.equal(set(4, 800), 800);
  assert.equal(set(4, 1000), 840);
  D.estado.rotina = { aprender: false };
  assert.equal(set(4, 800), 750);
});

test('sugestão cabe no que resta do dia', () => {
  const D = dados();
  const d = D.diario.find((x) => x.data === D0);
  const E = estadoDe(D);
  const folga = sugerirRefeicoes(D, E, D0, 'almoco');
  d.kcal = 1500;
  D.estado.marcas[D0] = { cafe: 450, almoco: 750, lanche: 960 };
  const aperto = sugerirRefeicoes(D, estadoDe(D), D0, 'jantar');
  assert.equal(aperto.alvo, 500);
  assert.ok(aperto.opcoes[0].kcal <= 500);
  assert.ok(folga.opcoes.length === 6);
});

test('próxima ação muda ao longo do dia', () => {
  const D = dados(), E = estadoDe(D);
  assert.equal(agora(D, E, D0, 430).id, 'peso');
  D.diario.find((x) => x.data === D0).peso = 111;
  assert.equal(agora(D, E, D0, 755).id, 'almoco');
  assert.equal(agora(D, E, D0, 1330).id, 'fechar');
});

test('percebe o dia da semana difícil', () => {
  const D = dados();
  D.diario.filter((d) => d.data < D0 && parse(d.data).getDay() === 3).forEach((d) => { d.kcal = 2900; });
  assert.equal(diaDificil(D, D0).nome, 'quarta');
  assert.ok(ids(avisosDoDia(D, estadoDe(D), D0)).includes('dificil'));
});

test('antes de janeiro só há contagem, depois de 2027 nada', () => {
  const D = dados(), E = estadoDe(D);
  assert.deepEqual(ids(avisosDoDia(D, E, '2026-12-25')), ['inicio']);
  assert.deepEqual(avisosDoDia(D, E, '2026-12-26'), []);
  assert.deepEqual(avisosDoDia(D, E, '2028-01-01'), []);
});

test('ano inteiro, em todos os modos, sem aviso quebrado nem dado sensível', () => {
  const D = dados('2028-01-01');
  for (const id of ['normal', 'corrido', 'cansado', 'festa']) for (let i = 0; i < 365; i++) {
    const data = addDays(START, i);
    D.estado.rotina = { dormir: i % 2 ? '00:30' : '23:00', modo: { data, id } };
    for (const a of avisosDoDia(D, estadoDe(D), data)) {
      assert.ok(a.titulo && a.corpo && a.hora >= 0 && a.hora < 1440, JSON.stringify(a));
      assert.doesNotMatch(a.titulo + a.corpo, /undefined|NaN|null|\bkg\b/);
    }
  }
});

test('alerta de bebida mostra os números', () => {
  const D = dados('2027-02-14');
  D.diario.find((d) => d.data === '2027-02-13').doses = 5;
  assert.match(alertas(D, '2027-02-13').find((a) => /limite de doses/.test(a.titulo)).texto, /^5 doses; o combinado é até 4/);
});
