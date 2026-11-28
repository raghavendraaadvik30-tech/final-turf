# Test Report

Date: 2026-11-28 · Branch: `design/ui-polish`

## 1. Unit / integration tests (`tests/`, Vitest) — PASSING

**1186 passed, 0 failed** across 25 files.

| Area | Passed |
|---|---|
| lib (api-response, errors, guards, proxy, slot-sync) | 99 |
| repositories (booking, scoped, simple, time-slot+dashboard) | 207 |
| routes (api, docs, public, webhook) | 527 |
| schemas (7 files) | 182 |
| services (5 files) | 171 |

Mutation check: 5 deliberately injected bugs were each caught, then reverted.

Run method: the sandbox has no npm access, so the suite was executed with Bun using a
small shim for Vitest's `vi.mock`. Not yet run under real Vitest — run `npm install && npm test`.

## 2. End-to-end tests (`e2e/`, Playwright) — written, static-checked, not executed

| Spec | Accounts needed | Cases |
|---|---|---|
| public.spec.ts | No | 19 (run on desktop + mobile) |
| access-control.spec.ts | No | 7 redirects, 10 API 401s, webhook, docs, slots |
| customer.spec.ts | Customer | 9 |
| admin.spec.ts | Admin | 14 |

Static checks done here: TypeScript syntax clean; every page, text and CSS class the
specs reference exists in the source. Not done: running them in a browser (no network).

### Fixed during this pass
- `public.spec.ts` card-radius assertion was pinned to `16px`; the enhanced design uses
  `18px`. Changed to assert "rounded (>= 12px)" so it no longer breaks when the exact
  value changes.
- Added two visual assertions: hero accent word uses a gradient text fill, and the
  section tag renders as a rounded pill.

## 3. Restored missing feature — Featured Images gallery

Comparing against git history: the home page's **Featured Images** section
(`Home_Fav`) had been commented out in `app/page.tsx` since it was created, and its
`/public/images/featured-*.jpg` files were never added — so it had always been invisible.

Restored it this pass:
- Re-enabled the import and `<Home_Fav />` in `app/page.tsx`.
- Pointed `featuredImages` at sources that are confirmed to exist: the local
  `/public/hero-turf.jpg` and the two Unsplash photos the sport cards already use.
  No broken images. (Drop files in `/public/images` to add more.)
- The section's CSS (`.featured-section`, `.venue-grid`, `.venue-card`) and the polish
  layer's rounded-card hover already covered it.
- Added an e2e test: the "Featured Images" heading shows, 3 cards render, and the local
  hero image actually loads.

No core/booking/auth/API logic was touched.

## 3b. Restored missing feature — Contact page + always-visible Login/Sign-up

Two gaps found this pass:
- `app/contact/page.tsx` was an empty stub (`<h1>Contact Us</h1>` only, no header, no
  footer, no login links) — it had always been a stub in git history.
- `Home_Header` hid the auth buttons while Clerk was loading (`!isLoaded ? null`), so a
  guest could briefly (or, if Clerk failed to load, permanently) see a header with no
  Login / Get Started.

Fixed:
- Rebuilt the Contact page using the existing header, footer and live
  `Home_ContactInfo` (email/phone/location from `/api/public/contact`), plus a
  "Good To Know" card, a "Login to Book" CTA, a "Create an account" link and an FAQ link.
  New layout styles appended to `features/public/public.css` (`.contact-*`), reusing the
  existing public theme and hero CTA.
- Header now shows Login / Get Started by default and while Clerk loads, swapping to
  Dashboard + user menu only once signed in. Clerk still governs real auth — these are
  just nav links, so no core logic changed.
- Added e2e tests: contact page renders with header/content/footer; Login, Get Started,
  "Login to Book", "Create an account" and the FAQ link resolve; sign-in/sign-up routes load.

## 4. UI polish (`features/polish.css`) — enhanced previously

More attractive, still visual-only and additive (one import in `app/layout.tsx`). CSS
braces/parentheses balanced; all keyframes defined.

Public home page:
- Sticky glass header with a centre-growing nav underline.
- Hero accent word animated gradient; CTA has depth + a shine sweep on hover.
- Section tags are glowing pills; headings/step numbers use gradient accents.
- Cards (steps, reviews, venues, sports) rounded with lift + glow; sport cards add an
  accent radial glow, step cards fade up in a stagger on load.
- Review avatars and summary figures use brand gradients; footer gets a thin accent line.

Customer pages:
- Clean sans-serif (was serif); softer card shadows; dashboard header accent wash.
- Pay/Continue/Book buttons: depth, hover lift and shine sweep.
- Form fields: green focus glow. Booking cards lift on hover.

All animations respect `prefers-reduced-motion`. No component, API, state or logic changed.

## 5. Finish verification locally

```bash
npm install
npm test
npx playwright install chromium
npm run test:e2e
```

Then open the home page and customer pages and check the look.
Watch items: the keyboard-focus e2e test (some existing styles set `outline: none`) and
the Clerk sign-in helper calls in `e2e/helpers.ts`.
