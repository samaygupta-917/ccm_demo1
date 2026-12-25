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
  return dashCard(
    `Won revenue by ${r.unit}`,
    `Closed won deals by close date · ${r.text}`,
    chartFilter('won') +
      dashColumns(
        chartSums(
          r.points,
          wonDeals,
          (o) => String(o.close).slice(0, 10),
          (o) => o.amount
        )
      )
  );
}
// Says when records begin if the chosen period starts earlier, so empty days are not read as "no work done".
function firstRecordNote(range, firstDay, what) {
  return firstDay && firstDay > range.points[0].to
    ? `<p class="mut text-xs mt-2">${what} recorded from ${fd(firstDay)}.</p>`
    : '';
}
function callPoints(reps, range) {
  const calls = reps.flatMap((u) => repCalls(u)),
    first = calls.reduce((a, c) => Math.min(a, c.t), Infinity);
  return {
    points: chartSums(
      range.points,
      calls,
      (c) => dayKey(new Date(c.t)),
      () => 1
    ),
    note: firstRecordNote(range, first === Infinity ? '' : dayKey(new Date(first)), 'Calls'),
  };
}
function repCallsCard(u) {
  const r = chartRange('calls'),
    { points, note } = callPoints([u], r);
  return dashCard(
    'Calls made',
    `Calls logged per ${r.unit} · ${r.text}`,
    chartFilter('calls') + dashColumns(points, fmtCalls) + note
  );
}
function repTimeCard(u) {
  const r = chartRange('time'),
    days = Object.entries((S.usage || {})[u.id] || {}).filter(([, d]) => d.sec > 0),
    first = days.map(([k]) => k).sort()[0];
  return dashCard(
    'Time in portal',
    `Active time per ${r.unit}, idle time not counted · ${r.text}`,
    chartFilter('time') +
      dashColumns(
        chartSums(
          r.points,
          days,
          ([k]) => k,
          ([, d]) => d.sec
        ),
        fmtDur
      ) +
      firstRecordNote(r, first, 'Time')
  );
}
