// Home page charts: revenue won against target (line), calls per day (line) and leads by source (donut).
// Plain SVG and HTML, no chart library. Pointing at a day, month or source (or tabbing to it) shows its figures.

// ---------- line chart ----------
// Short axis amounts: 50000 -> "₹50K", 1000000 -> "₹10L", 10000000 -> "₹1Cr"
function shortMoney(n) {
  const f = (d, unit) => '₹' + +(n / d).toFixed(1) + unit;
  return n >= 1e7 ? f(1e7, 'Cr') : n >= 1e5 ? f(1e5, 'L') : n >= 1e3 ? f(1e3, 'K') : '₹' + n;
}
// With many points only some get a label, counted back from the latest one.
const showLabel = (i, n) => (n - 1 - i) % Math.ceil(n / 7) === 0 || n <= 12;
// Round axis step that gives about four grid lines.
function niceStep(max) {
  const raw = Math.max(max, 1) / 4,
    base = Math.pow(10, Math.floor(Math.log10(raw)));
  return Math.max(1, Math.ceil([1, 2, 2.5, 5, 10].map((k) => k * base).find((s) => s >= raw)));
}
// points = [{ label, value }]. target (optional) = { label, value }, drawn as a flat dashed line.
function dashLine(points, { name, fmt = M, axis = fmt, target = null, aria = '' }) {
  const max = Math.max(1, ...points.map((p) => p.value), target ? target.value : 0),
    step = niceStep(max),
    top = Math.ceil(max / step) * step,
    n = points.length,
    x = (i) => ((i + 0.5) / n) * 100,
    y = (v) => 100 - (v / top) * 100,
    path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`),
    ticks = [...Array(Math.round(top / step) + 1)].map((_, i) => i * step);
  const legend = target
    ? `<div class="legend"><span><i class="ln-key"></i>${E(name)}</span><span><i class="ln-key dash"></i>${E(target.label)} ${fmt(target.value)}</span></div>`
    : '';
  const zones = points
    .map((p, i) => {
      const side = i < n / 2 ? 'left:50%;margin-left:10px' : 'right:50%;margin-right:10px';
      return `<div class="ln-zone" tabindex="0" role="img" aria-label="${E(`${p.label}: ${name} ${fmt(p.value)}${target ? `, ${target.label} ${fmt(target.value)}` : ''}`)}"><i class="ln-dot${i === n - 1 ? ' last' : ''}" style="top:${y(p.value)}%"></i><div class="ln-tip" style="${side}"><small>${E(p.label)}</small><span><i class="ln-key"></i><b>${fmt(p.value)}</b> ${E(name)}</span>${target ? `<span><i class="ln-key dash"></i><b>${fmt(target.value)}</b> ${E(target.label)}</span>` : ''}</div></div>`;
    })
    .join('');
  return `${legend}<div class="ln${n > 12 ? ' dense' : ''}" role="group" aria-label="${E(aria || name)}"><div class="ln-y">${ticks.map((t) => `<span style="top:${y(t)}%">${axis(t)}</span>`).join('')}</div><div class="ln-plot">${ticks.map((t) => `<i class="ln-grid" style="top:${y(t)}%"></i>`).join('')}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ln-area" d="${path.join(' ')} L${x(n - 1)} 100 L${x(0)} 100 Z"/>${target ? `<path class="ln-target" d="M0 ${y(target.value)} L100 ${y(target.value)}"/>` : ''}<path class="ln-line" d="${path.join(' ')}"/></svg><div class="ln-zones">${zones}</div></div><div class="ln-x">${points.map((p, i) => `<span>${showLabel(i, n) ? E(p.short || p.label) : ''}</span>`).join('')}</div></div>`;
}

// ---------- donut ----------
// rows = [{ label, value }], largest first. More than five are folded into "Other".
function dashDonut(rows, unit) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  if (!total) return '<p class="mut mt-3">Nothing to show yet.</p>';
  const list =
    rows.length > 5
      ? [
          ...rows.slice(0, 4),
          { label: 'Other', value: rows.slice(4).reduce((a, r) => a + r.value, 0) },
        ]
      : rows;
  const pct = (v) => Math.round((v / total) * 100),
    gap = list.length > 1 ? 1.2 : 0;
  let start = 0;
  const arcs = list
    .map((r, i) => {
      const share = (r.value / total) * 100,
        arc = `<circle class="dn-arc c${i + 1}" cx="50" cy="50" r="40" pathLength="100" stroke-dasharray="${Math.max(share - gap, 0.5)} 100" stroke-dashoffset="${-start}"><title>${E(r.label)}: ${r.value} (${pct(r.value)}%)</title></circle>`;
      start += share;
      return arc;
    })
    .join('');
  return `<div class="dn"><div class="dn-ring"><svg viewBox="0 0 100 100" aria-hidden="true">${arcs}</svg><div class="dn-mid"><b>${total}</b><small>${unit}${total === 1 ? '' : 's'}</small></div></div><ul class="dn-list">${list.map((r, i) => `<li><i class="dn-key c${i + 1}"></i><span>${E(r.label)}</span><b>${r.value}</b><small>${pct(r.value)}%</small></li>`).join('')}</ul></div>`;
}

// ---------- cards ----------
// Same people, deals and targets as the leaderboard: active reps, Closed Won deals, each rep's target.
// scope: 'mine' = the signed-in rep, 'team' = their team, 'all' = every active rep.
function revenueTargetCard(scope) {
  const me = roleNow().owner,
    codes = teamOwnerCodes(),
    reps = S.users.filter(
      (u) =>
        u.role === 'rep' &&
        u.active !== false &&
        (scope === 'all' || (scope === 'team' ? codes.includes(u.ownerCode) : u.ownerCode === me))
    ),
    stats = reps.map(repStats),
    owners = new Set(reps.map((u) => u.ownerCode)),
    won = S.opps.filter((o) => o.stage === 5 && !o.lost && owners.has(o.owner)),
    target = stats.reduce((a, s) => a + s.target, 0),
    total = stats.reduce((a, s) => a + s.won, 0),
    range = chartRange('target');
  const points = range.points.map((p, i) => ({
    ...p,
    // when the graph runs up to today, the last point is everything won so far, as on the leaderboard
    value:
      range.live && i === range.points.length - 1
        ? total
        : won.filter((o) => String(o.close).slice(0, 10) <= p.to).reduce((a, o) => a + o.amount, 0),
  }));
  const reached = points[points.length - 1].value,
    who = {
      mine: 'Your running total',
      team: 'Your team’s running total',
      all: 'Running total for all reps',
    };
  return dashCard(
    'Revenue won vs target',
    `${who[scope]} · ${range.text}`,
    chartFilter('target') +
      dashLine(points, {
        name: 'Won so far',
        axis: shortMoney,
        target: target ? { label: 'Target', value: target } : null,
        aria: `Revenue won against target by ${range.unit}`,
      }),
    target
      ? `<div class="text-right"><b class="text-lg">${Math.round((reached / target) * 100)}%</b><div class="mut text-xs">of target</div></div>`
      : ''
  );
}
function leadSourceCard() {
  const by = new Map();
  S.leads.forEach((l) => {
    const label = String(l[2] || '').trim() || 'Not set',
      k = label.toLowerCase();
    by.set(k, { label: by.get(k)?.label || label, value: (by.get(k)?.value || 0) + 1 });
  });
  return dashCard(
    'Leads by source',
    'All current leads',
    dashDonut(
      [...by.values()].sort((a, b) => b.value - a.value),
      'lead'
    ),
    `<button class="btn" onclick="nav('leads')">View leads</button>`
  );
}
function callsTrendCard(reps) {
  const r = chartRange('calls'),
    { points, note } = callPoints(reps, r);
  return dashCard(
    `Calls per ${r.unit}`,
    `All reps · ${r.text}${r.live && r.unit === 'day' ? ' · today is still in progress' : ''}`,
    chartFilter('calls') +
      dashLine(points, {
        name: 'calls',
        fmt: (n) => String(n),
        aria: `Calls logged per ${r.unit}`,
      }) +
      note
  );
}
