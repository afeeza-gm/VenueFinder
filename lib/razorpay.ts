import crypto from 'crypto';
import Razorpay from 'razorpay';

export function getRazorpayCredentials() {
  const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_default_key';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || 'default_secret_key';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || 'default_webhook_secret';
  return { keyId, keySecret, webhookSecret };
}

export function isMockRazorpayMode(): boolean {
  const { keyId, keySecret } = getRazorpayCredentials();
  return keyId === 'rzp_test_default_key' || !keySecret || keySecret === 'default_secret_key';
}

export function getRazorpayClient(): Razorpay {
  const { keyId, keySecret } = getRazorpayCredentials();
  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

function timingSafeHexEquals(expectedHex: string, actualHex: string): boolean {
  if (!expectedHex || !actualHex || expectedHex.length !== actualHex.length) {
    return false;
  }
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(actualHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}) {
  const amountInt = Math.round(params.amountPaise);
  if (!Number.isFinite(amountInt) || amountInt < 100) {
    throw new Error('Razorpay order amount must be at least 100 paise (₹1).');
  }

  if (isMockRazorpayMode()) {
    return {
      id: `order_mock_${Date.now()}`,
      entity: 'order',
      amount: amountInt,
      amount_paid: 0,
      amount_due: amountInt,
      currency: params.currency || 'INR',
      receipt: params.receipt,
      status: 'created',
      created_at: Math.floor(Date.now() / 1000),
    };
  }

  const client = getRazorpayClient();
  const order = await client.orders.create({
    amount: amountInt,
    currency: params.currency || 'INR',
    receipt: params.receipt,
    notes: params.notes,
  });
  return order;
}

export async function fetchRazorpayPayment(paymentId: string) {
  if (isMockRazorpayMode()) {
    return null;
  }
  const client = getRazorpayClient();
  return client.payments.fetch(paymentId);
}

export async function fetchRazorpayOrderPayments(orderId: string) {
  if (isMockRazorpayMode()) {
    return null;
  }
  const client = getRazorpayClient();
  return client.orders.fetchPayments(orderId);
}

export function verifyPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  if (!params.orderId || !params.paymentId || !params.signature) {
    return false;
  }

  const { keySecret } = getRazorpayCredentials();
  if (isMockRazorpayMode() && params.signature.startsWith('mock_sig_')) {
    return true;
  }

  const generatedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');

  return timingSafeHexEquals(generatedSignature, params.signature);
}

export function verifyWebhookSignature(body: string, receivedSignature: string): boolean {
  const { webhookSecret } = getRazorpayCredentials();
  if (!webhookSecret || !receivedSignature) return false;
  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(body)
    .digest('hex');

  return timingSafeHexEquals(expectedSignature, receivedSignature);
}

function getTokenSigningKey(): string {
  return process.env.JWT_SECRET || getRazorpayCredentials().keySecret;
}

export function signBookingToken<T extends Record<string, unknown>>(payload: T): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getTokenSigningKey())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyBookingToken<T = Record<string, unknown>>(token: string): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getTokenSigningKey())
    .update(body)
    .digest('base64url');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(sig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}
