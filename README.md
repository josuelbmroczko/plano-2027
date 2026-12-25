# Plano 2027: app de celular

App (PWA) para o plano de emagrecimento. Os dados ficam na planilha **Plano de Emagrecimento 2027** do seu Google Drive, e as fotos ficam numa pasta privada do Drive.

O que o app faz:

- **Hoje:** mostra o dia como o caminho do sol, de acordar a dormir, e diz qual é a próxima coisa a fazer. Refeição, água, peso, passos e treino são registrados com um toque, com opção de desfazer.
- **Como está seu dia:** normal, corrido, cansado ou festa. O modo muda o treino, as dicas e os avisos daquele dia.
- **Jogo:** cada hábito do dia vale metros em uma montanha. São 3 missões por dia, baú com achados para colecionar, dias seguidos, medalhas e uma disputa de segunda a domingo.
- **Amigos:** cada um entra com o próprio usuário e senha, pelo celular ou computador, e joga contra as próprias metas. Todos veem só metros e conquistas uns dos outros.
- **O que mudou:** histórico dos registros, das mudanças de rotina e dos ajustes de horário que o app fez sozinho.
- **Meu dia e avisos:** seus horários e quais avisos quer receber. Depois de 4 registros, os avisos passam a seguir o horário em que você realmente come e se pesa.
- **Alimentos:** tabela nutricional com 459 alimentos da TACO e alguns itens de rótulo. Busca, porção em gramas ou medida caseira, calorias, proteína, carboidrato, gordura e fibra. Você cadastra os seus pelo rótulo.
- **Montar prato:** monte até três pratos de teste, veja se cabem na refeição, aceite o ajuste sugerido, compare lado a lado e some no dia.
- **Evolução do físico:** em Mais > Fotos, cada foto de corpo pode ser enviada ao Claude com o pedido pronto (primeira, anterior e atual). A resposta fica guardada na coluna Análise da aba Fotos.
- **Água:** o aviso diz quanto beber, no intervalo que você escolher, e o botão registra a mesma quantidade.
- **Progresso:** mostra a média de 7 dias, quanto perdeu, o IMC, um gráfico de média contra meta, o resultado mês a mês e as medidas.
- **Mercado:** registra compras e mostra o preço por kg e o custo por 100 g de proteína. Compara com o menor preço que você já pagou, sugere a troca mais barata, acompanha o orçamento do mês e diz onde economizar.
- **Fim de semana:** banco de calorias (seg a qui guarda 150 kcal, sáb e dom ganha 300), contador de doses com limite e botões rápidos de cerveja, cachaça e petisco. Os números ficam na aba "Fim de Semana" da planilha.
- **Fotos:** envia fotos para o Drive, que continuam privadas, e mostra a galeria e o "antes e agora".
- **Mais:** desafios, plano do ano, **ajuda e regras** para quando algo sai do plano, resumo para mandar ao Claude e configurações.
- Funciona sem internet. O que você salvar offline entra numa fila e é enviado quando a conexão voltar. Fotos precisam de internet.

Sem a planilha conectada, o app abre em **modo demonstração**, com dados de exemplo salvos só no aparelho.

### Regras do jogo que protegem a saúde

Peso perdido não vale metros. Comer menos que 80% da meta também não, e passar da meta de água ou de passos não rende nada a mais. Amigos menores de 18 anos ou com IMC abaixo de 22 só recebem metas de hábito, sem déficit de calorias.

---

## Passo 1: planilha (Apps Script)

**Já usava a versão 2?** Publique o site primeiro. Depois faça o item 2 e, no lugar do 6, vá em **Implantar > Gerenciar implantações > editar > Nova versão**. Até lá o app segue funcionando, só sem a aba Jogo.

**Já usava a versão 1?** Faça só os itens 2, 4 e 5 e, no lugar do 6, vá em **Implantar > Gerenciar implantações > editar > Nova versão**. A URL continua a mesma.

1. Abra a planilha no computador e vá em **Extensões > Apps Script**.
2. Em `Código.gs`, apague tudo, cole [`apps-script/Code.gs`](apps-script/Code.gs) e salve.
3. Na engrenagem (**Configurações do projeto**), marque **Mostrar o arquivo de manifesto** e troque o conteúdo de `appsscript.json` pelo de [`apps-script/appsscript.json`](apps-script/appsscript.json). Em **Propriedades do script**, crie `API_TOKEN` com um valor longo. Para gerar:

   ```powershell
   -join ((48..57)+(65..90)+(97..122) | Get-Random -Count 40 | ForEach-Object {[char]$_})
   ```

4. No editor, escolha a função **`testarInstalacao`** e clique em **Executar**.
5. Autorize: sua conta, **Avançado > Acessar (não seguro)**, **Permitir**. A versão 2 pede duas permissões novas: criar gatilhos e acessar a internet, usadas só para os avisos.
6. **Implantar > Nova implantação > App da Web**, executar como **Eu**, acesso para **Qualquer pessoa**. Copie a URL que termina em `/exec`.

## Passo 2: variáveis na Vercel

Gere as duas chaves dos avisos, de dentro desta pasta:

```powershell
npm run chaves
```

Na Vercel, em **Settings > Environment Variables**, crie:

| Nome | Valor |
|---|---|
| `SHEETS_URL` | a URL do passo 1, terminada em `/exec` |
| `SHEETS_TOKEN` | o mesmo valor de `API_TOKEN` |
| `APP_SENHA` | uma senha sua, com 10 caracteres ou mais. É a que você digita no celular |
| `VAPID_PUBLIC_KEY` | "Public Key" do comando acima |
| `VAPID_PRIVATE_KEY` | "Private Key" do comando acima |
| `SHEETS_LINK` | opcional: link da planilha, para o atalho no menu Mais |

Depois **publique de novo**: variável nova só vale na próxima publicação. Não troque as chaves VAPID depois, senão cada aparelho terá que ligar os avisos outra vez.

## Passo 3: no celular

1. Abra o endereço da Vercel e digite a `APP_SENHA`. O aparelho fica conectado por 6 meses.
2. Instale: no **Android (Chrome)**, menu ⋮ > Instalar app. No **iPhone (Safari)**, Compartilhar > Adicionar à Tela de Início (iOS 16.4 ou mais novo).
3. No app instalado, vá em **Mais > Meu dia e avisos**, ajuste os horários e toque em **Ligar avisos**. Use **Mandar um aviso de teste** para conferir.

## Passo 4: chamar os amigos

1. Em **Jogo**, toque em **Convidar amigo** e mande o link. Ele vale 7 dias e funciona uma vez.
2. A pessoa escolhe nome, usuário e senha, informa altura, peso e idade, e o app calcula as metas dela.
3. Esqueceu a senha? No fim da tela Jogo, toque em **Nova senha** e mande o link novo.

**Não compartilhe a planilha com os amigos.** Os registros de todos ficam nela, inclusive o peso, e quem abre a planilha vê tudo. O convite avisa isso antes de a pessoa criar a conta.

### Como os avisos funcionam

O cron grátis da Vercel só roda uma vez por dia. Por isso, quem marca a hora é um gatilho do Apps Script, a cada 15 minutos: ele manda os dados do dia para `/api/avisos`, que escolhe o que está na hora e envia. O gatilho é criado sozinho quando você liga os avisos. O que já foi registrado não vira aviso, e os textos não mostram peso, porque aparecem na tela bloqueada.

---

## Quando algo der errado

Toda mensagem de erro do app tem um link **"O que fazer"**. Os casos mais comuns:

| Problema | Solução |
|---|---|
| "Token inválido" | `SHEETS_TOKEN` na Vercel tem que ser igual ao `API_TOKEN` do Apps Script. |
| "Ação desconhecida" ou "Code.gs antigo" | Cole o `Code.gs` novo e publique uma **nova versão** da implantação. |
| Os avisos não chegam | No Apps Script, em **Acionadores**, veja se `dispararAvisos` existe e se mostra erro. Confira também a economia de bateria do celular. |
| "Resposta não veio em JSON" | A URL precisa terminar em `/exec`, e o acesso tem que estar em "Qualquer pessoa". |
| "A aba X não existe" | Alguém renomeou ou apagou uma aba. Volte o nome ou use Arquivo > Histórico de versões. |
| Mudei o Code.gs e nada mudou | Em Implantar > Gerenciar implantações, edite a implantação e escolha **Nova versão**. A URL continua a mesma. |
| Estraguei a planilha | Arquivo > Histórico de versões > restaure uma versão anterior. |

O app cria sozinho as abas **Jogadores** (contas; as senhas ficam protegidas e ninguém consegue ler), **Diário Amigos**, **Dados Amigos**, **Jogo** (horários e marcas do dia) e **Histórico**.

As abas **Alimentos** e **Pratos** são criadas pelo app no primeiro cadastro. Pode editar e incluir linhas direto nelas; os valores de Alimentos são por 100 g.

**Não renomeie as abas nem mude a ordem das colunas.** O app depende delas. Pode adicionar linhas na aba Itens, por exemplo trocas novas.

## Pedindo ajustes ao Claude

Em **Mais > Copiar resumo para o Claude**, o app copia seus números da semana. Cole na conversa e diga o que quer mudar.

- **Mudanças na planilha** (metas, calorias, desafios, itens e trocas): aparecem no app depois de "Atualizar dados". Não precisa publicar de novo.
- **Mudanças no app** (telas, campos, regras): edite os arquivos desta pasta e envie para o GitHub. A Vercel publica sozinha. Se mudar o `Code.gs`, cole o arquivo de novo no Apps Script e publique uma **nova versão** da implantação.

## Arquivos

```
index.html             tela base
css/app.css            visual (tema claro e escuro)
js/app.js              telas e botões
js/hoje.js             céu do dia, medidores e folhas de registro
js/jogo.js             regras do jogo: metros, missões, baú, placar e medalhas (app e servidor)
js/amigo.js            metas e dados das contas dos amigos (app e servidor)
js/trilha.js           telas do jogo, convite e perfil
js/rotina.js           horários, hábitos, próxima ação e avisos (app e servidor)
js/taco.js             tabela TACO, 4ª edição, NEPA/Unicamp (fonte citada, como ela pede)
js/alimentos.js        busca, contas do prato e ajuste sugerido
js/fisico.js           evolução do físico por fotos
js/prato.js            telas da tabela e do montador
js/avisos.js           liga e desliga os avisos no aparelho
js/efeitos.js          animações
js/rules.js            alertas, metas, preços, orçamento e trocas
js/help.js             textos da Ajuda e regras
js/api.js              conversa com a planilha, fila offline e modo demonstração
js/data.js             dados de exemplo do modo demonstração
js/util.js             datas e números no formato brasileiro
sw.js                  funcionamento offline
manifest.webmanifest   instalação como app
api/                   funções da Vercel: login, contas, ponte com a planilha e avisos
apps-script/           código da API que fica dentro da planilha
```

Para testar no computador:

```powershell
npm run dev
```

Depois abra http://localhost:8790. Sem um arquivo `.env`, ele abre com dados de exemplo; para usar a planilha, copie `.env.example` para `.env` e preencha. Os testes rodam com `npm test`.
