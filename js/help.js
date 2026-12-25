// Central de ajuda: o que fazer quando algo sai do plano.
// Cada artigo: regra curta + passos práticos. Os alertas do app apontam para estes ids.

export const REGRAS = [
  'Nunca falhe dois dias seguidos. Um dia ruim não muda nada.',
  'Olhe a média de 7 dias, não o peso do dia.',
  'Não compense exagero passando fome. Volte ao normal na próxima refeição.',
  'Proteína em toda refeição.',
  'Refrigerante e suco com açúcar não entram. Cerveja, cachaça e besteira entram pelo banco do fim de semana, com limite.',
  'Ajuste só uma coisa por vez e espere 2 semanas para ver o efeito.',
  'Nunca abaixo de 1.700 kcal por dia sem acompanhamento médico.',
  'Orçamento estourou: troque o item, não corte a proteína.',
];

export const GRUPOS = [
  { id: 'plano', nome: 'Saí do plano' },
  { id: 'peso', nome: 'Peso e metas' },
  { id: 'dinheiro', nome: 'Mercado e orçamento' },
  { id: 'jogo', nome: 'Jogo e amigos' },
  { id: 'app', nome: 'O app ou a planilha deu problema' },
];

export const AJUDA = {
  jogo: {
    grupo: 'jogo', titulo: 'Como o jogo funciona',
    regra: 'Hábito vale metros. Peso perdido e passar fome não valem nada.',
    passos: [
      'Cada registro do dia sobe alguns metros: pesar, comer, beber água, andar, treinar, dormir 7 horas e fechar o dia.',
      'Fazer no horário vale mais: até 45 minutos antes ou depois da hora que está em Meu dia e avisos.',
      'Todo dia há 3 missões, escolhidas pelo que você já faz bem e pelo que anda faltando. Cada uma vale 10 m. As três abrem o baú: mais 20 m e um achado.',
      'Em um dia corrido ou cansado, marque isso na tela Hoje. As missões ficam mais leves.',
      'Com 30 m no dia, a sequência continua. Se um dia falhar, uma corda segura a sequência sozinha.',
      'A disputa vai de segunda a domingo. Cada um joga contra as próprias metas, então corpos diferentes competem de igual para igual.',
      'Passar da meta de água ou de passos não dá mais metros. Descansar também faz parte.',
    ],
  },
  amigos: {
    grupo: 'jogo', titulo: 'Convidar um amigo',
    regra: 'Só quem recebe o seu link consegue criar uma conta.',
    passos: [
      'Em Jogo, toque em "Convidar amigo" e mande o link. Ele vale 7 dias e funciona uma vez.',
      'A pessoa escolhe nome, usuário e senha, e o app calcula as metas dela.',
      'No celular, peça para instalar o app e ligar os avisos em Mais > Meu dia e avisos.',
      'Esqueceu a senha? Em Jogo, no fim da tela, toque em "Nova senha" e mande o link.',
      'Os jogadores veem só os metros uns dos outros. Quem tem acesso à planilha vê os registros de todos: não compartilhe a planilha com os amigos.',
    ],
  },
  chutei: {
    grupo: 'plano', titulo: 'Comi demais / chutei o balde',
    regra: 'Um dia ruim não desfaz semanas boas. O que estraga é o segundo dia.',
    passos: [
      'Registre o dia mesmo assim, com as calorias aproximadas. Dado ruim é melhor que buraco.',
      'Na próxima refeição, volte para uma das refeições padrão do cardápio. Não pule refeição para compensar.',
      'Beba 2 copos de água e vá dormir no horário. Amanhã o peso pode subir 1 kg de água e sal; isso some em 2 ou 3 dias.',
      'Anote na observação o que levou ao exagero (fome, estresse, festa, tédio). Depois de algumas vezes aparece um padrão.',
      'Se acontecer mais de 2 vezes por semana, leia "Fome à noite" e "Perdi a vontade".',
    ],
  },
  sumi: {
    grupo: 'plano', titulo: 'Fiquei dias sem registrar',
    regra: 'Não preencha o passado. Recomece hoje, com o mínimo.',
    passos: [
      'Hoje registre só o peso. Só isso já conta como dia registrado.',
      'Amanhã, peso e calorias. Depois de 3 dias seguidos, volte ao registro completo.',
      'Coloque um alarme fixo, por exemplo 8h, com o texto "abrir o app e pesar".',
      'Deixe a balança no caminho do banheiro, à vista.',
      'Se o sumiço veio junto com exagero na comida, leia "Comi demais" também.',
    ],
  },
  fome: {
    grupo: 'plano', titulo: 'Fome à noite / ataque à geladeira',
    regra: 'Fome à noite quase sempre é comida que faltou durante o dia.',
    passos: [
      'Confira se você comeu café, almoço e lanche. Com remédio de TDAH é comum esquecer de comer de dia.',
      'Coloque alarmes para as refeições e deixe o lanche da tarde pronto.',
      'Jante com bastante proteína: frango, ovos ou carne. Proteína segura a fome por mais tempo.',
      'Tenha um "lanche de emergência" liberado: gelatina zero, pipoca de panela ou iogurte com whey.',
      'Tire de casa o que você ataca. O que não está em casa você não come.',
    ],
  },
  bebida: {
    grupo: 'plano', titulo: 'Cerveja, cachaça e besteira no fim de semana',
    regra: 'Pode beber e beliscar. Decida antes quanto, anote na hora e pare no limite.',
    passos: [
      'De segunda a quinta a meta de calorias fica 150 kcal menor. Esse saldo vira 300 kcal a mais no sábado e no domingo. É o "banco do fim de semana" e a planilha já calcula sozinha.',
      'Limite combinado: até 4 doses num dia e 6 no fim de semana. 1 dose = 1 lata de cerveja ou 1 dose de cachaça. Dá para mudar na aba "Fim de Semana".',
      'Antes de sair, coma uma refeição com proteína. Beber de estômago vazio é o que puxa a besteira.',
      'Use os botões rápidos na tela Hoje (+ Cerveja, + Cachaça, + Petisco) a cada dose. Contar na hora funciona; tentar lembrar no dia seguinte não.',
      'Uma água a cada dose. Cerveja zero ou light no meio da noite ajuda a esticar sem somar doses.',
      'Petisco: sirva num pote pequeno e não coma do pacote. Tremoço, pipoca de panela e espetinho são as trocas mais leves.',
      'Cachaça pura é mais leve que caipirinha com açúcar (115 contra 280 kcal). Peça a caipirinha com adoçante.',
      'O álcool atrapalha o sono e aumenta a fome no dia seguinte. Deixe pronta uma refeição com proteína para o almoço de domingo.',
    ],
  },
  fds: {
    grupo: 'plano', titulo: 'Passei do limite no fim de semana',
    regra: 'Segunda é dia normal. Não compense passando fome nem cortando refeição.',
    passos: [
      'O peso de segunda sobe 1 a 2 kg por causa de sal, álcool e líquido. Não é gordura: some em 2 ou 3 dias. Olhe a média de 7 dias.',
      'Registre o que bebeu e comeu, mesmo que aproximado. Sem o número, não dá para ajustar.',
      'Beba bastante água hoje e faça uma caminhada. Volte às refeições padrão já no café da manhã.',
      'Veja o que puxou o exagero: saiu com fome? Não decidiu o limite antes? Petisco à vontade na mesa? Anote na observação.',
      'Se passar do limite em 2 fins de semana seguidos, escolha um deles para ser só de cerveja zero, ou baixe o limite para 4 doses no fim de semana.',
      'Se toda semana for difícil parar depois de começar, converse sobre isso na UBS. O TDAH deixa mais difícil frear impulsos, e o posto pode ajudar.',
    ],
  },
  festa: {
    grupo: 'plano', titulo: 'Festa, viagem ou comer fora',
    regra: 'Planeje antes de chegar. Na hora, decida o mínimo.',
    passos: [
      'Olhe o cardápio antes e escolha o pedido em casa.',
      'Coma proteína primeiro: carne, frango, peixe ou ovos.',
      'Um prato só e uma sobremesa, se quiser. Sem repetir.',
      'Bebida: refrigerante zero ou água com gás. Álcool no máximo 2 doses.',
      'No dia seguinte volte ao normal. Não compense com jejum.',
    ],
  },
  desanimo: {
    grupo: 'plano', titulo: 'Perdi a vontade / o hiperfoco acabou',
    regra: 'Motivação vai e volta. O plano precisa funcionar nos dias sem vontade.',
    passos: [
      'Reduza para o mínimo por uma semana: pesar, proteína em toda refeição e caminhar 15 minutos.',
      'Troque uma coisa chata por outra que dê prazer: outro trajeto de caminhada, um podcast novo, uma receita nova.',
      'Veja a aba Progresso e compare a primeira foto com a mais recente.',
      'Peça para o Claude mudar o desafio da semana para algo mais fácil ou mais interessante.',
      'Se o desânimo vier com tristeza o dia todo por mais de 2 semanas, procure a UBS ou o CAPS da sua cidade.',
    ],
  },
  treino: {
    grupo: 'plano', titulo: 'Faltei aos treinos',
    regra: 'Treino curto conta. Faltar inteiro é o que atrasa.',
    passos: [
      'Faça uma versão de 20 minutos: 3 exercícios do treino A ou B, 2 séries cada.',
      'Sem academia? Use a coluna "Versão em casa" da aba Treino da planilha.',
      'Marque horário fixo na agenda, como se fosse reunião de trabalho.',
      'Academia cheia incomoda? Vá entre 13h e 16h ou depois das 21h, com fone com cancelamento de ruído.',
    ],
  },
  sono: {
    grupo: 'plano', titulo: 'Dormindo mal',
    regra: 'Sono curto aumenta a fome no dia seguinte, principalmente por doce.',
    passos: [
      'Horário fixo para deitar, inclusive no fim de semana.',
      'Sem tela 30 minutos antes de dormir. Programar até tarde conta como tela.',
      'Café só até as 15h.',
      'Ronco alto ou acordar cansado mesmo dormindo 8 horas pode ser apneia. Peça avaliação na UBS.',
    ],
  },
  proteina: {
    grupo: 'plano', titulo: 'Não bato a meta de proteína',
    regra: 'Some proteína em cada refeição em vez de tentar compensar no jantar.',
    passos: [
      'Café: troque o pão sozinho por ovos ou iogurte com whey.',
      'Almoço e jantar: 150 g de carne, frango ou peixe (o tamanho da palma da mão, com a grossura dela).',
      'Lanche: iogurte com whey, ovos cozidos ou sanduíche de atum ou sardinha.',
      'Proteína cara? Veja o ranking "Proteína mais barata" na aba Mercado.',
    ],
  },
  passos: {
    grupo: 'plano', titulo: 'Não bato os passos',
    regra: 'Passos vêm de pequenas caminhadas espalhadas pelo dia.',
    passos: [
      'Ande 3 minutos a cada hora de trabalho no computador.',
      'Atenda ligações e reuniões sem câmera andando.',
      'Uma caminhada de 20 minutos depois do almoço ou do jantar soma uns 2.500 passos.',
      'Desça um ponto antes do ônibus ou estacione mais longe.',
    ],
  },
  subiu: {
    grupo: 'peso', titulo: 'O peso subiu',
    regra: 'Peso de um dia é água. Só a média de 7 dias diz alguma coisa.',
    passos: [
      'Comida salgada, pouco sono, treino pesado e intestino preso fazem o peso subir 0,5 a 2 kg de água.',
      'Confira se as calorias da semana ficaram dentro da meta no Diário.',
      'Se as calorias estão certas, mantenha o plano e espere mais 7 dias.',
      'Se a média subir duas semanas seguidas com as calorias certas, revise as porções: pese arroz, óleo e pão por 3 dias.',
    ],
  },
  travou: {
    grupo: 'peso', titulo: 'O peso travou',
    regra: 'Travou 3 semanas com o plano seguido: ajuste uma coisa só.',
    passos: [
      'Confira primeiro: as calorias anotadas estão certas? Óleo, molho e bebida costumam ficar de fora.',
      'Se estão certas, escolha UM ajuste: tirar 150 kcal por dia OU somar 2.000 passos por dia.',
      'Não desça de 1.800 kcal por dia sem médico.',
      'Meça a cintura. Se ela caiu e o peso não, você está ganhando músculo e perdendo gordura.',
      'Espere 2 semanas antes de qualquer outro ajuste.',
    ],
  },
  atrasado: {
    grupo: 'peso', titulo: 'Estou atrás da meta',
    regra: 'Meta é referência, não prova. O que importa é a tendência descendo.',
    passos: [
      'Se a média está descendo, mesmo devagar, o plano está funcionando. Continue.',
      'Não corte calorias abaixo da meta do mês para alcançar o número.',
      'Revise as porções e os dias fora do plano na aba Progresso.',
      'Se ficar mais de 3 kg atrás por 2 meses, peça ao Claude para recalcular as metas da planilha.',
    ],
  },
  rapido: {
    grupo: 'peso', titulo: 'Perdendo peso rápido demais',
    regra: 'Depois do primeiro mês, mais de 1,5 kg por semana é rápido demais.',
    passos: [
      'Confira se você está comendo pelo menos a meta de calorias do mês.',
      'Coma a proteína da meta para não perder músculo.',
      'Tontura, fraqueza, queda de cabelo ou falta de ar: procure a UBS.',
      'Se você estiver usando algum remédio para emagrecer, avise o médico sobre o ritmo.',
    ],
  },
  medidas: {
    grupo: 'peso', titulo: 'Como tirar as medidas e as fotos',
    regra: 'Mesmo horário, mesmo lugar, mesma roupa.',
    passos: [
      'De manhã, em jejum, depois do banheiro.',
      'Cintura na altura do umbigo; quadril na parte mais larga; braço e coxa na parte mais grossa, sempre do mesmo lado.',
      'Fotos de frente e de lado, com a mesma luz. Use Mais > Fotos; elas ficam privadas no seu Google Drive.',
    ],
  },
  desafio: {
    grupo: 'plano', titulo: 'Não consegui cumprir o desafio',
    regra: 'Desafio é bônus. Faça uma versão menor em vez de pular.',
    passos: [
      'Faça metade do desafio e marque como feito. Metade é melhor que zero.',
      'Se o desafio não faz sentido para você, peça ao Claude para trocar por outro.',
    ],
  },
  comecar: {
    grupo: 'plano', titulo: 'Antes de começar (dezembro)',
    regra: 'Prepare o ambiente antes. No dia 1 é só seguir.',
    passos: [
      'Marque o check-up na UBS (posto de saúde). É de graça pelo SUS.',
      'Compre: balança de banheiro digital, fita métrica e, se possível, balança de cozinha.',
      'Tire a foto do "antes" de frente e de lado em Mais > Fotos.',
      'Faça a primeira compra com a Lista de Compras e registre os preços na aba Mercado.',
      'Instale um app de passos no celular, como Google Fit ou Saúde.',
    ],
  },
  orcamento: {
    grupo: 'dinheiro', titulo: 'O orçamento não bateu',
    regra: 'Troque o item caro por um parecido. Não corte proteína nem verdura.',
    passos: [
      'Veja na aba Mercado a lista "Onde economizar este mês": são os itens em que você mais gastou e que têm troca mais barata.',
      'Proteína: ovos, sardinha, sobrecoxa sem pele e acém costumam sair mais baratos que peito de frango, atum, patinho e whey.',
      'Fruta e verdura da estação, compradas no fim da feira.',
      'Compre arroz, feijão e aveia em pacotes maiores ou a granel.',
      'Cozinhe em quantidade no domingo e congele. Marmita evita delivery, que é o que mais estoura o orçamento.',
      'Se o orçamento for pouco para o mês inteiro, mude o valor em Configurações para algo real. Orçamento irreal só gera alerta.',
    ],
  },
  caro: {
    grupo: 'dinheiro', titulo: 'Um item ficou caro',
    regra: 'Compare pelo preço da unidade (kg, dúzia, litro), não pelo preço do pacote.',
    passos: [
      'Na aba Mercado, toque no item para ver o menor preço que você já pagou e onde.',
      'Use a troca sugerida enquanto o preço não volta.',
      'Itens que duram (arroz, feijão, aveia, enlatados): compre mais quando estiverem em promoção.',
    ],
  },
  'proteina-barata': {
    grupo: 'dinheiro', titulo: 'Qual proteína é mais barata?',
    regra: 'Compare o custo por 100 g de proteína.',
    passos: [
      'O app calcula esse custo para cada item que tem a proteína cadastrada na aba Itens da planilha.',
      'Veja o ranking na aba Mercado. Ele usa os preços que você registrou, então fica mais certo com o tempo.',
      'Em geral, nesta ordem: ovos, frango (sobrecoxa e peito), sardinha, carne de segunda, leite em pó e whey.',
    ],
  },
  'app-erro': {
    grupo: 'app', titulo: 'O app não salva ou mostra erro',
    regra: 'Seus dados estão na planilha. O app é só a tela.',
    passos: [
      'Sem internet, o que você salvar vai para a fila e é enviado quando a conexão voltar. Veja o aviso no topo.',
      'Toque em "Atualizar dados" em Mais > Configurações.',
      'Use "Testar conexão" em Configurações. A mensagem de erro diz o que falta.',
      'Se apareceu "A aba X não existe", alguém renomeou uma aba da planilha. Volte o nome original.',
      'Ainda com erro? Copie a mensagem e mande para o Claude.',
    ],
  },
  avisos: {
    grupo: 'app', titulo: 'Conectar pela Vercel e ligar os avisos',
    regra: 'As chaves ficam nas variáveis de ambiente da Vercel. No celular você só digita a sua senha.',
    passos: [
      'Na planilha, em Extensões > Apps Script, cole o Code.gs novo, rode "testarInstalacao" uma vez e autorize.',
      'Em Implantar > Gerenciar implantações, edite e escolha Nova versão.',
      'Na Vercel, em Settings > Environment Variables, crie SHEETS_URL, SHEETS_TOKEN, APP_SENHA, VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY.',
      'Publique de novo na Vercel. Variável nova só vale depois de publicar.',
      'Abra o app, digite a senha e vá em Mais > Meu dia e avisos > Ligar avisos.',
      'Quer no celular e no notebook? Ligue nos dois: cada aparelho é ligado separadamente. No notebook, o Chrome ou o Edge precisa estar aberto.',
      'No iPhone, os avisos só funcionam com o app instalado na Tela de Início.',
      'Avisos pararam? Veja em Apps Script > Acionadores se "dispararAvisos" existe e se mostra erro.',
    ],
  },
  token: {
    grupo: 'app', titulo: 'Erro "Token inválido"',
    regra: 'SHEETS_TOKEN na Vercel tem que ser igual ao API_TOKEN do Apps Script.',
    passos: [
      'Na planilha: Extensões > Apps Script > Configurações do projeto (ícone de engrenagem) > Propriedades do script.',
      'Copie o valor de API_TOKEN e cole em SHEETS_TOKEN na Vercel. Depois publique de novo.',
      'No Apps Script não precisa implantar de novo.',
    ],
  },
  'url-erro': {
    grupo: 'app', titulo: 'Erro de URL ou "resposta não veio em JSON"',
    regra: 'A URL tem que ser a da implantação do App da Web e terminar em /exec.',
    passos: [
      'No Apps Script: Implantar > Gerenciar implantações. Copie a URL do App da Web.',
      'Confira se "Quem pode acessar" está como "Qualquer pessoa". Sem isso o Google pede login e o app não consegue ler.',
      'Mudou o código do Apps Script? Em Gerenciar implantações, edite a implantação e escolha "Nova versão". Assim a URL continua a mesma.',
    ],
  },
  'planilha-quebrou': {
    grupo: 'app', titulo: 'Apaguei ou estraguei algo na planilha',
    regra: 'O Google guarda todas as versões. Dá para voltar.',
    passos: [
      'Na planilha: Arquivo > Histórico de versões > Ver histórico de versões.',
      'Escolha uma versão de antes do problema e toque em "Restaurar esta versão".',
      'Não apague nem renomeie abas e não mude a ordem das colunas: o app depende delas.',
      'Fórmula quebrada? Peça ao Claude para conferir e consertar a planilha.',
    ],
  },
  'foto-erro': {
    grupo: 'app', titulo: 'A foto não envia',
    regra: 'Foto precisa de internet e de permissão do Drive.',
    passos: [
      'Confira a conexão. Foto não entra na fila offline.',
      'Na primeira vez, rode a função testarInstalacao no Apps Script para autorizar o acesso ao Drive.',
      'As fotos ficam na pasta "Plano 2027 - Fotos" do seu Drive, visíveis só para você.',
    ],
  },
  'pedir-claude': {
    grupo: 'app', titulo: 'Como pedir mudanças ao Claude',
    regra: 'Diga o que quer mudar e cole o resumo do app.',
    passos: [
      'Em Mais, toque em "Copiar resumo para o Claude" e cole na conversa.',
      'Exemplos de pedido: "mude a meta de calorias de março para 1.950", "troque o desafio da semana", "adicione um campo de humor no diário", "o orçamento real é R$ 600".',
      'Mudança só na planilha (metas, desafios, itens) aparece no app na hora, depois de "Atualizar dados".',
      'Mudança no app (telas, campos): edite os arquivos e envie para o GitHub. O guia do projeto explica.',
    ],
  },
};
