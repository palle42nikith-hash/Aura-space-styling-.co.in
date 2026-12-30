import React, { useEffect, useRef } from 'react';
import { Download, Pencil, ShoppingBag, Sparkles, X } from 'lucide-react';
import { formatINR } from '../config/pricing';

export interface CelebrationDesignSummary {
  title: string;
  previewFrontUrl: string;
  previewBackUrl?: string;
  colorLabel: string;
  colorHex: string;
  printFinishLabel: string;
  gsm: number;
  sizeLabel: string;
  unitPrice: number;
  rosterCount?: number;
}

interface CelebrationModalProps {
  isOpen: boolean;
  summary: CelebrationDesignSummary | null;
  onAddToCartAndCheckout: () => void;
  onDownloadPreview: () => void;
  onKeepEditing: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vRot: number;
  opacity: number;
}

const CONFETTI_COLORS = ['#D4A359', '#F4F1EA', '#06B6D4', '#F59E0B', '#DC2626', '#10B981'];

export function CelebrationModal({
  isOpen,
  summary,
  onAddToCartAndCheckout,
  onDownloadPreview,
  onKeepEditing,
}: CelebrationModalProps) {
  const confettiRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onKeepEditing();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onKeepEditing]);

  // Subtle lightweight Canvas2D confetti burst (zero extra dependencies)
  useEffect(() => {
    if (!isOpen) return;
    const canvas = confettiRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, rect.width);
    const h = Math.max(320, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.scale(dpr, dpr);

    const particles: Particle[] = Array.from({ length: 68 }, (_, i) => {
      const fromLeft = i % 2 === 0;
      const startX = fromLeft ? w * 0.2 : w * 0.8;
      const spreadAngle = fromLeft ? -Math.PI * 0.36 : -Math.PI * 0.64;
      const angle = spreadAngle + (Math.random() - 0.5) * 0.9;
      const speed = 4 + Math.random() * 6.5;
      return {
        x: startX + (Math.random() - 0.5) * 60,
        y: h * 0.28 + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 3,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.22,
        opacity: 1,
      };
    });

    let rafId = 0;
    const start = performance.now();
    const duration = 2600;

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);

      let activeCount = 0;
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.16; // gentle gravity
        p.vx *= 0.992;
        p.rotation += p.vRot;
        p.opacity = Math.max(0, 1 - Math.max(0, elapsed - 1200) / (duration - 1200));

        if (p.opacity > 0.02 && p.y < h + 40) {
          activeCount++;
          ctx.save();
          ctx.globalAlpha = p.opacity;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (elapsed < duration && activeCount > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen]);

  if (!isOpen || !summary) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/82 p-4 backdrop-blur-sm"
      onClick={onKeepEditing}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="celebration-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-[#D4A359]/35 bg-[#0F0F12] shadow-2xl"
      >
        {/* Subtle confetti burst layer */}
        <canvas
          ref={confettiRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 h-full w-full"
        />

        {/* Close button */}
        <button
          type="button"
          onClick={onKeepEditing}
          aria-label="Close celebration modal"
          className="absolute right-4 top-4 z-30 flex h-8 w-8 items-center justify-center rounded-md border border-white/12 bg-[#18181C]/90 text-[#9CA3AF] hover:border-white/30 hover:text-[#F4F1EA] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Subtle golden glow header */}
        <div className="relative z-10 border-b border-white/10 bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,rgba(212,163,89,0.16),transparent_70%)] px-6 pt-8 pb-6 text-center sm:px-8">
          <span className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#D4A359]/35 bg-[#D4A359]/10 px-3 py-1 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#D4A359] uppercase">
            <Sparkles className="h-3 w-3" />
            Custom Piece Complete
          </span>

          <h2
            id="celebration-title"
            className="mt-4 font-display text-2xl font-bold tracking-tight text-[#F4F1EA] sm:text-3xl"
          >
            Congratulations! 🎉 You Created Your Own Custom T-Shirt!
          </h2>
          <p className="mt-2 text-sm text-[#A1A1AA]">
            Your one-of-a-kind design is ready—styled completely your way.
          </p>
        </div>

        {/* Preview Card */}
        <div className="relative z-10 p-6 sm:px-8">
          <div className="rounded-xl border border-white/12 bg-[#121214] p-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-center">
              {/* Front & Back Thumbnails */}
              <div
                className={`sm:col-span-6 grid gap-2 ${
                  summary.previewBackUrl ? 'grid-cols-2' : 'grid-cols-1'
                }`}
              >
                <div className="relative aspect-[4/5] overflow-hidden rounded-lg border border-white/10 bg-[#0A0A0A]">
                  <img
                    src={summary.previewFrontUrl}
                    alt="Finished front custom T-shirt design"
                    className="h-full w-full object-contain"
                  />
                  <span className="absolute bottom-1.5 left-1.5 rounded bg-[#0A0A0A]/85 px-1.5 py-0.5 font-mono text-[9px] text-[#D4A359] uppercase">
                    Front
                  </span>
                </div>
                {summary.previewBackUrl && (
                  <div className="relative aspect-[4/5] overflow-hidden rounded-lg border border-white/10 bg-[#0A0A0A]">
                    <img
                      src={summary.previewBackUrl}
                      alt="Finished back custom T-shirt design"
                      className="h-full w-full object-contain"
                    />
                    <span className="absolute bottom-1.5 left-1.5 rounded bg-[#0A0A0A]/85 px-1.5 py-0.5 font-mono text-[9px] text-[#D4A359] uppercase">
                      Back
                    </span>
                  </div>
                )}
              </div>

              {/* Chosen Spec Summary */}
              <div className="sm:col-span-6 space-y-2.5 text-xs">
                <p className="font-display text-base font-semibold text-[#F4F1EA] line-clamp-1">
                  {summary.title}
                </p>

                <div className="space-y-1.5 border-t border-white/10 pt-2.5 text-[#A1A1AA]">
                  <div className="flex items-center justify-between gap-2">
                    <span>Color</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F1EA]">
                      <span
                        className="h-3 w-3 rounded-full border border-white/30"
                        style={{ backgroundColor: summary.colorHex }}
                      />
                      {summary.colorLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Print Finish</span>
                    <span className="font-medium text-[#F4F1EA]">{summary.printFinishLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Fabric Weight</span>
                    <span className="font-mono text-[#F4F1EA] tabular-nums">{summary.gsm} GSM</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>Size</span>
                    <span className="font-mono text-[#F4F1EA]">{summary.sizeLabel}</span>
                  </div>
                  {summary.rosterCount && summary.rosterCount > 0 ? (
                    <div className="flex items-center justify-between gap-2">
                      <span>Team Roster</span>
                      <span className="font-mono text-[#06B6D4]">
                        {summary.rosterCount} player{summary.rosterCount > 1 ? 's' : ''}
                      </span>
                    </div>
                  ) : null}
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                    <span className="text-[#9CA3AF]">Estimated Price</span>
                    <span className="font-mono text-sm font-bold text-[#D4A359] tabular-nums">
                      {formatINR(summary.unitPrice)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Action Buttons */}
          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={onAddToCartAndCheckout}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4A359] px-5 py-3.5 text-sm font-bold text-[#0A0A0A] transition-colors hover:bg-[#F4F1EA] cursor-pointer"
            >
              <ShoppingBag className="h-4 w-4" />
              Add to Cart / Checkout
            </button>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={onDownloadPreview}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/16 bg-[#18181C] px-4 py-3 text-xs font-semibold text-[#F4F1EA] transition-colors hover:border-[#06B6D4] hover:text-[#06B6D4] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Download Design Preview
              </button>
              <button
                type="button"
                onClick={onKeepEditing}
                className="flex items-center justify-center gap-2 rounded-lg border border-white/16 bg-transparent px-4 py-3 text-xs font-semibold text-[#D4D4D8] transition-colors hover:border-white/35 hover:text-[#F4F1EA] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                Keep Editing
              </button>
            </div>
          </div>

          <p className="mt-3 text-center text-[11px] text-[#71717A]">
            Download your preview to share straight to WhatsApp or Instagram Stories.
          </p>
        </div>
      </div>
    </div>
  );
}
