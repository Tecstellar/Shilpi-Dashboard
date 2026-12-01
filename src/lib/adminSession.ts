import crypto from 'crypto';
import type { NextApiRequest } from 'next';

export const SESSION_COOKIE_NAME = 'shilpi_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24; // 24 hours

export interface AdminSessionUser {
  email: string;
  name: string;
  role: string;
  accessLevel: 'Full Access' | 'Partial Access' | 'Restricted Access';
  permissions: string[];
}

function getSessionSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || '';
}

export function verifySuperAdminCredentials(email: string, password: string): boolean {
  const expectedEmail = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
  const storedHash = process.env.SUPERADMIN_PASSWORD_HASH || '';

  if (!expectedEmail || !storedHash || !storedHash.includes(':')) {
    return false;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailBufA = Buffer.from(normalizedEmail, 'utf8');
  const emailBufB = Buffer.from(expectedEmail, 'utf8');
  const emailMatches =
    emailBufA.length === emailBufB.length && crypto.timingSafeEqual(emailBufA, emailBufB);

  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const passwordMatches =
    derived.length === expectedBuf.length && crypto.timingSafeEqual(derived, expectedBuf);

  return emailMatches && passwordMatches;
}

export function createSessionToken(user: AdminSessionUser): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error('ADMIN_SESSION_SECRET is not configured');
  }

  const payload = {
    email: user.email,
    name: user.name,
    role: user.role,
    accessLevel: user.accessLevel,
    permissions: user.permissions,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionCookie(req: NextApiRequest): AdminSessionUser | null {
  const secret = getSessionSecret();
  if (!secret) return null;

  const cookieHeader = req.headers.cookie || '';
  const cookies = cookieHeader.split(';').map((c) => c.trim());
  const match = cookies.find((c) => c.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (!match) return null;

  const token = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed?.email || !parsed?.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return {
      email: parsed.email,
      name: parsed.name || parsed.email,
      role: parsed.role || 'superadmin',
      accessLevel: parsed.accessLevel || 'Full Access',
      permissions: Array.isArray(parsed.permissions) ? parsed.permissions : [],
    };
  } catch {
    return null;
  }
}

export function buildSessionCookieHeader(token: string, clear = false): string {
  const isProd = process.env.NODE_ENV === 'production';
  const parts = [
    `${SESSION_COOKIE_NAME}=${clear ? '' : encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    clear ? 'Max-Age=0' : `Max-Age=${SESSION_TTL_SECONDS}`,
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}
