// kingdomsunsealed.com: serves the pages, takes beta sign-ups and passes the support form on. Apart from the game server.
// Protections: HTTPS only, strict security headers, form posts only from our own pages, size limits, a speed limit per
// visitor on both forms, a daily cap on new sign-ups and a hidden field that only bots fill in.
import FILES from './site_files.js';

const HOME = 'kingdomsunsealed.com';
const DAILY_SIGNUPS = 500; // more new addresses than this in 24 hours is a flood, not testers

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      // The game itself: the built folder, served at /play/ (every address inside it is relative). Only when the build is there.
      if (env.PLAY && url.hostname !== 'www.' + HOME && !(url.hostname === HOME && url.protocol === 'http:') && (url.pathname === '/play' || url.pathname.startsWith('/play/'))) return await play(request, env, url);
      return guard(await route(request, env));
    }
    catch (_) { return guard(fail(500, 'Something went wrong. Please try again later.')); }
  },
};

async function play(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return guard(fail(405, 'Not allowed.'));
  if (url.pathname === '/play') return new Response(null, { status: 301, headers: { location: '/play/' + url.search } });
  url.pathname = url.pathname.slice(5);
  if (url.pathname.endsWith('/')) url.pathname += 'index.html';
  const got = await env.PLAY.fetch(new Request(url, request)), r = new Response(got.body, got);
  const api = env.GAME_API; if (!api) return guard(fail(503, 'The game is not open yet.'));
  // Stripe's payment form and PayPal's button in the website store (the game's web_shop_ui.js). The same list is in the website copy's own page (tools/make_build21.js).
  const stripe = 'https://js.stripe.com https://*.js.stripe.com https://checkout.stripe.com', paypal = 'https://*.paypal.com https://*.paypalobjects.com';
  r.headers.set('content-security-policy', `default-src 'self'; script-src 'self' 'unsafe-inline' https://appleid.cdn-apple.com ${stripe} ${paypal}; frame-src 'self' https://appleid.apple.com ${stripe} https://hooks.stripe.com ${paypal}; style-src 'self' 'unsafe-inline' ${paypal}; img-src 'self' data: blob: https://*.stripe.com ${paypal}; media-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' data: blob: https://appleid.apple.com https://api.stripe.com https://checkout.stripe.com ${paypal} ${api} ${api.replace(/^https:/, 'wss:')}; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`);
  r.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  r.headers.set('x-content-type-options', 'nosniff');
  r.headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  return r;
}

async function route(request, env) {
  const url = new URL(request.url);
  if (url.hostname === 'www.' + HOME || (url.hostname === HOME && url.protocol === 'http:')) {
    url.protocol = 'https:'; url.hostname = HOME;
    return Response.redirect(url.toString(), 301);
  }
  if (url.pathname === '/api/beta') return form(request, env.BETA_LIMIT, 2000, (body) => beta(body, env));
  // the support page's form goes to the game's public contact route, as on the old site
  if (url.pathname === '/v1/contact' && env.GAME) return form(request, env.CONTACT_LIMIT, 8000, (body) => env.GAME.fetch(new Request('https://game.internal/v1/contact', { method: 'POST', headers: request.headers, body })));
  if (url.pathname.startsWith('/api/account/') && env.GAME) return account(request, env, url.pathname.slice(13));
  return page(request, url);
}

// The website's account forms. Passed to the game server over the private binding, marked as the website,
// so signing in here never signs the game out and the session only opens the account pages.
const ACCOUNT = { create: '/auth/web/create', login: '/auth/web/login', twofa: '/auth/twofa/verify', password: '/auth/web/password', email: '/auth/web/email', verify: '/auth/web/email/verify',
  resend: '/auth/web/email/resend', forgot: '/auth/web/forgot', features: '/health', newpass: '/auth/web/new-password', logout: '/auth/signout', status: '/auth/web',
  skin: '/auth/web/skin', 'skin-save': '/auth/web/skin/save', 'skin-send': '/auth/web/skin/send' }; // the private skin questionnaire: the game server says who may have it
function account(request, env, action) {
  if (!Object.hasOwn(ACCOUNT, action)) return fail(404, 'Not found.');
  const skin = action.startsWith('skin'); // the questionnaire saves as he types: its own, wider limit
  return form(request, skin ? env.SKIN_LIMIT : env.ACCOUNT_LIMIT, skin ? 12000 : 4000, (body) => {
    const headers = new Headers({ 'content-type': 'application/json', 'x-platform': 'site' });
    for (const h of ['authorization', 'x-device-id', 'origin', 'cf-connecting-ip']) if (request.headers.get(h)) headers.set(h, request.headers.get(h));
    return env.GAME.fetch(new Request('https://game.internal' + ACCOUNT[action], action === 'status' || action === 'features' ? { headers } : { method: 'POST', headers, body }));
  });
}

// Every answer leaves with these. The nonce lets Cloudflare's own bot check run under the script rule.
function guard(response) {
  const r = new Response(response.body, response);
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const set = (name, value) => r.headers.set(name, value);
  set('content-security-policy', `default-src 'self'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`);
  set('strict-transport-security', 'max-age=31536000; includeSubDomains');
  // no-transform: Cloudflare adds no analytics script to our pages
  if ((r.headers.get('content-type') || '').startsWith('text/html')) set('cache-control', (r.headers.get('cache-control') || 'public, max-age=300').replace(/, no-transform/g, '') + ', no-transform');
  set('x-content-type-options', 'nosniff');
  set('x-frame-options', 'DENY');
  set('referrer-policy', 'strict-origin-when-cross-origin');
  set('permissions-policy', 'camera=(), geolocation=(), microphone=(), payment=(), usb=()');
  set('cross-origin-opener-policy', 'same-origin');
  set('cross-origin-resource-policy', (r.headers.get('content-type') || '').startsWith('image/') ? 'cross-origin' : 'same-origin'); // other apps may show the link picture
  return r;
}

const fail = (status, message) => Response.json({ ok: false, error: { message } }, { status, headers: { 'cache-control': 'no-store' } });

// The checks a form post passes before anything is done with it.
async function form(request, limiter, max, then) {
  if (request.method !== 'POST') return fail(405, 'Not allowed.');
  const origin = request.headers.get('origin'), from = request.headers.get('sec-fetch-site');
  if ((origin && origin !== new URL(request.url).origin) || (from && from !== 'same-origin')) return fail(403, 'That could not be sent.');
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return fail(415, 'That could not be sent.');
  if (!limiter) return fail(503, 'This form is temporarily unavailable.'); // never take a form without its rate limit
  if (!(await limiter.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success) return fail(429, 'Too many tries. Please wait a minute and try again.');
  const body = await read(request, max);
  return body === null ? fail(413, 'That is too long.') : then(body);
}

// The body as text, or null when it is bigger than allowed (stops reading there).
async function read(request, max) {
  if (Number(request.headers.get('content-length') || 0) > max) return null;
  if (!request.body) return '';
  const reader = request.body.getReader(), parts = [];
  for (let size = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    parts.push(value);
  }
  return new Blob(parts).text();
}

function page(request, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405, 'Not allowed.');
  let path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
  if (!Object.hasOwn(FILES, path) && Object.hasOwn(FILES, path + '.html')) path += '.html';
  if (!Object.hasOwn(FILES, path)) return new Response('Page not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
  const [type, body, picture] = FILES[path];
  if (!picture) return new Response(body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=300' } });
  return new Response(Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0)), { headers: { 'content-type': type, 'cache-control': 'public, max-age=86400' } });
}

async function beta(raw, env) {
  let b; try { b = JSON.parse(raw); } catch (_) { return fail(400, 'That could not be sent.'); }
  if (!b || typeof b !== 'object') return fail(400, 'That could not be sent.');
  if (b.website) return Response.json({ ok: true }); // hidden field only bots fill in
  const email = String(b.email || '').trim().toLowerCase();
  if (b.over13 !== true || email.length > 254 || !/^[^\s@<>()\[\]\\,;:"]+@[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(email)) return fail(400, 'Please check the email address.');
  const dayAgo = new Date(Date.now() - 86400000).toISOString();
  const today = await env.DB.prepare('SELECT COUNT(*) AS n FROM beta_signups WHERE at > ?1').bind(dayAgo).first();
  if (today && today.n >= DAILY_SIGNUPS) return fail(429, 'Sign-ups are busy right now. Please try again tomorrow.');
  await env.DB.prepare('INSERT OR IGNORE INTO beta_signups (email, at) VALUES (?1, ?2)').bind(email, new Date().toISOString()).run();
  return Response.json({ ok: true }); // the same answer for a new and a known address
}
