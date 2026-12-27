// Building blocks of the quote page (status path, details, approvals, history, Create PDF) and the "New Quote"
// pop-up. The page itself is in quote-page.js.

const QR_PATH = ['Draft', 'Needs Review', 'In Review', 'Approved', 'Presented', 'Accepted'];

// Where the quote sits on the status path.
function qrPathIndex(q) {
  if (q.status === 'Paid' || (q.customer && q.customer.status === 'Accepted')) return 5;
  if (q.status === 'Sent to client') return 4;
  if (q.status === 'Approved') return 3;
  if (String(q.status).startsWith('Pending')) return 2;
  return (q.notes || '').trim() && ['Draft', 'Rejected'].includes(q.status) ? 1 : 0;
}
function qrPath(q) {
  const at = qrPathIndex(q),
    bad = q.status === 'Rejected' || q.status === 'Expired';
  return `<nav class="qr-path" aria-label="Quote status">${QR_PATH.map((s, i) => {
    const cls = i < at ? 'done' : i === at ? (bad ? 'bad' : 'cur') : '';
    return `<div class="qr-step ${cls}">${i < at ? '<span class="ms">check</span>' : ''}${i === at && i === 3 ? '<small>APPROVED</small>' : ''}<span>${i === at && i === 3 ? '' : s}${i === at && i === 3 ? 'Approved' : ''}</span></div>`;
  }).join('')}</nav>`;
}

// ---------- small helpers ----------
const qrList = (q) => q.items.reduce((a, i) => a + i.p * i.q, 0);
const qrRow = (k, v) => `<div class="qr-kv"><span>${k}</span><b>${v}</b></div>`;
const qrCard = (title, body, extra) =>
  `<section class="qr-card"><header><b>${title}</b>${extra || ''}</header><div class="qr-body">${body}</div></section>`;
// ---------- tax ----------
function qrTax(q, o) {
  try {
    if (typeof invoiceCalc !== 'function') return null;
    const c = invoiceCalc({ account: o.account, items: q.items, terms: q.terms });
    return c && c.g ? c : null;
  } catch (e) {
    return null;
  }
}
// ---------- details tab ----------
function qrInfo(q, o, d, locked) {
  const start = q.createdAt ? fd(new Date(q.createdAt).toISOString().slice(0, 10)) : '—';
  if (!locked) {
    const f = (l, c) => `<label class="qr-field"><span>${l}</span>${c}</label>`;
    return qrCard(
      'Quote Information',
      f('Quote name', `<input class="inp" value="${E(d.name)}" onchange="S.qd.name=this.value">`) +
        f(
          'Expiration date',
          `<input type="date" class="inp" value="${E(q.exp || '')}" onchange="S.qd.exp=this.value">`
        ) +
        f(
          'Payment terms',
          `<select class="inp" onchange="S.qd.terms=this.value">${PAYMENT_TERMS.map((t) => `<option ${t === (q.terms || 'Net 30') ? 'selected' : ''}>${t}</option>`).join('')}</select>`
        ) +
        f(
          'Prepared for',
          `<input class="inp" value="${E(d.preparedFor)}" onchange="S.qd.preparedFor=this.value">`
        ) +
        f(
          'Email',
          `<input class="inp" type="email" value="${E(d.toEmail)}" placeholder="customer@company.com" onchange="S.qd.toEmail=this.value">`
        ) +
        f(
          'WhatsApp',
          `<input class="inp" type="tel" value="${E(d.toPhone)}" placeholder="+91 98765 43210" onchange="S.qd.toPhone=this.value">`
        ) +
        f(
          'Billing address',
          `<textarea class="inp" rows="2" onchange="S.qd.address=this.value">${E(d.address)}</textarea>`
        ) +
        f(
          'Shipping address',
          `<textarea class="inp" rows="2" onchange="S.qd.shipping=this.value">${E(d.shipping)}</textarea>`
        )
    );
  }
  return qrCard(
    'Quote Information',
    qrRow('Primary', q.primary === false ? 'No' : 'Yes') +
      qrRow('Start Date', start) +
      qrRow('End Date', q.exp ? fd(q.exp) : '—') +
      qrRow('Payment Terms', E(q.terms || 'Net 30')) +
      qrRow('Owner', E(ownerLabel(o.owner)))
  );
}
function qrClient(q, o, d, viewOnly) {
  const acc = (S.accountInfo || {})[o.account] || {},
    name = String(d.preparedFor || '').replace(/\s*\(.*\)\s*$/, ''),
    title = (String(d.preparedFor).match(/\((.*)\)\s*$/) || [])[1] || '',
    block = (label, html) => `<div class="qr-blk"><small>${label}</small>${html}</div>`;
  return qrCard(
    'Client Information',
    block(
      'BILLING ADDRESS',
      `<div class="qr-strong">${E(o.account)}</div><div style="white-space:pre-wrap">${E(d.address || acc.address || '—')}</div>`
    ) +
      block(
        'EMAIL',
        d.toEmail ? `<a class="qr-link" href="mailto:${E(d.toEmail)}">${E(d.toEmail)}</a>` : '—'
      ) +
      block(
        'PRIMARY CONTACT',
        `<div class="qr-strong">${E(name || '—')}</div>${title ? `<div>${E(title)}</div>` : ''}${d.toPhone ? `<a class="qr-link" href="tel:${E(d.toPhone)}">${E(d.toPhone)}</a>` : ''}`
      ) +
      block(
        'BILL RECEIVER (KIND ATTENTION)',
        (billReceiverOf(q)
          ? billReceiverHtml(billReceiverOf(q), '')
          : `<div class="mut">Not filled yet — add the person who receives the bill.</div>`) +
          (!viewOnly && canEditBillReceiver(q)
            ? `<a class="qr-link" onclick="openBillReceiver()">${billReceiverOf(q) ? 'Change' : 'Add bill receiver'}</a>`
            : '')
      ) +
      (quoteSigner(q) ? block('CUSTOMER SIGNATURE', quoteSignatureHtml(q, '')) : '')
  );
}

// ---------- approvals tab ----------
function qrApprovals(q, floor, locked, view) {
  if (quoteIsReady(q) || q.autoApproved)
    return qrCard(
      'Approvals',
      '<div class="qr-appr"><span class="qr-ok ms">check_circle</span><div><b>No approval needed</b><div class="qr-sub">Default quote at standard price. Adding a discount makes it need approval.</div></div></div>'
    );
  const hist = (q.history || []).filter((h) =>
      ['Submitted', 'Approved', 'Rejected', 'Escalated'].includes(h.action)
    ),
    pending = String(q.status).startsWith('Pending'),
    done = ['Approved', 'Sent to client', 'Paid'].includes(q.status),
    rows = [];
  if (done)
    rows.push(
      `<div class="qr-appr"><span class="qr-ok ms">check_circle</span><div><b>Approved by ${E(q.approvedBy || 'approver')}</b><div class="qr-sub">Date: ${q.approvedAt ? fd(new Date(q.approvedAt).toISOString().slice(0, 10)) : '—'}</div>${q.approvedNotes ? `<div class="qr-sub">${E(q.approvedNotes)}</div>` : ''}</div></div>`
    );
  if (pending)
    rows.push(
      `<div class="qr-appr"><span class="qr-wait ms">hourglass_top</span><div><b>Awaiting ${E(q.nextApprover || 'approver')}</b><div class="qr-sub">Submitted by ${E(q.createdBy || '')} · ${whenText(q.requestedAt)}</div></div></div>`
    );
  if (q.status === 'Rejected')
    rows.push(
      `<div class="qr-appr"><span class="qr-bad ms">cancel</span><div><b>Rejected by ${E(q.rejectedBy || '')}</b><div class="qr-sub">${whenText(q.rejectedAt)}${q.rejectedNotes ? ' — ' + E(q.rejectedNotes) : ''}</div></div></div>`
    );
  const route = quoteRoute(q),
    count = done ? '1 / 1' : pending || q.status === 'Rejected' ? '0 / 1' : '—',
    goesTo = locked
      ? ''
      : `<div class="qr-sub">${route.approver ? 'Will go to: <b>' + E(route.approver) + '</b>' : ''}${floor.length ? ', because a price is below the minimum' : ''}</div>`,
    notes = view
      ? q.notes
        ? `<div class="qr-blk"><small>NOTES FOR APPROVAL</small><div>${E(q.notes)}</div></div>`
        : ''
      : `<label class="qr-field"><span>Notes for approval <i class="qt-req">*</i></span><textarea id="qr-notes" class="inp" rows="3" placeholder="Explain the discount or pricing so the approver can decide." oninput="S.qd.notes=this.value">${E(q.notes || '')}</textarea></label>`;
  return qrCard(
    'Approvals',
    rows.join('') +
      notes +
      goesTo +
      (!rows.length && locked ? '<div class="qr-sub">No approval needed.</div>' : ''),
    `<span class="qr-pill ${done ? 'ok' : ''}">${count}</span>`
  );
}
function qrActivity(q, o) {
  const ev = [];
  (q.history || []).forEach((h) =>
    ev.push({ t: h.t, a: `${E(h.action)} · ${E(h.by)}`, n: h.note })
  );
  (q.sends || []).forEach((s) =>
    ev.push({ t: s.at, a: `Sent by ${s.channel === 'email' ? 'email' : 'WhatsApp'}`, n: s.to })
  );
  if (quoteSigner(q))
    ev.push({
      t: quoteSigner(q).at,
      a: `${quoteSigner(q).via === 'customer' ? 'E-signed by client' : 'Signed copy recorded'}: ${E(quoteSigner(q).name)}`,
    });
  if (q.syncedAt) ev.push({ t: q.syncedAt, a: 'Synced to the opportunity' });
  ev.push({ t: q.createdAt || 0, a: `Created by ${E(q.createdBy || ownerLabel(o.owner))}` });
  ev.sort((a, b) => (b.t || 0) - (a.t || 0));
  return qrCard(
    'Activity history',
    ev
      .slice(0, 8)
      .map(
        (e) =>
          `<div class="qr-act"><i></i><div><b>${e.a}</b>${e.n ? `<div class="qr-sub">${E(e.n)}</div>` : ''}${e.t ? `<div class="qr-sub">${whenText(e.t)}</div>` : ''}</div></div>`
      )
      .join('')
  );
}

// "Create PDF": opens the chosen document and keeps a record of it in the Quote PDFs card.
const canOrderForm = (q) => quoteIsSendable(q);
function createQuotePdf(type) {
  const q = S.qd;
  if (!q) return;
  if (PDF_TYPES[type].order && !canOrderForm(q))
    return toast('Order forms are available once the quote is approved');
  const pdfs = [...(q.pdfs || [])];
  pdfs.push({
    name: `${q.no}-V${pdfs.length + 1}-${PDF_TYPES[type].file}.pdf`,
    type,
    at: Date.now(),
  });
  patchQuote(q.no, { pdfs });
  render();
  printQuote(type);
}
function pdfMenu(q, label = 'Create PDF') {
  const signer = quoteSigner(q),
    note = (t) =>
      t.order
        ? !canOrderForm(q)
          ? 'Available once the quote is approved'
          : signer
            ? `Signed by ${E(signer.name)}`
            : 'With space for signature and stamp'
        : t.show
          ? 'List price, discount and total'
          : 'Final prices only';
  return `<details class="qr-menu pdf-menu"><summary class="qr-btn"><span class="ms">picture_as_pdf</span>${label}<span class="ms">expand_more</span></summary><div class="qr-pop">${Object.entries(
    PDF_TYPES
  )
    .map(
      ([k, t]) =>
        `<button ${t.order && !canOrderForm(q) ? 'disabled' : ''} onclick="createQuotePdf('${k}')"><span class="ms">${t.order ? 'draw' : 'description'}</span><span>${t.label}<small>${note(t)}</small></span></button>`
    )
    .join('')}</div></details>`;
}

// ---------------------------------------------------------------------------
// New Quote pop-up
// ---------------------------------------------------------------------------
function qfSection(id, title, inner) {
  return `<section class="qf-sec" id="qf-${id}"><button type="button" class="qf-head" onclick="this.parentNode.classList.toggle('shut')"><span class="ms">expand_more</span>${title}</button><div class="qf-grid">${inner}</div></section>`;
}
const qfField = (label, control, req, wide) =>
  `<label class="qf-field ${wide ? 'wide' : ''}"><span>${label}${req ? ' <i class="qt-req">*</i>' : ''}</span>${control}</label>`;
const qfRead = (label, value) =>
  `<div class="qf-field"><span>${label}</span><div class="qf-read">${value}</div></div>`;

function openNewQuoteForm(o) {
  const dq = S.quotes.find((x) => x.opp == o.id && x.isDefault && x.status === 'Draft'),
    no = dq ? dq.no : 'Q-' + (1001 + S.quotes.length),
    d = quoteDefaults({ no }, o),
    list = o.items.reduce((a, i) => a + i.p * i.q, 0),
    net = o.items.reduce((a, i) => a + i.p * i.q * (1 - i.d / 100), 0),
    pct = list ? ((list - net) / list) * 100 : 0,
    contacts = contactsOfAccount(o.account),
    contactName = String(d.preparedFor).replace(/\s*\(.*\)\s*$/, '');
  $('#modal').innerHTML =
    `<div class="qf-back"><button type="button" class="qf-close" aria-label="Close" onclick="$('#modal').innerHTML=''">&times;</button><form class="qf-modal" role="dialog" aria-modal="true" aria-label="New quote" onsubmit="createQuoteFromForm(event,${o.id},false)"><h2>New Quote</h2><div class="qf-scroll">` +
    qfSection(
      'info',
      'Quote Information',
      qfField('Quote Name', `<input class="inp" name="name" required value="${E(d.name)}">`, true) +
        qfField(
          'Expiration Date',
          `<input type="date" class="inp" name="exp" required value="${D(quoteDefaultsSetting().validityDays)}">`,
          true
        ) +
        qfField(
          'Status',
          `<select class="inp" name="label">${QUOTE_STATUS_CHOICES.map((s) => `<option>${E(s)}</option>`).join('')}</select>`
        ) +
        qfRead('Opportunity', E(o.name)) +
        qfRead('Sales Rep / Owner', E(ownerLabel(o.owner)))
    ) +
    qfSection(
      'prep',
      'Prepared For',
      (contacts.length
        ? qfField(
            'Customer Contact',
            `<select class="inp" onchange="fillQuoteFormContact(this)"><option value="">Choose a contact…</option>${contactOptions(o.account, contactName)}</select>`,
            false,
            true
          )
        : '') +
        qfField(
          'Prepared For',
          `<input class="inp" name="preparedFor" value="${E(d.preparedFor)}">`
        ) +
        qfField(
          'Email',
          `<input class="inp" type="email" name="toEmail" value="${E(d.toEmail)}" placeholder="customer@company.com">`
        ) +
        qfField(
          'Phone (WhatsApp)',
          `<input class="inp" type="tel" name="toPhone" value="${E(d.toPhone)}" placeholder="+91 98765 43210">`
        )
    ) +
    qfSection(
      'bill',
      'Bill Receiver (prints on quotation & invoice)',
      qfField(
        'Receiver Name',
        `<input class="inp" name="billName" value="${E(billReceiverDraft(d).name)}" placeholder="Person who receives the bill">`
      ) +
        qfField(
          'Designation',
          `<input class="inp" name="billDesignation" value="${E(billReceiverDraft(d).designation)}" placeholder="e.g. Accounts Manager">`
        ) +
        qfField(
          'Department',
          `<input class="inp" name="billDepartment" value="${E(billReceiverDraft(d).department)}" placeholder="e.g. Finance">`
        ) +
        qfField(
          'Receiver Phone',
          `<input class="inp" type="tel" name="billPhone" value="${E(billReceiverDraft(d).phone)}">`
        ) +
        qfField(
          'Receiver Email',
          `<input class="inp" type="email" name="billEmail" value="${E(billReceiverDraft(d).email)}">`
        )
    ) +
    qfSection(
      'tot',
      'Totals',
      qfRead('Subtotal', M(list)) +
        qfRead('Discount', pct.toFixed(2) + '%') +
        qfRead('Total Price', M(net)) +
        qfRead('Line Items', `${o.items.length} copied from the opportunity`)
    ) +
    qfSection(
      'addr',
      'Address Information',
      qfField(
        'Bill To',
        `<textarea class="inp" name="address" rows="3">${E(d.address)}</textarea>`
      ) +
        qfField(
          'Ship To',
          `<textarea class="inp" name="shipping" rows="3">${E(d.shipping)}</textarea>`
        )
    ) +
    `</div><footer><button type="button" class="qf-btn" onclick="$('#modal').innerHTML=''">Cancel</button><button type="button" class="qf-btn" onclick="createQuoteFromForm(event,${o.id},true)">Save &amp; New</button><button class="qf-btn pri">Save</button></footer></form></div>`;
  const first = $('#modal input');
  if (first) first.focus();
}

// Save opens the quote page; Save & New keeps the quote and opens a blank pop-up for the next one.
createQuoteFromForm = function (e, id, again) {
  if (e && e.preventDefault) e.preventDefault();
  const o = S.opps.find((x) => x.id == id),
    form = (e && e.target && (e.target.form || e.target)) || document.querySelector('#modal form'),
    v = Object.fromEntries(
      new FormData(form.tagName === 'FORM' ? form : document.querySelector('#modal form'))
    );
  if (!o || !(v.name || '').trim() || !v.exp)
    return toast('Quote name and expiry date are required');
  const dq = S.quotes.find((x) => x.opp == o.id && x.isDefault && x.status === 'Draft'),
    no = dq ? dq.no : 'Q-' + (1001 + S.quotes.length);
  S.qd = {
    opp: o.id,
    no,
    name: v.name.trim(),
    primary: true,
    exp: v.exp,
    status: 'Draft',
    label: v.label,
    terms: v.terms || quoteDefaultsSetting().terms || 'Net 30',
    preparedFor: (v.preparedFor || '').trim(),
    toEmail: (v.toEmail || '').trim(),
    toPhone: (v.toPhone || '').trim(),
    address: (v.address || '').trim(),
    shipping: (v.shipping || '').trim(),
    billTo: billReceiverFromForm(v),
    showDiscount: false,
    items: clone(o.items),
    createdAt: Date.now(),
    createdBy: roleNow().name,
  };
  storeQuote(S.qd);
  S.quotes.forEach((x) => x.opp == o.id && x.no !== no && (x.primary = false));
  S.cur = o.id;
  S.qstep = 1;
  S.qTab = 'lines';
  save();
  if (again) {
    toast(`Quote ${no} saved`);
    return openNewQuoteForm(o);
  }
  $('#modal').innerHTML = '';
  nav('quote');
};
