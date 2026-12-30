import React, { useState } from 'react';
import { CheckCircle2, Package, Search, ShieldCheck, Truck } from 'lucide-react';
import { formatINR } from '../config/pricing';
import { HERO_ASSETS, SAMPLE_DEMO_ORDER_ID } from '../data/catalog';
import { OrderRecord, RoutePage } from '../types';
import { ProtectedMockup } from './ProtectedMockup';

export function StoryPage({ onNavigate }: { onNavigate: (page: RoutePage) => void }) {
  return (
    <div className="cosmic-canvas min-h-screen">
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-8">
        <p className="font-mono text-xs tracking-[0.2em] text-[#D4A359] uppercase">
          Manifesto · Unboxing Architecture
        </p>
        <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold tracking-tight text-[#F4F1EA] sm:text-5xl">
          Built like a collectible, engineered to outlast trends.
        </h1>
        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-[#A1A1AA]">
          Aura Space rejects disposable fast-fashion merch. Every silhouette is drafted on a custom
          dropped-shoulder oversized block in 240–260 GSM super-combed cotton, printed with deep
          clearcoat pigment depth, and sealed inside a numbered rigid archive box.
        </p>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12 items-center">
          <div className="overflow-hidden rounded-xl border border-white/10 lg:col-span-7">
            <img
              src={HERO_ASSETS.unboxingBox}
              alt="Rigid matte-black collector box with gold authenticity card"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] w-full object-cover"
            />
          </div>
          <div className="space-y-6 lg:col-span-5">
            <div className="border-b border-white/10 pb-5">
              <p className="font-mono text-xs text-[#D4A359]">01. Heavyweight Drape</p>
              <p className="mt-2 text-sm text-[#D4D4D8]">
                240 GSM enzyme-washed jersey &amp; 260 GSM French terry. Wide boxy chest, slightly
                dropped shoulders, and a thick 1.25-inch lycra-reinforced collar that never bacon-waves.
              </p>
            </div>
            <div className="border-b border-white/10 pb-5">
              <p className="font-mono text-xs text-[#D4A359]">02. 300 DPI Pigment &amp; Foil</p>
              <p className="mt-2 text-sm text-[#D4D4D8]">
                Every ready-to-wear drop and custom Design Lab commission is transferred with cured
                high-opacity DTF ink layers engineered for crisp edge sharpness over dark cotton.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs text-[#D4A359]">03. Magnetic Archive Unboxing</p>
              <p className="mt-2 text-sm text-[#D4D4D8]">
                Delivered in a rigid matte-black keepsake box lined with frosted silver tissue and
                an individually serialized brushed-brass card.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-wrap gap-4 border-t border-white/10 pt-10">
          <button
            onClick={() => onNavigate('shop')}
            className="rounded-md bg-[#F4F1EA] px-6 py-3 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] cursor-pointer"
          >
            Browse Drops
          </button>
          <button
            onClick={() => onNavigate('design-lab')}
            className="rounded-md border border-white/18 px-6 py-3 text-sm font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
          >
            Open Design Lab
          </button>
        </div>
      </div>
    </div>
  );
}

interface TrackOrderPageProps {
  initialOrderId?: string;
  recentOrders: OrderRecord[];
}

const TRACK_STAGES = [
  { key: 'Confirmed', label: 'Order Confirmed', note: 'Payment verified & queued' },
  { key: 'In Print Lab', label: 'Print & QC Prep', note: '300 DPI DTF curing & inspection' },
  { key: 'Quality Check', label: 'Collector Boxing', note: 'Serialized brass card sealed' },
  { key: 'Dispatched', label: 'Dispatched (Shiprocket)', note: 'In transit with courier partner' },
  { key: 'Delivered', label: 'Delivered', note: 'Signed at delivery address' },
] as const;

export function TrackOrderPage({ initialOrderId = '', recentOrders }: TrackOrderPageProps) {
  const [queryId, setQueryId] = useState(initialOrderId || SAMPLE_DEMO_ORDER_ID);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(
    recentOrders.find((o) => o.orderId === initialOrderId) || null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLookup = async (idToFetch: string) => {
    const clean = idToFetch.trim().toUpperCase();
    if (!clean) return;
    setError('');
    setLoading(true);
    try {
      const localMatch = recentOrders.find((o) => o.orderId.toUpperCase() === clean);
      if (localMatch) {
        setActiveOrder(localMatch);
        setLoading(false);
        return;
      }
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setActiveOrder(data.order as OrderRecord);
    } catch (err: unknown) {
      setActiveOrder(null);
      setError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const stageIdx = activeOrder
    ? Math.max(
        0,
        TRACK_STAGES.findIndex((s) => s.key === activeOrder.status)
      )
    : -1;

  return (
    <div className="cosmic-canvas min-h-screen">
      <div className="mx-auto max-w-[1000px] px-5 py-16 sm:px-8">
        <p className="font-mono text-xs tracking-[0.2em] text-[#D4A359] uppercase">
          Shiprocket Order Tracking
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold text-[#F4F1EA] sm:text-4xl">
          Track Your Drop
        </h1>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          Enter your Order ID (try sample <button onClick={() => { setQueryId(SAMPLE_DEMO_ORDER_ID); handleLookup(SAMPLE_DEMO_ORDER_ID); }} className="font-mono text-[#D4A359] underline cursor-pointer">{SAMPLE_DEMO_ORDER_ID}</button>) to check real-time fulfillment progress.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLookup(queryId);
          }}
          className="mt-6 flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="e.g. AS-2026-8412"
              className="w-full rounded-md border border-white/14 bg-[#121214] py-3 pl-10 pr-4 font-mono text-sm text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-[#F4F1EA] px-6 py-3 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Searching...' : 'Track Order'}
          </button>
        </form>

        {recentOrders.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
            <span>Recent orders:</span>
            {recentOrders.map((o) => (
              <button
                key={o.orderId}
                onClick={() => {
                  setQueryId(o.orderId);
                  setActiveOrder(o);
                }}
                className="rounded border border-white/14 px-2.5 py-1 font-mono text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
              >
                {o.orderId}
              </button>
            ))}
          </div>
        )}

        {error && (
          <p className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
            {error}
          </p>
        )}

        {activeOrder && (
          <div className="mt-10 space-y-8 rounded-xl border border-white/12 bg-[#121214] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-xs text-[#D4A359]">AWB: {activeOrder.awbNumber}</p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#F4F1EA]">
                  {activeOrder.orderId}
                </h2>
                <p className="text-xs text-[#9CA3AF]">
                  {activeOrder.customerName} · {activeOrder.city}, {activeOrder.state}{' '}
                  {activeOrder.pincode}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs text-[#9CA3AF]">Order Total</p>
                <p className="font-mono text-xl font-semibold text-[#F4F1EA] tabular-nums">
                  {formatINR(activeOrder.total)}
                </p>
                <p className="text-xs text-[#06B6D4]">{activeOrder.status}</p>
              </div>
            </div>

            {/* Milestone Timeline */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-5">
              {TRACK_STAGES.map((stage, idx) => {
                const done = idx <= stageIdx;
                return (
                  <div
                    key={stage.key}
                    className={`rounded-lg border p-3.5 ${
                      done
                        ? 'border-[#D4A359]/60 bg-[#D4A359]/8'
                        : 'border-white/8 bg-[#0E0E10] opacity-60'
                    }`}
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {idx === 3 ? (
                        <Truck className={`h-3.5 w-3.5 ${done ? 'text-[#D4A359]' : 'text-[#71717A]'}`} />
                      ) : done ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#D4A359]" />
                      ) : (
                        <Package className="h-3.5 w-3.5 text-[#71717A]" />
                      )}
                      <span className={done ? 'text-[#F4F1EA]' : 'text-[#9CA3AF]'}>
                        {stage.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#9CA3AF]">{stage.note}</p>
                  </div>
                );
              })}
            </div>

            {/* Customer-Safe Protected Item Previews (ZERO download buttons) */}
            {activeOrder.items && activeOrder.items.length > 0 && (
              <div className="border-t border-white/10 pt-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-semibold text-[#F4F1EA]">
                    Order Pieces
                  </h3>
                  {activeOrder.items.some((i) => i.isCustom) && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#D4A359]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Print-ready files kept private in our studio vault
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {activeOrder.items.map((item, idx) => (
                    <div
                      key={`${item.name}-${idx}`}
                      className="flex items-center gap-3 rounded-lg border border-white/10 bg-[#0D0D0F] p-3 text-xs"
                    >
                      <ProtectedMockup
                        watermarkText={item.isCustom ? 'PREVIEW' : undefined}
                        className="h-14 w-12 shrink-0 overflow-hidden rounded border border-white/10 bg-[#141418]"
                      >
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
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#F4F1EA]">{item.name}</p>
                        <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                          Size {item.size} × {item.quantity} · {item.gsm} GSM
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
