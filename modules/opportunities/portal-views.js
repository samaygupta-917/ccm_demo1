// Dashboard chart helpers, opportunity board and quotes views.

// ---------- dashboard chart helpers (plain HTML, no chart library) ----------
// Horizontal bars: rows = [{ label, value, sub, click }]. One series, one colour; the value is printed at the bar end.
function dashBars(rows, tone = '', fmt = M) {
  const mx = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return '<p class="mut mt-3">Nothing to show yet.</p>';
  return `<div class="hb">${rows
    .map(
      (r) =>
        `<div class="hb-row${r.click ? ' r' : ''}" ${r.click ? `onclick="${r.click}"` : ''} title="${E(r.label)}: ${fmt(r.value)}${r.sub ? ' · ' + E(r.sub) : ''}"><div class="hb-label"><div class="hb-name">${E(r.label)}</div>${r.sub ? `<div class="hb-sub">${E(r.sub)}</div>` : ''}</div><div class="hb-track"><div class="hb-bar ${tone}" style="width:${r.value ? Math.max(1.5, (r.value / mx) * 100) : 0}%"></div></div><div class="hb-val">${fmt(r.value)}</div></div>`
    )
    .join('')}</div>`;
}
// Plain list (no bars): rows = [{ label, value, sub, click }] shown as name, detail and amount.
function dashList(rows, fmt = M) {
  if (!rows.length) return '<p class="mut mt-3">Nothing to show yet.</p>';
  return `<div class="dl">${rows
    .map(
      (r) =>
        `<div class="dl-row${r.click ? ' r' : ''}" ${r.click ? `onclick="${r.click}"` : ''}><div class="dl-label"><div class="dl-name">${E(r.label)}</div>${r.sub ? `<div class="dl-sub">${E(r.sub)}</div>` : ''}</div><div class="dl-val">${fmt(r.value)}</div></div>`
    )
    .join('')}</div>`;
}
// Columns over time: cols = [{ label, short, value }]. Every column shows its figure when there are up to seven
// and the figures are short; otherwise the highest, and the latest if the two
// figures would not touch (just the highest when there are many).
// Pointing at a column always shows its own.
function dashColumns(cols, fmt = M) {
  const mx = Math.max(1, ...cols.map((c) => c.value)),
    hi = cols.reduce((b, c, i) => (c.value > cols[b].value ? i : b), 0),
    n = cols.length,
    dense = n > 12,
    all = n <= 7 && cols.every((c) => fmt(c.value).length <= 7);
  return `<div class="vc${dense ? ' dense' : ''}">${cols
    .map(
      (c, i) =>
        `<div class="vc-col" title="${E(c.label)}: ${fmt(c.value)}"><div class="vc-val">${(all || i === hi || (!dense && i === n - 1 && n - 1 - hi > 2)) && c.value ? fmt(c.value) : ''}</div><div class="vc-bar-wrap"><div class="vc-bar" style="height:${c.value ? Math.max(2, (c.value / mx) * 100) : 0}%"></div></div><div class="vc-label">${showLabel(i, n) ? E(c.short || c.label) : '&nbsp;'}</div></div>`
    )
    .join('')}</div>`;
}
const dashCard = (title, sub, body, extra = '') =>
  `<div class="card p-4 dash-card"><div class="flex items-start gap-2"><div class="flex-1"><b>${title}</b>${sub ? `<div class="mut text-xs mt-0.5">${sub}</div>` : ''}</div>${extra}</div>${body}</div>`;

const prototypeOpportunityBoard = V.opps;
V.opps = () => {
  S.mine = !seesAllOpps();
  return prototypeOpportunityBoard();
};
V.quotes = () => {
  const list = S.quotes.filter((q) => S.role !== 'rep' || visibleOpps().some((o) => o.id == q.opp));
  return (
    `<h1 class="text-xl font-bold mb-3">Quotations</h1><p class="mut mb-3">Rep discounts need approval · Admin authority ${adminDiscountLimit()}% · CEO unlimited. Below-minimum product prices always require CEO approval.</p>` +
    table(
      ['Quotation no.', 'Opportunity', 'Total', 'Discount', 'Status', 'Invoice no.'],
      list
        .map((q) => {
          const o = S.opps.find((x) => x.id == q.opp) || {},
            inv = q.invoiceId && S.invoices.find((x) => x.id === q.invoiceId);
          return `<tr class="r" title="Open quotation ${q.no}" onclick="openQuoteRecord('${q.no}')"><td><b>${q.no}</b></td><td>${E(o.name || '')}</td><td>${M(quoteTotal(q))}</td><td>${quoteDiscount(q).toFixed(2)}%</td><td>${quoteStatusInfo(q).text}</td><td>${inv ? `<a style="color:var(--pr)" onclick="event.stopPropagation();openInvoice('${inv.id}')">${inv.invoiceNo}</a>` : '—'}</td></tr>`;
        })
        .join('')
    )
  );
};
