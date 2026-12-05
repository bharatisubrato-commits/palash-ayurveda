import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  ShieldCheck,
  Tag,
  Truck,
} from 'lucide-react';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Coupon,
  FIELD_LIMITS,
  formatINR,
  Order,
  PaymentMethod,
} from '../types/ecommerce';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export function CheckoutPage() {
  const {
    cart,
    cartSubtotal,
    clearCart,
    user,
    userAccount,
    userPrivateInfo,
    signInWithGoogle,
    refreshUserProfile,
    refreshCatalog,
    siteContent,
    products,
    isCatalogSeeded,
    navigate,
    showToast,
  } = useStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('Maharashtra');
  const [postalCode, setPostalCode] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [razorpayConfigured, setRazorpayConfigured] = useState<boolean>(false);
  const [processingOrder, setProcessingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    fetch('/api/payments/config')
      .then((res) => res.json())
      .then((data: { configured?: boolean }) => {
        const ready = Boolean(data.configured);
        setRazorpayConfigured(ready);
        if (ready) {
          setPaymentMethod('razorpay');
        }
      })
      .catch(() => {
        setRazorpayConfigured(false);
      });
  }, []);

  useEffect(() => {
    if (user) {
      setFullName((prev) => prev || user.displayName || '');
      setEmail((prev) => prev || user.email || '');
    }
    if (userPrivateInfo) {
      setPhone((prev) => prev || userPrivateInfo.phone || '');
      const firstAddr = userPrivateInfo.addresses?.[0];
      if (firstAddr && !line1) {
        setFullName(firstAddr.fullName);
        setPhone(firstAddr.phone);
        setLine1(firstAddr.line1);
        setLine2(firstAddr.line2 || '');
        setCity(firstAddr.city);
        setStateName(firstAddr.state);
        setPostalCode(firstAddr.postalCode);
      }
    }
  }, [user, userPrivateInfo, line1]);

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    if (cartSubtotal < appliedCoupon.minOrderAmount) return 0;
    if (appliedCoupon.discountType === 'flat') {
      return Math.min(cartSubtotal, appliedCoupon.discountValue);
    }
    const rawPct = Math.round((cartSubtotal * appliedCoupon.discountValue) / 100);
    return appliedCoupon.maxDiscount > 0
      ? Math.min(cartSubtotal, rawPct, appliedCoupon.maxDiscount)
      : Math.min(cartSubtotal, rawPct);
  }, [appliedCoupon, cartSubtotal]);

  const threshold = siteContent.freeShippingThreshold || 799;
  const shippingFee = cartSubtotal - discountAmount >= threshold || cartSubtotal === 0 ? 0 : 69;
  const totalAmount = Math.max(1, cartSubtotal - discountAmount + shippingFee);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError('');
    const code = couponInput.trim().toUpperCase();
    if (!code || !FIELD_LIMITS.COUPON_PATTERN.test(code)) {
      setCouponError('Enter a valid coupon code (letters and numbers only).');
      return;
    }
    if (!user) {
      setCouponError('Please sign in first to validate a coupon.');
      return;
    }

    setCheckingCoupon(true);
    try {
      const snap = await getDoc(doc(db, 'coupons', code));
      if (!snap.exists()) {
        setCouponError('Coupon code not found.');
        return;
      }
      const coupon = { id: snap.id, ...(snap.data() as Omit<Coupon, 'id'>) };
      if (!coupon.isActive) {
        setCouponError('This coupon is currently inactive.');
        return;
      }
      if (coupon.usedCount >= coupon.usageLimit) {
        setCouponError('This coupon has reached its maximum usage limit.');
        return;
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
        setCouponError('This coupon has expired.');
        return;
      }
      if (cartSubtotal < coupon.minOrderAmount) {
        setCouponError(`Minimum order of ${formatINR(coupon.minOrderAmount)} required for ${coupon.code}.`);
        return;
      }
      setAppliedCoupon(coupon);
      showToast(`Applied ${coupon.code}`);
    } catch (err) {
      console.error(err);
      setCouponError('Unable to verify coupon right now.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const validateAddress = (): string | null => {
    if (fullName.trim().length < 2) return 'Please enter recipient full name.';
    if (!email.includes('@')) return 'Please enter a valid email address.';
    const digitsPhone = phone.replace(/\D/g, '');
    if (digitsPhone.length < 10) return 'Please enter a valid 10-digit Indian mobile number.';
    if (line1.trim().length < 4) return 'Please enter house / street address.';
    if (city.trim().length < 2) return 'Please enter city.';
    if (!FIELD_LIMITS.POSTAL_PATTERN.test(postalCode.trim())) {
      return 'Please enter a valid 6-digit Indian PIN code.';
    }
    return null;
  };

  const finalizeFirestoreOrder = async (paymentDetails: {
    method: PaymentMethod;
    paymentStatus: 'paid' | 'cod_pending';
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentAttestation: string;
  }) => {
    if (!user) return;
    const orderId = `ord_${Date.now()}_${user.uid.slice(0, 6)}`;
    const orderNumber = `PA-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const cleanAddress = {
      fullName: fullName.trim().slice(0, 100),
      line1: line1.trim().slice(0, 240),
      ...(line2.trim() ? { line2: line2.trim().slice(0, 120) } : {}),
      city: city.trim().slice(0, 100),
      state: stateName.trim().slice(0, 100),
      postalCode: postalCode.trim().slice(0, 12),
      phone: phone.trim().slice(0, 20),
    };

    const orderItems = cart.slice(0, 25).map((c) => ({
      productId: c.productId,
      name: c.name,
      price: c.price,
      quantity: c.quantity,
      volume: c.volume,
      image: c.image,
    }));

    const orderPayload = {
      orderNumber,
      userId: user.uid,
      customerName: cleanAddress.fullName,
      customerEmail: email.trim().slice(0, 200),
      customerPhone: cleanAddress.phone,
      shippingAddress: cleanAddress,
      items: orderItems,
      subtotal: cartSubtotal,
      discount: discountAmount,
      shippingFee,
      totalAmount,
      couponCode: appliedCoupon ? appliedCoupon.code : '',
      paymentMethod: paymentDetails.method,
      paymentStatus: paymentDetails.paymentStatus,
      razorpayOrderId: paymentDetails.razorpayOrderId,
      razorpayPaymentId: paymentDetails.razorpayPaymentId,
      paymentAttestation: paymentDetails.paymentAttestation,
      status: 'placed' as const,
      trackingNumber: '',
      courierName: '',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'orders', orderId), orderPayload);

      // Update product stock in Firestore when seeded
      if (isCatalogSeeded) {
        for (const item of cart) {
          const prod = products.find((p) => p.id === item.productId);
          if (prod && prod.stock > 0) {
            const nextStock = Math.max(0, prod.stock - item.quantity);
            if (nextStock < prod.stock) {
              try {
                await updateDoc(doc(db, 'products', item.productId), {
                  stock: nextStock,
                  updatedAt: serverTimestamp(),
                });
              } catch {
                // Non-blocking if product doc doesn't exist
              }
            }
          }
        }
      }

      // Increment coupon usage count if applied
      if (appliedCoupon) {
        try {
          await updateDoc(doc(db, 'coupons', appliedCoupon.code), {
            usedCount: appliedCoupon.usedCount + 1,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore if coupon changed
        }
      }

      // Update customer order metrics
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ordersCount: (userAccount?.ordersCount || 0) + 1,
          totalSpent: (userAccount?.totalSpent || 0) + totalAmount,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore non-blocking profile metric sync
      }

      // Save shipping address to private profile
      if (saveAddress && userPrivateInfo) {
        const existingAddresses = userPrivateInfo.addresses || [];
        const duplicate = existingAddresses.some(
          (a) => a.line1 === cleanAddress.line1 && a.postalCode === cleanAddress.postalCode
        );
        if (!duplicate) {
          const nextAddresses = [cleanAddress, ...existingAddresses].slice(0, 5);
          try {
            await updateDoc(doc(db, 'users', user.uid, 'private', 'info'), {
              email: email.trim().slice(0, 200),
              phone: cleanAddress.phone,
              addresses: nextAddresses,
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking address save
          }
        }
      }

      setConfirmedOrder({
        id: orderId,
        ...orderPayload,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      clearCart();
      await Promise.all([refreshUserProfile(), refreshCatalog()]);
      showToast(`Order ${orderNumber} placed successfully.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await signInWithGoogle();
      return;
    }
    if (cart.length === 0) {
      showToast('Your shopping bag is empty.', 'error');
      return;
    }

    const validationError = validateAddress();
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }

    if (paymentMethod === 'cod') {
      setProcessingOrder(true);
      try {
        await finalizeFirestoreOrder({
          method: 'cod',
          paymentStatus: 'cod_pending',
          razorpayOrderId: '',
          razorpayPaymentId: '',
          paymentAttestation: '',
        });
      } finally {
        setProcessingOrder(false);
      }
      return;
    }

    // Genuine Razorpay Flow
    if (!razorpayConfigured) {
      showToast(
        'Razorpay credentials are not configured in server secrets yet. Select Cash on Delivery or configure RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET.',
        'error'
      );
      return;
    }

    if (!window.Razorpay) {
      showToast('Razorpay checkout script is still loading. Please retry in a moment.', 'error');
      return;
    }

    setProcessingOrder(true);
    try {
      const idToken = await user.getIdToken();
      const orderResp = await fetch('/api/payments/razorpay/order', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          amountInr: totalAmount,
          receipt: `PA-${Date.now()}`,
          notes: { coupon: appliedCoupon?.code || '' },
        }),
      });

      const orderData = (await orderResp.json()) as {
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
        error?: string;
      };

      if (!orderResp.ok || !orderData.orderId || !orderData.keyId) {
        showToast(orderData.error || 'Could not initiate Razorpay checkout.', 'error');
        setProcessingOrder(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Palash Ayurveda',
        description: `Ayurvedic Order (${cart.length} items)`,
        order_id: orderData.orderId,
        prefill: {
          name: fullName.trim(),
          email: email.trim(),
          contact: phone.trim(),
        },
        theme: {
          color: '#1B4332',
        },
        handler: async (rzpResponse: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyResp = await fetch('/api/payments/razorpay/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify(rzpResponse),
            });
            const verifyData = (await verifyResp.json()) as {
              verified?: boolean;
              razorpayOrderId?: string;
              razorpayPaymentId?: string;
              attestation?: string;
              error?: string;
            };

            if (!verifyResp.ok || !verifyData.verified || !verifyData.attestation) {
              showToast(verifyData.error || 'Payment signature verification failed.', 'error');
              setProcessingOrder(false);
              return;
            }

            await finalizeFirestoreOrder({
              method: 'razorpay',
              paymentStatus: 'paid',
              razorpayOrderId: verifyData.razorpayOrderId || rzpResponse.razorpay_order_id,
              razorpayPaymentId: verifyData.razorpayPaymentId || rzpResponse.razorpay_payment_id,
              paymentAttestation: verifyData.attestation,
            });
          } catch {
            showToast('Failed to verify payment with server.', 'error');
          } finally {
            setProcessingOrder(false);
          }
        },
        modal: {
          ondismiss: () => {
            setProcessingOrder(false);
            showToast('Razorpay checkout closed before completion.', 'info');
          },
        },
      });

      rzp.on('payment.failed', (resp) => {
        setProcessingOrder(false);
        showToast(resp.error?.description || 'Payment failed at gateway.', 'error');
      });

      rzp.open();
    } catch {
      setProcessingOrder(false);
      showToast('Failed to connect to Razorpay service.', 'error');
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <SeoHead
          title={`Order ${confirmedOrder.orderNumber} Confirmed | Palash Ayurveda`}
          description="Your Palash Ayurveda order has been confirmed."
          canonicalPath="/checkout"
        />
        <div className="bg-white border border-[#E2DACB] rounded-2xl p-8 sm:p-10">
          <div className="flex items-center gap-3 text-[#1B4332] mb-4">
            <CheckCircle2 className="w-8 h-8" />
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#B68D40] font-semibold">
                Order Confirmed
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#14281D]">
                Order #{confirmedOrder.orderNumber}
              </h1>
            </div>
          </div>

          <p className="text-sm text-[#4A5D52] mb-6">
            Thank you, {confirmedOrder.customerName}. We have recorded your order and are preparing your Ayurvedic formulations for dispatch to {confirmedOrder.shippingAddress.city}, {confirmedOrder.shippingAddress.state}.
          </p>

          <div className="bg-[#FAF8F3] border border-[#E2DACB] rounded-xl p-5 space-y-3 text-sm mb-6">
            {confirmedOrder.items.map((item) => (
              <div key={item.productId} className="flex items-center justify-between gap-4">
                <span className="text-[#14281D]">
                  {item.name} × {item.quantity}
                </span>
                <span className="font-medium tabular-nums">
                  {formatINR(item.price * item.quantity)}
                </span>
              </div>
            ))}
            <div className="pt-3 border-t border-[#E2DACB] space-y-1.5 text-xs text-[#4A5D52]">
              <div className="flex justify-between">
                <span>Payment Method</span>
                <span className="font-medium text-[#14281D]">
                  {confirmedOrder.paymentMethod === 'razorpay'
                    ? `Razorpay (${confirmedOrder.razorpayPaymentId})`
                    : 'Cash on Delivery'}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Shipping Fee</span>
                <span className="tabular-nums">
                  {confirmedOrder.shippingFee === 0 ? 'Free' : formatINR(confirmedOrder.shippingFee)}
                </span>
              </div>
              {confirmedOrder.discount > 0 && (
                <div className="flex justify-between text-[#1B4332]">
                  <span>Discount ({confirmedOrder.couponCode})</span>
                  <span className="tabular-nums">-{formatINR(confirmedOrder.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold text-[#14281D] pt-2 border-t border-[#E2DACB]">
                <span>Total Amount</span>
                <span className="tabular-nums">{formatINR(confirmedOrder.totalAmount)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
            >
              Track Order in Account
            </button>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-3 border border-[#E2DACB] text-[#14281D] text-sm font-medium rounded-lg hover:border-[#1B4332] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <SeoHead
          title="Checkout | Palash Ayurveda"
          description="Secure Indian checkout with Razorpay and Cash on Delivery."
          canonicalPath="/checkout"
        />
        <h1 className="font-display text-4xl font-semibold text-[#14281D] mb-3">
          Your shopping bag is empty
        </h1>
        <p className="text-sm text-[#4A5D52] mb-6">
          Add Ayurvedic formulations to your bag before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
        >
          Shop Formulations
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title="Secure Checkout | Palash Ayurveda"
        description="Complete your Palash Ayurveda order via Razorpay UPI/Cards or Cash on Delivery."
        canonicalPath="/checkout"
      />

      <div className="pb-6 border-b border-[#E2DACB] flex items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#B68D40] font-semibold mb-1">
            Secure Indian Checkout
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#14281D]">
            Shipping &amp; Payment
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#4A5D52]">
          <Lock className="w-4 h-4 text-[#1B4332]" />
          <span>Encrypted Order Processing</span>
        </div>
      </div>

      {!user && (
        <div className="mt-6 bg-[#F3EFE4] border border-[#E2DACB] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#14281D]">
              Sign in with Google to place and track your order
            </p>
            <p className="text-xs text-[#4A5D52] mt-0.5">
              Your bag items remain saved while you sign in.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="px-5 py-2.5 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] whitespace-nowrap cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      )}

      <form onSubmit={(e) => void handlePlaceOrder(e)} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Shipping & Payment Method */}
        <div className="lg:col-span-7 space-y-8">
          {/* Saved Addresses Quick Fill */}
          {userPrivateInfo && userPrivateInfo.addresses.length > 0 && (
            <div className="bg-white border border-[#E2DACB] rounded-xl p-6">
              <h2 className="text-sm font-semibold text-[#14281D] mb-3">Saved Indian Addresses</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {userPrivateInfo.addresses.map((addr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFullName(addr.fullName);
                      setPhone(addr.phone);
                      setLine1(addr.line1);
                      setLine2(addr.line2 || '');
                      setCity(addr.city);
                      setStateName(addr.state);
                      setPostalCode(addr.postalCode);
                    }}
                    className="text-left p-3.5 rounded-lg border border-[#E2DACB] hover:border-[#1B4332] bg-[#FAF8F3] transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#14281D]">{addr.fullName}</p>
                    <p className="text-xs text-[#4A5D52] mt-0.5 line-clamp-1">
                      {addr.line1}, {addr.city}
                    </p>
                    <p className="text-xs text-[#4A5D52] font-mono">
                      {addr.state} - {addr.postalCode}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Shipping Form */}
          <div className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#14281D]">
              Delivery Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  Mobile Number (+91) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={20}
                  placeholder="9876543210"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={200}
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                House / Flat / Street Address *
              </label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                maxLength={240}
                placeholder="Flat 402, Green Park Residency, MG Road"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                Landmark / Area (Optional)
              </label>
              <input
                type="text"
                value={line2}
                onChange={(e) => setLine2(e.target.value)}
                maxLength={120}
                placeholder="Near Botanical Garden"
                className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={100}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  State *
                </label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm focus:outline-none focus:border-[#1B4332]"
                >
                  {INDIAN_STATES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
                  PIN Code *
                </label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  maxLength={6}
                  placeholder="411001"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm font-mono focus:outline-none focus:border-[#1B4332]"
                />
              </div>
            </div>

            {user && (
              <label className="inline-flex items-center gap-2 text-xs text-[#4A5D52] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveAddress}
                  onChange={(e) => setSaveAddress(e.target.checked)}
                  className="accent-[#1B4332]"
                />
                <span>Save this delivery address to my account</span>
              </label>
            )}
          </div>

          {/* Payment Method Selection */}
          <div className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#14281D]">
              Payment Method
            </h2>

            <div className="space-y-3">
              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'razorpay'
                    ? 'border-[#1B4332] bg-[#F3EFE4]/70'
                    : 'border-[#E2DACB] bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'razorpay'}
                  onChange={() => setPaymentMethod('razorpay')}
                  className="mt-1 accent-[#1B4332]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#14281D] flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#1B4332]" />
                      Razorpay Online (UPI, Cards, Netbanking)
                    </span>
                    <span className="text-xs font-medium text-[#4A5D52]">
                      {razorpayConfigured ? 'Ready' : 'Keys Required'}
                    </span>
                  </div>
                  <p className="text-xs text-[#4A5D52] mt-1">
                    Verified server-side HMAC-SHA256 signature validation via Razorpay India.
                  </p>
                  {!razorpayConfigured && paymentMethod === 'razorpay' && (
                    <div className="mt-2.5 p-3 rounded-lg bg-[#FAF8F3] border border-[#E2DACB] flex items-start gap-2 text-xs text-[#4A5D52]">
                      <AlertCircle className="w-4 h-4 text-[#B68D40] shrink-0 mt-0.5" />
                      <span>
                        Live Razorpay requires <code className="font-mono text-[#14281D]">RAZORPAY_KEY_ID</code> and <code className="font-mono text-[#14281D]">RAZORPAY_KEY_SECRET</code> in Settings → Secrets. You can place real orders right now using Cash on Delivery below.
                      </span>
                    </div>
                  )}
                </div>
              </label>

              <label
                className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-colors ${
                  paymentMethod === 'cod'
                    ? 'border-[#1B4332] bg-[#F3EFE4]/70'
                    : 'border-[#E2DACB] bg-white'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="mt-1 accent-[#1B4332]"
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#14281D] flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#1B4332]" />
                      Cash on Delivery (COD)
                    </span>
                    <span className="text-xs font-medium text-[#1B4332]">Available Pan-India</span>
                  </div>
                  <p className="text-xs text-[#4A5D52] mt-1">
                    Pay in cash or UPI upon doorstep delivery. Free delivery on orders above {formatINR(threshold)}.
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Right: Order Summary & Coupon */}
        <aside className="lg:col-span-5 bg-white border border-[#E2DACB] rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-2xl font-semibold text-[#14281D]">
            Order Summary
          </h2>

          <div className="divide-y divide-[#E2DACB] max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.productId} className="py-3 flex items-center gap-3">
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-cover rounded-lg border border-[#E2DACB] bg-[#F3EFE4] shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#14281D] truncate">{item.name}</p>
                  <p className="text-xs text-[#4A5D52]">
                    {item.volume} × {item.quantity}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#14281D] tabular-nums shrink-0">
                  {formatINR(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon Input */}
          <div className="pt-3 border-t border-[#E2DACB]">
            <label className="block text-xs font-medium text-[#4A5D52] mb-1.5">
              Have a promo code? (Try <span className="font-mono text-[#14281D]">PALASH10</span>)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-[#4A5D52] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="PALASH10"
                  maxLength={32}
                  className="w-full pl-9 pr-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-xs font-mono uppercase focus:outline-none focus:border-[#1B4332]"
                />
              </div>
              <button
                type="button"
                disabled={checkingCoupon}
                onClick={(e) => void handleApplyCoupon(e)}
                className="px-4 py-2 border border-[#1B4332] text-[#1B4332] text-xs font-semibold rounded-lg hover:bg-[#1B4332] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                {checkingCoupon ? 'Checking' : 'Apply'}
              </button>
            </div>
            {couponError && (
              <p className="mt-1.5 text-xs text-[#991B1B]">{couponError}</p>
            )}
            {appliedCoupon && (
              <div className="mt-2 flex items-center justify-between text-xs text-[#1B4332] font-medium">
                <span>Applied {appliedCoupon.code} ({appliedCoupon.description})</span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput('');
                  }}
                  className="underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          {/* Totals */}
          <div className="pt-4 border-t border-[#E2DACB] space-y-2 text-sm">
            <div className="flex justify-between text-[#4A5D52]">
              <span>Subtotal</span>
              <span className="tabular-nums text-[#14281D]">{formatINR(cartSubtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#1B4332]">
                <span>Coupon Discount</span>
                <span className="tabular-nums">-{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#4A5D52]">
              <span>Shipping (Pan-India)</span>
              <span className="tabular-nums text-[#14281D]">
                {shippingFee === 0 ? 'Free' : formatINR(shippingFee)}
              </span>
            </div>
            <div className="pt-3 border-t border-[#E2DACB] flex justify-between text-lg font-semibold text-[#14281D]">
              <span>Total Payable</span>
              <span className="tabular-nums">{formatINR(totalAmount)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={processingOrder}
            className="w-full py-3.5 px-6 bg-[#1B4332] text-[#FAF8F3] text-sm font-medium rounded-lg hover:bg-[#14281D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {!user
              ? 'Sign In with Google to Checkout'
              : processingOrder
              ? 'Processing Order...'
              : paymentMethod === 'razorpay'
              ? `Pay ${formatINR(totalAmount)} with Razorpay`
              : `Place COD Order · ${formatINR(totalAmount)}`}
          </button>

          <div className="flex items-center justify-center gap-2 text-xs text-[#4A5D52]">
            <ShieldCheck className="w-4 h-4 text-[#1B4332]" />
            <span>100% Authentic Formulations · Safe Packaging</span>
          </div>
        </aside>
      </form>
    </div>
  );
}
