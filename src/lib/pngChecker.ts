export interface PngInspectionResult {
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  isPng: boolean;
  widthPx: number;
  heightPx: number;
  embeddedDpi: number | null;
  hasTransparency: boolean;
  transparentRatio: number;
  borderOpaqueRatio: number;
  backgroundWarning: string | null;
}

const RECOMMENDED_W = 3600;
const RECOMMENDED_H = 4800;
const RECOMMENDED_DPI = 300;

/**
 * Parses a PNG binary buffer for the optional `pHYs` chunk to extract embedded DPI metadata.
 */
function extractPngEmbeddedDpi(buffer: ArrayBuffer): number | null {
  try {
    const view = new DataView(buffer);
    // Verify PNG signature (89 50 4E 47 0D 0A 1A 0A)
    if (view.byteLength < 33 || view.getUint32(0) !== 0x89504e47) return null;

    let offset = 8;
    while (offset + 12 <= view.byteLength) {
      const length = view.getUint32(offset);
      const type =
        String.fromCharCode(view.getUint8(offset + 4)) +
        String.fromCharCode(view.getUint8(offset + 5)) +
        String.fromCharCode(view.getUint8(offset + 6)) +
        String.fromCharCode(view.getUint8(offset + 7));

      if (type === 'pHYs' && length === 9 && offset + 17 <= view.byteLength) {
        const ppuX = view.getUint32(offset + 8);
        const ppuY = view.getUint32(offset + 12);
        const unit = view.getUint8(offset + 16); // 1 = meters
        if (unit === 1 && ppuX > 0 && ppuY > 0) {
          const avgPpm = (ppuX + ppuY) / 2;
          return Math.round(avgPpm * 0.0254);
        }
        return null;
      }

      if (type === 'IEND') break;
      offset += 12 + length;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Loads a File into a data URL and inspects its real MIME type, pixel dimensions,
 * embedded PNG DPI chunk, and outer-border alpha transparency on an offscreen canvas.
 */
export async function inspectUploadedArtwork(file: File): Promise<{
  dataUrl: string;
  inspection: PngInspectionResult;
}> {
  const isPng =
    file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');

  const [dataUrl, arrayBuffer] = await Promise.all([
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read uploaded file'));
      reader.readAsDataURL(file);
    }),
    file.arrayBuffer(),
  ]);

  const embeddedDpi = isPng ? extractPngEmbeddedDpi(arrayBuffer) : null;

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Unable to decode image preview'));
    el.src = dataUrl;
  });

  const widthPx = img.naturalWidth || img.width;
  const heightPx = img.naturalHeight || img.height;

  // Analyze transparency on a bounded offscreen canvas so huge 4800px files check instantaneously
  const sampleMax = 240;
  const scale = Math.min(1, sampleMax / Math.max(1, widthPx, heightPx));
  const sw = Math.max(1, Math.round(widthPx * scale));
  const sh = Math.max(1, Math.round(heightPx * scale));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');

  let transparentRatio = 0;
  let borderOpaqueRatio = 1;

  if (ctx) {
    ctx.clearRect(0, 0, sw, sh);
    ctx.drawImage(img, 0, 0, sw, sh);
    const data = ctx.getImageData(0, 0, sw, sh).data;

    let totalPixels = 0;
    let transparentPixels = 0;
    let borderPixels = 0;
    let borderOpaquePixels = 0;

    const borderBandX = Math.max(2, Math.round(sw * 0.04));
    const borderBandY = Math.max(2, Math.round(sh * 0.04));

    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const a = data[(y * sw + x) * 4 + 3];
        totalPixels++;
        if (a < 235) transparentPixels++;

        const isBorder =
          x < borderBandX ||
          x >= sw - borderBandX ||
          y < borderBandY ||
          y >= sh - borderBandY;

        if (isBorder) {
          borderPixels++;
          if (a >= 245) borderOpaquePixels++;
        }
      }
    }

    transparentRatio = totalPixels > 0 ? transparentPixels / totalPixels : 0;
    borderOpaqueRatio = borderPixels > 0 ? borderOpaquePixels / borderPixels : 1;
  }

  const hasTransparency = isPng && (transparentRatio > 0.03 || borderOpaqueRatio < 0.92);

  let backgroundWarning: string | null = null;
  if (!isPng) {
    backgroundWarning = 'Non-PNG files do not support alpha transparency and will print as a solid rectangle.';
  } else if (borderOpaqueRatio >= 0.94 && transparentRatio < 0.02) {
    backgroundWarning =
      'Solid background box detected around all edges. Remove the background layer before exporting so only your ink prints.';
  } else if (borderOpaqueRatio >= 0.85) {
    backgroundWarning =
      'Partial opaque edge detected. Double-check corners in Photopea, Krita, or Photoshop to avoid a faint box edge.';
  }

  return {
    dataUrl,
    inspection: {
      fileName: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type || 'unknown',
      isPng,
      widthPx,
      heightPx,
      embeddedDpi,
      hasTransparency,
      transparentRatio,
      borderOpaqueRatio,
      backgroundWarning,
    },
  };
}

export function evaluateResolution(
  widthPx: number,
  heightPx: number,
  targetWidthIn: number,
  embeddedDpi: number | null
): {
  status: 'optimal' | 'good' | 'low';
  effectiveDpi: number;
  summary: string;
} {
  const effectiveDpi = Math.round(widthPx / Math.max(1, targetWidthIn));
  const meetsFullTarget = widthPx >= RECOMMENDED_W && heightPx >= RECOMMENDED_H;
  const dpiLabel = embeddedDpi ? ` · ${embeddedDpi} DPI tag` : '';

  if (meetsFullTarget || effectiveDpi >= RECOMMENDED_DPI) {
    return {
      status: 'optimal',
      effectiveDpi,
      summary: `${widthPx} × ${heightPx} px (~${effectiveDpi} DPI at ${targetWidthIn}" wide${dpiLabel}) — print ready.`,
    };
  }
  if (effectiveDpi >= 180) {
    return {
      status: 'good',
      effectiveDpi,
      summary: `${widthPx} × ${heightPx} px (~${effectiveDpi} DPI at ${targetWidthIn}" wide${dpiLabel}). Recommend ${RECOMMENDED_W} × ${RECOMMENDED_H} px at 300 DPI for razor-sharp edges.`,
    };
  }
  return {
    status: 'low',
    effectiveDpi,
    summary: `${widthPx} × ${heightPx} px (~${effectiveDpi} DPI at ${targetWidthIn}" wide${dpiLabel}). Upscale to ${RECOMMENDED_W} × ${RECOMMENDED_H} px at 300 DPI to prevent pixelation.`,
  };
}

/**
 * Generates a crisp transparent sample PNG graphic on canvas so customers can test
 * the live checker, sliders, and 3D drape preview before uploading their own artwork.
 */
export function createSampleTransparentGraphic(): Promise<File> {
  return new Promise((resolve) => {
    const size = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = Math.round(size * 1.25);
    const ctx = canvas.getContext('2d')!;
    const cx = canvas.width / 2;
    const cy = canvas.height * 0.48;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Outer celestial orbit rings
    ctx.strokeStyle = '#D4A359';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 340, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#F4F1EA';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, 390, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Bold halftone-inspired sunburst core
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? '#D4A359' : '#F4F1EA';
      ctx.lineWidth = i % 2 === 0 ? 12 : 5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 145, cy + Math.sin(a) * 145);
      ctx.lineTo(cx + Math.cos(a) * 290, cy + Math.sin(a) * 290);
      ctx.stroke();
    }

    // Center diamond emblem
    ctx.fillStyle = '#06B6D4';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 110);
    ctx.lineTo(cx + 85, cy);
    ctx.lineTo(cx, cy + 110);
    ctx.lineTo(cx - 85, cy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#F4F1EA';
    ctx.lineWidth = 8;
    ctx.stroke();

    // Crisp editorial typography
    ctx.fillStyle = '#F4F1EA';
    ctx.textAlign = 'center';
    ctx.font = 'bold 88px sans-serif';
    ctx.fillText('ORBIT 260', cx, canvas.height * 0.82);

    ctx.fillStyle = '#D4A359';
    ctx.font = '600 34px sans-serif';
    ctx.fillText('AURA SPACE · SAMPLE PRINT', cx, canvas.height * 0.88);

    canvas.toBlob((blob) => {
      const file = new File([blob || new Blob()], 'aura-sample-orbit-transparent.png', {
        type: 'image/png',
      });
      resolve(file);
    }, 'image/png');
  });
}

/**
 * Generates a composite mockup preview data URL combining the chosen base tee photo
 * and the user's positioned artwork for Cart Drawer and Order Fulfillment records.
 */
export async function renderCustomLabCompositeMockup(opts: {
  side: 'front' | 'back';
  garmentColor: 'obsidian' | 'bone' | 'charcoal';
  artworkDataUrl: string | null;
  placementKey: 'chest-logo' | 'front-graphic' | 'back-print';
  scalePct: number;
  offsetYPct: number;
}): Promise<string> {
  const w = 600;
  const h = 800;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0B0B0E';
  ctx.fillRect(0, 0, w, h);

  const blankSrc = opts.side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
  const load = (src: string) =>
    new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

  const [blankImg, artImg] = await Promise.all([
    load(blankSrc),
    opts.artworkDataUrl ? load(opts.artworkDataUrl) : Promise.resolve(null),
  ]);

  if (blankImg) {
    ctx.save();
    if (opts.garmentColor === 'bone') {
      ctx.filter = 'brightness(3.8) contrast(0.72) sepia(0.08)';
    } else if (opts.garmentColor === 'charcoal') {
      ctx.filter = 'brightness(1.45) contrast(0.95)';
    }
    ctx.drawImage(blankImg, 0, 0, w, h);
    ctx.restore();
  }

  if (artImg) {
    const baseZone =
      opts.placementKey === 'chest-logo'
        ? { cx: 0.6, cy: 0.36, maxW: 0.16, maxH: 0.16 }
        : opts.placementKey === 'back-print'
        ? { cx: 0.5, cy: 0.46, maxW: 0.44, maxH: 0.44 }
        : { cx: 0.5, cy: 0.46, maxW: 0.38, maxH: 0.38 };

    const s = opts.scalePct / 100;
    const aspect = Math.max(0.25, Math.min(4, (artImg.naturalWidth || 1) / (artImg.naturalHeight || 1)));
    let dw = w * baseZone.maxW * s;
    let dh = dw / aspect;
    if (dh > h * baseZone.maxH * s) {
      dh = h * baseZone.maxH * s;
      dw = dh * aspect;
    }
    const dx = w * baseZone.cx - dw / 2;
    const dy = h * (baseZone.cy + opts.offsetYPct / 200) - dh / 2;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.drawImage(artImg, dx, dy, dw, dh);
    ctx.restore();
  }

  return canvas.toDataURL('image/png', 0.9);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
