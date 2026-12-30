import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Check,
  ChevronRight,
  RotateCcw,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Truck,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PRICING_CONFIG, formatINR } from '../config/pricing';
import { PRODUCTS } from '../data/catalog';
import { playHangerClickSound } from '../lib/audio';
import {
  buildSharedGarmentRig,
  createConcreteBackdropTexture,
  createFabricMaterial,
  createMarbleTexture,
  createRoomMaterials,
  createShowroomLights,
  isSoftwareWebGL,
  resolveClothHex,
} from '../lib/garment3d';
import { disposeObject3D, parseGlbFileToShowroomGroup } from '../lib/glbLoader';
import {
  ArtworkLayout,
  CameraPreset,
  EquippedClosetDesign,
  GARMENT_COLOR_HEX,
  GarmentColor,
  LightingPreset,
  Product,
  RoutePage,
  ShirtSize,
} from '../types';
import { TeeMockup } from './TeeMockup';

interface ClosetMode3DProps {
  equippedDesign: EquippedClosetDesign;
  onSelectProduct: (product: Product) => void;
  onAddToBag: (design: EquippedClosetDesign, size: ShirtSize) => void;
  onBuyNow: (design: EquippedClosetDesign, size: ShirtSize) => void;
  onCustomizeInLab: (design: EquippedClosetDesign) => void;
  onNavigate: (page: RoutePage) => void;
}

const SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

const SIZE_CHART: Array<{ size: ShirtSize; chest: string; length: string; shoulder: string; fit: string }> = [
  { size: 'S', chest: '44"', length: '27.5"', shoulder: '21.0"', fit: "5'5\" – 5'8\"" },
  { size: 'M', chest: '46"', length: '28.5"', shoulder: '21.8"', fit: "5'8\" – 5'10\"" },
  { size: 'L', chest: '48"', length: '29.5"', shoulder: '22.5"', fit: "5'10\" – 6'1\"" },
  { size: 'XL', chest: '50"', length: '30.5"', shoulder: '23.2"', fit: "6'1\" – 6'3\"" },
  { size: 'XXL', chest: '52"', length: '31.5"', shoulder: '24.0"', fit: "6'2\"+" },
];

const RACK_PRODUCTS: Product[] = [
  PRODUCTS.find((p) => p.id === 'ii-car-01')!,
  PRODUCTS.find((p) => p.id === 'ii-ani-01')!,
  PRODUCTS.find((p) => p.id === 'ee-myt-01')!,
  PRODUCTS.find((p) => p.id === 'ii-car-07')!,
  PRODUCTS.find((p) => p.id === 'ee-myt-02')!,
  PRODUCTS.find((p) => p.id === 'ee-myt-04')!,
  PRODUCTS.find((p) => p.id === 'ii-car-04')!,
  PRODUCTS.find((p) => p.id === 'ee-myt-07')!,
];

// Fixed user viewpoint inside the dark charcoal studio — camera NEVER moves
const FIXED_CAMERA_POS: [number, number, number] = [0, 1.44, 3.16];
const FIXED_CAMERA_TARGET: [number, number, number] = [0.0, 1.38, 0];

const SHIRT_ANGLE_PRESETS: Record<CameraPreset, { rotY: number; label: string }> = {
  front: { rotY: 0, label: 'Front' },
  overview: { rotY: 0.36, label: '3/4' },
  mirror: { rotY: Math.PI * 0.5, label: 'Side' },
  back: { rotY: Math.PI, label: 'Back' },
};

const LIGHTING_CONFIGS: Record<
  LightingPreset,
  {
    label: string;
    bg: number;
    fog: number;
    fogDensity: number;
    envInt: number;
    warmColor: number;
    warmInt: number;
    rimColor: number;
    rimInt: number;
    backWarmInt: number;
    fillSky: number;
    fillGround: number;
    fillInt: number;
    ledColor: number;
    ledInt: number;
    showMansionProps: boolean;
  }
> = {
  'studio-daylight': {
    label: 'Studio Photo',
    bg: 0x111114,
    fog: 0x111114,
    fogDensity: 0.055,
    envInt: 0.24,
    warmColor: 0xfff4e4,
    warmInt: 2.05,
    rimColor: 0xc2daf4,
    rimInt: 1.35,
    backWarmInt: 0.85,
    fillSky: 0xc8ced8,
    fillGround: 0x101012,
    fillInt: 0.42,
    ledColor: 0xe5e7eb,
    ledInt: 0.25,
    showMansionProps: false,
  },
  'warm-mansion': {
    label: 'Mansion Gold',
    bg: 0x0b0b0e,
    fog: 0x0b0b0e,
    fogDensity: 0.085,
    envInt: 0.28,
    warmColor: 0xffc978,
    warmInt: 2.1,
    rimColor: 0x00f2ff,
    rimInt: 1.3,
    backWarmInt: 0.9,
    fillSky: 0xd4dbe6,
    fillGround: 0x1d1611,
    fillInt: 0.48,
    ledColor: 0xffae00,
    ledInt: 1.35,
    showMansionProps: true,
  },
  'midnight-neon': {
    label: 'Midnight Neon',
    bg: 0x060a11,
    fog: 0x060a11,
    fogDensity: 0.085,
    envInt: 0.26,
    warmColor: 0x5cc8ff,
    warmInt: 2.0,
    rimColor: 0xf59e0b,
    rimInt: 1.65,
    backWarmInt: 0.95,
    fillSky: 0x06b6d4,
    fillGround: 0x11101d,
    fillInt: 0.45,
    ledColor: 0x00f2ff,
    ledInt: 1.6,
    showMansionProps: true,
  },
};

const _pointer = new THREE.Vector2();

export function ClosetMode3D({
  equippedDesign,
  onSelectProduct,
  onAddToBag,
  onBuyNow,
  onCustomizeInLab,
  onNavigate,
}: ClosetMode3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [lighting, setLighting] = useState<LightingPreset>('studio-daylight');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('front');
  const [selectedSize, setSelectedSize] = useState<ShirtSize>('L');
  const [colorOverride, setColorOverride] = useState<GarmentColor | null>(null);
  const [viewMode, setViewMode] = useState<'3d' | 'photo'>('3d');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [deliveryResult, setDeliveryResult] = useState<string | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [importedGlbName, setImportedGlbName] = useState<string | null>(null);
  const [glbBusy, setGlbBusy] = useState(false);
  const [glbError, setGlbError] = useState<string | null>(null);
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const activeProduct = useMemo(
    () => PRODUCTS.find((p) => p.id === equippedDesign.productId) || null,
    [equippedDesign.productId]
  );

  const activeColor: GarmentColor = colorOverride || equippedDesign.color;
  const activeDesign: EquippedClosetDesign = useMemo(
    () => ({ ...equippedDesign, color: activeColor }),
    [equippedDesign, activeColor]
  );

  // Reset colorway override when switching shirts
  useEffect(() => {
    setColorOverride(null);
  }, [equippedDesign.id]);

  const lightingRef = useRef(lighting);
  const soundRef = useRef(soundEnabled);
  const autoRotateRef = useRef(autoRotate);
  const activeDesignRef = useRef(activeDesign);
  const onSelectProductRef = useRef(onSelectProduct);

  lightingRef.current = lighting;
  soundRef.current = soundEnabled;
  autoRotateRef.current = autoRotate;
  activeDesignRef.current = activeDesign;
  onSelectProductRef.current = onSelectProduct;

  const sceneApiRef = useRef<{
    applyEquippedTexture: (design: EquippedClosetDesign) => void;
    applyLighting: (preset: LightingPreset) => void;
    rotateShirtTo: (preset: CameraPreset) => void;
    setImportedGlb: (group: THREE.Group | null) => void;
    getMaxAnisotropy: () => number;
  } | null>(null);

  useEffect(() => {
    sceneApiRef.current?.applyLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    sceneApiRef.current?.applyEquippedTexture(activeDesign);
  }, [activeDesign]);

  useEffect(() => {
    sceneApiRef.current?.rotateShirtTo(equippedDesign.placement === 'back' ? 'back' : 'front');
  }, [equippedDesign.id, equippedDesign.placement]);

  const checkDeliveryPin = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = pincode.replace(/\D/g, '');
    if (digits.length !== 6) {
      setDeliveryResult('Enter a valid 6-digit Indian PIN code.');
      return;
    }
    const metro = /^(11|40|56|50|60|70|41|12|30|38)/.test(digits);
    const days = metro ? '3–4 business days' : '5–7 business days';
    setDeliveryResult(`Insured delivery in ${days} · Prepaid & COD available.`);
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = isSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL unavailable. Use Studio Flat-Lay or Quick Shop to inspect garments.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 900, container.clientHeight || 680);
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('3D preview paused. Switch to Studio Flat-Lay or Quick Shop.');
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const initialLight = LIGHTING_CONFIGS[lightingRef.current];
    scene.background = new THREE.Color(initialLight.bg);
    scene.fog = new THREE.FogExp2(initialLight.fog, initialLight.fogDensity);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = initialLight.envInt;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 900) / (container.clientHeight || 680),
      0.1,
      40
    );
    // Camera is strictly locked — ONLY the central t-shirt rotates
    camera.position.set(...FIXED_CAMERA_POS);
    camera.lookAt(...FIXED_CAMERA_TARGET);

    // ─── STUDIO & MANSION LIGHTING RIG (shared rig) ───
    const { warmLight, rimLight, backWarmRim, hemiLight } = createShowroomLights(scene, isSoftwareGl);

    // ─── MANSION SHOWROOM MATERIALS (shared config) ───
    const roomMaterials = createRoomMaterials();

    const marbleTex = createMarbleTexture();
    const concreteTex = createConcreteBackdropTexture();
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    marbleTex.anisotropy = maxAniso;
    concreteTex.anisotropy = maxAniso;

    const ledStripMat = new THREE.MeshStandardMaterial({
      color: initialLight.ledColor,
      emissive: initialLight.ledColor,
      emissiveIntensity: initialLight.ledInt,
      roughness: 0.2,
    });

    const brassTrimMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4a359,
      metalness: 0.92,
      roughness: 0.22,
    });

    // ─── STUDIO CONCRETE BACKDROP & OPTIONAL MANSION WALK-IN WARDROBE ───
    const roomGroup = new THREE.Group();

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), roomMaterials.floor);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    roomGroup.add(floor);

    const backWallMat = new THREE.MeshStandardMaterial({
      map: concreteTex,
      roughness: 0.94,
      metalness: 0.03,
    });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.4, 0.22), backWallMat);
    backWall.position.set(0, 2.2, -2.55);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 9), roomMaterials.walls);
    leftWall.position.set(-4.2, 2.2, 0.6);
    roomGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 9), roomMaterials.walls);
    rightWall.position.set(4.2, 2.2, 0.6);
    roomGroup.add(rightWall);

    scene.add(roomGroup);

    // Mansion cabinetry, side rails, mirror & pedestal — hidden in clean Studio Photo mode
    const mansionExtrasGroup = new THREE.Group();
    mansionExtrasGroup.visible = initialLight.showMansionProps;

    // Symmetrical framing pilasters & vertical LEDs (NO center px=0 bar blocking the garment!)
    [-3.2, -1.75, 1.75, 3.2].forEach((px) => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.11, 4.2, 0.45), roomMaterials.racks);
      pilaster.position.set(px, 2.1, -2.28);
      mansionExtrasGroup.add(pilaster);

      const led = new THREE.Mesh(new THREE.BoxGeometry(0.024, 3.6, 0.03), ledStripMat);
      led.position.set(px, 2.0, -2.05);
      mansionExtrasGroup.add(led);
    });

    // Top cove shelf & glowing strip
    const topShelf = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.08, 0.65), roomMaterials.racks);
    topShelf.position.set(0, 3.35, -2.18);
    mansionExtrasGroup.add(topShelf);

    const topLed = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.03, 0.05), ledStripMat);
    topLed.position.set(0, 3.3, -1.9);
    mansionExtrasGroup.add(topLed);

    // Collector rigid magnetic apparel boxes stacked symmetrically on upper shelf
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.65, metalness: 0.15 });
    [-2.4, -0.8, 0.8, 2.4].forEach((bx, idx) => {
      for (let s = 0; s < (idx % 2 === 0 ? 2 : 1); s++) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.42), boxMat);
        box.position.set(bx, 3.47 + s * 0.17, -2.18);
        mansionExtrasGroup.add(box);
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.025, 0.43), brassTrimMat);
        clasp.position.set(bx, 3.47 + s * 0.17, -2.18);
        mansionExtrasGroup.add(clasp);
      }
    });

    // Full-length recessed mirror on back-right bay
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.7, 0.08), roomMaterials.racks);
    mirrorFrame.position.set(2.45, 1.48, -2.4);
    mansionExtrasGroup.add(mirrorFrame);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 2.58), roomMaterials.mirror);
    mirrorGlass.position.set(2.45, 1.48, -2.35);
    mansionExtrasGroup.add(mirrorGlass);

    // Brushed dark metal side hanging rails
    const railGeo = new THREE.CylinderGeometry(0.018, 0.018, 2.6, 16);
    const leftRail = new THREE.Mesh(railGeo, roomMaterials.racks);
    leftRail.rotation.z = Math.PI / 2;
    leftRail.position.set(-2.45, 2.28, -1.72);
    mansionExtrasGroup.add(leftRail);

    const rightRail = new THREE.Mesh(railGeo, roomMaterials.racks);
    rightRail.rotation.z = Math.PI / 2;
    rightRail.position.set(2.45, 2.28, -1.72);
    mansionExtrasGroup.add(rightRail);

    // Subtle draped hanging rack garments flanking the showroom
    const clickableMeshes: THREE.Mesh[] = [];

    RACK_PRODUCTS.slice(0, 6).forEach((product, idx) => {
      const isLeft = idx < 3;
      const local = isLeft ? idx : idx - 3;
      const hGroup = new THREE.Group();

      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 8, 16, Math.PI * 1.4), brassTrimMat);
      hook.position.y = 0.02;
      hGroup.add(hook);

      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.018), roomMaterials.racks);
      bar.position.y = -0.03;
      hGroup.add(bar);

      const rackShirtMat = createFabricMaterial(resolveClothHex(product.baseColor));
      const garmentMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.62, 16), rackShirtMat);
      garmentMesh.scale.set(1.05, 1, 0.28);
      garmentMesh.position.y = -0.36;
      garmentMesh.userData = { product };
      hGroup.add(garmentMesh);
      clickableMeshes.push(garmentMesh);

      hGroup.position.set(isLeft ? -2.95 + local * 0.56 : 1.8 + local * 0.56, 2.26, -1.72);
      hGroup.rotation.y = isLeft ? 0.22 : -0.22;
      mansionExtrasGroup.add(hGroup);
    });

    // Subtle dark marble plinth (only visible in Mansion/Neon modes, never cluttering Studio Photo hem AO)
    const plinthBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.76, 0.82, 0.22, 64),
      new THREE.MeshPhysicalMaterial({
        map: marbleTex,
        roughness: 0.25,
        metalness: 0.2,
        clearcoat: 0.65,
        clearcoatRoughness: 0.14,
      })
    );
    plinthBase.position.y = 0.11;
    plinthBase.receiveShadow = true;
    mansionExtrasGroup.add(plinthBase);

    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.012, 12, 64), brassTrimMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.22;
    mansionExtrasGroup.add(brassRing);

    scene.add(mansionExtrasGroup);

    // ─── SHARED 3D GARMENT RIG (Photoreal Cutout + Cotton-Weave Print Blending) ───
    const teePivot = new THREE.Group();
    teePivot.position.set(0, 1.54, 0);

    const garmentRig = buildSharedGarmentRig({
      maxAnisotropy: maxAniso,
      isSoftwareGl,
      initialColor: activeDesignRef.current.color,
      torsoSegU: 64,
      torsoSegV: 48,
    });
    teePivot.add(garmentRig.group);
    let activeGlbGroup: THREE.Group | null = null;
    scene.add(teePivot);

    // Dynamic real-time Studio-to-3D artwork & colorway sync
    let disposed = false;
    const applyEquippedTexture = (design: EquippedClosetDesign) => {
      if (disposed) return;

      const matchProduct = design.productId
        ? PRODUCTS.find((p) => p.id === design.productId)
        : PRODUCTS.find((p) => p.motif === design.motif);
      const matchVariation =
        matchProduct && design.variationId
          ? matchProduct.variations.find((v) => v.id === design.variationId)
          : undefined;

      const layout: ArtworkLayout =
        design.layoutStyle ||
        matchVariation?.layoutStyle ||
        matchProduct?.layoutStyle ||
        (design.placement === 'back' ? 'full-bleed-back' : 'asym-chest-shoulder');

      const placement = design.placement || matchVariation?.printPlacement || matchProduct?.printPlacement || 'front';
      const fallbackHero = matchVariation?.heroImage || matchProduct?.heroImage;

      // Sync exact front & back URLs from Studio view directly into the 3D shader pipeline
      let frontArtworkUrl = design.frontArtworkUrl;
      let backArtworkUrl = design.backArtworkUrl;

      if (!frontArtworkUrl && !backArtworkUrl) {
        if (design.customDataUrl) {
          if (placement === 'back') backArtworkUrl = design.customDataUrl;
          else frontArtworkUrl = design.customDataUrl;
        } else if (matchVariation && !matchVariation.isDefault) {
          if (matchVariation.printPlacement === 'back') backArtworkUrl = fallbackHero;
          else frontArtworkUrl = fallbackHero;
        } else if (fallbackHero) {
          if (placement === 'back') backArtworkUrl = fallbackHero;
          else frontArtworkUrl = fallbackHero;
        }
      }

      garmentRig.applyDesign({
        color: design.color,
        primaryPlacement: placement,
        frontArtworkUrl,
        backArtworkUrl,
        isIsolatedGraphic: design.isIsolatedGraphic ?? matchVariation?.isIsolatedGraphic ?? matchProduct?.isIsolatedGraphic,
        tintFilter: design.tintFilter ?? matchVariation?.tintFilter,
        layoutStyle: layout,
        printZoneBounds: design.printZoneBounds ?? matchVariation?.printZoneBounds,
        fallbackMotif: design.motif ?? matchProduct?.motif,
        accentHex: matchVariation?.accentHex ?? matchProduct?.accentHex,
        secondaryHex: matchVariation?.secondaryHex ?? matchProduct?.secondaryHex,
        name: design.name,
      });
    };

    const applyLighting = (preset: LightingPreset) => {
      const cfg = LIGHTING_CONFIGS[preset];
      scene.background = new THREE.Color(cfg.bg);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.set(cfg.fog);
        scene.fog.density = cfg.fogDensity;
      }
      scene.environmentIntensity = cfg.envInt;
      warmLight.color.setHex(cfg.warmColor);
      warmLight.intensity = cfg.warmInt;
      rimLight.color.setHex(cfg.rimColor);
      rimLight.intensity = cfg.rimInt;
      backWarmRim.intensity = cfg.backWarmInt;
      hemiLight.color.setHex(cfg.fillSky);
      hemiLight.groundColor.setHex(cfg.fillGround);
      hemiLight.intensity = cfg.fillInt;
      ledStripMat.color.setHex(cfg.ledColor);
      ledStripMat.emissive.setHex(cfg.ledColor);
      ledStripMat.emissiveIntensity = cfg.ledInt;
      mansionExtrasGroup.visible = cfg.showMansionProps;
    };

    // Rotate t-shirt cleanly to display the chosen print side when equipped
    let targetRotY = activeDesignRef.current.placement === 'back' ? Math.PI : 0;
    teePivot.rotation.y = targetRotY;
    let manualTargetActive = false;

    const rotateShirtTo = (preset: CameraPreset) => {
      targetRotY = SHIRT_ANGLE_PRESETS[preset].rotY;
      manualTargetActive = true;
      setAutoRotate(false);
      autoRotateRef.current = false;
      setCameraPreset(preset);
    };

    const setImportedGlb = (nextGroup: THREE.Group | null) => {
      if (activeGlbGroup) {
        teePivot.remove(activeGlbGroup);
        disposeObject3D(activeGlbGroup);
        activeGlbGroup = null;
      }
      if (nextGroup) {
        activeGlbGroup = nextGroup;
        teePivot.add(nextGroup);
        garmentRig.group.visible = false;
        targetRotY = 0;
        teePivot.rotation.y = 0;
        manualTargetActive = false;
      } else {
        garmentRig.group.visible = true;
      }
    };

    applyEquippedTexture(activeDesignRef.current);
    applyLighting(lightingRef.current);

    sceneApiRef.current = {
      applyEquippedTexture,
      applyLighting,
      rotateShirtTo,
      setImportedGlb,
      getMaxAnisotropy: () => maxAniso,
    };

    // Drag horizontally to spin ONLY the central t-shirt — camera remains 100% fixed
    const raycaster = new THREE.Raycaster();
    let isDraggingShirt = false;
    let dragStartX = 0;
    let lastPointerX = 0;
    let totalDragDist = 0;
    let spinVelocity = 0;

    const handlePointerDown = (e: PointerEvent) => {
      isDraggingShirt = true;
      dragStartX = e.clientX;
      lastPointerX = e.clientX;
      totalDragDist = 0;
      spinVelocity = 0;
      manualTargetActive = false;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isDraggingShirt) return;
      const dx = e.clientX - lastPointerX;
      lastPointerX = e.clientX;
      totalDragDist += Math.abs(e.clientX - dragStartX);
      dragStartX = e.clientX;
      if (Math.abs(dx) > 0) {
        setAutoRotate(false);
        autoRotateRef.current = false;
        const deltaRot = dx * 0.012;
        teePivot.rotation.y += deltaRot;
        targetRotY = teePivot.rotation.y;
        spinVelocity = deltaRot;
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isDraggingShirt) return;
      isDraggingShirt = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      if (totalDragDist < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointer, camera);
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const hitProduct = hits[0].object.userData?.product as Product | undefined;
          if (hitProduct) {
            playHangerClickSound(soundRef.current);
            onSelectProductRef.current(hitProduct);
            rotateShirtTo(hitProduct.printPlacement === 'back' ? 'back' : 'front');
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 900;
      const h = container.clientHeight || 680;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);

      if (!isDraggingShirt) {
        if (manualTargetActive) {
          teePivot.rotation.y = THREE.MathUtils.damp(teePivot.rotation.y, targetRotY, 6.2, dt);
          if (Math.abs(teePivot.rotation.y - targetRotY) < 0.004) {
            teePivot.rotation.y = targetRotY;
            manualTargetActive = false;
          }
        } else if (autoRotateRef.current) {
          teePivot.rotation.y += dt * 0.45;
        } else if (Math.abs(spinVelocity) > 0.0002) {
          teePivot.rotation.y += spinVelocity;
          spinVelocity *= Math.pow(0.06, dt);
        }
      }

      camera.position.set(...FIXED_CAMERA_POS);
      camera.lookAt(...FIXED_CAMERA_TARGET);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      if (activeGlbGroup) {
        teePivot.remove(activeGlbGroup);
        disposeObject3D(activeGlbGroup);
        activeGlbGroup = null;
      }
      garmentRig.dispose();
      marbleTex.dispose();
      concreteTex.dispose();
      backWallMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, []);

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#0A0A0A] lg:grid lg:grid-cols-12">
      {/* LEFT / MAIN STAGE: Fixed-View Luxury Mansion Showroom (ONLY the t-shirt rotates) */}
      <div className="relative h-[54vh] min-h-[380px] overflow-hidden bg-[#0B0B0E] lg:col-span-8 lg:h-[calc(100vh-4rem)]">
        {/* 3D Canvas */}
        <div
          ref={mountRef}
          className={`h-full w-full cursor-grab active:cursor-grabbing ${viewMode === 'photo' ? 'hidden' : 'block'}`}
        />

        {/* Real Studio Flat-Lay Photo Toggle synced to the active product or variation */}
        {viewMode === 'photo' && (
          <div className="flex h-full w-full items-center justify-center bg-[#0F0F12] p-8">
            <div className="h-full max-h-[600px] aspect-[3/4] overflow-hidden rounded-xl border border-white/10">
              {activeProduct ? (
                <TeeMockup
                  product={{
                    ...activeProduct,
                    baseColor: activeColor,
                    printPlacement: activeDesign.placement,
                    layoutStyle: activeDesign.layoutStyle || activeProduct.layoutStyle,
                    heroImage:
                      activeDesign.frontArtworkUrl ||
                      activeDesign.backArtworkUrl ||
                      activeProduct.heroImage,
                    isIsolatedGraphic:
                      activeDesign.isIsolatedGraphic ?? activeProduct.isIsolatedGraphic,
                  }}
                  preferPhoto={Boolean(!activeDesign.variationName && !activeDesign.isIsolatedGraphic)}
                  tintFilter={activeDesign.tintFilter}
                  printZoneBounds={activeDesign.isIsolatedGraphic ? undefined : activeDesign.printZoneBounds}
                />
              ) : (
                <img
                  src={activeDesign.customDataUrl || activeDesign.frontArtworkUrl || activeDesign.backArtworkUrl}
                  alt={activeDesign.name}
                  className="h-full w-full object-contain bg-[#141418] p-8"
                />
              )}
            </div>
          </div>
        )}

        {webglError && viewMode === '3d' && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0B0B0E] p-6 text-center">
            <div className="max-w-sm space-y-3">
              <p className="font-display text-base font-semibold text-[#F4F1EA]">3D View Paused</p>
              <p className="text-xs text-[#9CA3AF]">{webglError}</p>
              <button
                onClick={() => setViewMode('photo')}
                className="rounded-md bg-[#F4F1EA] px-4 py-2 text-xs font-semibold text-[#0A0A0A] cursor-pointer"
              >
                View Studio Photo
              </button>
            </div>
          </div>
        )}

        {/* Top-Left Minimal Mode Toggle: 3D Drape vs Studio Photo + Tripo H3.5 .GLB Importer */}
        <div className="absolute top-4 lg:top-5 left-4 z-20 flex flex-col items-start gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-md border border-white/14 bg-[#0D0D0F]/92 p-0.5">
              <button
                onClick={() => setViewMode('3d')}
                className={`rounded px-3 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  viewMode === '3d' ? 'bg-[#F4F1EA] text-[#0A0A0A]' : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                }`}
              >
                3D Drape
              </button>
              <button
                onClick={() => setViewMode('photo')}
                className={`rounded px-3 py-1.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                  viewMode === 'photo' ? 'bg-[#F4F1EA] text-[#0A0A0A]' : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                }`}
              >
                Studio Photo
              </button>
            </div>

            <input
              ref={glbInputRef}
              type="file"
              accept=".glb,.gltf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file || !sceneApiRef.current) return;
                setGlbError(null);
                setGlbBusy(true);
                parseGlbFileToShowroomGroup(file, sceneApiRef.current.getMaxAnisotropy(), 1.5)
                  .then(({ group }) => {
                    sceneApiRef.current?.setImportedGlb(group);
                    setImportedGlbName(file.name.replace(/\.(glb|gltf)$/i, '').slice(0, 22));
                    setViewMode('3d');
                  })
                  .catch((err: unknown) => {
                    setGlbError(err instanceof Error ? err.message : 'Failed to load .glb model.');
                  })
                  .finally(() => setGlbBusy(false));
              }}
            />
            <button
              type="button"
              disabled={glbBusy}
              onClick={() => glbInputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#D4A359]/45 bg-[#0D0D0F]/92 px-2.5 text-[11px] font-medium text-[#D4A359] hover:border-[#D4A359] hover:text-[#F4F1EA] disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Upload className="h-3 w-3" />
              {glbBusy ? 'Loading...' : importedGlbName ? 'Replace .GLB' : 'Import .GLB'}
            </button>
            {importedGlbName && (
              <button
                type="button"
                onClick={() => {
                  sceneApiRef.current?.setImportedGlb(null);
                  setImportedGlbName(null);
                  setGlbError(null);
                }}
                aria-label="Clear imported 3D model"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-white/14 bg-[#0D0D0F]/92 px-2 text-[11px] text-[#D4D4D8] hover:border-red-400 hover:text-red-300 cursor-pointer"
              >
                <X className="h-3 w-3" />
                {importedGlbName}
              </button>
            )}
          </div>
          {glbError && (
            <p className="max-w-xs rounded-md border border-amber-400/40 bg-[#0D0D0F]/95 px-2.5 py-1.5 text-[10px] text-amber-200">
              {glbError}
            </p>
          )}
        </div>

        {/* Top-Right Compact Lighting & Sound Utilities */}
        <div className="absolute top-4 lg:top-5 right-4 z-20 flex items-center gap-2">
          <button
            onClick={() => setSoundEnabled((v) => !v)}
            aria-label={soundEnabled ? 'Mute hanger audio' : 'Enable hanger audio'}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/14 bg-[#0D0D0F]/92 text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#D4A359]" /> : <VolumeX className="h-3.5 w-3.5 text-[#71717A]" />}
          </button>
          <button
            onClick={() => setAutoRotate((v) => !v)}
            className={`flex h-8 items-center gap-1 rounded-md border px-2.5 text-[11px] font-medium cursor-pointer ${
              autoRotate
                ? 'border-[#D4A359] bg-[#0D0D0F]/92 text-[#D4A359]'
                : 'border-white/14 bg-[#0D0D0F]/92 text-[#9CA3AF] hover:text-[#F4F1EA]'
            }`}
          >
            <RotateCcw className="h-3 w-3" />
            Spin
          </button>
        </div>

        {/* Bottom Showroom Bar: Rotate Shirt Angles + Lighting + Quick Rack Switcher */}
        <div className="absolute bottom-3 left-3 right-3 z-20 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/12 bg-[#0D0D0F]/92 px-3 py-2">
            <div className="flex items-center gap-1">
              <span className="mr-1.5 hidden text-[10px] font-mono text-[#71717A] sm:inline">
                DRAG SHIRT:
              </span>
              {(['front', 'overview', 'mirror', 'back'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  onClick={() => sceneApiRef.current?.rotateShirtTo(preset)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                    cameraPreset === preset
                      ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                      : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                  }`}
                >
                  {SHIRT_ANGLE_PRESETS[preset].label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <Sun className="mr-1 h-3.5 w-3.5 text-[#D4A359]" />
              {(['studio-daylight', 'warm-mansion', 'midnight-neon'] as LightingPreset[]).map((lp) => (
                <button
                  key={lp}
                  onClick={() => setLighting(lp)}
                  className={`rounded px-2 py-1 text-[10px] font-medium whitespace-nowrap cursor-pointer ${
                    lighting === lp
                      ? 'bg-[#D4A359] text-[#0A0A0A]'
                      : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                  }`}
                >
                  {LIGHTING_CONFIGS[lp].label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {RACK_PRODUCTS.map((p) => {
              const selected = activeDesign.productId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    playHangerClickSound(soundEnabled);
                    onSelectProduct(p);
                    sceneApiRef.current?.rotateShirtTo(p.printPlacement === 'back' ? 'back' : 'front');
                  }}
                  className={`rounded-md border px-2.5 py-1.5 text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selected
                      ? 'border-[#D4A359] bg-[#D4A359]/20 text-[#F4F1EA] font-semibold'
                      : 'border-white/12 bg-[#0D0D0F]/92 text-[#A1A1AA] hover:text-[#F4F1EA]'
                  }`}
                >
                  {p.name.split(' — ')[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT PANEL: Real Luxury D2C Product Purchase Rail (SSENSE / Comet Flagship Standard) */}
      <aside className="flex flex-col justify-between border-t border-white/10 bg-[#0F0F12] p-5 sm:p-7 lg:col-span-4 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:border-l lg:border-t-0">
        <div className="space-y-6">
          {/* Breadcrumb & Edition Details */}
          <div>
            <div className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
              <button
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-1 hover:text-[#F4F1EA] cursor-pointer"
              >
                Quick Shop <ChevronRight className="h-3 w-3" />
              </button>
              <span className="font-mono text-[#D4A359]">
                {activeProduct ? `${activeProduct.remaining} left in batch` : '1-of-1 Custom'}
              </span>
            </div>

            <h1 className="mt-2 font-display text-2xl font-bold leading-tight text-[#F4F1EA]">
              {activeDesign.name}
            </h1>
            {activeDesign.variationName && (
              <p className="mt-1 font-mono text-[11px] text-[#D4A359]">
                Sub-Collection · {activeDesign.variationName}
              </p>
            )}

            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold text-[#F4F1EA] tabular-nums">
                {formatINR(activeDesign.price)}
              </span>
              <span className="text-xs text-[#9CA3AF]">Incl. of all taxes · Free collector box</span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
              {activeProduct?.description ||
                'One-off custom heavyweight commission printed with cured 300 DPI clearcoat DTF ink layers.'}
            </p>
          </div>

          {/* Fabric Colorway Switcher */}
          <div className="border-t border-white/10 pt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#F4F1EA]">Colorway</span>
              <span className="text-[#9CA3AF]">{GARMENT_COLOR_HEX[activeColor].label}</span>
            </div>
            <div className="mt-2.5 flex items-center gap-2.5">
              {(['obsidian', 'charcoal', 'bone', 'olive', 'navy'] as GarmentColor[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setColorOverride(c)}
                  aria-label={`Select ${GARMENT_COLOR_HEX[c].label}`}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 cursor-pointer transition-transform ${
                    activeColor === c ? 'border-[#D4A359] scale-105' : 'border-white/20 hover:border-white/40'
                  }`}
                  style={{ backgroundColor: GARMENT_COLOR_HEX[c].hex }}
                >
                  {activeColor === c && (
                    <Check
                      className={`h-3.5 w-3.5 ${c === 'bone' ? 'text-[#0A0A0A]' : 'text-[#F4F1EA]'}`}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Size Selector + Real Size Chart */}
          <div className="border-t border-white/10 pt-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#F4F1EA]">
                Select Size · <span className="text-[#9CA3AF]">Oversized Boxy Fit</span>
              </span>
              <button
                onClick={() => setSizeGuideOpen(true)}
                className="inline-flex items-center gap-1 text-[#D4A359] hover:text-[#F4F1EA] cursor-pointer"
              >
                <Ruler className="h-3.5 w-3.5" />
                Size Guide
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-5 gap-2">
              {SIZES.map((sz) => (
                <button
                  key={sz}
                  onClick={() => setSelectedSize(sz)}
                  className={`rounded-md border py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedSize === sz
                      ? 'border-[#F4F1EA] bg-[#F4F1EA] text-[#0A0A0A]'
                      : 'border-white/14 bg-[#16161A] text-[#D4D4D8] hover:border-[#D4A359]'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Primary Purchase Actions */}
          <div className="space-y-2.5 pt-1">
            <button
              onClick={() => onBuyNow(activeDesign, selectedSize)}
              className="w-full rounded-md bg-[#D4A359] py-3.5 text-sm font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
            >
              Buy Now — {formatINR(activeDesign.price)}
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => onAddToBag(activeDesign, selectedSize)}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-white/18 bg-[#18181C] py-3 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                Add to Bag
              </button>
              <button
                onClick={() => onCustomizeInLab(activeDesign)}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#06B6D4]/45 py-3 text-xs font-semibold text-[#06B6D4] hover:bg-[#06B6D4]/10 cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Customize Print
              </button>
            </div>
          </div>

          {/* Real India PIN Code Delivery Estimator */}
          <form onSubmit={checkDeliveryPin} className="border-t border-white/10 pt-5 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-medium text-[#F4F1EA]">
              <Truck className="h-3.5 w-3.5 text-[#D4A359]" />
              Check Delivery Date (India)
            </label>
            <div className="flex gap-2">
              <input
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit PIN code"
                className="flex-1 rounded-md border border-white/14 bg-[#141418] px-3 py-2 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-md border border-white/16 px-4 py-2 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
              >
                Check
              </button>
            </div>
            {deliveryResult && <p className="text-[11px] text-[#D4A359]">{deliveryResult}</p>}
          </form>

          {/* Garment Spec & Buyer Trust Promises */}
          <div className="space-y-2 border-t border-white/10 pt-5 text-xs text-[#9CA3AF]">
            <div className="flex justify-between">
              <span>Fabric Weight</span>
              <span className="font-mono text-[#F4F1EA]">{activeDesign.gsm} GSM Combed Cotton</span>
            </div>
            <div className="flex justify-between">
              <span>Composition Cut</span>
              <span className="text-[#D4A359]">{activeProduct?.layoutLabel || 'Custom Placement'}</span>
            </div>
            <div className="flex justify-between">
              <span>Print Process</span>
              <span className="text-[#F4F1EA]">300 DPI Clearcoat DTF</span>
            </div>
            <div className="flex justify-between">
              <span>Packaging</span>
              <span className="text-[#F4F1EA]">Magnetic Rigid Collector Box</span>
            </div>
            <div className="flex justify-between">
              <span>Payments</span>
              <span className="text-[#F4F1EA]">UPI, Cards, Netbanking &amp; COD</span>
            </div>
            <p className="flex items-center gap-1.5 pt-2 text-[11px] text-[#D4D4D8]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#D4A359]" />
              7-day hassle-free size exchange · Free shipping above {formatINR(PRICING_CONFIG.shipping.freeThresholdInr)}
            </p>
          </div>
        </div>
      </aside>

      {/* Oversized Fit Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setSizeGuideOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-white/14 bg-[#121214] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#F4F1EA]">
                Oversized Heavyweight Size Guide
              </h2>
              <button
                onClick={() => setSizeGuideOpen(false)}
                className="p-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#9CA3AF]">
              Boxy dropped-shoulder silhouette cut intentionally relaxed. Size down one size for a closer regular fit.
            </p>
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-white/12 text-[#9CA3AF]">
                <tr>
                  <th className="py-2">Size</th>
                  <th className="py-2">Chest</th>
                  <th className="py-2">Length</th>
                  <th className="py-2">Shoulder</th>
                  <th className="py-2">Height</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-[#F4F1EA]">
                {SIZE_CHART.map((row) => (
                  <tr key={row.size}>
                    <td className="py-2.5 font-semibold text-[#D4A359]">{row.size}</td>
                    <td className="py-2.5">{row.chest}</td>
                    <td className="py-2.5">{row.length}</td>
                    <td className="py-2.5">{row.shoulder}</td>
                    <td className="py-2.5 font-sans text-[#9CA3AF]">{row.fit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
