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
      const suppliedBuffer = Buffer.from(suppliedSecret);
      const expectedBuffer = Buffer.from(expectedSecret);
      if (!expectedSecret || suppliedBuffer.length !== expectedBuffer.length ||
          suppliedBuffer.length < 32 || !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)) {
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

    if (action === 'public-table' && method === 'GET') {
      const table = url.searchParams.get('table') || '';
      const publicQueries: Record<string, () => Promise<any[]>> = {
        announcements: () => sql`SELECT * FROM public.announcements`,
        committees: () => sql`SELECT * FROM public.committees`,
        documents: () => sql`SELECT * FROM public.documents`,
        faq: () => sql`SELECT * FROM public.faq`,
        schedule_days: () => sql`SELECT * FROM public.schedule_days`,
        schedule_sessions: () => sql`SELECT * FROM public.schedule_sessions`,
        secretariat: () => sql`SELECT * FROM public.secretariat`,
        sponsors: () => sql`SELECT * FROM public.sponsors`,
      };
      const query = publicQueries[table];
      if (!query) return respond(res, 400, { success: false, error: 'This table is not publicly readable.' });
      const rows = await query();
      return respond(res, 200, { success: true, rows });
    }

    if (action === 'public-settings' && method === 'GET') {
      const rows = await sql`SELECT key, value FROM public.settings`;
      return respond(res, 200, { success: true, rows });
    }

    if (action === 'public-registration' && method === 'POST') {
      const body = await parseBody(req);
      const clean = (value: unknown, max: number) =>
        typeof value === 'string'
          ? value.trim().replace(/[\\u0000-\\u001F\\u007F]/g, '').slice(0, max)
          : '';
      const fullName = clean(body.fullName, 100);
      const email = clean(body.email, 120).toLowerCase();
      const institution = clean(body.institution, 150);
      const tier = String(body.tier || 'regular');
      const delegationType = String(body.delegationType || 'single_delegate');
      const consentVersion = clean(body.consentVersion, 40);
      if (fullName.length < 2 || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,64}$/.test(email) ||
          institution.length < 2 || !['early_bird', 'regular'].includes(tier) ||
          !['single_delegate', 'school_delegation'].includes(delegationType) ||
          body.ageConfirmed !== true || consentVersion.length < 1) {
        return respond(res, 400, { success: false, error: 'Please check your details, age confirmation, and consent.' });
      }
      const existing = await sql`SELECT id FROM public.delegates WHERE lower(email) = ${email} LIMIT 1`;
      if (existing.length) return respond(res, 409, { success: false, error: 'A delegate registration already exists for this email address.' });
      const forwarded = String(req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || 'unknown').split(',')[0].trim();
      const identity = crypto.createHash('sha256')
        .update(`${forwarded}| ${email} | ${process.env.RATE_LIMIT_SECRET || 'westmun-public'}`)
        .digest('hex');
      const limits = await sql`INSERT INTO public.wm_public_rate_limits (scope, identifier_hash, window_started_at, request_count)
        VALUES ('delegate', ${identity}, now(), 1)
        ON CONFLICT (scope, identifier_hash) DO UPDATE SET
          request_count = CASE WHEN public.wm_public_rate_limits.window_started_at < now() - interval '1 hour'
            THEN 1 ELSE public.wm_public_rate_limits.request_count + 1 END,
          window_started_at = CASE WHEN public.wm_public_rate_limits.window_started_at < now() - interval '1 hour'
            THEN now() ELSE public.wm_public_rate_limits.window_started_at END
        RETURNING request_count`;
      if (Number(limits[0]?.request_count || 0) > 3) {
        return respond(res, 429, { success: false, error: 'Too many registration attempts. Please wait before trying again.' });
      }
      const rows = await sql`INSERT INTO public.delegates
        (full_name, email, institution, tier, delegation_type, age_confirmed, consent_version)
        VALUES (${fullName}, ${email}, ${institution}, ${tier}, ${delegationType}, true, ${consentVersion})
        RETURNING id, full_name, email, institution, tier, delegation_type, status, created_at`;
      return respond(res, 201, { success: true, message: 'Your registration has been received.', data: rows[0] });
    }

    if (action === 'public-team-registration' && method === 'POST') {
      const body = await parseBody(req);
      const clean = (value: unknown, max: number) =>
        typeof value === 'string'
          ? value.trim().replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\u007F]/g, '').slice(0, max)
          : '';
      const fullName = clean(body.full_name || body.fullName, 100);
      const email = clean(body.email, 120).toLowerCase();
      const phone = clean(body.phone, 40);
      const institution = clean(body.institution, 150);
      const team = clean(body.team, 30).toLowerCase();
      const section = clean(body.section, 80);
      const experience = clean(body.experience, 5000);
      const statement = clean(body.statement, 5000);
      const consentVersion = clean(body.consent_version || body.consentVersion, 40);
      const countWords = (value: unknown) => clean(value, 10000).split(/\\s+/).filter(Boolean).length;
      if (fullName.length < 2 || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,64}$/.test(email) ||
          institution.length < 2 || !['security', 'media', 'media_press', 'volunteer', 'volunteers'].includes(team) ||
          !['male', 'female'].includes(section) || body.age_confirmed !== true || !consentVersion) {
        return respond(res, 400, { success: false, error: 'Please check your application details, age confirmation, and consent.' });
      }
      if (team === 'security') {
        const requirements = [
          ['security_emergency_steps', 80],
          ['security_teamwork', 50],
          ['security_motivation', 50],
          ['security_handling_harassment', 50],
        ] as const;
        for (const [field, minimum] of requirements) {
          if (countWords(body[field]) < minimum) {
            return respond(res, 400, { success: false, error: `The ${field.replace(/_/g, ' ')} response must contain at least ${minimum} words.` });
          }
        }
      }
      const windows = await sql`SELECT is_open FROM public.wm_registration_windows WHERE team = ${team} LIMIT 1`;
      if (!windows.length || windows[0].is_open !== true) {
        return respond(res, 403, { success: false, error: `Registration for the ${team.toUpperCase()} team is currently closed.` });
      }
      const existing = await sql`SELECT id FROM public.team_registrations WHERE lower(email) = ${email} AND lower(team) = ${team} LIMIT 1`;
      if (existing.length) {
        return respond(res, 409, { success: false, error: `This email address has already submitted an application for the ${team.toUpperCase()} team.` });
      }
      const forwarded = String(req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || 'unknown').split(',')[0].trim();
      const identity = crypto.createHash('sha256')
        .update(`${forwarded}| ${email} | ${process.env.RATE_LIMIT_SECRET || 'westmun-public'}`)
        .digest('hex');
      const limits = await sql`INSERT INTO public.wm_public_rate_limits (scope, identifier_hash, window_started_at, request_count)
        VALUES ('team', ${identity}, now(), 1)
        ON CONFLICT (scope, identifier_hash) DO UPDATE SET
          request_count = CASE WHEN public.wm_public_rate_limits.window_started_at < now() - interval '1 hour'
            THEN 1 ELSE public.wm_public_rate_limits.request_count + 1 END,
          window_started_at = CASE WHEN public.wm_public_rate_limits.window_started_at < now() - interval '1 hour'
            THEN now() ELSE public.wm_public_rate_limits.window_started_at END
        RETURNING request_count`;
      if (Number(limits[0]?.request_count || 0) > 3) {
        return respond(res, 429, { success: false, error: 'Too many application attempts. Please wait before trying again.' });
      }
      const rows = await sql`INSERT INTO public.team_registrations
        (full_name, email, phone, institution, team, section, experience, statement, age_confirmed, consent_version)
        VALUES (${fullName}, ${email}, ${phone}, ${institution}, ${team}, ${section}, ${experience}, ${statement}, true, ${consentVersion})
        RETURNING id, full_name, email, team, section, status, created_at`;
      return respond(res, 201, { success: true, message: 'Your application has been received.', data: rows[0] });
    }

    if (action === 'public-inquiry' && method === 'POST') {
      const body = await parseBody(req);
      const clean = (value: unknown, max: number) =>
        typeof value === 'string'
          ? value.trim().replace(/[\\u0000-\\u001F\\u007F]/g, '').slice(0, max)
          : '';
      const name = clean(body.name, 100);
      const email = clean(body.email, 120).toLowerCase();
      const subject = clean(body.subject, 150);
      const message = clean(body.message, 3000);
      const consentVersion = clean(body.consentVersion, 80);
      if (name.length < 2 || !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,64}$/.test(email) ||
          subject.length < 3 || message.length < 10 || !consentVersion) {
        return respond(res, 400, { success: false, error: 'Please check your name, email, subject, message, and consent.' });
      }
      const forwarded = String(req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || 'unknown').split(',')[0].trim();
      const identity = crypto.createHash('sha256')
        .update(`${forwarded}| ${email} | ${process.env.RATE_LIMIT_SECRET || 'westmun-public'}`)
        .digest('hex');
      const limits = await sql`INSERT INTO public.wm_public_rate_limits (scope, identifier_hash, window_started_at, request_count)
        VALUES ('inquiry', ${identity}, now(), 1)
        ON CONFLICT (scope, identifier_hash) DO UPDATE SET
          request_count = CASE WHEN public.wm_public_rate_limits.window_started_at < now() - interval '1 hour'
            THEN 1 ELSE public.wm_public_rate_limits.request_count + 1 END,
          window_started_at = CASE WHEN public.wm_public_rate_limits.window_started_at < now() - interval '1 hour'
            THEN now() ELSE public.wm_public_rate_limits.window_started_at END
        RETURNING request_count`;
      if (Number(limits[0]?.request_count || 0) > 5) {
        return respond(res, 429, { success: false, error: 'Too many inquiries. Please wait before sending another message.' });
      }
      const rows = await sql`INSERT INTO public.inquiries (name, email, subject, message, consent_version)
        VALUES (${name}, ${email}, ${subject}, ${message}, ${consentVersion})
        RETURNING id, created_at`;
      return respond(res, 201, {
        success: true,
        message: 'Your inquiry has been sent to the Secretariat.',
        data: rows[0],
      });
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

    const authenticatedRows = await sql`SELECT a.id, a.email, a.display_name, a.role, a.department, a.section,
        a.password_hash, a.password_salt, a.active, a.must_change_password
      FROM public.wm_auth_sessions s
      JOIN public.wm_accounts a ON a.id = s.account_id
      WHERE s.token_hash = ${tokenHash} AND s.revoked_at IS NULL
        AND s.expires_at > now() AND a.active = true LIMIT 1`;
    const authenticated = authenticatedRows[0] as Account | undefined;

    if (action === 'application-update' && method === 'POST') {
      if (!authenticated || !['admin', 'super_admin'].includes(authenticated.role)) {
        return respond(res, 403, { success: false, error: 'Administrator permissions are required.' });
      }
      const body = await parseBody(req);
      const id = String(body.id || '');
      const type = String(body.type || '');
      const status = String(body.status || '');
      const notes = String(body.adminNotes || '').trim().slice(0, 5000);
      const table = type === 'delegate' ? 'delegates' : type === 'team' ? 'team_registrations' : '';
      const allowedStatuses = type === 'delegate'
        ? ['received', 'under_review', 'accepted', 'waitlisted', 'rejected', 'withdrawn']
        : ['received', 'under_review', 'accepted', 'waitlisted', 'rejected'];
      if (!table || !/^[0-9a-f-]{36}$/i.test(id) || !allowedStatuses.includes(status)) {
        return respond(res, 400, { success: false, error: 'Invalid application update.' });
      }
      const query = (sql as any).query;
      if (typeof query !== 'function') throw new Error('Neon parameterized query support is unavailable.');
      const updated = await query.call(sql,
        `UPDATE public."${table}" SET status = $1, admin_notes = $2 WHERE id = $3::uuid RETURNING id, status, admin_notes`,
        [status, notes, id],
      );
      if (!updated?.length) return respond(res, 404, { success: false, error: 'Application not found.' });
      let decisionSyncError = false;
      if (type === 'team' && ['accepted', 'rejected'].includes(status)) {
        try {
          await sql`UPDATE public.wm_staffing_decisions SET
            admin_decision = ${status === 'accepted' ? 'approved' : 'rejected'},
            admin_notes = ${notes}, admin_user_id = ${authenticated.id}::uuid,
            admin_reviewed_at = now(), updated_at = now()
            WHERE registration_id = ${id}::uuid`;
        } catch (error) {
          console.error('[Neon application decision sync]', error);
          decisionSyncError = true;
        }
      }
      return respond(res, 200, { success: true, application: updated[0], decisionSyncError });
    }

    if (action === 'admin-table' && ['GET', 'PATCH', 'DELETE'].includes(method)) {
      if (!authenticated || !['admin', 'super_admin'].includes(authenticated.role)) {
        return respond(res, 403, { success: false, error: 'Administrator permissions are required.' });
      }
      const schemas: Record<string, string[]> = {
        inquiries: ['status', 'admin_notes'],
        delegates: ['status', 'admin_notes', 'payment_status', 'fee_amount'],
        team_registrations: ['status', 'admin_notes', 'admin_finalized_at', 'admin_finalized_by'],
        wm_staffing_decisions: ['admin_decision', 'admin_notes', 'admin_user_id', 'admin_reviewed_at', 'updated_at'],
      };
      const table = url.searchParams.get('table') || '';
      const columns = schemas[table];
      if (!columns) return respond(res, 400, { success: false, error: 'Unsupported administrative table.' });
      const query = (sql as any).query;
      if (typeof query !== 'function') throw new Error('Neon parameterized query support is unavailable.');
      if (method === 'GET') {
        const rows = await query.call(sql, `SELECT * FROM public."${table}" ORDER BY created_at DESC NULLS LAST`, []);
        return respond(res, 200, { success: true, rows });
      }
      const body = await parseBody(req);
      const id = String(body.id || url.searchParams.get('id') || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond(res, 400, { success: false, error: 'A valid record ID is required.' });
      if (method === 'PATCH') {
        const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
        const entries = Object.entries(payload).filter(([key, value]) =>
          columns.includes(key) && value !== undefined
        );
        if (!entries.length) return respond(res, 400, { success: false, error: 'No valid record fields were provided.' });
        const sets = entries.map(([key], index) => `"${key}" = ${index + 1}`).join(', ');
        const values = entries.map(([, value]) => value);
        values.push(id);
        const rows = await query.call(sql, `UPDATE public."${table}" SET ${sets} WHERE id = ${values.length}::uuid RETURNING id`, values);
        if (!rows?.length) return respond(res, 404, { success: false, error: 'Record not found.' });
        return respond(res, 200, { success: true, row: rows[0] });
      }
      if (table !== 'inquiries' && authenticated.role !== 'super_admin') {
        return respond(res, 403, { success: false, error: 'Only a super administrator can delete applications.' });
      }
      const rows = await query.call(sql, `DELETE FROM public."${table}" WHERE id = $1::uuid RETURNING id`, [id]);
      if (!rows?.length) return respond(res, 404, { success: false, error: 'Record not found.' });
      return respond(res, 200, { success: true, row: rows[0] });
    }

    if (action === 'cms-table' && ['GET', 'POST', 'PATCH', 'DELETE'].includes(method)) {
      if (!authenticated || !['admin', 'super_admin'].includes(authenticated.role)) {
        return respond(res, 403, { success: false, error: 'Administrator permissions are required.' });
      }
      const schemas: Record<string, string[]> = {
        announcements: ['title', 'body', 'published_at', 'pinned', 'published', 'sort_order'],
        secretariat: ['role', 'name', 'department', 'bio', 'image_url', 'image_position', 'confirmed', 'published', 'sort_order'],
        committees: ['name', 'type', 'topic', 'chair', 'level', 'description', 'published', 'sort_order'],
        schedule_days: ['title', 'date_text', 'published', 'sort_order'],
        schedule_sessions: ['day_id', 'title', 'time_text', 'location', 'description', 'published', 'sort_order'],
        faq: ['question', 'answer', 'published', 'sort_order'],
        documents: ['title', 'category', 'description', 'file_url', 'published', 'sort_order'],
        sponsors: ['name', 'tier', 'logo_url', 'website_url', 'description', 'published', 'sort_order'],
      };
      const table = url.searchParams.get('table') || '';
      const columns = schemas[table];
      if (!columns) return respond(res, 400, { success: false, error: 'Unsupported CMS table.' });
      const query = (sql as any).query;
      if (typeof query !== 'function') throw new Error('Neon parameterized query support is unavailable.');
      if (method === 'GET') {
        const rows = await query.call(sql, `SELECT * FROM public."${table}" ORDER BY created_at DESC NULLS LAST`, []);
        return respond(res, 200, { success: true, rows });
      }
      const body = await parseBody(req);
      if (method === 'POST') {
        const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
        const entries = Object.entries(payload).filter(([key, value]) =>
          columns.includes(key) && value !== undefined && value !== null
        );
        if (!entries.length) return respond(res, 400, { success: false, error: 'No valid CMS fields were provided.' });
        const names = entries.map(([key]) => `"${key}"`).join(', ');
        const placeholders = entries.map((_, index) => `${index + 1}`).join(', ');
        const values = entries.map(([, value]) => value);
        const rows = await query.call(sql, `INSERT INTO public."${table}" (${names}) VALUES (${placeholders}) RETURNING *`, values);
        return respond(res, 201, { success: true, row: rows?.[0] || null });
      }
      const id = String(body.id || url.searchParams.get('id') || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond(res, 400, { success: false, error: 'A valid row ID is required.' });
      if (method === 'PATCH') {
        const payload = body.payload && typeof body.payload === 'object' ? body.payload : {};
        const entries = Object.entries(payload).filter(([key, value]) =>
          columns.includes(key) && value !== undefined
        );
        if (!entries.length) return respond(res, 400, { success: false, error: 'No valid CMS fields were provided.' });
        const sets = entries.map(([key], index) => `"${key}" = ${index + 1}`).join(', ');
        const values = entries.map(([, value]) => value);
        values.push(id);
        const rows = await query.call(sql, `UPDATE public."${table}" SET ${sets} WHERE id = ${values.length}::uuid RETURNING id`, values);
        if (!rows?.length) return respond(res, 404, { success: false, error: 'CMS record not found.' });
        return respond(res, 200, { success: true, row: rows[0] });
      }
      const rows = await query.call(sql, `DELETE FROM public."${table}" WHERE id = $1::uuid RETURNING id`, [id]);
      if (!rows?.length) return respond(res, 404, { success: false, error: 'CMS record not found.' });
      return respond(res, 200, { success: true, row: rows[0] });
    }

    if (action === 'dashboard-data' && method === 'GET') {
      if (!authenticated || !['admin', 'super_admin'].includes(authenticated.role)) {
        return respond(res, 403, { success: false, error: 'Administrator permissions are required.' });
      }
      const [delegates, teams, settings] = await Promise.all([
        sql`SELECT * FROM public.delegates ORDER BY created_at DESC`,
        sql`SELECT * FROM public.team_registrations ORDER BY created_at DESC`,
        sql`SELECT * FROM public.settings`,
      ]);
      return respond(res, 200, { success: true, data: { delegates, teamRegistrations: teams, settings } });
    }

    if (action === 'settings-bulk' && method === 'POST') {
      if (!authenticated || !['admin', 'super_admin'].includes(authenticated.role)) {
        return respond(res, 403, { success: false, error: 'Administrator permissions are required.' });
      }
      const body = await parseBody(req);
      const settings = Array.isArray(body.settings) ? body.settings : [];
      if (settings.length < 1 || settings.length > 300 ||
          settings.some((item: any) => !item || typeof item.key !== 'string' ||
            !item.key.trim() || item.key.length > 160 ||
            String(item.value ?? '').length > 20000)) {
        return respond(res, 400, { success: false, error: 'Invalid settings payload.' });
      }
      for (const item of settings) {
        const key = item.key.trim();
        const value = String(item.value ?? '');
        await sql`INSERT INTO public.settings (key, value) VALUES (${key}, ${value})
          ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
      }
      return respond(res, 200, { success: true, saved: settings.length });
    }

    if (action === 'setting' && method === 'POST') {
      if (!authenticated || !['admin', 'super_admin'].includes(authenticated.role)) {
        return respond(res, 403, { success: false, error: 'Administrator permissions are required.' });
      }
      const body = await parseBody(req);
      const key = String(body.key || '').trim();
      const value = String(body.value ?? '');
      if (!key || key.length > 160 || value.length > 20000) {
        return respond(res, 400, { success: false, error: 'Invalid setting key or value.' });
      }
      await sql`INSERT INTO public.settings (key, value) VALUES (${key}, ${value})
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`;
      return respond(res, 200, { success: true });
    }

    if (action === 'heads' && method === 'GET') {
      if (!authenticated || authenticated.role !== 'super_admin') {
        return respond(res, 403, { success: false, error: 'Super administrator permissions are required.' });
      }
      const rows = await sql`SELECT dh.user_id, dh.user_id AS id, dh.department, dh.section,
          dh.active, dh.created_at, dh.email, dh.head_name, dh.updated_at,
          a.role, a.last_login_at
        FROM public.department_heads dh
        LEFT JOIN public.wm_accounts a ON a.id = dh.user_id
        ORDER BY dh.department, dh.section NULLS FIRST, dh.head_name`;
      return respond(res, 200, { success: true, heads: rows });
    }

    if (action === 'accounts' && method === 'GET') {
      if (!authenticated || authenticated.role !== 'super_admin') {
        return respond(res, 403, { success: false, error: 'Super administrator permissions are required.' });
      }
      const rows = await sql`SELECT id, email, display_name, role, department, section, active,
          must_change_password, created_at, last_login_at
        FROM public.wm_accounts ORDER BY created_at DESC`;
      return respond(res, 200, { success: true, accounts: rows });
    }

    if (action === 'accounts' && method === 'POST') {
      if (!authenticated || authenticated.role !== 'super_admin') {
        return respond(res, 403, { success: false, error: 'Super administrator permissions are required.' });
      }
      const body = await parseBody(req);
      const email = String(body.email || '').trim().toLowerCase();
      const displayName = String(body.displayName || '').trim();
      const role = String(body.role || '');
      const department = body.department ? String(body.department) : null;
      const section = body.section ? String(body.section) : null;
      const password = String(body.password || '');
      const validDepartments = ['design', 'marketing', 'media_press', 'security', 'volunteers', 'pr', 'hr', 'logistics', 'it', 'ceremonies', 'dcc'];
      const genderSeparated = ['media_press', 'security', 'volunteers'].includes(department || '');
      const validHeadAssignment = role !== 'department_head' ||
        (Boolean(department) && validDepartments.includes(department || '') &&
          (genderSeparated ? ['male', 'female'].includes(section || '') : section === null));
      if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) ||
          !displayName || displayName.length > 120 ||
          !['admin', 'department_head', 'staff'].includes(role) ||
          password.length < PASSWORD_MIN_LENGTH || password.length > 1024 ||
          (section !== null && !['male', 'female'].includes(section)) || !validHeadAssignment ||
          (role !== 'department_head' && (department !== null || section !== null))) {
        return respond(res, 400, { success: false, error: 'Check the account details, role, section, and password (minimum 12 characters).' });
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = crypto.scryptSync(password, salt, 64).toString('hex');
      const rows = await sql`INSERT INTO public.wm_accounts
        (email, display_name, role, department, section, password_hash, password_salt, active, must_change_password)
        VALUES (${email}, ${displayName}, ${role}, ${department}, ${section}, ${passwordHash}, ${salt}, ${body.active !== false}, true)
        RETURNING id, email, display_name, role, department, section, active, must_change_password, created_at`;
      if (role === 'department_head') {
        try {
          await sql`INSERT INTO public.department_heads (user_id, department, section, email, head_name, active)
            VALUES (${rows[0].id}::uuid, ${department}, ${section}, ${email}, ${displayName}, ${body.active !== false})`;
        } catch (assignmentError) {
          await sql`DELETE FROM public.wm_accounts WHERE id = ${rows[0].id}::uuid`;
          throw assignmentError;
        }
      }
      return respond(res, 201, { success: true, account: rows[0] });
    }

    if (action === 'account-delete' && method === 'POST') {
      if (!authenticated || authenticated.role !== 'super_admin') {
        return respond(res, 403, { success: false, error: 'Super administrator permissions are required.' });
      }
      const body = await parseBody(req);
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond(res, 400, { success: false, error: 'Invalid account ID.' });
      if (id === authenticated.id) return respond(res, 409, { success: false, error: 'You cannot delete the account currently in use.' });
      const targetRows = await sql`SELECT id, role FROM public.wm_accounts WHERE id = ${id}::uuid LIMIT 1`;
      if (!targetRows[0]) return respond(res, 404, { success: false, error: 'Account not found.' });
      if (targetRows[0].role === 'super_admin') {
        const counts = await sql`SELECT count(*)::int AS count FROM public.wm_accounts WHERE role = 'super_admin' AND active = true`;
        if (Number(counts[0]?.count || 0) <= 1) {
          return respond(res, 409, { success: false, error: 'The last active super administrator cannot be deleted.' });
        }
      }
      await sql`DELETE FROM public.department_heads WHERE user_id = ${id}::uuid`;
      await sql`DELETE FROM public.wm_accounts WHERE id = ${id}::uuid`;
      return respond(res, 200, { success: true });
    }

    if (action === 'account-update' && method === 'POST') {
      if (!authenticated || authenticated.role !== 'super_admin') {
        return respond(res, 403, { success: false, error: 'Super administrator permissions are required.' });
      }
      const body = await parseBody(req);
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return respond(res, 400, { success: false, error: 'Invalid account ID.' });
      const targetRows = await sql`SELECT id, role, active, department, section, email, display_name FROM public.wm_accounts WHERE id = ${id}::uuid LIMIT 1`;
      const target = targetRows[0];
      if (!target) return respond(res, 404, { success: false, error: 'Account not found.' });
      const nextRole = body.role === undefined ? target.role : String(body.role);
      const nextActive = body.active === undefined ? target.active : Boolean(body.active);
      const nextDepartment = body.department === undefined ? target.department : (body.department ? String(body.department) : null);
      const nextSection = body.section === undefined ? target.section : (body.section ? String(body.section) : null);
      const validDepartments = ['design', 'marketing', 'media_press', 'security', 'volunteers', 'pr', 'hr', 'logistics', 'it', 'ceremonies', 'dcc'];
      const genderSeparated = ['media_press', 'security', 'volunteers'].includes(nextDepartment || '');
      if (nextRole === 'department_head' &&
          (!nextDepartment || !validDepartments.includes(nextDepartment) ||
           (genderSeparated ? !['male', 'female'].includes(nextSection || '') : nextSection !== null))) {
        return respond(res, 400, { success: false, error: 'A valid department and section assignment is required for department heads.' });
      }
      if (nextRole !== 'department_head' && (nextDepartment !== null || nextSection !== null)) {
        return respond(res, 400, { success: false, error: 'Only department-head accounts can have a department assignment.' });
      }
      if (!['super_admin', 'admin', 'department_head', 'staff'].includes(nextRole)) {
        return respond(res, 400, { success: false, error: 'Invalid account role.' });
      }
      if (target.role === 'super_admin' && (nextRole !== 'super_admin' || !nextActive)) {
        const counts = await sql`SELECT count(*)::int AS count FROM public.wm_accounts WHERE role = 'super_admin' AND active = true`;
        if (Number(counts[0]?.count || 0) <= 1) {
          return respond(res, 409, { success: false, error: 'The last active super administrator cannot be demoted or disabled.' });
        }
      }
      const displayName = body.displayName === undefined ? null : String(body.displayName).trim();
      const email = body.email === undefined ? null : String(body.email).trim().toLowerCase();
      const department = body.department === undefined ? null : (body.department ? String(body.department) : null);
      const section = body.section === undefined ? null : (body.section ? String(body.section) : null);
      if ((displayName !== null && (!displayName || displayName.length > 120)) ||
          (email !== null && (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) || email.length > 254)) ||
          (section !== null && !['male', 'female'].includes(section))) {
        return respond(res, 400, { success: false, error: 'Invalid account profile details.' });
      }
      const newPassword = body.password === undefined ? null : String(body.password);
      if (newPassword !== null && (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > 1024)) {
        return respond(res, 400, { success: false, error: 'New passwords must be at least 12 characters.' });
      }
      if (newPassword !== null) {
        const salt = crypto.randomBytes(16).toString('hex');
        const passwordHash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
        await sql`UPDATE public.wm_accounts SET
          email = COALESCE(${email}, email), display_name = COALESCE(${displayName}, display_name),
          role = ${nextRole}, department = CASE WHEN ${body.department !== undefined} THEN ${department} ELSE department END,
          section = CASE WHEN ${body.section !== undefined} THEN ${section} ELSE section END,
          active = ${nextActive}, password_hash = ${passwordHash}, password_salt = ${salt},
          must_change_password = true, updated_at = now() WHERE id = ${id}::uuid`;
      } else {
        await sql`UPDATE public.wm_accounts SET
          email = COALESCE(${email}, email), display_name = COALESCE(${displayName}, display_name),
          role = ${nextRole}, department = CASE WHEN ${body.department !== undefined} THEN ${department} ELSE department END,
          section = CASE WHEN ${body.section !== undefined} THEN ${section} ELSE section END,
          active = ${nextActive}, updated_at = now() WHERE id = ${id}::uuid`;
      }
      if (nextRole === 'department_head') {
        await sql`DELETE FROM public.department_heads WHERE user_id = ${id}::uuid`;
        await sql`INSERT INTO public.department_heads (user_id, department, section, email, head_name, active)
          VALUES (${id}::uuid, ${nextDepartment}, ${nextSection}, COALESCE(${email}, ${target.email}), COALESCE(${displayName}, ${target.display_name}), ${nextActive})`;
      } else {
        await sql`DELETE FROM public.department_heads WHERE user_id = ${id}::uuid`;
      }
      if (!nextActive) {
        await sql`UPDATE public.wm_auth_sessions SET revoked_at = now() WHERE account_id = ${id}::uuid AND revoked_at IS NULL`;
      }
      return respond(res, 200, { success: true });
    }

    if (action === 'change-password' && method === 'POST') {
      if (!authenticated) return respond(res, 401, { success: false, error: 'Authentication required.' });
      const body = await parseBody(req);
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (!verifyPassword(currentPassword, authenticated.password_hash, authenticated.password_salt)) {
        return respond(res, 400, { success: false, error: 'Current password is incorrect.' });
      }
      if (newPassword.length < PASSWORD_MIN_LENGTH || newPassword.length > 1024 || newPassword === currentPassword) {
        return respond(res, 400, { success: false, error: 'Choose a different password of at least 12 characters.' });
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = crypto.scryptSync(newPassword, salt, 64).toString('hex');
      await sql`UPDATE public.wm_accounts SET password_hash = ${passwordHash}, password_salt = ${salt},
        must_change_password = false, updated_at = now() WHERE id = ${authenticated.id}::uuid`;
      await sql`UPDATE public.wm_auth_sessions SET revoked_at = now()
        WHERE account_id = ${authenticated.id}::uuid AND token_hash <> ${tokenHash} AND revoked_at IS NULL`;
      return respond(res, 200, { success: true });
    }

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
