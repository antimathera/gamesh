import * as THREE from 'three';
import { applyFoliageWindShader } from '../world/foliageWind.js';

function getDirectionOffset(nx, ny, nz) {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  if (ax >= ay && ax >= az) return nx >= 0 ? [1, 0, 0] : [-1, 0, 0];
  if (ay >= ax && ay >= az) return ny >= 0 ? [0, 1, 0] : [0, -1, 0];
  return nz >= 0 ? [0, 0, 1] : [0, 0, -1];
}

function makeTopOverlayQuad(half, y, uvs) {
  return {
    positions: new Float32Array([
      -half, y, -half,
       half, y, -half,
       half, y,  half,
      -half, y,  half,
    ]),
    normals: new Float32Array([
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
      0, 1, 0,
    ]),
    uvs: new Float32Array(uvs),
    indices: [0, 3, 2, 0, 2, 1],
  };
}

/**
 * Extrai automaticamente os templates das 6 faces de todos os blocos sólidos do registry,
 * preservando UVs e materiais originais (NearestFilter, sem blur) e adicionando as
 * lâminas 3D do Arborea e overlays de transição (grama e Soil_Dirt).
 */
export async function createSolidBlockAtlas(registry) {
  const materials = [];
  const materialIndexByKey = {};
  const templates = {};

  const vPos = new THREE.Vector3();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();

  function registerWorldMaterial(key, sourceMat, forceFrontSide, isFoliage = false, blockSize = 16) {
    const mat = sourceMat.clone();
    mat.vertexColors = true;
    if (forceFrontSide) {
      mat.side = THREE.FrontSide;
    }
    if (mat.map) {
      mat.map.generateMipmaps = false;
      mat.map.magFilter = THREE.NearestFilter;
      mat.map.minFilter = THREE.NearestFilter;
      mat.map.anisotropy = 1;
      mat.map.needsUpdate = true;
    }
    if (isFoliage) {
      applyFoliageWindShader(mat, { mode: 'leaf', blockSize });
    }
    mat.needsUpdate = true;
    materialIndexByKey[key] = materials.length;
    materials.push(mat);
  }

  for (const [id, block] of Object.entries(registry)) {
    const isTransition =
      id === 'transition_grass' ||
      id === 'transition_soil_dirt' ||
      id.endsWith('_transition');

    if (!block.solid && !isTransition) continue;

    const forceFront = !block.isLeaves && !isTransition;
    const isFoliage = Boolean(block.isLeaves || id.endsWith('_transition'));
    const bSize = block.blockSize || 16;

    if (Array.isArray(block.material)) {
      registerWorldMaterial(`${id}_side`, block.material[0], forceFront, isFoliage, bSize);
      registerWorldMaterial(`${id}_top`, block.material[1], forceFront, isFoliage, bSize);
    } else {
      registerWorldMaterial(id, block.material, forceFront, isFoliage, bSize);
    }

    if (isTransition) continue;

    const geo = block.geometry;
    const posAttr = geo.getAttribute('position');
    const uvAttr = geo.getAttribute('uv');
    const indexAttr = geo.getIndex();
    const blockSize = block.blockSize || 16;
    const halfY = blockSize * 0.5;

    const faces = [];
    const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;

    for (let t = 0; t < triCount; t += 2) {
      const uniqueVerts = [];
      const localIndices = [];

      for (let k = 0; k < 6; k++) {
        const idx = indexAttr ? indexAttr.getX(t * 3 + k) : t * 3 + k;
        let localIdx = uniqueVerts.indexOf(idx);
        if (localIdx === -1) {
          localIdx = uniqueVerts.length;
          uniqueVerts.push(idx);
        }
        localIndices.push(localIdx);
      }

      const positions = new Float32Array(uniqueVerts.length * 3);
      const normals = new Float32Array(uniqueVerts.length * 3);
      const uvs = new Float32Array(uniqueVerts.length * 2);

      let cx = 0;
      let cy = 0;
      let cz = 0;

      uniqueVerts.forEach((vIdx, i) => {
        vPos.fromBufferAttribute(posAttr, vIdx).applyMatrix4(block.baseMatrix);

        positions[i * 3] = vPos.x;
        positions[i * 3 + 1] = vPos.y;
        positions[i * 3 + 2] = vPos.z;

        cx += vPos.x;
        cy += vPos.y;
        cz += vPos.z;

        uvs[i * 2] = uvAttr.getX(vIdx);
        uvs[i * 2 + 1] = uvAttr.getY(vIdx);
      });

      const vCount = uniqueVerts.length || 1;
      cx /= vCount;
      cy /= vCount;
      cz /= vCount;

      const dir = getDirectionOffset(cx, cy - halfY, cz);
      const outNormal = new THREE.Vector3(dir[0], dir[1], dir[2]);

      for (let i = 0; i < vCount; i++) {
        normals[i * 3] = dir[0];
        normals[i * 3 + 1] = dir[1];
        normals[i * 3 + 2] = dir[2];
      }

      for (let i = 0; i < localIndices.length; i += 3) {
        const i0 = localIndices[i];
        const i1 = localIndices[i + 1];
        const i2 = localIndices[i + 2];

        pA.set(positions[i0 * 3], positions[i0 * 3 + 1], positions[i0 * 3 + 2]);
        pB.set(positions[i1 * 3], positions[i1 * 3 + 1], positions[i1 * 3 + 2]);
        pC.set(positions[i2 * 3], positions[i2 * 3 + 1], positions[i2 * 3 + 2]);

        e1.subVectors(pB, pA);
        e2.subVectors(pC, pA);
        cross.crossVectors(e1, e2);

        if (cross.dot(outNormal) < 0) {
          localIndices[i + 1] = i2;
          localIndices[i + 2] = i1;
        }
      }

      let materialKey = id;
      if (Array.isArray(block.material)) {
        materialKey = dir[1] !== 0 ? `${id}_top` : `${id}_side`;
      }

      faces.push({
        dir,
        materialKey,
        positions,
        normals,
        uvs,
        indices: localIndices,
      });
    }

    templates[id] = faces;

    if (id.startsWith('wood_trunk') && !id.endsWith('_full')) {
      const rotateFaces = (axis) =>
        faces.map((face) => {
          const pos = new Float32Array(face.positions.length);
          const norm = new Float32Array(face.normals.length);
          for (let i = 0; i < pos.length; i += 3) {
            const x = face.positions[i];
            const y = face.positions[i + 1] - halfY;
            const z = face.positions[i + 2];
            const nx = face.normals[i];
            const ny = face.normals[i + 1];
            const nz = face.normals[i + 2];
            if (axis === 'x') {
              pos[i] = -y;
              pos[i + 1] = x + halfY;
              pos[i + 2] = z;
              norm[i] = -ny;
              norm[i + 1] = nx;
              norm[i + 2] = nz;
            } else {
              pos[i] = x;
              pos[i + 1] = -z + halfY;
              pos[i + 2] = y;
              norm[i] = nx;
              norm[i + 1] = -nz;
              norm[i + 2] = ny;
            }
          }
          const [dx, dy, dz] = face.dir;
          const dir = axis === 'x' ? [-dy, dx, dz] : [dx, -dz, dy];
          return {
            positions: pos,
            normals: norm,
            uvs: face.uvs,
            indices: face.indices,
            dir,
            materialKey: face.materialKey,
          };
        });

      templates[`${id}__x`] = rotateFaces('x');
      templates[`${id}__z`] = rotateFaces('z');
    }
  }

  const blockSize = registry.leaves?.blockSize || 16;
  const half = blockSize * 0.5;

  // Variantes volumétricas 3D do Arborea (reutilizadas por todas as cores de folha)
  const arboreaGeos = registry.leaves_transition?.variantGeometries ?? [];
  templates.leaves_arborea_variants = arboreaGeos.map((geo) => {
    const posAttr = geo.getAttribute('position');
    const normAttr = geo.getAttribute('normal');
    const uvAttr = geo.getAttribute('uv');
    const idxAttr = geo.getIndex();
    return {
      positions: Float32Array.from(posAttr.array),
      normals: Float32Array.from(normAttr.array),
      uvs: Float32Array.from(uvAttr.array),
      indices: idxAttr ? Array.from(idxAttr.array) : [],
    };
  });

  // Transição de grama e terra sobre blocos vizinhos (v=1 na borda opaca)
  const overlayY = blockSize * 1.003;
  templates.transition_grass_dirs = [
    { dir: [0, 0, -1], quad: makeTopOverlayQuad(half, overlayY, [0, 1, 1, 1, 1, 0, 0, 0]) },
    { dir: [0, 0, 1], quad: makeTopOverlayQuad(half, overlayY, [1, 0, 0, 0, 0, 1, 1, 1]) },
    { dir: [1, 0, 0], quad: makeTopOverlayQuad(half, overlayY, [0, 0, 0, 1, 1, 1, 1, 0]) },
    { dir: [-1, 0, 0], quad: makeTopOverlayQuad(half, overlayY, [1, 1, 1, 0, 0, 0, 0, 1]) },
  ];

  const dirtOverlayY = blockSize * 1.002;
  templates.transition_soil_dirt_dirs = [
    { dir: [0, 0, -1], quad: makeTopOverlayQuad(half, dirtOverlayY, [0, 1, 1, 1, 1, 0, 0, 0]) },
    { dir: [0, 0, 1], quad: makeTopOverlayQuad(half, dirtOverlayY, [1, 0, 0, 0, 0, 1, 1, 1]) },
    { dir: [1, 0, 0], quad: makeTopOverlayQuad(half, dirtOverlayY, [0, 0, 0, 1, 1, 1, 1, 0]) },
    { dir: [-1, 0, 0], quad: makeTopOverlayQuad(half, dirtOverlayY, [1, 1, 1, 0, 0, 0, 0, 1]) },
  ];

  return {
    materials,
    materialIndexByKey,
    templates,
  };
}
