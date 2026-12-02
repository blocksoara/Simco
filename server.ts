import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SASPAY_API_BASE = 'https://api.saspay.me/api/v1';
const SASPAY_API_KEY =
  process.env.SASPAY_API_KEY || 'sk_live_yPRAneq68CjDbvri30C4uJe3TBKo5C7vyCbh1oM826o';

async function startServer() {
  const app = express();
  const PORT = parseInt(process.env.PORT || '3000', 10);

  // Stateless CORS headers
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
    } else {
      res.header('Access-Control-Allow-Origin', '*');
    }
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    res.header(
      'Access-Control-Allow-Headers',
      'Origin, X-Requested-With, Content-Type, Accept, Authorization, X-Api-Version, X-CSRF-Token, Idempotency-Key'
    );
    if (req.method === 'OPTIONS') {
      return res.status(200).end();
    }
    next();
  });

  app.use(express.json());

  // -------------------------------------------------------------
  // API Routes: SasPay Integration
  // -------------------------------------------------------------

  /**
   * Health & Config check
   */
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'Homeluxe Real Estate Backend',
      saspayConfigured: Boolean(SASPAY_API_KEY),
    });
  });

  /**
   * GET /api/saspay/pricing-fees
   * Returns official publishing fees configured per user instructions
   */
  app.get('/api/saspay/pricing-fees', (req, res) => {
    res.json({
      baseCurrency: 'XAF',
      fees: [
        { type: 'Single Family Home', nameFr: 'Maison individuelle', amountXaf: 500 },
        { type: 'Condo / Apartment', nameFr: 'Appartement / Combo', amountXaf: 1000 },
        { type: 'Coastal Villa', nameFr: 'Villa côtière', amountXaf: 1500 },
        { type: 'Luxury Villa', nameFr: 'Villa de prestige', amountXaf: 2000 },
        { type: 'Land / Plot', nameFr: 'Terrain / Parcelle', amountXaf: 3000 },
      ],
    });
  });

const SASPAY_MINIMUMS: Record<string, number> = {
  EUR: 1.00,
  USD: 0.50,
  GBP: 1.00,
  CAD: 1.00,
  CHF: 1.00,
  XAF: 200,
  XOF: 200,
  AED: 2,
  MAD: 4,
  DZD: 48,
  TND: 2,
  CDF: 800,
  GNF: 3200,
  NGN: 470,
  ZAR: 6,
  GHS: 5,
  KES: 50,
  MGA: 1600,
  MUR: 20,
};

const ACTIVE_SASPAY_PAYIN_COUNTRIES = new Set([
  'BF', 'BJ', 'CD', 'CG', 'CI', 'CM', 'GA', 'GH', 'GN', 'KE',
  'ML', 'MW', 'MZ', 'NE', 'NG', 'RW', 'SL', 'SN', 'TG', 'TZ', 'UG', 'ZM',
]);

let cachedPayinOptions: { data: any; fetchedAt: number } | null = null;

function resolveCountryIso(countryInput?: string): string | undefined {
  if (!countryInput) return undefined;
  const clean = String(countryInput).trim();
  if (/^[A-Za-z]{2}$/.test(clean)) {
    return clean.toUpperCase();
  }
  const lower = clean.toLowerCase();
  if (lower.includes('france')) return 'FR';
  if (lower.includes('cameroun') || lower.includes('cameroon')) return 'CM';
  if (lower.includes('ivoire') || lower.includes('ivory')) return 'CI';
  if (lower.includes('sénégal') || lower.includes('senegal')) return 'SN';
  if (lower.includes('gabon')) return 'GA';
  if (lower.includes('bénin') || lower.includes('benin')) return 'BJ';
  if (lower.includes('togo')) return 'TG';
  if (lower.includes('mali')) return 'ML';
  if (lower.includes('burkina')) return 'BF';
  if (lower.includes('congo') && (lower.includes('rdc') || lower.includes('démocratique') || lower.includes('kinshasa'))) return 'CD';
  if (lower.includes('congo')) return 'CG';
  if (lower.includes('guinée') || lower.includes('guinea')) return 'GN';
  if (lower.includes('niger') && !lower.includes('nigeria') && !lower.includes('nigéria')) return 'NE';
  if (lower.includes('rwanda')) return 'RW';
  if (lower.includes('ouganda') || lower.includes('uganda')) return 'UG';
  if (lower.includes('tanzanie') || lower.includes('tanzania')) return 'TZ';
  if (lower.includes('zambie') || lower.includes('zambia')) return 'ZM';
  if (lower.includes('malawi')) return 'MW';
  if (lower.includes('mozambique')) return 'MZ';
  if (lower.includes('sierra leone')) return 'SL';
  if (lower.includes('maroc') || lower.includes('morocco')) return 'MA';
  if (lower.includes('algérie') || lower.includes('algeria')) return 'DZ';
  if (lower.includes('tunisie') || lower.includes('tunisia')) return 'TN';
  if (lower.includes('états-unis') || lower.includes('united states') || lower.includes('usa')) return 'US';
  if (lower.includes('canada')) return 'CA';
  if (lower.includes('royaume-uni') || lower.includes('united kingdom')) return 'GB';
  if (lower.includes('suisse') || lower.includes('switzerland')) return 'CH';
  if (lower.includes('belgique') || lower.includes('belgium')) return 'BE';
  if (lower.includes('espagne') || lower.includes('spain')) return 'ES';
  if (lower.includes('italie') || lower.includes('italy')) return 'IT';
  if (lower.includes('allemagne') || lower.includes('germany')) return 'DE';
  if (lower.includes('émirats') || lower.includes('emirates') || lower.includes('dubai')) return 'AE';
  if (lower.includes('afrique du sud') || lower.includes('south africa')) return 'ZA';
  if (lower.includes('nigeria') || lower.includes('nigéria')) return 'NG';
  if (lower.includes('ghana')) return 'GH';
  if (lower.includes('kenya')) return 'KE';
  if (lower.includes('madagascar')) return 'MG';
  if (lower.includes('maurice') || lower.includes('mauritius')) return 'MU';
  return undefined;
}

function isValidHttpUrl(value?: string): boolean {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidSessionId(id?: string): boolean {
  return Boolean(id && /^[a-zA-Z0-9_-]{8,128}$/.test(id));
}

function sanitizePhone(phone?: string): string {
  return String(phone || '')
    .trim()
    .replace(/[\s().-]/g, '');
}

function extractSasPayError(data: any, fallback: string): string {
  if (!data || typeof data !== 'object') return fallback;
  if (typeof data.error?.message === 'string' && data.error.message.trim()) {
    return data.error.message.trim();
  }
  if (typeof data.message === 'string' && data.message.trim()) {
    return data.message.trim();
  }
  if (typeof data.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  if (data.error && typeof data.error === 'object') {
    if (typeof data.error.detail === 'string' && data.error.detail.trim()) {
      return data.error.detail.trim();
    }
    const parts = Object.entries(data.error)
      .filter(([k]) => k !== 'code')
      .map(([k, v]) => {
        const valStr = Array.isArray(v) ? v.join(', ') : String(v);
        return `${k}: ${valStr}`;
      });
    if (parts.length > 0) return parts.join(' | ');
  }
  return fallback;
}

  /**
   * GET /api/saspay/payin-options
   */
  app.get('/api/saspay/payin-options', async (req, res) => {
    try {
      if (cachedPayinOptions && Date.now() - cachedPayinOptions.fetchedAt < 5 * 60 * 1000) {
        return res.json({ success: true, data: cachedPayinOptions.data });
      }

      const resp = await fetch(`${SASPAY_API_BASE}/pricing/my-rates/`, {
        headers: {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });

      const json: any = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success || !Array.isArray(json.data)) {
        return res.status(resp.status || 502).json({
          success: false,
          error: extractSasPayError(json, 'Impossible de charger les réseaux SasPay'),
        });
      }

      const grouped: Record<
        string,
        {
          countryCode: string;
          countryName: string;
          currency: string;
          networks: Array<{
            code: string;
            name: string;
            currency: string;
            minAmount: number;
            otpRequired: boolean;
            otpInstructions: string;
          }>;
        }
      > = {};

      for (const item of json.data) {
        if (!item?.payin?.available) continue;
        const code = String(item.country_code || '').toUpperCase();
        if (!code || code === 'XX' || code === 'XY') continue;
        if (!grouped[code]) {
          grouped[code] = {
            countryCode: code,
            countryName: String(item.country_name || code),
            currency: String(item.currency || 'XOF'),
            networks: [],
          };
        }
        const tierMin = Number(item.payin?.tiers?.[0]?.min_amount || 0);
        grouped[code].networks.push({
          code: String(item.network_code || ''),
          name: String(item.network_name || item.network_code || ''),
          currency: String(item.currency || 'XOF'),
          minAmount: isNaN(tierMin) ? 0 : tierMin,
          otpRequired: Boolean(item.payin?.otp_required),
          otpInstructions: String(item.payin?.otp_instructions || ''),
        });
      }

      const options = Object.values(grouped).sort((a, b) =>
        a.countryName.localeCompare(b.countryName, 'fr')
      );
      cachedPayinOptions = { data: options, fetchedAt: Date.now() };
      return res.json({ success: true, data: options });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err.message || 'Erreur lors du chargement des réseaux de paiement',
      });
    }
  });

  /**
   * POST /api/saspay/create-checkout, /api/payment/create-listing-order, /api/publications/submit
   * Initiates a hosted checkout session via SasPay REST API
   * Following https://docs.saspay.me/quickstart and /api-reference/payments/checkout-create
   */
  app.post(['/api/saspay/create-checkout', '/api/payment/create-listing-order', '/api/publications/submit'], async (req, res) => {
    try {
      const {
        amount,
        currency = 'XAF',
        description,
        country,
        customer_email,
        customer_name,
        customer_phone = '',
        return_url,
        metadata = {},
      } = req.body || {};

      const finalEmail = String(customer_email || '').trim() || 'annonceur@homeluxe.com';
      const finalName = String(customer_name || '').trim() || 'Annonceur Homeluxe';
      const upperCurrency = String(currency || 'XAF').trim().toUpperCase().slice(0, 3);

      // Ensure amount satisfies SasPay gateway minimums e.g. 1.00 EUR, 0.50 USD, 200 XAF
      const numAmount = parseFloat(String(amount));
      const minAllowed = SASPAY_MINIMUMS[upperCurrency] || 1.00;
      const finalAmount = isNaN(numAmount) ? minAllowed : Math.max(numAmount, minAllowed);
      const formattedAmount = finalAmount.toFixed(2);

      const resolvedCountry = resolveCountryIso(country);

      const payload: Record<string, any> = {
        amount: formattedAmount,
        currency: upperCurrency,
        description: String(description || `Publication annonce Homeluxe (${upperCurrency})`).slice(0, 250),
        customer_email: finalEmail,
        customer_name: finalName,
        customer_phone: sanitizePhone(customer_phone),
        metadata: {
          platform: 'homeluxe',
          service: 'property_listing_fee',
          ...(metadata && typeof metadata === 'object' ? metadata : {}),
        },
      };

      // Only preselect country if it has active local payment routes on SasPay
      if (resolvedCountry && ACTIVE_SASPAY_PAYIN_COUNTRIES.has(resolvedCountry)) {
        payload.country = resolvedCountry;
      }

      if (isValidHttpUrl(return_url)) {
        payload.return_url = String(return_url).trim();
      }

      const idempotencyKey =
        typeof req.headers['idempotency-key'] === 'string' && req.headers['idempotency-key'].trim()
          ? req.headers['idempotency-key'].trim()
          : undefined;

      console.log('[SasPay] Creating checkout session:', {
        amount: payload.amount,
        currency: payload.currency,
        country: payload.country || '(global/unrestricted)',
        hasReturnUrl: Boolean(payload.return_url),
      });

      const sendSasPayRequest = async () => {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        };
        if (idempotencyKey) {
          headers['Idempotency-Key'] = idempotencyKey;
        }

        const resp = await fetch(`${SASPAY_API_BASE}/checkout-sessions/`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
        });

        const text = await resp.text();
        let parsed: any = null;
        try {
          parsed = JSON.parse(text);
        } catch (_) {
          parsed = null;
        }
        return { ok: resp.ok, status: resp.status, data: parsed, rawText: text };
      };

      let result = await sendSasPayRequest();

      // Retry once on 502/503/504
      if (!result.ok && (result.status >= 500 || !result.data)) {
        await new Promise((resolve) => setTimeout(resolve, 700));
        result = await sendSasPayRequest();
      }

      if (!result.data) {
        return res.status(result.status || 502).json({
          success: false,
          error:
            'La passerelle SasPay est momentanément indisponible. Veuillez réessayer dans un instant.',
          details: result.rawText?.slice(0, 300),
        });
      }

      const data = result.data;

      if (!result.ok || !data.success) {
        console.error('[SasPay] Checkout creation failed:', data);
        const errorMsg = extractSasPayError(data, 'Erreur lors de la création de la session SasPay');
        return res.status(result.status || 400).json({
          success: false,
          error: errorMsg,
          details: data,
        });
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.status(201).json(data);
    } catch (err: any) {
      console.error('[SasPay] Unexpected error creating checkout session:', err);
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return res.status(isTimeout ? 504 : 500).json({
        success: false,
        error: isTimeout
          ? 'Le serveur de paiement SasPay met trop de temps à répondre. Veuillez réessayer.'
          : err.message || 'Erreur interne du serveur lors de la communication avec SasPay',
      });
    }
  });

  /**
   * POST /api/saspay/softpay
   * Initiates a direct Mobile Money push via POST /payments/softpay/
   */
  app.post('/api/saspay/softpay', async (req, res) => {
    try {
      const {
        amount,
        currency = 'XAF',
        country,
        network,
        description,
        customer_email,
        customer_name,
        customer_phone,
        otp,
        return_url,
        metadata = {},
      } = req.body || {};

      const resolvedCountry = resolveCountryIso(country);
      if (!resolvedCountry) {
        return res.status(400).json({ success: false, error: 'Code pays invalide pour Mobile Money.' });
      }
      if (!network || typeof network !== 'string') {
        return res.status(400).json({ success: false, error: 'Veuillez sélectionner un opérateur Mobile Money.' });
      }

      const cleanPhone = sanitizePhone(customer_phone);
      if (!cleanPhone || cleanPhone.length < 6) {
        return res.status(400).json({ success: false, error: 'Veuillez saisir un numéro de téléphone Mobile Money valide.' });
      }

      const upperCurrency = String(currency || 'XOF').trim().toUpperCase().slice(0, 3);
      const numAmount = parseFloat(String(amount));
      const minAllowed = SASPAY_MINIMUMS[upperCurrency] || 1.0;
      const finalAmount = isNaN(numAmount) ? minAllowed : Math.max(numAmount, minAllowed);

      const fullName = String(customer_name || '').trim() || 'Annonceur Homeluxe';
      const nameParts = fullName.split(/\s+/);
      const firstName = nameParts[0] || 'Client';
      const lastName = nameParts.slice(1).join(' ') || 'Homeluxe';

      const payload: Record<string, any> = {
        amount: finalAmount.toFixed(2),
        currency: upperCurrency,
        country: resolvedCountry,
        network: String(network).trim(),
        description: String(description || `Publication annonce Homeluxe (${upperCurrency})`).slice(0, 250),
        customer: {
          email: String(customer_email || '').trim() || 'annonceur@homeluxe.com',
          first_name: firstName,
          last_name: lastName,
          phone: cleanPhone,
        },
        metadata: {
          platform: 'homeluxe',
          service: 'property_listing_fee',
          ...(metadata && typeof metadata === 'object' ? metadata : {}),
        },
      };

      if (otp && String(otp).trim()) {
        payload.otp = String(otp).trim();
      }
      if (isValidHttpUrl(return_url)) {
        payload.return_url = String(return_url).trim();
      }

      const idempotencyKey =
        typeof req.headers['idempotency-key'] === 'string' && req.headers['idempotency-key'].trim()
          ? req.headers['idempotency-key'].trim()
          : undefined;

      const headers: Record<string, string> = {
        Authorization: `Bearer ${SASPAY_API_KEY}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (idempotencyKey) {
        headers['Idempotency-Key'] = idempotencyKey;
      }

      const resp = await fetch(`${SASPAY_API_BASE}/payments/softpay/`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(18000),
      });

      const text = await resp.text();
      let parsed: any = null;
      try {
        parsed = JSON.parse(text);
      } catch (_) {
        parsed = null;
      }

      if (!parsed) {
        return res.status(resp.status || 502).json({
          success: false,
          error: 'Réponse invalide de la passerelle SasPay. Veuillez réessayer.',
        });
      }

      if (!resp.ok || parsed.success === false) {
        return res.status(resp.status || 422).json({
          success: false,
          error: extractSasPayError(parsed, 'Impossible d’initier le paiement Mobile Money.'),
          code: parsed?.error?.code || parsed?.code,
          details: parsed,
        });
      }

      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      return res.status(201).json(parsed);
    } catch (err: any) {
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return res.status(isTimeout ? 504 : 500).json({
        success: false,
        error: isTimeout
          ? 'Délai dépassé lors du push Mobile Money. Vérifiez votre téléphone ou réessayez.'
          : err.message || 'Erreur lors du paiement Mobile Money',
      });
    }
  });

  /**
   * POST /api/saspay/confirm-otp/:id
   */
  app.post('/api/saspay/confirm-otp/:id', async (req, res) => {
    try {
      const paymentId = req.params.id;
      const otp = String(req.body?.otp || '').trim();
      if (!isValidSessionId(paymentId)) {
        return res.status(400).json({ success: false, error: 'Identifiant de paiement invalide' });
      }
      if (!otp) {
        return res.status(400).json({ success: false, error: 'Veuillez saisir le code OTP reçu par SMS.' });
      }

      const resp = await fetch(`${SASPAY_API_BASE}/payments/${paymentId}/confirm-otp/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ otp }),
        signal: AbortSignal.timeout(12000),
      });

      const data: any = await resp.json().catch(() => null);
      if (!resp.ok || data?.success === false) {
        return res.status(resp.status || 422).json({
          success: false,
          error: extractSasPayError(data, 'Code OTP invalide ou expiré.'),
          details: data,
        });
      }
      return res.json(data);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * GET /api/saspay/verify/:id
   */
  app.get('/api/saspay/verify/:id', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    try {
      const paymentId = req.params.id;
      if (!isValidSessionId(paymentId)) {
        return res.status(400).json({ success: false, error: 'Identifiant de paiement invalide' });
      }

      const resp = await fetch(`${SASPAY_API_BASE}/payments/${paymentId}/verify/`, {
        headers: {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });

      const data: any = await resp.json().catch(() => null);
      if (!data) {
        return res.status(resp.status || 502).json({
          success: false,
          error: 'Statut de transaction temporairement indisponible',
        });
      }
      if (!resp.ok || data?.success === false) {
        return res.status(resp.status || 400).json({
          success: false,
          error: extractSasPayError(data, 'Impossible de vérifier le paiement'),
          details: data,
        });
      }
      return res.json(data);
    } catch (err: any) {
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return res.status(isTimeout ? 504 : 500).json({
        success: false,
        error: isTimeout ? 'Délai dépassé lors de la vérification.' : err.message,
      });
    }
  });

  /**
   * GET /api/saspay/check-status/:id and /api/payment/check-status/:id
   * Polls the status of a checkout session
   * Docs: GET /api/v1/checkout-sessions/{id}/status/
   */
  app.get(['/api/saspay/check-status/:id', '/api/payment/check-status/:id'], async (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    try {
      const sessionId = req.params.id;
      if (!isValidSessionId(sessionId)) {
        return res.status(400).json({ success: false, error: 'Identifiant de session invalide' });
      }

      const response = await fetch(`${SASPAY_API_BASE}/checkout-sessions/${sessionId}/status/`, {
        headers: {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });

      const text = await response.text();
      let data: any = null;
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = null;
      }

      if (!data) {
        return res.status(response.status || 502).json({
          success: false,
          error: 'Statut SasPay indisponible',
          details: text?.slice(0, 300),
        });
      }

      if (!response.ok) {
        return res.status(response.status).json({
          success: false,
          error: extractSasPayError(data, 'Impossible de vérifier le statut de la session'),
          details: data,
        });
      }

      return res.json(data);
    } catch (err: any) {
      console.error('[SasPay] Status check error:', err);
      const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
      return res.status(isTimeout ? 504 : 500).json({
        success: false,
        error: isTimeout
          ? 'Délai dépassé lors de la vérification du statut SasPay'
          : err.message || 'Erreur lors de la vérification du statut SasPay',
      });
    }
  });

  /**
   * POST /api/saspay/cancel/:id and /api/payment/cancel/:id
   */
  app.post(['/api/saspay/cancel/:id', '/api/payment/cancel/:id'], async (req, res) => {
    try {
      const sessionId = req.params.id;
      if (!isValidSessionId(sessionId)) {
        return res.status(400).json({ success: false, error: 'Identifiant de session invalide' });
      }

      const response = await fetch(`${SASPAY_API_BASE}/checkout-sessions/${sessionId}/cancel/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        return res.status(response.status).json({
          success: false,
          error: extractSasPayError(data, 'Impossible d’annuler la session'),
        });
      }

      return res.json(data || { success: true });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * GET /api/saspay/countries
   * Proxies supported countries
   */
  app.get('/api/saspay/countries', async (req, res) => {
    try {
      const response = await fetch(`${SASPAY_API_BASE}/countries/`, {
        signal: AbortSignal.timeout(10000),
      });
      const data = await response.json();
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  /**
   * GET /api/saspay/networks
   * Proxies supported mobile money networks
   */
  app.get('/api/saspay/networks', async (req, res) => {
    try {
      const response = await fetch(`${SASPAY_API_BASE}/networks/`, {
        headers: {
          Authorization: `Bearer ${SASPAY_API_KEY}`,
        },
        signal: AbortSignal.timeout(10000),
      });
      const data = await response.json();
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message });
    }
  });

  // -------------------------------------------------------------
  // Static files & Vite Middleware setup
  // -------------------------------------------------------------
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Homeluxe] Server listening on http://0.0.0.0:${PORT} (env: ${process.env.NODE_ENV || 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('[Homeluxe] Failed to start server:', err);
  process.exit(1);
});
