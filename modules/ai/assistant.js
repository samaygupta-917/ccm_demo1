// Assistant: a side panel with fixed questions and built-in answers. There is no AI service behind it:
// each answer is a fixed template filled in with the CRM records the signed-in person may see.

let aiLog = [], // [{ me, id, html }], kept in memory only
  aiUser = null,
  aiBusy = false,
  aiAll = false; // every question listed under the chat, not just three

// ---------- data the signed-in person may see ----------
const aiMine = (x) => S.role !== 'rep' || visibleOpps().some((o) => o.id == x.opp);
const aiOpen = () => visibleOpps().filter((o) => o.stage < 5 && !o.lost);
const aiQuotes = () => S.quotes.filter(aiMine);
const aiInvoices = () => (canSeeInvoices() ? S.invoices.filter(aiMine) : []);
const aiTasks = () => S.tasks.filter(aiMine);
const aiSum = (list, f = (o) => o.amount) => list.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const aiMyQueue = () =>
  aiQuotes().filter((q) =>
    S.role === 'ceo'
      ? q.status === 'Pending CEO Approval'
      : S.role === 'admin' && q.status === 'Pending Admin Approval'
  );

// ---------- answer building blocks ----------
const aiP = (html) => `<p>${html}</p>`;
const aiN = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const aiRow = (title, sub, right, js) => {
  const inner = `<span><b>${E(title)}</b>${sub ? `<small>${E(sub)}</small>` : ''}</span><span>${E(right)}</span>`;
  return js
    ? `<button type="button" class="ai-row" onclick="aiGo();${js}">${inner}</button>`
    : `<div class="ai-row">${inner}</div>`;
};
const aiRows = (list, row, max = 6) =>
  list.slice(0, max).map(row).join('') +
  (list.length > max ? aiP(`<span class="mut">and ${list.length - max} more</span>`) : '');
const aiOppRow = (o, right) =>
  aiRow(
    o.name,
    `${o.account} · ${ST[o.stage]} · ${ownerLabel(o.owner)}`,
    right || M(o.amount),
    `nav('opp-detail',${Number(o.id)})`
  );
// Big figures at the top of an answer: [[value, label], …]
const aiStats = (list) =>
  `<div class="ai-stats">${list.map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('')}</div>`;
const aiSoon = () =>
  aiOpen()
    .filter((o) => days(o.close) <= 7)
    .sort((a, b) => (a.close < b.close ? -1 : 1));
const aiPending = () => aiQuotes().filter((q) => q.status.startsWith('Pending'));
const aiUnpaid = () => aiInvoices().filter((i) => invIsOpen(i) && invBalance(i) > 0);
const aiReps = () =>
  activeReps()
    .map((u) => {
      const mine = S.opps.filter((o) => o.owner === u.ownerCode && !o.lost),
        won = mine.filter((o) => o.stage == 5);
      return { u, won, value: aiSum(won), open: mine.length - won.length };
    })
    .sort((a, b) => b.value - a.value);
const aiDue = (o) => {
  const d = days(o.close);
  return d < 0 ? aiN(-d, 'day') + ' late' : d === 0 ? 'Today' : 'In ' + aiN(d, 'day');
};

// ---------- predefined questions ----------
// To add one: give it an id, an icon, a short name for the chat buttons, the question text (q), a hint (the live
// figure beside it), words that pick it when someone types their own question, and an answer.
// show (optional) says when it is listed.
const AI_QUESTIONS = [
  {
    id: 'deal',
    icon: 'handshake',
    short: 'This deal',
    hint: () => ST[cur().stage],
    words: /this (deal|opportunity)|summar/gi,
    q: 'Summarise this deal',
    show: () => location.hash === '#opp-detail' && visibleOpps().includes(cur()),
    answer: () => {
      const o = cur(),
        quotes = S.quotes.filter((q) => q.opp == o.id),
        tasks = S.tasks.filter((t) => t.opp == o.id),
        last = ((S.acts || {})[o.id] || [])[0],
        open = o.stage < 5 && !o.lost;
      return (
        aiP(
          `<b>${E(o.name)}</b> with ${E(o.account)} is worth ${M(o.amount)} and is ${o.lost ? 'Closed Lost' : 'in ' + ST[o.stage]}${open ? ` (${prob(o)}% likely)` : ''}. Owner: ${E(ownerLabel(o.owner))}.`
        ) +
        aiRow('Close date', '', fd(o.close) + (open ? ` · ${aiDue(o)}` : '')) +
        aiRow('Next step', '', o.next || 'Not set') +
        aiRow('Open tasks', tasks.map((t) => t.t).join(', '), String(tasks.length)) +
        quotes
          .slice(-3)
          .map((q) => aiRow(q.no, quoteStatusInfo(q).text, M(quoteTotal(q))))
          .join('') +
        aiP(last ? `Last activity: ${E(last.x)} (${ago(last.t)}).` : 'No activity recorded yet.')
      );
    },
  },
  {
    id: 'pipeline',
    icon: 'stacked_bar_chart',
    short: 'Pipeline',
    hint: () => aiN(aiOpen().length, 'deal'),
    words: /pipeline|forecast|stage|weighted|how many (open )?deals/gi,
    q: 'How is my pipeline doing?',
    answer: () => {
      const open = aiOpen();
      if (!open.length) return aiP('There are no open deals right now.');
      return (
        aiStats([
          [M(aiSum(open)), aiN(open.length, 'open deal')],
          [M(aiSum(open, (o) => (o.amount * prob(o)) / 100)), 'weighted by stage'],
        ]) +
        ST.slice(0, 5)
          .map((s, i) => [s, open.filter((o) => o.stage == i)])
          .filter(([, l]) => l.length)
          .map(([s, l]) => aiRow(s, aiN(l.length, 'deal'), M(aiSum(l))))
          .join('')
      );
    },
  },
  {
    id: 'attention',
    icon: 'notification_important',
    short: 'Needs attention',
    hint: () => aiN(aiSoon().length, 'deal'),
    words: /attention|risk|late\b|stuck|closing|close date|urgent|delay/gi,
    q: 'Which deals need attention?',
    answer: () => {
      const soon = aiSoon(),
        late = soon.filter((o) => days(o.close) < 0).length,
        noStep = aiOpen().filter((o) => !o.next).length;
      return (
        (soon.length
          ? aiStats([
              [late, 'past the close date'],
              [soon.length - late, 'closing within 7 days'],
            ])
          : aiP('No open deal is past its close date or closing within 7 days.')) +
        aiRows(soon, (o) => aiOppRow(o, aiDue(o))) +
        (noStep ? aiP(`${aiN(noStep, 'open deal')} without a next step.`) : '')
      );
    },
  },
  {
    id: 'today',
    icon: 'checklist',
    short: 'Today',
    hint: () => aiN(aiTasks().length, 'task'),
    words: /today|to.?do\b|task|priorit|next step|should i do/gi,
    q: 'What should I do today?',
    answer: () => {
      const late = aiOpen()
          .filter((o) => days(o.close) <= 0)
          .sort((a, b) => (a.close < b.close ? -1 : 1)),
        queue = aiMyQueue(),
        overdue = aiInvoices().filter((i) => invOverdueDays(i) > 0),
        tasks = aiTasks(),
        rows =
          (queue.length
            ? aiRow(
                'Review quotations',
                'Waiting for your approval',
                String(queue.length),
                `nav('approvals')`
              )
            : '') +
          (overdue.length
            ? aiRow(
                'Chase overdue invoices',
                `Balance ${M(aiSum(overdue, invBalance))}`,
                String(overdue.length),
                `S.invFilter='overdue';nav('invoices')`
              )
            : '') +
          aiRows(late, (o) => aiOppRow(o, aiDue(o)), 4) +
          aiRows(
            tasks,
            (t) => aiRow(t.t, 'Task', t.due, t.opp ? `nav('opp-detail',${Number(t.opp)})` : ''),
            5
          );
      return rows
        ? aiP('Start with these, most urgent first:') + rows
        : aiP('You are all caught up.');
    },
  },
  {
    id: 'biggest',
    icon: 'trophy',
    short: 'Biggest deals',
    hint: () => M(Math.max(0, ...aiOpen().map((o) => o.amount))),
    words: /big|largest|top (deal|\d)|highest|most valuable|high value/gi,
    q: 'What are the biggest open deals?',
    answer: () => {
      const l = aiOpen().sort((a, b) => b.amount - a.amount);
      return l.length
        ? aiP('Largest open deals by amount:') +
            l
              .slice(0, 5)
              .map((o) => aiOppRow(o))
              .join('')
        : aiP('There are no open deals right now.');
    },
  },
  {
    id: 'approvals',
    icon: 'approval',
    short: 'Approvals',
    hint: () => aiPending().length + ' waiting',
    words: /quot|approv|pending|discount/gi,
    q: 'Which quotes are waiting for approval?',
    answer: () => {
      const l = aiPending();
      return l.length
        ? aiStats([
            [l.length, 'waiting for approval'],
            [M(aiSum(l, quoteTotal)), 'total value'],
          ]) +
            aiRows(l, (q) =>
              aiRow(
                q.no,
                `${(S.opps.find((o) => o.id == q.opp) || {}).account || ''} · ${quoteStatusInfo(q).text} · ${quoteDiscount(q).toFixed(1)}% discount`,
                M(quoteTotal(q)),
                `openQuoteRecord('${E(q.no)}')`
              )
            )
        : aiP('No quotation is waiting for approval.');
    },
  },
  {
    id: 'invoices',
    icon: 'receipt_long',
    short: 'Invoices',
    hint: () => aiUnpaid().length + ' unpaid',
    words: /invoice|unpaid|payment|\bpaid|\bowe|\bdue\b|collect|balance|overdue|bill/gi,
    q: 'Which invoices are unpaid or overdue?',
    show: () => canSeeInvoices(),
    answer: () => {
      const l = aiUnpaid().sort((a, b) => invOverdueDays(b) - invOverdueDays(a)),
        od = l.filter((i) => invOverdueDays(i) > 0);
      return l.length
        ? aiStats([
            [M(aiSum(l, invBalance)), aiN(l.length, 'unpaid invoice')],
            [M(aiSum(od, invBalance)), od.length + ' overdue'],
          ]) +
            aiRows(l, (i) => {
              const d = invOverdueDays(i);
              return aiRow(
                i.invoiceNo,
                `${i.account} · ${d ? aiN(d, 'day') + ' overdue' : 'due ' + fd(invDueDate(i))}`,
                M(invBalance(i)),
                `openInvoice('${E(i.id)}')`
              );
            })
        : aiP('No invoice sent to a client is unpaid.');
    },
  },
  {
    id: 'reps',
    icon: 'groups',
    short: 'Top reps',
    hint: () => (aiReps()[0] ? aiReps()[0].u.name : ''),
    words: /\breps?\b|perform|team|\bwon\b|sales ?(person|people|man|men)|best seller/gi,
    q: 'Who are the top performing reps?',
    show: () => S.role !== 'rep',
    answer: () => {
      const l = aiReps();
      return l.length
        ? aiP('Active reps ranked by Closed Won value:') +
            aiRows(l, (r) => aiRow(r.u.name, `${r.won.length} won · ${r.open} open`, M(r.value)))
        : aiP('There are no active reps.');
    },
  },
  {
    id: 'leads',
    icon: 'person_search',
    short: 'Leads',
    hint: () => aiN(S.leads.length, 'lead'),
    words: /\bleads?\b|prospects?\b|enquir|inquir/gi,
    q: 'How are my leads doing?',
    answer: () => {
      const l = S.leads;
      return (
        aiStats([[l.length, l.length === 1 ? 'lead' : 'leads in total']]) +
        LEAD_STATUS.map((s) => [s, l.filter((x) => x[3] === s)])
          .filter(([, x]) => x.length)
          .map(([s, x]) =>
            aiRow(
              s,
              x
                .map((y) => y[0])
                .slice(0, 4)
                .join(', '),
              String(x.length),
              `nav('leads')`
            )
          )
          .join('')
      );
    },
  },
];
const aiQuestions = () => AI_QUESTIONS.filter((x) => !x.show || x.show());

// Typed text: the question with the most matching words wins; otherwise a fixed reply.
function aiReply(text) {
  if (/^\s*(hi|hii+|hello|hey|namaste|good (morning|afternoon|evening))\b[\s!.]*$/i.test(text))
    return aiP('Hello! Ask me about your deals, quotes, tasks or leads.');
  if (/^\s*(thanks|thank you|thank u|ok|okay|great)\b[\s!.]*$/i.test(text))
    return aiP('You are welcome! Anything else?');
  let best = null,
    top = 0;
  aiQuestions().forEach((x) => {
    const n = (text.match(x.words) || []).length;
    if (n > top) {
      best = x;
      top = n;
    }
  });
  return best ? best.answer() : aiP('Sorry, I do not have an answer for that. Try one of these.');
}
function aiSay(text, html, id) {
  const user = S.authUser;
  aiLog.push({ me: true, id, html: E(text) });
  aiBusy = true;
  aiAll = false;
  aiDraw();
  // a short pause so it feels like a chat
  setTimeout(() => {
    aiBusy = false;
    if (aiUser !== user) return; // signed out or switched user meanwhile
    aiLog.push({ html });
    aiDraw();
  }, 700);
}
function aiAsk(id) {
  const x = aiQuestions().find((q) => q.id === id);
  if (x && !aiBusy) aiSay(x.q, x.answer(), id);
}
function aiSubmit(e) {
  e.preventDefault();
  const input = e.target.elements.q,
    text = input.value.trim();
  if (!text || aiBusy) return;
  e.target.reset();
  aiSay(text, aiReply(text));
}

// ---------- panel ----------
// Before the first question the panel shows a greeting and every question with its live figure.
const aiHome = () => !aiLog.length && !aiBusy;
function aiDraw() {
  const p = document.getElementById('ai-panel');
  if (!p) return;
  const log = p.querySelector('.ai-log');
  p.classList.toggle('home', aiHome());
  if (aiHome()) {
    log.dataset.home = '';
    log.scrollTop = 0;
    return aiDrawQuestions();
  }
  delete log.dataset.home;
  log.innerHTML =
    aiLog.map((m) => `<div class="ai-msg${m.me ? ' me' : ''}">${m.html}</div>`).join('') +
    (aiBusy
      ? '<div class="ai-msg ai-wait" role="status" aria-label="Thinking"><i></i><i></i><i></i></div>'
      : '');
  // show the start of the newest answer, not its end
  const mine = log.querySelectorAll('.ai-msg.me'),
    lastMine = mine[mine.length - 1];
  aiDrawQuestions();
  log.scrollTop = lastMine ? lastMine.offsetTop - log.offsetTop - 14 : 0;
}
// Home: the full list. In a chat: three questions not asked yet, or all of them.
function aiDrawQuestions() {
  const p = document.getElementById('ai-panel');
  if (!p) return;
  const put = (el, html) => {
      if (el.dataset.html !== html) el.innerHTML = el.dataset.html = html;
    },
    log = p.querySelector('.ai-log'),
    box = p.querySelector('.ai-ask'),
    list = aiQuestions();
  if (aiHome()) {
    const html = list
      .map(
        (x) =>
          `<button type="button" class="ai-q" onclick="aiAsk('${x.id}')"><span class="ms">${x.icon}</span><span>${E(x.q)}</span><b>${E(x.hint())}</b></button>`
      )
      .join('');
    if (log.dataset.home !== html) log.innerHTML = log.dataset.home = html;
    return put(box, '');
  }
  const asked = aiLog.map((m) => m.id),
    fresh = list.filter((x) => !asked.includes(x.id)),
    next = aiAll ? list : (fresh.length ? fresh : list).slice(0, 3);
  put(
    box,
    next
      .map(
        (x) =>
          `<button type="button" title="${E(x.q)}" onclick="aiAsk('${x.id}')"><span class="ms">${x.icon}</span>${E(x.short)}</button>`
      )
      .join('') +
      (list.length > 3
        ? `<button type="button" class="more" aria-expanded="${aiAll}" onclick="aiAll=!aiAll;aiDrawQuestions()">${aiAll ? 'Show fewer' : 'All questions'}</button>`
        : '')
  );
}
function aiReset() {
  if (aiBusy) return;
  aiLog = [];
  aiAll = false;
  aiDraw();
  if (innerWidth > 640) document.querySelector('#ai-panel input').focus();
}
function closeAssistant() {
  const p = document.getElementById('ai-panel');
  if (!p) return;
  p.remove();
  const b = document.getElementById('ai-btn');
  if (b) {
    b.setAttribute('aria-expanded', 'false');
    b.focus({ preventScroll: true });
  }
}
function toggleAssistant() {
  if (document.getElementById('ai-panel')) return closeAssistant();
  if (!S.authUser) return;
  closePanels();
  if (aiUser !== S.authUser) {
    aiUser = S.authUser;
    aiLog = [];
  }
  const p = document.createElement('aside');
  p.id = 'ai-panel';
  p.className = 'no-print';
  p.setAttribute('aria-label', 'AI assistant');
  const hour = new Date().getHours();
  p.innerHTML = `<div class="ai-head"><div class="ai-bar"><span class="ms">auto_awesome</span><b>AI assistant</b><button type="button" class="ai-new" title="Start again" aria-label="Start again" onclick="aiReset()"><span class="ms">edit_square</span></button><button type="button" title="Close" aria-label="Close assistant" onclick="closeAssistant()"><span class="ms">close</span></button></div><div class="ai-hello"><h2>Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${E(roleNow().name.split(' ')[0])}</h2><p>Here is where your sales stand. Pick one to see more.</p></div></div><div class="ai-log" aria-live="polite"></div><div class="ai-ask"></div><form class="ai-form" onsubmit="aiSubmit(event)"><input name="q" maxlength="300" required autocomplete="off" aria-label="Type your question" placeholder="Ask about deals, quotes, leads…"><button title="Send" aria-label="Send"><span class="ms">arrow_upward</span></button></form><p class="ai-note">Answers come from your CRM data.<span> Ctrl + J opens and closes this.</span></p>`;
  document.body.appendChild(p);
  document.getElementById('ai-btn')?.setAttribute('aria-expanded', 'true');
  aiDraw();
  if (innerWidth > 640) p.querySelector('input').focus(); // on a phone this would pop up the keyboard
}
// Opening a record from an answer: on a phone the panel covers the page, so close it.
function aiGo() {
  if (innerWidth <= 640) closeAssistant();
}
// Ctrl+J (Cmd+J on a Mac) opens and closes the assistant.
addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && String(e.key).toLowerCase() === 'j') {
    if (!S.authUser || clientRoute()) return;
    e.preventDefault(); // otherwise the browser opens its downloads page
    if (!e.repeat && !$('#modal').innerHTML.trim()) toggleAssistant();
    return;
  }
  if (e.key === 'Escape' && !e.defaultPrevented) closeAssistant();
});

// Closes the panel on sign-out and client pages, and refreshes the questions for the current page.
function syncAssistant() {
  if (!S.authUser || aiUser !== S.authUser || clientRoute()) {
    document.getElementById('ai-panel')?.remove();
    aiLog = [];
    aiUser = null;
  } else aiDrawQuestions();
}
const renderBeforeAssistant = render;
render = function () {
  const r = renderBeforeAssistant.apply(this, arguments);
  syncAssistant();
  return r;
};
addEventListener('hashchange', () => setTimeout(syncAssistant, 0));

// This is the last file, so everything is loaded now: draw the page for the first time. Drawing earlier would use
// parts that are not loaded yet. Client links draw their own page (applyCustomerRoute, applyPaymentRoute).
save();
if (!clientRoute()) render();
