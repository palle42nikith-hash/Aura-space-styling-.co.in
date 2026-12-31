import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Check, ShoppingBag, X } from 'lucide-react';
import { formatINR } from '../config/pricing';
import { renderArtworkDataUrl } from '../lib/artworkRenderer';
import { buildFeatheredPrintFromPhoto } from '../lib/garment3d';
import { Product, ProductVariation, ShirtSize } from '../types';
import {
  flattenGarmentCardPreview,
  getGarmentTypeLabel,
  isStudioPhotoGarment,
  ProtectedMockup,
} from './ProtectedMockup';

const SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

interface SubCollectionModalProps {
  product: Product | null;
  onClose: () => void;
  onAddVariationToBag: (product: Product, variation: ProductVariation, size: ShirtSize) => void;
  onOpenInCloset: (product: Product, variation: ProductVariation) => void;
}

function VariationTile({
  product,
  variation,
  isSelected,
  onSelect,
}: {
  product: Product;
  variation: ProductVariation;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const [primaryFlatUrl, setPrimaryFlatUrl] = useState<string>('');
  const [reverseFlatUrl, setReverseFlatUrl] = useState<string>('');
  const [artworkRef, setArtworkRef] = useState<string>('');
  const [hovered, setHovered] = useState(false);

  const isBackPrimary = variation.printPlacement === 'back';
  const photoSrc = variation.heroImage || product.heroImage;
  const isPhotoOnly = isStudioPhotoGarment(product.garmentType, product.baseColor) && Boolean(photoSrc);
  const filterCss =
    variation.tintFilter && variation.tintFilter !== 'none' ? variation.tintFilter : undefined;

  useEffect(() => {
    let cancelled = false;

    if (isPhotoOnly && photoSrc) {
      flattenGarmentCardPreview({
        isPhotoOnly: true,
        baseColor: product.baseColor,
        photoSrc,
        side: variation.printPlacement,
        tintFilter: filterCss,
        maxWidth: 460,
      }).then((flatUrl) => {
        if (!cancelled) setPrimaryFlatUrl(flatUrl);
      });
      return () => {
        cancelled = true;
      };
    }

    const prepareArtwork = photoSrc
      ? buildFeatheredPrintFromPhoto(
          photoSrc,
          variation.printPlacement,
          Boolean(variation.isIsolatedGraphic ?? product.isIsolatedGraphic)
        )
      : Promise.resolve(
          renderArtworkDataUrl(
            variation.motif,
            variation.accentHex,
            variation.secondaryHex,
            variation.variationName,
            460,
            variation.layoutStyle
          )
        );

    prepareArtwork.then((artUrl) => {
      if (cancelled) return;
      setArtworkRef(artUrl);
      return flattenGarmentCardPreview({
        isPhotoOnly: false,
        baseColor: product.baseColor,
        side: variation.printPlacement,
        artworkDataUrl: artUrl,
        printZoneBounds: variation.printZoneBounds,
        isIsolatedGraphic: Boolean(variation.isIsolatedGraphic ?? product.isIsolatedGraphic),
        tintFilter: filterCss,
        maxWidth: 460,
      }).then((flatUrl) => {
        if (!cancelled) setPrimaryFlatUrl(flatUrl);
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    isPhotoOnly,
    photoSrc,
    variation.printPlacement,
    variation.isIsolatedGraphic,
    variation.motif,
    variation.accentHex,
    variation.secondaryHex,
    variation.variationName,
    variation.layoutStyle,
    variation.printZoneBounds,
    product.isIsolatedGraphic,
    product.baseColor,
    filterCss,
  ]);

  useEffect(() => {
    if (!hovered || isPhotoOnly || reverseFlatUrl || !artworkRef) return;
    let cancelled = false;
    const reverseSide = isBackPrimary ? 'front' : 'back';
    flattenGarmentCardPreview({
      isPhotoOnly: false,
      baseColor: product.baseColor,
      side: reverseSide,
      artworkDataUrl: isBackPrimary ? artworkRef : undefined,
      printZoneBounds: isBackPrimary
        ? { top: '26%', left: '52%', width: '20%', height: '20%' }
        : undefined,
      tintFilter: filterCss,
      isChestCrest: isBackPrimary,
      maxWidth: 460,
    }).then((flatUrl) => {
      if (!cancelled) setReverseFlatUrl(flatUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [hovered, isPhotoOnly, isBackPrimary, artworkRef, reverseFlatUrl, filterCss, product.baseColor]);

  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-200 cursor-pointer ${
        isSelected
          ? 'border-[#D4A359] bg-[#16161A] shadow-[0_0_24px_rgba(212,163,89,0.16)]'
          : 'border-white/10 bg-[#121214] hover:border-white/25'
      }`}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0A0A0A]">
        <ProtectedMockup className="h-full w-full">
          <div className="relative h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
            {primaryFlatUrl ? (
              <img
                src={primaryFlatUrl}
                alt={variation.variationName}
                draggable={false}
                className={`h-full w-full object-contain pointer-events-none transition-opacity duration-500 ${
                  !isPhotoOnly && reverseFlatUrl ? 'group-hover:opacity-0' : 'opacity-100'
                }`}
              />
            ) : (
              <div className="h-full w-full bg-[#0A0A0A]" aria-hidden="true" />
            )}

            {!isPhotoOnly && reverseFlatUrl && (
              <img
                src={reverseFlatUrl}
                alt={`${variation.variationName} reverse view`}
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
            )}
          </div>
        </ProtectedMockup>

        {/* Badge */}
        <span
          className={`absolute left-2.5 top-2.5 z-10 rounded-full px-2 py-0.5 text-[10px] font-medium ${
            variation.isDefault
              ? 'border border-white/15 bg-[#0A0A0A]/85 text-[#F4F1EA]'
              : 'border border-[#D4A359]/40 bg-[#0A0A0A]/85 text-[#D4A359]'
          }`}
        >
          {variation.isDefault ? 'Main Design' : 'Variation'}
        </span>

        {isSelected && (
          <span className="absolute right-2.5 top-2.5 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[#D4A359] text-[#0A0A0A]">
            <Check className="h-3.5 w-3.5 stroke-[2.5]" />
          </span>
        )}
      </div>

      <div className="p-3.5">
        <p className="font-display text-xs font-semibold text-[#F4F1EA] line-clamp-1">
          {variation.isDefault ? product.name : variation.variationName}
        </p>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#9CA3AF]">
          <span className="truncate">
            {variation.cut} · {variation.gsm} GSM
          </span>
          <span className="font-mono font-semibold text-[#F4F1EA] tabular-nums shrink-0">
            {formatINR(variation.price)}
          </span>
        </div>
        <p className="mt-1 text-[10px] text-[#D4A359]">{variation.stockLeft} left in edition</p>
      </div>
    </button>
  );
}

export function SubCollectionModal({
  product,
  onClose,
  onAddVariationToBag,
  onOpenInCloset,
}: SubCollectionModalProps) {
  const [selectedVarId, setSelectedVarId] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<ShirtSize>('L');

  const variations = product?.variations?.length ? product.variations : [];

  useEffect(() => {
    if (!product || !variations.length) return;
    const defaultVar = variations.find((v) => v.isDefault) || variations[0];
    if (!defaultVar) return;
    setSelectedVarId(defaultVar.id);
    const avail = defaultVar.sizeAvailability || ({} as Record<ShirtSize, boolean>);
    const firstAvailable = (avail.L ? 'L' : SIZES.find((s) => avail[s])) || 'L';
    setSelectedSize(firstAvailable);
  }, [product, variations]);

  useEffect(() => {
    if (!product) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [product, onClose]);

  if (!product || typeof document === 'undefined') return null;

  const activeVariation: ProductVariation =
    variations.find((v) => v.id === selectedVarId) ||
    variations[0] || {
      id: `${product.id}-default`,
      variationName: 'Main Edition',
      isDefault: true,
      cut: product.fit,
      gsm: product.gsm,
      price: product.price,
      stockLeft: product.remaining,
      printPlacement: product.printPlacement,
      layoutStyle: product.layoutStyle,
      motif: product.motif,
      accentHex: product.accentHex,
      secondaryHex: product.secondaryHex,
      heroImage: product.heroImage,
      isIsolatedGraphic: product.isIsolatedGraphic,
      sizeAvailability: { S: true, M: true, L: true, XL: true, XXL: true },
    };

  const activeAvail = activeVariation.sizeAvailability || ({} as Record<ShirtSize, boolean>);

  const handleSelectVariation = (v: ProductVariation) => {
    setSelectedVarId(v.id);
    const avail = v.sizeAvailability || ({} as Record<ShirtSize, boolean>);
    if (!avail[selectedSize]) {
      const next = SIZES.find((s) => avail[s]);
      if (next) setSelectedSize(next);
    }
  };

  const canAdd = Boolean(activeAvail[selectedSize]);
  const garmentLabel = getGarmentTypeLabel(product.garmentType);

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/82 p-3 sm:p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subcollection-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#0E0E10] shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <p className="font-mono text-[11px] tracking-[0.16em] text-[#D4A359] uppercase">
              {product.dropLabel} · {garmentLabel} Sub-Collection
            </p>
            <h2
              id="subcollection-title"
              className="mt-1 font-display text-xl font-bold text-[#F4F1EA] sm:text-2xl"
            >
              {product.name}
            </h2>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Choose one of the 3 editions below to inspect sizes and add to your bag.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sub-collection"
            className="rounded-md border border-white/12 p-2 text-[#9CA3AF] hover:border-white/30 hover:text-[#F4F1EA] transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: 3-card selector grid */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {(variations.length ? variations : [activeVariation]).map((variation) => (
              <VariationTile
                key={variation.id}
                product={product}
                variation={variation}
                isSelected={activeVariation.id === variation.id}
                onSelect={() => handleSelectVariation(variation)}
              />
            ))}
          </div>
        </div>

        {/* Active Variation Controls Footer */}
        <div className="border-t border-white/10 bg-[#121214] px-5 py-4 sm:px-7 sm:py-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-display text-base font-semibold text-[#F4F1EA]">
                  {activeVariation.isDefault
                    ? `${product.name} (Main Edition)`
                    : activeVariation.variationName}
                </span>
                <span className="font-mono text-base font-semibold text-[#D4A359] tabular-nums">
                  {formatINR(activeVariation.price)}
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                {activeVariation.cut} · {activeVariation.gsm} GSM ·{' '}
                <span className="text-[#F4F1EA] capitalize">
                  {activeVariation.printPlacement} Print
                </span>{' '}
                · <span className="text-[#D4A359]">{activeVariation.stockLeft} left</span>
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {/* Size Availability Pills */}
              <div className="flex items-center gap-1.5">
                {SIZES.map((sz) => {
                  const inStock = Boolean(activeAvail[sz]);
                  const active = selectedSize === sz && inStock;
                  return (
                    <button
                      key={sz}
                      type="button"
                      disabled={!inStock}
                      onClick={() => setSelectedSize(sz)}
                      title={inStock ? `Size ${sz}` : `Size ${sz} sold out`}
                      className={`min-w-[40px] rounded-md border px-2.5 py-2 text-xs font-semibold transition-colors ${
                        !inStock
                          ? 'border-white/8 bg-[#16161A] text-[#52525B] line-through cursor-not-allowed'
                          : active
                          ? 'border-[#F4F1EA] bg-[#F4F1EA] text-[#0A0A0A] cursor-pointer'
                          : 'border-white/14 bg-[#18181C] text-[#D4D4D8] hover:border-[#D4A359] cursor-pointer'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onOpenInCloset(product, activeVariation);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-white/16 px-4 py-2.5 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Box className="h-3.5 w-3.5 text-[#D4A359]" />
                  3D Closet
                </button>
                <button
                  type="button"
                  disabled={!canAdd}
                  onClick={() => {
                    onAddVariationToBag(product, activeVariation, selectedSize);
                    onClose();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#F4F1EA] px-5 py-2.5 text-xs font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  Add to Bag
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
