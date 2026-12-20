# Plano 2027: app de celular

App (PWA) para o plano de emagrecimento. Os dados ficam na planilha **Plano de Emagrecimento 2027** do seu Google Drive, e as fotos ficam numa pasta privada do Drive.

O que o app faz:

- **Hoje:** registra peso, calorias, proteína, passos, treino, água, sono e se você seguiu o plano. Mostra a meta do dia, os avisos e o desafio da semana.
- **Progresso:** mostra a média de 7 dias, quanto perdeu, o IMC, um gráfico de média contra meta, o resultado mês a mês e as medidas.
- **Mercado:** registra compras e mostra o preço por kg e o custo por 100 g de proteína. Compara com o menor preço que você já pagou, sugere a troca mais barata, acompanha o orçamento do mês e diz onde economizar.
- **Fim de semana:** banco de calorias (seg a qui guarda 150 kcal, sáb e dom ganha 300), contador de doses com limite e botões rápidos de cerveja, cachaça e petisco. Os números ficam na aba "Fim de Semana" da planilha.
- **Fotos:** envia fotos para o Drive, que continuam privadas, e mostra a galeria e o "antes e agora".
- **Mais:** desafios, plano do ano, **ajuda e regras** para quando algo sai do plano, resumo para mandar ao Claude e configurações.
- Funciona sem internet. O que você salvar offline entra numa fila e é enviado quando a conexão voltar. Fotos precisam de internet.

Sem a planilha conectada, o app abre em **modo demonstração**, com dados de exemplo salvos só no aparelho.

---

## Passo 1: ligar a planilha (Apps Script), uns 10 minutos

1. Abra a planilha **Plano de Emagrecimento 2027** no computador.
2. Vá em **Extensões > Apps Script**.
3. No arquivo `Código.gs`, apague tudo e cole o conteúdo de [`apps-script/Code.gs`](apps-script/Code.gs). Salve com Ctrl+S.
4. Clique na engrenagem (**Configurações do projeto**):
   - Marque **"Mostrar o arquivo de manifesto appsscript.json no editor"**. Volte ao editor, abra `appsscript.json` e troque o conteúdo pelo de [`apps-script/appsscript.json`](apps-script/appsscript.json). Isso deixa o fuso em São Paulo, para as datas não pularem um dia.
   - Em **Propriedades do script**, adicione a propriedade `API_TOKEN` com uma senha longa. Para gerar uma, rode no PowerShell o comando abaixo e copie o resultado:

     ```powershell
     -join ((48..57)+(65..90)+(97..122) | Get-Random -Count 40 | ForEach-Object {[char]$_})
     ```

5. No editor, escolha a função **`testarInstalacao`** e clique em **Executar**. O Google vai pedir autorização: escolha sua conta, depois **Avançado > Acessar (não seguro)** e **Permitir**. O aviso aparece porque o script é seu e não foi verificado pelo Google. No registro deve aparecer "API_TOKEN configurado".
6. Clique em **Implantar > Nova implantação**, tipo **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
7. Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).

> "Qualquer pessoa" significa que a URL funciona sem login do Google. Sem o token, ninguém consegue ler nem gravar nada. Não compartilhe a URL junto com o token.

## Passo 2: publicar na Vercel

Escolha uma das duas formas.

**A) Pela linha de comando**, de dentro desta pasta:

```powershell
npm install -g vercel
```

```powershell
vercel --prod
```

Na primeira vez ele pede login e faz algumas perguntas. Aceite as respostas padrão: não há build, é um site estático.

**B) Pelo GitHub:** suba esta pasta para um repositório e, na Vercel, use **Add New > Project > Import**. Deixe Framework como "Other" e o build vazio.

## Passo 3: no celular

1. Abra o endereço que a Vercel deu, por exemplo `https://plano-2027.vercel.app`.
2. Vá em **Mais > Configurações**, cole a **URL** do passo 1 e o **token**, e toque em **Testar e salvar**.
3. Instale o app:
   - **Android (Chrome):** menu ⋮ > **Instalar app** (ou "Adicionar à tela inicial").
   - **iPhone (Safari):** botão Compartilhar > **Adicionar à Tela de Início**.

---

## Quando algo der errado

Toda mensagem de erro do app tem um link **"O que fazer"**. Os casos mais comuns:

| Problema | Solução |
|---|---|
| "Token inválido" | O token do app tem que ser igual ao `API_TOKEN` do Apps Script. |
| "Resposta não veio em JSON" | A URL precisa terminar em `/exec`, e o acesso tem que estar em "Qualquer pessoa". |
| "A aba X não existe" | Alguém renomeou ou apagou uma aba. Volte o nome ou use Arquivo > Histórico de versões. |
| Mudei o Code.gs e nada mudou | Em Implantar > Gerenciar implantações, edite a implantação e escolha **Nova versão**. A URL continua a mesma. |
| Estraguei a planilha | Arquivo > Histórico de versões > restaure uma versão anterior. |

**Não renomeie as abas nem mude a ordem das colunas.** O app depende delas. Pode adicionar linhas na aba Itens, por exemplo trocas novas.

## Pedindo ajustes ao Claude

Em **Mais > Copiar resumo para o Claude**, o app copia seus números da semana. Cole na conversa e diga o que quer mudar.

- **Mudanças na planilha** (metas, calorias, desafios, itens e trocas): aparecem no app depois de "Atualizar dados". Não precisa publicar de novo.
- **Mudanças no app** (telas, campos, regras): o Claude edita os arquivos desta pasta e você roda `vercel --prod` de novo. Se mudar o `Code.gs`, cole o arquivo de novo no Apps Script e publique uma **nova versão** da implantação.

## Arquivos

```
index.html             tela base
css/app.css            visual (tema claro e escuro)
js/app.js              telas e botões
js/rules.js            alertas, metas, preços, orçamento e trocas
js/help.js             textos da Ajuda e regras
js/api.js              conversa com a planilha, fila offline e modo demonstração
js/data.js             dados de exemplo do modo demonstração
js/util.js             datas e números no formato brasileiro
sw.js                  funcionamento offline
manifest.webmanifest   instalação como app
apps-script/           código da API que fica dentro da planilha
```

Para testar no computador sem publicar:

```powershell
python -m http.server 8790
```

Depois abra http://localhost:8790.
