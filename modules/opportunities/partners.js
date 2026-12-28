// Opportunity partners: the add / edit form, the details window and the card on the deal.
// Only an Admin can add, change or remove a partner. Commission is shown to Admin and CEO only.

const PARTNER_TYPES = [
  'Distributor',
  'Reseller',
  'Referral',
  'Implementation',
  'Technology',
  'Consultant',
];
const PARTNER_ROLES = [
  'Brought the deal',
  'Selling together',
  'Delivery and setup',
  'Support after sale',
  'Advisor',
];
const PARTNER_STATUS = { Proposed: 'wr', Active: 'ok', Completed: '', 'On hold': 'er' };
const canSeeCommission = () => ['admin', 'ceo'].includes(S.role);

// Commission in rupees: a percentage follows the deal's amount.
const partnerCommission = (p, o) =>
  p.commType === 'amount' ? +p.commission || 0 : ((+p.commission || 0) * o.amount) / 100;
function commissionText(p, o) {
  if (!+p.commission) return 'Not set';
  return p.commType === 'amount'
    ? M(p.commission)
    : `${+p.commission}% = ${M(partnerCommission(p, o))}`;
}
const partnerChip = (p) =>
  p.status ? `<span class="chip ${PARTNER_STATUS[p.status] || ''}">${E(p.status)}</span>` : '';
const mainPartnerChip = (p) => (p.primary ? '<span class="chip ok">Main partner</span>' : '');
const webUrl = (s) => (/^https?:\/\//i.test(s) ? s : 'https://' + s);
// Every partner used on another deal, latest details first, to fill the form for one that was used before.
function knownPartners() {
  const list = {};
  S.opps.forEach((o) =>
    (o.id == S.cur ? [] : o.partners || []).forEach((p) => {
      const key = p.name.trim().toLowerCase();
      if (!list[key] || (p.at || 0) > (list[key].at || 0)) list[key] = p;
    })
  );
  return list;
}

// ---------- form ----------
// i: position in the deal's list, or nothing for a new partner
function openPartnerForm(i) {
  if (!canAddPartner()) return toast(NO_ADD_PARTNER_MSG);
  const o = cur(),
    old = i != null && (o.partners || [])[i],
    p = old || {
      type: 'Distributor',
      role: PARTNER_ROLES[0],
      status: 'Active',
      commType: 'percent',
    },
    v = (k) => E(p[k] ?? ''),
    input = (label, name, attrs = '') =>
      `<label class="block">${label}<input class="inp mt-1" name="${name}" value="${v(name)}" ${attrs}></label>`,
    select = (label, name, options) =>
      `<label class="block">${label}<select class="inp mt-1" name="${name}">${options.map(([k, l]) => `<option value="${E(k)}" ${k === p[name] ? 'selected' : ''}>${E(l)}</option>`).join('')}</select></label>`,
    same = (list) => list.map((x) => [x, x]),
    part = (icon, title, body) =>
      `<fieldset class="pt-part"><legend><span class="ms">${icon}</span>${title}</legend><div class="pt-grid">${body}</div></fieldset>`;
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)"><form class="card p-5 w-full max-w-2xl max-h-full overflow-auto" onsubmit="savePartner(event,${old ? i : 'null'})" oninput="$('#partner-error').textContent=''"><h2 class="text-lg font-bold">${old ? 'Edit partner' : 'Add partner'}</h2><p class="mut text-sm mb-3">${E(o.name)} · ${M(o.amount)}</p>` +
    part(
      'apartment',
      'Company',
      input(
        'Partner name *',
        'name',
        `required maxlength="120" list="partner-names" autocomplete="off" ${old ? '' : 'onchange="fillKnownPartner(this)"'}`
      ) +
        `<datalist id="partner-names">${Object.values(knownPartners())
          .map((x) => `<option value="${E(x.name)}">`)
          .join('')}</datalist>` +
        select('Partner type', 'type', same(PARTNER_TYPES)) +
        input('City', 'city', 'maxlength="80"') +
        input('Website', 'website', 'maxlength="150" placeholder="example.com"') +
        input(
          'GSTIN',
          'gstin',
          'maxlength="15" placeholder="15 characters" style="text-transform:uppercase"'
        )
    ) +
    part(
      'person',
      'Contact person',
      input('Name', 'contact', 'maxlength="80"') +
        input('Job title', 'title', 'maxlength="80"') +
        input('Email', 'email', 'type="email"') +
        input('Mobile', 'phone', 'type="tel" maxlength="20"')
    ) +
    part(
      'handshake',
      'Role in this deal',
      select('Role', 'role', same(PARTNER_ROLES)) +
        select('Status', 'status', same(Object.keys(PARTNER_STATUS))) +
        input('Working since', 'since', 'type="date"') +
        input('Agreement ends', 'until', 'type="date"') +
        `<label class="pt-wide flex items-center gap-2"><input type="checkbox" name="primary" ${p.primary ? 'checked' : ''}> Main partner on this deal</label>`
    ) +
    part(
      'payments',
      'Commission',
      select('Paid as', 'commType', [
        ['percent', '% of the deal'],
        ['amount', 'Fixed amount (₹)'],
      ]).replace('<select', '<select onchange="showCommission(this.form)"') +
        input(
          'Commission',
          'commission',
          'type="number" min="0" step="0.01" oninput="showCommission(this.form)"'
        ) +
        `<p class="pt-wide mut text-sm" data-commission aria-live="polite"></p>`
    ) +
    `<label class="block mt-3">Notes<textarea class="inp mt-1" name="notes" rows="2" maxlength="1000" placeholder="Anything the team should know">${v('notes')}</textarea></label><div id="partner-error" class="text-sm mt-2" style="color:var(--err)" aria-live="polite"></div><div class="flex justify-end gap-2 mt-3"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">${old ? 'Save' : 'Add partner'}</button></div></form></div>`;
  const form = $('#modal form');
  showCommission(form);
  form.elements.name.focus();
}
function showCommission(form) {
  const p = { commType: form.elements.commType.value, commission: form.elements.commission.value },
    o = cur();
  form.querySelector('[data-commission]').textContent = +p.commission
    ? `The partner earns ${M(partnerCommission(p, o))} on this deal of ${M(o.amount)}. Only Admin and CEO can see this.`
    : 'Only Admin and CEO can see the commission.';
}
// A partner used on another deal: fill in the company and contact boxes that are still empty.
function fillKnownPartner(box) {
  const p = knownPartners()[box.value.trim().toLowerCase()];
  if (!p) return;
  const f = box.form.elements;
  ['city', 'website', 'gstin', 'contact', 'title', 'email', 'phone'].forEach((k) => {
    if (!f[k].value && p[k]) f[k].value = p[k];
  });
  if (p.type) f.type.value = p.type;
  toast('Details filled in from an earlier deal');
}
function savePartner(e, i) {
  e.preventDefault();
  if (!canAddPartner()) return toast(NO_ADD_PARTNER_MSG);
  const v = Object.fromEntries(new FormData(e.target)),
    o = cur(),
    list = (o.partners = o.partners || []),
    fail = (text) => ($('#partner-error').textContent = text);
  Object.keys(v).forEach((k) => (v[k] = v[k].trim()));
  v.gstin = v.gstin.toUpperCase();
  if (!v.name) return fail('Enter the partner name.');
  if (list.some((p, n) => n !== i && p.name.toLowerCase() === v.name.toLowerCase()))
    return fail('This partner is already on the deal.');
  if (v.gstin && !GSTIN_RX.test(v.gstin))
    return fail('This GSTIN is not valid. It has 15 characters, for example 09ABCDE1234F1Z5.');
  if (v.commType === 'percent' && +v.commission > 100)
    return fail('Commission cannot be more than 100%.');
  if (v.since && v.until && v.until < v.since)
    return fail('The agreement ends before it starts. Check the two dates.');
  const p = {
    ...(i == null ? {} : list[i]),
    ...v,
    commission: v.commission === '' ? '' : +v.commission,
    primary: !!v.primary,
    at: Date.now(),
    by: roleNow().name,
  };
  if (p.primary) list.forEach((x) => (x.primary = false));
  if (i == null) list.push(p);
  else list[i] = p;
  logOpp(o.id, 'handshake', `Partner ${p.name} ${i == null ? 'added' : 'updated'} by ${p.by}`);
  save();
  $('#modal').innerHTML = '';
  toast(i == null ? 'Partner added' : 'Partner saved');
  render();
}
function removePartner(i) {
  if (!canAddPartner()) return toast('Only an Admin can remove partners');
  const o = cur(),
    p = (o.partners || [])[i];
  if (!p || !confirm(`Remove ${p.name} from this deal?`)) return;
  o.partners.splice(i, 1);
  logOpp(o.id, 'handshake', `Partner ${p.name} removed by ${roleNow().name}`);
  save();
  $('#modal').innerHTML = '';
  toast('Partner removed');
  render();
}

// ---------- details window ----------
function openPartner(i) {
  const o = cur(),
    p = o && (o.partners || [])[i];
  if (!p) return;
  const ends = p.until ? days(p.until) : null,
    link = (href, text) => `<a class="qr-link" href="${E(href)}">${E(text)}</a>`,
    row = (label, html) => (html ? `<div><small>${label}</small>${html}</div>` : ''),
    part = (icon, title, rows) =>
      rows
        ? `<div class="pt-part"><b class="pt-title"><span class="ms">${icon}</span>${title}</b><div class="pt-grid pt-view">${rows}</div></div>`
        : '';
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)" onclick="if(event.target===this)$('#modal').innerHTML=''"><div class="card p-5 w-full max-w-xl max-h-full overflow-auto" role="dialog" aria-label="Partner details"><div class="flex items-start gap-3 mb-3"><span class="lb-av pt-av">${E(personInitials(p.name))}</span><div class="flex-1"><h2 class="text-lg font-bold">${E(p.name)}</h2><div class="flex flex-wrap items-center gap-2"><span class="mut">${E(p.type || '–')}</span>${partnerChip(p)}${mainPartnerChip(p)}</div></div><button type="button" class="hdr-ic" aria-label="Close" onclick="$('#modal').innerHTML=''"><span class="ms">close</span></button></div>` +
    part(
      'apartment',
      'Company',
      row('City', E(p.city || '')) +
        row(
          'Website',
          p.website
            ? `<a class="qr-link" href="${E(webUrl(p.website))}" target="_blank" rel="noopener">${E(p.website)}</a>`
            : ''
        ) +
        row('GSTIN', E(p.gstin || ''))
    ) +
    part(
      'person',
      'Contact person',
      row(
        'Name',
        p.contact ? E(p.contact) + (p.title ? `, ${E(p.title)}` : '') : E(p.title || '')
      ) +
        row('Email', p.email ? link('mailto:' + p.email, p.email) : '') +
        row('Mobile', p.phone ? link('tel:' + p.phone.replace(/[^\d+]/g, ''), p.phone) : '')
    ) +
    part(
      'handshake',
      'Role in this deal',
      row('Role', E(p.role || '')) +
        row('Working since', p.since ? fd(p.since) : '') +
        row(
          'Agreement ends',
          p.until
            ? `${fd(p.until)} <span class="${ends < 0 ? 'rp-down' : 'mut'}">${ends < 0 ? '(ended)' : ends <= 30 ? `(in ${plural(ends, 'day')})` : ''}</span>`
            : ''
        ) +
        (canSeeCommission() ? row('Commission', commissionText(p, o)) : '')
    ) +
    (p.notes
      ? `<div class="pt-part"><b class="pt-title"><span class="ms">sticky_note_2</span>Notes</b><p style="white-space:pre-wrap">${E(p.notes)}</p></div>`
      : '') +
    `<div class="flex flex-wrap items-center gap-2 mt-3"><small class="mut flex-1">${p.at ? `Last changed ${p.by ? 'by ' + E(p.by) + ', ' : ''}${whenText(p.at)}` : ''}</small>${
      canAddPartner()
        ? `<button class="btn" onclick="removePartner(${i})"><span class="ms">delete</span>Remove</button><button class="btn btn-p" onclick="openPartnerForm(${i})"><span class="ms">edit</span>Edit</button>`
        : ''
    }</div></div></div>`;
}

// ---------- card on the deal and the "View All" table ----------
const partnerAt = (o, p) => (o.partners || []).indexOf(p);
Object.assign(REL_LISTS.partners, {
  heads: ['Partner', 'Type', 'Role', 'Contact person', 'Mobile', 'Email', 'Status'],
  card: (p, o) =>
    `<a class="sf-link" role="button" tabindex="0" onclick="openPartner(${partnerAt(o, p)})" onkeydown="if(event.key==='Enter')this.click()">${E(p.name)}</a> ${partnerChip(p)} ${mainPartnerChip(p)}${kv('Type', E(p.type || '–'))}${p.role ? kv('Role', E(p.role)) : ''}${p.contact ? kv('Contact', E(p.contact)) : ''}${p.phone ? kv('Mobile', E(p.phone)) : ''}${canSeeCommission() && +p.commission ? kv('Commission', commissionText(p, o)) : ''}`,
  line: (p, o) =>
    `<tr class="r" onclick="openPartner(${partnerAt(o, p)})">${[
      `<b>${E(p.name)}</b> ${mainPartnerChip(p)}`,
      E(p.type || '–'),
      E(p.role || '–'),
      E(p.contact || '–'),
      E(p.phone || '–'),
      E(p.email || '–'),
      partnerChip(p) || '–',
    ]
      .map((c) => `<td>${c}</td>`)
      .join('')}</tr>`,
  foot: (o) => {
    const total = (o.partners || []).reduce((a, p) => a + partnerCommission(p, o), 0);
    return canSeeCommission() && total
      ? `<div class="pt-total"><span>Total commission</span><b>${M(total)}</b></div>`
      : '';
  },
});
const modalBeforePartners = modal;
modal = function (k) {
  return k === 'partner' ? openPartnerForm() : modalBeforePartners.apply(this, arguments);
};
