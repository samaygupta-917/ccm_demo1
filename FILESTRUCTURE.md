# File structure

```
ceph-crm/
├─ app/                          Next.js routes
│  ├─ (auth)/login/page.js
│  ├─ (dashboard)/
│  │  ├─ rep/page.js
│  │  ├─ admin/page.js
│  │  └─ ceo/page.js
│  ├─ api/health/route.js        liveness check
│  ├─ runtime/crm.js/route.js    joins modules/ in manifest order and serves it as /runtime/crm.js
│  ├─ globals.css                styles, responsive layer
│  ├─ layout.js                  root layout, fonts, viewport
│  └─ page.js
├─ components/
│  ├─ layout/CrmShell.js         header, nav, main mount; loads the runtime
│  └─ shared/Overlays.js         #modal and #toast mounts
├─ lib/
│  ├─ currency.js
│  ├─ database.js
│  └─ permissions.js
├─ modules/                      runtime source, one folder per domain
│  ├─ manifest.json              load order (do not reorder)
│  ├─ core/                      helpers, branding (logo, letterhead, e-signature, FAB), seed, state,
│  │                             render, sync, fab-hook (shows the FAB only when signed in)
│  ├─ auth/                      roles, login, role-picker, portal-nav, portal-render
│  ├─ users/                     users, admin
│  ├─ leads/                     leads, status
│  ├─ accounts/                  accounts, account-info
│  ├─ contacts/                  contacts, mobile, primary, edit
│  ├─ opportunities/             board, fields, detail, attachments, modals,
│  │                             new-opportunity, portal-views, ownership, slack, tabs, permissions, record-page, files-upload
│  ├─ products/                  products, catalogue-view, price-book (tiers, bundles, min/max)
│  ├─ quotations/                quote-base, records, builder, list-view, status, discount-policy, quote-flow,
│  │                             cart, send-quote (email/WhatsApp, customer link #cq/, tracking, expiry)
│  │                             quote-record (quote record page + New Quote pop-up; last override of V.quote),
│  │                             signature-sync (client e-signature always shown, open quote kept in step)
│  ├─ approvals/                 approvals-view, approval-flow, others-select, popups
│  ├─ invoices/                  create, submit-and-send, views, payment,
│  │                             billing (payments, GST invoice, overdue, Close Won prompt),
│  │                             online-pay (client payment page #pay/<token>: UPI app link + UTR, card,
│  │                             net banking, wallet; payment settings, UPI confirmation, receipts)
│  ├─ ai/                        assistant (fixed questions and built-in answers, no AI service)
│  ├─ header/                    panels, launcher, render-hook
│  ├─ settings/                  settings, theme
│  └─ teams/                     teams, home-board, home-charts (line graphs, donut), chart-filter (week/month/year/custom), rep-detail
├─ public/logo.png               brand logo: header, sign-in page, browser tab icon
├─ README.md                     about the CRM, demo logins, common changes
├─ marketing.md                  key selling points and taglines
├─ jsconfig.json
├─ next.config.js
├─ package.json
├─ .gitignore
├─ .prettierignore
└─ .prettierrc.json
```
