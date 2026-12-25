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

function breakdown(byD) {
  return '<table><tr><th>Domain</th><th>Score</th><th></th></tr>' + Object.keys(byD).sort().map(d => {
    const [c, t] = byD[d], p = Math.round(100 * c / t);
    return `<tr><td><a href="#learn/${d}">${d}. ${domain(+d).name}</a></td><td>${c}/${t} (${p}%)</td><td><div class="bar"><i style="width:${p}%"></i></div></td></tr>`;
  }).join('') + '</table>';
}

function questionHTML(id, s, reveal, index) {
  const q = ALL[id], picks = s.ans[id] || [];
  return `<div class="muted">Question ${index + 1} of ${s.ids.length} · ${domain(q.d).name}</div>
  <p><b>${esc(q.stem)}</b>${q.k > 1 ? ' <i>(Select ' + q.k + ')</i>' : ''}</p>` +
  s.orders[id].map((o, n) => {
    const sel = picks.includes(o);
    let cls = sel ? ' sel' : '', mark = '';
    if (reveal) {
      if (o < q.k) { cls += ' good'; mark = ' ✓'; } else if (sel) { cls += ' bad'; mark = ' ✗'; }
    }
    return `<div class="opt${cls}" role="button" tabindex="0" data-q="${id}" data-o="${o}"><b>${'ABCDE'[n]}</b><span>${esc(q.opts[o])}${mark}</span></div>`;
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
  app.innerHTML = `<h1>${esc(s.label)} ${s.ends ? '<span id="timer" class="muted"></span>' : ''}</h1>
  <div class="card">${questionHTML(id, s, !exam && checked, s.cur)}
  <div class="row">
    <button id="prev" ${s.cur === 0 ? 'disabled' : ''}>Previous</button>
    ${!exam && !checked ? `<button class="pri" id="check" ${(s.ans[id] || []).length === ALL[id].k ? '' : 'disabled'}>Check answer</button>` : ''}
    ${!last ? `<button class="${exam || checked ? 'pri' : ''}" id="next">Next</button>` : ''}
    ${exam ? `<button id="flag">${s.flags[id] ? 'Unflag' : 'Flag for review'}</button>` : ''}
    <button id="finish">${exam ? 'Submit exam' : 'Finish'}</button>
  </div>
  <div class="grid">${s.ids.map((x, i) => `<button data-go="${i}" class="${i === s.cur ? 'cur' : (s.ans[x] || []).length ? 'ans' : ''} ${s.flags[x] ? 'flag' : ''}">${i + 1}</button>`).join('')}</div></div>`;
  const go = i => { s.cur = i; save(); route(); };
  $('#prev').onclick = () => go(s.cur - 1);
  if ($('#next')) $('#next').onclick = () => go(s.cur + 1);
  if ($('#check')) $('#check').onclick = () => { s.checked[id] = true; save(); route(); };
  if ($('#flag')) $('#flag').onclick = () => { s.flags[id] = !s.flags[id]; save(); route(); };
  $('#finish').onclick = () => submit(false);
  app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
  tick();
}

function resultsView() {
  const s = S.session, exam = s.mode === 'exam';
  const done = s.ids.filter(id => exam || s.checked[id]);
  const byD = {}; let c = 0;
  done.forEach(id => { const d = ALL[id].d; byD[d] = byD[d] || [0, 0]; byD[d][1]++; if (isRight(id, s.ans[id])) { c++; byD[d][0]++; } });
  const p = done.length ? Math.round(100 * c / done.length) : 0;
  const verdict = p >= 80 ? '<span class="ok">On track.</span>' : p >= 70 ? '<b>Borderline. Work on the weakest domains.</b>' : '<span class="no">Not yet. Reread the weak lessons, then redo missed questions.</span>';
  const show = done.filter(id => s.filter === 'all' || (s.filter === 'flag' ? s.flags[id] : !isRight(id, s.ans[id])));
  app.innerHTML = `<h1>${esc(s.label)}: ${c}/${done.length} (${p}%)</h1>
  <div class="card">${exam ? verdict + ' <div class="muted">80% is my readiness bar. The real exam uses a scaled score (pass 720/1000), which this cannot reproduce.</div>' : ''}${breakdown(byD)}</div>
  <div class="row"><button data-f="wrong">Wrong answers</button><button data-f="flag">Flagged</button><button data-f="all">All</button><a class="btn pri" href="#plan">Back to plan</a></div>
  <p class="muted">Showing ${show.length} questions.</p>
  ${show.map(id => `<div class="card">${questionHTML(id, s, true, s.ids.indexOf(id))}</div>`).join('')}`;
  app.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { s.filter = b.dataset.f; save(); route(); });
}

function tick() {
  const s = S.session, el = $('#timer');
  if (!s || s.submitted || !s.ends) return;
  const left = Math.max(0, Math.round((s.ends - Date.now()) / 1000));
  if (el) el.textContent = ' · ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') + ' left';
  if (!left) submit(true);
}
setInterval(tick, 1000);

function planView() {
  const n = PLAN.reduce((a, d) => a + d.tasks.length, 0), k = Object.values(S.done).filter(Boolean).length;
  app.innerHTML = `<h1>3-day plan <span class="muted">${k}/${n} done</span></h1>
  <p class="muted">Follow top to bottom. Short on time? Do domains 3, 1, 4, 5 (72% of the exam) and Mock A first.</p>` +
  PLAN.map(d => `<div class="card"><h2>${d.day} <span class="muted">· ${d.time}</span></h2>` + d.tasks.map(([id, t, h, m]) =>
    `<div class="task ${S.done[id] ? 'done' : ''}"><input type="checkbox" data-t="${id}" ${S.done[id] ? 'checked' : ''} aria-label="Done"><a href="${h}">${t}</a><span class="t muted">${m}</span></div>`).join('') + '</div>').join('');
  app.querySelectorAll('[data-t]').forEach(b => b.onchange = () => { S.done[b.dataset.t] = b.checked; save(); route(); });
}

const VID = 'https://www.youtube.com/watch?v=coG_hBRtq8I';
const vlink = (t, label) => `<a href="${VID}&t=${t}s" target="_blank" rel="noopener">${label}</a>`;

function learnView(d) {
  if (!d) {
    app.innerHTML = '<h1>Learn</h1>' + [3,1,4,5,2,7,6].map(n => { const l = domain(n); return `<div class="card"><h2><a href="#learn/${n}">Domain ${n}: ${l.name}</a> <span class="muted">${l.w}%</span></h2><div class="muted">${l.topics.map(t => t.t).join(' · ')}</div></div>`; }).join('') +
    `<div class="card"><h2>Videos</h2><p>${vlink(0, '10-hour full course')} (verified Oct 2026, so older than the 7 Dec exam guide: its domain weights differ, trust the ones here). Play at 1.5×.</p>
    <p><a href="https://www.youtube.com/playlist?list=PLJgSL3K2FI0g" target="_blank" rel="noopener">Short episode series</a> (optional) · <a href="https://anthropic-partners.skilljar.com/path/claude-architect" target="_blank" rel="noopener">Anthropic's free Architect path</a></p></div>`;
    return;
  }
  const l = domain(+d);
  if (!l) return learnView();
  app.innerHTML = `<h1>Domain ${l.d}: ${l.name} <span class="muted">${l.w}%</span></h1>
  <div class="card"><h2>1. Watch</h2>${vlink(l.from, 'Course chapter ' + l.range)}</div>
  <h2>2. Read</h2>` + l.topics.map(t => `<div class="card"><h3>${t.t}</h3><ul>${t.r.map(r => `<li>${r}</li>`).join('')}</ul><div class="trap"><b>Wrong-answer trap:</b> ${t.x}</div></div>`).join('') +
  `<div class="card"><h2>3. Try and 4. Quiz</h2><div class="row"><a class="btn" href="#labs">Labs</a><button class="pri" id="drill">Drill this domain</button></div></div>`;
  $('#drill').onclick = () => start('Drill: ' + l.name, 'practice', idsOf('D').filter(id => ALL[id].d === l.d));
}

function practiceView() {
  const missed = Object.keys(S.missed).filter(id => ALL[id]);
  app.innerHTML = `<h1>Practice</h1><p class="muted">Instant feedback with the reason.</p>
  ${S.session ? `<div class="card"><a class="btn pri" href="#quiz">${S.session.submitted ? 'View last results' : 'Resume'}: ${esc(S.session.label)}</a></div>` : ''}
  <div class="card"><h2>Diagnostic</h2><p>21 questions, 3 per domain.</p><button class="pri" id="diag">Start diagnostic</button></div>
  <div class="card"><h2>Missed questions</h2><p>${missed.length} to redo.</p><button id="miss" ${missed.length ? '' : 'disabled'}>Redo missed</button></div>
  <div class="card"><h2>Domain drills</h2><div class="row">${LESSONS.map(l => `<button data-d="${l.d}">${l.d}. ${l.name} (${l.w}%)</button>`).join('')}</div></div>`;
  $('#diag').onclick = () => start('Diagnostic', 'practice', diagIds());
  $('#miss').onclick = () => start('Missed questions', 'practice', shuffle(missed));
  app.querySelectorAll('[data-d]').forEach(b => b.onclick = () => start('Drill: ' + domain(+b.dataset.d).name, 'practice', idsOf('D').filter(id => ALL[id].d === +b.dataset.d)));
}

function mockView() {
  app.innerHTML = `<h1>Mock exams</h1>
  <div class="card"><p>70 questions, 120 minutes, weighted like the blueprint. No feedback until you submit. Never leave a blank.</p>
  <div class="row"><button class="pri" data-m="A">Start Mock A (Saturday)</button><button class="pri" data-m="B">Start Mock B (Sunday)</button></div>
  <p class="muted">These are original practice questions, not real exam items.</p></div>
  ${S.session ? `<div class="card"><a class="btn" href="#quiz">${S.session.submitted ? 'View last results' : 'Resume'}: ${esc(S.session.label)}</a></div>` : ''}`;
  app.querySelectorAll('[data-m]').forEach(b => b.onclick = () => start('Mock ' + b.dataset.m, 'exam', shuffle(idsOf(b.dataset.m)), 120));
}

function progressView() {
  const tot = {};
  S.history.forEach(h => Object.entries(h.byD).forEach(([d, [c, t]]) => { tot[d] = tot[d] || [0, 0]; tot[d][0] += c; tot[d][1] += t; }));
  app.innerHTML = `<h1>Progress</h1>
  <div class="card"><h2>Accuracy by domain</h2>${Object.keys(tot).length ? breakdown(tot) : '<p class="muted">Nothing yet. Start with the diagnostic.</p>'}</div>
  <div class="card"><h2>Attempts</h2><table><tr><th>When</th><th>What</th><th>Score</th></tr>${S.history.slice().reverse().map(h => `<tr><td>${new Date(h.when).toLocaleString()}</td><td>${esc(h.label)}</td><td>${h.correct}/${h.total} (${Math.round(100 * h.correct / h.total)}%)</td></tr>`).join('')}</table>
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
  <div class="card"><h2>Videos for Sunday night</h2><p>${vlink(29368, 'Confusion Pairs')} · ${vlink(30322, 'What Changed Since the Guide')} · ${vlink(31103, 'How questions are written')}</p></div>
  <div class="card"><h2>Exam logistics</h2><ul>
  <li>Government photo ID; the name must match your registration exactly.</li>
  <li>Online (OnVUE): run the <a href="https://system-test.onvue.com/system_test?customer=pearson_vue&clientcode=ANTHROPIC&locale=en_US" target="_blank" rel="noopener">system test</a> <b>today</b>, on the same machine and network you will use.</li>
  <li><b>Not allowed: VPN, corporate network, shared network or virtual machine.</b> Use a personal connection.</li>
  <li>Needs Windows 10 or macOS 14 or later, webcam, microphone, speakers, 6 Mbps down and 2 Mbps up.</li>
  <li>Clear desk, one screen only, no phone, watch or headphones. Restart the computer beforehand.</li>
  <li>OnVUE can be rescheduled up to 1 hour before; test centre up to 48 hours before. A retake needs a 14-day wait.</li></ul>
  <p><a href="https://www.pearsonvue.com/us/en/anthropic/onvue.html" target="_blank" rel="noopener">OnVUE information and system test</a> · <a href="https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946420/Claude_Certified_Architect_-_Professional_Exam_Guide_Updated_Dec_7.pdf" target="_blank" rel="noopener">Official exam guide</a> (read its 3 sample questions)</p></div>`;
}

function route() {
  const days = Math.round((new Date(2026, 11, 28) - new Date().setHours(0, 0, 0, 0)) / 86400000);
  $('#count').textContent = days > 0 ? days + ' days to exam (28 Dec)' : days === 0 ? 'Exam day. Good luck!' : '';
  $('#nav').hidden = !me();
  $('#who').innerHTML = me() ? `${esc(me().name)} <button id="switch">Switch user</button>` : '';
  if (!me()) return loginView();
  $('#switch').onclick = signOut;
  const [page, arg] = (location.hash.slice(1) || 'plan').split('/');
  if (page === 'diag') { history.replaceState(null, '', '#practice'); route(); start('Diagnostic', 'practice', diagIds()); return; }
  const views = {plan:planView, learn:() => learnView(arg), labs:() => labsView(), practice:practiceView, mock:mockView, quiz:quizView, cheat:cheatView, progress:progressView};
  (views[page] || planView)();
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.hash === '#' + page));
}
window.addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
app.addEventListener('click', e => { const o = e.target.closest('.opt'); if (o) pick(o.dataset.q, +o.dataset.o); });
app.addEventListener('keydown', e => { const o = e.target.closest('.opt'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(o.dataset.q, +o.dataset.o); } });
