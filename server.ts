import express, { type Request, type Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Trust reverse proxy headers so protocol/host resolve accurately in Cloud Run
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function getSafeReturnUrl(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    try {
      const parsed = new URL(configured);
      parsed.searchParams.set('payment', 'success');
      return parsed.toString();
    } catch {
      // Fallback to host header below
    }
  }
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || `localhost:${PORT}`;
  return `${proto.split(',')[0].trim()}://${host.split(',')[0].trim()}/?payment=success`;
}

// Public payment configuration status (never exposes secrets)
app.get('/api/checkout/config', (_req: Request, res: Response) => {
  const configured = Boolean(
    process.env.DODO_PAYMENTS_API_KEY?.trim() &&
    process.env.DODO_PAYMENTS_PRODUCT_ID?.trim()
  );
  res.json({
    provider: 'dodo',
    configured,
    mode: process.env.DODO_PAYMENTS_ENV === 'live_mode' ? 'live_mode' : 'test_mode',
    priceUsd: 1.99,
    bundleLabel: 'Mobile + Laptop HD Pack',
  });
});

// Create a Dodo Payments Checkout Session
app.post('/api/checkout/dodo', async (req: Request, res: Response) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : 'ArcBoard Creator';
    const boardTheme = typeof req.body?.theme === 'string' ? req.body.theme.trim().slice(0, 32) : 'mat_green';

    if (!rawEmail || !isValidEmail(rawEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address for your receipt.' });
      return;
    }

    const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
    const productId = process.env.DODO_PAYMENTS_PRODUCT_ID?.trim();
    const isLive = process.env.DODO_PAYMENTS_ENV === 'live_mode';
    const returnUrl = getSafeReturnUrl(req);

    // If live Dodo credentials are not yet configured in Secrets, report cleanly so the UI
    // shows an honest preview unlock option instead of crashing or returning a fake live link.
    if (!apiKey || !productId) {
      res.json({
        configured: false,
        mode: 'preview_demo',
        message: 'Dodo Payments credentials are not yet set in server secrets. You can preview the unlocked HD exports right now.',
        priceUsd: 1.99,
      });
      return;
    }

    const baseUrl = isLive ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
    const dodoResponse = await fetch(`${baseUrl}/checkouts`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: {
          email: rawEmail,
          name: rawName || 'ArcBoard Creator',
        },
        metadata: {
          bundle: 'dual_hd_mobile_laptop',
          board_theme: boardTheme,
        },
        return_url: returnUrl,
      }),
    });

    const payload = (await dodoResponse.json().catch(() => null)) as {
      checkout_url?: string;
      session_id?: string;
      message?: string;
    } | null;

    if (!dodoResponse.ok || !payload?.checkout_url) {
      res.status(502).json({
        error: payload?.message || 'Unable to start Dodo Payments checkout. Please try again.',
      });
      return;
    }

    res.json({
      configured: true,
      checkoutUrl: payload.checkout_url,
      sessionId: payload.session_id || null,
      mode: isLive ? 'live_mode' : 'test_mode',
    });
  } catch (err) {
    console.error('Checkout creation failed:', err);
    res.status(500).json({ error: 'Payment service temporarily unavailable.' });
  }
});

// Verify a Dodo Payments session when returning from checkout
app.get('/api/checkout/verify', async (req: Request, res: Response) => {
  const paymentId = typeof req.query.payment_id === 'string' ? req.query.payment_id.trim() : '';
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  const isLive = process.env.DODO_PAYMENTS_ENV === 'live_mode';

  if (!paymentId || !/^[a-zA-Z0-9_-]{6,80}$/.test(paymentId)) {
    res.status(400).json({ verified: false, error: 'Missing or invalid payment reference.' });
    return;
  }

  if (!apiKey) {
    res.json({ verified: false, configured: false });
    return;
  }

  try {
    const baseUrl = isLive ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
    const verifyRes = await fetch(`${baseUrl}/payments/${encodeURIComponent(paymentId)}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    });
    if (!verifyRes.ok) {
      res.status(404).json({ verified: false });
      return;
    }
    const data = (await verifyRes.json()) as { status?: string };
    const verified = data?.status === 'succeeded';
    res.json({ verified, status: data?.status || 'unknown' });
  } catch (err) {
    console.error('Payment verification error:', err);
    res.status(500).json({ verified: false, error: 'Verification failed.' });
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
