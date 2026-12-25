// Users and their progress live in this browser only. Nothing is sent anywhere.
const OLD_KEY = 'ccarp-v1', USERS_KEY = 'ccarp-users';
const blank = () => ({done:{}, missed:{}, history:[], session:null});
let DB = {current:null, users:{}};
try { Object.assign(DB, JSON.parse(localStorage.getItem(USERS_KEY) || '{}')); } catch (e) {}
let S = blank();
const me = () => DB.users[DB.current];

function use(email) {
  DB.current = email;
  S = me() ? Object.assign(blank(), me().data) : blank();
}

function save() {
  if (me()) { me().data = S; me().seen = Date.now(); }
  try { localStorage.setItem(USERS_KEY, JSON.stringify(DB)); } catch (e) {}
}

function signIn(name, email) {
  email = email.trim().toLowerCase();
  if (!DB.users[email]) {
    DB.users[email] = {name, email, data:blank()};
    // progress saved before sign-in existed goes to the first person who signs in
    try {
      const old = localStorage.getItem(OLD_KEY);
      if (old) { Object.assign(DB.users[email].data, JSON.parse(old)); localStorage.removeItem(OLD_KEY); }
    } catch (e) {}
  }
  DB.users[email].name = name;
  use(email); save(); route();
}

function signOut() { DB.current = null; use(null); save(); route(); }

function loginView() {
  const others = Object.values(DB.users);
  app.innerHTML = `<div class="login"><div class="logo">C</div><h1>Who is studying?</h1>
  <p class="intro muted">Claude Certified Architect – Professional: lessons, labs and timed mock exams.</p>
  <div class="card"><form id="login">
  <label>Name<input id="uname" type="text" required maxlength="80" autocomplete="name"></label>
  <label>Email<input id="umail" type="email" required maxlength="120" autocomplete="email"></label>
  <button class="pri" type="submit">Start studying</button></form>
  <p class="muted">No password. Your name, email and progress stay in this browser and are not sent anywhere. Others using this browser can see them.</p></div>
  ${others.length ? `<div class="card"><h2>Continue as</h2><div class="row">${others.map(u => `<button class="user" data-u="${esc(u.email)}"><span class="avatar">${esc([...u.name][0].toUpperCase())}</span>${esc(u.name)}</button>`).join('')}</div></div>` : ''}</div>`;
  $('#login').onsubmit = e => {
    e.preventDefault();
    const name = $('#uname').value.trim(), email = $('#umail').value.trim();
    if (name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) signIn(name, email);
    else alert('Please enter your name and a valid email address.');
  };
  app.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { use(b.dataset.u); save(); route(); });
}

function userStats(u) {
  const h = u.data.history || [];
  const correct = h.reduce((a, x) => a + x.correct, 0), answered = h.reduce((a, x) => a + x.total, 0);
  const best = label => { const p = h.filter(x => x.label === label).map(x => Math.round(100 * x.correct / x.total)); return p.length ? Math.max(...p) + '%' : '-'; };
  const done = u.data.done || {};
  return {tasks:PLAN.flatMap(d => d.tasks).filter(([id]) => done[id]).length, answered,
    accuracy:answered ? Math.round(100 * correct / answered) + '%' : '-', mockA:best('Mock A'), mockB:best('Mock B')};
}

function usersHTML() {
  return `<div class="card"><h2>Everyone on this device</h2><div class="tw"><table><tr><th>Name</th><th>Email</th><th>Plan tasks</th><th>Answered</th><th>Accuracy</th><th>Best Mock A</th><th>Best Mock B</th></tr>` +
    Object.values(DB.users).map(u => { const s = userStats(u); return `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${s.tasks}</td><td>${s.answered}</td><td>${s.accuracy}</td><td>${s.mockA}</td><td>${s.mockB}</td></tr>`; }).join('') + '</table></div></div>';
}

function downloadReport() {
  // a leading = + - @ would run as a formula when the file is opened in Excel
  const cell = v => '"' + String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  const u = me(), s = userStats(u);
  const rows = [['Name', u.name], ['Email', u.email], ['Plan tasks done', s.tasks], ['Questions answered', s.answered], ['Accuracy', s.accuracy], [],
    ['When', 'Attempt', 'Correct', 'Total', 'Percent']]
    .concat(S.history.map(h => [new Date(h.when).toISOString(), h.label, h.correct, h.total, Math.round(100 * h.correct / h.total)]));
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.map(r => r.map(cell).join(',')).join('\r\n')], {type:'text/csv'}));
  a.download = 'ccar-p-progress-' + u.email.replace(/[^a-z0-9]+/g, '-') + '.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

use(DB.current);
// keep a second open tab from overwriting newer progress with its stale copy
window.addEventListener('storage', e => { if (e.key === USERS_KEY) location.reload(); });
