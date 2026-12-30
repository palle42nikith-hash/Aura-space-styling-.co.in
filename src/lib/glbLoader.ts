import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const MAX_GLB_BYTES = 60 * 1024 * 1024; // 60 MB browser safety limit

export interface NormalizedGlbResult {
  group: THREE.Group;
  triangleCount: number;
  meshCount: number;
}

/**
 * Safely dispose geometries, materials, and textures attached to an Object3D tree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        // Dispose any embedded texture maps
        const rec = mat as unknown as Record<string, unknown>;
        for (const key of [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'emissiveMap',
          'aoMap',
          'bumpMap',
          'alphaMap',
        ]) {
          const tex = rec[key];
          if (tex instanceof THREE.Texture) tex.dispose();
        }
        mat.dispose();
      }
    }
  });
}

/**
 * Parse a user-selected local .glb / .gltf File entirely client-side (zero external upload),
 * normalize its scale and pivot to match the 3D showroom center stage, and configure shadows/PBR.
 */
export async function parseGlbFileToShowroomGroup(
  file: File,
  maxAnisotropy = 4,
  targetHeight = 1.48
): Promise<NormalizedGlbResult> {
  const lower = file.name.toLowerCase();
  if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
    throw new Error('Please select a valid .glb or .gltf 3D model file.');
  }
  if (file.size > MAX_GLB_BYTES) {
    throw new Error('Model file is too large (max 60 MB). Try exporting a lighter mesh.');
  }

  const buffer = await file.arrayBuffer();
  const loader = new GLTFLoader();

  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(
      buffer,
      '',
      (result) => resolve(result),
      (err) => reject(err instanceof Error ? err : new Error('Could not parse 3D model file.'))
    );
  });

  const model = gltf.scene;
  let meshCount = 0;
  let triangleCount = 0;

  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    meshCount += 1;
    const geo = child.geometry;
    if (geo) {
      if (geo.index) {
        triangleCount += Math.round(geo.index.count / 3);
      } else if (geo.attributes?.position) {
        triangleCount += Math.round(geo.attributes.position.count / 3);
      }
    }
    child.castShadow = true;
    child.receiveShadow = true;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
        mat.envMapIntensity = 0.65;
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.anisotropy = maxAnisotropy;
        }
        if (mat.normalMap) mat.normalMap.anisotropy = maxAnisotropy;
        if (mat.roughnessMap) mat.roughnessMap.anisotropy = maxAnisotropy;
        mat.needsUpdate = true;
      }
    }
  });

  // Normalize bounding box to center neatly at (0, 0, 0) inside teePivot
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetHeight / maxDim;

  const wrapper = new THREE.Group();
  model.position.set(-center.x, -center.y, -center.z);
  wrapper.add(model);
  wrapper.scale.setScalar(scale);

  return { group: wrapper, triangleCount, meshCount };
}
