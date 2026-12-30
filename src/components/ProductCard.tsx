import React, { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { formatINR } from '../config/pricing';
import { renderArtworkDataUrl } from '../lib/artworkRenderer';
import { buildFeatheredPrintFromPhoto } from '../lib/garment3d';
import { PrintZoneBounds, Product, ShirtSize } from '../types';
import {
  flattenGarmentCardPreview,
  getGarmentTypeLabel,
  isStudioPhotoGarment,
  ProtectedMockup,
} from './ProtectedMockup';

const SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];

interface ProductCardProps {
  product: Product;
  activeSize: ShirtSize;
  onSelectSize: (productId: string, size: ShirtSize) => void;
  onOpenSubCollection: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onTryInCloset: (product: Product) => void;
  onAddToBag: (product: Product, size: ShirtSize) => void;
}

/**
 * Resolves the exact safe print-zone coordinates for standard blank-tee mockups.
 *  - Full-Bleed Back Print: top 18%, left 22%, width 56%, height 58%
 *  - Asymmetrical Chest Hit: top 26%, left 52%, width 20%, height 20%
 *  - Front/Back Center Print: top 22%, left 27%, width 46%, height 48%
 */
function getPrintZoneBounds(product: Product): PrintZoneBounds {
  if (product.printPlacement === 'back' && product.layoutStyle === 'full-bleed-back') {
    return { top: '18%', left: '22%', width: '56%', height: '58%' };
  }
  if (product.printPlacement === 'front' && product.layoutStyle === 'asym-chest-shoulder') {
    return { top: '26%', left: '52%', width: '20%', height: '20%' };
  }
  return { top: '22%', left: '27%', width: '46%', height: '48%' };
}

export function ProductCard({
  product,
  activeSize,
  onSelectSize,
  onOpenSubCollection,
  onQuickView,
  onTryInCloset,
  onAddToBag,
}: ProductCardProps) {
  const [primaryFlatUrl, setPrimaryFlatUrl] = useState<string>('');
  const [reverseFlatUrl, setReverseFlatUrl] = useState<string>('');
  const [artworkRef, setArtworkRef] = useState<string>('');
  const [hovered, setHovered] = useState(false);

  const isBackPrimary = product.printPlacement === 'back';
  const isPhotoOnly = isStudioPhotoGarment(product.garmentType, product.baseColor) && Boolean(product.heroImage);
  const extraVariationsCount = Math.max(0, (product.variations?.length || 1) - 1);
  const garmentLabel = getGarmentTypeLabel(product.garmentType);

  useEffect(() => {
    let cancelled = false;

    if (isPhotoOnly && product.heroImage) {
      flattenGarmentCardPreview({
        isPhotoOnly: true,
        photoSrc: product.heroImage,
        side: product.printPlacement,
        maxWidth: 480,
      }).then((flatUrl) => {
        if (!cancelled) setPrimaryFlatUrl(flatUrl);
      });
      return () => {
        cancelled = true;
      };
    }

    const zone = getPrintZoneBounds(product);
    const prepareArtwork = product.heroImage
      ? buildFeatheredPrintFromPhoto(
          product.heroImage,
          product.printPlacement,
          Boolean(product.isIsolatedGraphic)
        )
      : Promise.resolve(
          renderArtworkDataUrl(
            product.motif,
            product.accentHex,
            product.secondaryHex,
            product.name,
            480,
            product.layoutStyle
          )
        );

    prepareArtwork.then((artUrl) => {
      if (cancelled) return;
      setArtworkRef(artUrl);
      return flattenGarmentCardPreview({
        isPhotoOnly: false,
        side: product.printPlacement,
        artworkDataUrl: artUrl,
        printZoneBounds: zone,
        isIsolatedGraphic: Boolean(product.isIsolatedGraphic),
        maxWidth: 480,
      }).then((flatUrl) => {
        if (!cancelled) setPrimaryFlatUrl(flatUrl);
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    isPhotoOnly,
    product.heroImage,
    product.printPlacement,
    product.isIsolatedGraphic,
    product.motif,
    product.accentHex,
    product.secondaryHex,
    product.name,
    product.layoutStyle,
  ]);

  // Lazily flatten the reverse hover mockup for standard tees only (jackets/hoodies/cropped cuts keep their real photo)
  useEffect(() => {
    if (!hovered || isPhotoOnly || reverseFlatUrl || !artworkRef) return;
    let cancelled = false;
    const reverseSide = isBackPrimary ? 'front' : 'back';
    flattenGarmentCardPreview({
      isPhotoOnly: false,
      side: reverseSide,
      artworkDataUrl: isBackPrimary ? artworkRef : undefined,
      printZoneBounds: isBackPrimary
        ? { top: '26%', left: '52%', width: '20%', height: '20%' }
        : undefined,
      isChestCrest: isBackPrimary,
      maxWidth: 480,
    }).then((flatUrl) => {
      if (!cancelled) setReverseFlatUrl(flatUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [hovered, isPhotoOnly, isBackPrimary, artworkRef, reverseFlatUrl]);

  const metaPrefix =
    product.garmentType === 'tee' ? product.layoutLabel : garmentLabel;

  return (
    <article
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition-transform duration-200 hover:-translate-y-1"
    >
      {/* 1. Container: exact 4/5 obsidian showroom frame with ONE flattened low-res JPEG */}
      <div
        onClick={() => onOpenSubCollection(product)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenSubCollection(product);
          }
        }}
        className="relative aspect-[4/5] w-full cursor-pointer overflow-hidden bg-[#0A0A0A]"
      >
        <ProtectedMockup className="h-full w-full">
          <div className="relative h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
            {primaryFlatUrl ? (
              <img
                src={primaryFlatUrl}
                alt={`${product.name} ${product.gsm} GSM ${garmentLabel}`}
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
                alt={`${product.name} reverse view`}
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-0 transition-opacity duration-500 group-hover:opacity-100"
              />
            )}
          </div>
        </ProtectedMockup>

        {/* Subtle Sub-Collection Trigger Indicator */}
        {extraVariationsCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSubCollection(product);
            }}
            className="absolute left-3 top-3 z-10 rounded-full border border-white/15 bg-[#0A0A0A]/88 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#D4A359] backdrop-blur-xs transition-colors hover:border-[#D4A359] hover:text-[#F4F1EA] cursor-pointer"
          >
            +{extraVariationsCount} Variations
          </button>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickView(product);
          }}
          aria-label={`Quick view ${product.name}`}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0A]/85 text-[#F4F1EA] opacity-0 transition-opacity group-hover:opacity-100 hover:border-[#D4A359] cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Clean Product Metadata below image */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="text-[11px] text-[#9CA3AF]">
            {metaPrefix} · {product.gsm} GSM · {product.remaining} left
          </p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <button
              type="button"
              onClick={() => onOpenSubCollection(product)}
              className="text-left font-display text-sm font-semibold text-[#F4F1EA] transition-colors hover:text-[#D4A359] line-clamp-1 cursor-pointer"
            >
              {product.name}
            </button>
            <span className="font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums shrink-0">
              {formatINR(product.price)}
            </span>
          </div>
        </div>

        {/* Size Selector + Actions */}
        <div className="mt-4">
          <div className="grid grid-cols-5 gap-1">
            {SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => onSelectSize(product.id, sz)}
                className={`rounded py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  activeSize === sz
                    ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                    : 'bg-[#18181C] text-[#9CA3AF] hover:text-[#F4F1EA]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onTryInCloset(product)}
              className="rounded-md border border-white/14 py-2 text-[11px] font-medium text-[#F4F1EA] hover:border-[#D4A359] transition-colors cursor-pointer"
            >
              3D Closet
            </button>
            <button
              type="button"
              onClick={() => onAddToBag(product, activeSize)}
              className="rounded-md bg-[#F4F1EA] py-2 text-[11px] font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors cursor-pointer"
            >
              Add to Bag
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
