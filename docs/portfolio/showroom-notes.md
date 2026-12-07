# Commonform Attend — interactive showroom

**Live demo:** <https://commonform-attend-alpha-demo.vercel.app/> · **Source:** <https://github.com/angelianapane/commonform-attend-publication> · **Gallery:** [portfolio screenshots](README.md)

## Short description

Commonform Attend is a self-hosted, open-source attendance workspace for small organisations, released as v0.1.0-alpha under AGPL-3.0-only. The showroom is a browser-only preview of it. Visitors can clock in and out, request leave, approve requests, and read reports in a fictional studio, Alder Studio. Everything they do stays inside their own browser tab.

## Technical summary

- Static site: vanilla HTML, CSS and ES modules (`demo/index.html`, `styles.css`, `demo.js`, `data.js`, `i18n.js`). No framework, build step, server, database, or API.
- One synthetic dataset, generated in the page, drives every view. It contains 11 fictional people and 75 days of history, and all totals come from it. The rules mirror the real application: one work session per person per date, a 09:00–17:00 weekday schedule, 5-minute grace, an unpaid-break deduction, leave allowances with overlap checks, reviewers cannot decide their own requests, and CSV cells are protected against spreadsheet injection.
- The DOM is built with a small hyperscript helper, with no `innerHTML`. Routing uses the URL hash, and the `#sample` deep link opens the attendance register.
- Security headers from `demo/vercel.json`:
  - CSP `default-src 'none'`, same-origin scripts, styles and images only, no inline code
  - Permissions-Policy blocks camera, geolocation, microphone, payment and USB
  - COOP/CORP same-origin, `nosniff`, `no-referrer`, `noindex`
- English and Indonesian copy covers about 330 strings.

## Implemented interactions

- Switch roles between Employee and Administrator, and language between English and Indonesian.
- Reset restores the sample; a reload or a new tab also starts fresh.
- The sidebar collapses on desktop and becomes an accessible drawer on mobile.
- Clock in and out with a work arrangement (office, remote or field) and an office. Lateness, early departure, and net time after the break are calculated.
- A live clock and session timer, a daily timeline, and attendance history with "show more".
- Download my data (JSON).
- Leave requests with allowance and overlap validation, plus correction requests for past records.
- Approve or decline requests as an administrator, with rule-based errors.
- The employees directory has search, a department filter, and a person dialog that links to the register.
- The attendance register has date stepping, search, and filters for department, arrangement and status, plus a record details dialog.
- Reports offer daily, weekly and monthly periods with a department filter, KPIs, a bar chart with a table alternative, department totals, CSV export, and a printable register.
- Settings show the application's real defaults and are read-only. Only the language setting changes.

## Accessibility and privacy verification (automated)

- axe-core reports no WCAG 2.0/2.1 A or AA violations on every view at 1440 px and 375 px, including an open dialog.
- Keyboard and focus checks:
  - focus is restored after each re-render;
  - the `#sample` deep link focuses the page heading;
  - the drawer closes with Escape and returns focus to the menu button;
  - dialogs use native `<dialog>`.
- Colour contrast: muted text is at least 4.7:1, control borders and chart bars at least 3:1. Reduced motion is respected, and print styles are included.
- Source scan finds no cookies, Web Storage, IndexedDB, fetch/XHR/WebSocket, camera, microphone or geolocation APIs, inline scripts or inline styles.
- A runtime test stubs the device APIs and confirms they are never called, and confirms there are no off-origin requests.
- Tested at 375, 768, 1024 and 1440 px: no console errors and no horizontal overflow.

## Known limitations

- This is an illustration, not the application. Changes are never saved, and settings are read-only.
- The sample data is generated relative to the visitor's clock, so totals differ from day to day.
- Automated accessibility checks do not replace screen-reader or user testing.
- The application itself is an early alpha. Production readiness, MFA and real-device verification remain pending.
