import * as THREE from 'three';
import { BedrockModel, rotationToEuler } from '@bedrock-viewer/model-viewer';

/**
 * Carrega o modelo player.geo.json + player.png, anima pernas, braços e cabeça,
 * e exibe o bloco 3D equipado na mão tanto em 3ª pessoa quanto em 1ª pessoa.
 */
export async function createPlayerModel(registry, blockSize = 1) {
  const geometryJson = await fetch('./player.geo.json').then((res) => {
    if (!res.ok) {
      throw new Error(`Falha ao carregar player.geo.json: ${res.status}`);
    }
    return res.json();
  });

  const model = await BedrockModel.load({
    geometry: geometryJson,
    geometryName: 'geometry.player',
    texture: './player.png',
  });

  model.material.roughness = 0.9;
  model.material.metalness = 0.0;
  model.material.needsUpdate = true;

  for (const mesh of model.meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  // Mede a altura real do modelo (em player.geo.json são ~32 unidades = 2 blocos)
  // e ajusta proporcionalmente para ~1.8 blocos de altura
  model.object3D.updateMatrixWorld(true);
  const rawBounds = new THREE.Box3().setFromObject(model.object3D);
  const rawHeight = rawBounds.max.y - rawBounds.min.y || 32;
  const scaleFactor = (1.8 * blockSize) / rawHeight;
  model.object3D.scale.set(-scaleFactor, scaleFactor, scaleFactor);

  const root = new THREE.Group();
  root.add(model.object3D);

  const headBone = model.bones.get('Head')?.object3D;
  const rightArmBone = model.bones.get('Right Arm')?.object3D;
  const leftArmBone = model.bones.get('Left Arm')?.object3D;
  const rightLegBone = model.bones.get('Right Leg')?.object3D;
  const leftLegBone = model.bones.get('Left Leg')?.object3D;

  // Bloco 3D na mão do modelo (em unidades locais do osso: 1 bloco = rawHeight / 2)
  const unitPerBlock = rawHeight / 2;
  const thirdPersonHandAnchor = new THREE.Group();
  thirdPersonHandAnchor.position.set(-0.08 * unitPerBlock, -0.62 * unitPerBlock, -0.14 * unitPerBlock);
  if (rightArmBone) {
    rightArmBone.add(thirdPersonHandAnchor);
  }

  // Bloco 3D na mão em 1ª pessoa (preso à câmera no canto inferior direito)
  const firstPersonHand = new THREE.Group();
  firstPersonHand.position.set(0.36 * blockSize, -0.32 * blockSize, -0.52 * blockSize);
  firstPersonHand.rotation.set(0.18, -0.55, 0.08);

  let currentItemId = null;
  let thirdPersonItemMesh = null;
  let firstPersonItemMesh = null;

  function createHeldBlockMesh(itemId, scale) {
    const block = registry[itemId];
    if (!block) return null;

    const mesh = new THREE.Mesh(block.geometry, block.material);
    mesh.applyMatrix4(block.baseMatrix);
    mesh.scale.multiplyScalar(scale);
    // Centraliza o bloco (que vai de y=0 a y=blockSize)
    mesh.position.y -= 0.5 * blockSize * scale;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    return mesh;
  }

  function setHeldItem(itemId) {
    if (itemId === currentItemId) return;
    currentItemId = itemId;

    if (thirdPersonItemMesh) {
      thirdPersonHandAnchor.remove(thirdPersonItemMesh);
      thirdPersonItemMesh = null;
    }
    if (firstPersonItemMesh) {
      firstPersonHand.remove(firstPersonItemMesh);
      firstPersonItemMesh = null;
    }

    if (!itemId || !registry[itemId]) return;

    thirdPersonItemMesh = createHeldBlockMesh(itemId, 0.34);
    if (thirdPersonItemMesh) {
      thirdPersonItemMesh.rotation.set(0.25, 0.4, 0);
      thirdPersonHandAnchor.add(thirdPersonItemMesh);
    }

    firstPersonItemMesh = createHeldBlockMesh(itemId, 0.24);
    if (firstPersonItemMesh) {
      firstPersonHand.add(firstPersonItemMesh);
    }
  }

  let walkPhase = 0;
  let swingTime = 0;
  const SWING_DURATION = 0.22;

  function triggerSwing() {
    swingTime = SWING_DURATION;
  }

  function setBoneDeg(bone, rx, ry, rz) {
    if (!bone) return;
    bone.rotation.copy(rotationToEuler([rx, ry, rz]));
  }

  function update({ delta, speed, maxSpeed, isSprinting, headPitchRad, isThirdPerson }) {
    root.visible = isThirdPerson;
    firstPersonHand.visible = !isThirdPerson && Boolean(firstPersonItemMesh);

    if (swingTime > 0) {
      swingTime = Math.max(0, swingTime - delta);
    }
    const swingProgress = swingTime > 0 ? Math.sin((1 - swingTime / SWING_DURATION) * Math.PI) : 0;

    const normalizedSpeed = maxSpeed > 0 ? Math.min(1, speed / maxSpeed) : 0;
    if (normalizedSpeed > 0.04) {
      walkPhase += delta * (isSprinting ? 13 : 9) * (0.4 + normalizedSpeed * 0.6);
    } else {
      // Suaviza o retorno à posição neutra ao parar
      walkPhase = 0;
    }

    const legSwing = Math.sin(walkPhase) * 42 * normalizedSpeed;
    const armSwing = Math.sin(walkPhase) * 36 * normalizedSpeed;
    const idleBreath = Math.sin(performance.now() * 0.0025) * 2;

    // Cabeça acompanha a inclinação vertical da câmera (pitch)
    const pitchDeg = THREE.MathUtils.radToDeg(headPitchRad);
    setBoneDeg(headBone, THREE.MathUtils.clamp(-pitchDeg, -65, 65), 0, 0);

    // Pernas
    setBoneDeg(rightLegBone, legSwing, 0, 0);
    setBoneDeg(leftLegBone, -legSwing, 0, 0);

    // Braços (braço direito segura o item e balança ao quebrar/colocar)
    const heldOffset = currentItemId ? -18 : 0;
    const rightArmPitch = -armSwing + heldOffset - swingProgress * 55 + idleBreath;
    setBoneDeg(rightArmBone, rightArmPitch, 0, 2);
    setBoneDeg(leftArmBone, armSwing - idleBreath, 0, -2);

    // Balanço suave da mão em 1ª pessoa
    const bobX = Math.cos(walkPhase) * 0.015 * normalizedSpeed * blockSize;
    const bobY = Math.abs(Math.sin(walkPhase)) * 0.018 * normalizedSpeed * blockSize;
    firstPersonHand.position.set(
      0.36 * blockSize + bobX - swingProgress * 0.08 * blockSize,
      -0.32 * blockSize - bobY - swingProgress * 0.06 * blockSize,
      -0.52 * blockSize - swingProgress * 0.1 * blockSize
    );
    firstPersonHand.rotation.set(
      0.18 - swingProgress * 0.65,
      -0.55 + swingProgress * 0.2,
      0.08
    );
  }

  return {
    root,
    firstPersonHand,
    setHeldItem,
    triggerSwing,
    update,
  };
}
