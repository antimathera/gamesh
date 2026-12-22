import * as THREE from 'three';

function loadStageMaterials(loader, basePath, prefix, count) {
  const mats = [];
  for (let i = 1; i <= count; i++) {
    const num = String(i).padStart(2, '0');
    const tex = loader.load(`./${basePath}/${prefix}_${num}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;

    mats.push(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
  }
  return mats;
}

function getCrackCategory(blockType) {
  if (!blockType) return 'generic';
  if (blockType.startsWith('wood_')) return 'wood';
  if (blockType.startsWith('rock')) return 'stone';
  if (blockType === 'grass' || blockType === 'dirty' || blockType.startsWith('soil_')) {
    return 'dirt';
  }
  return 'generic';
}

/**
 * Gerencia o overlay 3D de rachadura sobre o bloco sendo quebrado,
 * usando texturas personalizadas para madeira (7), pedra (8), terra/areia (7) e genérico (7).
 */
export function createDestroyOverlay(scene, blockSize) {
  const loader = new THREE.TextureLoader();
  const sets = {
    generic: loadStageMaterials(loader, 'crack', 'Crack_Generic', 7),
    wood: loadStageMaterials(loader, 'crack_wood', 'T_Crack_Wood', 7),
    stone: loadStageMaterials(loader, 'crack_stone', 'T_Crack_Stone', 8),
    dirt: loadStageMaterials(loader, 'crack_dirt', 'T_Crack_Dirt', 7),
  };

  const geometry = new THREE.BoxGeometry(
    blockSize * 1.004,
    blockSize * 1.004,
    blockSize * 1.004
  );
  const mesh = new THREE.Mesh(geometry, sets.generic[0]);
  mesh.visible = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  function update(targetBlock, halfOffset, progress, blockType = null) {
    if (!targetBlock || progress <= 0) {
      mesh.visible = false;
      return;
    }

    const cat = getCrackCategory(blockType);
    const mats = sets[cat] ?? sets.generic;
    const stage = Math.min(mats.length - 1, Math.max(0, Math.floor(progress * mats.length)));
    mesh.material = mats[stage];
    mesh.position.set(
      targetBlock.bx * blockSize - halfOffset,
      (targetBlock.by + 0.5) * blockSize,
      targetBlock.bz * blockSize - halfOffset
    );
    mesh.visible = true;
  }

  function hide() {
    mesh.visible = false;
  }

  return {
    update,
    hide,
  };
}
