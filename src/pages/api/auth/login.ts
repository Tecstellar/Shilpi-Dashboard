import type { NextApiRequest, NextApiResponse } from 'next';
import {
  verifySuperAdminCredentials,
  createSessionToken,
  buildSessionCookieHeader,
  AdminSessionUser,
} from '@/lib/adminSession';

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || 'https://api.shilpiapp.tecstellar.com/api/v1';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    '127.0.0.1';

  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (entry && entry.resetAt > now && entry.count >= 10) {
    return res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please wait 15 minutes and try again.',
    });
  }

  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  let authenticatedUser: AdminSessionUser | null = null;

  // 1. Check persisted AWS RDS console users first (supports added users + reset passwords)
  try {
    const dbAuthRes = await fetch(`${BACKEND_URL}/admin/console-auth/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-api-key': ADMIN_API_KEY,
      },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });

    if (dbAuthRes.ok) {
      const json = await dbAuthRes.json();
      if (json?.user) {
        authenticatedUser = {
          email: json.user.email,
          name: json.user.name,
          role: json.user.role,
          accessLevel: json.user.accessLevel || 'Full Access',
          permissions: Array.isArray(json.user.permissions) ? json.user.permissions : [],
        };
      }
    } else if (dbAuthRes.status === 404) {
      // 2. Fallback to .env.local Super Admin bootstrap credentials if not overridden in DB
      if (verifySuperAdminCredentials(normalizedEmail, password)) {
        authenticatedUser = {
          email: normalizedEmail,
          name: 'Super Admin',
          role: 'Super Admin',
          accessLevel: 'Full Access',
          permissions: [],
        };
      }
    }
  } catch {
    if (verifySuperAdminCredentials(normalizedEmail, password)) {
      authenticatedUser = {
        email: normalizedEmail,
        name: 'Super Admin',
        role: 'Super Admin',
        accessLevel: 'Full Access',
        permissions: [],
      };
    }
  }

  if (!authenticatedUser) {
    if (!entry || entry.resetAt <= now) {
      loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    } else {
      entry.count += 1;
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  loginAttempts.delete(ip);

  try {
    const token = createSessionToken(authenticatedUser);
    res.setHeader('Set-Cookie', buildSessionCookieHeader(token));
    return res.status(200).json({
      success: true,
      user: authenticatedUser,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Authentication service is not configured.',
    });
  }
}
