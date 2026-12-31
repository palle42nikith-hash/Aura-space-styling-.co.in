import { PRICING_CONFIG } from '../config/pricing';
import { CustomerOrderItem, GARMENT_COLOR_HEX, OrderRecord } from '../types';
import { PRODUCTS } from './catalog';

export const BLANK_COST_RANGE = { min: 350, max: 450 };
export const PRINT_COST_RANGE = { min: 250, max: 400 };

/**
 * Estimates blank tee cost (INR 350–450) and print cost (INR 250–400) per item
 * when explicit unit cost figures aren't attached to an incoming checkout item.
 */
export function getItemProductionCosts(item: CustomerOrderItem): {
  blankCost: number;
  printCost: number;
  totalCost: number;
} {
  const blank =
    typeof item.blankCost === 'number'
      ? item.blankCost
      : item.gsm >= 260
      ? 435
      : item.gsm >= 240
      ? 390
      : 360;
  const print =
    typeof item.printCost === 'number'
      ? item.printCost
      : item.printPlacement === 'back'
      ? 375
      : 295;
  const qty = Math.max(1, item.quantity || 1);
  return {
    blankCost: blank * qty,
    printCost: print * qty,
    totalCost: (blank + print) * qty,
  };
}

export function getOrderProductionSummary(order: OrderRecord): {
  blankCost: number;
  printCost: number;
  totalCost: number;
  netProfit: number;
} {
  const blankCost =
    typeof order.blankCostTotal === 'number'
      ? order.blankCostTotal
      : order.items.reduce((sum, it) => sum + getItemProductionCosts(it).blankCost, 0);
  const printCost =
    typeof order.printCostTotal === 'number'
      ? order.printCostTotal
      : order.items.reduce((sum, it) => sum + getItemProductionCosts(it).printCost, 0);
  const totalCost =
    typeof order.productionCostTotal === 'number'
      ? order.productionCostTotal
      : blankCost + printCost;
  const netProfit = order.subtotal - totalCost;
  return { blankCost, printCost, totalCost, netProfit };
}

// Per-SKU unit blank (₹350–₹450) and printing (₹250–₹400) costs for our 10 distinct car tees
const CAR_TEE_COST_MAP: Record<string, { blankCost: number; printCost: number }> = {
  'ii-car-01': { blankCost: 440, printCost: 380 }, // 260 GSM Obsidian · Back full-bleed JDM + front quote
  'ii-car-02': { blankCost: 380, printCost: 300 }, // 240 GSM Obsidian · Front + back quote
  'ii-car-03': { blankCost: 400, printCost: 290 }, // 240 GSM Vintage Charcoal · Front + back quote
  'ii-car-04': { blankCost: 445, printCost: 390 }, // 260 GSM Obsidian · Back full-bleed V12 + front quote
  'ii-car-05': { blankCost: 450, printCost: 385 }, // 260 GSM Obsidian · Back Swedish Hypercar + front quote
  'ii-car-06': { blankCost: 395, printCost: 280 }, // 240 GSM Vintage Charcoal · Front 4x4 SUV + back quote
  'ii-car-07': { blankCost: 435, printCost: 375 }, // 260 GSM Obsidian · Back Godzilla Taillights + front quote
  'ii-car-08': { blankCost: 390, printCost: 310 }, // 240 GSM Off-White · Front Flat-Six + back quote
  'ii-car-09': { blankCost: 385, printCost: 365 }, // 240 GSM Obsidian · Back Quad Exhaust + front quote
  'ii-car-10': { blankCost: 375, printCost: 295 }, // 240 GSM Obsidian · Front Retro '87 + back quote
};

const TEN_CAR_TEES = PRODUCTS.filter(
  (p) => p.audience === 'mens' && p.category === 'cars' && p.garmentType === 'tee'
).slice(0, 10);

const SOHAN_GOUD_ITEMS: CustomerOrderItem[] = TEN_CAR_TEES.map((product) => {
  const costs = CAR_TEE_COST_MAP[product.id] || { blankCost: 400, printCost: 320 };
  const colorLabel = GARMENT_COLOR_HEX[product.baseColor]?.label || product.baseColor;
  return {
    sku: product.sku,
    name: product.name,
    subtitle: `${product.sku} · ${product.gsm} GSM · ${product.printPlacement === 'back' ? 'Back Art + Front Quote' : 'Front Art + Back Quote'}`,
    size: 'L',
    color: colorLabel,
    gsm: product.gsm,
    garmentType: 'tee',
    unitPrice: product.price,
    quantity: 1,
    printPlacement: product.printPlacement,
    blankCost: costs.blankCost,
    printCost: costs.printCost,
    unitCostTotal: costs.blankCost + costs.printCost,
  };
});

const SOHAN_SUBTOTAL = SOHAN_GOUD_ITEMS.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
const SOHAN_GST = Math.round((SOHAN_SUBTOTAL * PRICING_CONFIG.gstRatePercent) / 100);
const SOHAN_BLANK_COST = SOHAN_GOUD_ITEMS.reduce((s, i) => s + (i.blankCost || 0) * i.quantity, 0);
const SOHAN_PRINT_COST = SOHAN_GOUD_ITEMS.reduce((s, i) => s + (i.printCost || 0) * i.quantity, 0);

export const SOHAN_GOUD_ORDER: OrderRecord = {
  orderId: 'AS-2026-9010',
  awbNumber: 'SR-IN-901044821',
  createdAt: '2026-12-31 02:15',
  customerName: 'Sohan Goud',
  phone: '961805255',
  address: 'Sai Krupa Residency, Street No. 6, Habsiguda',
  city: 'Hyderabad',
  state: 'Telangana',
  pincode: '500007',
  paymentMethod: 'upi',
  paymentReference: 'PAID-UPI-SOHAN-9010',
  paymentVerified: true,
  status: 'In Print Lab',
  subtotal: SOHAN_SUBTOTAL,
  shippingFee: 0,
  codFee: 0,
  gstAmount: SOHAN_GST,
  total: SOHAN_SUBTOTAL + SOHAN_GST,
  blankCostTotal: SOHAN_BLANK_COST,
  printCostTotal: SOHAN_PRINT_COST,
  productionCostTotal: SOHAN_BLANK_COST + SOHAN_PRINT_COST,
  items: SOHAN_GOUD_ITEMS,
};

export const SEED_ADMIN_ORDERS: OrderRecord[] = [
  SOHAN_GOUD_ORDER,
  {
    orderId: 'AS-88291',
    awbNumber: 'AWB-99382104',
    createdAt: '2026-12-30 14:22',
    customerName: 'Aarav Sharma',
    email: 'aarav@example.com',
    phone: '+91 98765 43210',
    address: '42 Marine Drive, Colaba',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    paymentMethod: 'upi',
    paymentReference: 'UPI-REF-8839201',
    paymentVerified: true,
    status: 'In Print Lab',
    subtotal: 2499,
    shippingFee: 0,
    codFee: 0,
    gstAmount: 125,
    total: 2624,
    blankCostTotal: 430,
    printCostTotal: 320,
    productionCostTotal: 750,
    items: [
      {
        sku: 'EE-MYT-01',
        name: 'Bhagavad Gita — Cosmic Duty Tee',
        subtitle: 'Front Graphic · 260 GSM',
        size: 'L',
        color: 'Obsidian Black',
        gsm: 260,
        garmentType: 'tee',
        unitPrice: 2499,
        quantity: 1,
        printPlacement: 'front',
        blankCost: 430,
        printCost: 320,
        unitCostTotal: 750,
      },
    ],
  },
  {
    orderId: 'AS-88292',
    awbNumber: 'AWB-99382105',
    createdAt: '2026-12-30 16:45',
    customerName: 'Rohan Mehta',
    email: 'rohan@example.com',
    phone: '+91 91234 56789',
    address: '7th Avenue, Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    pincode: '560038',
    paymentMethod: 'card',
    paymentReference: 'CARD-TXN-49201',
    paymentVerified: true,
    status: 'Confirmed',
    subtotal: 2899,
    shippingFee: 0,
    codFee: 0,
    gstAmount: 145,
    total: 3044,
    blankCostTotal: 450,
    printCostTotal: 380,
    productionCostTotal: 830,
    items: [
      {
        sku: 'M-HD-02',
        name: 'JDM Skyline R34 — Midnight Drift Hoodie',
        subtitle: 'Back Graphic · 380 GSM',
        size: 'XL',
        color: 'Vintage Charcoal',
        gsm: 380,
        garmentType: 'hoodie',
        unitPrice: 2899,
        quantity: 1,
        printPlacement: 'back',
        blankCost: 450,
        printCost: 380,
        unitCostTotal: 830,
      },
    ],
  },
];
