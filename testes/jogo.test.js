import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, parse } from '../js/util.js';
import { START } from '../js/data.js';
import { estadoDe, ajustes, avisosDoDia } from '../js/rotina.js';
import { alertas } from '../js/rules.js';
import * as J from '../js/jogo.js';
import { calcularMetas, montar, abrirSala } from '../js/amigo.js';

const metas = { metaKcal: 2000, metaProt: 120, metaPassos: 6000, metaAgua: 2 };
const cheio = (data, x = {}) => ({ data, ...metas, pesou: true, kcal: 1900, proteina: 120, passos: 6000, treino: 'Caminhada', agua: 2, sono: 8,
  marcas: { peso: 420, cafe: 450, almoco: 750, lanche: 960, jantar: 1200, treino: 1100, fechar: 1320, ok_peso: 1, ok_cafe: 1, ok_almoco: 1, ok_lanche: 1, ok_jantar: 1, ok_treino: 1, ok_fechar: 1 }, ...x });
const dias = (n, f = cheio) => Array.from({ length: n }, (_, i) => f(addDays(START, i), i)).filter(Boolean);
const soma = (d, fim = true) => J.partes(d, fim).reduce((s, x) => s + x.m, 0);

test('nenhuma parte passa do máximo, nem com exagero', () => {
  J.partes(cheio(START, { agua: 9, passos: 60000, proteina: 500 }), true).forEach((x) => assert.ok(x.m <= x.max, x.id));
  assert.equal(soma(cheio(START, { agua: 9, passos: 60000 })), soma(cheio(START)));
});

test('comer de menos nunca rende mais que comer na faixa, e peso não entra na conta', () => {
  const m = (kcal) => J.partes(cheio(START, { kcal }), true).find((x) => x.id === 'kcal').m;
  assert.deepEqual([600, 1500, 1700, 2000, 2600].map(m), [0, 0, 15, 15, 5]);
  assert.equal(J.partes(cheio(START, { kcal: 1900, marcas: {} }), false).find((x) => x.id === 'kcal').m, 0, 'só vale com o dia fechado');
});

test('refeição pulada não vale metros nem horário', () => {
  const d = cheio(START);
  const p = { ...d, marcas: { ...d.marcas, pulou_almoco: 1 } };
  assert.equal(soma(d) - soma(p), 9);
});

test('missões: três diferentes, iguais em todo aparelho e que não mudam ao completar ontem', () => {
  const l = dias(60), hoje = addDays(START, 59);
  const mapa = (x) => new Map(x.map((d) => [d.data, d]));
  const a = J.missoes(mapa(l), hoje, 'dono', metas).map((x) => x.id);
  assert.equal(new Set(a).size, 3);
  const semOntem = l.filter((d) => d.data !== addDays(hoje, -1));
  assert.deepEqual(J.missoes(mapa(semOntem), hoje, 'dono', metas).map((x) => x.id), a);
});

test('missões seguem o que falta: quem nunca anda acaba recebendo passos', () => {
  const l = dias(60, (d) => cheio(d, { passos: 1500 }));
  const vezes = l.slice(20).filter((d) => J.missoes(new Map(l.map((x) => [x.data, x])), d.data, 'dono', metas).some((m) => m.id === 'passos')).length;
  assert.ok(vezes >= 12, `${vezes} de 40`);
});

test('dia leve tem missões leves', () => {
  const d = cheio(START, { agua: 1.25, marcas: { leve: 1, cafe: 1, almoco: 1, fechar: 1 } });
  assert.ok(J.missoes(new Map([[START, d]]), START, 'x', metas).every((x) => x.feita));
});

test('sequência: corda segura um dia, sem corda recomeça', () => {
  const com = (falhas) => J.resumo(dias(12, (d, i) => (falhas.includes(i) ? null : cheio(d))), addDays(START, 11), 'x', metas);
  assert.equal(com([]).atual, 12);
  assert.equal(com([3]).atual, 11);
  assert.equal(com([3, 4]).atual, 7);
  const r = J.resumo(dias(11), addDays(START, 11), 'x', metas); // hoje ainda sem registro
  assert.equal(r.atual, 11);
  assert.equal(r.garantido, false);
  assert.equal(r.cordas, 2);
});

test('baú: só com as três missões; achados não repetem antes de completar a coleção', () => {
  const r = J.resumo(dias(26), addDays(START, 25), 'x', metas);
  assert.equal(r.baus, 26);
  assert.ok(r.bauPronto);
  assert.equal(r.achados.length, 25, 'o de hoje espera ser aberto');
  assert.equal(new Set(r.achados.map((x) => x.item)).size, 25);
  assert.ok(J.resumo(dias(365), '2027-12-31', 'x', metas).achados.length >= 364);
});

test('disputa: semana vencida, empate, quem passou quem', () => {
  const hoje = '2027-01-13', fraco = (d) => cheio(d, { treino: '', passos: 0, sono: 5 });
  const P = J.placar([{ id: 'a', nome: 'Ana', avatar: 'A', dias: dias(13), metas }, { id: 'b', nome: 'Beto', avatar: 'B', dias: dias(13, fraco), metas }], hoje);
  const v = J.vivo(P, { id: 'b', nome: 'Beto', avatar: 'B' }, J.resumo(dias(13, fraco), hoje, 'b', metas), hoje);
  assert.deepEqual(v.jogadores.map((j) => [j.id, j.pos, j.trofeus]), [['a', 1, 2], ['b', 2, 0]]);
  const ant = { semana: '2027-01-11', m: { a: 10, b: 20 } };
  assert.deepEqual(J.avisosDaDisputa(ant, P, 'b', hoje, 700).map((x) => x.id), ['passou']);
  assert.deepEqual(J.avisosDaDisputa(ant, P, 'a', hoje, 700), []);
  assert.deepEqual(J.avisosDaDisputa({ ...ant, semana: '2027-01-04' }, P, 'b', hoje, 700), [], 'semana nova não compara com a velha');
  assert.match(J.avisosDaDisputa(null, P, 'a', '2027-01-11', 600)[0].titulo, /Você venceu/);
});

test('placar de ontem não conta como hoje', () => {
  const P = J.placar([{ id: 'a', nome: 'Ana', avatar: 'A', dias: dias(10), metas }], '2027-01-10');
  const v = J.vivo(P, { id: 'b', nome: 'B', avatar: 'B' }, J.resumo([], '2027-01-11', 'b', metas), '2027-01-11');
  const a = v.jogadores.find((j) => j.id === 'a');
  assert.equal(a.hoje, 0);
  assert.equal(a.semana, 0, '11/01 é segunda: semana nova');
});

test('o placar não carrega peso, comida nem medidas', () => {
  const x = { id: 'j_1', nome: 'Ana', avatar: 'A', amigo: true, perfil: { ...calcularMetas({ peso: 83.7, altura: 1.6, idade: 30, sexo: 'f', objetivo: 'perder' }) }, registros: [{ data: START, peso: 83.7, kcal: 1777, proteina: 99, agua: 1, obs: 'segredo' }], estado: { marcas: {}, rotina: {} } };
  assert.doesNotMatch(JSON.stringify(J.placar(abrirSala([x]), START)), /83[.,]7|1777|segredo|peso|kcal/);
});

test('metas: nunca abaixo do repouso, menor de idade e peso saudável não emagrecem', () => {
  for (const sexo of ['m', 'f', '']) for (const peso of [45, 60, 90, 140]) for (const altura of [1.5, 1.7, 1.9]) for (const idade of [15, 25, 70]) {
    const m = calcularMetas({ peso, altura, idade, sexo, objetivo: 'perder' });
    assert.ok(m.kcal >= { m: 1500, f: 1200 }[sexo] || m.kcal >= 1350 || m.objetivo !== 'perder', JSON.stringify(m));
    if (idade < 18 || peso / altura ** 2 < 22) assert.equal(m.objetivo, 'habitos');
    if (m.objetivo !== 'perder') assert.equal(m.pesoMeta, peso);
  }
  assert.throws(() => calcularMetas({ peso: 80, altura: 1.7, idade: 30, sexo: 'f', objetivo: 'perder', pesoMeta: 45 }), /baixa demais/);
  assert.throws(() => calcularMetas({ peso: 80, altura: 170, idade: 30 }), /altura/);
});

test('conta de amigo: ano inteiro sem quebrar e sem conteúdo do plano do dono', () => {
  const D = montar({ eu: { id: 'j_1', nome: 'Ana' }, perfil: { ...calcularMetas({ peso: 80, altura: 1.6, idade: 30, sexo: 'f', objetivo: 'perder' }), desde: '2027-03-10' }, registros: [{ data: '2027-03-10', peso: 80 }], estado: { marcas: {}, rotina: {} } });
  for (let i = 0; i < 365; i++) {
    const data = addDays(START, i);
    for (const a of [...avisosDoDia(D, estadoDe(D), data), ...alertas(D, data)]) assert.doesNotMatch(`${a.titulo} ${a.corpo || a.texto}`, /undefined|NaN|null|doses|marmita|bebida/);
  }
  assert.ok(!alertas(D, '2027-03-10').some((a) => /sem registrar/.test(a.titulo)), 'quem entrou hoje não está sumido');
  assert.equal(D.diario.length, 365);
  assert.equal(D.diario[68].media, 80);
});

test('ajuste de horário só quando o hábito muda de verdade', () => {
  const D = { estado: { rotina: {}, marcas: {} } };
  const h = '2027-02-10';
  const base = ajustes(estadoDe(D), h);
  assert.equal(base.texto, '');
  D.estado.vistos = base.vistos;
  assert.equal(ajustes(estadoDe(D), h), null);
  for (const d of ['2027-02-09', '2027-02-08', '2027-02-05', '2027-02-04']) D.estado.marcas[d] = { almoco: 800 };
  const a = ajustes(estadoDe(D), h);
  assert.match(a.texto, /^Almoço de 12:30 para 13:20 nos dias de semana/);
  D.estado.vistos = a.vistos;
  assert.equal(ajustes(estadoDe(D), h), null);
});

test('semana começa na segunda', () => {
  for (let i = 0; i < 30; i++) assert.equal(parse(J.segunda(addDays(START, i))).getDay(), 1);
});

test('pódio: só da semana passada, com empate, e some quando só um subiu', () => {
  const j = (id, m) => ({ id, nome: id, avatar: '', semana: 0, semanas: { '2027-01-04': m } });
  const p = J.podio([j('a', 300), j('b', 500), j('c', 500), j('d', 0)], '2027-01-13');
  assert.deepEqual(p.lugares.map((x) => [x.id, x.pos]), [['b', 1], ['c', 1], ['a', 3]]);
  assert.equal(J.podio([j('a', 300), j('b', 0)], '2027-01-13'), null);
  assert.equal(J.podio([j('a', 300), j('b', 200)], '2027-01-20'), null);
});

test('fogueira: soma da turma, sem passar de 100%, e quem desistiu não pesa', () => {
  const hoje = '2027-01-13', j = (semana, antes = 100) => ({ semana, semanas: { '2027-01-04': antes } });
  const f = (...l) => J.fogueira({ hoje, jogadores: l });
  assert.deepEqual(f(j(700), j(499)), { m: 1199, meta: 1200, k: 1199 / 1200, acesa: false });
  assert.deepEqual([f(j(1300), j(0)).acesa, f(j(1300), j(0)).k], [true, 1]);
  assert.equal(f(j(700), j(500), j(0, 0)).meta, 1200, 'parado não aumenta a meta');
  assert.equal(f(j(10, 0), j(0, 0), j(0, 0)).meta, 1800, 'primeira semana conta todos');
});
