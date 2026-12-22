import { fbm2D } from './noise.js';

export const BIOMES = {
  plains: {
    id: 'plains',
    label: 'Planície',
    zone: 1,
    baseOffset: 54.5,
    heightAmp: 5.0,
    treeChance: 0.025,
    fallenLogChance: 0.015,
    plantChance: 0.19,
    grassTint: [1.0, 1.0, 1.0],
    plantTint: [1.0, 1.0, 1.0],
    fogColor: 0xc2dcc4,
    speciesWeights: [
      { species: 'ash', mcGroup: 'oak', weight: 0.65 },
      { species: 'aspen', mcGroup: 'birch', weight: 0.35 },
    ],
  },
  forest: {
    id: 'forest',
    label: 'Floresta Densa',
    zone: 1,
    baseOffset: 55.8,
    heightAmp: 8.5,
    treeChance: 0.24,
    fallenLogChance: 0.07,
    plantChance: 0.11,
    grassTint: [0.84, 1.0, 0.80],
    plantTint: [0.82, 1.0, 0.78],
    fogColor: 0xc8d8b8,
    speciesWeights: [
      { species: 'birch', mcGroup: 'birch', weight: 0.35 },
      { species: 'aspen', mcGroup: 'dark_oak', weight: 0.28 },
      { species: 'ash', mcGroup: 'oak', weight: 0.22 },
      { species: 'ash', mcGroup: 'jungle', weight: 0.15 },
    ],
  },
  drylands: {
    id: 'drylands',
    label: 'Terras Secas (Norte)',
    zone: 2,
    baseOffset: 55.2,
    heightAmp: 8.0,
    treeChance: 0.16,
    fallenLogChance: 0.04,
    plantChance: 0.035,
    grassTint: [1.08, 0.92, 0.58],
    plantTint: [1.1, 0.9, 0.52],
    fogColor: 0xd9cdb0,
    speciesWeights: [
      { species: 'dry', mcGroup: 'acacia', weight: 0.85 },
      { species: 'ash', mcGroup: 'oak', weight: 0.15 },
    ],
  },
  taiga: {
    id: 'taiga',
    label: 'Taiga Fria (Sul)',
    zone: 3,
    baseOffset: 56.5,
    heightAmp: 11.5,
    treeChance: 0.56,
    fallenLogChance: 0.12,
    plantChance: 0.05,
    grassTint: [0.74, 0.92, 0.86],
    plantTint: [0.72, 0.90, 0.85],
    fogColor: 0xb6cad4,
    speciesWeights: [
      { species: 'cedar', mcGroup: 'spruce', weight: 0.82 },
      { species: 'birch', mcGroup: 'birch', weight: 0.18 },
    ],
  },
  mountains: {
    id: 'mountains',
    label: 'Montanhas Frias (Sul)',
    zone: 3,
    baseOffset: 63.0,
    heightAmp: 42.0,
    treeChance: 0.12,
    fallenLogChance: 0.03,
    plantChance: 0.03,
    grassTint: [0.80, 0.92, 0.88],
    plantTint: [0.78, 0.90, 0.86],
    fogColor: 0xc5d2e0,
    speciesWeights: [
      { species: 'cedar', mcGroup: 'spruce', weight: 0.72 },
      { species: 'ash', mcGroup: 'oak', weight: 0.28 },
    ],
  },
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Zonas de geração (~1000 blocos cada) com transição suave:
 * - Zona 2 (Norte, z < 1000): biomas mais quentes (Terras Secas)
 * - Zona 1 (Centro, 1000 <= z < 2000): Planície (spawn) e Florestas Densas
 * - Zona 3 (Sul, z >= 2000): biomas mais frios (Taiga e Montanhas Frias)
 */
export function sampleBiomeAt(x, z, seed, worldSize = 3000) {
  const zoneSize = worldSize / 3;
  const northEnd = zoneSize;
  const southStart = zoneSize * 2;
  const transitionHalf = 140;

  // Pequena ondulação orgânica na fronteira das zonas para não parecer linha reta
  const borderWave = (fbm2D(x * 0.0025, z * 0.0025, seed + 55, 2) - 0.5) * 140;
  const warpedZ = z + borderWave;

  const northWeight = 1 - smoothstep(northEnd - transitionHalf, northEnd + transitionHalf, warpedZ);
  const southWeight = smoothstep(southStart - transitionHalf, southStart + transitionHalf, warpedZ);
  const centerWeight = Math.max(0, 1 - northWeight - southWeight);

  const humid = fbm2D(x * 0.0042, z * 0.0042, seed + 202, 2);
  const mountainNoise = fbm2D(x * 0.0055, z * 0.0055, seed + 303, 2);

  // Mantém uma planície acolhedora ao redor do spawn central (worldSize/2, worldSize/2)
  const spawnDist = Math.hypot(x - worldSize * 0.5, z - worldSize * 0.5);
  const spawnPlainsBoost = 1 - smoothstep(75, 210, spawnDist);

  const forestFactor = smoothstep(0.45, 0.59, humid) * (1 - spawnPlainsBoost * 0.85);
  const centerBase =
    BIOMES.plains.baseOffset * (1 - forestFactor) + BIOMES.forest.baseOffset * forestFactor;
  const centerAmp =
    BIOMES.plains.heightAmp * (1 - forestFactor) + BIOMES.forest.heightAmp * forestFactor;

  const mountainFactor = smoothstep(0.55, 0.72, mountainNoise);
  const southBase =
    BIOMES.taiga.baseOffset * (1 - mountainFactor) +
    (BIOMES.mountains.baseOffset - 4.5) * mountainFactor;
  const southAmp =
    BIOMES.taiga.heightAmp * (1 - mountainFactor) +
    BIOMES.mountains.heightAmp * (0.55 + mountainFactor * 0.45) * mountainFactor;

  const baseHeight =
    centerBase * centerWeight +
    BIOMES.drylands.baseOffset * northWeight +
    southBase * southWeight;

  const amp =
    centerAmp * centerWeight +
    BIOMES.drylands.heightAmp * northWeight +
    southAmp * southWeight;

  let biome;
  if (northWeight >= centerWeight && northWeight >= southWeight) {
    biome = BIOMES.drylands;
  } else if (southWeight >= centerWeight && southWeight >= northWeight) {
    biome = mountainNoise > 0.63 ? BIOMES.mountains : BIOMES.taiga;
  } else {
    biome = forestFactor > 0.5 ? BIOMES.forest : BIOMES.plains;
  }

  return {
    biome,
    mountainBlend: mountainFactor * southWeight,
    baseHeight,
    amp,
  };
}
