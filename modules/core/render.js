// Router: renders the view for the current hash.

let lastRenderedView = null;

// Graph animations: each graph plays once when it scrolls into view. They play when a page is opened or a
// graph's period is changed (animateGraphs), not when the same page is redrawn after saving something.
const GRAPHS = '.vc, .gr, .dn, .hb, .split-bar';
let animateUntil = 0, // a page is often drawn a few times in a row; all of those count as "just opened"
  graphWatcher = null;
function animateGraphs() {
  animateUntil = Date.now() + 500;
}
function prepareGraphs() {
  if (graphWatcher) graphWatcher.disconnect();
  if (
    Date.now() > animateUntil ||
    !window.IntersectionObserver ||
    matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;
  graphWatcher = new IntersectionObserver(
    (seen, watcher) =>
      seen.forEach((s) => {
        if (!s.isIntersecting) return;
        s.target.classList.replace('g-wait', 'g-play');
        watcher.unobserve(s.target);
      }),
    { threshold: 0.25 }
  );
  document.querySelectorAll('#app :is(' + GRAPHS + ')').forEach((g) => {
    // the parts of a graph follow each other
    g.querySelectorAll('.vc-col, .gr-cols > div, .hb-row, circle:not(.dn-base)').forEach(
      (part, i, all) => part.style.setProperty('--at', `${Math.round((i / all.length) * 450)}ms`)
    );
    g.classList.add('g-wait');
    graphWatcher.observe(g);
  });
}
function render() {
  // Signed out: only the login page (a client's quote or payment link needs no login).
  if (!S.authUser && !customerRoute()) return showLogin();
  let v = location.hash.slice(1) || 'home';
  if (!V[v]) v = 'home';
  const act = v == 'opp-detail' || v == 'quote' ? 'opps' : v;
  $('#nav').innerHTML =
    [
      ['home', 'Home'],
      ['leads', 'Leads'],
      ['accounts', 'Accounts'],
      ['contacts', 'Contacts'],
      ['opps', 'Opportunities'],
      ['quotes', 'Quotes'],
      ['settings', 'Settings'],
    ]
      .map(
        (n) =>
          `<a href="#${n[0]}" class="px-3 py-2 font-semibold whitespace-nowrap" style="${act == n[0] ? 'border-bottom:3px solid var(--pr);color:var(--pr)' : 'color:var(--mut)'}">${n[1]}</a>`
      )
      .join('') +
    `<span class="flex-1"></span><a href="#home" class="px-3 py-2 mut" onclick="if(confirm('Reset all demo data?')){localStorage.removeItem(KEY);location.reload()}">Reset demo</a>`;
  // Re-rendering the same page (saving a field, opening an inline editor, switching a tab) keeps the
  // scroll position. Only moving to a different page or record starts again at the top.
  const viewKey = v + '|' + (S.cur ?? ''),
    sameView = lastRenderedView === viewKey,
    y = window.scrollY;
  if (!sameView) animateGraphs();
  $('#app').innerHTML = V[v]();
  prepareGraphs();
  lastRenderedView = viewKey;
  const ed = $('[data-ed]');
  if (ed) ed.focus({ preventScroll: true });
  if (sameView) scrollTo(0, y);
  else if (!ed) scrollTo(0, 0);
}
addEventListener('hashchange', render);
// Later sections define more helpers; the final render() at the end of the file draws the page.
try {
  render();
} catch (e) {}
