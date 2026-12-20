// Texts of the Helicóptero screen (PoeRedux kept inside the app). Patch list follows PoeRedux's README.
export type PatchKind = 'visual' | 'info';

export interface PatchInfo {
  readonly id: string;
  readonly icon: string;
  readonly name: string;
  readonly what: string;
  readonly tip: string;
  readonly kind: PatchKind;
  readonly poe2Only?: boolean;
}

interface Step {
  readonly title: string;
  readonly body: string;
}

export interface HelicopterText {
  readonly warnTitle: string;
  readonly warnBody: readonly string[];
  readonly warnBack: string;
  readonly warnAccept: string;
  readonly title: string;
  readonly intro: string;
  readonly ruleBadge: string;
  readonly ruleReview: string;
  readonly statusTitle: string;
  readonly installed: string;
  readonly notInstalled: string;
  readonly latest: string;
  readonly download: string;
  readonly update: string;
  readonly downloading: string;
  readonly open: string;
  readonly running: string;
  readonly whatsNew: string;
  readonly stepsTitle: string;
  readonly steps: readonly Step[];
  readonly gameFileTitle: string;
  readonly gameFileNone: string;
  readonly showInFolder: string;
  readonly patchesTitle: string;
  readonly filterAll: string;
  readonly filterVisual: string;
  readonly filterInfo: string;
  readonly kindVisual: string;
  readonly kindInfo: string;
  readonly poe2Only: string;
  readonly tipLabel: string;
  readonly undoTitle: string;
  readonly undo: readonly string[];
  readonly patchedYes: string;
  readonly patchedNo: string;
  readonly openLogs: string;
  readonly openBackups: string;
  readonly credit: string;
  readonly patches: readonly PatchInfo[];
}

const PATCHES_PT: readonly PatchInfo[] = [
  {
    id: 'camera',
    icon: 'helicopter',
    name: 'Camera (o Helicóptero)',
    what: 'Muda o zoom inicial da câmera (de 1.2 a 10) e tira os movimentos de câmera do próprio jogo.',
    tip: 'Entre 1.6 e 2.0 a tela fica bem maior sem perder detalhe. Acima de 2.4 o jogo pode carregar menos coisas nas bordas.',
    kind: 'info',
  },
  {
    id: 'minimap',
    icon: 'map',
    name: 'Minimap',
    what: 'Mostra o minimapa inteiro desde o começo da área. Dá para mudar a cor e a transparência do limite explorado e do chão.',
    tip: 'Deixe a área não explorada um pouco mais escura para saber por onde você ainda não passou.',
    kind: 'info',
  },
  {
    id: 'colormods',
    icon: 'palette',
    name: 'Color Mods',
    what: 'Pinta os mods de mapas e waystones por grupo: Perigoso, Chato, Bom, Ótimo ou Neutro. A lista vem dos dados do próprio jogo.',
    tip: 'Ponha em Perigoso os mods que matam a sua build e bata o olho antes de rodar o mapa.',
    kind: 'visual',
  },
  {
    id: 'monsters',
    icon: 'skull',
    name: 'Monster Icons',
    what: 'Coloca ícones no minimapa para monstros por raridade, chefes e alguns objetos, como baús de Breach.',
    tip: 'Ligue só raros e chefes: com tudo ligado o minimapa vira confete.',
    kind: 'info',
  },
  {
    id: 'uniques',
    icon: 'gem',
    name: 'Unique Items',
    what: 'Mostra no minimapa o nome e um ícone dos únicos que você escolher, até alguém pegar.',
    tip: 'Marque só os únicos que valem algo na liga atual.',
    kind: 'info',
  },
  {
    id: 'atlas',
    icon: 'compass',
    name: 'Atlas Fog',
    what: 'Tira a névoa que esconde o Atlas.',
    tip: 'Ajuda a planejar o caminho até as torres e os chefes do Atlas.',
    kind: 'info',
    poe2Only: true,
  },
  {
    id: 'lifebars',
    icon: 'heart',
    name: 'Monster Life Bars',
    what: 'Mostra a barra de vida em cima de todos os monstros.',
    tip: 'Bom para saber se vale a pena gastar tempo num raro.',
    kind: 'info',
  },
  {
    id: 'environment',
    icon: 'snowflake',
    name: 'Environment',
    what: 'Desliga névoa, chuva, nuvens e outras camadas de clima, cada uma com seu botão.',
    tip: 'Deixa a tela mais limpa e ajuda PCs mais fracos.',
    kind: 'visual',
  },
  {
    id: 'light',
    icon: 'bulb',
    name: 'Light',
    what: 'Desliga a luz do sol e da lua, a luz em volta do personagem, os reflexos e a luz rebatida.',
    tip: 'Ganha FPS, mas algumas áreas ficam bem escuras. Teste antes.',
    kind: 'visual',
  },
  {
    id: 'shadows',
    icon: 'moon',
    name: 'Shadows',
    what: 'Desliga as sombras.',
    tip: 'Um dos que mais ajudam o FPS.',
    kind: 'visual',
  },
  {
    id: 'filters',
    icon: 'sliders',
    name: 'Screen Filters',
    what: 'Tira as bordas escuras, o desfoque do fundo e a tela acinzentada.',
    tip: 'Deixa a tela mais nítida nas lutas contra chefes.',
    kind: 'visual',
  },
  {
    id: 'delirium',
    icon: 'drop',
    name: 'Delirium',
    what: 'Remove a névoa e as cinzas do Delirium, inclusive a segunda camada de névoa do PoE 2.',
    tip: 'Sem a névoa, fica bem mais fácil ver os monstros no Delirium.',
    kind: 'visual',
  },
  {
    id: 'corpses',
    icon: 'trash',
    name: 'Corpses',
    what: 'Faz os corpos sumirem um segundo depois que o monstro morre.',
    tip: 'Útil quando a tela lota de corpos e você perde o loot de vista.',
    kind: 'visual',
  },
  {
    id: 'effects',
    icon: 'spark',
    name: 'Particles, Effects e Microtransactions',
    what: 'Tira partículas, efeitos de skills, buffs e efeitos da loja. Mecânicas de chefe, chão perigoso, portais e waypoints são mantidos.',
    tip: 'Se algum aviso de chefe sumir, coloque a pasta dele na lista de pastas mantidas.',
    kind: 'visual',
  },
  {
    id: 'loading',
    icon: 'hourglass',
    name: 'Loading Screen',
    what: 'Esconde a imagem, a dica e o nome da área na tela de carregamento.',
    tip: 'Só estético.',
    kind: 'visual',
  },
  {
    id: 'black',
    icon: 'window',
    name: 'Black Screen',
    what: 'Deixa a tela do jogo preta. É experimental.',
    tip: 'Só para testes; deixe desligado no dia a dia.',
    kind: 'visual',
  },
];

const PATCHES_EN_TEXT: Readonly<Record<string, Pick<PatchInfo, 'what' | 'tip'>>> = {
  camera: {
    what: "Sets the starting camera zoom (1.2 to 10) and removes the game's own camera moves.",
    tip: 'Between 1.6 and 2.0 you see much more without losing detail. Above 2.4 the game may load less at the edges.',
  },
  minimap: {
    what: 'Shows the whole minimap from the start of the area. The explored boundary and floor colors and opacity can be changed.',
    tip: 'Make unexplored parts a bit darker to see where you have not been yet.',
  },
  colormods: {
    what: "Colors map and waystone mods by group: Dangerous, Annoying, Good, Great or Neutral. The list comes from the game's own data.",
    tip: 'Put the mods that kill your build in Dangerous and glance before running the map.',
  },
  monsters: {
    what: 'Adds minimap icons for monsters by rarity, bosses and some objects, like Breach chests.',
    tip: 'Turn on only rares and bosses: with everything on, the minimap turns into confetti.',
  },
  uniques: {
    what: 'Shows the name and an icon of the uniques you choose on the minimap until someone picks them up.',
    tip: 'Mark only the uniques worth something this league.',
  },
  atlas: {
    what: 'Removes the fog that hides the Atlas.',
    tip: 'Helps plan the path to Atlas towers and bosses.',
  },
  lifebars: {
    what: 'Shows a life bar over every monster.',
    tip: 'Good to know whether a rare is worth the time.',
  },
  environment: {
    what: 'Turns off fog, rain, clouds and other weather layers, each with its own switch.',
    tip: 'Cleaner screen, and it helps weaker PCs.',
  },
  light: {
    what: 'Turns off sun and moon light, the light around your character, reflections and bounced light.',
    tip: 'More FPS, but some areas get very dark. Test first.',
  },
  shadows: { what: 'Turns off shadows.', tip: 'One of the biggest FPS helpers.' },
  filters: {
    what: 'Removes dark screen edges, background blur and gray-out.',
    tip: 'Sharper screen in boss fights.',
  },
  delirium: {
    what: 'Removes Delirium fog and ash, including the second fog layer in PoE 2.',
    tip: 'Without the fog, monsters in Delirium are much easier to see.',
  },
  corpses: {
    what: 'Makes bodies vanish a second after monsters die.',
    tip: 'Useful when the screen fills with bodies and you lose sight of loot.',
  },
  effects: {
    what: 'Removes particle, skill, buff and shop effects. Boss mechanics, dangerous ground, portals and waypoints are kept.',
    tip: 'If a boss warning disappears, add its folder to the kept folders list.',
  },
  loading: { what: 'Hides the loading screen picture, tip and area name.', tip: 'Cosmetic only.' },
  black: {
    what: 'Makes the game screen black. Experimental.',
    tip: 'For testing only; keep it off day to day.',
  },
};

const PT: HelicopterText = {
  warnTitle: 'Atenção: isso infringe as regras da GGG',
  warnBody: [
    'O Helicóptero usa o PoeRedux, um programa que altera os arquivos do Path of Exile para mudar o zoom da câmera, revelar o minimapa, mostrar ícones de monstros e tirar efeitos visuais.',
    'Os termos de uso da Grinding Gear Games proíbem modificar os arquivos do jogo. Algumas funções, como revelar o mapa e mostrar monstros, dão vantagem no jogo. Quem usa pode ter a conta suspensa ou banida.',
    'O BAGUNCINHAS não esconde nada disso da GGG. O resto do app continua seguindo as regras: só o Helicóptero mexe nos arquivos do jogo.',
  ],
  warnBack: 'Voltar',
  warnAccept: 'Entendo o risco e quero continuar',
  title: 'Helicóptero',
  intro:
    'Câmera mais alta, minimapa revelado e menos poluição na tela, tudo pelo Helicóptero, que o BAGUNCINHAS baixa, atualiza e abre para você.',
  ruleBadge: 'Fora das regras da GGG: use por sua conta e risco',
  ruleReview: 'Ver o aviso de novo',
  statusTitle: 'Helicóptero no BAGUNCINHAS',
  installed: 'Versão instalada',
  notInstalled: 'Ainda não baixado',
  latest: 'Versão mais nova',
  download: 'Baixar o Helicóptero',
  update: 'Atualizar',
  downloading: 'Baixando…',
  open: 'Abrir o Helicóptero',
  running: 'O Helicóptero está aberto. Use a janela que abriu.',
  whatsNew: 'Novidades desta versão',
  stepsTitle: 'Como usar, passo a passo',
  steps: [
    {
      title: 'Feche o jogo',
      body: 'O Helicóptero só consegue mexer nos arquivos com o Path of Exile fechado.',
    },
    {
      title: 'Abra o Helicóptero',
      body: 'Clique em "Abrir o Helicóptero". Na primeira vez o BAGUNCINHAS baixa a versão oficial e confere o arquivo (SHA-256) antes de abrir.',
    },
    {
      title: 'Escolha o jogo e o arquivo',
      body: 'Lá em cima, escolha PoE 2. Em Browse, aponte o arquivo do jogo: Content.ggpk no cliente da GGG, ou Bundles2\\_.index.bin na Steam ou na Epic. Abaixo aparece onde o BAGUNCINHAS achou o seu.',
    },
    {
      title: 'Ligue o que quiser e clique em Apply',
      body: 'Clique num patch para ver as opções à direita; o botão liga ou desliga. Para o "helicóptero" de verdade, ligue Camera e escolha um zoom entre 1.6 e 2.4.',
    },
    {
      title: 'Abra o jogo',
      body: 'Pronto. Depois de cada atualização do Path of Exile, abra o Helicóptero e clique em Apply de novo: a atualização apaga os patches.',
    },
  ],
  gameFileTitle: 'Arquivo do jogo encontrado',
  gameFileNone:
    'Não achei o jogo nas pastas de costume. Na janela do Helicóptero, use Browse e procure a pasta onde o Path of Exile 2 está instalado.',
  showInFolder: 'Mostrar na pasta',
  patchesTitle: 'O que cada função faz',
  filterAll: 'Todas',
  filterVisual: 'Só visual',
  filterInfo: 'Dá informação extra',
  kindVisual: 'Visual',
  kindInfo: 'Informação extra',
  poe2Only: 'Só PoE 2',
  tipLabel: 'Dica',
  undoTitle: 'Como desfazer',
  undo: [
    'Na janela do Helicóptero, clique em "Restore original": ele devolve os arquivos originais e apaga o backup.',
    'Não apague o backup com patches aplicados, senão o Restore não consegue desfazer.',
    'Se algo der errado: na Steam, Propriedades › Arquivos instalados › Verificar integridade. No cliente da GGG, rode o PackCheck.exe da pasta do jogo.',
  ],
  patchedYes: 'O Helicóptero tem patches aplicados no PoE 2 (existe backup).',
  patchedNo: 'Nenhum patch aplicado no PoE 2 agora.',
  openLogs: 'Abrir os logs',
  openBackups: 'Abrir os backups',
  credit:
    'PoeRedux é de Gineticus (licença MIT). O BAGUNCINHAS só baixa a versão oficial do GitHub e abre o programa.',
  patches: PATCHES_PT,
};

const EN: HelicopterText = {
  warnTitle: "Warning: this breaks GGG's rules",
  warnBody: [
    'The Helicopter uses PoeRedux, a program that edits the Path of Exile files to change the camera zoom, reveal the minimap, show monster icons and remove visual effects.',
    "Grinding Gear Games' terms of use forbid modifying the game files. Some features, like revealing the map and showing monsters, give an in-game advantage. Players who use it may have their account suspended or banned.",
    'BAGUNCINHAS does not hide any of this from GGG. The rest of the app keeps following the rules: only the Helicopter touches the game files.',
  ],
  warnBack: 'Go back',
  warnAccept: 'I understand the risk and want to continue',
  title: 'Helicopter',
  intro:
    'Higher camera, revealed minimap and a cleaner screen, all through the Helicopter, which BAGUNCINHAS downloads, updates and opens for you.',
  ruleBadge: "Outside GGG's rules: use at your own risk",
  ruleReview: 'See the warning again',
  statusTitle: 'Helicopter in BAGUNCINHAS',
  installed: 'Installed version',
  notInstalled: 'Not downloaded yet',
  latest: 'Latest version',
  download: 'Download the Helicopter',
  update: 'Update',
  downloading: 'Downloading…',
  open: 'Open the Helicopter',
  running: 'The Helicopter is open. Use the window that opened.',
  whatsNew: "What's new in this version",
  stepsTitle: 'How to use it, step by step',
  steps: [
    {
      title: 'Close the game',
      body: 'The Helicopter can only change the files while Path of Exile is closed.',
    },
    {
      title: 'Open the Helicopter',
      body: 'Click "Open the Helicopter". The first time, BAGUNCINHAS downloads the official release and checks the file (SHA-256) before opening it.',
    },
    {
      title: 'Pick the game and the file',
      body: 'At the top, pick PoE 2. With Browse, point to the game file: Content.ggpk for the GGG client, or Bundles2\\_.index.bin on Steam or Epic. Below you can see where BAGUNCINHAS found yours.',
    },
    {
      title: 'Turn on what you want and click Apply',
      body: 'Click a patch to see its settings on the right; the switch turns it on or off. For the real "helicopter", turn on Camera and pick a zoom between 1.6 and 2.4.',
    },
    {
      title: 'Open the game',
      body: 'Done. After every Path of Exile update, open the Helicopter and click Apply again: the update wipes the patches.',
    },
  ],
  gameFileTitle: 'Game file found',
  gameFileNone:
    'I could not find the game in the usual folders. In the Helicopter window, use Browse and look for the folder where Path of Exile 2 is installed.',
  showInFolder: 'Show in folder',
  patchesTitle: 'What each feature does',
  filterAll: 'All',
  filterVisual: 'Visual only',
  filterInfo: 'Gives extra info',
  kindVisual: 'Visual',
  kindInfo: 'Extra info',
  poe2Only: 'PoE 2 only',
  tipLabel: 'Tip',
  undoTitle: 'How to undo',
  undo: [
    'In the Helicopter window, click "Restore original": it puts the original files back and deletes the backup.',
    'Do not delete the backup while patches are applied, or Restore cannot undo them.',
    "If something goes wrong: on Steam, Properties › Installed Files › Verify integrity. In GGG's client, run PackCheck.exe from the game folder.",
  ],
  patchedYes: 'The Helicopter has patches applied to PoE 2 (a backup exists).',
  patchedNo: 'No patches applied to PoE 2 right now.',
  openLogs: 'Open the logs',
  openBackups: 'Open the backups',
  credit:
    'PoeRedux is by Gineticus (MIT license). BAGUNCINHAS only downloads the official GitHub release and opens it.',
  patches: PATCHES_PT.map((p) => ({ ...p, ...PATCHES_EN_TEXT[p.id] })),
};

export const helicopterText = (lang: string): HelicopterText => (lang === 'en' ? EN : PT);
