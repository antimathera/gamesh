import * as THREE from 'three';
import { BedrockModel, rotationToEuler } from '@bedrock-viewer/model-viewer';

/**
 * Renderiza uma prévia 3D interativa do player (player.geo.json + player.png)
 * dentro da aba Player do inventário, segurando o bloco equipado na mão.
 */
export async function createPlayerPreview(canvas, registry) {
  const width = canvas.width || 220;
  const height = canvas.height || 260;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 20);
  camera.position.set(0, 1.05, 3.35);
  camera.lookAt(0, 0.9, 0);

  scene.add(new THREE.AmbientLight(0xffffff, 1.15));
  scene.add(new THREE.HemisphereLight(0xf5f9ff, 0x7a6a58, 1.0));
  const dir = new THREE.DirectionalLight(0xfffbe8, 1.5);
  dir.position.set(2, 4, 3);
  scene.add(dir);

  const geometryJson = await fetch('./player.geo.json').then((res) => res.json());
  const model = await BedrockModel.load({
    geometry: geometryJson,
    geometryName: 'geometry.player',
    texture: './player.png',
  });
  model.material.roughness = 0.9;
  model.material.metalness = 0.0;

  model.object3D.updateMatrixWorld(true);
  const rawBounds = new THREE.Box3().setFromObject(model.object3D);
  const rawHeight = rawBounds.max.y - rawBounds.min.y || 32;
  const scaleFactor = 1.8 / rawHeight;
  model.object3D.scale.set(-scaleFactor, scaleFactor, scaleFactor);

  const holder = new THREE.Group();
  holder.add(model.object3D);
  scene.add(holder);

  const rightArmBone = model.bones.get('Right Arm')?.object3D;
  const unitPerBlock = rawHeight / 2;
  const handAnchor = new THREE.Group();
  handAnchor.position.set(-0.08 * unitPerBlock, -0.62 * unitPerBlock, -0.14 * unitPerBlock);
  if (rightArmBone) {
    rightArmBone.add(handAnchor);
    rightArmBone.rotation.copy(rotationToEuler([-18, 0, 2]));
  }

  let heldMesh = null;
  let currentItemId = null;
  let active = false;
  let yaw = 0.35;
  let dragging = false;
  let lastX = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging || !active) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    yaw += dx * 0.015;
  });

  function setHeldItem(itemId) {
    if (itemId === currentItemId) return;
    currentItemId = itemId;
    if (heldMesh) {
      handAnchor.remove(heldMesh);
      heldMesh = null;
    }
    const block = itemId ? registry[itemId] : null;
    if (!block) return;

    const mesh = new THREE.Mesh(block.geometry, block.material);
    mesh.applyMatrix4(block.baseMatrix);
    const scale = 0.34;
    mesh.scale.multiplyScalar(scale);
    mesh.position.y -= 0.5 * (block.blockSize || 16) * scale;
    mesh.rotation.set(0.25, 0.4, 0);
    handAnchor.add(mesh);
    heldMesh = mesh;
  }

  function setActive(isActive) {
    active = isActive;
  }

  function render(delta) {
    if (!active) return;
    if (!dragging) {
      yaw += delta * 0.55;
    }
    holder.rotation.y = yaw;
    renderer.render(scene, camera);
  }

  return {
    setHeldItem,
    setActive,
    render,
  };
}
