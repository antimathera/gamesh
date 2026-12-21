import { fbm2D } from './noise.js';

export const BIOMES = {
  plains: {
    id: 'plains',
    label: 'Planície',
    baseOffset: 54.5,
    heightAmp: 5.5,
    treeChance: 0.08,
    plantChance: 0.09,
    fogColor: 0xc2dcc4,
    speciesWeights: [
      { species: 'ash', weight: 0.65 },
      { species: 'aspen', weight: 0.35 },
    ],
  },
  forest: {
    id: 'forest',
    label: 'Floresta',
    baseOffset: 55.5,
    heightAmp: 8.5,
    treeChance: 0.34,
    plantChance: 0.08,
    fogColor: 0xc8d8b8,
    speciesWeights: [
      { species: 'birch', weight: 0.45 },
      { species: 'aspen', weight: 0.35 },
      { species: 'ash', weight: 0.2 },
    ],
  },
  taiga: {
    id: 'taiga',
    label: 'Taiga',
    baseOffset: 56.5,
    heightAmp: 11.5,
    treeChance: 0.32,
    plantChance: 0.05,
    fogColor: 0xb6cad4,
    speciesWeights: [
      { species: 'cedar', weight: 0.85 },
      { species: 'birch', weight: 0.15 },
    ],
  },
  drylands: {
    id: 'drylands',
    label: 'Terras Secas',
    baseOffset: 55.0,
    heightAmp: 7.5,
    treeChance: 0.14,
    plantChance: 0.04,
    fogColor: 0xd9cdb0,
    speciesWeights: [
      { species: 'dry', weight: 0.85 },
      { species: 'ash', weight: 0.15 },
    ],
  },
  mountains: {
    id: 'mountains',
    label: 'Montanhas',
    baseOffset: 61.0,
    heightAmp: 25.0,
    treeChance: 0.12,
    plantChance: 0.03,
    fogColor: 0xc5d2e0,
    speciesWeights: [
      { species: 'cedar', weight: 0.6 },
      { species: 'ash', weight: 0.4 },
    ],
  },
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Determina o bioma predominante e os parâmetros suaves de relevo para (x, z)
 * usando ruído regional de temperatura, umidade e continentalidade (estilo BetterWorld).
 */
export function sampleBiomeAt(x, z, seed) {
  const temp = fbm2D(x * 0.0045, z * 0.0045, seed + 101, 2);
  const humid = fbm2D(x * 0.0045, z * 0.0045, seed + 202, 2);
  const mountainNoise = fbm2D(x * 0.0065, z * 0.0065, seed + 303, 2);

  let biome;
  if (mountainNoise > 0.63) {
    biome = BIOMES.mountains;
  } else if (temp > 0.58 && humid < 0.46) {
    biome = BIOMES.drylands;
  } else if (temp < 0.42) {
    biome = BIOMES.taiga;
  } else if (humid > 0.53) {
    biome = BIOMES.forest;
  } else {
    biome = BIOMES.plains;
  }

  // Suaviza a transição de altura para evitar degraus bruscos entre biomas
  const mountainBlend = smoothstep(0.54, 0.72, mountainNoise);
  const baseHeight = biome.baseOffset - (biome.id === 'mountains' ? 5.5 : 0);
  const amp = biome.heightAmp * (biome.id === 'mountains' ? 0.55 + mountainBlend * 0.45 : 1);

  return {
    biome,
    temp,
    humid,
    mountainBlend,
    baseHeight,
    amp,
  };
}
