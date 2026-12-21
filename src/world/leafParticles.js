import * as THREE from 'three';

const PARTICLE_CONFIGS = {
  leaves: { path: './particle/Ash_leave_particle.png', color: 0xffffff },
  leaves_dry: { path: './particle/Ash_leave_particle.png', color: 0xab9829 },
  leaves_cedar: { path: './particle/Cedar_leave_particle.png', color: 0xffffff },
  leaves_birch: { path: './particle/Birch_leave_particle.png', color: 0xffffff },
  leaves_aspen: { path: './particle/Aspen_leave_particle.png', color: 0xffffff },
};

const MAX_PARTICLES = 120;

/**
 * Gerencia pequenas partículas de folhas caindo suavemente a partir das copas das árvores
 * próximas ao jogador, usando as texturas da pasta assets/particle/.
 */
export function createLeafParticleSystem(scene, blockSize = 16) {
  const loader = new THREE.TextureLoader();
  const materials = {};

  for (const [leafType, cfg] of Object.entries(PARTICLE_CONFIGS)) {
    const tex = loader.load(cfg.path);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;

    materials[leafType] = new THREE.SpriteMaterial({
      map: tex,
      color: cfg.color,
      transparent: true,
      alphaTest: 0.25,
      depthWrite: false,
    });
  }

  const group = new THREE.Group();
  scene.add(group);

  const particles = [];
  let spawnAccum = 0;

  function spawnParticle(origin) {
    const mat = materials[origin.type] ?? materials.leaves;
    const sprite = new THREE.Sprite(mat);
    const size = (0.18 + Math.random() * 0.14) * blockSize;
    sprite.scale.set(size, size, 1);
    sprite.position.set(
      origin.x + (Math.random() - 0.5) * blockSize * 0.85,
      origin.y - Math.random() * blockSize * 0.2,
      origin.z + (Math.random() - 0.5) * blockSize * 0.85
    );
    sprite.material = mat;
    group.add(sprite);

    particles.push({
      sprite,
      age: 0,
      maxAge: 4.5 + Math.random() * 3.0,
      fallSpeed: (0.65 + Math.random() * 0.45) * blockSize,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: (0.5 + Math.random() * 0.6) * blockSize,
      driftX: (Math.random() - 0.35) * 0.45 * blockSize,
      driftZ: (Math.random() - 0.5) * 0.35 * blockSize,
      rotSpeed: (Math.random() - 0.5) * 2.2,
    });
  }

  function update(delta, playerPos, worldData) {
    const dt = Math.min(delta, 0.05);

    if (worldData && worldData.sampleLeafNear && particles.length < MAX_PARTICLES) {
      spawnAccum += dt * 16;
      while (spawnAccum >= 1 && particles.length < MAX_PARTICLES) {
        spawnAccum -= 1;
        const leaf = worldData.sampleLeafNear(playerPos.x, playerPos.z, 28);
        if (leaf) {
          spawnParticle(leaf);
        } else {
          break;
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        group.remove(p.sprite);
        particles.splice(i, 1);
        continue;
      }

      const swayX = Math.sin(p.age * 1.9 + p.swayPhase) * p.swayAmp * dt;
      const swayZ = Math.cos(p.age * 1.5 + p.swayPhase) * p.swayAmp * 0.6 * dt;

      p.sprite.position.x += p.driftX * dt + swayX;
      p.sprite.position.y -= p.fallSpeed * dt;
      p.sprite.position.z += p.driftZ * dt + swayZ;

      if (worldData) {
        const bx = Math.floor((p.sprite.position.x + worldData.halfOffset) / blockSize + 0.5);
        const by = Math.floor(p.sprite.position.y / blockSize);
        const bz = Math.floor((p.sprite.position.z + worldData.halfOffset) / blockSize + 0.5);
        if (worldData.hasSolidBlock(bx, by, bz)) {
          group.remove(p.sprite);
          particles.splice(i, 1);
        }
      }
    }
  }

  function clear() {
    for (const p of particles) {
      group.remove(p.sprite);
    }
    particles.length = 0;
  }

  return {
    update,
    clear,
  };
}
