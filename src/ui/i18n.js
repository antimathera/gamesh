const LANG_KEY = 'antimathera_lang';

let currentLang = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'pt' ? 'pt' : 'en';
  } catch {
    return 'en';
  }
})();

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  currentLang = lang === 'pt' ? 'pt' : 'en';
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch {
    // ignore storage errors
  }
  document.documentElement.lang = currentLang === 'pt' ? 'pt-BR' : 'en';
  return currentLang;
}

const TRANSLATIONS = {
  en: {
    // Menus
    play: 'Play',
    settings: 'Settings',
    worlds: 'Worlds',
    worlds_count: '{count} / {max} saved worlds',
    worlds_empty: 'No saved worlds yet. Create one below!',
    world_name_placeholder: 'New world name (optional)',
    world_limit_placeholder: 'Limit of 3 worlds reached (delete one)',
    create_world: 'Create World',
    back: 'Back',
    resume: 'Resume Game',
    map: 'Map',
    quit_to_menu: 'Quit to Main Menu',
    default_world_name: 'World {n}',

    // Settings
    tab_general: 'General',
    tab_camera: 'Camera',
    tab_video: 'Video',
    sec_gameplay: 'Gameplay',
    sec_viewpoint: 'Viewpoint',
    sec_graphics: 'Graphics & Atmosphere',
    lbl_language: 'Language',
    lang_name: 'English',
    lbl_gamemode: 'Game Mode',
    mode_survival: 'Survival',
    mode_creative: 'Creative',
    mode_spectator: 'Spectator',
    lbl_time: 'Time (Day / Night)',
    time_auto: 'Auto Cycle',
    time_day: 'Day',
    time_night: 'Night',
    lbl_autojump: 'Auto-Jump',
    lbl_touch: 'On-Screen Controls',
    touch_auto: 'Auto',
    touch_on: 'Show',
    touch_off: 'Hide',
    lbl_camera_dist: 'Camera Distance',
    first_person: '1st Person',
    lbl_fov: 'View Distance',
    lbl_lighting: 'Lighting',
    light_low: 'Low',
    light_medium: 'Medium',
    light_high: 'High',
    lbl_clouds: 'Clouds',
    lbl_fog: 'Fog',
    lbl_wind: 'Leaves & Grass Wind',
    lbl_uiscale: 'Interface Size',
    scale_small: 'Small',
    scale_medium: 'Medium',
    scale_large: 'Large',
    on: 'On',
    off: 'Off',
    on_fem: 'On',
    off_fem: 'Off',

    // Inventory & Crafting
    tab_inventory: 'Inventory',
    tab_creative: 'Creative',
    sec_char_armor: 'Character & Armor',
    stat_health: 'Health',
    stat_stamina: 'Stamina',
    stat_defense: 'Defense',
    sec_crafting: 'Pocket Crafting',
    sec_inventory: 'Inventory',
    craft_btn: 'Craft',
    craft_all: 'All',
    armor_helmet: 'Helmet (Armor)',
    armor_chest: 'Chestplate (Armor)',
    armor_gloves: 'Gloves (Armor)',
    armor_boots: 'Boots (Armor)',

    // Map
    compass_n: 'North',
    compass_s: 'South',
    compass_w: 'West',
    compass_e: 'East',
    map_center: 'Center',

    // Modals & Prompts
    delete_world_title: 'Delete World',
    delete_world_msg: 'Are you sure you want to delete "{name}"? This action cannot be undone.',
    cancel: 'Cancel',
    delete_btn: 'Delete',
    loading_world: 'Loading world...',
    controls_prompt_title: 'On-Screen Controls',
    controls_prompt_msg: 'Do you want to play with on-screen controls enabled or hidden?',
    controls_on: 'Controls On',
    controls_off: 'Controls Hidden',
    dont_show_again: 'Do not show this notification again',
  },
  pt: {
    // Menus
    play: 'Jogar',
    settings: 'Configurações',
    worlds: 'Mundos',
    worlds_count: '{count} / {max} mundos salvos',
    worlds_empty: 'Nenhum mundo salvo ainda. Crie um abaixo!',
    world_name_placeholder: 'Nome do novo mundo (opcional)',
    world_limit_placeholder: 'Limite de 3 mundos atingido (exclua um)',
    create_world: 'Criar Mundo',
    back: 'Voltar',
    resume: 'Voltar ao Jogo',
    map: 'Mapa',
    quit_to_menu: 'Sair para o Menu Inicial',
    default_world_name: 'Mundo {n}',

    // Settings
    tab_general: 'Geral',
    tab_camera: 'Câmera',
    tab_video: 'Vídeo',
    sec_gameplay: 'Jogabilidade',
    sec_viewpoint: 'Ponto de Vista',
    sec_graphics: 'Gráficos e Atmosfera',
    lbl_language: 'Idioma',
    lang_name: 'Português',
    lbl_gamemode: 'Modo de Jogo',
    mode_survival: 'Sobrevivência',
    mode_creative: 'Criativo',
    mode_spectator: 'Espectador',
    lbl_time: 'Horário (Dia / Noite)',
    time_auto: 'Ciclo Auto',
    time_day: 'Dia',
    time_night: 'Noite',
    lbl_autojump: 'Pulo Automático',
    lbl_touch: 'Controles na Tela',
    touch_auto: 'Auto',
    touch_on: 'Mostrar',
    touch_off: 'Ocultar',
    lbl_camera_dist: 'Distância da Câmera',
    first_person: '1ª Pessoa',
    lbl_fov: 'Campo de Visão',
    lbl_lighting: 'Iluminação',
    light_low: 'Fraca',
    light_medium: 'Média',
    light_high: 'Forte',
    lbl_clouds: 'Nuvens',
    lbl_fog: 'Névoa',
    lbl_wind: 'Movimento de Folhas e Gramas',
    lbl_uiscale: 'Tamanho da Interface',
    scale_small: 'Pequena',
    scale_medium: 'Média',
    scale_large: 'Grande',
    on: 'Ligado',
    off: 'Desligado',
    on_fem: 'Ligadas',
    off_fem: 'Desligadas',

    // Inventory & Crafting
    tab_inventory: 'Inventário',
    tab_creative: 'Criativo',
    sec_char_armor: 'Personagem & Armadura',
    stat_health: 'Vida',
    stat_stamina: 'Stamina',
    stat_defense: 'Defesa',
    sec_crafting: 'Pocket Crafting',
    sec_inventory: 'Inventário',
    craft_btn: 'Criar',
    craft_all: 'Tudo',
    armor_helmet: 'Capacete (Armadura)',
    armor_chest: 'Peitoral (Armadura)',
    armor_gloves: 'Luvas (Armadura)',
    armor_boots: 'Botas (Armadura)',

    // Map
    compass_n: 'Norte',
    compass_s: 'Sul',
    compass_w: 'Oeste',
    compass_e: 'Este',
    map_center: 'Centralizar',

    // Modals & Prompts
    delete_world_title: 'Excluir Mundo',
    delete_world_msg: 'Tem certeza que deseja eliminar o mapa "{name}"? Esta ação não pode ser desfeita.',
    cancel: 'Cancelar',
    delete_btn: 'Excluir',
    loading_world: 'Carregando mundo...',
    controls_prompt_title: 'Controles na Tela',
    controls_prompt_msg: 'Deseja jogar com os controles na tela ligados ou ocultos?',
    controls_on: 'Controles Ligados',
    controls_off: 'Controles Ocultos',
    dont_show_again: 'Não mostrar esta notificação outras vezes',
  },
};

export function t(key, vars = null) {
  const dict = TRANSLATIONS[currentLang] ?? TRANSLATIONS.en;
  let text = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(`{${k}}`, String(v));
    }
  }
  return text;
}

const CATEGORY_LABELS = {
  en: {
    blocks: 'Blocks',
    nature: 'Wood & Leaves',
    decorative: 'Decorative',
    plants: 'Plants',
  },
  pt: {
    blocks: 'Blocos',
    nature: 'Madeira & Folhas',
    decorative: 'Decorativos',
    plants: 'Plantas',
  },
};

export function getCategoryLabel(catId) {
  return CATEGORY_LABELS[currentLang]?.[catId] ?? CATEGORY_LABELS.en[catId] ?? catId;
}

const ITEM_LABELS = {
  en: {
    grass: 'Grass',
    dirty: 'Dirt',
    soil_dirt: 'Soil Dirt',
    soil_dirt_dry: 'Dry Dirt',
    soil_sand: 'Sand',
    soil_gravel: 'Gravel',
    soil_gravel_mossy: 'Mossy Gravel',
    soil_gravel_sand: 'Sandy Gravel',
    rock: 'Rock',
    rock_stone: 'Stone',
    rock_stone_mossy: 'Mossy Stone',
    rock_stone_cobble: 'Cobblestone',
    rock_stone_cobble_mossy: 'Mossy Cobblestone',
    rock_marble: 'Marble',
    rock_marble_cobble: 'Cobbled Marble',
    rock_limestone_cobble: 'Cobbled Limestone',
    rock_basalt: 'Basalt',
    rock_basalt_cobblestone: 'Cobbled Basalt',
    wood_trunk: 'Ash Trunk',
    wood_trunk_full: 'Full Ash Trunk',
    wood_trunk_dry: 'Dry Trunk',
    wood_trunk_dry_full: 'Full Dry Trunk',
    wood_trunk_cedar: 'Cedar Trunk',
    wood_trunk_cedar_full: 'Full Cedar Trunk',
    wood_trunk_birch: 'Birch Trunk',
    wood_trunk_birch_full: 'Full Birch Trunk',
    wood_trunk_aspen: 'Aspen Trunk',
    wood_trunk_aspen_full: 'Full Aspen Trunk',
    wood_drywood_planks: 'Drywood Planks',
    wood_softwood_planks: 'Softwood Planks',
    wood_redwood_planks: 'Redwood Planks',
    wood_lightwood_planks: 'Lightwood Planks',
    leaves: 'Ash Leaves',
    leaves_dry: 'Dry Leaves',
    leaves_cedar: 'Cedar Leaves',
    leaves_birch: 'Birch Leaves',
    leaves_aspen: 'Aspen Leaves',
    rock_stone_brick: 'Stone Bricks',
    rock_stone_brick_decorative: 'Decorative Stone Bricks',
    rock_stone_brick_mossy: 'Mossy Stone Bricks',
    rock_stone_brick_ornate: 'Ornate Stone Bricks',
    rock_stone_brick_smooth: 'Smooth Stone Bricks',
    rock_marble_brick_decorative: 'Decorative Marble Bricks',
    rock_marble_brick_ornate: 'Ornate Marble Bricks',
    rock_marble_brick_side: 'Marble Bricks',
    rock_limestone_brick: 'Limestone Bricks',
    rock_limestone_brick_decorative: 'Decorative Limestone Bricks',
    rock_limestone_brick_ornate: 'Ornate Limestone Bricks',
    rock_limestone_brick_side: 'Limestone Side Bricks',
    rock_basalt_brick: 'Basalt Bricks',
    rock_basalt_brick_decorative: 'Decorative Basalt Bricks',
    rock_basalt_brick_ornate: 'Ornate Basalt Bricks',
    rock_basalt_brick_smooth: 'Smooth Basalt Bricks',
    grass_plant: 'Short Grass',
    grass_vari1: 'Wild Grass',
    grass_flowers: 'Grass Flowers',
    grass_verytall: 'Tall Grass',
    cotton_stage_1: 'Cotton (Stage 1)',
    cotton_stage_2: 'Cotton (Stage 2)',
    cotton_stage_3: 'Cotton (Stage 3)',
    cotton_stage_4: 'Cotton (Stage 4)',
  },
  pt: {
    grass: 'Grama',
    dirty: 'Terra',
    soil_dirt: 'Terra (Soil Dirt)',
    soil_dirt_dry: 'Terra Seca',
    soil_sand: 'Areia',
    soil_gravel: 'Cascalho',
    soil_gravel_mossy: 'Cascalho com Musgo',
    soil_gravel_sand: 'Cascalho Arenoso',
    rock: 'Pedra',
    rock_stone: 'Rocha',
    rock_stone_mossy: 'Rocha com Musgo',
    rock_stone_cobble: 'Pedregulho',
    rock_stone_cobble_mossy: 'Pedregulho com Musgo',
    rock_marble: 'Mármore',
    rock_marble_cobble: 'Mármore Bruto',
    rock_limestone_cobble: 'Calcário Bruto',
    rock_basalt: 'Basalto',
    rock_basalt_cobblestone: 'Basalto Bruto',
    wood_trunk: 'Tronco (Ash)',
    wood_trunk_full: 'Tronco Ash Completo',
    wood_trunk_dry: 'Tronco Dry',
    wood_trunk_dry_full: 'Tronco Dry Completo',
    wood_trunk_cedar: 'Tronco Cedar',
    wood_trunk_cedar_full: 'Tronco Cedar Completo',
    wood_trunk_birch: 'Tronco Birch',
    wood_trunk_birch_full: 'Tronco Birch Completo',
    wood_trunk_aspen: 'Tronco Aspen',
    wood_trunk_aspen_full: 'Tronco Aspen Completo',
    wood_drywood_planks: 'Tábuas Drywood',
    wood_softwood_planks: 'Tábuas Softwood',
    wood_redwood_planks: 'Tábuas Redwood',
    wood_lightwood_planks: 'Tábuas Lightwood',
    leaves: 'Folhas (Ash)',
    leaves_dry: 'Folhas (Dry)',
    leaves_cedar: 'Folhas (Cedar)',
    leaves_birch: 'Folhas (Birch)',
    leaves_aspen: 'Folhas (Aspen)',
    rock_stone_brick: 'Tijolo de Pedra',
    rock_stone_brick_decorative: 'Tijolo de Pedra Decorativo',
    rock_stone_brick_mossy: 'Tijolo de Pedra Musgoso',
    rock_stone_brick_ornate: 'Tijolo de Pedra Ornamentado',
    rock_stone_brick_smooth: 'Tijolo de Pedra Liso',
    rock_marble_brick_decorative: 'Tijolo de Mármore Decorativo',
    rock_marble_brick_ornate: 'Tijolo de Mármore Ornamentado',
    rock_marble_brick_side: 'Tijolo de Mármore',
    rock_limestone_brick: 'Tijolo de Calcário',
    rock_limestone_brick_decorative: 'Tijolo de Calcário Decorativo',
    rock_limestone_brick_ornate: 'Tijolo de Calcário Ornamentado',
    rock_limestone_brick_side: 'Tijolo de Calcário Lado',
    rock_basalt_brick: 'Tijolo de Basalto',
    rock_basalt_brick_decorative: 'Tijolo de Basalto Decorativo',
    rock_basalt_brick_ornate: 'Tijolo de Basalto Ornamentado',
    rock_basalt_brick_smooth: 'Tijolo de Basalto Liso',
    grass_plant: 'Graminha',
    grass_vari1: 'Grama Variada',
    grass_flowers: 'Flor da Grama',
    grass_verytall: 'Grama Alta',
    cotton_stage_1: 'Algodão (Estágio 1)',
    cotton_stage_2: 'Algodão (Estágio 2)',
    cotton_stage_3: 'Algodão (Estágio 3)',
    cotton_stage_4: 'Algodão (Estágio 4)',
  },
};

export function getItemLabel(itemId, fallback = '') {
  return ITEM_LABELS[currentLang]?.[itemId] ?? ITEM_LABELS.en[itemId] ?? fallback;
}
