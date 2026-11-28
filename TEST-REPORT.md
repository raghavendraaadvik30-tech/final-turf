# Test Report

Date: 2026-11-28 · Branch: `design/ui-polish`

## 1. Unit / integration tests (`tests/`, Vitest)

**1186 passed, 0 failed** across 25 files.

| File | Passed |
|---|---|
| lib/api-response | 23 |
| lib/errors | 6 |
| lib/guards | 24 |
| lib/proxy | 36 |
| lib/slot-sync | 10 |
| repositories/booking | 94 |
| repositories/scoped (closures, blocked slots, price rules, overrides) | 46 |
| repositories/simple (sports, turfs, users, courts) | 32 |
| repositories/time-slot + dashboard | 35 |
| routes/api (every endpoint: 401, 403, 400, 404, 409, 500, success) | 482 |
| routes/docs | 3 |
| routes/public (slots, closures, contact) | 34 |
| routes/webhook (Clerk) | 8 |
| schemas (7 files) | 182 |
| services (5 files) | 171 |

Mutation check: 5 deliberately injected bugs (25% advance maths, Court 1/Combined
conflict, open `requireAdmin`, wrong default date range, uncapped overpayment) were
each caught by the suite and then reverted.

How it was run: the sandbox had no npm access, so the suite was executed with Bun using a
small shim for Vitest's `vi.mock`. It has not yet been run with real Vitest.
Run `npm install && npm test`.

## 2. End-to-end tests (`e2e/`, Playwright): written, not executed

| Spec | Accounts needed | Cases |
|---|---|---|
| public.spec.ts | No | 9 (x2 projects for desktop and mobile) |
| access-control.spec.ts | No | 7 page redirects, 10 API 401s, webhook, docs, slots |
| customer.spec.ts | Customer | 9 |
| admin.spec.ts | Admin | 14 |

Static checks done here: TypeScript syntax is clean, and every page, text and CSS
class the specs reference exists in the source. Not done: running them in a browser
(no network in the sandbox).

## 3. UI polish (`features/polish.css`)

CSS braces and parentheses balanced; imported once in `app/layout.tsx`.
Visual-only. Not rendered or screenshotted in the sandbox.

## 4. To finish verification locally

```bash
npm install
npm test
npx playwright install chromium
npm run test:e2e
```

Then open the home page and the customer pages and check the look.
Known risks: the keyboard-focus e2e test (some existing styles set `outline: none`)
and the Clerk sign-in helper calls in `e2e/helpers.ts`.
