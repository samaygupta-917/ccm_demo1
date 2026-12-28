// Home page. "Dashboard" has five boxes, then the report cards (reports.js): open pipeline and expired deals, pipeline by stage, next steps
// (tall, in the middle), churn and won revenue. "Team" has the team's figures and the leaderboard.

const setHomeScope = (scope) => {
  S.homeScope = scope;
  save();
  animateGraphs();
  render();
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const lateText = (o) => {
  const d = days(o.close);
  return d < 0 ? `${plural(-d, 'day')} late` : d === 0 ? 'Today' : `In ${plural(d, 'day')}`;
};
const sumAmount = (list) => list.reduce((a, o) => a + o.amount, 0);

// ---------- the five boxes ----------
function pipelineCard(open) {
  const byDate = [...open].sort((a, b) => a.close.localeCompare(b.close)),
    expired = byDate.filter((o) => days(o.close) < 0),
    links = (list) =>
      dashList(
        list.slice(0, 3).map((o) => ({
          label: o.name,
          value: o.amount,
          sub: `${o.account} · ${lateText(o)}`,
          click: `nav('opp-detail',${o.id})`,
        }))
      );
  const figure = (label, value, sub, tone = '') =>
    `<div class="home-fig ${tone}"><small>${label}</small><b>${value}</b><small>${sub}</small></div>`;
  return dashCard(
    'Open pipeline',
    'Expired means the close date has passed and the deal is still open',
    `<div class="home-figs">${figure('Open', M(sumAmount(open)), plural(open.length, 'deal'))}${figure('Expired', M(sumAmount(expired)), plural(expired.length, 'deal'), expired.length ? 'late' : '')}</div>` +
      (expired.length
        ? links(expired)
        : `<p class="mut mt-3">No expired deals. ${open.length ? 'Closing next:' : ''}</p>${open.length ? links(byDate) : ''}`)
  );
}
function stageCard(open) {
  return dashCard(
    'Pipeline by stage',
    'Open deal value at each stage',
    dashList(
      ST.slice(0, 5).map((label, i) => {
        const deals = open.filter((o) => o.stage === i);
        return {
          label,
          value: sumAmount(deals),
          sub: plural(deals.length, 'deal'),
          // open the list with the same deals that this card counts
          click: `S.view='list';setOppScope(${seesAllOpps() || S.homeScope === 'team'});nav('opps')`,
        };
      })
    )
  );
}
const churnDeals = (open) =>
  open
    .filter((o) => /renew|support|sla/i.test(o.name) || o.f?.risk === 'High')
    .sort((a, b) => b.amount - a.amount);
function churnCard(open) {
  const risk = churnDeals(open),
    pipe = sumAmount(open),
    atRisk = sumAmount(risk),
    healthy = Math.max(pipe - atRisk, 0);
  return dashCard(
    'Churn watchlist',
    `${plural(risk.length, 'deal')} at risk: renewals, support and high-risk flags`,
    `<div class="split-bar" title="At risk ${M(atRisk)} of ${M(pipe)} open pipeline">${healthy ? `<div class="sb-ok" style="flex:${healthy}"></div>` : ''}${atRisk ? `<div class="sb-risk" style="flex:${atRisk}"></div>` : ''}${pipe ? '' : '<div class="sb-empty"></div>'}</div><div class="legend"><span><i class="sw ok"></i>Healthy ${M(healthy)}</span><span><i class="sw risk"></i>At risk ${M(atRisk)} (${pipe ? Math.round((atRisk / pipe) * 100) : 0}%)</span></div>` +
      dashList(
        risk.slice(0, 4).map((o) => ({
          label: o.account,
          value: o.amount,
          sub: o.name + (o.f?.risk === 'High' ? ' · High risk' : ''),
          click: `nav('opp-detail',${o.id})`,
        }))
      )
  );
}

function completeTask(i) {
  S.tasks.splice(i, 1);
  save();
  toast('Task completed');
  render();
}
// The person's own to-do list: approvals and overdue invoices (Admin / CEO), tasks, then each open deal's next step.
function nextStepsCard(open) {
  const row = (icon, title, sub, right, js, tone = '') =>
    `<button type="button" class="nx-row" onclick="${js}"><span class="ms">${icon}</span><span class="nx-text"><b>${title}</b><small>${sub}</small></span><span class="nx-when ${tone}">${right}</span></button>`;
  const myDeals = visibleOpps(),
    waiting = S.quotes.filter(
      (q) =>
        (S.role === 'ceo' && q.status === 'Pending CEO Approval') ||
        (S.role === 'admin' && q.status === 'Pending Admin Approval')
    ).length,
    overdue = canSeeInvoices() ? S.invoices.filter((i) => invOverdueDays(i) > 0) : [],
    urgent =
      (waiting
        ? row(
            'approval',
            'Review quotations',
            'Waiting for your approval',
            waiting,
            "nav('approvals')"
          )
        : '') +
      (overdue.length
        ? row(
            'receipt_long',
            'Chase overdue invoices',
            `Balance ${M(overdue.reduce((a, i) => a + invBalance(i), 0))}`,
            overdue.length,
            "S.invFilter='overdue';nav('invoices')",
            'late'
          )
        : ''),
    tasks = S.tasks
      .map((t, i) => ({ t, i }))
      .filter(({ t }) => S.role !== 'rep' || myDeals.some((o) => o.id == t.opp))
      .map(
        ({ t, i }) =>
          `<label class="nx-row"><input type="checkbox" onchange="completeTask(${i})"><span class="nx-text"><b>${E(t.t)}</b><small>Task</small></span><span class="nx-when">${E(t.due)}</span></label>`
      )
      .join(''),
    steps = [...open]
      .sort((a, b) => a.close.localeCompare(b.close))
      .slice(0, 25)
      .map((o) =>
        row(
          'handshake',
          E(o.next || o.name),
          `${o.next ? E(o.name) : 'No next step set'} · ${ST[o.stage]}`,
          lateText(o),
          `nav('opp-detail',${o.id})`,
          days(o.close) < 0 ? 'late' : ''
        )
      )
      .join('');
  let calls = '';
  if (S.role === 'rep') {
    const me = currentUser(),
      a = repActivity(me);
    calls = `<div class="home-figs"><div class="home-fig"><small>Calls today</small><b>${a.today.calls}</b></div><div class="home-fig"><small>Calls this week</small><b>${a.weekCalls}</b></div></div>`;
  }
  return `<div class="card p-4 dash-card home-next"><div class="flex items-start gap-2"><div class="flex-1"><b>Next steps</b><div class="mut text-xs mt-0.5">My activity, soonest first</div></div><button class="btn btn-p" onclick="openCallLog()"><span class="ms">call</span>Log a call</button></div>${calls}<div class="nx-list" tabindex="0" role="region" aria-label="Next steps">${urgent + tasks + steps || '<p class="mut mt-3">You are all caught up.</p>'}</div>${keyDealsBlock(open)}</div>`;
}

// ---------- team page ----------
function teamHome(open, won, lost) {
  const pipe = sumAmount(open),
    weighted = open.reduce((a, o) => a + (o.amount * prob(o)) / 100, 0),
    rate = Math.round((won.length / Math.max(won.length + lost.length, 1)) * 100),
    tile = (label, value, sub) =>
      `<div class="card p-4"><div class="mut font-semibold">${label}</div><div class="text-2xl font-bold mt-1">${value}</div><div class="mut mt-1">${sub}</div></div>`,
    deals = (list, sub) =>
      dashList(
        list.slice(0, 5).map((o) => ({
          label: o.name,
          value: o.amount,
          sub: `${o.account} · ${sub(o)}`,
          click: `nav('opp-detail',${o.id})`,
        }))
      ),
    me = currentUser(),
    team = isSeniorRep(me) && teamById(me.teamId);
  let activity = '';
  if (canSeeTime()) activity = repsActivityBlock('Rep activity', S.users);
  else if (team) activity = repsActivityBlock(`${E(team.name)} calls`, teamReps(team.id));
  return `<div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-3">${tile('Open pipeline', M(pipe), plural(open.length, 'active deal'))}${tile('Weighted forecast', M(weighted), 'Stage-weighted expected revenue')}${tile('Closed won revenue', M(sumAmount(won)), plural(won.length, 'won deal'))}${tile('Win rate', rate + '%', `${won.length} won of ${won.length + lost.length} closed`)}</div>${leaderboardSection()}${activity}<div class="grid lg:grid-cols-2 gap-3">${dashCard(
    'Top deals',
    'Five largest open opportunities',
    deals(
      [...open].sort((a, b) => b.amount - a.amount),
      (o) => ST[o.stage]
    )
  )}${dashCard(
    'Closing soon',
    'Next five close dates',
    deals(
      open.filter((o) => days(o.close) >= 0).sort((a, b) => a.close.localeCompare(b.close)),
      (o) => fd(o.close)
    )
  )}</div>`;
}

V.home = () => {
  const team = S.homeScope === 'team',
    all = team ? teamVisibleOpps() : visibleOpps(),
    open = all.filter((o) => o.stage < 5 && !o.lost),
    won = all.filter((o) => o.stage === 5 && !o.lost),
    hour = new Date().getHours(),
    plainRep = !seesAllOpps(),
    tab = (scope, label) =>
      `<button class="${team === (scope === 'team') ? 'on' : ''}" aria-pressed="${team === (scope === 'team')}" onclick="setHomeScope('${scope}')">${label}</button>`,
    pending = S.quotes.filter(
      (q) => q.status.startsWith('Pending') && all.some((o) => o.id == q.opp)
    ).length;
  return `<div class="mb-4 flex flex-wrap items-end gap-3"><div class="flex-1"><h1 class="text-2xl font-bold">Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${E(roleNow().name)}</h1><p class="mut">${plural(open.length, 'active deal')} · ${plural(pending, 'quotation')} awaiting approval${team && plainRep ? ` · showing ${E(oppTeamName({ owner: roleNow().owner }) || 'your team')}` : ''}</p></div><div class="seg" role="group" aria-label="Home view">${tab('mine', 'Dashboard')}${tab('team', plainRep ? 'My team' : 'Team')}</div></div>${
    team
      ? teamHome(
          open,
          won,
          all.filter((o) => o.lost)
        )
      : `<div class="home-grid">${pipelineCard(open)}${nextStepsCard(open)}${churnCard(open)}${stageCard(open)}${wonRevenueCard(won)}</div>${reportCards(all)}`
  }`;
};
