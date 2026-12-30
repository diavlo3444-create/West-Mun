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

**Do not point production at Neon yet.** The schema and operational data are staged; application cutover is not complete.
