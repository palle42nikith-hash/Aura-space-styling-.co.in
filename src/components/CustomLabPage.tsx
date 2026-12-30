import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AlertTriangle,
  ArrowDown,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileImage,
  Info,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { PRICING_CONFIG, formatINR } from '../config/pricing';
import {
  buildSharedGarmentRig,
  createConcreteBackdropTexture,
  createShowroomLights,
  isSoftwareWebGL,
} from '../lib/garment3d';
import {
  PngInspectionResult,
  createSampleTransparentGraphic,
  evaluateResolution,
  formatBytes,
  inspectUploadedArtwork,
  renderCustomLabCompositeMockup,
} from '../lib/pngChecker';
import {
  CustomDesignPayload,
  EquippedClosetDesign,
  GarmentColor,
  PrintZone,
  PrintZoneBounds,
  RoutePage,
  ShirtSize,
} from '../types';
import { ProtectedMockup, flattenLowResMockup } from './ProtectedMockup';
import { TwoModeCustomizer } from './TwoModeCustomizer';

interface CustomLabPageProps {
  onAddCustomToBag: (
    payload: CustomDesignPayload,
    unitPrice: number,
    size: ShirtSize,
    openCheckout?: boolean
  ) => void;
  onNavigate: (page: RoutePage) => void;
  onEquipInCloset?: (design: EquippedClosetDesign) => void;
}

type LabGarmentColor = 'obsidian' | 'bone' | 'charcoal';
type LabPlacementKey = 'chest-logo' | 'front-graphic' | 'back-print';
type LabPrintMethod = 'dtf' | 'dtg';

interface ColorOption {
  id: LabGarmentColor;
  label: string;
  swatchHex: string;
  borderHint: string;
}

interface PlacementOption {
  id: LabPlacementKey;
  label: string;
  dimensions: string;
  zone: PrintZone;
  side: 'front' | 'back';
  targetWidthIn: number;
  targetHeightIn: number;
  baseCenterX: number; // % of image width
  baseCenterY: number; // % of image height
  baseMaxW: number; // % of image width
  baseMaxH: number; // % of image height
}

interface MethodOption {
  id: LabPrintMethod;
  label: string;
  shortDesc: string;
  surcharge: number;
}

const COLOR_OPTIONS: ColorOption[] = [
  { id: 'obsidian', label: 'Void Black', swatchHex: '#0F0F11', borderHint: 'border-white/25' },
  { id: 'bone', label: 'Bone White', swatchHex: '#E8E3D9', borderHint: 'border-white/40' },
  { id: 'charcoal', label: 'Washed Charcoal', swatchHex: '#35363C', borderHint: 'border-white/25' },
];

const PLACEMENT_OPTIONS: PlacementOption[] = [
  {
    id: 'chest-logo',
    label: 'Small Chest Logo',
    dimensions: '3.5–4"',
    zone: 'left-chest',
    side: 'front',
    targetWidthIn: 4,
    targetHeightIn: 4,
    baseCenterX: 60,
    baseCenterY: 36,
    baseMaxW: 16,
    baseMaxH: 16,
  },
  {
    id: 'front-graphic',
    label: 'Front Graphic',
    dimensions: '10–12"',
    zone: 'front-center',
    side: 'front',
    targetWidthIn: 11.5,
    targetHeightIn: 14,
    baseCenterX: 50,
    baseCenterY: 47,
    baseMaxW: 36,
    baseMaxH: 40,
  },
  {
    id: 'back-print',
    label: 'Massive Back Print',
    dimensions: '12–14"',
    zone: 'oversized-back',
    side: 'back',
    targetWidthIn: 13.5,
    targetHeightIn: 17,
    baseCenterX: 50,
    baseCenterY: 46,
    baseMaxW: 42,
    baseMaxH: 46,
  },
];

const METHOD_OPTIONS: MethodOption[] = [
  {
    id: 'dtf',
    label: 'DTF',
    shortDesc: 'Vibrant full-color finish with crisp fine linework.',
    surcharge: 0,
  },
  {
    id: 'dtg',
    label: 'DTG',
    shortDesc: 'Soft-hand water-based feel that breathes with cotton.',
    surcharge: 100,
  },
];

const SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

const AI_COPY_PROMPT =
  'isolated on solid black background, halftone screen print style, bold streetwear graphic, no gradients';

interface CreationStep {
  num: number;
  title: string;
  summary: string;
  details: string;
  tip: string;
  copyPrompt?: string;
}

const CREATION_STEPS: CreationStep[] = [
  {
    num: 1,
    title: 'Core Concept & Placement',
    summary: 'Chest vs. Back layout',
    details:
      'Decide whether your piece speaks quietly with a small 3.5–4" left chest crest, hits front-and-center with a 10–12" torso graphic, or commands the room with a massive 12–14" back canvas. Keep small typography off heavy folds and leave at least 1.5" clearance beneath the ribbed collar.',
    tip: 'Pair a minimal chest emblem on front with oversized storytelling art on the back for balanced streetwear proportions.',
  },
  {
    num: 2,
    title: 'Generate Base Elements with AI',
    summary: 'High-contrast isolated motifs',
    details:
      'Use clean separation keywords so your base motif comes out easy to cut out and screen-ready. Copy the exact starter prompt below into your preferred image generator and swap in your own subject.',
    tip: 'Avoid soft outer glow, smoke halos, or hazy bokeh — crisp edges always translate sharper on 240–260 GSM cotton.',
    copyPrompt: AI_COPY_PROMPT,
  },
  {
    num: 3,
    title: 'Set Up Your Canvas on PC',
    summary: 'Krita, Photopea, or Photoshop — 3600 × 4800 px, 300 DPI, sRGB',
    details:
      'Open a free editor like Krita or Photopea (in-browser) or Adobe Photoshop. Create a new document sized exactly 3600 × 4800 pixels at 300 DPI using the sRGB color profile. Build your artwork on layers above a temporary toggleable tee-color guide layer.',
    tip: '3600 × 4800 px yields a razor-sharp 12" × 16" physical print at true 300 DPI with zero jagged edges.',
  },
  {
    num: 4,
    title: 'Remove the Background Cleanly',
    summary: 'Zero rectangular backing box',
    details:
      'Delete the solid black or white backdrop completely using Color Range / Magic Wand selection (feather 0.5–1 px) and inspect every tight counter inside letters, wheels, or flames. Check the corners at 200% zoom so no stray opaque frame pixels remain.',
    tip: 'Drop a temporary bright magenta layer behind your cutout while erasing to immediately catch leftover halo specks.',
  },
  {
    num: 5,
    title: 'Paint & Customize',
    summary: 'Brush strokes, distress textures, glitch lines, typography',
    details:
      'Make the graphic undeniably yours. Layer dry-brush grain, halftone dots, custom distressed borders, subtle scan/glitch slices, or bold architectural typography. Keep stroke weights at least 6–8 px at full 3600 px width so every line holds cleanly after curing.',
    tip: 'Subtracting a subtle grit mask lets the real Void Black or Washed Charcoal cotton breathe right through your ink.',
  },
  {
    num: 6,
    title: 'Check Colors & Contrast',
    summary: 'Neon shades print slightly darker on matte cotton',
    details:
      'Screens emit backlit RGB light, while heavyweight cotton absorbs ambient light. Ultra-bright electric neons and deep midnight blues shift slightly darker once pressed. Boost midtone brightness slightly (+8% to +12%) and increase contrast against your chosen base garment color.',
    tip: 'Switch our Base Garment Color toggle above to verify legibility on Void Black, Bone White, and Washed Charcoal.',
  },
  {
    num: 7,
    title: 'Export Transparent PNG',
    summary: 'Hide mockup and background layers',
    details:
      'Turn off every guide, shirt mockup, and solid color backdrop layer until you see the grey/white transparency checkerboard. Export as PNG-24 (sRGB, transparency enabled) and run it through the automated uploader above to confirm zero opaque box warning.',
    tip: 'Never rename a .jpg file to .png — always export cleanly so the alpha channel is preserved.',
  },
  {
    num: 8,
    title: 'Pick Print Method',
    summary: 'DTF/DTG for 1 sample; Screen Printing for 20–50+ bulk orders',
    details:
      'For single test samples and small 1–19 piece drops, DTF delivers vibrant full-color density and razor-sharp details, while DTG gives a softer breathable cotton feel. Planning a 20–50+ piece run? Traditional Screen Printing lowers unit cost and gives iconic plastisol/water-based feel.',
    tip: 'Always order 1 physical test sample first to verify drape, collar clearance, and ink hand-feel before bulk runs.',
  },
  {
    num: 9,
    title: 'Wash Test & Quality Check',
    summary: '240–260 GSM shrinkage and cracking guarantee',
    details:
      'Before releasing a drop, wear and wash your sample inside-out in cold water (gentle cycle, hang dry). Our 240–260 GSM bio-washed combed cotton is pre-shrunk and cured for high wash-fastness with crack-resistant flexible ink bonding.',
    tip: 'Never iron directly over printed graphics — turn the tee inside-out or use a thin press cloth.',
  },
  {
    num: 10,
    title: 'Copyright Safety Check',
    summary: 'Original art, parody, or stylized inspiration only',
    details:
      'Every submission must be original artwork, transformative parody, or properly licensed illustration. Do not upload raw movie screenshots, anime stills, official studio key art, or trademarked corporate brand logos.',
    tip: 'When drawing inspiration from mythology, cinema, or motorsport, paint your own silhouette and typography from scratch.',
  },
];

// ─── Tinted 2D Blank Tee Cutout Cache (clean Bone White / Washed Charcoal / Void Black) ───

const tintedBlankCache = new Map<string, string>();

function buildTintedBlankTee(side: 'front' | 'back', color: LabGarmentColor): Promise<string> {
  const key = `${side}:${color}`;
  const hit = tintedBlankCache.get(key);
  if (hit) return Promise.resolve(hit);

  const src = side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
  if (color === 'obsidian') {
    // Still flood-fill background transparent so it floats seamlessly on the cosmic canvas
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = 600;
        const h = 800;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const px = imgData.data;
        const total = w * h;
        const luma = new Float32Array(total);
        for (let i = 0; i < total; i++) {
          const k = i * 4;
          luma[i] = 0.299 * px[k] + 0.587 * px[k + 1] + 0.114 * px[k + 2];
        }

        // Measure exterior backdrop luma from 4 corners
        const corners: number[] = [];
        for (let y = 0; y < 20; y += 2) {
          for (let x = 0; x < 20; x += 2) {
            corners.push(luma[y * w + x]);
            corners.push(luma[y * w + (w - 1 - x)]);
            corners.push(luma[(h - 1 - y) * w + x]);
            corners.push(luma[(h - 1 - y) * w + (w - 1 - x)]);
          }
        }
        corners.sort((a, b) => a - b);
        const cutoff = (corners[Math.floor(corners.length * 0.5)] || 10) + 8.5;

        // BFS flood fill from edges so dark interior cotton pixels remain untouched
        const isBg = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;
        const push = (idx: number) => {
          if (isBg[idx]) return;
          if (luma[idx] <= cutoff) {
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        };
        for (let x = 0; x < w; x++) {
          push(x);
          push((h - 1) * w + x);
        }
        for (let y = 0; y < h; y++) {
          push(y * w);
          push(y * w + (w - 1));
        }
        while (head < tail) {
          const curr = queue[head++];
          const x = curr % w;
          const y = (curr - x) / w;
          if (x > 0) push(curr - 1);
          if (x < w - 1) push(curr + 1);
          if (y > 0) push(curr - w);
          if (y < h - 1) push(curr + w);
        }

        let insideSum = 0;
        let insideCnt = 0;
        for (let i = 0; i < total; i++) {
          if (!isBg[i]) {
            insideSum += luma[i];
            insideCnt++;
          }
        }
        const avgLuma = insideCnt > 0 ? insideSum / insideCnt : 32;

        const target: Record<LabGarmentColor, [number, number, number]> = {
          obsidian: [20, 20, 22],
          charcoal: [56, 57, 64],
          bone: [228, 223, 212],
        };
        const t = target[color];

        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            const i = y * w + x;
            const k = i * 4;
            if (isBg[i]) {
              px[k + 3] = 0;
              continue;
            }
            const nearBg =
              (x > 0 && isBg[i - 1]) ||
              (x < w - 1 && isBg[i + 1]) ||
              (y > 0 && isBg[i - w]) ||
              (y < h - 1 && isBg[i + w]);
            px[k + 3] = nearBg ? 190 : 255;

            if (color === 'obsidian') {
              px[k] = Math.min(255, Math.round(px[k] * 0.92 + t[0] * 0.08));
              px[k + 1] = Math.min(255, Math.round(px[k + 1] * 0.92 + t[1] * 0.08));
              px[k + 2] = Math.min(255, Math.round(px[k + 2] * 0.92 + t[2] * 0.08));
            } else {
              const ratio = avgLuma > 1 ? luma[i] / avgLuma : 1;
              const shade = Math.max(0.76, Math.min(1.12, 0.8 + (ratio - 1) * 0.38 + 0.2 * Math.min(1, ratio)));
              px[k] = Math.min(255, Math.round(t[0] * shade * (color === 'bone' ? 0.98 : 1.04)));
              px[k + 1] = Math.min(255, Math.round(t[1] * shade * (color === 'bone' ? 0.98 : 1.04)));
              px[k + 2] = Math.min(255, Math.round(t[2] * shade * (color === 'bone' ? 0.98 : 1.04)));
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
        const out = c.toDataURL('image/png');
        tintedBlankCache.set(key, out);
        resolve(out);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

// ─── Inline 3D Drape Preview (reuses shared garment3d.ts pipeline) ───

interface Inline3DPreviewProps {
  color: GarmentColor;
  side: 'front' | 'back';
  artworkUrl: string | null;
  placementKey: LabPlacementKey;
  bounds: PrintZoneBounds;
}

function Inline3DPreview({ color, side, artworkUrl, placementKey, bounds }: Inline3DPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const softwareGl = isSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !softwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(softwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !softwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 480, container.clientHeight || 560);
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111114);
    scene.fog = new THREE.FogExp2(0x111114, 0.07);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.24;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 480) / (container.clientHeight || 560),
      0.1,
      20
    );
    camera.position.set(0, -0.02, 2.38);
    camera.lookAt(0, -0.04, 0);

    const { warmLight, rimLight, backWarmRim } = createShowroomLights(scene, softwareGl);
    warmLight.position.set(-2.35, 2.35, 3.1);
    warmLight.target.position.set(0, 0, 0);
    rimLight.position.set(2.25, 0.85, -1.75);
    backWarmRim.position.set(-2.35, 0.75, -1.65);

    const concreteTex = createConcreteBackdropTexture();
    const backWallMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.94,
      metalness: 0.03,
    });
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(7, 5), backWallMat);
    backWall.position.set(0, 0.25, -1.65);
    scene.add(backWall);

    const rig = buildSharedGarmentRig({
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
      isSoftwareGl: softwareGl,
      initialColor: color,
      torsoSegU: 48,
      torsoSegV: 56,
    });

    const layoutStyle =
      placementKey === 'back-print'
        ? 'full-bleed-back'
        : placementKey === 'chest-logo'
        ? 'asym-chest-shoulder'
        : 'editorial-spine';

    rig.applyDesign({
      color,
      primaryPlacement: side,
      frontArtworkUrl: side === 'front' && artworkUrl ? artworkUrl : undefined,
      backArtworkUrl: side === 'back' && artworkUrl ? artworkUrl : undefined,
      isIsolatedGraphic: true,
      layoutStyle,
      printZoneBounds: bounds,
    });

    rig.group.rotation.y = side === 'back' ? Math.PI : 0;
    scene.add(rig.group);

    let disposed = false;
    let dragging = false;
    let lastX = 0;
    let spinVel = 0;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      spinVel = 0;
      renderer.domElement.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      const d = dx * 0.015;
      rig.group.rotation.y += d;
      spinVel = d;
    };
    const onUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointercancel', onUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 480;
      const h = container.clientHeight || 560;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let frameId = 0;
    const clock = new THREE.Clock();

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      if (!dragging && Math.abs(spinVel) > 0.0002) {
        rig.group.rotation.y += spinVel;
        spinVel *= Math.pow(0.06, dt);
      }
      renderer.render(scene, camera);
      if (softwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointercancel', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      rig.dispose();
      concreteTex.dispose();
      backWallMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [color, side, artworkUrl, placementKey, bounds.top, bounds.left, bounds.width, bounds.height]);

  if (fallback) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#0F0F12] text-xs text-[#9CA3AF]">
        3D preview unavailable on this device. Switch to 2D Flat-Lay.
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg bg-[#0D0D10]">
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded bg-[#0D0D0F]/85 px-2.5 py-1 font-mono text-[10px] tracking-wider text-[#A1A1AA] whitespace-nowrap">
        Drag to spin garment · 360° preview
      </span>
    </div>
  );
}

// ─── Main Standalone Custom Design Lab Page (/custom-lab) ───

export function CustomLabPage({ onAddCustomToBag, onNavigate, onEquipInCloset }: CustomLabPageProps) {
  const studioRef = useRef<HTMLElement | null>(null);
  const guideRef = useRef<HTMLElement | null>(null);
  const uploaderRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Studio configuration state
  const [garmentColor, setGarmentColor] = useState<LabGarmentColor>('obsidian');
  const [gsm, setGsm] = useState<240 | 260>(260);
  const [size, setSize] = useState<ShirtSize>('L');
  const [placementKey, setPlacementKey] = useState<LabPlacementKey>('front-graphic');
  const [printMethod, setPrintMethod] = useState<LabPrintMethod>('dtf');
  const [previewMode, setPreviewMode] = useState<'2d' | '3d'>('2d');
  const [scalePct, setScalePct] = useState(100);
  const [offsetYPct, setOffsetYPct] = useState(0);

  // Uploader & print-ready checker state
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [inspection, setInspection] = useState<PngInspectionResult | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [isCheckingFile, setIsCheckingFile] = useState(false);
  const [tintedBlankUrl, setTintedBlankUrl] = useState<string>('/assets/blank-tee-front.png');

  // 10-step accordion & progress checklist state
  const [openStep, setOpenStep] = useState<number>(2);
  const [completedSteps, setCompletedSteps] = useState<number[]>([1]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Sticky checkout & copyright confirmation bar
  const [copyrightConfirmed, setCopyrightConfirmed] = useState(false);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);

  const placement = useMemo(
    () => PLACEMENT_OPTIONS.find((p) => p.id === placementKey) || PLACEMENT_OPTIONS[1],
    [placementKey]
  );
  const method = useMemo(
    () => METHOD_OPTIONS.find((m) => m.id === printMethod) || METHOD_OPTIONS[0],
    [printMethod]
  );
  const colorObj = useMemo(
    () => COLOR_OPTIONS.find((c) => c.id === garmentColor) || COLOR_OPTIONS[0],
    [garmentColor]
  );

  // Update clean cutout blank tee preview whenever side or base color changes
  useEffect(() => {
    let cancelled = false;
    buildTintedBlankTee(placement.side, garmentColor).then((url) => {
      if (!cancelled) setTintedBlankUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [placement.side, garmentColor]);

  // Compute live pricing from single source of truth PRICING_CONFIG
  const unitPrice = useMemo(() => {
    const base =
      gsm === 260 ? PRICING_CONFIG.customBase.heavyweight260 : PRICING_CONFIG.customBase.oversized240;
    const zoneFee = PRICING_CONFIG.printZones[placement.zone].surcharge;
    return base + zoneFee + method.surcharge;
  }, [gsm, placement.zone, method.surcharge]);

  // Compute normalized printZoneBounds synced between 2D preview and 3D garment rig
  const printZoneBounds: PrintZoneBounds = useMemo(() => {
    const s = scalePct / 100;
    const w = Math.max(8, Math.min(62, placement.baseMaxW * s));
    const h = Math.max(8, Math.min(64, placement.baseMaxH * s));
    const cx = placement.baseCenterX;
    const cy = Math.max(24, Math.min(72, placement.baseCenterY + offsetYPct * 0.45));
    return {
      left: `${(cx - w / 2).toFixed(1)}%`,
      top: `${(cy - h / 2).toFixed(1)}%`,
      width: `${w.toFixed(1)}%`,
      height: `${h.toFixed(1)}%`,
    };
  }, [placement, scalePct, offsetYPct]);

  // Evaluate resolution relative to selected physical print width
  const resCheck = useMemo(() => {
    if (!inspection) return null;
    return evaluateResolution(
      inspection.widthPx,
      inspection.heightPx,
      placement.targetWidthIn,
      inspection.embeddedDpi
    );
  }, [inspection, placement.targetWidthIn]);

  const handleFile = async (file: File | null | undefined) => {
    if (!file) return;
    setInspectError(null);
    setOrderNotice(null);
    setIsCheckingFile(true);
    try {
      const result = await inspectUploadedArtwork(file);
      setUploadedDataUrl(result.dataUrl);
      setInspection(result.inspection);
      setScalePct(100);
      setOffsetYPct(0);
    } catch {
      setInspectError('Could not read that image file. Try exporting a standard PNG-24.');
    } finally {
      setIsCheckingFile(false);
    }
  };

  const handleLoadSample = async () => {
    const sample = await createSampleTransparentGraphic();
    await handleFile(sample);
  };

  const clearArtwork = () => {
    setUploadedDataUrl(null);
    setInspection(null);
    setInspectError(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_COPY_PROMPT);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = AI_COPY_PROMPT;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    }
  };

  const toggleStepDone = (num: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setCompletedSteps((prev) =>
      prev.includes(num) ? prev.filter((n) => n !== num) : [...prev, num]
    );
  };

  const scrollTo = (el: HTMLElement | null) => {
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOrderSample = async () => {
    if (!copyrightConfirmed) {
      setOrderNotice('Please confirm the copyright checkbox before ordering a test sample.');
      return;
    }
    if (!uploadedDataUrl) {
      setOrderNotice('Upload your transparent PNG artwork first (or load our sample artwork to test).');
      scrollTo(uploaderRef.current);
      return;
    }
    if (inspection && !inspection.isPng) {
      setOrderNotice('Please upload a .PNG file with transparency before ordering a test sample.');
      scrollTo(uploaderRef.current);
      return;
    }

    setOrderNotice(null);
    setIsOrdering(true);
    try {
      const mockupPreview = await renderCustomLabCompositeMockup({
        side: placement.side,
        garmentColor,
        artworkDataUrl: uploadedDataUrl,
        placementKey,
        scalePct,
        offsetYPct,
      });
      const lowResMockup = await flattenLowResMockup(mockupPreview, 420, 'AURA SPACE · PREVIEW');

      const titleBase = inspection?.fileName.replace(/\.[^.]+$/, '') || 'Custom Artwork';
      const payload: CustomDesignPayload = {
        id: `custom-lab-${Date.now()}`,
        name: `${titleBase} (${method.label} · ${placement.label})`,
        garmentType: 'tee',
        fit: gsm === 260 ? 'heavyweight260' : 'oversized240',
        gsm,
        color: garmentColor,
        zone: placement.zone,
        widthIn: Number(((placement.targetWidthIn * scalePct) / 100).toFixed(1)),
        heightIn: Number(((placement.targetHeightIn * scalePct) / 100).toFixed(1)),
        mockupPreviewDataUrl: lowResMockup,
        printReadyDataUrl: uploadedDataUrl,
        sourcePrompt: `${method.label.toUpperCase()} Custom Lab upload (${placement.dimensions})`,
        rightsConfirmed: true,
        builderSettings: {
          scale: scalePct,
          contrast: 100,
          brightness: 100,
          opacity: 100,
          frontArtwork: placement.side === 'front' ? uploadedDataUrl : undefined,
          backArtwork: placement.side === 'back' ? uploadedDataUrl : undefined,
          zonePreset: placement.id,
        },
      };

      onAddCustomToBag(payload, unitPrice, size);
    } finally {
      setIsOrdering(false);
    }
  };

  return (
    <div
      className="relative min-h-screen bg-[#0A0A0A] text-[#F4F1EA] pb-44 lg:pb-32"
      style={{
        backgroundImage: `
          radial-gradient(ellipse 75% 42% at 50% -6%, rgba(212, 163, 89, 0.09), transparent 62%),
          radial-gradient(ellipse 55% 35% at 88% 18%, rgba(6, 182, 212, 0.05), transparent 58%),
          radial-gradient(ellipse 45% 30% at 12% 52%, rgba(212, 163, 89, 0.04), transparent 62%),
          radial-gradient(rgba(244, 241, 234, 0.14) 0.75px, transparent 0.75px)
        `,
        backgroundSize: '100% 100%, 100% 100%, 100% 100%, 42px 42px',
      }}
    >
      {/* ─── SECTION 1: HERO & QUICK NAV ─── */}
      <section className="border-b border-white/10 px-5 pt-14 pb-16 sm:px-8 lg:px-12 lg:pt-20 lg:pb-20">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="font-mono text-xs tracking-wide text-[#D4A359]">
              Custom Design Lab · 240–260 GSM Heavyweight Cotton
            </p>
            <button
              onClick={() => onNavigate('design-lab')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#D4A359]" />
              Need AI base art? Open AI Concept Studio
            </button>
          </div>

          <h1
            className="mt-5 max-w-4xl font-display font-bold tracking-tight text-[#F4F1EA] leading-[1.03]"
            style={{ fontSize: 'clamp(2.25rem, 4.8vw, 4rem)' }}
          >
            BUILD YOUR OWN 240–260 GSM PIECE.
          </h1>

          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#A1A1AA] sm:text-lg">
            Turn your idea, AI artwork, or custom PC painting into a print-ready heavyweight tee.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <button
              onClick={() => scrollTo(studioRef.current)}
              className="inline-flex items-center gap-2 rounded-md bg-[#F4F1EA] px-6 py-3.5 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Designing Now
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              onClick={() => scrollTo(guideRef.current)}
              className="inline-flex items-center gap-2 rounded-md border border-white/18 bg-[#121214] px-6 py-3.5 text-sm font-medium text-[#F4F1EA] hover:border-[#D4A359] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Read the 10-Step Guide
            </button>
          </div>

          {/* Quiet horizontal spec strip */}
          <div className="mt-12 grid grid-cols-2 gap-x-8 gap-y-4 border-t border-white/10 pt-6 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-[#71717A]">Fabric Weight</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums">
                240–260 GSM
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#71717A]">Recommended File</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums">
                3600 × 4800 px
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#71717A]">Color &amp; Resolution</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums">
                300 DPI · sRGB
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#71717A]">Sample Minimum</p>
              <p className="mt-1 font-mono text-sm font-semibold text-[#D4A359] tabular-nums">
                1 Test Piece
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── ADD-ON: TWO-MODE T-SHIRT CUSTOMIZER (SIMPLE & PRO) + CELEBRATION MODAL ─── */}
      <TwoModeCustomizer
        onAddCustomToBag={onAddCustomToBag}
        onEquipInCloset={onEquipInCloset}
      />

      {/* ─── SECTION 2: INTERACTIVE DESIGN STUDIO & PRINT-READY CHECKER ─── */}
      <section
        id="custom-studio"
        ref={studioRef}
        className="scroll-mt-20 border-b border-white/10 px-5 py-16 sm:px-8 lg:px-12 lg:py-20"
      >
        <div className="mx-auto max-w-[1280px]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs text-[#D4A359]">01. Interactive Studio</p>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F4F1EA] sm:text-3xl">
                Design Studio &amp; Print-Ready Checker
              </h2>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              All checks run locally inside your browser before you add to bag.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
            {/* LEFT: Live 2D / 3D Mockup Stage */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-xl border border-white/12 bg-[#0F0F12] p-4 sm:p-5">
                {/* Stage toolbar */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 rounded-md border border-white/12 bg-[#0A0A0A] p-0.5">
                    <button
                      onClick={() => setPreviewMode('2d')}
                      className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        previewMode === '2d'
                          ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                          : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      2D Flat-Lay
                    </button>
                    <button
                      onClick={() => setPreviewMode('3d')}
                      className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        previewMode === '3d'
                          ? 'bg-[#D4A359] text-[#0A0A0A]'
                          : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      <Box className="h-3.5 w-3.5" />
                      3D Drape
                    </button>
                  </div>

                  <p className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                    {colorObj.label} · {placement.side === 'back' ? 'Back View' : 'Front View'} ·{' '}
                    {placement.dimensions}
                  </p>
                </div>

                {/* Mockup viewport */}
                <div className="relative aspect-[3/4] max-h-[600px] w-full overflow-hidden rounded-lg bg-[#0A0A0A]">
                  {previewMode === '3d' ? (
                    <Inline3DPreview
                      color={garmentColor}
                      side={placement.side}
                      artworkUrl={uploadedDataUrl}
                      placementKey={placementKey}
                      bounds={printZoneBounds}
                    />
                  ) : (
                    <ProtectedMockup
                      watermarkText={uploadedDataUrl ? 'AURA SPACE · PREVIEW' : undefined}
                      className="flex h-full w-full items-center justify-center bg-[#0D0D10]"
                    >
                      {/* Base garment photo cutout tinted to exact colorway */}
                      <img
                        src={tintedBlankUrl}
                        alt={`${colorObj.label} ${gsm} GSM ${placement.side} tee mockup`}
                        draggable={false}
                        className="h-full w-full object-contain pointer-events-none select-none"
                      />

                      {/* Live print zone overlay */}
                      <div
                        className={`pointer-events-none absolute flex items-center justify-center transition-all duration-150 ${
                          !uploadedDataUrl
                            ? 'rounded border border-dashed border-[#D4A359]/55 bg-[#D4A359]/[0.06]'
                            : ''
                        }`}
                        style={{
                          left: printZoneBounds.left,
                          top: printZoneBounds.top,
                          width: printZoneBounds.width,
                          height: printZoneBounds.height,
                        }}
                      >
                        {uploadedDataUrl ? (
                          <img
                            src={uploadedDataUrl}
                            alt="Uploaded custom graphic preview"
                            draggable={false}
                            className="h-full w-full object-contain pointer-events-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]"
                            style={{
                              opacity: printMethod === 'dtg' ? 0.91 : 0.97,
                              mixBlendMode: garmentColor === 'bone' ? 'multiply' : 'normal',
                            }}
                          />
                        ) : (
                          <div className="px-2 text-center">
                            <p className="font-mono text-[10px] font-medium text-[#D4A359]">
                              {placement.dimensions}
                            </p>
                            <p className="mt-0.5 text-[10px] text-[#9CA3AF]">
                              Safe print zone
                            </p>
                          </div>
                        )}
                      </div>
                    </ProtectedMockup>
                  )}
                </div>

                {/* Live Scale & Vertical Position sliders */}
                <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="lab-scale" className="font-medium text-[#F4F1EA]">
                        Graphic Scale
                      </label>
                      <span className="font-mono text-[#D4A359] tabular-nums">{scalePct}%</span>
                    </div>
                    <input
                      id="lab-scale"
                      type="range"
                      min={40}
                      max={140}
                      value={scalePct}
                      onChange={(e) => setScalePct(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-[#D4A359]"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="lab-offset-y" className="font-medium text-[#F4F1EA]">
                        Vertical Position
                      </label>
                      <span className="font-mono text-[#D4A359] tabular-nums">
                        {offsetYPct > 0 ? `+${offsetYPct}%` : `${offsetYPct}%`}
                      </span>
                    </div>
                    <input
                      id="lab-offset-y"
                      type="range"
                      min={-25}
                      max={25}
                      value={offsetYPct}
                      onChange={(e) => setOffsetYPct(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/15 accent-[#D4A359]"
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px] text-[#71717A]">
                  <span>
                    Est. print width:{' '}
                    <span className="font-mono text-[#F4F1EA] tabular-nums">
                      {((placement.targetWidthIn * scalePct) / 100).toFixed(1)}&quot;
                    </span>
                  </span>
                  <button
                    onClick={() => {
                      setScalePct(100);
                      setOffsetYPct(0);
                    }}
                    className="inline-flex items-center gap-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset position
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT: Controls & Drag-and-Drop Transparent PNG Checker */}
            <div className="lg:col-span-5 space-y-6">
              {/* Base Garment Color */}
              <div className="border-b border-white/10 pb-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#F4F1EA]">Base Garment Color</span>
                  <span className="text-[#9CA3AF]">{colorObj.label}</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {COLOR_OPTIONS.map((c) => {
                    const active = garmentColor === c.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => setGarmentColor(c.id)}
                        className={`flex flex-col items-start gap-2 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#D4A359] bg-[#18181C]'
                            : 'border-white/12 bg-[#121214] hover:border-white/30'
                        }`}
                      >
                        <span
                          className={`flex h-6 w-6 items-center justify-center rounded-full border ${c.borderHint}`}
                          style={{ backgroundColor: c.swatchHex }}
                        >
                          {active && (
                            <Check
                              className={`h-3.5 w-3.5 ${
                                c.id === 'bone' ? 'text-[#0A0A0A]' : 'text-[#F4F1EA]'
                              }`}
                            />
                          )}
                        </span>
                        <span className="text-xs font-medium text-[#F4F1EA] leading-tight">
                          {c.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* GSM Weight & Size */}
              <div className="grid grid-cols-1 gap-5 border-b border-white/10 pb-6 sm:grid-cols-2 lg:grid-cols-1">
                <div>
                  <span className="text-xs font-semibold text-[#F4F1EA]">Heavyweight Blank</span>
                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    {([240, 260] as Array<240 | 260>).map((w) => (
                      <button
                        key={w}
                        onClick={() => setGsm(w)}
                        className={`rounded-md border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          gsm === w
                            ? 'border-[#F4F1EA] bg-[#F4F1EA] text-[#0A0A0A]'
                            : 'border-white/12 bg-[#121214] text-[#D4D4D8] hover:border-[#D4A359]'
                        }`}
                      >
                        <span className="block font-mono text-xs font-bold tabular-nums">
                          {w} GSM
                        </span>
                        <span
                          className={`block text-[10px] ${
                            gsm === w ? 'text-[#0A0A0A]/75' : 'text-[#9CA3AF]'
                          }`}
                        >
                          {w === 240 ? 'Oversized Boxy' : 'Flagship Heavyweight'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold text-[#F4F1EA]">Sample Size</span>
                  <div className="mt-2.5 grid grid-cols-5 gap-1.5">
                    {SIZES.map((sz) => (
                      <button
                        key={sz}
                        onClick={() => setSize(sz)}
                        className={`rounded-md border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          size === sz
                            ? 'border-[#F4F1EA] bg-[#F4F1EA] text-[#0A0A0A]'
                            : 'border-white/12 bg-[#121214] text-[#D4D4D8] hover:border-[#D4A359]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Print Placement */}
              <div className="border-b border-white/10 pb-6">
                <span className="text-xs font-semibold text-[#F4F1EA]">Print Placement</span>
                <div className="mt-2.5 space-y-2">
                  {PLACEMENT_OPTIONS.map((p) => {
                    const active = placementKey === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => setPlacementKey(p.id)}
                        className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#D4A359] bg-[#18181C]'
                            : 'border-white/12 bg-[#121214] hover:border-white/30'
                        }`}
                      >
                        <div>
                          <span className="block text-sm font-medium text-[#F4F1EA]">
                            {p.label}
                          </span>
                          <span className="block font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                            {p.dimensions} · {p.side === 'back' ? 'Back panel' : 'Front panel'}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-[#D4A359] tabular-nums">
                          +{formatINR(PRICING_CONFIG.printZones[p.zone].surcharge)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Print Method */}
              <div className="border-b border-white/10 pb-6">
                <span className="text-xs font-semibold text-[#F4F1EA]">Print Method</span>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                  {METHOD_OPTIONS.map((m) => {
                    const active = printMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        onClick={() => setPrintMethod(m.id)}
                        className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#D4A359] bg-[#18181C]'
                            : 'border-white/12 bg-[#121214] hover:border-white/30'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-display text-sm font-bold text-[#F4F1EA]">
                            {m.label}
                          </span>
                          <span className="font-mono text-[10px] text-[#D4A359] tabular-nums">
                            {m.surcharge > 0 ? `+${formatINR(m.surcharge)}` : 'Incl.'}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] leading-snug text-[#9CA3AF]">
                          {m.shortDesc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Drag-and-Drop Transparent PNG Uploader + Live Automated Checker */}
              <div id="png-uploader" ref={uploaderRef} className="scroll-mt-24 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F1EA]">
                    Upload Transparent PNG
                  </span>
                  <button
                    onClick={handleLoadSample}
                    className="text-[11px] font-medium text-[#D4A359] hover:text-[#F4F1EA] underline-offset-4 hover:underline cursor-pointer"
                  >
                    Load sample PNG
                  </button>
                </div>

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    void handleFile(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-5 py-7 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-[#D4A359] bg-[#D4A359]/10'
                      : 'border-white/22 bg-[#121214] hover:border-[#D4A359]/70'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".png,image/*"
                    className="hidden"
                    onChange={(e) => void handleFile(e.target.files?.[0])}
                  />
                  {uploadedDataUrl && inspection ? (
                    <div className="flex w-full items-center gap-3 text-left">
                      <div
                        className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-white/12 p-1"
                        style={{
                          backgroundImage:
                            'linear-gradient(45deg, #1e1e22 25%, transparent 25%), linear-gradient(-45deg, #1e1e22 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #1e1e22 75%), linear-gradient(-45deg, transparent 75%, #1e1e22 75%)',
                          backgroundSize: '12px 12px',
                          backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                          backgroundColor: '#111114',
                        }}
                      >
                        <img
                          src={uploadedDataUrl}
                          alt={inspection.fileName}
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-[#F4F1EA]">
                          {inspection.fileName}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                          {inspection.widthPx} × {inspection.heightPx} px ·{' '}
                          {formatBytes(inspection.fileSizeBytes)}
                        </p>
                        <p className="mt-1 text-[11px] text-[#D4A359]">Click or drop to replace</p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          clearArtwork();
                        }}
                        aria-label="Remove uploaded artwork"
                        className="rounded-md p-1.5 text-[#9CA3AF] hover:bg-white/10 hover:text-[#F4F1EA] cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="h-6 w-6 text-[#D4A359]" />
                      <p className="mt-3 text-sm font-medium text-[#F4F1EA]">
                        {isCheckingFile
                          ? 'Inspecting artwork...'
                          : 'Drag & drop your transparent PNG here'}
                      </p>
                      <p className="mt-1 text-xs text-[#9CA3AF]">
                        or click to browse · Recommended 3600 × 4800 px at 300 DPI
                      </p>
                    </>
                  )}
                </div>

                {inspectError && (
                  <p className="flex items-center gap-1.5 text-xs text-red-400">
                    <XCircle className="h-3.5 w-3.5 shrink-0" />
                    {inspectError}
                  </p>
                )}

                {/* Automated Print-Ready Checker Readout */}
                <div className="rounded-xl border border-white/10 bg-[#121214] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F4F1EA]">
                    <FileImage className="h-3.5 w-3.5 text-[#D4A359]" />
                    Automated Print-Ready Check
                  </div>

                  {/* 1. File Type */}
                  <div className="flex items-start gap-2.5 text-xs">
                    {!inspection ? (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                    ) : inspection.isPng ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F4F1EA]">File Type</span>
                        <span
                          className={`font-mono text-[11px] ${
                            !inspection
                              ? 'text-[#71717A]'
                              : inspection.isPng
                              ? 'text-emerald-400'
                              : 'text-red-400'
                          }`}
                        >
                          {!inspection ? 'Pending' : inspection.isPng ? 'PNG · Pass' : 'Not PNG · Flag'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                        {!inspection
                          ? 'Must be an exported .PNG file with alpha channel support.'
                          : inspection.isPng
                          ? 'Valid PNG format confirmed.'
                          : `Detected "${inspection.mimeType || 'non-PNG'}". Re-export as transparent PNG.`}
                      </p>
                    </div>
                  </div>

                  {/* 2. Transparency Check */}
                  <div className="flex items-start gap-2.5 border-t border-white/8 pt-3 text-xs">
                    {!inspection ? (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                    ) : inspection.backgroundWarning ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F4F1EA]">Transparency Status</span>
                        <span
                          className={`font-mono text-[11px] ${
                            !inspection
                              ? 'text-[#71717A]'
                              : inspection.backgroundWarning
                              ? 'text-amber-400'
                              : 'text-emerald-400'
                          }`}
                        >
                          {!inspection
                            ? 'Pending'
                            : inspection.backgroundWarning
                            ? 'Box Warning'
                            : 'Transparent · Pass'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                        {!inspection
                          ? 'Checks outer edges to flag accidental solid background rectangles.'
                          : inspection.backgroundWarning ||
                            `Clean alpha cutout (${Math.round(inspection.transparentRatio * 100)}% open background). Zero solid box detected.`}
                      </p>
                    </div>
                  </div>

                  {/* 3. Resolution / DPI Check */}
                  <div className="flex items-start gap-2.5 border-t border-white/8 pt-3 text-xs">
                    {!resCheck ? (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                    ) : resCheck.status === 'optimal' ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : resCheck.status === 'good' ? (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[#F4F1EA]">Resolution &amp; DPI</span>
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            !resCheck
                              ? 'text-[#71717A]'
                              : resCheck.status === 'optimal'
                              ? 'text-emerald-400'
                              : resCheck.status === 'good'
                              ? 'text-amber-400'
                              : 'text-red-400'
                          }`}
                        >
                          {!resCheck
                            ? '3600×4800 @ 300'
                            : resCheck.status === 'optimal'
                            ? 'Optimal · 300 DPI+'
                            : resCheck.status === 'good'
                            ? `~${resCheck.effectiveDpi} DPI · Good`
                            : `~${resCheck.effectiveDpi} DPI · Low`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                        {resCheck
                          ? resCheck.summary
                          : 'Recommend 3600 × 4800 px at 300 DPI (sRGB) for crisp heavyweight prints.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── SECTION 3: INTERACTIVE 10-STEP CREATION GUIDE ─── */}
      <section
        id="creation-guide"
        ref={guideRef}
        className="scroll-mt-20 px-5 py-16 sm:px-8 lg:px-12 lg:py-20"
      >
        <div className="mx-auto max-w-[1040px]">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs text-[#D4A359]">02. Prep Checklist</p>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-[#F4F1EA] sm:text-3xl">
                10-Step Creation Guide
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#9CA3AF]">
                Follow this workflow from raw idea to wash-tested 240–260 GSM heavyweight piece.
              </p>
            </div>
            <div className="font-mono text-xs text-[#A1A1AA] tabular-nums">
              {completedSteps.length} / {CREATION_STEPS.length} checked off
            </div>
          </div>

          <div className="mt-8 space-y-2.5">
            {CREATION_STEPS.map((step) => {
              const isOpen = openStep === step.num;
              const isDone = completedSteps.includes(step.num);
              return (
                <div
                  key={step.num}
                  className={`rounded-xl border transition-colors ${
                    isOpen
                      ? 'border-[#D4A359]/55 bg-[#121214]'
                      : 'border-white/10 bg-[#0F0F12] hover:border-white/22'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenStep(isOpen ? 0 : step.num)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center gap-4 px-5 py-4 text-left cursor-pointer"
                  >
                    <span
                      onClick={(e) => toggleStepDone(step.num, e)}
                      role="checkbox"
                      aria-checked={isDone}
                      aria-label={`Mark Step ${step.num} complete`}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold transition-colors tabular-nums ${
                        isDone
                          ? 'border-[#D4A359] bg-[#D4A359] text-[#0A0A0A]'
                          : 'border-white/20 text-[#9CA3AF] hover:border-[#D4A359]'
                      }`}
                    >
                      {isDone ? <Check className="h-3.5 w-3.5" /> : step.num}
                    </span>

                    <div className="min-w-0 flex-1">
                      <span className="block font-display text-sm font-semibold text-[#F4F1EA] sm:text-base">
                        Step {step.num}: {step.title}
                      </span>
                      <span className="block text-xs text-[#9CA3AF]">{step.summary}</span>
                    </div>

                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#9CA3AF] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#D4A359]' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="border-t border-white/8 px-5 py-5 sm:pl-16 space-y-4">
                      <p className="text-sm leading-relaxed text-[#D4D4D8]">{step.details}</p>

                      {step.copyPrompt && (
                        <div className="rounded-lg border border-white/12 bg-[#0A0A0A] p-4">
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <code className="font-mono text-xs leading-relaxed text-[#F4F1EA]">
                              {step.copyPrompt}
                            </code>
                            <button
                              type="button"
                              onClick={copyPrompt}
                              className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                                copiedPrompt
                                  ? 'bg-emerald-500 text-[#0A0A0A]'
                                  : 'bg-[#F4F1EA] text-[#0A0A0A] hover:bg-[#D4A359]'
                              }`}
                            >
                              {copiedPrompt ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Prompt
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-xs text-[#D4A359]">
                        Studio note: <span className="text-[#A1A1AA]">{step.tip}</span>
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── SECTION 4: STICKY CHECKOUT & COPYRIGHT CONFIRMATION BAR ─── */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-white/14 bg-[#0D0D0F]/96 px-4 py-3 sm:px-6 lg:px-10 shadow-[0_-12px_40px_rgba(0,0,0,0.65)]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Selected spec summary + mandatory copyright checkbox */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#A1A1AA]">
              <span className="font-semibold text-[#F4F1EA] tabular-nums">
                {gsm} GSM Heavyweight
              </span>
              <span aria-hidden="true">·</span>
              <span>{placement.label}</span>
              <span aria-hidden="true">·</span>
              <span>{method.label}</span>
              <span aria-hidden="true">·</span>
              <span>Size {size}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-[#D4A359] tabular-nums">
                {formatINR(unitPrice)}
              </span>
            </div>

            <label className="flex items-start gap-2.5 text-[11px] leading-snug text-[#D4D4D8] cursor-pointer">
              <input
                type="checkbox"
                checked={copyrightConfirmed}
                onChange={(e) => {
                  setCopyrightConfirmed(e.target.checked);
                  if (e.target.checked) setOrderNotice(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/30 bg-[#0A0A0A] accent-[#D4A359] cursor-pointer"
              />
              <span>
                I confirm this artwork is original, parody, or properly licensed and contains no raw
                movie screenshots or trademarked logos.
              </span>
            </label>

            {orderNotice && (
              <p className="flex items-center gap-1.5 text-[11px] text-amber-400">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                {orderNotice}
              </p>
            )}
          </div>

          {/* Primary CTA */}
          <div className="flex shrink-0 items-center gap-3">
            <button
              type="button"
              onClick={() => void handleOrderSample()}
              disabled={isOrdering}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-6 py-3 text-sm font-bold transition-colors whitespace-nowrap lg:w-auto cursor-pointer ${
                copyrightConfirmed
                  ? 'bg-[#D4A359] text-[#0A0A0A] hover:bg-[#F4F1EA]'
                  : 'border border-white/16 bg-[#18181C] text-[#9CA3AF] hover:border-white/30'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              {isOrdering ? 'Preparing Sample...' : 'Order 1 Test Sample'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
