import * as THREE from 'three';
import { loadBlockRegistry } from './blocks/blockRegistry.js';
import { createSolidBlockAtlas } from './blocks/blockAtlas.js';
import { generateProceduralWorld } from './world/worldGenerator.js';
import { createPlayerController } from './player/playerController.js';
import { createPlayerModel } from './player/playerModel.js';
import { loadDynamicSkyCubemap, loadNightSkyCubemap } from './world/skyCubemap.js';
import { loadTreeStructures } from './world/mcstructureLoader.js';
import { createDayNightCycle } from './world/dayNightCycle.js';
import { createBetterClouds } from './world/betterClouds.js';
import { createEnhancedFog } from './world/enhancedFog.js';
import { createPostProcessing } from './world/postProcessing.js';
import { render3DItemIcons } from './ui/itemIcons.js';
import { createInventorySystem } from './ui/inventorySystem.js';
import { createPlayerPreview } from './ui/playerPreview.js';
import { createTouchControls } from './ui/touchControls.js';
import { createWorldMapViewer } from './ui/worldMap.js';
import { getLang, setLang, t, getItemLabel } from './ui/i18n.js';
import { createDestroyOverlay } from './world/destroyOverlay.js';
import { createItemDropManager } from './world/itemDrops.js';
import { createLeafParticleSystem } from './world/leafParticles.js';
import { foliageWindUniforms } from './world/foliageWind.js';
import {
  MAX_SAVED_WORLDS,
  loadSavedWorlds,
  createSavedWorldRecord,
  saveWorldRecord,
  deleteSavedWorld,
} from './world/worldStorage.js';

const WORLD_SIZE = 3000;
const MIN_HEIGHT = 50;
const MAX_HEIGHT = 116;
const WATER_LEVEL = 54;
const MAX_HEARTS = 7;
let viewDistanceBlocks = 100;

const BREAK_TIMES = {
  grass_plant: 0.12,
  grass_vari1: 0.12,
  grass_flowers: 0.12,
  grass_verytall: 0.18,
  cotton_stage_1: 0.15,
  cotton_stage_2: 0.15,
  cotton_stage_3: 0.15,
  cotton_stage_4: 0.15,
  leaves: 0.35,
  leaves_dry: 0.35,
  leaves_cedar: 0.35,
  leaves_birch: 0.35,
  leaves_aspen: 0.35,
  soil_sand: 0.9,
  soil_gravel: 1.0,
  soil_gravel_mossy: 1.0,
  soil_gravel_sand: 0.95,
  soil_dirt: 1.1,
  soil_dirt_dry: 1.1,
  dirty: 1.1,
  grass: 1.3,
  wood_trunk: 1.8,
  wood_trunk_full: 1.8,
  wood_trunk_dry: 1.8,
  wood_trunk_dry_full: 1.8,
  wood_trunk_cedar: 1.8,
  wood_trunk_cedar_full: 1.8,
  wood_trunk_birch: 1.8,
  wood_trunk_birch_full: 1.8,
  wood_trunk_aspen: 1.8,
  wood_trunk_aspen_full: 1.8,
  wood_drywood_planks: 1.4,
  wood_softwood_planks: 1.4,
  wood_redwood_planks: 1.4,
  wood_lightwood_planks: 1.4,
  rock: 3.2,
  rock_stone: 3.2,
  rock_stone_mossy: 3.2,
  rock_stone_cobble: 3.0,
  rock_stone_cobble_mossy: 3.0,
  rock_marble: 3.4,
  rock_marble_cobble: 3.2,
  rock_limestone_cobble: 2.9,
  rock_basalt: 3.8,
  rock_basalt_cobblestone: 3.5,
  rock_stone_brick: 3.2,
  rock_stone_brick_decorative: 3.2,
  rock_stone_brick_mossy: 3.2,
  rock_stone_brick_ornate: 3.2,
  rock_stone_brick_smooth: 3.2,
  rock_marble_brick_decorative: 3.4,
  rock_marble_brick_ornate: 3.4,
  rock_marble_brick_side: 3.4,
  rock_limestone_brick: 3.0,
  rock_limestone_brick_decorative: 3.0,
  rock_limestone_brick_ornate: 3.0,
  rock_limestone_brick_side: 3.0,
  rock_basalt_brick: 3.8,
  rock_basalt_brick_decorative: 3.8,
  rock_basalt_brick_ornate: 3.8,
  rock_basalt_brick_smooth: 3.8,
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x68b5ff);

const camera = new THREE.PerspectiveCamera(
  70,
  window.innerWidth / window.innerHeight,
  0.08 * 16,
  650
);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.appendChild(renderer.domElement);

// Iluminação diurna equilibrada vinda de cima
const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
scene.add(ambientLight);

const hemiLight = new THREE.HemisphereLight(0xf0f7ff, 0x8d7b68, 1.1);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfffbe8, 1.85);
dirLight.position.set(10, 65, 10);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.bias = -0.0005;
dirLight.shadow.normalBias = 0.03;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 120;
const shadowBound = 42;
dirLight.shadow.camera.left = -shadowBound;
dirLight.shadow.camera.right = shadowBound;
dirLight.shadow.camera.top = shadowBound;
dirLight.shadow.camera.bottom = -shadowBound;
scene.add(dirLight);
scene.add(dirLight.target);

// Elementos da UI
const crosshairEl = document.getElementById('crosshair');
const underwaterEl = document.getElementById('underwater-overlay');
const survivalBarsEl = document.getElementById('survival-bars');
const lifeFillEl = document.getElementById('life-fill');
const staminaFillEl = document.getElementById('stamina-fill');
const hotbarWrapperEl = document.getElementById('hotbar-wrapper');
const hotbarEl = document.getElementById('hotbar');
const hotbarItemNameEl = document.getElementById('hotbar-item-name');

const mainMenuEl = document.getElementById('main-menu');
const mainPlayBtn = document.getElementById('main-play-btn');
const mainSettingsBtn = document.getElementById('main-settings-btn');

const worldsModalEl = document.getElementById('worlds-modal');
const worldsCountLabel = document.getElementById('worlds-count-label');
const worldsListEl = document.getElementById('worlds-list');
const newWorldNameInput = document.getElementById('new-world-name-input');
const createWorldBtn = document.getElementById('create-world-btn');
const worldsBackBtn = document.getElementById('worlds-back-btn');

const pauseMenuEl = document.getElementById('pause-menu');
const resumeBtn = document.getElementById('resume-btn');
const openMapBtn = document.getElementById('open-map-btn');
const settingsBtn = document.getElementById('settings-btn');
const quitToMenuBtn = document.getElementById('quit-to-menu-btn');

const settingsModalEl = document.getElementById('settings-modal');
const settingsBackBtn = document.getElementById('settings-back-btn');
const setTabGeneral = document.getElementById('set-tab-general');
const setTabCamera = document.getElementById('set-tab-camera');
const setTabVideo = document.getElementById('set-tab-video');
const settingsPanelGeneral = document.getElementById('settings-panel-general');
const settingsPanelCamera = document.getElementById('settings-panel-camera');
const settingsPanelVideo = document.getElementById('settings-panel-video');

const modePrevBtn = document.getElementById('mode-prev-btn');
const modeNextBtn = document.getElementById('mode-next-btn');
const modeValueLabel = document.getElementById('mode-value-label');
const langPrevBtn = document.getElementById('lang-prev-btn');
const langNextBtn = document.getElementById('lang-next-btn');
const langValueLabel = document.getElementById('lang-value-label');
const timePrevBtn = document.getElementById('time-prev-btn');
const timeNextBtn = document.getElementById('time-next-btn');
const timeValueLabel = document.getElementById('time-value-label');
const lightPrevBtn = document.getElementById('light-prev-btn');
const lightNextBtn = document.getElementById('light-next-btn');
const lightValueLabel = document.getElementById('light-value-label');
const cloudsPrevBtn = document.getElementById('clouds-prev-btn');
const cloudsNextBtn = document.getElementById('clouds-next-btn');
const cloudsValueLabel = document.getElementById('clouds-value-label');
const fogPrevBtn = document.getElementById('fog-prev-btn');
const fogNextBtn = document.getElementById('fog-next-btn');
const fogValueLabel = document.getElementById('fog-value-label');
const windPrevBtn = document.getElementById('wind-prev-btn');
const windNextBtn = document.getElementById('wind-next-btn');
const windValueLabel = document.getElementById('wind-value-label');
const touchPrevBtn = document.getElementById('touch-prev-btn');
const touchNextBtn = document.getElementById('touch-next-btn');
const touchValueLabel = document.getElementById('touch-value-label');
const touchControlsEl = document.getElementById('touch-controls');
const coordsPrevBtn = document.getElementById('coords-prev-btn');
const coordsNextBtn = document.getElementById('coords-next-btn');
const coordsValueLabel = document.getElementById('coords-value-label');
const travelVelRowEl = document.getElementById('travel-vel-row');
const velPrevBtn = document.getElementById('vel-prev-btn');
const velNextBtn = document.getElementById('vel-next-btn');
const velValueLabel = document.getElementById('vel-value-label');
const coordsHudEl = document.getElementById('coords-hud');
const mapCoordsLabelEl = document.getElementById('map-coords-label');
const chatBarEl = document.getElementById('chat-bar');
const chatFeedbackEl = document.getElementById('chat-feedback');
const chatInputEl = document.getElementById('chat-input');
const autojumpPrevBtn = document.getElementById('autojump-prev-btn');
const autojumpNextBtn = document.getElementById('autojump-next-btn');
const autojumpValueLabel = document.getElementById('autojump-value-label');
const wholetreePrevBtn = document.getElementById('wholetree-prev-btn');
const wholetreeNextBtn = document.getElementById('wholetree-next-btn');
const wholetreeValueLabel = document.getElementById('wholetree-value-label');
const uiscalePrevBtn = document.getElementById('uiscale-prev-btn');
const uiscaleNextBtn = document.getElementById('uiscale-next-btn');
const uiscaleValueLabel = document.getElementById('uiscale-value-label');

const viewpointSlider = document.getElementById('viewpoint-slider');
const viewpointValueEl = document.getElementById('viewpoint-value');
const viewDistanceSlider = document.getElementById('view-distance-slider');
const viewDistanceValueEl = document.getElementById('view-distance-value');

const inventoryModalEl = document.getElementById('inventory-modal');
const inventoryGridEl = document.getElementById('inventory-grid');
const armorSlotsEl = document.getElementById('armor-slots');
const craftingListEl = document.getElementById('crafting-list');
const craftingDetailEl = document.getElementById('crafting-detail');
const statHealthEl = document.getElementById('stat-health-val');
const statStaminaEl = document.getElementById('stat-stamina-val');
const statDefenseEl = document.getElementById('stat-defense-val');
const creativeCategoryTabsEl = document.getElementById('creative-category-tabs');
const creativeCatalogEl = document.getElementById('creative-catalog');
const tabInvBtn = document.getElementById('tab-inv-btn');
const tabCreativeBtn = document.getElementById('tab-creative-btn');
const invTabPanel = document.getElementById('inv-tab-panel');
const creativeTabPanel = document.getElementById('creative-tab-panel');
const playerPreviewCanvas = document.getElementById('player-preview-canvas');
const closeInvBtn = document.getElementById('close-inv-btn');

const mapModalEl = document.getElementById('map-modal');
const worldMapCanvas = document.getElementById('world-map-canvas');
const closeMapBtn = document.getElementById('close-map-btn');
const mapZoomInBtn = document.getElementById('map-zoom-in-btn');
const mapZoomOutBtn = document.getElementById('map-zoom-out-btn');
const mapCenterBtn = document.getElementById('map-center-btn');

const confirmDeleteModalEl = document.getElementById('confirm-delete-modal');
const confirmDeleteMsgEl = document.getElementById('confirm-delete-msg');
const confirmDeleteCancelBtn = document.getElementById('confirm-delete-cancel');
const confirmDeleteOkBtn = document.getElementById('confirm-delete-ok');

const loadingScreenEl = document.getElementById('loading-screen');
const loadingBarFillEl = document.getElementById('loading-bar-fill');
const controlsPromptModalEl = document.getElementById('controls-prompt-modal');
const promptControlsOnBtn = document.getElementById('prompt-controls-on');
const promptControlsOffBtn = document.getElementById('prompt-controls-off');
const promptDontShowCheck = document.getElementById('prompt-dont-show-again');

let inMainMenu = true;
let settingsReturnTo = 'main'; // 'main' | 'pause'
let isInventoryOpen = false;
let activeInventoryTab = 'inv'; // 'inv' | 'player' | 'creative'
let gameMode = 'survival';
let timeMode = 'auto';
let cloudsEnabled = true;
let fogEnabled = true;
let foliageWindEnabled = true;
const MAX_HEALTH = 100;
let health = MAX_HEALTH;
let staminaValue = 100;
let lightingQuality = 'medium'; // 'low' | 'medium' | 'high'
let autoJumpEnabled = true;
let breakWholeTreeEnabled = false;
let uiScaleSetting = 'small'; // 'small' | 'medium' | 'large'
let showCoordinates = true;
let travelVelocitySetting = 'normal'; // 'normal' | 'fast' | 'very_fast'
let activeWorldRecord = null;

function renderSurvivalBars() {
  if (inMainMenu || gameMode !== 'survival') {
    survivalBarsEl.style.display = 'none';
    return;
  }
  survivalBarsEl.style.display = 'flex';
  const lifePct = Math.max(0, Math.min(100, (health / MAX_HEALTH) * 100));
  const staminaPct = Math.max(0, Math.min(100, staminaValue));
  lifeFillEl.style.clipPath = `inset(0 ${(100 - lifePct).toFixed(1)}% 0 0)`;
  staminaFillEl.style.clipPath = `inset(0 ${(100 - staminaPct).toFixed(1)}% 0 0)`;
  if (statHealthEl) statHealthEl.textContent = `${Math.round(health)}/${MAX_HEALTH}`;
  if (statStaminaEl) statStaminaEl.textContent = `${Math.round(staminaValue)}/100`;
  if (statDefenseEl) statDefenseEl.textContent = '0%';
}

function isPlayingActive() {
  return (
    !inMainMenu &&
    !isInventoryOpen &&
    !chatBarEl.classList.contains('open') &&
    !mapModalEl.classList.contains('open') &&
    !pauseMenuEl.classList.contains('open') &&
    !settingsModalEl.classList.contains('open') &&
    !worldsModalEl.classList.contains('open') &&
    !loadingScreenEl.classList.contains('open') &&
    !controlsPromptModalEl.classList.contains('open')
  );
}

function updateCrosshair() {
  crosshairEl.classList.toggle('active', isPlayingActive());
}

function updateHudVisibility() {
  hotbarWrapperEl.style.display = !inMainMenu && gameMode !== 'spectator' ? 'flex' : 'none';
  renderSurvivalBars();
  updateCrosshair();
}

const [registry, dayCubemap, nightCubemap] = await Promise.all([
  loadBlockRegistry(),
  loadDynamicSkyCubemap(512),
  loadNightSkyCubemap(512),
  loadTreeStructures(),
]);

const blockSize = registry.grass.blockSize;
camera.near = 0.08 * blockSize;
camera.far = Math.max(250 * blockSize, (viewDistanceBlocks + 40) * blockSize);
camera.updateProjectionMatrix();

dirLight.shadow.camera.near = 5 * blockSize;
dirLight.shadow.camera.far = 140 * blockSize;
const scaledShadowBound = 36 * blockSize;
dirLight.shadow.camera.left = -scaledShadowBound;
dirLight.shadow.camera.right = scaledShadowBound;
dirLight.shadow.camera.top = scaledShadowBound;
dirLight.shadow.camera.bottom = -scaledShadowBound;
dirLight.shadow.camera.updateProjectionMatrix();

const dayNightCycle = createDayNightCycle({
  scene,
  renderer,
  dayCubemap,
  nightCubemap,
  ambientLight,
  hemiLight,
  dirLight,
  blockSize,
});

const betterClouds = createBetterClouds(scene, blockSize);
const enhancedFog = createEnhancedFog(scene, blockSize);
const postProcessing = createPostProcessing(renderer, scene, camera);

const [solidAtlas, playerModel, playerPreview] = await Promise.all([
  createSolidBlockAtlas(registry),
  createPlayerModel(registry, blockSize),
  createPlayerPreview(playerPreviewCanvas, registry),
]);
const worldMap = createWorldMapViewer(worldMapCanvas);

const destroyOverlay = createDestroyOverlay(scene, blockSize);
const itemDrops = createItemDropManager(scene, registry, blockSize);
const leafParticles = createLeafParticleSystem(scene, blockSize);

const player = createPlayerController(camera, renderer.domElement, scene, playerModel, {
  onLockChange(locked) {
    if (locked) {
      inMainMenu = false;
      mainMenuEl.classList.remove('open');
      pauseMenuEl.classList.remove('open');
      settingsModalEl.classList.remove('open');
      isInventoryOpen = false;
      inventoryModalEl.classList.remove('open');
      updateHudVisibility();
    } else {
      isMining = false;
      miningProgress = 0;
      miningTargetKey = null;
      destroyOverlay.hide();
      if (
        !isInventoryOpen &&
        !chatBarEl.classList.contains('open') &&
        !mapModalEl.classList.contains('open') &&
        !inMainMenu &&
        !settingsModalEl.classList.contains('open') &&
        !worldsModalEl.classList.contains('open') &&
        !loadingScreenEl.classList.contains('open') &&
        !controlsPromptModalEl.classList.contains('open')
      ) {
        saveActiveWorld();
        pauseMenuEl.classList.add('open');
      }
      updateCrosshair();
    }
  },
  onUnderwaterChange(underwater) {
    underwaterEl.classList.toggle('active', underwater);
  },
  onFallDamage(dmg) {
    if (gameMode !== 'survival') return;
    const damagePoints = (dmg / MAX_HEARTS) * MAX_HEALTH;
    health = Math.max(0, health - damagePoints);
    renderSurvivalBars();
    if (health <= 0) {
      health = MAX_HEALTH;
      staminaValue = 100;
      renderSurvivalBars();
      player.respawn();
    }
  },
  onStaminaChange(nextStamina) {
    staminaValue = nextStamina;
    renderSurvivalBars();
  },
});

scene.background = null;
scene.environment = dayCubemap;
scene.environmentIntensity = 0.25;

const itemIcons = await render3DItemIcons(registry);
let itemNameTimer = null;

function showItemName(itemId, persistent = false) {
  if (itemNameTimer) {
    clearTimeout(itemNameTimer);
    itemNameTimer = null;
  }
  const label = itemId && itemIcons[itemId] ? getItemLabel(itemId, itemIcons[itemId].label) : '';
  if (!label) {
    hotbarItemNameEl.classList.remove('visible');
    return;
  }
  hotbarItemNameEl.textContent = label;
  hotbarItemNameEl.classList.add('visible');
  if (!persistent) {
    itemNameTimer = setTimeout(() => {
      hotbarItemNameEl.classList.remove('visible');
    }, 2000);
  }
}

const inventory = createInventorySystem({
  hotbarEl,
  inventoryGridEl,
  armorSlotsEl,
  craftingListEl,
  craftingDetailEl,
  creativeCatalogEl,
  creativeCategoryTabsEl,
  creativeTabBtn: tabCreativeBtn,
  itemIcons,
  onSelectChange(itemId, userTriggered) {
    player.setHeldItem(itemId);
    playerPreview.setHeldItem(itemId);
    if (userTriggered) {
      showItemName(itemId);
    }
  },
  onHoverItem(itemId, entering) {
    if (entering) {
      showItemName(itemId, true);
    } else {
      hotbarItemNameEl.classList.remove('visible');
    }
  },
});

function setInventoryTab(tab) {
  if (tab === 'creative' && gameMode !== 'creative') {
    tab = 'inv';
  }
  activeInventoryTab = tab;
  tabInvBtn.classList.toggle('active', tab === 'inv');
  tabCreativeBtn.classList.toggle('active', tab === 'creative');

  invTabPanel.style.display = tab === 'inv' ? '' : 'none';
  creativeTabPanel.style.display = tab === 'creative' ? '' : 'none';
  playerPreview.setActive(isInventoryOpen && tab === 'inv');
}

tabInvBtn.addEventListener('click', () => setInventoryTab('inv'));
tabCreativeBtn.addEventListener('click', () => setInventoryTab('creative'));

const TRAVEL_VELOCITIES = [
  { id: 'normal', key: 'vel_normal', mult: 1 },
  { id: 'fast', key: 'vel_fast', mult: 2 },
  { id: 'very_fast', key: 'vel_very_fast', mult: 4 },
];

function syncTravelVelocityUI() {
  const canUse = gameMode === 'creative' || gameMode === 'spectator';
  travelVelRowEl.classList.toggle('disabled', !canUse);
  const entry = canUse
    ? TRAVEL_VELOCITIES.find((v) => v.id === travelVelocitySetting) ?? TRAVEL_VELOCITIES[0]
    : TRAVEL_VELOCITIES[0];
  velValueLabel.textContent = t(entry.key);
  player.setTravelMultiplier(entry.mult);
}

function setTravelVelocity(velId) {
  if (gameMode !== 'creative' && gameMode !== 'spectator') return;
  travelVelocitySetting = velId;
  syncTravelVelocityUI();
}

const GAME_MODES = [
  { id: 'survival', key: 'mode_survival' },
  { id: 'creative', key: 'mode_creative' },
  { id: 'spectator', key: 'mode_spectator' },
];

function setGameMode(nextMode) {
  gameMode = nextMode;
  const entry = GAME_MODES.find((m) => m.id === nextMode) ?? GAME_MODES[0];
  modeValueLabel.textContent = t(entry.key);

  if (nextMode === 'survival') {
    health = MAX_HEALTH;
    staminaValue = 100;
  }

  player.setSpectatorMode(nextMode === 'spectator');
  if (nextMode !== 'spectator') {
    player.setCanFly(nextMode === 'creative');
  }

  inventory.setGameMode(nextMode);
  if (nextMode !== 'creative' && activeInventoryTab === 'creative') {
    setInventoryTab('inv');
  }
  syncTravelVelocityUI();
  updateHudVisibility();
}

setGameMode('survival');

// Contorno de seleção do bloco mirado
const highlightBox = new THREE.LineSegments(
  new THREE.EdgesGeometry(new THREE.BoxGeometry(blockSize * 1.005, blockSize * 1.005, blockSize * 1.005)),
  new THREE.LineBasicMaterial({ color: 0x111111 })
);
highlightBox.visible = false;
scene.add(highlightBox);

let currentWorldGroup = null;
let currentWorldData = null;
let targetBlock = null;
let isMining = false;
let miningProgress = 0;
let miningTargetKey = null;
let swingCooldown = 0;

const rayDir = new THREE.Vector3();
const eyeOrigin = new THREE.Vector3();

const LIGHTING_PRESETS = {
  low: { key: 'light_low', shadowsEnabled: false, mapSize: 512, shadowDistance: 0 },
  medium: { key: 'light_medium', shadowsEnabled: true, mapSize: 1024, shadowDistance: 44 },
  high: { key: 'light_high', shadowsEnabled: true, mapSize: 2048, shadowDistance: 64 },
};
const LIGHTING_ORDER = ['low', 'medium', 'high'];

function setLightingQuality(quality) {
  lightingQuality = quality;
  const preset = LIGHTING_PRESETS[quality] ?? LIGHTING_PRESETS.medium;
  lightValueLabel.textContent = t(preset.key);

  renderer.shadowMap.enabled = preset.shadowsEnabled;
  dirLight.castShadow = preset.shadowsEnabled;
  postProcessing.setQuality(quality);

  if (preset.shadowsEnabled && dirLight.shadow.mapSize.x !== preset.mapSize) {
    dirLight.shadow.mapSize.set(preset.mapSize, preset.mapSize);
    if (dirLight.shadow.map) {
      dirLight.shadow.map.dispose();
      dirLight.shadow.map = null;
    }
  }

  if (currentWorldData) {
    currentWorldData.setShadowConfig(preset.shadowsEnabled, preset.shadowDistance);
  }
  if (preset.shadowsEnabled) {
    updateShadowFocus();
  }
}

function updateShadowFocus() {
  if (!LIGHTING_PRESETS[lightingQuality].shadowsEnabled) return;
  dayNightCycle.update(0, camera, player.position);
  renderer.shadowMap.needsUpdate = true;
}

function buildWorld(seed = Math.floor(Math.random() * 1_000_000), savedData = null) {
  if (currentWorldGroup) {
    scene.remove(currentWorldGroup);
    currentWorldGroup.traverse((child) => {
      if (child.isInstancedMesh) {
        child.dispose();
      } else if (child.isMesh && child.geometry) {
        child.geometry.dispose();
      }
    });
  }

  itemDrops.clear();
  leafParticles.clear();
  destroyOverlay.hide();

  const preset = LIGHTING_PRESETS[lightingQuality];
  const { group, worldData } = generateProceduralWorld(registry, solidAtlas, {
    size: WORLD_SIZE,
    minHeight: MIN_HEIGHT,
    maxHeight: MAX_HEIGHT,
    waterLevel: WATER_LEVEL,
    viewDistance: viewDistanceBlocks,
    shadowDistance: preset.shadowDistance,
    shadowsEnabled: preset.shadowsEnabled,
    seed,
    savedModifications: savedData?.modifications ?? null,
  });

  currentWorldGroup = group;
  currentWorldData = worldData;
  scene.add(currentWorldGroup);

  health = typeof savedData?.health === 'number' ? savedData.health : MAX_HEALTH;
  staminaValue = typeof savedData?.stamina === 'number' ? savedData.stamina : 100;
  renderSurvivalBars();
  player.setWorldData(worldData);
  if (savedData?.exploredChunks) {
    worldData.restoreExploredChunks(savedData.exploredChunks);
  }
  worldMap.clearCache();
  if (savedData?.playerPos) {
    player.setPosition(savedData.playerPos.x, savedData.playerPos.y, savedData.playerPos.z);
    player.setLookAngles(savedData.playerYaw ?? 0, savedData.playerPitch ?? 0);
  } else {
    player.respawn();
  }
  worldData.updateChunks(player.position.x, player.position.z);
  updateShadowFocus();
}

function saveActiveWorld() {
  if (!activeWorldRecord || !currentWorldData) return;
  const angles = player.getLookAngles();
  activeWorldRecord = {
    ...activeWorldRecord,
    gameMode,
    timeMode,
    health,
    stamina: staminaValue,
    playerPos: {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
    },
    playerYaw: angles.yaw,
    playerPitch: angles.pitch,
    inventory: inventory.exportState(),
    modifications: currentWorldData.exportModifications(),
    exploredChunks: currentWorldData.getExploredChunks(),
  };
  saveWorldRecord(activeWorldRecord);
}

let pendingDeleteWorld = null;
confirmDeleteCancelBtn.addEventListener('click', () => {
  pendingDeleteWorld = null;
  confirmDeleteModalEl.classList.remove('open');
});
confirmDeleteOkBtn.addEventListener('click', () => {
  if (pendingDeleteWorld) {
    deleteSavedWorld(pendingDeleteWorld.id);
    if (activeWorldRecord?.id === pendingDeleteWorld.id) {
      activeWorldRecord = null;
    }
    pendingDeleteWorld = null;
    renderWorldsList();
  }
  confirmDeleteModalEl.classList.remove('open');
});

function renderWorldsList() {
  const worlds = loadSavedWorlds();
  worldsCountLabel.textContent = t('worlds_count', { count: worlds.length, max: MAX_SAVED_WORLDS });
  const atLimit = worlds.length >= MAX_SAVED_WORLDS;
  createWorldBtn.disabled = atLimit;
  newWorldNameInput.disabled = atLimit;
  newWorldNameInput.placeholder = atLimit
    ? t('world_limit_placeholder')
    : t('world_name_placeholder');

  worldsListEl.innerHTML = '';
  if (worlds.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'worlds-subtitle';
    empty.style.margin = '12px 0';
    empty.style.color = '#f29e12';
    empty.textContent = t('worlds_empty');
    worldsListEl.appendChild(empty);
    return;
  }

  for (const world of worlds) {
    const card = document.createElement('div');
    card.className = 'world-card';

    const info = document.createElement('div');
    info.className = 'world-card-info';
    const nameEl = document.createElement('div');
    nameEl.className = 'world-card-name';
    nameEl.textContent = world.name;
    const metaEl = document.createElement('div');
    metaEl.className = 'world-card-meta';
    const modeEntry = GAME_MODES.find((m) => m.id === world.gameMode) ?? GAME_MODES[0];
    metaEl.textContent = `${t(modeEntry.key)} • Seed ${world.seed}`;
    info.appendChild(nameEl);
    info.appendChild(metaEl);

    const actions = document.createElement('div');
    actions.className = 'world-card-actions';

    const playBtn = document.createElement('button');
    playBtn.className = 'world-play-btn';
    playBtn.type = 'button';
    playBtn.textContent = t('play');
    playBtn.addEventListener('click', () => loadAndEnterWorld(world));

    const delBtn = document.createElement('button');
    delBtn.className = 'world-delete-btn';
    delBtn.type = 'button';
    delBtn.textContent = '✕';
    delBtn.title = t('delete_btn');
    delBtn.addEventListener('click', () => {
      pendingDeleteWorld = world;
      confirmDeleteMsgEl.textContent = t('delete_world_msg', { name: world.name });
      confirmDeleteModalEl.classList.add('open');
    });

    actions.appendChild(playBtn);
    actions.appendChild(delBtn);
    card.appendChild(info);
    card.appendChild(actions);
    worldsListEl.appendChild(card);
  }
}

function loadAndEnterWorld(worldRecord) {
  activeWorldRecord = worldRecord;
  worldsModalEl.classList.remove('open');
  if (worldRecord.gameMode) {
    setGameMode(worldRecord.gameMode);
  }
  if (worldRecord.timeMode) {
    setTimeMode(worldRecord.timeMode);
  }
  buildWorld(worldRecord.seed, worldRecord);
  if (worldRecord.inventory) {
    inventory.importState(worldRecord.inventory);
  } else {
    inventory.importState(null);
    inventory.setGameMode(gameMode);
  }
  saveActiveWorld();
  showLoadingAndEnterWorld();
}

function showLoadingAndEnterWorld() {
  inMainMenu = false;
  loadingBarFillEl.style.width = '0%';
  loadingScreenEl.classList.add('open');

  const durationMs = 5000;
  const start = performance.now();

  function tickLoading(now) {
    const pct = Math.min(100, ((now - start) / durationMs) * 100);
    loadingBarFillEl.style.width = `${pct.toFixed(1)}%`;
    if (pct < 100) {
      requestAnimationFrame(tickLoading);
    } else {
      loadingScreenEl.classList.remove('open');
      const hidePrompt = localStorage.getItem('antimathera_hide_controls_prompt') === '1';
      if (!hidePrompt) {
        promptDontShowCheck.checked = false;
        controlsPromptModalEl.classList.add('open');
      } else {
        enterWorld();
      }
    }
  }
  requestAnimationFrame(tickLoading);
}

function applyControlsPromptChoice(mode) {
  if (promptDontShowCheck.checked) {
    localStorage.setItem('antimathera_hide_controls_prompt', '1');
  }
  setTouchMode(mode);
  controlsPromptModalEl.classList.remove('open');
  enterWorld();
}

promptControlsOnBtn.addEventListener('click', () => applyControlsPromptChoice('on'));
promptControlsOffBtn.addEventListener('click', () => applyControlsPromptChoice('off'));

setLightingQuality('medium');
buildWorld(4219);

function handleBreakStart() {
  if (gameMode === 'spectator' || !targetBlock || !currentWorldData) return;
  const targetType = currentWorldData.getBlockType(
    targetBlock.bx,
    targetBlock.by,
    targetBlock.bz
  );
  if (gameMode === 'creative' || registry[targetType]?.isPlant) {
    player.triggerSwing();
    breakBlockAt(targetBlock);
    return;
  }
  isMining = true;
  miningProgress = 0;
  miningTargetKey = null;
}

function handleBreakEnd() {
  isMining = false;
  miningProgress = 0;
  miningTargetKey = null;
  destroyOverlay.hide();
}

function handlePlaceBlock() {
  if (gameMode === 'spectator' || !targetBlock || !currentWorldData) return;
  const selected = inventory.getSelectedItem();
  if (!selected) return;

  const { bx, bz, prevBx, prevBy, prevBz } = targetBlock;
  if (registry[selected.id]?.solid && player.overlapsBlock(prevBx, prevBy, prevBz)) {
    return;
  }

  let axis = 'y';
  if (prevBx !== bx) axis = 'x';
  else if (prevBz !== bz) axis = 'z';

  const placed = currentWorldData.placeBlock(prevBx, prevBy, prevBz, selected.id, axis);
  if (placed) {
    player.triggerSwing();
    inventory.consumeSelected();
    renderer.shadowMap.needsUpdate = true;
  }
}

const touchControls = createTouchControls({
  containerEl: touchControlsEl,
  domElement: renderer.domElement,
  player,
  onBreakStart: handleBreakStart,
  onBreakEnd: handleBreakEnd,
  onPlace: handlePlaceBlock,
  onToggleInventory: () => toggleInventory(),
  onOpenPause: () => {
    handleBreakEnd();
    pauseMenuEl.classList.add('open');
    touchControls.setInGameplay(false);
    updateCrosshair();
  },
});

let touchModeSetting = 'auto'; // 'auto' | 'on' | 'off'
const TOUCH_MODES = [
  { id: 'auto', key: 'touch_auto' },
  { id: 'on', key: 'touch_on' },
  { id: 'off', key: 'touch_off' },
];

function setTouchMode(mode) {
  touchModeSetting = mode;
  const entry = TOUCH_MODES.find((tMode) => tMode.id === mode) ?? TOUCH_MODES[0];
  touchValueLabel.textContent = t(entry.key);
  const enableTouch = mode === 'on' || (mode === 'auto' && touchControls.isTouchDevice);
  touchControls.setEnabled(enableTouch);
}

const UI_SCALES = [
  { id: 'small', key: 'scale_small', scale: '0.82' },
  { id: 'medium', key: 'scale_medium', scale: '0.95' },
  { id: 'large', key: 'scale_large', scale: '1.12' },
];

function setUiScale(scaleId) {
  uiScaleSetting = scaleId;
  const entry = UI_SCALES.find((s) => s.id === scaleId) ?? UI_SCALES[1];
  uiscaleValueLabel.textContent = t(entry.key);
  document.documentElement.style.setProperty('--ui-scale', entry.scale);
}

function setAutoJumpEnabled(enabled) {
  autoJumpEnabled = enabled;
  autojumpValueLabel.textContent = enabled ? t('on') : t('off');
  player.setAutoJump(enabled);
}

function setBreakWholeTreeEnabled(enabled) {
  breakWholeTreeEnabled = Boolean(enabled);
  wholetreeValueLabel.textContent = breakWholeTreeEnabled ? t('on') : t('off');
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  langValueLabel.textContent = t('lang_name');

  const modeEntry = GAME_MODES.find((m) => m.id === gameMode) ?? GAME_MODES[0];
  modeValueLabel.textContent = t(modeEntry.key);

  const timeEntry = TIME_MODES.find((tm) => tm.id === timeMode) ?? TIME_MODES[0];
  timeValueLabel.textContent = t(timeEntry.key);

  const lightPreset = LIGHTING_PRESETS[lightingQuality] ?? LIGHTING_PRESETS.medium;
  lightValueLabel.textContent = t(lightPreset.key);

  const touchEntry = TOUCH_MODES.find((tm) => tm.id === touchModeSetting) ?? TOUCH_MODES[0];
  touchValueLabel.textContent = t(touchEntry.key);

  const scaleEntry = UI_SCALES.find((s) => s.id === uiScaleSetting) ?? UI_SCALES[1];
  uiscaleValueLabel.textContent = t(scaleEntry.key);

  autojumpValueLabel.textContent = autoJumpEnabled ? t('on') : t('off');
  wholetreeValueLabel.textContent = breakWholeTreeEnabled ? t('on') : t('off');
  coordsValueLabel.textContent = showCoordinates ? t('on') : t('off');
  syncTravelVelocityUI();
  cloudsValueLabel.textContent = cloudsEnabled ? t('on_fem') : t('off_fem');
  fogValueLabel.textContent = fogEnabled ? t('on_fem') : t('off_fem');
  windValueLabel.textContent = foliageWindEnabled ? t('on') : t('off');
  chatInputEl.placeholder = t('chat_placeholder');

  const vpVal = parseFloat(viewpointSlider.value);
  if (Math.abs(vpVal) < 0.05) {
    viewpointValueEl.textContent = t('first_person');
  }

  inventory.renderAll();
  if (worldsModalEl.classList.contains('open')) {
    renderWorldsList();
  }
}

function toggleLanguage() {
  const next = getLang() === 'en' ? 'pt' : 'en';
  setLang(next);
  applyTranslations();
}

langPrevBtn.addEventListener('click', toggleLanguage);
langNextBtn.addEventListener('click', toggleLanguage);

touchPrevBtn.addEventListener('click', () => {
  setTouchMode(cycleList(TOUCH_MODES.map((t) => t.id), touchModeSetting, -1));
});
touchNextBtn.addEventListener('click', () => {
  setTouchMode(cycleList(TOUCH_MODES.map((t) => t.id), touchModeSetting, 1));
});

autojumpPrevBtn.addEventListener('click', () => setAutoJumpEnabled(!autoJumpEnabled));
autojumpNextBtn.addEventListener('click', () => setAutoJumpEnabled(!autoJumpEnabled));

wholetreePrevBtn.addEventListener('click', () => setBreakWholeTreeEnabled(!breakWholeTreeEnabled));
wholetreeNextBtn.addEventListener('click', () => setBreakWholeTreeEnabled(!breakWholeTreeEnabled));

uiscalePrevBtn.addEventListener('click', () => {
  setUiScale(cycleList(UI_SCALES.map((s) => s.id), uiScaleSetting, -1));
});
uiscaleNextBtn.addEventListener('click', () => {
  setUiScale(cycleList(UI_SCALES.map((s) => s.id), uiScaleSetting, 1));
});

coordsPrevBtn.addEventListener('click', () => setShowCoordinates(!showCoordinates));
coordsNextBtn.addEventListener('click', () => setShowCoordinates(!showCoordinates));

velPrevBtn.addEventListener('click', () => {
  setTravelVelocity(cycleList(TRAVEL_VELOCITIES.map((v) => v.id), travelVelocitySetting, -1));
});
velNextBtn.addEventListener('click', () => {
  setTravelVelocity(cycleList(TRAVEL_VELOCITIES.map((v) => v.id), travelVelocitySetting, 1));
});

const TIME_MODES = [
  { id: 'auto', key: 'time_auto' },
  { id: 'day', key: 'time_day' },
  { id: 'night', key: 'time_night' },
];

function setTimeMode(mode) {
  timeMode = mode;
  const entry = TIME_MODES.find((tm) => tm.id === mode) ?? TIME_MODES[0];
  timeValueLabel.textContent = t(entry.key);
  dayNightCycle.setCycleMode(mode);
  dayNightCycle.update(0, camera, player.position);
  renderer.shadowMap.needsUpdate = true;
}

function setCloudsEnabled(enabled) {
  cloudsEnabled = enabled;
  cloudsValueLabel.textContent = enabled ? t('on_fem') : t('off_fem');
  betterClouds.setEnabled(enabled);
}

function setFogEnabled(enabled) {
  fogEnabled = enabled;
  fogValueLabel.textContent = enabled ? t('on_fem') : t('off_fem');
  enhancedFog.setEnabled(enabled);
}

function setFoliageWindEnabled(enabled) {
  foliageWindEnabled = enabled;
  windValueLabel.textContent = enabled ? t('on') : t('off');
  foliageWindUniforms.uWindEnabled.value = enabled ? 1.0 : 0.0;
}

function setShowCoordinates(enabled) {
  showCoordinates = Boolean(enabled);
  coordsValueLabel.textContent = showCoordinates ? t('on') : t('off');
  coordsHudEl.style.display = showCoordinates && !inMainMenu ? 'block' : 'none';
  mapCoordsLabelEl.style.display = showCoordinates ? 'block' : 'none';
}

setTouchMode('auto');
setAutoJumpEnabled(true);
setBreakWholeTreeEnabled(false);
setUiScale('small');
setShowCoordinates(true);
syncTravelVelocityUI();

setLang(getLang());
applyTranslations();

function toggleMap(forceOpen) {
  if (inMainMenu || loadingScreenEl.classList.contains('open')) return;
  const next = forceOpen !== undefined ? forceOpen : !mapModalEl.classList.contains('open');
  if (next) {
    handleBreakEnd();
    pauseMenuEl.classList.remove('open');
    settingsModalEl.classList.remove('open');
    isInventoryOpen = false;
    inventoryModalEl.classList.remove('open');
    touchControls.setInGameplay(false);
    if (player.controls.isLocked) {
      player.unlock();
    }
    worldMap.centerOnPlayer(player.position, currentWorldData);
    mapModalEl.classList.add('open');
    updateCrosshair();
  } else {
    mapModalEl.classList.remove('open');
    enterWorld();
  }
}

closeMapBtn.addEventListener('click', () => toggleMap(false));
mapZoomInBtn.addEventListener('click', () => worldMap.adjustZoom(1.3));
mapZoomOutBtn.addEventListener('click', () => worldMap.adjustZoom(0.77));
mapCenterBtn.addEventListener('click', () => worldMap.centerOnPlayer(player.position, currentWorldData));

function toggleInventory(forceOpen) {
  if (inMainMenu) return;
  if (gameMode === 'spectator' && forceOpen !== false) return;
  const nextState = forceOpen !== undefined ? forceOpen : !isInventoryOpen;
  isInventoryOpen = nextState;

  if (isInventoryOpen) {
    handleBreakEnd();
    pauseMenuEl.classList.remove('open');
    settingsModalEl.classList.remove('open');
    inventoryModalEl.classList.add('open');
    touchControls.setInGameplay(false);
    setInventoryTab(activeInventoryTab);
    if (player.controls.isLocked) {
      player.unlock();
    }
    updateCrosshair();
  } else {
    playerPreview.setActive(false);
    inventoryModalEl.classList.remove('open');
    enterWorld();
  }
}

function breakBlockAt(target) {
  const removedType = currentWorldData.removeBlock(target.bx, target.by, target.bz);
  if (!removedType) return;

  let extraTrunks = [];
  if (removedType.startsWith('wood_trunk')) {
    if (breakWholeTreeEnabled) {
      extraTrunks = currentWorldData.fellTreeAt(target.bx, target.by, target.bz);
    } else {
      currentWorldData.scheduleLeafDecayNear(target.bx, target.by, target.bz, 4);
    }
  }

  renderer.shadowMap.needsUpdate = true;
  if (gameMode === 'survival') {
    if (!registry[removedType]?.isLeaves) {
      itemDrops.spawnDrop(
        removedType,
        target.bx,
        target.by,
        target.bz,
        currentWorldData.halfOffset
      );
    }
    for (const tb of extraTrunks) {
      itemDrops.spawnDrop(
        tb.type,
        tb.bx,
        tb.by,
        tb.bz,
        currentWorldData.halfOffset
      );
    }
  }
}

// Navegação entre Menu Inicial, Pausa e Configurações
function setSettingsTab(tab) {
  setTabGeneral.classList.toggle('active', tab === 'general');
  setTabCamera.classList.toggle('active', tab === 'camera');
  setTabVideo.classList.toggle('active', tab === 'video');

  settingsPanelGeneral.style.display = tab === 'general' ? '' : 'none';
  settingsPanelCamera.style.display = tab === 'camera' ? '' : 'none';
  settingsPanelVideo.style.display = tab === 'video' ? '' : 'none';
}

function openSettings(from) {
  settingsReturnTo = from;
  mainMenuEl.classList.remove('open');
  pauseMenuEl.classList.remove('open');
  settingsModalEl.classList.add('open');
}

function enterWorld() {
  inMainMenu = false;
  mainMenuEl.classList.remove('open');
  worldsModalEl.classList.remove('open');
  pauseMenuEl.classList.remove('open');
  settingsModalEl.classList.remove('open');
  touchControls.setInGameplay(true);
  updateHudVisibility();
  if (!touchControls.isEnabled()) {
    player.lock();
  }
}

mainPlayBtn.addEventListener('click', () => {
  mainMenuEl.classList.remove('open');
  renderWorldsList();
  worldsModalEl.classList.add('open');
});

createWorldBtn.addEventListener('click', () => {
  const defaultName = t('default_world_name', { n: loadSavedWorlds().length + 1 });
  const record = createSavedWorldRecord(
    newWorldNameInput.value || defaultName,
    gameMode,
    timeMode
  );
  if (!record) return;
  newWorldNameInput.value = '';
  saveWorldRecord(record);
  loadAndEnterWorld(record);
});

worldsBackBtn.addEventListener('click', () => {
  worldsModalEl.classList.remove('open');
  mainMenuEl.classList.add('open');
});

mainSettingsBtn.addEventListener('click', () => {
  openSettings('main');
});

resumeBtn.addEventListener('click', () => enterWorld());
openMapBtn.addEventListener('click', () => toggleMap(true));
closeInvBtn.addEventListener('click', () => toggleInventory(false));
settingsBtn.addEventListener('click', () => openSettings('pause'));

quitToMenuBtn.addEventListener('click', () => {
  saveActiveWorld();
  inMainMenu = true;
  handleBreakEnd();
  touchControls.setInGameplay(false);
  pauseMenuEl.classList.remove('open');
  settingsModalEl.classList.remove('open');
  inventoryModalEl.classList.remove('open');
  mainMenuEl.classList.add('open');
  updateHudVisibility();
});

settingsBackBtn.addEventListener('click', () => {
  settingsModalEl.classList.remove('open');
  if (settingsReturnTo === 'main') {
    mainMenuEl.classList.add('open');
  } else {
    pauseMenuEl.classList.add('open');
  }
});

setTabGeneral.addEventListener('click', () => setSettingsTab('general'));
setTabCamera.addEventListener('click', () => setSettingsTab('camera'));
setTabVideo.addEventListener('click', () => setSettingsTab('video'));

function cycleList(list, currentId, dir) {
  const idx = list.indexOf(currentId);
  return list[(idx + dir + list.length) % list.length];
}

modePrevBtn.addEventListener('click', () => {
  setGameMode(cycleList(GAME_MODES.map((m) => m.id), gameMode, -1));
});
modeNextBtn.addEventListener('click', () => {
  setGameMode(cycleList(GAME_MODES.map((m) => m.id), gameMode, 1));
});

timePrevBtn.addEventListener('click', () => {
  setTimeMode(cycleList(TIME_MODES.map((t) => t.id), timeMode, -1));
});
timeNextBtn.addEventListener('click', () => {
  setTimeMode(cycleList(TIME_MODES.map((t) => t.id), timeMode, 1));
});

lightPrevBtn.addEventListener('click', () => {
  setLightingQuality(cycleList(LIGHTING_ORDER, lightingQuality, -1));
});
lightNextBtn.addEventListener('click', () => {
  setLightingQuality(cycleList(LIGHTING_ORDER, lightingQuality, 1));
});

cloudsPrevBtn.addEventListener('click', () => setCloudsEnabled(!cloudsEnabled));
cloudsNextBtn.addEventListener('click', () => setCloudsEnabled(!cloudsEnabled));
fogPrevBtn.addEventListener('click', () => setFogEnabled(!fogEnabled));
fogNextBtn.addEventListener('click', () => setFogEnabled(!fogEnabled));
windPrevBtn.addEventListener('click', () => setFoliageWindEnabled(!foliageWindEnabled));
windNextBtn.addEventListener('click', () => setFoliageWindEnabled(!foliageWindEnabled));

viewpointSlider.addEventListener('input', () => {
  const val = parseFloat(viewpointSlider.value);
  player.setCameraOffset(val);
  if (Math.abs(val) < 0.05) {
    viewpointValueEl.textContent = t('first_person');
  } else if (val < 0) {
    viewpointValueEl.textContent = `${val.toFixed(1)}`;
  } else {
    viewpointValueEl.textContent = `+${val.toFixed(1)}`;
  }
});

viewDistanceSlider.addEventListener('input', () => {
  viewDistanceBlocks = Number(viewDistanceSlider.value);
  viewDistanceValueEl.textContent = `${viewDistanceBlocks}`;
  camera.far = Math.max(250 * blockSize, (viewDistanceBlocks + 40) * blockSize);
  camera.updateProjectionMatrix();
  if (currentWorldData) {
    currentWorldData.setViewDistance(viewDistanceBlocks);
  }
});

// Interação com blocos (quebrar e colocar)
renderer.domElement.addEventListener('contextmenu', (event) => event.preventDefault());

renderer.domElement.addEventListener('mousedown', (event) => {
  if (touchControls.isEnabled()) return;
  if (!player.controls.isLocked) {
    if (
      !inMainMenu &&
      !isInventoryOpen &&
      !pauseMenuEl.classList.contains('open') &&
      !settingsModalEl.classList.contains('open')
    ) {
      player.lock();
    }
    return;
  }

  if (gameMode === 'spectator') return;

  if (event.button === 0) {
    handleBreakStart();
  } else if (event.button === 2) {
    handlePlaceBlock();
  }
});

window.addEventListener('mouseup', (event) => {
  if (event.button === 0) {
    handleBreakEnd();
  }
});

window.addEventListener('wheel', (event) => {
  if (!player.controls.isLocked) return;
  inventory.stepSelectedSlot(event.deltaY > 0 ? 1 : -1);
});

function getPlayerBlockCoords() {
  if (!currentWorldData) return { bx: 0, by: 0, bz: 0 };
  const bs = currentWorldData.blockSize;
  const ho = currentWorldData.halfOffset;
  return {
    bx: Math.floor((player.position.x + ho) / bs + 0.5),
    by: Math.floor(player.position.y / bs),
    bz: Math.floor((player.position.z + ho) / bs + 0.5),
  };
}

let chatFeedbackTimer = null;
function showChatFeedback(msg) {
  chatFeedbackEl.textContent = msg;
  chatFeedbackEl.style.display = 'block';
  if (chatFeedbackTimer) clearTimeout(chatFeedbackTimer);
  chatFeedbackTimer = setTimeout(() => {
    chatFeedbackEl.style.display = 'none';
  }, 3000);
}

function openChat() {
  if (!isPlayingActive()) return;
  handleBreakEnd();
  touchControls.setInGameplay(false);
  if (player.controls.isLocked) {
    player.unlock();
  }
  chatBarEl.classList.add('open');
  chatInputEl.value = '';
  chatInputEl.focus();
  updateCrosshair();
}

function closeChat(returnToGame = true) {
  chatBarEl.classList.remove('open');
  chatInputEl.blur();
  if (returnToGame && !inMainMenu) {
    enterWorld();
  }
}

function parseCoordToken(token, currentVal) {
  if (!token) return NaN;
  if (token === '~') return currentVal;
  if (token.startsWith('~')) {
    const delta = Number(token.slice(1));
    return Number.isFinite(delta) ? currentVal + delta : NaN;
  }
  return Number(token);
}

chatInputEl.addEventListener('keydown', (event) => {
  event.stopPropagation();
  if (event.key === 'Escape') {
    closeChat(true);
    return;
  }
  if (event.key === 'Enter') {
    const raw = chatInputEl.value.trim();
    if (raw.startsWith('/tp ')) {
      const parts = raw.slice(4).trim().split(/\s+/);
      const cur = getPlayerBlockCoords();
      const tx = parseCoordToken(parts[0], cur.bx);
      const ty = parseCoordToken(parts[1], cur.by);
      const tz = parseCoordToken(parts[2], cur.bz);
      if (
        parts.length >= 3 &&
        Number.isFinite(tx) &&
        Number.isFinite(ty) &&
        Number.isFinite(tz) &&
        currentWorldData
      ) {
        const clampedX = Math.max(1, Math.min(currentWorldData.size - 2, Math.round(tx)));
        const clampedY = Math.max(1, Math.min(200, Math.round(ty)));
        const clampedZ = Math.max(1, Math.min(currentWorldData.size - 2, Math.round(tz)));
        const wx = clampedX * currentWorldData.blockSize - currentWorldData.halfOffset;
        const wy = clampedY * currentWorldData.blockSize;
        const wz = clampedZ * currentWorldData.blockSize - currentWorldData.halfOffset;
        player.setPosition(wx, wy, wz);
        currentWorldData.updateChunks(wx, wz);
        showChatFeedback(t('tp_success', { x: clampedX, y: clampedY, z: clampedZ }));
        closeChat(true);
      } else {
        showChatFeedback(t('tp_invalid'));
      }
    } else if (raw.length > 0) {
      showChatFeedback(t('tp_invalid'));
    } else {
      closeChat(true);
    }
  }
});

window.addEventListener('keydown', (event) => {
  if (chatBarEl.classList.contains('open')) {
    if (event.code === 'Escape') closeChat(true);
    return;
  }
  if (event.code === 'Escape') {
    if (confirmDeleteModalEl.classList.contains('open')) {
      confirmDeleteCancelBtn.click();
      return;
    }
    if (mapModalEl.classList.contains('open')) {
      toggleMap(false);
      return;
    }
    if (settingsModalEl.classList.contains('open')) {
      settingsBackBtn.click();
      return;
    }
    if (worldsModalEl.classList.contains('open')) {
      worldsBackBtn.click();
      return;
    }
    if (isInventoryOpen) {
      toggleInventory(false);
      return;
    }
    if (!inMainMenu) {
      if (pauseMenuEl.classList.contains('open')) {
        enterWorld();
      } else {
        handleBreakEnd();
        saveActiveWorld();
        touchControls.setInGameplay(false);
        if (player.controls.isLocked) {
          player.unlock();
        }
        pauseMenuEl.classList.add('open');
        updateCrosshair();
      }
    }
    return;
  }

  if (event.code === 'KeyT') {
    if (isPlayingActive()) {
      event.preventDefault();
      openChat();
    }
    return;
  }

  if (event.code === 'KeyM') {
    toggleMap();
    return;
  }

  if (event.code === 'KeyE') {
    toggleInventory();
    return;
  }

  if (event.code.startsWith('Digit')) {
    const num = Number(event.code.replace('Digit', ''));
    if (num >= 1 && num <= 9) {
      inventory.setSelectedSlot(num - 1);
    }
  }
});

window.addEventListener('beforeunload', () => {
  if (!inMainMenu) {
    saveActiveWorld();
  }
});

setInterval(() => {
  if (!inMainMenu && activeWorldRecord) {
    saveActiveWorld();
  }
}, 10000);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  postProcessing.resize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
let waterTickTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const delta = clock.getDelta();
  const elapsed = clock.elapsedTime;
  foliageWindUniforms.uWindTime.value = elapsed;
  player.update(delta);
  touchControls.syncFlyButtons();
  dayNightCycle.update(delta, camera, player.position);

  if (registry.water?.uniforms) {
    registry.water.uniforms.uTime.value = elapsed;
    registry.water.uniforms.uLightDir.value.copy(dayNightCycle.getActiveLightDir());
    registry.water.uniforms.uLightColor.value.copy(dayNightCycle.getActiveLightColor());
  }

  betterClouds.update(
    delta,
    camera.position,
    dayNightCycle.getDayFactor(),
    dayNightCycle.getTwilightMix()
  );
  enhancedFog.update(delta, {
    playerPos: player.position,
    viewDistance: viewDistanceBlocks,
    dayFactor: dayNightCycle.getDayFactor(),
    worldData: currentWorldData,
  });

  if (isInventoryOpen && activeInventoryTab === 'inv') {
    playerPreview.render(delta);
  }
  if (showCoordinates && !inMainMenu && currentWorldData) {
    const { bx, by, bz } = getPlayerBlockCoords();
    const coordStr = `X: ${bx}  Y: ${by}  Z: ${bz}`;
    coordsHudEl.textContent = coordStr;
    coordsHudEl.style.display = 'block';
    mapCoordsLabelEl.textContent = coordStr;
  } else {
    coordsHudEl.style.display = 'none';
  }
  if (mapModalEl.classList.contains('open')) {
    worldMap.render(currentWorldData, player.position, player.getLookAngles().yaw);
  }

  if (currentWorldData) {
    waterTickTimer += delta;
    if (waterTickTimer >= 0.16) {
      waterTickTimer = 0;
      currentWorldData.stepWaterFlow(24);
      currentWorldData.stepLeafDecay(10);
    }

    const chunksChanged = currentWorldData.updateChunks(player.position.x, player.position.z);
    if (chunksChanged) {
      updateShadowFocus();
    }

    if (isPlayingActive() && gameMode !== 'spectator') {
      player.getEyePosition(eyeOrigin);
      camera.getWorldDirection(rayDir);
      targetBlock = currentWorldData.raycastBlock(eyeOrigin, rayDir, 5 * blockSize);
      if (targetBlock) {
        highlightBox.position.set(
          targetBlock.bx * blockSize - currentWorldData.halfOffset,
          (targetBlock.by + 0.5) * blockSize,
          targetBlock.bz * blockSize - currentWorldData.halfOffset
        );
        highlightBox.visible = true;
      } else {
        highlightBox.visible = false;
      }
    } else {
      targetBlock = null;
      highlightBox.visible = false;
    }

    // Progresso de quebra no modo Sobrevivência
    if (isMining && gameMode === 'survival' && isPlayingActive() && targetBlock) {
      const key = `${targetBlock.bx},${targetBlock.by},${targetBlock.bz}`;
      if (key !== miningTargetKey) {
        miningTargetKey = key;
        miningProgress = 0;
      }

      const blockType = currentWorldData.getBlockType(
        targetBlock.bx,
        targetBlock.by,
        targetBlock.bz
      );
      const breakDuration = BREAK_TIMES[blockType] ?? 1.2;
      miningProgress += delta / breakDuration;

      swingCooldown -= delta;
      if (swingCooldown <= 0) {
        player.triggerSwing();
        swingCooldown = 0.24;
      }

      if (miningProgress >= 1) {
        breakBlockAt(targetBlock);
        miningProgress = 0;
        miningTargetKey = null;
        destroyOverlay.hide();
      } else {
        destroyOverlay.update(targetBlock, currentWorldData.halfOffset, miningProgress, blockType);
      }
    } else {
      miningProgress = 0;
      miningTargetKey = null;
      destroyOverlay.hide();
    }

    itemDrops.update(delta, player.position, currentWorldData, (itemId, amount) => {
      return inventory.addItem(itemId, amount);
    });
    leafParticles.update(delta, player.position, currentWorldData);
  }

  postProcessing.render();
}

animate();
