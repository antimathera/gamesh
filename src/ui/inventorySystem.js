import { CREATIVE_CATEGORIES } from './itemIcons.js';

export const HOTBAR_SIZE = 9;
export const INVENTORY_SIZE = 20;
export const MAX_STACK = 100;

/**
 * Gerencia a hotbar (9 slots), o inventário (20 slots), stack até 100 por slot,
 * abas do inventário (Inventário / Player / Criativo por categoria) e drag & drop.
 */
export function createInventorySystem({
  hotbarEl,
  inventoryGridEl,
  creativeCatalogEl,
  creativeCategoryTabsEl,
  creativeTabBtn,
  itemIcons,
  onSelectChange,
  onHoverItem,
}) {
  const hotbarSlots = new Array(HOTBAR_SIZE).fill(null);
  const inventorySlots = new Array(INVENTORY_SIZE).fill(null);
  let selectedSlot = 0;
  let gameMode = 'survival';
  let activeCreativeCategory = CREATIVE_CATEGORIES[0].id;
  let dragPayload = null;

  function getPool(source) {
    return source === 'hotbar' ? hotbarSlots : inventorySlots;
  }

  function addItem(itemId, amount = 1) {
    if (!itemIcons[itemId] || amount <= 0) return false;
    let remaining = amount;

    for (const pool of [hotbarSlots, inventorySlots]) {
      for (let i = 0; i < pool.length && remaining > 0; i++) {
        const slot = pool[i];
        if (slot && slot.id === itemId && slot.count < MAX_STACK) {
          const add = Math.min(remaining, MAX_STACK - slot.count);
          slot.count += add;
          remaining -= add;
        }
      }
    }

    for (const pool of [hotbarSlots, inventorySlots]) {
      for (let i = 0; i < pool.length && remaining > 0; i++) {
        if (!pool[i]) {
          const add = Math.min(remaining, MAX_STACK);
          pool[i] = { id: itemId, count: add };
          remaining -= add;
        }
      }
    }

    if (remaining < amount) {
      renderAll();
      return true;
    }
    return false;
  }

  function consumeSelected() {
    if (gameMode === 'creative') return true;
    const slot = hotbarSlots[selectedSlot];
    if (!slot || slot.count <= 0) return false;
    slot.count -= 1;
    if (slot.count <= 0) {
      hotbarSlots[selectedSlot] = null;
    }
    renderAll();
    return true;
  }

  function getSelectedItem() {
    return hotbarSlots[selectedSlot];
  }

  function setSelectedSlot(index) {
    selectedSlot = ((index % HOTBAR_SIZE) + HOTBAR_SIZE) % HOTBAR_SIZE;
    renderHotbar();
    onSelectChange?.(hotbarSlots[selectedSlot]?.id ?? null, true);
  }

  function stepSelectedSlot(dir) {
    setSelectedSlot(selectedSlot + dir);
  }

  function handleDrop(targetSource, targetIndex) {
    if (!dragPayload) return;

    const targetPool = getPool(targetSource);

    if (dragPayload.source === 'catalog') {
      targetPool[targetIndex] = { id: dragPayload.itemId, count: MAX_STACK };
      dragPayload = null;
      renderAll();
      return;
    }

    const sourcePool = getPool(dragPayload.source);
    const sourceIndex = dragPayload.index;

    if (dragPayload.source === targetSource && sourceIndex === targetIndex) {
      dragPayload = null;
      return;
    }

    const sourceItem = sourcePool[sourceIndex];
    const targetItem = targetPool[targetIndex];
    if (!sourceItem) {
      dragPayload = null;
      return;
    }

    if (!targetItem) {
      targetPool[targetIndex] = sourceItem;
      sourcePool[sourceIndex] = null;
    } else if (targetItem.id === sourceItem.id) {
      const space = MAX_STACK - targetItem.count;
      const move = Math.min(space, sourceItem.count);
      targetItem.count += move;
      sourceItem.count -= move;
      if (sourceItem.count <= 0) {
        sourcePool[sourceIndex] = null;
      }
    } else {
      targetPool[targetIndex] = sourceItem;
      sourcePool[sourceIndex] = targetItem;
    }

    dragPayload = null;
    renderAll();
  }

  function buildSlotElement(source, index, item, isHotbar) {
    const el = document.createElement('div');
    el.className = isHotbar
      ? `hotbar-slot${index === selectedSlot ? ' selected' : ''}`
      : 'inv-slot';

    if (item && itemIcons[item.id]) {
      el.draggable = true;
      el.title = itemIcons[item.id].label;

      const img = document.createElement('img');
      img.src = itemIcons[item.id].dataUrl;
      img.alt = itemIcons[item.id].label;
      img.draggable = false;
      el.appendChild(img);

      const countEl = document.createElement('span');
      countEl.className = 'slot-count';
      countEl.textContent = String(item.count);
      el.appendChild(countEl);

      el.addEventListener('dragstart', () => {
        dragPayload = { source, index };
      });
    }

    el.addEventListener('dragover', (event) => {
      event.preventDefault();
      el.classList.add('drag-over');
    });
    el.addEventListener('dragleave', () => {
      el.classList.remove('drag-over');
    });
    el.addEventListener('drop', (event) => {
      event.preventDefault();
      el.classList.remove('drag-over');
      handleDrop(source, index);
    });

    if (isHotbar) {
      el.addEventListener('mouseenter', () => {
        onHoverItem?.(item?.id ?? null, true);
      });
      el.addEventListener('mouseleave', () => {
        onHoverItem?.(null, false);
      });
      el.addEventListener('click', (event) => {
        event.stopPropagation();
        setSelectedSlot(index);
      });
    }

    return el;
  }

  function renderHotbar() {
    hotbarEl.innerHTML = '';
    hotbarSlots.forEach((item, index) => {
      hotbarEl.appendChild(buildSlotElement('hotbar', index, item, true));
    });
    onSelectChange?.(hotbarSlots[selectedSlot]?.id ?? null, false);
  }

  function renderCreativeSection() {
    if (!creativeCategoryTabsEl || !creativeCatalogEl) return;

    creativeCategoryTabsEl.innerHTML = '';
    CREATIVE_CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-tab${cat.id === activeCreativeCategory ? ' active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        activeCreativeCategory = cat.id;
        renderCreativeSection();
      });
      creativeCategoryTabsEl.appendChild(btn);
    });

    creativeCatalogEl.innerHTML = '';
    Object.values(itemIcons)
      .filter((item) => item.category === activeCreativeCategory)
      .forEach((item) => {
        const el = document.createElement('div');
        el.className = 'inv-slot creative-source';
        el.draggable = true;
        el.title = item.label;

        const img = document.createElement('img');
        img.src = item.dataUrl;
        img.alt = item.label;
        img.draggable = false;

        el.appendChild(img);
        el.addEventListener('dragstart', () => {
          dragPayload = { source: 'catalog', itemId: item.id };
        });
        el.addEventListener('click', () => {
          hotbarSlots[selectedSlot] = { id: item.id, count: MAX_STACK };
          renderAll();
        });

        creativeCatalogEl.appendChild(el);
      });
  }

  function renderInventory() {
    inventoryGridEl.innerHTML = '';
    inventorySlots.forEach((item, index) => {
      inventoryGridEl.appendChild(buildSlotElement('inventory', index, item, false));
    });

    if (creativeTabBtn) {
      creativeTabBtn.style.display = gameMode === 'creative' ? '' : 'none';
    }
    if (gameMode === 'creative') {
      renderCreativeSection();
    }
  }

  function renderAll() {
    renderHotbar();
    renderInventory();
  }

  function setGameMode(nextMode) {
    gameMode = nextMode;
    if (gameMode === 'creative') {
      const defaults = ['grass', 'dirty', 'rock', 'soil_sand', 'wood_trunk', 'leaves'];
      defaults.forEach((id, idx) => {
        if (!hotbarSlots[idx]) {
          hotbarSlots[idx] = { id, count: MAX_STACK };
        }
      });
    }
    renderAll();
  }

  function exportState() {
    return {
      hotbar: hotbarSlots.map((s) => (s ? { id: s.id, count: s.count } : null)),
      inventory: inventorySlots.map((s) => (s ? { id: s.id, count: s.count } : null)),
      selectedSlot,
    };
  }

  function importState(state) {
    for (let i = 0; i < HOTBAR_SIZE; i++) {
      const s = state?.hotbar?.[i];
      hotbarSlots[i] = s && itemIcons[s.id] ? { id: s.id, count: s.count } : null;
    }
    for (let i = 0; i < INVENTORY_SIZE; i++) {
      const s = state?.inventory?.[i];
      inventorySlots[i] = s && itemIcons[s.id] ? { id: s.id, count: s.count } : null;
    }
    selectedSlot = typeof state?.selectedSlot === 'number' ? state.selectedSlot % HOTBAR_SIZE : 0;
    renderAll();
    onSelectChange?.(hotbarSlots[selectedSlot]?.id ?? null, false);
  }

  renderAll();

  return {
    addItem,
    consumeSelected,
    getSelectedItem,
    setSelectedSlot,
    stepSelectedSlot,
    setGameMode,
    renderAll,
    exportState,
    importState,
  };
}
