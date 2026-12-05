import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatINR, Review } from '../types/ecommerce';

interface ProductDetailPageProps {
  slug: string;
}

export function ProductDetailPage({ slug }: ProductDetailPageProps) {
  const {
    products,
    navigate,
    addToCart,
    toggleWishlist,
    isWishlisted,
    user,
    signInWithGoogle,
    showToast,
    siteContent,
    refreshCatalog,
  } = useStore();

  const product = useMemo(
    () => products.find((p) => p.slug === slug || p.id === slug),
    [products, slug]
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'benefits' | 'ingredients' | 'usage'>('benefits');

  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
  }, [slug]);

  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    const loadReviews = async () => {
      setReviewsLoading(true);
      try {
        const q = query(
          collection(db, 'reviews'),
          where('productId', '==', product.id),
          where('status', '==', 'approved'),
          limit(30)
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          setReviews(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) }))
          );
        }
      } catch (err) {
        console.warn('Could not load product reviews:', err);
      } finally {
        if (!cancelled) setReviewsLoading(false);
      }
    };
    void loadReviews();
    return () => {
      cancelled = true;
    };
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-[#14281D] mb-3">
          Formulation Not Found
        </h1>
        <p className="text-sm text-[#4A5D52] mb-6">
          This Ayurvedic product may have been discontinued or moved.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
        >
          Browse All Formulations
        </button>
      </div>
    );
  }

  const wishlisted = isWishlisted(product.id);
  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 3);
  const fallbackRelated =
    relatedProducts.length >= 3
      ? relatedProducts
      : [
          ...relatedProducts,
          ...products.filter(
            (p) => p.id !== product.id && !relatedProducts.some((r) => r.id === p.id)
          ),
        ].slice(0, 3);

  const savings = Math.max(0, product.compareAtPrice - product.price);
  const savingsPct =
    product.compareAtPrice > product.price
      ? Math.round((savings / product.compareAtPrice) * 100)
      : 0;

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (reviewTitle.trim().length < 2 || reviewComment.trim().length < 5) {
      showToast('Please enter a short review headline and comment.', 'error');
      return;
    }

    setSubmittingReview(true);
    const reviewId = `rev_${Date.now()}_${user.uid.slice(0, 6)}`;
    try {
      await setDoc(doc(db, 'reviews', reviewId), {
        productId: product.id,
        productName: product.name,
        userId: user.uid,
        userName: user.displayName || 'Verified Customer',
        rating: reviewRating,
        title: reviewTitle.trim().slice(0, 120),
        comment: reviewComment.trim().slice(0, 1000),
        verifiedPurchase: true,
        status: 'approved',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const nextCount = product.reviewCount + 1;
      const nextAvg = Number(
        (((product.ratingAvg * product.reviewCount) + reviewRating) / nextCount).toFixed(1)
      );

      try {
        await updateDoc(doc(db, 'products', product.id), {
          ratingAvg: nextAvg,
          reviewCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore if product isn't seeded in Firestore yet
      }

      setReviews((prev) => [
        {
          id: reviewId,
          productId: product.id,
          productName: product.name,
          userId: user.uid,
          userName: user.displayName || 'Verified Customer',
          rating: reviewRating,
          title: reviewTitle.trim(),
          comment: reviewComment.trim(),
          verifiedPurchase: true,
          status: 'approved',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      showToast('Thank you! Your review has been published.');
      await refreshCatalog();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `reviews/${reviewId}`);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <SeoHead
        title={product.seoTitle || `${product.name} | Palash Ayurveda`}
        description={product.seoDescription || product.shortDescription}
        canonicalPath={`/product/${product.slug}`}
        product={product}
      />

      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="text-xs text-[#4A5D52] flex items-center gap-2 mb-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigate('/');
          }}
          className="hover:text-[#14281D]"
        >
          Home
        </a>
        <span>/</span>
        <a
          href={`/shop/${product.categoryId}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/shop/${product.categoryId}`);
          }}
          className="hover:text-[#14281D]"
        >
          {product.categoryName}
        </a>
        <span>/</span>
        <span className="text-[#14281D] font-medium truncate">{product.name}</span>
      </nav>

      {/* Main Contiguous PDP Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] bg-[#F3EFE4] border border-[#E2DACB] rounded-2xl overflow-hidden">
            <img
              src={product.images[selectedImageIdx] || product.images[0]}
              alt={`${product.name} – ${product.volume}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-20 h-16 rounded-lg overflow-hidden border transition-all shrink-0 cursor-pointer ${
                    idx === selectedImageIdx
                      ? 'border-[#1B4332] ring-1 ring-[#1B4332]'
                      : 'border-[#E2DACB] opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Purchase Module Right */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#B68D40] font-semibold">
              {product.categoryName} · {product.volume} · SKU {product.sku}
            </p>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold text-[#14281D] leading-tight text-balance">
              {product.name}
            </h1>

            <div className="mt-3 flex items-center gap-3 text-sm">
              <div className="flex items-center gap-1 text-[#14281D] font-medium tabular-nums">
                <Star className="w-4 h-4 fill-[#B68D40] text-[#B68D40]" />
                <span>{product.ratingAvg.toFixed(1)}</span>
              </div>
              <span className="text-[#E2DACB]">|</span>
              <a href="#reviews" className="text-[#4A5D52] hover:text-[#14281D] underline underline-offset-4">
                {product.reviewCount + reviews.length} Customer Reviews
              </a>
              <span className="text-[#E2DACB]">|</span>
              <span className={product.stock > 0 ? 'text-[#1B4332] font-medium' : 'text-[#991B1B] font-medium'}>
                {product.stock > 0 ? `In Stock (${product.stock} left)` : 'Out of Stock'}
              </span>
            </div>
          </div>

          <div className="py-4 border-y border-[#E2DACB] flex items-baseline gap-3">
            <span className="text-3xl font-semibold text-[#14281D] tabular-nums">
              {formatINR(product.price)}
            </span>
            {product.compareAtPrice > product.price && (
              <>
                <span className="text-base text-[#4A5D52] line-through tabular-nums">
                  {formatINR(product.compareAtPrice)}
                </span>
                <span className="text-xs font-semibold text-[#1B4332]">
                  Save {formatINR(savings)} ({savingsPct}% off)
                </span>
              </>
            )}
            <span className="ml-auto text-xs text-[#4A5D52]">Inclusive of all taxes</span>
          </div>

          <p className="text-base text-[#4A5D52] leading-relaxed">{product.description}</p>

          {/* Quantity + Primary Purchase Buttons */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <div className="inline-flex items-center justify-between border border-[#E2DACB] rounded-lg bg-white px-2 py-1.5 sm:w-36">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="p-2 text-[#14281D] hover:bg-[#F3EFE4] rounded cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="text-sm font-semibold tabular-nums text-[#14281D]">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                aria-label="Increase quantity"
                className="p-2 text-[#14281D] hover:bg-[#F3EFE4] rounded cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0}
              onClick={() => addToCart(product, quantity)}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 bg-[#1B4332] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#14281D] disabled:opacity-45 transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{product.stock > 0 ? 'Add to Shopping Bag' : 'Currently Out of Stock'}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className={`inline-flex items-center justify-center gap-2 py-3.5 px-4 border rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                wishlisted
                  ? 'bg-[#14281D] border-[#14281D] text-white'
                  : 'bg-white border-[#E2DACB] text-[#14281D] hover:border-[#1B4332]'
              }`}
            >
              <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Delivery & Authenticity Assurances */}
          <div className="bg-[#F3EFE4] border border-[#E2DACB] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#14281D]">
            <div className="flex items-center gap-2.5">
              <Truck className="w-4 h-4 text-[#1B4332] shrink-0" />
              <span>Free Pan-India shipping on orders above {formatINR(siteContent.freeShippingThreshold)}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#1B4332] shrink-0" />
              <span>Razorpay UPI, Cards &amp; Cash on Delivery available</span>
            </div>
          </div>

          {/* Formulation Details Tabs */}
          <div className="pt-2">
            <div className="flex items-center gap-1 p-1 bg-[#F3EFE4] border border-[#E2DACB] rounded-lg w-fit">
              {(['benefits', 'ingredients', 'usage'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                    activeTab === tab
                      ? 'bg-white text-[#14281D] shadow-sm'
                      : 'text-[#4A5D52] hover:text-[#14281D]'
                  }`}
                >
                  {tab === 'usage' ? 'How to Use' : tab === 'ingredients' ? 'Key Botanicals' : 'Benefits'}
                </button>
              ))}
            </div>

            <div className="mt-4 bg-white border border-[#E2DACB] rounded-xl p-5">
              {activeTab === 'benefits' && (
                <ul className="space-y-2.5">
                  {product.benefits.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-[#14281D]">
                      <Check className="w-4 h-4 text-[#1B4332] mt-0.5 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              {activeTab === 'ingredients' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {product.ingredients.map((ing, i) => (
                    <div
                      key={i}
                      className="text-sm text-[#14281D] py-1.5 border-b border-[#E2DACB]/60 last:border-0"
                    >
                      {ing}
                    </div>
                  ))}
                </div>
              )}
              {activeTab === 'usage' && (
                <p className="text-sm text-[#4A5D52] leading-relaxed">{product.usage}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section id="reviews" className="mt-16 pt-12 border-t border-[#E2DACB]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-2">
              Community Proof
            </p>
            <h2 className="font-display text-3xl font-semibold text-[#14281D]">
              Customer Reviews
            </h2>
            <p className="mt-2 text-sm text-[#4A5D52]">
              Share your experience with {product.name}.
            </p>

            <form
              onSubmit={(e) => void handleSubmitReview(e)}
              className="mt-6 bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-[#14281D]">Write a Review</h3>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Your Rating
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      aria-label={`Rate ${star} stars`}
                      className="p-1 cursor-pointer"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= reviewRating
                            ? 'fill-[#B68D40] text-[#B68D40]'
                            : 'text-[#E2DACB]'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Review Headline
                </label>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  maxLength={120}
                  placeholder="Noticeable reduction in hair fall"
                  required
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Your Experience
                </label>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  maxLength={1000}
                  rows={3}
                  placeholder="Tell fellow shoppers about texture, aroma, and results..."
                  required
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReview}
                className="w-full py-2.5 px-5 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] disabled:opacity-50 cursor-pointer"
              >
                {user
                  ? submittingReview
                    ? 'Publishing...'
                    : 'Publish Review'
                  : 'Sign In with Google to Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviewsLoading ? (
              <div className="bg-white border border-[#E2DACB] rounded-xl p-6 text-sm text-[#4A5D52]">
                Loading customer reviews...
              </div>
            ) : reviews.length === 0 ? (
              <div className="bg-white border border-[#E2DACB] rounded-xl p-8 text-center">
                <p className="font-display text-2xl text-[#14281D] font-semibold">
                  Rated {product.ratingAvg.toFixed(1)} out of 5 across {product.reviewCount} verified shoppers
                </p>
                <p className="mt-2 text-sm text-[#4A5D52]">
                  Be the first to leave a written review on this edition.
                </p>
              </div>
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating
                              ? 'fill-[#B68D40] text-[#B68D40]'
                              : 'text-[#E2DACB]'
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#4A5D52]">
                      {rev.userName} · Verified Buyer
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#14281D]">{rev.title}</h3>
                  <p className="text-sm text-[#4A5D52] leading-relaxed">{rev.comment}</p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Formulations */}
      {fallbackRelated.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#E2DACB]">
          <h2 className="font-display text-3xl font-semibold text-[#14281D] mb-8">
            Complete Your Ritual
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {fallbackRelated.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
