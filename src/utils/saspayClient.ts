import { Property } from '../types.ts';

export const PENDING_PAYMENT_STORAGE_KEY = 'homeluxe_pending_saspay_draft';

export interface SasPayNetworkOption {
  code: string;
  name: string;
  currency: string;
  minAmount: number;
  otpRequired: boolean;
  otpInstructions: string;
}

export interface SasPayCountryOption {
  countryCode: string;
  countryName: string;
  currency: string;
  networks: SasPayNetworkOption[];
}

export interface PendingSasPayDraft {
  draftId: string;
  kind?: 'checkout' | 'softpay';
  sessionId: string;
  checkoutUrl: string;
  slug?: string;
  amount?: string;
  currency?: string;
  networkName?: string;
  property: Property;
  createdAt: number;
}

export type SasPayStatusState =
  | 'paid'
  | 'pending'
  | 'expired'
  | 'cancelled'
  | 'failed'
  | 'error';

export interface SasPayStatusResult {
  state: SasPayStatusState;
  error?: string;
  data?: any;
}

export const FALLBACK_PAYIN_OPTIONS: SasPayCountryOption[] = [
  {
    countryCode: 'CG',
    countryName: 'Congo-Brazzaville',
    currency: 'XAF',
    networks: [
      { code: 'mtn_cg', name: 'MTN MoMo Congo', currency: 'XAF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'airtel_cg', name: 'Airtel Money Congo', currency: 'XAF', minAmount: 200, otpRequired: false, otpInstructions: '' },
    ],
  },
  {
    countryCode: 'CM',
    countryName: 'Cameroun',
    currency: 'XAF',
    networks: [
      { code: 'mtn_cm', name: 'MTN MoMo Cameroun', currency: 'XAF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'orange_cm', name: 'Orange Money Cameroun', currency: 'XAF', minAmount: 200, otpRequired: false, otpInstructions: '' },
    ],
  },
  {
    countryCode: 'CI',
    countryName: "Côte d'Ivoire",
    currency: 'XOF',
    networks: [
      { code: 'wave_ci', name: 'Wave CI', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'mtn_ci', name: 'MTN MoMo CI', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'moov_ci', name: 'Moov Money CI', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      {
        code: 'orange_ci',
        name: 'Orange Money CI',
        currency: 'XOF',
        minAmount: 200,
        otpRequired: true,
        otpInstructions: 'Composez #144*82# puis option 2 pour obtenir votre code de paiement.',
      },
    ],
  },
  {
    countryCode: 'SN',
    countryName: 'Sénégal',
    currency: 'XOF',
    networks: [
      { code: 'wave_sn', name: 'Wave Sénégal', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'orange_sn', name: 'Orange Money Sénégal', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'freemoney_sn', name: 'Free Money Sénégal', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
    ],
  },
  {
    countryCode: 'BJ',
    countryName: 'Bénin',
    currency: 'XOF',
    networks: [
      { code: 'mtn_bj', name: 'MTN MoMo Bénin', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'moov_bj', name: 'Moov Money Bénin', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'celtiis_bj', name: 'Celtiis Cash Bénin', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
    ],
  },
  {
    countryCode: 'GA',
    countryName: 'Gabon',
    currency: 'XAF',
    networks: [
      { code: 'airtel_ga', name: 'Airtel Money Gabon', currency: 'XAF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'moov_ga', name: 'Moov Money Gabon', currency: 'XAF', minAmount: 200, otpRequired: false, otpInstructions: '' },
    ],
  },
  {
    countryCode: 'CD',
    countryName: 'RD Congo (CDF)',
    currency: 'CDF',
    networks: [
      { code: 'airtel_cd', name: 'Airtel Money RDC', currency: 'CDF', minAmount: 800, otpRequired: false, otpInstructions: '' },
      { code: 'vodacom_cd', name: 'Vodacom M-Pesa RDC', currency: 'CDF', minAmount: 800, otpRequired: false, otpInstructions: '' },
      { code: 'orange_cd', name: 'Orange Money RDC', currency: 'CDF', minAmount: 800, otpRequired: false, otpInstructions: '' },
    ],
  },
  {
    countryCode: 'TG',
    countryName: 'Togo',
    currency: 'XOF',
    networks: [
      { code: 'togocel', name: 'TMoney / Mixx Togo', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
      { code: 'moov_tg', name: 'Moov Money Togo', currency: 'XOF', minAmount: 200, otpRequired: false, otpInstructions: '' },
    ],
  },
];

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1613977257363-707ba9348227?auto=format&fit=crop&w=1600&q=80';

/**
 * Ensures a Property document stays under Firestore's 1 MB document limit and
 * never persists temporary browser `blob:` URLs across reloads.
 */
export function sanitizePropertyForPersistence(prop: Property): Property {
  const safeVideo =
    prop.video && !prop.video.startsWith('blob:') ? prop.video : '';

  const candidateImages = (prop.images && prop.images.length > 0 ? prop.images : [prop.image]).filter(
    (img) => typeof img === 'string' && img.trim().length > 30 && !img.startsWith('blob:')
  );

  // Cap embedded base64 images around 750 KB total so Firestore setDoc never fails > 1 MB
  const MAX_TOTAL_IMAGE_CHARS = 750_000;
  let runningChars = 0;
  const keptImages: string[] = [];

  for (const img of candidateImages) {
    if (img.startsWith('http')) {
      keptImages.push(img);
      continue;
    }
    if (runningChars + img.length <= MAX_TOTAL_IMAGE_CHARS || keptImages.length === 0) {
      if (img.length <= 900_000) {
        keptImages.push(img);
        runningChars += img.length;
      }
    }
  }

  const finalImages = keptImages.length > 0 ? keptImages : [DEFAULT_FALLBACK_IMAGE];

  return {
    ...prop,
    image: finalImages[0],
    images: finalImages,
    video: safeVideo,
  };
}

export function savePendingPaymentDraft(draft: PendingSasPayDraft): void {
  if (typeof window === 'undefined') return;
  const safeProp = sanitizePropertyForPersistence(draft.property);
  try {
    localStorage.setItem(
      PENDING_PAYMENT_STORAGE_KEY,
      JSON.stringify({ ...draft, property: safeProp })
    );
  } catch {
    try {
      const compactProp: Property = {
        ...safeProp,
        image: safeProp.image.startsWith('data:') ? DEFAULT_FALLBACK_IMAGE : safeProp.image,
        images: (safeProp.images || []).filter((img) => !img.startsWith('data:')),
      };
      if (!compactProp.images || compactProp.images.length === 0) {
        compactProp.images = [compactProp.image];
      }
      localStorage.setItem(
        PENDING_PAYMENT_STORAGE_KEY,
        JSON.stringify({ ...draft, property: compactProp })
      );
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }
}

export function loadPendingPaymentDraft(draftId?: string | null): PendingSasPayDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(PENDING_PAYMENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingSasPayDraft;
    if (!parsed?.sessionId || !parsed?.property) return null;
    if (Date.now() - (parsed.createdAt || 0) > 24 * 60 * 60 * 1000) {
      localStorage.removeItem(PENDING_PAYMENT_STORAGE_KEY);
      return null;
    }
    if (draftId && parsed.draftId !== draftId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingPaymentDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(PENDING_PAYMENT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function parseSasPayStatusPayload(payload: any): SasPayStatusState {
  const data = payload?.data || payload;
  const sessionStatus = String(data?.status || '').toUpperCase();
  const txStatus = String(data?.transaction_status || '').toUpperCase();

  if (
    sessionStatus === 'PAID' ||
    sessionStatus === 'COMPLETED' ||
    sessionStatus === 'SUCCESS' ||
    sessionStatus === 'SUCCEEDED' ||
    txStatus === 'SUCCESS' ||
    txStatus === 'PAID' ||
    txStatus === 'COMPLETED'
  ) {
    return 'paid';
  }
  if (sessionStatus === 'EXPIRED' || txStatus === 'TIMEOUT') return 'expired';
  if (sessionStatus === 'CANCELLED' || txStatus === 'CANCELLED') return 'cancelled';
  if (sessionStatus === 'FAILED' || txStatus === 'FAILED') return 'failed';
  return 'pending';
}

async function fetchJsonWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; data: any; redirectedToLogin: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const isAuthRedirect =
      response.redirected &&
      (response.url.includes('__cookie_check') ||
        response.url.includes('accounts.google.com') ||
        response.url.includes('login'));

    const text = await response.text();
    let parsed: any = null;
    if (contentType.includes('application/json') || text.trim().startsWith('{')) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
    }

    const looksLikeHtmlLogin =
      !parsed && (isAuthRedirect || text.includes('__cookie_check') || text.trim().startsWith('<!'));

    return {
      ok: response.ok,
      status: response.status,
      data: parsed,
      redirectedToLogin: looksLikeHtmlLogin,
    };
  } finally {
    clearTimeout(timer);
  }
}

function buildLoginRedirectMessage(): string {
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  return isInIframe
    ? 'L’aperçu intégré bloque les cookies de session. Ouvrez l’application dans un nouvel onglet ou sur le site publié (simco-ten.vercel.app) pour finaliser le paiement sans reconnexion.'
    : 'Session expirée dans votre navigateur. Veuillez actualiser la page puis réessayer le paiement.';
}

export async function fetchSasPayPayinOptions(): Promise<SasPayCountryOption[]> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/saspay/payin-options',
      { method: 'GET', headers: { Accept: 'application/json' } },
      8000
    );
    if (res.ok && res.data?.success && Array.isArray(res.data.data) && res.data.data.length > 0) {
      return res.data.data;
    }
  } catch {
    // Use fallback presets cleanly
  }
  return FALLBACK_PAYIN_OPTIONS;
}

export async function createSasPayCheckout(
  payload: Record<string, any>,
  idempotencyKey: string
): Promise<{
  id: string;
  checkout_url: string;
  slug?: string;
  amount?: string;
  currency?: string;
}> {
  const endpoints = [
    '/api/saspay/create-checkout',
    '/api/payment/create-listing-order',
  ];

  let lastError = 'Impossible de contacter le serveur de paiement SasPay.';

  for (const endpoint of endpoints) {
    try {
      const res = await fetchJsonWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify(payload),
        },
        16000
      );

      if (res.redirectedToLogin) {
        throw new Error(buildLoginRedirectMessage());
      }

      if (res.ok && res.data?.success && res.data?.data?.checkout_url) {
        return res.data.data;
      }

      if (res.status >= 400 && res.status < 500 && res.status !== 404 && res.data?.error) {
        throw new Error(String(res.data.error));
      }

      if (res.data?.error) {
        lastError = String(res.data.error);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        lastError = 'Délai de connexion dépassé avec SasPay. Veuillez réessayer.';
      } else if (err?.message && !err.message.toLowerCase().includes('failed to fetch')) {
        throw err;
      } else {
        lastError =
          typeof window !== 'undefined' && window.self !== window.top
            ? buildLoginRedirectMessage()
            : 'Connexion au serveur de paiement interrompue. Veuillez vérifier votre accès Internet et réessayer.';
      }
    }
  }

  throw new Error(lastError);
}

export async function initiateSasPaySoftpay(
  payload: Record<string, any>,
  idempotencyKey: string
): Promise<{
  id: string;
  status: string;
  checkout_url?: string;
  message?: string;
  otp_required?: boolean;
}> {
  try {
    const res = await fetchJsonWithTimeout(
      '/api/saspay/softpay',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify(payload),
      },
      19000
    );

    if (res.redirectedToLogin) {
      throw new Error(buildLoginRedirectMessage());
    }

    const tx = res.data?.data || res.data;
    if (res.ok && tx?.id) {
      return {
        id: tx.id,
        status: String(tx.status || 'PENDING'),
        checkout_url: tx.checkout_url || '',
        message: tx.message || res.data?.message || '',
        otp_required: Boolean(tx.otp_required),
      };
    }

    throw new Error(
      String(res.data?.error || 'Impossible d’initier le paiement Mobile Money.')
    );
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Délai dépassé lors de la demande Mobile Money. Vérifiez votre téléphone.');
    }
    if (err?.message?.toLowerCase().includes('failed to fetch')) {
      throw new Error(
        typeof window !== 'undefined' && window.self !== window.top
          ? buildLoginRedirectMessage()
          : 'Connexion interrompue avec le serveur de paiement. Veuillez réessayer.'
      );
    }
    throw err;
  }
}

export async function confirmSasPayOtp(paymentId: string, otp: string): Promise<SasPayStatusResult> {
  const res = await fetchJsonWithTimeout(
    `/api/saspay/confirm-otp/${encodeURIComponent(paymentId)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ otp: otp.trim() }),
    },
    13000
  );

  if (res.redirectedToLogin) {
    return { state: 'error', error: buildLoginRedirectMessage() };
  }

  if (!res.ok || res.data?.success === false) {
    return {
      state: 'error',
      error: String(res.data?.error || 'Code OTP invalide ou expiré.'),
    };
  }

  return {
    state: parseSasPayStatusPayload(res.data),
    data: res.data?.data || res.data,
  };
}

export async function verifySasPayPayment(paymentId: string): Promise<SasPayStatusResult> {
  try {
    const res = await fetchJsonWithTimeout(
      `/api/saspay/verify/${encodeURIComponent(paymentId)}`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      },
      10000
    );

    if (res.redirectedToLogin) {
      return { state: 'error', error: buildLoginRedirectMessage() };
    }

    if (!res.ok || res.data?.success === false) {
      return {
        state: 'error',
        error: res.data?.error || 'Impossible de vérifier le statut du paiement.',
      };
    }

    return {
      state: parseSasPayStatusPayload(res.data),
      data: res.data?.data || res.data,
    };
  } catch (err: any) {
    return {
      state: 'error',
      error:
        err?.name === 'AbortError'
          ? 'Délai dépassé lors de la vérification.'
          : 'Erreur réseau lors de la vérification du paiement.',
    };
  }
}

export async function fetchSasPayStatus(
  sessionId: string,
  kind: 'checkout' | 'softpay' = 'checkout'
): Promise<SasPayStatusResult> {
  if (kind === 'softpay') {
    return verifySasPayPayment(sessionId);
  }

  try {
    const res = await fetchJsonWithTimeout(
      `/api/saspay/check-status/${encodeURIComponent(sessionId)}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        cache: 'no-store',
      },
      10000
    );

    if (res.redirectedToLogin) {
      return {
        state: 'error',
        error: buildLoginRedirectMessage(),
      };
    }

    if (!res.ok || !res.data?.success) {
      return {
        state: 'error',
        error: res.data?.error || 'Impossible de vérifier le statut du paiement.',
      };
    }

    return {
      state: parseSasPayStatusPayload(res.data),
      data: res.data.data,
    };
  } catch (err: any) {
    return {
      state: 'error',
      error:
        err?.name === 'AbortError'
          ? 'Délai dépassé lors de la vérification.'
          : 'Erreur réseau lors de la vérification du statut.',
    };
  }
}

export async function cancelSasPayCheckout(sessionId: string): Promise<void> {
  try {
    await fetchJsonWithTimeout(
      `/api/saspay/cancel/${encodeURIComponent(sessionId)}`,
      {
        method: 'POST',
        headers: { Accept: 'application/json' },
      },
      8000
    );
  } catch {
    // Non-blocking best-effort cancel
  }
}
