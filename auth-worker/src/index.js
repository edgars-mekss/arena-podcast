// Arena Podcast — login helper.
//
// The board is a static page on GitHub Pages. To log in with GitHub, the one-time
// code GitHub returns must be exchanged for an access token, and that exchange needs
// the OAuth app's client secret, which must never be in a public page.
// This worker does only that exchange and returns the token to the board page.
// It stores nothing.

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = env.ALLOWED_ORIGIN;
    const cors = {
      'Access-Control-Allow-Origin': allowed,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const url = new URL(request.url);
    if (url.pathname !== '/exchange' || request.method !== 'POST') return json({ error: 'not_found' }, 404);
    if (origin !== allowed) return json({ error: 'forbidden_origin' }, 403);
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return json({ error: 'not_configured' }, 500);

    let code = '';
    try {
      ({ code } = await request.json());
    } catch {
      return json({ error: 'bad_request' }, 400);
    }
    if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{8,100}$/.test(code)) return json({ error: 'bad_code' }, 400);

    const res = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'arena-podcast-auth' },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code }),
    });
    const data = await res.json().catch(() => ({}));
    if (!data.access_token) return json({ error: data.error || 'exchange_failed' }, 400);
    return json({ access_token: data.access_token, scope: data.scope || '' });
  },
};
