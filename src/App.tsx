import React from 'react';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { StoreProvider, useStore } from './context/StoreContext';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { WishlistPage } from './pages/WishlistPage';

function AppShell() {
  const { currentPath, toast } = useStore();
  const cleanPath = currentPath.split('?')[0].replace(/\/+$/, '') || '/';

  const renderPage = () => {
    if (cleanPath === '/') {
      return <HomePage />;
    }
    if (cleanPath === '/shop') {
      return <ShopPage />;
    }
    if (cleanPath.startsWith('/shop/')) {
      const categorySlug = cleanPath.slice('/shop/'.length);
      return <ShopPage initialCategorySlug={categorySlug} />;
    }
    if (cleanPath.startsWith('/product/')) {
      const slug = cleanPath.slice('/product/'.length);
      return <ProductDetailPage slug={slug} />;
    }
    if (cleanPath === '/wishlist') {
      return <WishlistPage />;
    }
    if (cleanPath === '/checkout' || cleanPath === '/cart') {
      return <CheckoutPage />;
    }
    if (cleanPath === '/account') {
      return <AccountPage />;
    }
    if (cleanPath === '/contact') {
      return <ContactPage />;
    }
    if (cleanPath === '/admin') {
      return <AdminPage />;
    }
    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F3] text-[#14281D]">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <CartDrawer />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-5 py-3 rounded-xl shadow-lg border text-xs font-medium max-w-sm ${
            toast.tone === 'error'
              ? 'bg-[#991B1B] text-white border-[#7F1D1D]'
              : 'bg-[#14281D] text-[#FAF8F3] border-[#1B4332]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
