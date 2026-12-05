import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load Firebase project ID for ID token verification (no IAM required)
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const rawConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as { projectId?: string };
    if (rawConfig.projectId) {
      firebaseProjectId = rawConfig.projectId;
    }
  } catch {
    // Fallback to env if config is unreadable
  }
}

const adminApp = getApps().length
  ? getApp()
  : initializeApp(firebaseProjectId ? { projectId: firebaseProjectId } : {});
const adminAuth = getAuth(adminApp);

const FALLBACK_ATTESTATION_SECRET = crypto.randomBytes(32).toString('hex');

interface AuthenticatedRequest extends Request {
  uid?: string;
  userEmail?: string;
}

async function requireFirebaseAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid) {
      res.status(401).json({ error: 'Invalid user token.' });
      return;
    }
    req.uid = decoded.uid;
    req.userEmail = decoded.email || '';
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

function getBaseUrl(req: Request): string {
  const configuredUrl = process.env.APP_URL;
  if (configuredUrl && configuredUrl !== 'MY_APP_URL' && /^https?:\/\//i.test(configuredUrl)) {
    return configuredUrl.replace(/\/+$/, '');
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'palash-ayurveda' });
  });

  // Public Razorpay client readiness config (never exposes secret key)
  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    const configured = Boolean(keyId && keySecret);
    res.json({
      configured,
      keyId: configured ? keyId : null,
      currency: 'INR',
    });
  });

  // Create genuine Razorpay order via Razorpay Orders REST API
  app.post('/api/payments/razorpay/order', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

    if (!keyId || !keySecret) {
      res.status(503).json({
        code: 'RAZORPAY_NOT_CONFIGURED',
        error: 'Razorpay API credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured in server secrets.',
      });
      return;
    }

    const { amountInr, receipt, notes } = req.body as {
      amountInr?: unknown;
      receipt?: unknown;
      notes?: Record<string, string>;
    };

    if (typeof amountInr !== 'number' || !Number.isFinite(amountInr) || amountInr < 1 || amountInr > 10000000) {
      res.status(400).json({ error: 'Invalid order amount.' });
      return;
    }

    const amountPaise = Math.round(amountInr * 100);
    const safeReceipt = typeof receipt === 'string' && /^[a-zA-Z0-9_-]{4,40}$/.test(receipt)
      ? receipt
      : `PA-${Date.now()}`;

    try {
      const credentials = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: safeReceipt,
          notes: {
            uid: req.uid || '',
            source: 'palash-ayurveda-web',
            ...(notes && typeof notes === 'object' ? { coupon: String(notes.coupon || '').slice(0, 32) } : {}),
          },
        }),
      });

      const rzpData = (await rzpRes.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        receipt?: string;
        error?: { description?: string };
      };

      if (!rzpRes.ok || !rzpData.id) {
        res.status(502).json({
          error: rzpData.error?.description || 'Failed to initialize Razorpay order.',
        });
        return;
      }

      res.json({
        orderId: rzpData.id,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
        receipt: rzpData.receipt,
        keyId,
      });
    } catch {
      res.status(502).json({ error: 'Unable to reach Razorpay payment gateway. Please try again.' });
    }
  });

  // Verify genuine Razorpay payment signature using HMAC-SHA256
  app.post('/api/payments/razorpay/verify', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      res.status(503).json({
        code: 'RAZORPAY_NOT_CONFIGURED',
        error: 'Razorpay secret key is not configured on the server.',
      });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      razorpay_signature?: unknown;
    };

    if (
      typeof razorpay_order_id !== 'string' || !razorpay_order_id || razorpay_order_id.length > 100 ||
      typeof razorpay_payment_id !== 'string' || !razorpay_payment_id || razorpay_payment_id.length > 100 ||
      typeof razorpay_signature !== 'string' || !razorpay_signature || razorpay_signature.length > 200
    ) {
      res.status(400).json({ error: 'Missing or invalid Razorpay verification parameters.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'utf8');
    const actualBuf = Buffer.from(razorpay_signature, 'utf8');

    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
      res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
      return;
    }

    // Generate server-side attestation digest tied to user and payment
    const attestationSecret = keySecret || FALLBACK_ATTESTATION_SECRET;
    const attestation = crypto
      .createHmac('sha256', attestationSecret)
      .update(`${req.uid}:${razorpay_order_id}:${razorpay_payment_id}`)
      .digest('hex');

    res.json({
      verified: true,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      attestation,
    });
  });

  // Dynamic robots.txt for SEO
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain');
    res.send([
      'User-agent: *',
      'Allow: /',
      'Disallow: /admin',
      'Disallow: /checkout',
      'Disallow: /account',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n'));
  });

  // Dynamic XML Sitemap for SEO
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = getBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    const staticRoutes = [
      { path: '/', priority: '1.0', changefreq: 'daily' },
      { path: '/shop', priority: '0.9', changefreq: 'daily' },
      { path: '/product/nature-cue-ayurvedic-hair-growth-oil', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/sandalwood-saffron-body-massage-oil', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/danthapala-ayurvedic-scalp-shampoo', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/magic-bar-saffron-sandalwood-soap', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/bringha-scalp-hair-growth-serum', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/vitamino-color-resveratrol-duo', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/traditional-winter-chyawanprash', priority: '0.8', changefreq: 'weekly' },
      { path: '/product/neem-purity-clarifying-soap', priority: '0.8', changefreq: 'weekly' },
      { path: '/contact', priority: '0.6', changefreq: 'monthly' },
    ];

    const urlsXml = staticRoutes
      .map(
        (r) => `  <url>\n    <loc>${baseUrl}${r.path}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${r.changefreq}</changefreq>\n    <priority>${r.priority}</priority>\n  </url>`
      )
      .join('\n');

    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`);
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use((req: Request, res: Response) => {
      if (req.originalUrl.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Palash Ayurveda server running on http://0.0.0.0:${port}`);
  });
}

startServer();
