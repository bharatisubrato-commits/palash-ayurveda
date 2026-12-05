import React, { useEffect, useState } from 'react';
import { LogOut, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIELD_LIMITS, formatINR, Order, SavedAddress } from '../types/ecommerce';

const STATUS_STEPS = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'] as const;

export function AccountPage() {
  const {
    user,
    isAdmin,
    userAccount,
    userPrivateInfo,
    signInWithGoogle,
    signOut,
    refreshUserProfile,
    navigate,
    showToast,
  } = useStore();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [showAddressForm, setShowAddressForm] = useState(false);
  const [addrFullName, setAddrFullName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [addrLine1, setAddrLine1] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const loadOrders = async () => {
      setLoadingOrders(true);
      try {
        const q = query(
          collection(db, 'orders'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc'),
          limit(25)
        );
        const snap = await getDocs(q);
        if (!cancelled) {
          setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
        }
      } catch (err) {
        // Fallback query without composite index if needed
        try {
          const fallbackQ = query(
            collection(db, 'orders'),
            where('userId', '==', user.uid),
            limit(25)
          );
          const snap = await getDocs(fallbackQ);
          if (!cancelled) {
            setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
          }
        } catch (innerErr) {
          handleFirestoreError(innerErr || err, OperationType.LIST, 'orders');
        }
      } finally {
        if (!cancelled) setLoadingOrders(false);
      }
    };
    void loadOrders();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCancelOrder = async (order: Order) => {
    if (order.status !== 'placed') return;
    try {
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: 'cancelled' } : o))
      );
      showToast(`Order #${order.orderNumber} cancelled.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${order.id}`);
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userPrivateInfo) return;
    if (!FIELD_LIMITS.POSTAL_PATTERN.test(addrPin.trim())) {
      showToast('Enter a valid 6-digit PIN code.', 'error');
      return;
    }
    setSavingAddr(true);
    try {
      const nextAddr: SavedAddress = {
        fullName: addrFullName.trim(),
        phone: addrPhone.trim(),
        line1: addrLine1.trim(),
        city: addrCity.trim(),
        state: addrState.trim(),
        postalCode: addrPin.trim(),
      };
      const updated = [nextAddr, ...(userPrivateInfo.addresses || [])].slice(0, 5);
      await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        addresses: updated,
        phone: nextAddr.phone,
        updatedAt: serverTimestamp(),
      });
      await refreshUserProfile();
      setShowAddressForm(false);
      setAddrFullName('');
      setAddrPhone('');
      setAddrLine1('');
      setAddrCity('');
      setAddrState('');
      setAddrPin('');
      showToast('Delivery address saved.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/info`);
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (idx: number) => {
    if (!user || !userPrivateInfo) return;
    try {
      const next = userPrivateInfo.addresses.filter((_, i) => i !== idx);
      await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        addresses: next,
        updatedAt: serverTimestamp(),
      });
      await refreshUserProfile();
      showToast('Address removed.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/private/info`);
    }
  };

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <SeoHead
          title="My Account & Order Tracking | Palash Ayurveda"
          description="Sign in to track your Palash Ayurveda orders, manage saved Indian addresses, and view wishlist items."
          canonicalPath="/account"
        />
        <User className="w-10 h-10 text-[#B68D40] mx-auto mb-3" />
        <h1 className="font-display text-4xl font-semibold text-[#14281D] mb-2">
          Your Palash Account
        </h1>
        <p className="text-sm text-[#4A5D52] mb-6">
          Sign in with Google to view order history, shipment tracking, and saved addresses.
        </p>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          className="px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title="My Account & Orders | Palash Ayurveda"
        description="Manage your Palash Ayurveda profile, delivery addresses, and live shipment status."
        canonicalPath="/account"
      />

      {/* Profile Header */}
      <div className="pb-6 border-b border-[#E2DACB] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-1">
            Customer Account
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#14281D]">
            Namaste, {userAccount?.displayName || user.displayName}
          </h1>
          <p className="text-xs text-[#4A5D52] mt-1">{user.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {isAdmin && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2.5 bg-[#B68D40] text-[#14281D] text-xs font-semibold rounded-lg hover:bg-[#c99e4d] cursor-pointer"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E2DACB] bg-white text-xs font-medium text-[#14281D] rounded-lg hover:border-[#14281D] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Saved Addresses */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-[#E2DACB] rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-semibold text-[#14281D] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#1B4332]" />
                <span>Saved Addresses</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowAddressForm((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B4332] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {showAddressForm && (
              <form onSubmit={(e) => void handleSaveAddress(e)} className="mb-5 pb-5 border-b border-[#E2DACB] space-y-3">
                <input
                  type="text"
                  required
                  placeholder="Full Name"
                  value={addrFullName}
                  onChange={(e) => setAddrFullName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs"
                />
                <input
                  type="tel"
                  required
                  placeholder="10-digit Mobile"
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Street / Flat Address"
                  value={addrLine1}
                  onChange={(e) => setAddrLine1(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="City"
                    value={addrCity}
                    onChange={(e) => setAddrCity(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="State"
                    value={addrState}
                    onChange={(e) => setAddrState(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs"
                  />
                </div>
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="6-digit PIN Code"
                  value={addrPin}
                  onChange={(e) => setAddrPin(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs font-mono"
                />
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="w-full py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
                >
                  {savingAddr ? 'Saving...' : 'Save Address'}
                </button>
              </form>
            )}

            {!userPrivateInfo || userPrivateInfo.addresses.length === 0 ? (
              <p className="text-xs text-[#4A5D52]">
                No saved addresses yet. Add an address or save one during checkout.
              </p>
            ) : (
              <div className="space-y-3">
                {userPrivateInfo.addresses.map((addr, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg bg-[#FAF8F3] border border-[#E2DACB] flex items-start justify-between gap-2"
                  >
                    <div className="text-xs space-y-0.5">
                      <p className="font-semibold text-[#14281D]">{addr.fullName}</p>
                      <p className="text-[#4A5D52]">{addr.line1}</p>
                      <p className="text-[#4A5D52]">
                        {addr.city}, {addr.state} - {addr.postalCode}
                      </p>
                      <p className="text-[#4A5D52] font-mono">{addr.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAddress(idx)}
                      aria-label="Delete address"
                      className="text-[#4A5D52] hover:text-[#991B1B] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Orders & Shipment Tracking */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#14281D] flex items-center gap-2">
              <Package className="w-5 h-5 text-[#1B4332]" />
              <span>Order History &amp; Tracking</span>
            </h2>
            <span className="text-xs text-[#4A5D52] tabular-nums">{orders.length} orders</span>
          </div>

          {loadingOrders ? (
            <div className="bg-white border border-[#E2DACB] rounded-xl p-8 text-sm text-[#4A5D52]">
              Loading your orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-[#E2DACB] rounded-xl p-10 text-center">
              <p className="font-display text-2xl text-[#14281D] font-semibold mb-2">
                No orders placed yet
              </p>
              <p className="text-sm text-[#4A5D52] mb-5">
                Start your Ayurvedic ritual with our hair oils, herbal shampoos, or handcrafted soaps.
              </p>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-6 py-2.5 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
              >
                Explore Storefront
              </button>
            </div>
          ) : (
            orders.map((order) => {
              const currentStepIdx = STATUS_STEPS.indexOf(order.status as (typeof STATUS_STEPS)[number]);
              return (
                <article
                  key={order.id}
                  className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2DACB]">
                    <div>
                      <p className="font-mono text-sm font-semibold text-[#14281D]">
                        #{order.orderNumber}
                      </p>
                      <p className="text-xs text-[#4A5D52] mt-0.5">
                        {order.paymentMethod === 'razorpay' ? 'Razorpay Paid' : 'Cash on Delivery'} ·{' '}
                        {order.items.length} item(s)
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-base font-semibold text-[#14281D] tabular-nums">
                        {formatINR(order.totalAmount)}
                      </p>
                      <p className="text-xs font-medium capitalize text-[#1B4332]">
                        Status: {order.status}
                      </p>
                    </div>
                  </div>

                  {/* Shipment Stepper */}
                  {order.status !== 'cancelled' && (
                    <div className="grid grid-cols-5 gap-2 py-2">
                      {STATUS_STEPS.map((step, idx) => {
                        const completed = currentStepIdx >= idx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                completed ? 'bg-[#1B4332]' : 'bg-[#E2DACB]'
                              }`}
                            />
                            <p
                              className={`text-[11px] capitalize text-center ${
                                completed ? 'text-[#14281D] font-semibold' : 'text-[#4A5D52]'
                              }`}
                            >
                              {step}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {order.trackingNumber && (
                    <div className="bg-[#FAF8F3] border border-[#E2DACB] rounded-lg px-4 py-2.5 text-xs text-[#14281D] flex items-center justify-between">
                      <span>Courier: {order.courierName || 'India Express'}</span>
                      <span className="font-mono font-semibold">AWB: {order.trackingNumber}</span>
                    </div>
                  )}

                  <div className="space-y-2 text-xs text-[#4A5D52]">
                    {order.items.map((item) => (
                      <div key={item.productId} className="flex justify-between">
                        <span className="text-[#14281D]">
                          {item.name} × {item.quantity}
                        </span>
                        <span className="tabular-nums">{formatINR(item.price * item.quantity)}</span>
                      </div>
                    ))}
                  </div>

                  {order.status === 'placed' && (
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => void handleCancelOrder(order)}
                        className="text-xs text-[#991B1B] hover:underline cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
