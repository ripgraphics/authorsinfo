# Auth Credentials (Convex Auth v2)

**Last updated:** 2026-11-30

## Login

- **Method:** Convex Auth v2, `username-password` (email address used as the username)
- **Password (shared by all seeded users):** `authorsinfo@2026`
- **Seeded users:** 313/313 (verified 2026-11-30, 0 failures)
- **Deployment:** `sleek-gerbil-105` (prod), team `authors-info`, project `authorsinfo`

## Why not `password123`

`password123` is on Convex Auth v2's OWASP common-password blocklist
(`@convex-dev/auth/dist/components/password/commonPasswords.generated.js`), so it cannot be
used to seed credentials. `authorsinfo@2026` was verified to pass the check.

## Notes

- This is a **shared** password for all seeded users. It is intended for development/testing
  and for the migration window. Replace with per-user passwords before production launch.
- The login page (`app/login/page.tsx`) pre-fills this password for convenience during the
  migration window; remove that pre-fill before launch.
- Once Supabase is deleted, this is the **only** credential for existing users. Keep this
  document until per-user passwords are issued.
