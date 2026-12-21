import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BedrockModel } from '@bedrock-viewer/model-viewer';
import { applyFoliageWindShader } from '../world/foliageWind.js';

export const LEAF_COLORS = {
  leaves: 0x4da843,
  leaves_dry: 0xab9829,
  leaves_cedar: 0x3a7162,
  leaves_birch: 0xadd489,
  leaves_aspen: 0xadd489,
};

const GRASS_TINT = 0x67b346;

function cubeDef(texturePath, extra = {}) {
  return {
    geometryPath: './blocks/cube.geo.json',
    geometryName: 'geometry.cube',
    texturePath,
    solid: true,
    opaque: true,
    breakable: true,
    alphaCutout: false,
    ...extra,
  };
}

function leafDef(tintColor) {
  return cubeDef('./blocks/Leaves.png', {
    opaque: false,
    alphaCutout: true,
    alphaTest: 0.35,
    tintColor,
    isLeaves: true,
  });
}

function plantDef(texturePath, extra = {}) {
  return {
    geometryPath: './blocks/grass_plant.geo.json',
    geometryName: 'geometry.grass_plant',
    texturePath,
    solid: false,
    opaque: false,
    breakable: true,
    alphaCutout: true,
    alphaTest: 0.5,
    ...extra,
  };
}

const BEDROCK_BLOCK_DEFINITIONS = {
  // Base
  grass: {
    geometryPath: './blocks/grass.geo.json',
    geometryName: 'geometry.grass',
    texturePath: './blocks/grass.png',
    solid: true,
    opaque: true,
    breakable: true,
    alphaCutout: false,
  },
  dirty: {
    geometryPath: './blocks/dirty.geo.json',
    geometryName: 'geometry.dirty',
    texturePath: './blocks/dirty.png',
    solid: true,
    opaque: true,
    breakable: true,
    alphaCutout: false,
  },
  rock: {
    geometryPath: './blocks/rock.geo.json',
    geometryName: 'geometry.rock',
    texturePath: './blocks/rock.png',
    solid: true,
    opaque: true,
    breakable: true,
    alphaCutout: false,
  },

  // Madeiras (Ash existente + Dry, Cedar, Birch, Aspen)
  wood_trunk: cubeDef('./blocks/Wood_Trunk_Ash_Side.png', {
    topTexturePath: './blocks/Wood_Trunk_Ash_Top.png',
  }),
  wood_trunk_full: cubeDef('./blocks/Wood_Trunk_Full.png'),

  wood_trunk_dry: cubeDef('./blocks/Wood_Trunk_Dry.png', {
    topTexturePath: './blocks/Wood_Trunk_Dry_Top.png',
  }),
  wood_trunk_dry_full: cubeDef('./blocks/Wood_Trunk_Dry_Full.png'),

  wood_trunk_cedar: cubeDef('./blocks/Wood_Trunk_Cedar_side.png', {
    topTexturePath: './blocks/Wood_Trunk_Cedar_Top.png',
  }),
  wood_trunk_cedar_full: cubeDef('./blocks/Wood_Trunk_Cedar_Full.png'),

  wood_trunk_birch: cubeDef('./blocks/Wood_Trunk_Birch_Side.png', {
    topTexturePath: './blocks/Wood_Trunk_Birch_Top.png',
  }),
  wood_trunk_birch_full: cubeDef('./blocks/Wood_Trunk_Birch_Full.png'),

  wood_trunk_aspen: cubeDef('./blocks/Wood_Trunk_Aspen_Side.png', {
    topTexturePath: './blocks/Wood_Trunk_Aspen_Top.png',
  }),
  wood_trunk_aspen_full: cubeDef('./blocks/Wood_Trunk_Aspen_Full.png'),

  // Tábuas de madeira
  wood_drywood_planks: cubeDef('./blocks/Wood_Drywood_Planks.png'),
  wood_softwood_planks: cubeDef('./blocks/Wood_Softwood_Planks_Top.png'),
  wood_redwood_planks: cubeDef('./blocks/Wood_Redwood_Planks.png'),
  wood_lightwood_planks: cubeDef('./blocks/Wood_Lightwood_Planks.png'),

  // Folhas coloridas
  leaves: leafDef(LEAF_COLORS.leaves),
  leaves_dry: leafDef(LEAF_COLORS.leaves_dry),
  leaves_cedar: leafDef(LEAF_COLORS.leaves_cedar),
  leaves_birch: leafDef(LEAF_COLORS.leaves_birch),
  leaves_aspen: leafDef(LEAF_COLORS.leaves_aspen),

  // Solos e rochas de geração do mundo
  soil_sand: cubeDef('./blocks/Soil_Sand.png'),
  soil_dirt: cubeDef('./blocks/Soil_Dirt.png'),
  soil_dirt_dry: cubeDef('./blocks/Soil_Dirt_Dry.png'),
  soil_gravel: cubeDef('./blocks/Soil_Gravel.png'),
  soil_gravel_mossy: cubeDef('./blocks/Soil_Gravel_Mossy.png'),
  soil_gravel_sand: cubeDef('./blocks/Soil_Gravel_Sand.png'),

  rock_stone: cubeDef('./blocks/Rock_Stone.png'),
  rock_stone_mossy: cubeDef('./blocks/Rock_Stone_Mossy.png'),
  rock_stone_cobble: cubeDef('./blocks/Rock_Stone_Cobble_Side.png', {
    topTexturePath: './blocks/Rock_Stone_Cobble_Top.png',
  }),
  rock_stone_cobble_mossy: cubeDef('./blocks/Rock_Stone_Cobble_Mossy.png'),
  rock_marble: cubeDef('./blocks/Rock_Marble.png'),
  rock_marble_cobble: cubeDef('./blocks/Rock_Marble_Cobble.png'),
  rock_limestone_cobble: cubeDef('./blocks/Rock_Limestone_Cobble.png'),
  rock_basalt: cubeDef('./blocks/Rock_Basalt.png'),
  rock_basalt_cobblestone: cubeDef('./blocks/Rock_Basalt_Cobblestone.png'),

  // Blocos decorativos (tijolos)
  rock_stone_brick: cubeDef('./blocks/Rock_Stone_Brick.png'),
  rock_stone_brick_decorative: cubeDef('./blocks/Rock_Stone_Brick_Decorative.png'),
  rock_stone_brick_mossy: cubeDef('./blocks/Rock_Stone_Brick_Mossy.png'),
  rock_stone_brick_ornate: cubeDef('./blocks/Rock_Stone_Brick_Ornate.png'),
  rock_stone_brick_smooth: cubeDef('./blocks/Rock_Stone_Brick_Smooth.png'),

  rock_marble_brick_decorative: cubeDef('./blocks/Rock_Marble_Brick_Decorative.png', {
    topTexturePath: './blocks/Rock_Marble_Brick_Decorative_Top.png',
  }),
  rock_marble_brick_ornate: cubeDef('./blocks/Rock_Marble_Brick_Ornate.png'),
  rock_marble_brick_side: cubeDef('./blocks/Rock_Marble_Brick_Side.png'),

  rock_limestone_brick: cubeDef('./blocks/Rock_Limestone_Brick.png'),
  rock_limestone_brick_decorative: cubeDef('./blocks/Rock_Limestone_Brick_Decorative.png'),
  rock_limestone_brick_ornate: cubeDef('./blocks/Rock_Limestone_Brick_Ornate.png'),
  rock_limestone_brick_side: cubeDef('./blocks/Rock_Limestone_Brick_Side.png'),

  rock_basalt_brick: cubeDef('./blocks/Rock_Basalt_Brick.png'),
  rock_basalt_brick_decorative: cubeDef('./blocks/Rock_Basalt_Brick_Decorative.png'),
  rock_basalt_brick_ornate: cubeDef('./blocks/Rock_Basalt_Brick_Ornate.png'),
  rock_basalt_brick_smooth: cubeDef('./blocks/Rock_Basalt_Brick_Smooth.png'),

  // Plantas
  grass_plant: plantDef('./blocks/grassplant.png'),
  grass_vari1: plantDef('./blocks/grassvari1.png', { tintColor: GRASS_TINT }),
  grass_flowers: plantDef('./blocks/Grass_Flowers.png'),
  grass_verytall: plantDef('./blocks/grass_verytall_4.png', {
    tintColor: GRASS_TINT,
    heightScale: 2,
  }),
  cotton_stage_1: plantDef('./blocks/Cotton_Stage_1.png', { heightScale: 2 }),
  cotton_stage_2: plantDef('./blocks/Cotton_Stage_2.png', { heightScale: 2 }),
  cotton_stage_3: plantDef('./blocks/Cotton_Stage_3.png', { heightScale: 2 }),
  cotton_stage_4: plantDef('./blocks/Cotton_Stage_4.png', { heightScale: 2 }),
};

/**
 * Normaliza UVs de modelos Bedrock:
 * - Converte uv_size negativo (Blockbench up/down)
 * - Em cube.geo.json (texture_width 16x16 com uv [0,0]), mapeia a textura inteira em cada face
 */
function normalizeGeometryUVs(geometryJson) {
  const geometries = geometryJson?.['minecraft:geometry'];
  if (!Array.isArray(geometries)) return geometryJson;

  for (const geo of geometries) {
    const texW = geo.description?.texture_width ?? 16;
    const texH = geo.description?.texture_height ?? 16;

    for (const bone of geo.bones ?? []) {
      for (const cube of bone.cubes ?? []) {
        if (Array.isArray(cube.uv)) {
          if (texW === 16 && texH === 16) {
            cube.uv = {
              north: { uv: [0, 0], uv_size: [16, 16] },
              south: { uv: [0, 0], uv_size: [16, 16] },
              east: { uv: [0, 0], uv_size: [16, 16] },
              west: { uv: [0, 0], uv_size: [16, 16] },
              up: { uv: [0, 0], uv_size: [16, 16] },
              down: { uv: [0, 0], uv_size: [16, 16] },
            };
          }
          continue;
        }
        if (!cube.uv) continue;
        for (const face of Object.values(cube.uv)) {
          if (!face || !Array.isArray(face.uv) || !Array.isArray(face.uv_size)) continue;
          if (face.uv_size[0] < 0) {
            face.uv[0] += face.uv_size[0];
            face.uv_size[0] = -face.uv_size[0];
          }
          if (face.uv_size[1] < 0) {
            face.uv[1] += face.uv_size[1];
            face.uv_size[1] = -face.uv_size[1];
          }
        }
      }
    }
  }
  return geometryJson;
}

const textureLoader = new THREE.TextureLoader();

function loadTexture(path) {
  return new Promise((resolve, reject) => {
    textureLoader.load(
      path,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.magFilter = THREE.NearestFilter;
        tex.minFilter = THREE.NearestFilter;
        tex.generateMipmaps = false;
        tex.needsUpdate = true;
        resolve(tex);
      },
      undefined,
      reject
    );
  });
}

function buildTwoMaterialCubeGeometry(sourceGeo, baseMatrix, blockSize) {
  const geo = sourceGeo.clone();
  const posAttr = geo.getAttribute('position');
  const indexAttr = geo.getIndex();
  const halfY = blockSize * 0.5;
  const vPos = new THREE.Vector3();

  const sideIndices = [];
  const topIndices = [];
  const triCount = indexAttr ? indexAttr.count / 3 : posAttr.count / 3;

  for (let t = 0; t < triCount; t += 2) {
    let cy = 0;
    let cx = 0;
    let cz = 0;
    const faceIdx = [];
    for (let k = 0; k < 6; k++) {
      const idx = indexAttr ? indexAttr.getX(t * 3 + k) : t * 3 + k;
      faceIdx.push(idx);
      vPos.fromBufferAttribute(posAttr, idx).applyMatrix4(baseMatrix);
      cx += vPos.x;
      cy += vPos.y;
      cz += vPos.z;
    }
    cx /= 6;
    cy = cy / 6 - halfY;
    cz /= 6;

    const isTopOrBottom = Math.abs(cy) >= Math.abs(cx) && Math.abs(cy) >= Math.abs(cz);
    if (isTopOrBottom) {
      topIndices.push(...faceIdx);
    } else {
      sideIndices.push(...faceIdx);
    }
  }

  geo.clearGroups();
  const merged = [...sideIndices, ...topIndices];
  geo.setIndex(merged);
  geo.addGroup(0, sideIndices.length, 0);
  geo.addGroup(sideIndices.length, topIndices.length, 1);
  return geo;
}

/**
 * Carrega os modelos Bedrock (com cache por arquivo .geo.json) e todas as texturas dos blocos.
 */
export async function loadBlockRegistry() {
  const geoCache = new Map();

  async function getNormalizedGeo(path) {
    if (!geoCache.has(path)) {
      const promise = fetch(path)
        .then((res) => {
          if (!res.ok) throw new Error(`Falha ao carregar ${path}: ${res.status}`);
          return res.json();
        })
        .then((json) => normalizeGeometryUVs(json));
      geoCache.set(path, promise);
    }
    return geoCache.get(path);
  }

  const baseModelCache = new Map();
  async function getBaseModel(geometryPath, geometryName) {
    const key = `${geometryPath}::${geometryName}`;
    if (!baseModelCache.has(key)) {
      const geoJson = await getNormalizedGeo(geometryPath);
      const model = await BedrockModel.load({
        geometry: geoJson,
        geometryName,
      });
      model.object3D.updateMatrixWorld(true);

      const meshes = [];
      model.object3D.traverse((child) => {
        if (child.isMesh) meshes.push(child);
      });
      if (meshes.length === 0) {
        throw new Error(`Nenhuma malha encontrada em "${key}".`);
      }

      let geometry;
      let baseMatrix = new THREE.Matrix4();
      if (meshes.length === 1) {
        geometry = meshes[0].geometry;
        baseMatrix = meshes[0].matrixWorld.clone();
      } else {
        const baked = meshes.map((m) => {
          const cloned = m.geometry.clone();
          cloned.applyMatrix4(m.matrixWorld);
          return cloned;
        });
        geometry = mergeGeometries(baked, false);
        baked.forEach((g) => g.dispose());
      }

      const bounds = new THREE.Box3().setFromObject(model.object3D);
      const size = new THREE.Vector3();
      bounds.getSize(size);

      baseModelCache.set(key, {
        geometry,
        baseMatrix,
        blockSize: size.x || 1,
      });
    }
    return baseModelCache.get(key);
  }

  const textureCache = new Map();
  function getTex(path) {
    if (!textureCache.has(path)) {
      textureCache.set(path, loadTexture(path));
    }
    return textureCache.get(path);
  }

  const entries = await Promise.all(
    Object.entries(BEDROCK_BLOCK_DEFINITIONS).map(async ([id, def]) => {
      const [base, tex] = await Promise.all([
        getBaseModel(def.geometryPath, def.geometryName),
        getTex(def.texturePath),
      ]);

      let geometry = base.geometry;
      const baseMatrix = base.baseMatrix;
      const blockSize = base.blockSize;

      if (def.heightScale && def.heightScale !== 1) {
        geometry = geometry.clone();
        geometry.scale(1, def.heightScale, 1);
      }

      const baseMat = new THREE.MeshStandardMaterial({
        map: tex,
        color: def.tintColor ?? 0xffffff,
        roughness: 0.92,
        metalness: 0.0,
        side: THREE.DoubleSide,
        transparent: false,
        alphaTest: def.alphaCutout ? def.alphaTest ?? 0.4 : 0.05,
      });

      let material = baseMat;
      if (def.topTexturePath) {
        const topTex = await getTex(def.topTexturePath);
        const topMat = new THREE.MeshStandardMaterial({
          map: topTex,
          roughness: 0.92,
          metalness: 0.0,
          side: THREE.DoubleSide,
        });
        geometry = buildTwoMaterialCubeGeometry(geometry, baseMatrix, blockSize);
        material = [baseMat, topMat];
      }

      return [
        id,
        {
          id,
          geometry,
          material,
          baseMatrix,
          blockSize,
          solid: def.solid,
          opaque: def.opaque,
          breakable: def.breakable,
          castShadow: def.solid,
          isPlant: !def.solid,
          isLeaves: Boolean(def.isLeaves),
          tallHeight: def.heightScale ?? 1,
        },
      ];
    })
  );

  const registry = Object.fromEntries(entries);
  const blockSize = registry.grass.blockSize;

  // Carrega a geometria 3D volumétrica do Arborea uma única vez
  const leavesTransitionTex = await getTex('./blocks/Leaves_Transition.png');
  const arboreaGeoRaw = await fetch(
    './Arborea_1.4.5/Arborea145_RP/models/blocks/leaves.geo.json'
  ).then((res) => {
    if (!res.ok) throw new Error(`Falha ao carregar Arborea leaves.geo.json: ${res.status}`);
    return res.json();
  });
  const arboreaModel = await BedrockModel.load({
    geometry: normalizeGeometryUVs(arboreaGeoRaw),
    geometryName: 'geometry.meinzkbl.leaves',
  });
  arboreaModel.object3D.updateMatrixWorld(true);

  function extractBoneGeometry(boneName) {
    const bone = arboreaModel.bones.get(boneName);
    if (!bone) return null;

    const bakedParts = [];
    bone.object3D.traverse((child) => {
      if (!child.isMesh) return;
      const g = child.geometry.clone();
      g.applyMatrix4(child.matrixWorld);
      bakedParts.push(g);
    });
    if (bakedParts.length === 0) return null;

    const merged = bakedParts.length === 1 ? bakedParts[0] : mergeGeometries(bakedParts, false);
    if (bakedParts.length > 1) bakedParts.forEach((g) => g.dispose());

    const pos = merged.getAttribute('position');
    const norm = merged.getAttribute('normal');
    const uv = merged.getAttribute('uv');
    const index = merged.getIndex();
    const triCount = index ? index.count / 3 : pos.count / 3;

    const outPos = [];
    const outNorm = [];
    const outUv = [];
    const outIdx = [];
    let vOffset = 0;

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      const u0 = uv.getX(i0);
      const v0 = uv.getY(i0);
      const u1 = uv.getX(i1);
      const v1 = uv.getY(i1);
      const u2 = uv.getX(i2);
      const v2 = uv.getY(i2);

      const uvArea = Math.abs((u1 - u0) * (v2 - v0) - (u2 - u0) * (v1 - v0));
      if (uvArea < 1e-6) continue;

      for (const idx of [i0, i1, i2]) {
        outPos.push(pos.getX(idx), pos.getY(idx), pos.getZ(idx));
        outNorm.push(norm.getX(idx), norm.getY(idx), norm.getZ(idx));
        outUv.push(uv.getX(idx), uv.getY(idx));
        outIdx.push(vOffset++);
      }
    }

    merged.dispose();
    const cleanGeo = new THREE.BufferGeometry();
    cleanGeo.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
    cleanGeo.setAttribute('normal', new THREE.Float32BufferAttribute(outNorm, 3));
    cleanGeo.setIndex(outIdx);
    cleanGeo.setAttribute('uv', new THREE.Float32BufferAttribute(outUv, 2));
    return cleanGeo;
  }

  const arboreaVariant1Geo = extractBoneGeometry('leaves_block1');
  const arboreaVariant2Geo = extractBoneGeometry('leaves_block2');
  const arboreaVariants = [arboreaVariant1Geo, arboreaVariant2Geo].filter(Boolean);

  // Transição 3D para cada cor de folha
  for (const [leafId, tintColor] of Object.entries(LEAF_COLORS)) {
    const transId = `${leafId}_transition`;
    const transMat = new THREE.MeshStandardMaterial({
      map: leavesTransitionTex,
      color: tintColor,
      transparent: false,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0,
    });

    registry[transId] = {
      id: transId,
      geometry: arboreaVariant1Geo || registry.leaves.geometry,
      variantGeometries: arboreaVariants,
      material: transMat,
      baseMatrix: new THREE.Matrix4(),
      blockSize,
      solid: false,
      opaque: false,
      breakable: false,
      castShadow: false,
    };
  }

  // Transição da grama sobre blocos vizinhos (Transition_Grass.png)
  const transitionGrassTex = await getTex('./blocks/Transition_Grass.png');
  registry.transition_grass = {
    id: 'transition_grass',
    geometry: registry.grass.geometry,
    material: new THREE.MeshStandardMaterial({
      map: transitionGrassTex,
      transparent: false,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    baseMatrix: registry.grass.baseMatrix,
    blockSize,
    solid: false,
    opaque: false,
    breakable: false,
    castShadow: false,
  };

  // Transição da terra Soil_Dirt sobre blocos vizinhos (Transition_Soil_Dirt.png)
  const transitionSoilDirtTex = await getTex('./blocks/Transition_Soil_Dirt.png');
  registry.transition_soil_dirt = {
    id: 'transition_soil_dirt',
    geometry: registry.soil_dirt.geometry,
    material: new THREE.MeshStandardMaterial({
      map: transitionSoilDirtTex,
      transparent: false,
      alphaTest: 0.25,
      side: THREE.DoubleSide,
      roughness: 0.92,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    baseMatrix: registry.soil_dirt.baseMatrix,
    blockSize,
    solid: false,
    opaque: false,
    breakable: false,
    castShadow: false,
  };

  // Bloco de água Dreamy com cáusticas animadas e reflexo solar/lunar
  const waterTexture = await getTex('./blocks/Fluid_Water.png');
  const causticsTexture = await getTex('./Dreamy-Visuals/water/caustics.png');
  causticsTexture.wrapS = THREE.RepeatWrapping;
  causticsTexture.wrapT = THREE.RepeatWrapping;

  const waterGeometry = new THREE.PlaneGeometry(blockSize, blockSize);
  waterGeometry.rotateX(-Math.PI / 2);
  waterGeometry.translate(0, blockSize * 0.9, 0);

  const waterUniforms = {
    uTime: { value: 0 },
    uCausticsMap: { value: causticsTexture },
    uLightDir: { value: new THREE.Vector3(0.2, 0.9, 0.2) },
    uLightColor: { value: new THREE.Color(0xfff5d6) },
  };

  const waterMaterial = new THREE.MeshStandardMaterial({
    map: waterTexture,
    color: 0x3b9eff,
    transparent: true,
    opacity: 0.78,
    roughness: 0.14,
    metalness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  waterMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.uniforms.uCausticsMap = waterUniforms.uCausticsMap;
    shader.uniforms.uLightDir = waterUniforms.uLightDir;
    shader.uniforms.uLightColor = waterUniforms.uLightColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        varying vec3 vWaterWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wPos = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wPos = instanceMatrix * wPos;
        #endif
        wPos = modelMatrix * wPos;
        transformed.y += sin(wPos.x * 0.18 + uTime * 2.1) * cos(wPos.z * 0.18 + uTime * 1.6) * 0.35;
        vWaterWorldPos = wPos.xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform sampler2D uCausticsMap;
        uniform vec3 uLightDir;
        uniform vec3 uLightColor;
        varying vec3 vWaterWorldPos;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec2 cUv1 = vWaterWorldPos.xz * 0.018 + vec2(uTime * 0.035, uTime * 0.02);
        vec2 cUv2 = vWaterWorldPos.xz * 0.024 - vec2(uTime * 0.022, -uTime * 0.03);
        float c1 = texture2D(uCausticsMap, cUv1).r;
        float c2 = texture2D(uCausticsMap, cUv2).r;
        float caustics = pow(min(c1, c2) * 1.65, 1.6) * 0.45;
        gl_FragColor.rgb += uLightColor * caustics;

        vec3 viewDir = normalize(cameraPosition - vWaterWorldPos);
        vec3 halfVec = normalize(normalize(uLightDir) + viewDir);
        float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), halfVec), 0.0), 48.0);
        gl_FragColor.rgb += uLightColor * spec * 0.55;
        #include <dithering_fragment>`
      );
  };

  registry.water = {
    id: 'water',
    geometry: waterGeometry,
    material: waterMaterial,
    uniforms: waterUniforms,
    baseMatrix: new THREE.Matrix4(),
    blockSize,
    solid: false,
    opaque: false,
    breakable: false,
    castShadow: false,
  };

  // Bedrock (bloco preto inquebrável no fundo do mundo)
  const bedrockCanvas = document.createElement('canvas');
  bedrockCanvas.width = 16;
  bedrockCanvas.height = 16;
  const bCtx = bedrockCanvas.getContext('2d');
  for (let py = 0; py < 16; py++) {
    for (let px = 0; px < 16; px++) {
      const h = ((px * 37 + py * 73) ^ (px * py * 13)) & 15;
      const v = h < 5 ? 8 : h < 11 ? 16 : 26;
      bCtx.fillStyle = `rgb(${v},${v},${v + 2})`;
      bCtx.fillRect(px, py, 1, 1);
    }
  }
  const bedrockTex = new THREE.CanvasTexture(bedrockCanvas);
  bedrockTex.colorSpace = THREE.SRGBColorSpace;
  bedrockTex.magFilter = THREE.NearestFilter;
  bedrockTex.minFilter = THREE.NearestFilter;
  bedrockTex.generateMipmaps = false;

  const bedrockMat = new THREE.MeshStandardMaterial({
    map: bedrockTex,
    roughness: 0.95,
    metalness: 0.05,
  });

  const bedrockGeo = registry.rock.geometry.clone();
  registry.bedrock = {
    id: 'bedrock',
    geometry: bedrockGeo,
    material: bedrockMat,
    baseMatrix: registry.rock.baseMatrix.clone(),
    blockSize,
    solid: true,
    opaque: true,
    breakable: false,
    castShadow: true,
  };

  for (const block of Object.values(registry)) {
    if (block.isPlant && block.material && !Array.isArray(block.material)) {
      applyFoliageWindShader(block.material, { mode: 'plant', blockSize });
    }
  }

  return registry;
}
