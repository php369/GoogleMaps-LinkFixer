# Contributing to MapFix

Thank you for your interest in contributing to MapFix!

## Development Workflow

1. Fork the repository and create a feature branch from `main`.
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. Run the development server:
   ```bash
   pnpm dev
   ```
4. Make your changes while keeping TypeScript strict mode (`tsc --noEmit`) and ESLint clean.
5. Add or update unit tests in `tests/unit/` for any URL parsing, validation, destination identification, or security logic changes. Do not rely on live Google Maps network calls in unit tests.
6. Verify all checks pass before opening a pull request:
   ```bash
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

## Security & Scope Guidelines

- Never relax the hostname allowlist, HTTPS enforcement, or private IP / DNS-rebinding protections in `src/lib/maps/security.ts`.
- Never attempt to bypass CAPTCHAs, consent screens, or anti-bot protections.
- Never fabricate destinations or silently return the original short URL as a successful fix.
- Avoid introducing unnecessary dependencies, databases, authentication, or cookie-based analytics.

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
