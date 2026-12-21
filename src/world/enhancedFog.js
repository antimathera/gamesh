import * as THREE from 'three';

/**
 * Sistema de névoa dinâmica inspirado no Enhanced Fog:
 * - Superfície: névoa suave na borda distante do campo de visão, com cor do bioma e escurecimento noturno
 * - Água: névoa subaquática azul-escura (#1F334A)
 * - Cavernas: névoa subterrânea (#A89878) quando o jogador está abaixo do teto de blocos
 */
export function createEnhancedFog(scene, blockSize = 16) {
  let enabled = true;

  const fogColor = new THREE.Color(0xb8c5d5);
  const targetColor = new THREE.Color(0xb8c5d5);
  const biomeColor = new THREE.Color(0xc8d8b8);
  const nightTint = new THREE.Color(0x0b1528);
  const waterFogColor = new THREE.Color(0x1f334a);
  const caveFogColor = new THREE.Color(0x3a3228);

  const fog = new THREE.Fog(fogColor.getHex(), 80 * blockSize, 110 * blockSize);
  scene.fog = fog;

  let currentNear = 80 * blockSize;
  let currentFar = 110 * blockSize;

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    scene.fog = enabled ? fog : null;
  }

  function update(delta, { playerPos, viewDistance, dayFactor, worldData }) {
    if (!enabled || !worldData) return;

    const dt = Math.min(delta, 0.1);
    const bx = Math.floor((playerPos.x + worldData.halfOffset) / blockSize + 0.5);
    const by = Math.floor((playerPos.y + 1.55 * blockSize) / blockSize);
    const bz = Math.floor((playerPos.z + worldData.halfOffset) / blockSize + 0.5);

    const headInWater = worldData.isWaterAt(bx, by, bz);
    const surfaceBlockY = Math.floor(worldData.getColumnSurfaceY(bx, bz) / blockSize);
    const inCave = !headInWater && by < surfaceBlockY - 4;

    let targetNear;
    let targetFar;

    if (headInWater) {
      targetColor.copy(waterFogColor);
      targetNear = 1.5 * blockSize;
      targetFar = 28 * blockSize;
    } else if (inCave) {
      targetColor.copy(caveFogColor);
      targetNear = 14 * blockSize;
      targetFar = 58 * blockSize;
    } else {
      const biomeInfo = worldData.getBiomeAt(bx, bz);
      biomeColor.setHex(biomeInfo.biome.fogColor);
      targetColor.copy(nightTint).lerp(biomeColor, dayFactor);
      targetNear = Math.max(24, viewDistance * 0.84) * blockSize;
      targetFar = (viewDistance + 12) * blockSize;
    }

    const lerpFactor = Math.min(1, dt * 4.5);
    fogColor.lerp(targetColor, lerpFactor);
    currentNear = THREE.MathUtils.lerp(currentNear, targetNear, lerpFactor);
    currentFar = THREE.MathUtils.lerp(currentFar, targetFar, lerpFactor);

    fog.color.copy(fogColor);
    fog.near = currentNear;
    fog.far = currentFar;
  }

  return {
    setEnabled,
    update,
    isEnabled: () => enabled,
  };
}
