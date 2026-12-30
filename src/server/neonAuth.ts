import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

const SESSION_HOURS = 12;
const PASSWORD_MIN_LENGTH = 12;

type Account = {
  id: string;
  email: string;
  display_name: string;
  role: 'super_admin' | 'admin' | 'department_head' | 'staff';
  department: string | null;
  section: string | null;
  password_hash: string;
  password_salt: string;
  active: boolean;
  must_change_password: boolean;
};

function getSql() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error('DATABASE_URL is not configured for the Neon migration environment.');
  return neon(url);
}

function hashToken(token: string) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function verifyPassword(password: string, storedHash: string, salt: string) {
  try {
    const actual = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    return expected.length === actual.length && crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function readBearer(req: any): string {
  const header = String(req.headers?.authorization || '');
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
}

function safeAccount(account: Account) {
  return {
    id: account.id,
    email: account.email,
    displayName: account.display_name,
    role: account.role,
    department: account.department,
    section: account.section,
    mustChangePassword: account.must_change_password,
  };
}

function respond(res: any, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

async function parseBody(req: any) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return new Promise<any>((resolve) => {
    let raw = '';
    req.on('data', (chunk: any) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

export async function handleNeonAuth(req: any, res: any) {
  try {
    const sql = getSql();
    const method = String(req.method || 'GET').toUpperCase();
    const url = new URL(req.url || '/', 'https://west-mun.vercel.app');
    const action = url.searchParams.get('action') || 'session';

    if (action === 'bootstrap' && method === 'POST') {
      const body = await parseBody(req);
      const suppliedSecret = String(body.bootstrapSecret || '');
      const expectedSecret = process.env.NEON_BOOTSTRAP_SECRET || '';
      if (!expectedSecret || suppliedSecret.length < 32 ||
          !crypto.timingSafeEqual(Buffer.from(suppliedSecret), Buffer.from(expectedSecret))) {
        return respond(res, 403, { success: false, error: 'Bootstrap authorization failed.' });
      }
      const existing = await sql`SELECT count(*)::int AS count FROM public.wm_accounts WHERE role = 'super_admin'`;
      if (Number(existing[0]?.count || 0) > 0) {
        return respond(res, 409, { success: false, error: 'Initial administrator has already been provisioned.' });
      }
      const email = String(body.email || '').trim().toLowerCase();
      const displayName = String(body.displayName || '').trim();
      const password = String(body.password || '');
      if (!email || !displayName || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) ||
          displayName.length > 120 || password.length < PASSWORD_MIN_LENGTH || password.length > 1024) {
        return respond(res, 400, { success: false, error: 'Provide a valid email, display name, and password of at least 12 characters.' });
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
      const created = await sql`INSERT INTO public.wm_accounts
        (email, display_name, role, password_hash, password_salt, active, must_change_password)
        VALUES (${email}, ${displayName}, 'super_admin', ${passwordHash}, ${salt}, true, false)
        RETURNING id, email, display_name, role, department, section, must_change_password`;
      return respond(res, 201, { success: true, account: safeAccount(created[0] as Account) });
    }

    if (action === 'login' && method === 'POST') {
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!email || !password || email.length > 254 || password.length > 1024) {
        return respond(res, 400, { success: false, error: 'A valid email and password are required.' });
      }

      const rows = await sql`SELECT id, email, display_name, role, department, section, password_hash, password_salt, active, must_change_password
        FROM public.wm_accounts WHERE lower(email) = ${email} LIMIT 1`;
      const account = rows[0] as Account | undefined;
      // Keep the response identical for unknown, disabled, and incorrect-password accounts.
      if (!account || !account.active || !verifyPassword(password, account.password_hash, account.password_salt)) {
        return respond(res, 401, { success: false, error: 'Email or password is incorrect.' });
      }

      const token = crypto.randomBytes(32).toString('base64url');
      const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000).toISOString();
      await sql`INSERT INTO public.wm_auth_sessions (account_id, token_hash, expires_at)
        VALUES (${account.id}::uuid, ${hashToken(token)}, ${expiresAt}::timestamptz)`;
      await sql`UPDATE public.wm_accounts SET last_login_at = now(), updated_at = now() WHERE id = ${account.id}::uuid`;

      return respond(res, 200, { success: true, data: { token, expiresAt, account: safeAccount(account) } });
    }

    const token = readBearer(req);
    if (!token || token.length > 256) {
      return respond(res, 401, { success: false, authorized: false, error: 'Authentication required.' });
    }
    const tokenHash = hashToken(token);

    if (action === 'logout' && method === 'POST') {
      await sql`UPDATE public.wm_auth_sessions SET revoked_at = now()
        WHERE token_hash = ${tokenHash} AND revoked_at IS NULL`;
      return respond(res, 200, { success: true });
    }

    if (action === 'session' && method === 'GET') {
      const rows = await sql`SELECT a.id, a.email, a.display_name, a.role, a.department, a.section,
          a.password_hash, a.password_salt, a.active, a.must_change_password
        FROM public.wm_auth_sessions s
        JOIN public.wm_accounts a ON a.id = s.account_id
        WHERE s.token_hash = ${tokenHash}
          AND s.revoked_at IS NULL
          AND s.expires_at > now()
          AND a.active = true
        LIMIT 1`;
      const account = rows[0] as Account | undefined;
      if (!account) return respond(res, 401, { success: false, authorized: false, error: 'Session expired. Sign in again.' });
      return respond(res, 200, { success: true, authorized: true, account: safeAccount(account) });
    }

    return respond(res, 405, { success: false, error: 'Method not allowed.' });
  } catch (error) {
    console.error('[Neon Auth]', error);
    return respond(res, 503, {
      success: false,
      error: 'Neon authentication is temporarily unavailable. Check the server database configuration.',
    });
  }
}
