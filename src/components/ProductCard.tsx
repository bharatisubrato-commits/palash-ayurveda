import React, { useState } from 'react';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR, Product } from '../types/ecommerce';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToCart, toggleWishlist, isWishlisted } = useStore();
  const [imgError, setImgError] = useState(false);

  const wishlisted = isWishlisted(product.id);
  const discountPct =
    product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <article className="group bg-white border border-[#E2DACB] rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Imagery (65-75% visual proportion) */}
      <div className="relative aspect-[4/3] bg-[#F3EFE4] overflow-hidden">
        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          className="block w-full h-full"
        >
          {!imgError && product.images[0] ? (
            <img
              src={product.images[0]}
              alt={`${product.name} – ${product.volume} Palash Ayurveda`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#EFEAE0] to-[#E2DACB]">
              <span className="font-display text-lg text-[#14281D] font-semibold">
                Palash Ayurveda
              </span>
              <span className="text-xs text-[#4A5D52] mt-1">{product.name}</span>
            </div>
          )}
        </a>

        <button
          type="button"
          onClick={() => void toggleWishlist(product.id)}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute top-3 right-3 p-2.5 rounded-lg border transition-colors cursor-pointer ${
            wishlisted
              ? 'bg-[#1B4332] border-[#1B4332] text-[#FAF8F3]'
              : 'bg-white/90 border-[#E2DACB] text-[#14281D] hover:bg-white'
          }`}
        >
          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Product Metadata & Actions */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#4A5D52] mb-1.5">
            <span className="uppercase tracking-wider truncate">
              {product.categoryName} · {product.volume}
            </span>
            {product.stock <= 0 ? (
              <span className="text-[#991B1B] font-medium shrink-0">Sold Out</span>
            ) : discountPct > 0 ? (
              <span className="text-[#1B4332] font-medium shrink-0">Save {discountPct}%</span>
            ) : null}
          </div>

          <a
            href={`/product/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/product/${product.slug}`);
            }}
            className="block"
          >
            <h3 className="text-base font-semibold text-[#14281D] leading-snug group-hover:text-[#1B4332] transition-colors line-clamp-2">
              {product.name}
            </h3>
          </a>

          <p className="mt-1.5 text-sm text-[#4A5D52] line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-3 border-t border-[#E2DACB]/70 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-semibold text-[#14281D] tabular-nums">
                {formatINR(product.price)}
              </span>
              {product.compareAtPrice > product.price && (
                <span className="text-xs text-[#4A5D52] line-through tabular-nums">
                  {formatINR(product.compareAtPrice)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 text-xs text-[#4A5D52] mt-0.5 tabular-nums">
              <Star className="w-3.5 h-3.5 fill-[#B68D40] text-[#B68D40]" />
              <span className="font-medium text-[#14281D]">{product.ratingAvg.toFixed(1)}</span>
              <span>· {product.reviewCount} reviews</span>
            </div>
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() => addToCart(product, 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#1B4332] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#14281D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{product.stock > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
