const UPPERCASE_POOL = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE_POOL = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS_POOL = '23456789';
const SYMBOLS_POOL = '!@#$%^&*-_=+?';
const ALL_PASSWORD_CHARS = `${UPPERCASE_POOL}${LOWERCASE_POOL}${DIGITS_POOL}${SYMBOLS_POOL}`;

/**
 * Generates an unbiased index in [0, maxExclusive) using Web Crypto rejection sampling.
 */
function cryptoRandomIndex(maxExclusive: number): number {
  if (typeof window === 'undefined' || !window.crypto?.getRandomValues) {
    throw new Error('Cryptographically secure random generator is unavailable in this environment.');
  }
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  while (true) {
    window.crypto.getRandomValues(buf);
    const val = buf[0]!;
    if (val < limit) {
      return val % maxExclusive;
    }
  }
}

/**
 * Generates a cryptographically strong, unambiguous password meeting institutional
 * complexity rules (minimum 3 chars each from upper, lower, digits, symbols).
 */
export function generateBrowserStrongPassword(length = 20): string {
  const safeLength = Math.min(64, Math.max(12, Math.floor(length)));
  const chars: string[] = [];

  const requiredPools = [UPPERCASE_POOL, LOWERCASE_POOL, DIGITS_POOL, SYMBOLS_POOL];
  for (const pool of requiredPools) {
    for (let i = 0; i < 3; i += 1) {
      chars.push(pool[cryptoRandomIndex(pool.length)]!);
    }
  }

  while (chars.length < safeLength) {
    chars.push(ALL_PASSWORD_CHARS[cryptoRandomIndex(ALL_PASSWORD_CHARS.length)]!);
  }

  // Unbiased Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = cryptoRandomIndex(i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }

  return chars.join('');
}

export function scorePasswordStrength(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 14) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.max(1, score);
}

export function formatRoleDisplayName(role?: string): string {
  if (!role) return 'Staff';
  return role
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
