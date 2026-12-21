/**
 * Controles touch para celular:
 * - Detecção automática de celular vs computador
 * - D-Pad direcional (Cima, Baixo, Esquerda, Direita) + botão circular central (clicar = pular, segurar = descer, 2x = voar)
 * - Toque na tela = colocar bloco | Segurar na tela = quebrar bloco | Arrastar na tela = girar câmera
 * - Botão E ao lado direito da hotbar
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
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
  const isCoarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const isTouchDevice = hasTouch && (isCoarsePointer || isMobileUA);

  let enabled = isTouchDevice;
  let inGameplay = false;

  const upBtn = document.getElementById('dpad-up');
  const downBtn = document.getElementById('dpad-down');
  const leftBtn = document.getElementById('dpad-left');
  const rightBtn = document.getElementById('dpad-right');
  const centerBtn = document.getElementById('dpad-center');
  const invBtn = document.getElementById('touch-inv-btn');
  const pauseBtn = document.getElementById('touch-pause-btn');

  const dpadState = {
    up: false,
    down: false,
    left: false,
    right: false,
  };

  let lastUpTapTime = 0;
  let dpadSprint = false;
  let lastCenterTapTime = 0;
  let centerHoldTimer = null;

  // Controle de toque na tela (olhar / quebrar / colocar)
  let screenTouchId = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let lastLookX = 0;
  let lastLookY = 0;
  let movedDistance = 0;
  let isHoldingBreak = false;
  let holdTimer = null;

  function syncDpadMove() {
    const moveX = (dpadState.right ? 1 : 0) - (dpadState.left ? 1 : 0);
    const moveY = (dpadState.up ? 1 : 0) - (dpadState.down ? 1 : 0);
    player.setTouchInput({
      moveX,
      moveY,
      sprint: dpadSprint && dpadState.up,
    });
  }

  function updateVisibility() {
    const show = enabled && inGameplay;
    containerEl.style.display = show ? 'block' : 'none';
    invBtn.style.display = show ? 'flex' : 'none';
    player.setTouchActive(show);
    if (!show) {
      resetInputs();
    }
  }

  function clearScreenHold() {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (isHoldingBreak) {
      isHoldingBreak = false;
      onBreakEnd?.();
    }
  }

  function resetInputs() {
    dpadState.up = false;
    dpadState.down = false;
    dpadState.left = false;
    dpadState.right = false;
    dpadSprint = false;
    screenTouchId = null;
    if (centerHoldTimer) {
      clearTimeout(centerHoldTimer);
      centerHoldTimer = null;
    }
    clearScreenHold();
    player.setTouchInput({
      moveX: 0,
      moveY: 0,
      jump: false,
      descend: false,
      sprint: false,
    });
  }

  function bindDirButton(btn, key) {
    btn.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (key === 'up') {
          const now = performance.now();
          if (now - lastUpTapTime <= 300) {
            dpadSprint = true;
          }
          lastUpTapTime = now;
        }
        dpadState[key] = true;
        btn.classList.add('pressed');
        syncDpadMove();
      },
      { passive: false }
    );

    const endHandler = (e) => {
      e.preventDefault();
      dpadState[key] = false;
      if (key === 'up') dpadSprint = false;
      btn.classList.remove('pressed');
      syncDpadMove();
    };
    btn.addEventListener('touchend', endHandler, { passive: false });
    btn.addEventListener('touchcancel', endHandler, { passive: false });
  }

  bindDirButton(upBtn, 'up');
  bindDirButton(downBtn, 'down');
  bindDirButton(leftBtn, 'left');
  bindDirButton(rightBtn, 'right');

  // Botão circular central: clicar = pula | clicar e segurar = desce | 2x = alterna voo no Criativo
  centerBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      centerBtn.classList.add('pressed');

      const now = performance.now();
      if (now - lastCenterTapTime <= 300) {
        player.toggleFly();
      }
      lastCenterTapTime = now;

      player.setTouchInput({ jump: true, descend: false });

      if (centerHoldTimer) clearTimeout(centerHoldTimer);
      centerHoldTimer = setTimeout(() => {
        player.setTouchInput({ jump: false, descend: true });
      }, 240);
    },
    { passive: false }
  );

  function stopCenterBtn(e) {
    e.preventDefault();
    centerBtn.classList.remove('pressed');
    if (centerHoldTimer) {
      clearTimeout(centerHoldTimer);
      centerHoldTimer = null;
    }
    player.setTouchInput({ jump: false, descend: false });
  }
  centerBtn.addEventListener('touchend', stopCenterBtn, { passive: false });
  centerBtn.addEventListener('touchcancel', stopCenterBtn, { passive: false });

  // Interação direta na tela: arrastar = câmera | segurar = quebrar | tocar = colocar
  domElement.addEventListener(
    'touchstart',
    (e) => {
      if (!enabled || !inGameplay) return;
      if (screenTouchId !== null) return;
      const touch = e.changedTouches[0];
      screenTouchId = touch.identifier;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      lastLookX = touch.clientX;
      lastLookY = touch.clientY;
      movedDistance = 0;

      clearScreenHold();
      holdTimer = setTimeout(() => {
        if (screenTouchId !== null && movedDistance < 12) {
          isHoldingBreak = true;
          onBreakStart?.();
        }
      }, 260);
    },
    { passive: true }
  );

  domElement.addEventListener(
    'touchmove',
    (e) => {
      if (!enabled || !inGameplay || screenTouchId === null) return;
      for (const touch of e.changedTouches) {
        if (touch.identifier === screenTouchId) {
          const dx = touch.clientX - lastLookX;
          const dy = touch.clientY - lastLookY;
          lastLookX = touch.clientX;
          lastLookY = touch.clientY;
          movedDistance = Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY);

          if (movedDistance >= 12 && !isHoldingBreak && holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }
          player.applyTouchLook(dx, dy);
          break;
        }
      }
    },
    { passive: true }
  );

  function endScreenTouch(e) {
    for (const touch of e.changedTouches) {
      if (touch.identifier === screenTouchId) {
        const wasTap = !isHoldingBreak && movedDistance < 12;
        clearScreenHold();
        screenTouchId = null;
        if (wasTap && enabled && inGameplay) {
          onPlace?.();
        }
        break;
      }
    }
  }

  domElement.addEventListener('touchend', endScreenTouch);
  domElement.addEventListener('touchcancel', endScreenTouch);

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
