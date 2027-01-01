# Mythic Origins

Jogo de criaturas e ilhas para o Telegram Mini App, com interface em 16 idiomas. O projeto inclui o código-fonte React e TypeScript, a renderização em Canvas 2.5D, as artes e os sons, o Worker de autenticação e jogo, o esquema Cloudflare D1 e os testes.

## Jogar no computador

Use Node.js 24 e npm. Execute na raiz do repositório.

```sh
npm ci
npm run dev
```

Abra [a ilha](http://127.0.0.1:4174/), [o habitat do Bamboo](http://127.0.0.1:4174/?bamboo=1), [a incubadora](http://127.0.0.1:4174/?incubadora=1), [o mercado](http://127.0.0.1:4174/?mercado=1) ou [a Academia](http://127.0.0.1:4174/?academia=1). A prévia recompila o cliente e recarrega a página quando recebe mudanças em `app/` e `game/`. Para mudanças no servidor ou na geração de texturas, reinicie o comando.

A prévia local aceita `localhost` e `127.0.0.1`. Para reproduzir o ambiente do Lovable, execute `npm run dev -- --port 8080`. Nessa porta o servidor escuta em `0.0.0.0` para receber a conexão do proxy. Nas outras portas ele usa `127.0.0.1` por padrão. Os argumentos `--host` e `--port` têm prioridade sobre as variáveis `HOST` e `PORT`. Use `--host 127.0.0.1` para limitar o acesso ao próprio computador mesmo na porta 8080.

O servidor reconhece o endereço HTTPS da prévia do projeto vinculado. Para outro proxy, defina `PREVIEW_ORIGIN` com a origem completa, por exemplo `https://preview.example.org`. O servidor local usa uma conta de desenvolvimento compartilhada com uma chave efêmera e grava o progresso em `preview.sqlite`, ignorado pelo Git. Use apenas em ambientes de teste confiáveis. O Worker distribuído mantém a autenticação do Telegram e não inclui esse servidor local.

## Compilação e validação

- `npm run build` gera o cliente em `dist/public` e o servidor em `dist/worker.mjs`.
- `npm test` verifica o TypeScript, compila, executa os testes de regras e de artes e chama o Worker com sessões assinadas de teste em SQLite temporário.
- `app/` contém as telas e os controles. O motor, as regras e as animações ficam em `game/`, os arquivos visuais e os sons em `public/art/`.
- `server/worker.ts` valida a assinatura e as transações. Os saldos, os ovos e as batalhas ficam no banco.

## Idiomas e desempenho

Abra **Configurações → Idioma** ou use `?idioma=1`. Novas contas começam em inglês. A escolha fica no registro do jogador no servidor. Preferências antigas de português e inglês continuam válidas.

O jogo inclui inglês, português do Brasil, espanhol, russo, francês, alemão, italiano, turco, árabe, hindi, indonésio, vietnamita, tailandês, japonês, coreano e chinês simplificado. Os nomes próprios e os identificadores de jogo permanecem iguais. O árabe usa leitura da direita para a esquerda.

As mensagens em português são as chaves de tradução. Ao adicionar um texto, use `tr()` na apresentação e atualize os catálogos em `game/locales`. O inglês é o idioma de reserva. Os demais pacotes de idioma são carregados sob demanda. Rode `node --test tests/i18n.test.mjs` para conferir as chaves e os números das regras.

**Configurações → Gráficos** permite ajustar qualidade e efeitos. O parâmetro `?leve=1` ativa o perfil mínimo, 15 FPS e economia extrema de dados neste dispositivo. O build gera variantes de textura a partir dos originais. O cache de arte não guarda dados das contas.

Após o build, `node scripts/slow.mjs` mede a transferência local de uma amostra de arquivos iniciais, incluindo código, estilos e imagens menores, com quatro perfis de rede. Também verifica a repetição de uma requisição interrompida com a mesma chave. O tempo total até a ilha ficar jogável depende ainda da rede, do servidor e do aparelho.

## Configurar o bot de homologação

1. Execute `npm run build`. Autentique o Wrangler na sua conta Cloudflare.
2. Em uma instalação nova, crie o banco com `npx wrangler d1 create mythic-origins`. Em uma atualização, use o banco existente e faça uma cópia de segurança.
3. Substitua o marcador de `database_id` em `wrangler.jsonc` pelo identificador do banco. Confira o nome e o vínculo `DB`.
4. Aplique as tabelas e índices com `npx wrangler d1 execute mythic-origins --remote --file=schema.sql`.
5. Guarde o segredo com `npx wrangler secret put TELEGRAM_BOT_TOKEN`. Nunca grave o token no código ou na pasta pública. Se o Worker já existe e o bot é o mesmo, mantenha o segredo.
6. Publique com `npx wrangler deploy` e configure o endereço HTTPS como Mini App do bot de homologação. Somente uma sessão válida do Telegram acessa o jogo no Worker. Teste a autenticação no celular antes de liberar o acesso.

O repositório não inclui uma rotina de publicação automática. Um push não configura o bot nem transfere os dados da prévia privada.

## Jogabilidade

A Ilha da Aurora começa com Bamboo e Pyro. Toque no retrato para abrir o perfil. O mapa do Arquipélago permite ampliar a Aurora. As demais ilhas estão seladas. O Vale dos Ventos continua disponível como cenário isolado de teste na verificação do servidor.

O núcleo tem 40 × 40 células. Com os quatro setores e a remoção das 16 rochas, há 3.500 células úteis. A vila usa 446 para as estruturas mais 148 para caminhos. Os habitats usam animação esquelética 2,5D com 72 configurações de articulações. A passada acompanha a distância percorrida. Só os alados se afastam do solo. A câmera e o jogo são renderizados em tempo real.

## Academia de Guardiões

Acesse pelo retrato de Aurelion ou use ?academia=1. As 15 etapas da trilha avançam durante o jogo. Os capítulos liberam 10 alimentos cada. A graduação libera o título Guardião do Arquipélago. Resgates e preferências permanecem no estado da ilha quando o jogador reinicia a trilha. Os exercícios de Praticar usam uma cópia descartável com tempo acelerado e sem chamadas à API.

Use ?arquiteto=1 para abrir a oficina. A Visão do Reino combina propostas de construção com os planos da sessão. A confirmação individual valida os recursos e a posição no servidor. A meta de oito habitats grandes do plano mantém o teto geral de 32 habitats na ilha.

Os atalhos ?perfil=1, ?arquipelago=1, ?expedicoes=1 e ?codex=1 abrem diretamente cada ambiente. As viagens usam o relógio do servidor. Espécies, formas e ovos preservam os índices das coleções anteriores.

## Atualização da ilha, santuário e arena

Toque em uma construção para abrir o menu ilustrado. A melhoria compara o nível atual com o próximo. As torres aparecem no cenário depois da confirmação. Um toque em uma moeda coleta a produção, e um toque no morador abre os cuidados.

Em Monstros, escolha Cruzar. Se for necessário, construa o Santuário da Origem. Escolha duas espécies alojadas diferentes, fora de expedições. É possível alimentar cada uma até o nível 6 sem sair do santuário. O cruzamento custa 60 de ouro, forma um ovo em 15 segundos e usa uma das quatro vagas da fila. Depois disso, escolha um ninho, toque em Incubar e, ao término, em Nascer. Escolha um habitat com espaço e elemento compatível. O resultado é sorteado no servidor pelas probabilidades apresentadas.

A arena e as prévias de habilidades usam o atlas casts.webp, com 28 quadros. A apresentação da ação depende do tipo de golpe e do resultado calculado pelo servidor.

## Manter o progresso de uma versão anterior

Antes de publicar o novo Worker, faça backup e aplique schema.sql no mesmo D1. O script usa IF NOT EXISTS para criar as tabelas da arena e seus índices. Preserve o identificador do Worker, o banco, o vínculo DB e o segredo TELEGRAM_BOT_TOKEN. O teste verificar.mjs usa um banco descartável em memória.

## Santuário de nascimento

Toque na incubadora ou abra Monstros e Ovos. O atalho ?incubadora=1 abre a sala da ilha. Cada torre começa com um ninho e pode chegar a quatro. Os níveis 2, 3 e 4 custam 80, 160 e 240 de ouro. A ilha aceita quatro ovos no total, incluindo os que estão em formação. Cada aceleração custa uma gema e encerra só a etapa atual. Os ovos antigos mantêm os prazos e ocupam o primeiro ninho da sua torre.

O nascimento grava o bebê na reserva de Monstros antes da animação. O jogador pode alojá-lo, abrir os cuidados ou sair. A ficha da criatura também permite atribuir um lar depois. O ícone de som controla os efeitos e a música da incubadora. A reprodução de áudio requer um toque no santuário.

## Mercado

Acesse pelo menu ou por ?mercado=1. O servidor define os preços dos 24 ovos. Os 18 pacotes usam apenas recursos do jogo. Uma gema vale 250 de ouro ou 100 de comida. Cinco essências compram uma gema. A oferta diária muda à meia-noite UTC e admite uma compra por ilha. O posicionamento de uma construção só consome ouro na confirmação.

Para configurar pacotes, defina a variável de servidor MARKET_RATES como texto JSON. Cada família usa o prefixo coins, fruit ou jewels seguido do índice de 0 a 5. Use false para pausar uma oferta. Por exemplo, a configuração abaixo ajusta o primeiro pacote de ouro e desativa o primeiro pacote de comida.

```json
{"coins0":{"amount":250,"price":1},"fruit0":false}
```

## Arena

Abra ?arena=1 para formar um trio na Ilha da Aurora. Uma conta precisa de três criaturas alojadas e disponíveis. Registre a defesa a cada temporada. A arena é assíncrona e só oferece adversários inscritos no mesmo território e mês UTC. O servidor normaliza os trios para o nível 6 e controla o combate. O intervalo de revanche é de 15 minutos. A classificação exibe os 100 primeiros, com seis divisões. Ao disputar três ataques no mês, o jogador pode resgatar um brasão e essência na temporada seguinte.

Para homologar o PvP no Telegram, use duas contas autorizadas no mesmo bot, com defesas registradas na mesma ilha. As contas privadas da prévia ficam separadas do bot.
