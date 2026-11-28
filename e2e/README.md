# End-to-end tests (Playwright)

```bash
npm install
npx playwright install chromium
npm run test:e2e        # starts `npm run dev` automatically
npm run test:e2e:ui     # interactive mode
```

| Spec | Needs accounts? | Covers |
|---|---|---|
| `public.spec.ts` | No | Home page content, nav, CTA redirect, mobile overflow, design polish (sticky header, card hover, focus ring, reduced motion) |
| `access-control.spec.ts` | No | Signed-out redirects, API 401s, webhook rejection, `/api/docs`, public slots validation |
| `customer.spec.ts` | Yes | Customer pages load, admin pages blocked, own-bookings API, booking validation |
| `admin.spec.ts` | Yes | Admin redirect, all admin pages load, admin APIs, 404s for unknown bookings |

Logged-in specs are skipped automatically unless these are set (shell or CI secrets):

```
CLERK_SECRET_KEY=
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
E2E_CUSTOMER_EMAIL=
E2E_CUSTOMER_PASSWORD=
E2E_ADMIN_EMAIL=        # account needs Clerk public metadata { "role": "admin" }
E2E_ADMIN_PASSWORD=
```

Set `E2E_BASE_URL` to test an already running deployment instead of starting a dev server.
The logged-in specs only read data and probe unknown ids; they never create, accept or delete real bookings.
