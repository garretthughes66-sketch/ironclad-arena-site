(function () {
  var f = document.getElementById('beta-form'); if (!f) return; var st = document.getElementById('beta-status');
  f.addEventListener('submit', function (e) {
    e.preventDefault(); var email = f.email.value.trim();
    if (!f.email.checkValidity() || !email) { st.textContent = 'Please enter a working email address.'; return; }
    if (!f.over13.checked) { st.textContent = 'Please tick the box to sign up.'; return; }
    var btn = f.querySelector('button'); btn.disabled = true; st.textContent = 'Sending...';
    fetch('/api/beta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email, over13: true, website: f.website.value }) })
      .then(function (r) { if (!r.ok) throw new Error(); st.textContent = 'You are on the list. We will email your TestFlight invite.'; f.reset(); })
      .catch(function () { st.textContent = 'That did not go through. Please try again later.'; })
      .then(function () { btn.disabled = false; });
  });
})();
