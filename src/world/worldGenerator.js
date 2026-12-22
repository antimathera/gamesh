import * as THREE from 'three';
import { fbm2D, valueNoise3D } from './noise.js';
import { sampleBiomeAt } from './biomes.js';
import { buildTreeStructure, buildFallenLogStructure } from './treeGenerator.js';
import { getTreeLibrary } from './mcstructureLoader.js';

const CHUNK_SIZE = 16;
const CHUNKS_PER_FRAME = 1;
const UNLOAD_MARGIN_BLOCKS = 48;
const TREE_CELL_SIZE = 7;

function keyOf(x, y, z) {
  return `${x},${y},${z}`;
}

function chunkKey(cx, cz) {
  return `${cx},${cz}`;
}

function cellHash(x, z, seed) {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(seed, 982451653);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Gera um mundo procedural amplo (1000x1000) com:
 * - Grade plana Uint8Array por chunk
 * - 50+ camadas subterrâneas com estratos de Basalto, Mármore, Calcário, Pedra e Cascalho
 * - Pequenas cavernas 3D e montanhas de vários tamanhos
 * - 5 espécies de árvores (Ash, Dry, Cedar, Birch e Aspen)
 * - Água com escoamento lateral e vertical
 * - Transições de grama e Soil_Dirt sobre blocos vizinhos
 */
export function generateProceduralWorld(
  registry,
  solidAtlas,
  {
    size = 1000,
    minHeight = 50,
    maxHeight = 86,
    waterLevel = 54,
    viewDistance = 100,
    shadowDistance = 36,
    shadowsEnabled = true,
    seed = 1337,
    savedModifications = null,
  } = {}
) {
  const rootGroup = new THREE.Group();
  const blockSize = registry.grass.blockSize;
  const halfOffset = ((size - 1) * blockSize) / 2;
  const chunkCount = Math.ceil(size / CHUNK_SIZE);
  const maxChunkIndex = chunkCount - 1;
  const stonePeakHeight = waterLevel + 16;
  const worldMaxY = maxHeight + 28;

  // Mapeamento numérico O(1) para Uint8Array
  const typeToId = new Map();
  const idToType = [null];
  for (const id of Object.keys(registry)) {
    typeToId.set(id, idToType.length);
    idToType.push(id);
  }
  const TALL_TOP_ID = idToType.length;
  idToType.push('tall_plant_top');

  function baseBlockType(type) {
    if (!type) return null;
    if (type.endsWith('__x') || type.endsWith('__z')) {
      return type.slice(0, -3);
    }
    return type;
  }

  for (const baseTrunk of [
    'wood_trunk',
    'wood_trunk_dry',
    'wood_trunk_cedar',
    'wood_trunk_birch',
    'wood_trunk_aspen',
  ]) {
    for (const axis of ['x', 'z']) {
      const variant = `${baseTrunk}__${axis}`;
      typeToId.set(variant, idToType.length);
      idToType.push(variant);
    }
  }

  const getId = (name) => typeToId.get(name) ?? 0;

  const WATER_ID = getId('water');
  const BEDROCK_ID = getId('bedrock');
  const GRASS_ID = getId('grass');
  const SOIL_DIRT_ID = getId('soil_dirt');
  const SOIL_DIRT_DRY_ID = getId('soil_dirt_dry');
  const SOIL_SAND_ID = getId('soil_sand');
  const SOIL_GRAVEL_ID = getId('soil_gravel');
  const SOIL_GRAVEL_MOSSY_ID = getId('soil_gravel_mossy');
  const SOIL_GRAVEL_SAND_ID = getId('soil_gravel_sand');
  const DIRTY_ID = getId('dirty');

  const ROCK_ID = getId('rock');
  const ROCK_STONE_ID = getId('rock_stone');
  const ROCK_STONE_MOSSY_ID = getId('rock_stone_mossy');
  const ROCK_STONE_COBBLE_ID = getId('rock_stone_cobble');
  const ROCK_STONE_COBBLE_MOSSY_ID = getId('rock_stone_cobble_mossy');
  const ROCK_MARBLE_ID = getId('rock_marble');
  const ROCK_MARBLE_COBBLE_ID = getId('rock_marble_cobble');
  const ROCK_LIMESTONE_COBBLE_ID = getId('rock_limestone_cobble');
  const ROCK_BASALT_ID = getId('rock_basalt');
  const ROCK_BASALT_COBBLE_ID = getId('rock_basalt_cobblestone');

  const TREE_SPECIES_MAP = {
    ash: { name: 'ash', trunkId: getId('wood_trunk'), leafId: getId('leaves') },
    dry: { name: 'dry', trunkId: getId('wood_trunk_dry'), leafId: getId('leaves_dry') },
    cedar: { name: 'cedar', trunkId: getId('wood_trunk_cedar'), leafId: getId('leaves_cedar') },
    birch: { name: 'birch', trunkId: getId('wood_trunk_birch'), leafId: getId('leaves_birch') },
    aspen: { name: 'aspen', trunkId: getId('wood_trunk_aspen'), leafId: getId('leaves_aspen') },
  };

  const woodTrunkIds = new Set(Object.values(TREE_SPECIES_MAP).map((s) => s.trunkId));
  for (const s of Object.values(TREE_SPECIES_MAP)) {
    const baseName = idToType[s.trunkId];
    s.trunkXId = getId(`${baseName}__x`);
    s.trunkZId = getId(`${baseName}__z`);
    woodTrunkIds.add(s.trunkXId);
    woodTrunkIds.add(s.trunkZId);
  }
  woodTrunkIds.add(getId('wood_trunk_full'));
  woodTrunkIds.add(getId('wood_trunk_dry_full'));
  woodTrunkIds.add(getId('wood_trunk_cedar_full'));
  woodTrunkIds.add(getId('wood_trunk_birch_full'));
  woodTrunkIds.add(getId('wood_trunk_aspen_full'));

  const chunks = new Map();
  const exploredChunks = new Set();
  const modifications = new Map();
  const chunkMods = new Map();

  function recordModification(bx, by, bz, val) {
    const k = keyOf(bx, by, bz);
    modifications.set(k, val);
    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const ck = chunkKey(cx, cz);
    let list = chunkMods.get(ck);
    if (!list) {
      list = [];
      chunkMods.set(ck, list);
    }
    const existingIdx = list.findIndex((e) => e[0] === bx && e[1] === by && e[2] === bz);
    if (existingIdx >= 0) {
      list[existingIdx][3] = val;
    } else {
      list.push([bx, by, bz, val]);
    }
  }

  if (savedModifications && typeof savedModifications === 'object') {
    for (const [k, val] of Object.entries(savedModifications)) {
      const parts = k.split(',');
      if (parts.length !== 3) continue;
      const bx = Number(parts[0]);
      const by = Number(parts[1]);
      const bz = Number(parts[2]);
      if (Number.isFinite(bx) && Number.isFinite(by) && Number.isFinite(bz)) {
        recordModification(bx, by, bz, val ?? null);
      }
    }
  }
  const waterFlowQueue = [];
  const waterFlowSet = new Set();
  const waterDepthMap = new Map();
  let currentViewDistance = viewDistance;
  let currentShadowDistance = shadowDistance;
  let currentShadowsEnabled = shadowsEnabled;
  let lastPlayerX = 0;
  let lastPlayerZ = 0;

  const translationMatrix = new THREE.Matrix4();
  const instanceMatrix = new THREE.Matrix4();

  function getColumnHeight(x, z) {
    const { biome, mountainBlend, baseHeight, amp } = sampleBiomeAt(x, z, seed, size);
    const localNoise = fbm2D(x * 0.018, z * 0.018, seed + 404, 3);
    const norm = Math.min(1, Math.max(0, (localNoise - 0.22) / 0.56));
    let regularHeight = baseHeight - 4 + norm * amp;

    // Planície de spawn com rios sinuosos em vez de lagos
    if (biome.id === 'plains') {
      regularHeight = Math.max(waterLevel + 1, regularHeight);
      const riverNoise = fbm2D(x * 0.0055, z * 0.0055, seed + 1414, 2);
      const riverDist = Math.abs(riverNoise - 0.5);
      if (riverDist < 0.032) {
        const t = 1 - riverDist / 0.032;
        regularHeight -= t * 4.5;
      }
    }

    if (mountainBlend > 0.01) {
      const ridgeRaw = fbm2D(x * 0.025, z * 0.025, seed + 909, 3);
      const ridge = Math.pow(1 - Math.abs(ridgeRaw * 2 - 1), 1.5);
      const mountainHeight = baseHeight + ridge * amp;
      const blended = regularHeight * (1 - mountainBlend) + mountainHeight * mountainBlend;
      return Math.min(maxHeight, Math.max(minHeight, Math.round(blended)));
    }

    return Math.min(maxHeight, Math.max(minHeight, Math.round(regularHeight)));
  }

  function isInBounds(x, z) {
    return x >= 0 && x < size && z >= 0 && z < size;
  }

  function isCaveAir(x, y, z, surfaceHeight) {
    if (y <= 1 || y >= surfaceHeight - 3) return false;
    if (y >= waterLevel - 3 && surfaceHeight <= waterLevel + 1) return false;
    return valueNoise3D(x * 0.1, y * 0.13, z * 0.1, seed + 777) > 0.72;
  }

  function pickSpeciesForBiome(biome, roll) {
    let acc = 0;
    for (const entry of biome.speciesWeights) {
      acc += entry.weight;
      if (roll <= acc) {
        return {
          ...TREE_SPECIES_MAP[entry.species],
          mcGroup: entry.mcGroup || 'oak',
        };
      }
    }
    return { ...TREE_SPECIES_MAP.ash, mcGroup: 'oak' };
  }

  function getTreeSpecInCell(cellX, cellZ) {
    const tx =
      cellX * TREE_CELL_SIZE +
      1 +
      Math.floor(cellHash(cellX, cellZ, seed + 611) * (TREE_CELL_SIZE - 2));
    const tz =
      cellZ * TREE_CELL_SIZE +
      1 +
      Math.floor(cellHash(cellX, cellZ, seed + 719) * (TREE_CELL_SIZE - 2));
    if (!isInBounds(tx, tz)) return null;

    const { biome } = sampleBiomeAt(tx, tz, seed, size);
    const r = cellHash(cellX, cellZ, seed + 515);
    if (r > biome.treeChance) return null;

    const baseHeight = getColumnHeight(tx, tz);
    if (baseHeight <= waterLevel || baseHeight >= stonePeakHeight - 1) return null;

    const speciesRoll = cellHash(cellX, cellZ, seed + 823);
    const species = pickSpeciesForBiome(biome, speciesRoll);
    const variantHash = cellHash(cellX, cellZ, seed + 911);

    // Variedade de árvores menores (3-4 blocos) até árvores bem maiores (8-13 blocos)
    const isSmall = variantHash < 0.28;
    const trunkHeight = isSmall
      ? 3 + Math.floor((variantHash / 0.28) * 2) // 3..4
      : species.name === 'cedar'
      ? 7 + Math.floor(variantHash * 6) // 7..12
      : species.name === 'dry'
      ? 5 + Math.floor(variantHash * 4) // 5..8
      : 5 + Math.floor(variantHash * 6); // 5..10

    return { tx, tz, baseHeight, trunkHeight, species, variantHash };
  }

  function getFallenLogInCell(cellX, cellZ) {
    const tx =
      cellX * TREE_CELL_SIZE +
      1 +
      Math.floor(cellHash(cellX, cellZ, seed + 1311) * (TREE_CELL_SIZE - 2));
    const tz =
      cellZ * TREE_CELL_SIZE +
      1 +
      Math.floor(cellHash(cellX, cellZ, seed + 1419) * (TREE_CELL_SIZE - 2));
    if (!isInBounds(tx, tz)) return null;

    const { biome } = sampleBiomeAt(tx, tz, seed, size);
    const r = cellHash(cellX, cellZ, seed + 1515);
    if (r > (biome.fallenLogChance ?? 0.05)) return null;

    const baseHeight = getColumnHeight(tx, tz);
    if (baseHeight <= waterLevel || baseHeight >= stonePeakHeight - 1) return null;

    const axis = cellHash(cellX, cellZ, seed + 1601) > 0.5 ? 'x' : 'z';
    const length = 3 + Math.floor(cellHash(cellX, cellZ, seed + 1701) * 3); // 3..5
    const dx = axis === 'x' ? 1 : 0;
    const dz = axis === 'z' ? 1 : 0;

    for (let i = 1; i < length; i++) {
      const nx = tx + dx * i;
      const nz = tz + dz * i;
      if (!isInBounds(nx, nz) || getColumnHeight(nx, nz) !== baseHeight) {
        return null;
      }
    }

    const species = pickSpeciesForBiome(biome, cellHash(cellX, cellZ, seed + 1823));
    return {
      tx,
      tz,
      baseHeight,
      length,
      axis,
      trunkAxisId: axis === 'x' ? species.trunkXId : species.trunkZId,
    };
  }

  function localIndex(lx, y, lz) {
    return lx + (lz << 4) + (y << 8);
  }

  function pickUndergroundRock(x, y, z) {
    if (y < 18) {
      const n = valueNoise3D(x * 0.08, y * 0.08, z * 0.08, seed + 1901);
      return n > 0.62 ? ROCK_BASALT_COBBLE_ID : ROCK_BASALT_ID;
    }
    if (y < 34) {
      const vein = valueNoise3D(x * 0.07, y * 0.09, z * 0.07, seed + 2003);
      if (vein > 0.72) return ROCK_MARBLE_ID;
      if (vein > 0.67) return ROCK_MARBLE_COBBLE_ID;
      if (vein < 0.28) return ROCK_LIMESTONE_COBBLE_ID;
      return ROCK_STONE_ID;
    }
    const n = valueNoise3D(x * 0.09, y * 0.09, z * 0.09, seed + 2111);
    if (n > 0.72) return ROCK_STONE_COBBLE_ID;
    if (n > 0.66) return ROCK_STONE_MOSSY_ID;
    if (n < 0.26) return ROCK_STONE_COBBLE_MOSSY_ID;
    if (n < 0.34) return ROCK_ID;
    return ROCK_STONE_ID;
  }

  function getOrCreateChunk(cx, cz) {
    const cKey = chunkKey(cx, cz);
    const existing = chunks.get(cKey);
    if (existing) return existing;

    const grid = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * (worldMaxY + 1));
    const tallBaseMap = new Map();
    const leafSamples = [];
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;
    const endX = Math.min(startX + CHUNK_SIZE, size);
    const endZ = Math.min(startZ + CHUNK_SIZE, size);

    for (let x = startX; x < endX; x++) {
      const lx = x - startX;
      for (let z = startZ; z < endZ; z++) {
        const lz = z - startZ;
        const { biome } = sampleBiomeAt(x, z, seed, size);
        const height = getColumnHeight(x, z);
        const patchNoise = fbm2D(x * 0.045, z * 0.045, seed + 1234, 2);

        for (let y = 0; y <= height; y++) {
          if (isCaveAir(x, y, z, height)) continue;

          let id;
          if (y === 0) {
            id = BEDROCK_ID;
          } else if (y === height) {
            if (height < waterLevel) {
              if (patchNoise > 0.62) {
                id = SOIL_GRAVEL_SAND_ID;
              } else if (patchNoise < 0.32) {
                id = SOIL_GRAVEL_ID;
              } else {
                id = SOIL_SAND_ID;
              }
            } else if (height === waterLevel) {
              id = patchNoise > 0.66 ? SOIL_GRAVEL_SAND_ID : SOIL_SAND_ID;
            } else if (height >= stonePeakHeight) {
              if (patchNoise > 0.68) {
                id = ROCK_STONE_COBBLE_ID;
              } else if (patchNoise > 0.6) {
                id = ROCK_MARBLE_ID;
              } else if (patchNoise < 0.28) {
                id = ROCK_LIMESTONE_COBBLE_ID;
              } else {
                id = ROCK_STONE_ID;
              }
            } else if (biome.id === 'drylands') {
              id = patchNoise > 0.45 ? SOIL_DIRT_DRY_ID : SOIL_DIRT_ID;
            } else if (biome.id === 'taiga') {
              id = patchNoise < 0.28 ? SOIL_GRAVEL_MOSSY_ID : GRASS_ID;
            } else if (patchNoise > 0.72) {
              id = SOIL_DIRT_ID;
            } else if (patchNoise > 0.66) {
              id = SOIL_DIRT_DRY_ID;
            } else if (patchNoise < 0.22) {
              id = SOIL_GRAVEL_MOSSY_ID;
            } else {
              id = GRASS_ID;
            }
          } else if (y >= height - 2) {
            if (height <= waterLevel) {
              id = patchNoise > 0.55 ? SOIL_GRAVEL_ID : SOIL_SAND_ID;
            } else {
              id = SOIL_DIRT_ID;
            }
          } else {
            id = pickUndergroundRock(x, y, z);
          }

          grid[localIndex(lx, y, lz)] = id;
        }

        if (height < waterLevel) {
          for (let y = height + 1; y <= waterLevel; y++) {
            grid[localIndex(lx, y, lz)] = WATER_ID;
          }
        } else if (height > waterLevel && height < stonePeakHeight) {
          const topId = grid[localIndex(lx, height, lz)];
          const canGrow =
            topId === GRASS_ID ||
            (biome.id === 'drylands' && (topId === SOIL_DIRT_DRY_ID || topId === SOIL_DIRT_ID)) ||
            ((biome.id === 'taiga' || biome.id === 'mountains') && topId === SOIL_GRAVEL_MOSSY_ID);

          if (canGrow) {
            const r = cellHash(x, z, seed);
            const scale = biome.plantChance / 0.08;
            let plantType = null;
            if (biome.id === 'drylands') {
              if (r < biome.plantChance) plantType = 'grass_vari1';
            } else if (biome.id === 'taiga' || biome.id === 'mountains') {
              if (r < 0.025 * scale) plantType = 'grass_vari1';
              else if (r < 0.045 * scale) plantType = 'grass_plant';
              else if (r < 0.055 * scale) plantType = 'grass_flowers';
            } else {
              if (r < 0.028 * scale) {
                plantType = 'grass_plant';
              } else if (r < 0.05 * scale) {
                plantType = 'grass_vari1';
              } else if (r < 0.062 * scale) {
                plantType = 'grass_flowers';
              } else if (r < 0.07 * scale) {
                plantType = 'grass_verytall';
              } else if (r < 0.076 * scale) {
                const stage = Math.min(4, Math.floor(((r - 0.07 * scale) / (0.006 * scale)) * 4) + 1);
                plantType = `cotton_stage_${Math.max(1, stage)}`;
              }
            }

            if (plantType) {
              grid[localIndex(lx, height + 1, lz)] = getId(plantType);
              if (registry[plantType]?.tallHeight === 2) {
                grid[localIndex(lx, height + 2, lz)] = TALL_TOP_ID;
                tallBaseMap.set(keyOf(x, height + 2, z), plantType);
              }
            }
          }
        }
      }
    }

    const minCellX = Math.floor((startX - 12) / TREE_CELL_SIZE);
    const maxCellX = Math.floor((endX + 12) / TREE_CELL_SIZE);
    const minCellZ = Math.floor((startZ - 12) / TREE_CELL_SIZE);
    const maxCellZ = Math.floor((endZ + 12) / TREE_CELL_SIZE);

    function setTreeBlock(bx, by, bz, blockId) {
      if (bx < startX || bx >= endX || bz < startZ || bz >= endZ || by < 0 || by > worldMaxY) {
        return;
      }
      const idx = localIndex(bx - startX, by, bz - startZ);
      const curId = grid[idx];
      if (curId !== 0) {
        const curType = idToType[curId];
        if (curType === 'tall_plant_top' || registry[curType]?.isPlant) {
          grid[idx] = 0;
          if (
            by + 1 <= worldMaxY &&
            grid[localIndex(bx - startX, by + 1, bz - startZ)] === TALL_TOP_ID
          ) {
            grid[localIndex(bx - startX, by + 1, bz - startZ)] = 0;
          }
        }
      }
      if (grid[idx] === 0 || woodTrunkIds.has(blockId)) {
        grid[idx] = blockId;
      }
    }

    const treeLib = getTreeLibrary();
    for (let cxCell = minCellX; cxCell <= maxCellX; cxCell++) {
      for (let czCell = minCellZ; czCell <= maxCellZ; czCell++) {
        const tree = getTreeSpecInCell(cxCell, czCell);
        if (tree) {
          const variants = treeLib[tree.species.mcGroup];
          if (variants && variants.length > 0) {
            const picked = variants[Math.floor(tree.variantHash * variants.length) % variants.length];
            const rot = Math.floor(cellHash(cxCell, czCell, seed + 2021) * 4) % 4;
            for (const b of picked.blocks) {
              let rx = b.dx;
              let rz = b.dz;
              let bType = b.type;
              if (rot === 1) {
                rx = -b.dz;
                rz = b.dx;
                if (bType.endsWith('__x')) bType = `${bType.slice(0, -3)}__z`;
                else if (bType.endsWith('__z')) bType = `${bType.slice(0, -3)}__x`;
              } else if (rot === 2) {
                rx = -b.dx;
                rz = -b.dz;
              } else if (rot === 3) {
                rx = b.dz;
                rz = -b.dx;
                if (bType.endsWith('__x')) bType = `${bType.slice(0, -3)}__z`;
                else if (bType.endsWith('__z')) bType = `${bType.slice(0, -3)}__x`;
              }
              const bid = getId(bType);
              if (bid) {
                setTreeBlock(tree.tx + rx, tree.baseHeight + b.dy, tree.tz + rz, bid);
              }
            }
          } else {
            buildTreeStructure(setTreeBlock, tree);
          }
          continue;
        }
        const fallenLog = getFallenLogInCell(cxCell, czCell);
        if (fallenLog) {
          buildFallenLogStructure(setTreeBlock, fallenLog);
        }
      }
    }

    const savedList = chunkMods.get(cKey);
    if (savedList) {
      for (const [bx, by, bz, blockType] of savedList) {
        if (bx < startX || bx >= endX || bz < startZ || bz >= endZ || by < 0 || by > worldMaxY) {
          continue;
        }
        const lx = bx - startX;
        const lz = bz - startZ;
        const idx = localIndex(lx, by, lz);
        if (!blockType) {
          grid[idx] = 0;
          tallBaseMap.delete(keyOf(bx, by, bz));
        } else {
          const bid = typeToId.get(blockType);
          if (bid) {
            grid[idx] = bid;
            if (registry[blockType]?.tallHeight === 2 && by + 1 <= worldMaxY) {
              grid[localIndex(lx, by + 1, lz)] = TALL_TOP_ID;
              tallBaseMap.set(keyOf(bx, by + 1, bz), blockType);
            }
          }
        }
      }
    }

    const centerBlockX = (startX + endX - 1) * 0.5;
    const centerBlockZ = (startZ + endZ - 1) * 0.5;

    const group = new THREE.Group();
    group.visible = false;
    rootGroup.add(group);

    const chunk = {
      cx,
      cz,
      startX,
      startZ,
      endX,
      endZ,
      centerX: centerBlockX * blockSize - halfOffset,
      centerZ: centerBlockZ * blockSize - halfOffset,
      grid,
      tallBaseMap,
      leafSamples,
      group,
      solidMesh: null,
      built: false,
    };
    chunks.set(cKey, chunk);
    return chunk;
  }

  function getVoxelIdGlobal(bx, by, bz) {
    if (!isInBounds(bx, bz) || by < 0 || by > worldMaxY) return 0;
    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const chunk = chunks.get(chunkKey(cx, cz));
    if (!chunk) {
      const h = getColumnHeight(bx, bz);
      if (by <= h && !isCaveAir(bx, by, bz, h)) return 255;
      if (h < waterLevel && by <= waterLevel) return WATER_ID;
      return 0;
    }
    return chunk.grid[localIndex(bx - chunk.startX, by, bz - chunk.startZ)];
  }

  function getBlockType(bx, by, bz) {
    const id = getVoxelIdGlobal(bx, by, bz);
    if (id === 0 || id === 255) return null;
    if (id === TALL_TOP_ID) {
      const cx = Math.floor(bx / CHUNK_SIZE);
      const cz = Math.floor(bz / CHUNK_SIZE);
      const chunk = chunks.get(chunkKey(cx, cz));
      return chunk?.tallBaseMap.get(keyOf(bx, by, bz)) ?? null;
    }
    return baseBlockType(idToType[id] ?? null);
  }

  function disposeChunkMeshes(chunk) {
    chunk.solidMesh = null;
    chunk.leafSamples.length = 0;
    while (chunk.group.children.length > 0) {
      const child = chunk.group.children[0];
      chunk.group.remove(child);
      if (child.isInstancedMesh) {
        child.dispose();
      } else if (child.isMesh && child.geometry) {
        child.geometry.dispose();
      }
    }
    chunk.built = false;
  }

  function buildChunkMeshes(chunk) {
    disposeChunkMeshes(chunk);

    const positions = [];
    const normals = [];
    const colors = [];
    const uvs = [];
    const indicesByKey = {};
    for (const key of Object.keys(solidAtlas.materialIndexByKey)) {
      indicesByKey[key] = [];
    }
    let vertexOffset = 0;

    const plantGroups = new Map();
    const waters = [];
    const { grid, startX, startZ, endX, endZ } = chunk;
    const halfBlock = blockSize * 0.5;

    function getLocalOrGlobalId(lx, y, lz) {
      if (y < 0 || y > worldMaxY) return 0;
      if (
        lx >= 0 &&
        lx < CHUNK_SIZE &&
        lz >= 0 &&
        lz < CHUNK_SIZE &&
        startX + lx < endX &&
        startZ + lz < endZ
      ) {
        return grid[localIndex(lx, y, lz)];
      }
      return getVoxelIdGlobal(startX + lx, y, startZ + lz);
    }

    function isOpaqueOrSameLeafLocal(lx, y, lz, selfType, selfIsLeaves) {
      const nid = getLocalOrGlobalId(lx, y, lz);
      if (nid === 0) return false;
      if (nid === 255) return true;
      const nType = baseBlockType(idToType[nid]);
      if (selfIsLeaves && registry[nType]?.isLeaves) return true;
      return Boolean(registry[nType]?.opaque);
    }

    function isOpaqueBlockAt(lx, y, lz) {
      const nid = getLocalOrGlobalId(lx, y, lz);
      if (nid === 0) return false;
      if (nid === 255) return true;
      return Boolean(registry[baseBlockType(idToType[nid])]?.opaque);
    }

    function computeVertexAO(lx, y, lz, dir, vx, vy, vz) {
      const [dx, dy, dz] = dir;
      const nX = lx + dx;
      const nY = y + dy;
      const nZ = lz + dz;

      let side1 = 0;
      let side2 = 0;
      let corner = 0;

      if (dx !== 0) {
        const sy = vy >= halfBlock ? 1 : -1;
        const sz = vz >= 0 ? 1 : -1;
        side1 = isOpaqueBlockAt(nX, nY + sy, nZ) ? 1 : 0;
        side2 = isOpaqueBlockAt(nX, nY, nZ + sz) ? 1 : 0;
        corner = side1 && side2 ? 1 : isOpaqueBlockAt(nX, nY + sy, nZ + sz) ? 1 : 0;
      } else if (dy !== 0) {
        const sx = vx >= 0 ? 1 : -1;
        const sz = vz >= 0 ? 1 : -1;
        side1 = isOpaqueBlockAt(nX + sx, nY, nZ) ? 1 : 0;
        side2 = isOpaqueBlockAt(nX, nY, nZ + sz) ? 1 : 0;
        corner = side1 && side2 ? 1 : isOpaqueBlockAt(nX + sx, nY, nZ + sz) ? 1 : 0;
      } else {
        const sx = vx >= 0 ? 1 : -1;
        const sy = vy >= halfBlock ? 1 : -1;
        side1 = isOpaqueBlockAt(nX + sx, nY, nZ) ? 1 : 0;
        side2 = isOpaqueBlockAt(nX, nY + sy, nZ) ? 1 : 0;
        corner = side1 && side2 ? 1 : isOpaqueBlockAt(nX + sx, nY + sy, nZ) ? 1 : 0;
      }

      const occ = side1 + side2 + corner;
      // 0: 1.0 | 1: 0.86 | 2: 0.72 | 3: 0.58
      return 1.0 - occ * 0.14;
    }

    function pushFace(face, wx, wy, wz, targetIndices, lx, y, lz, applyAO, tint = null) {
      const fPos = face.positions;
      const fNorm = face.normals;
      const fUv = face.uvs;
      const vCount = fPos.length / 3;
      const tr = tint ? tint[0] : 1;
      const tg = tint ? tint[1] : 1;
      const tb = tint ? tint[2] : 1;

      for (let i = 0; i < vCount; i++) {
        const px = fPos[i * 3];
        const py = fPos[i * 3 + 1];
        const pz = fPos[i * 3 + 2];

        positions.push(px + wx, py + wy, pz + wz);
        normals.push(fNorm[i * 3], fNorm[i * 3 + 1], fNorm[i * 3 + 2]);
        uvs.push(fUv[i * 2], fUv[i * 2 + 1]);

        const ao = applyAO && face.dir ? computeVertexAO(lx, y, lz, face.dir, px, py, pz) : 1.0;
        colors.push(ao * tr, ao * tg, ao * tb);
      }

      for (const idx of face.indices) {
        targetIndices.push(vertexOffset + idx);
      }
      vertexOffset += vCount;
    }

    const widthX = endX - startX;
    const widthZ = endZ - startZ;

    for (let y = 0; y <= worldMaxY; y++) {
      for (let lz = 0; lz < widthZ; lz++) {
        const bz = startZ + lz;
        for (let lx = 0; lx < widthX; lx++) {
          const id = grid[localIndex(lx, y, lz)];
          if (id === 0 || id === TALL_TOP_ID) continue;

          const bx = startX + lx;
          const type = idToType[id];
          const baseType = baseBlockType(type);
          const blockDef = registry[baseType];
          if (!blockDef) continue;

          if (blockDef.isPlant) {
            let list = plantGroups.get(type);
            if (!list) {
              list = [];
              plantGroups.set(type, list);
            }
            list.push({ x: bx, y, z: bz });
            continue;
          }

          if (id === WATER_ID) {
            if (getLocalOrGlobalId(lx, y + 1, lz) === 0) {
              waters.push({ x: bx, y, z: bz });
            }
            continue;
          }

          const faceTemplates = solidAtlas.templates[type];
          if (!faceTemplates) continue;

          const wx = bx * blockSize - halfOffset;
          const wy = y * blockSize;
          const wz = bz * blockSize - halfOffset;
          let anyExposed = false;
          let topExposed = false;
          let bottomExposed = false;
          const colBiome = id === GRASS_ID ? sampleBiomeAt(bx, bz, seed, size).biome : null;
          const grassTint = colBiome ? colBiome.grassTint : null;

          for (let fi = 0; fi < faceTemplates.length; fi++) {
            const face = faceTemplates[fi];
            const [dx, dy, dz] = face.dir;
            if (isOpaqueOrSameLeafLocal(lx + dx, y + dy, lz + dz, type, blockDef.isLeaves)) {
              continue;
            }

            anyExposed = true;
            if (dy > 0) topExposed = true;
            if (dy < 0) bottomExposed = true;

            const targetIndices = indicesByKey[face.materialKey];
            if (targetIndices) {
              pushFace(face, wx, wy, wz, targetIndices, lx, y, lz, !blockDef.isLeaves, grassTint);
            }
          }

          if (blockDef.isLeaves && anyExposed) {
            const variants = solidAtlas.templates.leaves_arborea_variants;
            const transKey = `${type}_transition`;
            if (variants && variants.length > 0 && indicesByKey[transKey]) {
              const vIdx = Math.abs(bx * 7 + y * 13 + bz * 19) % variants.length;
              pushFace(variants[vIdx], wx, wy, wz, indicesByKey[transKey], lx, y, lz, false);
            }
            if (bottomExposed && chunk.leafSamples.length < 48) {
              chunk.leafSamples.push({ x: wx, y: wy, z: wz, type });
            }
          }

          // Transições de grama e terra (Soil_Dirt) sobre blocos vizinhos
          if (topExposed && !blockDef.isLeaves && !woodTrunkIds.has(id)) {
            if (id !== GRASS_ID && solidAtlas.templates.transition_grass_dirs) {
              const tTint = sampleBiomeAt(bx, bz, seed, size).biome.grassTint;
              for (const { dir, quad } of solidAtlas.templates.transition_grass_dirs) {
                if (getLocalOrGlobalId(lx + dir[0], y, lz + dir[2]) === GRASS_ID) {
                  pushFace(quad, wx, wy, wz, indicesByKey.transition_grass, lx, y, lz, false, tTint);
                }
              }
            }
            if (
              id !== SOIL_DIRT_ID &&
              id !== GRASS_ID &&
              solidAtlas.templates.transition_soil_dirt_dirs
            ) {
              for (const { dir, quad } of solidAtlas.templates.transition_soil_dirt_dirs) {
                if (getLocalOrGlobalId(lx + dir[0], y, lz + dir[2]) === SOIL_DIRT_ID) {
                  pushFace(quad, wx, wy, wz, indicesByKey.transition_soil_dirt, lx, y, lz, false);
                }
              }
            }
          }
        }
      }
    }

    if (positions.length > 0) {
      const solidGeo = new THREE.BufferGeometry();
      solidGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      solidGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
      solidGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      solidGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

      const mergedIndices = [];
      for (const [key, list] of Object.entries(indicesByKey)) {
        if (list.length === 0) continue;
        const start = mergedIndices.length;
        for (let i = 0; i < list.length; i++) {
          mergedIndices.push(list[i]);
        }
        solidGeo.addGroup(start, list.length, solidAtlas.materialIndexByKey[key]);
      }

      solidGeo.setIndex(mergedIndices);
      solidGeo.computeBoundingSphere();

      const solidMesh = new THREE.Mesh(solidGeo, solidAtlas.materials);
      solidMesh.castShadow = currentShadowsEnabled;
      solidMesh.receiveShadow = currentShadowsEnabled;
      chunk.solidMesh = solidMesh;
      chunk.group.add(solidMesh);
    }

    const plantColor = new THREE.Color();
    for (const [plantType, list] of plantGroups.entries()) {
      if (list.length === 0) continue;
      const plantBlock = registry[plantType];
      const plantMesh = new THREE.InstancedMesh(
        plantBlock.geometry,
        plantBlock.material,
        list.length
      );
      list.forEach((voxel, index) => {
        translationMatrix.makeTranslation(
          voxel.x * blockSize - halfOffset,
          voxel.y * blockSize,
          voxel.z * blockSize - halfOffset
        );
        instanceMatrix.multiplyMatrices(translationMatrix, plantBlock.baseMatrix);
        plantMesh.setMatrixAt(index, instanceMatrix);
        const pt = sampleBiomeAt(voxel.x, voxel.z, seed, size).biome.plantTint;
        plantColor.setRGB(pt[0], pt[1], pt[2]);
        plantMesh.setColorAt(index, plantColor);
      });
      plantMesh.instanceMatrix.needsUpdate = true;
      if (plantMesh.instanceColor) plantMesh.instanceColor.needsUpdate = true;
      plantMesh.computeBoundingSphere();
      chunk.group.add(plantMesh);
    }

    if (waters.length > 0) {
      const waterBlock = registry.water;
      const waterMesh = new THREE.InstancedMesh(
        waterBlock.geometry,
        waterBlock.material,
        waters.length
      );
      waterMesh.renderOrder = 2;
      waters.forEach((voxel, index) => {
        translationMatrix.makeTranslation(
          voxel.x * blockSize - halfOffset,
          voxel.y * blockSize,
          voxel.z * blockSize - halfOffset
        );
        waterMesh.setMatrixAt(index, translationMatrix);
      });
      waterMesh.instanceMatrix.needsUpdate = true;
      waterMesh.computeBoundingSphere();
      chunk.group.add(waterMesh);
    }

    exploredChunks.add(chunkKey(chunk.cx, chunk.cz));
    chunk.built = true;
  }

  function sampleLeafNear(playerX, playerZ, radiusBlocks = 28) {
    const bx = Math.floor((playerX + halfOffset) / blockSize + 0.5);
    const bz = Math.floor((playerZ + halfOffset) / blockSize + 0.5);
    const pcx = Math.floor(bx / CHUNK_SIZE);
    const pcz = Math.floor(bz / CHUNK_SIZE);
    const rChunks = Math.ceil(radiusBlocks / CHUNK_SIZE);

    const candidates = [];
    for (let dx = -rChunks; dx <= rChunks; dx++) {
      for (let dz = -rChunks; dz <= rChunks; dz++) {
        const chunk = chunks.get(chunkKey(pcx + dx, pcz + dz));
        if (chunk?.built && chunk.leafSamples.length > 0) {
          candidates.push(chunk);
        }
      }
    }
    if (candidates.length === 0) return null;
    const chosenChunk = candidates[Math.floor(Math.random() * candidates.length)];
    return chosenChunk.leafSamples[Math.floor(Math.random() * chosenChunk.leafSamples.length)];
  }

  function ensureSpawnChunks(bx, bz) {
    const pcx = Math.max(0, Math.min(maxChunkIndex, Math.floor(bx / CHUNK_SIZE)));
    const pcz = Math.max(0, Math.min(maxChunkIndex, Math.floor(bz / CHUNK_SIZE)));

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        if (Math.abs(dx) + Math.abs(dz) > 1) continue;
        const cx = pcx + dx;
        const cz = pcz + dz;
        if (cx < 0 || cx > maxChunkIndex || cz < 0 || cz > maxChunkIndex) continue;
        const chunk = getOrCreateChunk(cx, cz);
        if (!chunk.built) {
          buildChunkMeshes(chunk);
        }
        chunk.group.visible = true;
      }
    }
  }

  function updateChunks(playerX, playerZ) {
    lastPlayerX = playerX;
    lastPlayerZ = playerZ;

    const bx = Math.floor((playerX + halfOffset) / blockSize + 0.5);
    const bz = Math.floor((playerZ + halfOffset) / blockSize + 0.5);
    const pcx = Math.max(0, Math.min(maxChunkIndex, Math.floor(bx / CHUNK_SIZE)));
    const pcz = Math.max(0, Math.min(maxChunkIndex, Math.floor(bz / CHUNK_SIZE)));

    const chunkRadius = Math.ceil(currentViewDistance / CHUNK_SIZE) + 1;
    const minCx = Math.max(0, pcx - chunkRadius);
    const maxCx = Math.min(maxChunkIndex, pcx + chunkRadius);
    const minCz = Math.max(0, pcz - chunkRadius);
    const maxCz = Math.min(maxChunkIndex, pcz + chunkRadius);

    const maxDist = (currentViewDistance + CHUNK_SIZE * 0.75) * blockSize;
    const maxDistSq = maxDist * maxDist;
    const unloadDist = (currentViewDistance + UNLOAD_MARGIN_BLOCKS) * blockSize;
    const unloadDistSq = unloadDist * unloadDist;
    const shadowDist = currentShadowDistance * blockSize;
    const shadowDistSq = shadowDist * shadowDist;

    for (const chunk of chunks.values()) {
      const dx = chunk.centerX - playerX;
      const dz = chunk.centerZ - playerZ;
      const distSq = dx * dx + dz * dz;

      if (chunk.built && distSq > unloadDistSq) {
        disposeChunkMeshes(chunk);
        chunk.group.visible = false;
        continue;
      }

      const visible = chunk.built && distSq <= maxDistSq;
      chunk.group.visible = visible;
      if (visible && chunk.solidMesh) {
        const nearShadow = currentShadowsEnabled && distSq <= shadowDistSq;
        chunk.solidMesh.castShadow = nearShadow;
        chunk.solidMesh.receiveShadow = nearShadow;
      }
    }

    const pending = [];
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const key = chunkKey(cx, cz);
        const existing = chunks.get(key);
        if (existing?.built) continue;

        const centerX = ((cx + 0.5) * CHUNK_SIZE - 0.5) * blockSize - halfOffset;
        const centerZ = ((cz + 0.5) * CHUNK_SIZE - 0.5) * blockSize - halfOffset;
        const dx = centerX - playerX;
        const dz = centerZ - playerZ;
        const distSq = dx * dx + dz * dz;
        if (distSq <= maxDistSq) {
          pending.push({ cx, cz, distSq });
        }
      }
    }

    if (pending.length === 0) return false;

    pending.sort((a, b) => a.distSq - b.distSq);
    const count = Math.min(CHUNKS_PER_FRAME, pending.length);
    for (let i = 0; i < count; i++) {
      const { cx, cz, distSq } = pending[i];
      const chunk = getOrCreateChunk(cx, cz);
      buildChunkMeshes(chunk);
      chunk.group.visible = true;
      if (chunk.solidMesh) {
        const nearShadow = currentShadowsEnabled && distSq <= shadowDistSq;
        chunk.solidMesh.castShadow = nearShadow;
        chunk.solidMesh.receiveShadow = nearShadow;
      }
    }

    return true;
  }

  function setViewDistance(blocks) {
    currentViewDistance = blocks;
    updateChunks(lastPlayerX, lastPlayerZ);
  }

  function setShadowConfig(enabled, distanceBlocks) {
    currentShadowsEnabled = enabled;
    currentShadowDistance = distanceBlocks;
    updateChunks(lastPlayerX, lastPlayerZ);
  }

  function hasSolidBlock(bx, by, bz) {
    const id = getVoxelIdGlobal(bx, by, bz);
    if (id === 0 || id === TALL_TOP_ID) return false;
    if (id === 255) return true;
    return Boolean(registry[idToType[id]]?.solid);
  }

  function isWaterAt(bx, by, bz) {
    return getVoxelIdGlobal(bx, by, bz) === WATER_ID;
  }

  function enqueueWater(bx, by, bz) {
    if (!isInBounds(bx, bz) || by < 0 || by > worldMaxY) return;
    const k = keyOf(bx, by, bz);
    if (waterFlowSet.has(k)) return;
    waterFlowSet.add(k);
    waterFlowQueue.push({ bx, by, bz });
  }

  function enqueueWaterAround(bx, by, bz) {
    const checkOffsets = [
      [0, 0, 0],
      [1, 0, 0],
      [-1, 0, 0],
      [0, 0, 1],
      [0, 0, -1],
      [0, 1, 0],
      [0, -1, 0],
    ];
    for (const [dx, dy, dz] of checkOffsets) {
      const nx = bx + dx;
      const ny = by + dy;
      const nz = bz + dz;
      if (getVoxelIdGlobal(nx, ny, nz) === WATER_ID) {
        enqueueWater(nx, ny, nz);
      }
    }
  }

  function canWaterReplace(bx, by, bz) {
    if (!isInBounds(bx, bz) || by < 0 || by > worldMaxY) return false;
    const id = getVoxelIdGlobal(bx, by, bz);
    if (id === 0) return true;
    const type = idToType[id];
    return Boolean(type && registry[type]?.isPlant);
  }

  function setWaterAt(bx, by, bz, depth, dirtyChunks) {
    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const chunk = getOrCreateChunk(cx, cz);
    const lx = bx - chunk.startX;
    const lz = bz - chunk.startZ;
    const curId = chunk.grid[localIndex(lx, by, lz)];

    if (curId !== 0 && curId !== WATER_ID) {
      const curType = idToType[curId];
      if (curType && registry[curType]?.tallHeight === 2 && by + 1 <= worldMaxY) {
        chunk.grid[localIndex(lx, by + 1, lz)] = 0;
        chunk.tallBaseMap.delete(keyOf(bx, by + 1, bz));
      }
    }

    chunk.grid[localIndex(lx, by, lz)] = WATER_ID;
    waterDepthMap.set(keyOf(bx, by, bz), depth);
    dirtyChunks.add(chunk);
    enqueueWater(bx, by, bz);
  }

  function stepWaterFlow(maxOps = 24) {
    if (waterFlowQueue.length === 0) return false;

    const dirtyChunks = new Set();
    let ops = 0;

    while (waterFlowQueue.length > 0 && ops < maxOps) {
      const { bx, by, bz } = waterFlowQueue.shift();
      waterFlowSet.delete(keyOf(bx, by, bz));
      ops++;

      if (getVoxelIdGlobal(bx, by, bz) !== WATER_ID) continue;
      const depth = waterDepthMap.get(keyOf(bx, by, bz)) ?? 0;

      if (by > 1 && canWaterReplace(bx, by - 1, bz)) {
        setWaterAt(bx, by - 1, bz, 0, dirtyChunks);
        continue;
      }

      if (depth < 7) {
        const nextDepth = depth + 1;
        const sideDirs = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ];
        for (const [dx, dz] of sideDirs) {
          const nx = bx + dx;
          const nz = bz + dz;
          if (canWaterReplace(nx, by, nz)) {
            setWaterAt(nx, by, nz, nextDepth, dirtyChunks);
          }
        }
      }
    }

    for (const chunk of dirtyChunks) {
      buildChunkMeshes(chunk);
    }

    return dirtyChunks.size > 0;
  }

  function removeBlock(bx, by, bz) {
    if (!isInBounds(bx, bz) || by < 0 || by > worldMaxY) return null;
    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const chunk = getOrCreateChunk(cx, cz);

    const lx = bx - chunk.startX;
    const lz = bz - chunk.startZ;
    let targetY = by;
    let id = chunk.grid[localIndex(lx, targetY, lz)];
    if (id === 0) return null;

    let removedType = baseBlockType(idToType[id]);
    if (id === TALL_TOP_ID) {
      targetY = by - 1;
      id = chunk.grid[localIndex(lx, targetY, lz)];
      if (id === 0) return null;
      removedType = baseBlockType(idToType[id]);
    }

    if (!registry[removedType]?.breakable) {
      return null;
    }

    chunk.grid[localIndex(lx, targetY, lz)] = 0;
    recordModification(bx, targetY, bz, null);

    if (registry[removedType]?.tallHeight === 2 && targetY + 1 <= worldMaxY) {
      chunk.grid[localIndex(lx, targetY + 1, lz)] = 0;
      chunk.tallBaseMap.delete(keyOf(bx, targetY + 1, bz));
      recordModification(bx, targetY + 1, bz, null);
    }

    if (targetY + 1 <= worldMaxY) {
      const aboveId = chunk.grid[localIndex(lx, targetY + 1, lz)];
      const aboveType = aboveId ? idToType[aboveId] : null;
      if (aboveType && registry[aboveType]?.isPlant) {
        if (registry[aboveType]?.tallHeight === 2 && targetY + 2 <= worldMaxY) {
          chunk.grid[localIndex(lx, targetY + 2, lz)] = 0;
          chunk.tallBaseMap.delete(keyOf(bx, targetY + 2, bz));
          recordModification(bx, targetY + 2, bz, null);
        }
        chunk.grid[localIndex(lx, targetY + 1, lz)] = 0;
        recordModification(bx, targetY + 1, bz, null);
      }
    }

    buildChunkMeshes(chunk);

    const neighborChunksToRebuild = [];
    if (lx === 0 && cx > 0) neighborChunksToRebuild.push([cx - 1, cz]);
    if (lx === CHUNK_SIZE - 1 && cx < maxChunkIndex) neighborChunksToRebuild.push([cx + 1, cz]);
    if (lz === 0 && cz > 0) neighborChunksToRebuild.push([cx, cz - 1]);
    if (lz === CHUNK_SIZE - 1 && cz < maxChunkIndex) neighborChunksToRebuild.push([cx, cz + 1]);

    for (const [ncx, ncz] of neighborChunksToRebuild) {
      const nChunk = chunks.get(chunkKey(ncx, ncz));
      if (nChunk?.built) buildChunkMeshes(nChunk);
    }

    enqueueWaterAround(bx, targetY, bz);
    return removedType;
  }

  function fellTreeAt(bx, by, bz) {
    const isTrunk = (type) => Boolean(type && type.startsWith('wood_trunk'));
    const isLeaf = (type) => Boolean(type && registry[type]?.isLeaves);

    const trunkQueue = [];
    const visitedTrunks = new Set();
    const trunkBlocks = [];
    const dirtyChunks = new Set();

    const seedNeighbors = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
      [1, 1, 0], [-1, 1, 0], [0, 1, 1], [0, 1, -1],
      [1, -1, 0], [-1, -1, 0], [0, -1, 1], [0, -1, -1],
      [1, 0, 1], [1, 0, -1], [-1, 0, 1], [-1, 0, -1],
    ];

    for (const [dx, dy, dz] of seedNeighbors) {
      const nx = bx + dx;
      const ny = by + dy;
      const nz = bz + dz;
      const t = getBlockType(nx, ny, nz);
      if (isTrunk(t)) {
        const k = keyOf(nx, ny, nz);
        if (!visitedTrunks.has(k)) {
          visitedTrunks.add(k);
          trunkQueue.push([nx, ny, nz, t]);
        }
      }
    }

    while (trunkQueue.length > 0 && trunkBlocks.length < 180) {
      const [tx, ty, tz, tType] = trunkQueue.shift();
      trunkBlocks.push({ bx: tx, by: ty, bz: tz, type: tType });

      for (const [dx, dy, dz] of seedNeighbors) {
        const nx = tx + dx;
        const ny = ty + dy;
        const nz = tz + dz;
        if (!isInBounds(nx, nz) || ny < 0 || ny > worldMaxY) continue;
        const k = keyOf(nx, ny, nz);
        if (visitedTrunks.has(k)) continue;
        const nt = getBlockType(nx, ny, nz);
        if (isTrunk(nt)) {
          visitedTrunks.add(k);
          trunkQueue.push([nx, ny, nz, nt]);
        }
      }
    }

    const leafSet = new Set();
    const leafCoords = [];
    const originList = [{ bx, by, bz }, ...trunkBlocks];
    for (const tb of originList) {
      for (let dx = -3; dx <= 3; dx++) {
        for (let dy = -2; dy <= 3; dy++) {
          for (let dz = -3; dz <= 3; dz++) {
            if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) > 4) continue;
            const nx = tb.bx + dx;
            const ny = tb.by + dy;
            const nz = tb.bz + dz;
            if (!isInBounds(nx, nz) || ny < 0 || ny > worldMaxY) continue;
            const k = keyOf(nx, ny, nz);
            if (leafSet.has(k)) continue;
            const lt = getBlockType(nx, ny, nz);
            if (isLeaf(lt)) {
              leafSet.add(k);
              leafCoords.push([nx, ny, nz]);
            }
          }
        }
      }
    }

    const clearVoxel = (vx, vy, vz) => {
      const cx = Math.floor(vx / CHUNK_SIZE);
      const cz = Math.floor(vz / CHUNK_SIZE);
      const chunk = chunks.get(chunkKey(cx, cz));
      if (!chunk) return;
      const lx = vx - chunk.startX;
      const lz = vz - chunk.startZ;
      chunk.grid[localIndex(lx, vy, lz)] = 0;
      recordModification(vx, vy, vz, null);
      dirtyChunks.add(chunk);
    };

    for (const tb of trunkBlocks) {
      clearVoxel(tb.bx, tb.by, tb.bz);
    }
    for (const [lx, ly, lz] of leafCoords) {
      clearVoxel(lx, ly, lz);
    }

    for (const chunk of dirtyChunks) {
      buildChunkMeshes(chunk);
    }

    return trunkBlocks;
  }

  const leafDecayQueue = [];
  const leafDecaySet = new Set();

  function scheduleLeafDecayNear(bx, by, bz, radius = 4) {
    for (let dx = -radius; dx <= radius; dx++) {
      for (let dy = -2; dy <= radius + 2; dy++) {
        for (let dz = -radius; dz <= radius; dz++) {
          const nx = bx + dx;
          const ny = by + dy;
          const nz = bz + dz;
          if (!isInBounds(nx, nz) || ny < 0 || ny > worldMaxY) continue;
          const t = getBlockType(nx, ny, nz);
          if (t && registry[t]?.isLeaves) {
            const k = keyOf(nx, ny, nz);
            if (!leafDecaySet.has(k)) {
              leafDecaySet.add(k);
              leafDecayQueue.push([nx, ny, nz]);
            }
          }
        }
      }
    }
  }

  function isLeafConnectedToTrunk(startX, startY, startZ) {
    const queue = [[startX, startY, startZ, 0]];
    const visited = new Set([keyOf(startX, startY, startZ)]);
    const dirs = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
    ];

    while (queue.length > 0) {
      const [cx, cy, cz, dist] = queue.shift();
      if (dist >= 4) continue;
      for (const [dx, dy, dz] of dirs) {
        const nx = cx + dx;
        const ny = cy + dy;
        const nz = cz + dz;
        if (!isInBounds(nx, nz) || ny < 0 || ny > worldMaxY) continue;
        const k = keyOf(nx, ny, nz);
        if (visited.has(k)) continue;
        const t = getBlockType(nx, ny, nz);
        if (!t) continue;
        if (t.startsWith('wood_trunk')) return true;
        if (registry[t]?.isLeaves) {
          visited.add(k);
          queue.push([nx, ny, nz, dist + 1]);
        }
      }
    }
    return false;
  }

  function stepLeafDecay(maxChecks = 10) {
    if (leafDecayQueue.length === 0) return;
    const dirtyChunks = new Set();
    let checks = 0;

    while (leafDecayQueue.length > 0 && checks < maxChecks) {
      const [lx, ly, lz] = leafDecayQueue.shift();
      leafDecaySet.delete(keyOf(lx, ly, lz));
      checks++;

      const t = getBlockType(lx, ly, lz);
      if (!t || !registry[t]?.isLeaves) continue;
      if (isLeafConnectedToTrunk(lx, ly, lz)) continue;

      const cx = Math.floor(lx / CHUNK_SIZE);
      const cz = Math.floor(lz / CHUNK_SIZE);
      const chunk = chunks.get(chunkKey(cx, cz));
      if (!chunk) continue;
      chunk.grid[localIndex(lx - chunk.startX, ly, lz - chunk.startZ)] = 0;
      recordModification(lx, ly, lz, null);
      dirtyChunks.add(chunk);

      scheduleLeafDecayNear(lx, ly, lz, 1);
    }

    for (const chunk of dirtyChunks) {
      buildChunkMeshes(chunk);
    }
  }

  function placeBlock(bx, by, bz, type, axis = 'y') {
    if (!isInBounds(bx, bz) || by < 0 || by > worldMaxY) return false;
    const orientedType =
      (axis === 'x' || axis === 'z') && typeToId.has(`${type}__${axis}`)
        ? `${type}__${axis}`
        : type;
    const id = typeToId.get(orientedType);
    if (!id) return false;

    const cx = Math.floor(bx / CHUNK_SIZE);
    const cz = Math.floor(bz / CHUNK_SIZE);
    const chunk = getOrCreateChunk(cx, cz);

    const lx = bx - chunk.startX;
    const lz = bz - chunk.startZ;
    const existingId = chunk.grid[localIndex(lx, by, lz)];
    if (existingId !== 0 && existingId !== WATER_ID) {
      return false;
    }

    if (registry[type]?.isPlant && !hasSolidBlock(bx, by - 1, bz)) {
      return false;
    }

    if (registry[type]?.tallHeight === 2) {
      if (by + 1 > worldMaxY) return false;
      const aboveId = chunk.grid[localIndex(lx, by + 1, lz)];
      if (aboveId !== 0 && aboveId !== WATER_ID) {
        return false;
      }
      chunk.grid[localIndex(lx, by + 1, lz)] = TALL_TOP_ID;
      chunk.tallBaseMap.set(keyOf(bx, by + 1, bz), type);
    }

    chunk.grid[localIndex(lx, by, lz)] = id;
    recordModification(bx, by, bz, orientedType);
    buildChunkMeshes(chunk);
    enqueueWaterAround(bx, by, bz);
    return true;
  }

  function raycastBlock(origin, direction, maxDistance = 5 * blockSize) {
    const step = 0.05 * blockSize;
    const steps = Math.floor(maxDistance / step);

    let prevBx = Math.floor((origin.x + halfOffset) / blockSize + 0.5);
    let prevBy = Math.floor(origin.y / blockSize);
    let prevBz = Math.floor((origin.z + halfOffset) / blockSize + 0.5);

    for (let i = 1; i <= steps; i++) {
      const dist = i * step;
      const wx = origin.x + direction.x * dist;
      const wy = origin.y + direction.y * dist;
      const wz = origin.z + direction.z * dist;

      const bx = Math.floor((wx + halfOffset) / blockSize + 0.5);
      const by = Math.floor(wy / blockSize);
      const bz = Math.floor((wz + halfOffset) / blockSize + 0.5);

      const id = getVoxelIdGlobal(bx, by, bz);
      if (id !== 0 && id !== WATER_ID && id !== 255) {
        return { bx, by, bz, prevBx, prevBy, prevBz };
      }

      prevBx = bx;
      prevBy = by;
      prevBz = bz;
    }
    return null;
  }

  function findDrySpawn(centerBx, centerBz) {
    const maxRadius = Math.min(200, Math.floor(size / 2) - 2);
    for (let r = 0; r <= maxRadius; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const bx = centerBx + dx;
          const bz = centerBz + dz;
          if (!isInBounds(bx, bz)) continue;
          const h = getColumnHeight(bx, bz);
          if (h >= waterLevel && h < stonePeakHeight) {
            return { bx, bz };
          }
        }
      }
    }
    return { bx: centerBx, bz: centerBz };
  }

  return {
    group: rootGroup,
    worldData: {
      size,
      blockSize,
      halfOffset,
      ensureSpawnChunks,
      updateChunks,
      stepWaterFlow,
      sampleLeafNear,
      setViewDistance,
      setShadowConfig,
      hasSolidBlock,
      isWaterAt,
      getBlockType,
      getBiomeAt: (bx, bz) => sampleBiomeAt(bx, bz, seed, size),
      getColumnSurfaceY: (bx, bz) => (getColumnHeight(bx, bz) + 1) * blockSize,
      removeBlock,
      fellTreeAt,
      scheduleLeafDecayNear,
      stepLeafDecay,
      placeBlock,
      exportModifications: () => Object.fromEntries(modifications),
      getExploredChunks: () => Array.from(exploredChunks),
      restoreExploredChunks: (arr) => {
        if (!Array.isArray(arr)) return;
        for (const k of arr) exploredChunks.add(k);
      },
      sampleMapPixel: (bx, bz) => {
        if (!isInBounds(bx, bz)) return null;
        const h = getColumnHeight(bx, bz);
        if (h < waterLevel) {
          return '#2c7cc9';
        }
        if (h >= stonePeakHeight) {
          return '#8d9299';
        }
        const { biome } = sampleBiomeAt(bx, bz, seed, size);
        const shade = Math.max(-18, Math.min(18, (h - 56) * 1.4));
        let r = 86;
        let g = 148;
        let b = 68;
        if (biome.id === 'forest') {
          r = 62;
          g = 128;
          b = 58;
        } else if (biome.id === 'drylands') {
          r = 168;
          g = 138;
          b = 76;
        } else if (biome.id === 'taiga') {
          r = 66;
          g = 112;
          b = 92;
        } else if (biome.id === 'mountains') {
          r = 118;
          g = 132;
          b = 128;
        }
        r = Math.max(0, Math.min(255, Math.round(r + shade)));
        g = Math.max(0, Math.min(255, Math.round(g + shade)));
        b = Math.max(0, Math.min(255, Math.round(b + shade)));
        return `rgb(${r},${g},${b})`;
      },
      raycastBlock,
      findDrySpawn,
      getSurfaceY(bx, bz) {
        const cx = Math.floor(bx / CHUNK_SIZE);
        const cz = Math.floor(bz / CHUNK_SIZE);
        const chunk = getOrCreateChunk(cx, cz);
        const lx = bx - chunk.startX;
        const lz = bz - chunk.startZ;
        for (let y = worldMaxY; y >= 0; y--) {
          const id = chunk.grid[localIndex(lx, y, lz)];
          if (id !== 0 && registry[idToType[id]]?.solid) {
            return (y + 1) * blockSize;
          }
        }
        return (getColumnHeight(bx, bz) + 1) * blockSize;
      },
    },
  };
}
