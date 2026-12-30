import * as THREE from 'three';
import {
  ArtworkLayout,
  ArtworkMotif,
  GARMENT_COLOR_HEX,
  GarmentColor,
  PrintZoneBounds,
} from '../types';
import { renderArtworkDataUrl } from './artworkRenderer';

/**
 * Matte 260 GSM Cotton Base material (soft fuzz, zero plastic gloss).
 */
export function createFabricMaterial(
  baseGarmentColor: THREE.ColorRepresentation,
  bumpMap?: THREE.Texture
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: baseGarmentColor,
    roughness: 0.92,
    metalness: 0.04,
    sheen: 0.9,
    sheenColor: new THREE.Color(0xe6e2da),
    clearcoat: 0.0,
    bumpMap,
    bumpScale: 0.0045,
    side: THREE.DoubleSide,
  });
}

/**
 * True alpha-cutout screenprint ink relief material sharing the real cotton normal/roughness maps
 * so the ink stays matte, sinks directly into the fabric folds, and never looks glossy or boxy.
 */
export function createPrintMaterial(
  graphicTexture: THREE.Texture | null = null,
  cottonNormalMap?: THREE.Texture,
  cottonRoughnessMap?: THREE.Texture
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    map: graphicTexture ?? undefined,
    transparent: true,
    alphaTest: 0.1,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
    normalMap: cottonNormalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: cottonRoughnessMap,
    roughness: 0.86,
    metalness: 0.12,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xffffff),
    clearcoat: 0.08,
    clearcoatRoughness: 0.58,
    side: THREE.FrontSide,
  });
}

export function resolveClothHex(color: GarmentColor): number {
  return color === 'obsidian' ? 0x141414 : new THREE.Color(GARMENT_COLOR_HEX[color].clothHex).getHex();
}

/**
 * Dark charcoal matte studio / concrete environment materials.
 */
export function createRoomMaterials() {
  return {
    walls: new THREE.MeshStandardMaterial({
      color: 0x131316,
      roughness: 0.92,
      metalness: 0.04,
    }),
    floor: new THREE.MeshStandardMaterial({
      color: 0x0e0e11,
      roughness: 0.65,
      metalness: 0.12,
    }),
    racks: new THREE.MeshStandardMaterial({
      color: 0x1a1a1d,
      metalness: 0.78,
      roughness: 0.28,
    }),
    mirror: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 1.0,
      roughness: 0.0,
      clearcoat: 1.0,
    }),
  };
}

/**
 * Moody High-Contrast Studio Lighting Rig:
 * Soft overhead-left directional key light + cool & warm shoulder rim lights
 * separating the deep obsidian charcoal (#141414) garment crisply from the matte concrete backdrop.
 */
export function createShowroomLights(scene: THREE.Scene, isSoftwareGl: boolean) {
  // Primary overhead-left directional key light sculpting folds and under-sleeve depth
  const warmLight = new THREE.SpotLight(0xfff4e4, 2.05);
  warmLight.position.set(-2.35, 3.85, 3.1);
  warmLight.angle = Math.PI / 3.0;
  warmLight.penumbra = 0.78;
  warmLight.decay = 0.24;
  warmLight.castShadow = !isSoftwareGl;
  warmLight.shadow.mapSize.width = 1024;
  warmLight.shadow.mapSize.height = 1024;
  warmLight.shadow.bias = -0.0005;
  warmLight.shadow.normalBias = 0.02;
  warmLight.target.position.set(0, 1.48, 0);
  scene.add(warmLight.target);
  scene.add(warmLight);

  // Subtle right shoulder rim light separating the dark charcoal silhouette from the studio wall
  const rimLight = new THREE.PointLight(0xc2daf4, 1.35, 12);
  rimLight.position.set(2.25, 2.35, -1.75);
  rimLight.decay = 0.34;
  scene.add(rimLight);

  // Subtle warm left rim accent catching the opposite dropped shoulder
  const backWarmRim = new THREE.PointLight(0xe4bc80, 0.85, 10);
  backWarmRim.position.set(-2.35, 2.25, -1.65);
  backWarmRim.decay = 0.36;
  scene.add(backWarmRim);

  // Balanced low-level studio fill so dark #141414 cotton stays rich obsidian, never milky grey
  const hemiLight = new THREE.HemisphereLight(0xc8ced8, 0x101012, 0.42);
  scene.add(hemiLight);

  return { warmLight, rimLight, backWarmRim, hemiLight };
}

/**
 * Generates a dark charcoal matte concrete studio backdrop texture with soft overhead-left vignette.
 */
export function createConcreteBackdropTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#1d1d20';
  ctx.fillRect(0, 0, size, size);

  // Subtle organic matte concrete mineral mottling
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const macro =
        Math.sin(x * 0.022) * Math.cos(y * 0.019) * 4.8 +
        Math.sin((x + y) * 0.043) * 3.2 +
        Math.cos((x - y) * 0.014) * 2.8;
      const grain = (rand() - 0.5) * 6.5;
      const base = Math.max(16, Math.min(44, 30 + macro + grain));
      d[idx] = base;
      d[idx + 1] = base;
      d[idx + 2] = base + 2;
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgData, 0, 0);

  // Soft overhead-left studio falloff + moody outer dark vignette
  const vignette = ctx.createRadialGradient(
    size * 0.44,
    size * 0.34,
    size * 0.06,
    size * 0.5,
    size * 0.48,
    size * 0.66
  );
  vignette.addColorStop(0, 'rgba(255,248,236,0.12)');
  vignette.addColorStop(0.45, 'rgba(255,255,255,0.02)');
  vignette.addColorStop(0.75, 'rgba(0,0,0,0.34)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft grounded ambient occlusion shadow placed beneath the bottom hem.
 */
export function createSoftHemShadowTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 6, w * 0.5, h * 0.5, w * 0.46);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.45, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.scale(1, h / w);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(w * 0.5, w * 0.5, w * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return new THREE.CanvasTexture(c);
}

// ─── PHOTOREALISTIC GARMENT PHOTO ANALYSIS (CUTOUT + SOBEL NORMAL + ROUGHNESS) ───

interface PhotorealGarmentMaps {
  width: number;
  height: number;
  sourceCanvas: HTMLCanvasElement;
  alphaMask: Uint8Array;
  foldShade: Float32Array;
  depthMap: Float32Array;
  normalTex: THREE.CanvasTexture;
  roughnessTex: THREE.CanvasTexture;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

const garmentMapsCache = new Map<'front' | 'back', Promise<PhotorealGarmentMaps | null>>();

function loadHtmlImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Flood-fills the dark studio backdrop strictly from the 4 corners of the blank tee photo
 * so internal dark charcoal cotton pixels remain 100% intact while generating true Sobel
 * crease normals, matte roughness variation, and a smooth volumetric depth profile.
 */
function loadPhotorealGarmentMaps(side: 'front' | 'back'): Promise<PhotorealGarmentMaps | null> {
  const existing = garmentMapsCache.get(side);
  if (existing) return existing;

  const task = (async (): Promise<PhotorealGarmentMaps | null> => {
    const src = side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
    const img = await loadHtmlImage(src);
    if (!img) return null;

    const w = 640;
    const h = 853; // 3:4 exact aspect ratio of our studio blank tee photos
    const sourceCanvas = document.createElement('canvas');
    sourceCanvas.width = w;
    sourceCanvas.height = h;
    const ctx = sourceCanvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const px = imgData.data;

    const total = w * h;
    const luma = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const k = i * 4;
      luma[i] = 0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2];
    }

    // Measure corner backdrop luminance robustly
    const cornerSamples: number[] = [];
    for (let y = 0; y < 24; y += 2) {
      for (let x = 0; x < 24; x += 2) {
        cornerSamples.push(luma[y * w + x]);
        cornerSamples.push(luma[y * w + (w - 1 - x)]);
        cornerSamples.push(luma[(h - 1 - y) * w + x]);
        cornerSamples.push(luma[(h - 1 - y) * w + (w - 1 - x)]);
      }
    }
    cornerSamples.sort((a, b) => a - b);
    const bgLuma = cornerSamples[Math.floor(cornerSamples.length * 0.5)] || 10;
    const bgCutoff = bgLuma + 8.5;

    // BFS flood fill from outer border to mark ONLY exterior studio backdrop
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    const enqueue = (idx: number) => {
      if (isBg[idx]) return;
      if (luma[idx] <= bgCutoff) {
        isBg[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < w; x++) {
      enqueue(x);
      enqueue((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      enqueue(y * w);
      enqueue(y * w + (w - 1));
    }

    while (head < tail) {
      const curr = queue[head++];
      const x = curr % w;
      const y = (curr - x) / w;
      if (x > 0) enqueue(curr - 1);
      if (x < w - 1) enqueue(curr + 1);
      if (y > 0) enqueue(curr - w);
      if (y < h - 1) enqueue(curr + w);
    }

    // Build softly anti-aliased alpha mask & compute tight shirt bounding box
    const alphaMask = new Uint8Array(total);
    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let sumInsideLuma = 0;
    let countInside = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (isBg[i]) {
          alphaMask[i] = 0;
        } else {
          // Soft 1px feather if adjacent to exterior backdrop
          const nearBg =
            (x > 0 && isBg[i - 1]) ||
            (x < w - 1 && isBg[i + 1]) ||
            (y > 0 && isBg[i - w]) ||
            (y < h - 1 && isBg[i + w]);
          alphaMask[i] = nearBg ? 175 : 255;
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
          sumInsideLuma += luma[i];
          countInside++;
        }
      }
    }

    // Fallback safe bounds if something unusual happened
    if (countInside < 1000) {
      minX = 24;
      minY = 140;
      maxX = w - 24;
      maxY = h - 120;
    }

    const avgLuma = countInside > 0 ? sumInsideLuma / countInside : 32;

    // Normalized fold shading array (multiplied softly into printed ink so creases pass naturally across graphics)
    const foldShade = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const ratio = avgLuma > 1 ? luma[i] / avgLuma : 1;
      foldShade[i] = THREE.MathUtils.clamp(0.82 + (ratio - 1) * 0.36 + 0.18 * Math.min(1, ratio), 0.78, 1.12);
    }

    // Compute approximate signed horizontal/vertical distance inside shirt for solid 260 GSM pillowing
    const depthGridW = 64;
    const depthGridH = 85;
    const depthSmall = new Float32Array(depthGridW * depthGridH);
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    for (let gy = 0; gy < depthGridH; gy++) {
      const sy = Math.min(h - 1, Math.round((gy / (depthGridH - 1)) * (h - 1)));
      let rowMinX = -1;
      let rowMaxX = -1;
      for (let x = 0; x < w; x++) {
        if (alphaMask[sy * w + x] > 100) {
          if (rowMinX === -1) rowMinX = x;
          rowMaxX = x;
        }
      }
      for (let gx = 0; gx < depthGridW; gx++) {
        const sx = Math.min(w - 1, Math.round((gx / (depthGridW - 1)) * (w - 1)));
        if (rowMinX === -1 || sx <= rowMinX || sx >= rowMaxX) {
          depthSmall[gy * depthGridW + gx] = 0;
          continue;
        }
        const tRow = (sx - rowMinX) / Math.max(1, rowMaxX - rowMinX);
        const horizProfile = Math.sin(Math.PI * tRow);
        const vNorm = Math.max(0, Math.min(1, (sy - minY) / spanY));
        const vertProfile = Math.sin(Math.PI * Math.pow(vNorm, 0.92));
        const distFromCenterX = Math.abs(sx - (minX + spanX * 0.5)) / (spanX * 0.5);
        const torsoWeight = THREE.MathUtils.clamp(1.2 - distFromCenterX * 0.52, 0.48, 1.0);
        const creaseBump = (foldShade[sy * w + sx] - 0.96) * 0.16;
        depthSmall[gy * depthGridW + gx] = THREE.MathUtils.clamp(
          Math.pow(horizProfile, 0.42) * Math.pow(vertProfile, 0.36) * torsoWeight + creaseBump * horizProfile,
          0,
          1
        );
      }
    }

    // Build Sobel 3x3 normal map & matte cotton roughness map directly from real photo folds
    const normalCanvas = document.createElement('canvas');
    normalCanvas.width = w;
    normalCanvas.height = h;
    const nCtx = normalCanvas.getContext('2d')!;
    const nImg = nCtx.createImageData(w, h);
    const nd = nImg.data;

    const roughCanvas = document.createElement('canvas');
    roughCanvas.width = w;
    roughCanvas.height = h;
    const rCtx = roughCanvas.getContext('2d')!;
    const rImg = rCtx.createImageData(w, h);
    const rd = rImg.data;

    const strength = 2.6;
    for (let y = 0; y < h; y++) {
      const ym = Math.max(0, y - 1);
      const yp = Math.min(h - 1, y + 1);
      for (let x = 0; x < w; x++) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(w - 1, x + 1);

        const tl = luma[ym * w + xm];
        const tc = luma[ym * w + x];
        const tr = luma[ym * w + xp];
        const ml = luma[y * w + xm];
        const mr = luma[y * w + xp];
        const bl = luma[yp * w + xm];
        const bc = luma[yp * w + x];
        const br = luma[yp * w + xp];

        const dx = ((tr + 2 * mr + br) - (tl + 2 * ml + bl)) / 255;
        const dy = ((bl + 2 * bc + br) - (tl + 2 * tc + tr)) / 255;

        // Subtle cotton jersey knit micro-grain layered into the normal map
        const weave = ((x + y) % 4 === 0 ? 0.05 : -0.05) + (Math.sin(x * 1.45) * 0.03);
        const nx = -(dx * strength + weave);
        const ny = dy * strength;
        const nz = 1.0;
        const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);

        const k = (y * w + x) * 4;
        nd[k] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
        nd[k + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
        nd[k + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
        nd[k + 3] = 255;

        // Matte cotton roughness map: creases darker/rougher (0.97), ridges softer brushed sheen (0.85)
        const rVal = Math.round(
          THREE.MathUtils.clamp(247 - ((luma[y * w + x] - avgLuma) / Math.max(12, avgLuma)) * 22, 214, 252)
        );
        rd[k] = rVal;
        rd[k + 1] = rVal;
        rd[k + 2] = rVal;
        rd[k + 3] = 255;
      }
    }
    nCtx.putImageData(nImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);

    const normalTex = new THREE.CanvasTexture(normalCanvas);
    normalTex.colorSpace = THREE.NoColorSpace;
    const roughnessTex = new THREE.CanvasTexture(roughCanvas);
    roughnessTex.colorSpace = THREE.NoColorSpace;

    return {
      width: w,
      height: h,
      sourceCanvas,
      alphaMask,
      foldShade,
      depthMap: depthSmall,
      normalTex,
      roughnessTex,
      bounds: { minX, minY, maxX, maxY },
    };
  })();

  garmentMapsCache.set(side, task);
  return task;
}

function sampleDepthMap(maps: PhotorealGarmentMaps, u: number, v: number): number {
  const gw = 64;
  const gh = 85;
  const fx = THREE.MathUtils.clamp(u, 0, 1) * (gw - 1);
  const fy = THREE.MathUtils.clamp(1 - v, 0, 1) * (gh - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(gw - 1, x0 + 1);
  const y1 = Math.min(gh - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const d00 = maps.depthMap[y0 * gw + x0];
  const d10 = maps.depthMap[y0 * gw + x1];
  const d01 = maps.depthMap[y1 * gw + x0];
  const d11 = maps.depthMap[y1 * gw + x1];
  const dx0 = d00 + (d10 - d00) * tx;
  const dx1 = d01 + (d11 - d01) * tx;
  return dx0 + (dx1 - dx0) * ty;
}

/**
 * Builds a volumetric sculpted garment sheet directly aligned to the studio blank tee photo.
 * Front and back gently curve toward zero thickness around the silhouette perimeter for seamless 360° spin.
 */
function buildPhotoDrapedSideGeometry(
  side: 'front' | 'back',
  maps: PhotorealGarmentMaps,
  segX = 48,
  segY = 56
): THREE.BufferGeometry {
  const worldW = 1.48;
  const worldH = worldW * (maps.height / maps.width);
  const maxDepth = side === 'front' ? 0.118 : 0.106;
  const dir = side === 'front' ? 1 : -1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY;
    const py = (v - 0.5) * worldH;
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      // Front faces +Z (left->right = -X->+X), Back faces -Z (left->right from -Z = +X->-X)
      const u = tx;
      const px = (tx - 0.5) * worldW * dir;
      const d = sampleDepthMap(maps, u, v);
      // Taper cleanly to z = 0 around perimeter so front & back close seamlessly at 90° spin
      const pz = dir * d * maxDepth;

      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * (segX + 1) + ix;
      const b = a + 1;
      const c = (iy + 1) * (segX + 1) + ix;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ─── TRUE TRANSPARENT ALPHA CUTOUT EXTRACTOR ───

export interface ExtractedPrintResult {
  url: string;
  aspect: number;
  hasNativeAlpha: boolean;
}

const extractedPrintCache = new Map<string, ExtractedPrintResult>();
const photoPrintCache = new Map<string, string>();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function medianChannel(values: number[]): number {
  if (values.length === 0) return 14;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * Extracts a TRUE transparent alpha-cutout ink PNG from:
 *  1. An already-transparent PNG (Design Lab export, uploaded cutout PNG)
 *  2. An isolated graphic on pure flat black/white (e.g. Karna // Solar Warrior) — preserving 100% of header/footer typography!
 *  3. An opaque studio t-shirt photograph — cropping inside torso and knocking out the exact sampled cotton color
 */
export function extractTransparentPrintFromUrl(
  srcUrl: string,
  side: 'front' | 'back',
  tintFilter?: string,
  isIsolatedGraphic = false
): Promise<ExtractedPrintResult> {
  const cleanFilter = tintFilter && tintFilter !== 'none' ? tintFilter : '';
  const key = `${srcUrl}::${side}::${cleanFilter}::${isIsolatedGraphic ? 'iso' : 'photo'}`;
  const cached = extractedPrintCache.get(key);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (!natW || !natH) {
          resolve({ url: srcUrl, aspect: 1, hasNativeAlpha: false });
          return;
        }

        // Check native alpha transparency first
        const probe = document.createElement('canvas');
        probe.width = 64;
        probe.height = 64;
        const pCtx = probe.getContext('2d');
        let nativeTransparentPixels = 0;
        let borderSamples = 0;
        if (pCtx) {
          pCtx.drawImage(img, 0, 0, 64, 64);
          const pd = pCtx.getImageData(0, 0, 64, 64).data;
          for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
              if (x < 4 || x >= 60 || y < 4 || y >= 60) {
                borderSamples++;
                if (pd[(y * 64 + x) * 4 + 3] < 200) nativeTransparentPixels++;
              }
            }
          }
        }
        const hasNativeAlpha = borderSamples > 0 && nativeTransparentPixels / borderSamples > 0.25;

        if (hasNativeAlpha) {
          const maxDim = 900;
          const s = Math.min(1, maxDim / Math.max(natW, natH));
          const cw = Math.max(1, Math.round(natW * s));
          const ch = Math.max(1, Math.round(natH * s));
          const c = document.createElement('canvas');
          c.width = cw;
          c.height = ch;
          const ctx = c.getContext('2d');
          if (!ctx) {
            resolve({ url: srcUrl, aspect: natW / natH, hasNativeAlpha: true });
            return;
          }
          if (cleanFilter) ctx.filter = cleanFilter;
          ctx.drawImage(img, 0, 0, cw, ch);
          const data = ctx.getImageData(0, 0, cw, ch).data;
          let minX = cw;
          let minY = ch;
          let maxX = -1;
          let maxY = -1;
          for (let y = 0; y < ch; y++) {
            for (let x = 0; x < cw; x++) {
              if (data[(y * cw + x) * 4 + 3] > 28) {
                if (x < minX) minX = x;
                if (y < minY) minY = y;
                if (x > maxX) maxX = x;
                if (y > maxY) maxY = y;
              }
            }
          }
          if (maxX > minX + 4 && maxY > minY + 4) {
            const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.03);
            const tx0 = Math.max(0, minX - pad);
            const ty0 = Math.max(0, minY - pad);
            const tw = Math.min(cw - tx0, maxX - minX + 1 + pad * 2);
            const th = Math.min(ch - ty0, maxY - minY + 1 + pad * 2);
            const trimmed = document.createElement('canvas');
            trimmed.width = tw;
            trimmed.height = th;
            trimmed.getContext('2d')?.drawImage(c, tx0, ty0, tw, th, 0, 0, tw, th);
            const result = { url: trimmed.toDataURL('image/png'), aspect: tw / th, hasNativeAlpha: true };
            extractedPrintCache.set(key, result);
            resolve(result);
            return;
          }
          const result = { url: c.toDataURL('image/png'), aspect: natW / natH, hasNativeAlpha: true };
          extractedPrintCache.set(key, result);
          resolve(result);
          return;
        }

        // For isolated artwork (like Karna // Solar Warrior), use the FULL image so zero header/footer text is cropped!
        const sx = isIsolatedGraphic ? 0 : natW * 0.22;
        const sy = isIsolatedGraphic ? 0 : natH * (side === 'back' ? 0.21 : 0.24);
        const sw = isIsolatedGraphic ? natW : natW * 0.56;
        const sh = isIsolatedGraphic ? natH : natH * (side === 'back' ? 0.51 : 0.48);

        const workW = isIsolatedGraphic ? 680 : 560;
        const workH = Math.round(workW * (sh / sw));
        const canvas = document.createElement('canvas');
        canvas.width = workW;
        canvas.height = workH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ url: srcUrl, aspect: sw / sh, hasNativeAlpha: false });
          return;
        }

        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, workW, workH);
        const imgData = ctx.getImageData(0, 0, workW, workH);
        const px = imgData.data;

        // Sample background color cleanly from border corners
        const rs: number[] = [];
        const gs: number[] = [];
        const bs: number[] = [];
        const stripX = Math.max(8, Math.round(workW * 0.08));
        const stripY = Math.max(8, Math.round(workH * 0.06));
        for (let y = 0; y < workH; y += 2) {
          for (let x = 0; x < workW; x += 2) {
            const inCorner =
              (x < stripX || x >= workW - stripX) && (y < stripY || y >= workH - stripY);
            const inEdge = x < 8 || x >= workW - 8 || y < 8 || y >= workH - 8;
            if (inCorner || inEdge) {
              const idx = (y * workW + x) * 4;
              rs.push(px[idx]);
              gs.push(px[idx + 1]);
              bs.push(px[idx + 2]);
            }
          }
        }

        const bgR = medianChannel(rs);
        const bgG = medianChannel(gs);
        const bgB = medianChannel(bs);

        let distSum = 0;
        let distSqSum = 0;
        for (let i = 0; i < rs.length; i++) {
          const dr = rs[i] - bgR;
          const dg = gs[i] - bgG;
          const db = bs[i] - bgB;
          const d = Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);
          distSum += d;
          distSqSum += d * d;
        }
        const meanD = rs.length ? distSum / rs.length : 6;
        const stdD = rs.length ? Math.sqrt(Math.max(0, distSqSum / rs.length - meanD * meanD)) : 5;
        const bgLuma = 0.299 * bgR + 0.587 * bgG + 0.114 * bgB;
        const isLightCotton = bgLuma > 165;

        // Isolated artwork on pure black needs a crisp, tight knockout so fine gold hairlines stay RAZOR sharp
        const lowThresh = isIsolatedGraphic
          ? THREE.MathUtils.clamp(meanD + stdD * 1.05 + 7, 10, 22)
          : THREE.MathUtils.clamp(meanD + stdD * 1.45 + (isLightCotton ? 10 : 14), 20, 48);
        const highThresh = lowThresh + (isIsolatedGraphic ? 18 : isLightCotton ? 24 : 28);

        let minX = workW;
        let minY = workH;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < workH; y++) {
          const ny = isIsolatedGraphic ? 1 : Math.min(y, workH - 1 - y) / (workH * 0.05);
          const edgeFadeY = Math.min(1, ny);
          for (let x = 0; x < workW; x++) {
            const nx = isIsolatedGraphic ? 1 : Math.min(x, workW - 1 - x) / (workW * 0.05);
            const edgeFade = Math.min(edgeFadeY, Math.min(1, nx));

            const idx = (y * workW + x) * 4;
            const r = px[idx];
            const g = px[idx + 1];
            const b = px[idx + 2];

            const dr = r - bgR;
            const dg = g - bgG;
            const db = b - bgB;
            const colorDist = Math.sqrt(0.299 * dr * dr + 0.587 * dg * dg + 0.114 * db * db);

            const maxC = Math.max(r, g, b);
            const minC = Math.min(r, g, b);
            const chroma = maxC - minC;
            const bgChroma = Math.max(bgR, bgG, bgB) - Math.min(bgR, bgG, bgB);
            const extraChroma = Math.max(0, chroma - bgChroma);

            const score = colorDist + extraChroma * 0.85;
            const aNorm = smoothstep(lowThresh, highThresh, score) * edgeFade;
            const alpha = Math.round(aNorm * 255);
            px[idx + 3] = alpha;

            if (alpha > 42) {
              if (x < minX) minX = x;
              if (y < minY) minY = y;
              if (x > maxX) maxX = x;
              if (y > maxY) maxY = y;
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);

        const finalSource = document.createElement('canvas');
        finalSource.width = workW;
        finalSource.height = workH;
        const fCtx = finalSource.getContext('2d');
        if (fCtx) {
          if (cleanFilter) fCtx.filter = cleanFilter;
          fCtx.drawImage(canvas, 0, 0);
        }

        if (maxX > minX + 12 && maxY > minY + 12) {
          const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.025);
          const tx0 = Math.max(0, minX - pad);
          const ty0 = Math.max(0, minY - pad);
          const tw = Math.min(workW - tx0, maxX - minX + 1 + pad * 2);
          const th = Math.min(workH - ty0, maxY - minY + 1 + pad * 2);

          const trimmed = document.createElement('canvas');
          trimmed.width = tw;
          trimmed.height = th;
          trimmed.getContext('2d')?.drawImage(finalSource, tx0, ty0, tw, th, 0, 0, tw, th);

          const result: ExtractedPrintResult = {
            url: trimmed.toDataURL('image/png'),
            aspect: tw / th,
            hasNativeAlpha: false,
          };
          extractedPrintCache.set(key, result);
          resolve(result);
          return;
        }

        const result: ExtractedPrintResult = {
          url: finalSource.toDataURL('image/png'),
          aspect: workW / workH,
          hasNativeAlpha: false,
        };
        extractedPrintCache.set(key, result);
        resolve(result);
      } catch {
        resolve({ url: srcUrl, aspect: 1, hasNativeAlpha: false });
      }
    };
    img.onerror = () => resolve({ url: srcUrl, aspect: 1, hasNativeAlpha: false });
    img.src = srcUrl;
  });
}

/**
 * Backwards-compatible wrapper used by 2D ProductCard / SubCollectionModal / TeeMockup.
 */
export function buildFeatheredPrintFromPhoto(
  photoUrl: string,
  side: 'front' | 'back',
  isIsolatedGraphic = false
): Promise<string> {
  const key = `${photoUrl}-${side}-${isIsolatedGraphic ? 'iso' : 'std'}`;
  const cached = photoPrintCache.get(key);
  if (cached) return Promise.resolve(cached);

  return extractTransparentPrintFromUrl(photoUrl, side, undefined, isIsolatedGraphic).then((res) => {
    photoPrintCache.set(key, res.url);
    return res.url;
  });
}

// ─── COMPOSITE INK DIRECTLY INTO REAL PHOTOREALISTIC COTTON PHOTO + CREASE MULTIPLY ───

function parsePct(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n : fallback;
}

function resolveZoneRect(
  maps: PhotorealGarmentMaps,
  layout?: ArtworkLayout,
  bounds?: PrintZoneBounds,
  artworkAspect = 1,
  isIsolatedGraphic = false
): { dx: number; dy: number; dw: number; dh: number } {
  const shirtW = maps.bounds.maxX - maps.bounds.minX;
  const shirtH = maps.bounds.maxY - maps.bounds.minY;

  let centerX = maps.bounds.minX + shirtW * 0.5;
  let centerY = maps.bounds.minY + shirtH * 0.53;
  let boxW = shirtW * 0.48;
  let boxH = shirtH * 0.68;

  if (layout === 'full-bleed-back') {
    centerX = maps.bounds.minX + shirtW * 0.5;
    centerY = maps.bounds.minY + shirtH * 0.51;
    boxW = shirtW * 0.54;
    boxH = shirtH * 0.74;
  } else if (layout === 'asym-chest-shoulder') {
    const topPct = bounds ? parsePct(bounds.top, 26) : 26;
    const leftPct = bounds ? parsePct(bounds.left, 52) : 52;
    const widthPct = bounds ? parsePct(bounds.width, 20) : 20;
    const heightPct = bounds ? parsePct(bounds.height, 20) : 20;
    centerX = maps.bounds.minX + shirtW * ((leftPct + widthPct * 0.5) / 100);
    centerY = maps.bounds.minY + shirtH * ((topPct + heightPct * 0.5) / 100);
    boxW = shirtW * 0.22;
    boxH = shirtH * 0.26;
  } else if (isIsolatedGraphic) {
    // Full heroic chest print anchored below the wide ribbed crewneck collar inside torso side seams
    centerX = maps.bounds.minX + shirtW * 0.5;
    centerY = maps.bounds.minY + shirtH * 0.54;
    boxW = shirtW * 0.50;
    boxH = shirtH * 0.71;
  } else if (bounds) {
    const topPct = parsePct(bounds.top, 22);
    const leftPct = parsePct(bounds.left, 27);
    const widthPct = parsePct(bounds.width, 46);
    const heightPct = parsePct(bounds.height, 48);
    // Keep torso prints centered & richly proportioned without overflowing onto sleeves
    centerX = maps.bounds.minX + shirtW * ((leftPct + widthPct * 0.5) / 100);
    centerY = maps.bounds.minY + shirtH * THREE.MathUtils.clamp((topPct + heightPct * 0.5) / 100, 0.44, 0.56);
    boxW = shirtW * THREE.MathUtils.clamp((widthPct / 100) * 1.06, 0.22, 0.52);
    boxH = shirtH * THREE.MathUtils.clamp((heightPct / 100) * 1.38, 0.26, 0.72);
  }

  const safeAspect = THREE.MathUtils.clamp(artworkAspect || 1, 0.38, 2.8);
  let dw = boxW;
  let dh = dw / safeAspect;
  if (dh > boxH) {
    dh = boxH;
    dw = dh * safeAspect;
  }

  return {
    dx: centerX - dw * 0.5,
    dy: centerY - dh * 0.5,
    dw,
    dh,
  };
}

function buildBlendedGarmentCanvas(opts: {
  maps: PhotorealGarmentMaps;
  color: GarmentColor;
  artworkImg?: HTMLImageElement | null;
  artworkAspect: number;
  layout?: ArtworkLayout;
  bounds?: PrintZoneBounds;
  isIsolatedGraphic?: boolean;
}): HTMLCanvasElement {
  const { maps, color, artworkImg, artworkAspect, layout, bounds, isIsolatedGraphic } = opts;
  const w = maps.width;
  const h = maps.height;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // 1. Draw real photorealistic cotton photo base (keeping collar rib, dropped shoulders, double-stitched hem!)
  ctx.drawImage(maps.sourceCanvas, 0, 0);

  // 2. Apply clean colorway tint preserving real deep washed cotton creases
  const baseData = ctx.getImageData(0, 0, w, h);
  const bp = baseData.data;

  const tintTargets: Record<GarmentColor, [number, number, number] | null> = {
    obsidian: [20, 20, 20], // #141414 deep washed obsidian charcoal black
    charcoal: [48, 49, 55],
    bone: [224, 219, 208],
    olive: [65, 75, 56],
    navy: [30, 44, 68],
  };
  const tint = tintTargets[color];

  for (let i = 0; i < w * h; i++) {
    const k = i * 4;
    const alpha = maps.alphaMask[i];
    bp[k + 3] = alpha;
    if (alpha === 0 || !tint) continue;

    const shade = maps.foldShade[i];
    if (color === 'bone') {
      bp[k] = Math.min(255, Math.round(tint[0] * shade * 0.96));
      bp[k + 1] = Math.min(255, Math.round(tint[1] * shade * 0.96));
      bp[k + 2] = Math.min(255, Math.round(tint[2] * shade * 0.96));
    } else if (color === 'obsidian') {
      // Preserve authentic studio charcoal cotton photo texture & deep #141414 wash
      bp[k] = Math.min(255, Math.round(bp[k] * 0.9 + tint[0] * 0.1));
      bp[k + 1] = Math.min(255, Math.round(bp[k + 1] * 0.9 + tint[1] * 0.1));
      bp[k + 2] = Math.min(255, Math.round(bp[k + 2] * 0.9 + tint[2] * 0.1));
    } else {
      bp[k] = Math.min(255, Math.round(tint[0] * shade * 1.02));
      bp[k + 1] = Math.min(255, Math.round(tint[1] * shade * 1.02));
      bp[k + 2] = Math.min(255, Math.round(tint[2] * shade * 1.02));
    }
  }
  ctx.putImageData(baseData, 0, 0);

  // 3. Draw transparent alpha-cutout ink directly into cotton fabric & multiply real fold shadows!
  if (artworkImg) {
    const { dx, dy, dw, dh } = resolveZoneRect(maps, layout, bounds, artworkAspect, isIsolatedGraphic);
    const artCanvas = document.createElement('canvas');
    artCanvas.width = w;
    artCanvas.height = h;
    const aCtx = artCanvas.getContext('2d')!;
    aCtx.drawImage(artworkImg, dx, dy, dw, dh);

    const aData = aCtx.getImageData(0, 0, w, h);
    const ap = aData.data;
    const outData = ctx.getImageData(0, 0, w, h);
    const op = outData.data;

    for (let i = 0; i < w * h; i++) {
      const shirtA = maps.alphaMask[i];
      if (shirtA === 0) continue;
      const k = i * 4;
      const artA = ap[k + 3] / 255;
      if (artA < 0.06) continue;

      // Gently multiply real vertical cotton fold shading into the ink so flames/gold stay vivid & natural
      const fold = THREE.MathUtils.clamp(maps.foldShade[i], 0.84, 1.08);
      const ir = ap[k] * fold;
      const ig = ap[k + 1] * fold;
      const ib = ap[k + 2] * fold;

      const blendA = Math.min(1, artA * 0.96);
      op[k] = Math.min(255, Math.round(op[k] * (1 - blendA) + ir * blendA));
      op[k + 1] = Math.min(255, Math.round(op[k + 1] * (1 - blendA) + ig * blendA));
      op[k + 2] = Math.min(255, Math.round(op[k + 2] * (1 - blendA) + ib * blendA));
    }
    ctx.putImageData(outData, 0, 0);
  }

  return canvas;
}

// ─── SHARED 3D GARMENT RIG (POWERS BOTH ClosetMode3D AND Product3DViewer) ───

export interface SharedGarmentDesignSpec {
  color: GarmentColor;
  primaryPlacement: 'front' | 'back';
  frontArtworkUrl?: string;
  backArtworkUrl?: string;
  isIsolatedGraphic?: boolean;
  tintFilter?: string;
  layoutStyle?: ArtworkLayout;
  printZoneBounds?: PrintZoneBounds;
  fallbackMotif?: ArtworkMotif;
  accentHex?: string;
  secondaryHex?: string;
  name?: string;
}

export interface SharedGarmentRig {
  group: THREE.Group;
  fabricMaterial: THREE.MeshPhysicalMaterial;
  frontPrintMesh: THREE.Mesh;
  backPrintMesh: THREE.Mesh;
  applyDesign: (spec: SharedGarmentDesignSpec) => void;
  setColor: (color: GarmentColor) => void;
  dispose: () => void;
}

/**
 * SINGLE shared photorealistic 3D garment rig powering BOTH ClosetMode3D and Product3DViewer.
 * Uses real studio heavyweight oversized blank tee photos (alpha-cutout silhouette + Sobel normal map
 * + matte roughness map + volumetric front/back pillowed shell + ink-multiplied cotton folds).
 */
export function buildSharedGarmentRig(opts: {
  maxAnisotropy: number;
  isSoftwareGl: boolean;
  initialColor: GarmentColor;
  torsoSegU?: number;
  torsoSegV?: number;
}): SharedGarmentRig {
  const group = new THREE.Group();

  const frontMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.42,
    roughness: 0.96,
    metalness: 0.02,
    sheen: 0.34,
    sheenRoughness: 0.92,
    sheenColor: new THREE.Color(0x525256),
    clearcoat: 0.0,
    normalScale: new THREE.Vector2(0.55, 0.55),
    side: THREE.FrontSide,
  });

  const backMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    alphaTest: 0.42,
    roughness: 0.96,
    metalness: 0.02,
    sheen: 0.34,
    sheenRoughness: 0.92,
    sheenColor: new THREE.Color(0x525256),
    clearcoat: 0.0,
    normalScale: new THREE.Vector2(0.55, 0.55),
    side: THREE.FrontSide,
  });

  const frontMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial> = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 1.97) as THREE.BufferGeometry,
    frontMat
  );
  frontMesh.castShadow = !opts.isSoftwareGl;
  frontMesh.receiveShadow = true;
  frontMesh.visible = false; // Reveal once photoreal cutout maps are ready (zero white flash)
  group.add(frontMesh);

  const backMesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial> = new THREE.Mesh(
    new THREE.PlaneGeometry(1.48, 1.97) as THREE.BufferGeometry,
    backMat
  );
  backMesh.rotation.y = Math.PI;
  backMesh.castShadow = !opts.isSoftwareGl;
  backMesh.receiveShadow = true;
  backMesh.visible = false;
  group.add(backMesh);

  // Solid matte obsidian inner silhouette liner sealing 90° side angles & collar interior cleanly
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x0c0c0e,
    roughness: 0.98,
    metalness: 0.0,
    alphaTest: 0.45,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
    side: THREE.DoubleSide,
  });
  const coreGeo = new THREE.PlaneGeometry(1.48, 1.97);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  coreMesh.visible = false;
  group.add(coreMesh);

  // Subtle grounded ambient occlusion shadow floating softly beneath the bottom hem
  const shadowTex = createSoftHemShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const shadowGeo = new THREE.PlaneGeometry(1.52, 0.56);
  const hemShadow = new THREE.Mesh(shadowGeo, shadowMat);
  hemShadow.rotation.x = -Math.PI / 2;
  hemShadow.position.set(0, -0.66, 0);
  group.add(hemShadow);

  // Keep subtle transparent ink-relief meshes available for compatibility
  const frontPrintMesh = frontMesh;
  const backPrintMesh = backMesh;

  let disposed = false;
  let swapToken = 0;
  let lastSpec: SharedGarmentDesignSpec | null = null;
  let frontAlbedoTex: THREE.CanvasTexture | null = null;
  let backAlbedoTex: THREE.CanvasTexture | null = null;
  let geometriesBuilt = false;

  const rebuildMeshes = async (spec: SharedGarmentDesignSpec) => {
    const token = ++swapToken;
    lastSpec = spec;

    const [frontMaps, backMaps] = await Promise.all([
      loadPhotorealGarmentMaps('front'),
      loadPhotorealGarmentMaps('back'),
    ]);
    if (disposed || token !== swapToken || !frontMaps || !backMaps) return;

    if (!geometriesBuilt) {
      const segX = opts.torsoSegU ? Math.min(54, opts.torsoSegU) : 48;
      const segY = opts.torsoSegV ? Math.min(64, opts.torsoSegV) : 56;

      const oldF = frontMesh.geometry;
      frontMesh.geometry = buildPhotoDrapedSideGeometry('front', frontMaps, segX, segY);
      oldF.dispose();

      const oldB = backMesh.geometry;
      backMesh.geometry = buildPhotoDrapedSideGeometry('back', backMaps, segX, segY);
      backMesh.rotation.y = 0; // buildPhotoDrapedSideGeometry already faces -Z properly!
      oldB.dispose();

      frontMat.normalMap = frontMaps.normalTex;
      frontMat.roughnessMap = frontMaps.roughnessTex;
      frontMat.needsUpdate = true;

      backMat.normalMap = backMaps.normalTex;
      backMat.roughnessMap = backMaps.roughnessTex;
      backMat.needsUpdate = true;

      // Ground hem shadow tightly beneath the real shirt bottom hem
      const worldW = 1.48;
      const worldH = worldW * (frontMaps.height / frontMaps.width);
      const bottomHemNorm = frontMaps.bounds.maxY / frontMaps.height;
      const hemY = (0.5 - bottomHemNorm) * worldH - 0.085;
      hemShadow.position.set(0, hemY, 0);

      // Update liner plane height to match exact shirt aspect ratio
      coreMesh.scale.set(1, worldH / 1.97, 1);

      geometriesBuilt = true;
    }

    let frontUrl = spec.frontArtworkUrl;
    let backUrl = spec.backArtworkUrl;
    if (!frontUrl && !backUrl && spec.fallbackMotif) {
      const generated = renderArtworkDataUrl(
        spec.fallbackMotif,
        spec.accentHex || '#D4A359',
        spec.secondaryHex || '#06B6D4',
        spec.name || 'Aura Space',
        640,
        spec.layoutStyle
      );
      if (spec.primaryPlacement === 'back') backUrl = generated;
      else frontUrl = generated;
    }

    // Extract TRUE transparent alpha-cutout ink PNGs for both sides
    const [frontArt, backArt] = await Promise.all([
      frontUrl
        ? extractTransparentPrintFromUrl(frontUrl, 'front', spec.tintFilter, Boolean(spec.isIsolatedGraphic))
        : Promise.resolve(null),
      backUrl
        ? extractTransparentPrintFromUrl(backUrl, 'back', spec.tintFilter, Boolean(spec.isIsolatedGraphic))
        : Promise.resolve(null),
    ]);
    if (disposed || token !== swapToken) return;

    const [frontImg, backImg] = await Promise.all([
      frontArt ? loadHtmlImage(frontArt.url) : Promise.resolve(null),
      backArt ? loadHtmlImage(backArt.url) : Promise.resolve(null),
    ]);
    if (disposed || token !== swapToken) return;

    const frontCanvas = buildBlendedGarmentCanvas({
      maps: frontMaps,
      color: spec.color,
      artworkImg: frontImg,
      artworkAspect: frontArt?.aspect || 1,
      layout: spec.layoutStyle,
      bounds: spec.printZoneBounds,
      isIsolatedGraphic: Boolean(spec.isIsolatedGraphic),
    });
    const backCanvas = buildBlendedGarmentCanvas({
      maps: backMaps,
      color: spec.color,
      artworkImg: backImg,
      artworkAspect: backArt?.aspect || 1,
      layout: spec.layoutStyle,
      bounds: spec.printZoneBounds,
      isIsolatedGraphic: Boolean(spec.isIsolatedGraphic),
    });

    const nextFrontTex = new THREE.CanvasTexture(frontCanvas);
    nextFrontTex.colorSpace = THREE.SRGBColorSpace;
    nextFrontTex.anisotropy = opts.maxAnisotropy;
    const nextBackTex = new THREE.CanvasTexture(backCanvas);
    nextBackTex.colorSpace = THREE.SRGBColorSpace;
    nextBackTex.anisotropy = opts.maxAnisotropy;

    if (frontAlbedoTex) frontAlbedoTex.dispose();
    if (backAlbedoTex) backAlbedoTex.dispose();
    frontAlbedoTex = nextFrontTex;
    backAlbedoTex = nextBackTex;

    frontMat.map = nextFrontTex;
    frontMat.needsUpdate = true;
    backMat.map = nextBackTex;
    backMat.needsUpdate = true;

    coreMat.alphaMap = null;
    coreMat.map = nextFrontTex;
    coreMat.needsUpdate = true;

    frontMesh.visible = true;
    backMesh.visible = true;
    coreMesh.visible = true;
  };

  const applyDesign = (spec: SharedGarmentDesignSpec) => {
    void rebuildMeshes(spec);
  };

  const setColor = (color: GarmentColor) => {
    if (lastSpec) {
      void rebuildMeshes({ ...lastSpec, color });
    }
  };

  const dispose = () => {
    disposed = true;
    swapToken++;
    if (frontAlbedoTex) frontAlbedoTex.dispose();
    if (backAlbedoTex) backAlbedoTex.dispose();
    shadowTex.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    frontMesh.geometry.dispose();
    backMesh.geometry.dispose();
    coreGeo.dispose();
    coreMat.dispose();
    frontMat.dispose();
    backMat.dispose();
  };

  return {
    group,
    fabricMaterial: frontMat,
    frontPrintMesh,
    backPrintMesh,
    applyDesign,
    setColor,
    dispose,
  };
}

export function createCottonWeaveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const v = (x + y) % 4 === 0 ? 142 : 112;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 10);
  return tex;
}

export function createMarbleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#111114';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(212, 163, 89, 0.24)';
  for (let i = 0; i < 14; i++) {
    ctx.lineWidth = 0.8 + (i % 3) * 0.7;
    ctx.beginPath();
    ctx.moveTo((i * 43) % 512, 0);
    ctx.bezierCurveTo((i * 71) % 512, 175, (i * 23) % 512, 345, ((i * 91) + 120) % 512, 512);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function isSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param));
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}
