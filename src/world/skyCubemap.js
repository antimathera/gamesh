import * as THREE from 'three';

// Ordem exigida pelo Three.js: +X, -X, +Y, -Y, +Z, -Z
const FACE_FILES = [
  { file: 'cubemap_1.png', role: 'side' },   // +X
  { file: 'cubemap_3.png', role: 'side' },   // -X
  { file: 'cubemap_4.png', role: 'top' },    // +Y
  { file: 'cubemap_5.png', role: 'bottom' }, // -Y
  { file: 'cubemap_0.png', role: 'side' },   // +Z
  { file: 'cubemap_2.png', role: 'side' },   // -Z
];

const SKY_PALETTES = {
  day: {
    top: '#256ef0',
    mid: '#68b5ff',
    bottom: '#b5e2ff',
    bottomFace: '#8ec8ff',
  },
  night: {
    top: '#040814',
    mid: '#0a142e',
    bottom: '#142347',
    bottomFace: '#081024',
  },
};

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function loadSubpackCubemap(subpackName, palette, size = 512) {
  const basePath = `./Reimagined-SkyCubemaps/subpacks/${subpackName}/textures/environment/overworld_cubemap/`;
  const images = await Promise.all(
    FACE_FILES.map(({ file }) => loadImage(`${basePath}${file}`))
  );

  const canvases = images.map((img, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const { role } = FACE_FILES[index];
    if (role === 'top') {
      ctx.fillStyle = palette.top;
      ctx.fillRect(0, 0, size, size);
    } else if (role === 'bottom') {
      ctx.fillStyle = palette.bottomFace;
      ctx.fillRect(0, 0, size, size);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0, palette.top);
      grad.addColorStop(0.55, palette.mid);
      grad.addColorStop(1, palette.bottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }

    ctx.drawImage(img, 0, 0, size, size);
    return canvas;
  });

  const cubeTexture = new THREE.CubeTexture(canvases);
  cubeTexture.colorSpace = THREE.SRGBColorSpace;
  cubeTexture.needsUpdate = true;
  return cubeTexture;
}

export async function loadDynamicSkyCubemap(size = 512) {
  return loadSubpackCubemap('dynamic_sky', SKY_PALETTES.day, size);
}

export async function loadNightSkyCubemap(size = 512) {
  return loadSubpackCubemap('8', SKY_PALETTES.night, size);
}
