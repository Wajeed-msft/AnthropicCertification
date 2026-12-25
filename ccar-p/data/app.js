const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const app = $('#app');

const ALL = {};
for (const set of ['D','A','B']) QB[set].forEach((q, i) => {
  const [d, stem, good, bad, why] = q;
  ALL[set + i] = {id:set + i, d, stem, opts:good.concat(bad), k:good.length, why};
});
const domain = d => LESSONS.find(l => l.d === d);
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const idsOf = set => Object.keys(ALL).filter(id => id[0] === set);
const diagIds = () => LESSONS.flatMap(l => idsOf('D').filter(id => ALL[id].d === l.d).slice(0, 3));
const isRight = (id, picks) => { const q = ALL[id]; return (picks || []).length === q.k && picks.every(p => p < q.k); };

function start(label, mode, ids, minutes) {
  if (!ids.length) return;
  if (S.session && !S.session.submitted && Object.keys(S.session.ans).length &&
      !confirm('You have an unfinished "' + S.session.label + '". Discard it?')) return;
  const orders = {};
  ids.forEach(id => orders[id] = shuffle(ALL[id].opts.map((_, i) => i)));
  S.session = {label, mode, ids, orders, ans:{}, checked:{}, flags:{}, cur:0, ends:minutes ? Date.now() + minutes * 60000 : null, submitted:false, filter:'wrong'};
  save();
  if (location.hash === '#quiz') route(); else location.hash = '#quiz';
}

function record(s) {
  const byD = {}; let c = 0;
  const done = s.ids.filter(id => s.mode === 'exam' || s.checked[id]);
  done.forEach(id => {
    const ok = isRight(id, s.ans[id]), d = ALL[id].d;
    byD[d] = byD[d] || [0, 0]; byD[d][1]++;
    if (ok) { c++; byD[d][0]++; delete S.missed[id]; } else S.missed[id] = 1;
  });
  if (done.length) S.history.push({when:Date.now(), label:s.label, correct:c, total:done.length, byD});
}

function submit(force) {
  const s = S.session;
  if (!s || s.submitted) return;
  if (!force && s.mode === 'exam') {
    const left = s.ids.filter(id => !(s.ans[id] || []).length).length;
    if (!confirm(left ? left + ' unanswered. Submit anyway?' : 'Submit the exam?')) return;
  }
  s.submitted = true; record(s); save(); route(); window.scrollTo(0, 0);
}

const pct = (c, t) => t ? Math.round(100 * c / t) : 0;
const bar = p => `<div class="bar"><i style="width:${p}%"></i></div>`;
const ring = p => `<div class="ring" style="--p:${p}"><span>${p}%</span></div>`;

function breakdown(byD) {
  return Object.keys(byD).sort().map(d => {
    const [c, t] = byD[d], p = pct(c, t);
    return `<a class="score-row" href="#learn/${d}"><span class="head"><span>${d}. ${domain(+d).name}</span><b>${p}%</b></span>${bar(p)}<small class="muted">${c} of ${t} correct</small></a>`;
  }).join('');
}

function domainTotals() {
  const tot = {};
  S.history.forEach(h => Object.entries(h.byD).forEach(([d, [c, t]]) => { tot[d] = tot[d] || [0, 0]; tot[d][0] += c; tot[d][1] += t; }));
  return tot;
}

function questionHTML(id, s, reveal, index) {
  const q = ALL[id], picks = s.ans[id] || [];
  return `<div class="muted">Question ${index + 1} of ${s.ids.length} · ${domain(q.d).name}</div>
  <p class="stem">${esc(q.stem)}${q.k > 1 ? ' <span class="badge">Select ' + q.k + '</span>' : ''}</p>` +
  s.orders[id].map((o, n) => {
    const sel = picks.includes(o);
    let cls = sel ? ' sel' : '', mark = '';
    if (reveal) {
      if (o < q.k) { cls += ' good'; mark = ' ✓'; } else if (sel) { cls += ' bad'; mark = ' ✗'; }
    }
    return `<div class="opt${cls}" role="button" tabindex="0" aria-pressed="${sel}" data-q="${id}" data-o="${o}"><span class="key">${'ABCDE'[n]}</span><span>${esc(q.opts[o])}${mark}</span></div>`;
  }).join('') + (reveal ? `<div class="why"><b>${isRight(id, picks) ? '<span class="ok">Correct.</span>' : '<span class="no">Not correct.</span>'}</b> ${esc(q.why)}</div>` : '');
}

function pick(id, o) {
  const s = S.session, q = ALL[id];
  if (s.submitted || s.checked[id]) return;
  let p = s.ans[id] || [];
  if (q.k === 1) p = [o];
  else if (p.includes(o)) p = p.filter(x => x !== o);
  else if (p.length < q.k) p = p.concat(o);
  s.ans[id] = p; save(); route();
}

function quizView() {
  const s = S.session;
  if (!s) { location.hash = '#practice'; return; }
  if (s.submitted) return resultsView();
  const id = s.ids[s.cur], exam = s.mode === 'exam', checked = !!s.checked[id];
  const last = s.cur === s.ids.length - 1;
  const answered = s.ids.filter(x => (s.ans[x] || []).length).length;
  app.innerHTML = `<div class="qtop"><h1>${esc(s.label)}</h1></div>
  <div class="qbar">${bar(pct(s.cur + 1, s.ids.length))}</div>
  <div class="card">${questionHTML(id, s, !exam && checked, s.cur)}</div>
  <div class="actions">
    <button id="prev" ${s.cur === 0 ? 'disabled' : ''}>Back</button>
    ${exam ? `<button id="flag" class="${s.flags[id] ? 'on' : ''}">${s.flags[id] ? 'Flagged' : 'Flag'}</button>` : ''}
    ${!exam && !checked ? `<button class="pri" id="check" ${(s.ans[id] || []).length === ALL[id].k ? '' : 'disabled'}>Check</button>` : ''}
    ${!last ? `<button class="${exam || checked ? 'pri' : ''}" id="next">Next</button>` : ''}
    <button id="finish" class="end">${exam ? 'Submit' : 'Finish'}</button>
  </div>
  <details class="card navq" ${s.gridOpen ? 'open' : ''}><summary>All questions <span class="muted">${answered}/${s.ids.length} answered</span></summary>
  <div class="body"><div class="grid">${s.ids.map((x, i) => `<button data-go="${i}" class="${i === s.cur ? 'cur' : (s.ans[x] || []).length ? 'ans' : ''} ${s.flags[x] ? 'flag' : ''}">${i + 1}</button>`).join('')}</div></div></details>`;
  const go = i => { s.cur = i; save(); route(); window.scrollTo(0, 0); };
  $('#prev').onclick = () => go(s.cur - 1);
  if ($('#next')) $('#next').onclick = () => go(s.cur + 1);
  if ($('#check')) $('#check').onclick = () => { s.checked[id] = true; save(); route(); $('.why').scrollIntoView({block:'nearest'}); };
  if ($('#flag')) $('#flag').onclick = () => { s.flags[id] = !s.flags[id]; save(); route(); };
  $('#finish').onclick = () => submit(false);
  $('.navq').ontoggle = e => { s.gridOpen = e.target.open; };
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
}

function resultsView() {
  const s = S.session, exam = s.mode === 'exam';
  const done = s.ids.filter(id => exam || s.checked[id]);
  const byD = {}; let c = 0;
  done.forEach(id => { const d = ALL[id].d; byD[d] = byD[d] || [0, 0]; byD[d][1]++; if (isRight(id, s.ans[id])) { c++; byD[d][0]++; } });
  const p = done.length ? Math.round(100 * c / done.length) : 0;
  const verdict = p >= 80 ? '<span class="ok">On track.</span>' : p >= 70 ? '<b>Borderline. Work on the weakest domains.</b>' : '<span class="no">Not yet. Reread the weak lessons, then redo missed questions.</span>';
  const show = done.filter(id => s.filter === 'all' || (s.filter === 'flag' ? s.flags[id] : !isRight(id, s.ans[id])));
  app.innerHTML = `<div class="card hero">${ring(p)}<div class="grow"><h1>${esc(s.label)}</h1><div>${c} of ${done.length} correct</div>${exam ? `<p>${verdict}</p>` : ''}</div></div>
  <div class="card"><h2>By domain</h2>${breakdown(byD)}${exam ? '<p class="muted">80% is my readiness bar. The real exam uses a scaled score (pass 720/1000), which this cannot reproduce.</p>' : ''}</div>
  <div class="row">${[['wrong', 'Wrong answers'], ['flag', 'Flagged'], ['all', 'All']].map(([f, t]) => `<button data-f="${f}" class="${s.filter === f ? 'on' : ''}">${t}</button>`).join('')}<a class="btn pri" href="#plan">Back to plan</a></div>
  <p class="muted">Showing ${show.length} questions.</p>
  ${show.map(id => `<div class="card">${questionHTML(id, s, true, s.ids.indexOf(id))}</div>`).join('')}`;
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { s.filter = b.dataset.f; save(); route(); });
}

function tick() {
  const s = S.session, el = $('#timer'), running = !!(me() && s && !s.submitted && s.ends);
  el.hidden = !running;
  if (!running) return;
  const left = Math.max(0, Math.round((s.ends - Date.now()) / 1000));
  el.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left';
  el.classList.toggle('low', left < 600);
  if (!left) submit(true);
}
setInterval(tick, 1000);

function planView() {
  const all = PLAN.flatMap(d => d.tasks), k = all.filter(([id]) => S.done[id]).length;
  const next = all.find(([id]) => !S.done[id]);
  app.innerHTML = `<div class="dash"><div class="card hero">${ring(pct(k, all.length))}<div class="grow"><h1>Hi ${esc(me().name.split(' ')[0])}</h1><div class="muted">${k} of ${all.length} tasks done</div></div></div>
  ${next ? `<div class="card"><span class="badge">Next up</span><h2 style="margin-top:8px">${next[1]}</h2><div class="row"><a class="btn pri" href="${next[2]}">Start</a><span class="muted">${next[3]}</span></div></div>` : '<div class="card"><p class="ok">Everything is done. Good luck!</p></div>'}</div>
  <p class="muted">10 days at about 2 hours a day. Less time? Do domains 3, 1, 4, 5 (72% of the exam) and Mock A first.</p>` +
  PLAN.map(d => {
    const done = d.tasks.filter(([id]) => S.done[id]).length;
    return `<div class="card day"><div class="head"><h2>${d.day}</h2><span class="badge">${done}/${d.tasks.length}</span></div><div class="muted">${d.time}</div>${bar(pct(done, d.tasks.length))}` + d.tasks.map(([id, t, h, m]) =>
      `<div class="task ${S.done[id] ? 'done' : ''}"><input type="checkbox" data-t="${id}" ${S.done[id] ? 'checked' : ''} aria-label="Mark done"><a href="${h}">${t}</a><span class="t muted">${m}</span></div>`).join('') + '</div>';
  }).join('');
  app.querySelectorAll('[data-t]').forEach(b => b.onchange = () => { S.done[b.dataset.t] = b.checked; save(); route(); });
}

const VIDEO_ID = 'coG_hBRtq8I';
const VID = 'https://www.youtube.com/watch?v=' + VIDEO_ID;
const vlink = (t, label) => `<a href="${VID}&t=${t}s" target="_blank" rel="noopener">${label}</a>`;
const secs = t => t.trim().split(':').reduce((a, x) => a * 60 + +x, 0);

function videoHTML(l) {
  const to = secs(l.range.split('–')[1]), mins = Math.round((to - l.from) / 60);
  // YouTube refuses to play inside a page opened straight from disk, so offer only the link there
  const player = location.protocol === 'file:'
    ? `<p><a class="btn" href="${VID}&t=${l.from}s" target="_blank" rel="noopener">▶ Watch on YouTube</a></p>`
    : `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${VIDEO_ID}?start=${l.from}&end=${to}&rel=0&playsinline=1" title="Course video: ${esc(l.name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
  return `<div class="card">${player}<p class="muted">Chapter ${l.range}: ${mins} min, about ${Math.round(mins / 1.5)} at 1.5× speed. Video by sthithapragna. ${vlink(l.from, 'Open on YouTube')}</p></div>`;
}

const ORDER = [3,1,4,5,2,7,6];
const step = (n, title, extra = '') => `<div class="step"><i>${n}</i><h2>${title}</h2>${extra}</div>`;

function learnView(d) {
  if (!d) {
    const tot = domainTotals();
    app.innerHTML = '<h1>Learn</h1><p class="muted">Ordered by exam weight.</p><div class="cards">' + ORDER.map(n => {
      const l = domain(n), p = tot[n] ? pct(...tot[n]) : null;
      return `<a class="card tile" href="#learn/${n}"><div class="head"><span class="muted">Domain ${n}</span><span class="badge">${l.w}%</span></div><h2>${l.name}</h2><div class="muted">${l.topics.length} topics · ${p === null ? 'not practised yet' : 'accuracy ' + p + '%'}</div>${bar(p || 0)}</a>`;
    }).join('') + `</div><div class="card"><h2>Videos</h2><p>${vlink(0, '10-hour full course')} (recorded before the latest exam guide: its domain weights differ, trust the ones here). Play at 1.5×.</p>
    <p><a href="https://www.youtube.com/playlist?list=PLJgSL3K2FI0g" target="_blank" rel="noopener">Short episode series</a> (optional) · <a href="https://anthropic-partners.skilljar.com/path/claude-architect" target="_blank" rel="noopener">Anthropic's free Architect path</a></p></div>`;
    return;
  }
  const l = domain(+d);
  if (!l) return learnView();
  const following = domain(ORDER[ORDER.indexOf(l.d) + 1]);
  app.innerHTML = `<a class="back" href="#learn">← All domains</a>
  <h1>${l.name}</h1><span class="badge">Domain ${l.d} · ${l.w}% of the exam</span>
  ${step(1, 'Watch')}${videoHTML(l)}
  ${step(2, 'Read', '<button id="expand">Expand all</button>')}` +
  l.topics.map((t, i) => `<details class="topic" ${i ? '' : 'open'}><summary>${t.t}</summary><div class="body"><ul>${t.r.map(r => `<li>${r}</li>`).join('')}</ul><div class="trap"><b>Wrong-answer trap:</b> ${t.x}</div></div></details>`).join('') +
  `${step(3, 'Try it and quiz yourself')}<div class="card"><div class="row" style="margin-top:0"><button class="pri" id="drill">Drill this domain</button><a class="btn" href="#labs">Labs</a>${following ? `<a class="btn" href="#learn/${following.d}">Next: ${following.name} →</a>` : ''}</div></div>`;
  $('#drill').onclick = () => start('Drill: ' + l.name, 'practice', idsOf('D').filter(id => ALL[id].d === l.d));
  $('#expand').onclick = e => {
    const topics = [...app.querySelectorAll('.topic')], open = topics.some(t => !t.open);
    topics.forEach(t => t.open = open);
    e.target.textContent = open ? 'Collapse all' : 'Expand all';
  };
}

function practiceView() {
  const missed = Object.keys(S.missed).filter(id => ALL[id]);
  app.innerHTML = `<h1>Practice</h1><p class="muted">Instant feedback with the reason.</p>
  ${resumeHTML()}
  <div class="cards"><div class="card"><h2>Diagnostic</h2><div class="muted">21 questions, 3 per domain.</div><button class="pri" id="diag">Start diagnostic</button></div>
  <div class="card"><h2>Missed questions</h2><div class="muted">${missed.length} to redo.</div><button id="miss" ${missed.length ? '' : 'disabled'}>Redo missed</button></div></div>
  <h2>Domain drills</h2><div class="cards">${ORDER.map(n => { const l = domain(n); return `<button class="drill" data-d="${l.d}"><span>${l.name}</span><span class="badge">${l.w}%</span></button>`; }).join('')}</div>`;
  $('#diag').onclick = () => start('Diagnostic', 'practice', diagIds());
  $('#miss').onclick = () => start('Missed questions', 'practice', shuffle(missed));
  app.querySelectorAll('[data-d]').forEach(b => b.onclick = () => start('Drill: ' + domain(+b.dataset.d).name, 'practice', idsOf('D').filter(id => ALL[id].d === +b.dataset.d)));
}

const resumeHTML = () => S.session ? `<div class="card head"><div class="grow"><b>${esc(S.session.label)}</b><div class="muted">${S.session.submitted ? 'Finished' : 'In progress'}</div></div><a class="btn pri" href="#quiz">${S.session.submitted ? 'Results' : 'Resume'}</a></div>` : '';

function mockView() {
  const mine = userStats(me());
  app.innerHTML = `<h1>Mock exams</h1>
  <p class="muted">70 questions, 120 minutes, weighted like the blueprint. No feedback until you submit. Never leave a blank.</p>
  ${resumeHTML()}
  <div class="cards">${[['A', 'Day 7', mine.mockA], ['B', 'Day 9', mine.mockB]].map(([m, day, best]) =>
    `<div class="card"><div class="head"><h2>Mock ${m}</h2><span class="badge">${day}</span></div><div class="muted">Best score: ${best}</div><button class="pri" data-m="${m}">Start Mock ${m}</button></div>`).join('')}</div>
  <p class="muted">These are original practice questions, not real exam items.</p>`;
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => start('Mock ' + b.dataset.m, 'exam', shuffle(idsOf(b.dataset.m)), 120));
}

function progressView() {
  const tot = domainTotals(), mine = userStats(me());
  app.innerHTML = `<h1>Progress</h1>
  <div class="stats"><div class="card"><b>${mine.answered}</b><span class="muted">answered</span></div><div class="card"><b>${mine.accuracy}</b><span class="muted">accuracy</span></div><div class="card"><b>${mine.tasks}</b><span class="muted">tasks done</span></div></div>
  <div class="card"><h2>Accuracy by domain</h2>${Object.keys(tot).length ? breakdown(tot) : '<p class="muted">Nothing yet. Start with the diagnostic.</p>'}</div>
  <div class="card"><h2>Attempts</h2>${S.history.length ? '' : '<p class="muted">No finished attempts yet.</p>'}<div class="tw" ${S.history.length ? '' : 'hidden'}><table><tr><th>When</th><th>What</th><th>Score</th></tr>${S.history.slice().reverse().map(h => `<tr><td>${new Date(h.when).toLocaleString()}</td><td>${esc(h.label)}</td><td>${h.correct}/${h.total} (${pct(h.correct, h.total)}%)</td></tr>`).join('')}</table></div>
  <div class="row">${S.session && S.session.submitted ? '<a class="btn pri" href="#quiz">Review last attempt</a>' : ''}<button id="report">Download my report (CSV)</button><button id="reset">Reset my progress</button><button id="forget">Remove me from this device</button></div></div>` + usersHTML();
  $('#report').onclick = downloadReport;
  $('#reset').onclick = () => { if (confirm('Erase your progress?')) { S = blank(); save(); route(); } };
  $('#forget').onclick = () => { if (confirm('Delete your name, email and progress from this browser?')) { delete DB.users[DB.current]; signOut(); } };
}

function cheatView() {
  app.innerHTML = `<h1>Cheat sheet</h1>
  <div class="card"><h2>How to answer</h2><ol>
  <li>Find the <b>binding constraint</b> first: residency, compliance, latency, cost, "must".</li>
  <li>Pick the <b>simplest</b> option that meets every stated constraint.</li>
  <li>Irreversible or high-stakes: a <b>deterministic</b> control.</li>
  <li>Measure or read the trace before changing the model.</li>
  <li>Read how many answers to select. 100 seconds per question; flag and move on; leave no blanks.</li></ol>
  <h3>Usually wrong</h3><ul><li>A prompt instruction used as security or access control</li><li>Approval triggered by the model's own confidence</li><li>"No trade-off is required"</li><li>A bigger model to fix retrieval, tooling or permissions</li><li>Retrying side effects without an idempotency key</li><li>ZDR offered for residency or HIPAA</li><li>Approve everything, or approve nothing</li></ul></div>
  <div class="card"><h2>Confusion pairs</h2><table><tr><th>Pair</th><th>The deciding detail</th></tr>
  <tr><td>ZDR / residency / HIPAA</td><td>How long kept / where processed / PHI with BAA</td></tr>
  <tr><td>Full context + cache / RAG / agentic search</td><td>Small stable / large static / live, multi-hop</td></tr>
  <tr><td>Compaction / context editing / memory</td><td>Summarise / delete by rule / persist across sessions</td></tr>
  <tr><td>Skill / MCP / subagent / plugin</td><td>Know-how / access to systems / separate context / packaging</td></tr>
  <tr><td>Direct API / MCP / agent-to-agent</td><td>One caller / many callers / delegate to another agent</td></tr>
  <tr><td>Workflow / agent</td><td>Known steps / unknown steps</td></tr>
  <tr><td>CLAUDE.md / permission rule / hook</td><td>Guidance / enforced allow or deny / enforced custom logic</td></tr>
  <tr><td>dontAsk / auto / bypass</td><td>Deny unlisted / classifier checks / no checks</td></tr>
  <tr><td>Backoff / idempotency</td><td>Handles rate limits / prevents duplicate effects</td></tr></table></div>
  <div class="card"><h2>Numbers worth knowing</h2><ul>
  <li>Cache: write 1.25× (5 min), 2× (1 h); read about 0.1×; 4 breakpoints; 20-block lookback; tools → system → messages</li>
  <li>Batch: 50% off, up to 24 h, match by custom_id, not ZDR eligible</li>
  <li>429 rate limit (retry-after) · 529 overloaded · 400/401/403 fix, don't retry</li>
  <li>Skills: name + description always (~100 tokens), SKILL.md on trigger (&lt;5k), resources on demand</li>
  <li>Models get at least 60 days notice before retirement</li>
  <li>Rules deny → ask → allow · settings managed > CLI > local > project > user · hook blocks with exit 2</li></ul></div>
  <div class="card"><h2>Videos for the last days</h2><p>${vlink(29368, 'Confusion Pairs')} · ${vlink(30322, 'What Changed Since the Guide')} · ${vlink(31103, 'How questions are written')}</p></div>
  <div class="card"><h2>Exam logistics</h2><ul>
  <li>Government photo ID; the name must match your registration exactly.</li>
  <li>Online (OnVUE): run the <a href="https://system-test.onvue.com/system_test?customer=pearson_vue&clientcode=ANTHROPIC&locale=en_US" target="_blank" rel="noopener">system test</a> <b>well before exam day</b>, on the same machine and network you will use.</li>
  <li><b>Not allowed: VPN, corporate network, shared network or virtual machine.</b> Use a personal connection.</li>
  <li>Needs Windows 10 or macOS 14 or later, webcam, microphone, speakers, 6 Mbps down and 2 Mbps up.</li>
  <li>Clear desk, one screen only, no phone, watch or headphones. Restart the computer beforehand.</li>
  <li>OnVUE can be rescheduled up to 1 hour before; test centre up to 48 hours before. A retake needs a 14-day wait.</li></ul>
  <p><a href="https://www.pearsonvue.com/us/en/anthropic/onvue.html" target="_blank" rel="noopener">OnVUE information and system test</a> · <a href="https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946420/Claude_Certified_Architect_-_Professional_Exam_Guide_Updated_Dec_7.pdf" target="_blank" rel="noopener">Official exam guide</a> (read its 3 sample questions)</p></div>`;
}

function route() {
  $('#nav').hidden = !me();
  $('#who').innerHTML = me() ? `<button id="switch" class="user" title="Switch user" aria-label="Switch user, signed in as ${esc(me().name)}"><span class="avatar">${esc([...me().name][0].toUpperCase())}</span><span class="uname">${esc(me().name)}</span>⇄</button>` : '';
  if (!me()) { tick(); return loginView(); }
  $('#switch').onclick = signOut;
  const [page, arg] = (location.hash.slice(1) || 'plan').split('/');
  if (page === 'diag') { history.replaceState(null, '', '#practice'); route(); start('Diagnostic', 'practice', diagIds()); return; }
  const views = {plan:planView, learn:() => learnView(arg), labs:() => labsView(), practice:practiceView, mock:mockView, quiz:quizView, cheat:cheatView, progress:progressView};
  (views[page] || planView)();
  tick();
  const tab = page === 'quiz' ? (S.session && S.session.mode === 'exam' ? 'mock' : 'practice') : page;
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + tab));
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
app.addEventListener('click', e => { const o = e.target.closest('.opt'); if (o) pick(o.dataset.q, +o.dataset.o); });
app.addEventListener('keydown', e => { const o = e.target.closest('.opt'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(o.dataset.q, +o.dataset.o); } });
