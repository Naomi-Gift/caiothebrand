/**
 * TikTok Pixel. Off until NEXT_PUBLIC_TIKTOK_PIXEL_ID is set (Vercel env),
 * so nothing loads or tracks before then. The base code is loaded by
 * components/TikTokPixel.tsx; these helpers send the events.
 *
 * Events: page views (every page), ViewContent (product opened), AddToCart,
 * InitiateCheckout (checkout opened), AddPaymentInfo (Pay tapped),
 * CompletePayment (order paid and saved), CompleteRegistration (sign-up,
 * email or Google). Email/phone are only sent SHA-256 hashed (TikTok
 * "advanced matching"), never in plain text.
 */
export const TIKTOK_PIXEL_ID = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID?.trim() ?? "";

/** Set by auth.ts when a Google sign-in creates a new account; read once by the pixel. */
export const NEW_SIGNUP_COOKIE = "caio_new_signup";

interface Ttq {
  page: () => void;
  track: (event: string, props?: Record<string, unknown>, options?: { event_id?: string }) => void;
  identify: (data: Record<string, string>) => void;
}

declare global {
  interface Window {
    ttq?: Ttq;
  }
}

export interface TtContent {
  content_id: string;
  content_name: string;
  content_type?: "product";
  quantity?: number;
  price?: number;
}

/** Calls made before the base code has run (e.g. a product page opened straight from an ad) wait for it. */
function whenReady(fn: (ttq: Ttq) => void, tries = 0) {
  if (typeof window === "undefined" || !TIKTOK_PIXEL_ID) return;
  if (window.ttq) return fn(window.ttq);
  if (tries < 25) setTimeout(() => whenReady(fn, tries + 1), 200);
}

export function ttTrack(event: string, props?: { contents?: TtContent[]; value?: number; currency?: "NGN" }, eventId?: string) {
  whenReady((ttq) => {
    try {
      ttq.track(event, props, eventId ? { event_id: eventId } : undefined);
    } catch {
      // Tracking must never break the page.
    }
  });
}

export function ttPage() {
  whenReady((ttq) => {
    try {
      ttq.page();
    } catch {
      // ignore
    }
  });
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Nigerian numbers to E.164 (0803… → +234803…), as TikTok expects before hashing. */
function e164(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (phone.trim().startsWith("+")) return `+${digits}`;
  if (digits.startsWith("234")) return `+${digits}`;
  if (digits.startsWith("0")) return `+234${digits.slice(1)}`;
  return `+${digits}`;
}

/** Hashed email/phone so TikTok can match the visitor to their TikTok account. */
export async function ttIdentify({ email, phone }: { email?: string | null; phone?: string | null }) {
  if (typeof window === "undefined" || !TIKTOK_PIXEL_ID || !crypto?.subtle) return;
  try {
    const data: Record<string, string> = {};
    if (email?.trim()) data.email = await sha256(email.trim().toLowerCase());
    const p = phone ? e164(phone) : null;
    if (p) data.phone_number = await sha256(p);
    if (Object.keys(data).length) whenReady((ttq) => ttq.identify(data));
  } catch {
    // ignore
  }
}
