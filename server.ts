import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// ── Private Server-Only Print File Vault (never served statically to customers) ──
const PRIVATE_VAULT_DIR = path.resolve(__dirname, 'private_print_files');
const ADMIN_AUTH_FILE = path.resolve(PRIVATE_VAULT_DIR, '.admin_auth.json');
const ORDERS_INDEX_FILE = path.resolve(PRIVATE_VAULT_DIR, '.orders_index.json');

if (!fs.existsSync(PRIVATE_VAULT_DIR)) {
  fs.mkdirSync(PRIVATE_VAULT_DIR, { recursive: true, mode: 0o700 });
}

function resolveVaultFile(filename: string): string | null {
  const safeName = path.basename(filename);
  if (!safeName || !/^[A-Za-z0-9._-]+$/.test(safeName)) return null;
  const resolved = path.resolve(PRIVATE_VAULT_DIR, safeName);
  if (!resolved.startsWith(PRIVATE_VAULT_DIR + path.sep)) return null;
  return resolved;
}

// Ephemeral dev fallback secret when RAZORPAY_KEY_SECRET is unset (never hardcoded)
const PAYMENT_SIGNING_SECRET =
  process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_KEY_SECRET.trim().length > 0
    ? process.env.RAZORPAY_KEY_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const RAZORPAY_LIVE_MODE = Boolean(
  process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_KEY_SECRET.trim().length > 0
);

// ── Admin Auth (process.env.ADMIN_PIN OR one-time first-run scrypt claim) ──
interface StoredAdminAuth {
  salt: string;
  hash: string;
  createdAt: string;
}

const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours
const adminSessions = new Map<string, { createdAt: number }>();

function getEnvAdminPin(): string {
  return (process.env.ADMIN_PIN || '').trim();
}

function readStoredAdminAuth(): StoredAdminAuth | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as Partial<StoredAdminAuth>;
    if (typeof raw.salt === 'string' && typeof raw.hash === 'string' && raw.salt && raw.hash) {
      return { salt: raw.salt, hash: raw.hash, createdAt: String(raw.createdAt || '') };
    }
    return null;
  } catch {
    return null;
  }
}

function isAdminConfigured(): boolean {
  return getEnvAdminPin().length > 0 || readStoredAdminAuth() !== null;
}

function verifyPinConstantTime(candidate: string): boolean {
  const trimmed = candidate.trim();
  if (!trimmed) return false;

  const envPin = getEnvAdminPin();
  if (envPin.length > 0) {
    const a = Buffer.from(trimmed, 'utf8');
    const b = Buffer.from(envPin, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const stored = readStoredAdminAuth();
  if (!stored) return false;
  const derived = crypto.scryptSync(trimmed, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function issueAdminSessionToken(): string {
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, { createdAt: Date.now() });
  return token;
}

function extractBearerToken(req: Request): string {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return '';
  return header.slice(7).trim();
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  const session = adminSessions.get(token);
  if (!session || Date.now() - session.createdAt > ADMIN_SESSION_TTL_MS) {
    if (session) adminSessions.delete(token);
    res.status(401).json({ error: 'Admin session expired. Please sign in again.' });
    return;
  }
  next();
}

// ── AI Credit & Copyright Filter ──
const DAILY_AI_CREDITS = 5;

const ULTRA_ENHANCE_SUFFIX =
  ', ultra-detailed hyper-stylized streetwear t-shirt graphic illustration, unique asymmetrical or full-bleed composition (NO generic circles, triangles, or boxed borders), dramatic chiaroscuro rim lighting, sharp high-contrast vector edges, metallic clearcoat flake sheen, isolated on transparent or solid #0A0A0A pitch-black background, no watermarks, 300 DPI DTF print-ready';

const TRADEMARK_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\bnissan\s*skyline\b|\bskyline\b|\bgt-?r\b|\br34\b|\br32\b/gi, 'unbadged 1990s twin-turbo coupe with quad circular taillights'],
  [/\btoyota\s*supra\b|\bsupra\b|\bmk4\b/gi, 'sleek 1990s rear-wing sports coupe silhouette'],
  [/\bmazda\s*rx-?7\b|\brx-?7\b/gi, 'smooth rotary-era midnight sports coupe'],
  [/\bbmw\b|\bm3\b|\bm4\b|\be30\b/gi, 'angular European drift coupe silhouette'],
  [/\blamborghini\b|\bcountach\b|\baventador\b|\bmurcielago\b/gi, 'low-slung V12 midnight wedge supercar silhouette'],
  [/\bkoenigsegg\b|\bjesko\b|\bagera\b/gi, 'sculpted Scandinavian carbon hypercar silhouette'],
  [/\bmercedes\b|\bg-?wagon\b|\bamg\b/gi, 'boxy armored luxury utility SUV silhouette'],
  [/\bporsche\b|\b911\b|\bgt3\s*rs\b/gi, 'rear-engine flat-six track coupe with tall GT wing'],
  [/\bpagani\b|\bzonda\b|\bhuayra\b/gi, 'sculpted exotic coupe with central quad titanium exhaust'],
  [/\bferrari\b|\bf40\b|\btestarossa\b/gi, 'classic 1987 wedge supercar with slatted side strakes'],
  [/\bmustang\b|\bcamaro\b|\bcharger\b|\bchallenger\b/gi, "classic '69 wide-body muscle fastback silhouette"],
  [/\bnaruto\b|\bsasuke\b|\bsharingan\b|\bkakashi\b|\bakatsuki\b|\bitachi\b/gi, 'original masked cloaked shinobi warrior'],
  [/\bgoku\b|\bsuper\s*saiyan\b|\bdragon\s*ball\b|\bvegeta\b/gi, 'original martial fighter surrounded by golden lightning aura'],
  [/\bluffy\b|\bone\s*piece\b|\bzoro\b/gi, 'original ocean voyager silhouette wearing a woven straw hat'],
  [/\bpikachu\b|\bpokemon\b/gi, 'original Y2K pixel elemental spirit mascot'],
  [/\bgojo\b|\bsukuna\b|\bjujutsu\b|\bitadori\b/gi, 'original dark-energy martial artist silhouette making mystical hand sign'],
  [/\beva\b|\bevangelion\b|\bgundam\b/gi, 'original orbital cyber mecha wireframe silhouette'],
  [/\battack\s*on\s*titan\b|\beren\b/gi, 'colossal shadowed giant perspective overlooking lone silhouette'],
  [/\bdemon\s*slayer\b|\btanjiro\b/gi, 'original ink-wash katana ronin slicing through mist'],
];

function sanitizePrompt(raw: string): { filtered: string; replacedCount: number } {
  let text = raw.replace(/\s+/g, ' ').trim().slice(0, 420);
  let replacedCount = 0;
  for (const [pattern, replacement] of TRADEMARK_REPLACEMENTS) {
    if (pattern.test(text)) {
      text = text.replace(pattern, replacement);
      replacedCount += 1;
    }
  }
  return { filtered: text, replacedCount };
}

const creditUsage = new Map<string, { date: string; used: number }>();

function getUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getCreditsRemaining(sessionId: string): { used: number; remaining: number; limit: number } {
  const today = getUtcDateKey();
  const safeId = String(sessionId || 'guest').slice(0, 80);
  const existing = creditUsage.get(safeId);
  if (!existing || existing.date !== today) {
    return { used: 0, remaining: DAILY_AI_CREDITS, limit: DAILY_AI_CREDITS };
  }
  return {
    used: existing.used,
    remaining: Math.max(0, DAILY_AI_CREDITS - existing.used),
    limit: DAILY_AI_CREDITS,
  };
}

function consumeCredit(sessionId: string): boolean {
  const today = getUtcDateKey();
  const safeId = String(sessionId || 'guest').slice(0, 80);
  const existing = creditUsage.get(safeId);
  if (!existing || existing.date !== today) {
    creditUsage.set(safeId, { date: today, used: 1 });
    return true;
  }
  if (existing.used >= DAILY_AI_CREDITS) return false;
  existing.used += 1;
  creditUsage.set(safeId, existing);
  return true;
}

// ── Order & Private Print Job Storage ──
type OrderStatus = 'Confirmed' | 'In Print Lab' | 'Quality Check' | 'Dispatched' | 'Delivered';
const VALID_STATUSES: OrderStatus[] = [
  'Confirmed',
  'In Print Lab',
  'Quality Check',
  'Dispatched',
  'Delivered',
];

interface PrintSpecs {
  garmentType: string;
  color: string;
  size: string;
  gsm: number;
  placement: string;
  scale: number;
  contrast: number;
  brightness: number;
  opacity: number;
  widthIn?: number;
  heightIn?: number;
  sourcePrompt?: string;
}

interface StoredOrderItem {
  name: string;
  subtitle?: string;
  size: string;
  color: string;
  gsm: number;
  garmentType: string;
  unitPrice: number;
  quantity: number;
  printPlacement: string;
  isCustom: boolean;
  previewUrl: string;
  printSpecs?: PrintSpecs;
}

interface PrivatePrintAsset {
  itemIndex: number;
  itemName: string;
  fileName: string;
  specs: PrintSpecs;
  mimeType: string;
  byteSize: number;
}

interface StoredOrder {
  orderId: string;
  awbNumber: string;
  createdAt: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: string;
  paymentReference: string;
  paymentVerified: boolean;
  status: OrderStatus;
  subtotal: number;
  shippingFee: number;
  codFee: number;
  gstAmount: number;
  total: number;
  hasCustomItems: boolean;
  items: StoredOrderItem[];
  // Strictly server-only — NEVER serialized to any customer-facing API response
  privatePrintAssets: PrivatePrintAsset[];
}

function toCustomerSafeOrder(order: StoredOrder) {
  return {
    orderId: order.orderId,
    awbNumber: order.awbNumber,
    createdAt: order.createdAt,
    customerName: order.customerName,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    paymentMethod: order.paymentMethod,
    paymentReference: order.paymentReference,
    paymentVerified: order.paymentVerified,
    status: order.status,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    codFee: order.codFee,
    gstAmount: order.gstAmount,
    total: order.total,
    hasCustomItems: order.hasCustomItems,
    items: order.items.map((item) => ({
      name: item.name,
      subtitle: item.subtitle,
      size: item.size,
      color: item.color,
      gsm: item.gsm,
      garmentType: item.garmentType,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      printPlacement: item.printPlacement,
      isCustom: item.isCustom,
      previewUrl: item.previewUrl,
    })),
  };
}

function toAdminOrder(order: StoredOrder) {
  return {
    orderId: order.orderId,
    awbNumber: order.awbNumber,
    createdAt: order.createdAt,
    customerName: order.customerName,
    email: order.email,
    phone: order.phone,
    address: order.address,
    city: order.city,
    state: order.state,
    pincode: order.pincode,
    paymentMethod: order.paymentMethod,
    paymentReference: order.paymentReference,
    paymentVerified: order.paymentVerified,
    status: order.status,
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    codFee: order.codFee,
    gstAmount: order.gstAmount,
    total: order.total,
    hasCustomItems: order.hasCustomItems,
    items: order.items,
    printAssets: order.privatePrintAssets.map((a) => ({
      itemIndex: a.itemIndex,
      itemName: a.itemName,
      fileName: a.fileName,
      mimeType: a.mimeType,
      byteSize: a.byteSize,
      specs: a.specs,
      downloadEndpoint: `/api/admin/orders/${encodeURIComponent(order.orderId)}/print-file/${a.itemIndex}`,
    })),
  };
}

const ordersStore = new Map<string, StoredOrder>();
const pendingPayments = new Map<string, { gatewayOrderId: string; expectedTotal: number; createdAt: number }>();

function loadPersistedOrders(): void {
  try {
    if (!fs.existsSync(ORDERS_INDEX_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(ORDERS_INDEX_FILE, 'utf8')) as StoredOrder[];
    if (Array.isArray(raw)) {
      for (const order of raw) {
        if (order && typeof order.orderId === 'string') {
          ordersStore.set(order.orderId, order);
        }
      }
    }
  } catch {
    // Ignore corrupted index
  }
}

function persistOrdersIndex(): void {
  try {
    const arr = Array.from(ordersStore.values());
    fs.writeFileSync(ORDERS_INDEX_FILE, JSON.stringify(arr), { mode: 0o600 });
  } catch (err) {
    console.warn('Could not persist orders index:', err);
  }
}

function savePrivatePngFromDataUrl(
  orderId: string,
  itemIndex: number,
  dataUrl: string
): { fileName: string; mimeType: string; byteSize: number } | null {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1];
  const ext = mimeType === 'image/jpeg' ? 'jpg' : mimeType === 'image/webp' ? 'webp' : 'png';
  const fileName = `${orderId.replace(/[^A-Za-z0-9_-]/g, '')}_item${itemIndex + 1}_print_ready.${ext}`;
  const destPath = resolveVaultFile(fileName);
  if (!destPath) return null;
  const buf = Buffer.from(match[2], 'base64');
  // Guard against unreasonably huge payloads (max 18MB)
  if (buf.length === 0 || buf.length > 18 * 1024 * 1024) return null;
  fs.writeFileSync(destPath, buf, { mode: 0o600 });
  return { fileName, mimeType, byteSize: buf.length };
}

loadPersistedOrders();

if (!ordersStore.has('AS-2026-8412')) {
  ordersStore.set('AS-2026-8412', {
    orderId: 'AS-2026-8412',
    awbNumber: 'SR-IN-884120934',
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 42).toISOString(),
    customerName: 'Aarav Mehta',
    email: 'aarav@example.in',
    phone: '+91 98XXX XXXXX',
    address: '402 Obsidian Lofts, Indiranagar 100 Feet Rd',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    paymentMethod: 'upi',
    paymentReference: 'rzp_demo_8412_upi',
    paymentVerified: true,
    status: 'Dispatched',
    subtotal: 4198,
    shippingFee: 0,
    codFee: 0,
    gstAmount: 210,
    total: 4408,
    hasCustomItems: false,
    items: [
      {
        name: "Twin-Turbo '90s JDM Coupe",
        size: 'L',
        quantity: 1,
        gsm: 260,
        garmentType: 'tee',
        unitPrice: 1899,
        color: 'obsidian',
        printPlacement: 'back',
        isCustom: false,
        previewUrl: '',
      },
      {
        name: 'Karna — Solar Armour',
        size: 'L',
        quantity: 1,
        gsm: 260,
        garmentType: 'tee',
        unitPrice: 2299,
        color: 'obsidian',
        printPlacement: 'front',
        isCustom: false,
        previewUrl: '',
      },
    ],
    privatePrintAssets: [],
  });
}

if (!ordersStore.has('AS-2026-9010')) {
  ordersStore.set('AS-2026-9010', {
    orderId: 'AS-2026-9010',
    awbNumber: 'SR-IN-901044821',
    createdAt: '2026-12-31T02:15:00.000Z',
    customerName: 'Sohan Goud',
    email: '',
    phone: '961805255',
    address: 'Sai Krupa Residency, Street No. 6, Habsiguda',
    city: 'Hyderabad',
    state: 'Telangana',
    pincode: '500007',
    paymentMethod: 'upi',
    paymentReference: 'PAID-UPI-SOHAN-9010',
    paymentVerified: true,
    status: 'In Print Lab',
    subtotal: 18990,
    shippingFee: 0,
    codFee: 0,
    gstAmount: 950,
    total: 19940,
    hasCustomItems: false,
    items: [
      { name: "Twin-Turbo '90s JDM Coupe", subtitle: 'AS-01-C01 · 260 GSM · Back Art + Front Quote', size: 'L', quantity: 1, gsm: 260, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'back', isCustom: false, previewUrl: '' },
      { name: "Classic '69 Muscle", subtitle: 'AS-01-C02 · 240 GSM · Front Art + Back Quote', size: 'L', quantity: 1, gsm: 240, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'front', isCustom: false, previewUrl: '' },
      { name: 'Bavaria Drift Coupe', subtitle: 'AS-01-C03 · 240 GSM · Front Art + Back Quote', size: 'L', quantity: 1, gsm: 240, garmentType: 'tee', unitPrice: 1899, color: 'Vintage Charcoal', printPlacement: 'front', isCustom: false, previewUrl: '' },
      { name: 'V12 Midnight Wedge', subtitle: 'AS-01-C04 · 260 GSM · Back Art + Front Quote', size: 'L', quantity: 1, gsm: 260, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'back', isCustom: false, previewUrl: '' },
      { name: 'Swedish Hypercar', subtitle: 'AS-01-C05 · 260 GSM · Back Art + Front Quote', size: 'L', quantity: 1, gsm: 260, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'back', isCustom: false, previewUrl: '' },
      { name: 'Rugged Armored SUV', subtitle: 'AS-01-C06 · 240 GSM · Front Art + Back Quote', size: 'L', quantity: 1, gsm: 240, garmentType: 'tee', unitPrice: 1899, color: 'Vintage Charcoal', printPlacement: 'front', isCustom: false, previewUrl: '' },
      { name: 'Midnight Godzilla Quad-Taillights', subtitle: 'AS-01-C07 · 260 GSM · Back Art + Front Quote', size: 'L', quantity: 1, gsm: 260, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'back', isCustom: false, previewUrl: '' },
      { name: 'Flat-Six GT Wing', subtitle: 'AS-01-C08 · 240 GSM · Front Art + Back Quote', size: 'L', quantity: 1, gsm: 240, garmentType: 'tee', unitPrice: 1899, color: 'Off-White', printPlacement: 'front', isCustom: false, previewUrl: '' },
      { name: 'Quad Central Exhaust', subtitle: 'AS-01-C09 · 240 GSM · Back Art + Front Quote', size: 'L', quantity: 1, gsm: 240, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'back', isCustom: false, previewUrl: '' },
      { name: "Retro '87 Wedge", subtitle: "AS-01-C10 · 240 GSM · Front Art + Back Quote", size: 'L', quantity: 1, gsm: 240, garmentType: 'tee', unitPrice: 1899, color: 'Obsidian Black', printPlacement: 'front', isCustom: false, previewUrl: '' },
    ],
    privatePrintAssets: [],
  });
}

const app = express();
app.use(express.json({ limit: '25mb' }));

// Prevent caching of sensitive API routes
app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
    paymentMode: RAZORPAY_LIVE_MODE ? 'live' : 'test-sandbox',
    adminConfigured: isAdminConfigured(),
  });
});

// Check daily AI credits
app.get('/api/design-lab/credits', (req: Request, res: Response) => {
  const sessionId = String(req.headers['x-session-id'] || req.query.sessionId || 'guest');
  res.json(getCreditsRemaining(sessionId));
});

async function generateWithPollinations(prompt: string): Promise<
  | { ok: true; imageDataUrl: string; provider: 'pollinations' }
  | { ok: false; retryAfterSec?: number; reason: string }
> {
  const seed = Math.floor(Math.random() * 999999);
  const clipped = prompt.slice(0, 880);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(
    clipped
  )}?width=1024&height=1024&nologo=true&seed=${seed}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 32000);
  try {
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'aura-space-studio/1.0' },
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.startsWith('image/')) {
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length > 2048) {
        return {
          ok: true,
          imageDataUrl: `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`,
          provider: 'pollinations',
        };
      }
    }
    if (resp.status === 402 || resp.status === 429) {
      const text = await resp.text().catch(() => '');
      const m = text.match(/Retry after (\d+)s/i);
      return {
        ok: false,
        retryAfterSec: m ? Number(m[1]) : 35,
        reason: 'Pollinations free cooldown active.',
      };
    }
    return { ok: false, reason: `Pollinations returned HTTP ${resp.status}.` };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'Pollinations request failed.' };
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWithAiHorde(prompt: string): Promise<
  | { ok: true; imageDataUrl: string; provider: 'ai-horde' }
  | { ok: false; reason: string }
> {
  const headers = {
    'Content-Type': 'application/json',
    apikey: '0000000000',
    'Client-Agent': 'aura-space-studio:1.0:free',
  };
  try {
    const submitResp = await fetch('https://aihorde.net/api/v2/generate/async', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        prompt: `${prompt.slice(0, 720)} ### blurry, low quality, text border, rectangular frame, watermark, cluttered background, cropped`,
        params: {
          sampler_name: 'k_euler',
          cfg_scale: 7.5,
          height: 512,
          width: 512,
          steps: 20,
          n: 1,
        },
        nsfw: false,
        censor_nsfw: true,
        trusted_workers: false,
        slow_workers: true,
      }),
    });
    if (!submitResp.ok) {
      return { ok: false, reason: `AI Horde submit returned HTTP ${submitResp.status}.` };
    }
    const submitData = (await submitResp.json()) as { id?: string };
    const jobId = submitData?.id;
    if (!jobId) {
      return { ok: false, reason: 'AI Horde did not return a job ID.' };
    }

    // Poll up to ~28s for community worker completion
    for (let attempt = 0; attempt < 9; attempt++) {
      await new Promise((r) => setTimeout(r, 3000));
      const statusResp = await fetch(
        `https://aihorde.net/api/v2/generate/status/${encodeURIComponent(jobId)}`,
        { headers: { 'Client-Agent': 'aura-space-studio:1.0:free' } }
      );
      if (!statusResp.ok) continue;
      const statusData = (await statusResp.json()) as {
        done?: boolean;
        faulted?: boolean;
        generations?: Array<{ img?: string }>;
      };
      if (statusData?.faulted) {
        return { ok: false, reason: 'AI Horde worker faulted.' };
      }
      if (statusData?.done && statusData.generations?.[0]?.img) {
        const imgUrl = statusData.generations[0].img;
        const imgResp = await fetch(imgUrl);
        if (!imgResp.ok) {
          return { ok: false, reason: 'Failed to download generated image.' };
        }
        const mime = (imgResp.headers.get('content-type') || 'image/webp').split(';')[0];
        const buf = Buffer.from(await imgResp.arrayBuffer());
        return {
          ok: true,
          imageDataUrl: `data:${mime};base64,${buf.toString('base64')}`,
          provider: 'ai-horde',
        };
      }
    }
    return { ok: false, reason: 'Free community queue is taking longer than usual. Please retry.' };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : 'AI Horde request failed.' };
  }
}

// AI Image Generation endpoint (Gemini if billing-enabled key is present -> Free Pollinations.ai -> Free AI Horde backup)
app.post('/api/design-lab/generate', async (req: Request, res: Response) => {
  try {
    const sessionId = String(req.headers['x-session-id'] || req.body?.sessionId || 'guest');
    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';

    if (rawPrompt.trim().length < 4) {
      res.status(400).json({ error: 'Please enter a descriptive prompt (at least 4 characters).' });
      return;
    }

    const creditInfo = getCreditsRemaining(sessionId);
    if (creditInfo.remaining <= 0) {
      res.status(429).json({
        error: 'Daily free AI generation limit reached (5/5). Credits reset at 00:00 UTC.',
        credits: creditInfo,
      });
      return;
    }

    const { filtered, replacedCount } = sanitizePrompt(rawPrompt);
    const enhancedPrompt = req.body?.rawPrompt === true ? filtered : `${filtered}${ULTRA_ENHANCE_SUFFIX}`;

    // 1. Try Gemini image generation first if a valid API key is attached
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== 'MY_GEMINI_API_KEY') {
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const interaction = await ai.interactions.create({
          model: 'gemini-3.1-flash-lite-image',
          input: enhancedPrompt,
          response_format: {
            type: 'image',
            aspect_ratio: '1:1',
          },
          store: false,
        });
        const img = interaction.output_image;
        if (img?.data) {
          consumeCredit(sessionId);
          const updatedCredits = getCreditsRemaining(sessionId);
          const mimeType = img.mime_type || 'image/png';
          res.json({
            imageDataUrl: `data:${mimeType};base64,${img.data}`,
            filteredPrompt: filtered,
            enhancedPrompt,
            provider: 'gemini',
            copyrightFilterApplied: replacedCount > 0,
            credits: updatedCredits,
          });
          return;
        }
      } catch (gemErr: unknown) {
        const msg = gemErr instanceof Error ? gemErr.message : '';
        console.warn('Gemini image generation unavailable, switching to free backend generator:', msg.slice(0, 140));
      }
    }

    // 2. Primary FREE backend generator (Pollinations.ai — no API key required)
    const pollResult = await generateWithPollinations(enhancedPrompt);
    if (pollResult.ok) {
      consumeCredit(sessionId);
      const updatedCredits = getCreditsRemaining(sessionId);
      res.json({
        imageDataUrl: pollResult.imageDataUrl,
        filteredPrompt: filtered,
        enhancedPrompt,
        provider: pollResult.provider,
        copyrightFilterApplied: replacedCount > 0,
        credits: updatedCredits,
      });
      return;
    }

    // 3. Secondary FREE backend generator (AI Horde community network — anonymous key)
    const hordeResult = await generateWithAiHorde(enhancedPrompt);
    if (hordeResult.ok) {
      consumeCredit(sessionId);
      const updatedCredits = getCreditsRemaining(sessionId);
      res.json({
        imageDataUrl: hordeResult.imageDataUrl,
        filteredPrompt: filtered,
        enhancedPrompt,
        provider: hordeResult.provider,
        copyrightFilterApplied: replacedCount > 0,
        credits: updatedCredits,
      });
      return;
    }

    const waitHint = pollResult.retryAfterSec
      ? ` Please wait ~${pollResult.retryAfterSec}s and click Generate again.`
      : ' Please try again in a moment.';
    res.status(429).json({
      error: `Free image generator is cooling down right now.${waitHint}`,
      credits: creditInfo,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected generation error.';
    res.status(500).json({ error: message });
  }
});

// Optional Server-Side Tripo H3.5 3D Model API Hook (requires TRIPO_API_KEY secret)
app.get('/api/tripo/status', (_req: Request, res: Response) => {
  res.json({ configured: Boolean(process.env.TRIPO_API_KEY?.trim()) });
});

app.post('/api/tripo/generate', async (req: Request, res: Response) => {
  const apiKey = process.env.TRIPO_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      error:
        'TRIPO_API_KEY is not configured. Export a .glb from Tripo Studio (free tier) and click Import .GLB in the 3D viewer.',
    });
    return;
  }

  const prompt = String(req.body?.prompt || '').trim();
  if (prompt.length < 3 || prompt.length > 500) {
    res.status(400).json({ error: 'Provide a prompt between 3 and 500 characters.' });
    return;
  }

  try {
    const resp = await fetch('https://api.tripo3d.ai/v3/generation/text-to-model', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: 'v3.5-20261108', prompt }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      res.status(resp.status).json({ error: data?.message || 'Tripo H3.5 request failed.' });
      return;
    }
    res.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Could not reach Tripo H3.5 API.';
    res.status(502).json({ error: message });
  }
});

// Create Payment Order
app.post('/api/payments/create-order', (req: Request, res: Response) => {
  const rawTotal = Number(req.body?.total);
  const paymentMethod = String(req.body?.paymentMethod || 'upi');
  if (!Number.isFinite(rawTotal) || rawTotal <= 0 || rawTotal > 250000) {
    res.status(400).json({ error: 'Invalid order total.' });
    return;
  }

  const orderId = `AS-2026-${Math.floor(1000 + Math.random() * 9000)}`;
  const gatewayOrderId = `order_${crypto.randomBytes(6).toString('hex')}`;
  const mockPaymentId = `pay_${crypto.randomBytes(6).toString('hex')}`;

  pendingPayments.set(orderId, {
    gatewayOrderId,
    expectedTotal: Math.round(rawTotal),
    createdAt: Date.now(),
  });

  const expectedSignature =
    paymentMethod === 'cod'
      ? 'COD_VERIFIED'
      : crypto
          .createHmac('sha256', PAYMENT_SIGNING_SECRET)
          .update(`${gatewayOrderId}|${mockPaymentId}`)
          .digest('hex');

  res.json({
    orderId,
    gatewayOrderId,
    paymentId: mockPaymentId,
    signature: RAZORPAY_LIVE_MODE ? undefined : expectedSignature,
    mode: RAZORPAY_LIVE_MODE ? 'live' : 'test-sandbox',
    merchantUpi: process.env.RAZORPAY_MERCHANT_UPI || 'auraspace@icici',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
  });
});

// Verify Payment Signature, Save Private 300 DPI Print File to Admin Vault,
// and Return ONLY Sanitized Customer Order (zero printFileUrl exposed!)
app.post('/api/payments/verify', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const orderId = String(body.orderId || '');
    const gatewayOrderId = String(body.gatewayOrderId || '');
    const paymentId = String(body.paymentId || '');
    const signature = String(body.signature || '');
    const paymentMethod = String(body.paymentMethod || 'upi');

    const pending = pendingPayments.get(orderId);
    if (!pending || pending.gatewayOrderId !== gatewayOrderId) {
      res.status(400).json({ error: 'Order session not found or expired.' });
      return;
    }

    let verified = false;
    if (paymentMethod === 'cod') {
      verified = true;
    } else if (signature && paymentId) {
      const digest = crypto
        .createHmac('sha256', PAYMENT_SIGNING_SECRET)
        .update(`${gatewayOrderId}|${paymentId}`)
        .digest('hex');
      const a = Buffer.from(digest, 'utf8');
      const b = Buffer.from(signature, 'utf8');
      verified = a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!verified) {
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    const storedItems: StoredOrderItem[] = [];
    const privatePrintAssets: PrivatePrintAsset[] = [];

    rawItems.forEach((item: Record<string, unknown>, idx: number) => {
      const isCustom = Boolean(item?.isCustom);
      const customDesign = item?.customDesign as Record<string, unknown> | undefined;
      const settings = customDesign?.builderSettings as Record<string, unknown> | undefined;

      const garmentType = String(item?.garmentType || customDesign?.garmentType || 'tee');
      const color = String(item?.color || customDesign?.color || 'obsidian');
      const size = String(item?.size || 'L');
      const gsm = Number(item?.gsm || customDesign?.gsm || 240);
      const placement = String(
        customDesign?.zone || item?.printPlacement || 'front'
      );
      const previewUrl =
        typeof customDesign?.mockupPreviewDataUrl === 'string' &&
        customDesign.mockupPreviewDataUrl.startsWith('data:image/')
          ? customDesign.mockupPreviewDataUrl
          : typeof item?.image === 'string'
          ? item.image
          : '';

      const specs: PrintSpecs | undefined = isCustom
        ? {
            garmentType,
            color,
            size,
            gsm,
            placement,
            scale: Number(settings?.scale ?? 100),
            contrast: Number(settings?.contrast ?? 100),
            brightness: Number(settings?.brightness ?? 100),
            opacity: Number(settings?.opacity ?? 100),
            widthIn: Number(customDesign?.widthIn ?? 11.5),
            heightIn: Number(customDesign?.heightIn ?? 14),
            sourcePrompt:
              typeof customDesign?.sourcePrompt === 'string'
                ? customDesign.sourcePrompt.slice(0, 300)
                : undefined,
          }
        : undefined;

      storedItems.push({
        name: String(item?.name || `Garment ${idx + 1}`).slice(0, 140),
        subtitle: typeof item?.subtitle === 'string' ? item.subtitle.slice(0, 140) : undefined,
        size,
        color,
        gsm,
        garmentType,
        unitPrice: Number(item?.unitPrice || 0),
        quantity: Math.max(1, Math.floor(Number(item?.quantity) || 1)),
        printPlacement: String(item?.printPlacement || 'front'),
        isCustom,
        // Keep only low-res mockup previewUrl for customer views
        previewUrl: previewUrl.slice(0, 450000),
        printSpecs: specs,
      });

      // Privately archive high-res 300 DPI PNG inside server-only vault directory
      if (isCustom && customDesign) {
        const rawPrintDataUrl =
          typeof customDesign.printReadyDataUrl === 'string'
            ? customDesign.printReadyDataUrl
            : '';
        if (rawPrintDataUrl.startsWith('data:image/')) {
          const saved = savePrivatePngFromDataUrl(orderId, idx, rawPrintDataUrl);
          if (saved && specs) {
            privatePrintAssets.push({
              itemIndex: idx,
              itemName: String(item?.name || `Custom Garment ${idx + 1}`).slice(0, 140),
              fileName: saved.fileName,
              mimeType: saved.mimeType,
              byteSize: saved.byteSize,
              specs,
            });
          }
        }
      }
    });

    const awbNumber = `SR-IN-${Math.floor(100000000 + Math.random() * 899999999)}`;
    const customer = body.customer ?? {};
    const totals = body.totals ?? {};

    const storedOrder: StoredOrder = {
      orderId,
      awbNumber,
      createdAt: new Date().toISOString(),
      customerName: String(customer.name || 'Guest Collector').slice(0, 80),
      email: String(customer.email || '').slice(0, 120),
      phone: String(customer.phone || '').slice(0, 20),
      address: String(customer.address || '').slice(0, 240),
      city: String(customer.city || '').slice(0, 60),
      state: String(customer.state || '').slice(0, 60),
      pincode: String(customer.pincode || '').slice(0, 12),
      paymentMethod,
      paymentReference: paymentMethod === 'cod' ? 'COD-PENDING' : paymentId,
      paymentVerified: true,
      status: privatePrintAssets.length > 0 ? 'In Print Lab' : 'Confirmed',
      subtotal: Number(totals.subtotal) || pending.expectedTotal,
      shippingFee: Number(totals.shippingFee) || 0,
      codFee: Number(totals.codFee) || 0,
      gstAmount: Number(totals.gstAmount) || 0,
      total: pending.expectedTotal,
      hasCustomItems: storedItems.some((i) => i.isCustom),
      items: storedItems,
      privatePrintAssets,
    };

    ordersStore.set(orderId, storedOrder);
    persistOrdersIndex();
    pendingPayments.delete(orderId);

    // CRITICAL: return strictly sanitized customer payload (NO printFileUrl or privatePrintAssets)
    res.json({ verified: true, order: toCustomerSafeOrder(storedOrder) });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Verification error.' });
  }
});

// Track Order (customer-safe — zero private print assets or full street address PII)
app.get('/api/orders/:orderId', (req: Request, res: Response) => {
  const id = String(req.params.orderId || '').trim().toUpperCase();
  const order = ordersStore.get(id);
  if (!order) {
    res.status(404).json({ error: `Order ${id} not found.` });
    return;
  }
  res.json({ order: toCustomerSafeOrder(order) });
});

// ── Admin-Only Fulfillment Dashboard Endpoints ──

app.get('/api/admin/status', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  const session = token ? adminSessions.get(token) : undefined;
  const authenticated = Boolean(session && Date.now() - session.createdAt <= ADMIN_SESSION_TTL_MS);
  res.json({
    configured: isAdminConfigured(),
    envManaged: getEnvAdminPin().length > 0,
    authenticated,
  });
});

// One-time first-run passcode setup (only allowed if ADMIN_PIN env is unset AND no hash claimed yet)
app.post('/api/admin/setup', (req: Request, res: Response) => {
  if (isAdminConfigured()) {
    res.status(409).json({ error: 'Admin passcode is already configured.' });
    return;
  }
  const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
  if (pin.length < 6 || pin.length > 64) {
    res.status(400).json({ error: 'Choose an admin passcode between 6 and 64 characters.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(pin, salt, 64).toString('hex');
  const record: StoredAdminAuth = {
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };
  fs.writeFileSync(ADMIN_AUTH_FILE, JSON.stringify(record), { mode: 0o600 });
  const token = issueAdminSessionToken();
  res.json({ ok: true, token });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  if (!isAdminConfigured()) {
    res.status(400).json({ error: 'Admin passcode is not set up yet.' });
    return;
  }
  const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
  if (!verifyPinConstantTime(pin)) {
    res.status(401).json({ error: 'Incorrect admin passcode.' });
    return;
  }
  const token = issueAdminSessionToken();
  res.json({ ok: true, token });
});

app.post('/api/admin/logout', (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  if (token) adminSessions.delete(token);
  res.json({ ok: true });
});

// List all paid orders (admin-only, includes shipping details & print specs)
app.get('/api/admin/orders', requireAdminAuth, (_req: Request, res: Response) => {
  const orders = Array.from(ordersStore.values())
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(toAdminOrder);
  res.json({ orders });
});

// Download private 300 DPI transparent PNG print file (admin-only)
app.get('/api/admin/orders/:orderId/print-file/:index', requireAdminAuth, (req: Request, res: Response) => {
  const orderId = String(req.params.orderId || '').trim().toUpperCase();
  const idx = Number(req.params.index);
  if (!Number.isInteger(idx) || idx < 0) {
    res.status(400).json({ error: 'Invalid item index.' });
    return;
  }
  const order = ordersStore.get(orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const asset = order.privatePrintAssets.find((a) => a.itemIndex === idx);
  if (!asset) {
    res.status(404).json({ error: 'Print-ready file not found for this item.' });
    return;
  }
  const resolved = resolveVaultFile(asset.fileName);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Stored print file missing from vault.' });
    return;
  }
  res.setHeader('Content-Type', asset.mimeType || 'image/png');
  res.setHeader('Content-Disposition', `attachment; filename="${asset.fileName}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(resolved);
});

// Update order fulfillment status (admin-only)
app.patch('/api/admin/orders/:orderId/status', requireAdminAuth, (req: Request, res: Response) => {
  const orderId = String(req.params.orderId || '').trim().toUpperCase();
  const status = String(req.body?.status || '') as OrderStatus;
  if (!VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  const order = ordersStore.get(orderId);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  order.status = status;
  persistOrdersIndex();
  res.json({ ok: true, order: toAdminOrder(order) });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AURA SPACE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AURA SPACE server:', err);
  process.exit(1);
});
