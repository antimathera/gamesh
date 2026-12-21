import * as THREE from 'three';

/**
 * Gerencia blocos dropados em 3D no mundo (impulso, gravidade, colisão com o chão e coleta).
 */
export function createItemDropManager(scene, registry, blockSize) {
  const drops = [];
  const GRAVITY = 28 * blockSize;

  function spawnDrop(itemId, bx, by, bz, halfOffset) {
    const block = registry[itemId];
    if (!block) return;

    const mesh = new THREE.Mesh(block.geometry, block.material);
    mesh.applyMatrix4(block.baseMatrix);
    const scale = 0.28;
    mesh.scale.multiplyScalar(scale);

    const startX = bx * blockSize - halfOffset + (Math.random() - 0.5) * 0.22 * blockSize;
    const startY = (by + 0.45) * blockSize;
    const startZ = bz * blockSize - halfOffset + (Math.random() - 0.5) * 0.22 * blockSize;

    mesh.position.set(startX, startY, startZ);
    mesh.castShadow = true;
    scene.add(mesh);

    drops.push({
      itemId,
      mesh,
      vx: (Math.random() - 0.5) * 1.4 * blockSize,
      vy: 3.4 * blockSize,
      vz: (Math.random() - 0.5) * 1.4 * blockSize,
      groundY: startY,
      onGround: false,
      age: 0,
    });
  }

  function update(delta, playerPos, worldData, onPickup) {
    const dt = Math.min(delta, 0.05);
    const pickupDistSq = (1.85 * blockSize) ** 2;
    const playerCenterY = playerPos.y + 0.9 * blockSize;

    for (let i = drops.length - 1; i >= 0; i--) {
      const drop = drops[i];
      drop.age += dt;
      drop.mesh.rotation.y += dt * 2.4;

      if (!drop.onGround && worldData) {
        drop.vy -= GRAVITY * dt;

        const nextX = drop.mesh.position.x + drop.vx * dt;
        const nextZ = drop.mesh.position.z + drop.vz * dt;
        const curY = drop.mesh.position.y;

        const checkBx = Math.floor((nextX + worldData.halfOffset) / blockSize + 0.5);
        const checkBy = Math.floor(curY / blockSize);
        const checkBz = Math.floor((nextZ + worldData.halfOffset) / blockSize + 0.5);

        if (!worldData.hasSolidBlock(checkBx, checkBy, checkBz)) {
          drop.mesh.position.x = nextX;
          drop.mesh.position.z = nextZ;
        } else {
          drop.vx = 0;
          drop.vz = 0;
        }

        const nextY = curY + drop.vy * dt;
        const bx = Math.floor((drop.mesh.position.x + worldData.halfOffset) / blockSize + 0.5);
        const bz = Math.floor((drop.mesh.position.z + worldData.halfOffset) / blockSize + 0.5);
        const footBy = Math.floor((nextY - 0.14 * blockSize) / blockSize);

        if (drop.vy <= 0 && worldData.hasSolidBlock(bx, footBy, bz)) {
          drop.groundY = (footBy + 1 + 0.16) * blockSize;
          drop.mesh.position.y = drop.groundY;
          drop.vy = 0;
          drop.vx = 0;
          drop.vz = 0;
          drop.onGround = true;
        } else {
          drop.mesh.position.y = nextY;
        }
      } else if (drop.onGround) {
        drop.mesh.position.y = drop.groundY + Math.sin(drop.age * 3.5) * 0.1 * blockSize;
      }

      if (drop.age < 0.25) continue;

      const dx = drop.mesh.position.x - playerPos.x;
      const dy = drop.mesh.position.y - playerCenterY;
      const dz = drop.mesh.position.z - playerPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq <= pickupDistSq) {
        const picked = onPickup(drop.itemId, 1);
        if (picked) {
          scene.remove(drop.mesh);
          drops.splice(i, 1);
        }
      }
    }
  }

  function clear() {
    for (const drop of drops) {
      scene.remove(drop.mesh);
    }
    drops.length = 0;
  }

  return {
    spawnDrop,
    update,
    clear,
  };
}
