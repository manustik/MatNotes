# Contributing to MatNotes

Thanks for wanting to make MatNotes better. This guide covers the basics so your contribution can land smoothly.

## Code of Conduct

By participating, you agree to follow our [Code of Conduct](CODE_OF_CONDUCT.md). Be kind, assume good intent and keep discussions about the code.

## Ways to contribute

- Report bugs with the [bug report template](https://github.com/manustik/MatNotes/issues/new?template=bug_report.yml)
- Suggest features with the [feature request template](https://github.com/manustik/MatNotes/issues/new?template=feature_request.yml)
- Improve documentation, translations or accessibility
- Fix a [`good first issue`](https://github.com/manustik/MatNotes/labels/good%20first%20issue)
- Share the project with your gym

## Development setup

Follow the [Quick start](README.md#quick-start) in the README. In short:

```bash
npm install
npm --prefix frontend install
npm --prefix backend install
npm run dev
```

You will need a Supabase project and the environment variables described in the README.

## Project structure

```
frontend/        React SPA
backend/         NestJS API
supabase/        SQL migrations + RLS
e2e/             Playwright tests
```

## Commit convention

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(scope): add something
fix(scope): correct something
docs: update README
chore: tooling or maintenance
```

Keep commits focused. If a change touches both frontend and backend, explain why in the PR.

## Pull requests

1. Fork the repo and create a branch from `main`.
2. Make your change and add tests when it makes sense.
3. Run the checks:
   ```bash
   npm --prefix frontend run build
   npm --prefix backend run build
   ```
4. Open a PR using the template. Describe the problem, the solution and how you tested it.
5. Link the issue if there is one.

Small PRs are easier to review and merge. If you are planning a large change, open an issue first so we can agree on the approach.

## Testing

- **Frontend:** `npm --prefix frontend run build` (TypeScript + Vite build)
- **Backend:** `npm --prefix backend run build` and `npm --prefix backend test`
- **E2E:** see [e2e/README.md](e2e/README.md). Never run the E2E seed against production.

## Security

Do not commit secrets, tokens or `.env` files. If you find a vulnerability, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.

## License

By contributing, you agree that your contributions are licensed under the [Apache License 2.0](LICENSE).
