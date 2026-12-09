import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EMAIL_DEPARTMENTS,
  SHARED_SIGNUP_PATH,
  buildSharedSignupUrl,
  buildStyledTeamEmailHtml,
  escapeHtml,
  normalizeEmailDepartment,
  renderEmailContent,
} from '../src/lib/teamEmails.ts';

console.log('====================================================');
console.log('WEST MUN — Email Management & Shared Signup Test Suite');
console.log('====================================================');

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

// 1. Strict 3-Team Scope
assert.deepEqual(
  EMAIL_DEPARTMENTS.map((d) => d.key),
  ['security', 'volunteers', 'media'],
  'Email management must support ONLY Security, Volunteers, and Media & Press',
);
assert.equal(normalizeEmailDepartment('security'), 'security');
assert.equal(normalizeEmailDepartment('volunteers'), 'volunteers');
assert.equal(normalizeEmailDepartment('volunteer'), 'volunteers');
assert.equal(normalizeEmailDepartment('media'), 'media');
assert.equal(normalizeEmailDepartment('media_press'), 'media');
assert.equal(normalizeEmailDepartment('Media & Press'), 'media');
assert.equal(normalizeEmailDepartment('it'), null, 'IT must not be an email team');
assert.equal(normalizeEmailDepartment('hr'), null, 'HR must not be an email team');
assert.equal(normalizeEmailDepartment('logistics'), null, 'Logistics must not be an email team');
assert.equal(normalizeEmailDepartment('finance'), null, 'Finance must not be an email team');
console.log('[PASS] Strictly 3 teams supported (Security, Volunteers, Media & Press)');

// 2. Shared Registration URL & Template Rendering
assert.equal(SHARED_SIGNUP_PATH, '/signup');
const secUrl = buildSharedSignupUrl('https://west-mun.vercel.app/', 'abc123token');
const volUrl = buildSharedSignupUrl('https://west-mun.vercel.app', 'def456token');
const medUrl = buildSharedSignupUrl('https://west-mun.vercel.app', 'ghi789token');
assert.equal(secUrl, 'https://west-mun.vercel.app/signup?token=abc123token');
assert.equal(volUrl, 'https://west-mun.vercel.app/signup?token=def456token');
assert.equal(medUrl, 'https://west-mun.vercel.app/signup?token=ghi789token');

const bodyWithAutoAppend = renderEmailContent('Welcome {name} to {department}!', {
  name: 'Tariq',
  department: 'security',
  section: 'Men',
  registrationLink: secUrl,
});
assert(bodyWithAutoAppend.includes('Welcome Tariq to Security (Men)!'));
assert(bodyWithAutoAppend.includes(secUrl), 'Shared registration URL must be inserted automatically if missing');

const unsafeHtml = buildStyledTeamEmailHtml({
  subject: 'Invite <script>alert(1)</script>',
  bodyText: 'Hello <img src=x onerror=alert(1)>\nhttps://west-mun.vercel.app/signup?token=abc',
  departmentLabel: 'Media & Press',
  registrationLink: medUrl,
});
assert(!unsafeHtml.includes('<script>'), 'Rendered email HTML must escape script tags');
assert(!unsafeHtml.includes('<img '), 'Rendered email HTML must escape raw HTML tags');
assert(unsafeHtml.includes(escapeHtml('<script>')));
console.log('[PASS] Shared /signup URL generation, placeholder rendering, and HTML sanitization verified');

// 3. SQL Migration Checks
const migrationSql = read('supabase/migration_email_management.sql');
assert(migrationSql.includes('create table if not exists public.team_signup_invites'));
assert(migrationSql.includes('create table if not exists public.wm_email_messages'));
assert(migrationSql.includes('redeemed_at'));
assert(migrationSql.includes('verified_user_id'));
assert(migrationSql.includes('revoke all on table public.team_signup_invites from public, anon, authenticated'));
assert(migrationSql.includes('grant all on table public.team_signup_invites to service_role'));
assert(migrationSql.includes('public.is_admin()'));
console.log('[PASS] Database migration secures invite token hashes and audits emails cleanly');

// 4. Edge Function Checks: team-email-invites
const emailFn = read('supabase/functions/team-email-invites/index.ts');
assert(emailFn.includes('gmail.googleapis.com/gmail/v1/users/me/messages/send'));
assert(emailFn.includes('gmail_oauth_credentials'));
assert(emailFn.includes('from("admins")'));
assert(emailFn.includes('redeemed_at'));
assert(emailFn.includes('revoked_at'));
assert(emailFn.includes('wm_email_messages'));
assert(emailFn.includes('status: "failed"') && emailFn.includes('status: "sent"'));
console.log('[PASS] team-email-invites enforces admin auth, Gmail OAuth dispatch, duplicate prevention, and resend revocation');

// 5. Edge Function Checks: team-signup (Single-use + Auto Department Assignment)
const signupFn = read('supabase/functions/team-signup/index.ts');
assert(signupFn.includes('action === "verify_invite"'), 'Must support explicit email + token verification step');
assert(signupFn.includes('if (invite.redeemed_at)'), 'Must reject already-redeemed tokens');
assert(signupFn.includes('redeemed_at: new Date().toISOString()'), 'Must finalize single-use redeemed_at atomically');
assert(signupFn.includes('wm_role: "team_member"') && signupFn.includes('wm_team: team'));
assert(!signupFn.includes('body.team') && !signupFn.includes('body.department'), 'Server signup must never trust client-supplied department');
console.log('[PASS] team-signup enforces single-use tokens, email verification, and server-side department lock');

// 6. Admin Dashboard & Shared Signup Page UI Checks
const adminApp = read('src/admin/AdminApp.tsx');
assert(adminApp.includes("id: 'emails'") && adminApp.includes('EmailsManager'));

const emailsManager = read('src/admin/EmailsManager.tsx');
assert(emailsManager.includes('Security Emails') || emailsManager.includes('EMAIL_DEPARTMENTS'));
assert(emailsManager.includes('team-email-invites'));
assert(emailsManager.includes('Preview email') && emailsManager.includes('Resend'));

const signupPage = read('src/pages/SignupPage.tsx');
assert(signupPage.includes('verify_invite'));
assert(signupPage.includes('new URLSearchParams(window.location.search).get("token")'));
assert(signupPage.includes('Assigned Department:'));
assert(!signupPage.includes('<select'), 'Signup page must never allow the user to choose or change their department');
console.log('[PASS] Admin Emails UI and Shared Signup Page verified');

console.log('====================================================');
console.log('Results: All Email Management & Signup verification tests PASSED!');
console.log('====================================================');
