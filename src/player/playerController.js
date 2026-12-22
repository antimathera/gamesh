import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';

/**
 * Controlador de jogador estilo Minecraft com modelo Bedrock animado,
 * ponto de vista configurável, corrida (Shift ou 2x W), natação e colisão AABB.
 */
export function createPlayerController(
  camera,
  domElement,
  scene,
  playerModel,
  { onLockChange, onUnderwaterChange, onFallDamage, onStaminaChange } = {}
) {
  const controls = new PointerLockControls(camera, domElement);

  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    jump: false,
    sprint: false,
  };

  let worldData = null;
  let cameraOffset = 0; // < 0: mais para frente | 0: 1ª pessoa | > 0: mais para trás
  const position = new THREE.Vector3(0, 8, 0);
  const velocity = new THREE.Vector3(0, 0, 0);
  let onGround = false;
  let lastHeadUnderwater = false;
  let doubleTapSprint = false;
  let lastWPressTime = 0;
  let canFly = false;
  let isFlying = false;
  let noclip = false;
  let lastSpacePressTime = 0;
  let isThirdPerson = false;
  let fallPeakY = null;
  let autoJump = true;
  let travelMultiplier = 1;
  let useStamina = true;
  let stamina = 100;
  let staminaExhausted = false;
  let lastReportedStamina = 100;

  const MAX_STAMINA = 100;
  const STAMINA_DRAIN_RATE = 26;
  const STAMINA_REGEN_RATE = 18;
  const STAMINA_RECOVERY_THRESHOLD = 20;

  let isTouchActive = false;
  let touchMoveX = 0;
  let touchMoveY = 0;
  let touchJump = false;
  let touchDescend = false;
  let touchSprint = false;

  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  const GRAVITY = 34;
  const WATER_GRAVITY = 7.5;
  const JUMP_SPEED = 10.2;
  const WALK_SPEED = 4.6;
  const SPRINT_SPEED = 7.2;
  const FLY_SPEED = 9.5;
  const FLY_SPRINT_SPEED = 14.5;
  const FLY_VERTICAL_SPEED = 7.8;
  const SWIM_SPEED = 3.1;
  const SWIM_SPRINT_SPEED = 4.3;

  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const moveDir = new THREE.Vector3();
  const lookDir = new THREE.Vector3();
  const eyePos = new THREE.Vector3();

  if (scene && playerModel) {
    scene.add(playerModel.root);
    camera.add(playerModel.firstPersonHand);
    scene.add(camera);
  }

  function setWorldData(nextWorldData) {
    worldData = nextWorldData;
  }

  function setCameraOffset(offset) {
    cameraOffset = offset;
    syncCamera();
  }

  function setCanFly(enabled) {
    canFly = Boolean(enabled);
    useStamina = !canFly;
    if (!canFly) {
      isFlying = false;
      noclip = false;
    } else {
      stamina = MAX_STAMINA;
      staminaExhausted = false;
      onStaminaChange?.(stamina);
    }
  }

  function setSpectatorMode(enabled) {
    noclip = Boolean(enabled);
    if (noclip) {
      canFly = true;
      isFlying = true;
      useStamina = false;
      stamina = MAX_STAMINA;
      staminaExhausted = false;
      onStaminaChange?.(stamina);
    }
  }

  function getEyePosition(target = eyePos) {
    const blockSize = worldData ? worldData.blockSize : 1;
    return target.set(position.x, position.y + 1.62 * blockSize, position.z);
  }

  function respawn() {
    if (!worldData) return;
    const center = Math.floor(worldData.size / 2);
    const spawn = worldData.findDrySpawn ? worldData.findDrySpawn(center, center) : { bx: center, bz: center };
    if (worldData.ensureSpawnChunks) {
      worldData.ensureSpawnChunks(spawn.bx, spawn.bz);
    }
    const surfaceY = worldData.getSurfaceY(spawn.bx, spawn.bz);
    const { blockSize, halfOffset } = worldData;

    position.set(
      spawn.bx * blockSize - halfOffset,
      surfaceY + 0.05 * blockSize,
      spawn.bz * blockSize - halfOffset
    );
    velocity.set(0, 0, 0);
    onGround = false;
    fallPeakY = null;
    stamina = MAX_STAMINA;
    staminaExhausted = false;
    lastReportedStamina = MAX_STAMINA;
    onStaminaChange?.(stamina);
    syncCamera();
  }

  function syncCamera() {
    const blockSize = worldData ? worldData.blockSize : 1;
    getEyePosition(eyePos);
    camera.getWorldDirection(lookDir);

    if (cameraOffset === 0) {
      camera.position.copy(eyePos);
      isThirdPerson = false;
      return;
    }

    let effectiveOffset = cameraOffset * blockSize;

    // Evita que a câmera recue para dentro de blocos sólidos atrás do jogador
    if (effectiveOffset > 0 && worldData) {
      const step = 0.1 * blockSize;
      const maxSteps = Math.floor(effectiveOffset / step);
      let safeDist = 0;
      for (let i = 1; i <= maxSteps; i++) {
        const d = i * step;
        const cx = eyePos.x - lookDir.x * d;
        const cy = eyePos.y - lookDir.y * d;
        const cz = eyePos.z - lookDir.z * d;
        const bx = Math.floor((cx + worldData.halfOffset) / blockSize + 0.5);
        const by = Math.floor(cy / blockSize);
        const bz = Math.floor((cz + worldData.halfOffset) / blockSize + 0.5);
        if (worldData.hasSolidBlock(bx, by, bz)) {
          break;
        }
        safeDist = d;
      }
      effectiveOffset = Math.max(0, safeDist - 0.12 * blockSize);
    }

    camera.position.set(
      eyePos.x - lookDir.x * effectiveOffset,
      eyePos.y - lookDir.y * effectiveOffset,
      eyePos.z - lookDir.z * effectiveOffset
    );

    isThirdPerson = effectiveOffset > 0.35 * blockSize;
    if (playerModel && isThirdPerson) {
      playerModel.root.position.copy(position);
      playerModel.root.rotation.y = Math.atan2(lookDir.x, lookDir.z);
    }
  }

  function toBlockCoord(wx, halfOffset, blockSize) {
    return Math.floor((wx + halfOffset) / blockSize + 0.5);
  }

  function isWaterAtWorldY(wy) {
    if (!worldData) return false;
    const { blockSize, halfOffset, isWaterAt } = worldData;
    const bx = toBlockCoord(position.x, halfOffset, blockSize);
    const bz = toBlockCoord(position.z, halfOffset, blockSize);
    const by = Math.floor(wy / blockSize);
    return isWaterAt(bx, by, bz);
  }

  function collidesAt(pos) {
    if (!worldData) return false;
    const { blockSize, halfOffset, hasSolidBlock } = worldData;
    const halfWidth = 0.28 * blockSize;
    const playerHeight = 1.78 * blockSize;
    const eps = 0.001 * blockSize;

    const minX = Math.floor((pos.x - halfWidth + halfOffset) / blockSize + 0.5);
    const maxX = Math.floor((pos.x + halfWidth + halfOffset) / blockSize + 0.5);
    const minY = Math.floor((pos.y + eps) / blockSize);
    const maxY = Math.floor((pos.y + playerHeight - eps) / blockSize);
    const minZ = Math.floor((pos.z - halfWidth + halfOffset) / blockSize + 0.5);
    const maxZ = Math.floor((pos.z + halfWidth + halfOffset) / blockSize + 0.5);

    for (let bx = minX; bx <= maxX; bx++) {
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          if (hasSolidBlock(bx, by, bz)) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function overlapsBlock(bx, by, bz) {
    if (!worldData) return false;
    const { blockSize, halfOffset } = worldData;
    const halfWidth = 0.28 * blockSize;
    const playerHeight = 1.78 * blockSize;
    const eps = 0.001 * blockSize;

    const minX = Math.floor((position.x - halfWidth + halfOffset) / blockSize + 0.5);
    const maxX = Math.floor((position.x + halfWidth + halfOffset) / blockSize + 0.5);
    const minY = Math.floor((position.y + eps) / blockSize);
    const maxY = Math.floor((position.y + playerHeight - eps) / blockSize);
    const minZ = Math.floor((position.z - halfWidth + halfOffset) / blockSize + 0.5);
    const maxZ = Math.floor((position.z + halfWidth + halfOffset) / blockSize + 0.5);

    return (
      bx >= minX && bx <= maxX &&
      by >= minY && by <= maxY &&
      bz >= minZ && bz <= maxZ
    );
  }

  function onKeyDown(event) {
    switch (event.code) {
      case 'KeyW':
        if (!event.repeat && !keys.forward) {
          const now = performance.now();
          if (now - lastWPressTime <= 280) {
            doubleTapSprint = true;
          }
          lastWPressTime = now;
        }
        keys.forward = true;
        break;
      case 'ArrowUp':
        keys.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = true;
        break;
      case 'Space':
        if (!event.repeat && !keys.jump && canFly && controls.isLocked) {
          const now = performance.now();
          if (now - lastSpacePressTime <= 300) {
            isFlying = !isFlying;
            velocity.y = 0;
            fallPeakY = null;
          }
          lastSpacePressTime = now;
        }
        keys.jump = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = true;
        break;
    }
  }

  function onKeyUp(event) {
    switch (event.code) {
      case 'KeyW':
        keys.forward = false;
        doubleTapSprint = false;
        break;
      case 'ArrowUp':
        keys.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = false;
        break;
      case 'Space':
        keys.jump = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = false;
        break;
    }
  }

  controls.addEventListener('lock', () => onLockChange?.(true));
  controls.addEventListener('unlock', () => {
    keys.forward = false;
    keys.backward = false;
    keys.left = false;
    keys.right = false;
    keys.jump = false;
    keys.sprint = false;
    doubleTapSprint = false;
    onLockChange?.(false);
  });

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function update(delta) {
    if (!worldData) return;

    const dt = Math.min(delta, 0.05);
    const blockSize = worldData.blockSize;

    const inWater =
      isWaterAtWorldY(position.y + 0.15 * blockSize) ||
      isWaterAtWorldY(position.y + 1.0 * blockSize);

    const headUnderwater = isWaterAtWorldY(position.y + 1.55 * blockSize);
    if (headUnderwater !== lastHeadUnderwater) {
      lastHeadUnderwater = headUnderwater;
      onUnderwaterChange?.(headUnderwater);
    }

    moveDir.set(0, 0, 0);
    const canInput = controls.isLocked || isTouchActive;
    if (canInput) {
      camera.getWorldDirection(forwardVec);
      forwardVec.y = 0;
      if (forwardVec.lengthSq() > 0) forwardVec.normalize();

      rightVec.crossVectors(forwardVec, camera.up).normalize();

      if (keys.forward) moveDir.add(forwardVec);
      if (keys.backward) moveDir.sub(forwardVec);
      if (keys.right) moveDir.add(rightVec);
      if (keys.left) moveDir.sub(rightVec);

      if (Math.abs(touchMoveY) > 0.05) {
        moveDir.addScaledVector(forwardVec, touchMoveY);
      }
      if (Math.abs(touchMoveX) > 0.05) {
        moveDir.addScaledVector(rightVec, touchMoveX);
      }

      if (moveDir.lengthSq() > 0) {
        moveDir.normalize();
      }
    }

    const wantsSprint = keys.sprint || doubleTapSprint || touchSprint;
    const wantsJump = keys.jump || touchJump;
    const wantsDescend = keys.sprint || touchDescend;
    const isMovingHoriz = moveDir.lengthSq() > 0;
    let isSprinting = wantsSprint && isMovingHoriz;

    if (useStamina && !isFlying) {
      if (isSprinting && !staminaExhausted && stamina > 0) {
        stamina = Math.max(0, stamina - STAMINA_DRAIN_RATE * dt);
        if (stamina <= 0) {
          staminaExhausted = true;
          doubleTapSprint = false;
          isSprinting = false;
        }
      } else {
        isSprinting = false;
        stamina = Math.min(MAX_STAMINA, stamina + STAMINA_REGEN_RATE * dt);
        if (staminaExhausted && stamina >= STAMINA_RECOVERY_THRESHOLD) {
          staminaExhausted = false;
        }
      }

      if (Math.abs(stamina - lastReportedStamina) >= 0.4 || (stamina === 0 && lastReportedStamina !== 0) || (stamina === MAX_STAMINA && lastReportedStamina !== MAX_STAMINA)) {
        lastReportedStamina = stamina;
        onStaminaChange?.(stamina);
      }
    }

    let speed;
    const activeMult = canFly ? travelMultiplier : 1;
    if (isFlying) {
      speed = (wantsSprint ? FLY_SPRINT_SPEED : FLY_SPEED) * activeMult * blockSize;
    } else if (inWater) {
      speed = (isSprinting ? SWIM_SPRINT_SPEED : SWIM_SPEED) * activeMult * blockSize;
    } else {
      speed = (isSprinting ? SPRINT_SPEED : WALK_SPEED) * activeMult * blockSize;
    }

    velocity.x = moveDir.x * speed;
    velocity.z = moveDir.z * speed;

    if (isFlying) {
      fallPeakY = null;
      if (canInput && wantsJump && !wantsDescend) {
        velocity.y = FLY_VERTICAL_SPEED * activeMult * blockSize;
      } else if (canInput && wantsDescend && !wantsJump) {
        velocity.y = -FLY_VERTICAL_SPEED * activeMult * blockSize;
      } else {
        velocity.y = 0;
      }
      onGround = false;
    } else if (inWater) {
      fallPeakY = null;
      velocity.y -= WATER_GRAVITY * blockSize * dt;
      velocity.y *= Math.max(0, 1 - 3.5 * dt);
      if (canInput && wantsJump) {
        const torsoAtSurface = !isWaterAtWorldY(position.y + 0.95 * blockSize);
        if (torsoAtSurface) {
          // Mantém o jogador flutuando suavemente na superfície sem quicar alto sobre a água
          velocity.y = Math.min(Math.max(velocity.y, 1.4 * blockSize), 3.2 * blockSize);
        } else {
          velocity.y = Math.min(velocity.y + 22 * blockSize * dt, 5.5 * blockSize);
        }
      }
      onGround = false;
    } else {
      if (canInput && wantsJump && onGround) {
        velocity.y = JUMP_SPEED * blockSize;
        onGround = false;
      }
      velocity.y -= GRAVITY * blockSize * dt;
    }

    if (noclip) {
      position.x += velocity.x * dt;
      position.y += velocity.y * dt;
      position.z += velocity.z * dt;
      onGround = false;
      syncCamera();
      if (playerModel) {
        playerModel.root.visible = false;
        playerModel.firstPersonHand.visible = false;
      }
      return;
    }

    const nextPos = position.clone();
    let blockedHorizontally = false;

    // Eixo X
    nextPos.x += velocity.x * dt;
    if (!collidesAt(nextPos)) {
      position.x = nextPos.x;
    } else {
      blockedHorizontally = true;
      if (inWater && wantsJump && !collidesAt(nextPos.clone().setY(position.y + 1.05 * blockSize))) {
        velocity.y = Math.max(velocity.y, JUMP_SPEED * 0.85 * blockSize);
      }
      velocity.x = 0;
    }

    // Eixo Z
    nextPos.copy(position);
    nextPos.z += velocity.z * dt;
    if (!collidesAt(nextPos)) {
      position.z = nextPos.z;
    } else {
      blockedHorizontally = true;
      if (inWater && wantsJump && !collidesAt(nextPos.clone().setY(position.y + 1.05 * blockSize))) {
        velocity.y = Math.max(velocity.y, JUMP_SPEED * 0.85 * blockSize);
      }
      velocity.z = 0;
    }

    // Pulo automático ao encontrar degrau de 1 bloco livre acima
    if (autoJump && blockedHorizontally && onGround && !inWater && !isFlying && isMovingHoriz) {
      const stepCheck = position.clone();
      stepCheck.x += moveDir.x * 0.35 * blockSize;
      stepCheck.z += moveDir.z * 0.35 * blockSize;
      stepCheck.y += 1.05 * blockSize;
      if (!collidesAt(stepCheck)) {
        velocity.y = JUMP_SPEED * blockSize;
        onGround = false;
      }
    }

    // Eixo Y
    nextPos.copy(position);
    nextPos.y += velocity.y * dt;
    if (!collidesAt(nextPos)) {
      position.y = nextPos.y;
      onGround = false;
      if (!inWater) {
        fallPeakY = fallPeakY === null ? position.y : Math.max(fallPeakY, position.y);
      }
    } else {
      if (velocity.y < 0) {
        const footBlockY = Math.floor((nextPos.y + 0.001 * blockSize) / blockSize);
        position.y = (footBlockY + 1) * blockSize;
        if (!inWater && fallPeakY !== null) {
          const fallenBlocks = (fallPeakY - position.y) / blockSize;
          if (fallenBlocks > 3.5) {
            const dmg = Math.max(1, Math.floor(fallenBlocks - 3));
            onFallDamage?.(dmg);
          }
        }
        fallPeakY = null;
        onGround = true;
        if (isFlying) {
          isFlying = false;
        }
      }
      velocity.y = 0;
    }

    if (position.y < -8 * blockSize) {
      respawn();
      return;
    }

    // Barreira invisível nas bordas do mapa
    if (worldData) {
      const minBound = -worldData.halfOffset + 0.6 * blockSize;
      const maxBound = (worldData.size - 1) * blockSize - worldData.halfOffset - 0.6 * blockSize;
      if (position.x < minBound) {
        position.x = minBound;
        if (velocity.x < 0) velocity.x = 0;
      } else if (position.x > maxBound) {
        position.x = maxBound;
        if (velocity.x > 0) velocity.x = 0;
      }
      if (position.z < minBound) {
        position.z = minBound;
        if (velocity.z < 0) velocity.z = 0;
      } else if (position.z > maxBound) {
        position.z = maxBound;
        if (velocity.z > 0) velocity.z = 0;
      }
    }

    syncCamera();

    if (playerModel) {
      const horizSpeed = Math.hypot(velocity.x, velocity.z);
      const headPitchRad = Math.asin(THREE.MathUtils.clamp(lookDir.y, -1, 1));
      playerModel.update({
        delta: dt,
        speed: horizSpeed,
        maxSpeed: WALK_SPEED * blockSize,
        isSprinting,
        headPitchRad,
        isThirdPerson,
      });
    }
  }

  function setTouchInput({ moveX, moveY, jump, descend, sprint }) {
    if (moveX !== undefined) touchMoveX = moveX;
    if (moveY !== undefined) touchMoveY = moveY;
    if (jump !== undefined) touchJump = jump;
    if (descend !== undefined) touchDescend = descend;
    if (sprint !== undefined) touchSprint = sprint;
  }

  function applyTouchLook(deltaX, deltaY) {
    euler.setFromQuaternion(camera.quaternion);
    euler.y -= deltaX * 0.0052;
    euler.x -= deltaY * 0.0052;
    euler.x = Math.max(-Math.PI / 2 + 0.02, Math.min(Math.PI / 2 - 0.02, euler.x));
    camera.quaternion.setFromEuler(euler);
  }

  function toggleFly() {
    if (!canFly) return;
    isFlying = !isFlying;
    velocity.y = 0;
    fallPeakY = null;
  }

  return {
    controls,
    position,
    setWorldData,
    setCameraOffset,
    setCanFly,
    setSpectatorMode,
    setAutoJump: (val) => {
      autoJump = Boolean(val);
    },
    setTravelMultiplier: (mult) => {
      travelMultiplier = Math.max(1, Number(mult) || 1);
    },
    setTouchActive: (val) => {
      isTouchActive = Boolean(val);
    },
    setTouchInput,
    applyTouchLook,
    toggleFly,
    canFly: () => canFly,
    isFlying: () => isFlying,
    getEyePosition,
    getLookAngles: () => {
      euler.setFromQuaternion(camera.quaternion);
      return { yaw: euler.y, pitch: euler.x };
    },
    setLookAngles: (yaw = 0, pitch = 0) => {
      euler.set(pitch, yaw, 0, 'YXZ');
      camera.quaternion.setFromEuler(euler);
      syncCamera();
    },
    setPosition: (x, y, z) => {
      position.set(x, y, z);
      velocity.set(0, 0, 0);
      fallPeakY = null;
      syncCamera();
    },
    overlapsBlock,
    respawn,
    update,
    setHeldItem: (itemId) => playerModel?.setHeldItem(itemId),
    triggerSwing: () => playerModel?.triggerSwing(),
    lock: () => controls.lock(),
    unlock: () => controls.unlock(),
  };
}
