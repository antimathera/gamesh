/**
 * Renderizador 2D do mapa explorado (chunks já carregados pelo jogador),
 * com zoom, arraste e marcador de posição/direção do player.
 */
export function createWorldMapViewer(canvas) {
  const ctx = canvas.getContext('2d');
  const CHUNK_SIZE = 16;
  const chunkTileCache = new Map();

  let zoom = 1.6;
  let offsetX = 0;
  let offsetZ = 0;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let currentWorldData = null;

  function getOrBuildChunkTile(cx, cz) {
    const key = `${cx},${cz}`;
    if (chunkTileCache.has(key)) return chunkTileCache.get(key);

    const tile = document.createElement('canvas');
    tile.width = CHUNK_SIZE;
    tile.height = CHUNK_SIZE;
    const tCtx = tile.getContext('2d');
    const startX = cx * CHUNK_SIZE;
    const startZ = cz * CHUNK_SIZE;

    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      for (let lx = 0; lx < CHUNK_SIZE; lx++) {
        const col = currentWorldData.sampleMapPixel(startX + lx, startZ + lz);
        if (col) {
          tCtx.fillStyle = col;
          tCtx.fillRect(lx, lz, 1, 1);
        }
      }
    }
    chunkTileCache.set(key, tile);
    return tile;
  }

  function clearCache() {
    chunkTileCache.clear();
  }

  function centerOnPlayer(playerPos, worldData) {
    if (!worldData || !playerPos) return;
    const bx = Math.floor((playerPos.x + worldData.halfOffset) / worldData.blockSize + 0.5);
    const bz = Math.floor((playerPos.z + worldData.halfOffset) / worldData.blockSize + 0.5);
    offsetX = bx;
    offsetZ = bz;
  }

  function adjustZoom(factor) {
    zoom = Math.max(0.25, Math.min(6, zoom * factor));
  }

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => {
    dragging = false;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    offsetX -= dx / zoom;
    offsetZ -= dy / zoom;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      adjustZoom(e.deltaY < 0 ? 1.15 : 0.87);
    },
    { passive: false }
  );

  function render(worldData, playerPos, playerYaw) {
    if (!worldData) return;
    currentWorldData = worldData;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, w, h);

    ctx.imageSmoothingEnabled = false;
    const explored = worldData.getExploredChunks();
    const tilePx = CHUNK_SIZE * zoom;

    for (const key of explored) {
      const [cxStr, czStr] = key.split(',');
      const cx = Number(cxStr);
      const cz = Number(czStr);
      const sx = w * 0.5 + (cx * CHUNK_SIZE - offsetX) * zoom;
      const sy = h * 0.5 + (cz * CHUNK_SIZE - offsetZ) * zoom;

      if (sx + tilePx < 0 || sy + tilePx < 0 || sx > w || sy > h) continue;
      const tile = getOrBuildChunkTile(cx, cz);
      ctx.drawImage(tile, sx, sy, tilePx + 0.5, tilePx + 0.5);
    }

    // Marcador do jogador
    if (playerPos) {
      const bx = (playerPos.x + worldData.halfOffset) / worldData.blockSize + 0.5;
      const bz = (playerPos.z + worldData.halfOffset) / worldData.blockSize + 0.5;
      const px = w * 0.5 + (bx - offsetX) * zoom;
      const pz = h * 0.5 + (bz - offsetZ) * zoom;

      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-playerYaw);
      ctx.fillStyle = '#f8d838';
      ctx.strokeStyle = '#0a0a0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-6, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  return {
    clearCache,
    centerOnPlayer,
    adjustZoom,
    render,
  };
}
