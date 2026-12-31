import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import { PRICING_CONFIG, formatINR } from '../config/pricing';
import { saveSanitizedOrderToFirestore } from '../lib/firebase';
import { CartItem, OrderRecord, PaymentMethod, UpiApp } from '../types';
import { ProtectedMockup } from './ProtectedMockup';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onOrderConfirmed: (order: OrderRecord) => void;
  onTrackOrder: (orderId: string) => void;
}

const INDIAN_BANKS = [
  'HDFC Bank',
  'ICICI Bank',
  'State Bank of India',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'IndusInd Bank',
];

function detectCardBrand(number: string): string {
  const digits = number.replace(/\D/g, '');
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  if (/^3[47]/.test(digits)) return 'Amex';
  return 'Card';
}

function formatCardNumber(value: string): string {
  return value
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

const MERCHANT_UPI_QR_SRC = '/assets/aistudio/Screenshot_20261231-160311-display-0.png_6dca06f0.png';

export function CheckoutModal({
  isOpen,
  onClose,
  items,
  onOrderConfirmed,
  onTrackOrder,
}: CheckoutModalProps) {
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [upiApp, setUpiApp] = useState<UpiApp>('gpay');
  const [upiId, setUpiId] = useState('');
  const [showQr, setShowQr] = useState(true);
  const [utrReference, setUtrReference] = useState('');
  const [qrPaidConfirmed, setQrPaidConfirmed] = useState(false);

  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardHolder, setCardHolder] = useState('');

  const [selectedBank, setSelectedBank] = useState(INDIAN_BANKS[0]);
  const [netbankingExpanded, setNetbankingExpanded] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!isOpen || typeof document === 'undefined') return null;

  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= PRICING_CONFIG.shipping.freeThresholdInr
      ? 0
      : PRICING_CONFIG.shipping.standardFeeInr;
  const codFee =
    paymentMethod === 'cod' && PRICING_CONFIG.cod.enabled ? PRICING_CONFIG.cod.handlingFeeInr : 0;
  const gstAmount = Math.round((subtotal * PRICING_CONFIG.gstRatePercent) / 100);
  const grandTotal = subtotal + shippingFee + codFee + gstAmount;
  const codEligible = PRICING_CONFIG.cod.enabled && grandTotal <= PRICING_CONFIG.cod.maxOrderValueInr;

  const cardBrand = detectCardBrand(cardNumber);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!customerName.trim() || !phone.trim() || !address.trim() || pincode.trim().length < 6) {
      setError('Please complete your delivery name, phone, street address, and 6-digit PIN code.');
      return;
    }

    if (paymentMethod === 'upi') {
      if (upiApp === 'manual' && !upiId.includes('@')) {
        setError('Please enter a valid UPI ID (for example: name@okhdfcbank).');
        return;
      }
      if (!qrPaidConfirmed && utrReference.trim().length < 6) {
        setError('Please scan and pay using the transaction QR code above, then check the payment confirmation box or enter your UPI Transaction / UTR ID.');
        return;
      }
    }

    if (paymentMethod === 'card') {
      if (cardNumber.replace(/\D/g, '').length < 15 || cardExpiry.length < 5 || cardCvv.length < 3) {
        setError('Please complete your card number, expiry (MM/YY), and CVV.');
        return;
      }
    }

    setSubmitting(true);
    try {
      // 1. Create signed order session server-side
      const createRes = await fetch('/api/payments/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ total: grandTotal, paymentMethod }),
      });
      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error || 'Could not initialize payment order.');

      // 2. Verify HMAC signature server-side & persist fulfillment files
      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: createData.orderId,
          gatewayOrderId: createData.gatewayOrderId,
          paymentId: createData.paymentId,
          signature: createData.signature,
          paymentMethod,
          customer: {
            name: customerName,
            email,
            phone,
            address,
            city,
            state: stateName,
            pincode,
          },
          totals: {
            subtotal,
            shippingFee,
            codFee,
            gstAmount,
            total: grandTotal,
          },
          items,
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) throw new Error(verifyData.error || 'Payment verification failed.');

      const order = verifyData.order as OrderRecord;
      const recordedPaymentRef =
        paymentMethod === 'upi' && utrReference.trim()
          ? utrReference.trim()
          : order.paymentReference;
      const finalOrder: OrderRecord = {
        ...order,
        paymentReference: recordedPaymentRef,
      };
      // Mirror sanitized order record (ZERO printFileUrl) to Firestore
      void saveSanitizedOrderToFirestore({
        orderId: finalOrder.orderId,
        awbNumber: finalOrder.awbNumber,
        createdAt: finalOrder.createdAt,
        customerName,
        email,
        phone,
        address,
        city,
        state: stateName,
        pincode,
        paymentMethod: finalOrder.paymentMethod,
        paymentReference: finalOrder.paymentReference,
        paymentVerified: finalOrder.paymentVerified,
        status: finalOrder.status,
        subtotal: finalOrder.subtotal,
        shippingFee: finalOrder.shippingFee,
        codFee: finalOrder.codFee,
        gstAmount: finalOrder.gstAmount,
        total: finalOrder.total,
        items: finalOrder.items,
      });
      setConfirmedOrder(finalOrder);
      onOrderConfirmed(finalOrder);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Checkout error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/82 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="my-6 w-full max-w-4xl overflow-hidden rounded-xl border border-white/14 bg-[#0F0F12] text-[#F4F1EA]"
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#141418] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[#D4A359]" />
            <h2 className="font-display text-base font-semibold">
              {confirmedOrder ? 'Order Confirmed' : 'Secure Checkout · India'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close checkout"
            className="rounded-md p-1.5 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Confirmed Receipt State */}
        {confirmedOrder ? (
          <div className="p-6 sm:p-10 space-y-6">
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#D4A359]/15 text-[#D4A359]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <p className="font-mono text-xs text-[#D4A359]">
                  Payment Signature Verified · {confirmedOrder.paymentMethod.toUpperCase()}
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-[#F4F1EA]">
                  Order {confirmedOrder.orderId} Confirmed
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  Shiprocket AWB: <span className="font-mono text-[#F4F1EA]">{confirmedOrder.awbNumber}</span> · Dispatching to {confirmedOrder.city}, {confirmedOrder.state}
                </p>
              </div>
            </div>

            {/* Protected Low-Res Order Preview (NO print-ready download links exposed to customers) */}
            {confirmedOrder.items.some((i) => i.isCustom) && (
              <div className="rounded-lg border border-[#D4A359]/30 bg-[#D4A359]/5 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#D4A359]">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Artwork Securely Vaulted for Our Print Studio</span>
                </div>
                <p className="text-xs leading-relaxed text-[#A1A1AA]">
                  Your print-ready 300 DPI master file has been routed directly to our private production
                  vault. Customer receipts show a protected low-resolution preview only.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {confirmedOrder.items
                    .filter((i) => i.isCustom)
                    .map((item, idx) => (
                      <div
                        key={`${item.name}-${idx}`}
                        className="flex items-center gap-3 rounded-md border border-white/10 bg-[#121214] p-2.5 text-xs"
                      >
                        <ProtectedMockup
                          watermarkText="PREVIEW"
                          className="h-16 w-14 shrink-0 overflow-hidden rounded border border-white/10 bg-[#0A0A0A]"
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
                            Size {item.size} · {item.gsm} GSM · Queued in Print Lab
                          </p>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-xs sm:grid-cols-4">
              <div>
                <p className="text-[#9CA3AF]">Order Total</p>
                <p className="mt-1 font-mono text-base font-semibold tabular-nums">
                  {formatINR(confirmedOrder.total)}
                </p>
              </div>
              <div>
                <p className="text-[#9CA3AF]">Reference</p>
                <p className="mt-1 font-mono text-[#F4F1EA] truncate">
                  {confirmedOrder.paymentReference}
                </p>
              </div>
              <div>
                <p className="text-[#9CA3AF]">Status</p>
                <p className="mt-1 text-[#D4A359] font-medium">{confirmedOrder.status}</p>
              </div>
              <div>
                <p className="text-[#9CA3AF]">Items</p>
                <p className="mt-1 font-mono text-[#F4F1EA] tabular-nums">
                  {confirmedOrder.items.length} pieces
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => {
                  onTrackOrder(confirmedOrder.orderId);
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="rounded-md bg-[#F4F1EA] px-6 py-3 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] cursor-pointer"
              >
                Track Shipment
              </button>
              <button
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                }}
                className="rounded-md border border-white/16 px-6 py-3 text-sm font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
              >
                Continue Exploring
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handlePay} className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Delivery & Payment Methods */}
            <div className="space-y-6 p-6 lg:col-span-7 lg:border-r lg:border-white/10">
              {/* Delivery Address */}
              <div>
                <h3 className="font-display text-sm font-semibold text-[#F4F1EA]">
                  1. Delivery Details
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full Name *"
                    className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                  />
                  <input
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Mobile Number (+91) *"
                    className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (for receipt & tracking)"
                    className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none sm:col-span-2"
                  />
                  <input
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Flat, Street, Landmark *"
                    className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none sm:col-span-2"
                  />
                  <input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City *"
                    className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      placeholder="State"
                      className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                    />
                    <input
                      required
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="PIN Code *"
                      className="rounded-md border border-white/12 bg-[#141418] px-3 py-2.5 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Payment Methods */}
              <div className="border-t border-white/10 pt-5">
                <h3 className="font-display text-sm font-semibold text-[#F4F1EA]">
                  2. Payment Method
                </h3>
                <p className="mt-1 text-[11px] text-[#9CA3AF]">
                  Sandbox verification enabled — payments verify server-side via HMAC-SHA256.
                </p>

                <div className="mt-3 space-y-2.5">
                  {/* UPI Option */}
                  <div
                    className={`rounded-lg border p-3.5 transition-colors ${
                      paymentMethod === 'upi'
                        ? 'border-[#D4A359] bg-[#D4A359]/5'
                        : 'border-white/10 bg-[#141418]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('upi')}
                      className="flex w-full items-center justify-between text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-[#F4F1EA]">
                        <Smartphone className="h-4 w-4 text-[#D4A359]" />
                        UPI — Instant 1-Tap &amp; QR
                      </span>
                      <span className="font-mono text-[10px] text-[#D4A359]">Fastest</span>
                    </button>

                    {paymentMethod === 'upi' && (
                      <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: 'gpay', label: 'Google Pay' },
                              { id: 'phonepe', label: 'PhonePe' },
                              { id: 'paytm', label: 'Paytm' },
                            ] as const
                          ).map((app) => (
                            <button
                              key={app.id}
                              type="button"
                              onClick={() => setUpiApp(app.id)}
                              className={`rounded-md border py-2 text-xs font-medium cursor-pointer transition-colors ${
                                upiApp === app.id
                                  ? 'border-[#D4A359] bg-[#D4A359]/15 text-[#F4F1EA]'
                                  : 'border-white/12 bg-[#0F0F12] text-[#9CA3AF] hover:text-[#F4F1EA]'
                              }`}
                            >
                              {app.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            value={upiId}
                            onChange={(e) => {
                              setUpiId(e.target.value);
                              setUpiApp('manual');
                            }}
                            placeholder="Or enter UPI ID (e.g. name@upi)"
                            className="flex-1 rounded-md border border-white/12 bg-[#0F0F12] px-3 py-2 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowQr((v) => !v)}
                            className="inline-flex items-center gap-1 rounded-md border border-white/12 px-3 py-2 text-[11px] font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            QR
                          </button>
                        </div>

                        {showQr && (
                          <div className="space-y-3 rounded-lg border border-[#D4A359]/30 bg-[#0A0A0A] p-4">
                            <div className="flex flex-col items-center gap-4 sm:flex-row">
                              <div className="shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#121214] p-1.5 shadow-lg">
                                <img
                                  src={MERCHANT_UPI_QR_SRC}
                                  alt="AURA SPACE Official UPI Transaction QR Code"
                                  className="h-44 w-44 rounded-lg object-cover"
                                />
                              </div>
                              <div className="text-center sm:text-left text-xs space-y-1.5">
                                <span className="inline-block rounded-full bg-[#D4A359]/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#D4A359] uppercase">
                                  Official Transaction QR
                                </span>
                                <p className="font-semibold text-[#F4F1EA]">
                                  Scan &amp; Pay to This QR Code
                                </p>
                                <p className="text-[#9CA3AF]">
                                  Customers must complete payment to this official QR via Google Pay, PhonePe, Paytm, BHIM, or any UPI app.
                                </p>
                                <p className="font-mono text-sm font-bold text-[#D4A359]">
                                  Payable Amount: {formatINR(grandTotal)}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2 border-t border-white/10 pt-3">
                              <input
                                value={utrReference}
                                onChange={(e) => {
                                  setUtrReference(e.target.value);
                                  if (error) setError('');
                                }}
                                placeholder="Enter UPI Transaction ID / 12-digit UTR after paying (recommended)"
                                className="w-full rounded-md border border-white/12 bg-[#121214] px-3 py-2 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                              />
                              <label className="flex items-start gap-2 text-[11px] text-[#D4D4D8] cursor-pointer select-none">
                                <input
                                  type="checkbox"
                                  checked={qrPaidConfirmed}
                                  onChange={(e) => {
                                    setQrPaidConfirmed(e.target.checked);
                                    if (error) setError('');
                                  }}
                                  className="mt-0.5 h-3.5 w-3.5 rounded border-white/25 accent-[#D4A359] cursor-pointer"
                                />
                                <span>
                                  I have scanned the transaction QR code above and paid{' '}
                                  <strong className="text-[#D4A359]">{formatINR(grandTotal)}</strong>.
                                </span>
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Credit / Debit Card Option */}
                  <div
                    className={`rounded-lg border p-3.5 transition-colors ${
                      paymentMethod === 'card'
                        ? 'border-[#D4A359] bg-[#D4A359]/5'
                        : 'border-white/10 bg-[#141418]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('card')}
                      className="flex w-full items-center justify-between text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5 text-xs font-semibold text-[#F4F1EA]">
                        <CreditCard className="h-4 w-4 text-[#D4A359]" />
                        Credit &amp; Debit Cards
                      </span>
                      <span className="text-[10px] text-[#9CA3AF]">Visa · Mastercard · RuPay · Amex</span>
                    </button>

                    {paymentMethod === 'card' && (
                      <div className="mt-3 space-y-2.5 border-t border-white/10 pt-3">
                        <div className="relative">
                          <input
                            value={cardNumber}
                            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                            placeholder="1234 5678 9012 3456"
                            className="w-full rounded-md border border-white/12 bg-[#0F0F12] px-3 py-2 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] text-[#D4A359]">
                            {cardBrand}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                            placeholder="MM/YY"
                            className="rounded-md border border-white/12 bg-[#0F0F12] px-3 py-2 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                          />
                          <input
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="CVV"
                            className="rounded-md border border-white/12 bg-[#0F0F12] px-3 py-2 font-mono text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                          />
                        </div>
                        <input
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Name on Card"
                          className="w-full rounded-md border border-white/12 bg-[#0F0F12] px-3 py-2 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* Netbanking & Wallets (Collapsible) */}
                  <div
                    className={`rounded-lg border p-3.5 transition-colors ${
                      paymentMethod === 'netbanking'
                        ? 'border-[#D4A359] bg-[#D4A359]/5'
                        : 'border-white/10 bg-[#141418]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('netbanking');
                        setNetbankingExpanded((v) => !v);
                      }}
                      className="flex w-full items-center justify-between text-left cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-[#F4F1EA]">
                        Netbanking &amp; Wallets
                      </span>
                      {netbankingExpanded ? (
                        <ChevronUp className="h-4 w-4 text-[#9CA3AF]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#9CA3AF]" />
                      )}
                    </button>
                    {netbankingExpanded && paymentMethod === 'netbanking' && (
                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
                        {INDIAN_BANKS.map((bank) => (
                          <button
                            key={bank}
                            type="button"
                            onClick={() => setSelectedBank(bank)}
                            className={`rounded-md border px-2.5 py-2 text-left text-[11px] cursor-pointer ${
                              selectedBank === bank
                                ? 'border-[#D4A359] bg-[#D4A359]/12 text-[#F4F1EA]'
                                : 'border-white/10 text-[#9CA3AF] hover:text-[#F4F1EA]'
                            }`}
                          >
                            {bank}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Cash on Delivery (COD) */}
                  {PRICING_CONFIG.cod.enabled && (
                    <div
                      className={`rounded-lg border p-3.5 transition-colors ${
                        paymentMethod === 'cod'
                          ? 'border-[#D4A359] bg-[#D4A359]/5'
                          : 'border-white/10 bg-[#141418]'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!codEligible}
                        onClick={() => setPaymentMethod('cod')}
                        className="flex w-full items-center justify-between text-left cursor-pointer disabled:opacity-50"
                      >
                        <span className="flex items-center gap-2.5 text-xs font-semibold text-[#F4F1EA]">
                          <Truck className="h-4 w-4 text-[#D4A359]" />
                          Cash on Delivery (COD)
                        </span>
                        <span className="font-mono text-[11px] text-[#9CA3AF]">
                          {codEligible
                            ? `+ ${formatINR(PRICING_CONFIG.cod.handlingFeeInr)} fee`
                            : `Max ${formatINR(PRICING_CONFIG.cod.maxOrderValueInr)}`}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Order Summary & Trust CTA */}
            <div className="flex flex-col justify-between bg-[#121214] p-6 lg:col-span-5">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#F4F1EA]">Order Summary</h3>
                <div className="mt-4 max-h-56 space-y-3 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div key={item.cartId} className="flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#F4F1EA]">{item.name}</p>
                        <p className="text-[11px] text-[#9CA3AF]">
                          {item.size} × {item.quantity} · {item.gsm} GSM
                        </p>
                      </div>
                      <span className="font-mono text-[#F4F1EA] tabular-nums shrink-0">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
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
                  {codFee > 0 && (
                    <div className="flex justify-between text-[#9CA3AF]">
                      <span>COD Handling Fee</span>
                      <span className="font-mono text-[#F4F1EA] tabular-nums">
                        {formatINR(codFee)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#9CA3AF]">
                    <span>GST ({PRICING_CONFIG.gstRatePercent}%)</span>
                    <span className="font-mono text-[#F4F1EA] tabular-nums">{formatINR(gstAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-white/10 pt-3 text-sm font-semibold">
                    <span>Total Payable</span>
                    <span className="font-mono text-[#D4A359] tabular-nums">
                      {formatINR(grandTotal)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                {error && (
                  <p className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || items.length === 0}
                  className="w-full rounded-md bg-[#F4F1EA] py-3.5 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Verifying Signature...'
                    : paymentMethod === 'cod'
                    ? `Place COD Order — ${formatINR(grandTotal)}`
                    : `Pay Now — ${formatINR(grandTotal)}`}
                </button>

                <div className="flex items-center justify-center gap-4 text-[11px] text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#D4A359]" />
                    256-bit SSL
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Lock className="h-3.5 w-3.5 text-[#06B6D4]" />
                    Razorpay Secured
                  </span>
                </div>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
