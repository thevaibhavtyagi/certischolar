import crypto from 'node:crypto';
import { UserRole } from '@certischolar/shared';

// Non-ambiguous character sets (exclude I, O, l, o, 0, 1 for human readability)
const UPPERCASE_POOL = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE_POOL = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS_POOL = '23456789';
const SYMBOLS_POOL = '!@#$%^&*-_=+?';
const ALL_PASSWORD_CHARS = `${UPPERCASE_POOL}${LOWERCASE_POOL}${DIGITS_POOL}${SYMBOLS_POOL}`;

const INVITE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates an unbiased cryptographically strong random password meeting
 * institutional complexity requirements (guaranteed upper, lower, digit, symbol).
 */
export function generateStrongPassword(length = 20): string {
  const safeLength = Math.min(64, Math.max(12, Math.floor(length)));
  const chars: string[] = [];

  // Guarantee minimum 3 characters from each character class
  const requiredPools = [UPPERCASE_POOL, LOWERCASE_POOL, DIGITS_POOL, SYMBOLS_POOL];
  for (const pool of requiredPools) {
    for (let i = 0; i < 3; i += 1) {
      chars.push(pool[crypto.randomInt(pool.length)]!);
    }
  }

  // Fill remainder using combined pool
  while (chars.length < safeLength) {
    chars.push(ALL_PASSWORD_CHARS[crypto.randomInt(ALL_PASSWORD_CHARS.length)]!);
  }

  // Unbiased Fisher-Yates shuffle via crypto.randomInt
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    const tmp = chars[i]!;
    chars[i] = chars[j]!;
    chars[j] = tmp;
  }

  return chars.join('');
}

/**
 * Generates a high-entropy (60-bit) institutional invitation code formatted cleanly
 * with non-ambiguous base32 characters: INV-{PREFIX}-{XXXX}-{XXXX}-{XXXX}.
 */
export function generateInviteCode(role: UserRole): string {
  const prefix =
    role === UserRole.VERIFICATION_OFFICER
      ? 'VO'
      : role === UserRole.SCHOLARSHIP_OFFICER
        ? 'SO'
        : 'AD';

  const pickBlock = (size: number): string => {
    let out = '';
    for (let i = 0; i < size; i += 1) {
      out += INVITE_ALPHABET[crypto.randomInt(INVITE_ALPHABET.length)]!;
    }
    return out;
  };

  return `INV-${prefix}-${pickBlock(4)}-${pickBlock(4)}-${pickBlock(4)}`;
}
