export const foliageWindUniforms = {
  uWindTime: { value: 0 },
  uWindEnabled: { value: 1.0 },
};

/**
 * Injeta movimento de vento estilo Vibrant Visuals (Raiden Visuals)
 * nos vértices de folhas e gramas/plantas, mantendo a base das plantas fixa no chão.
 */
export function applyFoliageWindShader(material, { mode = 'leaf', blockSize = 16 } = {}) {
  if (!material || material.userData?.hasFoliageWind) return;
  material.userData.hasFoliageWind = true;
  material.customProgramCacheKey = () => `foliage_wind_${mode}`;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = foliageWindUniforms.uWindTime;
    shader.uniforms.uWindEnabled = foliageWindUniforms.uWindEnabled;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uWindEnabled;`
      )
      .replace(
        '#include <begin_vertex>',
        mode === 'plant'
          ? `#include <begin_vertex>
            if (uWindEnabled > 0.5) {
              vec4 wPos = vec4(transformed, 1.0);
              #ifdef USE_INSTANCING
                wPos = instanceMatrix * wPos;
              #endif
              wPos = modelMatrix * wPos;
              float hWeight = clamp(position.y / ${blockSize.toFixed(1)}, 0.0, 2.0);
              float phase = wPos.x * 0.14 + wPos.z * 0.11 + wPos.y * 0.05;
              float gust = sin(uWindTime * 2.2 + phase) * 0.65 + sin(uWindTime * 4.1 + phase * 1.9) * 0.35;
              float amp = ${(blockSize * 0.095).toFixed(4)} * hWeight * uWindEnabled;
              transformed.x += gust * amp;
              transformed.z += cos(uWindTime * 1.85 + phase * 1.3) * amp * 0.7;
            }`
          : `#include <begin_vertex>
            if (uWindEnabled > 0.5) {
              vec4 wPos = modelMatrix * vec4(transformed, 1.0);
              float phase = wPos.x * 0.13 + wPos.y * 0.17 + wPos.z * 0.11;
              float sway = sin(uWindTime * 1.9 + phase) * 0.65 + sin(uWindTime * 3.4 + phase * 1.7) * 0.35;
              float amp = ${(blockSize * 0.04).toFixed(4)} * uWindEnabled;
              transformed.x += sway * amp;
              transformed.y += cos(uWindTime * 1.6 + phase * 1.2) * amp * 0.45;
              transformed.z += sin(uWindTime * 1.5 + phase * 1.4) * amp * 0.8;
            }`
      );
  };
  material.needsUpdate = true;
}
