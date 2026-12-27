// The /code page: shows the 6-digit code carried after the # by the button in the code e-mail, and copies it on a tap. Nothing is sent anywhere.
(function () {
  var code = location.hash.slice(1);
  if (location.hash) history.replaceState(null, '', location.pathname);
  if (!/^[0-9]{6}$/.test(code)) return;
  var el = function (id) { return document.getElementById(id); }, digits = el('code-digits');
  digits.textContent = code; el('code-have').hidden = false; el('code-none').hidden = true;
  var byHand = function () {
    var r = document.createRange(), s = getSelection(); r.selectNodeContents(digits); s.removeAllRanges(); s.addRange(r);
    el('code-status').textContent = 'Press and hold the code, then choose Copy.';
  };
  el('code-copy').addEventListener('click', function () {
    if (!navigator.clipboard) return byHand();
    navigator.clipboard.writeText(code).then(function () { el('code-status').textContent = 'Copied. Go back to Kingdoms Unsealed and paste it.'; }, byHand);
  });
})();
