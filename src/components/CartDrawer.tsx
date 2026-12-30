import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { PRICING_CONFIG, formatINR } from '../config/pricing';
import { CartItem, GARMENT_COLOR_HEX } from '../types';
import { ProtectedMockup } from './ProtectedMockup';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (cartId: string, delta: number) => void;
  onRemoveItem: (cartId: string) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const freeThreshold = PRICING_CONFIG.shipping.freeThresholdInr;
  const remainingForFree = Math.max(0, freeThreshold - subtotal);
  const shippingFee = subtotal === 0 || remainingForFree === 0 ? 0 : PRICING_CONFIG.shipping.standardFeeInr;
  const progressPct = Math.min(100, (subtotal / freeThreshold) * 100);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-xs" onClick={onClose}>
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-white/12 bg-[#0E0E10] text-[#F4F1EA]"
        aria-label="Shopping Bag"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#D4A359]" />
            <h2 className="font-display text-base font-semibold">Your Bag</h2>
            <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
              ({items.reduce((s, i) => s + i.quantity, 0)})
            </span>
          </div>
          <button
            onClick={onClose}
            aria-label="Close shopping bag"
            className="rounded-md p-1.5 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free shipping progress bar */}
        <div className="border-b border-white/8 bg-[#121214] px-6 py-3">
          <p className="text-xs text-[#D4D4D8]">
            {remainingForFree === 0 && subtotal > 0
              ? 'Complimentary insured collector-box shipping unlocked.'
              : `Add ${formatINR(remainingForFree)} more for free insured shipping across India.`}
          </p>
          <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-[#D4A359] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Items list */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-8 w-8 text-[#52525B]" />
              <p className="mt-4 font-display text-base font-medium text-[#F4F1EA]">
                Your bag is empty
              </p>
              <p className="mt-1 max-w-[240px] text-xs text-[#9CA3AF]">
                Explore Drop 01 &amp; Drop 02 silhouettes or craft a one-off piece in the Design Lab.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.cartId}
                className="flex gap-4 border-b border-white/8 pb-4 last:border-b-0"
              >
                <ProtectedMockup
                  watermarkText={item.isCustom ? 'PREVIEW' : undefined}
                  className="h-24 w-20 shrink-0 overflow-hidden rounded-md border border-white/10 bg-[#18181C]"
                >
                  {item.image || item.customDesign?.mockupPreviewDataUrl ? (
                    <img
                      src={item.customDesign?.mockupPreviewDataUrl || item.image}
                      alt={item.name}
                      draggable={false}
                      className="h-full w-full object-cover pointer-events-none"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center text-[10px] font-mono text-[#D4A359]"
                      style={{ backgroundColor: GARMENT_COLOR_HEX[item.color].clothHex }}
                    >
                      {item.gsm} GSM
                    </div>
                  )}
                </ProtectedMockup>

                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#F4F1EA] leading-snug">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-[11px] text-[#9CA3AF]">
                        Size {item.size} · {item.gsm} GSM · {GARMENT_COLOR_HEX[item.color].label}
                      </p>
                      {item.variationName && !item.isCustom && (
                        <p className="mt-0.5 font-mono text-[10px] text-[#D4A359]">
                          Edition: {item.variationName}
                        </p>
                      )}
                      {item.isCustom && (
                        <p className="mt-0.5 font-mono text-[10px] text-[#06B6D4]">
                          {item.customDesign?.builderSettings
                            ? `Custom Piece · Scale ${item.customDesign.builderSettings.scale}% · Contrast ${item.customDesign.builderSettings.contrast}% · Opacity ${item.customDesign.builderSettings.opacity}%`
                            : 'Custom DTF Commission · Preview only'}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={() => onRemoveItem(item.cartId)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#71717A] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="flex items-center rounded-md border border-white/12 bg-[#141416]">
                      <button
                        onClick={() => onUpdateQty(item.cartId, -1)}
                        aria-label="Decrease quantity"
                        className="px-2 py-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-mono text-xs tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => onUpdateQty(item.cartId, 1)}
                        aria-label="Increase quantity"
                        className="px-2 py-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums">
                      {formatINR(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer totals */}
        {items.length > 0 && (
          <div className="border-t border-white/10 bg-[#121214] px-6 py-5 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#9CA3AF]">
                <span>Subtotal</span>
                <span className="font-mono text-[#F4F1EA] tabular-nums">{formatINR(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#9CA3AF]">
                <span>Collector Box Shipping</span>
                <span className="font-mono text-[#F4F1EA] tabular-nums">
                  {shippingFee === 0 ? 'FREE' : formatINR(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between text-[#9CA3AF]">
                <span>Est. GST ({PRICING_CONFIG.gstRatePercent}%)</span>
                <span className="font-mono text-[#F4F1EA] tabular-nums">
                  {formatINR((subtotal * PRICING_CONFIG.gstRatePercent) / 100)}
                </span>
              </div>
            </div>

            <button
              onClick={onCheckout}
              className="w-full rounded-md bg-[#F4F1EA] py-3.5 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors cursor-pointer"
            >
              Proceed to Checkout —{' '}
              {formatINR(
                subtotal + shippingFee + (subtotal * PRICING_CONFIG.gstRatePercent) / 100
              )}
            </button>
            <p className="text-center text-[11px] text-[#71717A]">
              UPI (GPay / PhonePe / Paytm), Cards, Netbanking &amp; COD supported
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}
