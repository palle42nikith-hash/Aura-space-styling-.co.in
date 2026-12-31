import React from 'react';
import { ArrowRight, Box, Layers, Lock, MoveUpRight } from 'lucide-react';
import { formatINR } from '../config/pricing';
import { HERO_ASSETS, PRODUCTS } from '../data/catalog';
import { Product, RoutePage } from '../types';
import { TeeMockup } from './TeeMockup';

interface HomePageProps {
  onNavigate: (page: RoutePage) => void;
  onSelectProductForCloset: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
}

export function HomePage({ onNavigate, onSelectProductForCloset, onQuickAdd }: HomePageProps) {
  const featured = PRODUCTS.filter((p) => p.featured).slice(0, 3);

  return (
    <div className="cosmic-canvas">
      {/* 1. Hero Drop Campaign Banner */}
      <section className="relative overflow-hidden border-b border-white/8">
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-stretch lg:grid-cols-12">
          {/* Editorial Copy */}
          <div className="relative z-10 flex flex-col justify-center px-5 py-16 sm:px-8 lg:col-span-5 lg:px-12 lg:py-24">
            <p className="font-mono text-xs tracking-[0.2em] text-[#D4A359] uppercase">
              Drop 01 &amp; Drop 02 · Archive Release
            </p>
            <h1 className="mt-5 font-display text-[clamp(2.4rem,4.4vw,4rem)] font-bold leading-[1.04] tracking-[-0.02em] text-[#F4F1EA]">
              Heavyweight silhouettes forged in obsidian.
            </h1>
            <p className="mt-6 max-w-[44ch] text-[15px] leading-relaxed text-[#A1A1AA]">
              240–260 GSM super-combed oversized tees inspired by late-night machines, original ink-wash
              warriors, and timeless mythology. Shipped in numbered magnetic collector boxes.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-2 rounded-md bg-[#F4F1EA] px-6 py-3.5 text-sm font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Shop Drops
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                onClick={() => onNavigate('closet')}
                className="inline-flex items-center gap-2 rounded-md border border-white/20 bg-white/5 px-6 py-3.5 text-sm font-semibold text-[#F4F1EA] hover:border-[#D4A359] hover:text-[#D4A359] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Enter 3D Closet
              </button>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-6 text-xs text-[#9CA3AF]">
              <span>240–260 GSM Cotton</span>
              <span aria-hidden="true">·</span>
              <span>Limited Numbered Runs</span>
              <span aria-hidden="true">·</span>
              <span>UPI, Card &amp; COD Across India</span>
            </div>
          </div>

          {/* Dominant Campaign Visual */}
          <div className="relative min-h-[340px] lg:col-span-7 lg:min-h-[600px]">
            <img
              src={HERO_ASSETS.heroBanner}
              alt="AURA SPACE obsidian heavyweight oversized t-shirt on basalt pedestal under golden rim lighting"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0A0A0A] via-[#0A0A0A]/25 to-transparent lg:w-1/2" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/70 via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* 2. Dual-Mode Portal */}
      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12">
        <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="font-mono text-xs tracking-[0.18em] text-[#9CA3AF] uppercase">
              Two Ways to Collect
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#F4F1EA]">
              Choose your shopping mode.
            </h2>
          </div>
          <p className="max-w-md text-sm text-[#9CA3AF]">
            Browse all 29 drop silhouettes rapidly in Quick Shop, or inspect garments inside the
            interactive 3D mansion walk-in wardrobe.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* 3D Mansion Closet Card */}
          <div
            onClick={() => onNavigate('closet')}
            className="group relative min-h-[380px] cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-[#121214] lg:col-span-7"
          >
            <img
              src={HERO_ASSETS.closetPortal}
              alt="Luxury dark walnut walk-in mansion wardrobe with warm golden LED lighting"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/45 to-transparent" />
            <div className="absolute bottom-0 left-0 right-0 p-7 sm:p-9">
              <div className="flex items-center gap-2 text-xs text-[#D4A359] font-mono">
                <span>Interactive 3D</span>
                <span aria-hidden="true">·</span>
                <span>Three.js Wardrobe</span>
              </div>
              <h3 className="mt-2 font-display text-2xl font-semibold text-[#F4F1EA] sm:text-3xl">
                Enter the Mansion Closet
              </h3>
              <p className="mt-2 max-w-lg text-sm text-[#D4D4D8]">
                Click hanging tees to swap prints onto the central mannequin in real time. Switch
                lighting presets between Warm Mansion, Midnight Neon, and Studio Daylight.
              </p>
              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#F4F1EA] group-hover:text-[#D4A359] transition-colors">
                Launch 3D Closet
                <MoveUpRight className="h-4 w-4" />
              </span>
            </div>
          </div>

          {/* Design Lab Portal Card */}
          <div
            onClick={() => onNavigate('design-lab')}
            className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#121214] p-7 sm:p-9 cursor-pointer lg:col-span-5"
            style={{
              backgroundImage:
                'radial-gradient(circle at 85% 15%, rgba(6, 182, 212, 0.14), transparent 50%), radial-gradient(circle at 15% 85%, rgba(212, 163, 89, 0.12), transparent 55%)',
            }}
          >
            <div>
              <div className="flex items-center gap-2 text-xs text-[#06B6D4] font-mono">
                <span>Custom Print Studio</span>
                <span aria-hidden="true">·</span>
                <span>AI Prompt Engine</span>
              </div>
              <h3 className="mt-3 font-display text-2xl font-semibold text-[#F4F1EA] sm:text-3xl">
                Design Lab
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#A1A1AA]">
                Build a one-off heavyweight commission on our interactive print canvas. Upload
                PNG/SVG artwork, add typography stamps, or generate copyright-safe streetwear
                illustrations and equip them straight into the 3D Closet.
              </p>

              <div className="mt-8 space-y-3 border-t border-white/10 pt-6 text-xs text-[#D4D4D8]">
                <div className="flex items-center justify-between">
                  <span className="text-[#9CA3AF]">Safe Print Zones</span>
                  <span className="font-mono">Chest · Front · Back · Sleeve</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9CA3AF]">Fulfillment Output</span>
                  <span className="font-mono">300 DPI DTF PNG + Mockup</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#9CA3AF]">Daily Free AI Credits</span>
                  <span className="font-mono text-[#D4A359]">5 Generations / Day</span>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#F4F1EA] group-hover:text-[#06B6D4] transition-colors">
                <Layers className="h-4 w-4" />
                Open Design Lab
              </span>
              <ArrowRight className="h-4 w-4 text-[#9CA3AF] group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Featured Collectibles */}
      <section className="border-y border-white/8 bg-[#0D0D0F]/70 py-20">
        <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-xs tracking-[0.18em] text-[#D4A359] uppercase">
                Featured Editions
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight text-[#F4F1EA]">
                Iron &amp; Ink / Eternal Echo
              </h2>
            </div>
            <button
              onClick={() => onNavigate('shop')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4A359] hover:text-[#F4F1EA] transition-colors whitespace-nowrap cursor-pointer"
            >
              View all 29 pieces
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
            {featured.map((product) => (
              <article
                key={product.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#121214] transition-transform duration-200 hover:-translate-y-1"
              >
                <div
                  onClick={() => onSelectProductForCloset(product)}
                  className="aspect-[4/5] cursor-pointer overflow-hidden bg-[#0A0A0A]"
                >
                  <TeeMockup product={product} preferPhoto />
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <p className="text-xs text-[#9CA3AF]">
                      {product.dropLabel} · {product.gsm} GSM
                    </p>
                    <div className="mt-1.5 flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-base font-semibold text-[#F4F1EA]">
                        {product.name}
                      </h3>
                      <span className="font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums shrink-0">
                        {formatINR(product.price)}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => onSelectProductForCloset(product)}
                      className="rounded-md border border-white/15 py-2.5 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] transition-colors cursor-pointer"
                    >
                      Try in 3D
                    </button>
                    <button
                      onClick={() => onQuickAdd(product)}
                      className="rounded-md bg-[#F4F1EA] py-2.5 text-xs font-semibold text-[#0A0A0A] hover:bg-[#D4A359] transition-colors cursor-pointer"
                    >
                      Add to Bag
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Collectible Unboxing Experience */}
      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="overflow-hidden rounded-xl border border-white/10 lg:col-span-6">
            <img
              src={HERO_ASSETS.unboxingBox}
              alt="Matte-black magnetic rigid collector streetwear box with brushed gold authenticity card"
              referrerPolicy="no-referrer"
              className="aspect-[4/3] h-full w-full object-cover"
            />
          </div>
          <div className="lg:col-span-6 lg:pl-6">
            <p className="font-mono text-xs tracking-[0.18em] text-[#D4A359] uppercase">
              Collectible Unboxing
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#F4F1EA] sm:text-4xl">
              Packaged like an artifact, not a polybag.
            </h2>
            <p className="mt-5 max-w-[52ch] text-[15px] leading-relaxed text-[#A1A1AA]">
              Every Drop 01 and Drop 02 garment arrives housed inside a matte-black rigid magnetic
              box wrapped in frosted parchment tissue, paired with a brushed brass edition card
              stamped with its serial number out of the batch.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 border-t border-white/10 pt-6 sm:grid-cols-3 text-xs">
              <div>
                <p className="font-mono text-[#D4A359]">01. Rigid Box</p>
                <p className="mt-1 text-[#9CA3AF]">Magnetic matte-black archive case</p>
              </div>
              <div>
                <p className="font-mono text-[#D4A359]">02. Serial Card</p>
                <p className="mt-1 text-[#9CA3AF]">Brushed brass edition authentication</p>
              </div>
              <div>
                <p className="font-mono text-[#D4A359]">03. Live Tracking</p>
                <p className="mt-1 text-[#9CA3AF]">End-to-end Shiprocket milestone updates</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate('story')}
                className="inline-flex items-center gap-2 rounded-md border border-white/18 px-5 py-3 text-xs font-semibold text-[#F4F1EA] hover:border-[#D4A359] transition-colors cursor-pointer"
              >
                <Box className="h-4 w-4" />
                Read Brand Story
              </button>
              <button
                onClick={() => onNavigate('track')}
                className="inline-flex items-center gap-2 rounded-md px-4 py-3 text-xs font-medium text-[#9CA3AF] hover:text-[#F4F1EA] transition-colors cursor-pointer"
              >
                Track an Order
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-2 rounded-md border border-white/10 px-4 py-3 text-xs font-medium text-[#9CA3AF] hover:border-[#D4A359] hover:text-[#D4A359] transition-colors cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                Admin
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
