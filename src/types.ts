export type RoutePage =
  | 'home'
  | 'shop'
  | 'closet'
  | 'design-lab'
  | 'custom-lab'
  | 'story'
  | 'track'
  | 'admin-orders'
  | 'admin';

export type StoreTab = 'mens' | 'kids' | 'womens' | 'custom';
export type GarmentType =
  | 'tee'
  | 'hoodie'
  | 'jacket'
  | 'cropped-tee'
  | 'baby-tee'
  | 'cropped-hoodie';
export type Audience = 'mens' | 'kids' | 'womens';

export type DropId = 'iron-and-ink' | 'eternal-echo';
export type ProductCategory = 'cars' | 'anime' | 'mythology';
export type GarmentFit = 'regular200' | 'oversized240' | 'heavyweight260';
export type GarmentColor = 'obsidian' | 'charcoal' | 'bone' | 'olive' | 'navy';
export type PrintZone = 'left-chest' | 'front-center' | 'oversized-back' | 'sleeve';
export type ShirtSize = 'S' | 'M' | 'L' | 'XL' | 'XXL';
export type LightingPreset = 'warm-mansion' | 'midnight-neon' | 'studio-daylight';
export type CameraPreset = 'overview' | 'front' | 'back' | 'mirror';
export type ArtworkLayout =
  | 'full-bleed-back'
  | 'asym-chest-shoulder'
  | 'sleeve-seam-wrap'
  | 'editorial-spine';

export type ArtworkMotif =
  | 'jdm-twin-turbo'
  | 'muscle-69'
  | 'bavaria-drift'
  | 'v12-wedge'
  | 'swedish-hyper'
  | 'armored-suv'
  | 'quad-taillight'
  | 'flat-six-gt'
  | 'quad-exhaust'
  | 'retro-87-wedge'
  | 'masked-shinobi'
  | 'golden-lightning'
  | 'wave-strawhat'
  | 'elemental-mascot'
  | 'katana-ronin'
  | 'dark-handsign'
  | 'cyber-mecha'
  | 'shadow-giant'
  | 'karna'
  | 'hanuman'
  | 'arjuna'
  | 'krishna'
  | 'rama'
  | 'narasimha'
  | 'shiva'
  | 'kali-durga'
  | 'garuda'
  | 'abhimanyu'
  | 'parashurama';

export interface PrintZoneBounds {
  top: string;
  left: string;
  width: string;
  height: string;
}

export interface ProductVariation {
  id: string;
  variationName: string;
  isDefault?: boolean;
  frontArtwork?: string;
  backArtwork?: string;
  printPlacement: 'front' | 'back';
  printZoneBounds: PrintZoneBounds;
  price: number;
  cut: string;
  layoutStyle: ArtworkLayout;
  gsm: 180 | 200 | 220 | 240 | 260 | 320 | 360 | 380 | 400 | 420 | 440;
  stockLeft: number;
  sizeAvailability: Record<ShirtSize, boolean>;
  accentHex: string;
  secondaryHex: string;
  motif: ArtworkMotif;
  heroImage?: string;
  isIsolatedGraphic?: boolean;
  tintFilter?: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  dropId: DropId;
  dropLabel: string;
  category: ProductCategory;
  categoryLabel: string;
  audience: Audience;
  garmentType: GarmentType;
  gsm: 180 | 200 | 220 | 240 | 260 | 320 | 360 | 380 | 400 | 420 | 440;
  fit: string;
  baseColor: GarmentColor;
  printPlacement: 'front' | 'back';
  layoutStyle: ArtworkLayout;
  layoutLabel: string;
  price: number;
  editionSize: number;
  remaining: number;
  accentHex: string;
  secondaryHex: string;
  motif: ArtworkMotif;
  heroImage?: string;
  isIsolatedGraphic?: boolean;
  description: string;
  fabricNotes: string;
  featured?: boolean;
  quoteTitle?: string;
  quoteSubtitle?: string;
  accentColor?: string;
  variations: ProductVariation[];
}

export interface CustomDesignPayload {
  id: string;
  name: string;
  garmentType?: GarmentType;
  fit: GarmentFit;
  gsm: 180 | 200 | 220 | 240 | 260 | 320 | 360 | 380 | 400 | 420 | 440;
  color: GarmentColor;
  zone: PrintZone;
  widthIn: number;
  heightIn: number;
  /** Flattened low-resolution mockup shown on customer Bag & Order Confirmation */
  mockupPreviewDataUrl: string;
  /** High-resolution 300 DPI transparent PNG — sent privately to server vault, never shown back to customer */
  printReadyDataUrl: string;
  sourcePrompt?: string;
  rightsConfirmed: boolean;
  builderSettings?: {
    scale: number;
    contrast: number;
    brightness: number;
    opacity: number;
    frontArtwork?: string;
    backArtwork?: string;
    zonePreset?: string;
  };
}

export interface CartItem {
  cartId: string;
  productId: string;
  variationId?: string;
  variationName?: string;
  garmentType?: GarmentType;
  name: string;
  subtitle: string;
  size: ShirtSize;
  color: GarmentColor;
  gsm: 180 | 200 | 220 | 240 | 260 | 320 | 360 | 380 | 400 | 420 | 440;
  unitPrice: number;
  quantity: number;
  image?: string;
  motif?: ArtworkMotif;
  printPlacement: 'front' | 'back';
  isCustom?: boolean;
  customDesign?: CustomDesignPayload;
}

export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'cod';
export type UpiApp = 'gpay' | 'phonepe' | 'paytm' | 'manual';

export interface CustomerOrderItem {
  sku?: string;
  name: string;
  subtitle?: string;
  size: string;
  color: string;
  gsm: number;
  garmentType?: string;
  unitPrice: number;
  quantity: number;
  printPlacement?: string;
  isCustom?: boolean;
  previewUrl?: string;
  blankCost?: number;
  printCost?: number;
  unitCostTotal?: number;
}

/** Strictly sanitized customer-facing order record — zero printFileUrl or raw PNG links */
export interface OrderRecord {
  orderId: string;
  awbNumber: string;
  createdAt: string;
  customerName: string;
  email?: string;
  phone?: string;
  address?: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  paymentVerified: boolean;
  status: 'Confirmed' | 'In Print Lab' | 'Quality Check' | 'Dispatched' | 'Delivered';
  subtotal: number;
  shippingFee: number;
  codFee: number;
  gstAmount: number;
  total: number;
  blankCostTotal?: number;
  printCostTotal?: number;
  productionCostTotal?: number;
  hasCustomItems?: boolean;
  items: CustomerOrderItem[];
}

export interface AdminPrintAsset {
  itemIndex: number;
  itemName: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  specs: {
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
  };
  downloadEndpoint: string;
}

export interface AdminOrderRecord extends OrderRecord {
  email: string;
  phone: string;
  address: string;
  printAssets: AdminPrintAsset[];
}

export interface EquippedClosetDesign {
  id: string;
  name: string;
  variationId?: string;
  variationName?: string;
  gsm: number;
  color: GarmentColor;
  placement: 'front' | 'back';
  layoutStyle?: ArtworkLayout;
  printZoneBounds?: PrintZoneBounds;
  frontArtworkUrl?: string;
  backArtworkUrl?: string;
  isIsolatedGraphic?: boolean;
  tintFilter?: string;
  price: number;
  motif?: ArtworkMotif;
  customDataUrl?: string;
  productId?: string;
  isCustom?: boolean;
}

export const GARMENT_COLOR_HEX: Record<GarmentColor, { label: string; hex: string; clothHex: string; textHint: string }> = {
  obsidian: { label: 'Obsidian Black', hex: '#0D0D0F', clothHex: '#151518', textHint: '#F4F1EA' },
  charcoal: { label: 'Vintage Charcoal', hex: '#28282E', clothHex: '#2E2F36', textHint: '#F4F1EA' },
  bone: { label: 'Off-White', hex: '#E8E3D9', clothHex: '#DFD9CD', textHint: '#111113' },
  olive: { label: 'Olive', hex: '#3B4333', clothHex: '#434C3A', textHint: '#F4F1EA' },
  navy: { label: 'Navy', hex: '#172133', clothHex: '#1D2940', textHint: '#F4F1EA' },
};
