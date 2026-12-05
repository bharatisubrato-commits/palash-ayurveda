import React, { useMemo, useState } from 'react';
import { ArrowRight, Check, Leaf, ShieldCheck, Truck } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../types/ecommerce';

export function HomePage() {
  const { navigate, products, categories, siteContent, addToCart } = useStore();
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const heroProduct = useMemo(() => {
    return (
      products.find((p) => p.id === siteContent.heroProductId) ||
      products[0]
    );
  }, [products, siteContent.heroProductId]);

  const filteredProducts = useMemo(() => {
    if (activeCategory === 'all') {
      return products;
    }
    return products.filter((p) => p.categoryId === activeCategory);
  }, [activeCategory, products]);

  return (
    <div>
      <SeoHead
        title="Palash Ayurveda – Pure Ayurvedic Hair Oils, Shampoos & Botanical Soaps"
        description="Shop authentic Ayurvedic hair growth oils, herbal shampoos, cold-processed soaps, and traditional Chyawanprash crafted for Indian hair and skin."
        canonicalPath="/"
      />

      {/* Section 1: Storefront Editorial Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Editorial Headline & Primary CTA */}
          <div className="lg:col-span-7 flex flex-col justify-center bg-[#F3EFE4] border border-[#E2DACB] rounded-2xl p-8 sm:p-12">
            <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-4">
              {siteContent.heroEyebrow}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold text-[#14281D] leading-[1.08] text-balance max-w-2xl">
              {siteContent.heroTitle}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#4A5D52] leading-relaxed max-w-xl">
              {siteContent.heroSubtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#1B4332] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#14281D] transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{siteContent.heroCtaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="/shop/hair-oils"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/shop/hair-oils');
                }}
                className="inline-flex items-center px-5 py-3.5 text-sm font-medium text-[#14281D] border border-[#E2DACB] bg-white rounded-lg hover:border-[#1B4332] transition-colors whitespace-nowrap"
              >
                Shop Hair Oils
              </a>
            </div>
          </div>

          {/* Right Column: Featured Product Showcase */}
          {heroProduct && (
            <div className="lg:col-span-5 bg-white border border-[#E2DACB] rounded-2xl overflow-hidden flex flex-col">
              <div className="relative flex-1 min-h-[300px] lg:min-h-[360px] bg-[#F3EFE4]">
                <img
                  src={heroProduct.images[0]}
                  alt={heroProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full lg:h-full object-cover object-center"
                />
              </div>
              <div className="p-6 border-t border-[#E2DACB] flex items-center justify-between gap-4 bg-white">
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wider text-[#4A5D52]">
                    Signature Ritual · {heroProduct.volume}
                  </p>
                  <a
                    href={`/product/${heroProduct.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/product/${heroProduct.slug}`);
                    }}
                    className="block font-display text-xl font-semibold text-[#14281D] hover:text-[#1B4332] truncate mt-0.5"
                  >
                    {heroProduct.name}
                  </a>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-base font-semibold text-[#14281D] tabular-nums">
                    {formatINR(heroProduct.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => addToCart(heroProduct, 1)}
                    className="px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Full-Width 4-Column Trust Strip */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E2DACB] rounded-xl px-5 py-4 flex items-center gap-3.5">
            <Leaf className="w-5 h-5 text-[#1B4332] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#14281D]">100% Pure Botanicals</p>
              <p className="text-xs text-[#4A5D52]">Whole herbs, zero mineral oils</p>
            </div>
          </div>
          <div className="bg-white border border-[#E2DACB] rounded-xl px-5 py-4 flex items-center gap-3.5">
            <Check className="w-5 h-5 text-[#1B4332] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#14281D]">Paraben &amp; SLS Free</p>
              <p className="text-xs text-[#4A5D52]">Gentle daily Indian care</p>
            </div>
          </div>
          <div className="bg-white border border-[#E2DACB] rounded-xl px-5 py-4 flex items-center gap-3.5">
            <Truck className="w-5 h-5 text-[#1B4332] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#14281D]">
                Free Delivery {formatINR(siteContent.freeShippingThreshold)}+
              </p>
              <p className="text-xs text-[#4A5D52]">Tracked Pan-India dispatch</p>
            </div>
          </div>
          <div className="bg-white border border-[#E2DACB] rounded-xl px-5 py-4 flex items-center gap-3.5">
            <ShieldCheck className="w-5 h-5 text-[#1B4332] shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#14281D]">Razorpay &amp; COD</p>
              <p className="text-xs text-[#4A5D52]">UPI, cards &amp; pay on delivery</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Formulations Catalog */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#E2DACB]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-2">
              Curated Apothecary
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#14281D]">
              Ayurvedic Formulations
            </h2>
          </div>

          {/* Interactive Category Filter Segmented Controls */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F3EFE4] border border-[#E2DACB] rounded-lg">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-[#1B4332] text-white'
                  : 'text-[#4A5D52] hover:text-[#14281D]'
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-[#1B4332] text-white'
                    : 'text-[#4A5D52] hover:text-[#14281D]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

        <div className="mt-10 text-center">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 px-6 py-3 border border-[#1B4332] text-[#1B4332] text-sm font-medium rounded-lg hover:bg-[#1B4332] hover:text-white transition-colors cursor-pointer"
          >
            <span>Open Full Storefront Filter &amp; Search</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Section 3: Craftsmanship & Heritage Story */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E2DACB]">
        <div className="bg-[#F3EFE4] border border-[#E2DACB] rounded-2xl p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-3">
              Our Botanical Standard
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#14281D] text-balance leading-tight">
              {siteContent.storyHeading}
            </h2>
            <p className="mt-4 text-base text-[#4A5D52] leading-relaxed max-w-2xl">
              {siteContent.storyBody}
            </p>
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-[#E2DACB]">
              <div>
                <p className="font-display text-2xl font-semibold text-[#14281D] tabular-nums">15+ Herbs</p>
                <p className="text-xs text-[#4A5D52] mt-1">Whole dried botanicals steeped per batch</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#14281D] tabular-nums">4 Weeks</p>
                <p className="text-xs text-[#4A5D52] mt-1">Cold-curing for artisanal soaps</p>
              </div>
              <div>
                <p className="font-display text-2xl font-semibold text-[#14281D] tabular-nums">Zero Fillers</p>
                <p className="text-xs text-[#4A5D52] mt-1">No mineral oil, parabens, or sulphates</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-4">
            <img
              src="/assets/aistudio/chawanprash_651f1d35.jpg"
              alt="Traditional Chyawanprash and fresh Amla herbs"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-xl border border-[#E2DACB]"
            />
            <img
              src="/assets/aistudio/ayurvedic_soap_b6993291.jpg"
              alt="Handcrafted Saffron and Sandalwood Soap"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-xl border border-[#E2DACB]"
            />
            <img
              src="/assets/aistudio/hair_shampoo_c1d71f56.jpg"
              alt="Danthapala Ayurvedic Scalp Shampoo"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-xl border border-[#E2DACB]"
            />
            <img
              src="/assets/aistudio/hair_serum_8279dfcc.jpg"
              alt="Bringha Scalp Growth Serum"
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded-xl border border-[#E2DACB]"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
