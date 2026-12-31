import React, { useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AdminOrdersPage } from './components/AdminOrdersPage';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { ClosetMode3D } from './components/ClosetMode3D';
import { CustomLabPage } from './components/CustomLabPage';
import { DesignLabPage } from './components/DesignLabPage';
import { HomePage } from './components/HomePage';
import { Navbar } from './components/Navbar';
import { QuickShopPage } from './components/QuickShopPage';
import { StoryPage, TrackOrderPage } from './components/StoryAndTrackPages';
import { PRODUCTS } from './data/catalog';
import { renderArtworkDataUrl } from './lib/artworkRenderer';
import {
  CartItem,
  CustomDesignPayload,
  EquippedClosetDesign,
  GarmentColor,
  OrderRecord,
  Product,
  ProductVariation,
  RoutePage,
  ShirtSize,
} from './types';

const CART_STORAGE_KEY = 'aura_space_cart_v1';
const ORDERS_STORAGE_KEY = 'aura_space_orders_v1';

const VALID_PAGES: RoutePage[] = [
  'home',
  'shop',
  'closet',
  'design-lab',
  'custom-lab',
  'story',
  'track',
  'admin-orders',
  'admin',
];

function getPageFromHash(): RoutePage {
  if (typeof window === 'undefined') return 'home';
  const hashRaw = window.location.hash.replace(/^#\/?/, '').trim();
  if (hashRaw === 'admin') return 'admin';
  if (hashRaw === 'admin/orders' || hashRaw === 'admin-orders') return 'admin-orders';
  if (hashRaw && VALID_PAGES.includes(hashRaw as RoutePage)) return hashRaw as RoutePage;
  const pathRaw = window.location.pathname.replace(/^\/+|\/+$/g, '').trim();
  if (pathRaw === 'admin') return 'admin';
  if (pathRaw === 'admin/orders' || pathRaw === 'admin-orders') return 'admin-orders';
  return VALID_PAGES.includes(pathRaw as RoutePage) ? (pathRaw as RoutePage) : 'home';
}

function productToClosetDesign(product: Product, variation?: ProductVariation): EquippedClosetDesign {
  const activeVar = variation || product.variations.find((v) => v.isDefault) || product.variations[0];
  const placement = activeVar?.printPlacement || product.printPlacement;
  const heroUrl = activeVar?.heroImage || product.heroImage;
  const isSubVar = Boolean(activeVar && !activeVar.isDefault);

  return {
    id: isSubVar ? `${product.id}-${activeVar!.id}` : product.id,
    productId: product.id,
    variationId: activeVar?.id,
    variationName: isSubVar ? activeVar!.variationName : undefined,
    name: isSubVar ? `${product.name} — ${activeVar!.variationName}` : product.name,
    gsm: activeVar?.gsm || product.gsm,
    color: product.baseColor,
    placement,
    layoutStyle: activeVar?.layoutStyle || product.layoutStyle,
    printZoneBounds: activeVar?.printZoneBounds,
    frontArtworkUrl: placement === 'front' ? heroUrl : undefined,
    backArtworkUrl: placement === 'back' ? heroUrl : undefined,
    isIsolatedGraphic: activeVar?.isIsolatedGraphic ?? product.isIsolatedGraphic,
    tintFilter: isSubVar ? activeVar?.tintFilter : undefined,
    price: activeVar?.price || product.price,
    motif: activeVar?.motif || product.motif,
  };
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<RoutePage>(() => getPageFromHash());
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>(() => {
    try {
      const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as OrderRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const [equippedDesign, setEquippedDesign] = useState<EquippedClosetDesign>(() =>
    productToClosetDesign(PRODUCTS.find((p) => p.id === 'ee-myt-01') || PRODUCTS[0])
  );
  const [labInitialDesign, setLabInitialDesign] = useState<EquippedClosetDesign | null>(null);

  // Persist cart & orders to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues for large custom PNG blobs
    }
  }, [cart]);

  useEffect(() => {
    try {
      // Strip oversized base64 images before writing history to localStorage
      const lightOrders = recentOrders.slice(0, 8).map((o) => ({
        ...o,
        items: o.items.map((i) => ({ ...i, previewUrl: undefined })),
      }));
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(lightOrders));
    } catch {
      // Ignore
    }
  }, [recentOrders]);

  // Sync URL hash & pathname for multi-page navigation & browser back/forward
  useEffect(() => {
    const onRouteChange = () => setCurrentPage(getPageFromHash());
    window.addEventListener('hashchange', onRouteChange);
    window.addEventListener('popstate', onRouteChange);
    return () => {
      window.removeEventListener('hashchange', onRouteChange);
      window.removeEventListener('popstate', onRouteChange);
    };
  }, []);

  const navigate = (page: RoutePage) => {
    setCurrentPage(page);
    if (page === 'custom-lab') {
      window.history.pushState(null, '', '/custom-lab');
    } else if (page === 'admin') {
      window.history.pushState(null, '', '/admin');
    } else if (page === 'admin-orders') {
      window.history.pushState(null, '', '/#/admin/orders');
    } else {
      window.history.pushState(null, '', `/#/${page}`);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  };

  const addProductToBag = (
    product: Product,
    size: ShirtSize = 'L',
    colorOverride?: GarmentColor,
    openDrawer = true
  ) => {
    const color = colorOverride || product.baseColor;
    const cartId = `${product.id}-${color}-${size}`;
    const previewImg =
      product.heroImage ||
      renderArtworkDataUrl(product.motif, product.accentHex, product.secondaryHex, product.name, 260);

    setCart((prev) => {
      const existing = prev.find((i) => i.cartId === cartId);
      if (existing) {
        return prev.map((i) => (i.cartId === cartId ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          cartId,
          productId: product.id,
          garmentType: product.garmentType,
          name: product.name,
          subtitle: `${product.dropLabel} · ${product.gsm} GSM`,
          size,
          color,
          gsm: product.gsm,
          unitPrice: product.price,
          quantity: 1,
          image: previewImg,
          motif: product.motif,
          printPlacement: product.printPlacement,
        },
      ];
    });
    if (openDrawer) {
      showToast(`Added ${product.name} (${size}) to bag`);
      setCartOpen(true);
    }
  };

  const addVariationToBag = (
    product: Product,
    variation: ProductVariation,
    size: ShirtSize
  ) => {
    const color = product.baseColor;
    const cartId = `${product.id}-${variation.id}-${color}-${size}`;
    const displayName = variation.isDefault
      ? product.name
      : `${product.name} — ${variation.variationName}`;
    const previewImg =
      variation.heroImage ||
      product.heroImage ||
      renderArtworkDataUrl(
        variation.motif,
        variation.accentHex,
        variation.secondaryHex,
        displayName,
        260,
        variation.layoutStyle
      );

    setCart((prev) => {
      const existing = prev.find((i) => i.cartId === cartId);
      if (existing) {
        return prev.map((i) => (i.cartId === cartId ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          cartId,
          productId: product.id,
          variationId: variation.id,
          variationName: variation.isDefault ? 'Main Edition' : variation.variationName,
          garmentType: product.garmentType,
          name: displayName,
          subtitle: `${product.dropLabel} · ${variation.cut} · ${variation.gsm} GSM`,
          size,
          color,
          gsm: variation.gsm,
          unitPrice: variation.price,
          quantity: 1,
          image: previewImg,
          motif: variation.motif,
          printPlacement: variation.printPlacement,
        },
      ];
    });
    showToast(`Added ${displayName} (${size}) to bag`);
    setCartOpen(true);
  };

  const openVariationInCloset = (product: Product, variation?: ProductVariation) => {
    setEquippedDesign(productToClosetDesign(product, variation));
    navigate('closet');
  };

  const addClosetDesignToBag = (
    design: EquippedClosetDesign,
    size: ShirtSize,
    openCheckout = false
  ) => {
    if (design.productId) {
      const match = PRODUCTS.find((p) => p.id === design.productId);
      if (match && !design.variationId) {
        addProductToBag(match, size, design.color, !openCheckout);
        if (openCheckout) {
          setCartOpen(false);
          setCheckoutOpen(true);
        }
        return;
      }
      if (match && design.variationId) {
        const variation = match.variations.find((v) => v.id === design.variationId);
        if (variation) {
          const cartId = `${match.id}-${variation.id}-${design.color}-${size}`;
          const displayName = variation.isDefault
            ? match.name
            : `${match.name} — ${variation.variationName}`;
          setCart((prev) => {
            const existing = prev.find((i) => i.cartId === cartId);
            if (existing) {
              return prev.map((i) => (i.cartId === cartId ? { ...i, quantity: i.quantity + 1 } : i));
            }
            return [
              ...prev,
              {
                cartId,
                productId: match.id,
                variationId: variation.id,
                variationName: variation.isDefault ? 'Main Edition' : variation.variationName,
                garmentType: match.garmentType,
                name: displayName,
                subtitle: `${match.dropLabel} · ${variation.cut} · ${variation.gsm} GSM`,
                size,
                color: design.color,
                gsm: variation.gsm,
                unitPrice: variation.price,
                quantity: 1,
                image: design.customDataUrl || variation.heroImage || match.heroImage,
                motif: variation.motif,
                printPlacement: variation.printPlacement,
              },
            ];
          });
          if (openCheckout) {
            setCartOpen(false);
            setCheckoutOpen(true);
          } else {
            showToast(`Added ${displayName} (${size}) to bag`);
            setCartOpen(true);
          }
          return;
        }
      }
    }
    const cartId = `${design.id}-${design.color}-${size}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.cartId === cartId);
      if (existing) {
        return prev.map((i) => (i.cartId === cartId ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          cartId,
          productId: design.id,
          name: design.name,
          subtitle: `Custom Studio · ${design.gsm} GSM`,
          size,
          color: design.color,
          gsm: (design.gsm === 200 || design.gsm === 260 ? design.gsm : 240) as 200 | 240 | 260,
          unitPrice: design.price,
          quantity: 1,
          image: design.customDataUrl,
          printPlacement: design.placement,
          isCustom: design.isCustom,
        },
      ];
    });
    if (openCheckout) {
      setCartOpen(false);
      setCheckoutOpen(true);
    } else {
      showToast(`Added ${design.name} (${size}) to bag`);
      setCartOpen(true);
    }
  };

  const addCustomToBag = (
    payload: CustomDesignPayload,
    unitPrice: number,
    size: ShirtSize,
    openCheckout = false
  ) => {
    const cartId = `${payload.id}-${size}`;
    setCart((prev) => [
      ...prev,
      {
        cartId,
        productId: payload.id,
        garmentType: payload.garmentType || 'tee',
        name: payload.name,
        subtitle: `Custom DTF Commission · ${payload.gsm} GSM`,
        size,
        color: payload.color,
        gsm: payload.gsm,
        unitPrice,
        quantity: 1,
        image: payload.mockupPreviewDataUrl,
        printPlacement: payload.zone === 'oversized-back' ? 'back' : 'front',
        isCustom: true,
        customDesign: payload,
      },
    ]);
    if (openCheckout) {
      setCartOpen(false);
      setCheckoutOpen(true);
    } else {
      showToast(`Custom piece "${payload.name}" added to bag`);
      setCartOpen(true);
    }
  };

  const updateCartQty = (cartId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.cartId === cartId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (cartId: string) => {
    setCart((prev) => prev.filter((i) => i.cartId !== cartId));
  };

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="cosmic-grain flex min-h-screen flex-col bg-[#0A0A0A] text-[#F4F1EA]">
      <Navbar
        currentPage={currentPage}
        onNavigate={navigate}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            onNavigate={navigate}
            onSelectProductForCloset={(product) => {
              setEquippedDesign(productToClosetDesign(product));
              navigate('closet');
            }}
            onQuickAdd={(product) => addProductToBag(product, 'L')}
          />
        )}

        {currentPage === 'shop' && (
          <QuickShopPage
            onAddToBag={addProductToBag}
            onAddVariationToBag={addVariationToBag}
            onAddCustomToBag={addCustomToBag}
            onTryInCloset={(product, variation) => {
              openVariationInCloset(product, variation);
            }}
            onCustomizeInLab={(product) => {
              setLabInitialDesign(productToClosetDesign(product));
              navigate('design-lab');
            }}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'closet' && (
          <ClosetMode3D
            equippedDesign={equippedDesign}
            onSelectProduct={(product) => setEquippedDesign(productToClosetDesign(product))}
            onAddToBag={(design, size) => addClosetDesignToBag(design, size, false)}
            onBuyNow={(design, size) => addClosetDesignToBag(design, size, true)}
            onCustomizeInLab={(design) => {
              setLabInitialDesign(design);
              navigate('design-lab');
            }}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'design-lab' && (
          <DesignLabPage
            initialDesign={labInitialDesign}
            onAddCustomToBag={addCustomToBag}
            onEquipInCloset={(design) => {
              setEquippedDesign(design);
              navigate('closet');
              showToast(`Equipped "${design.name}" in 3D Closet`);
            }}
          />
        )}

        {currentPage === 'custom-lab' && (
          <CustomLabPage
            onAddCustomToBag={addCustomToBag}
            onNavigate={navigate}
            onEquipInCloset={(design) => {
              setEquippedDesign(design);
              navigate('closet');
              showToast(`Equipped "${design.name}" in 3D Closet`);
            }}
          />
        )}

        {currentPage === 'story' && <StoryPage onNavigate={navigate} />}

        {currentPage === 'track' && (
          <TrackOrderPage initialOrderId={trackOrderId} recentOrders={recentOrders} />
        )}

        {currentPage === 'admin-orders' && <AdminOrdersPage />}
        {currentPage === 'admin' && <AdminDashboard onNavigate={navigate} />}
      </main>

      {/* Clean luxury footer (hidden during full-viewport 3D Closet immersion) */}
      {currentPage !== 'closet' && currentPage !== 'admin' && (
        <footer className="border-t border-white/10 bg-[#0A0A0A] px-5 py-12 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-8 md:flex-row md:items-end">
            <div>
              <p className="font-display text-lg font-bold tracking-[0.2em] text-[#F4F1EA]">
                AURA SPACE
              </p>
              <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#71717A]">
                Heavyweight limited-drop streetwear crafted in India. 240–260 GSM combed cotton,
                original archive silhouettes, and serialized magnetic unboxing.
              </p>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#9CA3AF]">
              <button onClick={() => navigate('shop')} className="hover:text-[#F4F1EA] cursor-pointer">
                Quick Shop
              </button>
              <button onClick={() => navigate('closet')} className="hover:text-[#F4F1EA] cursor-pointer">
                3D Closet
              </button>
              <button onClick={() => navigate('custom-lab')} className="hover:text-[#F4F1EA] cursor-pointer">
                Custom Lab
              </button>
              <button onClick={() => navigate('design-lab')} className="hover:text-[#F4F1EA] cursor-pointer">
                AI Studio
              </button>
              <button onClick={() => navigate('story')} className="hover:text-[#F4F1EA] cursor-pointer">
                Unboxing
              </button>
              <button onClick={() => navigate('track')} className="hover:text-[#F4F1EA] cursor-pointer">
                Track Order
              </button>
            </div>
          </div>
          <div className="mx-auto mt-8 max-w-[1440px] border-t border-white/8 pt-6 text-[11px] text-[#52525B] flex flex-wrap items-center justify-between gap-2">
            <span>© {new Date().getFullYear()} AURA SPACE. All rights reserved.</span>
            <div className="flex items-center gap-4">
              <span>Editable INR pricing configured in src/config/pricing.ts</span>
              <button
                type="button"
                onClick={() => navigate('admin')}
                className="text-[#52525B] hover:text-[#D4A359] transition-colors cursor-pointer"
              >
                Admin
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Slide-out Shopping Bag Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        items={cart}
        onOrderConfirmed={(order) => {
          setRecentOrders((prev) => [order, ...prev]);
          setCart([]);
        }}
        onTrackOrder={(orderId) => {
          setTrackOrderId(orderId);
          navigate('track');
        }}
      />

      {/* Minimal Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md border border-[#D4A359]/50 bg-[#121214] px-4 py-2.5 text-xs font-medium text-[#F4F1EA] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
