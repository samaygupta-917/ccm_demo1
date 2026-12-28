# Ceph CRM

A sales CRM demo built with Next.js: leads, accounts, contacts, opportunities, quotations, approvals and GST invoices, with a separate view for each role.

All data is demo data saved in your browser (localStorage). There is no database.

## About the CRM

Ceph CRM keeps the whole sales process in one place, from the first lead to the final payment. Sales teams can see every deal, what stage it is in and what to do next.

How a deal moves through it:

1. **Lead:** a new enquiry is added and followed up.
2. **Opportunity:** a promising lead becomes a deal, with an amount, a close date and an assigned rep.
3. **Quotation:** products, prices and discounts go into a quote, which is sent for approval.
4. **Approval:** Admin or CEO approves or rejects it, based on the discount.
5. **Client:** the client opens the quote from a link and accepts it with an e-signature.
6. **Invoice and payment:** a GST invoice is created, payments are recorded and the deal is marked Closed Won.

Each person sees only what their role allows. Reps focus on their own deals, while Senior Reps, Admins and the CEO see the full pipeline. Amounts are in Indian Rupees (₹).

## Demo logins

| Role       | Username | Password   | What they can do                                                                          |
| ---------- | -------- | ---------- | ----------------------------------------------------------------------------------------- |
| CEO        | `ceo`    | `ceo123`   | Sees everything, approves any discount, creates Admin and Rep accounts                    |
| Admin      | `admin`  | `admin123` | Sees everything, approves discounts up to a set limit (5% at first), creates Rep accounts |
| Senior Rep | `dan`    | `rep123`   | Sees all opportunities and teams, adds and reassigns opportunities. No invoices           |
| Rep        | `rep`    | `rep123`   | Works on their own deals, views the team's under My team. No invoices                     |

Only Admin and CEO can see how long a rep spends in the portal (Home → Team, and the rep's details page). Only an Admin can add opportunity partners.

These logins are for the demo only and are checked in the browser. Add server-side login before using real data.

## Features

- **Opportunities:** board and list views, tabs with sub-tabs for quotes, invoices and related lists, stages, tasks, files, activity and team view
- **Quotations:** default quotes that can be sent without approval, four PDF types (quote or order form, with or without discount), quote builder, discount approval, customer link and e-signature
- **Invoices:** GST invoices, part payments, overdue reminders and a client payment page
- **Dashboard:** open and expired pipeline, stages, next steps, churn and won revenue, plus revenue against target, pipeline health, weighted forecast and next quarter key deals. Each of these four opens a full report in a new tab, with Excel download and print. The Team view has the leaderboard (top three, highlights, team against team, ranking by period) and rep activity. Graphs over time can show a week, month, year or custom dates
- **Assistant:** fixed questions with built-in answers from the CRM data. It does not use an AI service
- **Appearance:** light, dark or system theme

## Keyboard shortcuts

| Shortcut  | Action                          |
| --------- | ------------------------------- |
| Ctrl + K  | Search                          |
| Ctrl + J  | Open or close the assistant     |
| Alt + 1-9 | Switch opportunity tab          |
| F2        | Rename opportunity tab          |
| Esc       | Close dialogs, menus or go back |

## Common changes

| To change                       | Edit                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| Logo                            | Replace `public/logo.png`, keeping the same name                                             |
| Logo on quotes and invoices     | Sign in as Admin or CEO, then Settings → Company & GST                                       |
| Assistant questions and answers | `modules/ai/assistant.js`                                                                    |
| Colours, marble and glass       | Top and bottom of `app/globals.css`; pictures `public/marble-light.webp`, `marble-dark.webp` |
| Demo data                       | `modules/core/seed.js`, `modules/teams/teams.js` and `modules/teams/demo-deals.js`           |

To start again with fresh demo data, use Settings → Data management.

## Project structure

- `app/`: Next.js pages, styles and routes
- `components/`: page shell
- `modules/`: the CRM code, one folder per area
- `public/`: logo only

`lib/crm-code.js` lists the files in `modules/` and joins them for the page. Do not reorder the list; add a new file's path there. See [FILESTRUCTURE.md](FILESTRUCTURE.md) for the full list.
