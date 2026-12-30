# WEST MUN — Neon migration staging

## Scope
This folder records the Neon staging schema and migration notes. The production site and production database have not been switched.

## Staging target
- Neon project: `west-mun`
- Branch: `migration-staging`
- Database: `neondb`
- Application branch: `neon-migration`

## Completed
- Restored the original Supabase project to healthy status and inspected the live public schema.
- Created all 51 public application tables in Neon staging, including their columns, defaults that do not depend on Supabase Auth, primary/unique/check constraints, and 26 public-to-public foreign keys.
- Copied 112 operational rows from 21 tables, including CMS settings, committees, schedule, secretariat, department-head metadata, department records, EB operations, projects, team groups, shift data, QR scan history, and email logs.
- Added the new `wm_accounts` and `wm_auth_sessions` tables as the foundation for the replacement account system.

## Intentionally not migrated
- Existing `admins` authorization rows and Supabase Auth identities: new accounts are to be provisioned.
- Password-reset / sign-up invite records and QR pass credentials: old credentials should not remain valid after account replacement.
- Gmail OAuth credentials and in-flight OAuth state: reconnect Gmail under the new account system.
- Supabase Auth and Storage internal schemas, RLS policies, and Supabase-only helper functions.

## Not yet complete
- Application code still uses Supabase Auth and/or PostgREST in several routes and browser features.
- Database functions, triggers, and authorization checks need to be reimplemented for Neon and the new account system.
- Uploaded files in Supabase Storage need a separate storage migration or an explicit decision to keep Supabase Storage.
- Recreate admin/head accounts, then run the existing application test suite against Neon staging.
- Production environment variables and deployment must only be changed after the staging build and end-to-end checks pass.

## Application conversion progress

- Added a Neon serverless database driver and a server-side authentication endpoint at `/api/neon-auth`.
- The endpoint supports password login, session verification, logout, and a guarded first-super-admin bootstrap. Passwords use salted scrypt; session tokens are stored as SHA-256 hashes.
- Added a department-head login/session path behind the build-time flag `VITE_AUTH_PROVIDER=neon`. Existing Supabase authentication remains available when that flag is not enabled.
- Configured `DATABASE_URL`, `VITE_AUTH_PROVIDER=neon`, and `NEON_BOOTSTRAP_SECRET` for the `neon-migration` Vercel preview branch only. No production environment variables were changed.
- A preview deployment has successfully reached READY. This verifies the current build, not the complete application cutover or live account flow.

### Initial administrator bootstrap
The first super-admin is not pre-created and no default password is used. The one-time bootstrap endpoint requires the preview-only `NEON_BOOTSTRAP_SECRET`, a valid email, display name, and a password of at least 12 characters. It refuses to create a second super-admin. Keep this secret private and rotate/remove it after the first account is created.

### Remaining application work
- Migrate the admin login, admin account manager, super-admin APIs, QR scanner, department workspace, EB operations, CMS, registration, and all remaining direct Supabase data access.
- Port Supabase triggers/functions and re-establish equivalent server-side authorization for every role.
- Decide and test file storage, Gmail OAuth reconnection, QR pass regeneration, and invitations.
- Test every dashboard workflow against staging, including negative permission tests and data integrity checks.
- Only after all staging tests pass should a separate, explicitly approved production cutover be planned.

**Do not point production at Neon yet.** The schema and operational data are staged; application cutover is not complete.
