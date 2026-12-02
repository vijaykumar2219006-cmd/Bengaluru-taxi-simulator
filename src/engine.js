import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

export const isMobile =
  matchMedia('(pointer: coarse)').matches ||
  /Android|iPhone|iPad|iPod|Mobile|Opera Mini/i.test(navigator.userAgent);

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  return renderer;
}

/**
 * Post-processing chain: scene -> bloom (high tier only) -> tone map/colour -> SMAA.
 * The composer is skipped entirely on the low tier so phones keep a direct render path.
 */
export function createPostFX(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    samples: isMobile ? 0 : 2,
  });

  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(size.x, size.y),
    0.2,  // strength
    0.6,  // radius
    1.35  // threshold - only genuine highlights (sun, lamps, headlights) bloom
  );
  composer.addPass(bloom);

  composer.addPass(new OutputPass());

  const smaa = new SMAAPass(size.x, size.y);
  composer.addPass(smaa);

  const post = { composer, bloom, smaa, enabled: true };
  composer.setSize(window.innerWidth, window.innerHeight);

  addEventListener('resize', () => {
    composer.setSize(window.innerWidth, window.innerHeight);
  });

  return post;
}

/** Quality presets shared by the in-game graphics menu and the automatic FPS fallback. */
export function applyQuality(post, q) {
  if (!post) return;
  post.enabled = q >= 1;
  post.bloom.enabled = q >= 2;
  post.smaa.enabled = q >= 1;
}

export function renderFrame(renderer, post, scene, camera) {
  if (post && post.enabled) post.composer.render();
  else renderer.render(scene, camera);
}
