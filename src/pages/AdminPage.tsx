import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Edit3,
  ExternalLink,
  FolderTree,
  LayoutTemplate,
  Lock,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  ShoppingCart,
  Star,
  Tag,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { SeoHead } from '../components/SeoHead';
import { useStore } from '../context/StoreContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  Category,
  ContactInquiry,
  Coupon,
  formatINR,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
  SiteContent,
  UserAccount,
} from '../types/ecommerce';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'reviews'
  | 'cms'
  | 'inquiries';

const ORDER_STATUSES: OrderStatus[] = [
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

const PAYMENT_STATUSES: PaymentStatus[] = ['paid', 'cod_pending', 'refunded', 'failed'];

function slugify(val: string): string {
  return val
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function AdminPage() {
  const {
    user,
    isAdmin,
    authReady,
    signInWithGoogle,
    navigate,
    isCatalogSeeded,
    seedInitialCatalogToFirestore,
    refreshCatalog,
    siteContent,
    showToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [loadingData, setLoadingData] = useState(false);

  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<UserAccount[]>([]);
  const [adminCoupons, setAdminCoupons] = useState<Coupon[]>([]);
  const [adminReviews, setAdminReviews] = useState<Review[]>([]);
  const [adminInquiries, setAdminInquiries] = useState<ContactInquiry[]>([]);

  // Order filter & modal state
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);

  // Product modal state
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [benefitsInput, setBenefitsInput] = useState('');
  const [ingredientsInput, setIngredientsInput] = useState('');
  const [imagesInput, setImagesInput] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  // Category modal state
  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [savingCategory, setSavingCategory] = useState(false);

  // Coupon modal state
  const [editingCoupon, setEditingCoupon] = useState<Partial<Coupon> | null>(null);
  const [savingCoupon, setSavingCoupon] = useState(false);

  // CMS form state
  const [cmsForm, setCmsForm] = useState<SiteContent>(siteContent);
  const [savingCms, setSavingCms] = useState(false);

  useEffect(() => {
    setCmsForm(siteContent);
  }, [siteContent]);

  const loadAllAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const [prodSnap, catSnap, ordSnap, custSnap, coupSnap, revSnap, inqSnap] =
        await Promise.all([
          getDocs(query(collection(db, 'products'), limit(150))),
          getDocs(query(collection(db, 'categories'), limit(50))),
          getDocs(query(collection(db, 'orders'), limit(150))),
          getDocs(query(collection(db, 'users'), limit(150))),
          getDocs(query(collection(db, 'coupons'), limit(50))),
          getDocs(query(collection(db, 'reviews'), limit(150))),
          getDocs(query(collection(db, 'contactInquiries'), limit(100))),
        ]);

      setAdminProducts(prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
      setAdminCategories(
        catSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      );
      setAdminOrders(ordSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
      setAdminCustomers(custSnap.docs.map((d) => ({ uid: d.id, ...(d.data() as Omit<UserAccount, 'uid'>) })));
      setAdminCoupons(coupSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Coupon, 'id'>) })));
      setAdminReviews(revSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Review, 'id'>) })));
      setAdminInquiries(inqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactInquiry, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin/collections');
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadAllAdminData();
    }
  }, [isAdmin, loadAllAdminData]);

  // Analytics calculations
  const analytics = useMemo(() => {
    const validOrders = adminOrders.filter((o) => o.status !== 'cancelled');
    const totalRevenue = validOrders.reduce((sum, o) => sum + o.totalAmount, 0);
    const razorpayRevenue = validOrders
      .filter((o) => o.paymentMethod === 'razorpay')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const codRevenue = validOrders
      .filter((o) => o.paymentMethod === 'cod')
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const lowStockProducts = adminProducts.filter((p) => p.stock <= 15);
    return {
      totalRevenue,
      razorpayRevenue,
      codRevenue,
      orderCount: adminOrders.length,
      avgOrderValue,
      lowStockProducts,
    };
  }, [adminOrders, adminProducts]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return adminOrders;
    return adminOrders.filter((o) => o.status === orderStatusFilter);
  }, [adminOrders, orderStatusFilter]);

  if (!authReady) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center text-sm text-[#4A5D52]">
        Verifying administrator permissions...
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <SeoHead
          title="Admin Console | Palash Ayurveda"
          description="Protected administrator portal for Palash Ayurveda."
          canonicalPath="/admin"
        />
        <div className="bg-white border border-[#E2DACB] rounded-2xl p-8">
          <Lock className="w-10 h-10 text-[#B68D40] mx-auto mb-3" />
          <h1 className="font-display text-3xl font-semibold text-[#14281D] mb-2">
            Protected Admin Console
          </h1>
          <p className="text-sm text-[#4A5D52] mb-6">
            {user
              ? `Signed in as ${user.email}. Administrator privileges are required to access store operations.`
              : 'Sign in with your verified administrator Google account to manage products, orders, coupons, and homepage content.'}
          </p>
          {!user ? (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="px-6 py-3 bg-[#1B4332] text-white text-sm font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
            >
              Sign In with Google
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-6 py-3 border border-[#E2DACB] text-[#14281D] text-sm font-medium rounded-lg hover:border-[#1B4332] cursor-pointer"
            >
              Return to Storefront
            </button>
          )}
        </div>
      </div>
    );
  }

  const openNewProductModal = () => {
    const defaultCat = adminCategories[0];
    setEditingProduct({
      name: '',
      slug: '',
      categoryId: defaultCat?.id || 'hair-oils',
      categoryName: defaultCat?.name || 'Hair Oils & Serums',
      shortDescription: '',
      description: '',
      usage: '',
      volume: '200 ml',
      price: 499,
      compareAtPrice: 599,
      stock: 25,
      sku: `PA-${Date.now().toString().slice(-4)}`,
      isFeatured: true,
      isActive: true,
      ratingAvg: 4.8,
      reviewCount: 0,
      seoTitle: '',
      seoDescription: '',
    });
    setBenefitsInput('Strengthens roots\nFree from parabens and mineral oil');
    setIngredientsInput('Bhringraj, Amla, Hibiscus');
    setImagesInput('/assets/aistudio/hair_oil_61a8e056.jpg');
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setBenefitsInput(prod.benefits.join('\n'));
    setIngredientsInput(prod.ingredients.join(', '));
    setImagesInput(prod.images.join('\n'));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const cat = adminCategories.find((c) => c.id === editingProduct.categoryId);
    const id = editingProduct.id || slugify(editingProduct.name || '') || `prod_${Date.now()}`;
    const slug = slugify(editingProduct.slug || editingProduct.name || id);
    const benefits = benefitsInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 8);
    const ingredients = ingredientsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 15);
    const images = imagesInput
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);

    if (benefits.length === 0 || ingredients.length === 0 || images.length === 0) {
      showToast('Provide at least 1 benefit, 1 ingredient, and 1 image URL.', 'error');
      return;
    }

    setSavingProduct(true);
    try {
      const payload = {
        name: String(editingProduct.name || '').trim().slice(0, 140),
        slug,
        categoryId: editingProduct.categoryId || 'hair-oils',
        categoryName: cat?.name || editingProduct.categoryName || 'Hair Oils & Serums',
        shortDescription: String(editingProduct.shortDescription || '').trim().slice(0, 260),
        description: String(editingProduct.description || '').trim().slice(0, 2400),
        benefits,
        ingredients,
        usage: String(editingProduct.usage || '').trim().slice(0, 600),
        volume: String(editingProduct.volume || '100 ml').trim().slice(0, 40),
        price: Number(editingProduct.price) || 1,
        compareAtPrice: Number(editingProduct.compareAtPrice) || 0,
        stock: Math.max(0, Math.round(Number(editingProduct.stock) || 0)),
        sku: String(editingProduct.sku || 'PA-SKU').trim().slice(0, 64),
        images,
        isFeatured: Boolean(editingProduct.isFeatured),
        isActive: editingProduct.isActive !== false,
        ratingAvg: Number(editingProduct.ratingAvg) || 4.8,
        reviewCount: Math.max(0, Math.round(Number(editingProduct.reviewCount) || 0)),
        seoTitle: String(editingProduct.seoTitle || '').trim().slice(0, 120),
        seoDescription: String(editingProduct.seoDescription || '').trim().slice(0, 240),
        updatedAt: serverTimestamp(),
      };

      if (editingProduct.id) {
        await updateDoc(doc(db, 'products', editingProduct.id), payload);
        showToast('Product updated.');
      } else {
        await setDoc(doc(db, 'products', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('Product created.');
      }
      setEditingProduct(null);
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `products/${id}`);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'products', id));
      showToast('Product deleted.');
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${id}`);
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    const slug = slugify(editingCategory.slug || editingCategory.name || '');
    const id = editingCategory.id || slug || `cat_${Date.now()}`;
    setSavingCategory(true);
    try {
      const payload = {
        name: String(editingCategory.name || '').trim().slice(0, 80),
        slug,
        description: String(editingCategory.description || '').trim().slice(0, 400),
        imageUrl: String(editingCategory.imageUrl || '').trim().slice(0, 500),
        sortOrder: Math.max(0, Math.round(Number(editingCategory.sortOrder) || 1)),
        isActive: editingCategory.isActive !== false,
        updatedAt: serverTimestamp(),
      };
      if (editingCategory.id) {
        await updateDoc(doc(db, 'categories', editingCategory.id), payload);
        showToast('Category updated.');
      } else {
        await setDoc(doc(db, 'categories', id), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast('Category created.');
      }
      setEditingCategory(null);
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'categories', id));
      showToast('Category deleted.');
      await Promise.all([loadAllAdminData(), refreshCatalog()]);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  const handleSaveOrderUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    try {
      await updateDoc(doc(db, 'orders', editingOrder.id), {
        status: editingOrder.status,
        paymentStatus: editingOrder.paymentStatus,
        courierName: editingOrder.courierName.trim().slice(0, 80),
        trackingNumber: editingOrder.trackingNumber.trim().slice(0, 80),
        adminNotes: editingOrder.adminNotes.trim().slice(0, 400),
        updatedAt: serverTimestamp(),
      });
      setEditingOrder(null);
      showToast(`Order #${editingOrder.orderNumber} updated.`);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${editingOrder.id}`);
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCoupon) return;
    const code = String(editingCoupon.code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    if (code.length < 3) {
      showToast('Coupon code must be at least 3 alphanumeric characters.', 'error');
      return;
    }
    setSavingCoupon(true);
    try {
      const payload = {
        code,
        description: String(editingCoupon.description || '').trim().slice(0, 200),
        discountType: editingCoupon.discountType || 'percentage',
        discountValue: Number(editingCoupon.discountValue) || 10,
        minOrderAmount: Math.max(0, Number(editingCoupon.minOrderAmount) || 0),
        maxDiscount: Math.max(0, Number(editingCoupon.maxDiscount) || 0),
        usageLimit: Math.max(1, Math.round(Number(editingCoupon.usageLimit) || 100)),
        usedCount: Math.max(0, Math.round(Number(editingCoupon.usedCount) || 0)),
        isActive: editingCoupon.isActive !== false,
        expiresAt: String(editingCoupon.expiresAt || '2027-12-31').slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      if (editingCoupon.id) {
        await updateDoc(doc(db, 'coupons', editingCoupon.id), payload);
        showToast('Coupon updated.');
      } else {
        await setDoc(doc(db, 'coupons', code), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast(`Coupon ${code} created.`);
      }
      setEditingCoupon(null);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `coupons/${code}`);
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (code: string) => {
    try {
      await deleteDoc(doc(db, 'coupons', code));
      showToast(`Deleted coupon ${code}.`);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `coupons/${code}`);
    }
  };

  const handleToggleReview = async (rev: Review) => {
    const nextStatus = rev.status === 'approved' ? 'hidden' : 'approved';
    try {
      await updateDoc(doc(db, 'reviews', rev.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(`Review marked ${nextStatus}.`);
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${rev.id}`);
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'reviews', id));
      showToast('Review deleted.');
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `reviews/${id}`);
    }
  };

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCms(true);
    try {
      await setDoc(doc(db, 'siteContent', 'homepage'), {
        ...cmsForm,
        freeShippingThreshold: Number(cmsForm.freeShippingThreshold) || 799,
        updatedAt: serverTimestamp(),
      });
      await refreshCatalog();
      showToast('Homepage CMS settings published.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteContent/homepage');
    } finally {
      setSavingCms(false);
    }
  };

  const handleResolveInquiry = async (inq: ContactInquiry) => {
    try {
      await updateDoc(doc(db, 'contactInquiries', inq.id), {
        status: inq.status === 'new' ? 'resolved' : 'new',
      });
      await loadAllAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `contactInquiries/${inq.id}`);
    }
  };

  const sidebarItems: { id: AdminTab; label: string; icon: React.ElementType; count?: number }[] = [
    { id: 'overview', label: 'Analytics', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Package, count: adminProducts.length },
    { id: 'categories', label: 'Categories', icon: FolderTree, count: adminCategories.length },
    { id: 'orders', label: 'Orders', icon: ShoppingCart, count: adminOrders.length },
    { id: 'customers', label: 'Customers', icon: Users, count: adminCustomers.length },
    { id: 'coupons', label: 'Coupons', icon: Tag, count: adminCoupons.length },
    { id: 'reviews', label: 'Reviews', icon: Star, count: adminReviews.length },
    { id: 'cms', label: 'Homepage CMS', icon: LayoutTemplate },
    { id: 'inquiries', label: 'Inquiries', icon: MessageSquare, count: adminInquiries.filter((i) => i.status === 'new').length },
  ];

  return (
    <div className="min-h-[82vh] bg-[#FAF8F3] flex flex-col lg:flex-row">
      <SeoHead
        title="Admin Operations Console | Palash Ayurveda"
        description="Manage products, inventory, orders, coupons, reviews, and storefront CMS."
        canonicalPath="/admin"
      />

      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#E2DACB] p-4 shrink-0">
        <div className="px-3 py-2 mb-3">
          <p className="text-xs uppercase tracking-[0.18em] text-[#B68D40] font-semibold">
            Store Operations
          </p>
          <p className="font-display text-xl font-semibold text-[#14281D]">Admin Console</p>
        </div>
        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {sidebarItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#1B4332] text-white'
                    : 'text-[#4A5D52] hover:bg-[#F3EFE4] hover:text-[#14281D]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span className={`tabular-nums ${active ? 'text-[#E9DEC2]' : 'text-[#4A5D52]'}`}>
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-5 sm:p-8 max-w-6xl space-y-6">
        {/* Top Breadcrumb Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2DACB]">
          <div>
            <p className="text-xs text-[#4A5D52]">
              Palash Ayurveda / Admin / <span className="text-[#14281D] font-medium capitalize">{activeTab}</span>
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#14281D] capitalize mt-0.5">
              {activeTab === 'cms' ? 'Homepage & Store CMS' : activeTab}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E2DACB] text-xs font-medium text-[#14281D] rounded-lg hover:border-[#1B4332] cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Storefront</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-[#E2DACB] text-xs font-medium text-[#14281D] rounded-lg hover:border-[#1B4332] cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {!isCatalogSeeded && (
          <div className="bg-[#F3EFE4] border border-[#B68D40] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#14281D]">
                Starter Catalog Ready to Publish
              </p>
              <p className="text-xs text-[#4A5D52] mt-0.5">
                Publish your 8 Ayurvedic products, 4 categories, promo coupons (PALASH10, RITUAL150), and homepage CMS settings to Firestore so you can edit them live.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void seedInitialCatalogToFirestore().then(() => loadAllAdminData())}
              className="px-4 py-2.5 bg-[#1B4332] text-white text-xs font-semibold rounded-lg hover:bg-[#14281D] cursor-pointer whitespace-nowrap shrink-0"
            >
              Publish Starter Catalog
            </button>
          </div>
        )}

        {/* OVERVIEW & ANALYTICS */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#E2DACB] rounded-xl p-5">
                <p className="text-xs text-[#4A5D52]">Net Revenue (INR)</p>
                <p className="font-display text-3xl font-semibold text-[#14281D] tabular-nums mt-1">
                  {formatINR(analytics.totalRevenue)}
                </p>
              </div>
              <div className="bg-white border border-[#E2DACB] rounded-xl p-5">
                <p className="text-xs text-[#4A5D52]">Total Orders</p>
                <p className="font-display text-3xl font-semibold text-[#14281D] tabular-nums mt-1">
                  {analytics.orderCount}
                </p>
              </div>
              <div className="bg-white border border-[#E2DACB] rounded-xl p-5">
                <p className="text-xs text-[#4A5D52]">Average Order Value</p>
                <p className="font-display text-3xl font-semibold text-[#14281D] tabular-nums mt-1">
                  {formatINR(analytics.avgOrderValue)}
                </p>
              </div>
              <div className="bg-white border border-[#E2DACB] rounded-xl p-5">
                <p className="text-xs text-[#4A5D52]">Low Stock Products (&le;15)</p>
                <p className="font-display text-3xl font-semibold text-[#14281D] tabular-nums mt-1">
                  {analytics.lowStockProducts.length}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4">
                <h2 className="text-sm font-semibold text-[#14281D]">Revenue by Payment Gateway</h2>
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#4A5D52]">Razorpay Online (UPI / Cards)</span>
                      <span className="font-semibold text-[#14281D] tabular-nums">
                        {formatINR(analytics.razorpayRevenue)}
                      </span>
                    </div>
                    <div className="h-2 bg-[#F3EFE4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1B4332]"
                        style={{
                          width: `${
                            analytics.totalRevenue > 0
                              ? Math.round((analytics.razorpayRevenue / analytics.totalRevenue) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-[#4A5D52]">Cash on Delivery (COD)</span>
                      <span className="font-semibold text-[#14281D] tabular-nums">
                        {formatINR(analytics.codRevenue)}
                      </span>
                    </div>
                    <div className="h-2 bg-[#F3EFE4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#B68D40]"
                        style={{
                          width: `${
                            analytics.totalRevenue > 0
                              ? Math.round((analytics.codRevenue / analytics.totalRevenue) * 100)
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-[#E2DACB] rounded-xl p-6">
                <h2 className="text-sm font-semibold text-[#14281D] mb-3">Low Stock Watchlist</h2>
                {analytics.lowStockProducts.length === 0 ? (
                  <p className="text-xs text-[#4A5D52]">All published products have healthy stock levels.</p>
                ) : (
                  <div className="divide-y divide-[#E2DACB]">
                    {analytics.lowStockProducts.slice(0, 5).map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#14281D] truncate pr-4">{p.name}</span>
                        <span className="font-mono font-semibold text-[#D97706] tabular-nums shrink-0">
                          {p.stock} units
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* PRODUCTS & INVENTORY */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={openNewProductModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="bg-white border border-[#E2DACB] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3EFE4] border-b border-[#E2DACB] text-[#4A5D52]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold text-right">Price</th>
                    <th className="px-4 py-3 font-semibold text-right">Stock</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DACB]">
                  {adminProducts.map((prod) => (
                    <tr key={prod.id} className="hover:bg-[#FAF8F3]">
                      <td className="px-4 py-3 font-medium text-[#14281D]">
                        <div className="flex items-center gap-3">
                          <img
                            src={prod.images[0]}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 object-cover rounded border border-[#E2DACB] shrink-0"
                          />
                          <div>
                            <p className="font-semibold">{prod.name}</p>
                            <p className="text-[11px] text-[#4A5D52] font-mono">{prod.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#4A5D52]">{prod.categoryName}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatINR(prod.price)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-mono">
                        {prod.stock}
                      </td>
                      <td className="px-4 py-3">
                        <span className={prod.isActive ? 'text-[#16A34A] font-medium' : 'text-[#4A5D52]'}>
                          {prod.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => openEditProductModal(prod)}
                          aria-label="Edit product"
                          className="p-1.5 text-[#14281D] hover:bg-[#EFEAE0] rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteProduct(prod.id)}
                          aria-label="Delete product"
                          className="p-1.5 text-[#991B1B] hover:bg-[#EFEAE0] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {adminProducts.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#4A5D52]">
                        No products in Firestore yet. Click "Publish Starter Catalog to Firestore" above or add a product.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setEditingCategory({
                    name: '',
                    slug: '',
                    description: '',
                    sortOrder: adminCategories.length + 1,
                    isActive: true,
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Category</span>
              </button>
            </div>

            <div className="bg-white border border-[#E2DACB] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3EFE4] border-b border-[#E2DACB] text-[#4A5D52]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Slug</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DACB]">
                  {adminCategories.map((cat) => (
                    <tr key={cat.id} className="hover:bg-[#FAF8F3]">
                      <td className="px-4 py-3 font-mono tabular-nums">{cat.sortOrder}</td>
                      <td className="px-4 py-3 font-semibold text-[#14281D]">{cat.name}</td>
                      <td className="px-4 py-3 font-mono text-[#4A5D52]">{cat.slug}</td>
                      <td className="px-4 py-3">
                        <span className={cat.isActive ? 'text-[#16A34A] font-medium' : 'text-[#4A5D52]'}>
                          {cat.isActive ? 'Active' : 'Hidden'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingCategory(cat)}
                          className="p-1.5 text-[#14281D] hover:bg-[#EFEAE0] rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCategory(cat.id)}
                          className="p-1.5 text-[#991B1B] hover:bg-[#EFEAE0] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS & SHIPPING */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#F3EFE4] border border-[#E2DACB] rounded-lg w-fit">
              <button
                type="button"
                onClick={() => setOrderStatusFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  orderStatusFilter === 'all' ? 'bg-[#1B4332] text-white' : 'text-[#4A5D52]'
                }`}
              >
                All
              </button>
              {ORDER_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOrderStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize cursor-pointer ${
                    orderStatusFilter === st ? 'bg-[#1B4332] text-white' : 'text-[#4A5D52]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="bg-white border border-[#E2DACB] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3EFE4] border-b border-[#E2DACB] text-[#4A5D52]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Order #</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Payment</th>
                    <th className="px-4 py-3 font-semibold">Shipping Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Total</th>
                    <th className="px-4 py-3 font-semibold text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DACB]">
                  {filteredOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#FAF8F3]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#14281D]">
                        {ord.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#14281D]">{ord.customerName}</p>
                        <p className="text-[11px] text-[#4A5D52]">
                          {ord.shippingAddress.city}, {ord.shippingAddress.postalCode}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="uppercase font-mono text-[11px]">{ord.paymentMethod}</span>
                        <span className="block text-[11px] text-[#4A5D52]">{ord.paymentStatus}</span>
                      </td>
                      <td className="px-4 py-3 capitalize font-medium text-[#1B4332]">
                        {ord.status}
                        {ord.trackingNumber && (
                          <span className="block text-[11px] font-mono text-[#4A5D52]">
                            {ord.trackingNumber}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold">
                        {formatINR(ord.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setEditingOrder(ord)}
                          className="px-3 py-1.5 border border-[#E2DACB] rounded-md text-xs font-medium hover:border-[#1B4332] cursor-pointer"
                        >
                          Update
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#4A5D52]">
                        No orders match this status filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {activeTab === 'customers' && (
          <div className="bg-white border border-[#E2DACB] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F3EFE4] border-b border-[#E2DACB] text-[#4A5D52]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Customer Name</th>
                  <th className="px-4 py-3 font-semibold">User ID</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold text-right">Orders</th>
                  <th className="px-4 py-3 font-semibold text-right">Lifetime Spend</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2DACB]">
                {adminCustomers.map((c) => (
                  <tr key={c.uid} className="hover:bg-[#FAF8F3]">
                    <td className="px-4 py-3 font-semibold text-[#14281D]">{c.displayName}</td>
                    <td className="px-4 py-3 font-mono text-[#4A5D52]">{c.uid}</td>
                    <td className="px-4 py-3 capitalize">{c.role}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.ordersCount}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold">
                      {formatINR(c.totalSpent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* COUPONS */}
        {activeTab === 'coupons' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() =>
                  setEditingCoupon({
                    code: '',
                    description: '',
                    discountType: 'percentage',
                    discountValue: 10,
                    minOrderAmount: 499,
                    maxDiscount: 300,
                    usageLimit: 200,
                    usedCount: 0,
                    isActive: true,
                    expiresAt: '2027-12-31',
                  })
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create Coupon</span>
              </button>
            </div>

            <div className="bg-white border border-[#E2DACB] rounded-xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F3EFE4] border-b border-[#E2DACB] text-[#4A5D52]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Code</th>
                    <th className="px-4 py-3 font-semibold">Offer</th>
                    <th className="px-4 py-3 font-semibold text-right">Min Order</th>
                    <th className="px-4 py-3 font-semibold text-right">Usage</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2DACB]">
                  {adminCoupons.map((c) => (
                    <tr key={c.code} className="hover:bg-[#FAF8F3]">
                      <td className="px-4 py-3 font-mono font-semibold text-[#14281D]">{c.code}</td>
                      <td className="px-4 py-3 text-[#4A5D52]">
                        {c.discountType === 'percentage'
                          ? `${c.discountValue}% off (max ${formatINR(c.maxDiscount)})`
                          : `${formatINR(c.discountValue)} flat off`}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatINR(c.minOrderAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-mono">
                        {c.usedCount} / {c.usageLimit}
                      </td>
                      <td className="px-4 py-3">
                        <span className={c.isActive ? 'text-[#16A34A] font-medium' : 'text-[#4A5D52]'}>
                          {c.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setEditingCoupon(c)}
                          className="p-1.5 text-[#14281D] hover:bg-[#EFEAE0] rounded cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteCoupon(c.code)}
                          className="p-1.5 text-[#991B1B] hover:bg-[#EFEAE0] rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REVIEWS */}
        {activeTab === 'reviews' && (
          <div className="space-y-3">
            {adminReviews.length === 0 ? (
              <div className="bg-white border border-[#E2DACB] rounded-xl p-10 text-center text-xs text-[#4A5D52]">
                No customer reviews submitted yet.
              </div>
            ) : (
              adminReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="bg-white border border-[#E2DACB] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-[#4A5D52]">
                      {rev.productName} · {rev.userName} · {rev.rating}/5 Stars ·{' '}
                      <span className="font-semibold capitalize text-[#14281D]">{rev.status}</span>
                    </p>
                    <p className="text-sm font-semibold text-[#14281D]">{rev.title}</p>
                    <p className="text-xs text-[#4A5D52]">{rev.comment}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleToggleReview(rev)}
                      className="px-3 py-1.5 border border-[#E2DACB] rounded-md text-xs font-medium hover:border-[#1B4332] cursor-pointer"
                    >
                      {rev.status === 'approved' ? 'Hide' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteReview(rev.id)}
                      className="p-1.5 text-[#991B1B] hover:bg-[#EFEAE0] rounded cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* HOMEPAGE CMS */}
        {activeTab === 'cms' && (
          <form onSubmit={(e) => void handleSaveCms(e)} className="bg-white border border-[#E2DACB] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#14281D]">Storefront Hero &amp; Announcement</h2>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={cmsForm.showAnnouncement}
                  onChange={(e) => setCmsForm({ ...cmsForm, showAnnouncement: e.target.checked })}
                  className="accent-[#1B4332]"
                />
                <span>Show Announcement Bar</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1">Announcement Text</label>
              <input
                type="text"
                value={cmsForm.announcementText}
                onChange={(e) => setCmsForm({ ...cmsForm, announcementText: e.target.value })}
                maxLength={180}
                className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Hero Eyebrow</label>
                <input
                  type="text"
                  value={cmsForm.heroEyebrow}
                  onChange={(e) => setCmsForm({ ...cmsForm, heroEyebrow: e.target.value })}
                  maxLength={80}
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Hero CTA Label</label>
                <input
                  type="text"
                  value={cmsForm.heroCtaLabel}
                  onChange={(e) => setCmsForm({ ...cmsForm, heroCtaLabel: e.target.value })}
                  maxLength={40}
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1">Hero Headline</label>
              <input
                type="text"
                value={cmsForm.heroTitle}
                onChange={(e) => setCmsForm({ ...cmsForm, heroTitle: e.target.value })}
                maxLength={140}
                className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={cmsForm.heroSubtitle}
                onChange={(e) => setCmsForm({ ...cmsForm, heroSubtitle: e.target.value })}
                maxLength={320}
                className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Featured Hero Product</label>
                <select
                  value={cmsForm.heroProductId}
                  onChange={(e) => setCmsForm({ ...cmsForm, heroProductId: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
                >
                  {adminProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Free Shipping Threshold (₹)</label>
                <input
                  type="number"
                  value={cmsForm.freeShippingThreshold}
                  onChange={(e) =>
                    setCmsForm({ ...cmsForm, freeShippingThreshold: Number(e.target.value) })
                  }
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1">Brand Story Heading</label>
              <input
                type="text"
                value={cmsForm.storyHeading}
                onChange={(e) => setCmsForm({ ...cmsForm, storyHeading: e.target.value })}
                maxLength={140}
                className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#4A5D52] mb-1">Brand Story Body</label>
              <textarea
                rows={3}
                value={cmsForm.storyBody}
                onChange={(e) => setCmsForm({ ...cmsForm, storyBody: e.target.value })}
                maxLength={1000}
                className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Support Email</label>
                <input
                  type="email"
                  value={cmsForm.supportEmail}
                  onChange={(e) => setCmsForm({ ...cmsForm, supportEmail: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Support Phone</label>
                <input
                  type="text"
                  value={cmsForm.supportPhone}
                  onChange={(e) => setCmsForm({ ...cmsForm, supportPhone: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#4A5D52] mb-1">Store Address</label>
                <input
                  type="text"
                  value={cmsForm.storeAddress}
                  onChange={(e) => setCmsForm({ ...cmsForm, storeAddress: e.target.value })}
                  className="w-full px-3.5 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingCms}
              className="px-6 py-2.5 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
            >
              {savingCms ? 'Publishing...' : 'Publish Homepage Changes'}
            </button>
          </form>
        )}

        {/* INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="space-y-3">
            {adminInquiries.length === 0 ? (
              <div className="bg-white border border-[#E2DACB] rounded-xl p-10 text-center text-xs text-[#4A5D52]">
                No customer inquiries submitted yet.
              </div>
            ) : (
              adminInquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="bg-white border border-[#E2DACB] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-[#4A5D52]">
                      {inq.name} · {inq.email} {inq.phone ? `· ${inq.phone}` : ''}
                    </p>
                    <p className="text-sm font-semibold text-[#14281D]">{inq.subject}</p>
                    <p className="text-xs text-[#4A5D52]">{inq.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleResolveInquiry(inq)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer shrink-0 ${
                      inq.status === 'resolved'
                        ? 'bg-[#F3EFE4] text-[#16A34A]'
                        : 'bg-[#1B4332] text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{inq.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}</span>
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Product Create/Edit Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-[#14281D]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2DACB] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#E2DACB] mb-5">
              <h2 className="font-display text-2xl font-semibold text-[#14281D]">
                {editingProduct.id ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1.5 text-[#4A5D52] hover:text-[#14281D] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveProduct(e)} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">URL Slug</label>
                  <input
                    type="text"
                    value={editingProduct.slug || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, slug: e.target.value })}
                    placeholder="auto-generated-from-name"
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Category *</label>
                  <select
                    value={editingProduct.categoryId || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, categoryId: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  >
                    {adminCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Volume / Weight *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.volume || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, volume: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.sku || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editingProduct.price || 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">MRP / Compare At (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.compareAtPrice || 0}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        compareAtPrice: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Stock Quantity *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={editingProduct.stock ?? 0}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#4A5D52] mb-1">Short Description *</label>
                <input
                  type="text"
                  required
                  minLength={10}
                  maxLength={260}
                  value={editingProduct.shortDescription || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-[#4A5D52] mb-1">Full Description *</label>
                <textarea
                  rows={3}
                  required
                  minLength={20}
                  value={editingProduct.description || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, description: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">
                    Benefits (one per line) *
                  </label>
                  <textarea
                    rows={3}
                    value={benefitsInput}
                    onChange={(e) => setBenefitsInput(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">
                    Key Ingredients (comma-separated) *
                  </label>
                  <textarea
                    rows={3}
                    value={ingredientsInput}
                    onChange={(e) => setIngredientsInput(e.target.value)}
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#4A5D52] mb-1">How to Use *</label>
                <input
                  type="text"
                  required
                  value={editingProduct.usage || ''}
                  onChange={(e) => setEditingProduct({ ...editingProduct, usage: e.target.value })}
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-[#4A5D52] mb-1">
                  Image URLs (one per line) *
                </label>
                <textarea
                  rows={2}
                  value={imagesInput}
                  onChange={(e) => setImagesInput(e.target.value)}
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg font-mono"
                />
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFeatured)}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isFeatured: e.target.checked })
                    }
                    className="accent-[#1B4332]"
                  />
                  <span>Featured Product</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingProduct.isActive !== false}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, isActive: e.target.checked })
                    }
                    className="accent-[#1B4332]"
                  />
                  <span>Active on Storefront</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#E2DACB] flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="px-5 py-2 bg-[#1B4332] text-white font-medium rounded-lg hover:bg-[#14281D] cursor-pointer"
                >
                  {savingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 bg-[#14281D]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2DACB] rounded-2xl max-w-md w-full p-6">
            <h2 className="font-display text-2xl font-semibold text-[#14281D] mb-4">
              {editingCategory.id ? 'Edit Category' : 'Add Category'}
            </h2>
            <form onSubmit={(e) => void handleSaveCategory(e)} className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Category Name"
                value={editingCategory.name || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
              />
              <input
                type="text"
                placeholder="Slug (e.g. hair-oils)"
                value={editingCategory.slug || ''}
                onChange={(e) => setEditingCategory({ ...editingCategory, slug: e.target.value })}
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg font-mono"
              />
              <textarea
                rows={2}
                placeholder="Description"
                value={editingCategory.description || ''}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, description: e.target.value })
                }
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
              />
              <input
                type="number"
                placeholder="Sort Order"
                value={editingCategory.sortOrder ?? 1}
                onChange={(e) =>
                  setEditingCategory({ ...editingCategory, sortOrder: Number(e.target.value) })
                }
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
              />
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingCategory.isActive !== false}
                  onChange={(e) =>
                    setEditingCategory({ ...editingCategory, isActive: e.target.checked })
                  }
                  className="accent-[#1B4332]"
                />
                <span>Active</span>
              </label>
              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="px-4 py-2 border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCategory}
                  className="px-4 py-2 bg-[#1B4332] text-white rounded-lg cursor-pointer"
                >
                  {savingCategory ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Edit Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 bg-[#14281D]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2DACB] rounded-2xl max-w-lg w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2DACB] mb-4">
              <h2 className="font-display text-2xl font-semibold text-[#14281D]">
                Order #{editingOrder.orderNumber}
              </h2>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1 text-[#4A5D52] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSaveOrderUpdate(e)} className="space-y-3 text-xs">
              <div className="p-3 bg-[#FAF8F3] rounded-lg border border-[#E2DACB] space-y-1">
                <p className="font-semibold text-[#14281D]">{editingOrder.customerName}</p>
                <p className="text-[#4A5D52]">
                  {editingOrder.shippingAddress.line1}, {editingOrder.shippingAddress.city},{' '}
                  {editingOrder.shippingAddress.state} - {editingOrder.shippingAddress.postalCode}
                </p>
                <p className="font-mono text-[#4A5D52]">{editingOrder.customerPhone}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Order Status</label>
                  <select
                    value={editingOrder.status}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, status: e.target.value as OrderStatus })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg capitalize"
                  >
                    {ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Payment Status</label>
                  <select
                    value={editingOrder.paymentStatus}
                    onChange={(e) =>
                      setEditingOrder({
                        ...editingOrder,
                        paymentStatus: e.target.value as PaymentStatus,
                      })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  >
                    {PAYMENT_STATUSES.map((ps) => (
                      <option key={ps} value={ps}>
                        {ps}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Courier Name</label>
                  <input
                    type="text"
                    placeholder="Delhivery / BlueDart"
                    value={editingOrder.courierName}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, courierName: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#4A5D52] mb-1">Tracking Number (AWB)</label>
                  <input
                    type="text"
                    placeholder="DLV8923412"
                    value={editingOrder.trackingNumber}
                    onChange={(e) =>
                      setEditingOrder({ ...editingOrder, trackingNumber: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-[#4A5D52] mb-1">Admin Notes</label>
                <textarea
                  rows={2}
                  value={editingOrder.adminNotes}
                  onChange={(e) =>
                    setEditingOrder({ ...editingOrder, adminNotes: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#1B4332] text-white rounded-lg cursor-pointer"
                >
                  Save Order Update
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupon Modal */}
      {editingCoupon && (
        <div className="fixed inset-0 z-50 bg-[#14281D]/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2DACB] rounded-2xl max-w-md w-full p-6">
            <h2 className="font-display text-2xl font-semibold text-[#14281D] mb-4">
              {editingCoupon.id ? `Edit ${editingCoupon.code}` : 'Create Coupon'}
            </h2>
            <form onSubmit={(e) => void handleSaveCoupon(e)} className="space-y-3 text-xs">
              <input
                type="text"
                required
                disabled={Boolean(editingCoupon.id)}
                placeholder="CODE (e.g. AYUR15)"
                value={editingCoupon.code || ''}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, code: e.target.value.toUpperCase() })
                }
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg font-mono uppercase disabled:opacity-60"
              />
              <input
                type="text"
                required
                placeholder="Description"
                value={editingCoupon.description || ''}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, description: e.target.value })
                }
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editingCoupon.discountType || 'percentage'}
                  onChange={(e) =>
                    setEditingCoupon({
                      ...editingCoupon,
                      discountType: e.target.value as 'percentage' | 'flat',
                    })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="flat">Flat (₹)</option>
                </select>
                <input
                  type="number"
                  required
                  min={1}
                  placeholder="Discount Value"
                  value={editingCoupon.discountValue ?? 10}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, discountValue: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  placeholder="Min Order ₹"
                  value={editingCoupon.minOrderAmount ?? 0}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, minOrderAmount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
                <input
                  type="number"
                  placeholder="Max Disc ₹"
                  value={editingCoupon.maxDiscount ?? 0}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, maxDiscount: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
                <input
                  type="number"
                  placeholder="Usage Limit"
                  value={editingCoupon.usageLimit ?? 100}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, usageLimit: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
                />
              </div>
              <input
                type="date"
                value={editingCoupon.expiresAt || '2027-12-31'}
                onChange={(e) =>
                  setEditingCoupon({ ...editingCoupon, expiresAt: e.target.value })
                }
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#E2DACB] rounded-lg"
              />
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingCoupon.isActive !== false}
                  onChange={(e) =>
                    setEditingCoupon({ ...editingCoupon, isActive: e.target.checked })
                  }
                  className="accent-[#1B4332]"
                />
                <span>Active</span>
              </label>
              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="px-4 py-2 border border-[#E2DACB] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="px-4 py-2 bg-[#1B4332] text-white rounded-lg cursor-pointer"
                >
                  {savingCoupon ? 'Saving...' : 'Save Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
