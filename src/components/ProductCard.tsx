import React, { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { formatINR } from '../config/pricing';
import { renderArtworkDataUrl } from '../lib/artworkRenderer';
import { buildFeatheredPrintFromPhoto } from '../lib/garment3d';
import { analyzeImageAndGenerateTypography } from '../lib/imageTypographyEngine';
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
  const [activeSide, setActiveSide] = useState<'front' | 'back'>(product.printPlacement);
  const [currentFlatUrl, setCurrentFlatUrl] = useState<string>('');
  const [artworkRef, setArtworkRef] = useState<string>('');

  const isBackPrimary = product.printPlacement === 'back';
  const isPhotoOnly = isStudioPhotoGarment(product.garmentType, product.baseColor) && Boolean(product.heroImage);
  const extraVariationsCount = Math.max(0, (product.variations?.length || 1) - 1);
  const garmentLabel = getGarmentTypeLabel(product.garmentType);

  useEffect(() => {
    let cancelled = false;
    const isMainSide = activeSide === product.printPlacement;
    const isLightFabric = product.baseColor === 'bone';

    const analysis = analyzeImageAndGenerateTypography(
      product.name,
      product.motif,
      product.category,
      product.accentHex
    );

    const oppositeTypography = isMainSide
      ? undefined
      : {
          primary: product.quoteTitle || analysis.tones.minimalist.primary,
          secondary: product.quoteSubtitle || analysis.tones.minimalist.secondary,
          side: activeSide,
          accentColor: product.accentColor || analysis.dominantAccentColor,
          isLightFabric,
        };

    // Opposite side on ANY garment (including photo-only hoodies/jackets/women's/kids bone cuts)
    // renders the color-matched garment blank with its unique detailed wrapped quote
    if (!isMainSide) {
      flattenGarmentCardPreview({
        isPhotoOnly: false,
        baseColor: product.baseColor,
        side: activeSide,
        oppositeTypography,
        maxWidth: 480,
      }).then((flatUrl) => {
        if (!cancelled) setCurrentFlatUrl(flatUrl);
      });
      return () => {
        cancelled = true;
      };
    }

    if (isPhotoOnly && product.heroImage) {
      flattenGarmentCardPreview({
        isPhotoOnly: true,
        baseColor: product.baseColor,
        photoSrc: product.heroImage,
        side: activeSide,
        maxWidth: 480,
      }).then((flatUrl) => {
        if (!cancelled) setCurrentFlatUrl(flatUrl);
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
        baseColor: product.baseColor,
        side: activeSide,
        artworkDataUrl: artUrl,
        printZoneBounds: zone,
        isIsolatedGraphic: Boolean(product.isIsolatedGraphic),
        maxWidth: 480,
      }).then((flatUrl) => {
        if (!cancelled) setCurrentFlatUrl(flatUrl);
      });
    });

    return () => {
      cancelled = true;
    };
  }, [activeSide, isPhotoOnly, product]);

  const metaPrefix =
    product.garmentType === 'tee' ? product.layoutLabel : garmentLabel;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition-transform duration-200 hover:-translate-y-1">
      {/* 1. Container: exact 4/5 obsidian showroom frame with pill toggle */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0A0A0A]">
        <ProtectedMockup className="h-full w-full">
          <div className="relative h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]">
            {currentFlatUrl ? (
              <img
                src={currentFlatUrl}
                alt={`${product.name} ${product.gsm} GSM ${garmentLabel} (${activeSide})`}
                draggable={false}
                className="h-full w-full object-contain pointer-events-none"
              />
            ) : (
              <div className="h-full w-full bg-[#0A0A0A]" aria-hidden="true" />
            )}
          </div>
        </ProtectedMockup>

        {/* Full-card accessible click layer sitting above the z-[5] mockup shield and below z-20 controls */}
        <button
          type="button"
          onClick={() => onOpenSubCollection(product)}
          aria-label={`Open ${product.name} sub-collection (${extraVariationsCount + 1} editions)`}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4A359]"
        />

        {/* Visibly Rendered Front / Back Pill Toggle Button */}
        <div className="absolute right-3 top-3 z-20 inline-flex rounded-full border border-white/20 bg-[#0A0A0A]/90 p-0.5 shadow-lg backdrop-blur-md">
          {(['front', 'back'] as const).map((side) => {
            const active = activeSide === side;
            return (
              <button
                key={side}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveSide(side);
                }}
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#D4A359] text-[#0A0A0A]'
                    : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                }`}
              >
                {side}
              </button>
            );
          })}
        </div>

        {/* Sub-Collection Trigger Indicator */}
        {extraVariationsCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenSubCollection(product);
            }}
            className="absolute left-3 top-3 z-20 rounded-full border border-white/15 bg-[#0A0A0A]/88 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#D4A359] backdrop-blur-xs transition-colors hover:border-[#D4A359] hover:text-[#F4F1EA] cursor-pointer"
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
          className="absolute right-3 bottom-3 z-20 flex h-8 w-8 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0A]/85 text-[#F4F1EA] opacity-90 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 hover:border-[#D4A359] cursor-pointer"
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
                className={`rounded-md py-1 text-center font-mono text-xs font-semibold transition-colors cursor-pointer ${
                  activeSize === sz
                    ? 'bg-[#D4A359] text-[#0A0A0A]'
                    : 'border border-white/10 bg-[#0A0A0A] text-[#9CA3AF] hover:border-white/30 hover:text-[#F4F1EA]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onAddToBag(product, activeSize)}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-4 py-2.5 text-xs font-bold text-[#F4F1EA] transition-colors hover:bg-[#D4A359] hover:text-[#0A0A0A] cursor-pointer"
          >
            Add to Bag · {formatINR(product.price)}
          </button>

          <button
            type="button"
            onClick={() => onTryInCloset(product)}
            className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0A0A0A] px-3 py-2 text-[11px] font-medium text-[#D4D4D8] transition-colors hover:border-[#D4A359] hover:text-[#F4F1EA] cursor-pointer"
          >
            Try in 3D Closet
          </button>
        </div>
      </div>
    </article>
  );
}
