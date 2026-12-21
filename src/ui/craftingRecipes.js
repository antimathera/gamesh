/**
 * Receitas do Pocket Crafting usando os blocos e materiais atuais do Antimathera.
 */
export const POCKET_CRAFTING_RECIPES = [
  // Madeiras (Tronco -> Tábuas / Tronco Completo)
  {
    id: 'craft_softwood_planks',
    outputId: 'wood_softwood_planks',
    outputCount: 4,
    ingredients: [{ id: 'wood_trunk', count: 1 }],
  },
  {
    id: 'craft_drywood_planks',
    outputId: 'wood_drywood_planks',
    outputCount: 4,
    ingredients: [{ id: 'wood_trunk_dry', count: 1 }],
  },
  {
    id: 'craft_redwood_planks',
    outputId: 'wood_redwood_planks',
    outputCount: 4,
    ingredients: [{ id: 'wood_trunk_cedar', count: 1 }],
  },
  {
    id: 'craft_lightwood_birch',
    outputId: 'wood_lightwood_planks',
    outputCount: 4,
    ingredients: [{ id: 'wood_trunk_birch', count: 1 }],
  },
  {
    id: 'craft_lightwood_aspen',
    outputId: 'wood_lightwood_planks',
    outputCount: 4,
    ingredients: [{ id: 'wood_trunk_aspen', count: 1 }],
  },
  {
    id: 'craft_wood_trunk_full',
    outputId: 'wood_trunk_full',
    outputCount: 1,
    ingredients: [{ id: 'wood_trunk', count: 1 }],
  },
  {
    id: 'craft_wood_trunk_dry_full',
    outputId: 'wood_trunk_dry_full',
    outputCount: 1,
    ingredients: [{ id: 'wood_trunk_dry', count: 1 }],
  },
  {
    id: 'craft_wood_trunk_cedar_full',
    outputId: 'wood_trunk_cedar_full',
    outputCount: 1,
    ingredients: [{ id: 'wood_trunk_cedar', count: 1 }],
  },
  {
    id: 'craft_wood_trunk_birch_full',
    outputId: 'wood_trunk_birch_full',
    outputCount: 1,
    ingredients: [{ id: 'wood_trunk_birch', count: 1 }],
  },
  {
    id: 'craft_wood_trunk_aspen_full',
    outputId: 'wood_trunk_aspen_full',
    outputCount: 1,
    ingredients: [{ id: 'wood_trunk_aspen', count: 1 }],
  },

  // Pedras e Tijolos Decorativos
  {
    id: 'craft_stone_cobble',
    outputId: 'rock_stone_cobble',
    outputCount: 1,
    ingredients: [{ id: 'rock_stone', count: 1 }],
  },
  {
    id: 'craft_stone_brick',
    outputId: 'rock_stone_brick',
    outputCount: 4,
    ingredients: [{ id: 'rock_stone', count: 4 }],
  },
  {
    id: 'craft_stone_brick_smooth',
    outputId: 'rock_stone_brick_smooth',
    outputCount: 4,
    ingredients: [{ id: 'rock_stone', count: 4 }],
  },
  {
    id: 'craft_stone_brick_decorative',
    outputId: 'rock_stone_brick_decorative',
    outputCount: 4,
    ingredients: [{ id: 'rock_stone_brick', count: 4 }],
  },
  {
    id: 'craft_stone_brick_ornate',
    outputId: 'rock_stone_brick_ornate',
    outputCount: 4,
    ingredients: [{ id: 'rock_stone_brick', count: 4 }],
  },
  {
    id: 'craft_stone_mossy',
    outputId: 'rock_stone_mossy',
    outputCount: 1,
    ingredients: [
      { id: 'rock_stone', count: 1 },
      { id: 'grass_plant', count: 1 },
    ],
  },
  {
    id: 'craft_stone_brick_mossy',
    outputId: 'rock_stone_brick_mossy',
    outputCount: 1,
    ingredients: [
      { id: 'rock_stone_brick', count: 1 },
      { id: 'grass_plant', count: 1 },
    ],
  },

  // Mármore
  {
    id: 'craft_marble_cobble',
    outputId: 'rock_marble_cobble',
    outputCount: 1,
    ingredients: [{ id: 'rock_marble', count: 1 }],
  },
  {
    id: 'craft_marble_brick_side',
    outputId: 'rock_marble_brick_side',
    outputCount: 4,
    ingredients: [{ id: 'rock_marble', count: 4 }],
  },
  {
    id: 'craft_marble_brick_decorative',
    outputId: 'rock_marble_brick_decorative',
    outputCount: 4,
    ingredients: [{ id: 'rock_marble', count: 4 }],
  },
  {
    id: 'craft_marble_brick_ornate',
    outputId: 'rock_marble_brick_ornate',
    outputCount: 4,
    ingredients: [{ id: 'rock_marble', count: 4 }],
  },

  // Calcário
  {
    id: 'craft_limestone_brick',
    outputId: 'rock_limestone_brick',
    outputCount: 4,
    ingredients: [{ id: 'rock_limestone_cobble', count: 4 }],
  },
  {
    id: 'craft_limestone_brick_decorative',
    outputId: 'rock_limestone_brick_decorative',
    outputCount: 4,
    ingredients: [{ id: 'rock_limestone_cobble', count: 4 }],
  },
  {
    id: 'craft_limestone_brick_ornate',
    outputId: 'rock_limestone_brick_ornate',
    outputCount: 4,
    ingredients: [{ id: 'rock_limestone_cobble', count: 4 }],
  },

  // Basalto
  {
    id: 'craft_basalt_cobble',
    outputId: 'rock_basalt_cobblestone',
    outputCount: 1,
    ingredients: [{ id: 'rock_basalt', count: 1 }],
  },
  {
    id: 'craft_basalt_brick',
    outputId: 'rock_basalt_brick',
    outputCount: 4,
    ingredients: [{ id: 'rock_basalt', count: 4 }],
  },
  {
    id: 'craft_basalt_brick_smooth',
    outputId: 'rock_basalt_brick_smooth',
    outputCount: 4,
    ingredients: [{ id: 'rock_basalt', count: 4 }],
  },
  {
    id: 'craft_basalt_brick_decorative',
    outputId: 'rock_basalt_brick_decorative',
    outputCount: 4,
    ingredients: [{ id: 'rock_basalt_brick', count: 4 }],
  },
  {
    id: 'craft_basalt_brick_ornate',
    outputId: 'rock_basalt_brick_ornate',
    outputCount: 4,
    ingredients: [{ id: 'rock_basalt_brick', count: 4 }],
  },

  // Natureza
  {
    id: 'craft_grass_block',
    outputId: 'grass',
    outputCount: 1,
    ingredients: [
      { id: 'soil_dirt', count: 1 },
      { id: 'grass_plant', count: 1 },
    ],
  },
];
