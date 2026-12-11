# E2E tests (Playwright)

Smoke tests for the announcements module (sub-fase 3 of the promo sprint).

## Architecture

- **Test users:** two fixed accounts seeded manually with
  `e2e/seed/seed-users.sql`. The password is read from the `E2E_PASSWORD`
  environment variable; there is no hardcoded default.
  - `e2e-admin@matnotes.local` - admin
  - `e2e-user@matnotes.local`  - regular user
- **Environment factory:** the backend exposes `POST /api/v1/test/factory/reset` and `GET /api/v1/test/factory/credentials`, both protected by the `X-E2E-Factory-Secret` header. The endpoints are *disabled* unless the `E2E_FACTORY_SECRET` env var is set on the backend.
- **Reset:** `resetFactory()` is called in `beforeEach` and `afterAll`. It only deletes rows created by or owned by the e2e users — production data is untouched.

## Running

```bash
# 1. Make sure backend + frontend are running:
npm run dev

# 2. Export the same E2E_FACTORY_SECRET your backend has in its .env:
export E2E_FACTORY_SECRET=$(grep E2E_FACTORY_SECRET backend/.env | cut -d= -f2)

# 3. Seed the two test users (psql). Use the same E2E_PASSWORD as the backend:
psql "$DATABASE_URL" -v e2e_password="$E2E_PASSWORD" -f e2e/seed/seed-users.sql

# 4. Run all tests
npm run e2e            # headless
npm run e2e:ui         # interactive UI
npm run e2e:headed     # see the browser
```

The HTML report is written to `playwright-report/`. Open with `npx playwright show-report`.

## Adding a test

1. Drop a new file under `e2e/tests/<feature>.spec.ts`
2. Use `loginAsAdmin(page)` / `loginAsUser(page)` from `helpers/auth.ts`
3. Always call `resetFactory()` in `beforeEach` so tests are independent

## Production safety

The factory endpoint refuses every request unless the `X-E2E-Factory-Secret` header matches the env var. It is also hard-disabled when `NODE_ENV=production` unless `ALLOW_TEST_FACTORY=true` is set. **Never deploy with a guessable secret.** For CI, use a long random secret and rotate it periodically. Never seed these users (or any test admin) in a production database.
