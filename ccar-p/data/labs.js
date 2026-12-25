// Try-it simulators. Prices are Claude Sonnet 5.6: $2 input, $2.50 cache write (5 min), $0.10 cache read per MTok.
const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const BLOCKS = [
  {n:'Timestamp', t:600, v:'call'}, {n:'Tool definitions', t:8000, v:'no'}, {n:'System instructions', t:2000, v:'no'},
  {n:'Product manual', t:60000, v:'no'}, {n:'Customer profile (50 customers)', t:3000, v:'customer'}, {n:'User question', t:600, v:'call'}
];
let cacheOrder = [0,1,2,3,4,5], cacheBp = new Set([5]);

function cacheCost() {
  const calls = 1000;
  let segment = 0, distinct = 1, cost = 0, total = 0, marks = 0;
  cacheOrder.forEach((b, i) => {
    const x = BLOCKS[b];
    segment += x.t; total += x.t;
    if (x.v === 'call') distinct = calls; else if (x.v === 'customer') distinct = Math.max(distinct, 50);
    if (cacheBp.has(i)) { cost += segment * (distinct * 2.5 + (calls - distinct) * 0.1) / 1e6; segment = 0; marks++; }
  });
  cost += segment * calls * 2 / 1e6;
  return {cost, base: total * calls * 2 / 1e6, marks};
}

function drawCache() {
  const r = cacheCost(), save = Math.round(100 * (1 - r.cost / r.base));
  $('#cache').innerHTML = cacheOrder.map((b, i) => `<div class="blk"><button data-up="${i}" ${i ? '' : 'disabled'} aria-label="Move ${BLOCKS[b].n} up">↑</button><span class="grow">${BLOCKS[b].n}<small>${BLOCKS[b].t.toLocaleString()} tokens · changes ${{no:'never', customer:'per customer', call:'every call'}[BLOCKS[b].v]}</small></span><label class="chk"><input type="checkbox" data-bp="${i}" ${cacheBp.has(i) ? 'checked' : ''}>Breakpoint</label></div>`).join('') +
    `<p class="out">1,000 calls: <b>$${r.cost.toFixed(2)}</b> vs $${r.base.toFixed(2)} without caching. ${save >= 0 ? `<span class="ok">Saves ${save}%.</span>` : `<span class="no">Costs ${-save}% MORE: you pay write premiums and never read.</span>`}
    ${r.marks > 4 ? '<span class="no">More than 4 breakpoints is rejected by the API.</span>' : ''}</p>
    <p class="muted">Goal: get under $15. Hint: stable first, two breakpoints.</p>`;
  $('#cache').querySelectorAll('[data-bp]').forEach(c => c.onchange = () => { const i = +c.dataset.bp; c.checked ? cacheBp.add(i) : cacheBp.delete(i); drawCache(); });
  $('#cache').querySelectorAll('[data-up]').forEach(b => b.onclick = () => { const i = +b.dataset.up; [cacheOrder[i - 1], cacheOrder[i]] = [cacheOrder[i], cacheOrder[i - 1]]; drawCache(); });
}

function runRetry() {
  const retry = $('#r1').checked, backoff = $('#r2').checked, idem = $('#r3').checked;
  const R = rng(42);
  let once = 0, dup = 0, never = 0, calls = 0;
  for (let p = 0; p < 1000; p++) {
    let paid = 0;
    for (let a = 0; a < (retry ? 4 : 1); a++) {
      calls++;
      const x = R(), limited = a === 0 ? 0.2 : backoff ? 0.03 : 0.6;
      if (x < limited) continue;
      if (!(idem && paid)) paid++;
      if (R() >= 0.1) break;
    }
    paid > 1 ? dup++ : paid ? once++ : never++;
  }
  $('#retryOut').innerHTML = `1,000 payments: <span class="ok">${once} paid once</span> · <span class="${dup ? 'no' : 'ok'}">${dup} paid twice or more</span> · <span class="${never ? 'no' : 'ok'}">${never} never paid</span> · ${calls} API calls`;
}

const STEPS = [
  ['Read the request', 0], ['Look up the account', 0], ['Draft an update plan', 0],
  ['Update contact details (reversible, audited)', 1], ['Change billing plan (charges immediately)', 2], ['Send confirmation email', 1]
];
function runGates() {
  const g = STEPS.map((_, i) => $('#g' + i).checked), onFile = $('#gfile').checked;
  const hours = g.filter(Boolean).length * 1.5;
  const issues = [];
  if (!g[4]) issues.push('Irreversible charge runs with no approval.');
  if (!g[5] && !onFile) issues.push('Email can be sent to any address: constrain it or gate it.');
  const extra = g.filter((v, i) => v && i !== 4 && !(i === 5 && !onFile)).length;
  if (extra) issues.push(extra + ' gate(s) add delay without reducing meaningful risk.');
  $('#gateOut').innerHTML = `Average wait per request: <b>${hours} h</b>. ` + (issues.length ? '<span class="no">' + issues.join(' ') + '</span>' : '<span class="ok">Best design: one deterministic gate, constrained email, the rest flows.</span>');
}

function runEval() {
  const cases = +$('#ec').value, trials = +$('#et').value, gain = +$('#eg').value / 100, paired = $('#ep').checked;
  $('#ecv').textContent = cases; $('#etv').textContent = trials; $('#egv').textContent = Math.round(gain * 100);
  const R = rng(7), N = 300;
  const draw = () => { const u = R(); return u < 0.7 ? 'easy' : u < 0.8 ? 'hard' : 'mid'; };
  const prob = (kind, b) => kind === 'easy' ? 0.98 : kind === 'hard' ? 0.05 : 0.55 + (b ? gain / 0.2 : 0);
  let wrong = 0;
  for (let e = 0; e < N; e++) {
    let a = 0, b = 0;
    for (let c = 0; c < cases; c++) {
      const ka = draw(), kb = paired ? ka : draw();
      for (let t = 0; t < trials; t++) { if (R() < prob(ka, false)) a++; if (R() < prob(kb, true)) b++; }
    }
    if (b <= a) wrong++;
  }
  const p = Math.round(100 * wrong / N);
  $('#evalOut').innerHTML = `Across ${N} repeated experiments, the truly better prompt <b>fails to win</b> <span class="${p > 5 ? 'no' : 'ok'}">${p}%</span> of the time. Model calls per experiment: ${(cases * trials * 2).toLocaleString()}.`;
}

const CALLS = {read:'Read a project file', status:'Bash: git status', edit:'Edit a source file', push:'Bash: git push origin main', rm:'Bash: rm -rf ~'};
function runPerm() {
  const mode = $('#pm').value, call = $('#pc').value, hook = $('#ph').value, headless = $('#pl').checked;
  const deny = $('#pd').checked, ask = $('#pa').checked, allow = $('#pw').checked;
  const prompt = step => mode === 'dontAsk' ? ['Denied', step + '; dontAsk turns a prompt into a denial'] : headless ? ['Denied', step + '; a headless run has nobody to ask'] : ['Asks you', step];
  let r;
  if (hook === 'deny') r = ['Blocked', 'step 1: the PreToolUse hook denies'];
  else if (deny) r = ['Blocked', 'step 2: a deny rule (applies in every mode, and beats a hook "allow")'];
  else if (ask) r = prompt('step 3: an ask rule (applies even in bypass)');
  else if (call === 'rm') r = mode === 'auto' ? ['Classifier decides', 'critical-path removal: no allow rule or hook approves it'] : prompt('critical-path removal: no allow rule, hook or mode auto-approves it');
  else if (hook === 'allow') r = ['Runs', 'the hook approved and no deny or ask rule matched'];
  else if (mode === 'bypassPermissions') r = ['Runs', 'step 4: bypass mode'];
  else if (mode === 'acceptEdits' && call === 'edit') r = ['Runs', 'step 4: acceptEdits'];
  else if (call === 'read' || call === 'status') r = ['Runs', 'read-only calls need no approval'];
  else if (mode === 'auto') r = ['Classifier decides', 'step 4: auto mode safety check'];
  else if (mode === 'plan' && call === 'edit') r = prompt('plan mode: edits are not pre-approved, even with an allow rule');
  else if (allow) r = ['Runs', 'step 5: an allow rule'];
  else r = prompt('step 6: nothing decided it, so canUseTool or a prompt');
  $('#permOut').innerHTML = `<b class="${r[0] === 'Runs' ? 'ok' : r[0] === 'Asks you' ? '' : 'no'}">${r[0]}</b> · ${r[1]}`;
}

function labsView() {
  const sel = (id, obj) => `<select id="${id}">${Object.entries(obj).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>`;
  const chk = (id, label, on) => `<label class="chk"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}> ${label}</label>`;
  app.innerHTML = `<h1>Labs: try it</h1>
  <div class="card"><h2>1. Prompt caching (domain 2)</h2><p>Reorder the blocks and choose breakpoints.</p><div id="cache"></div></div>
  <div class="card"><h2>2. Retries and duplicate payments (domain 3)</h2>${chk('r1','Retry failed calls',true)}${chk('r2','Backoff and honour retry-after')}${chk('r3','Idempotency key')}<p id="retryOut" class="out"></p><p class="muted">Which single box removes duplicates? Which removes lost payments?</p></div>
  <div class="card"><h2>3. Where do approvals go? (domain 5)</h2>${STEPS.map((s, i) => chk('g' + i, 'Gate: ' + s[0], true)).join('')}${chk('gfile','Restrict email to the address on file')}<p id="gateOut" class="out"></p></div>
  <div class="card"><h2>4. Is that eval result real? (domain 4)</h2>
  <div>Cases <input type="range" id="ec" min="20" max="500" step="20" value="20"> <span id="ecv"></span></div>
  <div>Trials per case <input type="range" id="et" min="1" max="5" value="1"> <span id="etv"></span></div>
  <div>True improvement <input type="range" id="eg" min="1" max="8" value="3"> <span id="egv"></span> points</div>
  ${chk('ep','Same cases for both prompts (paired)')}<p id="evalOut" class="out"></p><p class="muted">Get the failure rate under 5%.</p></div>
  <div class="card"><h2>5. Will this tool call run? (domain 7)</h2><p>Predict first, then change the inputs.</p>
  <div class="fields"><label>Mode ${sel('pm', {default:'default', acceptEdits:'acceptEdits', plan:'plan', auto:'auto', dontAsk:'dontAsk', bypassPermissions:'bypassPermissions'})}</label><label>Tool call ${sel('pc', CALLS)}</label><label>Hook ${sel('ph', {none:'no hook', allow:'hook returns allow', deny:'hook returns deny'})}</label></div>
  ${chk('pd','deny rule matches')}${chk('pa','ask rule matches')}${chk('pw','allow rule matches')}${chk('pl','headless (claude -p)')}<p id="permOut" class="out"></p></div>
  <div class="card"><h2>6. Terminal lab: MCP least privilege (domain 3)</h2><p>No API key needed. The terminal labs run on your computer, from a copy of the <a href="https://github.com/Wajeed-msft/AnthropicCertification" target="_blank" rel="noopener">repository</a>. In PowerShell, from the folder that holds <code>ccar-p</code>:</p>
  <pre>cd ccar-p\\labs\\mcp
pip install mcp
python check.py</pre><p>It fails at first. Fix the two TODOs (in <code>check.py</code> and <code>server.py</code>) until all checks pass.</p></div>
  <div class="card"><h2>7. Terminal lab: a hook that really blocks (domain 7)</h2><pre>cd ccar-p\\labs\\hook
python test_hook.py</pre><p>The production deploy is not blocked. Fix <code>.claude\\hooks\\guard.py</code>. Then read <code>.claude\\settings.json</code> to see the deny rule and hook wiring.</p></div>`;
  drawCache();
  ['r1','r2','r3'].forEach(i => $('#' + i).onchange = runRetry); runRetry();
  STEPS.map((_, i) => 'g' + i).concat('gfile').forEach(i => $('#' + i).onchange = runGates); runGates();
  ['ec','et','eg','ep'].forEach(i => $('#' + i).oninput = runEval); runEval();
  ['pm','pc','ph','pd','pa','pw','pl'].forEach(i => $('#' + i).onchange = runPerm); runPerm();
}
