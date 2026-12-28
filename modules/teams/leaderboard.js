// Team leaderboard on the dashboard's Team view: top three, highlights, team against team and the full ranking.
// Plain reps see their own team; Senior Reps, Admin and CEO see every rep and can choose a team.

CHART_DEFAULT.board = 'year';
const seesAllTeams = () => S.role !== 'rep' || isSeniorRep(currentUser());
// name, how to show the value, can it be compared with a week ago (the open pipeline has no history)
const BOARD_METRICS = {
  won: { label: 'Revenue won', show: M, past: true },
  deals: { label: 'Deals won', show: (v) => plural(v, 'deal'), past: true },
  attain: { label: 'Target %', show: (v) => Math.round(v) + '%', past: true },
  avg: { label: 'Average deal', show: M, past: true },
  pipeline: { label: 'Open pipeline', show: M, past: false },
  calls: { label: 'Calls', show: (v) => plural(v, 'call'), past: true },
};
// Teammates' calls are not shown to a plain rep.
const boardMetrics = () =>
  Object.entries(BOARD_METRICS).filter(([k]) => k !== 'calls' || seesAllTeams());
const boardMetric = () => (boardMetrics().some(([k]) => k === lbMetric()) ? lbMetric() : 'won');
let boardTeam = ''; // team chosen in the filter, '' for all
function setBoardTeam(id) {
  boardTeam = id;
  render();
}
const shiftDay = (key, n) => dayKey(addDays(keyDate(key), n));

// Figures of one rep for deals won from..to; share is the part of the yearly target that counts.
function boardStats(u, from, to, share) {
  const mine = S.opps.filter((o) => o.owner === u.ownerCode && !o.lost),
    won = mine.filter((o) => o.stage === 5 && o.close >= from && o.close <= to),
    value = sumAmount(won),
    target = (+u.target || 0) * share;
  return {
    user: u,
    team: teamById(u.teamId),
    won: value,
    deals: won.length,
    avg: won.length ? value / won.length : 0,
    target,
    attain: target ? (value / target) * 100 : 0,
    pipeline: sumAmount(mine.filter((o) => o.stage < 5)),
    calls: Object.entries(activityByDay(u)).reduce(
      (a, [k, d]) => a + (k >= from && k <= to ? d.calls : 0),
      0
    ),
    best: [...won].sort((a, b) => b.amount - a.amount)[0],
  };
}
const boardSort = (rows, metric) =>
  rows
    .sort(
      (a, b) => b[metric] - a[metric] || b.won - a.won || a.user.name.localeCompare(b.user.name)
    )
    .map((r, i) => ({ ...r, rank: i + 1 }));
// The ranking, with the places each rep moved compared with the same period a week earlier.
function boardRanking(users, metric) {
  const r = chartRange('board'),
    from = r.points[0].from,
    to = r.points[r.points.length - 1].to,
    share =
      chartChoice('board').p === 'year'
        ? 1
        : (Math.round((keyDate(to) - keyDate(from)) / 864e5) + 1) / 365,
    rows = boardSort(
      users.map((u) => boardStats(u, from, to, share)),
      metric
    );
  if (BOARD_METRICS[metric].past) {
    const before = boardSort(
      users.map((u) => boardStats(u, shiftDay(from, -7), shiftDay(to, -7), share)),
      metric
    );
    if (before.some((b) => b[metric]))
      rows.forEach((x) => (x.moved = before.find((b) => b.user.id === x.user.id).rank - x.rank));
  }
  return { rows, text: r.text };
}

// ---------- small parts ----------
const boardAvatar = (u) => `<span class="lb-av">${E(personInitials(u.name))}</span>`;
const targetBar = (pct) =>
  `<span class="lb-bar" title="${Math.round(pct)}% of target"><i class="${pct >= 100 ? 'full' : ''}" style="width:${Math.min(100, Math.round(pct))}%"></i></span>`;
function movedMark(n) {
  if (n == null) return '<span class="mut">–</span>';
  if (!n) return '<span class="mut" title="Same place as a week ago">=</span>';
  const up = n > 0;
  return `<span class="${up ? 'rp-up' : 'rp-down'}" title="${up ? 'Up' : 'Down'} ${plural(Math.abs(n), 'place')} in a week">${up ? '▲' : '▼'} ${Math.abs(n)}</span>`;
}
// Won revenue of the last six months as a small line.
function trendLine(u) {
  const now = new Date(),
    months = [5, 4, 3, 2, 1, 0].map((n) => {
      const d = new Date(now.getFullYear(), now.getMonth() - n, 1, 12),
        key = dayKey(d).slice(0, 7);
      return {
        name: d.toLocaleDateString('en-IN', { month: 'short' }),
        value: sumAmount(
          S.opps.filter(
            (o) => o.owner === u.ownerCode && isWonDeal(o) && String(o.close).slice(0, 7) === key
          )
        ),
      };
    }),
    top = Math.max(1, ...months.map((m) => m.value)),
    text = months.map((m) => `${m.name} ${M(m.value)}`).join(', ');
  return `<svg class="lb-trend" viewBox="0 0 80 24" role="img" aria-label="${text}"><title>${text}</title><polyline points="${months.map((m, i) => `${2 + i * 15.2},${22 - (m.value / top) * 20}`).join(' ')}"/></svg>`;
}

// ---------- blocks ----------
function boardPodium(rows, metric) {
  const m = BOARD_METRICS[metric],
    top = rows.slice(0, 3).filter((r) => r[metric] > 0);
  if (!top.length) return '';
  return `<div class="lb-podium">${top
    .map(
      (r) =>
        `<div class="card dash-card lb-place p${r.rank}"><span class="lb-medal" style="background:${RANK_COLORS[r.rank - 1]}">${r.rank}</span>${boardAvatar(r.user)}<b>${repLink(r.user.ownerCode)}</b><small>${r.team ? E(r.team.name) : 'No team'}</small><strong>${m.show(r[metric])}</strong>${targetBar(r.attain)}<small>${Math.round(r.attain)}% of target · ${metric === 'deals' ? M(r.won) : plural(r.deals, 'deal')}</small></div>`
    )
    .join('')}</div>`;
}
function boardHighlights(rows) {
  const best = (key) => [...rows].sort((a, b) => b[key] - a[key])[0],
    week = dayKey(addDays(new Date(), -6)),
    lately = rows
      .map((r) => ({
        ...r,
        week: sumAmount(
          S.opps.filter((o) => o.owner === r.user.ownerCode && isWonDeal(o) && o.close >= week)
        ),
      }))
      .sort((a, b) => b.week - a.week)[0],
    deal = rows.filter((r) => r.best).sort((a, b) => b.best.amount - a.best.amount)[0],
    avg = best('avg'),
    last = best(seesAllTeams() ? 'calls' : 'pipeline'),
    tile = (icon, label, value, who, js = '') =>
      `<div class="card p-4 lb-tile"><span class="ms">${icon}</span><div><small>${label}</small><b>${value}</b><small>${js ? `<a class="qr-link" onclick="${js}">${who}</a>` : who}</small></div></div>`;
  return `<div class="lb-tiles">${
    deal
      ? tile(
          'diamond',
          'Biggest deal',
          M(deal.best.amount),
          `${E(deal.user.name)}, ${E(deal.best.name)}`,
          openDealJs(deal.best)
        )
      : ''
  }${lately && lately.week ? tile('local_fire_department', 'Best in the last 7 days', M(lately.week), E(lately.user.name)) : ''}${avg && avg.avg ? tile('trending_up', 'Highest average deal', M(avg.avg), E(avg.user.name)) : ''}${
    last
      ? seesAllTeams()
        ? tile('call', 'Most calls', plural(last.calls, 'call'), E(last.user.name))
        : tile('filter_alt', 'Largest open pipeline', M(last.pipeline), E(last.user.name))
      : ''
  }</div>`;
}
// Each team's totals, best team first.
function teamsCompared(rows) {
  const teams = S.teams
    .map((t) => {
      const list = rows.filter((r) => r.user.teamId === t.id),
        sum = (k) => list.reduce((a, r) => a + r[k], 0),
        won = sum('won'),
        deals = sum('deals'),
        target = sum('target');
      return {
        t,
        list,
        won,
        deals,
        target,
        pipeline: sum('pipeline'),
        avg: deals ? won / deals : 0,
        attain: target ? (won / target) * 100 : 0,
        star: [...list].sort((a, b) => b.won - a.won)[0],
      };
    })
    .filter((x) => x.list.length)
    .sort((a, b) => b.won - a.won);
  if (teams.length < 2) return '';
  const gap = teams[0].won - teams[1].won;
  return `<div class="card p-4 mb-3"><div class="flex flex-wrap items-center gap-2"><b class="flex-1">Team against team</b><span class="mut text-xs">${gap ? `${E(teams[0].t.name)} leads by ${M(gap)}` : 'Both teams are level'}</span></div>${reportTable(
    [
      [
        'Team',
        (x) => `<b>${E(x.t.name)}</b><small class="lb-sub">${plural(x.list.length, 'rep')}</small>`,
      ],
      ['Won', (x) => `<b>${M(x.won)}</b>`, true],
      ['Target', (x) => M(x.target), true],
      [
        'Reached',
        (x) => `<span class="lb-reach">${targetBar(x.attain)}${Math.round(x.attain)}%</span>`,
      ],
      ['Deals', (x) => x.deals, true],
      ['Average deal', (x) => M(x.avg), true],
      ['Open pipeline', (x) => M(x.pipeline), true],
      ['Top rep', (x) => (x.star && x.star.won ? E(x.star.user.name) : '–')],
    ],
    teams
  )}</div>`;
}
function boardTable(rows, metric, meCode) {
  const lead = rows[0] ? rows[0][metric] : 0,
    show = (key, r, html) => `<td class="n ${key === metric ? 'lb-on' : ''}">${html}</td>`,
    head = (key, label) => `<th class="n ${key === metric ? 'lb-on' : ''}">${label}</th>`,
    calls = seesAllTeams();
  return `<div class="overflow-x-auto"><table class="rp-table lb-table"><thead><tr><th>#</th><th title="Places moved compared with a week ago">Week</th><th>Rep</th>${head('won', 'Won')}${head('deals', 'Deals')}${head('avg', 'Average deal')}${head('pipeline', 'Open pipeline')}${calls ? head('calls', 'Calls') : ''}<th class="${metric === 'attain' ? 'lb-on' : ''}">Target</th><th>Last 6 months</th><th class="n">Behind #1</th></tr></thead><tbody>${
    rows
      .map((r) => {
        const me = r.user.ownerCode === meCode,
          behind = lead - r[metric];
        return `<tr class="${me ? 'lb-me' : ''}"><td>${rankBadge(r.rank)}</td><td>${movedMark(r.moved)}</td><td><div class="lb-who">${boardAvatar(r.user)}<div><b>${repLink(r.user.ownerCode)}</b>${me ? ' <span class="chip">You</span>' : ''}<small class="lb-sub">${r.team ? E(r.team.name) : 'No team'}</small></div></div></td>${show('won', r, M(r.won))}${show('deals', r, r.deals)}${show('avg', r, M(r.avg))}${show('pipeline', r, M(r.pipeline))}${calls ? show('calls', r, r.calls) : ''}<td class="${metric === 'attain' ? 'lb-on' : ''}"><span class="lb-reach">${targetBar(r.attain)}${Math.round(r.attain)}%</span></td><td>${trendLine(r.user)}</td><td class="n mut">${behind > 0 ? BOARD_METRICS[metric].show(behind) : 'Leader'}</td></tr>`;
      })
      .join('') || '<tr><td colspan="11" class="mut">No reps here yet.</td></tr>'
  }</tbody></table></div>`;
}
// "₹1,20,000 more to pass Nina Patel"
function nextPlaceText(rows, metric, meCode) {
  const i = rows.findIndex((r) => r.user.ownerCode === meCode);
  if (i < 0) return '';
  if (!i) return ' You are leading. Keep it up.';
  const above = rows[i - 1],
    gap = above[metric] - rows[i][metric];
  return gap > 0
    ? ` <b>${BOARD_METRICS[metric].show(metric === 'attain' ? Math.ceil(gap) : gap)}</b> more to reach ${E(above.user.name)} at #${above.rank}.`
    : ` You are level with ${E(above.user.name)}.`;
}

// Whose rows are shown, for the page and for the download.
function boardUsers() {
  const reps = activeReps();
  if (seesAllTeams()) return reps.filter((u) => !boardTeam || u.teamId === boardTeam);
  const me = currentUser();
  return me.teamId ? reps.filter((u) => u.teamId === me.teamId) : [];
}
function leaderboardSection() {
  const metric = boardMetric(),
    all = seesAllTeams(),
    me = currentUser(),
    meCode = S.role === 'rep' ? me.ownerCode : '';
  if (boardTeam && !teamById(boardTeam)) boardTeam = '';
  if (!all && !teamById(me.teamId))
    return `<div class="card p-4 mb-3"><b>Team leaderboard</b><p class="mut mt-1">You have not been assigned to a team yet. Ask your admin to add you to a team.</p></div>`;
  const users = boardUsers(),
    { rows, text } = boardRanking(users, metric),
    mine = rows.find((r) => r.user.ownerCode === meCode),
    company = mine && !all ? boardRanking(activeReps(), metric).rows : rows,
    place = mine && company.find((r) => r.user.ownerCode === meCode),
    where = all ? (boardTeam ? teamById(boardTeam).name : 'the company') : teamById(me.teamId).name,
    intro = mine
      ? `You are <b>#${mine.rank}</b> of ${rows.length} in ${E(where)}${all ? '' : ` and <b>#${place.rank}</b> of ${company.length} in the company`}.${nextPlaceText(rows, metric, meCode)}`
      : 'How every team and rep is doing against their targets.',
    seg = (items, on, js, label) =>
      `<div class="seg" role="group" aria-label="${label}">${items.map(([k, l]) => `<button class="${k === on ? 'on' : ''}" aria-pressed="${k === on}" onclick="${js}('${E(k)}')">${E(l)}</button>`).join('')}</div>`;
  return `<section class="lb mb-3"><div class="flex items-center gap-2 flex-wrap"><span class="ms" style="color:var(--pr)">emoji_events</span><h2 class="text-lg font-bold flex-1">Team leaderboard</h2><button class="btn" onclick="downloadBoard()"><span class="ms">download</span>Download for Excel</button></div><p class="mut mt-1">${intro}</p><div class="lb-filters">${chartFilter('board')}${seg(
    boardMetrics().map(([k, m]) => [k, m.label]),
    metric,
    'setLbMetric',
    'Rank by'
  )}</div>${boardPodium(rows, metric)}${boardHighlights(rows)}${all && !boardTeam ? teamsCompared(rows) : ''}<div class="card p-4"><div class="flex flex-wrap items-center gap-2"><div class="flex-1"><b>${all && !boardTeam ? 'All reps' : E(where)}</b><div class="mut text-xs">${plural(rows.length, 'rep')}, ranked by ${BOARD_METRICS[metric].label.toLowerCase()} · ${text}</div></div>${
    all
      ? seg(
          [['', 'All teams'], ...S.teams.map((t) => [t.id, t.name])],
          boardTeam,
          'setBoardTeam',
          'Team'
        )
      : ''
  }</div>${boardTable(rows, metric, meCode)}</div></section>`;
}
function downloadBoard() {
  const metric = boardMetric(),
    { rows } = boardRanking(boardUsers(), metric),
    calls = seesAllTeams();
  downloadCsv(
    `team-leaderboard-${dayKey()}`,
    [
      'Rank',
      'Rep',
      'Team',
      'Won',
      'Deals',
      'Average deal',
      'Open pipeline',
      'Target',
      'Target %',
    ].concat(calls ? ['Calls'] : []),
    rows.map((r) =>
      [
        r.rank,
        r.user.name,
        r.team ? r.team.name : '',
        r.won,
        r.deals,
        r.avg,
        r.pipeline,
        r.target,
        r.attain,
      ].concat(calls ? [r.calls] : [])
    )
  );
}
