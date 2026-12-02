import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';

const texLoader = new THREE.TextureLoader();
const MAX_ANISO = 8;

function prepare(texture, srgb, repeatX, repeatY) {
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.anisotropy = MAX_ANISO;
  return texture;
}

function loadTexture(url, srgb, repeatX, repeatY) {
  return new Promise((resolve, reject) => {
    texLoader.load(
      url,
      (t) => resolve(prepare(t, srgb, repeatX, repeatY)),
      undefined,
      () => reject(new Error('Failed to load ' + url))
    );
  });
}

/** Loads a Poly Haven style PBR set: diffuse (sRGB), normal (linear), ARM (linear). */
export async function loadPBRSet(baseUrl, repeatX = 1, repeatY = 1) {
  const [diffuse, normal, arm] = await Promise.all([
    loadTexture(`${baseUrl}/diff.jpg`, true, repeatX, repeatY),
    loadTexture(`${baseUrl}/nor.jpg`, false, repeatX, repeatY),
    loadTexture(`${baseUrl}/arm.jpg`, false, repeatX, repeatY),
  ]);
  return { diffuse, normal, arm };
}

/** Loads an equirectangular HDR and prefilters it into an environment map. */
export function loadHDR(renderer, url) {
  return new Promise((resolve, reject) => {
    new HDRLoader().load(
      url,
      (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        const pmrem = new THREE.PMREMGenerator(renderer);
        const target = pmrem.fromEquirectangular(texture);
        texture.dispose();
        pmrem.dispose();
        resolve(target.texture);
      },
      undefined,
      () => reject(new Error('Failed to load ' + url))
    );
  });
}
