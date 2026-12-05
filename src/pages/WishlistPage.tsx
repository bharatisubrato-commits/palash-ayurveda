import React from 'react';
import { Heart } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';

export function WishlistPage() {
  const { wishlist, products, navigate } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <SeoHead
        title="Saved Wishlist | Palash Ayurveda"
        description="Your saved Palash Ayurveda hair oils, herbal shampoos, and botanical soaps."
        canonicalPath="/wishlist"
      />

      <div className="pb-6 border-b border-[#E2DACB] flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-2">
            Saved Rituals
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#14281D]">Your Wishlist</h1>
        </div>
        <span className="text-xs text-[#4A5D52] tabular-nums">
          {savedProducts.length} saved items
        </span>
      </div>

      {savedProducts.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E2DACB] rounded-2xl mt-8 px-6">
          <Heart className="w-10 h-10 text-[#B68D40] mx-auto mb-3 opacity-75" />
          <h2 className="font-display text-3xl text-[#14281D] font-semibold mb-2">
            Your wishlist is empty
          </h2>
          <p className="text-sm text-[#4A5D52] mb-6">
            Tap the heart icon on any formulation to save it here for later.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
          >
            Explore Formulations
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
