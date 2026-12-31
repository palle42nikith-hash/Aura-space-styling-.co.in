import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FileText,
  GripVertical,
  Grid2x2,
  Lock,
  Maximize2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
  Users,
  Wand2,
} from 'lucide-react';
import { formatINR } from '../config/pricing';
import {
  MerchFilterId,
  RosterEntry,
  buildColorizedTeeBlank,
  drawFilteredArtwork,
  exportSvgDocument,
  exportTechPackPdf,
  parseRosterLines,
  removeImageBackgroundClient,
  triggerFileDownload,
  upscaleAndVectorizeClient,
} from '../lib/customizerUtils';
import {
  ArtworkMotif,
  CustomDesignPayload,
  EquippedClosetDesign,
  GarmentColor,
  ShirtSize,
} from '../types';
import { PRODUCTS } from '../data/catalog';
import { renderArtworkDataUrl } from '../lib/artworkRenderer';
import { buildFeatheredPrintFromPhoto } from '../lib/garment3d';
import {
  analyzeImageAndGenerateTypography,
  drawOppositeTypographyOnCanvas,
} from '../lib/imageTypographyEngine';
import { CelebrationDesignSummary, CelebrationModal } from './CelebrationModal';
import { flattenLowResMockup } from './ProtectedMockup';

type CustomizerMode = 'simple' | 'pro';
type ZoneId = 'front' | 'back' | 'left-sleeve' | 'right-sleeve' | 'neck-label';
type FontStyleId = 'retro-arch' | 'bold-varsity' | 'gothic' | 'minimal';
type FinishId = 'screen-print' | 'puff-3d' | 'vintage-cracked' | 'dtg' | 'embroidery';
type CustomSize = 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL';
type AgeGroup = 'adult' | 'kids';
type StylePresetId =
  | 'vintage-screenprint'
  | '90s-merch'
  | 'cartoon'
  | 'embroidery-patch'
  | 'playful-cartoon-vector'
  | 'bright-comic-merch'
  | 'cute-pastel-illustration'
  | 'chibi-adventure';

interface SwatchOption {
  id: string;
  label: string;
  hex: string;
  isDarkBase: boolean;
  mappedColor: GarmentColor;
  ringDark?: boolean;
}

interface CustomLayer {
  id: string;
  type: 'image' | 'text';
  label: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0.1 - 1
  x: number; // offset from safe zone center (px in 500x625 stage)
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees
  // Image properties
  src?: string;
  naturalW?: number;
  naturalH?: number;
  filter?: MerchFilterId;
  seamlessTile?: boolean;
  // Text properties
  text?: string;
  textColor?: string;
  fontStyle?: FontStyleId;
  fontSize?: number;
  curve?: number; // -100 to +100
}

interface TwoModeCustomizerProps {
  onAddCustomToBag: (
    payload: CustomDesignPayload,
    unitPrice: number,
    size: ShirtSize,
    openCheckout?: boolean
  ) => void;
  onEquipInCloset?: (design: EquippedClosetDesign) => void;
}

const STAGE_W = 500;
const STAGE_H = 625;

const CURATED_SWATCHES: SwatchOption[] = [
  { id: 'black', label: 'Black', hex: '#111113', isDarkBase: true, mappedColor: 'obsidian' },
  { id: 'off-white', label: 'Off-White', hex: '#E8E3D9', isDarkBase: false, mappedColor: 'bone', ringDark: true },
  { id: 'charcoal', label: 'Vintage Charcoal', hex: '#323338', isDarkBase: true, mappedColor: 'charcoal' },
  { id: 'navy', label: 'Navy', hex: '#1A2438', isDarkBase: true, mappedColor: 'navy' },
  { id: 'forest-green', label: 'Forest Green', hex: '#1E3A2F', isDarkBase: true, mappedColor: 'olive' },
  { id: 'sand', label: 'Sand', hex: '#C9B89E', isDarkBase: false, mappedColor: 'bone', ringDark: true },
  { id: 'heather-grey', label: 'Heather Grey', hex: '#8C8F96', isDarkBase: false, mappedColor: 'charcoal' },
  { id: 'red', label: 'Red', hex: '#9E1F28', isDarkBase: true, mappedColor: 'obsidian' },
];

const ZONES: Array<{
  id: ZoneId;
  label: string;
  shortLabel: string;
  safeBox: { x: number; y: number; w: number; h: number };
  physicalWidthIn: number;
  blankSide: 'front' | 'back' | 'sleeve-left' | 'sleeve-right' | 'neck';
}> = [
  {
    id: 'front',
    label: 'FRONT',
    shortLabel: 'Front',
    safeBox: { x: 135, y: 155, w: 230, h: 290 },
    physicalWidthIn: 11.5,
    blankSide: 'front',
  },
  {
    id: 'back',
    label: 'BACK',
    shortLabel: 'Back',
    safeBox: { x: 120, y: 135, w: 260, h: 330 },
    physicalWidthIn: 13.5,
    blankSide: 'back',
  },
  {
    id: 'left-sleeve',
    label: 'LEFT SLEEVE',
    shortLabel: 'L. Sleeve',
    safeBox: { x: 175, y: 195, w: 150, h: 190 },
    physicalWidthIn: 4.0,
    blankSide: 'sleeve-left',
  },
  {
    id: 'right-sleeve',
    label: 'RIGHT SLEEVE',
    shortLabel: 'R. Sleeve',
    safeBox: { x: 175, y: 195, w: 150, h: 190 },
    physicalWidthIn: 4.0,
    blankSide: 'sleeve-right',
  },
  {
    id: 'neck-label',
    label: 'INNER NECK LABEL',
    shortLabel: 'Neck Label',
    safeBox: { x: 165, y: 210, w: 170, h: 120 },
    physicalWidthIn: 3.0,
    blankSide: 'neck',
  },
];

const STYLE_PRESETS: Array<{ id: StylePresetId; label: string; promptSuffix: string; motif: ArtworkMotif; accent: string }> = [
  {
    id: 'vintage-screenprint',
    label: 'Vintage Screenprint',
    promptSuffix: ', vintage distressed screenprint graphic, limited spot colors, isolated on solid black background',
    motif: 'muscle-69',
    accent: '#D4A359',
  },
  {
    id: '90s-merch',
    label: '90s Merch',
    promptSuffix: ', 90s bootleg streetwear merch collage, chrome highlights, halftone dots, isolated on solid black background',
    motif: 'jdm-twin-turbo',
    accent: '#DC2626',
  },
  {
    id: 'cartoon',
    label: 'Cartoon',
    promptSuffix: ', bold retro street mascot cartoon illustration, thick crisp outlines, flat ink colors, isolated on solid black background',
    motif: 'elemental-mascot',
    accent: '#06B6D4',
  },
  {
    id: 'embroidery-patch',
    label: 'Embroidery Patch',
    promptSuffix: ', woven embroidered crest patch style, satin stitch texture, clean border, isolated on solid black background',
    motif: 'karna',
    accent: '#F59E0B',
  },
];

const KIDS_STYLE_PRESETS: Array<{ id: StylePresetId; label: string; promptSuffix: string; motif: ArtworkMotif; accent: string }> = [
  {
    id: 'playful-cartoon-vector',
    label: 'Playful Cartoon Vector',
    promptSuffix: ', playful cartoon vector art for kids aged 2 to 7, smooth bold outlines, isolated on solid white background',
    motif: 'elemental-mascot',
    accent: '#F59E0B',
  },
  {
    id: 'bright-comic-merch',
    label: 'Bright Comic Merch',
    promptSuffix: ', bright comic book merch style for kids aged 2 to 7, cheerful expressive lines, isolated on solid white background',
    motif: 'elemental-mascot',
    accent: '#06B6D4',
  },
  {
    id: 'cute-pastel-illustration',
    label: 'Cute Pastel Illustration',
    promptSuffix: ', cute pastel storybook illustration for kids aged 2 to 7, soft rounded shapes, isolated on solid white background',
    motif: 'karna',
    accent: '#EC4899',
  },
  {
    id: 'chibi-adventure',
    label: 'Chibi Adventure',
    promptSuffix: ', adorable chibi adventure character illustration for kids aged 2 to 7, playful colors, isolated on solid white background',
    motif: 'elemental-mascot',
    accent: '#10B981',
  },
];

const FONT_STYLES: Array<{ id: FontStyleId; label: string; family: string; tracking: string; sample: string }> = [
  { id: 'retro-arch', label: 'Retro Arch', family: '"Archivo", "Impact", sans-serif', tracking: '0.08em', sample: 'ARCH' },
  { id: 'bold-varsity', label: 'Bold Varsity', family: '"Impact", "Arial Black", sans-serif', tracking: '0.12em', sample: 'VARSITY' },
  { id: 'gothic', label: 'Gothic', family: '"Georgia", "Times New Roman", serif', tracking: '0.18em', sample: 'Gothic' },
  { id: 'minimal', label: 'Minimal', family: '"Manrope", "Helvetica Neue", sans-serif', tracking: '0.26em', sample: 'MINIMAL' },
];

const MERCH_FILTERS: Array<{ id: MerchFilterId; label: string }> = [
  { id: 'none', label: 'Original' },
  { id: 'bootleg-vintage', label: 'Bootleg Vintage' },
  { id: 'halftone', label: 'Halftone' },
  { id: 'puff-print', label: 'Puff Print' },
  { id: 'embroidery-patch', label: 'Embroidery Patch' },
];

const PRINT_FINISHES: Array<{ id: FinishId; label: string; surcharge: number; desc: string }> = [
  { id: 'screen-print', label: 'Screen Print', surcharge: 0, desc: 'Classic crisp plastisol feel' },
  { id: 'puff-3d', label: '3D Puff', surcharge: 249, desc: 'Raised tactile foam ink finish' },
  { id: 'vintage-cracked', label: 'Vintage Cracked', surcharge: 149, desc: 'Aged distressed matte ink' },
  { id: 'dtg', label: 'DTG', surcharge: 99, desc: 'Soft breathable cotton blend' },
  { id: 'embroidery', label: 'Embroidery', surcharge: 349, desc: 'Stitched crest (max 6 threads)' },
];

const EMBROIDERY_THREAD_SWATCHES = [
  '#F4F1EA', '#0A0A0A', '#D4A359', '#DC2626', '#06B6D4', '#10B981',
  '#F59E0B', '#6366F1', '#EC4899', '#9CA3AF', '#1E3A8A', '#7C2D12',
];

const SIZE_SPECS: Record<CustomSize, { chest: string; length: string }> = {
  S: { chest: '42"', length: '27.5"' },
  M: { chest: '44"', length: '28.5"' },
  L: { chest: '46"', length: '29.5"' },
  XL: { chest: '48"', length: '30.5"' },
  XXL: { chest: '50"', length: '31.5"' },
  '3XL': { chest: '52"', length: '32.5"' },
};

const ALL_CUSTOM_SIZES: CustomSize[] = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getOrCreateSessionId(): string {
  try {
    let id = localStorage.getItem('aura_session_id');
    if (!id) {
      id = `as_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem('aura_session_id', id);
    }
    return id;
  } catch {
    return 'guest_session';
  }
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  fontSize: number,
  fontFamily: string,
  color: string,
  curve: number
) {
  ctx.font = `700 ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (Math.abs(curve) < 4 || text.length <= 1) {
    ctx.fillText(text, 0, 0);
    return;
  }

  // Smooth circular arc layout
  const radius = Math.max(70, 320 - Math.abs(curve) * 2.1);
  const sign = curve > 0 ? 1 : -1;
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width + 1.5);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0);
  const totalAngle = totalWidth / radius;
  let angle = -totalAngle / 2;

  for (let i = 0; i < chars.length; i++) {
    const cw = widths[i];
    const halfStep = cw / 2 / radius;
    const midAngle = angle + halfStep;
    ctx.save();
    if (sign > 0) {
      ctx.translate(0, radius);
      ctx.rotate(midAngle);
      ctx.fillText(chars[i], 0, -radius);
    } else {
      ctx.translate(0, -radius);
      ctx.rotate(-midAngle);
      ctx.fillText(chars[i], 0, radius);
    }
    ctx.restore();
    angle += cw / radius;
  }
}

export function TwoModeCustomizer({
  onAddCustomToBag,
  onEquipInCloset,
}: TwoModeCustomizerProps) {
  const stageRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const sessionId = useMemo(() => getOrCreateSessionId(), []);

  // Mode toggle (Simple default, Pro Studio optional)
  const [mode, setMode] = useState<CustomizerMode>('simple');

  // Shared synced state across BOTH modes
  const [activeZone, setActiveZone] = useState<ZoneId>('front');
  const [colorId, setColorId] = useState<string>('black');
  const swatch = useMemo(
    () => CURATED_SWATCHES.find((s) => s.id === colorId) || CURATED_SWATCHES[0],
    [colorId]
  );
  const [gsm, setGsm] = useState<number>(240);
  const [size, setSize] = useState<CustomSize>('L');
  const [finishId, setFinishId] = useState<FinishId>('screen-print');
  const [threadPalette, setThreadPalette] = useState<string[]>(['#F4F1EA', '#D4A359', '#DC2626']);
  const [designTitle, setDesignTitle] = useState('Custom Signature Tee');

  const [zoneLayers, setZoneLayers] = useState<Record<ZoneId, CustomLayer[]>>({
    front: [],
    back: [],
    'left-sleeve': [],
    'right-sleeve': [],
    'neck-label': [],
  });
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);

  // Simple & shared art/text inputs
  const [aiPrompt, setAiPrompt] = useState('');
  const [ageGroup, setAgeGroup] = useState<AgeGroup>('adult');
  const [selectedPresetId, setSelectedPresetId] = useState<StylePresetId>('vintage-screenprint');
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [textInput, setTextInput] = useState('AURA SPACE');
  const [fontStyle, setFontStyle] = useState<FontStyleId>('retro-arch');
  const [textColor, setTextColor] = useState('#F4F1EA');
  const [curveValue, setCurveValue] = useState(28);

  // Copy Engine & Opposite-Side Typography
  const [copyToneIndex, setCopyToneIndex] = useState<number>(0);
  const analysis = useMemo(() => {
    const safeAccent = swatch.isDarkBase ? '#D4A359' : '#18181B';
    return analyzeImageAndGenerateTypography(
      `${designTitle} ${aiPrompt}`,
      ageGroup === 'kids' ? 'kids' : undefined,
      undefined,
      safeAccent
    );
  }, [designTitle, aiPrompt, ageGroup, swatch.isDarkBase]);
  const currentToneObj = useMemo(() => {
    if (copyToneIndex === 1) return { name: 'Dominant Statement', ...analysis.tones.dominant };
    if (copyToneIndex === 2) return { name: 'Technical Spec / Verse', ...analysis.tones.technical };
    return { name: 'Minimalist Editorial', ...analysis.tones.minimalist };
  }, [copyToneIndex, analysis]);

  const [oppositeTitleText, setOppositeTitleText] = useState<string>(currentToneObj.primary);
  const [oppositeSubtitleText, setOppositeSubtitleText] = useState<string>(currentToneObj.secondary);

  useEffect(() => {
    setOppositeTitleText(currentToneObj.primary);
    setOppositeSubtitleText(currentToneObj.secondary);
  }, [currentToneObj]);

  const handleRegenerateCopy = () => {
    setCopyToneIndex((prev) => (prev + 1) % 3);
  };

  // Tool processing state
  const [toolBusy, setToolBusy] = useState<'bg' | 'upscale' | null>(null);

  // Drag & drop states (canvas move + layer stack reorder)
  const dragCanvasRef = useRef<{
    layerId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [draggingStackId, setDraggingStackId] = useState<string | null>(null);

  // Bulk Team / Roster import state
  const [rosterRaw, setRosterRaw] = useState('');
  const [rosterList, setRosterList] = useState<RosterEntry[]>([]);
  const [showRosterBox, setShowRosterBox] = useState(false);

  // Colorized blank tee URLs
  const [blankFrontUrl, setBlankFrontUrl] = useState<string>('');
  const [blankBackUrl, setBlankBackUrl] = useState<string>('');
  const [canvasTick, setCanvasTick] = useState(0);

  // Celebration Modal state
  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [celebrationSummary, setCelebrationSummary] = useState<CelebrationDesignSummary | null>(null);
  const [pendingPayload, setPendingPayload] = useState<CustomDesignPayload | null>(null);
  const [downloadCompositeUrl, setDownloadCompositeUrl] = useState<string>('');

  const zoneMeta = useMemo(
    () => ZONES.find((z) => z.id === activeZone) || ZONES[0],
    [activeZone]
  );
  const finishMeta = useMemo(
    () => PRINT_FINISHES.find((f) => f.id === finishId) || PRINT_FINISHES[0],
    [finishId]
  );

  const activeLayers = zoneLayers[activeZone];
  const selectedLayer = activeLayers.find((l) => l.id === selectedLayerId) || null;

  // Dynamic price calculation
  const gsmSurcharge = Math.max(0, Math.round((gsm - 180) * 4.5));
  const multiZoneCount = (Object.keys(zoneLayers) as ZoneId[]).filter(
    (z) => zoneLayers[z].some((l) => l.visible)
  ).length;
  const extraZoneSurcharge = Math.max(0, multiZoneCount - 1) * 299;
  const unitPrice = 1199 + gsmSurcharge + finishMeta.surcharge + extraZoneSurcharge;

  // Pre-flight DPI badge calculation
  const dpiReport = useMemo(() => {
    const imgLayers = activeLayers.filter((l) => l.type === 'image' && l.visible);
    if (!imgLayers.length) {
      return { ready: true, dpi: 300, label: '✓ 300 DPI - Print Ready', empty: true };
    }
    const target = (selectedLayer?.type === 'image' ? selectedLayer : imgLayers[imgLayers.length - 1]);
    const natW = target.naturalW || 1200;
    const printWIn = Math.max(1.5, (target.width / zoneMeta.safeBox.w) * zoneMeta.physicalWidthIn);
    const effDpi = Math.round(natW / printWIn);
    if (effDpi >= 240) {
      return { ready: true, dpi: effDpi, label: `✓ ${Math.max(300, effDpi)} DPI - Print Ready`, empty: false };
    }
    return { ready: false, dpi: effDpi, label: `⚠️ Low Resolution (${effDpi} DPI)`, empty: false };
  }, [activeLayers, selectedLayer, zoneMeta]);

  // Build re-tinted real blank-tee flat-lay images when swatch color changes
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      buildColorizedTeeBlank('front', swatch.hex, swatch.isDarkBase),
      buildColorizedTeeBlank('back', swatch.hex, swatch.isDarkBase),
    ]).then(([f, b]) => {
      if (cancelled) return;
      setBlankFrontUrl(f);
      setBlankBackUrl(b);
      setCanvasTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [swatch.hex, swatch.isDarkBase]);

  // Pre-load a signature graphic already locked inside the front print zone on mount
  const starterLoadedRef = useRef(false);
  useEffect(() => {
    if (starterLoadedRef.current) return;
    starterLoadedRef.current = true;
    let cancelled = false;
    const starter = PRODUCTS.find((p) => p.id === 'ee-myt-01') || PRODUCTS[0];
    const loadStarter = starter.heroImage
      ? buildFeatheredPrintFromPhoto(
          starter.heroImage,
          starter.printPlacement,
          Boolean(starter.isIsolatedGraphic)
        )
      : Promise.resolve(
          renderArtworkDataUrl(
            starter.motif,
            starter.accentHex,
            starter.secondaryHex,
            starter.name,
            640
          )
        );
    loadStarter.then((src) => {
      if (cancelled || !src) return;
      const lockedLayer: CustomLayer = {
        id: 'starter-locked-front',
        type: 'image',
        label: starter.name.split(' — ')[0],
        visible: true,
        locked: true,
        opacity: 1,
        x: 0,
        y: -6,
        width: 192,
        height: 224,
        rotation: 0,
        src,
        naturalW: 1024,
        naturalH: 1024,
        filter: 'none',
        seamlessTile: false,
      };
      setZoneLayers((prev) =>
        prev.front.length > 0 ? prev : { ...prev, front: [lockedLayer] }
      );
      setSelectedLayerId((prev) => prev ?? lockedLayer.id);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-keep selectedLayerId valid when switching zones
  useEffect(() => {
    const list = zoneLayers[activeZone];
    if (!list.length) {
      setSelectedLayerId(null);
      return;
    }
    if (!list.some((l) => l.id === selectedLayerId)) {
      setSelectedLayerId(list[list.length - 1].id);
    }
  }, [activeZone, zoneLayers, selectedLayerId]);

  const loadCachedImg = useCallback((src: string): HTMLImageElement | null => {
    const found = imgCacheRef.current.get(src);
    if (found && found.complete && found.naturalWidth > 0) return found;
    if (!found) {
      const img = new Image();
      img.onload = () => setCanvasTick((t) => t + 1);
      img.src = src;
      imgCacheRef.current.set(src, img);
    }
    return null;
  }, []);

  // Reusable zone renderer (powers both live stage and offscreen exports/thumbnails)
  const renderZoneToCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      zId: ZoneId,
      showGuides: boolean,
      forceBlankUrl?: string
    ) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const z = ZONES.find((item) => item.id === zId)!;
      const list = zoneLayers[zId];
      const w = canvas.width;
      const h = canvas.height;
      const sx = w / STAGE_W;
      const sy = h / STAGE_H;

      ctx.save();
      ctx.scale(sx, sy);

      // Background studio base
      ctx.fillStyle = '#0A0A0A';
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);

      // Draw garment mockup template for active zone
      if (z.blankSide === 'front' || z.blankSide === 'back') {
        const blankSrc = forceBlankUrl || (z.blankSide === 'back' ? blankBackUrl : blankFrontUrl);
        if (blankSrc) {
          const bImg = loadCachedImg(blankSrc);
          if (bImg) ctx.drawImage(bImg, 0, 0, STAGE_W, STAGE_H);
        }
      } else if (z.blankSide === 'sleeve-left' || z.blankSide === 'sleeve-right') {
        // Tailored sleeve cuff close-up silhouette
        ctx.save();
        ctx.fillStyle = swatch.hex;
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(115, 70);
        ctx.lineTo(385, 70);
        ctx.lineTo(425, 510);
        ctx.lineTo(75, 510);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Double-stitched sleeve hem
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(82, 474);
        ctx.lineTo(418, 474);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(244,241,234,0.35)';
        ctx.font = '600 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(z.label, STAGE_W / 2, 545);
        ctx.restore();
      } else {
        // Inner neck label close-up
        ctx.save();
        ctx.fillStyle = swatch.hex;
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.fillRect(55, 65, 390, 480);
        ctx.strokeRect(55, 65, 390, 480);

        // Curved ribbed neckband
        ctx.fillStyle = '#0B0B0D';
        ctx.beginPath();
        ctx.ellipse(STAGE_W / 2, 110, 155, 62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 8;
        ctx.stroke();

        ctx.fillStyle = 'rgba(212,163,89,0.5)';
        ctx.font = '600 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('WOVEN NECK LABEL ZONE · 3" × 2"', STAGE_W / 2, 420);
        ctx.restore();
      }

      // Dashed Safe Print Area Guide Box (visible during editing only)
      const box = z.safeBox;
      if (showGuides) {
        ctx.save();
        ctx.strokeStyle = 'rgba(212, 163, 89, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(212, 163, 89, 0.72)';
        ctx.font = '600 9px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`SAFE PRINT AREA (${z.physicalWidthIn}")`, box.x + 6, box.y - 7);
        ctx.restore();
      }

      // Clip artwork neatly inside garment area when drawing layers
      ctx.save();
      ctx.beginPath();
      ctx.rect(box.x - 16, box.y - 16, box.w + 32, box.h + 32);
      ctx.clip();

      const centerX = box.x + box.w / 2;
      const centerY = box.y + box.h / 2;

      for (const layer of list) {
        if (!layer.visible) continue;
        ctx.save();
        ctx.globalAlpha = layer.opacity;
        ctx.translate(centerX + layer.x, centerY + layer.y);
        ctx.rotate((layer.rotation * Math.PI) / 180);

        // Apply subtle global print finish visual cue
        if (finishId === 'vintage-cracked') {
          ctx.filter = 'contrast(1.06) sepia(0.14)';
        } else if (finishId === 'puff-3d') {
          ctx.shadowColor = 'rgba(0,0,0,0.55)';
          ctx.shadowBlur = 5;
          ctx.shadowOffsetY = 3;
        }

        if (layer.type === 'image' && layer.src) {
          const img = loadCachedImg(layer.src);
          if (img) {
            if (!swatch.isDarkBase) {
              ctx.globalCompositeOperation = 'multiply';
            }
            drawFilteredArtwork(
              ctx,
              img,
              layer.width,
              layer.height,
              layer.filter || 'none',
              Boolean(layer.seamlessTile)
            );
            if (!swatch.isDarkBase) {
              ctx.globalCompositeOperation = 'source-over';
            }
          }
        } else if (layer.type === 'text' && layer.text) {
          const fs = FONT_STYLES.find((f) => f.id === layer.fontStyle) || FONT_STYLES[0];
          drawCurvedText(
            ctx,
            layer.text,
            layer.fontSize || 28,
            fs.family,
            layer.textColor || '#F4F1EA',
            layer.curve || 0
          );
        }

        ctx.filter = 'none';
        ctx.shadowColor = 'transparent';

        // Selection ring in editor
        if (showGuides && layer.id === selectedLayerId && zId === activeZone) {
          ctx.strokeStyle = layer.locked ? 'rgba(239,68,68,0.85)' : 'rgba(6,182,212,0.88)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(-layer.width / 2 - 4, -layer.height / 2 - 4, layer.width + 8, layer.height + 8);
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Automatically render the paired detailed opposite-side quote inside the Safe Print Zone
      // when viewing the empty side (Front or Back) and the opposite side carries artwork/layers
      const hasVisibleOnThisZone = list.some((l) => l.visible);
      const otherSide: ZoneId | null = zId === 'front' ? 'back' : zId === 'back' ? 'front' : null;
      const otherHasVisible = otherSide ? zoneLayers[otherSide].some((l) => l.visible) : false;
      if (otherSide && !hasVisibleOnThisZone && otherHasVisible && oppositeTitleText.trim()) {
        drawOppositeTypographyOnCanvas(
          ctx,
          STAGE_W,
          STAGE_H,
          zId as 'front' | 'back',
          oppositeTitleText,
          oppositeSubtitleText,
          analysis.dominantAccentColor,
          !swatch.isDarkBase
        );
      }
      ctx.restore();

      ctx.restore();
    },
    [
      zoneLayers,
      blankFrontUrl,
      blankBackUrl,
      loadCachedImg,
      swatch.hex,
      swatch.isDarkBase,
      finishId,
      selectedLayerId,
      activeZone,
      oppositeTitleText,
      oppositeSubtitleText,
      analysis.dominantAccentColor,
    ]
  );

  // Redraw main stage whenever any synced state changes
  useEffect(() => {
    const canvas = stageRef.current;
    if (!canvas) return;
    renderZoneToCanvas(canvas, activeZone, true);
  }, [renderZoneToCanvas, activeZone, canvasTick]);

  const updateLayer = (id: string, patch: Partial<CustomLayer>) => {
    setZoneLayers((prev) => ({
      ...prev,
      [activeZone]: prev[activeZone].map((l) => (l.id === id ? { ...l, ...patch } : l)),
    }));
  };

  const addImageLayer = (src: string, label: string, naturalW = 1200, naturalH = 1200) => {
    const aspect = Math.max(0.4, Math.min(2.2, naturalW / Math.max(1, naturalH)));
    const box = zoneMeta.safeBox;
    const baseW = Math.min(box.w * 0.82, box.h * 0.82 * aspect);
    const baseH = baseW / aspect;
    const newLayer: CustomLayer = {
      id: createId('img'),
      type: 'image',
      label,
      visible: true,
      locked: true,
      opacity: 1,
      x: 0,
      y: -6,
      width: Math.round(baseW),
      height: Math.round(baseH),
      rotation: 0,
      src,
      naturalW,
      naturalH,
      filter: 'none',
      seamlessTile: false,
    };
    setZoneLayers((prev) => ({
      ...prev,
      [activeZone]: [...prev[activeZone].filter((l) => l.id !== 'starter-locked-front'), newLayer],
    }));
    setSelectedLayerId(newLayer.id);
    setStatusMsg(`Placed & locked "${label}" on ${zoneMeta.shortLabel}.`);
  };

  const handleUploadFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setStatusMsg('Please choose a valid image file (PNG, JPG, or SVG).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const probe = new Image();
      probe.onload = () => {
        addImageLayer(
          dataUrl,
          file.name.replace(/\.[^.]+$/, '').slice(0, 24),
          probe.naturalWidth || 1000,
          probe.naturalHeight || 1000
        );
      };
      probe.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const activeStylePresets = ageGroup === 'kids' ? KIDS_STYLE_PRESETS : STYLE_PRESETS;

  const handleAgeGroupChange = (nextGroup: AgeGroup) => {
    setAgeGroup(nextGroup);
    const nextList = nextGroup === 'kids' ? KIDS_STYLE_PRESETS : STYLE_PRESETS;
    if (!nextList.some((p) => p.id === selectedPresetId)) {
      setSelectedPresetId(nextList[0].id);
    }
  };

  const buildPrintReadyPrompt = (
    userPrompt: string,
    selectedStyle: string,
    category: AgeGroup = ageGroup
  ) =>
    category === 'kids'
      ? `Vibrant kid-friendly custom t-shirt graphic of ${userPrompt}, styled as ${selectedStyle} for children aged 2 to 7 years. Cheerful, expressive cartoon illustration with smooth bold outlines, bright playful colors, soft-touch screenprint finish, clean rounded shapes, zero scary or cluttered details, isolated on a solid pure white background (#FFFFFF), no rectangular borders, no background scenery, centered composition, print-ready 300 DPI artwork.`
      : `High-end luxury streetwear t-shirt graphic of ${userPrompt}, styled as ${selectedStyle}. Intricate fine-line vintage screenprint illustration with crisp bold ink outlines, rich warm earthy tones (saffron, gold, terracotta, deep charcoal), subtle halftone dot shading, distressed ink texture, balanced symmetrical composition with delicate ornamental flourishes, isolated on a solid pure white background (#FFFFFF), zero rectangular borders, zero box frames, no background scenery, print-ready 300 DPI centered artwork.`;

  const handleGenerateAiGraphic = async () => {
    const preset =
      activeStylePresets.find((p) => p.id === selectedPresetId) || activeStylePresets[0];
    const cleaned =
      aiPrompt.trim() ||
      (ageGroup === 'kids' ? `cute ${preset.label} adventure character` : `${preset.label} streetwear emblem`);
    const wrappedPrompt = buildPrintReadyPrompt(cleaned, preset.label, ageGroup);
    setIsGenerating(true);
    setStatusMsg('Generating custom graphic...');
    try {
      const resp = await fetch('/api/design-lab/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId },
        body: JSON.stringify({ prompt: wrappedPrompt, rawPrompt: true }),
      });
      const data = await resp.json().catch(() => ({}));
      if (resp.ok && data?.imageDataUrl) {
        addImageLayer(data.imageDataUrl, `AI · ${cleaned.slice(0, 18)}`, 1024, 1024);
        return;
      }
      setStatusMsg(
        data?.error || 'Free image generator is busy right now. Please try again in a moment.'
      );
    } catch {
      setStatusMsg('Could not reach the image generator. Please retry in a moment.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddOrUpdateText = () => {
    const cleaned = textInput.trim();
    if (!cleaned) return;
    if (selectedLayer?.type === 'text' && !selectedLayer.locked) {
      updateLayer(selectedLayer.id, {
        label: `Text: ${cleaned.slice(0, 16)}`,
        text: cleaned,
        textColor,
        fontStyle,
        curve: curveValue,
      });
      setStatusMsg('Updated active text layer.');
      return;
    }
    const newLayer: CustomLayer = {
      id: createId('txt'),
      type: 'text',
      label: `Text: ${cleaned.slice(0, 16)}`,
      visible: true,
      locked: false,
      opacity: 1,
      x: 0,
      y: Math.round(zoneMeta.safeBox.h * 0.28),
      width: Math.min(zoneMeta.safeBox.w * 0.88, 220),
      height: 52,
      rotation: 0,
      text: cleaned,
      textColor,
      fontStyle,
      fontSize: activeZone === 'neck-label' ? 18 : 28,
      curve: curveValue,
    };
    setZoneLayers((prev) => ({
      ...prev,
      [activeZone]: [...prev[activeZone], newLayer],
    }));
    setSelectedLayerId(newLayer.id);
    setStatusMsg(`Added text "${cleaned}" to ${zoneMeta.shortLabel}.`);
  };

  // Real-time curved text / font / color sync when a text layer is selected
  useEffect(() => {
    if (!selectedLayer || selectedLayer.type !== 'text' || selectedLayer.locked) return;
    setZoneLayers((prev) => ({
      ...prev,
      [activeZone]: prev[activeZone].map((l) =>
        l.id === selectedLayer.id
          ? { ...l, fontStyle, textColor, curve: curveValue }
          : l
      ),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontStyle, textColor, curveValue]);

  const handleRemoveBg = async () => {
    if (!selectedLayer || selectedLayer.type !== 'image' || !selectedLayer.src) {
      setStatusMsg('Select an image layer first to remove its background.');
      return;
    }
    setToolBusy('bg');
    try {
      const cleaned = await removeImageBackgroundClient(selectedLayer.src);
      updateLayer(selectedLayer.id, { src: cleaned });
      setStatusMsg('Background removed cleanly with feathered edges.');
    } finally {
      setToolBusy(null);
    }
  };

  const handleUpscaleVectorize = async () => {
    if (!selectedLayer || selectedLayer.type !== 'image' || !selectedLayer.src) {
      setStatusMsg('Select an image layer first to upscale & vectorize.');
      return;
    }
    setToolBusy('upscale');
    try {
      const res = await upscaleAndVectorizeClient(selectedLayer.src);
      updateLayer(selectedLayer.id, {
        src: res.dataUrl,
        naturalW: res.width,
        naturalH: res.height,
      });
      setStatusMsg(`Upscaled & sharpened to ${res.width} × ${res.height} px.`);
    } finally {
      setToolBusy(null);
    }
  };

  // Pointer drag inside canvas
  const handleStagePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = stageRef.current;
    if (!canvas || !selectedLayer || selectedLayer.locked) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const my = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    const cx = zoneMeta.safeBox.x + zoneMeta.safeBox.w / 2 + selectedLayer.x;
    const cy = zoneMeta.safeBox.y + zoneMeta.safeBox.h / 2 + selectedLayer.y;
    if (
      Math.abs(mx - cx) <= selectedLayer.width / 2 + 24 &&
      Math.abs(my - cy) <= selectedLayer.height / 2 + 24
    ) {
      canvas.setPointerCapture(e.pointerId);
      dragCanvasRef.current = {
        layerId: selectedLayer.id,
        startX: mx,
        startY: my,
        origX: selectedLayer.x,
        origY: selectedLayer.y,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragCanvasRef.current;
    const canvas = stageRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * STAGE_W;
    const my = ((e.clientY - rect.top) / rect.height) * STAGE_H;
    const dx = mx - drag.startX;
    const dy = my - drag.startY;
    // Gentle center snap within 6px
    const rawX = drag.origX + dx;
    const rawY = drag.origY + dy;
    updateLayer(drag.layerId, {
      x: Math.abs(rawX) < 6 ? 0 : Math.round(rawX),
      y: Math.abs(rawY) < 6 ? 0 : Math.round(rawY),
    });
  };

  const handleStagePointerUp = () => {
    dragCanvasRef.current = null;
  };

  // Layer stack drag reorder + accessible button fallback
  const reorderLayer = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= activeLayers.length) return;
    setZoneLayers((prev) => {
      const next = [...prev[activeZone]];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return { ...prev, [activeZone]: next };
    });
  };

  const toggleThreadColor = (hex: string) => {
    setThreadPalette((prev) => {
      if (prev.includes(hex)) return prev.filter((c) => c !== hex);
      if (prev.length >= 6) {
        setStatusMsg('Embroidery thread palette is capped at 6 colors max.');
        return prev;
      }
      return [...prev, hex];
    });
  };

  const handleApplyRoster = () => {
    const parsed = parseRosterLines(rosterRaw);
    setRosterList(parsed);
    if (!parsed.length) {
      setStatusMsg('Paste at least one line like "AARAV, 07".');
      return;
    }
    setStatusMsg(`Imported ${parsed.length} team player${parsed.length > 1 ? 's' : ''}. Click any player to preview on Back.`);
  };

  const previewRosterOnBack = (entry: RosterEntry) => {
    setActiveZone('back');
    const nameLayer: CustomLayer = {
      id: createId('txt'),
      type: 'text',
      label: `Roster: ${entry.name}`,
      visible: true,
      locked: false,
      opacity: 1,
      x: 0,
      y: -85,
      width: 220,
      height: 46,
      rotation: 0,
      text: entry.name,
      textColor: swatch.isDarkBase ? '#F4F1EA' : '#111113',
      fontStyle: 'bold-varsity',
      fontSize: 28,
      curve: 14,
    };
    const nextLayers: CustomLayer[] = [nameLayer];
    if (entry.number) {
      nextLayers.push({
        id: createId('txt'),
        type: 'text',
        label: `Number: #${entry.number}`,
        visible: true,
        locked: false,
        opacity: 1,
        x: 0,
        y: 10,
        width: 180,
        height: 110,
        rotation: 0,
        text: entry.number,
        textColor: '#D4A359',
        fontStyle: 'bold-varsity',
        fontSize: 88,
        curve: 0,
      });
    }
    setZoneLayers((prev) => ({ ...prev, back: nextLayers }));
    setSelectedLayerId(nameLayer.id);
  };

  const renderZoneExportUrl = (zId: ZoneId, outW = 500, outH = 625): string => {
    const off = document.createElement('canvas');
    off.width = outW;
    off.height = outH;
    renderZoneToCanvas(off, zId, false);
    return off.toDataURL('image/png');
  };

  const buildShareableComposite = (frontUrl: string, backUrl?: string): Promise<string> => {
    return new Promise((resolve) => {
      const fImg = new Image();
      fImg.onload = () => {
        const w = backUrl ? 960 : 600;
        const h = 760;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        if (!ctx) return resolve(frontUrl);
        ctx.fillStyle = '#0A0A0A';
        ctx.fillRect(0, 0, w, h);

        if (backUrl) {
          const bImg = new Image();
          bImg.onload = () => {
            ctx.drawImage(fImg, 24, 48, 444, 555);
            ctx.drawImage(bImg, 492, 48, 444, 555);
            ctx.fillStyle = '#D4A359';
            ctx.font = '700 18px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`AURA SPACE · ${designTitle.toUpperCase()}`, w / 2, 665);
            ctx.fillStyle = '#9CA3AF';
            ctx.font = '500 13px monospace';
            ctx.fillText(
              `${swatch.label} · ${finishMeta.label} · ${gsm} GSM · Size ${size}`,
              w / 2,
              696
            );
            resolve(c.toDataURL('image/png'));
          };
          bImg.src = backUrl;
        } else {
          ctx.drawImage(fImg, 78, 36, 444, 555);
          ctx.fillStyle = '#D4A359';
          ctx.font = '700 18px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`AURA SPACE · ${designTitle.toUpperCase()}`, w / 2, 655);
          ctx.fillStyle = '#9CA3AF';
          ctx.font = '500 13px monospace';
          ctx.fillText(
            `${swatch.label} · ${finishMeta.label} · ${gsm} GSM · Size ${size}`,
            w / 2,
            686
          );
          resolve(c.toDataURL('image/png'));
        }
      };
      fImg.src = frontUrl;
    });
  };

  const handleFinishDesign = async () => {
    const frontUrl = renderZoneExportUrl('front', 500, 625);
    const hasBack = zoneLayers.back.some((l) => l.visible);
    const backUrl = hasBack ? renderZoneExportUrl('back', 500, 625) : undefined;
    const shareCard = await buildShareableComposite(frontUrl, backUrl);
    const lowResMockup = await flattenLowResMockup(frontUrl, 420, 'AURA SPACE · PREVIEW');

    const firstImg =
      zoneLayers.front.find((l) => l.type === 'image' && l.visible)?.src ||
      zoneLayers.back.find((l) => l.type === 'image' && l.visible)?.src ||
      frontUrl;

    const mappedGsm: 200 | 240 | 260 | 360 =
      gsm >= 300 ? 360 : gsm >= 250 ? 260 : gsm >= 220 ? 240 : 200;

    const payload: CustomDesignPayload = {
      id: `two-mode-${Date.now()}`,
      name: `${designTitle} (${swatch.label} · ${finishMeta.label} · Size ${size})`,
      garmentType: 'tee',
      fit: gsm >= 255 ? 'heavyweight260' : gsm >= 220 ? 'oversized240' : 'regular200',
      gsm: mappedGsm,
      color: swatch.mappedColor,
      zone: hasBack && !zoneLayers.front.length ? 'oversized-back' : 'front-center',
      widthIn: zoneMeta.physicalWidthIn,
      heightIn: Number((zoneMeta.physicalWidthIn * 1.25).toFixed(1)),
      mockupPreviewDataUrl: lowResMockup,
      printReadyDataUrl: firstImg,
      sourcePrompt: `${finishMeta.label} · ${gsm} GSM · ${swatch.label} · Size ${size}${
        rosterList.length ? ` · Roster (${rosterList.length})` : ''
      }`,
      rightsConfirmed: true,
      builderSettings: {
        scale: 100,
        contrast: 100,
        brightness: 100,
        opacity: 100,
        frontArtwork: firstImg,
        backArtwork: backUrl,
        zonePreset: activeZone,
      },
    };

    setPendingPayload(payload);
    setDownloadCompositeUrl(shareCard);
    setCelebrationSummary({
      title: designTitle,
      previewFrontUrl: frontUrl,
      previewBackUrl: backUrl,
      colorLabel: swatch.label,
      colorHex: swatch.hex,
      printFinishLabel: finishMeta.label,
      gsm,
      sizeLabel: size,
      unitPrice,
      rosterCount: rosterList.length,
    });
    setCelebrationOpen(true);
  };

  const handlePreviewIn3D = () => {
    if (!onEquipInCloset) return;
    const frontArt = zoneLayers.front.find((l) => l.type === 'image' && l.visible)?.src;
    const backArt = zoneLayers.back.find((l) => l.type === 'image' && l.visible)?.src;
    const renderedFront = renderZoneExportUrl('front', 500, 625);

    onEquipInCloset({
      id: `custom-3d-${Date.now()}`,
      name: designTitle,
      gsm: Math.min(260, Math.max(200, gsm)),
      color: swatch.mappedColor,
      placement: backArt && !frontArt ? 'back' : 'front',
      frontArtworkUrl: frontArt || renderedFront,
      backArtworkUrl: backArt,
      price: unitPrice,
      customDataUrl: frontArt || backArt || renderedFront,
      isCustom: true,
    });
  };

  const handleExportSvg = () => {
    const imgs = activeLayers
      .filter((l) => l.visible && l.type === 'image' && l.src)
      .map((l) => ({
        src: l.src!,
        x: l.x,
        y: l.y,
        w: l.width,
        h: l.height,
        rotation: l.rotation,
        opacity: l.opacity,
      }));
    const txts = activeLayers
      .filter((l) => l.visible && l.type === 'text' && l.text)
      .map((l) => {
        const fs = FONT_STYLES.find((f) => f.id === l.fontStyle) || FONT_STYLES[0];
        return {
          text: l.text!,
          color: l.textColor || '#F4F1EA',
          fontFamily: fs.family,
          fontSize: l.fontSize || 28,
          curve: l.curve || 0,
          x: l.x,
          y: l.y,
          rotation: l.rotation,
          opacity: l.opacity,
        };
      });
    exportSvgDocument({
      title: designTitle,
      colorHex: swatch.hex,
      zoneLabel: zoneMeta.label,
      finishLabel: finishMeta.label,
      gsm,
      sizeLabel: size,
      images: imgs,
      texts: txts,
    });
    setStatusMsg('Exported vector-wrapped SVG file.');
  };

  const handleExportTechPack = () => {
    const frontUrl = renderZoneExportUrl('front', 500, 625);
    const backUrl = renderZoneExportUrl('back', 500, 625);
    exportTechPackPdf({
      title: designTitle,
      colorLabel: swatch.label,
      colorHex: swatch.hex,
      finishLabel: finishMeta.label,
      gsm,
      sizeLabel: size,
      dpiLabel: dpiReport.label,
      printDimsLabel: `${zoneMeta.physicalWidthIn}" max width (${zoneMeta.label})`,
      threadPalette: finishId === 'embroidery' ? threadPalette : [],
      frontPreviewUrl: frontUrl,
      backPreviewUrl: backUrl,
      roster: rosterList,
    });
  };

  const snapAlign = (modeAlign: 'center-x' | 'center-y' | 'center' | 'top' | 'bottom' | 'fit') => {
    if (!selectedLayer || selectedLayer.locked) return;
    const box = zoneMeta.safeBox;
    if (modeAlign === 'center-x') updateLayer(selectedLayer.id, { x: 0 });
    if (modeAlign === 'center-y') updateLayer(selectedLayer.id, { y: 0 });
    if (modeAlign === 'center') updateLayer(selectedLayer.id, { x: 0, y: 0 });
    if (modeAlign === 'top') updateLayer(selectedLayer.id, { y: Math.round(-box.h / 2 + selectedLayer.height / 2 + 8) });
    if (modeAlign === 'bottom') updateLayer(selectedLayer.id, { y: Math.round(box.h / 2 - selectedLayer.height / 2 - 8) });
    if (modeAlign === 'fit') {
      const ratio = selectedLayer.width / Math.max(1, selectedLayer.height);
      const nw = Math.min(box.w * 0.92, box.h * 0.92 * ratio);
      updateLayer(selectedLayer.id, { x: 0, y: 0, width: Math.round(nw), height: Math.round(nw / ratio) });
    }
  };

  return (
    <section
      id="two-mode-customizer"
      className="border-b border-white/10 px-5 py-12 sm:px-8 lg:px-12 lg:py-16"
    >
      <div className="mx-auto max-w-[1320px]">
        {/* TOP MODE SWITCHER BAR */}
        <div className="flex flex-col gap-4 border-b border-white/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="font-mono text-xs tracking-[0.14em] text-[#D4A359] uppercase">
              Interactive Customizer Add-On
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#F4F1EA] sm:text-3xl">
              {mode === 'simple' ? 'Quick 3-Step Tee Builder' : 'Pro Studio Customizer'}
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Switch modes anytime — all artwork, text, colors, and layers stay synced.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Customizer mode switcher"
            className="inline-flex w-fit rounded-xl border border-white/14 bg-[#121214] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'simple'}
              onClick={() => setMode('simple')}
              className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'simple'
                  ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                  : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
              }`}
            >
              Simple Mode (Quick &amp; Easy)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'pro'}
              onClick={() => setMode('pro')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'pro'
                  ? 'bg-[#D4A359] text-[#0A0A0A]'
                  : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Top-Level Mode (Pro Studio)
            </button>
          </div>
        </div>

        {/* MAIN WORKSPACE */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* LEFT: LIVE GARMENT STAGE */}
          <div className="lg:col-span-6 space-y-4">
            {/* Pro Mode Multi-Zone Print Tabs */}
            {mode === 'pro' && (
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/12 bg-[#121214] p-1.5">
                {ZONES.map((z) => {
                  const count = zoneLayers[z.id].length;
                  const active = activeZone === z.id;
                  return (
                    <button
                      key={z.id}
                      type="button"
                      onClick={() => setActiveZone(z.id)}
                      className={`flex-1 min-w-[92px] rounded-lg px-2.5 py-2 text-[10px] font-bold tracking-wide transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#D4A359] text-[#0A0A0A]'
                          : 'text-[#9CA3AF] hover:bg-white/5 hover:text-[#F4F1EA]'
                      }`}
                    >
                      {z.label}
                      {count > 0 && (
                        <span className={`ml-1 font-mono ${active ? 'opacity-75' : 'text-[#D4A359]'}`}>
                          ({count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Simple Mode front/back quick switch */}
            {mode === 'simple' && (
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-white/12 bg-[#121214] p-0.5">
                  {(['front', 'back'] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setActiveZone(side)}
                      className={`rounded-md px-4 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                        activeZone === side
                          ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                          : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {side}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-xs text-[#9CA3AF]">
                  {swatch.label} · {gsm} GSM · Size {size}
                </span>
              </div>
            )}

            {/* Canvas Preview Viewport */}
            <div className="rounded-2xl border border-white/12 bg-[#0F0F12] p-3 sm:p-4">
              <div className="relative overflow-hidden rounded-xl bg-[#0A0A0A]">
                <canvas
                  ref={stageRef}
                  width={STAGE_W}
                  height={STAGE_H}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerCancel={handleStagePointerUp}
                  className="mx-auto block w-full max-w-[500px] aspect-[4/5] touch-none cursor-move"
                />

                {/* Top-right Live DPI Quality Badge */}
                <span
                  className={`pointer-events-none absolute right-3 top-3 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold backdrop-blur-xs ${
                    dpiReport.ready
                      ? 'border-emerald-400/35 bg-[#0A0A0A]/85 text-emerald-300'
                      : 'border-amber-400/45 bg-[#0A0A0A]/88 text-amber-300'
                  }`}
                >
                  {dpiReport.label}
                </span>
              </div>

              {/* Quick Layer Transform Sliders (when a layer is selected) */}
              {selectedLayer && (
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:grid-cols-3">
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#9CA3AF]">Scale</span>
                      <span className="font-mono text-[#D4A359] tabular-nums">{selectedLayer.width}px</span>
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={300}
                      disabled={selectedLayer.locked}
                      value={selectedLayer.width}
                      onChange={(e) => {
                        const nw = Number(e.target.value);
                        const ratio = selectedLayer.width / Math.max(1, selectedLayer.height);
                        updateLayer(selectedLayer.id, {
                          width: nw,
                          height: Math.round(nw / ratio),
                        });
                      }}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#D4A359]"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#9CA3AF]">Rotate</span>
                      <span className="font-mono text-[#D4A359] tabular-nums">{selectedLayer.rotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={-180}
                      max={180}
                      disabled={selectedLayer.locked}
                      value={selectedLayer.rotation}
                      onChange={(e) => updateLayer(selectedLayer.id, { rotation: Number(e.target.value) })}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#D4A359]"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex items-end justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateLayer(selectedLayer.id, { locked: !selectedLayer.locked })}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                        selectedLayer.locked
                          ? 'border-[#D4A359]/60 bg-[#D4A359]/15 text-[#D4A359]'
                          : 'border-white/14 text-[#D4D4D8] hover:border-[#D4A359]'
                      }`}
                    >
                      {selectedLayer.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                      {selectedLayer.locked ? 'Locked' : 'Lock'}
                    </button>
                    <button
                      type="button"
                      disabled={selectedLayer.locked}
                      onClick={() => updateLayer(selectedLayer.id, { x: 0, y: 0, rotation: 0 })}
                      className="inline-flex items-center gap-1 rounded-md border border-white/14 px-2.5 py-1.5 text-[11px] text-[#D4D4D8] hover:border-[#D4A359] disabled:opacity-40 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Center
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoneLayers((prev) => ({
                          ...prev,
                          [activeZone]: prev[activeZone].filter((l) => l.id !== selectedLayer.id),
                        }));
                        setSelectedLayerId(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-red-500/30 px-2.5 py-1.5 text-[11px] text-red-300 hover:bg-red-500/10 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              )}

              {/* Live status bar */}
              {statusMsg && (
                <p className="mt-3 flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121214] px-3 py-2 text-[11px] text-[#D4D4D8]">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#D4A359]" />
                  {statusMsg}
                </p>
              )}
            </div>
          </div>

          {/* RIGHT: CONTROLS PANEL (SIMPLE vs PRO) */}
          <div className="lg:col-span-6 space-y-5">
            {/* Hidden shared image uploader */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />

            {mode === 'simple' ? (
              /* ──────────────────────── SIMPLE MODE (3 QUICK STEPS) ──────────────────────── */
              <div className="space-y-5">
                {/* Step 1: Pick Shirt Color (8 swatches) */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-5">
                  <p className="font-mono text-[11px] text-[#D4A359]">STEP 1 OF 3</p>
                  <div className="mt-1 flex items-center justify-between">
                    <h3 className="font-display text-base font-semibold text-[#F4F1EA]">
                      Pick Shirt Color
                    </h3>
                    <span className="text-xs font-medium text-[#A1A1AA]">{swatch.label}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-4 gap-2.5 sm:grid-cols-8">
                    {CURATED_SWATCHES.map((s) => {
                      const active = colorId === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setColorId(s.id)}
                          title={s.label}
                          aria-label={s.label}
                          className={`group flex flex-col items-center gap-1.5 cursor-pointer`}
                        >
                          <span
                            className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-transform group-hover:scale-105 ${
                              active ? 'border-[#D4A359] scale-105' : 'border-white/20'
                            }`}
                            style={{ backgroundColor: s.hex }}
                          >
                            {active && (
                              <Check
                                className={`h-4 w-4 ${s.ringDark ? 'text-[#0A0A0A]' : 'text-[#F4F1EA]'}`}
                              />
                            )}
                          </span>
                          <span className="text-[10px] leading-tight text-[#9CA3AF] text-center line-clamp-1">
                            {s.label.replace('Vintage ', '').replace('Heather ', '')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Add Art / AI Graphic */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-4">
                  <div>
                    <p className="font-mono text-[11px] text-[#D4A359]">STEP 2 OF 3</p>
                    <h3 className="mt-1 font-display text-base font-semibold text-[#F4F1EA]">
                      Add Art / AI Graphic
                    </h3>
                  </div>

                  {/* Category / Age Group Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#9CA3AF]">
                      Category / Age Group
                    </span>
                    <div
                      role="group"
                      aria-label="Category / Age Group"
                      className="inline-flex rounded-lg border border-white/12 bg-[#0A0A0A] p-0.5"
                    >
                      {(
                        [
                          { id: 'adult', label: 'Adult' },
                          { id: 'kids', label: 'Kids 2–7 yrs' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAgeGroupChange(opt.id)}
                          className={`rounded-md px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                            ageGroup === opt.id
                              ? 'bg-[#D4A359] text-[#0A0A0A]'
                              : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Style Presets */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {activeStylePresets.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPresetId(p.id)}
                        className={`rounded-lg border px-2.5 py-2 text-[11px] font-medium transition-colors cursor-pointer ${
                          selectedPresetId === p.id
                            ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F4F1EA]'
                            : 'border-white/12 bg-[#0A0A0A] text-[#9CA3AF] hover:border-white/28'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {/* Prompt + Generate */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder={
                        ageGroup === 'kids'
                          ? 'Describe theme/character (e.g. Chhota Bheem, Barbie, superhero, cute dino)...'
                          : 'Describe your graphic (e.g. midnight wolf howling at solar eclipse)...'
                      }
                      className="flex-1 rounded-lg border border-white/12 bg-[#0A0A0A] px-3.5 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleGenerateAiGraphic()}
                      disabled={isGenerating}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#D4A359] px-4 py-2.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {isGenerating ? 'Creating...' : 'Generate'}
                    </button>
                  </div>

                  {/* One-click Upload Image */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-[#0A0A0A] px-4 py-3 text-xs font-semibold text-[#F4F1EA] hover:border-[#06B6D4] hover:text-[#06B6D4] transition-colors cursor-pointer"
                  >
                    <Upload className="h-4 w-4" />
                    Upload Image (PNG, JPG, SVG)
                  </button>
                </div>

                {/* Step 3: Add Text */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-4">
                  <div>
                    <p className="font-mono text-[11px] text-[#D4A359]">STEP 3 OF 3</p>
                    <h3 className="mt-1 font-display text-base font-semibold text-[#F4F1EA]">
                      Add Text
                    </h3>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Enter custom text..."
                      className="flex-1 rounded-lg border border-white/12 bg-[#0A0A0A] px-3.5 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                    />
                    <input
                      type="color"
                      value={textColor}
                      onChange={(e) => setTextColor(e.target.value)}
                      aria-label="Text color"
                      className="h-10 w-12 cursor-pointer rounded-lg border border-white/15 bg-[#0A0A0A] p-1"
                    />
                    <button
                      type="button"
                      onClick={handleAddOrUpdateText}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/18 bg-[#18181C] px-4 py-2.5 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] whitespace-nowrap cursor-pointer"
                    >
                      <Type className="h-3.5 w-3.5" />
                      Apply Text
                    </button>
                  </div>

                  {/* 4 Font Styles */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {FONT_STYLES.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFontStyle(f.id)}
                        className={`rounded-lg border px-2 py-2 text-center text-xs font-semibold transition-colors cursor-pointer ${
                          fontStyle === f.id
                            ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F4F1EA]'
                            : 'border-white/12 bg-[#0A0A0A] text-[#9CA3AF] hover:text-[#F4F1EA]'
                        }`}
                        style={{ fontFamily: f.family }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  {/* Curved Text Slider */}
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="curve-slider" className="text-[#D4D4D8]">
                        Curved Text Arc
                      </label>
                      <span className="font-mono text-[#D4A359] tabular-nums">{curveValue}°</span>
                    </div>
                    <input
                      id="curve-slider"
                      type="range"
                      min={-100}
                      max={100}
                      value={curveValue}
                      onChange={(e) => setCurveValue(Number(e.target.value))}
                      className="mt-2 h-1.5 w-full cursor-pointer accent-[#D4A359]"
                    />
                  </div>
                </div>

                {/* Simple Mode Actions */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={handlePreviewIn3D}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/18 bg-[#121214] px-5 py-3.5 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] transition-colors cursor-pointer"
                  >
                    <Box className="h-4 w-4 text-[#D4A359]" />
                    Preview in 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleFinishDesign()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D4A359] px-5 py-3.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Finish &amp; Order This Shirt — {formatINR(unitPrice)}
                  </button>
                </div>
              </div>
            ) : (
              /* ──────────────────────── TOP-LEVEL (PRO) STUDIO MODE ──────────────────────── */
              <div className="space-y-4">
                {/* 1. AI & Graphic Tools */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
                      AI &amp; Graphic Tools
                    </h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-md border border-white/16 bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-medium text-[#F4F1EA] hover:border-[#06B6D4] cursor-pointer"
                      >
                        <Upload className="h-3 w-3" />
                        Upload
                      </button>
                      <button
                        type="button"
                        onClick={handleAddOrUpdateText}
                        className="inline-flex items-center gap-1 rounded-md border border-white/16 bg-[#0A0A0A] px-2.5 py-1.5 text-[11px] font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                      >
                        <Type className="h-3 w-3" />
                        + Text
                      </button>
                    </div>
                  </div>

                  {/* Category / Age Group Toggle & Style Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#9CA3AF]">
                      Category / Age Group
                    </span>
                    <div
                      role="group"
                      aria-label="Category / Age Group"
                      className="inline-flex rounded-lg border border-white/12 bg-[#0A0A0A] p-0.5"
                    >
                      {(
                        [
                          { id: 'adult', label: 'Adult' },
                          { id: 'kids', label: 'Kids 2–7 yrs' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleAgeGroupChange(opt.id)}
                          className={`rounded-md px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                            ageGroup === opt.id
                              ? 'bg-[#D4A359] text-[#0A0A0A]'
                              : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {activeStylePresets.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedPresetId(p.id)}
                        className={`rounded-md border px-2 py-1.5 text-[10px] font-medium transition-colors cursor-pointer ${
                          selectedPresetId === p.id
                            ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F4F1EA]'
                            : 'border-white/12 bg-[#0A0A0A] text-[#9CA3AF] hover:border-white/28'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {/* Quick AI Prompt + Preset Row */}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="text"
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder={
                        ageGroup === 'kids'
                          ? 'Kids graphic prompt (e.g. superhero, cute animal, Barbie)...'
                          : 'AI prompt for current zone...'
                      }
                      className="flex-1 rounded-md border border-white/12 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleGenerateAiGraphic()}
                      disabled={isGenerating}
                      className="inline-flex items-center justify-center gap-1 rounded-md bg-[#D4A359] px-3.5 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {isGenerating ? '...' : 'Generate'}
                    </button>
                  </div>

                  {/* One-Click BG Remover, Upscaler/Vectorizer & Seamless Tile */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={toolBusy !== null}
                      onClick={() => void handleRemoveBg()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/14 bg-[#0A0A0A] px-3 py-2 text-[11px] font-semibold text-[#F4F1EA] hover:border-[#06B6D4] disabled:opacity-50 cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5 text-[#06B6D4]" />
                      {toolBusy === 'bg' ? 'Removing...' : 'Remove BG'}
                    </button>
                    <button
                      type="button"
                      disabled={toolBusy !== null}
                      onClick={() => void handleUpscaleVectorize()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/14 bg-[#0A0A0A] px-3 py-2 text-[11px] font-semibold text-[#F4F1EA] hover:border-[#D4A359] disabled:opacity-50 cursor-pointer"
                    >
                      <Wand2 className="h-3.5 w-3.5 text-[#D4A359]" />
                      {toolBusy === 'upscale' ? 'Upscaling...' : 'Upscale / Vector'}
                    </button>
                    <button
                      type="button"
                      disabled={!selectedLayer || selectedLayer.type !== 'image'}
                      onClick={() => {
                        if (selectedLayer) {
                          updateLayer(selectedLayer.id, {
                            seamlessTile: !selectedLayer.seamlessTile,
                          });
                        }
                      }}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold disabled:opacity-40 cursor-pointer ${
                        selectedLayer?.seamlessTile
                          ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#D4A359]'
                          : 'border-white/14 bg-[#0A0A0A] text-[#F4F1EA] hover:border-white/30'
                      }`}
                    >
                      <Grid2x2 className="h-3.5 w-3.5" />
                      Seamless Tile
                    </button>
                  </div>

                  {/* Photo-to-Merch Filters */}
                  <div>
                    <p className="text-[11px] text-[#9CA3AF] mb-1.5">Photo-to-Merch Filter</p>
                    <div className="flex flex-wrap gap-1.5">
                      {MERCH_FILTERS.map((f) => {
                        const active = (selectedLayer?.filter || 'none') === f.id;
                        return (
                          <button
                            key={f.id}
                            type="button"
                            disabled={!selectedLayer || selectedLayer.type !== 'image'}
                            onClick={() =>
                              selectedLayer && updateLayer(selectedLayer.id, { filter: f.id })
                            }
                            className={`rounded-md border px-2.5 py-1.5 text-[11px] font-medium disabled:opacity-40 cursor-pointer ${
                              active
                                ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F4F1EA]'
                                : 'border-white/12 bg-[#0A0A0A] text-[#9CA3AF] hover:text-[#F4F1EA]'
                            }`}
                          >
                            {f.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Opposite-Side Typography & Vision Copy Engine */}
                  <div className="mt-4 rounded-xl border border-white/12 bg-[#0A0A0A] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-display text-xs font-bold text-[#F4F1EA]">
                          Opposite-Side Typography Engine
                        </h4>
                        <p className="text-[10px] text-[#9CA3AF]">
                          Tone: {currentToneObj.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRegenerateCopy}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D4A359]/40 bg-[#D4A359]/10 px-2 py-1 text-[10px] font-semibold text-[#D4A359] hover:bg-[#D4A359]/20 cursor-pointer"
                      >
                        <Sparkles className="h-3 w-3" /> Regenerate Copy
                      </button>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-[#9CA3AF]">Quote Title (Main Statement)</label>
                      <input
                        type="text"
                        value={oppositeTitleText}
                        onChange={(e) => setOppositeTitleText(e.target.value)}
                        placeholder="Bold uppercase primary statement..."
                        className="w-full rounded-md border border-white/12 bg-[#121214] px-2.5 py-1.5 font-mono text-[11px] text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-[#9CA3AF]">Subtitle / Spec Line</label>
                      <input
                        type="text"
                        value={oppositeSubtitleText}
                        onChange={(e) => setOppositeSubtitleText(e.target.value)}
                        placeholder="Subtext / spec line..."
                        className="w-full rounded-md border border-white/12 bg-[#121214] px-2.5 py-1.5 font-mono text-[11px] text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Layer Stack Panel (Drag/Drop + Eye + Opacity + Lock) */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
                      Layer Stack ({zoneMeta.shortLabel})
                    </h3>
                    <span className="font-mono text-[10px] text-[#9CA3AF]">
                      Drag to reorder · {activeLayers.length} layer{activeLayers.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {activeLayers.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-white/14 bg-[#0A0A0A] py-5 text-center text-xs text-[#71717A]">
                      No layers on {zoneMeta.shortLabel} yet. Upload art, generate AI graphics, or add text.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
                      {[...activeLayers].reverse().map((layer, revIdx) => {
                        const actualIdx = activeLayers.length - 1 - revIdx;
                        const active = layer.id === selectedLayerId;
                        return (
                          <div
                            key={layer.id}
                            draggable
                            onDragStart={() => setDraggingStackId(layer.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => {
                              if (!draggingStackId) return;
                              const fromIdx = activeLayers.findIndex((l) => l.id === draggingStackId);
                              reorderLayer(fromIdx, actualIdx);
                              setDraggingStackId(null);
                            }}
                            onClick={() => setSelectedLayerId(layer.id)}
                            className={`rounded-lg border p-2.5 transition-colors cursor-pointer ${
                              active
                                ? 'border-[#06B6D4]/70 bg-[#18181C]'
                                : 'border-white/10 bg-[#0A0A0A] hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#71717A]" />
                                <span className="truncate text-xs font-medium text-[#F4F1EA]">
                                  {layer.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  aria-label="Move layer up"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    reorderLayer(actualIdx, actualIdx + 1);
                                  }}
                                  className="rounded p-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Move layer down"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    reorderLayer(actualIdx, actualIdx - 1);
                                  }}
                                  className="rounded p-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateLayer(layer.id, { visible: !layer.visible });
                                  }}
                                  className="rounded p-1 text-[#9CA3AF] hover:text-[#D4A359] cursor-pointer"
                                >
                                  {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 opacity-50" />}
                                </button>
                                <button
                                  type="button"
                                  aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    updateLayer(layer.id, { locked: !layer.locked });
                                  }}
                                  className="rounded p-1 text-[#9CA3AF] hover:text-[#D4A359] cursor-pointer"
                                >
                                  {layer.locked ? <Lock className="h-3.5 w-3.5 text-red-400" /> : <Unlock className="h-3.5 w-3.5" />}
                                </button>
                              </div>
                            </div>
                            {/* Per-layer opacity slider */}
                            <div className="mt-2 flex items-center gap-2">
                              <span className="text-[10px] text-[#71717A] w-12">Opacity</span>
                              <input
                                type="range"
                                min={10}
                                max={100}
                                value={Math.round(layer.opacity * 100)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  updateLayer(layer.id, { opacity: Number(e.target.value) / 100 })
                                }
                                className="h-1 flex-1 cursor-pointer accent-[#06B6D4]"
                              />
                              <span className="font-mono text-[10px] text-[#A1A1AA] w-8 text-right tabular-nums">
                                {Math.round(layer.opacity * 100)}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 3. Specs & Fit (Color, Finish + Embroidery Palette, 180-320 GSM, S-3XL) */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-4 sm:p-5 space-y-4">
                  <h3 className="font-display text-sm font-bold text-[#F4F1EA]">Specs &amp; Fit</h3>

                  {/* Color swatches row */}
                  <div className="flex flex-wrap items-center gap-2">
                    {CURATED_SWATCHES.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        title={s.label}
                        onClick={() => setColorId(s.id)}
                        className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                          colorId === s.id ? 'border-[#D4A359] scale-110' : 'border-white/20'
                        }`}
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                    <span className="ml-1 text-[11px] text-[#9CA3AF]">{swatch.label}</span>
                  </div>

                  {/* Print Finish */}
                  <div>
                    <p className="text-[11px] text-[#9CA3AF] mb-1.5">Print Finish</p>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                      {PRINT_FINISHES.map((pf) => (
                        <button
                          key={pf.id}
                          type="button"
                          onClick={() => setFinishId(pf.id)}
                          title={pf.desc}
                          className={`rounded-md border px-2 py-2 text-[10px] font-semibold leading-tight transition-colors cursor-pointer ${
                            finishId === pf.id
                              ? 'border-[#D4A359] bg-[#D4A359] text-[#0A0A0A]'
                              : 'border-white/12 bg-[#0A0A0A] text-[#A1A1AA] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {pf.label}
                        </button>
                      ))}
                    </div>

                    {finishId === 'embroidery' && (
                      <div className="mt-3 rounded-lg border border-white/10 bg-[#0A0A0A] p-3">
                        <div className="flex items-center justify-between text-[11px] mb-2">
                          <span className="text-[#F4F1EA] font-medium">
                            Embroidery Thread Palette
                          </span>
                          <span className="font-mono text-[#D4A359]">
                            {threadPalette.length}/6 threads
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {EMBROIDERY_THREAD_SWATCHES.map((hex) => {
                            const selected = threadPalette.includes(hex);
                            return (
                              <button
                                key={hex}
                                type="button"
                                onClick={() => toggleThreadColor(hex)}
                                className={`flex h-6 w-6 items-center justify-center rounded-full border-2 cursor-pointer ${
                                  selected ? 'border-[#D4A359] scale-110' : 'border-white/20 opacity-65 hover:opacity-100'
                                }`}
                                style={{ backgroundColor: hex }}
                              >
                                {selected && (
                                  <Check
                                    className={`h-3 w-3 ${
                                      hex === '#F4F1EA' || hex === '#D4A359' || hex === '#F59E0B'
                                        ? 'text-[#0A0A0A]'
                                        : 'text-white'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Fabric Weight 180-320 GSM Slider */}
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#D4D4D8]">Fabric Weight</span>
                      <span className="font-mono font-semibold text-[#D4A359] tabular-nums">
                        {gsm} GSM
                      </span>
                    </div>
                    <input
                      type="range"
                      min={180}
                      max={320}
                      step={10}
                      value={gsm}
                      onChange={(e) => setGsm(Number(e.target.value))}
                      className="mt-1.5 h-1.5 w-full cursor-pointer accent-[#D4A359]"
                    />
                  </div>

                  {/* Size Previewer S-3XL */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1.5">
                      <span className="text-[#9CA3AF]">Size Previewer (S–3XL)</span>
                      <span className="font-mono text-[#F4F1EA]">
                        Chest {SIZE_SPECS[size].chest} · Length {SIZE_SPECS[size].length}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {ALL_CUSTOM_SIZES.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSize(sz)}
                          className={`rounded-md py-1.5 text-xs font-semibold cursor-pointer ${
                            size === sz
                              ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                              : 'border border-white/12 bg-[#0A0A0A] text-[#9CA3AF] hover:text-[#F4F1EA]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 4. Smart Pre-Flight & Bulk Team Roster Import */}
                <div className="rounded-2xl border border-white/12 bg-[#121214] p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
                      Smart Pre-Flight
                    </h3>
                    <span
                      className={`font-mono text-[10px] font-semibold ${
                        dpiReport.ready ? 'text-emerald-300' : 'text-amber-300'
                      }`}
                    >
                      {dpiReport.label}
                    </span>
                  </div>

                  {/* Snap / Align buttons */}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => snapAlign('center-x')}
                      className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#0A0A0A] px-2.5 py-1.5 text-[10px] font-medium text-[#D4D4D8] hover:border-[#D4A359] cursor-pointer"
                    >
                      <AlignHorizontalJustifyCenter className="h-3 w-3" /> Center X
                    </button>
                    <button
                      type="button"
                      onClick={() => snapAlign('center-y')}
                      className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#0A0A0A] px-2.5 py-1.5 text-[10px] font-medium text-[#D4D4D8] hover:border-[#D4A359] cursor-pointer"
                    >
                      <AlignVerticalJustifyCenter className="h-3 w-3" /> Center Y
                    </button>
                    <button
                      type="button"
                      onClick={() => snapAlign('center')}
                      className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#0A0A0A] px-2.5 py-1.5 text-[10px] font-medium text-[#D4D4D8] hover:border-[#D4A359] cursor-pointer"
                    >
                      <AlignCenter className="h-3 w-3" /> Snap Center
                    </button>
                    <button
                      type="button"
                      onClick={() => snapAlign('fit')}
                      className="inline-flex items-center gap-1 rounded-md border border-white/12 bg-[#0A0A0A] px-2.5 py-1.5 text-[10px] font-medium text-[#D4D4D8] hover:border-[#D4A359] cursor-pointer"
                    >
                      <Maximize2 className="h-3 w-3" /> Fit Zone
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRosterBox((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#06B6D4]/40 bg-[#06B6D4]/10 px-2.5 py-1.5 text-[10px] font-semibold text-[#06B6D4] cursor-pointer"
                    >
                      <Users className="h-3 w-3" /> Team / Roster ({rosterList.length})
                    </button>
                  </div>

                  {/* Collapsible Bulk Team / Roster List Importer */}
                  {showRosterBox && (
                    <div className="space-y-2 rounded-lg border border-white/10 bg-[#0A0A0A] p-3">
                      <textarea
                        rows={3}
                        value={rosterRaw}
                        onChange={(e) => setRosterRaw(e.target.value)}
                        placeholder={'Paste one per line:\nAARAV, 07\nMAYA, 14\nROHAN #23'}
                        className="w-full rounded-md border border-white/12 bg-[#121214] p-2 font-mono text-[11px] text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#06B6D4] focus:outline-none"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={handleApplyRoster}
                          className="rounded-md bg-[#06B6D4] px-3 py-1.5 text-[11px] font-bold text-[#0A0A0A] cursor-pointer"
                        >
                          Import Roster
                        </button>
                        {rosterList.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {rosterList.slice(0, 6).map((r, i) => (
                              <button
                                key={`${r.name}-${i}`}
                                type="button"
                                onClick={() => previewRosterOnBack(r)}
                                className="rounded border border-white/15 px-2 py-0.5 font-mono text-[10px] text-[#D4D4D8] hover:border-[#D4A359] cursor-pointer"
                              >
                                {r.name} {r.number ? `#${r.number}` : ''}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Pro Actions */}
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleExportTechPack}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/16 bg-[#121214] px-3 py-3 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#D4A359]" />
                      Export Tech Pack PDF
                    </button>
                    <button
                      type="button"
                      onClick={handleExportSvg}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/16 bg-[#121214] px-3 py-3 text-xs font-semibold text-[#F4F1EA] hover:border-[#06B6D4] cursor-pointer"
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-[#06B6D4]" />
                      Export SVG/PDF
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleFinishDesign()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4A359] px-5 py-3.5 text-sm font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    Finish &amp; Order This Shirt — {formatINR(unitPrice)}
                  </button>
                </div>
              </div>
            )}

            {/* Shared Piece Title input */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0F0F12] px-4 py-2.5">
              <label htmlFor="custom-piece-title" className="text-[11px] text-[#9CA3AF] shrink-0">
                Design Name
              </label>
              <input
                id="custom-piece-title"
                type="text"
                value={designTitle}
                onChange={(e) => setDesignTitle(e.target.value)}
                className="w-full bg-transparent text-right text-xs font-semibold text-[#F4F1EA] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 🎉 CELEBRATION COMPLETION MODAL */}
      <CelebrationModal
        isOpen={celebrationOpen}
        summary={celebrationSummary}
        onAddToCartAndCheckout={() => {
          if (!pendingPayload) return;
          const mappedSize: ShirtSize = size === '3XL' ? 'XXL' : size;
          onAddCustomToBag(pendingPayload, unitPrice, mappedSize, true);
          setCelebrationOpen(false);
        }}
        onDownloadPreview={() => {
          if (!downloadCompositeUrl) return;
          const slug = designTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'custom-tee';
          triggerFileDownload(downloadCompositeUrl, `aura-space-${slug}-preview.png`);
        }}
        onKeepEditing={() => setCelebrationOpen(false)}
      />
    </section>
  );
}
