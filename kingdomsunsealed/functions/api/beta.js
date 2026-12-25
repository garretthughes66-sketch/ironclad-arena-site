// Beta sign-up for kingdomsunsealed.com (Cloudflare Pages Function). Stores only the email and the date, in the KV namespace bound as BETA.
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return Response.json({ ok: false }, { status: 403 });
  let b; try { b = await request.json(); } catch (_) { return Response.json({ ok: false }, { status: 400 }); }
  if (b.website) return Response.json({ ok: true }); // hidden field only bots fill in
  const email = String(b.email || '').trim().toLowerCase();
  if (b.over13 !== true || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ ok: false }, { status: 400 });
  const key = 'signup:' + email;
  if (!(await env.BETA.get(key))) await env.BETA.put(key, JSON.stringify({ at: new Date().toISOString() }));
  return Response.json({ ok: true }); // the same answer for a new and a known address
}
