import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lock,
  LogOut,
  Package,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { formatINR } from '../config/pricing';
import { ADMIN_PRIMARY_EMAIL, signInAdminWithGoogle, signOutFirebase } from '../lib/firebase';
import { AdminOrderRecord, AdminPrintAsset } from '../types';
import { ProtectedMockup } from './ProtectedMockup';

const ORDER_STATUSES: AdminOrderRecord['status'][] = [
  'Confirmed',
  'In Print Lab',
  'Quality Check',
  'Dispatched',
  'Delivered',
];

function formatSpecsSheet(order: AdminOrderRecord, asset?: AdminPrintAsset): string {
  const lines = [
    `ORDER: ${order.orderId} (${order.awbNumber})`,
    `STATUS: ${order.status}`,
    `CUSTOMER: ${order.customerName} | ${order.phone} | ${order.email || '—'}`,
    `SHIP TO: ${order.address}, ${order.city}, ${order.state} - ${order.pincode}`,
  ];
  if (asset) {
    lines.push(
      `--- PRINT JOB: ${asset.itemName} ---`,
      `FILE: ${asset.fileName} (${Math.round(asset.byteSize / 1024)} KB)`,
      `GARMENT: ${asset.specs.garmentType.toUpperCase()} | ${asset.specs.gsm} GSM | COLOR: ${asset.specs.color} | SIZE: ${asset.specs.size}`,
      `PLACEMENT: ${asset.specs.placement}`,
      `SIZE (IN): ${asset.specs.widthIn ?? '—'}" × ${asset.specs.heightIn ?? '—'}"`,
      `SLIDERS: Scale ${asset.specs.scale}% | Contrast ${asset.specs.contrast}% | Brightness ${asset.specs.brightness}% | Opacity ${asset.specs.opacity}%`
    );
    if (asset.specs.sourcePrompt) {
      lines.push(`NOTE: ${asset.specs.sourcePrompt}`);
    }
  } else {
    order.items.forEach((it, i) => {
      lines.push(
        `ITEM ${i + 1}: ${it.name} | ${it.garmentType || 'tee'} | ${it.gsm} GSM | ${it.color} | Size ${it.size} × ${it.quantity}`
      );
    });
  }
  return lines.join('\n');
}

export function AdminOrdersPage() {
  // Bearer token held strictly in React memory (never persisted to localStorage)
  const [token, setToken] = useState<string>('');
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [envManaged, setEnvManaged] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string>('');
  const [downloadingKey, setDownloadingKey] = useState<string>('');
  const [googleEmail, setGoogleEmail] = useState<string>('');

  const fetchStatus = useCallback(async (activeToken: string) => {
    try {
      const headers: HeadersInit = activeToken ? { Authorization: `Bearer ${activeToken}` } : {};
      const res = await fetch('/api/admin/status', { headers });
      const data = await res.json();
      setConfigured(Boolean(data.configured));
      setEnvManaged(Boolean(data.envManaged));
      if (!data.authenticated && activeToken) {
        setToken('');
      }
    } catch {
      setConfigured(true);
    }
  }, []);

  const fetchOrders = useCallback(async (activeToken: string) => {
    if (!activeToken) return;
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${activeToken}` },
      });
      const data = await res.json();
      if (res.status === 401) {
        setToken('');
        setAuthError('Session expired. Please sign in again.');
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not load orders.');
      setOrders(Array.isArray(data.orders) ? (data.orders as AdminOrderRecord[]) : []);
    } catch (err: unknown) {
      setOrdersError(err instanceof Error ? err.message : 'Failed to fetch orders.');
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus('');
  }, [fetchStatus]);

  useEffect(() => {
    if (token) {
      void fetchOrders(token);
    }
  }, [token, fetchOrders]);

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (pinInput.trim().length < 6) {
      setAuthError('Please choose a passcode of at least 6 characters.');
      return;
    }
    if (pinInput !== confirmPinInput) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Setup failed.');
      }
      setConfigured(true);
      setPinInput('');
      setConfirmPinInput('');
      setToken(String(data.token));
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Setup error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json();
      if (!res.ok || !data.token) {
        throw new Error(data.error || 'Incorrect admin passcode.');
      }
      setPinInput('');
      setToken(String(data.token));
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in error.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleVerify = async () => {
    setAuthError('');
    try {
      const user = await signInAdminWithGoogle();
      if (user.email === ADMIN_PRIMARY_EMAIL && user.emailVerified) {
        setGoogleEmail(user.email);
      } else {
        await signOutFirebase();
        setAuthError('This Google account is not authorized as the store owner.');
      }
    } catch {
      setAuthError('Google verification was cancelled or could not complete.');
    }
  };

  const handleLogout = async () => {
    try {
      if (token) {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      // Ignore
    }
    setToken('');
    setOrders([]);
    setGoogleEmail('');
    await signOutFirebase().catch(() => {});
  };

  const handleDownloadPrintFile = async (orderId: string, asset: AdminPrintAsset) => {
    const key = `${orderId}-${asset.itemIndex}`;
    setDownloadingKey(key);
    setOrdersError('');
    try {
      const res = await fetch(asset.downloadEndpoint, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not download print-ready file.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = asset.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setOrdersError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloadingKey('');
    }
  };

  const handleCopySpecs = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 2000);
  };

  const handleStatusChange = async (orderId: string, status: AdminOrderRecord['status']) => {
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update status.');
      setOrders((prev) => prev.map((o) => (o.orderId === orderId ? data.order : o)));
    } catch (err: unknown) {
      setOrdersError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  // Unauthenticated Gate (Login OR First-Run Setup)
  if (!token) {
    return (
      <div className="cosmic-canvas flex min-h-[82vh] items-center justify-center px-5 py-16">
        <div className="w-full max-w-md rounded-2xl border border-white/12 bg-[#121214] p-7 sm:p-8 shadow-2xl">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#D4A359]/40 bg-[#D4A359]/10 text-[#D4A359]">
            <Lock className="h-5 w-5" />
          </div>

          <p className="mt-5 font-mono text-[11px] tracking-[0.16em] text-[#D4A359] uppercase">
            Store Owner Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#F4F1EA]">
            {configured === false ? 'Create Admin Passcode' : 'Admin Fulfillment Sign In'}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#9CA3AF]">
            {configured === false
              ? 'No admin passcode is set yet. Claim your private fulfillment vault passcode below (stored as a salted scrypt hash on the server).'
              : 'Access customer shipping records, print specifications, and private 300 DPI transparent PNG print files.'}
          </p>

          {configured === false ? (
            <form onSubmit={handleSetup} className="mt-6 space-y-3">
              <input
                type="password"
                required
                minLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Choose passcode (min 6 chars)"
                className="w-full rounded-md border border-white/14 bg-[#0A0A0A] px-3.5 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={confirmPinInput}
                onChange={(e) => setConfirmPinInput(e.target.value)}
                placeholder="Confirm passcode"
                className="w-full rounded-md border border-white/14 bg-[#0A0A0A] px-3.5 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
              />
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-md bg-[#D4A359] py-3 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Securing Vault...' : 'Set Passcode & Open Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="mt-6 space-y-3">
              <input
                type="password"
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter admin passcode"
                className="w-full rounded-md border border-white/14 bg-[#0A0A0A] px-3.5 py-2.5 text-sm text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
              />
              {authError && <p className="text-xs text-red-400">{authError}</p>}
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-md bg-[#F4F1EA] py-3 text-xs font-bold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {authLoading ? 'Verifying...' : 'Unlock Orders Vault'}
              </button>
              <button
                type="button"
                onClick={handleGoogleVerify}
                className="w-full rounded-md border border-white/14 py-2.5 text-xs font-medium text-[#D4D4D8] hover:border-[#D4A359] transition-colors cursor-pointer"
              >
                {googleEmail ? `Google Verified: ${googleEmail}` : 'Verify Owner via Google Account'}
              </button>
            </form>
          )}

          {envManaged && (
            <p className="mt-4 text-[11px] text-[#71717A]">
              Passcode is managed via the server ADMIN_PIN secret.
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="cosmic-canvas min-h-screen px-5 py-12 sm:px-8 lg:px-12">
      <div className="mx-auto max-w-[1320px] space-y-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[#D4A359] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" />
              Private Admin Fulfillment Vault · {orders.length} Orders
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold text-[#F4F1EA]">
              Orders &amp; Print-Ready Queue
            </h1>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Only authenticated store owners can download raw 300 DPI transparent PNG artwork and view full customer shipping details.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => void fetchOrders(token)}
              disabled={ordersLoading}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/14 bg-[#121214] px-3.5 py-2 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${ordersLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/14 bg-[#121214] px-3.5 py-2 text-xs font-medium text-[#9CA3AF] hover:border-red-400 hover:text-red-300 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Lock Vault
            </button>
          </div>
        </div>

        {ordersError && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {ordersError}
          </p>
        )}

        {orders.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#121214] py-20 text-center">
            <Package className="mx-auto h-8 w-8 text-[#52525B]" />
            <p className="mt-3 text-sm text-[#9CA3AF]">No paid orders recorded yet.</p>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => (
              <section
                key={order.orderId}
                className="overflow-hidden rounded-xl border border-white/12 bg-[#121214]"
              >
                {/* Order Summary Bar */}
                <div className="flex flex-col justify-between gap-4 border-b border-white/10 bg-[#16161A] px-5 py-4 lg:flex-row lg:items-center">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                    <span className="font-display text-lg font-bold text-[#F4F1EA]">
                      {order.orderId}
                    </span>
                    <span className="font-mono text-xs text-[#D4A359]">{order.awbNumber}</span>
                    <span className="font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums">
                      {formatINR(order.total)}
                    </span>
                    <span className="text-xs text-[#9CA3AF]">
                      {order.paymentMethod.toUpperCase()} ·{' '}
                      {new Date(order.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <select
                      aria-label={`Order status for ${order.orderId}`}
                      value={order.status}
                      onChange={(e) =>
                        void handleStatusChange(
                          order.orderId,
                          e.target.value as AdminOrderRecord['status']
                        )
                      }
                      className="rounded-md border border-white/15 bg-[#0A0A0A] px-3 py-1.5 text-xs font-medium text-[#F4F1EA] focus:border-[#D4A359] focus:outline-none"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => void handleCopySpecs(order.orderId, formatSpecsSheet(order))}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-1.5 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                    >
                      {copiedKey === order.orderId ? (
                        <Check className="h-3.5 w-3.5 text-[#D4A359]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedKey === order.orderId ? 'Copied' : 'Copy Order Specs'}
                    </button>
                  </div>
                </div>

                {/* Shipping + Items Grid */}
                <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-12">
                  <div className="lg:col-span-4 space-y-1.5 text-xs">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-[#9CA3AF] uppercase">
                      Customer Shipping
                    </p>
                    <p className="text-sm font-semibold text-[#F4F1EA]">{order.customerName}</p>
                    <p className="text-[#A1A1AA]">{order.phone}</p>
                    {order.email && <p className="text-[#A1A1AA]">{order.email}</p>}
                    <p className="pt-1 leading-relaxed text-[#D4D4D8]">
                      {order.address}, {order.city}, {order.state} — {order.pincode}
                    </p>
                  </div>

                  <div className="lg:col-span-8 space-y-3">
                    <p className="font-mono text-[10px] tracking-[0.14em] text-[#9CA3AF] uppercase">
                      Garments &amp; Private Print Assets
                    </p>

                    {order.items.map((item, idx) => {
                      const asset = order.printAssets.find((a) => a.itemIndex === idx);
                      const specKey = `${order.orderId}-item-${idx}`;
                      const dlKey = `${order.orderId}-${idx}`;
                      return (
                        <div
                          key={`${order.orderId}-${idx}`}
                          className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#0D0D10] p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-3.5">
                            <ProtectedMockup className="h-16 w-14 shrink-0 overflow-hidden rounded border border-white/10 bg-[#16161A]">
                              {item.previewUrl ? (
                                <img
                                  src={item.previewUrl}
                                  alt={item.name}
                                  draggable={false}
                                  className="h-full w-full object-cover pointer-events-none"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-[#D4A359]">
                                  {item.gsm} GSM
                                </div>
                              )}
                            </ProtectedMockup>

                            <div className="space-y-1 text-xs">
                              <p className="font-semibold text-[#F4F1EA]">
                                {item.name}{' '}
                                {item.isCustom && (
                                  <span className="ml-1.5 font-mono text-[10px] text-[#06B6D4]">
                                    CUSTOM
                                  </span>
                                )}
                              </p>
                              <p className="text-[#9CA3AF]">
                                {(item.garmentType || 'tee').toUpperCase()} · {item.gsm} GSM ·{' '}
                                {item.color} · Size {item.size} × {item.quantity}
                              </p>
                              {asset && (
                                <p className="font-mono text-[10px] text-[#D4A359]">
                                  {asset.specs.placement} · Scale {asset.specs.scale}% · Contrast{' '}
                                  {asset.specs.contrast}% · Brightness {asset.specs.brightness}% ·
                                  Opacity {asset.specs.opacity}%
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {asset ? (
                              <>
                                <button
                                  type="button"
                                  disabled={downloadingKey === dlKey}
                                  onClick={() => void handleDownloadPrintFile(order.orderId, asset)}
                                  className="inline-flex items-center gap-1.5 rounded-md bg-[#06B6D4] px-3.5 py-2 text-xs font-bold text-[#0A0A0A] hover:bg-[#38BDF8] transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  {downloadingKey === dlKey
                                    ? 'Downloading...'
                                    : 'Download Print-Ready PNG'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleCopySpecs(specKey, formatSpecsSheet(order, asset))
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-3 py-2 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                                >
                                  {copiedKey === specKey ? (
                                    <Check className="h-3.5 w-3.5 text-[#D4A359]" />
                                  ) : (
                                    <Copy className="h-3.5 w-3.5" />
                                  )}
                                  {copiedKey === specKey ? 'Copied Specs' : 'Copy Print Specs'}
                                </button>
                              </>
                            ) : (
                              <span className="font-mono text-[10px] text-[#71717A]">
                                {item.isCustom ? 'No raw PNG archived' : 'Catalog stock SKU'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
