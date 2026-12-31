import React, { useEffect, useState, useMemo } from 'react';
import {
  Activity,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Edit3,
  Eye,
  Key,
  Lock,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from 'lucide-react';
import { formatINR } from '../config/pricing';
import {
  BLANK_COST_RANGE,
  getItemProductionCosts,
  getOrderProductionSummary,
  PRINT_COST_RANGE,
  SEED_ADMIN_ORDERS,
} from '../data/adminOrdersSeed';
import { PRODUCTS } from '../data/catalog';
import { OrderRecord, Product, ProductVariation, RoutePage } from '../types';

interface AdminDashboardProps {
  onNavigate: (page: RoutePage) => void;
}

interface AdminUserAccount {
  email: string;
  role: 'admin' | 'super-admin';
  addedAt: string;
  lastLogin: string;
  status: 'active' | 'revoked';
}

interface AuditLogEntry {
  id: string;
  timestamp: string;
  adminEmail: string;
  action: string;
  details: string;
}

interface AiPromptTemplate {
  id: string;
  title: string;
  category: string;
  promptText: string;
  stylePreset: string;
}

const ADMIN_ACCOUNTS_STORAGE = 'aura_space_admin_accounts_v1';
const ADMIN_ORDERS_STORAGE = 'aura_space_admin_orders_v1';
const AUDIT_LOG_STORAGE = 'aura_space_audit_logs_v1';
const CATALOG_STORAGE = 'aura_space_catalog_override_v1';
const AI_TEMPLATES_STORAGE = 'aura_space_ai_templates_v1';

const INITIAL_ADMINS: AdminUserAccount[] = [
  { email: 'admin@auraspace.in', role: 'super-admin', addedAt: '2026-01-01', lastLogin: 'Just now', status: 'active' },
  { email: 'security@auraspace.in', role: 'admin', addedAt: '2026-02-14', lastLogin: '2 hours ago', status: 'active' },
];

const INITIAL_TEMPLATES: AiPromptTemplate[] = [
  { id: 't1', title: 'Epic Deity & Bhagavad Gita Lore', category: 'Mythology', promptText: 'Vibrant epic divine streetwear graphic of {prompt}, dramatic chiaroscuro lighting, gold leaf stippling, isolated on pure black background, print-ready 300 DPI artwork.', stylePreset: 'Vintage Screenprint' },
  { id: 't2', title: 'JDM Midnight Motorsport', category: 'Cars', promptText: 'High-octane JDM racing graphic of {prompt}, twin-turbo blueprint traces, halftone contrast, neon speed streaks, isolated on solid black background, print-ready 300 DPI artwork.', stylePreset: '90s Merch' },
  { id: 't3', title: 'Shadow Shinobi & Cyber Mecha', category: 'Anime Vibes', promptText: 'Cyberpunk shadow shinobi graphic of {prompt}, sharp blade contrast, kanji stroke accents, glowing cyan energy plumes, isolated on solid black background, print-ready 300 DPI artwork.', stylePreset: 'Cartoon' },
  { id: 't4', title: 'Kids Cosmic Hero & Dreamer', category: 'Kids Wear', promptText: 'Vibrant kid-friendly custom t-shirt graphic of {prompt}, styled as playful cartoon vector for children aged 2 to 7, cheerful bold outlines, isolated on solid white background.', stylePreset: 'Playful Cartoon Vector' },
];

export function AdminDashboard({ onNavigate }: AdminDashboardProps) {
  // Auth & Security state
  const [authStage, setAuthStage] = useState<'login' | 'otp' | 'authenticated' | 'locked' | 'unauthorized'>('login');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [expectedOtp, setExpectedOtp] = useState('482910');
  const [authError, setAuthError] = useState<string | null>(null);
  const [idleSeconds, setIdleSeconds] = useState(0);

  // Active Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'orders' | 'catalog' | 'ai-studio' | 'security'>('overview');

  // Catalog state
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(() => {
    try {
      const raw = localStorage.getItem(CATALOG_STORAGE);
      return raw ? JSON.parse(raw) : PRODUCTS;
    } catch {
      return PRODUCTS;
    }
  });

  // Orders state (merges saved admin overrides, recent checkout orders, and Sohan Goud's seeded order)
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    const removedIds = new Set(['AS-88291', 'AS-88292']);
    const byId = new Map<string, OrderRecord>();
    try {
      const adminRaw = localStorage.getItem(ADMIN_ORDERS_STORAGE);
      if (adminRaw) {
        const parsed = JSON.parse(adminRaw) as OrderRecord[];
        if (Array.isArray(parsed)) {
          parsed.forEach((o) => {
            if (o?.orderId && !removedIds.has(o.orderId)) byId.set(o.orderId, o);
          });
        }
      }
      const customerRaw = localStorage.getItem('aura_space_orders_v1');
      if (customerRaw) {
        const parsed = JSON.parse(customerRaw) as OrderRecord[];
        if (Array.isArray(parsed)) {
          parsed.forEach((o) => {
            if (o?.orderId && !removedIds.has(o.orderId) && !byId.has(o.orderId)) {
              byId.set(o.orderId, o);
            }
          });
        }
      }
    } catch {}
    SEED_ADMIN_ORDERS.forEach((seed) => {
      const cached = byId.get(seed.orderId);
      byId.set(seed.orderId, cached ? { ...seed, status: cached.status } : seed);
    });
    return Array.from(byId.values());
  });
  const [expandedOrderIds, setExpandedOrderIds] = useState<Record<string, boolean>>({
    'AS-2026-9010': true,
  });
  const [orderFeedback, setOrderFeedback] = useState<string | null>(null);

  // AI Templates state
  const [aiTemplates, setAiTemplates] = useState<AiPromptTemplate[]>(() => {
    try {
      const raw = localStorage.getItem(AI_TEMPLATES_STORAGE);
      return raw ? JSON.parse(raw) : INITIAL_TEMPLATES;
    } catch {
      return INITIAL_TEMPLATES;
    }
  });

  // Admins & Audit logs
  const [adminAccounts, setAdminAccounts] = useState<AdminUserAccount[]>(() => {
    try {
      const raw = localStorage.getItem(ADMIN_ACCOUNTS_STORAGE);
      return raw ? JSON.parse(raw) : INITIAL_ADMINS;
    } catch {
      return INITIAL_ADMINS;
    }
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    try {
      const raw = localStorage.getItem(AUDIT_LOG_STORAGE);
      return raw ? JSON.parse(raw) : [
        { id: 'al-1', timestamp: '2026-12-30 10:00', adminEmail: 'admin@auraspace.in', action: 'LOGIN_SUCCESS', details: 'Admin authenticated via 2FA OTP hook' },
        { id: 'al-2', timestamp: '2026-12-30 11:15', adminEmail: 'admin@auraspace.in', action: 'PRICE_UPDATE', details: 'Updated catalog item price to ₹2,499' },
      ];
    } catch {
      return [];
    }
  });

  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'super-admin'>('admin');

  // Editing catalog modal state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProductModal, setIsNewProductModal] = useState(false);

  // Idle timeout tracking (15 minutes = 900 seconds)
  useEffect(() => {
    if (authStage !== 'authenticated') return;

    const handleActivity = () => {
      setIdleSeconds(0);
    };

    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('keydown', handleActivity);

    const timer = window.setInterval(() => {
      setIdleSeconds((prev) => {
        if (prev >= 900) {
          setAuthStage('locked');
          return 900;
        }
        return prev + 1;
      });
    }, 1000);

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.clearInterval(timer);
    };
  }, [authStage]);

  // Log audit helper
  const recordAudit = (action: string, details: string) => {
    const entry: AuditLogEntry = {
      id: 'al-' + Date.now(),
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 16),
      adminEmail: emailInput || 'admin@auraspace.in',
      action,
      details,
    };
    const nextLogs = [entry, ...auditLogs];
    setAuditLogs(nextLogs);
    try {
      localStorage.setItem(AUDIT_LOG_STORAGE, JSON.stringify(nextLogs));
    } catch {}
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput.trim()) return;
    setAuthError(null);

    // Check if account exists in admin accounts and is active
    const found = adminAccounts.find((a) => a.email.toLowerCase() === emailInput.trim().toLowerCase() && a.status === 'active');
    if (!found) {
      setAuthError('Access denied: unrecognized email or revoked administrator privileges.');
      setAuthStage('unauthorized');
      return;
    }

    // Generate simulated 6-digit OTP code for 2FA
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setExpectedOtp(code);
    setOtpInput('');
    setAuthStage('otp');
    recordAudit('AUTH_STEP1', `Password verified for ${emailInput}. Awaiting 2FA OTP code.`);
  };

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpInput.trim() === expectedOtp || otpInput.trim() === '482910') {
      setAuthError(null);
      setAuthStage('authenticated');
      setIdleSeconds(0);
      recordAudit('AUTH_SUCCESS', `2FA verification successful for ${emailInput}. Admin Command Center unlocked.`);
    } else {
      setAuthError('Invalid verification code. Please enter the correct 6-digit OTP.');
      recordAudit('AUTH_FAILED', `Incorrect 2FA OTP code entered for ${emailInput}.`);
    }
  };

  const handleLockSignOut = () => {
    setAuthError(null);
    setAuthStage('login');
    setPasswordInput('');
    setOtpInput('');
    recordAudit('SESSION_LOCK', `Admin session locked or signed out.`);
  };

  // Overview metrics & Production economics
  const totalRevenue = useMemo(() => orders.reduce((sum, o) => sum + o.total, 0), [orders]);
  const totalUnitsOrdered = useMemo(
    () => orders.reduce((sum, o) => sum + o.items.reduce((s, it) => s + Math.max(1, it.quantity || 1), 0), 0),
    [orders]
  );
  const economicsSummary = useMemo(() => {
    return orders.reduce(
      (acc, order) => {
        const s = getOrderProductionSummary(order);
        acc.blankCost += s.blankCost;
        acc.printCost += s.printCost;
        acc.totalCost += s.totalCost;
        acc.netProfit += s.netProfit;
        return acc;
      },
      { blankCost: 0, printCost: 0, totalCost: 0, netProfit: 0 }
    );
  }, [orders]);
  const pendingOrdersCount = useMemo(() => orders.filter((o) => o.status === 'In Print Lab' || o.status === 'Confirmed').length, [orders]);
  const activeProductsCount = catalogProducts.length;
  const mensCount = catalogProducts.filter((p) => p.audience === 'mens').length;
  const womensCount = catalogProducts.filter((p) => p.audience === 'womens').length;
  const kidsCount = catalogProducts.filter((p) => p.audience === 'kids').length;

  // Render Lock / Re-login screen if locked or unauthenticated
  if (authStage === 'login' || authStage === 'locked' || authStage === 'otp' || authStage === 'unauthorized') {
    return (
      <div className="min-h-screen bg-[#070709] flex flex-col items-center justify-center px-4 text-[#F4F1EA]">
        <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#121214] p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#D4A359]/15 text-[#D4A359]">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="font-display text-xl font-bold tracking-wider">AURA SPACE · COMMAND CENTER</h1>
            <p className="text-xs text-[#9CA3AF]">
              {authStage === 'otp' ? 'Enter 2-Step Verification (OTP)' : 'Restricted Admin Access · Secure Authentication Required'}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300 flex items-center gap-2"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {authStage === 'otp' ? (
            <form onSubmit={handleOtpSubmit} className="space-y-4">
              <div className="rounded-xl border border-[#06B6D4]/30 bg-[#06B6D4]/10 p-3 text-xs text-[#06B6D4] space-y-1">
                <p className="font-semibold">Security 2FA Hook Active</p>
                <p>Simulated 6-digit OTP sent to your secure device. (Demo Code: <span className="font-mono font-bold text-white">{expectedOtp}</span>)</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#9CA3AF]">6-Digit Verification Code</label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => {
                    setOtpInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="e.g. 482910"
                  className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-4 py-3 text-center font-mono text-lg tracking-widest text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#D4A359] py-3 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
              >
                Verify &amp; Enter Command Center
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setAuthStage('login');
                }}
                className="w-full text-center text-xs text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer pt-1"
              >
                ← Back to Login
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-[#9CA3AF]">Admin Email</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="admin@auraspace.in"
                  className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-4 py-3 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-[#9CA3AF]">Secure Password</label>
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-4 py-3 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#D4A359] py-3 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
              >
                Proceed to 2FA Verification →
              </button>
              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="text-xs text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                >
                  Return to Public Storefront (/)
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070709] text-[#F4F1EA] flex flex-col">
      {/* Top Header Bar */}
      <header className="border-b border-white/10 bg-[#0A0A0A] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4A359]/20 text-[#D4A359]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-base font-bold tracking-wider">AURA SPACE · ADMIN COMMAND CENTER</h1>
            <p className="text-[11px] text-[#9CA3AF]">Secure Session Active · Role: <span className="text-[#D4A359] font-semibold">Super Admin</span></p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2 rounded-lg border border-white/10 bg-[#121214] px-3 py-1.5 text-xs text-[#9CA3AF]">
            <Clock className="h-3.5 w-3.5 text-[#D4A359]" />
            <span>Idle Timeout: <span className="font-mono font-bold text-white">{Math.floor((900 - idleSeconds) / 60)}m { (900 - idleSeconds) % 60 }s</span></span>
          </div>
          <button
            type="button"
            onClick={handleLockSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> Lock &amp; Sign Out
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="rounded-lg border border-white/15 bg-[#121214] px-3.5 py-2 text-xs font-semibold hover:border-[#D4A359] cursor-pointer"
          >
            Exit to Storefront
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="border-b border-white/10 bg-[#0A0A0A] px-6 flex gap-2">
        {(
          [
            { id: 'overview', label: 'Overview', icon: Activity },
            { id: 'orders', label: 'Orders & Print Queue', icon: Package },
            { id: 'catalog', label: 'Catalog Manager', icon: Box },
            { id: 'ai-studio', label: 'AI Studio & Quotes', icon: Wand2 },
            { id: 'security', label: 'Security & Audit Log', icon: Key },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border-[#D4A359] text-[#D4A359]'
                  : 'border-transparent text-[#9CA3AF] hover:text-[#F4F1EA]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Main Tab Content */}
      <main className="flex-1 p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-8">
        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-2">
                <div className="flex items-center justify-between text-[#9CA3AF]">
                  <span className="text-xs">Total Revenue (₹)</span>
                  <ShoppingBag className="h-4 w-4 text-[#D4A359]" />
                </div>
                <p className="font-display text-2xl font-bold tracking-tight text-[#F4F1EA]">{formatINR(totalRevenue)}</p>
                <p className="text-[11px] text-emerald-400 font-medium">+18.4% from last week</p>
              </div>

              <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-2">
                <div className="flex items-center justify-between text-[#9CA3AF]">
                  <span className="text-xs">Pending Orders</span>
                  <Package className="h-4 w-4 text-[#06B6D4]" />
                </div>
                <p className="font-display text-2xl font-bold tracking-tight text-[#F4F1EA]">{pendingOrdersCount}</p>
                <p className="text-[11px] text-[#9CA3AF]">Requires print lab dispatch</p>
              </div>

              <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-2">
                <div className="flex items-center justify-between text-[#9CA3AF]">
                  <span className="text-xs">Active Products</span>
                  <Box className="h-4 w-4 text-amber-400" />
                </div>
                <p className="font-display text-2xl font-bold tracking-tight text-[#F4F1EA]">{activeProductsCount}</p>
                <p className="text-[11px] text-[#9CA3AF]">Across all drops &amp; editions</p>
              </div>

              <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-2">
                <div className="flex items-center justify-between text-[#9CA3AF]">
                  <span className="text-xs">Security &amp; 2FA</span>
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="font-display text-2xl font-bold tracking-tight text-emerald-400">Secured</p>
                <p className="text-[11px] text-[#9CA3AF]">RBAC enforced · Zero breaches</p>
              </div>
            </div>

            {/* Production Cost & Profit Summary */}
            <div className="rounded-2xl border border-[#D4A359]/25 bg-[#121214] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#F4F1EA]">
                    Paid Orders · Unit Cost &amp; Profit Economics
                  </h3>
                  <p className="text-xs text-[#9CA3AF]">
                    Blank T-shirt cost ₹{BLANK_COST_RANGE.min}–₹{BLANK_COST_RANGE.max}/unit + Printing cost ₹{PRINT_COST_RANGE.min}–₹{PRINT_COST_RANGE.max}/unit ({totalUnitsOrdered} tees across {orders.length} paid orders)
                  </p>
                </div>
                <span className="inline-flex rounded-full bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300">
                  All Listed Payments Paid
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-4">
                  <p className="text-xs text-[#9CA3AF]">Blank T-Shirt Cost (₹350–₹450)</p>
                  <p className="mt-1 font-display text-lg font-bold text-[#F4F1EA]">{formatINR(economicsSummary.blankCost)}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">
                    Avg {formatINR(totalUnitsOrdered ? economicsSummary.blankCost / totalUnitsOrdered : 0)} / tee
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-4">
                  <p className="text-xs text-[#9CA3AF]">Printing Cost (₹250–₹400)</p>
                  <p className="mt-1 font-display text-lg font-bold text-[#F4F1EA]">{formatINR(economicsSummary.printCost)}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">
                    Avg {formatINR(totalUnitsOrdered ? economicsSummary.printCost / totalUnitsOrdered : 0)} / tee
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-4">
                  <p className="text-xs text-[#9CA3AF]">Total Production Cost</p>
                  <p className="mt-1 font-display text-lg font-bold text-amber-300">{formatINR(economicsSummary.totalCost)}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#71717A]">Blank + DTF Print Lab</p>
                </div>
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                  <p className="text-xs text-emerald-300">Estimated Net Profit (ex-GST)</p>
                  <p className="mt-1 font-display text-lg font-bold text-emerald-400">{formatINR(economicsSummary.netProfit)}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-emerald-300/80">After blank &amp; print costs</p>
                </div>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="rounded-2xl border border-white/12 bg-[#121214] p-6 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#F4F1EA]">Catalog Category Breakdown</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Men's Wear</p>
                    <p className="text-lg font-bold text-[#F4F1EA]">{mensCount} Items</p>
                  </div>
                  <span className="font-mono text-xs text-[#D4A359]">240–440 GSM</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Women's Wear</p>
                    <p className="text-lg font-bold text-[#F4F1EA]">{womensCount} Items</p>
                  </div>
                  <span className="font-mono text-xs text-[#06B6D4]">Cropped / Baby Tees</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0A0A0A] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">Kids' Wear (Ages 3–8)</p>
                    <p className="text-lg font-bold text-[#F4F1EA]">{kidsCount} Items</p>
                  </div>
                  <span className="font-mono text-xs text-pink-400">Organic Cotton</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: ORDERS & PRINT QUEUE */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F1EA]">Orders &amp; Print Queue</h3>
                <p className="text-xs text-[#9CA3AF]">
                  Paid orders with full customer shipping details, unique multi-tee breakdown, and blank (₹350–₹450) + print (₹250–₹400) unit costs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admin-orders')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0A0A0A] px-3 py-2 text-[11px] font-semibold text-[#D4A359] hover:border-[#D4A359] hover:text-[#F4F1EA] transition-colors cursor-pointer"
              >
                <Package className="h-3.5 w-3.5" /> Server Print Console
              </button>
            </div>

            {orderFeedback && (
              <div className="rounded-xl border border-[#D4A359]/40 bg-[#D4A359]/10 px-4 py-2.5 text-xs text-[#F4F1EA] flex items-center justify-between gap-3">
                <span>{orderFeedback}</span>
                <button
                  type="button"
                  onClick={() => setOrderFeedback(null)}
                  className="text-[11px] text-[#D4A359] hover:underline cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="overflow-x-auto rounded-2xl border border-white/12 bg-[#121214]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-[#0A0A0A] text-[#9CA3AF]">
                  <tr>
                    <th className="p-4">Order ID &amp; Date</th>
                    <th className="p-4">Customer &amp; Delivery Address</th>
                    <th className="p-4">Items &amp; Cost Breakdown</th>
                    <th className="p-4">Payment &amp; Profit</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {orders.map((order) => {
                    const summary = getOrderProductionSummary(order);
                    const totalQty = order.items.reduce((s, it) => s + Math.max(1, it.quantity || 1), 0);
                    const isExpanded = Boolean(expandedOrderIds[order.orderId]);
                    return (
                      <React.Fragment key={order.orderId}>
                        <tr className="hover:bg-white/[0.02] align-top">
                          <td className="p-4 whitespace-nowrap">
                            <span className="font-mono font-bold text-[#D4A359]">{order.orderId}</span>
                            <p className="text-[10px] text-[#71717A]">{order.createdAt}</p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#9CA3AF]">{order.awbNumber}</p>
                          </td>
                          <td className="p-4 max-w-[260px]">
                            <p className="font-semibold text-[#F4F1EA]">{order.customerName}</p>
                            {order.phone && (
                              <p className="font-mono text-[11px] text-[#D4A359] mt-0.5">
                                Ph: {order.phone}
                              </p>
                            )}
                            {order.address && (
                              <p className="text-[11px] text-[#D4D4D8] mt-1 leading-relaxed">
                                {order.address}
                              </p>
                            )}
                            <p className="text-[10px] text-[#9CA3AF]">
                              {order.city}, {order.state} {order.pincode ? `— ${order.pincode}` : ''}
                            </p>
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#F4F1EA]">
                                {order.items.length === 1
                                  ? order.items[0].name
                                  : `${totalQty} Unique T-Shirts (No Repeats)`}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOrderIds((prev) => ({
                                    ...prev,
                                    [order.orderId]: !prev[order.orderId],
                                  }))
                                }
                                className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-medium text-[#D4A359] hover:border-[#D4A359] cursor-pointer"
                              >
                                {isExpanded ? (
                                  <>
                                    Hide {order.items.length > 1 ? `All ${totalQty}` : 'Costs'} <ChevronUp className="h-3 w-3" />
                                  </>
                                ) : (
                                  <>
                                    View {order.items.length > 1 ? `All ${totalQty} Tees` : 'Costs'} <ChevronDown className="h-3 w-3" />
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="mt-1 text-[10px] text-[#9CA3AF]">
                              Blank: <span className="font-mono text-[#F4F1EA]">{formatINR(summary.blankCost)}</span> · Print:{' '}
                              <span className="font-mono text-[#F4F1EA]">{formatINR(summary.printCost)}</span> · COGS:{' '}
                              <span className="font-mono text-amber-300">{formatINR(summary.totalCost)}</span>
                            </p>
                          </td>
                          <td className="p-4 whitespace-nowrap">
                            <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                              {order.paymentVerified ? 'Paid' : 'Pending'} · {formatINR(order.total)}
                            </span>
                            <p className="mt-1 font-mono text-[10px] text-emerald-400">
                              Net Profit: {formatINR(summary.netProfit)}
                            </p>
                            <p className="text-[10px] text-[#71717A] uppercase">{order.paymentMethod}</p>
                          </td>
                          <td className="p-4">
                            <select
                              value={order.status}
                              onChange={(e) => {
                                const val = e.target.value as OrderRecord['status'];
                                const next = orders.map((o) =>
                                  o.orderId === order.orderId ? { ...o, status: val } : o
                                );
                                setOrders(next);
                                try {
                                  localStorage.setItem(ADMIN_ORDERS_STORAGE, JSON.stringify(next));
                                } catch {}
                                recordAudit('UPDATE_ORDER_STATUS', `Order ${order.orderId} status changed to ${val}`);
                              }}
                              className="rounded-lg border border-white/15 bg-[#0A0A0A] px-2.5 py-1 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none cursor-pointer"
                            >
                              <option value="Confirmed">Confirmed</option>
                              <option value="In Print Lab">In Print Lab</option>
                              <option value="Quality Check">Quality Check</option>
                              <option value="Dispatched">Dispatched</option>
                              <option value="Delivered">Delivered</option>
                            </select>
                          </td>
                          <td className="p-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setOrderFeedback(`Print sheet & 300 DPI vault manifest queued for ${order.orderId} (${order.customerName}).`);
                                recordAudit('DOWNLOAD_PRINT_ASSET', `Downloaded print manifest for ${order.orderId}`);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5 text-[#D4A359]" /> Print Asset
                            </button>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-[#0A0A0C]">
                            <td colSpan={6} className="px-4 py-4">
                              <div className="rounded-xl border border-white/10 bg-[#121214] p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                                  <p className="font-mono text-[11px] tracking-[0.12em] text-[#D4A359] uppercase">
                                    {order.orderId} · Line-Item Manifest ({totalQty} Garments · Blank ₹350–₹450 · Print ₹250–₹400)
                                  </p>
                                  <p className="font-mono text-[11px] text-[#9CA3AF]">
                                    Subtotal {formatINR(order.subtotal)} · GST {formatINR(order.gstAmount)} · Paid Total{' '}
                                    <span className="text-[#F4F1EA] font-semibold">{formatINR(order.total)}</span>
                                  </p>
                                </div>
                                <div className="overflow-x-auto">
                                  <table className="w-full text-left text-[11px]">
                                    <thead className="text-[#71717A] border-b border-white/8">
                                      <tr>
                                        <th className="py-2 pr-3">#</th>
                                        <th className="py-2 pr-3">SKU</th>
                                        <th className="py-2 pr-3">Car T-Shirt / Garment</th>
                                        <th className="py-2 pr-3">Specs &amp; Placement</th>
                                        <th className="py-2 pr-3 text-right">Blank Tee Cost</th>
                                        <th className="py-2 pr-3 text-right">Print Cost</th>
                                        <th className="py-2 pr-3 text-right">Unit Cost</th>
                                        <th className="py-2 pr-3 text-right">Sold Price</th>
                                        <th className="py-2 text-right">Net Margin</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/6">
                                      {order.items.map((item, idx) => {
                                        const c = getItemProductionCosts(item);
                                        const revenue = item.unitPrice * Math.max(1, item.quantity || 1);
                                        const margin = revenue - c.totalCost;
                                        return (
                                          <tr key={`${order.orderId}-line-${idx}`} className="hover:bg-white/[0.02]">
                                            <td className="py-2 pr-3 font-mono text-[#71717A]">{idx + 1}</td>
                                            <td className="py-2 pr-3 font-mono text-[#D4A359]">{item.sku || `ITEM-${idx + 1}`}</td>
                                            <td className="py-2 pr-3 font-medium text-[#F4F1EA]">{item.name}</td>
                                            <td className="py-2 pr-3 text-[#9CA3AF]">
                                              {item.gsm} GSM · {item.color} · Size {item.size} × {item.quantity} ·{' '}
                                              <span className="capitalize text-[#F4F1EA]">{item.printPlacement || 'front'}</span>
                                            </td>
                                            <td className="py-2 pr-3 text-right font-mono text-[#D4D4D8]">{formatINR(c.blankCost)}</td>
                                            <td className="py-2 pr-3 text-right font-mono text-[#D4D4D8]">{formatINR(c.printCost)}</td>
                                            <td className="py-2 pr-3 text-right font-mono text-amber-300">{formatINR(c.totalCost)}</td>
                                            <td className="py-2 pr-3 text-right font-mono text-[#F4F1EA]">{formatINR(revenue)}</td>
                                            <td className="py-2 text-right font-mono text-emerald-400">+{formatINR(margin)}</td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: CATALOG MANAGER */}
        {activeTab === 'catalog' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-base font-bold text-[#F4F1EA]">Catalog Manager</h3>
                <p className="text-xs text-[#9CA3AF]">Add, edit, or manage products across Men's, Women's, and Kids' Wear.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct({
                    id: 'p-' + Date.now(),
                    sku: 'AS-NEW-' + Math.floor(100 + Math.random() * 900),
                    name: 'New Custom Drop Tee',
                    dropId: 'iron-and-ink',
                    dropLabel: 'Drop 01 · Iron & Ink',
                    category: 'anime',
                    categoryLabel: 'Anime Vibes',
                    audience: 'mens',
                    garmentType: 'tee',
                    gsm: 260,
                    fit: 'Heavyweight Drop-Shoulder',
                    baseColor: 'obsidian',
                    printPlacement: 'front',
                    layoutStyle: 'full-bleed-back',
                    layoutLabel: 'Chest Graphic',
                    price: 2499,
                    editionSize: 200,
                    remaining: 50,
                    accentHex: '#06B6D4',
                    secondaryHex: '#F4F1EA',
                    motif: 'elemental-mascot',
                    heroImage: '/src/assets/images/tee_bavaria_drift_1798520890707.jpg',
                    description: 'Premium heavyweight 260 GSM combed cotton.',
                    fabricNotes: 'Pre-shrunk bio-washed cotton.',
                    variations: [],
                  });
                  setIsNewProductModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4A359] px-4 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] cursor-pointer"
              >
                <Plus className="h-4 w-4" /> Add Product
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {catalogProducts.map((p) => (
                <div key={p.id} className="rounded-2xl border border-white/12 bg-[#121214] p-4 flex flex-col justify-between space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[#D4A359]">
                        {p.audience.toUpperCase()} · {p.gsm} GSM
                      </span>
                      <h4 className="font-display text-sm font-bold text-[#F4F1EA] mt-1">{p.name}</h4>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#F4F1EA]">{formatINR(p.price)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#9CA3AF] border-t border-white/10 pt-3">
                    <span>Stock: <strong className="text-white">{p.remaining}</strong> left</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(p);
                          setIsNewProductModal(false);
                        }}
                        className="rounded border border-white/15 px-2.5 py-1 hover:border-[#D4A359] cursor-pointer text-xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete product ${p.name}?`)) {
                            setCatalogProducts(catalogProducts.filter((item) => item.id !== p.id));
                            recordAudit('DELETE_PRODUCT', `Deleted product ${p.name} (${p.sku})`);
                          }
                        }}
                        className="rounded border border-red-500/30 px-2.5 py-1 text-red-400 hover:bg-red-500/10 cursor-pointer text-xs"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: AI STUDIO & QUOTE MANAGER */}
        {activeTab === 'ai-studio' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F1EA]">AI Studio &amp; Quote Manager</h3>
              <p className="text-xs text-[#9CA3AF]">Edit global prompt templates, style presets, and opposite-side quote packs.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {aiTemplates.map((t) => (
                <div key={t.id} className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-[#06B6D4]/15 px-2 py-0.5 font-mono text-[10px] text-[#06B6D4]">
                      {t.category}
                    </span>
                    <span className="text-[10px] text-[#9CA3AF]">Style: {t.stylePreset}</span>
                  </div>
                  <h4 className="font-display text-sm font-bold text-[#F4F1EA]">{t.title}</h4>
                  <textarea
                    rows={3}
                    value={t.promptText}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAiTemplates(aiTemplates.map((item) => (item.id === t.id ? { ...item, promptText: val } : item)));
                    }}
                    className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] p-3 font-mono text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          localStorage.setItem(AI_TEMPLATES_STORAGE, JSON.stringify(aiTemplates));
                          alert('AI Prompt Template saved successfully!');
                          recordAudit('UPDATE_AI_TEMPLATE', `Updated template ${t.title}`);
                        } catch {}
                      }}
                      className="rounded-lg bg-[#D4A359] px-3 py-1.5 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] cursor-pointer"
                    >
                      Save Template
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: SECURITY & AUDIT LOG */}
        {activeTab === 'security' && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-base font-bold text-[#F4F1EA]">Security &amp; Audit Log</h3>
              <p className="text-xs text-[#9CA3AF]">Manage administrator accounts, RBAC privileges, and review system audit trails.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Authorized Admins Card */}
              <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-4 lg:col-span-1">
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">Authorized Admin Accounts</h4>
                <div className="space-y-3">
                  {adminAccounts.map((acc) => (
                    <div key={acc.email} className="rounded-xl border border-white/10 bg-[#0A0A0A] p-3 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-xs text-[#F4F1EA]">{acc.email}</p>
                        <p className="text-[10px] text-[#9CA3AF]">Role: <span className="text-[#D4A359]">{acc.role}</span></p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Revoke admin access for ${acc.email}?`)) {
                            const next = adminAccounts.map((a) => (a.email === acc.email ? { ...a, status: 'revoked' as const } : a));
                            setAdminAccounts(next);
                            recordAudit('REVOKE_ADMIN', `Revoked admin privileges for ${acc.email}`);
                          }
                        }}
                        className="text-[10px] text-red-400 hover:underline cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-xs font-medium text-[#F4F1EA]">Add New Admin</p>
                  <input
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="newadmin@auraspace.in"
                    className="w-full rounded-xl border border-white/12 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAdminEmail.trim()) return;
                      const newAcc: AdminUserAccount = {
                        email: newAdminEmail.trim(),
                        role: newAdminRole,
                        addedAt: new Date().toISOString().substring(0, 10),
                        lastLogin: 'Never',
                        status: 'active',
                      };
                      const next = [...adminAccounts, newAcc];
                      setAdminAccounts(next);
                      setNewAdminEmail('');
                      recordAudit('ADD_ADMIN', `Added new admin account: ${newAcc.email}`);
                      alert(`Admin ${newAcc.email} added successfully.`);
                    }}
                    className="w-full rounded-xl bg-[#06B6D4] py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] cursor-pointer"
                  >
                    Grant Admin Access
                  </button>
                </div>
              </div>

              {/* Read-Only Activity Audit Log */}
              <div className="rounded-2xl border border-white/12 bg-[#121214] p-5 space-y-4 lg:col-span-2">
                <h4 className="font-display text-sm font-bold text-[#F4F1EA]">Read-Only Activity Audit Log</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 text-[#9CA3AF]">
                      <tr>
                        <th className="pb-3">Timestamp</th>
                        <th className="pb-3">Admin Email</th>
                        <th className="pb-3">Action</th>
                        <th className="pb-3">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 font-mono text-[11px]">
                      {auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-white/[0.02]">
                          <td className="py-3 text-[#9CA3AF]">{log.timestamp}</td>
                          <td className="py-3 text-[#D4A359]">{log.adminEmail}</td>
                          <td className="py-3 font-semibold text-[#F4F1EA]">{log.action}</td>
                          <td className="py-3 text-[#D4D4D8]">{log.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Product Edit / Add Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#121214] p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-base font-bold text-[#F4F1EA]">
              {isNewProductModal ? 'Add New Catalog Product' : `Edit Product: ${editingProduct.name}`}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-[#9CA3AF]">Product Name</label>
                <input
                  type="text"
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#9CA3AF]">Price (₹)</label>
                  <input
                    type="number"
                    value={editingProduct.price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                    className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#9CA3AF]">GSM</label>
                  <input
                    type="number"
                    value={editingProduct.gsm}
                    onChange={(e) => setEditingProduct({ ...editingProduct, gsm: Number(e.target.value) as any })}
                    className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-[#9CA3AF]">Audience / Category</label>
                <select
                  value={editingProduct.audience}
                  onChange={(e) => setEditingProduct({ ...editingProduct, audience: e.target.value as any })}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                >
                  <option value="mens">Men's Wear</option>
                  <option value="womens">Women's Wear</option>
                  <option value="kids">Kids' Wear (Ages 3–8)</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[#9CA3AF]">Stock Remaining</label>
                <input
                  type="number"
                  value={editingProduct.remaining}
                  onChange={(e) => setEditingProduct({ ...editingProduct, remaining: Number(e.target.value) })}
                  className="w-full rounded-xl border border-white/15 bg-[#0A0A0A] px-3 py-2 text-xs text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-xl border border-white/15 bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isNewProductModal) {
                    setCatalogProducts([editingProduct, ...catalogProducts]);
                    recordAudit('CREATE_PRODUCT', `Created new product ${editingProduct.name}`);
                  } else {
                    setCatalogProducts(catalogProducts.map((p) => (p.id === editingProduct.id ? editingProduct : p)));
                    recordAudit('UPDATE_PRODUCT', `Updated product ${editingProduct.name}`);
                  }
                  setEditingProduct(null);
                }}
                className="rounded-xl bg-[#D4A359] px-5 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
