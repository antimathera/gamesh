import * as THREE from 'three';

/**
 * Carrega as 7 texturas transparentes de quebra (Crack_Generic_01..07.png)
 * e gerencia o overlay 3D sobre o bloco sendo quebrado.
 */
export function createDestroyOverlay(scene, blockSize) {
  const loader = new THREE.TextureLoader();
  const materials = [];

  for (let i = 1; i <= 7; i++) {
    const num = String(i).padStart(2, '0');
    const tex = loader.load(`./crack/Crack_Generic_${num}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;

    materials.push(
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

  const geometry = new THREE.BoxGeometry(
    blockSize * 1.004,
    blockSize * 1.004,
    blockSize * 1.004
  );
  const mesh = new THREE.Mesh(geometry, materials[0]);
  mesh.visible = false;
  mesh.renderOrder = 3;
  scene.add(mesh);

  function update(targetBlock, halfOffset, progress) {
    if (!targetBlock || progress <= 0) {
      mesh.visible = false;
      return;
    }

    const stage = Math.min(6, Math.max(0, Math.floor(progress * 7)));
    mesh.material = materials[stage];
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
