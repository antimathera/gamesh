export const CREATIVE_CATEGORIES = [
  { id: 'blocks', label: 'Blocos' },
  { id: 'nature', label: 'Madeira & Folhas' },
  { id: 'decorative', label: 'Decorativos' },
  { id: 'plants', label: 'Plantas' },
];

const ITEM_DEFINITIONS = {
  // Blocos base, solos e rochas
  grass: { label: 'Grama', category: 'blocks', iconPath: './itens/grass.png' },
  dirty: { label: 'Terra', category: 'blocks', iconPath: './itens/dirty.png' },
  soil_dirt: { label: 'Terra (Soil Dirt)', category: 'blocks', iconPath: './blocks/Soil_Dirt.png' },
  soil_dirt_dry: { label: 'Terra Seca', category: 'blocks', iconPath: './blocks/Soil_Dirt_Dry.png' },
  soil_sand: { label: 'Areia', category: 'blocks', iconPath: './itens/Soil_Sand.png' },
  soil_gravel: { label: 'Cascalho', category: 'blocks', iconPath: './blocks/Soil_Gravel.png' },
  soil_gravel_mossy: { label: 'Cascalho com Musgo', category: 'blocks', iconPath: './blocks/Soil_Gravel_Mossy.png' },
  soil_gravel_sand: { label: 'Cascalho Arenoso', category: 'blocks', iconPath: './blocks/Soil_Gravel_Sand.png' },

  rock: { label: 'Pedra', category: 'blocks', iconPath: './itens/rock.png' },
  rock_stone: { label: 'Rocha', category: 'blocks', iconPath: './blocks/Rock_Stone.png' },
  rock_stone_mossy: { label: 'Rocha com Musgo', category: 'blocks', iconPath: './blocks/Rock_Stone_Mossy.png' },
  rock_stone_cobble: { label: 'Pedregulho', category: 'blocks', iconPath: './blocks/Rock_Stone_Cobble_Side.png' },
  rock_stone_cobble_mossy: { label: 'Pedregulho com Musgo', category: 'blocks', iconPath: './blocks/Rock_Stone_Cobble_Mossy.png' },
  rock_marble: { label: 'Mármore', category: 'blocks', iconPath: './blocks/Rock_Marble.png' },
  rock_marble_cobble: { label: 'Mármore Bruto', category: 'blocks', iconPath: './blocks/Rock_Marble_Cobble.png' },
  rock_limestone_cobble: { label: 'Calcário Bruto', category: 'blocks', iconPath: './blocks/Rock_Limestone_Cobble.png' },
  rock_basalt: { label: 'Basalto', category: 'blocks', iconPath: './blocks/Rock_Basalt.png' },
  rock_basalt_cobblestone: { label: 'Basalto Bruto', category: 'blocks', iconPath: './blocks/Rock_Basalt_Cobblestone.png' },

  // Madeiras, tábuas e folhas
  wood_trunk: { label: 'Tronco (Ash)', category: 'nature', iconPath: './itens/Wood_Trunk.png' },
  wood_trunk_full: { label: 'Tronco Ash Completo', category: 'nature', iconPath: './itens/Wood_Trunk_Full.png' },
  wood_trunk_dry: { label: 'Tronco Dry', category: 'nature', iconPath: './blocks/Wood_Trunk_Dry.png' },
  wood_trunk_dry_full: { label: 'Tronco Dry Completo', category: 'nature', iconPath: './blocks/Wood_Trunk_Dry_Full.png' },
  wood_trunk_cedar: { label: 'Tronco Cedar', category: 'nature', iconPath: './blocks/Wood_Trunk_Cedar_side.png' },
  wood_trunk_cedar_full: { label: 'Tronco Cedar Completo', category: 'nature', iconPath: './blocks/Wood_Trunk_Cedar_Full.png' },
  wood_trunk_birch: { label: 'Tronco Birch', category: 'nature', iconPath: './blocks/Wood_Trunk_Birch_Side.png' },
  wood_trunk_birch_full: { label: 'Tronco Birch Completo', category: 'nature', iconPath: './blocks/Wood_Trunk_Birch_Full.png' },
  wood_trunk_aspen: { label: 'Tronco Aspen', category: 'nature', iconPath: './blocks/Wood_Trunk_Aspen_Side.png' },
  wood_trunk_aspen_full: { label: 'Tronco Aspen Completo', category: 'nature', iconPath: './blocks/Wood_Trunk_Aspen_Full.png' },

  wood_drywood_planks: { label: 'Tábuas Drywood', category: 'nature', iconPath: './blocks/Wood_Drywood_Planks.png' },
  wood_softwood_planks: { label: 'Tábuas Softwood', category: 'nature', iconPath: './blocks/Wood_Softwood_Planks_Top.png' },
  wood_redwood_planks: { label: 'Tábuas Redwood', category: 'nature', iconPath: './blocks/Wood_Redwood_Planks.png' },
  wood_lightwood_planks: { label: 'Tábuas Lightwood', category: 'nature', iconPath: './blocks/Wood_Lightwood_Planks.png' },

  leaves: { label: 'Folhas (Ash)', category: 'nature', iconPath: './itens/Leaves.png' },
  leaves_dry: { label: 'Folhas (Dry)', category: 'nature', iconPath: './blocks/Leaves.png', tint: '#ab9829' },
  leaves_cedar: { label: 'Folhas (Cedar)', category: 'nature', iconPath: './blocks/Leaves.png', tint: '#3a7162' },
  leaves_birch: { label: 'Folhas (Birch)', category: 'nature', iconPath: './blocks/Leaves.png', tint: '#add489' },
  leaves_aspen: { label: 'Folhas (Aspen)', category: 'nature', iconPath: './blocks/Leaves.png', tint: '#add489' },

  // Decorativos (tijolos)
  rock_stone_brick: { label: 'Tijolo de Pedra', category: 'decorative', iconPath: './blocks/Rock_Stone_Brick.png' },
  rock_stone_brick_decorative: { label: 'Tijolo de Pedra Decorativo', category: 'decorative', iconPath: './blocks/Rock_Stone_Brick_Decorative.png' },
  rock_stone_brick_mossy: { label: 'Tijolo de Pedra Musgoso', category: 'decorative', iconPath: './blocks/Rock_Stone_Brick_Mossy.png' },
  rock_stone_brick_ornate: { label: 'Tijolo de Pedra Ornamentado', category: 'decorative', iconPath: './blocks/Rock_Stone_Brick_Ornate.png' },
  rock_stone_brick_smooth: { label: 'Tijolo de Pedra Liso', category: 'decorative', iconPath: './blocks/Rock_Stone_Brick_Smooth.png' },

  rock_marble_brick_decorative: { label: 'Tijolo de Mármore Decorativo', category: 'decorative', iconPath: './blocks/Rock_Marble_Brick_Decorative.png' },
  rock_marble_brick_ornate: { label: 'Tijolo de Mármore Ornamentado', category: 'decorative', iconPath: './blocks/Rock_Marble_Brick_Ornate.png' },
  rock_marble_brick_side: { label: 'Tijolo de Mármore', category: 'decorative', iconPath: './blocks/Rock_Marble_Brick_Side.png' },

  rock_limestone_brick: { label: 'Tijolo de Calcário', category: 'decorative', iconPath: './blocks/Rock_Limestone_Brick.png' },
  rock_limestone_brick_decorative: { label: 'Tijolo de Calcário Decorativo', category: 'decorative', iconPath: './blocks/Rock_Limestone_Brick_Decorative.png' },
  rock_limestone_brick_ornate: { label: 'Tijolo de Calcário Ornamentado', category: 'decorative', iconPath: './blocks/Rock_Limestone_Brick_Ornate.png' },
  rock_limestone_brick_side: { label: 'Tijolo de Calcário Lado', category: 'decorative', iconPath: './blocks/Rock_Limestone_Brick_Side.png' },

  rock_basalt_brick: { label: 'Tijolo de Basalto', category: 'decorative', iconPath: './blocks/Rock_Basalt_Brick.png' },
  rock_basalt_brick_decorative: { label: 'Tijolo de Basalto Decorativo', category: 'decorative', iconPath: './blocks/Rock_Basalt_Brick_Decorative.png' },
  rock_basalt_brick_ornate: { label: 'Tijolo de Basalto Ornamentado', category: 'decorative', iconPath: './blocks/Rock_Basalt_Brick_Ornate.png' },
  rock_basalt_brick_smooth: { label: 'Tijolo de Basalto Liso', category: 'decorative', iconPath: './blocks/Rock_Basalt_Brick_Smooth.png' },

  // Plantas
  grass_plant: { label: 'Graminha', category: 'plants', iconPath: './itens/grass_plant.png' },
  grass_vari1: { label: 'Grama Variada', category: 'plants', iconPath: './blocks/grassvari1.png', tint: '#67b346' },
  grass_flowers: { label: 'Flor da Grama', category: 'plants', iconPath: './blocks/Grass_Flowers.png' },
  grass_verytall: { label: 'Grama Alta', category: 'plants', iconPath: './blocks/grass_verytall_4.png', tint: '#67b346' },
  cotton_stage_1: { label: 'Algodão (Estágio 1)', category: 'plants', iconPath: './blocks/Cotton_Stage_1.png' },
  cotton_stage_2: { label: 'Algodão (Estágio 2)', category: 'plants', iconPath: './blocks/Cotton_Stage_2.png' },
  cotton_stage_3: { label: 'Algodão (Estágio 3)', category: 'plants', iconPath: './blocks/Cotton_Stage_3.png' },
  cotton_stage_4: { label: 'Algodão (Estágio 4)', category: 'plants', iconPath: './blocks/Cotton_Stage_4.png' },
};

function createTintedIcon(src, tintColor) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = tintColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

/**
 * Retorna os ícones dos itens com suas categorias para o inventário e hotbar.
 */
export async function render3DItemIcons(registry) {
  const icons = {};

  await Promise.all(
    Object.entries(ITEM_DEFINITIONS).map(async ([id, def]) => {
      if (!registry[id]) return;
      const dataUrl = def.tint
        ? await createTintedIcon(def.iconPath, def.tint)
        : def.iconPath;

      icons[id] = {
        id,
        label: def.label,
        category: def.category,
        dataUrl,
      };
    })
  );

  return icons;
}
