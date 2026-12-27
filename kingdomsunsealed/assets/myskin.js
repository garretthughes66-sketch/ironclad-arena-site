// The private skin questionnaire. The server decides who may see it and sends the questions; this file only draws them.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var status = $('ms-status'), login = $('ms-login'), box = $('ms-form'), outRow = $('ms-out');
  var SWATCH = { Red: '#c0392b', Orange: '#e67e22', Gold: '#e2a62a', Yellow: '#f4d03f', Green: '#4e8f3a', Teal: '#1f9e97', Blue: '#2f64c8', Purple: '#7a4bb0', Pink: '#e48ab0', Black: '#10121a', White: '#f5f5f5', Silver: '#b8c0cc', Brown: '#7a5232', Cream: '#efe3c2' };
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  var token = get('ku_site_token'), device = get('ku_site_device'), ticket = '';
  if (!/^[A-Za-z0-9-]{16,64}$/.test(device)) { device = 'site-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), function (b) { return (b % 36).toString(36); }).join(''); put('ku_site_device', device); }
  var form = null, answers = {}, order = {}, part = 0, timer = 0, saving = Promise.resolve();

  function send(action, data) {
    var h = { 'Content-Type': 'application/json', 'X-Device-Id': device }; if (token) h.Authorization = 'Bearer ' + token;
    return fetch('/api/account/' + action, { method: 'POST', headers: h, body: JSON.stringify(data || {}) }).then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: { message: 'That did not go through. Please try again.' } }; });
  }
  function el(tag, props, kids) { var n = document.createElement(tag); for (var k in props || {}) n[k] = props[k]; (kids || []).forEach(function (c) { if (c) n.append(c); }); return n; }
  function say(t) { status.textContent = t || ''; status.hidden = !t; }
  function askLogin(message) { token = ''; put('ku_site_token', ''); box.hidden = true; outRow.hidden = true; login.hidden = false; say(message); }
  function signedOut(e) { return e && /signed_out|unauthorized|other_device|signin/.test(e.code || ''); }

  function load() {
    if (!token) return askLogin('');
    say('Loading...');
    send('skin').then(function (r) {
      if (!r.ok) {
        if (signedOut(r.error)) return askLogin('Please log in.');
        login.hidden = true; outRow.hidden = false;
        return say(r.error && r.error.code === 'not_found' ? 'Page not found.' : (r.error && r.error.message) || 'Please try again.');
      }
      login.hidden = true; outRow.hidden = false; say('');
      form = r.form; answers = r.answers || {}; document.title = form.title + ' | Kingdoms Unsealed';
      if (r.sent) done(); else draw();
    });
  }
  function done() { box.hidden = false; box.replaceChildren(el('div', { className: 'ms-done' }, [el('h1', { className: 'gold', textContent: form.title }), el('p', { textContent: form.sent })])); }
  function answer(id) { return answers[id] || (answers[id] = { c: [], t: '' }); }
  // the typing and tapping is kept as it happens, so closing the page loses nothing
  function changed() { clearTimeout(timer); timer = setTimeout(save, 2500); }
  function save() { clearTimeout(timer); saving = saving.then(function () { return send('skin-save', { answers: answers }); }).then(function (r) { if (!r.ok) { if (signedOut(r.error)) askLogin('Please log in again.'); else say((r.error && r.error.message) || 'Not saved yet.'); } else say(''); return r; }); return saving; }
  function shuffled(q) { // hints come in a different order each visit, so none of them looks like the suggested one
    if (order[q.id]) return order[q.id];
    var a = q.chips.filter(function (c) { return c !== 'Nothing' && c !== 'Not a drink'; });
    if (q.id !== 'q13') for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; }
    return (order[q.id] = a.concat(q.chips.filter(function (c) { return a.indexOf(c) < 0; })));
  }
  function question(q, n) {
    var a = answer(q.id), set = el('fieldset'), how = q.pick > 1 ? 'Pick up to ' + q.pick : q.pick ? 'Pick one' : '';
    set.append(el('legend', { textContent: n + '. ' + q.q }, [how && el('small', { textContent: how })]));
    var chips = el('div', { className: 'ms-chips' });
    shuffled(q).forEach(function (c) {
      var b = el('button', { type: 'button' }); b.dataset.v = c;
      if (q.id === 'q13' && SWATCH[c]) { var d = el('span', { className: 'ms-dot' }); d.style.background = SWATCH[c]; b.append(d); }
      b.append(c);
      b.onclick = function () {
        var at = a.c.indexOf(c);
        if (at >= 0) a.c.splice(at, 1); else { if (a.c.length >= q.pick) { if (q.pick === 1) a.c = []; else return say('You can pick up to ' + q.pick + '. Tap one again to take it off.'); } a.c.push(c); }
        say(''); paint(); changed();
      };
      chips.append(b);
    });
    function paint() { Array.prototype.forEach.call(chips.children, function (b) { b.setAttribute('aria-pressed', String(a.c.indexOf(b.dataset.v) >= 0)); }); }
    paint(); if (q.chips.length) set.append(chips);
    function field(tag, key, max, label) {
      var i = el(tag, { maxLength: max, value: a[key] || '' }); if (tag === 'input') i.type = 'text';
      i.oninput = function () { a[key] = i.value; changed(); };
      return el('label', { className: 'ms-box', textContent: label }, [i]);
    }
    if (q.name) set.append(field('input', 'n', 24, 'Skin name (3 to 24 letters or numbers)'), field('textarea', 't', q.max, q.box));
    else set.append(field('input', 't', q.max, q.box));
    return set;
  }
  function draw() {
    var last = form.parts.length - 1, list = form.questions.filter(function (q) { return q.part === part; }), first = form.questions.indexOf(list[0]) + 1;
    var steps = el('ol', { className: 'ms-steps', ariaLabel: 'Part ' + (part + 1) + ' of ' + (last + 1) }, form.parts.map(function (p, i) { return el('li', { className: i <= part ? 'on' : '' }); }));
    var nav = el('div', { className: 'ms-nav' });
    function go(to) { save(); part = to; say(''); draw(); window.scrollTo(0, 0); }
    if (part > 0) nav.append(el('button', { type: 'button', className: 'btn ghost', textContent: 'Back', onclick: function () { go(part - 1); } }));
    if (part < last) nav.append(el('button', { type: 'button', className: 'btn', textContent: 'Next', onclick: function () { go(part + 1); } }));
    else nav.append(el('button', { type: 'button', className: 'btn', textContent: 'Send', onclick: function (e) {
      var b = e.currentTarget; b.disabled = true; clearTimeout(timer); say('Sending...');
      saving.then(function () { return send('skin-send', { answers: answers }); }).then(function (r) {
        b.disabled = false;
        if (!r.ok) { if (signedOut(r.error)) return askLogin('Please log in again.'); return say((r.error && r.error.message) || 'That did not send. Please try again.'); }
        say(''); done(); window.scrollTo(0, 0);
      });
    } }));
    box.hidden = false;
    box.replaceChildren(el('h1', { className: 'gold center', textContent: form.title }));
    if (part === 0) box.append(el('p', { className: 'ms-intro', textContent: form.intro }));
    box.append(el('p', { className: 'note', textContent: form.privacy }), steps, el('h2', { textContent: form.parts[part] }));
    list.forEach(function (q, i) { box.append(question(q, first + i)); });
    box.append(nav);
  }

  function signIn(action, data) {
    say('Logging in...');
    return send(action, data).then(function (r) {
      if (r.ok && r.session && r.session.token) { token = r.session.token; put('ku_site_token', token); return load(); }
      var x = r.error || {};
      if (x.details && x.details.ticket) { ticket = x.details.ticket; $('ms-in').hidden = true; $('ms-two').hidden = false; }
      say(x.message || 'That did not work.');
    });
  }
  $('ms-in').addEventListener('submit', function (e) { e.preventDefault(); var f = e.target; signIn('login', { username: f.username.value.trim(), password: f.password.value }); });
  $('ms-two').addEventListener('submit', function (e) { e.preventDefault(); signIn('twofa', { code: e.target.code.value.trim(), ticket: ticket }); });
  outRow.querySelector('button').addEventListener('click', function () { send('logout').then(function () { askLogin('You are logged out.'); }); });
  load();
})();
