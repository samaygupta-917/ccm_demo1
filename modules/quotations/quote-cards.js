// Cards below the line items on the quote page: ARR, renewal, approval requests, emails, notes and invoice.

// ---------- ARR ----------
// Prices are for the whole term, so ARR is the total divided by the number of years. One-time charges don't count.
const quoteArr = (q) => recurringTotal(q.items) / (q.years || 1);
function arrCard(q, o) {
  const arr = quoteArr(q),
    before = +gv(o, 'priorArr') || 0,
    change = before ? ((arr - before) / before) * 100 : 0;
  return qrCard(
    'ARR',
    `<div class="qp-big">${M(Math.round(arr))}<small>per year</small></div>` +
      qrRow('Monthly (MRR)', M(Math.round(arr / 12))) +
      qrRow('Contract term', `${12 * (q.years || 1)} months`) +
      (q.items.some((i) => i.once)
        ? qrRow('One-time charges', M(Math.round(quoteTotal(q) - recurringTotal(q.items))))
        : '') +
      qrRow('Total contract value', M(quoteTotal(q))) +
      qrRow('Previous ARR', before ? M(before) : 'Not set') +
      (before ? qrRow('Change', `${change >= 0 ? '+' : '−'}${Math.abs(change).toFixed(1)}%`) : ''),
    '<a class="qr-link" onclick="openRenewalForm()">Edit</a>'
  );
}

// ---------- renewal ----------
// Until a date is set on the opportunity, the renewal date is worked out from the contract term.
function quoteRenewal(q, o) {
  const set = gv(o, 'renewalDate');
  if (set) return { date: set, set: true };
  const d = new Date((q.customer && q.customer.at) || q.approvedAt || q.createdAt || Date.now());
  d.setFullYear(d.getFullYear() + (q.years || 1));
  return { date: dayKey(d), set: false };
}
function renewalCard(q, o) {
  const r = quoteRenewal(q, o),
    left = days(r.date),
    status = gv(o, 'renewalStatus') || 'Not started',
    limit = +gv(o, 'priceLimit') || 0,
    next = S.opps.find((x) => x.renewalOf == o.id),
    tone = { Renewed: 'ok', Churned: 'bad', 'In Progress': 'blue', Quoted: 'blue' }[status] || '';
  return qrCard(
    'Renewal',
    `<div class="qp-big">${fd(r.date)}<small>${left >= 0 ? `in ${left} days` : `${-left} days ago`}${r.set ? '' : ', estimated from the term'}</small></div>` +
      qrRow('Status', `<span class="qr-pill ${tone}">${E(status)}</span>`) +
      qrRow('Automatic renewal', gv(o, 'renewalOptOut') ? 'Off' : 'On') +
      qrRow('Price increase limit', limit ? `${limit}%` : 'Not set') +
      qrRow(
        'Renewal opportunity',
        next
          ? `<a class="qr-link" onclick="nav('opp-detail',${next.id})">${E(next.name)}</a>`
          : canAddOpportunity()
            ? `<a class="qr-link" onclick="createRenewal(${o.id})">Create</a>`
            : 'Not created'
      ),
    '<a class="qr-link" onclick="openRenewalForm()">Edit</a>'
  );
}
function openRenewalForm() {
  const o = cur();
  if (!canEditOpp(o)) return toast('You can only change your own deals');
  const v = (k) => E(gv(o, k) || ''),
    status = gv(o, 'renewalStatus') || 'Not started',
    field = (label, control) => `<label class="block">${label}${control}</label>`;
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)"><form class="card p-5 w-full max-w-lg max-h-full overflow-auto space-y-3" onsubmit="saveRenewalForm(event)"><h2 class="text-lg font-bold">ARR and renewal</h2>` +
    field(
      'Renewal date',
      `<input class="inp mt-1" type="date" name="renewalDate" value="${E(quoteRenewal(S.qd, o).date)}">`
    ) +
    field(
      'Renewal status',
      `<select class="inp mt-1" name="renewalStatus">${['Not started', 'In Progress', 'Quoted', 'Renewed', 'Churned'].map((s) => `<option ${s === status ? 'selected' : ''}>${s}</option>`).join('')}</select>`
    ) +
    field(
      'Previous ARR (₹)',
      `<input class="inp mt-1" type="number" min="0" name="priorArr" value="${v('priorArr')}">`
    ) +
    field(
      'Price increase limit (%)',
      `<input class="inp mt-1" type="number" min="0" max="100" step="0.1" name="priceLimit" value="${v('priceLimit')}">`
    ) +
    `<label class="flex items-center gap-2"><input type="checkbox" name="auto" ${gv(o, 'renewalOptOut') ? '' : 'checked'}> Automatic renewal</label>` +
    `<div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">Save</button></div></form></div>`;
}
// Saved on the opportunity, so the same values show in its Renewal section.
function saveRenewalForm(e) {
  e.preventDefault();
  const o = cur(),
    v = Object.fromEntries(new FormData(e.target));
  if (!canEditOpp(o)) return;
  o.f = {
    ...o.f,
    renewalDate: v.renewalDate,
    renewalStatus: v.renewalStatus,
    priorArr: v.priorArr === '' ? '' : +v.priorArr,
    priceLimit: v.priceLimit === '' ? '' : +v.priceLimit,
    renewalOptOut: !v.auto,
  };
  save();
  $('#modal').innerHTML = '';
  toast('Renewal details saved');
  render();
}

// ---------- approval requests ----------
function approvalRequestsCard(q) {
  const no = E(q.no),
    inv = q.invoiceId && invoiceById(q.invoiceId),
    share = (inv && inv.share) || {},
    pending = String(q.status).startsWith('Pending'),
    need = approvalNeed(q),
    link = (label, js) => `<a class="qr-link" onclick="${js}">${label}</a>`,
    row = (title, sub, tone, state, acts = '') =>
      `<div class="qp-req"><div><b>${title}</b><small>${sub}</small>${acts ? `<div class="qr-links">${acts}</div>` : ''}</div><span class="qr-pill ${tone}">${state}</span></div>`,
    asked = (by, at) => `Requested${by ? ' by ' + E(by) : ''}${at ? ', ' + whenText(at) : ''}`,
    rows = [];
  if (pending)
    rows.push(
      row(
        'Quote price',
        asked(q.createdBy, q.requestedAt),
        'wr',
        `Waiting for ${E(q.nextApprover || 'approver')}`,
        canReview(q)
          ? link('Approve', `approveQuote('${no}')`) + link('Reject', `rejectQuote('${no}')`)
          : ''
      )
    );
  else if (q.status === 'Rejected')
    rows.push(
      row(
        'Quote price',
        `${E(q.rejectedBy || '')}, ${whenText(q.rejectedAt)}${q.rejectedNotes ? '. ' + E(q.rejectedNotes) : ''}`,
        'bad',
        'Rejected',
        link('Submit again', 'submitQuote()')
      )
    );
  else if (q.approvedBy)
    rows.push(
      row('Quote price', `${E(q.approvedBy)}, ${whenText(q.approvedAt)}`, 'ok', 'Approved')
    );
  else if (need[0] === 'ok')
    rows.push(row('Quote price', 'Standard price, no discount', 'ok', 'Not needed'));
  else if (q.status === 'Draft')
    rows.push(
      row('Quote price', need[1], '', 'Not requested', link('Submit for approval', 'submitQuote()'))
    );
  S.tncRequests
    .filter((r) => r.quoteNo === q.no)
    .forEach((r) =>
      rows.push(
        row(
          'Terms change',
          asked(r.by, r.at),
          { Pending: 'wr', Approved: 'ok' }[r.status] || 'bad',
          E(r.status),
          r.status === 'Pending' && isAdminOrCeo()
            ? link('Approve', `decideTnc('${E(r.id)}',true)`) +
                link('Reject', `decideTnc('${E(r.id)}',false)`)
            : ''
        )
      )
    );
  if (share.status)
    rows.push(
      row(
        'Share invoice with client',
        asked(share.requestedBy, share.requestedAt),
        { pending: 'wr', approved: 'ok' }[share.status] || 'bad',
        { pending: 'Waiting', approved: 'Approved' }[share.status] || 'Rejected'
      )
    );
  return qrCard(
    'Approval requests',
    rows.join('') || '<p class="qr-mut">No approval requests.</p>',
    `<a class="qr-link" onclick="setQuoteTab('approvals')">History</a>`
  );
}

// ---------- emails ----------
function emailsCard(q) {
  const sends = (q.sends || []).slice().reverse(),
    views = q.views || [],
    can = quoteIsSendable(q) && !quoteExpired(q);
  return qrCard(
    `Emails (${sends.length})`,
    (sends
      .slice(0, 3)
      .map(
        (s) =>
          `<div class="qp-act"><span class="ms">${s.channel === 'email' ? 'mail' : 'chat'}</span><div>${E(s.to)}<small>${s.channel === 'email' ? 'Email' : 'WhatsApp'}${s.by ? ' by ' + E(s.by) : ''}, ${whenText(s.at)}</small></div></div>`
      )
      .join('') || '<p class="qr-mut">This quote has not been sent yet.</p>') +
      (sends.length || views.length
        ? `<p class="qp-seen"><span class="ms">${views.length ? 'visibility' : 'visibility_off'}</span>${views.length ? `Client opened the link ${views.length} ${views.length === 1 ? 'time' : 'times'}, last on ${whenText(views[views.length - 1].at)}` : 'Client has not opened the link yet'}</p>`
        : ''),
    can
      ? '<a class="qr-link" onclick="openSendQuote()">Send email</a>'
      : '<span class="qr-mut">Opens after approval</span>'
  );
}

// ---------- notes ----------
// The same notes as on the opportunity.
function notesCard(o) {
  const list = dealNotes(o);
  return qrCard(
    `Notes (${list.length})`,
    (canEditOpp(o)
      ? '<form class="qp-note" onsubmit="addDealNote(event)"><textarea class="inp" name="x" rows="2" maxlength="1000" required aria-label="New note" placeholder="Write a note about this deal"></textarea><button class="qr-btn">Add note</button></form>'
      : '') +
      list
        .slice(0, 3)
        .map(
          (n) =>
            `<div class="qp-act"><span class="ms">sticky_note_2</span><div>${E(hideInvoiceRefs(n.x))}<small>${n.by ? E(n.by) + ', ' : ''}${whenText(n.t)}</small></div></div>`
        )
        .join(''),
    list.length > 3 ? `<a class="qr-link" onclick="openSub(${o.id},'list:notes')">View all</a>` : ''
  );
}

const quoteCards = (q, o) =>
  `<div class="qp-more">${arrCard(q, o)}${renewalCard(q, o)}${approvalRequestsCard(q)}${emailsCard(q)}${notesCard(o)}${invoiceShareCard(q)}</div>`;
