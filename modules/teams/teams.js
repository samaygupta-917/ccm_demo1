// Teams, rep stats, leaderboard and targets.

const DEFAULT_TARGET = 3000000;

// Demo roster: Team Alpha and Team Beta, five reps each (login: first name / rep123).
const TEAM_ROSTER = [
  ['alpha', 'AL', 'Alex Lee', 'rep'],
  ['alpha', 'DM', 'Dan Mills', 'dan'],
  ['alpha', 'RV', 'Ravi Verma', 'ravi'],
  ['alpha', 'NP', 'Nina Patel', 'nina'],
  ['alpha', 'OK', 'Omar Khan', 'omar'],
  ['beta', 'PS', 'Priya Singh', 'priya'],
  ['beta', 'LM', 'Liam Murphy', 'liam'],
  ['beta', 'ZH', 'Zoe Harris', 'zoe'],
  ['beta', 'KA', 'Kabir Ahmed', 'kabir'],
  ['beta', 'EW', 'Emma Wilson', 'emma'],
];
// [owner, name, account, amount, stage, close]
const TEAM_SEED_DEALS = [
  ['DM', 'Orbit analytics renewal', 'Orbit Systems', 320000, 5, '2026-10-12'],
  ['RV', 'Nimbus support plan', 'Nimbus Labs', 410000, 5, '2026-10-18'],
  ['NP', 'Helix platform rollout', 'Helix Pharma', 640000, 5, '2026-10-26'],
  ['NP', 'Helix add-on seats', 'Helix Pharma', 90000, 2, '2026-12-05'],
  ['OK', 'Vertex licences', 'Vertex Retail', 210000, 5, '2026-09-30'],
  ['OK', 'Vertex analytics', 'Vertex Retail', 150000, 1, '2026-12-15'],
  ['PS', 'Zenith enterprise suite', 'Zenith Bank', 820000, 5, '2026-10-22'],
  ['PS', 'Zenith security audit', 'Zenith Bank', 260000, 3, '2026-11-28'],
  ['LM', 'Kestrel data cloud', 'Kestrel Logistics', 560000, 5, '2026-10-09'],
  ['LM', 'Kestrel connectors', 'Kestrel Logistics', 120000, 5, '2026-10-27'],
  ['LM', 'Kestrel renewal', 'Kestrel Logistics', 180000, 2, '2026-12-01'],
  ['ZH', 'Lumen hardware nodes', 'Lumen Energy', 390000, 5, '2026-10-15'],
  ['ZH', 'Lumen support', 'Lumen Energy', 95000, 1, '2026-12-10'],
  ['KA', 'Atlas analytics', 'Atlas Media', 280000, 5, '2026-09-25'],
  ['KA', 'Atlas connectors', 'Atlas Media', 110000, 5, '2026-10-30'],
  ['KA', 'Atlas expansion', 'Atlas Media', 300000, 3, '2026-11-26'],
  ['EW', 'Pioneer platform', 'Pioneer Foods', 690000, 5, '2026-10-29'],
  ['EW', 'Pioneer support', 'Pioneer Foods', 85000, 2, '2026-12-08'],
];

// Runs on every load; only adds what is missing, so saved data is never overwritten.
function ensureTeams() {
  S.teams = S.teams || [
    { id: 'alpha', name: 'Team Alpha' },
    { id: 'beta', name: 'Team Beta' },
  ];
  S.settings = S.settings || {};
  S.settings.quote = S.settings.quote || { terms: 'Net 30', validityDays: 14 };
  S.settings.leaderboardMetric = S.settings.leaderboardMetric || 'won';
  S.prefs = S.prefs || {};
  TEAM_ROSTER.forEach(([teamId, code, name, username]) => {
    let u = S.users.find((x) => x.ownerCode === code && x.role === 'rep');
    if (!u) {
      u = {
        id: 'u-rep-' + code.toLowerCase(),
        name,
        username,
        password: 'rep123',
        role: 'rep',
        ownerCode: code,
        active: true,
      };
      S.users.push(u);
    }
    if (!u.teamId && !u.teamLocked) u.teamId = teamId;
    if (u.target == null) u.target = DEFAULT_TARGET;
    if (!u.email) u.email = `${username === 'rep' ? 'alex' : username}@cephcrm.demo`;
  });
  if (!S.teamDealsSeeded) {
    let id = Math.max(0, ...S.opps.map((o) => o.id));
    TEAM_SEED_DEALS.forEach(([owner, name, account, amount, stage, close]) =>
      S.opps.push({
        id: ++id,
        name,
        account,
        amount,
        stage,
        close,
        owner,
        next: '',
        items: [{ n: 'Platform licence', c: 'GEN-100', p: amount, q: 1, d: 0 }],
        socials: { linkedin: '', instagram: '', facebook: '', x: '' },
        attachments: [],
      })
    );
    S.teamDealsSeeded = true;
  }
  save();
}
ensureTeams();

// ---------- ranking ----------
const teamById = (id) => S.teams.find((t) => t.id === id);
const teamReps = (id) =>
  S.users.filter((u) => u.role === 'rep' && u.active !== false && u.teamId === id);
function repStats(u) {
  const mine = S.opps.filter((o) => o.owner === u.ownerCode && !o.lost);
  const won = mine.filter((o) => o.stage === 5);
  const target = u.target || 0;
  const wonValue = won.reduce((a, o) => a + o.amount, 0);
  return {
    user: u,
    won: wonValue,
    deals: won.length,
    pipeline: mine.filter((o) => o.stage < 5).reduce((a, o) => a + o.amount, 0),
    target,
    attain: target ? (wonValue / target) * 100 : 0,
  };
}
const LB_METRICS = { won: 'Revenue won', deals: 'Deals won', attain: 'Target %' };
function rankReps(users, metric) {
  const key = LB_METRICS[metric] ? metric : 'won';
  return users
    .map(repStats)
    .sort((a, b) => b[key] - a[key] || b.won - a.won || a.user.name.localeCompare(b.user.name))
    .map((s, i) => ({ ...s, rank: i + 1 }));
}
const lbMetric = () => S.lbMetric || S.settings.leaderboardMetric || 'won';
function setLbMetric(m) {
  S.lbMetric = m;
  render();
}
const personInitials = (name) =>
  (name || '?')
    .split(/\s+/)
    .map((x) => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
const RANK_COLORS = ['#d4a017', '#8f8b84', '#b8733a'];
const rankBadge = (n) =>
  `<span style="display:inline-grid;place-items:center;width:26px;height:26px;border-radius:50%;font-weight:700;font-size:12px;${n <= 3 ? `background:${RANK_COLORS[n - 1]};color:#fff` : 'background:var(--hov);color:var(--mut)'}">${n}</span>`;
