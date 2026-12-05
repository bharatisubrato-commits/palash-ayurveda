import { Timestamp } from 'firebase/firestore';

export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'razorpay' | 'cod';
export type PaymentStatus = 'paid' | 'cod_pending' | 'refunded' | 'failed';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  shortDescription: string;
  description: string;
  benefits: string[];
  ingredients: string[];
  usage: string;
  volume: string;
  price: number;
  compareAtPrice: number;
  stock: number;
  sku: string;
  images: string[];
  isFeatured: boolean;
  isActive: boolean;
  ratingAvg: number;
  reviewCount: number;
  seoTitle?: string;
  seoDescription?: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Review {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  userName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  status: 'approved' | 'hidden';
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  maxDiscount: number;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
  expiresAt: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface SavedAddress {
  id?: string;
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface UserAccount {
  uid: string;
  displayName: string;
  role: 'customer' | 'admin';
  wishlist: string[];
  ordersCount: number;
  totalSpent: number;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  addresses: SavedAddress[];
  updatedAt?: Timestamp | string;
}

export interface CartItem {
  productId: string;
  name: string;
  slug: string;
  price: number;
  volume: string;
  image: string;
  quantity: number;
  maxStock: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  volume?: string;
  image?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    fullName: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    phone: string;
  };
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shippingFee: number;
  totalAmount: number;
  couponCode: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paymentAttestation: string;
  status: OrderStatus;
  trackingNumber: string;
  courierName: string;
  adminNotes: string;
  createdAt?: Timestamp | string;
  updatedAt?: Timestamp | string;
}

export interface SiteContent {
  announcementText: string;
  showAnnouncement: boolean;
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroProductId: string;
  storyHeading: string;
  storyBody: string;
  freeShippingThreshold: number;
  supportEmail: string;
  supportPhone: string;
  storeAddress: string;
  updatedAt?: Timestamp | string;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'new' | 'resolved';
  createdAt?: Timestamp | string;
}

// Blueprint-synchronized validation constraints
export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  COUPON_PATTERN: /^[A-Z0-9_-]+$/,
  NAME_MAX: 140,
  SHORT_DESC_MAX: 260,
  DESC_MAX: 2400,
  PHONE_MIN: 10,
  PHONE_MAX: 20,
  POSTAL_PATTERN: /^[1-9][0-9]{5}$/,
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
