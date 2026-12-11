<div align="center">
  <img src="frontend/public/icon-192.png" width="96" height="96" alt="MatNotes icon" />
  <h1>MatNotes</h1>
  <p><strong>The open-source BJJ training journal that turns every roll into progress.</strong></p>
  <p>Log sessions, track techniques, weight, competitions and game plans. Discover what other grapplers are training. Get AI-powered insights — all in a fast, installable PWA.</p>

  <p>
    <a href="https://mymatnotes.com"><img alt="Live demo" src="https://img.shields.io/badge/demo-mymatnotes.com-111?style=for-the-badge" /></a>
    <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache--2.0-blue?style=for-the-badge" /></a>
    <a href="https://github.com/manustik/MatNotes/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/manustik/MatNotes/ci.yml?branch=main&style=for-the-badge" /></a>
    <a href="https://github.com/manustik/MatNotes/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/manustik/MatNotes?style=for-the-badge" /></a>
  </p>

  <p>
    <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" />
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" />
    <img alt="NestJS" src="https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white" />
    <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3ECF8E?logo=supabase&logoColor=white" />
    <img alt="Tailwind" src="https://img.shields.io/badge/Tailwind-4-06B6D4?logo=tailwindcss&logoColor=white" />
    <img alt="Stripe" src="https://img.shields.io/badge/Stripe-Billing-635BFF?logo=stripe&logoColor=white" />
  </p>
</div>

![MatNotes](frontend/src/assets/hero.png)

## Why MatNotes?

Most training journals are spreadsheets, notes apps or closed products. MatNotes is a focused, open-source alternative built by and for grapplers:

- **Log the roll, not just the class.** Techniques, rounds, submissions, duration, intensity and notes.
- **See progress over time.** Weight, belt progress, competition results, weekly goals and streaks.
- **Train with context.** A discover feed, follows, likes and comments to learn from other practitioners.
- **Get a coach in your pocket.** AI-generated daily suggestions, weekly summaries, post-session tips and sparring analysis.
- **Install it once.** PWA with offline-friendly assets, dark UI and mobile-first flows.

## Features

### Training
- Gi / no-gi session logging with techniques, rounds, submissions and notes
- Sparring round tracker and session ratings
- Weight tracking with charts
- Competition log and match results
- Game plans and technique library
- Weekly goals, streaks and statistics

### Social
- Public profiles and a discover feed
- Follow / followers
- Likes and comments on shared sessions
- Blocks and reports
- Announcements from the team

### AI
- Daily training suggestions
- Weekly progress summaries
- Post-session tips
- Sparring analysis
- Weakness detection
- Per-user AI usage tracking and quotas

### Product
- Supabase Auth (email + OAuth)
- Stripe subscriptions, trial, discount codes and referrals
- Admin panel: users, announcements, AI usage, codes, referrals
- ES / EN
- Installable PWA

## Live demo

**[mymatnotes.com](https://mymatnotes.com)**

Create an account and log your first session. The demo uses a real Supabase project; please don't upload sensitive data.

## Tech stack

| Layer | Tech |
|---|---|
| Web | React 19, Vite 8, TypeScript, Tailwind CSS v4, Zustand, React Router 7, Framer Motion |
| API | NestJS 11, TypeScript |
| Data | Supabase Postgres + Row Level Security, Supabase Auth |
| AI | OpenRouter-compatible API (`OPENROUTER_API_KEY`) |
| Payments | Stripe subscriptions |
| Email | Resend |
| Tests | Playwright (E2E), Jest |
| Tooling | ESLint, Prettier, npm |

## Quick start

### 1. Prerequisites

- Node.js 22+
- npm 10+
- A Supabase project (free tier is fine)

### 2. Clone and install

```bash
git clone https://github.com/manustik/MatNotes.git
cd MatNotes
npm install
npm --prefix frontend install
npm --prefix backend install
```

### 3. Configure environment

Create `frontend/.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_API_URL=http://localhost:3001/api/v1
```

Create `backend/.env`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
OPENROUTER_API_KEY=your-openrouter-key
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_ID=price_...
RESEND_API_KEY=re_...
CORS_ORIGINS=http://localhost:5173
PORT=3001
```

> `SUPABASE_SERVICE_ROLE_KEY` is server-only. Never expose it to the frontend.

### 4. Create the database

Apply the SQL files in `supabase/migrations/` in order using the Supabase SQL editor or the Supabase CLI:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

### 5. Seed (optional)

```bash
npm run seed:production   # schema + techniques, no demo users
npm run seed:demo         # demo data for the first auth user
```

### 6. Run

```bash
npm run dev
```

- Web: http://localhost:5173
- API: http://localhost:3001/api/v1

## Architecture

```
frontend/        React SPA (Vite, React Router, Zustand, Tailwind)
backend/         NestJS API (auth, AI, Stripe, announcements, admin)
supabase/        SQL migrations and RLS policies
e2e/             Playwright end-to-end tests
```

- The browser talks to Supabase Auth directly and to the NestJS API with the user's access token.
- RLS is enabled on every table. Privileged operations use the service-role key only on the server.
- Stripe webhooks are verified with the signing secret.
- The AI layer is optional; without a key, AI features are disabled.

## E2E tests

```bash
# 1. Start the app
npm run dev

# 2. Configure backend/.env with:
#    E2E_FACTORY_SECRET=<random>
#    E2E_PASSWORD=<random>
# 3. Seed the two test users (dev only)
psql "$DATABASE_URL" -v e2e_password="$E2E_PASSWORD" -f e2e/seed/seed-users.sql

# 4. Run
npm run e2e
```

## Roadmap

- [ ] Native mobile app (Capacitor / React Native)
- [ ] More AI coaching modes
- [ ] Training plans and coach accounts
- [ ] Public API and integrations
- [ ] More languages

Have an idea? Open a [feature request](https://github.com/manustik/MatNotes/issues/new?template=feature_request.yml).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) first.

Good first issues are labelled [`good first issue`](https://github.com/manustik/MatNotes/labels/good%20first%20issue).

## Security

Please do not open public issues for vulnerabilities. See [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

You can use MatNotes commercially, modify it and distribute it, as long as you keep the copyright and attribution notices. If you build something with it, a link back is appreciated.

## Support the project

If MatNotes helps your training, give it a star ⭐ and share it with your gym. Stars and forks are what help more grapplers find it.

<p align="center">
  <a href="https://github.com/manustik/MatNotes/stargazers">⭐ Star MatNotes</a> ·
  <a href="https://github.com/manustik/MatNotes/fork">🍴 Fork it</a> ·
  <a href="https://github.com/manustik/MatNotes/issues">🐛 Report a bug</a>
</p>
