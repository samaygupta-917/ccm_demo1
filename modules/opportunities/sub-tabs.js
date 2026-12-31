// Sub-tabs of an open opportunity. Clicking a quote, invoice, product, contact or "View All" on the deal opens
// it in a sub-tab below the deal's own tab, so the deal stays open next to it.
// Quotes and invoices use their normal pages; everything else is drawn by V['opp-item'] below.

// S.subTabs = { dealId: { open: ['quote:Q-1005', 'list:products'], on: key or null, item: last 'opp-item' key } }
const RECORD_ROUTES = ['#opp-detail', '#opp-item', '#quote', '#invoice-detail'];
const subState = (id) => {
  S.subTabs = S.subTabs || {};
  return (S.subTabs[id] = S.subTabs[id] || { open: [], on: null, item: null });
};
const subRef = (key) => key.slice(key.indexOf(':') + 1);

// ---------- sample history for the demo deals (worked out when needed, not stored) ----------
function sampleHistory(o) {
  const none = { stages: [], fields: [] };
  if (o.id > 30 && !o.demo) return none; // a deal someone created: only its real history
  const oldest = (o.sh || [])[o.sh ? o.sh.length - 1 : 0],
    top = oldest ? ST.indexOf(oldest.stage) - 1 : o.stage,
    by = ownerLabel(o.owner),
    dayMs = 864e5;
  if (top < 0) return none;
  const r = demoRandom('history' + o.id),
    closed = o.stage === 5 ? new Date(o.close + 'T11:00').getTime() : Date.now() - 2 * dayMs,
    end = Math.min(closed, Date.now() - 36e5, oldest ? oldest.t - dayMs : Infinity),
    firstAmount = Math.round((o.amount * (1.05 + r * 0.2)) / 1000) * 1000,
    at = (i) => end - (top - i) * (5 + r * 6) * dayMs - i * 47 * 6e4,
    stages = [],
    fields = [];
  for (let i = top; i >= 0; i--) {
    const name = i === 5 && o.lost ? 'Closed Lost' : ST[i];
    stages.push({
      stage: name,
      amount: i < 2 && top > 1 ? firstAmount : o.amount,
      close: o.close,
      by,
      t: at(i),
    });
    if (i) fields.push({ f: 'Stage', from: ST[i - 1], to: name, by, t: at(i) });
    if (i === 2)
      fields.push({ f: 'Amount', from: M(firstAmount), to: M(o.amount), by, t: at(i) - 6e5 });
  }
  return { stages, fields };
}
const stageHistory = (o) => {
  const list = [...(o.sh || []), ...sampleHistory(o).stages];
  return list.length
    ? list
    : [
        {
          stage: o.lost ? 'Closed Lost' : ST[o.stage],
          amount: o.amount,
          close: o.close,
          by: '',
          t: 0,
        },
      ];
};
const fieldHistory = (o) => [...(o.fh || []), ...sampleHistory(o).fields].sort((a, b) => b.t - a.t);

// ---------- records shown on the cards ----------
const dealQuotes = (o) => S.quotes.filter((q) => q.opp == o.id);
const dealInvoices = (o) => (canSeeInvoices() ? S.invoices.filter((i) => i.opp == o.id) : []);
const dealNotes = (o) => (S.acts[o.id] || []).filter((a) => a.k === 'note_alt');
const dealRenewals = (o) => S.opps.filter((x) => x.renewalOf == o.id || x.id == o.renewalOf);
const lineTotal = (i) => i.p * i.q * (1 - (+i.d || 0) / 100);
const contactInfo = (name) => S.contacts.find((x) => x[0] == name) || [];

const subLink = (o, key, label) =>
  `<a class="sf-link" role="button" tabindex="0" onclick="openSub(${o.id},${E(JSON.stringify(key))})" onkeydown="if(event.key==='Enter')this.click()">${E(label)}</a>`;
const subRow = (o, key, cells) =>
  `<tr class="r" onclick="openSub(${o.id},${E(JSON.stringify(key))})">${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
const plainRow = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;

// Each entry is one card on the right of the deal and one "View All" page.
// rows(o): the records · card(r, o): one record on the card · heads + line(r, o): the full table
// foot(o): something extra below the records · add: [label, script] button · body(o): a page of its own instead of a table
const REL_LISTS = {
  contacts: {
    title: 'Contact Roles',
    icon: 'groups',
    color: '#7a5a1e',
    rows: (o) => roles(o),
    add: () => ['Add', "modal('role')"],
    card: (r, o) =>
      `${subLink(o, 'contact:' + r.name, r.name)}${r.primary ? ' <span class="chip ok">Primary</span>' : ''}${kv('Role', E(r.role))}${kv('Title', E(contactInfo(r.name)[1] || '–'))}${kv('Phone', E(contactInfo(r.name)[4] || '–'))}`,
    heads: ['Name', 'Role', 'Title', 'Email', 'Phone'],
    line: (r, o) => {
      const c = contactInfo(r.name);
      return subRow(o, 'contact:' + r.name, [
        `<b>${E(r.name)}</b>${r.primary ? ' <span class="chip ok">Primary</span>' : ''}`,
        E(r.role),
        E(c[1] || '–'),
        E(c[3] || '–'),
        E(c[4] || '–'),
      ]);
    },
  },
  partners: {
    title: 'Opportunity Partners',
    icon: 'handshake',
    color: '#c2410c',
    rows: (o) => o.partners || [],
    add: () => (canAddPartner() ? ['Add', "modal('partner')"] : null),
    // card, table and total: see partners.js
  },
  renewal: {
    title: 'Corresponding Renewal',
    icon: 'autorenew',
    color: '#d9480f',
    rows: dealRenewals,
    add: (o) =>
      canAddOpportunity() && !S.opps.some((x) => x.renewalOf == o.id)
        ? ['Create', `createRenewal(${o.id})`]
        : null,
    card: (x, o) =>
      `<a class="sf-link" onclick="nav('opp-detail',${x.id})">${E(x.name)}</a>${kv('Type', x.renewalOf == o.id ? 'Renewal' : 'Earlier deal')}${kv('Account Name', E(x.account))}${kv('Close Date', fd(x.close))}`,
    heads: ['Opportunity', 'Type', 'Account', 'Amount', 'Close date'],
    line: (x, o) =>
      `<tr class="r" onclick="nav('opp-detail',${x.id})"><td><b>${E(x.name)}</b></td><td>${x.renewalOf == o.id ? 'Renewal' : 'Earlier deal'}</td><td>${E(x.account)}</td><td>${M(x.amount)}</td><td>${fd(x.close)}</td></tr>`,
  },
  products: {
    title: 'Products',
    icon: 'inventory_2',
    color: '#e8590c',
    rows: (o) => o.items,
    card: (i, o) =>
      `${subLink(o, 'product:' + i.c, i.n)}${kv('Product Code', E(i.c))}${kv('Quantity', i.q)}${kv('List Price', M(i.p))}${+i.d ? kv('Discount', (+i.d).toFixed(2) + '%') : ''}${kv('Total Price', M(lineTotal(i)))}`,
    heads: ['Product', 'Code', 'Quantity', 'List price', 'Discount', 'Total'],
    line: (i, o) =>
      subRow(o, 'product:' + i.c, [
        `<b>${E(i.n)}</b>`,
        E(i.c),
        i.q,
        M(i.p),
        (+i.d || 0).toFixed(2) + '%',
        `<b>${M(lineTotal(i))}</b>`,
      ]),
  },
  quotes: {
    title: 'Quotes',
    icon: 'request_quote',
    color: '#8a6414',
    rows: dealQuotes,
    add: (o) => ['New quote', `openQuote(${o.id})`],
    card: (q, o) => {
      const sent = (q.sends || [])[(q.sends || []).length - 1],
        views = q.views || [];
      return `${subLink(o, 'quote:' + q.no, q.no)}${q.isDefault ? ' <span class="chip">Default</span>' : ''}${kv('Quote Name', E(q.name || '–'))}${kv('Status', quoteStatusChip(q))}${kv('Price', `<b>${M(quoteTotal(q))}</b>`)}${sent ? kv('Sent', E((sent.channel === 'email' ? 'Email' : 'WhatsApp') + ' · ' + sent.to)) : ''}${views.length ? kv('Opened', `${views.length}× · ${ago(views[views.length - 1].at)}`) : ''}${q.customer ? kv('Customer', E(q.customer.status)) : ''}${kv('Expiration Date', q.exp ? fd(q.exp) : '–')}`;
    },
    foot: defaultQuotesHtml,
    heads: ['Quote', 'Name', 'Status', 'Discount', 'Total', 'Expires'],
    line: (q, o) =>
      subRow(o, 'quote:' + q.no, [
        `<b>${E(q.no)}</b>`,
        E(q.name || '–'),
        `<span class="chip ${quoteStatusInfo(q).tone}">${quoteStatusInfo(q).text}</span>`,
        quoteDiscount(q).toFixed(2) + '%',
        `<b>${M(quoteTotal(q))}</b>`,
        q.exp ? fd(q.exp) : '–',
      ]),
  },
  invoices: {
    title: 'Invoices',
    icon: 'receipt_long',
    color: '#7a4a2a',
    show: () => canSeeInvoices(),
    rows: dealInvoices,
    card: (i, o) =>
      `${subLink(o, 'invoice:' + i.id, i.invoiceNo)}${kv('Quote', E(i.quoteNo))}${kv('Status', invStatusChip(i))}${kv('Payable', M(invPayable(i)))}${kv('Balance', `<b>${M(invBalance(i))}</b>`)}`,
    heads: ['Invoice no.', 'Quote', 'Status', 'Payable', 'Balance', 'Due'],
    line: (i, o) =>
      subRow(o, 'invoice:' + i.id, [
        `<b>${E(i.invoiceNo)}</b>`,
        E(i.quoteNo),
        invStatusChip(i),
        M(invPayable(i)),
        `<b>${M(invBalance(i))}</b>`,
        fd(invDueDate(i)),
      ]),
  },
  notes: {
    title: 'Notes',
    icon: 'sticky_note_2',
    color: '#a61e4d',
    rows: dealNotes,
    add: (o) => ['Add', `openSub(${o.id},'list:notes')`],
    card: (n) =>
      `<div>${E(hideInvoiceRefs(n.x))}</div><div class="mut text-xs">${n.by ? E(n.by) + ', ' : ''}${ago(n.t)}</div>`,
    body: (o) =>
      (canEditOpp(o)
        ? `<form class="sub-form" onsubmit="addDealNote(event)"><label class="block"><span class="mut">New note</span><textarea class="inp mt-1" name="x" rows="3" maxlength="1000" required placeholder="Write a note about this deal"></textarea></label><div class="flex justify-end mt-2"><button class="btn btn-p">Save note</button></div></form>`
        : '') +
      (dealNotes(o)
        .map(
          (n) =>
            `<div class="sub-line"><div style="white-space:pre-wrap">${E(hideInvoiceRefs(n.x))}</div><div class="mut text-xs mt-1">${n.by ? E(n.by) + ', ' : ''}${whenText(n.t)}</div></div>`
        )
        .join('') || '<p class="mut sub-line">No notes yet.</p>'),
  },
  files: {
    title: 'Files',
    icon: 'attach_file',
    color: '#5f6b7a',
    rows: (o) => o.attachments || [],
    add: (o) => ['Upload', `openSub(${o.id},'list:files')`],
    card: (f) => fileRow(f),
    body: (o) =>
      `<div class="sub-form">${canEditOpp(o) ? filesCardBody(o.attachments || [], Infinity) : (o.attachments || []).map(fileRow).join('') || '<p class="mut">No files yet.</p>'}</div>`,
  },
  stage: {
    title: 'Stage History',
    icon: 'timeline',
    color: '#231f1a',
    rows: stageHistory,
    card: (s) =>
      `${kv('Stage', E(s.stage))}${kv('Amount', M(s.amount))}${kv('Probability (%)', stageChance(s.stage))}${kv('Close Date', s.close ? fd(s.close) : '–')}${kv('Last Modified By', E(s.by || '–'))}${kv('Last Modified', s.t ? whenText(s.t) : '–')}`,
    heads: ['Stage', 'Amount', 'Probability', 'Close date', 'Changed by', 'Changed on'],
    line: (s) =>
      plainRow([
        `<b>${E(s.stage)}</b>`,
        M(s.amount),
        stageChance(s.stage),
        s.close ? fd(s.close) : '–',
        E(s.by || '–'),
        s.t ? whenText(s.t) : '–',
      ]),
  },
  fieldhist: {
    title: 'Opportunity Field History',
    icon: 'history',
    color: '#e8590c',
    rows: fieldHistory,
    card: (h) =>
      `${kv('Date', whenText(h.t))}${kv('Field', E(h.f))}${kv('User', E(h.by))}${kv('Original Value', histVal(h.from))}${kv('New Value', histVal(h.to))}`,
    heads: ['Date', 'Field', 'User', 'Original value', 'New value'],
    line: (h) =>
      plainRow([whenText(h.t), `<b>${E(h.f)}</b>`, E(h.by), histVal(h.from), histVal(h.to)]),
  },
  acts: {
    title: 'Activities',
    icon: 'event_note',
    color: '#8f6b2c',
    rows: (o) => S.acts[o.id] || [],
    card: (a) =>
      `<div class="flex gap-2"><span class="ms mut">${E(a.k || 'sync')}</span><div><div>${E(hideInvoiceRefs(a.x))}</div><div class="mut text-xs">${ago(a.t)}</div></div></div>`,
    heads: ['', 'Activity', 'By', 'When'],
    line: (a) =>
      plainRow([
        `<span class="ms mut">${E(a.k || 'sync')}</span>`,
        E(hideInvoiceRefs(a.x)),
        E(a.by || '–'),
        whenText(a.t),
      ]),
  },
};
const stageChance = (name) => (name === 'Closed Lost' ? '0%' : `${PR[ST.indexOf(name)] ?? 0}%`);
const relLists = (o) => Object.entries(REL_LISTS).filter(([, l]) => !l.show || l.show(o));
const countText = (n) => (n > 3 ? '3+' : String(n));

// ---------- cards on the right of the deal ----------
function relCard(o, id, l) {
  const rows = l.rows(o),
    add = l.add && canEditOpp(o) && l.add(o),
    closed = (S.relClosed || {})[id];
  return `<section class="sf-rel"><div class="sf-rel-h"><span class="sf-ic" style="background:${l.color}"><span class="ms">${l.icon}</span></span><b class="flex-1">${l.title} (${countText(rows.length)})</b>${add ? `<button type="button" class="btn" onclick="${E(add[1])}">${add[0]}</button>` : ''}<button type="button" class="sf-fold${closed ? ' shut' : ''}" aria-expanded="${!closed}" aria-controls="rel-${id}" aria-label="Show or hide ${l.title}" onclick="toggleRel('${id}',this)"><span class="ms">arrow_drop_down</span></button></div><div id="rel-${id}" style="${closed ? 'display:none' : ''}">${
    rows.length
      ? `<div class="sf-rel-b">${rows
          .slice(0, 3)
          .map((r) => `<div class="sf-rec">${l.card(r, o)}</div>`)
          .join(
            ''
          )}</div>${l.foot ? l.foot(o) : ''}<button type="button" class="sf-viewall" onclick="openSub(${o.id},'list:${id}')">View All</button>`
      : ''
  }</div></section>`;
}
function sidebarHtml(o) {
  const lists = relLists(o);
  return (
    `<section class="sf-rel"><div class="sf-rel-h"><b class="flex-1">Related List Quick Links</b></div><div class="sf-rel-b grid grid-cols-2 gap-1 py-2">${lists
      .map(
        ([id, l]) =>
          `<a class="rep-link" onclick="openSub(${o.id},'list:${id}')">${l.title.replace(/Opportunity |Corresponding /, '')} (${countText(l.rows(o).length)})</a>`
      )
      .join('')}</div></section>` + lists.map(([id, l]) => relCard(o, id, l)).join('')
  );
}

function addDealNote(e) {
  e.preventDefault();
  const o = cur(),
    x = e.target.elements.x.value.trim();
  if (!x || !canEditOpp(o)) return;
  (S.acts[o.id] = S.acts[o.id] || []).unshift({
    k: 'note_alt',
    x,
    t: Date.now(),
    uid: S.authUser,
    by: roleNow().name,
  });
  save();
  toast('Note saved');
  render();
}
// A new deal for next year with the same account, owner and products.
function createRenewal(id) {
  const o = S.opps.find((x) => x.id == id);
  if (!o || !canAddOpportunity()) return toast(NO_ADD_OPP_MSG);
  if (S.opps.some((x) => x.renewalOf == o.id)) return;
  // one-time work (website, setup, training) is not sold again at renewal
  const again = o.items.filter((i) => !i.once),
    part = again.length > 0 && again.length < o.items.length;
  const close = keyDate(String(o.close).slice(0, 10));
  close.setFullYear(close.getFullYear() + 1);
  S.opps.push({
    id: Math.max(...S.opps.map((x) => x.id)) + 1,
    name: `${o.name} (renewal)`,
    account: o.account,
    amount: part ? Math.round(recurringTotal(again)) : o.amount,
    stage: 0,
    close: dayKey(close),
    owner: o.owner,
    next: '',
    items: clone(part ? again : o.items),
    socials: clone(o.socials || {}),
    attachments: [],
    renewalOf: o.id,
  });
  save();
  toast('Renewal created');
  render();
}

// ---------- opening, switching and closing sub-tabs ----------
let quoteEdits = {}; // unsaved changes on a quote while another sub-tab is open
const quoteChanged = (q) => {
  const saved = S.quotes.find((x) => x.no === q.no);
  return saved && saved.status === q.status && JSON.stringify(saved) !== JSON.stringify(q);
};
function openSub(id, key) {
  const o = S.opps.find((x) => x.id == id);
  if (!o) return;
  if (location.hash === '#quote' && S.qd) {
    if (quoteChanged(S.qd)) quoteEdits[S.qd.no] = S.qd;
    else delete quoteEdits[S.qd.no];
  }
  if (!key) return nav('opp-detail', o.id);
  const ref = subRef(key);
  if (key.startsWith('quote:')) {
    const editing = quoteEditing[ref]; // still being edited when its sub-tab was left
    openQuoteRecord(ref);
    const mine = quoteEdits[ref];
    delete quoteEdits[ref];
    if (mine && S.qd && S.qd.no === ref && mine.status === S.qd.status) {
      S.qd = mine;
      if (editing) quoteEditing[ref] = true;
      if (location.hash === '#quote') render();
    }
    return;
  }
  if (key.startsWith('invoice:')) return openInvoice(ref);
  subState(o.id).item = key;
  nav('opp-item', o.id);
  scrollTo(0, 0);
}
// A deal's tab returns to the sub-tab that was open last; clicking the tab you are on goes to the deal itself.
function openDealTab(id) {
  const st = subState(id);
  openSub(id, tabIsActive(id) ? null : subIsValid(id, st.on) ? st.on : null);
}
function closeSub(id, key, ev) {
  if (ev) ev.stopPropagation();
  const st = subState(id),
    i = st.open.indexOf(key),
    wasOn = tabIsActive(id) && st.on === key;
  if (i < 0) return;
  st.open.splice(i, 1);
  if (st.on === key) st.on = null;
  save();
  if (wasOn) openSub(id, st.open[i] || st.open[i - 1] || null);
  else drawSubTabs();
  delete quoteEdits[subRef(key)];
}

// Invoices open inside their deal's tab as well.
const openInvoiceBeforeSubTabs = openInvoice;
openInvoice = function (id) {
  const inv = S.invoices.find((x) => x.id === id);
  if (inv && canSeeInvoices() && S.opps.some((o) => o.id == inv.opp)) S.cur = inv.opp;
  return openInvoiceBeforeSubTabs.apply(this, arguments);
};

// What a sub-tab shows, or null when the record no longer exists or may not be seen.
function subInfo(o, key) {
  if (!o || !key) return null;
  const ref = subRef(key);
  if (key.startsWith('list:')) {
    const l = REL_LISTS[ref];
    return l && (!l.show || l.show(o)) ? { icon: l.icon, label: l.title } : null;
  }
  if (key.startsWith('quote:'))
    return canEditOpp(o) &&
      (dealQuotes(o).some((q) => q.no === ref) || (S.qd && S.qd.no === ref && S.qd.opp == o.id))
      ? { icon: 'request_quote', label: ref }
      : null;
  if (key.startsWith('invoice:')) {
    const i = dealInvoices(o).find((x) => x.id === ref);
    return i ? { icon: 'receipt_long', label: i.invoiceNo } : null;
  }
  if (key.startsWith('product:')) {
    const i = o.items.find((x) => x.c === ref);
    return i ? { icon: 'inventory_2', label: i.n } : null;
  }
  if (key.startsWith('contact:'))
    return roles(o).some((r) => r.name === ref) ? { icon: 'person', label: ref } : null;
  return null;
}
const subIsValid = (id, key) =>
  !!subInfo(
    S.opps.find((o) => o.id == id),
    key
  );

// The deal whose page, quote, invoice or list is on screen.
function dealOnScreen() {
  const h = location.hash;
  if (!RECORD_ROUTES.includes(h)) return null;
  const inv = h === '#invoice-detail' && S.invoices.find((i) => i.id === S.currentInvoice),
    id = h === '#invoice-detail' ? inv && inv.opp : h === '#quote' ? S.qd && S.qd.opp : S.cur;
  return S.opps.find((o) => o.id == id) || null;
}
// The key of the sub-tab on screen, or null on the deal itself.
function subKeyNow(o) {
  const h = location.hash;
  if (h === '#quote') return 'quote:' + S.qd.no;
  if (h === '#invoice-detail') return 'invoice:' + S.currentInvoice;
  return h === '#opp-item' ? subState(o.id).item : null;
}
function drawSubTabs() {
  const header = document.querySelector('header');
  if (!header) return;
  let bar = document.getElementById('sub-tabs');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'sub-tabs';
    bar.className = 'rec-tabs sub-tabs';
    bar.setAttribute('aria-label', 'Open records of this opportunity');
    header.appendChild(bar);
  }
  const o = dealOnScreen(),
    key = o && subKeyNow(o),
    shown = !!(S.authUser && o && teamVisibleOpps().includes(o));
  if (shown) {
    const st = subState(o.id),
      before = JSON.stringify(st);
    if (key && !st.open.includes(key)) st.open.push(key);
    st.open = st.open.filter((k) => subInfo(o, k));
    st.on = st.open.includes(key) ? key : null;
    if (JSON.stringify(st) !== before) save();
    bar.innerHTML =
      `<div class="sub-tab${st.on ? '' : ' on'}"><button type="button" onclick="openSub(${o.id})"><span class="ms">handshake</span><span class="rec-tab-name">${E(tabLabel(o.id))}</span></button></div>` +
      st.open
        .map((k) => {
          const info = subInfo(o, k),
            js = E(JSON.stringify(k));
          return `<div class="sub-tab${k === st.on ? ' on' : ''}" title="${E(info.label)}"><button type="button" ${k === st.on ? 'aria-current="page"' : ''} onclick="openSub(${o.id},${js})"><span class="ms">${info.icon}</span><span class="rec-tab-name">${E(info.label)}</span></button><button type="button" class="rec-tab-x" aria-label="Close ${E(info.label)}" onclick="closeSub(${o.id},${js},event)"><span class="ms">close</span></button></div>`;
        })
        .join('');
    const on = bar.querySelector('.on');
    if (on) bar.scrollLeft = Math.max(0, on.offsetLeft - bar.clientWidth / 2 + on.offsetWidth / 2);
  }
  bar.style.display = shown && subState(o.id).open.length ? 'flex' : 'none';
}

// ---------- pages for lists, products and contacts ----------
function subPage(o, icon, color, title, buttons, body) {
  return `<div class="card sub-page"><div class="sub-page-h"><span class="sf-ic" style="background:${color}"><span class="ms">${icon}</span></span><div class="flex-1"><h1 class="text-xl font-bold">${title}</h1><a class="rep-link" onclick="openSub(${o.id})">${E(o.name)}</a></div>${buttons}</div>${body}</div>`;
}
const factList = (pairs) =>
  `<dl class="sub-facts">${pairs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
V['opp-item'] = () => {
  const o = cur();
  if (!o || !teamVisibleOpps().includes(o)) return V.opps();
  const key = subState(o.id).item;
  if (!subInfo(o, key)) return V['opp-detail']();
  const ref = subRef(key),
    can = canEditOpp(o);
  if (key.startsWith('product:')) {
    const i = o.items.find((x) => x.c === ref);
    return subPage(
      o,
      'inventory_2',
      REL_LISTS.products.color,
      E(i.n),
      can ? `<button class="btn" onclick="openQuote(${o.id})">Edit in a quote</button>` : '',
      factList(
        [
          ['Product code', E(i.c)],
          i.unit && ['Billing', E(i.unit)],
          ['Quantity', i.q],
          ['List price', M(i.p)],
          ['Discount', (+i.d || 0).toFixed(2) + '%'],
          ['Price after discount', M(lineTotal(i) / (i.q || 1))],
          ['Total price', `<b>${M(lineTotal(i))}</b>`],
        ].filter(Boolean)
      )
    );
  }
  if (key.startsWith('contact:')) {
    const r = roles(o).find((x) => x.name === ref),
      c = contactInfo(ref);
    return subPage(
      o,
      'person',
      REL_LISTS.contacts.color,
      `${E(ref)}${r.primary ? ' <span class="chip ok">Primary</span>' : ''}`,
      '',
      factList([
        ['Role on this deal', E(r.role)],
        ['Title', E(c[1] || '–')],
        ['Account', E(c[2] || o.account)],
        ['Email', c[3] ? `<a class="rep-link" href="mailto:${E(c[3])}">${E(c[3])}</a>` : '–'],
        ['Phone', c[4] ? `<a class="rep-link" href="tel:${E(c[4])}">${E(c[4])}</a>` : '–'],
      ])
    );
  }
  const l = REL_LISTS[ref],
    rows = l.rows(o),
    add = l.add && can && !l.body && l.add(o);
  return subPage(
    o,
    l.icon,
    l.color,
    `${l.title} (${rows.length})`,
    add ? `<button class="btn btn-p" onclick="${E(add[1])}">${add[0]}</button>` : '',
    l.body
      ? l.body(o)
      : rows.length
        ? `<div class="overflow-x-auto"><table><thead><tr>${l.heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => l.line(r, o)).join('')}</tbody></table></div>${l.foot ? l.foot(o) : ''}`
        : '<p class="mut sub-line">Nothing here yet.</p>'
  );
};
