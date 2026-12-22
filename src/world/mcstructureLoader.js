/**
 * Leitor binário de estruturas .mcstructure (NBT Little-Endian do Minecraft Bedrock)
 * com tradução automática para os blocos e troncos orientados do Antimathera.
 */

const TREE_FILES = {
  acacia: Array.from({ length: 21 }, (_, i) => `acacia_tree_${String(i + 1).padStart(2, '0')}.mcstructure`),
  birch: Array.from({ length: 18 }, (_, i) => `birch_tree_${String(i + 1).padStart(2, '0')}.mcstructure`),
  dark_oak: Array.from({ length: 9 }, (_, i) => `dark_oak_tree_${String(i + 1).padStart(2, '0')}.mcstructure`),
  jungle: Array.from({ length: 18 }, (_, i) => `jungle_tree_${String(i + 1).padStart(2, '0')}.mcstructure`),
  oak: Array.from({ length: 18 }, (_, i) => `oak_tree_${String(i + 1).padStart(2, '0')}.mcstructure`),
  spruce: Array.from({ length: 12 }, (_, i) => `spruce_tree_${String(i + 1).padStart(2, '0')}.mcstructure`),
};

function mapMcBlockToAntimathera(name, states = {}) {
  const axis = states?.pillar_axis;
  const suffix = axis === 'x' || axis === 'z' ? `__${axis}` : '';

  switch (name) {
    case 'minecraft:oak_log':
    case 'minecraft:jungle_log':
      return `wood_trunk${suffix}`;
    case 'minecraft:oak_wood':
      return 'wood_trunk_full';
    case 'minecraft:oak_leaves':
    case 'minecraft:jungle_leaves':
      return 'leaves';

    case 'minecraft:acacia_log':
      return `wood_trunk_dry${suffix}`;
    case 'minecraft:acacia_leaves':
      return 'leaves_dry';

    case 'minecraft:birch_log':
      return `wood_trunk_birch${suffix}`;
    case 'minecraft:birch_leaves':
      return 'leaves_birch';

    case 'minecraft:dark_oak_log':
      return `wood_trunk_aspen${suffix}`;
    case 'minecraft:dark_oak_leaves':
      return 'leaves_aspen';

    case 'minecraft:spruce_log':
      return `wood_trunk_cedar${suffix}`;
    case 'minecraft:spruce_leaves':
      return 'leaves_cedar';

    default:
      return null;
  }
}

function parseNBT(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const bytes = new Uint8Array(arrayBuffer);
  const decoder = new TextDecoder('utf-8');
  let off = 0;

  const readU8 = () => bytes[off++];
  const readI16 = () => {
    const v = view.getInt16(off, true);
    off += 2;
    return v;
  };
  const readI32 = () => {
    const v = view.getInt32(off, true);
    off += 4;
    return v;
  };
  const readI64 = () => {
    const low = view.getUint32(off, true);
    const high = view.getInt32(off + 4, true);
    off += 8;
    return high * 4294967296 + low;
  };
  const readF32 = () => {
    const v = view.getFloat32(off, true);
    off += 4;
    return v;
  };
  const readF64 = () => {
    const v = view.getFloat64(off, true);
    off += 8;
    return v;
  };
  const readStr = () => {
    const len = view.getUint16(off, true);
    off += 2;
    const str = decoder.decode(bytes.subarray(off, off + len));
    off += len;
    return str;
  };

  function readTag(type) {
    switch (type) {
      case 1:
        return view.getInt8(off++);
      case 2:
        return readI16();
      case 3:
        return readI32();
      case 4:
        return readI64();
      case 5:
        return readF32();
      case 6:
        return readF64();
      case 7: {
        const n = readI32();
        const sub = bytes.subarray(off, off + n);
        off += n;
        return sub;
      }
      case 8:
        return readStr();
      case 9: {
        const elemType = readU8();
        const n = readI32();
        const arr = new Array(n);
        for (let i = 0; i < n; i++) arr[i] = readTag(elemType);
        return arr;
      }
      case 10: {
        const obj = {};
        while (true) {
          const t = readU8();
          if (t === 0) break;
          const k = readStr();
          obj[k] = readTag(t);
        }
        return obj;
      }
      case 11: {
        const n = readI32();
        const arr = new Array(n);
        for (let i = 0; i < n; i++) arr[i] = readI32();
        return arr;
      }
      case 12: {
        const n = readI32();
        const arr = new Array(n);
        for (let i = 0; i < n; i++) arr[i] = readI64();
        return arr;
      }
      default:
        throw new Error(`Unknown NBT tag ${type}`);
    }
  }

  const rootType = readU8();
  readStr();
  return readTag(rootType);
}

function parseMcstructure(arrayBuffer) {
  const nbt = parseNBT(arrayBuffer);
  const [sx, sy, sz] = nbt.size || [0, 0, 0];
  const palette = nbt.structure?.palette?.default?.block_palette || [];
  const indices = nbt.structure?.block_indices?.[0] || [];

  const mappedPalette = palette.map((entry) => mapMcBlockToAntimathera(entry.name, entry.states));
  const rawBlocks = [];
  let minLogY = Infinity;

  for (let x = 0; x < sx; x++) {
    for (let y = 0; y < sy; y++) {
      for (let z = 0; z < sz; z++) {
        const pIdx = indices[(x * sy + y) * sz + z];
        if (pIdx === undefined || pIdx < 0) continue;
        const type = mappedPalette[pIdx];
        if (!type) continue;
        rawBlocks.push({ x, y, z, type });
        if (type.startsWith('wood_trunk') && y < minLogY) {
          minLogY = y;
        }
      }
    }
  }

  if (rawBlocks.length === 0) return null;
  if (!Number.isFinite(minLogY)) minLogY = 0;

  let sumX = 0;
  let sumZ = 0;
  let baseCount = 0;
  for (const b of rawBlocks) {
    if (b.y === minLogY && b.type.startsWith('wood_trunk')) {
      sumX += b.x;
      sumZ += b.z;
      baseCount++;
    }
  }

  const anchorX = baseCount > 0 ? Math.round(sumX / baseCount) : Math.floor(sx / 2);
  const anchorZ = baseCount > 0 ? Math.round(sumZ / baseCount) : Math.floor(sz / 2);

  const blocks = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let maxY = 0;
  for (const b of rawBlocks) {
    if (b.y < minLogY) continue;
    const dx = b.x - anchorX;
    const dy = b.y - minLogY + 1;
    const dz = b.z - anchorZ;
    if (dx < minX) minX = dx;
    if (dx > maxX) maxX = dx;
    if (dz < minZ) minZ = dz;
    if (dz > maxZ) maxZ = dz;
    if (dy > maxY) maxY = dy;
    blocks.push({ dx, dy, dz, type: b.type });
  }

  return {
    blocks,
    width: maxX - minX + 1,
    depth: maxZ - minZ + 1,
    height: maxY,
  };
}

const loadedTreeLibrary = {
  acacia: [],
  birch: [],
  dark_oak: [],
  jungle: [],
  oak: [],
  spruce: [],
};

let loadPromise = null;

/**
 * Carrega todas as estruturas de árvores .mcstructure da pasta assets/new trees/.
 */
export async function loadTreeStructures() {
  if (loadPromise) return loadPromise;

  loadPromise = Promise.all(
    Object.entries(TREE_FILES).map(async ([group, files]) => {
      const parsed = await Promise.all(
        files.map(async (file) => {
          try {
            const res = await fetch(`./new trees/${file}`);
            if (!res.ok) return null;
            const buf = await res.arrayBuffer();
            return parseMcstructure(buf);
          } catch {
            return null;
          }
        })
      );
      const allValid = parsed.filter(Boolean);
      const compact = allValid.filter(
        (t) => t.blocks.length <= 420 && t.height <= 15 && Math.max(t.width, t.depth) <= 13
      );
      loadedTreeLibrary[group] =
        compact.length > 0
          ? compact
          : allValid.sort((a, b) => a.blocks.length - b.blocks.length).slice(0, 3);
    })
  ).then(() => loadedTreeLibrary);

  return loadPromise;
}

export function getTreeLibrary() {
  return loadedTreeLibrary;
}
