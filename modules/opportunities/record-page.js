// Opportunity record page (Details tab): collapsible field sections. The cards on the right are in sub-tabs.js.

const BASIC_RIGHT = RIGHT.filter((f) => !['won', 'lost', 'notes', 'desc', 'next'].includes(f[0]));
const addrRow = (label, key) => (o) => {
  const info = accountInfo(o.account),
    pen = canEditAddress(o.account)
      ? `<span class="ms" title="Edit addresses" onclick="openAccountEditor(${E(JSON.stringify(o.account))})">edit</span>`
      : '';
  return sfRow(
    label,
    `<div style="white-space:pre-wrap">${info[key] ? E(info[key]) : '–'}</div>`,
    pen
  );
};
const checkRow = (label, ok) =>
  sfRow(
    label,
    `<span class="sf-cb-ro ${ok ? 'on' : ''}" role="img" aria-label="${ok ? 'Yes' : 'No'}">${ok ? '✓' : ''}</span>`
  );
const approvedQuote = (o) =>
  S.quotes.some((q) => q.opp == o.id && ['Approved', 'Sent to client', 'Paid'].includes(q.status));
const discounts = (o) => o.items.map((i) => +i.d || 0);

const QUAL_KEYS = [
  'valDriver',
  'pain',
  'champion',
  'decisionCrit',
  'procProcess',
  'econBuyer',
  'demo',
  'nextDate',
];
const CHECK_KEYS = [
  'ckEula',
  'ckSec',
  'ckBudget',
  'ckMulti',
  'ckExec',
  'ckWorkback',
  'ckBiz',
  'ckQuote',
  'ckCLevel',
  'ckExec2',
];
// Money / number fields are stored as numbers.
const NUM_KEYS = new Set([
  'priorAmt',
  'priorArr',
  'totalFyc',
  'totalArr',
  'currentAcv',
  'priorMyr',
  'churnAmt',
  'priceLimit',
  'longestTerm',
  'y1',
  'y2',
  'y3',
  'y4',
  'y5',
  'avgContract',
  'arrOrig',
  'bestCase',
  'pullFwd',
  'renewalUsd',
  'ltcLength',
]);
const YESNO = ['', 'Yes', 'No'];

const SF_SECTIONS = [
  {
    id: 'info',
    title: 'Opportunity Information',
    left: [
      ...LEFT,
      ['chNotes', 'Channel initiated notes', 'ta'],
      ['potMatch', 'Potential matches button', 'b'],
    ],
    right: [...BASIC_RIGHT, ['yoy', 'Original YoY', 'n'], ['reasonWon', 'Reason won', 't']],
  },
  {
    id: 'address',
    title: 'Address Information',
    left: [addrRow('Billing Address', 'address'), ['acctNs', 'Account NS info', 'ta']],
    right: [addrRow('Shipping Address', 'shipping')],
  },
  {
    id: 'checklist',
    title: 'BIG Deal Check List',
    left: [
      ['ckEula', 'EULA / Contract signed', 'b'],
      ['ckSec', 'Security signed off', 'b'],
      ['ckBudget', 'Budget confirmed', 'b'],
      ['ckMulti', 'Multi-year presented to finance', 'b'],
      ['ckExec', 'Executive summary', 'b'],
    ],
    right: [
      ['ckWorkback', 'Workback plan', 'b'],
      ['ckBiz', 'Business impacted if close date not met', 'b'],
      ['ckQuote', 'Quote submitted in customer system', 'b'],
      ['ckCLevel', 'Exec (C-level) approver aware of request', 'b'],
      ['ckExec2', 'Executive summary', 'b'],
    ],
  },
  {
    id: 'renewal',
    title: 'Renewal Opportunity Information',
    left: [
      ['priorOpp', 'Prior opportunity', 't'],
      ['renewalOpp', 'Renewal opportunity', 't'],
      ['priorInv', 'Prior opp invoice number', 't'],
      ['priorAmt', 'Prior opportunity amount', 'n'],
      ['priorArr', 'Prior ARR total', 'n'],
      ['totalFyc', 'Total FYC value', 'n'],
      ['totalArr', 'Total ARR value', 'n'],
      ['currentAcv', 'Current ACV total – quote', 'n'],
    ],
    right: [
      ['renewalDate', 'Renewal date', 'd'],
      [
        'renewalStatus',
        'Renewal status',
        's',
        ['Not started', 'In Progress', 'Quoted', 'Renewed', 'Churned'],
      ],
      (o) => {
        const d = gv(o, 'renewalDate');
        return sfRow('Days left before maint renewal date', d ? days(d) : '–');
      },
      ['renewalTag', 'Renewal hashtag', 't'],
      ['priorMyr', 'Prior opp MYR', 'n'],
      ['churnAmt', 'Churn', 'n'],
      ['renewalOptOut', 'Renewal automation opt out', 'b'],
      ['priceLimit', 'Prior opp renewal price increase limit', 'n'],
    ],
  },
  {
    id: 'orders',
    title: 'Discount and Order Processing Info',
    left: [
      ['po', 'PO / Reference number', 't'],
      (o) => {
        if (!canSeeInvoices()) return '';
        const nos = S.quotes
          .filter((q) => q.opp == o.id && q.invoiceId)
          .map((q) => (S.invoices.find((i) => i.id === q.invoiceId) || {}).invoiceNo)
          .filter(Boolean);
        return sfRow('Invoice #', nos.length ? E(nos.join(', ')) : '–');
      },
      ['bookedFin', 'Booked by finance', 'b'],
      ['licDelivered', 'License info delivered', 'b'],
    ],
    right: [
      (o) =>
        sfRow(
          'Average opportunity discount',
          `${(discounts(o).reduce((a, b) => a + b, 0) / (o.items.length || 1)).toFixed(2)}%`
        ),
      (o) => sfRow('Largest line item discount', `${Math.max(0, ...discounts(o)).toFixed(2)}%`),
      ['longestTerm', 'Longest line item term', 'n'],
      (o) => checkRow('Discount has been approved', approvedQuote(o)),
    ],
  },
  {
    id: 'multiyear',
    title: 'Multi Year Billing Information',
    left: [
      ['y1', 'Year 1', 'n'],
      ['y2', 'Year 2', 'n'],
      ['y3', 'Year 3', 'n'],
      ['y4', 'Year 4', 'n'],
      ['y5', 'Year 5', 'n'],
      ['avgContract', 'Average contract value', 'n'],
      ['ltcStart', 'LTC contract start date', 'd'],
      ['ltcEnd', 'LTC contract end date', 'd'],
      ['ltcLength', 'LTC contract length', 'n'],
    ],
    right: [
      ['payType', 'Payment type', 's', ['PO', 'Credit card', 'Wire', 'Invoice']],
      ['arrOrig', 'ARR original amount', 'n'],
      ['flexInit', 'FlexPay (initial)', 'b'],
      ['flexSub', 'FlexPay (subsequent)', 'b'],
      ['priorPo', 'Prior opp PO number', 't'],
    ],
  },
  {
    id: 'extra',
    title: 'Additional Deal Information',
    left: [
      ['aceId', 'AWS ACE opportunity ID', 't'],
      ['aceStatus', 'AWS ACE status', 't'],
      ['bitbar', 'BitBar device pending', 'b'],
      ['mgrName', 'Manager name', 't'],
      ['planhat', 'Planhat opp sync', 'b'],
      ['salesPlays', 'Sales plays', 't'],
      ['notes', 'At-risk notes', 'ta'],
      ['sdrShadow', 'SDR deal shadow', 't'],
      ['closedRole', 'Closed owner role', 't'],
      ['forecastBig', 'Forecasted big deal', 'b'],
    ],
    right: [
      ['bestCase', 'Best case', 'n'],
      ['m2s', 'M2S', 'b'],
      ['m2sDisp', 'M2S disposition', 't'],
      ['entDisp', 'ENT support disposition', 't'],
      ['commit', 'Commit', 't'],
      ['jep', 'JEP', 't'],
      ['pullFwd', 'Pull forward', 'n'],
      ['renewalUsd', 'Renewal total amount USD', 'n'],
      ['awsOffer', 'AWS private offer generated', 'b'],
      ['awsOfferId', 'AWS private offer ID', 't'],
      ['awsContact', 'Date of first contact with AWS rep', 'd'],
      ['awsNext', 'Next steps with AWS', 't'],
      ['slmPlan', 'SLM / K8 plan', 't'],
      ['slmDate', 'SLM / K8 plan date', 'd'],
      ['deskStatus', 'Deal desk status', 't'],
      ['deskNotes', 'Deal desk notes', 't'],
      ['apiHub', 'API Hub upgraded customer', 't'],
      ['churn12', 'Risk / churn last 12 months', 'b'],
      ['coSell', 'Reflect / Atlassian co-sell', 'b'],
      ['dsrLink', 'Digital sales room page link', 't'],
    ],
  },
  {
    id: 'exit',
    title: 'Exit Criteria',
    left: [
      ['xValue', 'Value driver', 't'],
      ['xPain', 'Identified pain', 't'],
      ['xMap', 'MAP', 't'],
      ['xChampion', 'Champion', 't'],
      ['xTech', 'Technical fit confirmed', 'b'],
      ['xPoc', 'POC pack', 't'],
      ['competitor2', 'Competitors', 't'],
      ['xBudget', 'Prospect budget process', 't'],
      ['xEcon', 'Economic buyer', 't'],
      ['xTechWin', 'Technical win confirmed', 'b'],
    ],
    right: [
      ['procContact', 'Procurement contact', 't'],
      ['xCriteria', 'Decision criteria', 't'],
      ['xVendor', 'Vendor of choice confirmed', 'b'],
      ['xPaperwork', 'Backend paperwork started', 'b'],
    ],
  },
  {
    id: 'qual',
    title: 'Qualification Criteria',
    left: [
      ['demo', 'Most recent demo', 'd'],
      ['valDriver', 'Value driver', 't'],
      ['pain', 'Identified pain', 'ta'],
      ['decisionCrit', 'Decision criteria', 't'],
      ['procProcess', 'Procurement process', 't'],
      ['champion', 'Champion', 't'],
      ['genNotes', 'General notes', 'ta'],
      ['desc', 'Description', 'ta'],
    ],
    right: [
      (o) => {
        const filled = [...QUAL_KEYS, ...CHECK_KEYS].filter((k) => gv(o, k)).length;
        return sfRow(
          'Qualification score',
          Math.round((filled / (QUAL_KEYS.length + CHECK_KEYS.length)) * 100)
        );
      },
      ['urgency', 'Urgency', 's', ['Low', 'Medium', 'High', 'Immediate']],
      ['urgencyNote', 'Urgency details', 't'],
      ['next', 'Next step', 't'],
      ['nextDate', 'Next step date', 'd'],
      ['econBuyer', 'Economic buyer', 't'],
      ['callBrief', 'Most recent call brief – Gong', 't'],
      ['nextGong', 'Next steps – Gong', 't'],
    ],
  },
  {
    id: 'notes',
    title: 'Win / Loss',
    left: [['won', 'Why we won', 'ta']],
    right: [['lost', 'Why we lost', 'ta']],
  },
];

// Every field label, for the field-history card.
const SF_LABELS = Object.fromEntries(
  [
    ...LEFT,
    ...RIGHT,
    ...SF_SECTIONS.flatMap((s) => [...s.left, ...s.right].filter(Array.isArray)),
  ].map((f) => [f[0], f[1]])
);
function recordFieldChange(o, k, from, to) {
  (o.fh = o.fh || []).unshift({
    t: Date.now(),
    f: SF_LABELS[k] || k,
    by: roleNow().name,
    from,
    to,
  });
  o.fh = o.fh.slice(0, 100);
}

function toggleSec(id, open) {
  S.secClosed = S.secClosed || {};
  if (!!S.secClosed[id] === !open) return;
  S.secClosed[id] = !open;
  save();
}
function toggleRel(id, btn) {
  S.relClosed = S.relClosed || {};
  S.relClosed[id] = !S.relClosed[id];
  const b = document.getElementById('rel-' + id);
  if (b) b.style.display = S.relClosed[id] ? 'none' : '';
  btn.classList.toggle('shut', S.relClosed[id]);
  btn.setAttribute('aria-expanded', !S.relClosed[id]);
  save();
}

const sectionHtml = (o, s) => {
  const col = (list) => list.map((f) => (typeof f === 'function' ? f(o) : fld(o, f))).join('');
  return `<details class="sf-sec" ${(S.secClosed || {})[s.id] ? '' : 'open'} ontoggle="toggleSec('${s.id}',this.open)"><summary><span class="ms sf-chev">expand_more</span>${s.title}</summary><div class="sf-grid"><div>${col(s.left)}</div><div>${col(s.right)}</div></div></details>`;
};

// Used by the cards on the right (sub-tabs.js).
const kv = (label, v) => `<div class="sf-kv"><div>${label}</div><div>${v}</div></div>`;
const histVal = (v) => (v === true ? '✓' : v === false || v === '' || v == null ? '–' : E(v));

function recordPage(o) {
  return `<div class="space-y-3">${SF_SECTIONS.map((s) => sectionHtml(o, s)).join('')}</div>`;
}
