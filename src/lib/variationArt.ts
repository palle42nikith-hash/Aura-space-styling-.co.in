import { GarmentColor, GARMENT_COLOR_HEX } from '../types';

const tintedCache = new Map<string, string>();

/**
 * Applies a CSS-style color/contrast/brightness filter to an artwork image URL on an offscreen canvas.
 * Used when equipping a sub-collection variation in the 3D Closet so the 3D DTF decal matches the card.
 */
export async function applyArtworkFilterToDataUrl(
  srcUrl: string,
  filterCss: string
): Promise<string> {
  if (!srcUrl || !filterCss || filterCss === 'none') return srcUrl;
  const key = `${srcUrl}::${filterCss}`;
  const cached = tintedCache.get(key);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width || 640;
        const h = img.naturalHeight || img.height || 640;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(srcUrl);
          return;
        }
        ctx.filter = filterCss;
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/png');
        tintedCache.set(key, out);
        resolve(out);
      } catch {
        resolve(srcUrl);
      }
    };
    img.onerror = () => resolve(srcUrl);
    img.src = srcUrl;
  });
}

/**
 * Composites a tinted blank tee mockup with a screen-blended feathered artwork overlay
 * so Custom AI Tee Builder cart items and fulfillment previews reflect the exact live design.
 */
export async function compositeTeePreview(opts: {
  side: 'front' | 'back';
  color: GarmentColor;
  artworkUrl?: string;
  zone: { topPct: number; leftPct: number; widthPct: number; heightPct: number };
  scale: number;
  contrast: number;
  brightness: number;
  opacity: number;
}): Promise<string> {
  const width = 640;
  const height = 800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return opts.artworkUrl || '';

  ctx.fillStyle = '#0A0A0A';
  ctx.fillRect(0, 0, width, height);

  const loadImg = (src: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const blankSrc = opts.side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
  const blankImg = await loadImg(blankSrc);

  if (blankImg) {
    // Draw garment centered with object-contain math
    const scaleFit = Math.min(width / blankImg.width, height / blankImg.height);
    const dw = blankImg.width * scaleFit;
    const dh = blankImg.height * scaleFit;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    ctx.drawImage(blankImg, dx, dy, dw, dh);

    // Apply garment colorway tint cleanly using luminance-preserving blending inside silhouette
    if (opts.color !== 'obsidian') {
      const tintCanvas = document.createElement('canvas');
      tintCanvas.width = width;
      tintCanvas.height = height;
      const tCtx = tintCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(blankImg, dx, dy, dw, dh);
        tCtx.globalCompositeOperation = 'source-atop';
        if (opts.color === 'bone') {
          tCtx.fillStyle = '#DFD9CD';
          tCtx.globalAlpha = 0.86;
          tCtx.fillRect(0, 0, width, height);
          tCtx.globalCompositeOperation = 'multiply';
          tCtx.globalAlpha = 0.45;
          tCtx.drawImage(blankImg, dx, dy, dw, dh);
        } else {
          tCtx.fillStyle = GARMENT_COLOR_HEX[opts.color].clothHex;
          tCtx.globalAlpha = opts.color === 'charcoal' ? 0.48 : 0.72;
          tCtx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(tintCanvas, 0, 0);
      }
    }
  }

  if (opts.artworkUrl) {
    const artImg = await loadImg(opts.artworkUrl);
    if (artImg) {
      const zw = (opts.zone.widthPct / 100) * width * (opts.scale / 100);
      const zh = (opts.zone.heightPct / 100) * height * (opts.scale / 100);
      const centerX = ((opts.zone.leftPct + opts.zone.widthPct / 2) / 100) * width;
      const centerY = ((opts.zone.topPct + opts.zone.heightPct / 2) / 100) * height;

      const artScale = Math.min(zw / artImg.width, zh / artImg.height);
      const aw = artImg.width * artScale;
      const ah = artImg.height * artScale;

      ctx.save();
      ctx.globalCompositeOperation = opts.color === 'bone' ? 'multiply' : 'screen';
      ctx.globalAlpha = Math.max(0, Math.min(1, opts.opacity / 100));
      ctx.filter = `contrast(${opts.contrast}%) brightness(${opts.brightness}%)`;
      ctx.drawImage(artImg, centerX - aw / 2, centerY - ah / 2, aw, ah);
      ctx.restore();
    }
  }

  return canvas.toDataURL('image/png');
}

/**
 * Maps garment colorway to clean Tailwind/CSS filter styling applied to the blank mockup image.
 */
export function getBlankTeeTintOverlay(color: GarmentColor): {
  imgClass: string;
  overlayBg?: string;
  overlayBlend?: 'color' | 'multiply' | 'screen' | 'soft-light';
  overlayOpacity?: number;
} {
  switch (color) {
    case 'charcoal':
      return {
        imgClass: 'brightness-[1.32] contrast-[0.94] saturate-[0.8]',
        overlayBg: '#3A3B44',
        overlayBlend: 'soft-light',
        overlayOpacity: 0.45,
      };
    case 'bone':
      return {
        imgClass: 'invert-[0.84] contrast-[0.9] brightness-[1.06] sepia-[0.14]',
      };
    case 'olive':
      return {
        imgClass: 'brightness-[1.28] contrast-[0.96] saturate-[0.7]',
        overlayBg: '#4E5B3E',
        overlayBlend: 'screen',
        overlayOpacity: 0.34,
      };
    case 'navy':
      return {
        imgClass: 'brightness-[1.22] contrast-[0.98] saturate-[0.85]',
        overlayBg: '#1D3358',
        overlayBlend: 'screen',
        overlayOpacity: 0.4,
      };
    case 'obsidian':
    default:
      return {
        imgClass: '',
      };
  }
}
