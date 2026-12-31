// The quote page. Top card: actions, key facts. Below it, three tabs
// (Quote line items | Quote details | Approvals & activity) and a side column (activity, PDFs, contact).
// Small helpers (qrCard, qrRow, pdfMenu, …) are in quote-record.js.

const QP_TABS = {
  lines: 'Quote line items',
  details: 'Quote details',
  approvals: 'Approvals & activity',
};
const qpTab = () => (QP_TABS[S.qTab] ? S.qTab : 'lines');
function setQuoteTab(t) {
  S.qTab = t;
  render();
}
const quoteLocked = (q) => !['Draft', 'Rejected'].includes(q.status);
// The quote's name without the number in front: "Q-1001 - Acme renewal" becomes "Acme renewal".
const quoteTitle = (q, d) =>
  String(q.name || d.name || '').replace(new RegExp('^' + q.no + '\\s*[-–]\\s*'), '');

// ---------- saving ----------
const quoteParts = (q) =>
  JSON.stringify([q.items, q.exp, q.terms, q.name || '', q.notes || '', q.tnc || '']);
function quoteUnsaved(q) {
  const saved = S.quotes.find((x) => x.no === q.no);
  return !quoteLocked(q) && (!saved || quoteParts(saved) !== quoteParts(q));
}
// A quote is view only until someone clicks Edit. Unsaved changes always keep it in edit mode.
const quoteEditing = {}; // { quoteNo: true }
const isQuoteEditing = (q) => !quoteLocked(q) && (!!quoteEditing[q.no] || quoteUnsaved(q));
function editQuote() {
  if (quoteLocked(S.qd)) return toast('This quote can no longer be changed');
  quoteEditing[S.qd.no] = true;
  render();
}
function cancelQuoteEdit() {
  const saved = S.quotes.find((x) => x.no === S.qd.no);
  if (saved && quoteUnsaved(S.qd) && !confirm('Discard your changes to this quote?')) return;
  delete quoteEditing[S.qd.no];
  if (saved) S.qd = clone(saved);
  render();
}
function saveQuoteHere() {
  storeQuote(S.qd);
  if (!save()) return;
  delete quoteEditing[S.qd.no];
  toast('Quote saved');
  render();
}

// ---------- bring over line items ----------
// Copies products from the opportunity to the quote, with their quantity, price and discount.
function openBringOver() {
  const q = S.qd,
    o = cur();
  if (!isQuoteEditing(q)) return toast('Click Edit first');
  const rows = o.items
    .map((i, k) => {
      const on = q.items.find((x) => x.c === i.c && (x.bundle || '') === (i.bundle || '')),
        same = on && on.q === i.q && on.d === i.d && on.p === i.p;
      return `<label class="qp-bring"><input type="checkbox" name="k" value="${k}" ${on ? '' : 'checked'} ${same ? 'disabled' : ''}><span class="qp-grow"><b>${E(i.n)}</b><small>${i.q} × ${M(i.p)}${i.d ? `, ${i.d}% discount` : ''}</small></span><span class="qr-pill">${same ? 'Already on quote' : on ? 'Replaces the line on the quote' : 'New'}</span></label>`;
    })
    .join('');
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)"><form class="card p-5 w-full max-w-lg max-h-full overflow-auto space-y-3" onsubmit="bringOverItems(event)"><h2 class="text-lg font-bold">Bring over line items</h2><p class="mut text-sm">Choose products from ${E(o.name)} to copy to quote ${E(q.no)}.</p>${rows || '<p>This opportunity has no products yet.</p>'}<div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p" ${rows ? '' : 'disabled'}>Bring over</button></div></form></div>`;
}
function bringOverItems(e) {
  e.preventDefault();
  const q = S.qd,
    picked = new FormData(e.target).getAll('k').map((k) => clone(cur().items[k]));
  if (!picked.length) return toast('Choose at least one product');
  picked.forEach((i) => {
    const at = q.items.findIndex((x) => x.c === i.c && (x.bundle || '') === (i.bundle || ''));
    if (at < 0) q.items.push(i);
    else q.items[at] = i;
  });
  $('#modal').innerHTML = '';
  toast(
    `${picked.length} line item${picked.length > 1 ? 's' : ''} brought over. Click Save to keep them`
  );
  S.qTab = 'lines';
  render();
}

// Edit (or Save and Cancel) at the end of the tab row. A submitted or approved quote has none.
const editButtons = (q) =>
  quoteLocked(q)
    ? ''
    : isQuoteEditing(q)
      ? '<button class="qr-btn" onclick="cancelQuoteEdit()">Cancel</button><button class="qr-btn pri" onclick="saveQuoteHere()"><span class="ms">save</span>Save</button>'
      : '<button class="qr-btn" onclick="editQuote()"><span class="ms">edit</span>Edit</button>';

// ---------- top card ----------
function qpActions(q, inv, locked) {
  const ok = quoteApproved(q),
    send = quoteIsSendable(q),
    ready = quoteIsReady(q),
    expired = q.status === 'Expired' || quoteExpired(q),
    no = E(q.no),
    wait = 'Available once the quote is approved',
    item = (icon, label, js, on = true) =>
      `<button ${on ? '' : 'disabled'} onclick="${js}"><span class="ms">${icon}</span>${label}</button>`,
    more =
      `<details class="qr-menu"><summary class="qr-btn" aria-label="More actions"><span class="ms">more_horiz</span></summary><div class="qr-pop">` +
      item('open_in_new', 'Preview cart', 'previewQuote()', send) +
      item('draw', 'Record signature', 'openSignForm()', ok) +
      item('receipt_long', 'Customer PO', 'openPoForm()', ok) +
      (expired && S.role !== 'rep' ? item('event_repeat', 'Extend expiry', 'extendQuote()') : '') +
      (inv && canSeeInvoices()
        ? item('receipt', `Open ${E(inv.invoiceNo)}`, `openInvoice('${inv.id}')`)
        : '') +
      `<label class="qr-check" title="${canGiveDiscount() ? '' : 'Only Admin and CEO can change this'}"><input type="checkbox" ${q.showDiscount ? 'checked' : ''} ${canGiveDiscount() ? '' : 'disabled'} onchange="setShowDiscount(this.checked)"> Show discount on bill</label>` +
      item('arrow_back', 'Back to opportunity', "nav('opp-detail')") +
      `</div></details>`;
  const editing = isQuoteEditing(q);
  return (
    (locked
      ? ''
      : `<button class="qr-btn" ${editing ? '' : 'disabled'} title="${editing ? 'Copy products from the opportunity' : 'Click Edit first'}" onclick="openBringOver()"><span class="ms">playlist_add</span>Bring over line items</button>`) +
    pdfMenu(q) +
    `<button class="qr-btn ${ready && !isQuoteEditing(q) ? 'pri' : ''}" ${send && !expired ? '' : 'disabled'} title="${send ? 'Send by email or WhatsApp' : wait}" onclick="openSendQuote()"><span class="ms">mail</span>Email quote</button>` +
    `<button class="qr-btn" ${send ? '' : 'disabled'} title="${send ? '' : wait}" onclick="copyQuoteLink()"><span class="ms">link</span>Copy cart link</button>` +
    more +
    (canReview(q)
      ? `<button class="qr-btn bad" onclick="rejectQuote('${no}')">Reject</button><button class="qr-btn pri" onclick="approveQuote('${no}')">Approve</button>`
      : '') +
    (locked || ready
      ? ''
      : `<button class="qr-btn pri" onclick="submitQuote()">Submit for approval</button>`)
  );
}
function qpTop(q, o, d, inv, locked) {
  const st = quoteStatusInfo(q),
    tax = qrTotals(q, o),
    signer = quoteSigner(q),
    fact = (label, html, cls = '') => `<div class="${cls}"><small>${label}</small>${html}</div>`,
    pills =
      `<span class="qr-pill ${st.tone === 'er' ? 'bad' : st.tone}">${E(st.text)}</span>` +
      (signer ? `<span class="qr-pill ok">Signed by ${E(signer.name)}</span>` : '') +
      (q.po ? `<span class="qr-pill ok">PO ${E(q.po.no)}</span>` : '') +
      sendQuoteChips(q).replace(/class="chip/g, 'class="qr-pill');
  return `<section class="qp-top"><div class="qp-head"><span class="qr-icon"><span class="ms">request_quote</span></span><div class="qp-name"><div class="qp-no"><span>Quote <b>${E(q.no)}</b></span>${pills}</div><h1>${E(o.account)}<span>${E(quoteTitle(q, d))}</span></h1></div><div class="qp-acts">${qpActions(q, inv, locked)}</div></div><div class="qp-facts">${fact('Account name', `<b>${acctSpan(o.account)}</b>`)}${fact('Opportunity', `<a class="qr-link" onclick="nav('opp-detail')">${E(o.name)}</a>`)}${fact('Expiration date', `<span>${q.exp ? fd(q.exp) : '–'}</span>`)}${fact('Quote owner', `<span>${E(ownerLabel(o.owner))}</span>`)}${fact('Grand total', `<strong>${M(tax.grand)}</strong>`)}</div></section>`;
}

// ---------- tab 1: line items ----------
function filterQuoteLines(v) {
  S.qFilter = v;
  const t = v.trim().toLowerCase();
  document
    .querySelectorAll('.qp-table tbody tr[data-find]')
    .forEach((r) => (r.hidden = !!t && !r.dataset.find.includes(t)));
}
function addLineMenu() {
  const bundles = priceBook().bundles.filter((b) => b.active !== false),
    picked = cartCount();
  return `<details class="qr-menu qp-add"><summary class="qr-btn"><span class="ms">add</span>Add line item</summary><div class="qr-pop">${productFamilies(
    activeProducts()
  )
    .map(
      (f, k) =>
        `<button onclick="openCart(${k})"><span class="ms">${familyIcon(f)}</span><span class="qp-grow">${E(f)}<small>${familySummary(f)}</small></span><span class="ms">chevron_right</span></button>`
    )
    .join('')}${bundles.length ? '<hr>' : ''}${bundles
    .map(
      (b) =>
        `<button onclick="addQuoteBundle('${E(b.id)}')"><span class="qp-grow">${E(b.name)}<small>Bundle</small></span>${b.pct}% off</button>`
    )
    .join(
      ''
    )}${picked || canGiveDiscount() ? '<hr>' : ''}${picked ? `<button onclick="openCart()"><span class="ms">shopping_cart</span>Products picked earlier (${picked})</button>` : ''}${
    canGiveDiscount()
      ? '<button onclick="applyTieredDiscount()"><span class="ms">percent</span>Apply quantity discount</button>'
      : ''
  }</div></details>`;
}
function qpLines(q, locked) {
  const floor = belowProductFloor(q),
    term = (S.qFilter || '').trim().toLowerCase(),
    months = 12 * (q.years || 1),
    rows = q.items
      .map((i, k) => {
        const find = `${i.n} ${i.c}`.toLowerCase(),
          num = (f, v, label, more) =>
            locked
              ? v + (f === 'd' ? '%' : '')
              : `<input class="qr-num" type="number" value="${v}" aria-label="${label}" ${more} onchange="changeQuoteItem(${k},'${f}',this.value)">`;
        return `<tr data-find="${E(find)}" ${term && !find.includes(term) ? 'hidden' : ''}><td><b>${E(i.n)}</b><div class="qp-sku">${E(itemSub(i))}</div>${i.bundle ? `<span class="qr-tag">Bundle: ${E(i.bundle)}</span>` : ''}${floor.includes(i) ? '<span class="qr-tag bad">Below minimum price</span>' : ''}</td><td class="qp-term">${i.once ? 'One time' : `${months} months`}<div>${E(q.terms || 'Net 30')}</div></td><td class="qr-r">${M(i.p)}</td><td class="qr-r">${num('q', i.q, 'Quantity', 'min="1"')}</td><td class="qr-r">${num('d', i.d, 'Discount percent', 'min="0" max="100" step="0.1"')}</td><td class="qr-r"><b>${M(i.p * i.q * (1 - i.d / 100))}</b></td>${locked ? '' : `<td class="qr-r"><button class="qr-x" title="Remove" aria-label="Remove ${E(i.n)}" onclick="removeQuoteItem(${k})"><span class="ms">delete</span></button></td>`}</tr>`;
      })
      .join('');
  return `<div class="qr-scroll"><table class="qr-table qp-table"><thead><tr><th>Product &amp; SKU</th><th>Billing term</th><th class="qr-r">List price</th><th class="qr-r">Qty</th><th class="qr-r">Discount (%)</th><th class="qr-r">Net total</th>${locked ? '' : '<th></th>'}</tr></thead><tbody>${rows || '<tr><td colspan="7" class="qr-mut">No products yet. Use “Add line item”.</td></tr>'}</tbody></table></div>`;
}
// Who has to approve, in one line.
function approvalNeed(q) {
  if (quoteIsReady(q) || q.autoApproved) return ['ok', 'No approval needed'];
  if (['Approved', 'Sent to client', 'Paid'].includes(q.status))
    return ['ok', `Approved${q.approvedBy ? ' by ' + E(q.approvedBy) : ''}`];
  if (String(q.status).startsWith('Pending'))
    return ['wr', `Waiting for ${E(q.nextApprover || 'approver')}`];
  if (q.status === 'Expired') return ['bad', 'Quote expired'];
  const r = quoteRoute(q);
  if (r.status === 'Approved') return ['ok', 'You can approve this yourself'];
  return [
    'wr',
    `${r.status === 'Pending CEO Approval' ? 'CEO' : 'Admin'} approval required${belowProductFloor(q).length ? ' (below minimum price)' : quoteDiscount(q) > 0 ? ` (${quoteDiscount(q).toFixed(1)}% discount)` : ''}`,
  ];
}
// List price, discount, GST and what the client pays.
function qrTotals(q, o) {
  const list = qrList(q),
    total = quoteTotal(q),
    tax = qrTax(q, o),
    inclusive = !!tax && tax.g.mode === 'inclusive';
  return {
    list,
    total,
    off: list - total,
    pct: list ? ((list - total) / list) * 100 : 0,
    gst: tax ? tax.cgst + tax.sgst + tax.igst : 0,
    inclusive,
    grand: tax && !inclusive ? tax.gross : total,
  };
}
function qpSummary(q, o) {
  const t = qrTotals(q, o),
    need = approvalNeed(q),
    row = (k, v, cls = '') => `<div class="${cls}"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="qp-sum"><div><b>Commercial terms &amp; approval</b><p>Payment terms are ${E(q.terms || 'Net 30')}. Admin can approve discounts up to ${adminDiscountLimit()}%. Anything above that, or below a product's minimum price, goes to the CEO.</p><span class="qr-pill ${need[0]}">${need[1]}</span></div><div class="qp-tot">${row('List subtotal', M(t.list))}${row(`Total discount (${t.pct.toFixed(1)}%)`, t.off ? '−' + M(t.off) : M(0), t.off ? 'off' : '')}${t.gst ? row(t.inclusive ? 'GST (included)' : 'GST', M(t.gst)) : ''}${row('Grand total', M(t.grand), 'grand')}</div></div>`;
}

// ---------- side column ----------
const FEED_KINDS = {
  chat: {
    icon: 'forum',
    label: 'Chatter',
    hint: 'Share an update. Use @name to mention someone',
    send: 'Share',
  },
  call: {
    icon: 'call',
    label: 'Log a call',
    hint: 'What was discussed on the call?',
    send: 'Log call',
  },
  task_alt: {
    icon: 'task_alt',
    label: 'New task',
    hint: 'What needs to be done?',
    send: 'Add task',
  },
};
function postQuoteFeed(e) {
  e.preventDefault();
  const x = e.target.elements.x.value.trim(),
    kind = FEED_KINDS[S.qFeed] ? S.qFeed : 'chat',
    id = S.qd.opp,
    who = { t: Date.now(), uid: S.authUser, by: roleNow().name };
  if (!x) return;
  if (kind === 'chat') (S.chat[id] = S.chat[id] || []).unshift({ x, ...who });
  else {
    (S.acts[id] = S.acts[id] || []).unshift({ k: kind, x, ...who });
    if (kind === 'task_alt') S.tasks.unshift({ t: x, due: 'This week', opp: id });
  }
  save();
  toast(kind === 'chat' ? 'Update shared' : kind === 'call' ? 'Call logged' : 'Task added');
  render();
}
// Automatic entries all have the same icon in the data, so pick one from the text.
const ACT_ICONS = [
  [/accepted|signed/i, 'task_alt'],
  [/declined|rejected/i, 'cancel'],
  [/opened/i, 'visibility'],
  [/approved/i, 'verified'],
  [/sent to|shared with/i, 'send'],
  [/paid|payment/i, 'payments'],
];
const actIcon = (a) =>
  a.k === 'sync' ? (ACT_ICONS.find(([re]) => re.test(a.x)) || [0, 'sync'])[1] : a.k;
// Long lists show three rows until "Show all" is clicked.
const SIDE_ROWS = 3;
const showAll = (key, n) =>
  n > SIDE_ROWS
    ? `<a class="qr-link qp-all" onclick="S.${key}=!S.${key};render()">${S[key] ? 'Show less' : `Show all ${n}`}</a>`
    : '';
function qpFeed(q, o) {
  const kind = FEED_KINDS[S.qFeed] ? S.qFeed : 'chat',
    mentions = (t) => E(t).replace(/(^|\s)(@[\w.-]+)/g, '$1<span class="qr-tag">$2</span>'),
    all = [
      ...(S.chat[o.id] || []).map((c) => ({
        ...c,
        icon: 'forum',
        by: c.by || ownerLabel(o.owner),
      })),
      ...(S.acts[o.id] || []).map((a) => ({
        ...a,
        icon: actIcon(a),
        x: hideInvoiceRefs(a.x),
        by: /^(Customer|Client) /.test(a.x) ? '' : a.by, // done by the client, not by our team
      })),
      { t: q.createdAt, icon: 'request_quote', x: `Quote ${q.no} created`, by: q.createdBy },
    ]
      .filter((a) => a.t)
      .sort((a, b) => b.t - a.t);
  return qrCard(
    'Activity &amp; chatter',
    `<div class="qp-kinds">${Object.entries(FEED_KINDS)
      .map(
        ([k, f]) =>
          `<button type="button" aria-pressed="${k === kind}" onclick="S.qFeed='${k}';render()"><span class="ms">${f.icon}</span>${f.label}</button>`
      )
      .join(
        ''
      )}</div><form class="qp-post" onsubmit="postQuoteFeed(event)"><textarea name="x" class="inp" rows="2" required aria-label="${FEED_KINDS[kind].label}" placeholder="${FEED_KINDS[kind].hint}"></textarea><button class="qr-btn pri">${FEED_KINDS[kind].send}</button></form>${all
      .slice(0, S.qFeedAll ? 30 : SIDE_ROWS)
      .map(
        (a) =>
          `<div class="qp-act"><span class="ms">${E(a.icon)}</span><div>${mentions(a.x)}<small>${a.by ? E(a.by) + ', ' : ''}${whenText(a.t)}</small></div></div>`
      )
      .join('')}${showAll('qFeedAll', Math.min(all.length, 30))}`,
    `<a class="qr-link" onclick="setQuoteTab('approvals')">Quote history</a>`
  );
}
qrPdfs = function (q) {
  const sc = q.signedCopy,
    n = E(q.no),
    row = (name, sub, view, more = '') =>
      `<div class="qp-pdf"><div><a class="qr-link" onclick="${view}">${name}</a><small>${sub}</small></div>${more}<button class="qr-x" title="View" aria-label="View ${name}" onclick="${view}"><span class="ms">visibility</span></button></div>`,
    rows =
      (sc
        ? row(
            `Signed copy${sc.signer ? ' by ' + E(sc.signer) : ''}`,
            `Uploaded by ${E(sc.by || 'the client')}, ${whenText(sc.at)}`,
            `openSignedCopy('${n}',false)`,
            `<button class="qr-x" title="Download" aria-label="Download signed copy" onclick="openSignedCopy('${n}',true)"><span class="ms">download</span></button>`
          )
        : '') +
      (q.pdfs || [])
        .slice()
        .reverse()
        .slice(0, S.qPdfAll ? undefined : SIDE_ROWS)
        .map((p) =>
          row(
            E(p.name),
            `${p.type ? PDF_TYPES[p.type].label + '<br>' : ''}${whenText(p.at)}`,
            `printQuote('${p.type || ''}')`
          )
        )
        .join('') +
      showAll('qPdfAll', (q.pdfs || []).length);
  return qrCard(
    `Quote PDFs (${(q.pdfs || []).length + (sc ? 1 : 0)})`,
    rows || '<p class="qr-mut">No PDF yet. Choose “New PDF” to make one.</p>',
    pdfMenu(q, 'New PDF')
  );
};
// No contact chosen: show the person who signed the quote, if there is one.
function qpContact(q, d) {
  const picked = String(d.preparedFor || '').replace(/\s*\(.*\)\s*$/, ''),
    signer = quoteSigner(q),
    name = picked || (signer ? signer.name : ''),
    title = picked
      ? (String(d.preparedFor).match(/\((.*)\)\s*$/) || [])[1] || ''
      : 'Signed this quote',
    mail = d.toEmail,
    tel = d.toPhone;
  return qrCard(
    'Primary contact',
    name
      ? `<div class="qp-contact"><span class="qp-av">${E(initials(name))}</span><div><b>${E(name)}</b>${title ? `<small>${E(title)}</small>` : ''}${mail ? `<a class="qr-link" href="mailto:${E(mail)}">${E(mail)}</a>` : ''}${tel ? `<a class="qr-link" href="tel:${E(tel)}">${E(tel)}</a>` : ''}</div></div>`
      : `<p class="qr-mut">No contact on this quote yet.${quoteLocked(q) ? '' : ' Click Edit to add one.'}</p>`,
    !isQuoteEditing(q)
      ? ''
      : `<a class="qr-link" onclick="setQuoteTab('details')">${name ? 'Change' : 'Add'}</a>`
  );
}

// ---------- page ----------
V.quote = () => {
  const q = S.qd,
    o = cur();
  if (!q || !o) return V.opps();
  const inv = q.invoiceId && S.invoices.find((i) => i.id === q.invoiceId),
    locked = quoteLocked(q),
    d = quoteDefaults(q, o),
    tab = qpTab(),
    view = !isQuoteEditing(q),
    floor = belowProductFloor(q);
  if (!locked) ['address', 'shipping', 'toEmail', 'toPhone'].forEach((k) => (q[k] = q[k] ?? d[k]));
  const body = {
    lines: () => qpLines(q, view) + qpSummary(q, o),
    details: () =>
      `<div class="qp-two">${qrInfo(q, o, d, view)}${qrClient(q, o, d, view && !locked)}</div>${tncSection(q, view)}`,
    approvals: () =>
      `${qrPath(q)}<div class="qp-two">${qrApprovals(q, floor, locked, view)}${qrActivity(q, o)}</div>`,
  }[tab]();
  return `<div class="qr-page">${qpTop(q, o, d, inv, locked)}${
    String(q.status).startsWith('Pending') || q.status === 'Rejected'
      ? approvalBanner(q, inv).replace('class="qt-banner', 'class="qr-banner qt-banner')
      : ''
  }<div class="qp-cols"><main><div class="qp-main"><div class="qp-bar"><div class="qp-tabs" role="tablist">${Object.entries(
    QP_TABS
  )
    .map(
      ([k, l]) =>
        `<button role="tab" aria-selected="${k === tab}" onclick="setQuoteTab('${k}')">${E(l)}${k === 'lines' ? ` (${q.items.length})` : ''}</button>`
    )
    .join('')}</div><div class="qp-tools">${
    tab === 'lines'
      ? `<label class="qp-find"><span class="ms">filter_list</span><input type="search" placeholder="Filter line items" aria-label="Filter line items" value="${E(S.qFilter || '')}" oninput="filterQuoteLines(this.value)"></label>${view ? '' : addLineMenu()}`
      : ''
  }${editButtons(q)}</div></div>${body}</div>${tab === 'lines' ? quoteCards(q, o) : ''}</main><aside>${qpFeed(q, o)}${qrPdfs(q)}${qpContact(q, d)}</aside></div></div>`;
};

// Opening another quote starts on the first tab with no filter.
const openQuoteRecordBeforePage = openQuoteRecord;
openQuoteRecord = function () {
  S.qTab = 'lines';
  S.qFilter = '';
  S.qFeedAll = S.qPdfAll = false;
  delete quoteEditing[arguments[0]];
  return openQuoteRecordBeforePage.apply(this, arguments);
};
// A menu closes when you click anywhere else.
document.addEventListener('click', (e) =>
  document.querySelectorAll('.qr-menu[open]').forEach((m) => {
    if (!m.contains(e.target)) m.open = false;
  })
);

// ---------- submit for approval ----------
// The approver needs a note. If it is missing, ask for it in a small window and submit from there.
const submitQuoteBeforePage = submitQuote;
submitQuote = function () {
  const q = S.qd;
  if (!q || !q.items.length || (q.notes || '').trim()) {
    submitQuoteBeforePage.apply(this, arguments);
    if (quoteLocked(S.qd)) delete quoteEditing[S.qd.no];
    return;
  }
  const need = approvalNeed(q);
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)"><form class="card p-5 w-full max-w-lg space-y-3" onsubmit="event.preventDefault();const n=this.elements.notes.value.trim();if(!n)return;S.qd.notes=n;$('#modal').innerHTML='';submitQuote()"><h2 class="text-lg font-bold">Submit ${E(q.no)} for approval</h2><p class="text-sm">Total ${M(quoteTotal(q))}. <span class="qr-pill ${need[0]}">${need[1]}</span></p><label class="block">Notes for the approver *<textarea class="inp mt-1" name="notes" rows="3" required placeholder="Explain the discount or pricing"></textarea></label><div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">Submit</button></div></form></div>`;
  $('#modal textarea').focus();
};

// ---------- preview of the customer page ----------
// Same page the client sees, without the signing and payment buttons, and not counted as "opened".
const quotePreview = () => customerRoute() && location.hash.endsWith('/preview');
function previewQuote() {
  const q = S.qd;
  if (!q) return;
  if (quoteUnsaved(q)) return toast('Save the quote first, then preview it');
  window.open(quoteLink(q) + '/preview', '_blank');
}
const trackQuoteViewBeforePreview = trackQuoteView;
trackQuoteView = function () {
  if (!quotePreview()) return trackQuoteViewBeforePreview.apply(this, arguments);
};
const renderCustomerQuoteBeforePreview = renderCustomerQuote;
renderCustomerQuote = function () {
  renderCustomerQuoteBeforePreview.apply(this, arguments);
  if (!quotePreview()) return;
  document.querySelectorAll('#cq-accept-card, .pay-cta').forEach((el) => el.remove());
  $('#app').insertAdjacentHTML(
    'afterbegin',
    '<div class="qt-banner mb-3 no-print"><span class="ms">visibility</span><div><b>Preview</b><div>This is what the client sees. They also get the buttons to accept and sign.</div></div></div>'
  );
};
