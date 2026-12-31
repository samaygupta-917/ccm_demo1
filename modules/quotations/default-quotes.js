// Default quotes: ready-made quotes for an open deal that can be sent to the client straight away.
// Standard (the deal's own default quote), 2 Year and 3 Year, all at list price. See quoteIsReady() in status.js.

const DEFAULT_TERMS_YEARS = [2, 3];

// A multi-year quote is only a draft in memory until it is sent.
function multiYearQuote(o, years) {
  const q = {
    opp: o.id,
    no: 'Q-' + (1001 + S.quotes.length),
    standard: true,
    years,
    primary: false,
    exp: D(quoteDefaultsSetting().validityDays),
    status: 'Draft',
    label: 'Draft',
    terms: quoteDefaultsSetting().terms,
    showDiscount: false,
    items: o.items.map((i) => ({
      ...clone(i),
      // a one-time charge (website, setup, training) is not multiplied by the years
      n: i.once ? i.n : `${i.n} (${years} years)`,
      p: i.once ? i.p : i.p * years,
      ...(i.unit && !i.once ? { unit: i.unit.replace('per year', `${years} years`) } : {}),
      d: 0,
    })),
    createdAt: Date.now(),
    createdBy: roleNow().name,
  };
  const d = quoteDefaults(q, o);
  ['preparedFor', 'toEmail', 'toPhone', 'address', 'shipping'].forEach((k) => (q[k] = d[k]));
  q.name = `${q.no} - ${years} Year Quote`;
  return q;
}
// [{ label, total, years, no }] for the Quotes card. A kind that was already sent is left out.
function defaultQuotesOf(o) {
  if (o.stage === 5 || o.lost || !o.items.length || !canEditOpp(o)) return [];
  const mine = S.quotes.filter((q) => q.opp == o.id),
    standard = mine.find((q) => !q.years && quoteIsReady(q)),
    list = standard
      ? [{ label: 'Standard quote', total: quoteTotal(standard), years: 1, no: standard.no }]
      : [];
  // no longer terms for a deal with only one-time work
  if (o.items.every((i) => i.once)) return list;
  DEFAULT_TERMS_YEARS.forEach((years) => {
    if (mine.some((q) => q.years === years && q.status !== 'Expired')) return;
    const q = multiYearQuote(o, years);
    if (quoteIsReady(q)) list.push({ label: `${years} Year Quote`, total: quoteTotal(q), years });
  });
  return list;
}
function defaultQuotesHtml(o) {
  const list = defaultQuotesOf(o);
  if (!list.length) return '';
  return `<div class="dq"><b>Default quotes, ready to send</b>${list
    .map(
      (d) =>
        `<div class="dq-row"><div class="flex-1"><div>${d.label}</div><small class="mut">${M(d.total)}${d.no ? ` · ${E(d.no)}` : ''}</small></div><button type="button" class="btn" onclick="sendDefaultQuote(${o.id},${d.years})"><span class="ms">send</span>Send</button></div>`
    )
    .join('')}</div>`;
}
// Opens the Send window (email or WhatsApp) with everything filled in. Cancelling keeps nothing.
function sendDefaultQuote(id, years) {
  const o = S.opps.find((x) => x.id == id);
  if (!o || !teamViewAllows(o)) return;
  const q =
    years > 1
      ? multiYearQuote(o, years)
      : clone(S.quotes.find((x) => x.opp == o.id && !x.years && quoteIsReady(x)) || null);
  if (!q) return toast('This deal has no default quote ready to send');
  const d = quoteDefaults(q, o);
  ['toEmail', 'toPhone', 'address', 'shipping'].forEach((k) => (q[k] = q[k] ?? d[k]));
  S.cur = o.id;
  S.qd = q;
  openSendQuote();
}
// Called when a default quote is really sent or its link is copied: it becomes a normal, approved quote.
function releaseReadyQuote(q) {
  if (!quoteIsReady(q)) return;
  Object.assign(q, {
    status: 'Approved',
    autoApproved: true,
    approvedAt: Date.now(),
    createdBy: q.createdBy || roleNow().name,
  });
  addQuoteHistory(q, 'Released', 'Default quote at standard price, no approval needed');
  newInvoice(q);
  // As with an approved quote, the deal takes over the products and total (not for a multi-year price).
  const o = S.opps.find((x) => x.id == q.opp);
  if (o && !q.years) {
    o.items = clone(q.items);
    o.amount = Math.round(quoteTotal(q));
  }
  storeQuote(q);
}
