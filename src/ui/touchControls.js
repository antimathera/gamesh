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
  onOpenMap,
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
  const jumpBtn = document.getElementById('touch-jump-btn');
  const flyControlsEl = document.getElementById('touch-fly-controls');
  const flyUpBtn = document.getElementById('touch-fly-up');
  const flyDownBtn = document.getElementById('touch-fly-down');
  const invBtn = document.getElementById('touch-inv-btn');
  const topRightEl = document.getElementById('touch-top-right');
  const mapBtn = document.getElementById('touch-map-btn');
  const pauseBtn = document.getElementById('touch-pause-btn');

  let flyButtonsActive = false;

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

  function syncFlyButtons() {
    if (!player.canFly() || !player.isFlying()) {
      flyButtonsActive = false;
    }
    const showFly = enabled && inGameplay && flyButtonsActive;
    flyControlsEl.style.display = showFly ? 'flex' : 'none';
    jumpBtn.style.display = enabled && inGameplay && !showFly ? 'flex' : 'none';
  }

  function updateVisibility() {
    const show = enabled && inGameplay;
    containerEl.style.display = show ? 'block' : 'none';
    invBtn.style.display = show ? 'flex' : 'none';
    if (topRightEl) {
      topRightEl.style.display = inGameplay ? 'flex' : 'none';
    }
    player.setTouchActive(show);
    syncFlyButtons();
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

  // Botão circular à direita: clicar = pula | 2x no Criativo/Espectador = ativa botões Subir/Descer
  jumpBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      jumpBtn.classList.add('pressed');

      const now = performance.now();
      if (now - lastCenterTapTime <= 300 && player.canFly()) {
        if (!player.isFlying()) {
          player.toggleFly();
        }
        flyButtonsActive = true;
        syncFlyButtons();
        lastCenterTapTime = 0;
        return;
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

  function stopJumpBtn(e) {
    e.preventDefault();
    jumpBtn.classList.remove('pressed');
    if (centerHoldTimer) {
      clearTimeout(centerHoldTimer);
      centerHoldTimer = null;
    }
    player.setTouchInput({ jump: false, descend: false });
  }
  jumpBtn.addEventListener('touchend', stopJumpBtn, { passive: false });
  jumpBtn.addEventListener('touchcancel', stopJumpBtn, { passive: false });

  // Botões de Subir e Descer no modo voo (Criativo / Espectador)
  flyUpBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      flyUpBtn.classList.add('pressed');
      player.setTouchInput({ jump: true, descend: false });
    },
    { passive: false }
  );
  function stopFlyUp(e) {
    e.preventDefault();
    flyUpBtn.classList.remove('pressed');
    player.setTouchInput({ jump: false });
  }
  flyUpBtn.addEventListener('touchend', stopFlyUp, { passive: false });
  flyUpBtn.addEventListener('touchcancel', stopFlyUp, { passive: false });

  flyDownBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      flyDownBtn.classList.add('pressed');
      player.setTouchInput({ jump: false, descend: true });
    },
    { passive: false }
  );
  function stopFlyDown(e) {
    e.preventDefault();
    flyDownBtn.classList.remove('pressed');
    player.setTouchInput({ descend: false });
  }
  flyDownBtn.addEventListener('touchend', stopFlyDown, { passive: false });
  flyDownBtn.addEventListener('touchcancel', stopFlyDown, { passive: false });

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

  mapBtn?.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenMap?.();
    },
    { passive: false }
  );
  mapBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    onOpenMap?.();
  });

  pauseBtn.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenPause?.();
    },
    { passive: false }
  );
  mapBtn?.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      onOpenMap?.();
    },
    { passive: false }
  );
  mapBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    onOpenMap?.();
  });

  pauseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    onOpenPause?.();
  });

  return {
    isTouchDevice,
    syncFlyButtons,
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
