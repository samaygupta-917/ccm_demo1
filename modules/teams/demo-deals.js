// Sample deals for the demo reps, so the revenue, pipeline and churn graphs always have something to show.
// Close dates move with the calendar until someone edits the deal, so the graphs never run empty.

const DEMO_WON = [
  'licence top-up',
  'training package',
  'security add-on',
  'data migration',
  'storage upgrade',
  'analytics seats',
  'onboarding services',
  'API connectors',
  'backup service',
  'mobile access',
  'reporting pack',
  'integration services',
  'cloud hosting',
  'premium setup',
  'user expansion',
];
const DEMO_OPEN = [
  'annual renewal',
  'support plan',
  'platform expansion',
  'analytics rollout',
  'security upgrade',
];
// Days since each won deal closed: four in the last week, three more in the last month, then one a month.
const demoWonDays = (i) => [
  i % 7,
  (i + 2) % 7,
  (i + 4) % 7,
  (i + 5) % 7,
  9 + (i % 4),
  15 + (i % 5),
  22 + (i % 6),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((m) => Math.round(30.4 * m) + (i % 9)),
];

// Runs once: adds the sample deals.
function addDemoDeals() {
  if (S.demoDealsSeeded) return;
  let id = Math.max(0, ...S.opps.map((o) => o.id));
  TEAM_ROSTER.forEach(([, owner], i) => {
    const mine = S.opps.filter((o) => o.owner === owner),
      accounts = [...new Set(mine.map((o) => o.account))];
    if (!accounts.length) return;
    const add = (n, what, stage, ago, amount) => {
      const account = accounts[n % accounts.length],
        value = Math.round(amount / 5000) * 5000;
      S.opps.push({
        id: ++id,
        name: `${account.split(' ')[0]} ${what}`,
        account,
        amount: value,
        stage,
        close: '',
        owner,
        next: stage < 5 ? 'Follow-up call' : '',
        items: [{ n: 'Platform licence', c: 'GEN-100', p: value, q: 1, d: 0 }],
        socials: { linkedin: '', instagram: '', facebook: '', x: '' },
        attachments: [],
        demo: { ago, stage, close: '' },
      });
    };
    // the monthly deals are bigger than the recent ones, so the months look balanced on the graph
    demoWonDays(i).forEach((ago, n) => {
      const r = demoRandom(owner + n);
      add(
        n,
        DEMO_WON[(n + i) % DEMO_WON.length],
        5,
        ago,
        ago > 29 ? 90000 + r * 130000 : 20000 + r * 40000
      );
    });
    // one open deal for every stage where the rep has none
    [0, 1, 2, 3, 4]
      .filter((stage) => !mine.some((o) => o.stage === stage && !o.lost))
      .forEach((stage, n) =>
        add(
          n,
          DEMO_OPEN[n],
          stage,
          -(12 + stage * 7 + i),
          80000 + demoRandom(owner + 'o' + n) * 180000
        )
      );
  });
  // a year of sales needs a bigger target than the earlier demo had
  S.users.forEach((u) => {
    if (u.role === 'rep' && u.target === 700000) u.target = DEFAULT_TARGET;
  });
  S.demoDealsSeeded = true;
}
// Runs on every load: keeps the dates current. A deal whose date or stage was changed by someone is left alone.
function moveDemoDates() {
  S.opps.forEach((o) => {
    if (!o.demo || o.close !== o.demo.close || o.stage !== o.demo.stage || o.lost) return;
    o.close = o.demo.close = dayKey(addDays(new Date(), -o.demo.ago));
  });
}
addDemoDeals();
moveDemoDates();
save();
