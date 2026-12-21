const STORAGE_KEY = 'antimathera_worlds_v1';
export const MAX_SAVED_WORLDS = 3;

export function loadSavedWorlds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_WORLDS) : [];
  } catch {
    return [];
  }
}

function persistWorlds(worlds) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(worlds.slice(0, MAX_SAVED_WORLDS)));
    return true;
  } catch {
    return false;
  }
}

export function createSavedWorldRecord(name, gameMode = 'survival', timeMode = 'auto') {
  const existing = loadSavedWorlds();
  if (existing.length >= MAX_SAVED_WORLDS) return null;
  const trimmed = (name || '').trim();
  const worldName = trimmed || `Mundo ${existing.length + 1}`;
  const seed = Math.floor(Math.random() * 900000) + 1000;

  return {
    id: `w_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    name: worldName,
    seed,
    gameMode,
    timeMode,
    health: 100,
    stamina: 100,
    playerPos: null,
    playerYaw: 0,
    playerPitch: 0,
    inventory: null,
    modifications: {},
    exploredChunks: [],
    updatedAt: Date.now(),
  };
}

export function saveWorldRecord(record) {
  if (!record?.id) return false;
  const worlds = loadSavedWorlds();
  const idx = worlds.findIndex((w) => w.id === record.id);
  const next = { ...record, updatedAt: Date.now() };
  if (idx >= 0) {
    worlds[idx] = next;
  } else if (worlds.length < MAX_SAVED_WORLDS) {
    worlds.unshift(next);
  } else {
    return false;
  }
  return persistWorlds(worlds);
}

export function deleteSavedWorld(worldId) {
  const worlds = loadSavedWorlds().filter((w) => w.id !== worldId);
  persistWorlds(worlds);
  return worlds;
}
