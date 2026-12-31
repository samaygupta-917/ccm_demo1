// Add products to a quote: pick plans, add-ons and other products with quantities, then add them all at once.

S.cart = S.cart || {};
const cartCount = () => Object.values(S.cart).reduce((a, n) => a + n, 0);
const quoteLinesCardBeforeCart = quoteLinesCard;
quoteLinesCard = function () {
  let html = quoteLinesCardBeforeCart.apply(this, arguments);
  const mark = '<button class="btn qt-tool" onclick="calculateQuotePricing()"';
  if (html.includes(mark))
    html = html.replace(
      mark,
      `<button class="btn qt-tool" onclick="openCart()"><span class="ms">shopping_cart</span>Cart${cartCount() ? ` <span class="chip ok">${cartCount()}</span>` : ''}</button>` +
        mark
    );
  return html;
};
// "3 plans, 4 add-ons" under a group in the Add line item menu.
function familySummary(f) {
  const list = activeProducts().filter((p) => familyOf(p) === f),
    n = (kind) => list.filter((p) => (p.kind || '') === kind).length;
  return [
    n('plan') && plural(n('plan'), 'plan'),
    n('addon') && plural(n('addon'), 'add-on'),
    n('') && plural(n(''), 'product'),
  ]
    .filter(Boolean)
    .join(', ');
}
// Pick plans and add-ons with quantities. Nothing goes on the quote until "Add to quote".
let cartTab = 0;
function openCart(tab) {
  const q = S.qd;
  if (!q || !['Draft', 'Rejected'].includes(q.status))
    return toast('Open a draft quote to add products');
  const old = $('#modal .pc-body'),
    scroll = old && tab === undefined ? old.scrollTop : 0;
  if (tab !== undefined) {
    cartTab = tab;
    S.cartQ = '';
  }
  const all = activeProducts(),
    families = productFamilies(all),
    family = families[cartTab] || families[0],
    term = (S.cartQ || '').trim().toLowerCase(),
    list = all.filter((p) =>
      term
        ? `${p.name} ${p.code} ${familyOf(p)}`.toLowerCase().includes(term)
        : familyOf(p) === family
    ),
    plans = term ? [] : list.filter((p) => p.kind === 'plan'),
    rest = list.filter((p) => !plans.includes(p)),
    count = (p) => {
      const n = S.cart[p.code] || 0,
        set = (v) => `onclick="cartSet('${E(p.code)}',${v})"`;
      return n
        ? `<span class="pc-step"><button type="button" class="btn" aria-label="Less" ${set(n - 1)}>−</button><input class="inp" type="number" min="0" value="${n}" aria-label="Quantity of ${E(p.name)}" onchange="cartSet('${E(p.code)}',this.value)"><button type="button" class="btn" aria-label="More" ${set(n + 1)}>+</button></span>`
        : `<button type="button" class="btn pc-pick" aria-label="Select ${E(p.name)}" ${set(1)}>${p.kind === 'plan' ? 'Select' : 'Add'}</button>`;
    },
    row = (p) =>
      `<div class="pc-row"><div><b>${E(p.kind === 'addon' && !term ? p.plan || p.name : p.name)}</b><small>${E(p.code)}</small></div><div class="pc-cost">${M(p.listPrice)}<small>${E(productUnit(p))}</small></div>${count(p)}</div>`,
    picked = Object.entries(S.cart)
      .map(([c, n]) => [S.products.find((p) => p.code === c), n])
      .filter(([p]) => p),
    // a multi-year quote charges the yearly price for each year
    once = picked.reduce((a, [p, n]) => a + (p.billing === 'once' ? p.listPrice * n : 0), 0),
    total = picked.reduce((a, [p, n]) => a + productItem(p, n, q.years).p * n, 0);
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)"><div class="card pc-modal w-full max-w-3xl" role="dialog" aria-modal="true" aria-label="Add products"><div class="pc-head"><h2 class="text-lg font-bold flex-1">Add products to ${E(q.no)}</h2><input class="inp" type="search" placeholder="Search products" aria-label="Search products" value="${E(S.cartQ || '')}" oninput="S.cartQ=this.value;openCart();const i=$('#modal input[type=search]');i.focus();i.setSelectionRange(i.value.length,i.value.length)"><button type="button" class="btn" aria-label="Close" onclick="$('#modal').innerHTML=''"><span class="ms">close</span></button></div>` +
    (term ? '' : familyTabs(families, family, 'openCart')) +
    `<div class="pc-body">${plans.length ? `<div class="pc-plans">${plans.map((p) => planCard(p, count(p), !!S.cart[p.code])).join('')}</div>` : ''}${rest.length ? `${plans.length ? '<h3>Add-ons</h3>' : ''}${rest.map(row).join('')}` : plans.length ? '' : '<p class="mut py-3">No products match.</p>'}</div>` +
    `<div class="pc-foot">${picked.length ? `<div class="pc-picked">${picked.map(([p, n]) => `<span class="chip">${n} × ${E(p.name)}<button type="button" aria-label="Remove ${E(p.name)}" onclick="cartSet('${E(p.code)}',0)"><span class="ms">close</span></button></span>`).join('')}</div>` : ''}<div class="pc-sum"><div class="flex-1"><b>${M(total)}</b><small>${picked.length ? (once ? `${M(once)} of this is one time` : 'List price') : 'Nothing selected yet'}</small></div><button type="button" class="btn" ${picked.length ? '' : 'disabled'} onclick="cartClear()">Clear</button><button type="button" class="btn btn-p" ${picked.length ? '' : 'disabled'} onclick="cartToQuote()">Add to quote</button></div></div></div></div>`;
  $('#modal .pc-body').scrollTop = scroll;
  const open = $('#modal .pc-tabs .on');
  if (open) open.parentElement.scrollLeft = open.offsetLeft - 80;
}
function cartSet(code, n) {
  n = Math.max(0, Math.floor(+n || 0));
  if (n) S.cart[code] = n;
  else delete S.cart[code];
  save();
  openCart();
}
function cartClear() {
  S.cart = {};
  save();
  openCart();
}
function cartToQuote() {
  const q = S.qd;
  if (!q || !['Draft', 'Rejected'].includes(q.status) || !cartCount()) return;
  let n = 0;
  Object.entries(S.cart).forEach(([c, qty]) => {
    const p = S.products.find((x) => x.code === c);
    if (!p) return;
    const ex = q.items.find((i) => i.c === c && !i.bundle);
    if (ex) ex.q += qty;
    else q.items.push(productItem(p, qty, q.years));
    n += qty;
  });
  S.cart = {};
  S.cartQ = '';
  $('#modal').innerHTML = '';
  save();
  toast(`${n} item${n === 1 ? '' : 's'} added to the quote`);
  render();
}
