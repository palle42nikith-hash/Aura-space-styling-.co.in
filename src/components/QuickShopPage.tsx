import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Search, ShieldCheck, Sparkles, Upload, X } from 'lucide-react';
import { formatINR } from '../config/pricing';
import { PRODUCTS } from '../data/catalog';
import {
  CustomDesignPayload,
  DropId,
  GarmentType,
  Product,
  ProductCategory,
  ProductVariation,
  RoutePage,
  ShirtSize,
  StoreTab,
} from '../types';
import { CustomAiTeeBuilderModal } from './CustomAiTeeBuilderModal';
import { CustomAiTeeCard } from './CustomAiTeeCard';
import { Product3DViewer } from './Product3DViewer';
import { ProductCard } from './ProductCard';
import { getGarmentTypeLabel, ProtectedMockup } from './ProtectedMockup';
import { SubCollectionModal } from './SubCollectionModal';
import { TeeMockup } from './TeeMockup';

interface QuickShopPageProps {
  onAddToBag: (product: Product, size: ShirtSize) => void;
  onAddVariationToBag: (product: Product, variation: ProductVariation, size: ShirtSize) => void;
  onAddCustomToBag: (payload: CustomDesignPayload, unitPrice: number, size: ShirtSize) => void;
  onTryInCloset: (product: Product, variation?: ProductVariation) => void;
  onCustomizeInLab: (product: Product) => void;
  onNavigate: (page: RoutePage) => void;
}

const SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];
const STORE_TABS: Array<{ id: StoreTab; label: string; subtitle: string }> = [
  {
    id: 'mens',
    label: "Men's Wear",
    subtitle: 'Heavyweight 240–440 GSM boxy drop-shoulder tees, hoodies & street jackets',
  },
  {
    id: 'kids',
    label: "Kids Wear (Ages 3–8)",
    subtitle: 'Printed aesthetic 200–320 GSM tees & cozy fleece hoodies for boys and girls',
  },
  {
    id: 'womens',
    label: "Women's Wear",
    subtitle: 'Tailored 220–400 GSM hoodies, boxy cropped tees, fitted baby tees & cropped hoodies',
  },
  {
    id: 'custom',
    label: 'Custom',
    subtitle: 'AI Tee Builder & Transparent PNG Print Lab',
  },
];
const MENS_FILTERS: Array<{ id: GarmentType | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'tee', label: 'Tees' },
  { id: 'hoodie', label: 'Hoodies' },
  { id: 'jacket', label: 'Jackets' },
];
const KIDS_FILTERS: Array<{ id: GarmentType | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'tee', label: 'Tees' },
  { id: 'hoodie', label: 'Hoodies' },
  { id: 'cropped-tee', label: 'Cropped Tees' },
];
const WOMENS_FILTERS: Array<{ id: GarmentType | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'hoodie', label: 'Hoodies' },
  { id: 'cropped-hoodie', label: 'Cropped Hoodies' },
  { id: 'cropped-tee', label: 'Cropped Tees' },
  { id: 'baby-tee', label: 'Baby Tees' },
];
const CATEGORIES: Array<{ id: ProductCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Themes' },
  { id: 'cars', label: 'Cars' },
  { id: 'anime', label: 'Anime Vibes' },
  { id: 'mythology', label: 'Mythology' },
];

export function QuickShopPage({
  onAddToBag,
  onAddVariationToBag,
  onAddCustomToBag,
  onTryInCloset,
  onCustomizeInLab,
  onNavigate,
}: QuickShopPageProps) {
  const [storeTab, setStoreTab] = useState<StoreTab>('mens');
  const [garmentFilter, setGarmentFilter] = useState<GarmentType | 'all'>('all');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [dropFilter, setDropFilter] = useState<DropId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, ShirtSize>>({});
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [subCollectionProduct, setSubCollectionProduct] = useState<Product | null>(null);
  const [aiBuilderOpen, setAiBuilderOpen] = useState(false);
  const [quickViewMode, setQuickViewMode] = useState<'photo' | '3d'>('photo');

  useEffect(() => {
    if (!quickViewProduct) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickViewProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [quickViewProduct]);

  const tabCounts = useMemo(() => {
    const mens = PRODUCTS.filter((p) => p.audience === 'mens').length;
    const kids = PRODUCTS.filter((p) => p.audience === 'kids').length;
    const womens = PRODUCTS.filter((p) => p.audience === 'womens').length;
    return { mens, kids, womens };
  }, []);

  const filteredProducts = useMemo(() => {
    if (storeTab === 'custom') return [];
    const q = searchQuery.trim().toLowerCase();
    return PRODUCTS.filter((p) => {
      if (storeTab === 'mens' && p.audience !== 'mens') return false;
      if (storeTab === 'kids' && p.audience !== 'kids') return false;
      if (storeTab === 'womens' && p.audience !== 'womens') return false;
      if (garmentFilter !== 'all' && p.garmentType !== garmentFilter) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (dropFilter !== 'all' && p.dropId !== dropFilter) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [storeTab, garmentFilter, category, dropFilter, searchQuery]);

  const silhouetteFilters =
    storeTab === 'womens' ? WOMENS_FILTERS : storeTab === 'kids' ? KIDS_FILTERS : MENS_FILTERS;
  const showCustomTile =
    garmentFilter === 'all' && category === 'all' && dropFilter === 'all' && !searchQuery.trim();
  const getSize = (productId: string): ShirtSize => selectedSizes[productId] || 'L';
  const activeTabMeta = STORE_TABS.find((t) => t.id === storeTab) || STORE_TABS[0];

  return (
    <div className="cosmic-canvas min-h-screen">
      <div className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8 lg:px-12">
        {/* Clean 3-Tab Top-Level Store Division */}
        <div
          role="tablist"
          aria-label="Store department"
          className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5"
        >
          <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-white/12 bg-[#121214] p-1">
            {STORE_TABS.map((tab) => {
              const active = storeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => {
                    setStoreTab(tab.id);
                    setGarmentFilter('all');
                    setCategory('all');
                    setDropFilter('all');
                    setSearchQuery('');
                  }}
                  className={`rounded-md px-5 py-2.5 text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? tab.id === 'custom'
                        ? 'bg-[#D4A359] text-[#0A0A0A]'
                        : 'bg-[#F4F1EA] text-[#0A0A0A]'
                      : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                  }`}
                >
                  {tab.label}
                  {tab.id !== 'custom' && (
                    <span className={`ml-1.5 font-mono text-[10px] ${active ? 'opacity-70' : 'opacity-50'}`}>
                      ({tab.id === 'mens' ? tabCounts.mens : tab.id === 'kids' ? tabCounts.kids : tabCounts.womens})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            onClick={() => onNavigate('closet')}
            className="rounded-md border border-[#D4A359]/50 bg-[#D4A359]/10 px-4 py-2.5 text-xs font-semibold text-[#D4A359] hover:bg-[#D4A359] hover:text-[#0A0A0A] transition-colors whitespace-nowrap cursor-pointer"
          >
            Enter 3D Closet
          </button>
        </div>

        {/* Header Row */}
        <div className="flex flex-col justify-between gap-6 pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono text-xs tracking-[0.18em] text-[#D4A359] uppercase">
              {activeTabMeta.label}
              {storeTab !== 'custom' ? ` · ${filteredProducts.length} Editions` : ' · Made to Order'}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#F4F1EA] sm:text-4xl">
              {storeTab === 'custom'
                ? 'Custom Print Studio'
                : storeTab === 'kids'
                ? "Kids' Streetwear Catalog"
                : storeTab === 'womens'
                ? "Women's Streetwear Catalog"
                : "Men's Streetwear Catalog"}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-[#9CA3AF]">
              {storeTab === 'custom'
                ? 'Design with AI prompts or upload your own transparent 300 DPI PNG. Previews are watermarked; final print-ready artwork stays strictly private for our print studio.'
                : `${activeTabMeta.subtitle}. Every base garment includes a main edition plus 2 sub-collection variations.`}
            </p>
          </div>

          {storeTab !== 'custom' && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search silhouettes..."
                className="w-full rounded-md border border-white/12 bg-[#121214] py-2.5 pl-9 pr-3 text-xs text-[#F4F1EA] placeholder:text-[#71717A] focus:border-[#D4A359] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* CUSTOM TAB */}
        {storeTab === 'custom' ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Custom AI Tee Builder Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D4A359]/35 bg-[#121214]">
                <ProtectedMockup
                  watermarkText="AURA SPACE · PREVIEW"
                  className="aspect-[16/10] w-full overflow-hidden bg-[#0A0A0A]"
                >
                  <img
                    src="/assets/blank-tee-front.png"
                    alt="Custom AI heavyweight tee preview"
                    draggable={false}
                    className="h-full w-full object-contain pointer-events-none opacity-90"
                  />
                  <div className="pointer-events-none absolute left-[34%] top-[22%] flex h-[48%] w-[32%] flex-col items-center justify-center rounded-lg border border-dashed border-[#D4A359]/60 bg-[#0A0A0A]/55 p-3 text-center">
                    <Sparkles className="h-6 w-6 text-[#D4A359]" />
                    <span className="mt-2 font-mono text-[10px] tracking-[0.14em] text-[#F4F1EA] uppercase">
                      AI Generator
                    </span>
                  </div>
                </ProtectedMockup>

                <div className="p-6 sm:p-8 space-y-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="font-display text-2xl font-bold text-[#F4F1EA]">
                      Custom AI Tee Builder
                    </h2>
                    <span className="font-mono text-sm font-semibold text-[#D4A359] tabular-nums">
                      {formatINR(2299)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#A1A1AA]">
                    Describe your graphic, choose a style direction, tune scale, contrast, brightness, and
                    ink opacity live across 5 heavyweight cotton colorways.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setAiBuilderOpen(true)}
                      className="inline-flex items-center gap-2 rounded-md bg-[#D4A359] px-5 py-3 text-xs font-bold text-[#0A0A0A] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Launch AI Tee Builder
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('design-lab')}
                      className="inline-flex items-center gap-1.5 rounded-md border border-white/15 px-5 py-3 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] transition-colors cursor-pointer"
                    >
                      Full AI Studio
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Upload Transparent PNG Lab Card */}
              <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#121214]">
                <ProtectedMockup
                  watermarkText="AURA SPACE · PREVIEW"
                  className="aspect-[16/10] w-full overflow-hidden bg-[#0A0A0A]"
                >
                  <img
                    src="/assets/blank-tee-back.png"
                    alt="Upload transparent PNG tee mockup preview"
                    draggable={false}
                    className="h-full w-full object-contain pointer-events-none opacity-90"
                  />
                  <div className="pointer-events-none absolute left-[32%] top-[19%] flex h-[54%] w-[36%] flex-col items-center justify-center rounded-lg border border-dashed border-[#06B6D4]/60 bg-[#0A0A0A]/55 p-3 text-center">
                    <Upload className="h-6 w-6 text-[#06B6D4]" />
                    <span className="mt-2 font-mono text-[10px] tracking-[0.14em] text-[#F4F1EA] uppercase">
                      300 DPI PNG Upload
                    </span>
                  </div>
                </ProtectedMockup>

                <div className="p-6 sm:p-8 space-y-4">
                  <div className="flex items-baseline justify-between gap-4">
                    <h2 className="font-display text-2xl font-bold text-[#F4F1EA]">
                      Custom Design Lab (PNG)
                    </h2>
                    <span className="font-mono text-sm font-semibold text-[#06B6D4] tabular-nums">
                      240–260 GSM
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#A1A1AA]">
                    Upload your own transparent PNG artwork with automatic transparency &amp; DPI checks,
                    switch between 2D Flat-Lay and 3D Drape, and read the 10-step creator guide.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => onNavigate('custom-lab')}
                      className="inline-flex items-center gap-2 rounded-md bg-[#F4F1EA] px-5 py-3 text-xs font-bold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Open Custom Design Lab
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quiet Mockup Protection Notice */}
            <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#121214] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#D4A359]" />
                <div>
                  <p className="text-xs font-semibold text-[#F4F1EA]">
                    Private Print-Ready Vault Active
                  </p>
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    Customer bag and order receipts show a low-resolution watermarked preview only. Raw
                    300 DPI print files are securely routed to our fulfillment studio upon checkout.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Interactive Filter Controls (Garment Type + Theme + Drop) */}
            <div className="mb-6 flex flex-col gap-3 border-t border-white/8 pt-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* Gender-Specific Silhouette Sub-Filter */}
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/12 bg-[#121214] p-1">
                  {silhouetteFilters.map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setGarmentFilter(g.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        garmentFilter === g.id
                          ? 'bg-[#D4A359] text-[#0A0A0A]'
                          : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                {/* Theme Category Filter */}
                <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#121214] p-1">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => setCategory(cat.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        category === cat.id
                          ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                          : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Drop Filter */}
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/10 bg-[#121214] p-1 w-fit">
                {[
                  { id: 'all' as const, label: 'All Drops' },
                  { id: 'iron-and-ink' as const, label: 'Drop 01 · Iron & Ink' },
                  { id: 'eternal-echo' as const, label: 'Drop 02 · Eternal Echo' },
                ].map((drop) => (
                  <button
                    key={drop.id}
                    onClick={() => setDropFilter(drop.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      dropFilter === drop.id
                        ? 'bg-[#D4A359] text-[#0A0A0A]'
                        : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {drop.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            {filteredProducts.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-[#121214] py-20 text-center">
                <p className="text-sm text-[#9CA3AF]">No editions matched your filters.</p>
                <button
                  onClick={() => {
                    setGarmentFilter('all');
                    setCategory('all');
                    setDropFilter('all');
                    setSearchQuery('');
                  }}
                  className="mt-4 rounded-md border border-white/18 px-4 py-2 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    activeSize={getSize(product.id)}
                    onSelectSize={(productId, size) =>
                      setSelectedSizes((prev) => ({ ...prev, [productId]: size }))
                    }
                    onOpenSubCollection={setSubCollectionProduct}
                    onQuickView={setQuickViewProduct}
                    onTryInCloset={(p) => onTryInCloset(p)}
                    onAddToBag={onAddToBag}
                  />
                ))}
                {showCustomTile && (
                  <CustomAiTeeCard onOpenBuilder={() => setAiBuilderOpen(true)} />
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Quick-View Modal */}
      {quickViewProduct &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm"
            onClick={() => setQuickViewProduct(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="grid max-h-[92vh] w-full max-w-4xl grid-cols-1 overflow-y-auto rounded-xl border border-white/14 bg-[#121214] md:grid-cols-2 md:overflow-hidden"
            >
            <div className="relative aspect-[3/4] md:aspect-auto md:min-h-[500px] bg-[#0B0B0E]">
              {quickViewMode === 'photo' ? (
                <TeeMockup product={quickViewProduct} preferPhoto />
              ) : (
                <Product3DViewer product={quickViewProduct} />
              )}
              <div className="absolute left-3 top-3 z-10 flex items-center gap-1 rounded-md border border-white/15 bg-[#0D0D0F]/92 p-0.5">
                <button
                  onClick={() => setQuickViewMode('photo')}
                  className={`rounded px-2.5 py-1 text-[10px] font-medium cursor-pointer ${
                    quickViewMode === 'photo'
                      ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                      : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                  }`}
                >
                  Studio Photo
                </button>
                <button
                  onClick={() => setQuickViewMode('3d')}
                  className={`rounded px-2.5 py-1 text-[10px] font-medium cursor-pointer ${
                    quickViewMode === '3d'
                      ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                      : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
                  }`}
                >
                  3D Spin
                </button>
              </div>
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-8">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <p className="font-mono text-xs text-[#D4A359]">
                    {quickViewProduct.dropLabel} ·{' '}
                    {getGarmentTypeLabel(quickViewProduct.garmentType)}
                  </p>
                  <button
                    onClick={() => setQuickViewProduct(null)}
                    aria-label="Close quick view"
                    className="rounded-md p-1 text-[#9CA3AF] hover:text-[#F4F1EA] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h2 className="mt-2 font-display text-2xl font-bold text-[#F4F1EA]">
                  {quickViewProduct.name}
                </h2>
                <p className="mt-2 font-mono text-xl font-semibold text-[#F4F1EA] tabular-nums">
                  {formatINR(quickViewProduct.price)}
                </p>

                <p className="mt-4 text-sm leading-relaxed text-[#A1A1AA]">
                  {quickViewProduct.description}
                </p>

                <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs text-[#9CA3AF]">
                  <div className="flex justify-between">
                    <span>Fabric Weight</span>
                    <span className="font-mono text-[#F4F1EA]">
                      {quickViewProduct.gsm} GSM Heavyweight
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Silhouette</span>
                    <span className="text-[#F4F1EA]">{quickViewProduct.fit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Composition Cut</span>
                    <span className="text-[#D4A359]">{quickViewProduct.layoutLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Print Placement</span>
                    <span className="capitalize text-[#F4F1EA]">
                      {quickViewProduct.printPlacement} Print
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Batch Remaining</span>
                    <span className="font-mono text-[#D4A359] tabular-nums">
                      {quickViewProduct.remaining} / {quickViewProduct.editionSize}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <div className="grid grid-cols-5 gap-1.5">
                  {SIZES.map((sz) => (
                    <button
                      key={sz}
                      onClick={() =>
                        setSelectedSizes((prev) => ({ ...prev, [quickViewProduct.id]: sz }))
                      }
                      className={`rounded py-2 text-xs font-medium cursor-pointer ${
                        getSize(quickViewProduct.id) === sz
                          ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                          : 'bg-[#18181C] text-[#9CA3AF] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {sz}
                    </button>
                  ))}
                </div>

                <button
                  onClick={() => {
                    onAddToBag(quickViewProduct, getSize(quickViewProduct.id));
                    setQuickViewProduct(null);
                  }}
                  className="w-full rounded-md bg-[#F4F1EA] py-3 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors cursor-pointer"
                >
                  Add to Bag — {formatINR(quickViewProduct.price)}
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      onTryInCloset(quickViewProduct);
                      setQuickViewProduct(null);
                    }}
                    className="rounded-md border border-white/15 py-2.5 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] cursor-pointer"
                  >
                    Equip in 3D Closet
                  </button>
                  <button
                    onClick={() => {
                      onCustomizeInLab(quickViewProduct);
                      setQuickViewProduct(null);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#06B6D4]/40 py-2.5 text-xs font-medium text-[#06B6D4] hover:bg-[#06B6D4]/10 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Design Lab
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Sub-Collection Drawer / Modal (Main + 2 Variations) */}
      <SubCollectionModal
        product={subCollectionProduct}
        onClose={() => setSubCollectionProduct(null)}
        onAddVariationToBag={onAddVariationToBag}
        onOpenInCloset={(product, variation) => onTryInCloset(product, variation)}
      />

      {/* Custom AI Tee Builder Modal */}
      <CustomAiTeeBuilderModal
        isOpen={aiBuilderOpen}
        onClose={() => setAiBuilderOpen(false)}
        onAddCustomToBag={onAddCustomToBag}
      />
    </div>
  );
}
