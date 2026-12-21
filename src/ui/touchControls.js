/**
 * Controles touch para dispositivos móveis:
 * - Joystick virtual (canto inferior esquerdo) com corrida automática ao empurrar ao máximo
 * - Arraste na tela para girar a câmera (multi-touch independente dos botões)
 * - Botões de ação (Quebrar, Colocar, Pular/Voar 2x, Descer, Inventário e Pausa)
 */
export function createTouchControls({
  containerEl,
  domElement,
  player,
  onBreakStart,
  onBreakEnd,
  onPlace,
  onToggleInventory,
  onOpenPause,
}) {
  const isTouchDevice =
    'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;

  let enabled = isTouchDevice;
  let inGameplay = false;

  const joystickZone = document.getElementById('touch-joystick-zone');
  const joystickKnob = document.getElementById('touch-joystick-knob');
  const jumpBtn = document.getElementById('touch-jump-btn');
  const descendBtn = document.getElementById('touch-descend-btn');
  const breakBtn = document.getElementById('touch-break-btn');
  const placeBtn = document.getElementById('touch-place-btn');
  const invBtn = document.getElementById('touch-inv-btn');
  const pauseBtn = document.getElementById('touch-pause-btn');

  let joystickTouchId = null;
  let lookTouchId = null;
  let lastLookX = 0;
  let lastLookY = 0;
  let lastJumpTapTime = 0;

  function updateVisibility() {
    const show = enabled && inGameplay;
    containerEl.style.display = show ? 'block' : 'none';
    player.setTouchActive(show);
    if (!show) {
      resetInputs();
    }
  }

  function resetInputs() {
    joystickTouchId = null;
    lookTouchId = null;
    if (joystickKnob) {
      joystickKnob.style.transform = 'translate(-50%, -50%)';
    }
    player.setTouchInput({
      moveX: 0,
      moveY: 0,
      jump: false,
      descend: false,
      sprint: false,
    });
    onBreakEnd?.();
  }

  function updateJoystick(clientX, clientY) {
    const rect = joystickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxRadius = rect.width * 0.42;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }

    joystickKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;

    const normX = dx / maxRadius;
    const normY = -dy / maxRadius;
    const sprinting = normY > 0.82 && dist / maxRadius > 0.85;

    player.setTouchInput({
      moveX: normX,
      moveY: normY,
      sprint: sprinting,
    });
  }

  joystickZone.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (joystickTouchId !== null) return;
      const touch = e.changedTouches[0];
      joystickTouchId = touch.identifier;
      updateJoystick(touch.clientX, touch.clientY);
    },
    { passive: false }
  );

  joystickZone.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      for (const touch of e.changedTouches) {
        if (touch.identifier === joystickTouchId) {
          updateJoystick(touch.clientX, touch.clientY);
          break;
        }
      }
    },
    { passive: false }
  );

  function endJoystick(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === joystickTouchId) {
        joystickTouchId = null;
        joystickKnob.style.transform = 'translate(-50%, -50%)';
        player.setTouchInput({ moveX: 0, moveY: 0, sprint: false });
        break;
      }
    }
  }

  joystickZone.addEventListener('touchend', endJoystick);
  joystickZone.addEventListener('touchcancel', endJoystick);

  // Rotação da câmera por arraste na tela
  domElement.addEventListener(
    'touchstart',
    (e) => {
      if (!enabled || !inGameplay) return;
      if (lookTouchId !== null) return;
      const touch = e.changedTouches[0];
      lookTouchId = touch.identifier;
      lastLookX = touch.clientX;
      lastLookY = touch.clientY;
    },
    { passive: true }
  );

  domElement.addEventListener(
    'touchmove',
    (e) => {
      if (!enabled || !inGameplay || lookTouchId === null) return;
      for (const touch of e.changedTouches) {
        if (touch.identifier === lookTouchId) {
          const dx = touch.clientX - lastLookX;
          const dy = touch.clientY - lastLookY;
          lastLookX = touch.clientX;
          lastLookY = touch.clientY;
          player.applyTouchLook(dx, dy);
          break;
        }
      }
    },
    { passive: true }
  );

  function endLook(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === lookTouchId) {
        lookTouchId = null;
        break;
      }
    }
  }

  domElement.addEventListener('touchend', endLook);
  domElement.addEventListener('touchcancel', endLook);

  // Botões de ação touch
  jumpBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - lastJumpTapTime <= 300) {
        player.toggleFly();
      }
      lastJumpTapTime = now;
      player.setTouchInput({ jump: true });
    },
    { passive: false }
  );

  function stopJump(e) {
    e.preventDefault();
    player.setTouchInput({ jump: false });
  }
  jumpBtn.addEventListener('touchend', stopJump, { passive: false });
  jumpBtn.addEventListener('touchcancel', stopJump, { passive: false });

  descendBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      player.setTouchInput({ descend: true });
    },
    { passive: false }
  );
  function stopDescend(e) {
    e.preventDefault();
    player.setTouchInput({ descend: false });
  }
  descendBtn.addEventListener('touchend', stopDescend, { passive: false });
  descendBtn.addEventListener('touchcancel', stopDescend, { passive: false });

  breakBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onBreakStart?.();
    },
    { passive: false }
  );
  function stopBreak(e) {
    e.preventDefault();
    onBreakEnd?.();
  }
  breakBtn.addEventListener('touchend', stopBreak, { passive: false });
  breakBtn.addEventListener('touchcancel', stopBreak, { passive: false });

  placeBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onPlace?.();
    },
    { passive: false }
  );

  invBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onToggleInventory?.();
    },
    { passive: false }
  );

  pauseBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenPause?.();
    },
    { passive: false }
  );

  return {
    isTouchDevice,
    setInGameplay(active) {
      inGameplay = Boolean(active);
      updateVisibility();
    },
    setEnabled(val) {
      enabled = Boolean(val);
      updateVisibility();
    },
    isEnabled: () => enabled,
    resetInputs,
  };
}
