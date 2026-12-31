// Product groups with plans and add-ons: ERP, CRM, VOIP, Hosting and Website making.
// Admin and CEO can change every name, price and feature on the Products page.
//
// A product has these extra fields: family (group), kind ('plan' | 'addon' | ''), plan (short name on the card),
// billing ('year' | 'once'), per (what one unit is, e.g. 'user') and features (list of lines).

const OTHER_PRODUCTS = 'Other products';
// [code, name, price, one unit is a ..., billing, what is included]
const PRODUCT_GROUPS = [
  {
    name: 'ERP',
    icon: 'account_tree',
    plans: [
      [
        'ERP-STR',
        'Starter',
        9600,
        'user',
        'year',
        [
          'Accounting and GST billing',
          'Stock and purchase',
          '1 company, 1 branch',
          'Email support',
        ],
      ],
      [
        'ERP-BUS',
        'Business',
        18000,
        'user',
        'year',
        [
          'Everything in Starter',
          'Sales, projects and approvals',
          'Up to 5 branches',
          'Phone and email support',
        ],
      ],
      [
        'ERP-ENT',
        'Enterprise',
        30000,
        'user',
        'year',
        [
          'Everything in Business',
          'Multiple companies',
          'Custom reports and API access',
          'Dedicated account manager',
        ],
      ],
    ],
    addons: [
      ['ERP-HRP', 'HR and payroll module', 36000, '', 'year'],
      ['ERP-MFG', 'Manufacturing module', 48000, '', 'year'],
      ['ERP-MIG', 'Data migration', 60000, '', 'once'],
      ['ERP-TRN', 'On-site training', 15000, 'day', 'once'],
    ],
  },
  {
    name: 'CRM',
    icon: 'groups',
    plans: [
      [
        'CRM-STR',
        'Starter',
        6000,
        'user',
        'year',
        ['Leads, contacts and deals', 'Tasks and reminders', 'Mobile access', 'Email support'],
      ],
      [
        'CRM-PRO',
        'Professional',
        12000,
        'user',
        'year',
        [
          'Everything in Starter',
          'Quotations and invoices',
          'Dashboards and reports',
          'Phone and email support',
        ],
      ],
      [
        'CRM-ENT',
        'Enterprise',
        24000,
        'user',
        'year',
        [
          'Everything in Professional',
          'Approval workflows',
          'Teams, roles and API access',
          'Dedicated account manager',
        ],
      ],
    ],
    addons: [
      ['CRM-WAP', 'WhatsApp integration', 18000, '', 'year'],
      ['CRM-EML', 'Email marketing', 24000, '', 'year'],
      ['CRM-SET', 'Setup and data import', 25000, '', 'once'],
      ['CRM-TRN', 'Online training', 5000, 'session', 'once'],
    ],
  },
  {
    name: 'VOIP',
    icon: 'call',
    plans: [
      [
        'VOI-BAS',
        'Basic',
        3600,
        'user',
        'year',
        ['Internet calling app', '1 phone number', 'Voicemail', 'Call history'],
      ],
      [
        'VOI-BUS',
        'Business',
        6000,
        'user',
        'year',
        [
          'Everything in Basic',
          'Welcome menu (IVR)',
          'Call transfer and conference',
          'CRM connection',
        ],
      ],
      [
        'VOI-CAL',
        'Call Centre',
        12000,
        'user',
        'year',
        ['Everything in Business', 'Call queues', 'Live monitoring', 'Agent reports'],
      ],
    ],
    addons: [
      ['VOI-NUM', 'Extra phone number', 2400, 'number', 'year'],
      ['VOI-TOL', 'Toll-free number', 12000, 'number', 'year'],
      ['VOI-REC', 'Call recording storage', 1800, 'user', 'year'],
      ['VOI-DSK', 'IP desk phone', 4500, 'phone', 'once'],
    ],
  },
  {
    name: 'Hosting',
    icon: 'dns',
    plans: [
      [
        'HST-SHR',
        'Shared',
        3600,
        'website',
        'year',
        ['1 website', '10 GB SSD storage', '5 email accounts', 'Weekly backup'],
      ],
      [
        'HST-VPS',
        'VPS',
        24000,
        'server',
        'year',
        ['Several websites', '4 GB RAM, 80 GB SSD', 'Full server access', 'Weekly backup'],
      ],
      [
        'HST-DED',
        'Dedicated server',
        120000,
        'server',
        'year',
        ['A server only for you', '32 GB RAM, 1 TB SSD', 'Managed updates', 'Priority support'],
      ],
    ],
    addons: [
      ['HST-DOM', 'Domain name', 1200, 'domain', 'year'],
      ['HST-SSL', 'SSL certificate', 3000, 'domain', 'year'],
      ['HST-BKP', 'Daily backup', 6000, 'server', 'year'],
      ['HST-EML', 'Business email', 1500, 'mailbox', 'year'],
    ],
  },
  {
    name: 'Website making',
    icon: 'web',
    plans: [
      [
        'WEB-BAS',
        'Basic',
        25000,
        '',
        'once',
        ['Up to 5 pages', 'Works on phones', 'Contact form', '1 round of changes'],
      ],
      [
        'WEB-BUS',
        'Business',
        60000,
        '',
        'once',
        ['Up to 15 pages', 'Custom design', 'Blog and basic SEO', '3 rounds of changes'],
      ],
      [
        'WEB-SHP',
        'Online store',
        150000,
        '',
        'once',
        ['Up to 200 products', 'Cart and online payment', 'Orders and stock', 'Admin training'],
      ],
    ],
    addons: [
      ['WEB-PAG', 'Extra page', 2500, 'page', 'once'],
      ['WEB-CON', 'Content writing', 1500, 'page', 'once'],
      ['WEB-SEO', 'SEO setup', 20000, '', 'once'],
      ['WEB-AMC', 'Yearly maintenance', 18000, '', 'year'],
    ],
  },
];

// Added once to the saved product list. A code that is already in use is left as it is.
if (!S.plansAdded) {
  PRODUCT_GROUPS.forEach((g) =>
    [...g.plans.map((x) => ['plan', ...x]), ...g.addons.map((x) => ['addon', ...x])].forEach(
      ([kind, code, title, price, per, billing, features]) => {
        if (S.products.some((p) => p.code === code)) return;
        S.products.push({
          id: code,
          code,
          name: `${g.name} ${kind === 'plan' ? title + ' plan' : '- ' + title}`,
          plan: title,
          family: g.name,
          kind,
          per,
          billing,
          features: features || [],
          listPrice: price,
          minPrice: Math.round(price * 0.85),
          maxPrice: Math.round(price * 1.25),
          active: true,
        });
      }
    )
  );
  S.plansAdded = true;
}

// ---------- helpers used by the Products page, the quote and new opportunities ----------
const familyOf = (p) => p.family || OTHER_PRODUCTS;
const familyIcon = (name) =>
  (PRODUCT_GROUPS.find((g) => g.name === name) || { icon: 'inventory_2' }).icon;
// Groups that have products, in a fixed order: the five above, groups added by the user, then other products.
function productFamilies(list) {
  const used = [...new Set(list.map(familyOf))],
    known = PRODUCT_GROUPS.map((g) => g.name);
  return [
    ...known.filter((n) => used.includes(n)),
    ...used.filter((n) => !known.includes(n) && n !== OTHER_PRODUCTS),
    ...used.filter((n) => n === OTHER_PRODUCTS),
  ];
}
const activeProducts = () => S.products.filter((p) => p.active !== false);
// "per user, per year", "per page, one time". Empty for a product without a billing type.
const productUnit = (p) =>
  p.billing
    ? [p.per && `per ${p.per}`, p.billing === 'once' ? 'one time' : 'per year']
        .filter(Boolean)
        .join(', ')
    : '';
// One line of a quote or deal. On a multi-year quote the yearly price covers the whole term.
function productItem(p, q, years = 1) {
  const once = p.billing === 'once',
    long = years > 1 && !once,
    i = {
      n: long ? `${p.name} (${years} years)` : p.name,
      c: p.code,
      p: long ? p.listPrice * years : p.listPrice,
      q,
      d: 0,
    };
  if (p.billing)
    i.unit = long ? productUnit(p).replace('per year', `${years} years`) : productUnit(p);
  if (once) i.once = true;
  return i;
}
// Code and unit under a product name on quotes, order forms and invoices.
const itemSub = (i) => i.c + (i.unit ? ` · ${i.unit}` : '');
const recurringTotal = (items) =>
  items.filter((i) => !i.once).reduce((a, i) => a + i.p * i.q * (1 - (+i.d || 0) / 100), 0);

// Plan as a card. act: buttons at the bottom.
function planCard(p, act, on = false) {
  return `<div class="pc-plan ${on ? 'on' : ''} ${p.active === false ? 'off' : ''}"><b>${E(p.plan || p.name)}</b><div class="pc-price">${M(p.listPrice)}<small>${E(productUnit(p))}</small></div><ul>${(p.features || []).map((f) => `<li><span class="ms">check</span>${E(f)}</li>`).join('')}</ul><div class="pc-act">${act}</div></div>`;
}
const familyTabs = (families, current, js) =>
  `<div class="pc-tabs" role="tablist">${families
    .map(
      (f, k) =>
        `<button type="button" role="tab" aria-selected="${f === current}" class="${f === current ? 'on' : ''}" onclick="${js}(${k})"><span class="ms">${familyIcon(f)}</span>${E(f)}</button>`
    )
    .join('')}</div>`;
