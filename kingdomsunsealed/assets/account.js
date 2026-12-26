(function () {
  var out = document.getElementById('acct-out'); if (!out) return;
  var inn = document.getElementById('acct-in'), st = document.getElementById('acct-status'), all = document.querySelectorAll('#account form'), ticket = '';
  // the website keeps its own sign-in; the game's is never read or changed
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  var token = get('ku_site_token'), device = get('ku_site_device');
  if (!/^[A-Za-z0-9-]{16,64}$/.test(device)) { device = 'site-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return (b % 36).toString(36); }).join(''); put('ku_site_device', device); }
  function say(t) { st.textContent = t; }
  function show(name) {
    out.querySelectorAll('form').forEach(function (f) { f.hidden = f.dataset.do !== name; });
    out.querySelectorAll('.acct-tabs button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.tab === name)); });
    say('');
  }
  function send(action, data) {
    var h = { 'Content-Type': 'application/json', 'X-Device-Id': device }; if (token) h.Authorization = 'Bearer ' + token;
    return fetch('/api/account/' + action, { method: 'POST', headers: h, body: JSON.stringify(data || {}) }).then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: { message: 'That did not go through. Please try again.' } }; });
  }
  function signedIn(t) { token = t; put('ku_site_token', t); return refresh(); }
  function signedOut(message) { token = ''; put('ku_site_token', ''); inn.hidden = true; out.hidden = false; show('login'); say(message || ''); }
  function refresh() {
    if (!token) return Promise.resolve();
    return send('status').then(function (r) {
      if (!r.ok) { if (r.error && /signed_out|unauthorized|other_device/.test(r.error.code)) return signedOut('Please log in again.'); return say(r.error.message); }
      out.hidden = true; inn.hidden = false;
      document.getElementById('acct-name').textContent = 'Signed in as ' + (r.username || 'player');
      document.getElementById('acct-email').textContent = r.email_waiting ? 'Waiting for you to verify ' + r.email_waiting : r.email ? 'Current: ' + r.email : 'No email added yet.';
      inn.querySelectorAll('[data-mail]').forEach(function (f) { f.hidden = !r.mail || (f.dataset.do === 'verify' && !r.email_waiting); });
    });
  }
  all.forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var what = f.dataset.do, data = {}, btn = f.querySelector('[type=submit]');
      new FormData(f).forEach(function (v, k) { if (k === 'age') data.age_confirmed = true; else if (v) data[k] = k === 'password' || k === 'old_password' ? v : v.trim(); });
      if (what === 'twofa') data.ticket = ticket;
      btn.disabled = true; say('Sending...');
      send(what, data).then(function (r) {
        btn.disabled = false;
        if (!r.ok) {
          var x = r.error || {};
          if (x.details && x.details.ticket) { ticket = x.details.ticket; show('twofa'); }
          return say(x.message || 'That did not work.');
        }
        f.reset(); say('');
        if (r.session && r.session.token) return signedIn(r.session.token);
        if (what === 'forgot') { show('newpass'); return say('If that account has a verified email, a code is on its way.'); }
        if (what === 'newpass') { show('login'); return say('Password changed. Log in with the new one.'); }
        return refresh().then(function () { say(what === 'password' ? 'Password changed.' : 'Saved.'); });
      });
    });
  });
  document.querySelectorAll('#account [data-tab]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
  var box = document.getElementById('account');
  function open() { if (!box.open) box.showModal(); }
  document.querySelectorAll('[data-acct]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); open(); if (!token) show(a.dataset.acct); }); });
  box.querySelector('.acct-x').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
  if (location.hash === '#account' || /[?&]acct=/.test(location.search)) open();
  document.querySelector('#account [data-send=resend]').addEventListener('click', function () { send('resend').then(function (r) { say(r.ok ? 'Code sent.' : r.error.message); }); });
  document.querySelector('#account [data-send=logout]').addEventListener('click', function () { send('logout').then(function () { signedOut('You are logged out.'); }); });
  // email features appear only when the server can send mail
  send('features').then(function (h) { if (h.features && h.features.web_mail) out.querySelectorAll('[data-mail]').forEach(function (x) { if (x.tagName !== 'FORM') x.hidden = false; }); });
  if (/[?&]acct=create/.test(location.search)) show('create');
  refresh();
})();
