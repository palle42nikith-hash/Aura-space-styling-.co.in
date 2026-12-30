/**
 * Pure client-side image processing, garment re-tinting, roster parsing,
 * SVG export, and printable Tech Pack PDF helpers for the Two-Mode Customizer.
 */

export type MerchFilterId =
  | 'none'
  | 'bootleg-vintage'
  | 'halftone'
  | 'puff-print'
  | 'embroidery-patch';

export interface RosterEntry {
  name: string;
  number: string;
}

const BLANK_TINT_CACHE = new Map<string, Promise<string>>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && typeof window !== 'undefined') {
      try {
        if (new URL(src).origin !== window.location.origin) {
          img.crossOrigin = 'anonymous';
        }
      } catch {
        // Ignore invalid URL
      }
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Re-tints the real heavyweight cotton blank tee photo to any curated swatch color
 * while keeping realistic vertical creases, shadows, and ribbed collar highlights intact.
 */
export function buildColorizedTeeBlank(
  side: 'front' | 'back',
  hexColor: string,
  isDarkBase: boolean
): Promise<string> {
  const key = `${side}:${hexColor}`;
  const cached = BLANK_TINT_CACHE.get(key);
  if (cached) return cached;

  const job = (async () => {
    const src = side === 'back' ? '/assets/blank-tee-back.png' : '/assets/blank-tee-front.png';
    const img = await loadImg(src);
    if (!img) return src;

    const w = 520;
    const h = 650;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return src;

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, w, h);

    // Draw original blank tee scaled contain
    const scale = Math.min(w / Math.max(1, img.width), h / Math.max(1, img.height));
    const dw = img.width * scale;
    const dh = img.height * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);

    if (hexColor.toLowerCase() === '#111113' || hexColor.toLowerCase() === '#0f0f11') {
      return canvas.toDataURL('image/png');
    }

    const frame = ctx.getImageData(0, 0, w, h);
    const data = frame.data;
    const [tr, tg, tb] = hexToRgb(hexColor);

    // Find shirt luminance range excluding pure #0A0A0A backdrop
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;

      // Preserve studio backdrop (pure dark near-black outer pixels)
      if (lum < 12) continue;

      // Soft edge ramp between background and garment silhouette
      const mask = Math.min(1, Math.max(0, (lum - 12) / 14));
      // Normalize cloth fold shading (dark blank tee sits roughly around lum 16–95)
      const norm = Math.min(1, Math.max(0, (lum - 14) / 72));
      const shade = isDarkBase ? 0.52 + norm * 0.72 : 0.42 + norm * 0.66;

      const nr = Math.min(255, Math.round(tr * shade));
      const ng = Math.min(255, Math.round(tg * shade));
      const nb = Math.min(255, Math.round(tb * shade));

      data[i] = Math.round(r * (1 - mask) + nr * mask);
      data[i + 1] = Math.round(g * (1 - mask) + ng * mask);
      data[i + 2] = Math.round(b * (1 - mask) + nb * mask);
    }

    ctx.putImageData(frame, 0, 0);
    return canvas.toDataURL('image/png');
  })();

  BLANK_TINT_CACHE.set(key, job);
  return job;
}

/**
 * One-click client-side background remover using edge color sampling + flood fill
 * with soft alpha feathering so solid black, white, or colored boxes vanish cleanly.
 */
export async function removeImageBackgroundClient(dataUrl: string): Promise<string> {
  const img = await loadImg(dataUrl);
  if (!img) return dataUrl;

  const w = Math.min(1400, img.naturalWidth || img.width);
  const h = Math.min(1400, Math.round(((img.naturalHeight || img.height) * w) / Math.max(1, img.naturalWidth || img.width)));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;

  ctx.drawImage(img, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Sample average color of the 4 corners
  const sampleIdx = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + (w - 1)) * 4];
  let br = 0;
  let bg = 0;
  let bb = 0;
  for (const idx of sampleIdx) {
    br += data[idx];
    bg += data[idx + 1];
    bb += data[idx + 2];
  }
  br /= 4;
  bg /= 4;
  bb /= 4;

  const hardTol = 42;
  const softTol = 74;

  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  const enqueue = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const p = y * w + x;
    if (visited[p]) return;
    visited[p] = 1;
    stack.push(p);
  };

  // Seed flood fill from all 4 outer edges
  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (stack.length > 0) {
    const p = stack.pop()!;
    const i = p * 4;
    const dr = data[i] - br;
    const dg = data[i + 1] - bg;
    const db = data[i + 2] - bb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    if (dist <= hardTol) {
      data[i + 3] = 0;
      const x = p % w;
      const y = (p - x) / w;
      enqueue(x + 1, y);
      enqueue(x - 1, y);
      enqueue(x, y + 1);
      enqueue(x, y - 1);
    } else if (dist <= softTol) {
      const feather = (dist - hardTol) / (softTol - hardTol);
      data[i + 3] = Math.min(data[i + 3], Math.round(feather * 255));
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Client-side 2× crisp upscaler + light vectorization (contrast smoothing & posterize edge boost).
 */
export async function upscaleAndVectorizeClient(
  dataUrl: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const img = await loadImg(dataUrl);
  if (!img) return { dataUrl, width: 800, height: 800 };

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const targetW = Math.min(3600, Math.max(1800, srcW * 2));
  const targetH = Math.round((srcH * targetW) / Math.max(1, srcW));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl, width: srcW, height: srcH };

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.filter = 'contrast(1.16) saturate(1.12)';
  ctx.drawImage(img, 0, 0, targetW, targetH);
  ctx.filter = 'none';

  // Light quantization on visible pixels for crisp screen-print vector feel
  if (targetW * targetH <= 2400 * 2400) {
    const id = ctx.getImageData(0, 0, targetW, targetH);
    const d = id.data;
    const step = 16;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 20) continue;
      d[i] = Math.min(255, Math.round(d[i] / step) * step);
      d[i + 1] = Math.min(255, Math.round(d[i + 1] / step) * step);
      d[i + 2] = Math.min(255, Math.round(d[i + 2] / step) * step);
    }
    ctx.putImageData(id, 0, 0);
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: targetW,
    height: targetH,
  };
}

/**
 * Generates a filtered offscreen buffer for Photo-to-Merch effects.
 */
export function drawFilteredArtwork(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  filter: MerchFilterId,
  seamlessTile: boolean
) {
  const drawSingle = (tctx: CanvasRenderingContext2D, dw: number, dh: number) => {
    const iw = Math.max(1, img.naturalWidth || img.width);
    const ih = Math.max(1, img.naturalHeight || img.height);
    const scale = Math.min(dw / iw, dh / ih);
    const rw = iw * scale;
    const rh = ih * scale;
    tctx.drawImage(img, (dw - rw) / 2, (dh - rh) / 2, rw, rh);
  };

  if (seamlessTile) {
    const tileSize = Math.max(48, Math.round(Math.min(w, h) / 2.2));
    const tCanvas = document.createElement('canvas');
    tCanvas.width = tileSize;
    tCanvas.height = tileSize;
    const tCtx = tCanvas.getContext('2d');
    if (tCtx) {
      drawSingle(tCtx, tileSize, tileSize);
      const pattern = ctx.createPattern(tCanvas, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.restore();
        return;
      }
    }
  }

  if (filter === 'none') {
    drawSingle(ctx, w, h);
    return;
  }

  const off = document.createElement('canvas');
  const ow = Math.max(32, Math.round(w));
  const oh = Math.max(32, Math.round(h));
  off.width = ow;
  off.height = oh;
  const octx = off.getContext('2d');
  if (!octx) {
    drawSingle(ctx, w, h);
    return;
  }

  if (filter === 'bootleg-vintage') {
    octx.filter = 'sepia(0.32) contrast(1.22) saturate(1.28) brightness(0.96)';
    drawSingle(octx, ow, oh);
    octx.filter = 'none';
    // Subtle distressed speck erosion
    octx.globalCompositeOperation = 'destination-out';
    octx.fillStyle = 'rgba(0,0,0,0.45)';
    for (let i = 0; i < 160; i++) {
      const rx = ((i * 73) % 997) / 997 * ow;
      const ry = ((i * 197) % 991) / 991 * oh;
      octx.fillRect(rx, ry, 2, 1.5);
    }
    octx.globalCompositeOperation = 'source-over';
  } else if (filter === 'halftone') {
    const tmp = document.createElement('canvas');
    tmp.width = ow;
    tmp.height = oh;
    const tctx = tmp.getContext('2d');
    if (tctx) {
      drawSingle(tctx, ow, oh);
      const px = tctx.getImageData(0, 0, ow, oh).data;
      const step = Math.max(5, Math.round(Math.min(ow, oh) / 28));
      for (let y = 0; y < oh; y += step) {
        for (let x = 0; x < ow; x += step) {
          const i = (Math.min(oh - 1, y) * ow + Math.min(ow - 1, x)) * 4;
          const a = px[i + 3];
          if (a < 30) continue;
          const lum = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
          const r = Math.max(1.2, (step * 0.52) * (0.35 + lum * 0.65));
          octx.fillStyle = `rgba(${px[i]},${px[i + 1]},${px[i + 2]},${(a / 255).toFixed(2)})`;
          octx.beginPath();
          octx.arc(x + step / 2, y + step / 2, r, 0, Math.PI * 2);
          octx.fill();
        }
      }
    }
  } else if (filter === 'puff-print') {
    octx.shadowColor = 'rgba(0,0,0,0.68)';
    octx.shadowBlur = 7;
    octx.shadowOffsetY = 4;
    octx.filter = 'contrast(1.18) saturate(1.1)';
    drawSingle(octx, ow, oh);
    octx.filter = 'none';
  } else if (filter === 'embroidery-patch') {
    octx.filter = 'saturate(1.22) contrast(1.12)';
    drawSingle(octx, ow, oh);
    octx.filter = 'none';
    // Subtle satin stitch diagonal texture overlay
    octx.save();
    octx.globalCompositeOperation = 'source-atop';
    octx.strokeStyle = 'rgba(255,255,255,0.16)';
    octx.lineWidth = 1;
    for (let x = -oh; x < ow + oh; x += 4) {
      octx.beginPath();
      octx.moveTo(x, 0);
      octx.lineTo(x + oh * 0.3, oh);
      octx.stroke();
    }
    octx.restore();
    // Stitched patch border
    octx.strokeStyle = 'rgba(212,163,89,0.75)';
    octx.lineWidth = 3;
    octx.setLineDash([6, 4]);
    octx.strokeRect(4, 4, ow - 8, oh - 8);
    octx.setLineDash([]);
  }

  ctx.drawImage(off, -w / 2, -h / 2, w, h);
}

/**
 * Parses pasted team / roster lines (e.g. "AARAV, 07", "MAYA #14", "ROHAN 23").
 */
export function parseRosterLines(raw: string): RosterEntry[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const mComma = line.match(/^([^,]+),\s*#?(\w+)$/);
      if (mComma) return { name: mComma[1].trim().toUpperCase(), number: mComma[2].trim() };
      const mHash = line.match(/^([^#]+)#\s*(\w+)$/);
      if (mHash) return { name: mHash[1].trim().toUpperCase(), number: mHash[2].trim() };
      const mSpace = line.match(/^(.+?)\s+(\d{1,3})$/);
      if (mSpace) return { name: mSpace[1].trim().toUpperCase(), number: mSpace[2].trim() };
      return { name: line.toUpperCase(), number: '' };
    })
    .slice(0, 80);
}

export function triggerFileDownload(dataUrlOrBlobUrl: string, fileName: string) {
  const a = document.createElement('a');
  a.href = dataUrlOrBlobUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Exports a clean SVG vector-wrapped print artwork file with safe print zone crop marks.
 */
export function exportSvgDocument(opts: {
  title: string;
  colorHex: string;
  zoneLabel: string;
  finishLabel: string;
  gsm: number;
  sizeLabel: string;
  images: Array<{ src: string; x: number; y: number; w: number; h: number; rotation: number; opacity: number }>;
  texts: Array<{ text: string; color: string; fontFamily: string; fontSize: number; curve: number; x: number; y: number; rotation: number; opacity: number }>;
}) {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const imgNodes = opts.images
    .map(
      (im) =>
        `<image href="${im.src}" x="${(-im.w / 2).toFixed(1)}" y="${(-im.h / 2).toFixed(1)}" width="${im.w.toFixed(1)}" height="${im.h.toFixed(1)}" opacity="${im.opacity.toFixed(2)}" transform="translate(${(250 + im.x).toFixed(1)} ${(300 + im.y).toFixed(1)}) rotate(${im.rotation.toFixed(1)})" preserveAspectRatio="xMidYMid meet" />`
    )
    .join('\n  ');

  const txtNodes = opts.texts
    .map((tx, idx) => {
      if (Math.abs(tx.curve) < 4) {
        return `<text x="${(250 + tx.x).toFixed(1)}" y="${(300 + tx.y).toFixed(1)}" fill="${tx.color}" font-family="${esc(tx.fontFamily)}" font-size="${tx.fontSize}" font-weight="700" text-anchor="middle" opacity="${tx.opacity.toFixed(2)}" transform="rotate(${tx.rotation.toFixed(1)} ${(250 + tx.x).toFixed(1)} ${(300 + tx.y).toFixed(1)})">${esc(tx.text)}</text>`;
      }
      const r = Math.max(60, 260 - Math.abs(tx.curve) * 1.6);
      const sweep = tx.curve > 0 ? 1 : 0;
      const cy = 300 + tx.y;
      const cx = 250 + tx.x;
      const d = `M ${cx - r},${cy} A ${r},${r} 0 0,${sweep} ${cx + r},${cy}`;
      return `<defs><path id="tp-${idx}" d="${d}" /></defs><text fill="${tx.color}" font-family="${esc(tx.fontFamily)}" font-size="${tx.fontSize}" font-weight="700" opacity="${tx.opacity.toFixed(2)}"><textPath href="#tp-${idx}" startOffset="50%" text-anchor="middle">${esc(tx.text)}</textPath></text>`;
    })
    .join('\n  ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 600" width="3600" height="4320">
  <title>${esc(opts.title)} — ${esc(opts.zoneLabel)}</title>
  <rect width="500" height="600" fill="${opts.colorHex}" />
  <rect x="115" y="130" width="270" height="340" fill="none" stroke="#D4A359" stroke-dasharray="6 4" stroke-opacity="0.45" />
  ${imgNodes}
  ${txtNodes}
  <text x="250" y="572" fill="#9CA3AF" font-family="monospace" font-size="10" text-anchor="middle">${esc(opts.title)} · ${esc(opts.zoneLabel)} · ${esc(opts.finishLabel)} · ${opts.gsm} GSM · Size ${esc(opts.sizeLabel)}</text>
</svg>`;

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = opts.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'custom-tee';
  triggerFileDownload(url, `${safeName}-${opts.zoneLabel.toLowerCase().replace(/\s+/g, '-')}.svg`);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/**
 * Generates a print-ready Tech Pack sheet and opens browser Print-to-PDF via a hidden iframe.
 * Avoids window.open popup blocks inside embedded preview iframes.
 */
export function exportTechPackPdf(opts: {
  title: string;
  colorLabel: string;
  colorHex: string;
  finishLabel: string;
  gsm: number;
  sizeLabel: string;
  dpiLabel: string;
  printDimsLabel: string;
  threadPalette: string[];
  frontPreviewUrl: string;
  backPreviewUrl: string;
  roster: RosterEntry[];
}) {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const threadChips = opts.threadPalette
    .map(
      (hex) =>
        `<span style="display:inline-flex;align-items:center;gap:6px;border:1px solid #d4d4d8;padding:3px 8px;border-radius:4px;font-size:11px;font-family:monospace;"><span style="width:12px;height:12px;border-radius:99px;background:${hex};border:1px solid #71717a;"></span>${hex}</span>`
    )
    .join(' ');

  const rosterRows = opts.roster.length
    ? opts.roster
        .map(
          (r, i) =>
            `<tr><td style="padding:6px;border-bottom:1px solid #e4e4e7;">${i + 1}</td><td style="padding:6px;border-bottom:1px solid #e4e4e7;font-weight:600;">${esc(r.name)}</td><td style="padding:6px;border-bottom:1px solid #e4e4e7;font-family:monospace;">${esc(r.number || '—')}</td></tr>`
        )
        .join('')
    : '';

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>AURA SPACE Tech Pack — ${esc(opts.title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; margin: 28px; }
  .header { display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #111827; padding-bottom:12px; }
  .brand { font-weight:800; letter-spacing:0.18em; font-size:18px; }
  .grid { display:grid; grid-template-columns:1fr 1fr; gap:18px; margin-top:20px; }
  .card { border:1px solid #d4d4d8; border-radius:8px; padding:12px; text-align:center; background:#0A0A0A; }
  .card img { width:100%; max-height:360px; object-fit:contain; }
  .card p { color:#F4F1EA; font-size:11px; letter-spacing:0.12em; text-transform:uppercase; margin:8px 0 0; }
  table { width:100%; border-collapse:collapse; margin-top:16px; font-size:12px; }
  th { text-align:left; background:#f4f4f5; padding:8px; border-bottom:1px solid #d4d4d8; font-size:11px; text-transform:uppercase; }
  td { padding:8px; border-bottom:1px solid #e4e4e7; }
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">AURA SPACE — TECH PACK</div>
      <div style="font-size:13px;color:#52525b;margin-top:4px;">${esc(opts.title)}</div>
    </div>
    <div style="font-family:monospace;font-size:11px;color:#52525b;">Generated ${new Date().toLocaleDateString()}</div>
  </div>
  <div class="grid">
    <div class="card"><img src="${opts.frontPreviewUrl}" /><p>Front Elevation</p></div>
    <div class="card"><img src="${opts.backPreviewUrl}" /><p>Back Elevation</p></div>
  </div>
  <table>
    <thead><tr><th>Specification</th><th>Value</th></tr></thead>
    <tbody>
      <tr><td>Base Garment Color</td><td><span style="display:inline-block;width:11px;height:11px;background:${opts.colorHex};border:1px solid #52525b;margin-right:6px;vertical-align:middle;"></span>${esc(opts.colorLabel)}</td></tr>
      <tr><td>Fabric Weight</td><td>${opts.gsm} GSM Heavyweight Cotton</td></tr>
      <tr><td>Print Finish</td><td>${esc(opts.finishLabel)}</td></tr>
      <tr><td>Size Spec</td><td>${esc(opts.sizeLabel)}</td></tr>
      <tr><td>Print Dimensions</td><td>${esc(opts.printDimsLabel)}</td></tr>
      <tr><td>Pre-Flight DPI Check</td><td>${esc(opts.dpiLabel)}</td></tr>
      ${opts.threadPalette.length ? `<tr><td>Embroidery Threads (${opts.threadPalette.length}/6)</td><td>${threadChips}</td></tr>` : ''}
    </tbody>
  </table>
  ${
    rosterRows
      ? `<h3 style="margin-top:24px;font-size:13px;text-transform:uppercase;letter-spacing:0.1em;">Team / Roster List (${opts.roster.length})</h3><table><thead><tr><th>#</th><th>Name</th><th>Number</th></tr></thead><tbody>${rosterRows}</tbody></table>`
      : ''
  }
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1500);
  }, 350);
}
