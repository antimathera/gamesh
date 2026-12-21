import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Shader de Color Grading inspirado em assets/Dreamy-Visuals/color_grading/color_grading.json
 * (contraste ~1.14, saturação ~1.12, realces quentes e sombras equilibradas).
 */
const DreamyColorGradingShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: 1.12 },
    uSaturation: { value: 1.12 },
    uWarmth: { value: 0.04 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Contraste suave centrado em 0.5
      col = (col - 0.5) * uContrast + 0.5;

      // Saturação preservando luminância
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);

      // Balanço sutil Dreamy: sombras levemente frias, realces quentes
      float highlightMask = smoothstep(0.45, 0.95, luma);
      col += vec3(uWarmth, uWarmth * 0.45, -uWarmth * 0.35) * highlightMask;
      col += vec3(-0.008, -0.004, 0.01) * (1.0 - highlightMask);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
    }
  `,
};

/**
 * Pipeline de pós-processamento Dreamy (EffectComposer + UnrealBloomPass + Color Grading).
 */
export function createPostProcessing(renderer, scene, camera) {
  const width = window.innerWidth;
  const height = window.innerHeight;

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.22, 0.55, 0.86);
  composer.addPass(bloomPass);

  const gradingPass = new ShaderPass(DreamyColorGradingShader);
  composer.addPass(gradingPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let mode = 'medium'; // 'low' | 'medium' | 'high'

  function setQuality(nextMode) {
    mode = nextMode;
    if (mode === 'low') {
      bloomPass.enabled = false;
      gradingPass.enabled = false;
    } else if (mode === 'medium') {
      bloomPass.enabled = false;
      gradingPass.enabled = true;
    } else {
      bloomPass.enabled = true;
      gradingPass.enabled = true;
    }
  }

  function resize(w, h) {
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }

  function render() {
    if (mode === 'low') {
      renderer.render(scene, camera);
    } else {
      composer.render();
    }
  }

  setQuality('medium');

  return {
    setQuality,
    resize,
    render,
  };
}
