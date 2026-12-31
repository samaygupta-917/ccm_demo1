# File structure

```
ceph-crm/
├─ app/                          Next.js routes
│  ├─ (auth)/login/page.js
│  ├─ (dashboard)/
│  │  ├─ rep/page.js
│  │  ├─ admin/page.js
│  │  └─ ceo/page.js
│  ├─ globals.css                styles, responsive layer
│  ├─ layout.js                  root layout, fonts, viewport
│  └─ page.js
├─ components/
│  ├─ layout/CrmShell.js         header, nav, main mount; loads the runtime
│  └─ shared/Overlays.js         #modal and #toast mounts
├─ lib/
│  ├─ crm-code.js                lists the modules/ files in load order (do not reorder) and joins them
│  ├─ currency.js
│  ├─ database.js
│  └─ permissions.js
├─ modules/                      runtime source, one folder per domain
│  ├─ core/                      helpers, branding (logo, letterhead, e-signature, FAB), documents (quote, order form and invoice page), seed, state,
│  │                             render, sync, fab-hook (shows the FAB only when signed in)
│  ├─ auth/                      roles, login, role-picker, portal-nav, portal-render
│  ├─ users/                     users, admin
│  ├─ leads/                     leads, status
│  ├─ accounts/                  accounts, account-info
│  ├─ contacts/                  contacts, mobile, primary, edit
│  ├─ opportunities/             board, fields, detail, attachments, modals,
│  │                             new-opportunity, portal-views, ownership, slack, tabs, permissions, record-page, files-upload,
│  │                             partners (add, edit and view), sub-tabs (cards on the right of a deal and the sub-tabs they open)
│  ├─ products/                  plans (ERP, CRM, VOIP, Hosting, Website plans and add-ons), products, catalogue-view, price-book (tiers, bundles, min/max)
│  ├─ quotations/                quote-base, records, builder, list-view, status, discount-policy, quote-flow,
│  │                             cart, default-quotes (ready to send), send-quote (email/WhatsApp, customer link #cq/, tracking, expiry)
│  │                             quote-page (the quote page), quote-cards (ARR, renewal, approvals, emails, notes below it), quote-record (its building blocks + New Quote pop-up),
│  │                             signature-sync (client e-signature always shown, open quote kept in step)
│  ├─ approvals/                 approvals-view, approval-flow, others-select, popups
│  ├─ invoices/                  create, submit-and-send, views, payment,
│  │                             billing (payments, GST invoice, overdue, Close Won prompt),
│  │                             online-pay (client payment page #pay/<token>: UPI app link + UTR, card,
│  │                             net banking, wallet; payment settings, UPI confirmation, receipts)
│  ├─ ai/                        assistant (fixed questions and built-in answers, no AI service)
│  ├─ header/                    panels, launcher, render-hook
│  ├─ settings/                  settings, theme
│  └─ teams/                     teams, home-board (quote defaults), home-dashboard (Home page), reports (dashboard report cards and full reports), leaderboard (Team view ranking), chart-filter (week/month/year/custom), demo-deals (sample deals), rep-detail
├─ public/logo.png               brand logo: header, sign-in page, browser tab icon
├─ README.md                     about the CRM, demo logins, common changes
├─ jsconfig.json
├─ next.config.js
├─ package.json
├─ .gitignore
├─ .prettierignore
└─ .prettierrc.json
```
