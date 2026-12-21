import { CREATIVE_CATEGORIES } from './itemIcons.js';
import { POCKET_CRAFTING_RECIPES } from './craftingRecipes.js';
import { t, getItemLabel, getCategoryLabel } from './i18n.js';

export const HOTBAR_SIZE = 9;
export const INVENTORY_SIZE = 20;
export const ARMOR_SIZE = 4;
export const MAX_STACK = 100;

/**
 * Gerencia a hotbar (9 slots), o inventário (20 slots), slots de armadura (4 slots),
 * Pocket Crafting por receita, stack até 100 por slot e drag & drop.
 */
export function createInventorySystem({
  hotbarEl,
  inventoryGridEl,
  armorSlotsEl,
  craftingListEl,
  craftingDetailEl,
  creativeCatalogEl,
  creativeCategoryTabsEl,
  creativeTabBtn,
  itemIcons,
  onSelectChange,
  onHoverItem,
}) {
  const hotbarSlots = new Array(HOTBAR_SIZE).fill(null);
  const inventorySlots = new Array(INVENTORY_SIZE).fill(null);
  const armorSlots = new Array(ARMOR_SIZE).fill(null);
  let selectedSlot = 0;
  let gameMode = 'survival';
  let activeCreativeCategory = CREATIVE_CATEGORIES[0].id;
  let selectedRecipeId = POCKET_CRAFTING_RECIPES[0]?.id ?? null;
  let dragPayload = null;

  function getPool(source) {
    if (source === 'hotbar') return hotbarSlots;
    if (source === 'armor') return armorSlots;
    return inventorySlots;
  }

  function countItem(itemId) {
    let total = 0;
    for (const pool of [hotbarSlots, inventorySlots]) {
      for (const slot of pool) {
        if (slot && slot.id === itemId) total += slot.count;
      }
    }
    return total;
  }

  function consumeItem(itemId, amount) {
    let remaining = amount;
    for (const pool of [inventorySlots, hotbarSlots]) {
      for (let i = 0; i < pool.length && remaining > 0; i++) {
        const slot = pool[i];
        if (slot && slot.id === itemId) {
          const take = Math.min(remaining, slot.count);
          slot.count -= take;
          remaining -= take;
          if (slot.count <= 0) pool[i] = null;
        }
      }
    }
  }

  function getMaxCraftable(recipe) {
    if (!recipe) return 0;
    let maxTimes = Infinity;
    for (const ing of recipe.ingredients) {
      maxTimes = Math.min(maxTimes, Math.floor(countItem(ing.id) / ing.count));
    }
    return Number.isFinite(maxTimes) ? maxTimes : 0;
  }

  function craftRecipe(recipe, times = 1) {
    if (!recipe || times <= 0) return false;
    const possible = Math.min(times, getMaxCraftable(recipe));
    if (possible <= 0) return false;

    const totalOut = recipe.outputCount * possible;
    if (!addItem(recipe.outputId, totalOut)) return false;

    for (const ing of recipe.ingredients) {
      consumeItem(ing.id, ing.count * possible);
    }
    renderAll();
    return true;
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
      const itemLabel = getItemLabel(item.id, itemIcons[item.id].label);
      el.draggable = true;
      el.title = itemLabel;

      const img = document.createElement('img');
      img.src = itemIcons[item.id].dataUrl;
      img.alt = itemLabel;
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
      btn.textContent = getCategoryLabel(cat.id);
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
        const itemLabel = getItemLabel(item.id, item.label);
        const el = document.createElement('div');
        el.className = 'inv-slot creative-source';
        el.draggable = true;
        el.title = itemLabel;

        const img = document.createElement('img');
        img.src = item.dataUrl;
        img.alt = itemLabel;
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

  function renderArmorSlots() {
    if (!armorSlotsEl) return;
    const labels = [t('armor_helmet'), t('armor_chest'), t('armor_gloves'), t('armor_boots')];
    const icons = ['🪖', '🛡', '🧤', '🥾'];
    armorSlotsEl.innerHTML = '';
    armorSlots.forEach((item, index) => {
      const el = document.createElement('div');
      el.className = 'inv-slot armor-slot';
      el.title = labels[index];
      if (item && itemIcons[item.id]) {
        const itemLabel = getItemLabel(item.id, itemIcons[item.id].label);
        const img = document.createElement('img');
        img.src = itemIcons[item.id].dataUrl;
        img.alt = itemLabel;
        el.appendChild(img);
      } else {
        const ph = document.createElement('span');
        ph.className = 'armor-placeholder';
        ph.textContent = icons[index];
        el.appendChild(ph);
      }
      armorSlotsEl.appendChild(el);
    });
  }

  function renderPocketCrafting() {
    if (!craftingListEl || !craftingDetailEl) return;

    const availableRecipes = POCKET_CRAFTING_RECIPES.filter((r) => Boolean(itemIcons[r.outputId]));
    if (!availableRecipes.some((r) => r.id === selectedRecipeId)) {
      selectedRecipeId = availableRecipes[0]?.id ?? null;
    }

    craftingListEl.innerHTML = '';
    for (const recipe of availableRecipes) {
      const outIcon = itemIcons[recipe.outputId];
      const outLabel = getItemLabel(recipe.outputId, outIcon.label);
      const maxTimes = getMaxCraftable(recipe);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `inv-slot craft-recipe-slot${recipe.id === selectedRecipeId ? ' selected' : ''}${maxTimes > 0 ? ' craftable' : ''}`;
      btn.title = outLabel;

      const img = document.createElement('img');
      img.src = outIcon.dataUrl;
      img.alt = outLabel;
      btn.appendChild(img);

      if (recipe.outputCount > 1) {
        const cnt = document.createElement('span');
        cnt.className = 'slot-count';
        cnt.textContent = String(recipe.outputCount);
        btn.appendChild(cnt);
      }

      btn.addEventListener('click', () => {
        selectedRecipeId = recipe.id;
        renderPocketCrafting();
      });
      craftingListEl.appendChild(btn);
    }

    const active = availableRecipes.find((r) => r.id === selectedRecipeId);
    craftingDetailEl.innerHTML = '';
    if (!active) return;

    const outInfo = itemIcons[active.outputId];
    const outLabel = getItemLabel(active.outputId, outInfo.label);
    const maxTimes = getMaxCraftable(active);

    const header = document.createElement('div');
    header.className = 'craft-detail-title';
    header.textContent = `${outLabel}${active.outputCount > 1 ? ` (x${active.outputCount})` : ''}`;
    craftingDetailEl.appendChild(header);

    const body = document.createElement('div');
    body.className = 'craft-detail-body';

    const ingList = document.createElement('div');
    ingList.className = 'craft-ingredients';
    for (const ing of active.ingredients) {
      const ingInfo = itemIcons[ing.id];
      if (!ingInfo) continue;
      const ingLabel = getItemLabel(ing.id, ingInfo.label);
      const have = countItem(ing.id);
      const ok = have >= ing.count;
      const row = document.createElement('div');
      row.className = 'craft-ing-row';

      const iconWrap = document.createElement('div');
      iconWrap.className = 'inv-slot craft-ing-icon';
      const img = document.createElement('img');
      img.src = ingInfo.dataUrl;
      img.alt = ingLabel;
      iconWrap.appendChild(img);

      const textWrap = document.createElement('div');
      textWrap.className = 'craft-ing-text';
      const nameEl = document.createElement('div');
      nameEl.className = 'craft-ing-name';
      nameEl.textContent = ingLabel;
      const countEl = document.createElement('div');
      countEl.className = `craft-ing-count ${ok ? 'ok' : 'missing'}`;
      countEl.textContent = `${have}/${ing.count}`;
      textWrap.appendChild(nameEl);
      textWrap.appendChild(countEl);

      row.appendChild(iconWrap);
      row.appendChild(textWrap);
      ingList.appendChild(row);
    }

    const previewBox = document.createElement('div');
    previewBox.className = 'craft-output-preview';
    const previewImg = document.createElement('img');
    previewImg.src = outInfo.dataUrl;
    previewImg.alt = outLabel;
    previewBox.appendChild(previewImg);

    body.appendChild(ingList);
    body.appendChild(previewBox);
    craftingDetailEl.appendChild(body);

    const actions = document.createElement('div');
    actions.className = 'craft-actions';

    const craftOneBtn = document.createElement('button');
    craftOneBtn.type = 'button';
    craftOneBtn.className = 'craft-btn primary';
    craftOneBtn.textContent = t('craft_btn');
    craftOneBtn.disabled = maxTimes < 1;
    craftOneBtn.addEventListener('click', () => craftRecipe(active, 1));

    const subRow = document.createElement('div');
    subRow.className = 'craft-sub-actions';

    const craftFiveBtn = document.createElement('button');
    craftFiveBtn.type = 'button';
    craftFiveBtn.className = 'craft-btn';
    craftFiveBtn.textContent = 'x5';
    craftFiveBtn.disabled = maxTimes < 1;
    craftFiveBtn.addEventListener('click', () => craftRecipe(active, 5));

    const craftAllBtn = document.createElement('button');
    craftAllBtn.type = 'button';
    craftAllBtn.className = 'craft-btn';
    craftAllBtn.textContent = t('craft_all');
    craftAllBtn.disabled = maxTimes < 1;
    craftAllBtn.addEventListener('click', () => craftRecipe(active, maxTimes));

    subRow.appendChild(craftFiveBtn);
    subRow.appendChild(craftAllBtn);
    actions.appendChild(craftOneBtn);
    actions.appendChild(subRow);
    craftingDetailEl.appendChild(actions);
  }

  function renderInventory() {
    inventoryGridEl.innerHTML = '';
    inventorySlots.forEach((item, index) => {
      inventoryGridEl.appendChild(buildSlotElement('inventory', index, item, false));
    });

    renderArmorSlots();
    renderPocketCrafting();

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
      armor: armorSlots.map((s) => (s ? { id: s.id, count: s.count } : null)),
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
    for (let i = 0; i < ARMOR_SIZE; i++) {
      const s = state?.armor?.[i];
      armorSlots[i] = s && itemIcons[s.id] ? { id: s.id, count: s.count } : null;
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
