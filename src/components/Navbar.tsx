import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatINR } from '../types/ecommerce';

export function Navbar() {
  const {
    currentPath,
    navigate,
    user,
    signInWithGoogle,
    cartCount,
    setCartOpen,
    wishlist,
    searchOpen,
    setSearchOpen,
    products,
    siteContent,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navLinks = [
    { label: 'Shop All', path: '/shop' },
    { label: 'Hair Care', path: '/shop/hair-oils' },
    { label: 'Soaps', path: '/shop/artisanal-soaps' },
    { label: 'Contact', path: '/contact' },
    { label: 'Admin', path: '/admin' },
  ];

  const matchingProducts = searchQuery.trim()
    ? products
        .filter((p) => {
          const q = searchQuery.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.categoryName.toLowerCase().includes(q) ||
            p.ingredients.some((i) => i.toLowerCase().includes(q)) ||
            p.shortDescription.toLowerCase().includes(q)
          );
        })
        .slice(0, 5)
    : [];

  return (
    <>
      {siteContent.showAnnouncement && !announcementDismissed && (
        <div className="bg-[#14281D] text-[#FAF8F3] text-xs py-2 px-4 flex items-center justify-between border-b border-[#1B4332]">
          <div className="w-6 shrink-0" />
          <p className="text-center truncate font-medium tracking-wide">
            {siteContent.announcementText}
          </p>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            aria-label="Dismiss announcement"
            className="text-[#E9DEC2] hover:text-white p-1 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E2DACB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden p-2 -ml-2 text-[#14281D] hover:text-[#1B4332] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="font-display text-2xl font-semibold tracking-tight text-[#14281D] whitespace-nowrap shrink-0"
            >
              Palash Ayurveda
            </a>
          </div>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#4A5D52]">
            {navLinks.map((link) => {
              const active = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(link.path);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                    active
                      ? 'text-[#14281D] border-[#1B4332] font-semibold'
                      : link.path === '/admin'
                      ? 'text-[#B68D40] border-transparent hover:text-[#14281D] hover:border-[#B68D40]'
                      : 'border-transparent hover:text-[#14281D] hover:border-[#B68D40]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Search, Account/Wishlist & Primary Bag CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              aria-label="Search products"
              className="p-2.5 text-[#14281D] hover:bg-[#EFEAE0] rounded-lg transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <a
              href="/wishlist"
              onClick={(e) => {
                e.preventDefault();
                navigate('/wishlist');
              }}
              aria-label="Wishlist"
              className="relative p-2.5 text-[#14281D] hover:bg-[#EFEAE0] rounded-lg transition-colors hidden sm:inline-flex"
            >
              <Heart className="w-4 h-4" />
              {wishlist.length > 0 && (
                <span className="absolute top-1.5 right-1.5 text-[10px] font-mono font-semibold text-[#1B4332]">
                  {wishlist.length}
                </span>
              )}
            </a>

            {user ? (
              <a
                href="/account"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/account');
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14281D] hover:bg-[#EFEAE0] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                <span>{user.displayName?.split(' ')[0] || 'Account'}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#14281D] hover:bg-[#EFEAE0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1B4332] text-[#FAF8F3] text-xs font-medium rounded-lg hover:bg-[#14281D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Instant Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E2DACB] bg-white">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (searchQuery.trim()) {
                    navigate(`/shop?q=${encodeURIComponent(searchQuery.trim())}`);
                  }
                }}
                className="flex items-center gap-3"
              >
                <Search className="w-4 h-4 text-[#4A5D52] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by herb, hair oil, shampoo, soap, or concern..."
                  autoFocus
                  className="flex-1 text-sm text-[#14281D] placeholder:text-[#4A5D52]/60 bg-transparent focus:outline-none py-1.5"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-xs text-[#4A5D52] hover:text-[#14281D] cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] cursor-pointer whitespace-nowrap"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="p-2 text-[#4A5D52] hover:text-[#14281D] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>

              {matchingProducts.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#E2DACB] divide-y divide-[#E2DACB]/60">
                  {matchingProducts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => navigate(`/product/${item.slug}`)}
                      className="w-full py-2.5 flex items-center justify-between gap-4 text-left hover:bg-[#FAF8F3] px-2 rounded transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={item.images[0]}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 object-cover rounded border border-[#E2DACB] shrink-0 bg-[#FAF8F3]"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#14281D] truncate">{item.name}</p>
                          <p className="text-xs text-[#4A5D52]">
                            {item.categoryName} · {item.volume}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-medium text-[#14281D] tabular-nums shrink-0">
                        {formatINR(item.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2DACB] bg-[#FAF8F3] px-4 py-4 space-y-2">
            {navLinks.map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  setMobileMenuOpen(false);
                  navigate(link.path);
                }}
                className="block py-2.5 px-3 text-sm font-medium text-[#14281D] hover:bg-[#EFEAE0] rounded-lg"
              >
                {link.label}
              </a>
            ))}
            <a
              href="/wishlist"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                navigate('/wishlist');
              }}
              className="block py-2.5 px-3 text-sm font-medium text-[#14281D] hover:bg-[#EFEAE0] rounded-lg"
            >
              Wishlist ({wishlist.length})
            </a>
            {user ? (
              <a
                href="/account"
                onClick={(e) => {
                  e.preventDefault();
                  setMobileMenuOpen(false);
                  navigate('/account');
                }}
                className="block py-2.5 px-3 text-sm font-medium text-[#14281D] hover:bg-[#EFEAE0] rounded-lg"
              >
                My Account & Orders
              </a>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signInWithGoogle();
                }}
                className="w-full text-left py-2.5 px-3 text-sm font-medium text-[#1B4332] hover:bg-[#EFEAE0] rounded-lg cursor-pointer"
              >
                Sign In with Google
              </button>
            )}
          </div>
        )}
      </header>
    </>
  );
}
