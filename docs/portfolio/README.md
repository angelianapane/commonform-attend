# Commonform Attend portfolio gallery

**[Live interactive demo](https://commonform-attend-alpha-demo.vercel.app/)** · [Source code](https://github.com/angelianapane/commonform-attend-publication) · [Showroom notes](showroom-notes.md) · [Showroom documentation](../demo.md) · [Installation guide](../installation.md)

Commonform Attend is a self-hosted, open-source attendance system for small organisations. It is released as v0.1.0-alpha under AGPL-3.0-only. The public demo is a separate, browser-only showroom. It uses the fictional Alder Studio workspace, keeps every change in the visitor's tab, and has no server, database or sign-in.

Every image below was captured from the showroom at 2× pixel density. All people, emails, notes and records are fictional. The times are fixed to Monday 7 December 2026 in Asia/Jakarta so the set is consistent. The captures contain no browser chrome, URLs, credentials or tokens.

## Showroom screenshots

| # | Screenshot | What it shows |
| --- | --- | --- |
| 01 | [Desktop dashboard](screenshots/01-desktop-dashboard.png) | Administrator overview: today's check-ins by work arrangement, open sessions, leave, pending requests, net time, a seven-day trend, and the punch card. |
| 02 | [Mobile employee attendance](screenshots/02-mobile-employee-attendance.png) | An employee at 375 px, clocked in since 08:57 with a live session timer, and the privacy notice that no photo or location is collected. |
| 03 | [Administrator register](screenshots/03-admin-register.png) | The daily attendance register, with date stepping, search, and filters for department, arrangement and status. |
| 04 | [Monthly reports](screenshots/04-reports.png) | November report: sessions, net time, late and early counts, a daily chart, department totals, CSV export and print. |
| 05 | [Product introduction](screenshots/05-product-introduction.png) | The landing section, with the licence, release, status and a live preview card of the sample workspace. |
| 06 | [Attendance timeline and history](screenshots/06-desktop-attendance-timeline.png) | An employee's punch card, daily timeline against the planned shift, break policy, and recent history with correction links. |
| 07 | [Leave request](screenshots/07-leave-request-dialog.png) | The leave dialog, with remaining allowance per category, dates, and a reason field. |
| 08 | [Attendance correction](screenshots/08-correction-request-dialog.png) | The correction dialog, which proposes new clock-in and clock-out times for a recorded shift. |
| 09 | [Request review](screenshots/09-admin-requests-review.png) | Administrator review of leave and corrections, with approve and decline, decided requests and reviewers. |
| 10 | [Employees directory](screenshots/10-employees-directory.png) | Eleven fictional people with roles, departments, status and today's attendance. |
| 11 | [Employee profile](screenshots/11-employee-profile.png) | A person's shift, usual arrangement, monthly totals and leave left, with a link to the register. |
| 12 | [Policy and privacy settings](screenshots/12-policy-settings.png) | Organisation, work arrangements, attendance policy, and privacy and verification defaults. The values are illustrative and read-only; only language changes. |
| 13 | [Indonesian overview](screenshots/13-indonesian-overview.png) | The administrator overview in Bahasa Indonesia. |
| 14 | [Indonesian requests on mobile](screenshots/14-mobile-indonesian-requests.png) | An employee's leave balances and requests in Bahasa Indonesia at 375 px. |
| 15 | [Mobile navigation](screenshots/15-mobile-navigation.png) | The mobile navigation drawer for the employee role. |
| 16 | [Attendance record details](screenshots/16-attendance-record-details.png) | One record's times, arrangement, net time, status, and the policy snapshot taken when it was recorded. |

[![Desktop dashboard](screenshots/01-desktop-dashboard.png)](screenshots/01-desktop-dashboard.png)

<p>
  <a href="screenshots/02-mobile-employee-attendance.png"><img src="screenshots/02-mobile-employee-attendance.png" alt="Mobile employee attendance" width="220"></a>
  <a href="screenshots/14-mobile-indonesian-requests.png"><img src="screenshots/14-mobile-indonesian-requests.png" alt="Indonesian requests on mobile" width="220"></a>
  <a href="screenshots/15-mobile-navigation.png"><img src="screenshots/15-mobile-navigation.png" alt="Mobile navigation" width="220"></a>
</p>

[![Administrator register](screenshots/03-admin-register.png)](screenshots/03-admin-register.png)

[![Monthly reports](screenshots/04-reports.png)](screenshots/04-reports.png)

## Self-hosted application screenshots

These earlier captures come from the self-hosted application itself, running with its synthetic seed:

- [Administrator dashboard](../screenshots/dashboard.png)
- [Employee workspace on mobile, in Indonesian](../screenshots/employee-mobile.png)
- [Monthly report with department totals](../screenshots/report.png)

## Not shown

The self-hosted application keeps audit events, but the showroom has no audit view. No audit screenshot is published, so the gallery shows only what the showroom actually implements. The showroom simulates attendance, leave, corrections, administration, reports and settings with synthetic data. It never connects to an installation.
