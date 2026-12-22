import { fbm2D } from './noise.js';

export const BIOMES = {
  plains: {
    id: 'plains',
    label: 'Planície',
    zone: 1,
    baseOffset: 56.8,
    heightAmp: 3.4,
    treeChance: 0.025,
    fallenLogChance: 0.015,
    plantChance: 0.22,
    grassTint: [1.0, 1.0, 1.0],
    plantTint: [1.0, 1.0, 1.0],
    fogColor: 0xc2dcc4,
    speciesWeights: [{ species: 'ash', mcGroup: 'oak', weight: 1.0 }],
  },
  forest: {
    id: 'forest',
    label: 'Floresta',
    zone: 1,
    baseOffset: 56.2,
    heightAmp: 6.5,
    treeChance: 0.22,
    fallenLogChance: 0.06,
    plantChance: 0.11,
    grassTint: [0.84, 1.0, 0.8],
    plantTint: [0.82, 1.0, 0.78],
    fogColor: 0xc8d8b8,
    speciesWeights: [{ species: 'aspen', mcGroup: 'dark_oak', weight: 1.0 }],
  },
  birch_forest: {
    id: 'birch_forest',
    label: 'Floresta de Birch (Oeste)',
    zone: 1,
    baseOffset: 56.0,
    heightAmp: 6.0,
    treeChance: 0.2,
    fallenLogChance: 0.05,
    plantChance: 0.13,
    grassTint: [0.92, 1.02, 0.82],
    plantTint: [0.9, 1.02, 0.8],
    fogColor: 0xd0dec0,
    speciesWeights: [{ species: 'birch', mcGroup: 'birch', weight: 1.0 }],
  },
  east_mountains: {
    id: 'east_mountains',
    label: 'Planície com Montanhas (Leste)',
    zone: 1,
    baseOffset: 57.5,
    heightAmp: 24.0,
    treeChance: 0.04,
    fallenLogChance: 0.015,
    plantChance: 0.12,
    grassTint: [0.95, 0.98, 0.9],
    plantTint: [0.94, 0.98, 0.88],
    fogColor: 0xc7d5c8,
    speciesWeights: [{ species: 'ash', mcGroup: 'oak', weight: 1.0 }],
  },
  drylands: {
    id: 'drylands',
    label: 'Terras Secas (Norte)',
    zone: 2,
    baseOffset: 56.0,
    heightAmp: 7.5,
    treeChance: 0.14,
    fallenLogChance: 0.04,
    plantChance: 0.08,
    grassTint: [1.14, 0.9, 0.48],
    plantTint: [1.18, 0.88, 0.42],
    fogColor: 0xd9cdb0,
    speciesWeights: [{ species: 'dry', mcGroup: 'acacia', weight: 1.0 }],
  },
  taiga: {
    id: 'taiga',
    label: 'Taiga Fria (Sul)',
    zone: 3,
    baseOffset: 56.8,
    heightAmp: 11.5,
    treeChance: 0.36,
    fallenLogChance: 0.08,
    plantChance: 0.05,
    grassTint: [0.74, 0.92, 0.86],
    plantTint: [0.72, 0.9, 0.85],
    fogColor: 0xb6cad4,
    speciesWeights: [{ species: 'cedar', mcGroup: 'spruce', weight: 1.0 }],
  },
  mountains: {
    id: 'mountains',
    label: 'Montanhas Altas (Sul)',
    zone: 3,
    baseOffset: 63.0,
    heightAmp: 42.0,
    treeChance: 0.1,
    fallenLogChance: 0.02,
    plantChance: 0.03,
    grassTint: [0.8, 0.92, 0.88],
    plantTint: [0.78, 0.9, 0.86],
    fogColor: 0xc5d2e0,
    speciesWeights: [{ species: 'cedar', mcGroup: 'spruce', weight: 1.0 }],
  },
};

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Zonas de geração (~1000 blocos cada) com transição suave:
 * - Norte (z < 1000): Terras Secas com grama seca e acácias exclusivas
 * - Centro (1000 <= z < 2000):
 *   - Spawn central: Planície com rios e árvores Ash/Oak exclusivas
 *   - Oeste: pequenas florestas de Birch exclusivas
 *   - Leste: planícies com montanhas
 *   - Manchas menores de floresta densa (Aspen/Dark Oak)
 * - Sul (z >= 2000): Taiga Fria e Montanhas Altas com Cedros exclusivos
 */
export function sampleBiomeAt(x, z, seed, worldSize = 3000) {
  const zoneSize = worldSize / 3;
  const northEnd = zoneSize;
  const southStart = zoneSize * 2;
  const transitionHalf = 140;

  const borderWave = (fbm2D(x * 0.0025, z * 0.0025, seed + 55, 2) - 0.5) * 140;
  const warpedZ = z + borderWave;

  const northWeight = 1 - smoothstep(northEnd - transitionHalf, northEnd + transitionHalf, warpedZ);
  const southWeight = smoothstep(southStart - transitionHalf, southStart + transitionHalf, warpedZ);
  const centerWeight = Math.max(0, 1 - northWeight - southWeight);

  // Frequência maior para florestas menores
  const humid = fbm2D(x * 0.0085, z * 0.0085, seed + 202, 2);
  const mountainNoise = fbm2D(x * 0.0055, z * 0.0055, seed + 303, 2);

  const spawnDist = Math.hypot(x - worldSize * 0.5, z - worldSize * 0.5);
  const spawnPlainsBoost = 1 - smoothstep(90, 240, spawnDist);

  const westWeight = 1 - smoothstep(worldSize * 0.36, worldSize * 0.45, x);
  const eastWeight = smoothstep(worldSize * 0.55, worldSize * 0.64, x);

  const forestFactor = smoothstep(0.57, 0.72, humid) * (1 - spawnPlainsBoost);
  const birchFactor = smoothstep(0.5, 0.66, humid) * westWeight * (1 - spawnPlainsBoost);
  const eastMountainFactor = smoothstep(0.52, 0.68, mountainNoise) * eastWeight * (1 - spawnPlainsBoost);

  let centerBase =
    BIOMES.plains.baseOffset * (1 - forestFactor) + BIOMES.forest.baseOffset * forestFactor;
  let centerAmp =
    BIOMES.plains.heightAmp * (1 - forestFactor) + BIOMES.forest.heightAmp * forestFactor;

  if (birchFactor > 0.01) {
    centerBase = centerBase * (1 - birchFactor) + BIOMES.birch_forest.baseOffset * birchFactor;
    centerAmp = centerAmp * (1 - birchFactor) + BIOMES.birch_forest.heightAmp * birchFactor;
  }
  if (eastMountainFactor > 0.01) {
    centerBase =
      centerBase * (1 - eastMountainFactor) + BIOMES.east_mountains.baseOffset * eastMountainFactor;
    centerAmp =
      centerAmp * (1 - eastMountainFactor) + BIOMES.east_mountains.heightAmp * eastMountainFactor;
  }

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
  } else if (eastMountainFactor > 0.45) {
    biome = BIOMES.east_mountains;
  } else if (birchFactor > 0.42) {
    biome = BIOMES.birch_forest;
  } else if (forestFactor > 0.5) {
    biome = BIOMES.forest;
  } else {
    biome = BIOMES.plains;
  }

  return {
    biome,
    mountainBlend: Math.max(mountainFactor * southWeight, eastMountainFactor * centerWeight),
    baseHeight,
    amp,
  };
}
