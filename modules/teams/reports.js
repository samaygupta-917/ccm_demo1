// Dashboard cards (revenue against target, pipeline health, weighted forecast), the key deals inside Next steps,
// and the full report of each. "Full report" opens #report-<name> in a new browser tab. A report only has the deals the person may see.

CHART_DEFAULT.target = 'year';
const REPORTS = {
  target: 'Revenue against target',
  health: 'Pipeline health',
  forecast: 'Weighted forecast',
  keydeals: 'Next quarter key deals',
};
// What is chosen on a report page; starts again when the page is refreshed.
const reportPick = { rep: '', health: '', quarter: 1, all: false };
function setReport(key, value) {
  reportPick[key] = value;
  if (key !== 'all') animateGraphs(); // "all" only shows more rows, also just before printing
  render();
}
// No "noopener" here: the new tab needs this tab's login.
function openReport(name) {
  if (!window.open(`${location.pathname}#report-${name}`, '_blank'))
    toast('Your browser blocked the new tab. Allow pop-ups for this site');
}

// ---------- figures ----------
const isOpenDeal = (o) => o.stage < 5 && !o.lost;
const isWonDeal = (o) => o.stage === 5 && !o.lost;
const expectedValue = (o) => (o.amount * prob(o)) / 100;
const sumExpected = (list) => list.reduce((a, o) => a + expectedValue(o), 0);
// 2050000 becomes "₹20.5 L", for the axis of a graph.
const shortMoney = (n) => {
  const [div, unit] =
    n >= 1e7 ? [1e7, ' Cr'] : n >= 1e5 ? [1e5, ' L'] : n >= 1000 ? [1000, 'K'] : [1, ''];
  return '₹' + +(n / div).toFixed(2) + unit;
};
// Yearly target of the reps whose deals are shown.
function yearlyTarget(owner) {
  const code = owner || (seesAllOpps() ? '' : roleNow().owner);
  return activeReps()
    .filter((u) => !code || u.ownerCode === code)
    .reduce((a, u) => a + (+u.target || 0), 0);
}
// Won and target for each day / week / month of the chosen period, with running totals.
function targetData(deals, owner) {
  const r = chartRange('target'),
    year = yearlyTarget(owner),
    fullMonths = chartChoice('target').p === 'year';
  let won = 0,
    target = 0;
  const points = chartSums(
    r.points,
    deals.filter(isWonDeal),
    (o) => String(o.close).slice(0, 10),
    (o) => o.amount
  ).map((p) => {
    const n = Math.round((keyDate(p.to) - keyDate(p.from)) / 864e5) + 1,
      goal = fullMonths ? year / 12 : (year * n) / 365;
    won += p.value;
    target += goal;
    return { ...p, goal, won, target };
  });
  return { ...r, points, won, target, pct: target ? (won / target) * 100 : 0 };
}

const HEALTH = {
  ok: { label: 'On track', color: 'var(--ch-1)' },
  risk: { label: 'Needs attention', color: 'var(--ch-warn)' },
  late: { label: 'Expired', color: 'var(--err)' },
};
const RISK_DAYS = 30;
// [status, reason] of an open deal.
function dealHealth(o) {
  const left = days(o.close);
  if (left < 0) return ['late', `Close date passed ${plural(-left, 'day')} ago`];
  if (o.f?.risk === 'High') return ['risk', 'Marked as high risk'];
  if (left <= RISK_DAYS && o.stage < 3)
    return [
      'risk',
      `Closes ${left ? 'in ' + plural(left, 'day') : 'today'} but is still in ${ST[o.stage]}`,
    ];
  return ['ok', `Closes in ${plural(left, 'day')}`];
}
function healthData(open) {
  const total = sumAmount(open);
  return Object.entries(HEALTH).map(([key, h]) => {
    const deals = open.filter((o) => dealHealth(o)[0] === key),
      value = sumAmount(deals);
    return { key, ...h, deals, value, pct: total ? Math.round((value / total) * 100) : 0 };
  });
}
// Open deals by close month from this month on. Expired deals are left out: their date is not real any more.
function forecastData(open, least = 5, most = 12) {
  const live = open.filter((o) => days(o.close) >= 0),
    now = new Date(),
    month = (d) => dayKey(d).slice(0, 7),
    last = live.reduce((a, o) => (o.close > a ? o.close : a), '').slice(0, 7),
    months = [];
  for (let i = 0; i < most; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1, 12),
      key = month(d);
    if (i >= least && key > last) break;
    const deals = live.filter((o) => o.close.slice(0, 7) === key);
    months.push({
      label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      short: d.toLocaleDateString('en-IN', { month: 'short' }),
      deals,
      value: sumAmount(deals),
      expected: sumExpected(deals),
    });
  }
  return months;
}
// Calendar quarter: 0 this one, 1 the next, 2 the one after.
function quarterOf(ahead) {
  const now = new Date(),
    start = new Date(now.getFullYear(), (Math.floor(now.getMonth() / 3) + ahead) * 3, 1),
    end = new Date(start.getFullYear(), start.getMonth() + 3, 0),
    m = (d) => d.toLocaleDateString('en-IN', { month: 'short' });
  return {
    from: dayKey(start),
    to: dayKey(end),
    label: `${m(start)} – ${m(end)} ${end.getFullYear()}`,
  };
}
const quarterDeals = (open, q) =>
  open.filter((o) => o.close >= q.from && o.close <= q.to).sort((a, b) => b.amount - a.amount);

// ---------- graphs (plain SVG and HTML, no chart library) ----------
// Four even steps that end just above the highest value.
function axisSteps(max) {
  const raw = Math.max(max, 1) / 4,
    pow = 10 ** Math.floor(Math.log10(raw)),
    step = [1, 2, 2.5, 5, 10].map((x) => x * pow).find((x) => x >= raw);
  return [0, 1, 2, 3, 4].map((i) => i * step);
}
// cols: [{ short, tip }]; draw(top) returns what goes in the plot area.
function graphFrame(cols, max, label, draw) {
  const steps = axisSteps(max),
    top = steps[4],
    n = cols.length;
  return `<div class="gr" role="img" aria-label="${E(label)}"><div class="gr-y">${steps.map((v) => `<span style="bottom:${(v / top) * 100}%">${shortMoney(v)}</span>`).join('')}</div><div class="gr-plot">${steps.map((v) => `<i class="gr-line" style="bottom:${(v / top) * 100}%"></i>`).join('')}${draw(top)}<div class="gr-hits">${cols.map((c, i) => `<div class="${i > n / 2 ? 'left' : ''}"><span class="gr-tip">${c.tip}</span></div>`).join('')}</div></div><div class="gr-x">${cols.map((c, i) => `<span>${showLabel(i, n) ? E(c.short) : ''}</span>`).join('')}</div></div>`;
}
function targetGraph(t) {
  const n = t.points.length,
    max = Math.max(t.won, t.target),
    line = (key, top) =>
      t.points.map((p, i) => `${((i + 0.5) / n) * 100},${100 - (p[key] / top) * 100}`).join(' ');
  return (
    graphFrame(
      t.points.map((p) => ({
        short: p.short,
        tip: `<b>${E(p.label)}</b>Won so far ${M(p.won)}<br>Target so far ${M(p.target)}`,
      })),
      max,
      `Won ${M(t.won)} against a target of ${M(t.target)}, ${t.text}`,
      (top) =>
        `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="gr-area" points="${50 / n},100 ${line('won', top)} ${100 - 50 / n},100"/><polyline class="gr-goal" points="${line('target', top)}"/><polyline class="gr-won" points="${line('won', top)}"/></svg>`
    ) +
    `<div class="legend"><span><i class="sw ok"></i>Won</span><span><i class="sw-dash"></i>Target</span></div>`
  );
}
function forecastGraph(months) {
  return (
    graphFrame(
      months.map((m) => ({
        short: m.short,
        tip: `<b>${E(m.label)}</b>Expected ${M(m.expected)}<br>Full value ${M(m.value)}<br>${plural(m.deals.length, 'deal')}`,
      })),
      Math.max(...months.map((m) => m.value)),
      'Expected and full deal value by month: ' +
        months.map((m) => `${m.label} ${M(m.expected)} of ${M(m.value)}`).join(', '),
      (top) =>
        `<div class="gr-cols">${months.map((m) => `<div><i class="rest" style="height:${((m.value - m.expected) / top) * 100}%"></i><i class="exp" style="height:${(m.expected / top) * 100}%"></i></div>`).join('')}</div>`
    ) +
    `<div class="legend"><span><i class="sw ok"></i>Expected (value × chance)</span><span><i class="sw rest"></i>Rest of deal value</span></div>`
  );
}
const healthNote = `<p class="mut text-xs mt-3">Expired: the close date has passed. Needs attention: marked as high risk, or closing within ${RISK_DAYS} days and not yet at ${ST[3]}. On track: every other open deal.</p>`;
function healthGraph(open) {
  const parts = healthData(open),
    total = sumAmount(open);
  let at = 0;
  const arcs = parts
    .filter((p) => p.value)
    .map((p) => {
      const size = (p.value / total) * 100,
        gap = size < 99 ? 1 : 0,
        arc = `<circle cx="50" cy="50" r="40" pathLength="100" style="stroke:${p.color}" stroke-dasharray="${Math.max(size - gap, 0.5)} 100" stroke-dashoffset="${-at}"><title>${p.label}: ${M(p.value)}</title></circle>`;
      at += size;
      return arc;
    })
    .join('');
  return `<div class="dn"><div class="dn-ring"><svg viewBox="0 0 100 100" role="img" aria-label="${parts.map((p) => `${p.label} ${M(p.value)}, ${p.pct}%`).join('; ')}"><circle class="dn-base" cx="50" cy="50" r="40"/>${arcs}</svg><div><b>${shortMoney(total)}</b><small>${plural(open.length, 'open deal')}</small></div></div><div class="dn-key">${parts.map((p) => `<div><i style="background:${p.color}"></i><span>${p.label}<small>${plural(p.deals.length, 'deal')}</small></span><b>${M(p.value)}<small>${p.pct}%</small></b></div>`).join('')}</div></div>`;
}

// ---------- tables ----------
// cols: [title, cell(row), right-aligned?]; foot: cells of the total row
function reportTable(cols, rows, open, foot) {
  return `<div class="overflow-x-auto"><table class="rp-table"><thead><tr>${cols.map((c) => `<th class="${c[2] ? 'n' : ''}">${c[0]}</th>`).join('')}</tr></thead><tbody>${
    rows
      .map(
        (x) =>
          `<tr ${open ? `class="r" onclick="${open(x)}"` : ''}>${cols.map((c) => `<td class="${c[2] ? 'n' : ''}">${c[1](x)}</td>`).join('')}</tr>`
      )
      .join('') ||
    `<tr><td colspan="${cols.length}" class="mut">Nothing to show here yet.</td></tr>`
  }</tbody>${foot && rows.length ? `<tfoot><tr>${foot.map((v, i) => `<td class="${cols[i][2] ? 'n' : ''}">${v}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
const openDealJs = (o) => `nav('opp-detail',${o.id})`;
const DEAL_COLS = {
  name: ['Deal', (o) => `<b>${E(o.name)}</b>`],
  account: ['Account', (o) => E(o.account)],
  owner: ['Rep', (o) => E(ownerLabel(o.owner))],
  stage: ['Stage', (o) => ST[o.stage]],
  close: ['Close date', (o) => fd(o.close)],
  chance: ['Chance', (o) => prob(o) + '%', true],
  amount: ['Amount', (o) => M(o.amount), true],
  expected: ['Expected', (o) => M(expectedValue(o)), true],
  next: ['Next step', (o) => E(o.next || '–')],
  health: ['Status', (o) => healthChip(o)],
  reason: ['Reason', (o) => E(dealHealth(o)[1])],
};
const healthChip = (o) => {
  const h = HEALTH[dealHealth(o)[0]];
  return `<span class="hl"><i style="background:${h.color}"></i>${h.label}</span>`;
};
const REPORT_ROWS = 50;
function dealTable(keys, deals) {
  const cols = keys.filter((k) => k !== 'owner' || seesAllOpps()).map((k) => DEAL_COLS[k]),
    shown = reportPick.all ? deals : deals.slice(0, REPORT_ROWS),
    foot = cols.map((c, i) =>
      i === 0
        ? `Total (${plural(deals.length, 'deal')})`
        : c === DEAL_COLS.amount
          ? M(sumAmount(deals))
          : c === DEAL_COLS.expected
            ? M(sumExpected(deals))
            : ''
    );
  return (
    reportTable(cols, shown, openDealJs, foot) +
    (deals.length > REPORT_ROWS
      ? `<button class="btn mt-3 no-print" onclick="setReport('all',${!reportPick.all})">${reportPick.all ? `Show first ${REPORT_ROWS}` : `Show all ${deals.length} deals`}</button>`
      : '')
  );
}

// ---------- dashboard cards ----------
const reportLink = (name) =>
  `<button type="button" class="rp-open" onclick="openReport('${name}')" aria-label="Full report: ${REPORTS[name]} (new tab)">Full report<span class="ms">open_in_new</span></button>`;
function reportCards(all) {
  const open = all.filter(isOpenDeal),
    t = targetData(all),
    months = forecastData(open, 5, 5),
    gap = t.won - t.target;
  return `<div class="rp-cards">${dashCard(
    REPORTS.target,
    `${M(t.won)} won of ${M(t.target)}, ${gap >= 0 ? `${M(gap)} ahead` : `${M(-gap)} to go`} · ${t.text}`,
    chartFilter('target') + targetGraph(t),
    reportLink('target')
  )}${dashCard(REPORTS.health, 'Open deals by how likely they are to slip', healthGraph(open) + healthNote, reportLink('health'))}${dashCard(
    REPORTS.forecast,
    `${M(months.reduce((a, m) => a + m.expected, 0))} expected in the next ${months.length} months`,
    forecastGraph(months),
    reportLink('forecast')
  )}</div>`;
}

// At the bottom of the Next steps box: the three biggest deals closing next quarter.
function keyDealsBlock(open) {
  const q = quarterOf(1),
    deals = quarterDeals(open, q);
  return `<div class="nx-key"><div class="flex items-start gap-2"><div class="flex-1"><b>${REPORTS.keydeals}</b><div class="mut text-xs mt-0.5">${q.label} · ${plural(deals.length, 'deal')}, ${M(sumAmount(deals))}</div></div>${reportLink('keydeals')}</div>${
    deals.length
      ? dashList(
          deals.slice(0, 3).map((o) => ({
            label: o.name,
            value: o.amount,
            sub: `${ST[o.stage]} · closes ${fd(o.close)}`,
            click: openDealJs(o),
          }))
        )
      : '<p class="mut mt-2">No open deals close next quarter yet.</p>'
  }</div>`;
}

// ---------- full reports ----------
const figureTiles = (list) =>
  `<div class="rp-figs">${list.map(([label, value, sub]) => `<div class="card p-4"><small>${label}</small><b>${value}</b><small>${sub || ''}</small></div>`).join('')}</div>`;
const segButtons = (key, options, label) =>
  `<div class="seg no-print" role="group" aria-label="${label}">${options.map(([v, l]) => `<button class="${reportPick[key] === v ? 'on' : ''}" aria-pressed="${reportPick[key] === v}" onclick="setReport('${key}',${typeof v === 'number' ? v : `'${v}'`})">${l}</button>`).join('')}</div>`;
const reportCard = (title, body, extra = '') =>
  `<div class="card p-4 mb-3"><div class="flex flex-wrap items-center gap-2 mb-2"><b class="flex-1">${title}</b>${extra}</div>${body}</div>`;

// Each report returns { sub, filter, body, csv: [heads, rows] }.
const reportPages = {
  target(all, owner) {
    const t = targetData(all, owner),
      from = t.points[0].from,
      to = t.points[t.points.length - 1].to,
      won = all
        .filter((o) => isWonDeal(o) && o.close >= from && o.close <= to)
        .sort((a, b) => b.close.localeCompare(a.close)),
      gap = t.won - t.target,
      unit = t.unit[0].toUpperCase() + t.unit.slice(1),
      reps = activeReps()
        .filter((u) => !owner || u.ownerCode === owner)
        .map((u) => {
          const d = targetData(
            all.filter((o) => o.owner === u.ownerCode),
            u.ownerCode
          );
          return { name: u.name, won: d.won, target: d.target, pct: d.pct };
        })
        .sort((a, b) => b.won - a.won),
      diff = (v) =>
        `<span class="${v < 0 ? 'rp-down' : 'rp-up'}">${v < 0 ? '−' : '+'}${M(Math.abs(v))}</span>`;
    return {
      sub: t.text,
      filter: chartFilter('target'),
      body:
        figureTiles([
          ['Won', M(t.won), plural(won.length, 'deal')],
          ['Target', M(t.target), 'For this period'],
          ['Reached', t.pct.toFixed(0) + '%', 'Won compared with target'],
          [gap < 0 ? 'Still to win' : 'Ahead of target', M(Math.abs(gap)), ''],
        ]) +
        reportCard('Total won so far', targetGraph(t)) +
        reportCard(
          `By ${t.unit}`,
          reportTable(
            [
              [unit, (p) => E(p.label)],
              ['Won', (p) => M(p.value), true],
              ['Target', (p) => M(p.goal), true],
              ['Difference', (p) => diff(p.value - p.goal), true],
              ['Total won so far', (p) => M(p.won), true],
            ],
            t.points,
            null,
            ['Total', M(t.won), M(t.target), diff(gap), '']
          )
        ) +
        (seesAllOpps() && !owner
          ? reportCard(
              'By rep',
              reportTable(
                [
                  ['Rep', (r) => `<b>${E(r.name)}</b>`],
                  ['Won', (r) => M(r.won), true],
                  ['Target', (r) => M(r.target), true],
                  ['Reached', (r) => r.pct.toFixed(0) + '%', true],
                ],
                reps
              )
            )
          : '') +
        reportCard('Won deals', dealTable(['name', 'account', 'owner', 'close', 'amount'], won)),
      csv: [
        [unit, 'Won', 'Target', 'Difference', 'Total won so far'],
        t.points.map((p) => [p.label, p.value, p.goal, p.value - p.goal, p.won]),
      ],
    };
  },
  health(all) {
    const open = all.filter(isOpenDeal),
      parts = healthData(open),
      order = Object.keys(HEALTH).reverse(),
      list = open
        .filter((o) => !reportPick.health || dealHealth(o)[0] === reportPick.health)
        .sort(
          (a, b) =>
            order.indexOf(dealHealth(a)[0]) - order.indexOf(dealHealth(b)[0]) || b.amount - a.amount
        );
    return {
      sub: 'All open deals',
      body:
        figureTiles([
          ['Open pipeline', M(sumAmount(open)), plural(open.length, 'deal')],
          ...parts.map((p) => [
            p.label,
            M(p.value),
            `${plural(p.deals.length, 'deal')}, ${p.pct}%`,
          ]),
        ]) +
        reportCard('Open pipeline by status', healthGraph(open) + healthNote) +
        reportCard(
          'Deals',
          dealTable(
            ['name', 'account', 'owner', 'health', 'reason', 'stage', 'close', 'amount'],
            list
          ),
          segButtons(
            'health',
            [['', 'All'], ...Object.entries(HEALTH).map(([k, h]) => [k, h.label])],
            'Status'
          )
        ),
      csv: [
        ['Deal', 'Account', 'Rep', 'Status', 'Reason', 'Stage', 'Close date', 'Amount'],
        list.map((o) => [
          o.name,
          o.account,
          ownerLabel(o.owner),
          HEALTH[dealHealth(o)[0]].label,
          dealHealth(o)[1],
          ST[o.stage],
          o.close,
          o.amount,
        ]),
      ],
    };
  },
  forecast(all) {
    const open = all.filter(isOpenDeal),
      months = forecastData(open),
      deals = months.flatMap((m) => m.deals).sort((a, b) => a.close.localeCompare(b.close)),
      late = open.filter((o) => days(o.close) < 0),
      best = months.reduce((a, m) => (m.expected > a.expected ? m : a));
    return {
      sub: `${months[0].label} to ${months[months.length - 1].label}`,
      body:
        figureTiles([
          ['Expected revenue', M(sumExpected(deals)), 'Deal value × chance of closing'],
          ['Full value', M(sumAmount(deals)), plural(deals.length, 'open deal')],
          [
            'Best month',
            best.expected ? best.label : '–',
            best.expected ? `${M(best.expected)} expected` : '',
          ],
          ['Not counted', M(sumAmount(late)), `${plural(late.length, 'expired deal')}`],
        ]) +
        reportCard('Forecast by close month', forecastGraph(months)) +
        reportCard(
          'By month',
          reportTable(
            [
              ['Month', (m) => E(m.label)],
              ['Deals', (m) => m.deals.length, true],
              ['Full value', (m) => M(m.value), true],
              ['Expected', (m) => M(m.expected), true],
            ],
            months,
            null,
            ['Total', deals.length, M(sumAmount(deals)), M(sumExpected(deals))]
          )
        ) +
        reportCard(
          'Deals in this forecast',
          `<p class="mut text-xs mb-2">Chance by stage: ${ST.slice(0, 5)
            .map((s, i) => `${s} ${PR[i]}%`)
            .join(', ')}.</p>` +
            dealTable(
              ['name', 'account', 'owner', 'stage', 'close', 'chance', 'amount', 'expected'],
              deals
            )
        ),
      csv: [
        ['Deal', 'Account', 'Rep', 'Stage', 'Close date', 'Chance %', 'Amount', 'Expected'],
        deals.map((o) => [
          o.name,
          o.account,
          ownerLabel(o.owner),
          ST[o.stage],
          o.close,
          prob(o),
          o.amount,
          expectedValue(o),
        ]),
      ],
    };
  },
  keydeals(all) {
    const q = quarterOf(reportPick.quarter),
      deals = quarterDeals(all.filter(isOpenDeal), q),
      stages = ST.slice(0, 5).map((label, i) => {
        const d = deals.filter((o) => o.stage === i);
        return { label, value: sumAmount(d), sub: plural(d.length, 'deal') };
      });
    return {
      title:
        ['This quarter', 'Next quarter', 'Quarter after next'][reportPick.quarter] + ' key deals',
      sub: q.label,
      filter: segButtons(
        'quarter',
        [
          [0, 'This quarter'],
          [1, 'Next quarter'],
          [2, 'Quarter after'],
        ],
        'Quarter'
      ),
      body:
        figureTiles([
          ['Deals closing', deals.length, q.label],
          ['Full value', M(sumAmount(deals)), ''],
          ['Expected revenue', M(sumExpected(deals)), 'Deal value × chance of closing'],
          ['Biggest deal', deals[0] ? M(deals[0].amount) : '–', deals[0] ? E(deals[0].name) : ''],
        ]) +
        reportCard('Value by stage', dashBars(stages)) +
        reportCard(
          'Deals, biggest first',
          dealTable(
            ['name', 'account', 'owner', 'stage', 'close', 'chance', 'amount', 'expected', 'next'],
            deals
          )
        ),
      csv: [
        [
          'Deal',
          'Account',
          'Rep',
          'Stage',
          'Close date',
          'Chance %',
          'Amount',
          'Expected',
          'Next step',
        ],
        deals.map((o) => [
          o.name,
          o.account,
          ownerLabel(o.owner),
          ST[o.stage],
          o.close,
          prob(o),
          o.amount,
          expectedValue(o),
          o.next || '',
        ]),
      ],
    };
  },
};
function buildReport(name) {
  const owner = seesAllOpps() ? reportPick.rep : '';
  return reportPages[name](
    visibleOpps().filter((o) => !owner || o.owner === owner),
    owner
  );
}
function reportView(name) {
  const r = buildReport(name),
    whose = seesAllOpps()
      ? `<select class="inp no-print" style="width:auto" aria-label="Rep" onchange="setReport('rep',this.value)"><option value="">All reps</option>${activeReps()
          .map(
            (u) =>
              `<option value="${E(u.ownerCode)}" ${reportPick.rep === u.ownerCode ? 'selected' : ''}>${E(u.name)}</option>`
          )
          .join('')}</select>`
      : '',
    who = seesAllOpps()
      ? reportPick.rep
        ? ownerLabel(reportPick.rep)
        : 'All reps'
      : roleNow().name;
  return `<div class="rp"><div class="rp-head"><div class="flex-1"><a class="qr-link no-print" onclick="nav('home')">Dashboard</a><h1 class="text-2xl font-bold">${r.title || REPORTS[name]}</h1><p class="mut">${E(who)} · ${E(r.sub)} · Made on ${fd(dayKey())}</p></div><div class="rp-acts no-print">${whose}<button class="btn" onclick="downloadReport('${name}')"><span class="ms">download</span>Download for Excel</button><button class="btn btn-p" onclick="printReport('${name}')"><span class="ms">print</span>Print / Save PDF</button></div></div>${r.filter ? `<div class="mb-3">${r.filter}</div>` : ''}${r.body}</div>`;
}
Object.keys(REPORTS).forEach((name) => (V['report-' + name] = () => reportView(name)));

const reportFile = (name) => `${REPORTS[name].toLowerCase().replace(/ /g, '-')}-${dayKey()}`;
// A CSV file, which opens in Excel. Text that starts like a formula gets a ' in front so Excel shows it as text.
function downloadCsv(file, heads, rows) {
  const cell = (v) =>
      typeof v === 'number'
        ? Math.round(v)
        : `"${String(v)
            .replace(/^([=+\-@\t\r])/, "'$1")
            .replace(/"/g, '""')}"`,
    a = document.createElement('a');
  a.href = URL.createObjectURL(
    new Blob(['\ufeff' + [heads, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8',
    })
  );
  a.download = file + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Report downloaded');
}
const downloadReport = (name) => downloadCsv(reportFile(name), ...buildReport(name).csv);
// Prints every deal, not only the first rows.
function printReport(name) {
  const title = document.title,
    all = reportPick.all;
  setReport('all', true);
  document.title = reportFile(name);
  addEventListener(
    'afterprint',
    () => {
      document.title = title;
      setReport('all', all);
    },
    { once: true }
  );
  window.print();
}
// The browser tab shows the report's name.
const pageTitle = document.title;
function setReportTitle() {
  const name = location.hash.replace('#report-', '');
  document.title =
    location.hash.startsWith('#report-') && REPORTS[name]
      ? `${REPORTS[name]} – ${pageTitle}`
      : pageTitle;
}
addEventListener('hashchange', setReportTitle);
setReportTitle();
