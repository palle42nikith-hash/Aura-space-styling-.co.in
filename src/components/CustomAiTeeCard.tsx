import React from 'react';
import { Sparkles } from 'lucide-react';
import { formatINR } from '../config/pricing';

interface CustomAiTeeCardProps {
  onOpenBuilder: () => void;
  basePrice?: number;
}

export function CustomAiTeeCard({ onOpenBuilder, basePrice = 2299 }: CustomAiTeeCardProps) {
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpenBuilder}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenBuilder();
        }
      }}
      className="group flex flex-col overflow-hidden rounded-xl border border-[#D4A359]/35 bg-[#121214] transition-all duration-200 hover:-translate-y-1 hover:border-[#D4A359] cursor-pointer"
    >
      {/* Matching 4/5 obsidian blank tee canvas */}
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#0A0A0A]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(212,163,89,0.16),rgba(6,182,212,0.08)_45%,transparent_72%)]" />
        <img
          src="/assets/blank-tee-front.png"
          alt="Design your own custom AI heavyweight tee"
          className="h-full w-full object-contain pointer-events-none opacity-85 transition-transform duration-500 ease-out group-hover:scale-[1.03] group-hover:opacity-100"
        />

        {/* Safe Print Zone Guide Preview */}
        <div className="pointer-events-none absolute top-[22%] left-[27%] flex h-[48%] w-[46%] flex-col items-center justify-center rounded-lg border border-dashed border-[#D4A359]/55 bg-[#0A0A0A]/45 p-3 text-center transition-colors group-hover:border-[#06B6D4]/80">
          <Sparkles className="h-5 w-5 text-[#D4A359] transition-colors group-hover:text-[#06B6D4]" />
          <p className="mt-2 font-mono text-[10px] tracking-[0.14em] text-[#F4F1EA] uppercase">
            Your Artwork
          </p>
          <p className="mt-1 text-[10px] text-[#9CA3AF]">Front &amp; Back AI DTF</p>
        </div>

        <span className="absolute left-3 top-3 rounded-full border border-[#06B6D4]/40 bg-[#0A0A0A]/88 px-2.5 py-1 text-[10px] font-medium tracking-wide text-[#06B6D4]">
          Interactive Studio
        </span>
      </div>

      {/* Matching Metadata */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <p className="text-[11px] text-[#D4A359]">5 Colorways · 260 GSM · Made to Order</p>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <h3 className="font-display text-sm font-semibold text-[#F4F1EA] line-clamp-1">
              Design Your Own — Custom AI Tee
            </h3>
            <span className="font-mono text-sm font-semibold text-[#F4F1EA] tabular-nums shrink-0">
              {formatINR(basePrice)}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-[#9CA3AF]">
            Chat to generate front or back graphics, tune ink sliders live, and pick your cotton shade.
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenBuilder();
          }}
          className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#D4A359] py-2.5 text-xs font-semibold text-[#0A0A0A] transition-colors hover:bg-[#F4F1EA] cursor-pointer"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Open AI Tee Builder
        </button>
      </div>
    </article>
  );
}
