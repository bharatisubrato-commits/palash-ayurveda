import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../types/ecommerce';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    navigate,
    siteContent,
  } = useStore();

  if (!cartOpen) return null;

  const threshold = siteContent.freeShippingThreshold || 799;
  const remainingForFreeShipping = Math.max(0, threshold - cartSubtotal);
  const shippingProgress = Math.min(100, Math.round((cartSubtotal / threshold) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-[#14281D]/45 backdrop-blur-[2px]"
        onClick={() => setCartOpen(false)}
      />
      <aside
        aria-label="Shopping Bag"
        className="relative z-10 w-full max-w-md bg-[#FAF8F3] h-full flex flex-col border-l border-[#E2DACB] shadow-2xl"
      >
        <div className="px-6 py-5 border-b border-[#E2DACB] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#1B4332]" />
            <h2 className="font-display text-2xl font-semibold text-[#14281D]">Your Bag</h2>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close shopping bag"
            className="p-2 text-[#4A5D52] hover:text-[#14281D] rounded-lg hover:bg-[#EFEAE0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Bar */}
        <div className="px-6 py-3.5 bg-[#F3EFE4] border-b border-[#E2DACB]">
          <p className="text-xs text-[#14281D] font-medium mb-2">
            {remainingForFreeShipping === 0
              ? 'You unlocked complimentary Pan-India shipping!'
              : `Add ${formatINR(remainingForFreeShipping)} more for complimentary shipping across India`}
          </p>
          <div className="h-1.5 bg-[#E2DACB] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1B4332] transition-all duration-300"
              style={{ width: `${shippingProgress}%` }}
            />
          </div>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {cart.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-10 h-10 text-[#B68D40] mx-auto mb-3 opacity-75" />
              <p className="font-display text-2xl text-[#14281D] font-semibold mb-1">
                Your bag is empty
              </p>
              <p className="text-sm text-[#4A5D52] mb-6">
                Explore pure Ayurvedic oils, herbal shampoos, and artisanal soaps.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="px-6 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
              >
                Browse Formulations
              </button>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.productId}
                className="flex gap-4 bg-white p-3.5 rounded-xl border border-[#E2DACB]"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 object-cover rounded-lg border border-[#E2DACB] bg-[#F3EFE4] shrink-0"
                />
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <a
                        href={`/product/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${item.slug}`);
                        }}
                        className="text-sm font-semibold text-[#14281D] hover:text-[#1B4332] line-clamp-1"
                      >
                        {item.name}
                      </a>
                      <p className="text-xs text-[#4A5D52] mt-0.5">{item.volume}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.productId)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#4A5D52] hover:text-[#991B1B] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between mt-3">
                    <div className="inline-flex items-center border border-[#E2DACB] rounded-lg bg-[#FAF8F3]">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-[#14281D] hover:bg-[#EFEAE0] rounded-l-lg cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-medium tabular-nums text-[#14281D]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                        aria-label="Increase quantity"
                        disabled={item.quantity >= item.maxStock}
                        className="p-1.5 text-[#14281D] hover:bg-[#EFEAE0] rounded-r-lg disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold text-[#14281D] tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#E2DACB] bg-white space-y-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between text-[#4A5D52]">
                <span>Subtotal</span>
                <span className="font-semibold text-[#14281D] tabular-nums">
                  {formatINR(cartSubtotal)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-[#4A5D52]">
                <span>Estimated Delivery</span>
                <span className="tabular-nums">
                  {remainingForFreeShipping === 0 ? 'Free' : formatINR(69)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 px-6 bg-[#1B4332] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#14281D] transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
