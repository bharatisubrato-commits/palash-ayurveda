import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';

interface ShopPageProps {
  initialCategorySlug?: string;
}

export function ShopPage({ initialCategorySlug }: ShopPageProps) {
  const { products, categories, currentPath, navigate } = useStore();

  const urlQuery = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('q') || '';
  }, [currentPath]);

  const [searchTerm, setSearchTerm] = useState(urlQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategorySlug || 'all');
  const [priceRange, setPriceRange] = useState<'all' | 'under500' | '500to1000' | 'above1000'>('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');

  useEffect(() => {
    setSelectedCategory(initialCategorySlug || 'all');
  }, [initialCategorySlug]);

  useEffect(() => {
    if (urlQuery) {
      setSearchTerm(urlQuery);
    }
  }, [urlQuery]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'all' && p.categoryId !== selectedCategory && p.categoryName !== selectedCategory) {
        return false;
      }
      if (inStockOnly && p.stock <= 0) {
        return false;
      }
      if (priceRange === 'under500' && p.price >= 500) return false;
      if (priceRange === '500to1000' && (p.price < 500 || p.price > 1000)) return false;
      if (priceRange === 'above1000' && p.price <= 1000) return false;

      if (q) {
        const hay = [
          p.name,
          p.categoryName,
          p.shortDescription,
          p.description,
          ...p.ingredients,
          ...p.benefits,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'rating') return b.ratingAvg - a.ratingAvg;
      return Number(b.isFeatured) - Number(a.isFeatured);
    });
  }, [products, selectedCategory, inStockOnly, priceRange, searchTerm, sortBy]);

  const activeCategoryObj = categories.find((c) => c.id === selectedCategory || c.slug === selectedCategory);
  const pageTitle = activeCategoryObj
    ? `${activeCategoryObj.name} | Palash Ayurveda`
    : 'Shop All Ayurvedic Formulations | Palash Ayurveda';

  const resetFilters = () => {
    setSearchTerm('');
    setSelectedCategory('all');
    setPriceRange('all');
    setInStockOnly(false);
    setSortBy('featured');
    if (currentPath !== '/shop') {
      navigate('/shop');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title={pageTitle}
        description={
          activeCategoryObj?.description ||
          'Browse authentic Indian Ayurvedic hair oils, herbal shampoos, artisanal soaps, and wellness remedies at Palash Ayurveda.'
        }
        canonicalPath={currentPath}
      />

      {/* Page Header */}
      <div className="pb-8 border-b border-[#E2DACB] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-2">
            Palash Apothecary
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#14281D]">
            {activeCategoryObj ? activeCategoryObj.name : 'All Ayurvedic Formulations'}
          </h1>
          <p className="mt-2 text-sm text-[#4A5D52] max-w-2xl">
            {activeCategoryObj?.description ||
              'Explore small-batch hair growth oils, herbal cleansers, cold-cured soaps, and immunity essentials.'}
          </p>
        </div>
        <p className="text-xs text-[#4A5D52] tabular-nums shrink-0">
          Showing {filteredProducts.length} of {products.length} formulations
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="py-6 border-b border-[#E2DACB] flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#4A5D52] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter by product, herb, or benefit..."
            className="w-full pl-10 pr-9 py-2.5 bg-white border border-[#E2DACB] rounded-lg text-sm text-[#14281D] placeholder:text-[#4A5D52]/60 focus:outline-none focus:border-[#1B4332]"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#4A5D52] hover:text-[#14281D] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Category + Price + Stock + Sort Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-[#4A5D52]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Filter:</span>
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => {
              const val = e.target.value;
              setSelectedCategory(val);
              navigate(val === 'all' ? '/shop' : `/shop/${val}`);
            }}
            aria-label="Filter by category"
            className="px-3 py-2 bg-white border border-[#E2DACB] rounded-lg text-xs font-medium text-[#14281D] focus:outline-none focus:border-[#1B4332] cursor-pointer"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={priceRange}
            onChange={(e) => setPriceRange(e.target.value as typeof priceRange)}
            aria-label="Filter by price"
            className="px-3 py-2 bg-white border border-[#E2DACB] rounded-lg text-xs font-medium text-[#14281D] focus:outline-none focus:border-[#1B4332] cursor-pointer"
          >
            <option value="all">Any Price (₹)</option>
            <option value="under500">Under ₹500</option>
            <option value="500to1000">₹500 – ₹1,000</option>
            <option value="above1000">Above ₹1,000</option>
          </select>

          <label className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-[#E2DACB] rounded-lg text-xs font-medium text-[#14281D] cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#1B4332] rounded"
            />
            <span>In Stock</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort products"
            className="px-3 py-2 bg-white border border-[#E2DACB] rounded-lg text-xs font-medium text-[#14281D] focus:outline-none focus:border-[#1B4332] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Product Grid */}
      {filteredProducts.length === 0 ? (
        <div className="py-20 text-center bg-white border border-[#E2DACB] rounded-2xl mt-8 px-6">
          <h2 className="font-display text-3xl text-[#14281D] font-semibold mb-2">
            No matching formulations found
          </h2>
          <p className="text-sm text-[#4A5D52] mb-6">
            Try adjusting your search keywords or clearing active price and category filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-6 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
