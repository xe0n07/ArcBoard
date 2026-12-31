import crypto from 'crypto';
import DodoPayments from 'dodopayments';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { Webhook } from 'standardwebhooks';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Trust reverse proxy headers so protocol/host/cookies resolve accurately in Cloud Run
app.set('trust proxy', 1);

const ENTITLEMENT_COOKIE = 'arcboard_entitlement_v1';
const SIGNING_SECRET =
  process.env.ENTITLEMENT_SIGNING_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const ALL_ACCESS_PRICE_USD = 2.99;
const STARTER_EXPORT_LIMIT = 2;

const VALID_STYLES = new Set(['pinboard', 'scrapbook', 'mood_wall', 'gallery_frame']);

// Bounded in-memory webhook idempotency cache (stores verified webhook-id headers)
const processedWebhookIds = new Set<string>();
const MAX_PROCESSED_WEBHOOKS = 2000;

interface EntitlementPayload {
  tier: 'all_access';
  unlockedStyles: string[];
  exportLimit: null;
  email: string;
  paymentId: string;
  verifiedAt: number;
  exp: number;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

function getFirebaseWebApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as { apiKey?: string };
      return typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
    }
  } catch {
    // Ignore missing config in standalone setups
  }
  return '';
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser | null> {
  const apiKey = getFirebaseWebApiKey();
  const trimmed = idToken.trim();
  if (!apiKey || !trimmed || trimmed.length > 4096) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: trimmed }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: user.localId,
      email: user.email.trim().toLowerCase(),
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function isValidPaymentId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{6,80}$/.test(value.trim());
}

function getDodoConfig() {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim() || '';
  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim() || '';
  const bundleProductId =
    process.env.DODO_PAYMENTS_PRODUCT_ID_BUNDLE?.trim() ||
    process.env.DODO_PAYMENTS_PRODUCT_ID?.trim() ||
    '';
  const env: 'live_mode' | 'test_mode' =
    process.env.DODO_PAYMENTS_ENV === 'live_mode' ? 'live_mode' : 'test_mode';

  return {
    apiKey,
    webhookKey,
    bundleProductId,
    env,
    configured: Boolean(apiKey && bundleProductId),
    webhookConfigured: Boolean(webhookKey),
  };
}

function createDodoClient(apiKey: string, env: 'live_mode' | 'test_mode') {
  return new DodoPayments({
    bearerToken: apiKey,
    environment: env,
  });
}

function signEntitlement(payload: EntitlementPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyEntitlementToken(token: string): EntitlementPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, providedSig] = parts;
  if (!body || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(body)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as EntitlementPayload;
    if (!parsed || parsed.tier !== 'all_access') return null;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
    if (!Array.isArray(parsed.unlockedStyles) || typeof parsed.paymentId !== 'string') return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function getBearerOrCookieToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[ENTITLEMENT_COOKIE] || null;
}

function setEntitlementCookie(req: Request, res: Response, token: string): void {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  const maxAge = 365 * 24 * 60 * 60;
  const attrs = [
    `${ENTITLEMENT_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
    ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function isSameOriginMutation(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = String(req.headers['x-forwarded-host'] || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    const host = String(req.headers.host || '').trim().toLowerCase();
    return originHost === forwardedHost || originHost === host;
  } catch {
    return false;
  }
}

function getSafeReturnUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    try {
      const parsed = new URL(configured);
      parsed.searchParams.set('payment', 'success');
      return parsed.toString();
    } catch {
      // Fallback below
    }
  }
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim();
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  return `${proto}://${host}/?payment=success`;
}

function buildFullAccessEntitlement(paymentId: string, customerEmail: string): EntitlementPayload {
  return {
    tier: 'all_access',
    unlockedStyles: ['pinboard', 'scrapbook', 'mood_wall', 'gallery_frame'],
    exportLimit: null,
    email: customerEmail.trim().toLowerCase().slice(0, 120),
    paymentId,
    verifiedAt: Date.now(),
    exp: Date.now() + 365 * 24 * 60 * 60 * 1000,
  };
}

// ---------------------------------------------------------------------------
// 1. Dodo Payments Webhook (MUST receive raw body before express.json())
// ---------------------------------------------------------------------------
app.post(
  '/api/webhooks/dodo',
  express.raw({ type: 'application/json', limit: '256kb' }),
  (req: Request, res: Response) => {
    const cfg = getDodoConfig();
    if (!cfg.webhookKey) {
      res.status(503).json({ error: 'Webhook signing secret is not configured.' });
      return;
    }

    const webhookId = String(req.headers['webhook-id'] || '');
    const webhookSignature = String(req.headers['webhook-signature'] || '');
    const webhookTimestamp = String(req.headers['webhook-timestamp'] || '');

    if (!webhookId || !webhookSignature || !webhookTimestamp) {
      res.status(400).json({ error: 'Missing required Standard Webhooks headers.' });
      return;
    }

    if (processedWebhookIds.has(webhookId)) {
      res.status(200).json({ received: true, duplicate: true });
      return;
    }

    try {
      const wh = new Webhook(cfg.webhookKey);
      const rawBody = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : String(req.body || '');
      const event = wh.verify(rawBody, {
        'webhook-id': webhookId,
        'webhook-signature': webhookSignature,
        'webhook-timestamp': webhookTimestamp,
      }) as { type?: string; data?: { payment_id?: string } };

      if (processedWebhookIds.size >= MAX_PROCESSED_WEBHOOKS) {
        const oldest = processedWebhookIds.values().next().value;
        if (oldest) processedWebhookIds.delete(oldest);
      }
      processedWebhookIds.add(webhookId);

      if (event?.type === 'payment.succeeded') {
        console.log('[Dodo Webhook] Verified payment.succeeded:', event.data?.payment_id || 'unknown');
      } else {
        console.log('[Dodo Webhook] Verified event:', event?.type || 'unknown');
      }

      res.status(200).json({ received: true });
    } catch (err) {
      console.error('[Dodo Webhook] Signature verification failed:', err);
      res.status(401).json({ error: 'Invalid webhook signature.' });
    }
  }
);

app.use(express.json({ limit: '512kb' }));

// ---------------------------------------------------------------------------
// 2. Public payment configuration status (never exposes secrets)
// ---------------------------------------------------------------------------
app.get('/api/checkout/config', (_req: Request, res: Response) => {
  const cfg = getDodoConfig();
  res.json({
    provider: 'dodo',
    configured: cfg.configured,
    webhookConfigured: cfg.webhookConfigured,
    mode: cfg.env,
    starterExportLimit: STARTER_EXPORT_LIMIT,
    priceUsd: ALL_ACCESS_PRICE_USD,
    plan: {
      id: 'all_access',
      label: 'ArcBoard Full Access',
      priceUsd: ALL_ACCESS_PRICE_USD,
      billing: 'one_time',
      available: cfg.configured,
    },
  });
});

// ---------------------------------------------------------------------------
// 3. Check current server-verified entitlement
// ---------------------------------------------------------------------------
app.get('/api/entitlement', (req: Request, res: Response) => {
  const token = getBearerOrCookieToken(req);
  if (!token) {
    res.json({ unlocked: false });
    return;
  }
  const verified = verifyEntitlementToken(token);
  if (!verified) {
    res.json({ unlocked: false });
    return;
  }
  res.json({
    unlocked: true,
    entitlement: {
      tier: verified.tier,
      unlockedStyles: verified.unlockedStyles,
      exportLimit: verified.exportLimit,
      email: verified.email,
      paymentId: verified.paymentId,
      verifiedAt: verified.verifiedAt,
    },
  });
});

// ---------------------------------------------------------------------------
// 4. Auto-sync paid status for a signed-in Firebase Auth user (1 month later!)
// ---------------------------------------------------------------------------
app.post('/api/entitlement/sync-account', async (req: Request, res: Response) => {
  if (!isSameOriginMutation(req)) {
    res.status(403).json({ error: 'Cross-origin request blocked.' });
    return;
  }

  const authHeader = req.headers.authorization;
  const idToken =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!idToken) {
    res.status(401).json({ unlocked: false, error: 'Sign in required to sync purchases.' });
    return;
  }

  const fbUser = await verifyFirebaseIdToken(idToken);
  if (!fbUser || !fbUser.emailVerified) {
    res.status(401).json({ unlocked: false, error: 'Could not verify Google account session.' });
    return;
  }

  const cfg = getDodoConfig();
  if (!cfg.apiKey) {
    res.json({ unlocked: false, configured: false });
    return;
  }

  try {
    const client = createDodoClient(cfg.apiKey, cfg.env);
    const page = await client.payments.list({
      q: fbUser.email,
      status: 'succeeded',
      has_refund: false,
      page_size: 25,
    });

    const match = (page.items || []).find((p) => {
      const custEmail = (p.customer?.email || '').trim().toLowerCase();
      const meta = (p.metadata || {}) as Record<string, unknown>;
      const metaApp = typeof meta.app === 'string' ? meta.app : '';
      if (metaApp && metaApp !== 'arcboard') return false;
      const metaUid = typeof meta.firebase_uid === 'string' ? meta.firebase_uid : '';
      return p.status === 'succeeded' && (custEmail === fbUser.email || metaUid === fbUser.uid);
    });

    if (!match) {
      res.json({ unlocked: false, configured: true });
      return;
    }

    const entitlement = buildFullAccessEntitlement(
      match.payment_id,
      match.customer?.email || fbUser.email
    );
    const token = signEntitlement(entitlement);
    setEntitlementCookie(req, res, token);

    res.json({
      unlocked: true,
      configured: true,
      token,
      entitlement: {
        tier: entitlement.tier,
        unlockedStyles: entitlement.unlockedStyles,
        exportLimit: entitlement.exportLimit,
        email: entitlement.email,
        paymentId: entitlement.paymentId,
        verifiedAt: entitlement.verifiedAt,
      },
    });
  } catch (err) {
    console.error('Account entitlement sync error:', err);
    res.json({ unlocked: false, configured: true });
  }
});

// ---------------------------------------------------------------------------
// 5. Create a real Dodo Payments Checkout Session ($2.99 one-time only)
// ---------------------------------------------------------------------------
app.post('/api/checkout/dodo', async (req: Request, res: Response) => {
  if (!isSameOriginMutation(req)) {
    res.status(403).json({ error: 'Cross-origin checkout request blocked.' });
    return;
  }

  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const rawName =
      typeof req.body?.name === 'string'
        ? req.body.name.trim().slice(0, 80)
        : 'ArcBoard Creator';
    const rawStyle = typeof req.body?.boardStyle === 'string' ? req.body.boardStyle.trim() : 'pinboard';
    const rawTheme = typeof req.body?.theme === 'string' ? req.body.theme.trim().slice(0, 32) : 'drafting_white';
    const rawIdToken =
      typeof req.body?.firebaseIdToken === 'string' ? req.body.firebaseIdToken.trim() : '';

    if (!rawEmail || !isValidEmail(rawEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address for your receipt.' });
      return;
    }

    const boardStyle = VALID_STYLES.has(rawStyle) ? rawStyle : 'pinboard';
    const cfg = getDodoConfig();

    if (!cfg.apiKey || !cfg.bundleProductId) {
      res.status(503).json({
        configured: false,
        error:
          'Dodo Payments is not yet configured on this server. Add DODO_PAYMENTS_API_KEY and DODO_PAYMENTS_PRODUCT_ID_BUNDLE in Settings → Secrets to activate checkout.',
      });
      return;
    }

    // Verify optional Firebase ID token before attaching UID to Dodo payment metadata
    const verifiedUser = rawIdToken ? await verifyFirebaseIdToken(rawIdToken) : null;

    const client = createDodoClient(cfg.apiKey, cfg.env);
    const session = await client.checkoutSessions.create({
      product_cart: [{ product_id: cfg.bundleProductId, quantity: 1 }],
      customer: {
        email: rawEmail,
        name: rawName || 'ArcBoard Creator',
      },
      metadata: {
        plan: 'all_access',
        board_style: boardStyle,
        board_theme: rawTheme,
        app: 'arcboard',
        ...(verifiedUser?.uid ? { firebase_uid: verifiedUser.uid } : {}),
      },
      return_url: getSafeReturnUrl(req),
    });

    if (!session?.checkout_url) {
      res.status(502).json({
        error: 'Unable to start Dodo Payments checkout. Please try again.',
      });
      return;
    }

    res.json({
      configured: true,
      checkoutUrl: session.checkout_url,
      sessionId: session.session_id || null,
      mode: cfg.env,
    });
  } catch (err) {
    console.error('Checkout creation failed:', err);
    res.status(502).json({ error: 'Payment service temporarily unavailable. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// 6. Verify a Dodo Payment on return (issues signed HttpOnly cookie + token)
// ---------------------------------------------------------------------------
app.get('/api/checkout/verify', async (req: Request, res: Response) => {
  const paymentId = typeof req.query.payment_id === 'string' ? req.query.payment_id.trim() : '';
  const cfg = getDodoConfig();

  if (!paymentId || !isValidPaymentId(paymentId)) {
    res.status(400).json({ verified: false, error: 'Missing or invalid payment reference.' });
    return;
  }

  if (!cfg.apiKey) {
    res.status(503).json({ verified: false, configured: false, error: 'Payment keys not configured.' });
    return;
  }

  try {
    const client = createDodoClient(cfg.apiKey, cfg.env);
    const payment = await client.payments.retrieve(paymentId);

    if (payment?.status !== 'succeeded') {
      res.json({ verified: false, status: payment?.status || 'pending' });
      return;
    }

    const email = payment.customer?.email || '';
    const entitlement = buildFullAccessEntitlement(paymentId, email);
    const token = signEntitlement(entitlement);
    setEntitlementCookie(req, res, token);

    res.json({
      verified: true,
      status: payment.status,
      token,
      entitlement: {
        tier: entitlement.tier,
        unlockedStyles: entitlement.unlockedStyles,
        exportLimit: entitlement.exportLimit,
        email: entitlement.email,
        paymentId: entitlement.paymentId,
        verifiedAt: entitlement.verifiedAt,
      },
    });
  } catch (err) {
    console.error('Payment verification error:', err);
    res.status(502).json({ verified: false, error: 'Could not verify payment right now.' });
  }
});

// ---------------------------------------------------------------------------
// 7. Restore a previous purchase via receipt Payment ID + email
// ---------------------------------------------------------------------------
app.post('/api/license/restore', async (req: Request, res: Response) => {
  if (!isSameOriginMutation(req)) {
    res.status(403).json({ error: 'Cross-origin request blocked.' });
    return;
  }

  const rawPaymentId =
    typeof req.body?.paymentId === 'string' ? req.body.paymentId.trim() : '';
  const rawEmail =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const cfg = getDodoConfig();

  if (!isValidPaymentId(rawPaymentId) || !isValidEmail(rawEmail)) {
    res.status(400).json({ error: 'Enter the receipt email and Dodo payment ID (e.g. pay_...).' });
    return;
  }

  if (!cfg.apiKey) {
    res.status(503).json({ error: 'Dodo Payments keys are not yet configured on this server.' });
    return;
  }

  try {
    const client = createDodoClient(cfg.apiKey, cfg.env);
    const payment = await client.payments.retrieve(rawPaymentId);
    const receiptEmail = (payment.customer?.email || '').trim().toLowerCase();

    if (payment?.status !== 'succeeded' || receiptEmail !== rawEmail) {
      res.status(404).json({ error: 'No matching completed payment found for that email and ID.' });
      return;
    }

    const entitlement = buildFullAccessEntitlement(rawPaymentId, receiptEmail);
    const token = signEntitlement(entitlement);
    setEntitlementCookie(req, res, token);

    res.json({
      verified: true,
      token,
      entitlement: {
        tier: entitlement.tier,
        unlockedStyles: entitlement.unlockedStyles,
        exportLimit: entitlement.exportLimit,
        email: entitlement.email,
        paymentId: entitlement.paymentId,
        verifiedAt: entitlement.verifiedAt,
      },
    });
  } catch (err) {
    console.error('License restore error:', err);
    res.status(404).json({ error: 'Could not verify that payment reference. Check your receipt.' });
  }
});

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArcBoard server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
