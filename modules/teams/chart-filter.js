// Period filter for the graphs: Week, Month, Year or custom dates. Each graph has its own.

// Period shown until someone picks another one. The choice is saved per person.
const CHART_DEFAULT = { won: 'year', calls: 'week', time: 'week' };
const CHART_PERIODS = { week: 'Week', month: 'Month', year: 'Year', custom: 'Custom' };
// With many columns only some get a label, counted back from the latest one.
const showLabel = (i, n) => (n - 1 - i) % Math.ceil(n / 7) === 0 || n <= 12;
const keyDate = (key) => new Date(key + 'T12:00');
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

function chartChoice(chart) {
  return ((S.chartPeriod || {})[S.authUser] || {})[chart] || { p: CHART_DEFAULT[chart] };
}
function saveChartChoice(chart, choice) {
  S.chartPeriod = S.chartPeriod || {};
  const mine = (S.chartPeriod[S.authUser] = S.chartPeriod[S.authUser] || {});
  mine[chart] = choice;
  save();
  animateGraphs();
  render();
  // the page was redrawn: put the keyboard focus back on the filter
  document.querySelector(`[data-chart="${chart}"] .on`)?.focus({ preventScroll: true });
}
function setChartPeriod(chart, p) {
  const old = chartChoice(chart);
  saveChartChoice(
    chart,
    p === 'custom'
      ? { p, from: old.from || dayKey(addDays(new Date(), -29)), to: old.to || dayKey() }
      : { ...old, p }
  );
}
function applyChartDates(e, chart) {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target));
  if (!v.from || !v.to) return toast('Choose both dates');
  if (v.from > v.to) return toast('The start date must be before the end date');
  saveChartChoice(chart, { p: 'custom', from: v.from, to: v.to });
}

// The chosen period cut into points: days for up to 31 days, weeks up to about six months, then months,
// and years when the custom dates cover more than three years.
// Returns { text, unit, live (reaches today), points: [{ label, short, from, to }] } with 'YYYY-MM-DD' dates.
function chartRange(chart) {
  const c = chartChoice(chart),
    today = keyDate(dayKey()),
    fmt = (d, o) => d.toLocaleDateString('en-IN', o),
    dm = { day: 'numeric', month: 'short' };
  let start, end, unit, text;
  if (c.p === 'custom') {
    start = keyDate(c.from);
    end = keyDate(c.to);
    const n = Math.round((end - start) / 864e5) + 1;
    unit = n <= 31 ? 'day' : n <= 184 ? 'week' : n <= 1096 ? 'month' : 'year';
    text = c.from === c.to ? fd(c.from) : `${fd(c.from)} – ${fd(c.to)}`;
  } else if (c.p === 'year') {
    start = new Date(today.getFullYear(), today.getMonth() - 11, 1, 12);
    end = today;
    unit = 'month';
    text = 'Last 12 months';
  } else {
    const n = c.p === 'month' ? 30 : 7;
    start = addDays(today, 1 - n);
    end = today;
    unit = 'day';
    text = `Last ${n} days`;
  }
  const points = [],
    years = start.getFullYear() !== end.getFullYear();
  for (let d = start; d <= end; ) {
    const y = d.getFullYear(),
      m = d.getMonth(),
      next =
        unit === 'day'
          ? addDays(d, 1)
          : unit === 'week'
            ? addDays(d, 7)
            : unit === 'month'
              ? new Date(y, m + 1, 1, 12)
              : new Date(y + 1, 0, 1, 12),
      last = addDays(next, -1) > end ? end : addDays(next, -1);
    points.push({
      from: dayKey(d),
      to: dayKey(last),
      label:
        unit === 'day'
          ? fmt(d, { weekday: 'long', ...dm })
          : unit === 'week'
            ? dayKey(d) === dayKey(last)
              ? fmt(d, dm)
              : `${fmt(d, dm)} – ${fmt(last, dm)}`
            : unit === 'month'
              ? fmt(d, { month: 'long', year: 'numeric' })
              : String(y),
      short:
        c.p === 'week'
          ? fmt(d, { weekday: 'short' })
          : unit === 'day' || unit === 'week'
            ? fmt(d, dm)
            : unit === 'month'
              ? fmt(d, { month: 'short' }) +
                (years && c.p === 'custom' ? ` ${String(y).slice(2)}` : '')
              : String(y),
    });
    d = next;
  }
  return { text, unit, points, live: dayKey(end) >= dayKey() };
}
// Adds up value(item) for the items whose day falls in each point.
function chartSums(points, items, day, value) {
  const sums = points.map(() => 0);
  items.forEach((x) => {
    const k = day(x),
      i = points.findIndex((p) => k >= p.from && k <= p.to);
    if (i >= 0) sums[i] += value(x);
  });
  return points.map((p, i) => ({ ...p, value: sums[i] }));
}
// The buttons (and the two dates for Custom) shown under a graph's title.
function chartFilter(chart) {
  const c = chartChoice(chart);
  return `<div class="cf no-print" data-chart="${chart}"><div class="seg" role="group" aria-label="Period">${Object.entries(
    CHART_PERIODS
  )
    .map(
      ([k, l]) =>
        `<button type="button" class="${c.p === k ? 'on' : ''}" aria-pressed="${c.p === k}" onclick="setChartPeriod('${chart}','${k}')">${l}</button>`
    )
    .join('')}</div>${
    c.p === 'custom'
      ? `<form class="cf-dates" onsubmit="applyChartDates(event,'${chart}')"><input class="inp" type="date" name="from" value="${E(c.from)}" max="${dayKey()}" aria-label="From date" required><span class="mut">to</span><input class="inp" type="date" name="to" value="${E(c.to)}" max="${dayKey()}" aria-label="To date" required><button class="btn">Apply</button></form>`
      : ''
  }</div>`;
}

// ---------- graphs shared by Home and the rep details page ----------
function wonRevenueCard(wonDeals) {
  const r = chartRange('won');
  const points = chartSums(
    r.points,
    wonDeals,
    (o) => String(o.close).slice(0, 10),
    (o) => o.amount
  );
  return dashCard(
    `Won revenue by ${r.unit}`,
    `Closed won deals by close date · ${r.text}`,
    chartFilter('won') + chartSummary(points, M, r.unit) + dashColumns(points)
  );
}
// Says when records begin if the chosen period starts earlier, so empty days are not read as "no work done".
function firstRecordNote(range, firstDay, what) {
  return firstDay && firstDay > range.points[0].to
    ? `<p class="mut text-xs mt-2">${what} recorded from ${fd(firstDay)}.</p>`
    : '';
}
// Total, average and best day / week / month, shown above a graph.
function chartSummary(points, fmt, unit) {
  const used = points.filter((p) => p.value > 0);
  if (!used.length) return '';
  const total = used.reduce((a, p) => a + p.value, 0),
    best = used.reduce((a, p) => (p.value > a.value ? p : a)),
    item = (label, value, sub) =>
      `<div><small>${label}</small><b>${value}</b>${sub ? `<small>${E(sub)}</small>` : ''}</div>`;
  return `<div class="cf-sum">${item('Total', fmt(total))}${item(`Average per ${unit}`, fmt(Math.round(total / used.length)))}${item(`Best ${unit}`, fmt(best.value), best.label)}</div>`;
}
// field: 'sec' (time in portal) or 'calls'.
function activityCard(u, chart, field, title, sub, fmt) {
  const r = chartRange(chart),
    days = Object.entries(activityByDay(u)).filter(([, d]) => d[field] > 0),
    first = days.map(([k]) => k).sort()[0],
    points = chartSums(
      r.points,
      days,
      ([k]) => k,
      ([, d]) => d[field]
    );
  return dashCard(
    title,
    `${sub(r.unit)} · ${r.text}`,
    chartFilter(chart) +
      chartSummary(points, fmt, r.unit) +
      dashColumns(points, fmt) +
      firstRecordNote(r, first, title)
  );
}
const repCallsCard = (u) =>
  activityCard(u, 'calls', 'calls', 'Calls made', (unit) => `Calls logged per ${unit}`, fmtCalls);
const repTimeCard = (u) =>
  activityCard(
    u,
    'time',
    'sec',
    'Time in portal',
    (unit) => `Active time per ${unit}, idle time not counted`,
    fmtDur
  );
