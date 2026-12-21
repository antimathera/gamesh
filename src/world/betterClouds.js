import * as THREE from 'three';

const CLOUD_COUNT = 44;

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Cria nuvens estilo BetterClouds (assets/BetterClouds/textures/better_clouds/cloud_01..06.png)
 * com deriva lenta pelo vento, fade suave nas bordas e cor sincronizada com o ciclo dia/noite.
 */
export function createBetterClouds(scene, blockSize = 16) {
  const loader = new THREE.TextureLoader();
  const textures = [];

  for (let i = 1; i <= 6; i++) {
    const num = String(i).padStart(2, '0');
    const tex = loader.load(`./BetterClouds/textures/better_clouds/cloud_${num}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    textures.push(tex);
  }

  const group = new THREE.Group();
  scene.add(group);

  const rand = seededRandom(90210);
  const spreadRadius = 210 * blockSize;
  const baseAltitude = 126 * blockSize;
  const clouds = [];

  for (let i = 0; i < CLOUD_COUNT; i++) {
    const tex = textures[i % textures.length];
    const material = new THREE.SpriteMaterial({
      map: tex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false,
    });

    const sprite = new THREE.Sprite(material);
    const scale = (34 + rand() * 34) * blockSize;
    sprite.scale.set(scale * 1.25, scale * 0.85, 1);

    const offsetX = (rand() * 2 - 1) * spreadRadius;
    const offsetZ = (rand() * 2 - 1) * spreadRadius;
    const y = baseAltitude + (rand() - 0.5) * 14 * blockSize;
    const speed = (1.1 + rand() * 0.9) * blockSize;
    const maxOpacity = 0.65 + rand() * 0.25;

    sprite.position.set(offsetX, y, offsetZ);
    sprite.renderOrder = -1;
    group.add(sprite);

    clouds.push({
      sprite,
      material,
      offsetX,
      offsetZ,
      y,
      speed,
      maxOpacity,
    });
  }

  const dayColor = new THREE.Color(0xffffff);
  const twilightColor = new THREE.Color(0xffb580);
  const nightColor = new THREE.Color(0x1f2e4d);
  const activeColor = new THREE.Color();

  let enabled = true;

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    group.visible = enabled;
  }

  function update(delta, cameraPos, dayFactor = 1, twilightMix = 0) {
    if (!enabled) return;

    activeColor.copy(nightColor).lerp(dayColor, dayFactor);
    if (twilightMix > 0.01) {
      activeColor.lerp(twilightColor, twilightMix * 0.48);
    }

    const fadeStart = spreadRadius * 0.68;

    for (const c of clouds) {
      c.offsetX += c.speed * delta;
      if (c.offsetX > spreadRadius) {
        c.offsetX = -spreadRadius;
      }

      const wx = cameraPos.x + c.offsetX;
      const wz = cameraPos.z + c.offsetZ;
      c.sprite.position.set(wx, c.y, wz);

      const dist = Math.hypot(c.offsetX, c.offsetZ);
      let edgeFade = 1;
      if (dist > fadeStart) {
        edgeFade = Math.max(0, 1 - (dist - fadeStart) / (spreadRadius - fadeStart));
      }

      c.material.color.copy(activeColor);
      c.material.opacity = c.maxOpacity * edgeFade * THREE.MathUtils.lerp(0.55, 1.0, dayFactor);
    }
  }

  return {
    setEnabled,
    update,
    isEnabled: () => enabled,
  };
}
