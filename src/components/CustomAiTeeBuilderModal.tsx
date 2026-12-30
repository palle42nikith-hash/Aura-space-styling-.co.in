import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Loader2,
  RotateCcw,
  Send,
  ShoppingBag,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { formatINR } from '../config/pricing';
import { renderArtworkDataUrl } from '../lib/artworkRenderer';
import { compositeTeePreview, getBlankTeeTintOverlay } from '../lib/variationArt';
import {
  ArtworkMotif,
  CustomDesignPayload,
  GARMENT_COLOR_HEX,
  GarmentColor,
  ShirtSize,
} from '../types';
import { ProtectedMockup, flattenLowResMockup } from './ProtectedMockup';

const SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];
const BUILDER_COLORS: GarmentColor[] = ['obsidian', 'charcoal', 'bone', 'olive', 'navy'];
const CUSTOM_TEE_PRICE = 2299;

interface ZonePreset {
  id: 'center' | 'full' | 'chest';
  label: string;
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
}

const ZONE_PRESETS: ZonePreset[] = [
  { id: 'center', label: 'Center Print', topPct: 22, leftPct: 27, widthPct: 46, heightPct: 48 },
  { id: 'full', label: 'Full-Bleed', topPct: 18, leftPct: 22, widthPct: 56, heightPct: 58 },
  { id: 'chest', label: 'Chest Hit', topPct: 26, leftPct: 52, widthPct: 20, heightPct: 20 },
];

const STYLE_CHIPS = [
  'Neon Cyber Ink',
  'Vintage Halftone',
  'Gold Foil Myth',
  'Sumi-e Wash',
  'Chrome Wireframe',
];

const KIDS_STYLE_CHIPS = [
  'Playful Cartoon Vector',
  'Bright Comic Merch',
  'Cute Pastel Illustration',
  'Chibi Adventure',
];

const STUDIO_STAMPS: Array<{
  id: string;
  label: string;
  motif: ArtworkMotif;
  accent: string;
  secondary: string;
}> = [
  { id: 'stamp-shiva', label: 'Trident Cosmic', motif: 'shiva', accent: '#38BDF8', secondary: '#F4F1EA' },
  { id: 'stamp-jdm', label: 'JDM Twin-Turbo', motif: 'jdm-twin-turbo', accent: '#EF4444', secondary: '#F59E0B' },
  { id: 'stamp-ronin', label: 'Ink Ronin', motif: 'katana-ronin', accent: '#06B6D4', secondary: '#F4F1EA' },
  { id: 'stamp-karna', label: 'Solar Eclipse', motif: 'karna', accent: '#D4A359', secondary: '#EF4444' },
];

interface ChatMsg {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  side?: 'front' | 'back';
  imageUrl?: string;
}

interface CustomAiTeeBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCustomToBag: (payload: CustomDesignPayload, unitPrice: number, size: ShirtSize) => void;
}

function getSessionId(): string {
  try {
    const existing = localStorage.getItem('aura_space_session_id');
    if (existing) return existing;
    const next = `as-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('aura_space_session_id', next);
    return next;
  } catch {
    return 'guest';
  }
}

export function CustomAiTeeBuilderModal({
  isOpen,
  onClose,
  onAddCustomToBag,
}: CustomAiTeeBuilderModalProps) {
  const [visible, setVisible] = useState(false);
  const [side, setSide] = useState<'front' | 'back'>('back');
  const [color, setColor] = useState<GarmentColor>('obsidian');
  const [size, setSize] = useState<ShirtSize>('L');
  const [zoneId, setZoneId] = useState<'center' | 'full' | 'chest'>('center');

  // Artwork per side
  const [frontArtwork, setFrontArtwork] = useState<string>('');
  const [backArtwork, setBackArtwork] = useState<string>('');
  const [frontPrompt, setFrontPrompt] = useState<string>('');
  const [backPrompt, setBackPrompt] = useState<string>('');

  // Live Ink Sliders
  const [scale, setScale] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(112);
  const [brightness, setBrightness] = useState<number>(104);
  const [opacity, setOpacity] = useState<number>(94);

  // Conversational AI Chat state
  const [inputPrompt, setInputPrompt] = useState('');
  const [ageGroup, setAgeGroup] = useState<'adult' | 'kids'>('adult');
  const [selectedStyle, setSelectedStyle] = useState<string>('Neon Cyber Ink');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Describe the graphic you want printed on your 260 GSM tee, choose a style chip, or tap a Studio Stamp below to preview instantly.',
    },
  ]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(raf);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isGenerating]);

  if (!isOpen) return null;

  const activeZone = ZONE_PRESETS.find((z) => z.id === zoneId) || ZONE_PRESETS[0];
  const activeArtwork = side === 'front' ? frontArtwork : backArtwork;
  const blankSrc = side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
  const tint = getBlankTeeTintOverlay(color);
  const isLightGarment = color === 'bone';

  const applyArtworkToCurrentSide = (url: string, label: string) => {
    if (side === 'front') {
      setFrontArtwork(url);
      setFrontPrompt(label);
    } else {
      setBackArtwork(url);
      setBackPrompt(label);
    }
  };

  const handleApplyStamp = (stamp: (typeof STUDIO_STAMPS)[number]) => {
    const dataUrl = renderArtworkDataUrl(
      stamp.motif,
      stamp.accent,
      stamp.secondary,
      stamp.label,
      640,
      side === 'back' ? 'full-bleed-back' : 'asym-chest-shoulder'
    );
    applyArtworkToCurrentSide(dataUrl, `${stamp.label} (${selectedStyle})`);
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        text: `Apply studio graphic: ${stamp.label} on ${side.toUpperCase()}`,
        side,
      },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: `Placed "${stamp.label}" inside the safe ${activeZone.label} bounds on the ${side}. Tune Scale, Contrast, Brightness, or Ink Opacity below.`,
        side,
        imageUrl: dataUrl,
      },
    ]);
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputPrompt.trim();
    if (trimmed.length < 4 || isGenerating) return;

    const targetSide = side;
    const isKids = ageGroup === 'kids';
    const fullPrompt = isKids
      ? `Vibrant kid-friendly custom t-shirt graphic of ${trimmed}, styled as ${selectedStyle} for children aged 2 to 7 years. Cheerful, expressive cartoon illustration with smooth bold outlines, bright playful colors, soft-touch screenprint finish, clean rounded shapes, zero scary or cluttered details, isolated on a solid pure white background (#FFFFFF), no rectangular borders, no background scenery, centered composition, print-ready 300 DPI artwork.`
      : `${trimmed}, ${selectedStyle} graphic streetwear style`;
    setInputPrompt('');
    setMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        role: 'user',
        text: `[${targetSide.toUpperCase()} · ${isKids ? 'Kids 2–7 yrs · ' : ''}${selectedStyle}] ${trimmed}`,
        side: targetSide,
      },
    ]);
    setIsGenerating(true);

    try {
      const res = await fetch('/api/design-lab/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-session-id': getSessionId(),
        },
        body: JSON.stringify(isKids ? { prompt: fullPrompt, rawPrompt: true } : { prompt: fullPrompt }),
      });

      const data = await res.json();
      if (!res.ok || !data?.imageDataUrl) {
        const errMsg =
          data?.error || 'Could not generate artwork right now. Try a Studio Stamp below.';
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: `${errMsg} You can still tap any Studio Stamp below to preview and add a custom tee to your bag.`,
          },
        ]);
        return;
      }

      if (targetSide === 'front') {
        setFrontArtwork(data.imageDataUrl);
        setFrontPrompt(trimmed);
      } else {
        setBackArtwork(data.imageDataUrl);
        setBackPrompt(trimmed);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `gen-${Date.now()}`,
          role: 'assistant',
          text: `Generated custom ${targetSide} graphic and blended it into your ${GARMENT_COLOR_HEX[color].label} tee. Fine-tune the sliders or switch sides to add another print.`,
          side: targetSide,
          imageUrl: data.imageDataUrl,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `net-${Date.now()}`,
          role: 'assistant',
          text: 'Network error contacting the generator. Tap a Studio Stamp below to keep designing immediately.',
        },
      ]);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleResetSliders = () => {
    setScale(100);
    setContrast(112);
    setBrightness(104);
    setOpacity(94);
  };

  const handleAddToBag = async () => {
    if (isSubmitting) return;
    const hasAnyArt = Boolean(frontArtwork || backArtwork);
    if (!hasAnyArt) {
      setMessages((prev) => [
        ...prev,
        {
          id: `hint-${Date.now()}`,
          role: 'assistant',
          text: 'Generate artwork or tap a Studio Stamp first so we have a print to place on your tee.',
        },
      ]);
      return;
    }

    setIsSubmitting(true);
    try {
      const primarySide: 'front' | 'back' =
        side === 'front' && frontArtwork
          ? 'front'
          : side === 'back' && backArtwork
          ? 'back'
          : backArtwork
          ? 'back'
          : 'front';

      const [frontPreview, backPreview] = await Promise.all([
        frontArtwork
          ? compositeTeePreview({
              side: 'front',
              color,
              artworkUrl: frontArtwork,
              zone: activeZone,
              scale,
              contrast,
              brightness,
              opacity,
            })
          : Promise.resolve(undefined),
        backArtwork
          ? compositeTeePreview({
              side: 'back',
              color,
              artworkUrl: backArtwork,
              zone: activeZone,
              scale,
              contrast,
              brightness,
              opacity,
            })
          : Promise.resolve(undefined),
      ]);

      const rawPrimaryPreview =
        (primarySide === 'front' ? frontPreview : backPreview) ||
        frontPreview ||
        backPreview ||
        activeArtwork;

      const lowResMockup = await flattenLowResMockup(
        rawPrimaryPreview,
        420,
        'AURA SPACE · PREVIEW'
      );

      const summaryLabel =
        frontArtwork && backArtwork
          ? 'Front & Back'
          : frontArtwork
          ? 'Front Print'
          : 'Back Print';

      const payload: CustomDesignPayload = {
        id: `custom-ai-${Date.now()}`,
        name: `Custom AI Tee (${summaryLabel})`,
        garmentType: 'tee',
        fit: 'heavyweight260',
        gsm: 260,
        color,
        zone:
          zoneId === 'chest'
            ? 'left-chest'
            : primarySide === 'back'
            ? 'oversized-back'
            : 'front-center',
        widthIn: zoneId === 'full' ? 14 : zoneId === 'chest' ? 4.5 : 11.5,
        heightIn: zoneId === 'full' ? 17 : zoneId === 'chest' ? 4.5 : 14,
        mockupPreviewDataUrl: lowResMockup,
        printReadyDataUrl: (primarySide === 'front' ? frontArtwork : backArtwork) || activeArtwork,
        sourcePrompt: [frontPrompt && `Front: ${frontPrompt}`, backPrompt && `Back: ${backPrompt}`]
          .filter(Boolean)
          .join(' | '),
        rightsConfirmed: true,
        builderSettings: {
          scale,
          contrast,
          brightness,
          opacity,
          frontArtwork: frontPreview,
          backArtwork: backPreview,
          zonePreset: activeZone.label,
        },
      };

      onAddCustomToBag(payload, CUSTOM_TEE_PRICE, size);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-5 backdrop-blur-sm transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-ai-builder-title"
        onClick={(e) => e.stopPropagation()}
        className={`flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#0E0E10] shadow-2xl transition-all duration-200 ${
          visible ? 'scale-100 translate-y-0' : 'scale-95 translate-y-2'
        }`}
      >
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md border border-[#D4A359]/40 bg-[#D4A359]/10 text-[#D4A359]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="custom-ai-builder-title"
                className="font-display text-base font-bold text-[#F4F1EA] sm:text-lg"
              >
                Design Your Own — Custom AI Tee
              </h2>
              <p className="text-[11px] text-[#9CA3AF]">
                260 GSM Heavyweight Cotton · Front &amp; Back DTF · {formatINR(CUSTOM_TEE_PRICE)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Tee Builder"
            className="rounded-md border border-white/12 p-2 text-[#9CA3AF] hover:border-white/30 hover:text-[#F4F1EA] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main Split Workspace */}
        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:overflow-hidden">
          {/* LEFT: Interactive Garment Canvas + Sliders */}
          <div className="flex flex-col border-b border-white/10 bg-[#0A0A0A] p-4 sm:p-5 lg:col-span-7 lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
            {/* Front/Back + Zone Preset Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <div className="inline-flex rounded-lg border border-white/12 bg-[#141416] p-0.5">
                {(['front', 'back'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSide(s)}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      side === s
                        ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                        : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {s} {(s === 'front' ? frontArtwork : backArtwork) ? '•' : ''}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#141416] p-0.5">
                {ZONE_PRESETS.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setZoneId(z.id)}
                    className={`rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      zoneId === z.id
                        ? 'bg-[#D4A359] text-[#0A0A0A]'
                        : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Blank Tee Mockup Stage (protected + watermarked before checkout) */}
            <ProtectedMockup
              watermarkText="AURA SPACE · PREVIEW"
              className="mx-auto aspect-[4/5] w-full max-w-[380px] overflow-hidden rounded-xl border border-white/10 bg-[#0A0A0A]"
            >
              <div className="relative isolate h-full w-full">
                <img
                  src={blankSrc}
                  alt={`Custom AI tee ${side} mockup`}
                  draggable={false}
                  className={`h-full w-full object-contain pointer-events-none transition-all duration-300 ${tint.imgClass}`}
                />

                {tint.overlayBg && (
                  <div
                    className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                    style={{
                      backgroundColor: tint.overlayBg,
                      mixBlendMode: tint.overlayBlend,
                      opacity: tint.overlayOpacity,
                      maskImage: `url(${blankSrc})`,
                      WebkitMaskImage: `url(${blankSrc})`,
                      maskSize: 'contain',
                      WebkitMaskSize: 'contain',
                      maskPosition: 'center',
                      WebkitMaskPosition: 'center',
                      maskRepeat: 'no-repeat',
                      WebkitMaskRepeat: 'no-repeat',
                    }}
                  />
                )}

                {/* Safe Print-Zone Overlay */}
                <div
                  className={`pointer-events-none absolute flex items-center justify-center transition-all duration-200 ${
                    !activeArtwork ? 'rounded-md border border-dashed border-white/25' : ''
                  }`}
                  style={{
                    top: `${activeZone.topPct}%`,
                    left: `${activeZone.leftPct}%`,
                    width: `${activeZone.widthPct}%`,
                    height: `${activeZone.heightPct}%`,
                  }}
                >
                  {activeArtwork ? (
                    <img
                      src={activeArtwork}
                      alt={`Custom ${side} artwork`}
                      draggable={false}
                      className={`h-full w-full object-contain pointer-events-none [mask-image:radial-gradient(ellipse_at_center,black_64%,transparent_98%)] ${
                        isLightGarment ? 'mix-blend-multiply' : 'mix-blend-screen'
                      }`}
                      style={{
                        transform: `scale(${scale / 100})`,
                        opacity: opacity / 100,
                        filter: `contrast(${contrast}%) brightness(${brightness}%)`,
                      }}
                    />
                  ) : (
                    <span className="text-[10px] font-mono tracking-wider text-[#71717A] uppercase text-center px-2">
                      {side} print zone
                    </span>
                  )}
                </div>
              </div>
            </ProtectedMockup>

            {/* 5 T-Shirt Color Swatches */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#121214] px-4 py-3">
              <div>
                <p className="text-[11px] font-medium text-[#9CA3AF]">Cotton Colorway</p>
                <p className="text-xs font-semibold text-[#F4F1EA]">
                  {GARMENT_COLOR_HEX[color].label}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {BUILDER_COLORS.map((c) => {
                  const selected = color === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      title={GARMENT_COLOR_HEX[c].label}
                      aria-label={`Select ${GARMENT_COLOR_HEX[c].label}`}
                      className={`flex h-8 w-8 items-center justify-center rounded-full border-2 transition-transform cursor-pointer ${
                        selected
                          ? 'border-[#D4A359] scale-110'
                          : 'border-white/20 hover:border-white/50'
                      }`}
                      style={{ backgroundColor: GARMENT_COLOR_HEX[c].hex }}
                    >
                      {selected && (
                        <Check
                          className={`h-3.5 w-3.5 stroke-[2.5] ${
                            c === 'bone' ? 'text-[#0A0A0A]' : 'text-[#F4F1EA]'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Ink Adjustment Sliders */}
            <div className="mt-3 rounded-xl border border-white/10 bg-[#121214] p-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F1EA]">
                  <Sliders className="h-3.5 w-3.5 text-[#D4A359]" />
                  Live Print Controls
                </div>
                <button
                  type="button"
                  onClick={handleResetSliders}
                  className="inline-flex items-center gap-1 text-[11px] text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
                {[
                  { label: 'Artwork Size', value: scale, min: 40, max: 130, unit: '%', set: setScale },
                  { label: 'Contrast', value: contrast, min: 60, max: 180, unit: '%', set: setContrast },
                  { label: 'Brightness', value: brightness, min: 60, max: 160, unit: '%', set: setBrightness },
                  { label: 'Ink Opacity', value: opacity, min: 30, max: 100, unit: '%', set: setOpacity },
                ].map((ctrl) => (
                  <label key={ctrl.label} className="block">
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-[#9CA3AF]">{ctrl.label}</span>
                      <span className="font-mono text-[#F4F1EA] tabular-nums">
                        {ctrl.value}
                        {ctrl.unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={ctrl.value}
                      onChange={(e) => ctrl.set(Number(e.target.value))}
                      className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/12 accent-[#D4A359]"
                    />
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Conversational AI Chat + Sizes + Bag Action */}
          <div className="flex min-h-0 flex-col bg-[#101013] lg:col-span-5">
            {/* Category / Age Group Toggle + Style Chips */}
            <div className="border-b border-white/10 px-4 py-3 sm:px-5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-mono tracking-[0.14em] text-[#9CA3AF] uppercase">
                  Category / Age Group
                </p>
                <div
                  role="group"
                  aria-label="Category / Age Group"
                  className="inline-flex rounded-md border border-white/12 bg-[#0A0A0A] p-0.5"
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
                      onClick={() => {
                        setAgeGroup(opt.id);
                        const list = opt.id === 'kids' ? KIDS_STYLE_CHIPS : STYLE_CHIPS;
                        if (!list.includes(selectedStyle)) setSelectedStyle(list[0]);
                      }}
                      className={`rounded px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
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
              <div className="flex flex-wrap gap-1.5">
                {(ageGroup === 'kids' ? KIDS_STYLE_CHIPS : STYLE_CHIPS).map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setSelectedStyle(style)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      selectedStyle === style
                        ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#06B6D4]'
                        : 'border-white/12 bg-[#16161A] text-[#A1A1AA] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Thread */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5 min-h-[200px]">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[90%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#D4A359] text-[#0A0A0A] font-medium'
                        : 'border border-white/10 bg-[#16161A] text-[#D4D4D8]'
                    }`}
                  >
                    {msg.text}
                    {msg.imageUrl && (
                      <ProtectedMockup
                        watermarkText="PREVIEW"
                        className="mt-2 h-24 w-24 overflow-hidden rounded-md border border-white/10 bg-[#0A0A0A]"
                      >
                        <img
                          src={msg.imageUrl}
                          alt="Generated preview thumbnail"
                          draggable={false}
                          className="h-full w-full object-contain pointer-events-none"
                        />
                      </ProtectedMockup>
                    )}
                  </div>
                </div>
              ))}
              {isGenerating && (
                <div className="flex items-center gap-2 rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/10 px-3.5 py-2.5 text-xs text-[#06B6D4] w-fit">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating artwork for {side}...
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Quick Studio Stamps */}
            <div className="border-t border-white/10 bg-[#0E0E10] px-4 py-2.5 sm:px-5">
              <p className="mb-1.5 text-[10px] font-mono tracking-[0.12em] text-[#71717A] uppercase">
                Instant Studio Stamps
              </p>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {STUDIO_STAMPS.map((stamp) => (
                  <button
                    key={stamp.id}
                    type="button"
                    onClick={() => handleApplyStamp(stamp)}
                    className="shrink-0 rounded-md border border-white/12 bg-[#16161A] px-2.5 py-1.5 text-[11px] font-medium text-[#D4D4D8] hover:border-[#D4A359] hover:text-[#F4F1EA] transition-colors cursor-pointer"
                  >
                    {stamp.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Chat Prompt Input */}
            <form
              onSubmit={handleGenerate}
              className="flex items-center gap-2 border-t border-white/10 bg-[#121214] px-4 py-3 sm:px-5"
            >
              <input
                type="text"
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                placeholder={
                  ageGroup === 'kids'
                    ? `Kids ${side} graphic (e.g. Chhota Bheem, Barbie, superhero)...`
                    : `Describe your ${side} graphic...`
                }
                className="flex-1 rounded-md border border-white/12 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isGenerating || inputPrompt.trim().length < 4}
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#06B6D4] px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] transition-colors hover:bg-[#38BDF8] disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Generate
              </button>
            </form>

            {/* Size Selector + Add Custom Tee to Bag */}
            <div className="border-t border-white/10 bg-[#121214] px-4 py-4 sm:px-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] font-medium text-[#9CA3AF]">Select Size</span>
                <div className="flex items-center gap-1">
                  {SIZES.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSize(sz)}
                      className={`h-8 w-9 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                        size === sz
                          ? 'border-[#F4F1EA] bg-[#F4F1EA] text-[#0A0A0A]'
                          : 'border-white/12 bg-[#18181C] text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleAddToBag}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#F4F1EA] py-3 text-xs font-bold text-[#0A0A0A] transition-colors hover:bg-[#D4A359] disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Preparing Custom Print...
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Add Custom Tee to Bag — {formatINR(CUSTOM_TEE_PRICE)}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
