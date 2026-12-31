// Cross-tab sync: quotations, approvals, invoices and CRM records are shared between open tabs. Each tab keeps its
// own login, its own open deal and invoice, and quote changes that are not saved yet.
//
// When another tab saves, this tab reads the saved data and redraws. It must not save while doing that: two tabs
// answering each other's saves would swap old and new data back and forth.

const TAB_ONLY_KEYS = ['authUser', 'role', 'mine', 'cur', 'currentInvoice', 'qd'];

function readOtherTabs() {
  // the newest saved data, not the copy in the event: that one can be older than what this tab saved since
  const incoming = load();
  if (!incoming) return;
  const own = {},
    q = S.qd,
    editing = !!(S.authUser && q && isQuoteEditing(q)),
    statusBefore = q && (S.quotes.find((x) => x.no === q.no) || {}).status;
  TAB_ONLY_KEYS.forEach((k) => (own[k] = S[k]));
  Object.assign(S, incoming, own);
  const user = S.authUser && S.users.find((u) => u.id === S.authUser && u.active !== false);
  if (user) {
    S.role = user.role;
    S.mine = user.role === 'rep';
  }
  // the open quote follows the saved one, unless it is being edited here and nobody decided on it meanwhile
  const stored = q && S.quotes.find((x) => x.no === q.no);
  if (stored && (!editing || stored.status !== statusBefore)) S.qd = clone(stored);
}
addEventListener('storage', (e) => {
  if (e.key !== KEY || !e.newValue) return;
  syncingTab = true;
  try {
    readOtherTabs();
    const page = location.hash.slice(1);
    if (
      S.authUser &&
      !clientRoute() &&
      ([
        'approvals',
        'quotes',
        'invoices',
        'opp-detail',
        'opp-item',
        'quote',
        'invoice-detail',
      ].includes(page) ||
        page.startsWith('report-'))
    )
      render();
  } catch (err) {
    console.warn('Could not sync Ceph CRM tab', err);
  } finally {
    syncingTab = false;
  }
});
