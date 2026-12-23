// Dados-base usados só no modo demonstração (sem planilha conectada).
// No modo real tudo vem da planilha.

export const START = '2027-01-01';

export const CONFIG = { altura: 1.69, pesoInicial: 118, kcalPausa: 2400, metaAno: 91.5 };

// [fase, meta fim do mês, kcal, proteína, passos, musculação/semana, foco, desafio]
export const PLANO = [
  ['Base', 113.5, 2100, 130, 5000, 0, 'Proteína em toda refeição, zero bebida com açúcar e pesar todo dia.', '31 dias sem bebida com açúcar.'],
  ['Base', 110.5, 2000, 140, 7000, 0, 'Refeições padrão e alarmes para comer na hora certa.', '28 dias com café da manhã com proteína.'],
  ['Construção', 108, 2000, 140, 8000, 2, 'Começar a musculação, 2 vezes por semana.', 'Fazer 8 treinos no mês.'],
  ['Construção', 105.5, 1950, 140, 8500, 2, 'Registrar o que come em um app de calorias.', 'Registrar as calorias em 25 dos 30 dias.'],
  ['Aceleração', 103, 1950, 150, 9000, 3, 'Musculação 3 vezes por semana.', 'Fazer 12 treinos no mês.'],
  ['Aceleração', 101, 1900, 150, 10000, 3, 'Chegar a 10.000 passos por dia.', 'Média de 10.000 passos no mês.'],
  ['Pausa e retomada', 100, 1900, 150, 10000, 3, 'Dias 1 a 14 em manutenção, depois volta ao plano normal.', 'Passar a pausa com o peso variando no máximo 1 kg.'],
  ['Consolidação', 98, 1900, 150, 10000, 3, 'Aumentar a carga dos treinos.', 'Bater recorde de carga em 3 exercícios.'],
  ['Consolidação', 96, 1850, 150, 10000, 3, 'Comer fora sem sair do plano.', 'Seguir o plano em pelo menos 24 dos 30 dias.'],
  ['Reta final', 94, 1850, 150, 10000, 3, 'Ajuste fino: 1.850 kcal e mais movimento.', 'Fazer 12.000 passos em 10 dias do mês.'],
  ['Reta final', 92.5, 1850, 150, 10000, 3, 'Preparar as festas de fim de ano.', 'O mês inteiro sem falhar dois dias seguidos.'],
  ['Festas sem recaída', 91.5, 1850, 150, 10000, 3, 'Passar as festas sem recaída e revisar o ano.', 'Manter 3 treinos por semana até o dia 31.'],
];

export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const DESAFIOS = [
  'Pesar todo dia ao acordar e anotar no app.',
  'Ir à UBS (posto de saúde) e pedir check-up com exames de sangue. É de graça pelo SUS.',
  'Caminhar 20 minutos em 5 dos 7 dias.',
  'Escolher 3 refeições do cardápio e repetir a semana inteira.',
  'Colocar alarmes no celular para café, almoço, lanche e jantar.',
  'Tirar o app de delivery da tela inicial. No máximo 1 pedido na semana.',
  'Fazer marmitas de almoço para 3 dias no domingo.',
  'Fazer 7.000 passos em 5 dias.',
  'Primeiro treino na academia (treino A). Só aprender os movimentos.',
  'Fazer 2 treinos e 8.000 passos em 4 dias.',
  'Tirar as medidas e uma foto de frente e de lado.',
  'Ficar a semana sem doce ou salgadinho guardado em casa.',
  'Anotar tudo o que comer por 7 dias num app de calorias.',
  'Bater a meta de proteína em 5 dias.',
  'Aumentar a carga em pelo menos 1 exercício.',
  'Beber 2,5 litros de água por dia.',
  'Colocar os 3 horários de treino fixos na agenda.',
  'Fazer 9.000 passos em 5 dias.',
  'Dormir 7 horas ou mais em 5 noites, sem tela 30 minutos antes de deitar.',
  'Trocar um delivery por uma versão caseira do mesmo prato.',
  'Andar 3 minutos a cada hora de trabalho no computador.',
  'Testar 2 receitas novas com bastante proteína.',
  'Tirar as medidas e a foto do mês.',
  'Deixar o jantar pronto ou planejado todos os dias.',
  'Pausa: comer na manutenção, mas manter os treinos e os passos.',
  'Pausa: anotar o que funcionou e o que foi difícil até aqui.',
  'Volta ao plano: fazer as compras com a lista e preparar as marmitas.',
  'Fazer 3 treinos e 10.000 passos todos os dias.',
  'Fim de semana com só 1 refeição livre.',
  'Bater a meta de proteína em 6 dias.',
  'Experimentar uma atividade nova: natação, bicicleta, trilha ou dança.',
  'Tirar as medidas e a foto do mês.',
  'Antes de comer fora, decidir o pedido antes de chegar.',
  'Fazer marmitas duas vezes na semana.',
  'Fazer 4 treinos na semana.',
  'Semana sem álcool, ou no máximo 2 doses.',
  'Pesar arroz, azeite e pão na balança de cozinha.',
  'Fazer 12.000 passos em 3 dias.',
  'Dormir 7 horas ou mais em 6 noites.',
  'Tirar as medidas e a foto do mês.',
  'Escrever o plano para as confraternizações de dezembro.',
  'Bater a meta de proteína em 6 dias.',
  'Fazer 3 treinos e 10.000 passos em 5 dias.',
  'Escolher 2 receitas leves para levar nas festas.',
  'Na confraternização: proteína primeiro, um prato só e uma sobremesa.',
  'Pesar todo dia, inclusive nas festas.',
  'No Natal, comer o que quiser e voltar ao plano no dia 26.',
  'Tirar as medidas e a foto final e montar as metas de 2028.',
];

// [item, categoria, unidade, proteína por unidade (g), troca mais barata]
export const ITENS = [
  ['Peito de frango', 'Proteínas', 'kg', 215, 'Sobrecoxa de frango sem pele'],
  ['Sobrecoxa de frango sem pele', 'Proteínas', 'kg', 175, 'Ovos'],
  ['Patinho moído', 'Proteínas', 'kg', 215, 'Acém moído'],
  ['Acém moído', 'Proteínas', 'kg', 195, 'Ovos'],
  ['Ovos', 'Proteínas', 'dúzia', 76, ''],
  ['Atum em água', 'Proteínas', 'lata', 26, 'Sardinha em lata'],
  ['Sardinha em lata', 'Proteínas', 'lata', 20, 'Ovos'],
  ['Filé de tilápia', 'Proteínas', 'kg', 200, 'Merluza'],
  ['Merluza', 'Proteínas', 'kg', 170, 'Sobrecoxa de frango sem pele'],
  ['Iogurte natural', 'Proteínas', 'pote', 7, 'Leite em pó desnatado'],
  ['Whey protein', 'Proteínas', 'kg', 750, 'Ovos'],
  ['Leite em pó desnatado', 'Proteínas', 'kg', 350, ''],
  ['Queijo minas frescal', 'Proteínas', 'kg', 175, 'Ricota'],
  ['Ricota', 'Proteínas', 'kg', 110, 'Ovos'],
  ['Arroz', 'Carboidratos', 'kg', 70, ''],
  ['Feijão', 'Carboidratos', 'kg', 200, ''],
  ['Pão francês', 'Carboidratos', 'unidade', 4, ''],
  ['Batata', 'Carboidratos', 'kg', 18, 'Mandioca'],
  ['Mandioca', 'Carboidratos', 'kg', 10, 'Batata'],
  ['Banana', 'Frutas e verduras', 'kg', 13, 'Fruta da estação'],
  ['Fruta da estação', 'Frutas e verduras', 'kg', 8, ''],
  ['Repolho', 'Frutas e verduras', 'kg', 14, ''],
  ['Tomate', 'Frutas e verduras', 'kg', 9, ''],
  ['Azeite', 'Outros', 'litro', 0, 'Óleo de canola'],
  ['Óleo de canola', 'Outros', 'litro', 0, ''],
  ['Cerveja (lata)', 'Fim de semana', 'lata', 0, 'Fardo fechado ou cerveja zero'],
  ['Cachaça (garrafa)', 'Fim de semana', 'garrafa', 0, 'Marca boa de mercado'],
  ['Amendoim', 'Fim de semana', 'kg', 260, 'Amendoim a granel'],
  ['Tremoço', 'Fim de semana', 'kg', 160, ''],
  ['Salgadinho de pacote', 'Fim de semana', 'pacote', 3, 'Pipoca de panela'],
  ['Milho de pipoca', 'Fim de semana', 'kg', 90, ''],
];

// Fim de semana: igual à aba "Fim de Semana" da planilha (usado no modo demonstração)
export const FDS = {
  guardar: 150, extra: 300, limiteDia: 4, limiteFds: 6,
  tabela: [
    ['Cerveja lata', '350 ml', 150, 1, 'Cerveja zero ou light'],
    ['Cerveja long neck', '355 ml', 150, 1, 'Cerveja zero ou light'],
    ['Cerveja garrafa', '600 ml', 260, 1.7, 'Lata (dá para contar melhor)'],
    ['Chope', '300 ml', 130, 0.9, 'Cerveja zero'],
    ['Cerveja zero', '350 ml', 70, 0, ''],
    ['Cerveja light', '350 ml', 100, 0.8, ''],
    ['Cachaça', 'dose 50 ml', 115, 1, ''],
    ['Caipirinha com açúcar', '1 copo', 280, 1.5, 'Caipirinha com adoçante'],
    ['Caipirinha com adoçante', '1 copo', 130, 1.5, ''],
    ['Cachaça com refrigerante', '1 copo', 230, 1, 'Cachaça com refrigerante zero'],
    ['Amendoim torrado', '30 g (1 punhado)', 170, 0, 'Tremoço'],
    ['Tremoço', '100 g', 120, 0, ''],
    ['Batata frita', 'porção pequena (100 g)', 310, 0, 'Mandioca cozida ou batata assada'],
    ['Torresmo', '50 g', 280, 0, 'Frango a passarinho (sem farinha)'],
    ['Linguiça calabresa', '100 g', 300, 0, 'Frango grelhado ou carne magra'],
    ['Salgadinho de pacote', '50 g', 260, 0, 'Pipoca de panela'],
    ['Pipoca de panela', '30 g de milho', 120, 0, ''],
    ['Coxinha ou pastel', '1 médio', 290, 0, 'Espetinho de carne ou frango'],
    ['Pizza', '1 fatia', 280, 0, ''],
    ['Hambúrguer de lanchonete', '1 lanche', 550, 0, ''],
    ['Chocolate ao leite', '25 g', 135, 0, 'Chocolate 70% (menos quantidade)'],
  ].map(([item, porcao, kcal, doses, troca]) => ({ item, porcao, kcal, doses, troca, dica: '' })),
};

/** Ajuste da meta de calorias pelo dia da semana (seg-qui guarda, sáb-dom gasta). */
export function ajusteFds(data, fds = FDS) {
  const w = new Date(data + 'T12:00:00').getDay(); // 0 dom ... 6 sáb
  if (w >= 1 && w <= 4) return -fds.guardar;
  if (w === 0 || w === 6) return fds.extra;
  return 0;
}

// Igual à aba "Cardápio" (usado na demonstração ou se a planilha não devolver o cardápio)
export const CARDAPIO = [
  ['Café da manhã', 'Ovos com pão', '3 ovos mexidos + 1 pão francês + café sem açúcar', 370, 23],
  ['Café da manhã', 'Iogurte turbinado', '1 iogurte natural + 1 dose de whey + 1 banana + 2 colheres de aveia', 385, 34],
  ['Café da manhã', 'Sanduíche de queijo e peru', '2 fatias de pão integral + queijo minas + peito de peru + café com leite desnatado', 380, 27],
  ['Café da manhã', 'Tapioca com ovo', 'Tapioca + 2 ovos mexidos + 1 fatia de queijo minas', 330, 17],
  ['Almoço ou jantar', 'Prato padrão com frango', 'Arroz, feijão, 150 g de frango grelhado e salada', 550, 55],
  ['Almoço ou jantar', 'Prato padrão com carne', 'Arroz, feijão, 150 g de patinho ou bife magro e legumes', 620, 62],
  ['Almoço ou jantar', 'Macarrão com frango', 'Macarrão, molho de tomate, 150 g de frango desfiado e salada', 480, 55],
  ['Almoço ou jantar', 'Peixe com batata', '180 g de tilápia, 200 g de batata cozida e salada', 400, 50],
  ['Almoço ou jantar', 'Omelete rápido', '3 ovos + 2 claras + 30 g de queijo + tomate + 1 pão francês', 490, 38],
  ['Almoço ou jantar', 'Strogonoff leve', '150 g de frango, creme de leite light, molho de tomate e arroz', 480, 51],
  ['Lanche', 'Iogurte com whey', '1 iogurte natural + 1 dose de whey', 220, 30],
  ['Lanche', 'Fruta com ovos', '1 fruta + 2 ovos cozidos', 230, 13],
  ['Lanche', 'Sanduíche de atum', '2 fatias de pão integral + 1 lata de atum + requeijão light', 290, 35],
  ['Lanche', 'Shake de whey', '1 dose de whey + 200 ml de leite desnatado', 190, 31],
  ['Lanche', 'Pipoca de panela', '30 g de milho com 1 colher (chá) de óleo', 150, 3],
  ['Extra', 'Fruta', '1 unidade média', 80, 1],
].map(([refeicao, opcao, comer, kcal, proteina]) => ({ refeicao, opcao, comer, kcal, proteina }));
