// The one page design for quotations, order forms and invoices: on screen, as a PDF and on the client's link.
// Always white paper, also in dark mode. What goes on each document: quote-flow.js, send-quote.js, billing.js.

const docPart = (label, html) => (html ? `<div><small>${label}</small>${html}</div>` : '');
const countItems = (n) => `${plural(n, 'line item')} · INR`;
// Billing and shipping address next to each other. With only one of them known, it is used for both.
function docAddresses(address, shipping) {
  const bill = String(address || shipping || '').trim(),
    ship = String(shipping || address || '').trim(),
    part = (label, text) =>
      `<div><div class="dp-label">${label}</div><div class="dp-pre">${E(text)}</div></div>`;
  return bill
    ? `<div class="dp-addr">${part('Billing address', bill)}${part('Shipping address', ship)}</div>`
    : '';
}
const sameText = (a, b) =>
  String(a || '')
    .replace(/\s+/g, ' ')
    .trim() ===
  String(b || '')
    .replace(/\s+/g, ' ')
    .trim();

// The grey box under the letterhead. who: { label, company, person, lines, address, shipping } · facts: [[label, html]]
function docParties(who, facts) {
  return `<div class="dp-box dp-parties"><div><div class="dp-label">${who.label}</div><b class="dp-company">${E(who.company)}</b>${who.person ? `<div>${E(who.person)}</div>` : ''}${(
    who.lines || []
  )
    .filter(Boolean)
    .map((l) => `<div class="dp-soft">${E(l)}</div>`)
    .join('')}</div><div class="dp-facts">${facts
    .filter((f) => f && f[1])
    .map((f) => docPart(f[0], f[1]))
    .join('')}</div>${docAddresses(who.address, who.shipping)}</div>`;
}
// cols: [title, cell(row), right-aligned?]
function docTable(title, cols, rows) {
  return `<div class="dp-title"><b>${title}</b><span>${countItems(rows.length)}</span></div><div class="overflow-x-auto"><table class="dp-table"><thead><tr>${cols.map((c) => `<th class="${c[2] ? 'n' : ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${cols.map((c) => `<td class="${c[2] ? 'n' : ''}">${c[1](r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const docProduct = (name, sub) => `<b>${E(name)}</b><div class="dp-sku">${E(sub)}</div>`;
// rows: [label, value, style] with style '', 'off' (a deduction) or 'grand' (the last, big line)
const docTotals = (rows, left = '') =>
  `<div class="dp-sums"><div class="dp-left">${left}</div><div class="dp-box dp-totals">${rows
    .filter(Boolean)
    .map((r) => `<div class="${r[2] || ''}"><span>${r[0]}</span><b>${r[1]}</b></div>`)
    .join('')}</div></div>`;
// Terms as a list. Numbers or dashes typed at the start of a line are left out, the list has its own dots.
function docTerms(text) {
  const lines = String(text || '')
    .split('\n')
    .map((l) => l.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim())
    .filter(Boolean);
  return lines.length
    ? `<div class="dp-terms"><b>Commercial terms &amp; conditions</b><ul>${lines.map((l) => `<li>${E(l)}</li>`).join('')}</ul></div>`
    : '';
}
const docFooter = (left, number) =>
  `<div class="dp-foot"><span>${left}</span><span class="dp-num">${E(number)}</span></div>`;

// ---------- quotation and order form ----------
// opts: show = print the discount · order = order form · sign = print empty lines for signing too, not only a
// signature that was given · stamp = also lines for designation and stamp · banner = message on the client's page · after = extra content above the footer
function quoteDocHtml(q, o, opts) {
  const co = companyInfo(),
    company = co.name || 'Ceph CRM',
    account = o.account || q.preparedFor || '',
    d = quoteDefaults(q, o),
    t = qrTotals(q, o),
    r = billReceiverOf(q),
    signer = quoteSigner(q),
    contact = r
      ? [r.name, r.designation].filter(Boolean).join(', ')
      : String(d.preparedFor || '').replace(/\s*\((.*)\)\s*$/, ', $1'),
    show = opts.show && t.off > 0,
    net = (i) => i.p * (1 - (+i.d || 0) / 100),
    blank = (label) => `<span class="dp-blank">${label}<i></i></span>`,
    clientSign = signer
      ? quoteSignatureHtml(q, '')
      : `<div class="dp-sign-space"></div><div class="dp-sign-line">${blank('Name')}${blank('Date')}</div>${opts.order || opts.stamp ? `<div class="dp-sign-line">${blank('Designation')}${blank('Stamp')}</div>` : ''}`,
    companySign = `<div class="dp-sign-space"></div><div class="dp-sign-line"><span>${E(q.approvedBy || 'Authorised signatory')}</span>${q.approvedBy ? `<span>Approved ${fd(dayKey(new Date(q.approvedAt)))}</span>` : blank('Date')}</div>`;
  return (
    `<div class="dp">${docLetterhead(opts.order ? 'ORDER FORM & QUOTE' : 'QUOTATION', [
      ['Quote #', q.no],
      ['Issued', fd(dayKey(new Date(q.createdAt || Date.now())))],
      ['Expires', fd(q.exp)],
    ])}${opts.banner || ''}` +
    docParties(
      {
        label: 'Prepared for',
        company: account,
        person: sameText(contact, account) ? '' : contact,
        lines: [r && r.department, (r && r.email) || d.toEmail, (r && r.phone) || d.toPhone],
        address: q.address ?? d.address,
        shipping: q.shipping ?? d.shipping,
      },
      [
        ['Opportunity', E(o.name || quoteTitle(q, d))],
        ['Contract term', `${12 * (q.years || 1)} months`],
        ['Payment terms', E(q.terms || 'Net 30')],
        ['Quote owner', E(o.owner ? ownerLabel(o.owner) : company)],
        q.po && ['Customer PO', E(q.po.no) + (q.po.date ? `, ${fd(q.po.date)}` : '')],
      ]
    ) +
    docTable(
      'Products &amp; services',
      [
        ['Product &amp; description', (i) => docProduct(i.n, itemSub(i))],
        [show ? 'List price' : 'Unit price', (i) => M(show ? i.p : net(i)), true],
        ['Qty', (i) => i.q, true],
        show && ['Disc.', (i) => (+i.d ? `${+i.d}%` : '–'), true],
        ['Net total', (i) => `<b>${M(net(i) * i.q)}</b>`, true],
      ].filter(Boolean),
      q.items
    ) +
    docTotals([
      show ? ['List subtotal', M(t.list)] : ['Subtotal', M(t.total)],
      show && [`Total discount (${t.pct.toFixed(1)}%)`, '−' + M(t.off), 'off'],
      t.gst && [t.inclusive ? 'GST (included)' : 'GST', M(t.gst)],
      ['Grand total', M(t.grand), 'grand'],
    ]) +
    docTerms(effectiveTnc(q)) +
    (opts.order
      ? `<p class="dp-agree">By signing this order form, ${E(account)} orders the products listed above from ${E(company)} at the prices shown and accepts the terms &amp; conditions.</p>`
      : '') +
    (opts.sign || signer
      ? `<div class="dp-signs"><div><div class="dp-label">${E(account)}</div>${clientSign}</div><div><div class="dp-label">${E(company)}</div>${companySign}</div></div>`
      : '') +
    (opts.after || '') +
    docFooter(`Confidential. Prepared only for ${E(account)}.`, q.no) +
    `</div>`
  );
}

// ---------- invoice ----------
function invoiceSheetHtml(i) {
  const c = invoiceCalc(i),
    g = c.g,
    co = g.company,
    cu = g.customer,
    tax = g.enabled,
    company = co.name || 'Ceph CRM',
    r = invoiceBillReceiver(i),
    paid = invPaid(i),
    due = invBalance(i),
    list = i.items.reduce((a, x) => a + x.p * x.q, 0),
    net = (x) => x.p * (1 - (+x.d || 0) / 100),
    off = list - i.items.reduce((a, x) => a + net(x) * x.q, 0),
    show = !!i.showDiscount && off > 0,
    online = canPayOnline(i) && due > 0 && quoteOfInvoice(i),
    ways = online
      ? Object.keys(PAY_METHOD_INFO)
          .filter((k) => paySettings().methods[k])
          .map((k) => PAY_METHOD_INFO[k][1].toLowerCase())
      : [],
    link = online ? paymentLink(i) : '',
    hsnRows = c.summary
      .map(
        (s) =>
          `<tr><td>${E(s.hsn || '–')}</td><td class="n">${M(s.taxable)}</td><td class="n">${s.rate}%</td><td class="n">${M(s.cgst + s.sgst + s.igst)}</td></tr>`
      )
      .join('');
  return (
    `<div class="dp">${docLetterhead(
      tax ? 'TAX INVOICE' : 'INVOICE',
      [
        ['Invoice #', i.invoiceNo],
        ['Issued', fd(dayKey(new Date(i.sentAt || i.generatedAt || Date.now())))],
        ['Due', fd(invDueDate(i))],
      ],
      co
    )}` +
    docParties(
      {
        label: 'Bill to',
        company: i.account,
        person: r ? [r.name, r.designation].filter(Boolean).join(', ') : '',
        lines: r ? [r.department, r.email, r.phone] : [],
        address: cu.address,
        shipping: cu.shipping,
      },
      [
        ['Source quote', `<span class="dp-num">${E(i.quoteNo)}</span>`],
        ['Payment terms', E(i.terms || 'Net 30')],
        tax && ['Customer GSTIN', `<span class="dp-num">${E(cu.gstin || 'Not given')}</span>`],
        tax && [
          'Place of supply',
          `${E(cu.state || co.state || '–')}<div class="dp-soft">${g.intra ? 'CGST + SGST' : 'IGST'}</div>`,
        ],
        ['Balance due', `<b class="dp-accent">${M(due)}</b>`],
      ]
    ) +
    docTable(
      'Billed items &amp; services',
      [
        [
          'Product &amp; description',
          (l) => docProduct(l.it.n, itemSub(l.it) + (tax && l.hsn ? ` · HSN ${l.hsn}` : '')),
        ],
        ['Unit price', (l) => M(show ? l.it.p : net(l.it)), true],
        ['Qty', (l) => l.it.q, true],
        show && ['Disc.', (l) => (+l.it.d ? `${+l.it.d}%` : '–'), true],
        tax && ['Taxable', (l) => M(l.taxable), true],
        tax && ['GST', (l) => `${l.rate}%`, true],
        ['Amount', (l) => `<b>${M(l.amount)}</b>`, true],
      ].filter(Boolean),
      c.lines
    ) +
    docTotals(
      [
        show && ['List subtotal', M(list)],
        show && [`Total discount (${((off / list) * 100).toFixed(1)}%)`, '−' + M(off), 'off'],
        ['Taxable value', M(c.taxable)],
        tax && g.intra && ['CGST', M(c.cgst)],
        tax && g.intra && ['SGST', M(c.sgst)],
        tax && !g.intra && ['IGST', M(c.igst)],
        c.roundOff && [
          'Round off',
          `${c.roundOff > 0 ? '+' : '−'}₹${Math.abs(c.roundOff).toFixed(2)}`,
        ],
        ['Invoice total', M(c.payable)],
        ['Amount paid', M(paid)],
        ['Balance due', M(due), 'grand'],
      ],
      `<small>Amount in words</small><div class="dp-words">${rupeesInWords(c.payable)}</div>${
        tax
          ? `<table class="dp-hsn"><thead><tr><th>HSN/SAC</th><th class="n">Taxable</th><th class="n">Rate</th><th class="n">Tax</th></tr></thead><tbody>${hsnRows}</tbody></table>`
          : ''
      }`
    ) +
    (co.bank || online
      ? `<div class="dp-box dp-pay">${
          co.bank
            ? `<div><div class="dp-label">Bank transfer</div><b>${E(company)}</b><div class="dp-num dp-pre">${E(co.bank)}</div><div class="dp-soft">Reference: ${E(i.invoiceNo)}</div></div>`
            : ''
        }${
          online
            ? `<div><div class="dp-label">Pay online</div><a class="dp-link" href="${E(link)}" target="_blank" rel="noopener">${E(link)}</a><div class="dp-soft">Accepts ${E(ways.join(', '))}</div></div>`
            : ''
        }</div>`
      : '') +
    '<div class="dp-end">' +
    docTerms(i.tnc || effectiveTnc(S.quotes.find((q) => q.no === i.quoteNo) || {})) +
    `<div class="dp-for"><div class="dp-label">For ${E(company)}</div><div class="dp-sign-space"></div><div>Authorised signatory</div></div></div>` +
    docFooter(`Thank you for your business. ${E(company)}`, i.invoiceNo) +
    `</div>`
  );
}
