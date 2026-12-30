import React, { useEffect, useState } from 'react';
import { renderArtworkDataUrl } from '../lib/artworkRenderer';
import { buildFeatheredPrintFromPhoto } from '../lib/garment3d';
import { PrintZoneBounds, Product } from '../types';
import {
  flattenGarmentCardPreview,
  getGarmentTypeLabel,
  isStudioPhotoGarment,
  ProtectedMockup,
} from './ProtectedMockup';

interface TeeMockupProps {
  product: Product;
  className?: string;
  preferPhoto?: boolean;
  tintFilter?: string;
  printZoneBounds?: PrintZoneBounds;
}

/**
 * Shared flattened low-resolution garment preview wrapped in anti-theft protection.
 * Composites bespoke studio photos (hoodies, jackets, cropped cuts, bone editions)
 * or standard blank-tee overlays into ONE single protected JPEG <img>.
 */
export function TeeMockup({
  product,
  className = '',
  preferPhoto = true,
  tintFilter,
  printZoneBounds,
}: TeeMockupProps) {
  const [flatUrl, setFlatUrl] = useState<string>('');

  const isBack = product.printPlacement === 'back';
  const forcePhotoOnly =
    Boolean(product.heroImage) &&
    (preferPhoto || isStudioPhotoGarment(product.garmentType, product.baseColor));
  const filterCss = tintFilter && tintFilter !== 'none' ? tintFilter : undefined;

  const resolvedZone: PrintZoneBounds = printZoneBounds
    ? printZoneBounds
    : isBack && product.layoutStyle === 'full-bleed-back'
      ? { top: '24%', left: '25%', width: '50%', height: '50%' }
      : !isBack && product.layoutStyle === 'asym-chest-shoulder'
        ? { top: '28%', left: '52%', width: '20%', height: '20%' }
        : product.isIsolatedGraphic
          ? { top: '29%', left: '27%', width: '46%', height: '46%' }
          : { top: '28%', left: '27%', width: '46%', height: '44%' };

  useEffect(() => {
    let cancelled = false;

    if (forcePhotoOnly && product.heroImage) {
      flattenGarmentCardPreview({
        isPhotoOnly: true,
        photoSrc: product.heroImage,
        side: product.printPlacement,
        tintFilter: filterCss,
        maxWidth: 540,
      }).then((url) => {
        if (!cancelled) setFlatUrl(url);
      });
      return () => {
        cancelled = true;
      };
    }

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
            520,
            product.layoutStyle
          )
        );

    prepareArtwork.then((artUrl) => {
      if (cancelled) return;
      return flattenGarmentCardPreview({
        isPhotoOnly: false,
        side: product.printPlacement,
        artworkDataUrl: artUrl,
        printZoneBounds: resolvedZone,
        isIsolatedGraphic: Boolean(product.isIsolatedGraphic),
        tintFilter: filterCss,
        maxWidth: 540,
      }).then((url) => {
        if (!cancelled) setFlatUrl(url);
      });
    });

    return () => {
      cancelled = true;
    };
  }, [
    forcePhotoOnly,
    product.heroImage,
    product.printPlacement,
    product.isIsolatedGraphic,
    product.motif,
    product.accentHex,
    product.secondaryHex,
    product.name,
    product.layoutStyle,
    filterCss,
    resolvedZone.top,
    resolvedZone.left,
    resolvedZone.width,
    resolvedZone.height,
  ]);

  return (
    <ProtectedMockup className={`h-full w-full overflow-hidden bg-[#0A0A0A] ${className}`}>
      {flatUrl ? (
        <img
          src={flatUrl}
          alt={`${product.name} ${product.gsm} GSM ${getGarmentTypeLabel(product.garmentType)}`}
          draggable={false}
          className="h-full w-full object-contain pointer-events-none transition-transform duration-500 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="h-full w-full bg-[#0A0A0A]" aria-hidden="true" />
      )}
    </ProtectedMockup>
  );
}
