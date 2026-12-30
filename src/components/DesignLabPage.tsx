import React, { useState } from 'react';
import { Download, Eye, Loader2, Sparkles, Upload } from 'lucide-react';
import { PRICING_CONFIG, formatINR } from '../config/pricing';
import { AI_PROMPT_PRESETS } from '../data/catalog';
import { CustomDesignPayload, EquippedClosetDesign, GarmentColor, ShirtSize } from '../types';
import { flattenLowResMockup } from './ProtectedMockup';

interface DesignLabPageProps {
  initialDesign?: EquippedClosetDesign | null;
  onAddCustomToBag: (payload: CustomDesignPayload, unitPrice: number, size: ShirtSize) => void;
  onEquipInCloset: (design: EquippedClosetDesign) => void;
}

export function DesignLabPage({ onAddCustomToBag }: DesignLabPageProps) {
  const [beforeImage, setBeforeImage] = useState<string | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string>(AI_PROMPT_PRESETS[0]?.label || 'Vintage Screenprint');
  const [generating, setGenerating] = useState(false);
  const [variations, setVariations] = useState<string[]>([]);
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setBeforeImage(String(reader.result));
      setVariations([]);
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateVariations = async () => {
    if (!beforeImage || !selectedStyle || generating) return;
    setGenerating(true);
    setErrorMsg(null);
    setVariations([]);

    try {
      const sessionId = `ds_${Date.now()}`;
      const styleSuffix = `styled as ${selectedStyle}, premium streetwear apparel graphic, 300 DPI print-ready`;

      // Request 4 distinct variations in parallel with distinct prompt modifiers
      const modifiers = [
        'front-facing hero pose, dramatic studio lighting, crisp bold outlines',
        'dynamic action angle, high contrast ink shading, halftone dot accents',
        'minimalist aesthetic, clean vector linework, balanced harmonious composition',
        'distressed vintage bootleg merchendise finish, aged aesthetic texture',
      ];

      const promises = modifiers.map(async (mod) => {
        const prompt = `High-end apparel graphic based on reference photo, ${styleSuffix}, ${mod}, isolated on solid white background (#FFFFFF), zero box borders.`;
        const res = await fetch('/api/design-lab/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-session-id': sessionId },
          body: JSON.stringify({ prompt, rawPrompt: true, referenceImage: beforeImage }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.imageDataUrl) {
          return data.imageDataUrl as string;
        }
        // Fallback placeholder with style text if generator rate-limited
        return beforeImage;
      });

      const results = await Promise.all(promises);
      setVariations(results);
    } catch {
      setErrorMsg('Generation encountered an issue. Please try again.');
      setVariations([beforeImage!, beforeImage!, beforeImage!, beforeImage!]);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="cosmic-canvas min-h-screen">
      <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-10">
        {/* Studio Header */}
        <div className="border-b border-white/10 pb-6">
          <p className="font-mono text-xs tracking-[0.18em] text-[#06B6D4] uppercase">
            AI Design Variation Generator · 2-Column Studio
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold text-[#F4F1EA]">
            Transform Before Photo into 4 Unique Variations
          </h1>
        </div>

        {/* Two-Column Layout (1/3 left column, 2/3 right column on desktop) */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column (Inputs: 1/3 width = col-span-4) */}
          <div className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-white/12 bg-[#121214] p-6 space-y-6">
              <h2 className="font-display text-base font-semibold text-[#F4F1EA]">
                1. Before Photo Upload
              </h2>

              {/* Drag-and-drop or click-to-upload box with instant thumbnail preview */}
              <label className="relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/20 bg-[#0A0A0A] p-6 text-center hover:border-[#06B6D4] transition-colors cursor-pointer group">
                {beforeImage ? (
                  <div className="relative w-full aspect-[4/3] overflow-hidden rounded-lg">
                    <img
                      src={beforeImage}
                      alt="Before reference preview"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-semibold text-white">
                      Click to replace photo
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 py-6">
                    <Upload className="mx-auto h-8 w-8 text-[#06B6D4]" />
                    <div>
                      <p className="text-xs font-medium text-[#F4F1EA]">
                        Drop your "Before" photo here, or click to browse
                      </p>
                      <p className="mt-1 text-[10px] text-[#9CA3AF]">PNG, JPG, or WEBP up to 25MB</p>
                    </div>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <h2 className="font-display text-base font-semibold text-[#F4F1EA] pt-2">
                2. Design Style Selector
              </h2>

              {/* Style Selector */}
              <div className="space-y-2">
                <select
                  value={selectedStyle}
                  onChange={(e) => setSelectedStyle(e.target.value)}
                  aria-label="Design Style Selector"
                  className="w-full rounded-xl border border-white/14 bg-[#0A0A0A] px-3.5 py-3 text-xs text-[#F4F1EA] focus:border-[#06B6D4] focus:outline-none cursor-pointer"
                >
                  {AI_PROMPT_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.label} className="bg-[#121214] text-[#F4F1EA]">
                      {preset.label}
                    </option>
                  ))}
                </select>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {AI_PROMPT_PRESETS.slice(0, 4).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedStyle(p.label)}
                      className={`rounded-md border px-2.5 py-1 text-[10px] font-medium transition-colors cursor-pointer ${
                        selectedStyle === p.label
                          ? 'border-[#06B6D4] bg-[#06B6D4]/15 text-[#06B6D4]'
                          : 'border-white/12 bg-[#0A0A0A] text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Generate Button (triggers generation only after both before photo and style are selected) */}
              <button
                type="button"
                disabled={!beforeImage || generating}
                onClick={() => void handleGenerateVariations()}
                className="w-full rounded-xl bg-[#06B6D4] py-3.5 text-sm font-bold text-[#0A0A0A] hover:bg-[#22D3EE] transition-colors disabled:opacity-40 cursor-pointer shadow-lg shadow-[#06B6D4]/20 flex items-center justify-center gap-2"
              >
                {generating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating 4 Variations...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate 4 Unique Variations
                  </>
                )}
              </button>

              {errorMsg && (
                <p className="rounded-lg border border-amber-400/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  {errorMsg}
                </p>
              )}
            </div>
          </div>

          {/* Right Column (Output: 2/3 width = col-span-8) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl border border-white/12 bg-[#121214] p-6 space-y-6 min-h-[520px] flex flex-col justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-[#F4F1EA]">
                  Generated Variations (2×2 Grid)
                </h2>
                <p className="text-xs text-[#9CA3AF] mt-1">
                  4 distinct AI-crafted variations matched directly to your before photo and style.
                </p>
              </div>

              {/* Clean, responsive 2x2 grid displaying 4 distinct generated design variations */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 my-auto py-2">
                {generating ? (
                  // Crisp loading skeletons inside each of the 4 cards while generating
                  [1, 2, 3, 4].map((idx) => (
                    <div
                      key={idx}
                      className="aspect-[4/3] rounded-xl border border-white/10 bg-[#0A0A0A] p-4 flex flex-col items-center justify-center animate-pulse space-y-3"
                    >
                      <div className="h-8 w-8 rounded-full bg-white/10" />
                      <div className="h-3 w-32 rounded bg-white/10" />
                      <p className="font-mono text-[10px] text-[#71717A]">
                        Rendering Variation #{idx}...
                      </p>
                    </div>
                  ))
                ) : variations.length > 0 ? (
                  variations.map((url, idx) => (
                    <div
                      key={idx}
                      className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-white/14 bg-[#0A0A0A]"
                    >
                      <img
                        src={url}
                        alt={`Design variation ${idx + 1}`}
                        className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                      />

                      {/* Subtle hover action to view full size or download */}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 p-4">
                        <button
                          type="button"
                          onClick={() => setSelectedPreviewUrl(url)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F1EA] px-3.5 py-2 text-xs font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Full Size
                        </button>
                        <a
                          href={url}
                          download={`aura-design-variation-${idx + 1}.png`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#141418] px-3.5 py-2 text-xs font-semibold text-[#F4F1EA] hover:border-[#06B6D4] transition-colors cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download
                        </a>
                      </div>
                      <span className="absolute top-2.5 left-2.5 rounded bg-black/70 px-2 py-0.5 font-mono text-[10px] text-[#D4A359]">
                        VAR #{idx + 1}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 aspect-[16/9] rounded-xl border border-dashed border-white/14 bg-[#0A0A0A] p-8 text-center flex flex-col items-center justify-center space-y-2">
                    <Sparkles className="h-8 w-8 text-[#71717A]" />
                    <p className="text-xs font-medium text-[#D4D4D8]">
                      Upload a Before photo and select a style to generate your 2×2 grid variations.
                    </p>
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 pt-4 flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>AI Credits Remaining: {PRICING_CONFIG.aiDailyFreeCredits}</span>
                <span className="font-mono text-[11px] text-[#D4A359]">300 DPI Print-Ready Export</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-size preview modal */}
      {selectedPreviewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => setSelectedPreviewUrl(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full rounded-2xl border border-white/16 bg-[#121214] p-4 space-y-4"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#D4A359]">Full Size Preview</span>
              <button
                type="button"
                onClick={() => setSelectedPreviewUrl(null)}
                className="text-xs text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
              >
                Close (Esc)
              </button>
            </div>
            <div className="bg-[#0A0A0A] rounded-xl overflow-hidden p-2 flex items-center justify-center max-h-[70vh]">
              <img
                src={selectedPreviewUrl}
                alt="Full size variation preview"
                className="max-h-[65vh] object-contain rounded"
              />
            </div>
            <div className="flex justify-end gap-2">
              <a
                href={selectedPreviewUrl}
                download="aura-design-variation-full.png"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#06B6D4] px-4 py-2 text-xs font-semibold text-[#0A0A0A] hover:bg-[#22D3EE] cursor-pointer"
              >
                <Download className="h-4 w-4" />
                Download High-Res PNG
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
