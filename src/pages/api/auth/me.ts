import type { NextApiRequest, NextApiResponse } from 'next';
import { verifySessionCookie } from '@/lib/adminSession';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ authenticated: false });
  }

  const session = verifySessionCookie(req);
  if (!session) {
    return res.status(401).json({ authenticated: false });
  }

  return res.status(200).json({
    authenticated: true,
    user: session,
  });
}
