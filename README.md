# Ceph CRM

A sales CRM demo built with Next.js: leads, accounts, contacts, opportunities, quotations, approvals and GST invoices, with a separate view for each role.

All data is demo data saved in your browser (localStorage). There is no database.

## Run it

You need Node.js 18.17 or newer.

```bash
git clone -b v1 https://github.com/samaygupta-917/ccm_demo1.git
cd ccm_demo1
npm install
npm run dev
```

Open http://localhost:3000.

For a production build:

```bash
npm run build
npm start
```

The page loads Tailwind CSS from its CDN, so the browser needs an internet connection.

## Demo logins

| Role       | Username | Password   | What they can do                                                                          |
| ---------- | -------- | ---------- | ----------------------------------------------------------------------------------------- |
| CEO        | `ceo`    | `ceo123`   | Sees everything, approves any discount, creates Admin and Rep accounts                    |
| Admin      | `admin`  | `admin123` | Sees everything, approves discounts up to a set limit (5% at first), creates Rep accounts |
| Senior Rep | `dan`    | `rep123`   | Sees all opportunities and teams, adds and reassigns opportunities. No invoices           |
| Rep        | `rep`    | `rep123`   | Works on their own deals, views their team's deals. No invoices                           |

These logins are for the demo only and are checked in the browser. Add server-side login before using real data.

## Features

- **Opportunities:** board and list views, stages, tasks, files, activity and team view
- **Quotations:** quote builder, discount approval, customer link and e-signature
- **Invoices:** GST invoices, part payments, overdue reminders and a client payment page
- **Dashboard:** pipeline, forecast, rep activity and targets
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

| To change                       | Edit                                                                    |
| ------------------------------- | ----------------------------------------------------------------------- |
| Logo                            | Replace `public/logo.png`, keeping the same name                        |
| Logo on quotes and invoices     | Sign in as Admin or CEO, then Settings → Company & GST                  |
| Colours                         | The variables at the top of `app/globals.css`, and its dark theme block |
| Assistant questions and answers | `modules/ai/assistant.js`                                               |
| Demo data                       | `modules/core/seed.js` and `modules/teams/teams.js`                     |

To start again with fresh demo data, use Settings → Data management.

## Project structure

- `app/`: Next.js pages, styles and routes
- `components/`: page shell
- `modules/`: the CRM code, one folder per area
- `modules/manifest.json`: the order the modules load in. Do not reorder it; add a new file's path here
- `public/`: logo only

`app/runtime/crm.js/route.js` joins the files in `modules/` and serves them to the browser. See [FILESTRUCTURE.md](FILESTRUCTURE.md) for the full list.
