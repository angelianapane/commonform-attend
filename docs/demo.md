# Interactive showroom

`demo/` is a static, browser-only showroom for Commonform Attend. It is not the attendance application. It has no server code, database, authentication, API routes, or environment variables. It is deployed separately as plain files.

Live showroom: <https://commonform-attend-alpha-demo.vercel.app/> · [Portfolio gallery](portfolio/README.md)

## Deployment

The showroom deploys to its own Vercel project, which is connected to this repository. The project's root directory is `demo`, with no framework preset and no install or build command, so Vercel serves the files in `demo/` as they are and applies the headers in `demo/vercel.json`. Pushes to `main` update the public production URL. Other branches get preview deployments. The repository root, which holds the Next.js application, is never built in this project. Vercel's preview and production toolbars are turned off, because the strict CSP blocks their script anyway. The production URL is public. The self-hosted application is deployed separately, as the [deployment guide](deployment.md) describes.

## What it shows

The page introduces the project and opens a sample workspace for the fictional organisation Alder Studio. Visitors can switch between an employee and an administrator, and between English and Indonesian. Every interaction changes one shared in-memory dataset:

- clock in and out with office, remote, or field work modes
- request leave and corrections
- approve or decline requests as an administrator
- filter the attendance register and the people directory
- read monthly reports, export CSV, and print

The rules mirror the application where practical: one work session per person per work date, the default weekday schedule and grace period, the unpaid-break deduction, leave allowances with overlap checks, the rule that reviewers cannot decide their own requests, and spreadsheet-safe CSV cells. Settings are shown as illustrative and read-only. The clock-in card and settings state that no photo, camera or location data is collected.

`#sample` opens the attendance register directly.

## Privacy and security boundaries

- All people, emails and records are fictional and generated in the page.
- State lives in memory only. Reloading or opening a new tab starts a fresh session, and **Reset demo** restores the original sample.
- The page uses no cookies, Web Storage, IndexedDB, analytics, or network requests after loading its own files.
- It never asks for camera, microphone, or location permission.
- `demo/vercel.json` sends a restrictive Content-Security-Policy (`default-src 'none'`, same-origin scripts, styles and images only, no inline code), a Permissions-Policy that disables camera, geolocation, microphone, payment and USB, and `noindex` for robots.

## Running and testing

Serve the folder with any static file server, for example `npx serve demo`, and open it in a browser. `tests/browser/demo.spec.ts` serves `demo/` with the headers from `vercel.json` and checks:

- the headers, plus a source scan for storage, network and device APIs
- navigation and state shared across views
- requests, roles, language, reset and tab isolation
- reports, the mobile drawer, and axe WCAG 2.1 A/AA rules on every view at 1440 px and 375 px

```sh
npx playwright test tests/browser/demo.spec.ts
```

The automated checks do not replace screen-reader or broader user testing.
