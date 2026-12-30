import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { RoutePage } from '../types';

interface NavbarProps {
  currentPage: RoutePage;
  onNavigate: (page: RoutePage) => void;
  cartCount: number;
  onOpenCart: () => void;
}

const NAV_LINKS: Array<{ page: RoutePage; label: string }> = [
  { page: 'home', label: 'Home' },
  { page: 'shop', label: 'Shop' },
  { page: 'custom-lab', label: 'Custom Lab' },
  { page: 'story', label: 'Story' },
  { page: 'track', label: 'Track Order' },
];

export function Navbar({ currentPage, onNavigate, cartCount, onOpenCart }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (page: RoutePage) => {
    onNavigate(page);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0A0A0A]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Brand Wordmark */}
        <button
          onClick={() => go('home')}
          className="font-display text-lg font-bold tracking-[0.18em] text-[#F4F1EA] whitespace-nowrap shrink-0 hover:text-[#D4A359] transition-colors cursor-pointer"
        >
          AURA SPACE
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-7 text-[13px] font-medium text-[#9CA3AF]">
          {NAV_LINKS.map((link) => (
            <button
              key={link.page}
              onClick={() => go(link.page)}
              className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer border-b ${
                currentPage === link.page
                  ? 'border-[#D4A359] text-[#F4F1EA]'
                  : 'border-transparent hover:text-[#F4F1EA]'
              }`}
            >
              {link.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Dual-mode toggle + Shopping Bag */}
        <div className="flex items-center gap-3 shrink-0">
          {/* Persistent Dual-Mode Switch */}
          <div
            role="group"
            aria-label="Shopping mode switch"
            className="hidden sm:flex items-center rounded-md border border-white/12 bg-[#121214] p-0.5"
          >
            <button
              onClick={() => go('shop')}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                currentPage === 'shop'
                  ? 'bg-[#F4F1EA] text-[#0A0A0A]'
                  : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
              }`}
            >
              Quick Shop
            </button>
            <button
              onClick={() => go('closet')}
              className={`rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                currentPage === 'closet'
                  ? 'bg-[#D4A359] text-[#0A0A0A]'
                  : 'text-[#9CA3AF] hover:text-[#F4F1EA]'
              }`}
            >
              3D Closet Mode
            </button>
          </div>

          <button
            onClick={onOpenCart}
            aria-label={`Open shopping bag with ${cartCount} items`}
            className="flex items-center gap-2 rounded-md border border-white/14 bg-[#121214] px-3.5 py-2 text-xs font-medium text-[#F4F1EA] hover:border-[#D4A359] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-md border border-white/12 text-[#F4F1EA] cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#0D0D0F] px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2 pb-2 border-b border-white/10">
            <button
              onClick={() => go('shop')}
              className={`rounded-md py-2.5 text-xs font-semibold ${
                currentPage === 'shop' ? 'bg-[#F4F1EA] text-[#0A0A0A]' : 'bg-[#18181C] text-[#F4F1EA]'
              }`}
            >
              Quick Shop
            </button>
            <button
              onClick={() => go('closet')}
              className={`rounded-md py-2.5 text-xs font-semibold ${
                currentPage === 'closet' ? 'bg-[#D4A359] text-[#0A0A0A]' : 'bg-[#18181C] text-[#F4F1EA]'
              }`}
            >
              3D Closet Mode
            </button>
          </div>
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.page}
                onClick={() => go(link.page)}
                className={`w-full text-left rounded-md px-3 py-2.5 text-sm font-medium ${
                  currentPage === link.page
                    ? 'bg-white/8 text-[#D4A359]'
                    : 'text-[#F4F1EA]/80 hover:bg-white/5'
                }`}
              >
                {link.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
