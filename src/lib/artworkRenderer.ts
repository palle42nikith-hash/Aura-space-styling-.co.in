import { ArtworkLayout, ArtworkMotif } from '../types';

const textureCache = new Map<string, string>();

const MOTIF_DEFAULT_LAYOUT: Record<ArtworkMotif, ArtworkLayout> = {
  'jdm-twin-turbo': 'full-bleed-back',
  'muscle-69': 'asym-chest-shoulder',
  'bavaria-drift': 'sleeve-seam-wrap',
  'v12-wedge': 'editorial-spine',
  'swedish-hyper': 'full-bleed-back',
  'armored-suv': 'asym-chest-shoulder',
  'quad-taillight': 'full-bleed-back',
  'flat-six-gt': 'sleeve-seam-wrap',
  'quad-exhaust': 'editorial-spine',
  'retro-87-wedge': 'asym-chest-shoulder',
  'katana-ronin': 'asym-chest-shoulder',
  'masked-shinobi': 'editorial-spine',
  'golden-lightning': 'full-bleed-back',
  'wave-strawhat': 'sleeve-seam-wrap',
  'elemental-mascot': 'asym-chest-shoulder',
  'dark-handsign': 'full-bleed-back',
  'cyber-mecha': 'editorial-spine',
  'shadow-giant': 'sleeve-seam-wrap',
  karna: 'asym-chest-shoulder',
  hanuman: 'full-bleed-back',
  arjuna: 'sleeve-seam-wrap',
  krishna: 'editorial-spine',
  rama: 'full-bleed-back',
  narasimha: 'asym-chest-shoulder',
  shiva: 'editorial-spine',
  'kali-durga': 'full-bleed-back',
  garuda: 'sleeve-seam-wrap',
  abhimanyu: 'asym-chest-shoulder',
  parashurama: 'editorial-spine',
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function makeRng(seed: number) {
  let s = seed || 1337;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates high-contrast, 1-of-1 streetwear artwork PNGs with zero repetitive
 * circles, triangles, dashed rings, or centered boxes. Every motif renders with
 * a distinct composition matching its physical garment placement:
 *  - full-bleed-back: edge-to-edge diagonal chiaroscuro spread
 *  - asym-chest-shoulder: collarbone-to-hem off-center dynamic sweep
 *  - sleeve-seam-wrap: horizontal shoulder-bridge & sleeve-curl strip
 *  - editorial-spine: vertical stacked spine & broken negative-space cut
 */
export function renderArtworkDataUrl(
  motif: ArtworkMotif,
  accentHex: string,
  secondaryHex: string,
  title: string,
  size = 640,
  explicitLayout?: ArtworkLayout
): string {
  const layout = explicitLayout || MOTIF_DEFAULT_LAYOUT[motif] || 'full-bleed-back';
  const key = `v2-${motif}-${layout}-${accentHex}-${secondaryHex}-${size}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  if (layout === 'sleeve-seam-wrap') {
    canvas.width = Math.round(size * 1.45);
    canvas.height = Math.round(size * 0.72);
  } else if (layout === 'editorial-spine') {
    canvas.width = Math.round(size * 0.62);
    canvas.height = Math.round(size * 1.42);
  } else if (layout === 'asym-chest-shoulder') {
    canvas.width = size;
    canvas.height = Math.round(size * 1.18);
  } else {
    canvas.width = size;
    canvas.height = Math.round(size * 1.24);
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const w = canvas.width;
  const h = canvas.height;
  const rng = makeRng(hashSeed(`${motif}-${title}`));

  ctx.clearRect(0, 0, w, h);

  // 1. Composition-specific atmospheric chiaroscuro smoke & light leaks (NO centered circles)
  drawOrganicAtmosphere(ctx, w, h, layout, accentHex, secondaryHex, rng);

  // 2. Placement-specific graphic composition transform
  const isCar = [
    'jdm-twin-turbo',
    'muscle-69',
    'bavaria-drift',
    'v12-wedge',
    'swedish-hyper',
    'armored-suv',
    'quad-taillight',
    'flat-six-gt',
    'quad-exhaust',
    'retro-87-wedge',
  ].includes(motif);

  const isAnime = [
    'masked-shinobi',
    'golden-lightning',
    'wave-strawhat',
    'elemental-mascot',
    'katana-ronin',
    'dark-handsign',
    'cyber-mecha',
    'shadow-giant',
  ].includes(motif);

  ctx.save();
  if (layout === 'asym-chest-shoulder') {
    // Diagonal off-center energy sweeping from upper collarbone toward opposite lower seam
    ctx.translate(w * (rng() > 0.5 ? 0.38 : 0.62), h * 0.38);
    ctx.rotate((rng() > 0.5 ? -1 : 1) * (0.09 + rng() * 0.08));
    ctx.scale(0.86, 0.86);
  } else if (layout === 'sleeve-seam-wrap') {
    // Horizontal wrap-around ribbon engineered to bridge chest -> shoulder -> sleeve
    ctx.translate(w * 0.52, h * 0.5);
    ctx.rotate(-0.04 + rng() * 0.08);
    ctx.scale(1.06, 0.88);
  } else if (layout === 'editorial-spine') {
    // Brutalist vertical stacked spine layout
    ctx.translate(w * 0.5, h * 0.44);
    ctx.scale(0.76, 1.06);
  } else {
    // Full-bleed edge-to-edge back panel artwork
    ctx.translate(w * 0.5, h * 0.46);
    ctx.scale(1.16, 1.12);
  }

  const unit = Math.min(w, h) * 0.85;
  if (isCar) {
    drawAutomotiveArtwork(ctx, motif, unit, accentHex, secondaryHex, rng);
  } else if (isAnime) {
    drawAnimeArtwork(ctx, motif, unit, accentHex, secondaryHex, rng);
  } else {
    drawMythologyArtwork(ctx, motif, unit, accentHex, secondaryHex, rng);
  }
  ctx.restore();

  // 3. Broken negative-space ink slashes / razor crop cuts (no closed boxes!)
  drawNegativeSpaceCuts(ctx, w, h, layout, accentHex, secondaryHex, rng);

  // 4. Metallic flake stipple / clearcoat grain overlay for physical DTF realism
  drawMetallicFlakePass(ctx, w, h, accentHex, secondaryHex, rng);

  // 5. Unique per-layout editorial typography (never a cookie-cutter centered bottom caption)
  drawEditorialTypography(ctx, w, h, layout, title, accentHex, secondaryHex, rng);

  const url = canvas.toDataURL('image/png');
  textureCache.set(key, url);
  return url;
}

function drawOrganicAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layout: ArtworkLayout,
  accent: string,
  secondary: string,
  rng: () => number
) {
  // Asymmetric sweeping smoke/ink wash plumes
  const plumes = layout === 'full-bleed-back' ? 5 : 3;
  for (let i = 0; i < plumes; i++) {
    const px =
      layout === 'asym-chest-shoulder'
        ? w * (0.2 + rng() * 0.55)
        : layout === 'sleeve-seam-wrap'
          ? w * (0.1 + i * 0.32)
          : w * (0.15 + rng() * 0.7);
    const py =
      layout === 'editorial-spine'
        ? h * (0.12 + i * 0.32)
        : h * (0.18 + rng() * 0.6);
    const rad = Math.max(w, h) * (0.24 + rng() * 0.22);
    const g = ctx.createRadialGradient(px, py, rad * 0.05, px, py, rad);
    g.addColorStop(0, i % 2 === 0 ? `${accent}58` : `${secondary}40`);
    g.addColorStop(0.55, i % 2 === 0 ? `${accent}18` : `${secondary}12`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  // Raw diagonal halftone print dots bleeding into transparency (classic luxury screenprint texture)
  ctx.save();
  ctx.fillStyle = accent;
  const step = Math.max(10, Math.round(Math.min(w, h) / 36));
  const slant = rng() > 0.5 ? 1 : -1;
  for (let y = step; y < h; y += step) {
    for (let x = step; x < w; x += step) {
      const diag = slant > 0 ? x / w + y / h : (w - x) / w + y / h;
      if (diag > 0.75 && diag < 1.38 && rng() > 0.42) {
        const strength = 1 - Math.abs(diag - 1.06) / 0.34;
        ctx.globalAlpha = Math.max(0, strength * 0.26);
        const r = Math.max(0.8, strength * 2.4);
        ctx.fillRect(x, y, r, r);
      }
    }
  }
  ctx.restore();
}

function drawAutomotiveArtwork(
  ctx: CanvasRenderingContext2D,
  motif: string,
  size: number,
  accent: string,
  secondary: string,
  rng: () => number
) {
  const s = size * 0.56;

  // High-velocity horizontal & slanted light trails bleeding beyond silhouette
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const y = (rng() - 0.5) * s * 1.1;
    const len = s * (0.9 + rng() * 1.45);
    const xStart = -s * 1.35 + rng() * s * 0.4;
    const skew = (rng() - 0.5) * s * 0.35;
    const grad = ctx.createLinearGradient(xStart, y, xStart + len, y + skew);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.35, i % 3 === 0 ? `${accent}CC` : `${secondary}88`);
    grad.addColorStop(0.85, i % 2 === 0 ? `${accent}44` : 'rgba(244,241,234,0.35)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = i % 4 === 0 ? 5.5 : 1.5 + rng() * 2;
    ctx.beginPath();
    ctx.moveTo(xStart, y);
    ctx.lineTo(xStart + len, y + skew);
    ctx.stroke();
  }
  ctx.restore();

  // Sharp chiaroscuro metallic body silhouette with unique stance per model
  ctx.save();
  const bodyGrad = ctx.createLinearGradient(-s, -s * 0.5, s, s * 0.4);
  bodyGrad.addColorStop(0, '#070709');
  bodyGrad.addColorStop(0.35, '#26272B');
  bodyGrad.addColorStop(0.58, '#09090C');
  bodyGrad.addColorStop(0.82, '#34363E');
  bodyGrad.addColorStop(1, '#08080A');

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#F4F1EA';
  ctx.lineWidth = 2.6;

  ctx.beginPath();
  if (motif === 'armored-suv') {
    ctx.moveTo(-s * 0.92, s * 0.32);
    ctx.lineTo(-s * 0.92, -s * 0.16);
    ctx.lineTo(-s * 0.62, -s * 0.2);
    ctx.lineTo(-s * 0.48, -s * 0.62);
    ctx.lineTo(s * 0.68, -s * 0.62);
    ctx.lineTo(s * 0.85, -s * 0.14);
    ctx.lineTo(s * 0.94, s * 0.32);
  } else if (motif === 'v12-wedge' || motif === 'retro-87-wedge') {
    ctx.moveTo(-s * 1.18, s * 0.22);
    ctx.lineTo(-s * 0.88, -s * 0.04);
    ctx.lineTo(-s * 0.1, -s * 0.36);
    ctx.lineTo(s * 0.68, -s * 0.26);
    ctx.lineTo(s * 1.14, -s * 0.08);
    ctx.lineTo(s * 1.18, s * 0.22);
  } else if (motif === 'swedish-hyper') {
    ctx.moveTo(-s * 1.14, s * 0.24);
    ctx.quadraticCurveTo(-s * 0.6, -s * 0.42, s * 0.06, -s * 0.38);
    ctx.quadraticCurveTo(s * 0.72, -s * 0.32, s * 1.12, s * 0.02);
    ctx.lineTo(s * 1.16, s * 0.24);
  } else if (motif === 'muscle-69') {
    ctx.moveTo(-s * 1.08, s * 0.28);
    ctx.lineTo(-s * 1.02, -s * 0.04);
    ctx.lineTo(-s * 0.56, -s * 0.08);
    ctx.lineTo(-s * 0.2, -s * 0.4);
    ctx.lineTo(s * 0.44, -s * 0.36);
    ctx.lineTo(s * 0.98, -s * 0.06);
    ctx.lineTo(s * 1.08, s * 0.28);
  } else if (motif === 'quad-exhaust') {
    // Wide sculptural rear diffuser block
    ctx.moveTo(-s * 0.96, s * 0.38);
    ctx.lineTo(-s * 0.84, -s * 0.28);
    ctx.lineTo(s * 0.84, -s * 0.28);
    ctx.lineTo(s * 0.96, s * 0.38);
  } else {
    // Low wide-body rear-quarter coupe
    ctx.moveTo(-s * 1.08, s * 0.28);
    ctx.lineTo(-s * 0.98, -s * 0.08);
    ctx.lineTo(-s * 0.42, -s * 0.44);
    ctx.lineTo(s * 0.32, -s * 0.4);
    ctx.lineTo(s * 0.88, -s * 0.12);
    ctx.lineTo(s * 1.12, -s * 0.06);
    ctx.lineTo(s * 1.08, s * 0.28);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp cyan/amber rim highlight plane across roof and fender crease
  ctx.strokeStyle = secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-s * 0.72, -s * 0.06);
  ctx.lineTo(-s * 0.25, -s * 0.32);
  ctx.lineTo(s * 0.56, -s * 0.22);
  ctx.stroke();

  // High-downforce wing for GT / JDM silhouettes
  if (
    motif === 'flat-six-gt' ||
    motif === 'jdm-twin-turbo' ||
    motif === 'swedish-hyper' ||
    motif === 'quad-taillight' ||
    motif === 'bavaria-drift'
  ) {
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(s * 0.52, -s * 0.14);
    ctx.lineTo(s * 0.7, -s * 0.54);
    ctx.lineTo(s * 1.18, -s * 0.6);
    ctx.lineTo(s * 1.16, -s * 0.48);
    ctx.lineTo(s * 0.78, -s * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Dramatic glowing light-bar / taillight smear / quad exhaust backfire
  ctx.shadowColor = accent;
  ctx.shadowBlur = 32;
  ctx.fillStyle = accent;

  if (motif === 'quad-taillight' || motif === 'jdm-twin-turbo') {
    [-0.66, -0.36, 0.36, 0.66].forEach((ox) => {
      ctx.beginPath();
      ctx.ellipse(ox * s, s * 0.0, s * 0.1, s * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    // Horizontal bleed flare
    const flare = ctx.createLinearGradient(-s * 1.25, 0, s * 1.25, 0);
    flare.addColorStop(0, 'rgba(0,0,0,0)');
    flare.addColorStop(0.5, `${accent}BB`);
    flare.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = flare;
    ctx.fillRect(-s * 1.25, -s * 0.03, s * 2.5, s * 0.06);
  } else if (motif === 'quad-exhaust') {
    [-0.36, -0.12, 0.12, 0.36].forEach((ox) => {
      ctx.fillStyle = '#09090B';
      ctx.strokeStyle = secondary;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.rect(ox * s - s * 0.085, -s * 0.04, s * 0.17, s * 0.17);
      ctx.fill();
      ctx.stroke();
      // Backfire plume
      const flame = ctx.createRadialGradient(ox * s, s * 0.05, s * 0.02, ox * s, s * 0.25, s * 0.28);
      flame.addColorStop(0, '#FFFFFF');
      flame.addColorStop(0.35, accent);
      flame.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flame;
      ctx.fillRect(ox * s - s * 0.22, -s * 0.05, s * 0.44, s * 0.45);
    });
  } else {
    ctx.fillRect(-s * 0.94, -s * 0.04, s * 0.54, s * 0.065);
    ctx.fillRect(s * 0.4, -s * 0.04, s * 0.54, s * 0.065);
  }
  ctx.shadowBlur = 0;

  // Wet tarmac reflection mirror streaks below chassis
  const refl = ctx.createLinearGradient(0, s * 0.34, 0, s * 0.72);
  refl.addColorStop(0, `${accent}66`);
  refl.addColorStop(0.5, `${secondary}22`);
  refl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = refl;
  for (let r = 0; r < 6; r++) {
    const rw = s * (0.45 + rng() * 0.95);
    const rx = (rng() - 0.5) * s * 0.8 - rw * 0.5;
    ctx.fillRect(rx, s * (0.34 + r * 0.055), rw, s * 0.03);
  }

  ctx.restore();
}

function drawAnimeArtwork(
  ctx: CanvasRenderingContext2D,
  motif: string,
  size: number,
  accent: string,
  secondary: string,
  rng: () => number
) {
  const s = size * 0.56;

  // Jagged sumi-e ink brush strokes sweeping dynamically behind figure
  ctx.save();
  for (let i = 0; i < 6; i++) {
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(244,241,234,0.16)' : `${accent}48`;
    ctx.lineWidth = 10 + rng() * 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const x1 = -s * 1.15 + rng() * s * 0.5;
    const y1 = (rng() - 0.5) * s * 1.25;
    const cx = (rng() - 0.5) * s * 0.6;
    const cy = (rng() - 0.5) * s * 0.6;
    const x2 = s * 0.65 + rng() * s * 0.55;
    const y2 = (rng() - 0.5) * s * 1.25;
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  }
  ctx.restore();

  if (motif === 'katana-ronin') {
    // Sweeping razor katana energy ribbon across canvas edge-to-edge
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 32;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(-s * 1.2, s * 0.58);
    ctx.bezierCurveTo(-s * 0.25, -s * 0.85, s * 0.45, -s * 0.55, s * 1.22, -s * 0.14);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  } else if (motif === 'golden-lightning') {
    // Brutal multi-branch lightning discharges
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 24;
    for (let b = 0; b < 7; b++) {
      let x = (rng() - 0.5) * s * 0.4;
      let y = (rng() - 0.5) * s * 0.4;
      ctx.lineWidth = 2.5 + rng() * 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let step = 0; step < 5; step++) {
        x += (rng() - 0.5) * s * 0.55 + Math.cos(b * 1.1) * s * 0.24;
        y += (rng() - 0.5) * s * 0.55 + Math.sin(b * 1.1) * s * 0.24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (motif === 'wave-strawhat') {
    // Asymmetric sweeping ukiyo-e clawing wave crests
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const grad = ctx.createLinearGradient(-s, s * 0.5, s, -s * 0.3);
      grad.addColorStop(0, accent);
      grad.addColorStop(0.65, '#0C1222');
      grad.addColorStop(1, '#F4F1EA');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 14 - i * 2.5;
      ctx.beginPath();
      ctx.moveTo(-s * 1.15, s * (0.48 - i * 0.1));
      ctx.bezierCurveTo(-s * 0.4, -s * (0.38 - i * 0.12), s * 0.25, -s * (0.58 - i * 0.14), s * 1.05, s * (0.12 - i * 0.08));
      ctx.stroke();
    }
    // Diagonal woven hat slash
    ctx.fillStyle = secondary;
    ctx.save();
    ctx.rotate(-0.18);
    ctx.fillRect(-s * 0.55, -s * 0.32, s * 1.1, s * 0.08);
    ctx.restore();
    ctx.restore();
  } else if (motif === 'cyber-mecha') {
    // Sharp asymmetrical orbital armor shards & scanning visor beam
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.8;
    for (let p = 0; p < 5; p++) {
      ctx.beginPath();
      ctx.moveTo(-s * (0.2 + p * 0.12), -s * 0.85 + p * s * 0.22);
      ctx.lineTo(s * (0.48 - p * 0.06), -s * 0.32 + p * s * 0.26);
      ctx.lineTo(s * (0.22 + p * 0.08), s * 0.72 - p * s * 0.14);
      ctx.stroke();
    }
    ctx.shadowColor = secondary;
    ctx.shadowBlur = 26;
    ctx.fillStyle = secondary;
    ctx.fillRect(-s * 0.85, -s * 0.08, s * 1.7, s * 0.07);
    ctx.restore();
  } else if (motif === 'dark-handsign') {
    // Piercing vertical abyssal energy rift
    ctx.save();
    const rift = ctx.createLinearGradient(0, -s, 0, s);
    rift.addColorStop(0, 'rgba(0,0,0,0)');
    rift.addColorStop(0.35, accent);
    rift.addColorStop(0.65, secondary);
    rift.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rift;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.98);
    ctx.lineTo(s * 0.18, -s * 0.2);
    ctx.lineTo(s * 0.04, s * 0.95);
    ctx.lineTo(-s * 0.16, s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (motif === 'shadow-giant') {
    // Extreme low-angle vertical titan pillars slicing through mist
    ctx.save();
    ctx.fillStyle = '#070709';
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-s * 0.82, s * 0.88);
    ctx.lineTo(-s * 0.36, -s * 0.82);
    ctx.lineTo(s * 0.18, -s * 0.92);
    ctx.lineTo(s * 0.76, s * 0.88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Expressive asymmetrical cloaked silhouette (no rigid symmetric cone!)
  ctx.save();
  ctx.fillStyle = '#08080A';
  ctx.strokeStyle = '#F4F1EA';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.08, -s * 0.68);
  ctx.lineTo(s * 0.28, -s * 0.32);
  ctx.lineTo(s * 0.62, s * 0.28);
  ctx.lineTo(s * 0.38, s * 0.84);
  ctx.lineTo(-s * 0.56, s * 0.76);
  ctx.lineTo(-s * 0.32, -s * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sharp neon rim glint on right shoulder & jawline edge
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-s * 0.04, -s * 0.66);
  ctx.lineTo(s * 0.28, -s * 0.3);
  ctx.lineTo(s * 0.6, s * 0.24);
  ctx.stroke();
  ctx.restore();
}

function drawMythologyArtwork(
  ctx: CanvasRenderingContext2D,
  motif: string,
  size: number,
  accent: string,
  secondary: string,
  rng: () => number
) {
  const s = size * 0.56;

  // Dramatic radial god-ray shards broken asymmetrically (NOT a uniform clock-face circle)
  ctx.save();
  const rayCount = motif === 'karna' || motif === 'hanuman' ? 14 : 9;
  for (let i = 0; i < rayCount; i++) {
    const a = -Math.PI * 0.85 + rng() * Math.PI * 1.4;
    const len = s * (0.55 + rng() * 0.95);
    ctx.strokeStyle = i % 2 === 0 ? accent : secondary;
    ctx.globalAlpha = 0.22 + rng() * 0.56;
    ctx.lineWidth = i % 3 === 0 ? 4.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.1, Math.sin(a) * s * 0.1);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();

  // Unique mythological artifact centerpiece per legend (zero repeated circle mandala!)
  ctx.save();
  ctx.strokeStyle = '#F4F1EA';
  ctx.lineWidth = 5;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 24;

  if (motif === 'karna' || motif === 'arjuna' || motif === 'rama') {
    // Sweeping angled recurve bow slashing across frame with luminous arrow shaft
    ctx.rotate(-0.26);
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, -s * 0.92);
    ctx.quadraticCurveTo(s * 0.68, 0, -s * 0.25, s * 0.92);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, -s * 0.9);
    ctx.lineTo(-s * 0.25, s * 0.9);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, 0);
    ctx.lineTo(s * 1.08, 0);
    ctx.stroke();
  } else if (motif === 'shiva') {
    // Tall stark Trishul spear cutting vertically with broken crescent slash
    ctx.strokeStyle = '#F4F1EA';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.02);
    ctx.lineTo(0, s * 0.98);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.36, -s * 0.72);
    ctx.quadraticCurveTo(0, -s * 0.16, s * 0.36, -s * 0.72);
    ctx.stroke();
  } else if (motif === 'garuda') {
    // Wide edge-to-edge swept razor feathers spanning chest & sleeve seam
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    for (const dir of [-1, 1]) {
      for (let f = 0; f < 5; f++) {
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.1 + f * s * 0.08);
        ctx.lineTo(dir * s * (1.28 - f * 0.14), -s * 0.56 + f * s * 0.2);
        ctx.lineTo(dir * s * (0.92 - f * 0.1), -s * 0.28 + f * s * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  } else if (motif === 'parashurama') {
    // Diagonal colossal crescent battle-axe silhouette
    ctx.rotate(0.28);
    ctx.lineWidth = 7;
    ctx.strokeStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.02);
    ctx.lineTo(0, s * 0.96);
    ctx.stroke();
    ctx.fillStyle = '#121215';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.68);
    ctx.quadraticCurveTo(s * 0.78, -s * 0.36, s * 0.42, s * 0.12);
    ctx.lineTo(0, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (motif === 'krishna') {
    // Diagonal flowing flute harmonics + abstract feather plume strokes
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-s * 1.02, s * 0.46);
    ctx.lineTo(s * 1.02, -s * 0.36);
    ctx.stroke();
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 3;
    for (let h = 0; h < 4; h++) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.8, s * 0.25 - h * s * 0.14);
      ctx.bezierCurveTo(-s * 0.2, -s * 0.45, s * 0.2, s * 0.38, s * 0.92, -s * 0.56 + h * s * 0.12);
      ctx.stroke();
    }
  } else if (motif === 'hanuman') {
    // Explosive diagonal ascending peak + saffron energy wake
    ctx.fillStyle = '#09090B';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.88, s * 0.64);
    ctx.lineTo(-s * 0.18, -s * 0.86);
    ctx.lineTo(s * 0.74, s * 0.32);
    ctx.lineTo(s * 0.12, s * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Fierce shattered obsidian shards (Narasimha / Kali-Durga / Abhimanyu)
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    for (let k = 0; k < 6; k++) {
      ctx.beginPath();
      const ang = (k / 6) * Math.PI * 2 + 0.3;
      ctx.moveTo(Math.cos(ang) * s * 0.22, Math.sin(ang) * s * 0.22);
      ctx.lineTo(Math.cos(ang + 0.14) * s * 0.96, Math.sin(ang + 0.14) * s * 0.96);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Sharp chiaroscuro sovereign shoulder/crown silhouette
  ctx.save();
  ctx.fillStyle = '#08080A';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-s * 0.08, -s * 0.72);
  ctx.lineTo(s * 0.22, -s * 0.36);
  ctx.lineTo(s * 0.48, s * 0.74);
  ctx.lineTo(-s * 0.52, s * 0.68);
  ctx.lineTo(-s * 0.28, -s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawNegativeSpaceCuts(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layout: ArtworkLayout,
  accent: string,
  secondary: string,
  rng: () => number
) {
  ctx.save();
  // Razor slicing bars that break up silhouettes (anti-boxy luxury streetwear aesthetic)
  ctx.globalCompositeOperation = 'destination-out';
  const cuts = layout === 'editorial-spine' ? 3 : 2;
  for (let i = 0; i < cuts; i++) {
    ctx.save();
    const cy = h * (0.24 + rng() * 0.56);
    ctx.translate(w * 0.5, cy);
    ctx.rotate((rng() - 0.5) * 0.28);
    ctx.fillRect(-w * 0.7, 0, w * 1.4, 3 + rng() * 5);
    ctx.restore();
  }
  ctx.restore();

  // Crisp edge-tick registration marks (never closed borders!)
  ctx.save();
  ctx.strokeStyle = secondary;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.6;
  const tx = layout === 'asym-chest-shoulder' ? w * 0.12 : w * 0.88;
  ctx.beginPath();
  ctx.moveTo(tx, h * 0.12);
  ctx.lineTo(tx, h * 0.24);
  ctx.moveTo(tx - 8, h * 0.18);
  ctx.lineTo(tx + 8, h * 0.18);
  ctx.stroke();

  ctx.strokeStyle = accent;
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h * 0.88);
  ctx.lineTo(w * 0.32, h * 0.88);
  ctx.stroke();
  ctx.restore();
}

function drawMetallicFlakePass(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  secondary: string,
  rng: () => number
) {
  ctx.save();
  for (let i = 0; i < 65; i++) {
    const px = rng() * w;
    const py = rng() * h;
    const r = 0.8 + rng() * 2.1;
    ctx.fillStyle = i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? accent : secondary;
    ctx.globalAlpha = 0.2 + rng() * 0.55;
    ctx.fillRect(px, py, r, r);
  }
  ctx.restore();
}

function drawEditorialTypography(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  layout: ArtworkLayout,
  title: string,
  accent: string,
  secondary: string,
  rng: () => number
) {
  const shortTitle = title.split(' — ')[0].toUpperCase().slice(0, 20);
  const serial = `0${1 + Math.floor(rng() * 8)} // ${10 + Math.floor(rng() * 88)}`;
  ctx.save();

  if (layout === 'editorial-spine') {
    // Tall vertical rotated editorial spine typography
    ctx.translate(w * 0.18, h * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#F4F1EA';
    ctx.font = `700 ${Math.round(h * 0.036)}px "Archivo", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(shortTitle, 0, 0);
    ctx.fillStyle = accent;
    ctx.font = `500 ${Math.round(h * 0.018)}px "JetBrains Mono", monospace`;
    ctx.fillText(`AURA SPACE · ${serial}`, 0, 22);
  } else if (layout === 'sleeve-seam-wrap') {
    // Slanted kinetic wrap banner bridging chest across shoulder seam
    ctx.fillStyle = accent;
    ctx.font = `700 ${Math.round(h * 0.055)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText(`>> ${serial}`, w * 0.06, h * 0.16);
    ctx.fillStyle = '#F4F1EA';
    ctx.font = `700 ${Math.round(h * 0.092)}px "Archivo", sans-serif`;
    ctx.textAlign = 'right';
    ctx.fillText(shortTitle, w * 0.94, h * 0.9);
  } else if (layout === 'asym-chest-shoulder') {
    // Left-aligned brutalist micro-label offset near collarbone
    ctx.fillStyle = '#F4F1EA';
    ctx.font = `700 ${Math.round(w * 0.044)}px "Archivo", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(shortTitle, w * 0.08, h * 0.84);
    ctx.fillStyle = secondary;
    ctx.font = `500 ${Math.round(w * 0.022)}px "JetBrains Mono", monospace`;
    ctx.fillText(`AS-ARCHIVE // ${serial}`, w * 0.08, h * 0.88);
  } else {
    // Full-bleed back giant broken outline masthead across top/bottom edge
    ctx.fillStyle = 'rgba(244,241,234,0.92)';
    ctx.font = `800 ${Math.round(w * 0.068)}px "Archivo", sans-serif`;
    ctx.textAlign = 'left';
    ctx.fillText(shortTitle, w * 0.06, h * 0.13);
    ctx.fillStyle = accent;
    ctx.font = `600 ${Math.round(w * 0.024)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(`ED. ${serial}`, w * 0.94, h * 0.92);
  }
  ctx.restore();
}

export function buildGarmentTextureCanvas(
  baseClothHex: string,
  graphicDataUrl: string | null,
  showGraphic: boolean,
  isLightGarment: boolean
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = baseClothHex;
  ctx.fillRect(0, 0, 1024, 1024);

  for (let x = 0; x < 1024; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.025)';
    ctx.fillRect(x, 0, 2, 1024);
  }

  if (!showGraphic) {
    ctx.fillStyle = isLightGarment ? 'rgba(17,17,19,0.75)' : 'rgba(212,163,89,0.75)';
    ctx.font = '600 22px "Archivo", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('AURA SPACE', 512, 340);
  } else if (graphicDataUrl) {
    const img = new Image();
    img.src = graphicDataUrl;
    if (img.complete && img.naturalWidth > 0) {
      const drawW = 680;
      const drawH = (img.naturalHeight / img.naturalWidth) * drawW;
      ctx.drawImage(img, (1024 - drawW) / 2, (1024 - drawH) * 0.44, drawW, drawH);
    }
  }
  return canvas;
}
