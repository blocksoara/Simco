import { Property } from '../types.ts';

const LOCAL_CREATED_LISTINGS_KEY = 'homeluxe_my_listing_ids';

export function getLocalCreatedListingIds(): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(LOCAL_CREATED_LISTINGS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function recordLocalCreatedListingId(propertyId: string): void {
  if (typeof window === 'undefined' || !propertyId) return;
  try {
    const ids = getLocalCreatedListingIds();
    ids.add(propertyId);
    localStorage.setItem(LOCAL_CREATED_LISTINGS_KEY, JSON.stringify(Array.from(ids).slice(-100)));
  } catch {
    // Ignore storage errors
  }
}

export function removeLocalCreatedListingId(propertyId: string): void {
  if (typeof window === 'undefined' || !propertyId) return;
  try {
    const ids = getLocalCreatedListingIds();
    if (ids.delete(propertyId)) {
      localStorage.setItem(LOCAL_CREATED_LISTINGS_KEY, JSON.stringify(Array.from(ids)));
    }
  } catch {
    // Ignore storage errors
  }
}

function getDeterministicEmailUid(email: string): string | null {
  try {
    const clean = email.trim().toLowerCase();
    if (!clean) return null;
    return `usr-${btoa(clean).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16)}`;
  } catch {
    return null;
  }
}

/**
 * Single source of truth determining whether a property listing belongs to
 * the currently signed-in user (matching UID, fallback email UID, authorEmail,
 * contact agent.email, or guest listings created on the same browser).
 */
export function isPropertyOwnedByUser(
  property: Property | null | undefined,
  currentUserId?: string | null,
  currentUserEmail?: string | null
): boolean {
  if (!property) return false;
  if (!currentUserId && !currentUserEmail) return false;

  const uid = currentUserId ? String(currentUserId).trim() : '';
  const email = currentUserEmail ? String(currentUserEmail).trim().toLowerCase() : '';

  // 1. Direct UID match
  if (uid && property.authorUid && property.authorUid === uid) {
    return true;
  }

  // 2. Email match (authorEmail or contact agent.email or deterministic fallback UID)
  if (email) {
    if (property.authorEmail && property.authorEmail.trim().toLowerCase() === email) {
      return true;
    }
    if (property.agent?.email && property.agent.email.trim().toLowerCase() === email) {
      return true;
    }
    const legacyUid = getDeterministicEmailUid(email);
    if (legacyUid && property.authorUid && property.authorUid === legacyUid) {
      return true;
    }
  }

  // 3. Unclaimed guest listing created in this browser before signing in
  if (
    (!property.authorUid || property.authorUid === 'advertiser' || property.authorUid.startsWith('guest-')) &&
    getLocalCreatedListingIds().has(property.id)
  ) {
    return true;
  }

  return false;
}
