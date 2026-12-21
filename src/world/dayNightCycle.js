import * as THREE from 'three';

// 15 minutos de ciclo completo (7.5 min dia + 7.5 min noite)
const FULL_CYCLE_SECONDS = 900;

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function loadCelestialTexture(path) {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(path);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

// Curvas extraídas de assets/Dreamy-Visuals/lighting/global.json
// Fase 0.00 = nascer do sol, 0.25 = meio-dia, 0.50 = pôr do sol, 0.75 = meia-noite
const SUN_COLOR_KEYS = [
  { t: 0.0, c: new THREE.Color(255 / 255, 118 / 255, 44 / 255) },
  { t: 0.06, c: new THREE.Color(255 / 255, 184 / 255, 118 / 255) },
  { t: 0.15, c: new THREE.Color(255 / 255, 226 / 255, 176 / 255) },
  { t: 0.25, c: new THREE.Color(255 / 255, 232 / 255, 188 / 255) },
  { t: 0.38, c: new THREE.Color(255 / 255, 214 / 255, 160 / 255) },
  { t: 0.45, c: new THREE.Color(255 / 255, 156 / 255, 82 / 255) },
  { t: 0.5, c: new THREE.Color(255 / 255, 104 / 255, 36 / 255) },
  { t: 0.55, c: new THREE.Color(180 / 255, 62 / 255, 26 / 255) },
  { t: 0.62, c: new THREE.Color(102 / 255, 138 / 255, 210 / 255) },
  { t: 0.75, c: new THREE.Color(126 / 255, 162 / 255, 235 / 255) },
  { t: 0.9, c: new THREE.Color(112 / 255, 146 / 255, 216 / 255) },
  { t: 0.96, c: new THREE.Color(240 / 255, 110 / 255, 52 / 255) },
  { t: 1.0, c: new THREE.Color(255 / 255, 118 / 255, 44 / 255) },
];

const AMBIENT_COLOR_KEYS = [
  { t: 0.0, c: new THREE.Color(0.55, 0.42, 0.38) },
  { t: 0.12, c: new THREE.Color(0.88, 0.9, 0.95) },
  { t: 0.25, c: new THREE.Color(0.98, 0.98, 1.0) },
  { t: 0.42, c: new THREE.Color(0.9, 0.84, 0.82) },
  { t: 0.5, c: new THREE.Color(0.62, 0.46, 0.42) },
  { t: 0.62, c: new THREE.Color(0.24, 0.28, 0.46) },
  { t: 0.75, c: new THREE.Color(0.18, 0.22, 0.38) },
  { t: 0.88, c: new THREE.Color(0.24, 0.28, 0.46) },
  { t: 1.0, c: new THREE.Color(0.55, 0.42, 0.38) },
];

function sampleColorCurve(keys, t, out) {
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const f = (t - a.t) / (b.t - a.t || 1);
      return out.copy(a.c).lerp(b.c, f);
    }
  }
  return out.copy(keys[0].c);
}

/**
 * Sistema de Ciclo Dia/Noite inspirado no Dreamy-Visuals:
 * - Curvas orbitais reais para sombras longas na Golden Hour
 * - Sun Mie scattering halo no shader do céu
 * - Transição suave entre cubemap de dia e noite + cores de luz ambiente/direcional
 */
export function createDayNightCycle({
  scene,
  renderer,
  dayCubemap,
  nightCubemap,
  ambientLight,
  hemiLight,
  dirLight,
  blockSize = 16,
}) {
  const skyUniforms = {
    uDayMap: { value: dayCubemap },
    uNightMap: { value: nightCubemap },
    uNightMix: { value: 0 },
    uTwilightMix: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMieStrength: { value: 0.6 },
  };

  const skyBox = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform samplerCube uDayMap;
        uniform samplerCube uNightMap;
        uniform float uNightMix;
        uniform float uTwilightMix;
        uniform vec3 uSunDir;
        uniform float uMieStrength;
        varying vec3 vDir;

        void main() {
          vec3 dir = normalize(vDir);
          vec4 dayCol = textureCube(uDayMap, dir);
          vec4 nightCol = textureCube(uNightMap, dir);
          vec3 col = mix(dayCol.rgb, nightCol.rgb, uNightMix);

          // Golden Hour horizon glow (Dreamy-Visuals atmospherics)
          float horizon = 1.0 - smoothstep(0.0, 0.42, abs(dir.y));
          vec3 twilightColor = vec3(1.0, 0.56, 0.25);
          col = mix(col, twilightColor, horizon * uTwilightMix * 0.55);

          // Sun Mie Scattering Halo
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float mieHalo = pow(sunDot, 10.0) * 0.35 + pow(sunDot, 72.0) * 0.55;
          vec3 mieColor = mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 0.62, 0.26), uTwilightMix);
          col += mieColor * mieHalo * uMieStrength * (1.0 - uNightMix * 0.85);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  skyBox.frustumCulled = false;
  skyBox.renderOrder = -2;
  const skyScale = 180 * blockSize;
  skyBox.scale.set(skyScale, skyScale, skyScale);
  scene.add(skyBox);

  // Sol (Sun.png branco tingido de amarelo/dourado, respeitando depthTest para não atravessar blocos)
  const sunTexture = loadCelestialTexture('./Sun.png');
  const sunMat = new THREE.MeshBasicMaterial({
    map: sunTexture,
    color: 0xffe670,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const sunMesh = new THREE.Mesh(new THREE.PlaneGeometry(11 * blockSize, 11 * blockSize), sunMat);
  sunMesh.renderOrder = -1;
  sunMesh.frustumCulled = false;
  scene.add(sunMesh);

  // Lua (Moon_Full.png original, respeitando depthTest para não atravessar blocos)
  const moonTexture = loadCelestialTexture('./Moon_Full.png');
  const moonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5 * blockSize, 7.5 * blockSize),
    new THREE.MeshBasicMaterial({
      map: moonTexture,
      color: 0xffffff,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
    })
  );
  moonMesh.renderOrder = -1;
  moonMesh.frustumCulled = false;
  scene.add(moonMesh);

  let timeOfDay = 0.22;
  let cycleMode = 'auto'; // 'auto' | 'day' | 'night'
  let lastDayFactor = 1;
  let lastTwilightMix = 0;

  const dayHemiSky = new THREE.Color(0xf2f7ff);
  const nightHemiSky = new THREE.Color(0x1a2848);
  const dayHemiGround = new THREE.Color(0x8a7968);
  const nightHemiGround = new THREE.Color(0x121622);
  const goldenHemiGround = new THREE.Color(0x9e6340);

  const sampledSunColor = new THREE.Color();
  const sampledAmbColor = new THREE.Color();
  const sunGlowTint = new THREE.Color(0xffe670);
  const sunGoldenTint = new THREE.Color(0xff9c3b);

  const orbitRadius = 110 * blockSize;
  const sunDir = new THREE.Vector3();
  const activeLightDir = new THREE.Vector3(0.2, 0.9, 0.2);

  function setCycleMode(mode) {
    cycleMode = mode;
    if (mode === 'day') {
      timeOfDay = 0.24;
    } else if (mode === 'night') {
      timeOfDay = 0.75;
    }
  }

  function update(delta, camera, playerPos) {
    if (cycleMode === 'auto') {
      timeOfDay = (timeOfDay + delta / FULL_CYCLE_SECONDS) % 1;
    }

    const angle = timeOfDay * Math.PI * 2;
    const sunY = Math.sin(angle);
    const sunX = Math.cos(angle);
    const sunZ = 0.26;

    sunDir.set(sunX, sunY, sunZ).normalize();
    skyUniforms.uSunDir.value.copy(sunDir);

    skyBox.position.copy(camera.position);

    sunMesh.position.set(
      camera.position.x + sunDir.x * orbitRadius,
      camera.position.y + sunDir.y * orbitRadius,
      camera.position.z + sunDir.z * orbitRadius
    );
    sunMesh.lookAt(camera.position);
    sunMesh.visible = sunDir.y > -0.06;

    moonMesh.position.set(
      camera.position.x - sunDir.x * orbitRadius,
      camera.position.y - sunDir.y * orbitRadius,
      camera.position.z - sunDir.z * orbitRadius
    );
    moonMesh.lookAt(camera.position);
    moonMesh.visible = -sunDir.y > -0.06;

    const dayFactor = smoothstep(-0.14, 0.2, sunY);
    const nightMix = 1 - dayFactor;
    const twilightMix = Math.max(0, 1 - Math.abs(sunY) / 0.26);
    lastDayFactor = dayFactor;
    lastTwilightMix = twilightMix;

    skyUniforms.uNightMix.value = nightMix;
    skyUniforms.uTwilightMix.value = twilightMix;
    skyUniforms.uMieStrength.value = 0.45 + twilightMix * 0.85;

    sunMat.color.copy(sunGlowTint).lerp(sunGoldenTint, twilightMix);

    sampleColorCurve(SUN_COLOR_KEYS, timeOfDay, sampledSunColor);
    sampleColorCurve(AMBIENT_COLOR_KEYS, timeOfDay, sampledAmbColor);

    ambientLight.intensity = THREE.MathUtils.lerp(0.24, 0.85, dayFactor);
    ambientLight.color.copy(sampledAmbColor);

    hemiLight.intensity = THREE.MathUtils.lerp(0.28, 0.95, dayFactor);
    hemiLight.color.copy(nightHemiSky).lerp(dayHemiSky, dayFactor);
    hemiLight.groundColor
      .copy(nightHemiGround)
      .lerp(dayHemiGround, dayFactor)
      .lerp(goldenHemiGround, twilightMix * 0.45);

    dirLight.intensity = THREE.MathUtils.lerp(0.4, 2.05, dayFactor) + twilightMix * 0.25;
    dirLight.color.copy(sampledSunColor);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(0.86, 1.18, dayFactor);

    // Ângulo orbital real até perto do horizonte para gerar sombras longas na Golden Hour
    const isDayLight = sunY >= -0.05;
    const dirSign = isDayLight ? 1 : -1;
    activeLightDir
      .set(sunDir.x * dirSign, Math.max(0.24, sunDir.y * dirSign), sunDir.z * dirSign)
      .normalize();

    const lightDist = 72 * blockSize;
    dirLight.position.set(
      playerPos.x + activeLightDir.x * lightDist,
      playerPos.y + activeLightDir.y * lightDist,
      playerPos.z + activeLightDir.z * lightDist
    );
    dirLight.target.position.set(playerPos.x, playerPos.y, playerPos.z);
    dirLight.target.updateMatrixWorld();
  }

  return {
    setCycleMode,
    update,
    getTimeOfDay: () => timeOfDay,
    getDayFactor: () => lastDayFactor,
    getTwilightMix: () => lastTwilightMix,
    getActiveLightDir: () => activeLightDir,
    getActiveLightColor: () => sampledSunColor,
  };
}
