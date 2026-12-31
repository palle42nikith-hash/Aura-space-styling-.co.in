import { ArtworkMotif } from '../types';

export interface ImageTypographyAnalysis {
  subject: string;
  dominantAccentColor: string;
  coreVibe: string;
  tones: {
    minimalist: { primary: string; secondary: string };
    dominant: { primary: string; secondary: string };
    technical: { primary: string; secondary: string };
  };
}

/**
 * Analyzes image / motif / product metadata to extract:
 * 1. Subject / Theme
 * 2. Dominant Accent Color
 * 3. Core Vibe / Storyline
 * And generates rich, detailed, editorial opposite-side quotes across 3 tones
 * (Minimalist Editorial, Dominant Statement, Technical Spec / Sanskrit Verse).
 */
export function analyzeImageAndGenerateTypography(
  productName: string,
  motif?: ArtworkMotif | string,
  category?: string,
  accentHex?: string
): ImageTypographyAnalysis {
  const query = (productName + ' ' + (motif || '') + ' ' + (category || '')).toLowerCase();

  let subject = 'Editorial Streetwear';
  let vibe = 'Architectural silhouette, quiet confidence, and timeless craft';
  let color = accentHex || '#D4A359';

  let minPrimary =
    'Built without noise for people who let presence speak long after the room goes quiet.';
  let minSec = 'AURA SPACE · ARCHIVE EDITION · 240–260 GSM';
  let domPrimary =
    'True elegance never asks for permission—it holds its ground with calm conviction and sharp detail.';
  let domSec = 'LIMITED DROP · SERIALIZED MANIFESTO';
  let techPrimary =
    'Heavyweight combed cotton, precision discharge ink, engineered for longevity beyond passing trends.';
  let techSec = 'LAT 19.0760° N · LON 72.8777° E · STUDIO SPEC';

  if (query.includes('hanuman')) {
    subject = 'Hanuman / Devotion & Humble Strength';
    vibe = 'Boundless courage anchored in devotion and Dharma';
    color = accentHex || '#F59E0B';
    minPrimary =
      'True strength is not measured by the mountains you can move, but by the humility with which you serve Dharma.';
    minSec = 'BUDDHIR BALAM YASHO DHAIRYAM · SUNDARA KANDA';
    domPrimary =
      'Manojavam maruta-tulya-vegam—swifter than the wind, fearless against the storm, unwavering in devotion.';
    domSec = 'HANUMAN ARCHIVE · ETERNAL GUARDIAN';
    techPrimary =
      'Crossing oceans is effortless when doubt dissolves and every heartbeat echoes pure purpose.';
    techSec = 'VALMIKI RAMAYANA · SUNDARA KANDA · VERSE 1';
  } else if (query.includes('krishna') || query.includes('gita')) {
    subject = 'Krishna / Bhagavad Gita Wisdom';
    vibe = 'Cosmic balance, timeless Dharma, and fearless clarity';
    color = accentHex || '#06B6D4';
    minPrimary =
      'Yada yada hi dharmasya glanir bhavati bharata—whenever darkness rises to eclipse truth, eternal light returns to restore the balance.';
    minSec = 'BHAGAVAD GITA · CHAPTER 4 · VERSE 7';
    domPrimary =
      'Stand up, steady your spirit, and meet the moment with quiet mastery—your duty is yours alone.';
    domSec = 'KURUKSHETRA DIALOGUE · ETERNAL ECHO';
    techPrimary =
      'Karmanye vadhikaraste ma phaleshu kadachana—master the action without surrendering your peace to the outcome.';
    techSec = 'BHAGAVAD GITA · CHAPTER 2 · VERSE 47';
  } else if (
    query.includes('arjuna') ||
    query.includes('karna') ||
    query.includes('rama') ||
    query.includes('shiva') ||
    query.includes('narasimha') ||
    query.includes('kali') ||
    query.includes('durga') ||
    query.includes('garuda') ||
    query.includes('abhimanyu') ||
    query.includes('parashurama') ||
    query.includes('mythology') ||
    query.includes('deity')
  ) {
    subject = 'Deity / Epic Lore & Sanskrit Dharma';
    vibe = 'Sacred duty, inner warrior resolve, and timeless Vedic philosophy';
    color = accentHex || '#F59E0B';
    minPrimary =
      'Dharmo rakshati rakshitah—righteousness guards those who refuse to abandon it when the night grows darkest.';
    minSec = 'MANUSMRITI · 8.15 · ETERNAL DHARMA';
    domPrimary =
      'Satyameva jayate nanritam—truth alone triumphs over illusion, no matter how loudly arrogance speaks.';
    domSec = 'MUNDAKA UPANISHAD · 3.1.6';
    techPrimary =
      'Tamso ma jyotir gamaya—step out of hesitation, sharpen the mind, and walk steadily toward the light.';
    techSec = 'BRIHADARANYAKA UPANISHAD · 1.3.28';
  } else if (
    query.includes('4x4') ||
    query.includes('suv') ||
    query.includes('armored') ||
    query.includes('offroad')
  ) {
    subject = '4x4 Overland / Armored Utility';
    vibe = 'All-terrain steel dominance and unstoppable low-range torque';
    color = accentHex || '#D4A359';
    minPrimary =
      'Roads are merely suggestions when three locking differentials, low-range torque, and 4x4 steel lead the expedition.';
    minSec = '4X4 · 4.0L BITURBO V8 · 577 HP · TRIPLE LOCK';
    domPrimary =
      'Built for boulders, riverbeds, and storm-soaked passes where comfort ends and real engineering begins.';
    domSec = 'EXPEDITION CHASSIS · FULL-TIME 4WD';
    techPrimary =
      'Low-range transfer case engaged, 850 Nm peak torque, zero pavement required from dusk till dawn.';
    techSec = 'SPEC 4X4 · 850 NM · LADDER FRAME';
  } else if (
    query.includes('jdm') ||
    query.includes('drift') ||
    query.includes('skyline') ||
    query.includes('car') ||
    query.includes('v12') ||
    query.includes('muscle') ||
    query.includes('wedge') ||
    query.includes('racer') ||
    query.includes('exhaust') ||
    query.includes('turbo') ||
    query.includes('flat-six')
  ) {
    subject = 'Performance Car / Engine & Horsepower';
    vibe = 'High-octane midnight acceleration and analog engineering mastery';
    color = accentHex || '#EF4444';
    minPrimary =
      'Built in the quiet hours past midnight: 2.6L inline-six breathing through twin spools until the horizon bends into crimson taillights.';
    minSec = 'RB26 · 620 HP · TWIN-TURBO AWD · 8,500 RPM';
    domPrimary =
      'No computers, no apologies—just raw displacement, manual gears, and pure mechanical thunder at redline.';
    domSec = 'ANALOG SPEED · 600+ HP · 4X4 / RWD SPEC';
    techPrimary =
      'Displacement meets forced induction: 4.0L twin-scroll architecture calibrated for relentless high-RPM pull.';
    techSec = 'CHASSIS ARCHIVE · 9,000 RPM REDLINE';
  } else if (
    query.includes('shinobi') ||
    query.includes('anime') ||
    query.includes('ronin') ||
    query.includes('katana') ||
    query.includes('handsign') ||
    query.includes('mecha') ||
    query.includes('giant') ||
    query.includes('strawhat')
  ) {
    subject = 'Anime / Iconic Warrior Tagline';
    vibe = 'Fierce conviction, blade discipline, and unbreakable spirit';
    color = accentHex || '#06B6D4';
    minPrimary =
      'A single breath stills the storm; a single unsheathed blade divides hesitation from destiny.';
    minSec = 'RONIN ARCHIVE · SUMI-E INK · ARC 01';
    domPrimary =
      'If you refuse to turn back when the sky falls, even an ordinary heartbeat can shake an entire era.';
    domSec = 'SHONEN RESOLVE · CHAPTER 07';
    techPrimary =
      'Sync rate locked at 400%. Instinct overrides fear the exact millisecond the shadow crosses the blade.';
    techSec = 'NEO-TOKYO SECTOR 07 · COMBAT LOG';
  } else if (
    query.includes('kid') ||
    query.includes('dino') ||
    query.includes('rocket') ||
    query.includes('unicorn') ||
    query.includes('bear') ||
    query.includes('cloud') ||
    query.includes('ages') ||
    query.includes('juniors')
  ) {
    subject = "Kids' Hero / Dreamer & Cosmic Explorer";
    vibe = 'Playful wonder, bravery, and joyful imagination';
    color = accentHex || '#EC4899';
    minPrimary =
      'Small footprints can still echo across galaxies—stay curious, stay kind, and dream bigger than the sky.';
    minSec = 'JUNIOR EXPLORER · AGES 3–8 · SOFT COTTON';
    domPrimary =
      'Count down from ten, pack your wildest smiles, and blast past the moon before bedtime even begins.';
    domSec = 'STARLIGHT CLUB · 4X4 SPACE ROVER';
    techPrimary =
      'Crafted in breathable organic cotton with smooth soft-touch prints built for nonstop playground adventures.';
    techSec = 'KIDS EDITION · NON-TOXIC INK · 200 GSM';
  }

  return {
    subject,
    dominantAccentColor: color,
    coreVibe: vibe,
    tones: {
      minimalist: { primary: minPrimary, secondary: minSec },
      dominant: { primary: domPrimary, secondary: domSec },
      technical: { primary: techPrimary, secondary: techSec },
    },
  };
}

/**
 * Splits a long editorial quote or subtitle cleanly into lines that fit inside maxWidth.
 */
export function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Draws properly wrapped, balanced, fabric-integrated opposite-side typography
 * squarely inside the garment's Safe Print Zone (works on both dark & light fabrics
 * and scales smoothly for detailed Sanskrit/poetic sentences, car specs, or anime taglines).
 */
export function drawOppositeTypographyOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  side: 'front' | 'back',
  primary: string,
  secondary: string,
  accentColor: string,
  isLightFabric = false
) {
  const inkMain = isLightFabric ? '#18181B' : '#F4F1EA';
  const inkSub = isLightFabric ? '#3F3F46' : 'rgba(244, 241, 234, 0.72)';
  const accent = isLightFabric ? accentColor : accentColor;

  ctx.save();
  ctx.textBaseline = 'middle';

  // Safe print box mapped precisely onto the blank tee torso (never crosses sleeves/collar/hem)
  const zoneCenterX = w * 0.5;
  const maxTextW = side === 'back' ? w * 0.44 : w * 0.39;
  const zoneCenterY = side === 'back' ? h * 0.415 : h * 0.41;

  // Dynamic font size so short punchlines look bold and long detailed quotes fit comfortably
  const charLen = primary.trim().length;
  let quoteFontSize: number;
  if (side === 'back') {
    quoteFontSize =
      charLen > 120 ? w * 0.030 : charLen > 85 ? w * 0.033 : charLen > 50 ? w * 0.038 : w * 0.048;
  } else {
    quoteFontSize =
      charLen > 120 ? w * 0.026 : charLen > 85 ? w * 0.029 : charLen > 50 ? w * 0.034 : w * 0.042;
  }
  quoteFontSize = Math.max(10, Math.round(quoteFontSize));

  const subFontSize = Math.max(7.5, Math.round(w * (side === 'back' ? 0.017 : 0.0155)));
  const tagFontSize = Math.max(7, Math.round(w * 0.014));
  const lineHeight = quoteFontSize * 1.42;

  ctx.font = `italic 600 ${quoteFontSize}px "Georgia", "Times New Roman", serif`;
  const quoteLines = wrapTextLines(ctx, primary, maxTextW);

  ctx.font = `600 ${subFontSize}px "JetBrains Mono", monospace`;
  const subLines = secondary ? wrapTextLines(ctx, secondary.toUpperCase(), maxTextW * 0.96) : [];
  const subLineHeight = subFontSize * 1.45;

  // Measure total block height so the whole editorial lockup is optically centered
  const topOrnamentH = quoteFontSize * 0.85;
  const quoteBlockH = quoteLines.length * lineHeight;
  const dividerGap = w * 0.032;
  const subBlockH = subLines.length * subLineHeight;
  const bottomRuleGap = w * 0.024;
  const totalH = topOrnamentH + quoteBlockH + dividerGap + subBlockH + bottomRuleGap;

  let cursorY = zoneCenterY - totalH / 2;

  // Subtle fabric-integration shadow so ink sits naturally inside cotton texture
  if (!isLightFabric) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
  }

  // 1. Top minimal accent mark + hairline rule
  ctx.textAlign = 'center';
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = Math.max(1, w * 0.0024);
  ctx.beginPath();
  ctx.moveTo(zoneCenterX - maxTextW * 0.24, cursorY);
  ctx.lineTo(zoneCenterX - maxTextW * 0.07, cursorY);
  ctx.moveTo(zoneCenterX + maxTextW * 0.07, cursorY);
  ctx.lineTo(zoneCenterX + maxTextW * 0.24, cursorY);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.95;
  ctx.font = `700 ${Math.round(quoteFontSize * 1.15)}px "Georgia", serif`;
  ctx.fillText('“', zoneCenterX, cursorY + quoteFontSize * 0.14);

  cursorY += topOrnamentH + lineHeight * 0.28;

  // 2. Main wrapped editorial quote (centered for balanced streetwear composition)
  ctx.fillStyle = inkMain;
  ctx.globalAlpha = isLightFabric ? 0.94 : 0.95;
  ctx.font = `600 ${quoteFontSize}px "Georgia", "Times New Roman", serif`;
  for (const line of quoteLines) {
    ctx.fillText(line, zoneCenterX, cursorY);
    cursorY += lineHeight;
  }

  // 3. Thin centered accent divider rule
  cursorY += dividerGap * 0.22;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = Math.max(1, w * 0.0022);
  ctx.beginPath();
  ctx.moveTo(zoneCenterX - maxTextW * 0.18, cursorY);
  ctx.lineTo(zoneCenterX + maxTextW * 0.18, cursorY);
  ctx.stroke();

  // 4. Secondary metadata / Sanskrit source / engine HP / 4x4 spec line
  if (subLines.length > 0) {
    cursorY += dividerGap * 0.62;
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.96;
    ctx.font = `700 ${subFontSize}px "JetBrains Mono", monospace`;
    for (const sLine of subLines) {
      ctx.fillText(sLine, zoneCenterX, cursorY);
      cursorY += subLineHeight;
    }
  }

  // 5. Micro edition stamp
  cursorY += bottomRuleGap * 0.55;
  ctx.fillStyle = inkSub;
  ctx.globalAlpha = isLightFabric ? 0.65 : 0.48;
  ctx.font = `500 ${tagFontSize}px "JetBrains Mono", monospace`;
  ctx.fillText('AURA SPACE · ARCHIVE PRINT', zoneCenterX, cursorY);

  ctx.restore();
}
