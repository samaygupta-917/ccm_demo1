// Products page: one tab for each product group, with its plans, add-ons and other products.

function setProductTab(k) {
  S.productTab = k;
  save();
  render();
}
V.products = () => {
  if (S.role === 'rep') return '<p class="mut">Product catalogue is managed by Admin and CEO.</p>';
  const families = productFamilies(S.products),
    family = families[S.productTab || 0] || families[0],
    list = S.products.filter((p) => familyOf(p) === family),
    plans = list.filter((p) => p.kind === 'plan'),
    edit = (p) => `<button class="btn" onclick="openProductForm('${E(p.code)}')">Edit</button>`,
    status = (p) =>
      `<span class="chip ${p.active === false ? '' : 'ok'}">${p.active === false ? 'Inactive' : 'Active'}</span>`,
    rows = (items) =>
      table(
        [
          'Product',
          'Code',
          'Billing',
          'HSN/SAC',
          'GST',
          'List price',
          'Minimum',
          'Maximum',
          'Status',
          '',
        ],
        items
          .map(
            (p) =>
              `<tr><td><b>${E(p.kind ? p.plan || p.name : p.name)}</b></td><td>${E(p.code)}</td><td>${E(productUnit(p) || '–')}</td><td>${E(p.hsn || '–')}</td><td>${p.gst === undefined ? 'Default' : p.gst + '%'}</td><td>${M(p.listPrice)}</td><td>${M(p.minPrice)}</td><td>${M(p.maxPrice)}</td><td>${status(p)}</td><td>${edit(p)}</td></tr>`
          )
          .join('')
      ),
    part = (title, kind, label) =>
      `<div class="pc-title"><h2>${title}</h2><button class="btn" onclick="openProductForm('','${kind}')"><span class="ms">add</span>${label}</button></div>`,
    addons = list.filter((p) => p.kind === 'addon'),
    others = list.filter((p) => !p.kind);
  return (
    `<div class="flex items-center mb-3"><h1 class="text-xl font-bold flex-1">Products</h1><button class="btn btn-p" onclick="openProductForm()">New product</button></div><p class="mut mb-3">Plans, add-ons and prices used on every quote. A discounted price below the minimum always needs CEO approval.</p>` +
    familyTabs(families, family, 'setProductTab') +
    (family === OTHER_PRODUCTS
      ? `<div class="mt-3">${rows(list)}</div>`
      : `${part('Plans', 'plan', 'New plan')}${plans.length ? `<div class="pc-plans">${plans.map((p) => planCard(p, `<small>${E(p.code)}, ${M(p.minPrice)} to ${M(p.maxPrice)}</small>${p.active === false ? status(p) : ''}${edit(p)}`)).join('')}</div>` : '<p class="mut">No plans yet.</p>'}` +
        `${part('Add-ons', 'addon', 'New add-on')}${addons.length ? rows(addons) : '<p class="mut">No add-ons yet.</p>'}` +
        (others.length ? `<div class="pc-title"><h2>Other</h2></div>${rows(others)}` : ''))
  );
};
