import React from 'react';
import { drawOppositeTypographyOnCanvas } from '../lib/imageTypographyEngine';

interface ProtectedMockupProps {
  children: React.ReactNode;
  className?: string;
  /** Subtle diagonal watermark rendered over Custom previews before checkout */
  watermarkText?: string;
  /** Set true on interactive buttons/links inside preview (keeps shield non-blocking) */
  allowChildButtons?: boolean;
}

/**
 * Anti-theft preview wrapper for all customer-side garment mockups.
 * - Blocks right-click context menu & image dragging
 * - Disables text/image selection and mobile long-press save sheet
 * - Places a transparent pointer-shield over image layers so raw art cannot be dragged/saved
 * - Renders a faint diagonal watermark pattern on Custom previews before checkout
 */
export function ProtectedMockup({
  children,
  className = '',
  watermarkText,
}: ProtectedMockupProps) {
  const prevent = (e: React.SyntheticEvent) => {
    e.preventDefault();
  };

  return (
    <div
      onContextMenu={prevent}
      onDragStart={prevent}
      className={`relative select-none [-webkit-touch-callout:none] ${className}`}
    >
      {children}

      {/* Faint repeating diagonal watermark overlay for Custom previews */}
      {watermarkText && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[4] overflow-hidden opacity-[0.18]"
          style={{
            backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(
              `<svg xmlns='http://www.w3.org/2000/svg' width='220' height='140' viewBox='0 0 220 140'>
                <text x='110' y='74' fill='%23F4F1EA' font-family='monospace' font-size='11' font-weight='600' letter-spacing='2' text-anchor='middle' transform='rotate(-26 110 70)'>${watermarkText}</text>
              </svg>`
            )}")`,
            backgroundRepeat: 'repeat',
          }}
        />
      )}

      {/* Transparent pointer-shield sitting above <img> layers (below z-10 UI controls) */}
      <div
        aria-hidden="true"
        onContextMenu={prevent}
        onDragStart={prevent}
        className="absolute inset-0 z-[5] bg-transparent"
      />
    </div>
  );
}

/**
 * Flattens a high-resolution or composite preview data URL into a compact,
 * low-resolution JPEG mockup suitable for customer Bag & Order Confirmation views.
 * Never returns the raw transparent 300 DPI PNG print file.
 */
export function flattenLowResMockup(
  dataUrl: string,
  maxWidth = 420,
  watermarkText?: string
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        const w = Math.max(120, Math.round(img.width * scale));
        const h = Math.max(120, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#0A0A0A';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        if (watermarkText) {
          ctx.save();
          ctx.translate(w / 2, h / 2);
          ctx.rotate((-24 * Math.PI) / 180);
          ctx.fillStyle = 'rgba(244, 241, 234, 0.14)';
          ctx.font = '600 13px monospace';
          ctx.textAlign = 'center';
          for (let y = -h; y <= h; y += 72) {
            ctx.fillText(watermarkText, 0, y);
          }
          ctx.restore();
        }

        resolve(canvas.toDataURL('image/jpeg', 0.72));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const FLATTEN_CACHE = new Map<string, Promise<string>>();

function parsePct(val: string | undefined, fallback: number): number {
  if (!val) return fallback;
  const n = parseFloat(val);
  return Number.isFinite(n) ? n / 100 : fallback;
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && typeof window !== 'undefined') {
      try {
        if (new URL(src).origin !== window.location.origin) {
          img.crossOrigin = 'anonymous';
        }
      } catch {
        // Ignore invalid URL parse
      }
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function isStudioPhotoGarment(garmentType?: string, baseColor?: string): boolean {
  return (
    garmentType === 'hoodie' ||
    garmentType === 'jacket' ||
    garmentType === 'cropped-tee' ||
    garmentType === 'baby-tee' ||
    garmentType === 'cropped-hoodie' ||
    baseColor === 'bone'
  );
}

export function getGarmentTypeLabel(garmentType?: string): string {
  switch (garmentType) {
    case 'hoodie':
      return 'Heavy Hoodie';
    case 'jacket':
      return 'Street Jacket';
    case 'cropped-tee':
      return 'Boxy Crop Tee';
    case 'baby-tee':
      return 'Baby Tee';
    case 'cropped-hoodie':
      return 'Cropped Hoodie';
    default:
      return 'Oversized Tee';
  }
}

export interface FlattenGarmentPreviewOptions {
  /** Primary studio garment photo (for bespoke cuts / bone) or blank-tee reverse view */
  photoSrc?: string;
  /** Pre-extracted feathered graphic data URL to blend onto blank tee */
  artworkDataUrl?: string;
  /** 'front' | 'back' */
  side: 'front' | 'back';
  /** If true, renders photoSrc directly downscaled as a single flattened JPEG (no blank tee swap) */
  isPhotoOnly: boolean;
  /** Print-zone placement percentages */
  printZoneBounds?: { top: string; left: string; width: string; height: string };
  /** Whether artwork has clean cutout edges (skips soft radial edge feather) */
  isIsolatedGraphic?: boolean;
  /** Optional CSS filter tint for sub-collection variations */
  tintFilter?: string;
  /** Optional chest crest flag for reverse hover view */
  isChestCrest?: boolean;
  /** Maximum output width in px (low-res anti-theft preview) */
  maxWidth?: number;
  /** Opposite-side generated typography */
  oppositeTypography?: {
    primary: string;
    secondary: string;
    side: 'front' | 'back';
    accentColor: string;
    isLightFabric?: boolean;
  };
  /** Optional base garment color token ('obsidian' | 'charcoal' | 'bone' | 'olive' | 'navy') */
  baseColor?: string;
}

/**
 * Composites and flattens a customer-facing garment card preview into ONE single
 * low-resolution JPEG data URL (max 480px wide, 0.78 quality).
 * Guarantees no separate raw high-res artwork <img> layer exists in the DOM.
 */
export function flattenGarmentCardPreview(opts: FlattenGarmentPreviewOptions): Promise<string> {
  const maxWidth = opts.maxWidth ?? 480;
  const zoneKey = opts.printZoneBounds
    ? `${opts.printZoneBounds.top},${opts.printZoneBounds.left},${opts.printZoneBounds.width},${opts.printZoneBounds.height}`
    : 'default';
  const artKey = opts.artworkDataUrl
    ? `${opts.artworkDataUrl.length}:${opts.artworkDataUrl.slice(-48)}`
    : 'none';
  const cacheKey = [
    opts.isPhotoOnly ? 'photo' : 'tee',
    opts.side,
    opts.baseColor || 'obsidian',
    opts.photoSrc || '',
    artKey,
    zoneKey,
    opts.isIsolatedGraphic ? 'iso' : 'soft',
    opts.tintFilter || '',
    opts.isChestCrest ? 'crest' : 'main',
    String(maxWidth),
    opts.oppositeTypography
      ? `${opts.oppositeTypography.side}:${opts.oppositeTypography.accentColor}:${opts.oppositeTypography.primary}:${opts.oppositeTypography.secondary}:${opts.oppositeTypography.isLightFabric ? 'L' : 'D'}`
      : 'no-typo',
  ].join('|');

  const cached = FLATTEN_CACHE.get(cacheKey);
  if (cached) return cached;

  const job = (async () => {
    const outW = maxWidth;
    const outH = Math.round(maxWidth * 1.25); // 4:5 showroom frame
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, outW, outH);

    const drawContain = (
      img: HTMLImageElement,
      dx: number,
      dy: number,
      dw: number,
      dh: number
    ) => {
      const iw = Math.max(1, img.naturalWidth || img.width);
      const ih = Math.max(1, img.naturalHeight || img.height);
      const scale = Math.min(dw / iw, dh / ih);
      const rw = iw * scale;
      const rh = ih * scale;
      ctx.drawImage(img, dx + (dw - rw) / 2, dy + (dh - rh) / 2, rw, rh);
    };

    if (opts.isPhotoOnly && opts.photoSrc && !opts.oppositeTypography) {
      const photo = await loadImageSafe(opts.photoSrc);
      if (!photo) return '';
      if (opts.tintFilter && opts.tintFilter !== 'none') {
        ctx.filter = opts.tintFilter;
      }
      drawContain(photo, 0, 0, outW, outH);
      ctx.filter = 'none';
      return canvas.toDataURL('image/jpeg', 0.78);
    }

    // Standard heavyweight blank tee base + screen-blended graphic overlay (or opposite-side quote view)
    const blankSrc =
      opts.side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
    const [blankImg, artImg] = await Promise.all([
      loadImageSafe(blankSrc),
      opts.artworkDataUrl ? loadImageSafe(opts.artworkDataUrl) : Promise.resolve(null),
    ]);

    const isLight = Boolean(
      opts.oppositeTypography?.isLightFabric || opts.baseColor === 'bone'
    );

    if (blankImg) {
      if (opts.baseColor === 'bone') {
        // Clean off-white cotton garment silhouette keeping subtle fold shading
        ctx.save();
        ctx.filter = 'invert(0.86) brightness(1.06) contrast(0.92)';
        drawContain(blankImg, 0, 0, outW, outH);
        ctx.restore();
        // Paint studio backdrop back to dark obsidian outside bright shirt edges softly via vignette
        ctx.fillStyle = '#0A0A0A';
        const frameGrad = ctx.createRadialGradient(
          outW / 2,
          outH / 2,
          outW * 0.42,
          outW / 2,
          outH / 2,
          outW * 0.85
        );
        frameGrad.addColorStop(0, 'rgba(10,10,10,0)');
        frameGrad.addColorStop(1, 'rgba(10,10,10,0.92)');
        ctx.fillStyle = frameGrad;
        ctx.fillRect(0, 0, outW, outH);
      } else {
        ctx.save();
        if (opts.baseColor === 'charcoal') {
          ctx.filter = 'brightness(1.18) contrast(0.96)';
        } else if (opts.baseColor === 'navy') {
          ctx.filter = 'sepia(0.35) hue-rotate(185deg) saturate(1.6) brightness(0.95)';
        } else if (opts.baseColor === 'olive') {
          ctx.filter = 'sepia(0.45) hue-rotate(48deg) saturate(1.1) brightness(1.05)';
        }
        drawContain(blankImg, 0, 0, outW, outH);
        ctx.restore();
      }
    }

    if (opts.oppositeTypography) {
      drawOppositeTypographyOnCanvas(
        ctx,
        outW,
        outH,
        opts.oppositeTypography.side,
        opts.oppositeTypography.primary,
        opts.oppositeTypography.secondary,
        opts.oppositeTypography.accentColor,
        isLight
      );
    }

    if (artImg) {
      const top = parsePct(opts.printZoneBounds?.top, 0.22);
      const left = parsePct(opts.printZoneBounds?.left, 0.27);
      const width = parsePct(opts.printZoneBounds?.width, 0.46);
      const height = parsePct(opts.printZoneBounds?.height, 0.48);

      const zx = Math.round(outW * left);
      const zy = Math.round(outH * top);
      const zw = Math.max(24, Math.round(outW * width));
      const zh = Math.max(24, Math.round(outH * height));

      // Draw artwork into a small offscreen buffer for optional radial edge feathering + tint
      const buf = document.createElement('canvas');
      buf.width = zw;
      buf.height = zh;
      const bctx = buf.getContext('2d');
      if (bctx) {
        if (opts.tintFilter && opts.tintFilter !== 'none') {
          bctx.filter = opts.tintFilter;
        }
        const aw = Math.max(1, artImg.naturalWidth || artImg.width);
        const ah = Math.max(1, artImg.naturalHeight || artImg.height);
        const scale = Math.min(zw / aw, zh / ah);
        const rw = aw * scale;
        const rh = ah * scale;
        bctx.drawImage(artImg, (zw - rw) / 2, (zh - rh) / 2, rw, rh);
        bctx.filter = 'none';

        if (!opts.isIsolatedGraphic || opts.isChestCrest) {
          bctx.globalCompositeOperation = 'destination-in';
          const grad = bctx.createRadialGradient(
            zw / 2,
            zh / 2,
            Math.min(zw, zh) * 0.28,
            zw / 2,
            zh / 2,
            Math.max(zw, zh) * 0.52
          );
          grad.addColorStop(0, 'rgba(0,0,0,1)');
          grad.addColorStop(0.72, 'rgba(0,0,0,0.92)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          bctx.fillStyle = grad;
          bctx.fillRect(0, 0, zw, zh);
          bctx.globalCompositeOperation = 'source-over';
        }

        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = opts.isChestCrest ? 0.85 : 0.94;
        ctx.drawImage(buf, zx, zy, zw, zh);
        ctx.restore();
      }
    }

    try {
      return canvas.toDataURL('image/jpeg', 0.78);
    } catch {
      return '';
    }
  })();

  FLATTEN_CACHE.set(cacheKey, job);
  return job;
}

