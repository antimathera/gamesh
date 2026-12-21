/**
 * Gerador orgânico de árvores inspirado no addon Better Trees,
 * utilizando os 5 tipos de tronco e folhas do Antimathera.
 */

function addLeafBlob(setBlock, cx, cy, cz, rx, ry, rz, leafId, rand = 0.5) {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      for (let dz = -rz; dz <= rz; dz++) {
        const dist = (dx * dx) / (rx * rx + 0.35) + (dy * dy) / (ry * ry + 0.35) + (dz * dz) / (rz * rz + 0.35);
        if (dist > 1.08) continue;
        // Pequena irregularidade orgânica nas pontas da copa
        if (dist > 0.86 && ((dx * 7 + dy * 13 + dz * 19 + Math.floor(rand * 10)) & 1) === 0) {
          continue;
        }
        setBlock(cx + dx, cy + dy, cz + dz, leafId);
      }
    }
  }
}

function addAngledBranch(setBlock, x0, y0, z0, dx, dy, dz, length, trunkId) {
  let x = x0;
  let y = y0;
  let z = z0;
  for (let i = 0; i < length; i++) {
    x += dx;
    y += dy;
    z += dz;
    setBlock(Math.round(x), Math.round(y), Math.round(z), trunkId);
  }
  return { x: Math.round(x), y: Math.round(y), z: Math.round(z) };
}

/**
 * Gera uma árvore variada na posição (tx, baseHeight, tz) respeitando os limites do chunk via setBlock.
 */
export function buildTreeStructure(setBlock, tree) {
  const { tx, tz, baseHeight, trunkHeight, species, variantHash } = tree;
  const { trunkId, leafId, name } = species;
  const topY = baseHeight + trunkHeight;

  // 1. Cedro / Pinheiro alto estilo Better Trees spruce/big_spruce
  if (name === 'cedar') {
    const isGiant = variantHash > 0.72;
    for (let y = baseHeight + 1; y <= topY; y++) {
      setBlock(tx, y, tz, trunkId);
      if (isGiant && y <= baseHeight + 2) {
        setBlock(tx + 1, y, tz, trunkId);
        setBlock(tx, y, tz + 1, trunkId);
      }
    }

    const layers = isGiant ? 5 : 4;
    for (let i = 0; i < layers; i++) {
      const ly = topY - i * 2;
      const radius = Math.min(3, 1 + Math.floor(i * 0.75));
      addLeafBlob(setBlock, tx, ly, tz, radius, 1, radius, leafId, variantHash);
    }
    setBlock(tx, topY + 1, tz, leafId);
    setBlock(tx, topY + 2, tz, leafId);
    return;
  }

  // 2. Dry (estilo Acácia / Savana com tronco inclinado e copas planas espalhadas)
  if (name === 'dry') {
    const leanX = variantHash > 0.5 ? 1 : -1;
    const leanZ = variantHash > 0.75 || variantHash < 0.25 ? 1 : 0;
    let curX = tx;
    let curZ = tz;

    for (let i = 1; i <= trunkHeight; i++) {
      if (i === Math.floor(trunkHeight * 0.5)) {
        curX += leanX;
      }
      if (i === trunkHeight - 1 && leanZ !== 0) {
        curZ += leanZ;
      }
      setBlock(curX, baseHeight + i, curZ, trunkId);
    }

    // Copa principal plana
    addLeafBlob(setBlock, curX, topY + 1, curZ, 3, 1, 3, leafId, variantHash);

    // Galho secundário oposto com sub-copa
    const branchEnd = addAngledBranch(
      setBlock,
      tx,
      baseHeight + Math.floor(trunkHeight * 0.6),
      tz,
      -leanX * 0.7,
      0.6,
      leanZ === 0 ? 0.6 : -leanZ * 0.7,
      3,
      trunkId
    );
    addLeafBlob(setBlock, branchEnd.x, branchEnd.y + 1, branchEnd.z, 2, 1, 2, leafId, variantHash);
    return;
  }

  // 3. Birch e Aspen (troncos altos esguios com galhos curtos e copa em camadas)
  if (name === 'birch' || name === 'aspen') {
    for (let y = baseHeight + 1; y <= topY; y++) {
      setBlock(tx, y, tz, trunkId);
    }
    const midY = topY - 2;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let i = 0; i < 2; i++) {
      const [dx, dz] = dirs[(Math.floor(variantHash * 10) + i * 2) % 4];
      setBlock(tx + dx, midY + i, tz + dz, trunkId);
      addLeafBlob(setBlock, tx + dx * 2, midY + i + 1, tz + dz * 2, 2, 1, 2, leafId, variantHash);
    }
    addLeafBlob(setBlock, tx, topY, tz, 2, 2, 2, leafId, variantHash);
    addLeafBlob(setBlock, tx, topY + 2, tz, 1, 1, 1, leafId, variantHash);
    return;
  }

  // 4. Ash (Carvalho grande/ramificado ou árvore menor jovem)
  const isSmall = trunkHeight <= 4;
  if (isSmall) {
    for (let y = baseHeight + 1; y <= topY; y++) {
      setBlock(tx, y, tz, trunkId);
    }
    addLeafBlob(setBlock, tx, topY + 1, tz, 2, 1, 2, leafId, variantHash);
    setBlock(tx, topY + 2, tz, leafId);
    return;
  }

  const isMassive = variantHash > 0.68;
  for (let y = baseHeight + 1; y <= topY; y++) {
    setBlock(tx, y, tz, trunkId);
  }
  if (isMassive) {
    // Raízes na base
    setBlock(tx + 1, baseHeight + 1, tz, trunkId);
    setBlock(tx - 1, baseHeight + 1, tz, trunkId);
    setBlock(tx, baseHeight + 1, tz + 1, trunkId);
    setBlock(tx, baseHeight + 1, tz - 1, trunkId);
  }

  const branchDirs = [
    [0.7, 0.55, 0.7],
    [-0.7, 0.55, 0.5],
    [0.5, 0.6, -0.7],
    [-0.6, 0.5, -0.6],
  ];
  const branchCount = isMassive ? 4 : 3;
  for (let i = 0; i < branchCount; i++) {
    const [dx, dy, dz] = branchDirs[i];
    const end = addAngledBranch(
      setBlock,
      tx,
      topY - 2 + (i % 2),
      tz,
      dx,
      dy,
      dz,
      isMassive ? 3 : 2,
      trunkId
    );
    addLeafBlob(setBlock, end.x, end.y + 1, end.z, 2, 1, 2, leafId, variantHash);
  }

  addLeafBlob(setBlock, tx, topY + 1, tz, isMassive ? 3 : 2, 2, isMassive ? 3 : 2, leafId, variantHash);
}

/**
 * Gera um tronco caído na horizontal (ao longo de X ou Z).
 */
export function buildFallenLogStructure(setBlock, logSpec) {
  const { tx, tz, baseHeight, length, axis, trunkAxisId } = logSpec;
  const dx = axis === 'x' ? 1 : 0;
  const dz = axis === 'z' ? 1 : 0;
  for (let i = 0; i < length; i++) {
    setBlock(tx + dx * i, baseHeight + 1, tz + dz * i, trunkAxisId);
  }
}
