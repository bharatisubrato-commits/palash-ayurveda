import React, { useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useStore } from '../context/StoreContext';

export function Footer() {
  const { navigate, siteContent, showToast } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@') || cleaned.length > 200) {
      showToast('Please enter a valid email address.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const subId = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      await setDoc(doc(db, 'newsletterSubscribers', subId), {
        email: cleaned,
        createdAt: serverTimestamp(),
      });
      setEmail('');
      showToast('Subscribed to Palash Ayurveda seasonal rituals.');
    } catch {
      showToast('Could not subscribe right now. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-[#14281D] text-[#FAF8F3] border-t border-[#1B4332]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand Summary */}
          <div>
            <p className="font-display text-2xl font-semibold text-[#FAF8F3]">Palash Ayurveda</p>
            <p className="mt-3 text-sm text-[#E9DEC2]/80 leading-relaxed">
              Pure Indian Ayurvedic hair oils, herbal shampoos, artisanal cold-processed soaps, and daily immunity formulations.
            </p>
            <p className="mt-4 text-xs text-[#E9DEC2]/70">{siteContent.storeAddress}</p>
          </div>

          {/* Shop Links */}
          <div>
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#B68D40] font-semibold mb-4">
              Formulations
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E9DEC2]/85">
              <li>
                <a
                  href="/shop"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop');
                  }}
                  className="hover:text-white transition-colors"
                >
                  All Ayurvedic Products
                </a>
              </li>
              <li>
                <a
                  href="/shop/hair-oils"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop/hair-oils');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Hair Oils &amp; Scalp Serums
                </a>
              </li>
              <li>
                <a
                  href="/shop/shampoos"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop/shampoos');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Herbal Shampoos &amp; Masks
                </a>
              </li>
              <li>
                <a
                  href="/shop/artisanal-soaps"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop/artisanal-soaps');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Artisanal Bathing Soaps
                </a>
              </li>
              <li>
                <a
                  href="/shop/wellness"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/shop/wellness');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Body &amp; Immunity Care
                </a>
              </li>
            </ul>
          </div>

          {/* Customer Care */}
          <div>
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#B68D40] font-semibold mb-4">
              Customer Care
            </h3>
            <ul className="space-y-2.5 text-sm text-[#E9DEC2]/85">
              <li>
                <a
                  href="/account"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/account');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Track Orders &amp; Account
                </a>
              </li>
              <li>
                <a
                  href="/wishlist"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/wishlist');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Saved Wishlist
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/contact');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Consult &amp; Contact Us
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/admin');
                  }}
                  className="text-[#E9DEC2] hover:text-white transition-colors"
                >
                  Admin Panel
                </a>
              </li>
              <li className="text-xs text-[#E9DEC2]/75 pt-1">
                {siteContent.supportEmail} · {siteContent.supportPhone}
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h3 className="text-xs uppercase tracking-[0.18em] text-[#B68D40] font-semibold mb-4">
              Seasonal Rituals
            </h3>
            <p className="text-sm text-[#E9DEC2]/80 mb-3">
              Receive Ayurvedic care guides and seasonal batch alerts.
            </p>
            <form onSubmit={(e) => void handleSubscribe(e)} className="flex gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="flex-1 min-w-0 px-3 py-2 bg-[#1B4332] border border-[#2D6A4F] rounded-lg text-sm text-white placeholder:text-[#E9DEC2]/50 focus:outline-none focus:border-[#B68D40]"
              />
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 bg-[#B68D40] text-[#14281D] text-xs font-semibold rounded-lg hover:bg-[#c99e4d] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Saving' : 'Join'}
              </button>
            </form>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#1B4332] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#E9DEC2]/70">
          <p>© {new Date().getFullYear()} Palash Ayurveda. Crafted in India.</p>
          <div className="flex items-center gap-6">
            <span>100% Pure Botanicals</span>
            <span>Razorpay &amp; COD Supported</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
