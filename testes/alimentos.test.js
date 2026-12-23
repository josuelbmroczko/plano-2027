import test from 'node:test';
import assert from 'node:assert/strict';
import { TACO } from '../js/taco.js';
import { alimentos, acharAlimento, buscar, totalPrato, ajuste, porCem, nutri } from '../js/alimentos.js';

const D = { alimentos: [], pratos: [] };

test('TACO íntegra: 459 itens e as somas da origem', () => {
  const l = TACO.split('\n').filter((x) => x[0] !== '#').map((x) => x.split('|').slice(1).map(Number));
  assert.equal(l.length, 459);
  assert.deepEqual([0, 1, 2, 3, 4].map((k) => Math.round(l.reduce((s, r) => s + r[k], 0) * 10) / 10), [90524, 4032.2, 9475.6, 4205.2, 1025.3]);
});

test('todo apelido existe na TACO e nenhum nome se repete', () => {
  const l = alimentos(D);
  assert.equal(l.length, 459 + 14);
  assert.equal(l.filter((a) => a.ordem < 100).length, 99);
  assert.equal(new Set(l.map((a) => a.nome.toLowerCase())).size, l.length);
  l.forEach((a) => assert.ok(a.gramas > 0 && !/[;:\n]/.test(a.nome), a.nome));
});

test('busca ignora acento, ordem das palavras e prefere os comuns', () => {
  assert.equal(buscar(D, { texto: 'arroz' })[0].nome, 'Arroz branco cozido');
  assert.equal(buscar(D, { texto: 'feijao cozido preto' })[0].nome, 'Feijão preto cozido');
  assert.equal(buscar(D, { texto: 'ovo' })[0].nome, 'Ovo cozido');
  assert.equal(buscar(D, { texto: 'frango grelhado' })[0].nome, 'Peito de frango grelhado');
  assert.deepEqual(buscar(D, { texto: 'xyzabc' }), []);
  assert.doesNotThrow(() => buscar(D, { texto: '(*[' }));
});

test('conta do prato', () => {
  const t = totalPrato(D, [['Arroz branco cozido', 100], ['Peito de frango grelhado', 150], ['Sumiu', 50]]);
  assert.equal(Math.round(t.kcal), 128 + 239);
  assert.equal(t.sumidos, 1);
  assert.equal(t.grupos.prot, 150);
});

test('ajuste faz o prato caber', () => {
  const itens = [['Arroz branco cozido', 300], ['Peito de frango grelhado', 150]];
  const a = ajuste(D, itens, 500, 45);
  itens[a.i][1] = a.g;
  assert.equal(itens[a.i][0], 'Arroz branco cozido');
  assert.ok(totalPrato(D, itens).kcal <= 500);
  const p = [['Peito de frango grelhado', 50], ['Arroz branco cozido', 100]];
  const b = ajuste(D, p, 600, 45);
  p[b.i][1] = b.g;
  assert.ok(totalPrato(D, p).proteina >= 45);
});

test('alimento próprio substitui o da tabela', () => {
  const M = { alimentos: [{ nome: 'Whey protein', grupo: 'prot', gramas: 30, medida: 'dose', ...porCem(30, { kcal: 111, proteina: 25, carbo: 2, gordura: 1, fibra: 0 }) }] };
  assert.equal(Math.round(nutri(acharAlimento(M, 'whey PROTEIN'), 30).kcal), 111);
  assert.equal(alimentos(M).length, alimentos(D).length);
});
