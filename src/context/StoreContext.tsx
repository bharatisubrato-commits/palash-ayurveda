import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_SITE_CONTENT,
} from '../data/seedCatalog';
import {
  CartItem,
  Category,
  Product,
  SiteContent,
  UserAccount,
  UserPrivateInfo,
} from '../types/ecommerce';

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

interface StoreContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  userAccount: UserAccount | null;
  userPrivateInfo: UserPrivateInfo | null;
  signInWithGoogle: () => Promise<User | null>;
  signOut: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;

  catalogLoading: boolean;
  isCatalogSeeded: boolean;
  categories: Category[];
  products: Product[];
  siteContent: SiteContent;
  refreshCatalog: () => Promise<void>;
  seedInitialCatalogToFirestore: () => Promise<void>;

  cart: CartItem[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  cartCount: number;
  cartSubtotal: number;
  addToCart: (product: Product, quantity?: number) => void;
  updateCartQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;

  wishlist: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  isWishlisted: (productId: string) => boolean;

  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  toast: ToastState | null;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'palash_ayurveda_cart_v1';
const WISHLIST_STORAGE_KEY = 'palash_ayurveda_wishlist_v1';

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [userPrivateInfo, setUserPrivateInfo] = useState<UserPrivateInfo | null>(null);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [isCatalogSeeded, setIsCatalogSeeded] = useState(false);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [siteContent, setSiteContent] = useState<SiteContent>(INITIAL_SITE_CONTENT);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (normalized !== window.location.pathname) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    setCartOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlist]);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const catQuery = query(
        collection(db, 'categories'),
        where('isActive', '==', true),
        limit(50)
      );
      const prodQuery = query(
        collection(db, 'products'),
        where('isActive', '==', true),
        limit(100)
      );
      const [catSnap, prodSnap, siteSnap] = await Promise.all([
        getDocs(catQuery),
        getDocs(prodQuery),
        getDoc(doc(db, 'siteContent', 'homepage')),
      ]);

      if (!catSnap.empty) {
        const fetchedCats = catSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setCategories(fetchedCats);
      } else {
        setCategories(INITIAL_CATEGORIES);
      }

      if (!prodSnap.empty) {
        const fetchedProducts = prodSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        setProducts(fetchedProducts);
        setIsCatalogSeeded(true);
      } else {
        setProducts(INITIAL_PRODUCTS);
        setIsCatalogSeeded(false);
      }

      if (siteSnap.exists()) {
        setSiteContent(siteSnap.data() as SiteContent);
      } else {
        setSiteContent(INITIAL_SITE_CONTENT);
      }
    } catch (error) {
      console.warn('Storefront catalog fallback active:', error);
      setCategories(INITIAL_CATEGORIES);
      setProducts(INITIAL_PRODUCTS);
      setSiteContent(INITIAL_SITE_CONTENT);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const loadOrCreateUserProfile = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const isBootstrapAdmin =
      firebaseUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
      firebaseUser.emailVerified;

    let adminFlag = isBootstrapAdmin;
    if (!adminFlag) {
      try {
        const adminDoc = await getDoc(doc(db, 'admins', uid));
        adminFlag = adminDoc.exists();
      } catch {
        adminFlag = false;
      }
    }
    setIsAdmin(adminFlag);

    try {
      const userRef = doc(db, 'users', uid);
      const privateRef = doc(db, 'users', uid, 'private', 'info');
      const [userSnap, privateSnap] = await Promise.all([
        getDoc(userRef),
        getDoc(privateRef),
      ]);

      if (!userSnap.exists()) {
        const newAccount = {
          uid,
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Guest',
          role: 'customer' as const,
          wishlist: wishlist.slice(0, 50),
          ordersCount: 0,
          totalSpent: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(userRef, newAccount);
        setUserAccount({
          uid,
          displayName: newAccount.displayName,
          role: 'customer',
          wishlist: newAccount.wishlist,
          ordersCount: 0,
          totalSpent: 0,
        });
      } else {
        const data = userSnap.data() as UserAccount;
        setUserAccount(data);
        if (Array.isArray(data.wishlist)) {
          setWishlist(data.wishlist);
        }
      }

      if (!privateSnap.exists()) {
        const newPrivate = {
          uid,
          email: firebaseUser.email || '',
          phone: firebaseUser.phoneNumber || '',
          addresses: [],
          updatedAt: serverTimestamp(),
        };
        await setDoc(privateRef, newPrivate);
        setUserPrivateInfo({
          uid,
          email: newPrivate.email,
          phone: newPrivate.phone,
          addresses: [],
        });
      } else {
        setUserPrivateInfo(privateSnap.data() as UserPrivateInfo);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${uid}`);
    }
  }, [wishlist]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          await loadOrCreateUserProfile(firebaseUser);
        } catch (err) {
          console.error(err);
        }
      } else {
        setIsAdmin(false);
        setUserAccount(null);
        setUserPrivateInfo(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadOrCreateUserProfile]);

  const refreshUserProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadOrCreateUserProfile(auth.currentUser);
  }, [loadOrCreateUserProfile]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast(`Welcome, ${cred.user.displayName || 'back'}`);
      return cred.user;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sign-in cancelled';
      if (!message.includes('popup-closed-by-user')) {
        showToast('Could not complete Google Sign-In. Please try again.', 'error');
      }
      return null;
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setIsAdmin(false);
    setUserAccount(null);
    setUserPrivateInfo(null);
    showToast('Signed out of your account');
    if (currentPath.startsWith('/admin') || currentPath.startsWith('/account')) {
      navigate('/');
    }
  }, [currentPath, navigate, showToast]);

  const seedInitialCatalogToFirestore = useCallback(async () => {
    if (!isAdmin) {
      showToast('Admin privileges required to publish starter catalog.', 'error');
      return;
    }

    try {
      const batch = writeBatch(db);

      for (const cat of INITIAL_CATEGORIES) {
        const ref = doc(db, 'categories', cat.id);
        batch.set(ref, {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          imageUrl: cat.imageUrl || '',
          sortOrder: cat.sortOrder,
          isActive: cat.isActive,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const prod of INITIAL_PRODUCTS) {
        const ref = doc(db, 'products', prod.id);
        batch.set(ref, {
          name: prod.name,
          slug: prod.slug,
          categoryId: prod.categoryId,
          categoryName: prod.categoryName,
          shortDescription: prod.shortDescription,
          description: prod.description,
          benefits: prod.benefits,
          ingredients: prod.ingredients,
          usage: prod.usage,
          volume: prod.volume,
          price: prod.price,
          compareAtPrice: prod.compareAtPrice,
          stock: prod.stock,
          sku: prod.sku,
          images: prod.images,
          isFeatured: prod.isFeatured,
          isActive: prod.isActive,
          ratingAvg: prod.ratingAvg,
          reviewCount: prod.reviewCount,
          seoTitle: prod.seoTitle || '',
          seoDescription: prod.seoDescription || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const coupon of INITIAL_COUPONS) {
        const ref = doc(db, 'coupons', coupon.code);
        batch.set(ref, {
          code: coupon.code,
          description: coupon.description,
          discountType: coupon.discountType,
          discountValue: coupon.discountValue,
          minOrderAmount: coupon.minOrderAmount,
          maxDiscount: coupon.maxDiscount,
          usageLimit: coupon.usageLimit,
          usedCount: coupon.usedCount,
          isActive: coupon.isActive,
          expiresAt: coupon.expiresAt,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'siteContent', 'homepage'), {
        ...INITIAL_SITE_CONTENT,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await refreshCatalog();
      showToast('Palash Ayurveda catalog, coupons, and CMS published to Firestore.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catalog/seed');
    }
  }, [isAdmin, refreshCatalog, showToast]);

  const addToCart = useCallback(
    (product: Product, quantity = 1) => {
      if (product.stock <= 0) {
        showToast('This formulation is currently out of stock.', 'error');
        return;
      }

      setCart((prev) => {
        const existing = prev.find((item) => item.productId === product.id);
        if (existing) {
          const nextQty = Math.min(product.stock, existing.quantity + quantity);
          return prev.map((item) =>
            item.productId === product.id
              ? { ...item, quantity: nextQty, price: product.price, maxStock: product.stock }
              : item
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            slug: product.slug,
            price: product.price,
            volume: product.volume,
            image: product.images[0] || '',
            quantity: Math.min(product.stock, Math.max(1, quantity)),
            maxStock: product.stock,
          },
        ];
      });
      setCartOpen(true);
      showToast(`Added ${product.name} to your bag`);
    },
    [showToast]
  );

  const updateCartQuantity = useCallback((productId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => item.productId !== productId);
      }
      return prev.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(item.maxStock, quantity) }
          : item
      );
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const exists = wishlist.includes(productId);
      const next = exists
        ? wishlist.filter((id) => id !== productId)
        : [...wishlist, productId].slice(0, 50);

      setWishlist(next);
      showToast(exists ? 'Removed from wishlist' : 'Saved to your wishlist');

      if (auth.currentUser) {
        try {
          await updateDoc(doc(db, 'users', auth.currentUser.uid), {
            wishlist: next,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
        }
      }
    },
    [showToast, wishlist]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cart]
  );

  const value: StoreContextValue = {
    currentPath,
    navigate,
    authReady,
    user,
    isAdmin,
    userAccount,
    userPrivateInfo,
    signInWithGoogle,
    signOut,
    refreshUserProfile,
    catalogLoading,
    isCatalogSeeded,
    categories,
    products,
    siteContent,
    refreshCatalog,
    seedInitialCatalogToFirestore,
    cart,
    cartOpen,
    setCartOpen,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    wishlist,
    toggleWishlist,
    isWishlisted,
    searchOpen,
    setSearchOpen,
    toast,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
