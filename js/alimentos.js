// Tabela nutricional: busca, porções, contas do prato e sugestão de ajuste. Sem nada de tela aqui.
import { TACO } from './taco.js';

export const GRUPOS_PRATO = {
  prot: { nome: 'Proteína', cor: '#c8553d', ideal: 0.25 },
  carb: { nome: 'Arroz, feijão, massas', cor: '#e0a33a', ideal: 0.25 },
  veg: { nome: 'Salada e legumes', cor: '#4f9a62', ideal: 0.5 },
  fruta: { nome: 'Frutas', cor: '#a7578f', ideal: 0 },
  outro: { nome: 'Outros', cor: '#8a8f98', ideal: 0 },
};

// Nome do dia a dia para os mais comuns: [nome na TACO, apelido, medida caseira, gramas da medida]. Medidas são aproximadas.
const COMUNS = [
  ['Arroz, tipo 1, cozido', 'Arroz branco cozido', 'colher de sopa', 25],
  ['Arroz, integral, cozido', 'Arroz integral cozido', 'colher de sopa', 25],
  ['Feijão, carioca, cozido', 'Feijão carioca cozido', 'concha', 90],
  ['Feijão, preto, cozido', 'Feijão preto cozido', 'concha', 90],
  ['Lentilha, cozida', 'Lentilha cozida', 'concha', 90],
  ['Frango, peito, sem pele, grelhado', 'Peito de frango grelhado', 'filé médio', 120],
  ['Frango, peito, sem pele, cozido', 'Peito de frango cozido ou desfiado', 'colher de sopa', 25],
  ['Frango, sobrecoxa, sem pele, assada', 'Sobrecoxa sem pele assada', 'unidade', 80],
  ['Frango, coxa, sem pele, cozida', 'Coxa sem pele cozida', 'unidade', 50],
  ['Carne, bovina, patinho, sem gordura, grelhado', 'Patinho grelhado', 'bife médio', 100],
  ['Carne, bovina, acém, moído, cozido', 'Acém moído cozido', 'colher de sopa', 25],
  ['Carne, bovina, contra-filé, sem gordura, grelhado', 'Contrafilé sem gordura grelhado', 'bife médio', 100],
  ['Carne, bovina, miolo de alcatra, sem gordura, grelhado', 'Alcatra grelhada', 'bife médio', 100],
  ['Carne, bovina, fígado, grelhado', 'Fígado grelhado', 'bife médio', 100],
  ['Porco, lombo, assado', 'Lombo de porco assado', 'fatia', 80],
  ['Porco, bisteca, grelhada', 'Bisteca de porco grelhada', 'unidade', 100],
  ['Ovo, de galinha, inteiro, cozido/10minutos', 'Ovo cozido', 'unidade', 50],
  ['Ovo, de galinha, inteiro, frito', 'Ovo frito', 'unidade', 50],
  ['Ovo, de galinha, clara, cozida/10minutos', 'Clara de ovo cozida', 'unidade', 33],
  ['Merluza, filé, assado', 'Merluza assada', 'filé', 120],
  ['Salmão, sem pele, fresco, grelhado', 'Salmão grelhado', 'filé', 120],
  ['Sardinha, conserva em óleo', 'Sardinha em lata (óleo)', 'lata escorrida', 84],
  ['Atum, conserva em óleo', 'Atum em lata (óleo)', 'lata escorrida', 120],
  ['Presunto, sem capa de gordura', 'Presunto magro', 'fatia', 15],
  ['Queijo, minas, frescal', 'Queijo minas frescal', 'fatia', 30],
  ['Queijo, mozarela', 'Muçarela', 'fatia', 20],
  ['Queijo, prato', 'Queijo prato', 'fatia', 20],
  ['Queijo, ricota', 'Ricota', 'fatia', 30],
  ['Queijo, requeijão, cremoso', 'Requeijão cremoso', 'colher de sopa', 30],
  ['Iogurte, natural', 'Iogurte natural', 'pote', 170],
  ['Iogurte, natural, desnatado', 'Iogurte natural desnatado', 'pote', 170],
  ['Leite, de vaca, desnatado, pó', 'Leite em pó desnatado', 'colher de sopa', 10],
  ['Leite, de vaca, integral, pó', 'Leite em pó integral', 'colher de sopa', 10],
  ['Pão, trigo, francês', 'Pão francês', 'unidade', 50],
  ['Pão, trigo, forma, integral', 'Pão de forma integral', 'fatia', 25],
  ['Pão, de queijo, assado', 'Pão de queijo', 'unidade média', 40],
  ['Aveia, flocos, crua', 'Aveia em flocos', 'colher de sopa', 10],
  ['Cuscuz, de milho, cozido com sal', 'Cuscuz de milho', 'fatia', 100],
  ['Batata, inglesa, cozida', 'Batata cozida', 'unidade média', 140],
  ['Batata, inglesa, frita', 'Batata frita', 'porção pequena', 100],
  ['Batata, doce, cozida', 'Batata-doce cozida', 'unidade média', 140],
  ['Mandioca, cozida', 'Mandioca cozida', 'pedaço', 100],
  ['Inhame, cru', 'Inhame cru', 'unidade', 100],
  ['Mandioca, farofa, temperada', 'Farofa temperada', 'colher de sopa', 15],
  ['Farinha, de mandioca, torrada', 'Farinha de mandioca', 'colher de sopa', 15],
  ['Milho, verde, enlatado, drenado', 'Milho verde em lata', 'colher de sopa', 25],
  ['Pipoca, com óleo de soja, sem sal', 'Pipoca de panela', 'xícara', 15],
  ['Alface, crespa, crua', 'Alface', 'folha', 10],
  ['Tomate, com semente, cru', 'Tomate', 'unidade média', 100],
  ['Pepino, cru', 'Pepino', 'fatia', 8],
  ['Cenoura, crua', 'Cenoura crua ralada', 'colher de sopa', 12],
  ['Cenoura, cozida', 'Cenoura cozida', 'colher de sopa', 25],
  ['Beterraba, cozida', 'Beterraba cozida', 'fatia', 15],
  ['Brócolis, cozido', 'Brócolis cozido', 'ramo', 30],
  ['Couve, manteiga, refogada', 'Couve refogada', 'colher de sopa', 20],
  ['Repolho, branco, cru', 'Repolho cru', 'colher de sopa', 10],
  ['Abobrinha, italiana, refogada', 'Abobrinha refogada', 'colher de sopa', 30],
  ['Abóbora, cabotian, cozida', 'Abóbora cabotiá cozida', 'pedaço', 50],
  ['Chuchu, cozido', 'Chuchu cozido', 'colher de sopa', 30],
  ['Vagem, crua', 'Vagem', 'colher de sopa', 20],
  ['Cebola, crua', 'Cebola', 'fatia', 10],
  ['Banana, prata, crua', 'Banana-prata', 'unidade', 70],
  ['Banana, nanica, crua', 'Banana-nanica', 'unidade', 90],
  ['Maçã, Fuji, com casca, crua', 'Maçã', 'unidade', 130],
  ['Laranja, pêra, crua', 'Laranja', 'unidade', 140],
  ['Mamão, Papaia, cru', 'Mamão papaia', 'metade', 150],
  ['Manga, Palmer, crua', 'Manga', 'fatia', 70],
  ['Melancia, crua', 'Melancia', 'fatia', 200],
  ['Abacaxi, cru', 'Abacaxi', 'fatia', 75],
  ['Abacate, cru', 'Abacate', 'colher de sopa', 45],
  ['Morango, cru', 'Morango', 'unidade', 12],
  ['Uva, Itália, crua', 'Uva', 'unidade', 8],
  ['Tangerina, Poncã, crua', 'Mexerica poncã', 'unidade', 130],
  ['Azeite, de oliva, extra virgem', 'Azeite de oliva', 'colher de sopa', 13],
  ['Óleo, de soja', 'Óleo de soja', 'colher de sopa', 13],
  ['Manteiga, com sal', 'Manteiga', 'ponta de faca', 5],
  ['Maionese, tradicional com ovos', 'Maionese', 'colher de sopa', 15],
  ['Creme de Leite', 'Creme de leite', 'colher de sopa', 15],
  ['Amendoim, torrado, salgado', 'Amendoim torrado', 'punhado', 30],
  ['Castanha-de-caju, torrada, salgada', 'Castanha-de-caju', 'unidade', 2.5],
  ['Tremoço, em conserva', 'Tremoço', 'porção', 100],
  ['Paçoca, amendoim', 'Paçoca', 'unidade', 20],
  ['Linguiça, porco, grelhada', 'Linguiça de porco grelhada', 'gomo', 60],
  ['Linguiça, frango, grelhada', 'Linguiça de frango grelhada', 'gomo', 60],
  ['Coxinha de frango, frita', 'Coxinha', 'unidade média', 100],
  ['Pastel, de carne, frito', 'Pastel de carne', 'unidade', 80],
  ['Hambúrguer, bovino, grelhado', 'Hambúrguer grelhado', 'unidade', 80],
  ['Feijoada', 'Feijoada', 'concha', 130],
  ['Estrogonofe de frango', 'Estrogonofe de frango', 'colher de servir', 60],
  ['Macarrão, molho bolognesa', 'Macarrão à bolonhesa', 'pegador', 110],
  ['Cerveja, pilsen 2', 'Cerveja', 'lata', 350],
  ['Cana, aguardente 1', 'Cachaça', 'dose', 50],
  ['Refrigerante, tipo cola', 'Refrigerante de cola', 'lata', 350],
  ['Laranja, pêra, suco', 'Suco de laranja', 'copo', 200],
  ['Café, infusão 10%', 'Café sem açúcar', 'xícara', 50],
  ['Açúcar, refinado', 'Açúcar', 'colher de chá', 5],
  ['Mel, de abelha', 'Mel', 'colher de sopa', 15],
  ['Chocolate, ao leite', 'Chocolate ao leite', 'quadradinho', 6],
  ['Doce, de leite, cremoso', 'Doce de leite', 'colher de sopa', 20],
];

// Não estão na TACO: valores típicos de rótulo, por 100 g. [nome, grupo, kcal, prot, carb, gord, fibra, medida, gramas]
const ROTULO = [
  ['Whey protein', 'prot', 400, 80, 10, 6, 0, 'dose', 30],
  ['Goma de tapioca', 'carb', 240, 0, 60, 0, 0, 'colher de sopa', 20],
  ['Macarrão cozido', 'carb', 155, 5.5, 31, 0.9, 1.8, 'pegador', 110],
  ['Leite desnatado', 'prot', 35, 3.3, 5, 0.2, 0, 'copo', 200],
  ['Leite integral', 'prot', 60, 3.1, 4.7, 3.2, 0, 'copo', 200],
  ['Queijo cottage', 'prot', 98, 11, 3.4, 4.3, 0, 'colher de sopa', 30],
  ['Requeijão light', 'outro', 180, 11, 3, 14, 0, 'colher de sopa', 30],
  ['Peito de peru', 'prot', 105, 19, 3, 2, 0, 'fatia', 15],
  ['Atum em água', 'prot', 110, 25, 0, 1, 0, 'lata escorrida', 120],
  ['Tilápia grelhada', 'prot', 128, 26, 0, 2.7, 0, 'filé', 120],
  ['Pasta de amendoim', 'outro', 600, 25, 20, 48, 6, 'colher de sopa', 15],
  ['Pizza de muçarela', 'outro', 270, 11, 33, 10, 2, 'fatia', 100],
  ['Cerveja zero', 'outro', 20, 0.3, 4.5, 0, 0, 'lata', 350],
  ['Refrigerante zero', 'outro', 0, 0, 0, 0, 0, 'lata', 350],
];

export const semAcento = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function grupoDe(cat, nome) {
  if (/^(Carnes|Pescados|Ovos)/.test(cat)) return /Coxinha|Empada|Croquete|Caldo|Toucinho/.test(nome) ? 'outro' : 'prot';
  if (/^Leite/.test(cat)) return /condensado|Creme|fermentado|Bebida|Maria|petit/.test(nome) ? 'outro' : 'prot';
  if (/^Cereais/.test(cat)) return /Biscoito|Bolo|Pastel/.test(nome) ? 'outro' : 'carb';
  if (/^Verduras/.test(cat)) return /Batata|Mandioca|mandioca|Inhame|Cará|Nhoque|olvilho|Pão/.test(nome) ? 'carb' : 'veg';
  if (/^Leguminosas/.test(cat)) return /Soja/.test(nome) ? 'prot' : /Amendoim|Paçoca|moleque|Tremoço/i.test(nome) ? 'outro' : 'carb';
  if (/^Frutas/.test(cat)) return 'fruta';
  if (/^Alimentos prep/.test(cat)) {
    if (/Salada|Tabule|Quibebe/.test(nome)) return 'veg';
    if (/Arroz|Baião|Cuscuz|Macarrão|Tapioca|tropeiro|Feijoada|Yakisoba/.test(nome)) return 'carb';
    if (/Bife|Camarão|Dobradinha|Estrogonofe|Frango|Barreado|Salpicão|Sarapatel/.test(nome)) return 'prot';
  }
  return 'outro';
}

const BASE = (() => {
  const apelidos = new Map(COMUNS.map((c, i) => [c[0], [...c, i]]));
  const out = [];
  let cat = '';
  for (const l of TACO.split('\n')) {
    if (l[0] === '#') { cat = l.slice(1); continue; }
    const [taco, ...v] = l.split('|');
    const [kcal, proteina, carbo, gordura, fibra] = v.map(Number);
    const a = apelidos.get(taco);
    out.push({ nome: a ? a[1] : taco, taco, fonte: 'TACO', grupo: grupoDe(cat, taco), kcal, proteina, carbo, gordura, fibra,
      medida: a ? a[2] : 'porção', gramas: a ? a[3] : 100, ordem: a ? a[4] : 999 });
  }
  ROTULO.forEach(([nome, grupo, kcal, proteina, carbo, gordura, fibra, medida, gramas], i) => out.push({
    nome, taco: '', fonte: 'rótulo', grupo, kcal, proteina, carbo, gordura, fibra, medida, gramas, ordem: 100 + i }));
  return out.map((a) => ({ ...a, chave: semAcento(`${a.nome} ${a.taco}`) }));
})();

let memoria = { de: null, lista: BASE };
/** Tabela completa com os alimentos da sua planilha na frente. Um alimento seu com o mesmo nome vale mais. */
export function alimentos(D) {
  const meus = D?.alimentos || [];
  if (memoria.de !== meus) {
    const nomes = new Set(meus.map((a) => semAcento(a.nome)));
    memoria = { de: meus, lista: [
      ...meus.map((a) => ({ ...a, fonte: 'meu', taco: '', ordem: -1, grupo: GRUPOS_PRATO[a.grupo] ? a.grupo : 'outro', medida: a.medida || 'porção', gramas: a.gramas || 100, chave: semAcento(a.nome) })),
      ...BASE.filter((a) => !nomes.has(semAcento(a.nome))),
    ] };
  }
  return memoria.lista;
}

export function acharAlimento(D, nome) {
  const n = semAcento(nome);
  return alimentos(D).find((a) => semAcento(a.nome) === n) || null;
}

const porCaloria = (a) => (a.kcal > 0 ? a.proteina / a.kcal : 0);

export function buscar(D, { texto = '', grupo = '', ordem = 'comuns' } = {}) {
  const termos = semAcento(texto).split(/[^a-z0-9]+/).filter(Boolean);
  // Primeiro quem tem as palavras inteiras, depois os do dia a dia, depois quem começa pelo termo
  const nota = (a) => termos.reduce((s, t) => s + (a.chave.startsWith(t) ? 0 : new RegExp(`(^|[^a-z0-9])${t}`).test(a.chave) ? 1 : 1000), a.ordem < 999 ? 0 : 100);
  const l = alimentos(D).filter((a) => (!grupo || (grupo === 'meus' ? a.fonte === 'meu' : a.grupo === grupo)) && termos.every((t) => a.chave.includes(t)));
  const por = {
    comuns: (a, b) => nota(a) - nota(b) || a.ordem - b.ordem,
    proteina: (a, b) => porCaloria(b) - porCaloria(a),
    leves: (a, b) => a.kcal - b.kcal,
    fibra: (a, b) => b.fibra - a.fibra,
  }[ordem];
  return l.sort((a, b) => por(a, b) || a.nome.localeCompare(b.nome));
}

export function nutri(a, g) {
  const k = g / 100;
  return { kcal: a.kcal * k, proteina: a.proteina * k, carbo: a.carbo * k, gordura: a.gordura * k, fibra: (a.fibra || 0) * k };
}

/** itens: [[nome, gramas], …]. Alimento que não existe mais é ignorado e contado em "sumidos". */
export function totalPrato(D, itens) {
  const t = { kcal: 0, proteina: 0, carbo: 0, gordura: 0, fibra: 0, gramas: 0, grupos: {}, sumidos: 0 };
  itens.forEach(([nome, g]) => {
    const a = acharAlimento(D, nome);
    if (!a) { t.sumidos++; return; }
    Object.entries(nutri(a, g)).forEach(([c, v]) => { t[c] += v; });
    t.gramas += g;
    t.grupos[a.grupo] = (t.grupos[a.grupo] || 0) + g;
  });
  return t;
}

/** Uma mudança só, a mais útil para o prato caber na refeição. null = está bom. */
export function ajuste(D, itens, alvo, alvoProt) {
  if (!itens.length) return null;
  const t = totalPrato(D, itens);
  const L = itens.map(([nome, g], i) => ({ i, nome, g, a: acharAlimento(D, nome) })).filter((x) => x.a && x.a.kcal > 0);
  if (t.kcal > alvo * 1.05) {
    const sobra = t.kcal - alvo;
    const fonte = L.filter((x) => !['prot', 'veg'].includes(x.a.grupo));
    const x = (fonte.length ? fonte : L).sort((p, q) => q.a.kcal * q.g - p.a.kcal * p.g)[0];
    if (!x) return null;
    const g = Math.floor((x.g - sobra / (x.a.kcal / 100)) / 5) * 5;
    return g >= 15 ? { i: x.i, g, texto: `Passa ${Math.round(sobra)} kcal. Com ${g} g de ${x.nome.toLowerCase()} ele cabe.` }
      : { i: x.i, g: 0, texto: `Passa ${Math.round(sobra)} kcal. Tire ${x.nome.toLowerCase()} para chegar mais perto.` };
  }
  if (t.proteina < alvoProt * 0.8) {
    const falta = alvoProt - t.proteina;
    const x = L.filter((y) => y.a.grupo === 'prot').sort((p, q) => porCaloria(q.a) - porCaloria(p.a))[0];
    if (!x) return { texto: `Faltam ${Math.round(falta)} g de proteína. Inclua frango, ovo, peixe ou carne magra.` };
    const g = Math.ceil((x.g + falta / (x.a.proteina / 100)) / 5) * 5;
    if (g <= Math.max(250, x.g) && t.kcal + ((g - x.g) * x.a.kcal) / 100 <= alvo * 1.05) return { i: x.i, g, texto: `Faltam ${Math.round(falta)} g de proteína. Suba ${x.nome.toLowerCase()} para ${g} g.` };
    return { texto: `Faltam ${Math.round(falta)} g de proteína para esta refeição.` };
  }
  if (!t.grupos.veg && t.grupos.prot && t.grupos.carb) return { texto: 'Cabe na meta. Uma salada enche o prato quase sem calorias.' };
  return null;
}

/** Converte os números do rótulo (por porção) para 100 g. */
export function porCem(porcao, v) {
  return Object.fromEntries(Object.entries(v).map(([c, n]) => [c, Math.round((n / porcao) * 1000) / 10]));
}
