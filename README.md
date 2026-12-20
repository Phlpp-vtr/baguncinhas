<h1 align="center">BAGUNCINHAS</h1>

<p align="center">App gratuito para jogar <b>Path of Exile 2</b> com a galera, em português e inglês.</p>

<p align="center"><b><a href="https://github.com/Phlpp-vtr/baguncinhas/releases/latest">Baixar a última versão</a></b> · <a href="#indicar-uma-build">Indicar uma build</a> · <a href="#helicóptero">Helicóptero</a></p>

> Na primeira vez, o Windows pode avisar "aplicativo não reconhecido". Clique em **Mais informações → Executar assim mesmo**: o app ainda não tem certificado de assinatura.

## O que tem

- **Helicóptero:** câmera mais alta, minimapa revelado e menos poluição na tela, que o app baixa, atualiza e abre. Com passo a passo e explicação de cada função. **Fora das regras da GGG** (veja abaixo).
- **Builds:** dicas de build indicadas pelos amigos, que aparecem para todo mundo que usa o app.
- **Campanha, HUD e layouts das áreas:** passo a passo dos atos com cronômetro e o mapa da área por cima do jogo.
- **Price check (Ctrl+D), comparar item e Upgrader:** preços do trade e upgrades para a sua build do Path of Building 2.
- **Regex (F6), mapas, filtro de itens, preços no baú (F7), árvore da build, gemas e runas, craft, economia, castelos, serviços e ferramentas.**

## Helicóptero

O Helicóptero usa um programa externo de código aberto que **altera os arquivos do jogo** (créditos em [NOTICE.md](NOTICE.md)). Os Termos de Uso da GGG proíbem isso, e algumas funções
(minimapa revelado, ícones de monstros) dão vantagem. **Quem usa pode ter a conta suspensa ou banida.**

- Ao abrir a aba, o app avisa e só continua se você aceitar. O aviso volta a cada vez que o app é aberto.
- O app **não esconde** nada da GGG. Sem usar a aba, o resto do BAGUNCINHAS segue as regras ([POLITICAS_GGG.md](docs/POLITICAS_GGG.md)).
- O programa é baixado só da página oficial do GitHub, e o arquivo é conferido pelo SHA-256 antes de abrir.
- Para desfazer: **Restore original** na janela do Helicóptero, ou verificar a integridade dos arquivos na Steam/Epic.

## Indicar uma build

1. No app, aba **Builds**, clique em **Indicar uma build** (ou [abra o formulário aqui](https://github.com/Phlpp-vtr/baguncinhas/issues/new?template=indicar-build.yml)). Precisa de uma conta no GitHub.
2. Preencha nome, classe, skill, resumo e o link (Mobalytics, Maxroll, PoB ou vídeo).
3. O dono do repositório coloca a etiqueta **`aprovada`** na indicação. Uma automação põe a build em [`community/builds.json`](community/builds.json),
   e em poucos minutos ela aparece no app de todo mundo, sem precisar atualizar o app.

## Para desenvolvedores

Requisitos: Node.js 22+.

    npm install
    npm run dev     # app com recarga
    npm test        # testes
    npm run dist    # gera instalador e portátil em release/

## Licença

MIT ([LICENSE](LICENSE)). Licenças de terceiros: [NOTICE.md](NOTICE.md).
Path of Exile é marca da Grinding Gear Games; este projeto não é afiliado à GGG.
