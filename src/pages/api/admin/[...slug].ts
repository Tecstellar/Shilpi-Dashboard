import type { NextApiRequest, NextApiResponse } from 'next';
import { verifySessionCookie } from '@/lib/adminSession';

const BACKEND_URL = process.env.BACKEND_INTERNAL_URL || 'https://api.shilpiapp.tecstellar.com/api/v1';
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || '';

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '5mb',
    },
  },
};

const ALLOWED_GET_PATHS = new Set([
  'bootstrap',
  'founder-metrics',
  'shops',
  'bookings',
  'incomplete-signups',
  'deleted-users',
  'activity-logs',
  'telemetry',
  'app-bugs',
  'console-users',
  'ad-spend',
  'call-logs',
  'engagement/overview',
  'support/tickets',
]);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = verifySessionCookie(req);
  if (!session) {
    return res.status(401).json({ success: false, message: 'Super Admin authentication required' });
  }
  const { slug } = req.query;
  const segments = Array.isArray(slug) ? slug : [slug || ''];
  const path = segments.join('/');
  const isIdSegment = (val: string) => /^[a-zA-Z0-9_-]{1,64}$/.test(val);

  const isAllowedGet =
    req.method === 'GET' &&
    ((segments.length === 1 && ALLOWED_GET_PATHS.has(segments[0])) ||
      (segments.length === 2 && ALLOWED_GET_PATHS.has(path)) ||
      (segments.length === 3 &&
        segments[0] === 'shops' &&
        isIdSegment(segments[1]) &&
        segments[2] === 'details'));

  const isAllowedPost =
    req.method === 'POST' &&
    ((segments.length === 1 && (segments[0] === 'console-users' || segments[0] === 'call-logs')) ||
      (segments.length === 2 && segments[0] === 'console-users' && segments[1] === 'reset-password') ||
      (segments.length === 2 &&
        segments[0] === 'engagement' &&
        (segments[1] === 'upload' || segments[1] === 'popups' || segments[1] === 'broadcasts')) ||
      (segments.length === 4 &&
        segments[0] === 'support' &&
        segments[1] === 'tickets' &&
        isIdSegment(segments[2]) &&
        segments[3] === 'reply'));

  const isAllowedPut =
    req.method === 'PUT' && segments.length === 1 && segments[0] === 'ad-spend';

  const isAllowedPatch =
    req.method === 'PATCH' &&
    ((segments.length === 2 && (segments[0] === 'app-bugs' || segments[0] === 'shops') && isIdSegment(segments[1])) ||
      (segments.length === 3 &&
        segments[0] === 'shops' &&
        isIdSegment(segments[1]) &&
        segments[2] === 'subscription') ||
      (segments.length === 3 &&
        segments[0] === 'engagement' &&
        segments[1] === 'popups' &&
        isIdSegment(segments[2])) ||
      (segments.length === 4 &&
        segments[0] === 'engagement' &&
        segments[1] === 'broadcasts' &&
        isIdSegment(segments[2]) &&
        segments[3] === 'cancel') ||
      (segments.length === 3 &&
        segments[0] === 'support' &&
        segments[1] === 'tickets' &&
        isIdSegment(segments[2])));

  const isAllowedDelete =
    req.method === 'DELETE' &&
    ((segments.length === 2 &&
      (segments[0] === 'incomplete-signups' || segments[0] === 'shops') &&
      isIdSegment(segments[1])) ||
      (segments.length === 3 &&
        segments[0] === 'engagement' &&
        (segments[1] === 'popups' || segments[1] === 'broadcasts') &&
        isIdSegment(segments[2])));

  if (!isAllowedGet && !isAllowedPost && !isAllowedPut && !isAllowedPatch && !isAllowedDelete) {
    return res.status(403).json({ success: false, message: 'Forbidden admin proxy route or method' });
  }

  let bodyObj = req.body && typeof req.body === 'object' ? { ...req.body } : {};

  // Always enforce authenticated operator identity server-side on mutations
  if (path === 'call-logs' && req.method === 'POST') {
    bodyObj.employeeEmail = session.email;
    bodyObj.employeeName = session.name || session.email;
  } else if ((path === 'engagement/popups' || path === 'engagement/broadcasts') && req.method === 'POST') {
    bodyObj.createdBy = session.email;
  } else if (path.startsWith('support/tickets/') && path.endsWith('/reply') && req.method === 'POST') {
    bodyObj.repliedBy = session.name || session.email;
  } else if (path === 'ad-spend' && req.method === 'PUT') {
    bodyObj.updatedBy = session.email;
  } else if (path === 'console-users/reset-password' && req.method === 'POST') {
    bodyObj.actorEmail = session.email;
    const expectedSuperEmail = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
    if (
      session.email.toLowerCase() === expectedSuperEmail ||
      String(bodyObj.email || '').trim().toLowerCase() === expectedSuperEmail
    ) {
      bodyObj.fallbackHashForSuperAdmin = process.env.SUPERADMIN_PASSWORD_HASH || '';
    }
  }

  const queryEntries = Object.entries(req.query)
    .filter(([k]) => k !== 'slug')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(Array.isArray(v) ? v[0] : v || '')}`);
  const queryStr = queryEntries.length > 0 ? `?${queryEntries.join('&')}` : '';
  const targetUrl = `${BACKEND_URL}/admin/${path}${queryStr}`;

  try {
    const backendRes = await fetch(targetUrl, {
      method: req.method,
      headers: {
        'Content-Type': 'application/json',
        'x-admin-api-key': ADMIN_API_KEY,
      },
      body: ['POST', 'PUT', 'PATCH'].includes(req.method || '') ? JSON.stringify(bodyObj) : undefined,
    });

    const data = await backendRes.json();
    return res.status(backendRes.status).json(data);
  } catch (error) {
    console.error(`Proxy error for ${targetUrl}:`, error);
    return res.status(502).json({
      success: false,
      message: 'Failed to communicate with Shilpi Backend service',
    });
  }
}
