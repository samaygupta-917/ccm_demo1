// Product form and save (min <= list <= max price rule).

// kind: for a new plan or add-on, which starts in the group that is open on the Products page
function openProductForm(code = '', kind = '') {
  if (S.role === 'rep') return toast('Only Admin and CEO can manage products');
  const families = productFamilies(S.products),
    p = S.products.find((x) => x.code === code) || {
      kind,
      family: kind ? families[S.productTab || 0] : '',
      billing: kind ? 'year' : '',
    },
    pick = (name, value, list) =>
      `<select name="${name}" class="inp">${list.map(([v, t]) => `<option value="${v}" ${v === (value || '') ? 'selected' : ''}>${t}</option>`).join('')}</select>`,
    extra =
      `<div class="grid grid-cols-2 gap-3"><label class="block">Group<input name="family" class="inp" list="family-list" maxlength="40" placeholder="${OTHER_PRODUCTS}" value="${E(p.family || '')}"><datalist id="family-list">${families
        .filter((f) => f !== OTHER_PRODUCTS)
        .map((f) => `<option value="${E(f)}">`)
        .join('')}</datalist></label><label class="block">Type${pick('kind', p.kind, [
        ['', 'Product'],
        ['plan', 'Plan'],
        ['addon', 'Add-on'],
      ])}</label>` +
      `<label class="block">Billing${pick('billing', p.billing, [
        ['', 'Not set'],
        ['year', 'Every year'],
        ['once', 'One time'],
      ])}</label><label class="block">Price is per<input name="per" class="inp" maxlength="20" placeholder="user, page, server" value="${E(p.per || '')}"></label></div>` +
      `<label class="block">Short name on the plan card<input name="plan" class="inp" maxlength="40" placeholder="e.g. Professional" value="${E(p.plan || '')}"></label>` +
      `<label class="block">What is included, one per line<textarea name="features" class="inp" rows="4">${E((p.features || []).join('\n'))}</textarea></label>`;
  $('#modal').innerHTML =
    `<div class="fixed inset-0 z-40 grid place-items-center p-4" style="background:rgba(0,0,0,.5)"><form class="card p-5 w-full max-w-lg max-h-full overflow-auto space-y-3" onsubmit="saveProduct(event,'${E(code)}')"><h2 class="text-lg font-bold">${code ? 'Edit product' : 'New product'}</h2><label class="block">Product name<input name="name" class="inp" required value="${E(p.name || '')}"></label><label class="block">Product code<input name="code" class="inp" required value="${E(p.code || '')}"></label>${extra}<label class="block">List price (₹)<input name="listPrice" type="number" min="0.01" step="0.01" class="inp" required value="${p.listPrice ?? ''}"></label><label class="block">Minimum selling price (₹)<input name="minPrice" type="number" min="0.01" step="0.01" class="inp" required value="${p.minPrice ?? ''}"></label><label class="block">Maximum selling price (₹)<input name="maxPrice" type="number" min="0.01" step="0.01" class="inp" required value="${p.maxPrice ?? ''}"></label><div class="grid grid-cols-2 gap-3"><label class="block">HSN / SAC code<input name="hsn" class="inp" maxlength="8" value="${E(p.hsn || '')}"></label><label class="block">GST %<input name="gst" type="number" min="0" max="40" step="0.01" class="inp" placeholder="default" value="${p.gst ?? ''}"></label></div><label class="block">Status<select name="active" class="inp"><option value="yes" ${p.active !== false ? 'selected' : ''}>Active</option><option value="no" ${p.active === false ? 'selected' : ''}>Inactive</option></select></label><div class="flex justify-end gap-2"><button type="button" class="btn" onclick="$('#modal').innerHTML=''">Cancel</button><button class="btn btn-p">Save product</button></div></form></div>`;
}
function saveProduct(e, oldCode) {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)),
    p = {
      id: v.code,
      code: v.code,
      name: v.name,
      listPrice: +v.listPrice,
      minPrice: +v.minPrice,
      maxPrice: +v.maxPrice,
      active: v.active === 'yes',
      hsn: (v.hsn || '').trim(),
      gst: v.gst === '' ? undefined : +v.gst,
      family: v.family.trim() === OTHER_PRODUCTS ? '' : v.family.trim(),
      kind: v.kind,
      billing: v.billing,
      per: v.per.trim(),
      plan: v.plan.trim(),
      features: v.features
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean),
    };
  const prev = S.products.find((x) => x.code === oldCode);
  if (prev && prev.tiers) p.tiers = prev.tiers;
  if (p.kind && !p.family) return toast('Choose a group for this plan or add-on');
  if (!(p.minPrice > 0 && p.minPrice <= p.listPrice && p.listPrice <= p.maxPrice))
    return toast('Prices must satisfy minimum ≤ list ≤ maximum');
  const dup = S.products.find((x) => x.code === p.code && x.code !== oldCode);
  if (dup) return toast('Product code already exists');
  const ix = S.products.findIndex((x) => x.code === oldCode);
  if (ix >= 0) S.products[ix] = p;
  else S.products.push(p);
  $('#modal').innerHTML = '';
  save();
  toast('Product saved');
  render();
}
